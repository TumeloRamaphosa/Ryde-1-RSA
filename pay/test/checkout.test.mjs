import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { NETWORK, GENESIS, MINT, SYSTEM, TOKEN, encode58,decode58,amountUnits,formatUnits,
  merchantAta,onCurve,randomReference,transferUri,configFromEnv,checkMerchant,validateTransfer } from '../solana.mjs';
import { Store,makeServer } from '../server.mjs';

const fakeWallet = () => encode58(generateKeyPairSync('ed25519').publicKey.export({format:'der',type:'spki'}).subarray(-32));
const owner=fakeWallet(), recipientAta=merchantAta(owner);
const cfg={network:NETWORK,mint:MINT,recipient:owner,tokenAccount:recipientAta};
const intent={...cfg,reference:randomReference(),units:amountUnits('12.345678').toString(),issuedAt:100,expiresAt:1000};
const signature=encode58(randomBytes(64));
function fixture() {
  const raw=Buffer.alloc(10);raw[0]=12;raw.writeBigUInt64LE(BigInt(intent.units),1);raw[9]=6;
  const keyList=[fakeWallet(),randomReference(),recipientAta,MINT,TOKEN,intent.reference];
  const tokenBalance=amount=>({accountIndex:2,mint:MINT,owner,programId:TOKEN,uiTokenAmount:{decimals:6,amount:String(amount)}});
  return {status:{confirmationStatus:'finalized',err:null,slot:11},tx:{slot:11,blockTime:500,meta:{
      err:null,preTokenBalances:[tokenBalance(1)],postTokenBalances:[tokenBalance(BigInt(intent.units)+1n)]
    },transaction:{signatures:[signature],message:{header:{numRequiredSignatures:1,numReadonlyUnsignedAccounts:3},
      accountKeys:keyList,instructions:[{programIdIndex:4,accounts:[1,3,2,0,5],data:encode58(raw)}]}}}};
}
test('base58 exact length and integer USDT amount',()=>{
  const leading=Buffer.alloc(32);leading[31]=255;
  assert.deepEqual(decode58(encode58(leading),32),leading);
  assert.equal(amountUnits('0.000001'),1n);
  assert.equal(formatUnits(amountUnits('12.345678')),'12.345678');
  for(const v of ['0','0.0000001','-1','1e3','NaN','1,000','12.3456789','001',12]) assert.throws(()=>amountUnits(v));
  assert.throws(()=>decode58('0xBAD',32));
});
test('wallet owner and deterministic ATA derivation',()=>{
  assert.equal(onCurve(decode58(owner,32)),true);
  assert.equal(onCurve(decode58(recipientAta,32)),false);
  assert.equal(merchantAta(owner),recipientAta);
  assert.throws(()=>merchantAta(SYSTEM));assert.throws(()=>merchantAta(recipientAta));
});
test('closed defaults and approved config validation',()=>{
  assert.equal(configFromEnv({}),null);
  assert.throws(()=>configFromEnv({RYDE_PAY_ENABLE:'approved'}));
  const env={RYDE_PAY_ENABLE:'approved',RYDE_PAY_NETWORK:NETWORK,RYDE_PAY_MINT:MINT,
    RYDE_PAY_RECIPIENT:owner,RYDE_PAY_RPC_URL:'https://rpc.invalid',RYDE_PAY_DATA_DIR:'/tmp/not-used'};
  assert.equal(configFromEnv(env).tokenAccount,recipientAta);
  for (const changes of [{RYDE_PAY_NETWORK:'devnet'},{RYDE_PAY_MINT:randomReference()},{RYDE_PAY_RPC_URL:'http://rpc.invalid'}]) {
    assert.throws(()=>configFromEnv({...env,...changes}));
  }
});
test('merchant RPC preflight fails on wrong cluster or frozen token account',async()=>{
  const good=async(method,params)=>{
    if(method==='getGenesisHash')return GENESIS;
    const key=params[0];let value;
    if(key===owner)value={owner:SYSTEM,executable:false};
    if(key===MINT)value={owner:TOKEN,data:{parsed:{type:'mint',info:{isInitialized:true,decimals:6}}}};
    if(key===recipientAta)value={owner:TOKEN,data:{parsed:{type:'account',info:{state:'initialized',owner,mint:MINT,tokenAmount:{decimals:6}}}}};
    return {value};
  };
  await checkMerchant(cfg,good);
  await assert.rejects(checkMerchant(cfg,async(m,p)=>m==='getGenesisHash'?'wrong':good(m,p)));
  await assert.rejects(checkMerchant(cfg,async(m,p)=>{
    const out=await good(m,p);
    if(p?.[0]===recipientAta)out.value.data.parsed.info.state='frozen';return out;
  }));
});
test('Solana Pay link is exactly recipient, SPL mint, integer-safe amount, unique reference',()=>{
  const url=new URL(transferUri(intent));assert.equal(url.protocol,'solana:');
  assert.equal(url.pathname,owner);assert.equal(url.searchParams.get('spl-token'),MINT);
  assert.equal(url.searchParams.get('amount'),'12.345678');assert.equal(url.searchParams.get('reference'),intent.reference);
  assert.throws(()=>transferUri({...intent,network:'devnet'}));assert.throws(()=>transferUri({...intent,units:'0'}));
});
test('accept exact checked transfer, reject unrelated/reused/mismatched proof',()=>{
  let {tx,status}=fixture();
  assert.equal(validateTransfer(intent,signature,tx,status).valid,true);
  const changes=[
    (t,s)=>{s.confirmationStatus='confirmed'},
    (t,s)=>{s.err={InstructionError:[0,'failure']}},
    t=>{t.meta.err={InstructionError:[0,'failure']}},
    t=>{t.slot=12},t=>{t.blockTime=99},t=>{t.blockTime=1001},
    t=>{t.transaction.signatures[0]=encode58(randomBytes(64))},
    t=>{t.transaction.message.accountKeys[5]=randomReference()},
    t=>{t.transaction.message.header.numReadonlyUnsignedAccounts=0},
    t=>{t.transaction.message.instructions[0].accounts=[1,3,2,0]},
    t=>{t.transaction.message.instructions[0].accounts=[1,3,2,0,5,5]},
    t=>{t.transaction.message.instructions.push(t.transaction.message.instructions[0])},
    t=>{const raw=decode58(t.transaction.message.instructions[0].data);raw.writeBigUInt64LE(10n,1);t.transaction.message.instructions[0].data=encode58(raw)},
    t=>{t.meta.preTokenBalances[0].mint=randomReference()},
    t=>{t.meta.postTokenBalances[0].owner=fakeWallet()},
    t=>{t.meta.postTokenBalances[0].uiTokenAmount.amount='0'},
    t=>{t.meta.postTokenBalances[0].uiTokenAmount.amount=String(BigInt(intent.units)+2n)},
    t=>{t.meta.postTokenBalances=[]}
  ];
  for(const change of changes){({tx,status}=fixture());change(tx,status);assert.equal(validateTransfer(intent,signature,tx,status).valid,false);}
});
test('strict nonchecked transfer verifies exact mint from balance records',()=>{
  const {tx,status}=fixture();
  const raw=Buffer.alloc(9);raw[0]=3;raw.writeBigUInt64LE(BigInt(intent.units),1);
  tx.transaction.message.instructions[0]={programIdIndex:4,accounts:[1,2,0,5],data:encode58(raw)};
  assert.equal(validateTransfer(intent,signature,tx,status).valid,true);
  tx.meta.postTokenBalances[0].mint=randomReference();
  assert.equal(validateTransfer(intent,signature,tx,status).valid,false);
});
test('persistent intent idempotency, signature claim and receipt replay protection',async t=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'ryde-pay-test-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const store=new Store(root);await store.init();
  const a=await store.issue(cfg,'demo-invoice-1','12.345678',900,100);
  await assert.rejects(store.issue(cfg,'demo-invoice-1','12.345678'));
  const b=await store.issue(cfg,'demo-invoice-2','12.345678',900,100);
  assert.notEqual(a.reference,b.reference);
  assert.notEqual(a.id,b.id);
  assert.deepEqual(await store.get(a.id),a);
  const {tx,status}=fixture();tx.transaction.message.accountKeys[5]=a.reference;const proof=validateTransfer(a,signature,tx,status);
  const first=await store.record(a.id,proof);
  assert.equal(first.state,'paid');
  assert.deepEqual(await store.record(a.id,proof),first);
  await assert.rejects(store.record(b.id,proof));
  tx.transaction.message.accountKeys[5]=b.reference;const secondProof=validateTransfer(b,signature,tx,status);
  assert.equal(await store.record(b.id,secondProof),null);
  assert.deepEqual(await new Store(root).receipt(a.id),first);
});
test('HTTP checkout disabled by default, client params cannot activate payment',async t=>{
  const server=makeServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
  const url='http://127.0.0.1:'+server.address().port;
  const page=await fetch(url+'/pay/?amount=99&demo=1');
  assert.equal(page.status,200);assert.match(await page.text(),/An authorized invoice link is required/);
  const res=await fetch(url+'/pay/api/intent',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({invoice:'f'.repeat(64),amount:'1',recipient:owner})});
  assert.equal(res.status,503);assert.equal((await res.json()).state,'unavailable');
  assert.equal((await fetch(url+'/pay/server.mjs')).status,404);
});
test('mocked HTTP route provides approved amount only and records finalized receipt',async t=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'ryde-pay-route-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const store=new Store(root);await store.init();
  const now=Math.floor(Date.now()/1000);const a=await store.issue(cfg,'demo-route-invoice','12.345678',900,now);
  let {tx,status}=fixture();tx.blockTime=now;tx.transaction.message.accountKeys[5]=a.reference;let seen=false;
  const rpc=async(method,params)=>{
    if(method==='getGenesisHash')return GENESIS;
    if(method==='getAccountInfo'){
      const key=params[0];if(key===owner)return {value:{owner:SYSTEM,executable:false}};
      if(key===MINT)return {value:{owner:TOKEN,data:{parsed:{type:'mint',info:{isInitialized:true,decimals:6}}}}};
      return {value:{owner:TOKEN,data:{parsed:{type:'account',info:{state:'initialized',owner,mint:MINT,tokenAmount:{decimals:6}}}}}};
    }
    if(method==='getSignatureStatuses')return {value:[status]};
    if(method==='getTransaction')return tx;
    if(method==='getSignaturesForAddress')return seen?[{signature,err:null}]:[];
    throw Error('Unexpected RPC call');
  };
  const server=makeServer({config:cfg,store,rpc});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
  const url='http://127.0.0.1:'+server.address().port;
  const post=(route,body)=>fetch(url+'/pay/api/'+route,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  const initial=await(await post('intent',{invoice:a.id,amount:'1000',recipient:'different'})).json();
  assert.equal(initial.amount,'12.345678');assert.equal(initial.state,'pending');assert.match(initial.uri,/^solana:/);
  seen=true;const result=await(await post('status',{invoice:a.id})).json();
  assert.equal(result.state,'paid');assert.equal(result.amount,'12.345678');
  assert.equal(result.signature,signature);
  const replay=await(await post('status',{invoice:a.id})).json();assert.deepEqual(replay,result);
});
