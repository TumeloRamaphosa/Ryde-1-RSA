# Ryde One — reviewed Solana Pay checkout

**Code review only. No live merchant wallet, invoice, receipt, payment or public deployment is included.**
The old preview accepted payment totals from query parameters and displayed an address even without an approved invoice. Do not deploy that branch or reuse its payment screenshots / watcher as evidence. This independent module deliberately accepts only server-issued, expiring invoice intents.

## Run disabled preview and tests

Node 22+; built-in modules only. From repository root:

```sh
node --test pay/test/checkout.test.mjs
node pay/server.mjs
# open http://127.0.0.1:8788/pay/
```

The public route is /pay/. Without an opaque invoice ID it displays a disabled screen. A static file host alone cannot activate payment. Wallet link and copy are available only for an authorized intent: /pay/?invoice=<opaque-id>. Client amount, receiver, name, memo, demo flags and network query overrides are not accepted. No browser wallet secrets, payment recipient, real invoice, exchange rate, or internal URLs in source control.

## Owner-controlled payment configuration (DO NOT run until approved)

- Confirm finalized invoice amount, tax, underlying service scope, and any separate departure or ride charges. Never treat the underlying historical invoice or a separately approved service fee as the same charge. Obtain the **exact USDT amount** approved for settlement; USD and ZAR quotes are not USDT amounts. There is no FX conversion or price guarantee.
- Verify the merchant native wallet owner public key and control with the finance owner **out of band**. Confirm the receiving associated token account is initialized and unfrozen. Never paste private keys or recovery phrases in the app, chat or source.
- In the authorized host's private local environment, set `RYDE_PAY_ENABLE=approved` only after owner approval; `RYDE_PAY_NETWORK=mainnet-beta`; `RYDE_PAY_MINT=Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB` (Solana Tether USD₮); `RYDE_PAY_RECIPIENT` to verified native merchant wallet, `RYDE_PAY_RPC_URL` to trusted HTTPS RPC service, and `RYDE_PAY_DATA_DIR` to a 0700 private directory outside the repository and web root. USDT SPL only; native SOL is for network fees, not the invoice. Startup checks RPC genesis hash, mint, wallet and ATA.
- Finance alone supplies `RYDE_PAY_APPROVE_INVOICE=yes`, `RYDE_PAY_INVOICE_KEY` (an opaque stable internal key, never customer PII), `RYDE_PAY_APPROVED_USDT` (exact positive decimal with max six fractional digits), optionally `RYDE_PAY_TTL_SECONDS` (60–3600; default 900). Run `node pay/server.mjs issue` and share the generated opaque link **only** with the intended payer after explicit approval. The link is a bearer capability. Keep it out of public logs, Notion public pages and referrers. Repeated issuance of the same internal key is rejected; expired/abandoned requests require finance reconciliation and explicit replacement, not automatic refresh.
- Run `node pay/server.mjs serve`. Service binds loopback only. Deployment requires a founder-approved HTTPS reverse proxy, restrictive access, rate limiting, access log redaction, storage backup, and independent code/security and wallet compatibility review. Do not expose the data folder or RPC credentials. Do not add these variables to git or front-end bundles.

### API contract for passenger/staff integration

Both endpoints accept same-origin JSON POST only. `/pay/api/intent` accepts `{"invoice":"<opaque-id>"}`, `/pay/api/status` accepts the same with optional `"signature"`. Other keys are ignored. A missing or invalid invoice/config is unavailable. A valid, not-yet-paid intent returns the approved amount and state + deadline; the URI is actionable only in pending state. If a reference has been seen but the exact finalized transfer cannot be proven, state is review (do not request a repeat transfer). Expired intents cannot generate a wallet URI but can be reconciled using evidence from within the original validity window. Payment status becomes paid only after exact finalized proof is durably persisted. Staff may display the result, not override it. No client-supplied status, no manually toggled paid state.

## Verification model

Solana Pay [transfer request](https://docs.solanapay.com/spec) includes native recipient owner key, SPL token mint, exact decimal amount, unique 32-byte reference, and generic label/message. The service uses trusted mainnet RPC [getTransaction](https://solana.com/developers/docs/rpc/http/gettransaction), signature statuses, and unique-reference lookup; a transaction being found alone is not a receipt. Verifies finalized success, signature and slot, time window, raw top-level SPL Token transfer instruction, exact recipient associated token account, unique read-only reference account, asset and decimals, integer balance delta, and exact amount. The strict validator intentionally rejects unsupported wallet layouts, multiple referenced transfers, missing metadata, time-window mismatches, and ambiguous evidence. These require manual reconciliation. An atomic persistent signature claim prevents the same signature being attributed to another intent; intent receipts are immutable. Files are intended for a single service instance on local filesystem; production needs operational recovery, backups and payment ledger audit.

## Limits and acceptance

- Ten local unit/integration tests cover a mock RPC and synthetic wallets/transactions only. No real RPC request, transfer, payment, signature, settlement, live wallet test, or deployment performed. PDA derivation and strict transaction matching need independent SDK comparison and compatible-wallet smoke tests before real funds.
- Direct Solana Pay mobile wallet link + copy only. Legacy QR images are deliberately not copied; adding audited local QR renderer and independent visual/accessibility testing remains a follow-up. Browser wallet support varies.
- Exact transfer request only: no partial/split payments, overpayments, direct wallet transfers lacking the unique reference, cross-chain, token extensions, wallet-generated multiple transfer layouts, refunds, provider automatic retry or automatic quote refreshing.
- Payment confirmation is a chain receipt, not a statutory tax invoice or accounting settlement. Finance must reconcile the approved service invoice and any additional fees; human oversight for exceptions.
- Reference lookup is limited to 20 signatures; malicious/multiple references or temporary RPC errors require manual reconciliation. Add authenticated operations review, monitoring and durable production storage before a public launch.
