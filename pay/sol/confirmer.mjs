// Poll-based payment confirmer: free public RPC, no webhooks needed.
// Each tick: for every open booking, look up transactions that carry its reference key,
// verify one exact finalized transfer to our wallet, mark the booking paid, emit an event,
// and ping the agent webhook if one is set. Helius webhooks can replace polling later.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { solConfigFromEnv, checkCluster, validateSolTransfer, solTransferUri, formatSol } from './sol.mjs';
import { rpcClient } from '../solana.mjs';
import { BookingStore } from './bookings.mjs';

export async function verifySignature(rpc, booking, signature) {
  const s = await rpc('getSignatureStatuses', [[signature], { searchTransactionHistory: true }]);
  const status = s?.value?.[0];
  if (status?.confirmationStatus !== 'finalized') return { valid: false, reason: 'Not finalized yet', waiting: true };
  const tx = await rpc('getTransaction', [signature, { commitment: 'finalized', encoding: 'json', maxSupportedTransactionVersion: 0 }]);
  return validateSolTransfer(booking, signature, tx, status);
}

export async function checkBooking(store, rpc, booking, now) {
  const list = await rpc('getSignaturesForAddress', [booking.reference, { commitment: 'confirmed', limit: 20 }]);
  if (!Array.isArray(list)) throw new Error('Invalid reference lookup');
  const signatures = [...new Set(list.filter(s => s.err === null).map(s => s.signature))];
  if (!signatures.length) return { ref: booking.ref, state: 'pending' };
  const proofs = [], rejected = [];
  let waiting = false;
  for (const sig of signatures) {
    const proof = await verifySignature(rpc, booking, sig);
    if (proof.valid) proofs.push(proof);
    else if (proof.waiting) waiting = true;
    else rejected.push(proof.reason);
  }
  if (proofs.length === 1) {
    const receipt = await store.markPaid(booking.id, proofs[0], now);
    if (receipt) return { ref: booking.ref, state: 'paid', signature: receipt.signature };
    await store.flagReview(booking.id, 'Signature already used for another booking', now);
    return { ref: booking.ref, state: 'review' };
  }
  if (proofs.length > 1) {
    await store.flagReview(booking.id, 'More than one valid payment; do not ask the rider to pay again', now);
    return { ref: booking.ref, state: 'review' };
  }
  if (waiting) return { ref: booking.ref, state: 'pending', detail: 'Payment seen, waiting for finality' };
  await store.flagReview(booking.id, rejected[0] || 'Payment seen but not exact', now);
  return { ref: booking.ref, state: 'review' };
}

// Deliver paid and review events to the agent once each. Failures retry on the next tick.
export async function notifyAgent(store, webhook, send = fetch) {
  if (!webhook) return 0;
  let delivered = 0;
  for (const event of await store.events()) {
    if (!['booking.paid', 'booking.review'].includes(event.type) || await store.wasNotified(event.id)) continue;
    try {
      const res = await send(webhook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, redirect: 'error',
        signal: AbortSignal.timeout(8000), body: JSON.stringify(event) });
      if (res.ok && await store.markNotified(event.id)) delivered++;
    } catch { /* retry next tick */ }
  }
  return delivered;
}

export async function pollOnce(store, rpc, config, { now = Math.floor(Date.now() / 1000), send } = {}) {
  const results = [];
  for (const booking of await store.pending(now)) {
    try { results.push(await checkBooking(store, rpc, booking, now)); }
    catch { results.push({ ref: booking.ref, state: 'pending', detail: 'RPC unavailable; will retry' }); }
  }
  await notifyAgent(store, config.agentWebhook, send);
  return results;
}

async function main() {
  const env = process.env, command = process.argv[2] || 'watch';
  const config = solConfigFromEnv(env);
  if (!config) throw new Error('Disabled. Set RYDE_SOL_ENABLE=approved in the private environment.');
  const store = await new BookingStore(config.dataDir).init();
  const rpc = rpcClient(config.rpcUrl);
  await checkCluster(config, rpc);
  if (command === 'book') {
    // Creating a payment request needs an explicit yes from the person running it.
    if (env.RYDE_SOL_APPROVE_BOOKING !== 'yes') throw new Error('Set RYDE_SOL_APPROVE_BOOKING=yes to create a payment request');
    const booking = await store.create(config, env.RYDE_SOL_BOOKING_KEY, env.RYDE_SOL_AMOUNT, Number(env.RYDE_SOL_TTL_SECONDS || 1800));
    console.log(JSON.stringify({ ref: booking.ref, amountSol: formatSol(booking.lamports), network: booking.network,
      bookingId: booking.id, solanaPay: solTransferUri(booking) }, null, 2));
    return;
  }
  if (command !== 'watch') throw new Error('Commands: watch | book');
  console.log('Watching ' + config.network + ' bookings every ' + config.pollSeconds + 's');
  let stopping = false;
  process.on('SIGINT', () => { stopping = true; });
  while (!stopping) {
    for (const r of await pollOnce(store, rpc, config)) if (r.state !== 'pending') console.log(r.ref + ' ' + r.state);
    await new Promise(done => setTimeout(done, config.pollSeconds * 1000));
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main().catch(e => { console.error('Confirmer stopped: ' + e.message); process.exitCode = 1; });
