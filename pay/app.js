const $ = id => document.getElementById(id);
const id = new URLSearchParams(location.search).get('invoice');
// Avoid unnecessary retention of the opaque invoice access token in browser history.
if(location.search) history.replaceState(null, '', location.pathname);
const wallet = $('wallet'), agreement = $('agreement'), link = $('wallet-link'), copy = $('copy-uri');
let currentUri=null, expiry=0;
function updateWallet() {
  const actionable=!!currentUri && agreement.checked && Date.now()<=expiry;
  link.setAttribute('aria-disabled',String(!actionable));
  link.tabIndex=actionable?0:-1;copy.disabled=!actionable;
  if(actionable) link.href=currentUri; else link.removeAttribute('href');
}
function render(data) {
  const labels={pending:'Awaiting payment',paid:'Finalized receipt verified',expired:'Payment window expired',
    review:'Payment review needed',unavailable:'Checkout not available'};
  $('state').textContent=labels[data.state]||labels.unavailable;
  $('amount').textContent=typeof data.amount==='string'?data.amount+' USDT':'—';
  $('expires').textContent=data.expiresAt?new Date(data.expiresAt).toLocaleString():'—';
  expiry=Date.parse(data.expiresAt||'');
  const uri=data.uri;
  // Only an approved response can enable the wallet. There are no URL-parameter overrides.
  currentUri=data.state==='pending'&&typeof uri==='string'&&uri.startsWith('solana:')?uri:null;
  wallet.hidden=!currentUri;
  $('check-panel').hidden=!['pending','review','expired'].includes(data.state)||!id;
  $('receipt').hidden=data.state!=='paid';
  $('receipt').textContent=data.state==='paid'?'Finalized transaction: '+data.signature+' · Slot '+data.slot:'';
  const fallback={pending:'Your approved service total is locked until the displayed time.',
    paid:'The exact transfer has been verified against this invoice.',
    expired:'Do not send funds on this expired request. If you paid, check your receipt or contact support.',
    review:'No confirmed receipt is available yet. If you paid, do not send again.',
    unavailable:'Request the approved invoice link from your Ryde One team. No payment is enabled.'};
  $('detail').textContent=data.detail||fallback[data.state]||fallback.unavailable;
  updateWallet();
}
async function request(route,signature) {
  if(!/^[a-f0-9]{64}$/.test(id||'')) {render({state:'unavailable'});return;}
  $('check').disabled=true;
  if(route==='status'){currentUri=null;updateWallet();}
  try {
    const body={invoice:id};if(signature)body.signature=signature;
    const response=await fetch('./api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},
      credentials:'same-origin',cache:'no-store',referrerPolicy:'no-referrer',body:JSON.stringify(body)});
    render(await response.json());
  } catch {render({state:'review',detail:'Verification unavailable. If you already paid, do not resend.'});}
  finally {$('check').disabled=false;}
}
agreement.addEventListener('change',updateWallet);
copy.addEventListener('click',async()=>{
  if(copy.disabled||!currentUri)return;
  try {await navigator.clipboard.writeText(currentUri);$('detail').textContent='Solana Pay link copied. Open your compatible wallet and review the transaction.';}
  catch {$('detail').textContent='Copy unavailable. Use Open wallet if supported.';}
});
link.addEventListener('click',event=>{updateWallet();if(link.getAttribute('aria-disabled')==='true')event.preventDefault();});
$('check').addEventListener('click',()=>request('status',$('signature').value.trim()));
setInterval(()=>{if(currentUri&&Date.now()>expiry){currentUri=null;wallet.hidden=true;$('state').textContent='Payment window expired';$('detail').textContent='Do not use an expired wallet link. Check the receipt or request assistance.';updateWallet();}},1000);
request('intent');
