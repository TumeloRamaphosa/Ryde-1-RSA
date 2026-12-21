import { createHash, randomBytes } from 'node:crypto';

// Public protocol identifiers, not merchant credentials.
// https://docs.solanapay.com/spec | https://tether.to/en/supported-protocols/
export const NETWORK = 'mainnet-beta';
export const GENESIS = '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d';
export const MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';
export const DECIMALS = 6;
export const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
export const ATA = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL';
export const SYSTEM = '11111111111111111111111111111111';
const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export function encode58(bytes) {
  let n = 0n;
  for (const b of bytes) n = n * 256n + BigInt(b);
  let result = '';
  while (n) { result = alphabet[Number(n % 58n)] + result; n /= 58n; }
  for (const b of bytes) { if (b !== 0) break; result = '1' + result; }
  return result;
}
export function decode58(str, length) {
  if (typeof str !== 'string' || !str.length || str.length > 100) throw new Error('Invalid base58');
  let n = 0n;
  for (const ch of str) {
    const i = alphabet.indexOf(ch);
    if (i < 0) throw new Error('Invalid base58');
    n = n * 58n + BigInt(i);
  }
  const bytes = [];
  while (n) { bytes.unshift(Number(n & 255n)); n >>= 8n; }
  for (const ch of str) { if (ch !== '1') break; bytes.unshift(0); }
  if (length !== undefined && bytes.length !== length) throw new Error('Unexpected key length');
  return Buffer.from(bytes);
}
export function amountUnits(amount) {
  if (typeof amount !== 'string' || !/^(?:0|[1-9][0-9]{0,11})(?:\.[0-9]{1,6})?$/.test(amount))
    throw new Error('Enter an exact USDT decimal amount (maximum six fractional digits)');
  const [whole, frac = ''] = amount.split('.');
  const units = BigInt(whole) * 1000000n + BigInt(frac.padEnd(6, '0'));
  if (units <= 0n || units > 18446744073709551615n) throw new Error('Amount out of range');
  return units;
}
export function formatUnits(units) {
  const n = BigInt(units), s = (n % 1000000n).toString().padStart(6, '0').replace(/0+$/, '');
  return String(n / 1000000n) + (s ? '.' + s : '');
}
export function randomReference() { return encode58(randomBytes(32)); }

// PDA derivation per SPL ATA program; no private keys or signing. Reject decompression
// of any point on Edwards25519 when deriving a program address.
const P = (1n << 255n) - 19n;
const mod = n => ((n % P) + P) % P;
function pow(a, e) { let r = 1n; for (a = mod(a); e > 0n; e >>= 1n, a = mod(a*a)) if (e & 1n) r = mod(r*a); return r; }
const D = mod(-121665n * pow(121666n, P - 2n));
export function onCurve(data) {
  if (data.length !== 32) return false;
  const b = Buffer.from(data);
  const sign = b[31] >> 7; b[31] &= 127;
  let y = 0n;
  for (let i = 31; i >= 0; i--) y = (y << 8n) + BigInt(b[i]);
  if (y >= P) return false;
  const ys = mod(y*y), denom = mod(D*ys + 1n);
  if (denom === 0n) return false;
  const x2 = mod((ys-1n) * pow(denom, P-2n));
  return x2 === 0n ? sign === 0 : pow(x2, (P-1n)/2n) === 1n;
}
export function merchantAta(owner) {
  const ownerBytes = decode58(owner, 32), tokenBytes = decode58(TOKEN, 32),
    mintBytes = decode58(MINT, 32), program = decode58(ATA, 32);
  if (owner === SYSTEM || !onCurve(ownerBytes)) throw new Error('Merchant must be a native wallet public key');
  for (let bump = 255; bump >= 0; bump--) {
    const digest = createHash('sha256').update(Buffer.concat([
      ownerBytes, tokenBytes, mintBytes, Buffer.from([bump]), program, Buffer.from('ProgramDerivedAddress')
    ])).digest();
    if (!onCurve(digest)) return encode58(digest);
  }
  throw new Error('Unable to derive token account');
}
export function transferUri(intent) {
  if (intent.network !== NETWORK || intent.mint !== MINT) throw new Error('Wrong network or token');
  decode58(intent.recipient, 32); decode58(intent.reference, 32);
  if (merchantAta(intent.recipient) !== intent.tokenAccount) throw new Error('Wrong token account');
  const amount = formatUnits(intent.units);
  if (amountUnits(amount).toString() !== intent.units) throw new Error('Invalid units');
  return 'solana:' + intent.recipient + '?' + new URLSearchParams({
    amount, 'spl-token': MINT, reference: intent.reference,
    label: 'Ryde One', message: 'Approved service invoice'
  }).toString();
}
export function configFromEnv(env) {
  if (env.RYDE_PAY_ENABLE !== 'approved') return null;
  if (env.RYDE_PAY_NETWORK !== NETWORK || env.RYDE_PAY_MINT !== MINT) throw new Error('Explicit Solana mainnet USD₮ configuration required');
  if (!env.RYDE_PAY_RECIPIENT || !env.RYDE_PAY_RPC_URL || !env.RYDE_PAY_DATA_DIR)
    throw new Error('Payment server configuration incomplete');
  const rpc = new URL(env.RYDE_PAY_RPC_URL);
  if (rpc.protocol !== 'https:') throw new Error('HTTPS RPC required');
  return { network: NETWORK, mint:MINT, recipient:env.RYDE_PAY_RECIPIENT,
    tokenAccount:merchantAta(env.RYDE_PAY_RECIPIENT), rpcUrl:rpc.href, dataDir:env.RYDE_PAY_DATA_DIR };
}
export function rpcClient(url) {
  return async (method, params = []) => {
    const response = await fetch(url, {
      method:'POST', headers:{'Content-Type':'application/json'}, redirect:'error',
      signal:AbortSignal.timeout(10000), body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})
    });
    if (!response.ok) throw new Error('RPC unavailable');
    const body = await response.json();
    if (body.error || !('result' in body)) throw new Error('RPC unavailable');
    return body.result;
  };
}
export async function checkMerchant(config, rpc) {
  if (await rpc('getGenesisHash') !== GENESIS) throw new Error('RPC does not match Solana mainnet');
  const lookup = key => rpc('getAccountInfo',[key,{encoding:'jsonParsed',commitment:'finalized'}]);
  const [owner, mint, account] = await Promise.all([lookup(config.recipient),lookup(MINT),lookup(config.tokenAccount)]);
  if (owner?.value?.owner !== SYSTEM || owner.value.executable) throw new Error('Merchant wallet must be a native account');
  const mintInfo = mint?.value?.data?.parsed?.info;
  if (mint?.value?.owner !== TOKEN || mint?.value?.data?.parsed?.type !== 'mint' ||
    mintInfo?.decimals !== DECIMALS || mintInfo?.isInitialized !== true) throw new Error('Unverified USDT mint');
  const accountInfo = account?.value?.data?.parsed?.info;
  if (account?.value?.owner !== TOKEN || account?.value?.data?.parsed?.type !== 'account' ||
    accountInfo?.owner !== config.recipient || accountInfo?.mint !== MINT ||
    accountInfo?.state !== 'initialized' || accountInfo?.tokenAmount?.decimals !== DECIMALS)
    throw new Error('Merchant associated USDT account must be initialized and unfrozen');
}

// Verify exact referenced SPL transfer, token account ownership/mint and exact integer balance delta.
export function validateTransfer(intent, signature, tx, status) {
  const fail = reason => ({ valid:false, reason });
  try {
    if (intent.network !== NETWORK || intent.mint !== MINT || merchantAta(intent.recipient) !== intent.tokenAccount)
      return fail('Intent configuration mismatch');
    decode58(signature,64);
    if (status?.confirmationStatus !== 'finalized' || status.err !== null) return fail('Not finalized successfully');
    if (!tx || tx.meta?.err !== null || tx.slot !== status.slot || tx.transaction?.signatures?.[0] !== signature)
      return fail('Transaction not verified');
    if (!Number.isSafeInteger(tx.blockTime) || tx.blockTime < intent.issuedAt || tx.blockTime > intent.expiresAt)
      return fail('Transaction outside approved payment window');
    const msg = tx.transaction.message;
    const staticKeys = msg.accountKeys;
    const keys = [...staticKeys, ...(tx.meta.loadedAddresses?.writable || []), ...(tx.meta.loadedAddresses?.readonly || [])];
    if (keys.some(k => typeof k !== 'string') || new Set(keys).size !== keys.length) return fail('Unexpected account key format');
    const destIndex = keys.indexOf(intent.tokenAccount), refIndex = keys.indexOf(intent.reference);
    if (destIndex < 0 || refIndex < 0) return fail('Destination/reference missing');
    const readonlyUnsignedStart = staticKeys.length - msg.header.numReadonlyUnsignedAccounts;
    // Lookup-table references are intentionally unsupported pending wallet compatibility tests.
    if (!Number.isInteger(msg.header.numReadonlyUnsignedAccounts) || !Number.isInteger(msg.header.numRequiredSignatures) ||
      refIndex < readonlyUnsignedStart || refIndex >= staticKeys.length || refIndex < msg.header.numRequiredSignatures)
      return fail('Reference must be a read-only non-signer');
    let matched = 0;
    for (const ix of msg.instructions) {
      if (keys[ix.programIdIndex] !== TOKEN) continue;
      const data = decode58(ix.data);
      if (data.length < 1) continue;
      const checked = data[0] === 12;
      if (!(checked || data[0] === 3)) continue;
      const destinationPosition = checked ? 2 : 1;
      if (ix.accounts[destinationPosition] !== destIndex && !ix.accounts.includes(refIndex)) continue;
      const baseCount = checked ? 4 : 3;
      if (ix.accounts[destinationPosition] !== destIndex ||
        ix.accounts.length !== baseCount + 1 || ix.accounts[baseCount] !== refIndex ||
        data.length !== (checked ? 10 : 9) ||
        (checked && (keys[ix.accounts[1]] !== MINT || data[9] !== DECIMALS)) ||
        data.readBigUInt64LE(1).toString() !== intent.units) return fail('Transfer instruction mismatch');
      matched++;
    }
    if (matched !== 1) return fail('Exactly one referenced transfer required');
    const balance = (arr, index) => (arr || []).find(b => b.accountIndex === index);
    const before = balance(tx.meta.preTokenBalances,destIndex), after = balance(tx.meta.postTokenBalances,destIndex);
    if (!before || !after || [before,after].some(b => b.mint !== MINT || b.owner !== intent.recipient ||
      b.uiTokenAmount?.decimals !== DECIMALS || (b.programId && b.programId !== TOKEN))) return fail('Token balance identity mismatch');
    if (BigInt(after.uiTokenAmount.amount)-BigInt(before.uiTokenAmount.amount) !== BigInt(intent.units))
      return fail('Exact received amount mismatch');
    return {valid:true, signature, slot:tx.slot, blockTime:tx.blockTime, units:intent.units, reference:intent.reference, recipient:intent.recipient, mint:intent.mint, network:intent.network, tokenAccount:intent.tokenAccount};
  } catch { return fail('Malformed transaction evidence'); }
}
