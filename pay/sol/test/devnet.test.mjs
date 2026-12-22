// Live end-to-end test on Solana DEVNET only (test SOL, no value). Skipped unless you opt in:
//   RYDE_SOL_DEVNET_TEST=1 node --test pay/sol/test/devnet.test.mjs
// It makes two throwaway keypairs in memory (never saved), airdrops 1 devnet SOL to the payer,
// pays a booking exactly as a Solana Pay wallet would (transfer + reference key), then runs the
// confirmer against the public devnet RPC until the booking shows paid. The devnet faucet is rate
// limited; if the airdrop fails, wait a while or use https://faucet.solana.com with the printed payer key.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { CLUSTERS, SYSTEM, encode58, decode58, checkCluster } from '../sol.mjs';
import { rpcClient } from '../../solana.mjs';
import { BookingStore } from '../bookings.mjs';
import { pollOnce } from '../confirmer.mjs';

const live = process.env.RYDE_SOL_DEVNET_TEST === '1';
const RPC = process.env.RYDE_SOL_DEVNET_RPC || CLUSTERS.devnet.rpc;

export function keypair() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  return { privateKey, publicKey: encode58(publicKey.export({ format: 'der', type: 'spki' }).subarray(-32)) };
}
const shortvec = n => { const out = []; do { let b = n & 0x7f; n >>= 7; if (n) b |= 0x80; out.push(b); } while (n); return Buffer.from(out); };

// Legacy transaction: SystemProgram.transfer(payer -> recipient, lamports) with the reference
// appended as a read-only non-signer key, as the Solana Pay spec tells wallets to do.
export function buildTransfer({ payer, recipient, reference, lamports, blockhash }) {
  const keys = [payer.publicKey, recipient, reference, SYSTEM];
  const data = Buffer.alloc(12); data.writeUInt32LE(2, 0); data.writeBigUInt64LE(BigInt(lamports), 4);
  const message = Buffer.concat([
    Buffer.from([1, 0, 2]), shortvec(keys.length), ...keys.map(k => decode58(k, 32)), decode58(blockhash, 32),
    shortvec(1), Buffer.from([3]), shortvec(3), Buffer.from([0, 1, 2]), shortvec(data.length), data
  ]);
  const signature = sign(null, message, payer.privateKey);
  return { signature: encode58(signature), wire: Buffer.concat([shortvec(1), signature, message]).toString('base64') };
}

const wait = ms => new Promise(r => setTimeout(r, ms));

test('devnet: a Solana Pay SOL payment marks the booking paid', { skip: !live && 'set RYDE_SOL_DEVNET_TEST=1 to run on devnet', timeout: 240000 }, async () => {
  const rpc = rpcClient(RPC);
  const payer = keypair(), shop = keypair();
  const config = { network: 'devnet', recipient: shop.publicKey, agentWebhook: null };
  await checkCluster(config, rpc);
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ryde-devnet-'));
  try {
    const store = await new BookingStore(path.join(dir, 'data')).init();
    const booking = await store.create(config, 'devnet_test_' + Date.now(), '0.01', 900);
    console.log('payer (devnet, throwaway):', payer.publicKey);
    const drop = await rpc('requestAirdrop', [payer.publicKey, 1_000_000_000]);
    for (let i = 0; i < 30; i++) {
      const s = (await rpc('getSignatureStatuses', [[drop]])).value[0];
      if (s?.confirmationStatus === 'confirmed' || s?.confirmationStatus === 'finalized') break;
      await wait(2000);
    }
    const { value: { blockhash } } = await rpc('getLatestBlockhash', [{ commitment: 'finalized' }]);
    const tx = buildTransfer({ payer, recipient: shop.publicKey, reference: booking.reference, lamports: booking.lamports, blockhash });
    assert.equal(await rpc('sendTransaction', [tx.wire, { encoding: 'base64', preflightCommitment: 'confirmed' }]), tx.signature);
    let state = 'pending';
    for (let i = 0; i < 60 && state !== 'paid'; i++) {
      await wait(3000);
      state = (await pollOnce(store, rpc, config))[0]?.state ?? 'paid';
    }
    assert.equal(state, 'paid');
    const paid = (await store.events()).find(e => e.type === 'booking.paid');
    assert.equal(paid.signature, tx.signature);
    console.log('devnet payment confirmed:', 'https://explorer.solana.com/tx/' + tx.signature + '?cluster=devnet');
  } finally { await rm(dir, { recursive: true, force: true }); }
});
