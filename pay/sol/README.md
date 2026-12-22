# Ryde One: pay with SOL, confirmed automatically

Each booking gets its own Solana Pay link. When the rider pays, this service sees the payment on
the chain, checks it, marks the booking paid, tells the agent and puts a card on the Studio HQ
dashboard. It uses the free public Solana RPC by polling. Helius webhooks are the paid upgrade.

**Draft. Devnet first. No real wallet, amount, client or key is in this code.**

## How it works

1. **Book.** `confirmer.mjs book` creates a booking: an opaque id (the rider's link), a short public
   ref like `RYDE-3F9A2C`, the exact amount in lamports, and a fresh random 32-byte **reference key**.
2. **Pay.** The rider opens `/pay/sol/?booking=<id>`. The page shows a Solana Pay link
   (`solana:<our wallet>?amount=…&reference=…`). Their wallet adds the reference key to the transfer.
3. **Watch.** Every few seconds the confirmer asks the RPC `getSignaturesForAddress(reference)`.
   Only this booking's payment can carry that key, so there is nothing else to match against.
4. **Check.** A payment counts only if it is finalized and successful, inside the booking window,
   one System Program transfer of the **exact** lamports to **our configured wallet**, with the
   reference as a read-only key, and our wallet's balance rose by exactly that amount. Wallet
   compute-budget and memo instructions are fine; anything else goes to review, not paid.
5. **Mark paid.** The receipt is written once and never changed. One signature can pay one booking.
6. **Tell people.** An event goes into `events.jsonl` in the data folder. If `RYDE_SOL_AGENT_WEBHOOK`
   is set, the event is POSTed there once (retried until delivered). The rider page updates itself.

Short or wrong payments raise a `booking.review` event instead. The page tells the rider not to pay again.

## Dashboard feed

`GET /ryde/api/events` (loopback) returns `{ cards, events }`. A card looks like:

```json
{ "source": "ryde", "tag": "Ryde", "column": "Done", "lamp": "on",
  "text": "Ride RYDE-3F9A2C paid · 0.75 SOL", "who": "Payments",
  "link": "https://explorer.solana.com/tx/<signature>?cluster=devnet" }
```

Created bookings land in **Doing**, paid ones in **Done** (green lamp), problems in **Needs Tumi** (red lamp).
These match the Task Wall columns and lamps in `new-one` `design/studio-hq`.
Cards and events carry no names, phone numbers or the rider's link id.

## Run it on devnet

Node 22+, no packages. Keep the data folder outside the repo with mode 0700.

```sh
node --test pay/sol/test/sol.test.mjs                        # mock RPC, no network
RYDE_SOL_DEVNET_TEST=1 node --test pay/sol/test/devnet.test.mjs   # live devnet, throwaway keys

export RYDE_SOL_ENABLE=approved RYDE_SOL_NETWORK=devnet
export RYDE_SOL_RECIPIENT=<a devnet wallet public key> RYDE_SOL_DATA_DIR=~/.ryde-sol
RYDE_SOL_APPROVE_BOOKING=yes RYDE_SOL_BOOKING_KEY=test_booking_01 RYDE_SOL_AMOUNT=0.01 \
  node pay/sol/confirmer.mjs book                            # prints the ref and the rider link id
node pay/sol/server.mjs                                       # page + API + confirmer on 127.0.0.1:8789
```

| Setting | Meaning |
|---|---|
| `RYDE_SOL_ENABLE=approved` | Off unless set |
| `RYDE_SOL_NETWORK` | `devnet` (default) or `mainnet-beta` |
| `RYDE_SOL_MAINNET=approved` | Second switch, needed for mainnet only |
| `RYDE_SOL_RECIPIENT` | Receiving wallet **public** key. Never a private key |
| `RYDE_SOL_RPC_URL` | Optional. Defaults to the free public RPC for the network |
| `RYDE_SOL_DATA_DIR` | Private folder for bookings, receipts and events |
| `RYDE_SOL_AGENT_WEBHOOK` | Optional HTTPS (or loopback) URL to ping the agent |
| `RYDE_SOL_POLL_SECONDS` | 3 to 300, default 10 |

## Before real money

- Founder sign-off, then `RYDE_SOL_NETWORK=mainnet-beta` and `RYDE_SOL_MAINNET=approved`.
- Receiving wallet confirmed by the owner out of band. The amount in SOL agreed per invoice
  (SOL price moves; there is no conversion here).
- Put the service behind an approved HTTPS proxy with rate limits. It binds to loopback only.
- The public RPC is rate limited. For many bookings use a paid RPC or Helius webhooks.
- QR code: the page shows the wallet link and a copy button. A QR needs a small QR library
  (for example the free, MIT `qrcode` package), added only with approval.
- The USDT checkout in `pay/` stays as it is; this module is separate.
