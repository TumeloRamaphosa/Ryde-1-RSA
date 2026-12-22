const $ = id => document.getElementById(id);
const id = new URLSearchParams(location.search).get('booking');
if (location.search) history.replaceState(null, '', location.pathname);
const labels = { pending: 'Awaiting payment', paid: 'Paid · booking confirmed', expired: 'Payment window closed',
  review: 'Payment being checked', unavailable: 'Booking not found' };
const notes = { pending: 'Pay the exact amount with a Solana Pay wallet. We confirm it on the chain.',
  paid: 'Thank you. Your payment is confirmed on the Solana chain and your driver has been told.',
  expired: 'Do not pay on this link. If you already paid, your Ryde One team will check it.',
  review: 'We saw a payment that needs a quick check. Please do not pay again.',
  unavailable: 'Open the payment link your Ryde One team sent you.' };
let uri = null, timer = null;
function render(d) {
  $('state').textContent = labels[d.state] || labels.unavailable;
  $('ref').textContent = d.ref || '—';
  $('network').textContent = d.network || '—';
  $('amount').textContent = d.amountSol ? d.amountSol + ' SOL' : '—';
  $('expires').textContent = d.expiresAt ? new Date(d.expiresAt).toLocaleString() : '—';
  $('detail').textContent = d.detail || notes[d.state] || notes.unavailable;
  uri = d.state === 'pending' && typeof d.uri === 'string' && d.uri.startsWith('solana:') ? d.uri : null;
  $('wallet').hidden = !uri;
  if (uri) $('wallet-link').href = uri; else $('wallet-link').removeAttribute('href');
  $('receipt').hidden = d.state !== 'paid';
  $('receipt').textContent = d.state === 'paid' ? 'Transaction ' + d.signature : '';
  if (d.state !== 'pending' && timer) { clearInterval(timer); timer = null; }
}
async function refresh() {
  if (!/^[a-f0-9]{64}$/.test(id || '')) { render({ state: 'unavailable' }); return; }
  try {
    const r = await fetch('./api/booking', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      cache: 'no-store', body: JSON.stringify({ booking: id }) });
    render(await r.json());
  } catch { render({ state: 'review', detail: 'Check unavailable right now. If you already paid, do not pay again.' }); }
}
$('copy-uri').addEventListener('click', async () => {
  if (!uri) return;
  try { await navigator.clipboard.writeText(uri); $('detail').textContent = 'Link copied. Open it in your Solana wallet.'; }
  catch { $('detail').textContent = 'Copy unavailable. Use Open wallet.'; }
});
refresh();
timer = setInterval(refresh, 5000);
