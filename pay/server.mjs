import { createServer } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile, link, unlink, stat, realpath } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { amountUnits, formatUnits, randomReference, transferUri, configFromEnv,
  rpcClient, checkMerchant, validateTransfer, decode58 } from './solana.mjs';

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const idPattern = /^[a-f0-9]{64}$/;
const ZERO = { network:'Solana mainnet', asset:'USDT', state:'unavailable' };
const hash = v => createHash('sha256').update(v).digest('hex');

async function readJson(filename) {
  try { return JSON.parse(await readFile(filename,'utf8')); }
  catch(e) { if (e.code === 'ENOENT') return null; throw e; }
}
// Full record becomes visible at once; no overwrite. Hard link is atomic on same filesystem.
async function createJson(filename,value) {
  const tmp = filename + '.' + randomBytes(8).toString('hex') + '.tmp';
  await writeFile(tmp, JSON.stringify(value) + '\n', {mode:0o600,flag:'wx'});
  try { await link(tmp,filename); return true; }
  catch(e) { if(e.code === 'EEXIST') return false; throw e; }
  finally { await unlink(tmp); }
}
export class Store {
  constructor(root) { this.root = path.resolve(root); }
  async init() {
    const sourceRoot=path.dirname(moduleDir);
    if (this.root === sourceRoot || this.root.startsWith(sourceRoot + path.sep))
      throw new Error('Private payment data must be outside the source tree');
    await mkdir(this.root,{recursive:true,mode:0o700});
    this.root=await realpath(this.root);
    if (this.root === sourceRoot || this.root.startsWith(sourceRoot + path.sep))
      throw new Error('Private payment data must be outside the source tree');
    if ((await stat(this.root)).mode & 0o077) throw new Error('Private payment data requires mode 0700');
    for (const name of ['intents','invoice-locks','receipts','signature-locks']) {
      const dir=path.join(this.root,name);
      await mkdir(dir,{mode:0o700,recursive:true});
      if ((await stat(dir)).mode & 0o077) throw new Error('Private payment data requires mode 0700');
    }
  }
  file(type,key) {
    if(!idPattern.test(key)) throw new Error('Invalid record key');
    return path.join(this.root,type,key+'.json');
  }
  async issue(config, invoiceKey, amount, ttlSeconds=900, now=Math.floor(Date.now()/1000)) {
    if (typeof invoiceKey !== 'string' || !/^[A-Za-z0-9_-]{8,128}$/.test(invoiceKey)) throw new Error('Opaque stable invoice key required');
    if (!Number.isInteger(ttlSeconds) || ttlSeconds < 60 || ttlSeconds > 3600) throw new Error('Invalid validity window');
    const units=amountUnits(amount).toString();
    const id=randomBytes(32).toString('hex');
    const intent={ id, network:config.network, mint:config.mint, recipient:config.recipient,
      tokenAccount:config.tokenAccount, reference:randomReference(), units, issuedAt:now, expiresAt:now+ttlSeconds };
    transferUri(intent); // validate server-issued configuration before persisting
    const reserved = await createJson(this.file('invoice-locks',hash(invoiceKey)),{id,issuedAt:now});
    if (!reserved) throw new Error('Invoice already has an intent. Reconcile it; do not recreate automatically.');
    if (!await createJson(this.file('intents',id),intent)) throw new Error('Intent collision; manual recovery required');
    return intent;
  }
  get(id) { return idPattern.test(id || '') ? readJson(this.file('intents',id)) : null; }
  receipt(id) { return readJson(this.file('receipts',id)); }
  async record(id, proof) {
    const intent=await this.get(id);
    if (!intent || !proof.valid || !sameConfig(proof,intent) || proof.reference!==intent.reference || proof.units!==intent.units ||
       proof.blockTime<intent.issuedAt || proof.blockTime>intent.expiresAt) throw new Error('No validated proof for this intent');
    const record={state:'paid', signature:proof.signature, slot:proof.slot, blockTime:proof.blockTime, units:proof.units};
    const current=await this.receipt(id);
    if(current) return current.signature===record.signature ? current : null;
    const claimFile=this.file('signature-locks',hash(proof.signature));
    if (!await createJson(claimFile,{id})) {
      const claim=await readJson(claimFile);
      if (claim?.id!==id) return null;
    }
    if (await createJson(this.file('receipts',id),record)) return record;
    const existing=await this.receipt(id);
    return existing?.signature===record.signature ? existing : null;
  }
}
function sameConfig(intent, config) {
  return intent?.network===config?.network && intent?.mint===config?.mint &&
    intent?.recipient===config?.recipient && intent?.tokenAccount===config?.tokenAccount;
}
async function verify(rpc,intent,signature) {
  try { decode58(signature,64); } catch { return {valid:false,reason:'Invalid transaction signature'}; }
  const s=await rpc('getSignatureStatuses',[[signature],{searchTransactionHistory:true}]);
  const status=s?.value?.[0];
  if(status?.confirmationStatus!=='finalized') return {valid:false,reason:'Awaiting finality or signature not found'};
  const tx=await rpc('getTransaction',[signature,{commitment:'finalized',encoding:'json',maxSupportedTransactionVersion:0}]);
  return validateTransfer(intent,signature,tx,status);
}
function view(intent, receipt, now=Math.floor(Date.now()/1000)) {
  const base={asset:'USDT',network:'Solana mainnet',amount:formatUnits(intent.units),
    expiresAt:new Date(intent.expiresAt*1000).toISOString(), reference:intent.reference};
  if(receipt?.state==='paid') return {...base,state:'paid',signature:receipt.signature,slot:receipt.slot,
    paidAt:new Date(receipt.blockTime*1000).toISOString()};
  if(now>intent.expiresAt) return {...base,state:'expired'};
  return {...base,state:'pending',uri:transferUri(intent)};
}
async function readBody(req) {
  if (!String(req.headers['content-type']||'').startsWith('application/json')) throw new Error('JSON required');
  let size=0, body='';
  for await(const chunk of req) {
    size+=chunk.length; if (size>4096) throw new Error('Request too large'); body+=chunk;
  }
  return JSON.parse(body);
}
export function makeServer({config=null,store=null,rpc=null}={}) {
  let busy=false;
  const requireConfig = config && store && rpc;
  const server = createServer(async (req,res) => {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    const send = (code,obj) => { res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj)); };
    const route = new URL(req.url,'http://127.0.0.1').pathname;
    if(req.method==='GET' && ['/pay/','/pay/index.html','/pay/app.js','/pay/styles.css'].includes(route)) {
      const name=route.endsWith('/')?'index.html':route.split('/').pop();
      const mime=name.endsWith('.html')?'text/html':name.endsWith('.js')?'text/javascript':'text/css';
      try {res.writeHead(200,{'Content-Type':mime+'; charset=utf-8'}); res.end(await readFile(path.join(moduleDir,name)));} catch{res.end();}
      return;
    }
    if(req.method!=='POST'||!['/pay/api/intent','/pay/api/status'].includes(route)) {send(404,{state:'unavailable'});return;}
    if (!requireConfig) {send(503,ZERO);return;}
    if(req.headers['sec-fetch-site'] && !['same-origin','none'].includes(req.headers['sec-fetch-site'])) {send(403,ZERO);return;}
    try {
      const body=await readBody(req);
      if (!idPattern.test(body?.invoice || '')) {send(404,ZERO);return;}
      const intent=await store.get(body.invoice);
      if (!intent || !sameConfig(intent,config)) {send(404,ZERO);return;}
      const old=await store.receipt(intent.id);
      if (old) {send(200,view(intent,old));return;}
      if (busy) {send(429,{state:'review',detail:'Verification busy; retry shortly.'});return;}
      busy=true;
      try {
        // No RPC proof means no paid badge. Only discover transactions by this unique reference.
        await checkMerchant(config,rpc);
        let signatures;
        if (route.endsWith('/status') && body.signature !== undefined) {
          if (typeof body.signature!=='string') {send(400,{state:'review'});return;}
          signatures=[body.signature.trim()];
        } else {
          const list=await rpc('getSignaturesForAddress',[intent.reference,{commitment:'confirmed',limit:20}]);
          if (!Array.isArray(list)) throw new Error('Invalid reference lookup');
          signatures=[...new Set(list.filter(s=>s.err===null).map(s=>s.signature))];
        }
        const proofs=[];
        for (const sig of signatures) {
          const proof=await verify(rpc,intent,sig);
          if(proof.valid) proofs.push(proof);
        }
        if(proofs.length>1) {send(200,{...view(intent,null),state:'review',detail:'Multiple valid transfers require reconciliation; do not pay again.'});return;}
        if(proofs.length===1) {
          const receipt=await store.record(intent.id,proofs[0]);
          if (!receipt) {send(200,{...view(intent,null),state:'review',detail:'Transaction already attributed; manual reconciliation required.'});return;}
          send(200,view(intent,receipt));return;
        }
        const current=view(intent,null);
        // Unknown evidence is not a failure to receive funds.
        if(body.signature || signatures.length) {send(200,{...current,state:'review',detail:'No exact finalized receipt yet. Do not resend; request a review.'});return;}
        send(200,current);
      } finally {busy=false;}
    } catch {
      send(503,{state:'review',detail:'Verification unavailable. Do not resend; contact support.'});
    }
  });
  server.requestTimeout=15000; server.headersTimeout=10000; server.maxHeadersCount=50;
  return server;
}
async function main() {
  const env=process.env, config=configFromEnv(env), command=process.argv[2]||'serve';
  let store=null,rpc=null;
  if(config){store=new Store(config.dataDir);await store.init();rpc=rpcClient(config.rpcUrl);await checkMerchant(config,rpc);}
  if(command==='issue') {
    if(!config||env.RYDE_PAY_APPROVE_INVOICE!=='yes') throw new Error('Founder approval and verified configuration required');
    const intent=await store.issue(config,env.RYDE_PAY_INVOICE_KEY,env.RYDE_PAY_APPROVED_USDT,
      Number(env.RYDE_PAY_TTL_SECONDS||900));
    // Print only to the authorized operator terminal; never include this link in public logs.
    console.log('/pay/?invoice='+intent.id);
    return;
  }
  if(command!=='serve') throw new Error('Unknown command');
  const port=Number(env.PORT||8788);
  if(!Number.isInteger(port)||port<1024||port>65535) throw new Error('Invalid port');
  makeServer({config,store,rpc}).listen(port,'127.0.0.1',()=>console.log('Pay checkout listening on loopback; '+(config?'configured':'disabled')));
}
if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) main().catch(()=>{console.error('Payment service failed closed. Verify configuration locally; do not share secrets.');process.exitCode=1;});
