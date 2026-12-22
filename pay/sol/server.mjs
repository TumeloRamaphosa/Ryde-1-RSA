// Ryde One SOL checkout: rider page, booking status API, dashboard feed, and the poll confirmer
// in one loopback process. Put it behind an approved HTTPS proxy before anyone outside uses it.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { solConfigFromEnv, checkCluster, solTransferUri, formatSol, CLUSTERS } from './sol.mjs';
import { rpcClient } from '../solana.mjs';
import { BookingStore } from './bookings.mjs';
import { pollOnce } from './confirmer.mjs';
import { cardsFromEvents } from './feed.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const files = { '/pay/sol/': ['index.html', 'text/html'], '/pay/sol/app.js': ['app.js', 'text/javascript'],
  '/pay/sol/styles.css': ['../styles.css', 'text/css'] };

export function bookingView(store, booking, receipt, now = Math.floor(Date.now() / 1000)) {
  const state = store.status(booking, receipt, now);
  const base = { ref: booking.ref, amountSol: formatSol(booking.lamports), network: CLUSTERS[booking.network].label,
    expiresAt: new Date(booking.expiresAt * 1000).toISOString(), state };
  if (state === 'paid') return { ...base, signature: receipt.signature, paidAt: new Date(receipt.blockTime * 1000).toISOString() };
  if (state === 'pending') return { ...base, uri: solTransferUri(booking) };
  return base;
}

export function makeSolServer({ store, config }) {
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'");
    const send = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(body)); };
    const url = new URL(req.url, 'http://127.0.0.1');
    try {
      if (req.method === 'GET' && files[url.pathname]) {
        const [name, mime] = files[url.pathname];
        res.writeHead(200, { 'Content-Type': mime + '; charset=utf-8' });
        res.end(await readFile(path.join(dir, name)));
        return;
      }
      if (req.method === 'POST' && url.pathname === '/pay/sol/api/booking') {
        let raw = '';
        for await (const chunk of req) { raw += chunk; if (raw.length > 2048) throw new Error('Too large'); }
        const id = JSON.parse(raw || '{}').booking;
        const booking = store && await store.get(id);
        if (!booking || booking.network !== config.network || booking.recipient !== config.recipient) { send(404, { state: 'unavailable' }); return; }
        send(200, bookingView(store, booking, await store.receipt(booking.id)));
        return;
      }
      // Dashboard feed: cards for the Task Wall plus raw events. Loopback only, like the whole service.
      if (req.method === 'GET' && url.pathname === '/ryde/api/events') {
        const events = await store.events(url.searchParams.get('since'));
        send(200, { cards: cardsFromEvents(await store.events()), events });
        return;
      }
      send(404, { state: 'unavailable' });
    } catch { send(503, { state: 'review', detail: 'Check unavailable. If you already paid, do not pay again.' }); }
  });
}

async function main() {
  const config = solConfigFromEnv(process.env);
  if (!config) throw new Error('Disabled. Set RYDE_SOL_ENABLE=approved in the private environment.');
  const store = await new BookingStore(config.dataDir).init();
  const rpc = rpcClient(config.rpcUrl);
  await checkCluster(config, rpc);
  const port = Number(process.env.PORT || 8789);
  makeSolServer({ store, config }).listen(port, '127.0.0.1', () => console.log('Ryde SOL checkout on loopback, ' + config.network));
  const tick = async () => { try { await pollOnce(store, rpc, config); } finally { setTimeout(tick, config.pollSeconds * 1000); } };
  tick();
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main().catch(e => { console.error('SOL checkout stopped: ' + e.message); process.exitCode = 1; });
