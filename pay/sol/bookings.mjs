// Booking store for SOL payments: one file per booking, immutable receipts, append-only event log.
// Holds no client names, phone numbers or invoice details: a booking is an opaque id, a short
// public ref, an amount and a reference key. Keep the data folder outside the repo and web root.
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile, appendFile, link, unlink, stat, realpath } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { solToLamports, formatSol, randomReference, solTransferUri } from './sol.mjs';

const sourceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const idPattern = /^[a-f0-9]{64}$/;
const hash = v => createHash('sha256').update(v).digest('hex');

async function readJson(file) {
  try { return JSON.parse(await readFile(file, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return null; throw e; }
}
// Create once, never overwrite: hard link is atomic on one filesystem.
async function createJson(file, value) {
  const tmp = file + '.' + randomBytes(8).toString('hex') + '.tmp';
  await writeFile(tmp, JSON.stringify(value) + '\n', { mode: 0o600, flag: 'wx' });
  try { await link(tmp, file); return true; }
  catch (e) { if (e.code === 'EEXIST') return false; throw e; }
  finally { await unlink(tmp); }
}
const inside = (root, dir) => root === dir || root.startsWith(dir + path.sep);

export class BookingStore {
  constructor(root) { this.root = path.resolve(root); }
  async init() {
    if (inside(this.root, sourceRoot)) throw new Error('Payment data must live outside the source tree');
    await mkdir(this.root, { recursive: true, mode: 0o700 });
    this.root = await realpath(this.root);
    if (inside(this.root, sourceRoot)) throw new Error('Payment data must live outside the source tree');
    if ((await stat(this.root)).mode & 0o077) throw new Error('Payment data folder needs mode 0700');
    for (const name of ['bookings', 'booking-locks', 'receipts', 'signature-locks', 'notified']) {
      await mkdir(path.join(this.root, name), { recursive: true, mode: 0o700 });
    }
    return this;
  }
  file(type, key) {
    if (!idPattern.test(key)) throw new Error('Invalid record key');
    return path.join(this.root, type, key + '.json');
  }
  get eventsFile() { return path.join(this.root, 'events.jsonl'); }

  // bookingKey is an internal opaque key (e.g. a booking row id), never a name or phone number.
  async create(config, bookingKey, amountSol, ttlSeconds = 1800, now = Math.floor(Date.now() / 1000)) {
    if (typeof bookingKey !== 'string' || !/^[A-Za-z0-9_-]{8,128}$/.test(bookingKey)) throw new Error('Opaque booking key required');
    if (!Number.isInteger(ttlSeconds) || ttlSeconds < 60 || ttlSeconds > 86400) throw new Error('Invalid payment window');
    const lamports = solToLamports(amountSol).toString();
    const id = randomBytes(32).toString('hex');
    const booking = { id, ref: 'RYDE-' + randomBytes(3).toString('hex').toUpperCase(), network: config.network,
      recipient: config.recipient, reference: randomReference(), lamports, issuedAt: now, expiresAt: now + ttlSeconds };
    solTransferUri(booking); // validate before saving
    if (!await createJson(this.file('booking-locks', hash(bookingKey)), { id, issuedAt: now }))
      throw new Error('This booking already has a payment request. Reconcile it; do not recreate.');
    if (!await createJson(this.file('bookings', id), booking)) throw new Error('Booking id collision');
    await this.emit({ type: 'booking.created', ref: booking.ref, network: booking.network,
      amountSol: formatSol(lamports), expiresAt: new Date(booking.expiresAt * 1000).toISOString() }, now);
    return booking;
  }
  get(id) { return idPattern.test(id || '') ? readJson(this.file('bookings', id)) : null; }
  receipt(id) { return readJson(this.file('receipts', id)); }

  async pending(now = Math.floor(Date.now() / 1000), graceSeconds = 600) {
    const out = [];
    for (const name of await readdir(path.join(this.root, 'bookings'))) {
      if (!name.endsWith('.json')) continue;
      const booking = await this.get(name.slice(0, -5));
      if (!booking || await this.receipt(booking.id)) continue;
      // Keep looking a little past expiry: a payment signed in time can finalize late.
      if (now <= booking.expiresAt + graceSeconds) out.push(booking);
    }
    return out;
  }

  status(booking, receipt, now = Math.floor(Date.now() / 1000)) {
    if (receipt?.state === 'paid') return 'paid';
    if (receipt?.state === 'review') return 'review';
    return now > booking.expiresAt ? 'expired' : 'pending';
  }

  // Record a validated proof once. A signature can only ever pay one booking.
  async markPaid(id, proof, now = Math.floor(Date.now() / 1000)) {
    const booking = await this.get(id);
    if (!booking || !proof?.valid || proof.reference !== booking.reference || proof.lamports !== booking.lamports ||
      proof.recipient !== booking.recipient || proof.network !== booking.network ||
      proof.blockTime < booking.issuedAt || proof.blockTime > booking.expiresAt) throw new Error('No validated proof for this booking');
    const current = await this.receipt(id);
    if (current) return current.signature === proof.signature ? current : null;
    const claim = this.file('signature-locks', hash(proof.signature));
    if (!await createJson(claim, { id }) && (await readJson(claim))?.id !== id) return null;
    const record = { state: 'paid', signature: proof.signature, slot: proof.slot, blockTime: proof.blockTime, lamports: proof.lamports };
    if (!await createJson(this.file('receipts', id), record)) {
      const existing = await this.receipt(id);
      return existing?.signature === record.signature ? existing : null;
    }
    await this.emit({ type: 'booking.paid', ref: booking.ref, network: booking.network, amountSol: formatSol(booking.lamports),
      signature: proof.signature, slot: proof.slot, paidAt: new Date(proof.blockTime * 1000).toISOString() }, now);
    return record;
  }

  async flagReview(id, reason, now = Math.floor(Date.now() / 1000)) {
    const booking = await this.get(id);
    if (!booking) return;
    const key = hash('review:' + id);
    if (await createJson(this.file('notified', key), { at: now }))
      await this.emit({ type: 'booking.review', ref: booking.ref, network: booking.network, reason: String(reason).slice(0, 120) }, now);
  }

  // Append-only JSON lines: the dashboard and agents read this, nothing writes it but the store.
  async emit(event, now = Math.floor(Date.now() / 1000)) {
    const line = { v: 1, id: randomBytes(8).toString('hex'), at: new Date(now * 1000).toISOString(), ...event };
    await appendFile(this.eventsFile, JSON.stringify(line) + '\n', { mode: 0o600 });
    return line;
  }
  async events(sinceId = null) {
    let text = '';
    try { text = await readFile(this.eventsFile, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    const all = text.split('\n').filter(Boolean).map(l => JSON.parse(l));
    if (!sinceId) return all;
    const i = all.findIndex(e => e.id === sinceId);
    return i < 0 ? all : all.slice(i + 1);
  }
  async markNotified(eventId) {
    if (!/^[a-f0-9]{16}$/.test(eventId)) throw new Error('Invalid event id');
    return createJson(this.file('notified', hash('event:' + eventId)), { at: Date.now() });
  }
  async wasNotified(eventId) { return !!await readJson(this.file('notified', hash('event:' + eventId))); }
}
