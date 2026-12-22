// Mock-RPC tests: synthetic wallets and transactions only. No network, no funds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { SYSTEM, COMPUTE_BUDGET, CLUSTERS, encode58, solToLamports, formatSol, solTransferUri,
  solConfigFromEnv, checkCluster, validateSolTransfer } from '../sol.mjs';
import { randomReference } from '../../solana.mjs';
import { BookingStore } from '../bookings.mjs';
import { pollOnce } from '../confirmer.mjs';
import { cardsFromEvents, eventToCard } from '../feed.mjs';
import { makeSolServer } from '../server.mjs';

const wallet = () => encode58(generateKeyPairSync('ed25519').publicKey.export({ format: 'der', type: 'spki' }).subarray(-32));
const recipient = wallet();
const config = { network: 'devnet', recipient, agentWebhook: 'http://127.0.0.1:9/agent' };
const sig = () => encode58(randomBytes(64));

// Shape of getTransaction(json) for a wallet-built Solana Pay SOL transfer:
// keys = [payer(signer, writable), recipient(writable), reference(readonly), SystemProgram(readonly)]
function payment(booking, { lamports = booking.lamports, to = booking.recipient, blockTime = booking.issuedAt + 30,
  slot = 77, extra = [], refWritable = false, received } = {}) {
  const payer = wallet();
  const data = Buffer.alloc(12); data.writeUInt32LE(2, 0); data.writeBigUInt64LE(BigInt(lamports), 4);
  const accountKeys = refWritable ? [payer, to, booking.reference, SYSTEM] : [payer, to, booking.reference, SYSTEM];
  const instructions = [{ programIdIndex: 3, accounts: [0, 1, 2], data: encode58(data) }];
  for (const ix of extra) { accountKeys.push(ix.program); instructions.unshift({ programIdIndex: accountKeys.length - 1, accounts: [], data: ix.data }); }
  const signature = sig();
  const gain = BigInt(received ?? lamports);
  return { signature, status: { confirmationStatus: 'finalized', err: null, slot }, tx: { slot, blockTime,
    meta: { err: null, preBalances: [5e9, 1000, 0, 1, 1], postBalances: [5e9 - Number(lamports) - 5000, 1000 + Number(gain), 0, 1, 1] },
    transaction: { signatures: [signature], message: {
      header: { numRequiredSignatures: 1, numReadonlySignedAccounts: 0, numReadonlyUnsignedAccounts: refWritable ? 1 : accountKeys.length - 2 },
      accountKeys, instructions } } } };
}
function mockRpc() {
  const byRef = new Map(), txs = new Map();
  const rpc = async (method, params) => {
    if (method === 'getGenesisHash') return CLUSTERS.devnet.genesis;
    if (method === 'getSignaturesForAddress') return (byRef.get(params[0]) || []).map(signature => ({ signature, err: null }));
    if (method === 'getSignatureStatuses') return { value: params[0].map(s => txs.get(s)?.status ?? null) };
    if (method === 'getTransaction') return txs.get(params[0])?.tx ?? null;
    throw new Error('unexpected ' + method);
  };
  rpc.add = (booking, p) => { byRef.set(booking.reference, [...(byRef.get(booking.reference) || []), p.signature]); txs.set(p.signature, p); };
  return rpc;
}
async function tempStore() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ryde-sol-'));
  return { store: await new BookingStore(path.join(dir, 'data')).init(), done: () => rm(dir, { recursive: true, force: true }) };
}

test('SOL amounts are exact lamports', () => {
  assert.equal(solToLamports('1.25'), 1250000000n);
  assert.equal(solToLamports('0.000000001'), 1n);
  assert.equal(formatSol(1250000000n), '1.25');
  for (const bad of ['0', '-1', '1e3', '01', '1.0000000001', 1, '1,5']) assert.throws(() => solToLamports(bad));
});

test('Solana Pay URL carries wallet, amount and a fresh reference, and no token mint', () => {
  const b = { network: 'devnet', recipient, reference: randomReference(), lamports: '1250000000', ref: 'RYDE-ABC123' };
  const u = new URL(solTransferUri(b));
  assert.equal(u.protocol, 'solana:');
  assert.equal(u.pathname, recipient);
  assert.equal(u.searchParams.get('amount'), '1.25');
  assert.equal(u.searchParams.get('reference'), b.reference);
  assert.equal(u.searchParams.get('spl-token'), null);
  assert.notEqual(randomReference(), randomReference());
});

test('config is off by default, devnet first, mainnet needs a second switch', async () => {
  assert.equal(solConfigFromEnv({}), null);
  const env = { RYDE_SOL_ENABLE: 'approved', RYDE_SOL_RECIPIENT: recipient, RYDE_SOL_DATA_DIR: '/tmp/x' };
  const c = solConfigFromEnv(env);
  assert.equal(c.network, 'devnet');
  assert.equal(c.rpcUrl, 'https://api.devnet.solana.com/');
  assert.throws(() => solConfigFromEnv({ ...env, RYDE_SOL_NETWORK: 'mainnet-beta' }));
  assert.equal(solConfigFromEnv({ ...env, RYDE_SOL_NETWORK: 'mainnet-beta', RYDE_SOL_MAINNET: 'approved' }).network, 'mainnet-beta');
  assert.throws(() => solConfigFromEnv({ ...env, RYDE_SOL_RPC_URL: 'http://rpc.invalid' }));
  assert.throws(() => solConfigFromEnv({ ...env, RYDE_SOL_AGENT_WEBHOOK: 'http://agent.example' }));
  assert.throws(() => solConfigFromEnv({ ...env, RYDE_SOL_RECIPIENT: SYSTEM }));
  await checkCluster(c, async () => CLUSTERS.devnet.genesis);
  await assert.rejects(checkCluster(c, async () => CLUSTERS['mainnet-beta'].genesis));
});

test('validator accepts only the exact referenced transfer to our wallet', () => {
  const b = { network: 'devnet', recipient, reference: randomReference(), lamports: '1250000000', issuedAt: 1000, expiresAt: 2800 };
  const ok = payment(b);
  assert.equal(validateSolTransfer(b, ok.signature, ok.tx, ok.status).valid, true);
  const budget = payment(b, { extra: [{ program: COMPUTE_BUDGET, data: encode58(Buffer.from([2, 0x40, 0x0d, 0x03, 0])) }] });
  assert.equal(validateSolTransfer(b, budget.signature, budget.tx, budget.status).valid, true, 'compute budget ix tolerated');
  const cases = {
    'short amount': payment(b, { lamports: 1249999999 }),
    'other wallet': payment(b, { to: wallet() }),
    'too late': payment(b, { blockTime: 2801 }),
    'balance mismatch': payment(b, { received: 1 }),
    'writable reference': payment(b, { refWritable: true }),
    'unknown program': payment(b, { extra: [{ program: wallet(), data: encode58(Buffer.from([1])) }] })
  };
  for (const [name, p] of Object.entries(cases)) assert.equal(validateSolTransfer(b, p.signature, p.tx, p.status).valid, false, name);
  const p = payment(b);
  assert.equal(validateSolTransfer(b, p.signature, p.tx, { ...p.status, confirmationStatus: 'confirmed' }).valid, false, 'not finalized');
  assert.equal(validateSolTransfer(b, p.signature, { ...p.tx, meta: { ...p.tx.meta, err: { x: 1 } } }, p.status).valid, false, 'failed tx');
});

test('confirmer marks the booking paid, emits one event and pings the agent once', async () => {
  const { store, done } = await tempStore();
  try {
    const now = 1_800_000_000, rpc = mockRpc(), sent = [];
    const send = async (url, init) => { sent.push(JSON.parse(init.body)); return { ok: true }; };
    const b = await store.create(config, 'booking_0001', '0.75', 1800, now);
    assert.match(b.ref, /^RYDE-[0-9A-F]{6}$/);
    assert.deepEqual((await pollOnce(store, rpc, config, { now: now + 5, send })).map(r => r.state), ['pending']);
    rpc.add(b, payment(b, { blockTime: now + 20 }));
    const [r] = await pollOnce(store, rpc, config, { now: now + 40, send });
    assert.equal(r.state, 'paid');
    assert.equal(store.status(b, await store.receipt(b.id), now + 41), 'paid');
    assert.equal(sent.length, 1);
    assert.equal(sent[0].type, 'booking.paid');
    assert.equal(sent[0].amountSol, '0.75');
    assert.equal(JSON.stringify(sent[0]).includes(b.id), false, 'event never leaks the booking link id');
    assert.deepEqual(await pollOnce(store, rpc, config, { now: now + 60, send }), [], 'paid booking no longer polled');
    assert.equal(sent.length, 1, 'no second ping');
    const [card] = cardsFromEvents(await store.events());
    assert.equal(card.column, 'Done');
    assert.equal(card.text, 'Ride ' + b.ref + ' paid · 0.75 SOL');
    assert.ok(card.link.endsWith('?cluster=devnet'));
    await assert.rejects(store.create(config, 'booking_0001', '0.75', 1800, now), /already has a payment request/);
  } finally { await done(); }
});

test('wrong amount goes to review, a later exact payment still confirms, and one signature pays one booking', async () => {
  const { store, done } = await tempStore();
  try {
    const now = 1_800_000_000, rpc = mockRpc(), send = async () => ({ ok: true });
    const a = await store.create(config, 'booking_A001', '1', 1800, now);
    const short = payment(a, { lamports: 900000000, blockTime: now + 10 });
    rpc.add(a, short);
    assert.equal((await pollOnce(store, rpc, config, { now: now + 20, send }))[0].state, 'review');
    assert.equal(eventToCard((await store.events()).at(-1)).column, 'Needs Tumi');
    const good = payment(a, { blockTime: now + 30 });
    rpc.add(a, good);
    assert.equal((await pollOnce(store, rpc, config, { now: now + 40, send }))[0].state, 'paid');
    const b = await store.create(config, 'booking_B001', '1', 1800, now);
    const proof = validateSolTransfer({ ...b, reference: a.reference }, good.signature, good.tx, good.status);
    await assert.rejects(store.markPaid(b.id, proof, now + 50), 'proof for another reference is refused');
  } finally { await done(); }
});

test('rider API shows the Solana Pay link while pending and the receipt once paid; feed serves cards', async () => {
  const { store, done } = await tempStore();
  const server = makeSolServer({ store, config });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const now = Math.floor(Date.now() / 1000), rpc = mockRpc();
    const b = await store.create(config, 'booking_C001', '2.5', 1800, now - 10);
    const ask = () => fetch(base + '/pay/sol/api/booking', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ booking: b.id }) }).then(r => r.json());
    let view = await ask();
    assert.equal(view.state, 'pending');
    assert.ok(view.uri.startsWith('solana:' + recipient + '?amount=2.5'));
    rpc.add(b, payment(b, { blockTime: now }));
    await pollOnce(store, rpc, config, { now: now + 5, send: async () => ({ ok: false }) });
    view = await ask();
    assert.equal(view.state, 'paid');
    assert.equal(view.uri, undefined);
    const feed = await fetch(base + '/ryde/api/events').then(r => r.json());
    assert.equal(feed.cards[0].column, 'Done');
    assert.equal((await fetch(base + '/pay/sol/api/booking', { method: 'POST', body: '{"booking":"nope"}' })).status, 404);
    assert.equal((await fetch(base + '/pay/sol/')).status, 200);
  } finally { server.close(); await done(); }
});
