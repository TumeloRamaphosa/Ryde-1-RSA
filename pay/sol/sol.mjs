// Native SOL payments for Ryde One bookings (Solana Pay transfer requests).
// No private keys, no signing, no client data. The receiving wallet comes from config only.
// Spec: https://docs.solanapay.com/spec
import { encode58, decode58, randomReference, onCurve } from '../solana.mjs';

export { encode58, decode58, randomReference };

export const SYSTEM = '11111111111111111111111111111111';
export const COMPUTE_BUDGET = 'ComputeBudget111111111111111111111111111111';
export const MEMO_V1 = 'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo';
export const MEMO_V2 = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';
// Public cluster identifiers and free public RPC endpoints (rate limited, fine for polling a few bookings).
export const CLUSTERS = {
  devnet: { genesis: 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG', rpc: 'https://api.devnet.solana.com', label: 'Solana devnet' },
  'mainnet-beta': { genesis: '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d', rpc: 'https://api.mainnet-beta.solana.com', label: 'Solana mainnet' }
};
const LAMPORTS = 1000000000n;

export function solToLamports(amount) {
  if (typeof amount !== 'string' || !/^(?:0|[1-9][0-9]{0,9})(?:\.[0-9]{1,9})?$/.test(amount))
    throw new Error('Enter an exact SOL decimal amount (maximum nine fractional digits)');
  const [whole, frac = ''] = amount.split('.');
  const lamports = BigInt(whole) * LAMPORTS + BigInt(frac.padEnd(9, '0'));
  if (lamports <= 0n || lamports > 18446744073709551615n) throw new Error('Amount out of range');
  return lamports;
}
export function formatSol(lamports) {
  const n = BigInt(lamports), f = (n % LAMPORTS).toString().padStart(9, '0').replace(/0+$/, '');
  return String(n / LAMPORTS) + (f ? '.' + f : '');
}

export function assertWallet(key) {
  const bytes = decode58(key, 32);
  if (key === SYSTEM || !onCurve(bytes)) throw new Error('Receiving wallet must be a native wallet public key');
  return key;
}

// Solana Pay transfer request for native SOL: no spl-token parameter.
export function solTransferUri(booking) {
  if (!CLUSTERS[booking.network]) throw new Error('Unknown network');
  assertWallet(booking.recipient);
  decode58(booking.reference, 32);
  const amount = formatSol(booking.lamports);
  if (solToLamports(amount).toString() !== booking.lamports) throw new Error('Invalid amount');
  return 'solana:' + booking.recipient + '?' + new URLSearchParams({
    amount, reference: booking.reference, label: 'Ryde One', message: 'Ryde One booking ' + booking.ref
  }).toString();
}

// Config is read from the private environment of the host that runs the confirmer.
// Mainnet needs a second, explicit switch so a test setup can never take real funds by mistake.
export function solConfigFromEnv(env) {
  if (env.RYDE_SOL_ENABLE !== 'approved') return null;
  const network = env.RYDE_SOL_NETWORK || 'devnet';
  if (!CLUSTERS[network]) throw new Error('RYDE_SOL_NETWORK must be devnet or mainnet-beta');
  if (network === 'mainnet-beta' && env.RYDE_SOL_MAINNET !== 'approved')
    throw new Error('Mainnet needs RYDE_SOL_MAINNET=approved after founder sign-off');
  if (!env.RYDE_SOL_RECIPIENT || !env.RYDE_SOL_DATA_DIR) throw new Error('Set RYDE_SOL_RECIPIENT and RYDE_SOL_DATA_DIR');
  const rpc = new URL(env.RYDE_SOL_RPC_URL || CLUSTERS[network].rpc);
  if (rpc.protocol !== 'https:') throw new Error('HTTPS RPC required');
  let agentWebhook = null;
  if (env.RYDE_SOL_AGENT_WEBHOOK) {
    const hook = new URL(env.RYDE_SOL_AGENT_WEBHOOK);
    const loopback = hook.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(hook.hostname);
    if (hook.protocol !== 'https:' && !loopback) throw new Error('Agent webhook must be HTTPS or loopback');
    agentWebhook = hook.href;
  }
  const poll = Number(env.RYDE_SOL_POLL_SECONDS || 10);
  if (!Number.isInteger(poll) || poll < 3 || poll > 300) throw new Error('RYDE_SOL_POLL_SECONDS must be 3 to 300');
  return { network, recipient: assertWallet(env.RYDE_SOL_RECIPIENT), rpcUrl: rpc.href,
    dataDir: env.RYDE_SOL_DATA_DIR, agentWebhook, pollSeconds: poll };
}

export async function checkCluster(config, rpc) {
  if (await rpc('getGenesisHash') !== CLUSTERS[config.network].genesis) throw new Error('RPC does not match ' + config.network);
}

// Accept only: one System Program transfer of the exact lamports to the configured wallet,
// carrying the booking reference as a read-only non-signer key; finalized, successful, inside
// the booking window; and the wallet's balance rose by exactly that amount. Compute budget and
// memo instructions from wallets are tolerated; anything else is sent to manual review.
export function validateSolTransfer(booking, signature, tx, status) {
  const fail = reason => ({ valid: false, reason });
  try {
    decode58(signature, 64);
    if (status?.confirmationStatus !== 'finalized' || status.err !== null) return fail('Not finalized successfully');
    if (!tx || tx.meta?.err !== null || tx.slot !== status.slot || tx.transaction?.signatures?.[0] !== signature)
      return fail('Transaction not verified');
    if (!Number.isSafeInteger(tx.blockTime) || tx.blockTime < booking.issuedAt || tx.blockTime > booking.expiresAt)
      return fail('Transaction outside booking payment window');
    const msg = tx.transaction.message, staticKeys = msg.accountKeys;
    const keys = [...staticKeys, ...(tx.meta.loadedAddresses?.writable || []), ...(tx.meta.loadedAddresses?.readonly || [])];
    if (keys.some(k => typeof k !== 'string') || new Set(keys).size !== keys.length) return fail('Unexpected account key format');
    const dest = keys.indexOf(booking.recipient), ref = keys.indexOf(booking.reference);
    if (dest < 0 || ref < 0) return fail('Wallet or reference missing');
    if (dest < msg.header.numRequiredSignatures) return fail('Receiving wallet signed the transaction');
    const readonlyUnsignedStart = staticKeys.length - msg.header.numReadonlyUnsignedAccounts;
    if (ref < readonlyUnsignedStart || ref >= staticKeys.length || ref < msg.header.numRequiredSignatures)
      return fail('Reference must be a read-only non-signer');
    let matched = 0;
    for (const ix of msg.instructions) {
      const program = keys[ix.programIdIndex];
      if (program === COMPUTE_BUDGET || program === MEMO_V1 || program === MEMO_V2) {
        if (ix.accounts.includes(dest) || ix.accounts.includes(ref)) return fail('Unexpected use of wallet or reference');
        continue;
      }
      if (program !== SYSTEM) return fail('Unsupported instruction; manual review');
      const data = decode58(ix.data);
      const isTransfer = data.length === 12 && data.readUInt32LE(0) === 2;
      if (!isTransfer) return fail('Unsupported system instruction; manual review');
      if (ix.accounts[1] !== dest || ix.accounts.length !== 3 || ix.accounts[2] !== ref)
        return fail('Transfer does not match booking');
      if (data.readBigUInt64LE(4).toString() !== booking.lamports) return fail('Transfer amount mismatch');
      matched++;
    }
    if (matched !== 1) return fail('Exactly one referenced transfer required');
    const pre = tx.meta.preBalances?.[dest], post = tx.meta.postBalances?.[dest];
    if (!Number.isSafeInteger(pre) || !Number.isSafeInteger(post)) return fail('Balance evidence missing');
    if (BigInt(post) - BigInt(pre) !== BigInt(booking.lamports)) return fail('Exact received amount mismatch');
    return { valid: true, signature, slot: tx.slot, blockTime: tx.blockTime, lamports: booking.lamports,
      reference: booking.reference, recipient: booking.recipient, network: booking.network };
  } catch { return fail('Malformed transaction evidence'); }
}
