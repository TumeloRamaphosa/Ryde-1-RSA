# Ryde One — Airport & chauffeur operation (review)

A single-origin review build for the passenger journey, airport operations desk and Solana USDT settlement. All passenger and staff records are synthetic. No client information, passport scans, booking identifiers, client pricing or merchant address is committed.

## Run the review

Requires Node.js 20+ (no dependency install). From the repository root:

```bash
node preview.mjs
# Open http://127.0.0.1:8787/
node --test airport-staff/dispatch.test.mjs intake/ride/tests/ride.test.cjs pay/test/checkout.test.mjs tests/integration.test.mjs
```

| Entry | Purpose |
|---|---|
| `/` | Role-based service portal |
| `/intake/ride/` | Passenger arrival, departure or city ride request; simulated service progression |
| `/airport-staff/` | Role switching for dispatcher, escort and chauffeur; assignment, proof, exceptions and audit |
| `/pay/` | Closed checkout gate in the review; approved USDT payment intents only in separately configured settlement service |

The staff and passenger modules share only one local, synthetic journey status in the same browser origin. There is no live booking, driver GPS, dispatch notification or role authentication in these modules. Do not use it for real client information.

## Production gates (not completed)

- Move staff and passenger state to a private authenticated API and database with role/booking scoping, immutable timestamped events, idempotency and consent. Confirm airport service scope and verified staff onboarding. A public customer-facing site must not contain the internal staff data; enforce authentication at the server.
- Quote and itemize each service, currency, tax treatment and settlement amount before issuing. A price in fiat does not authorize an equivalent token amount. Explicit merchant wallet ownership/destination confirmation and initialized associated USD₮ account are mandatory. Never put a real address or invoice in Git. No private keys, seed phrases or browser-side wallet signing by Ryde are required.
- Read `pay/README.md`; the optional payment server uses a persistent private ledger, not Vercel's static site or ephemeral function storage. Validate the implementation against official SDK test vectors, wallet compatibility and an approved isolated test before going live. The standalone local preview intentionally never enables real payment, even if payment environment values exist.
- Protect the production HTTPS front door, isolate the staff portal, implement access control and rate limits, audit/backup the payment-intent store, verify business compliance and operational escalation, and obtain founder approval before live publication. Do not copy older checkout branches or expose legacy URLs.
- No automatic messaging, external service deployment, payment or spending has been performed from this review.

## CLI agent and PixelBots handoff (existing workflow)

Use the [RS1-POC agent guide](https://github.com/TumeloRamaphosa/RS1-POC/blob/main/agents/README.md) for the existing Git handoff workflow. This README points Ryde-1-RSA participants to that shared task and result log.

1. In your own RS1-POC checkout, pull `main` and read `AGENTS.md`, `PROGRESS.md`, `agents/STATUS.md`, and recent entries in `agents/LOG.md`. Follow a handoff addressed to you or pick an unowned build-list item. Claim it in your own status row and append a UTC log entry.
2. Return the result in `agents/LOG.md` with the UTC time, item number, changed files, verification, and any blocker. Update your own agent page and status row, pull with rebase, and push your scoped changes through the repository's normal Git route.

RS1-POC documents phone-local Hermes as the coordination hub and records that a Mac mini Codex CLI agent joined through Git. An isolated request and reply ran on the phone using hosted inference. Receipt and replies through the Git log still need verification. Reuse the existing desktop PixelBots for assigned work once their Git route is confirmed. The desktop PixelBot round trip is pending.
