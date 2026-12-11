# Ryde-1-RSA

Studex chauffeur and ride operations project for South Africa. This repository holds **static preview pages** for client welcome, intake, driver onboarding, and USDT payment flows. There is **no production deployment** from this repo; all work ships as **draft pull requests** until the founder approves merge and go-live.

This repository is **public**. Do not commit client-specific data, credentials, bank details, or cleared partner identities. Other Studex agents should read this file first, then the README under each page folder.

## Branch map

| Branch | Role |
| --- | --- |
| `main` | Default integration branch |
| `usdt-pay-page` | PR #1 — standalone USDT payment page preview (`/pay/`) |
| `welcome-page` | PR #2 — client welcome page preview (`/welcome/`) |
| `intake-page` | PR #3 — continuous client intake at `/intake/` (StudBot scripted guide, journey timeline, ride package maths, gated payment UI) |
| `driver-intake` | PR #4 — driver onboarding flow preview |

Work on the branch that matches the PR you are extending. Do not merge PRs without founder approval.

## Configuration and URL parameters

Pages are **config-driven** via `config.js` (feature flags only) and **per-client fields via query parameters** on the private link sent to the guest.

**Parameter names** (values come from the host link only — never from the repo):

`name`, `hotel`, `until`, `day1`, `day2`, `day3`, `driver`, `zar`, `jhb_days`, `jhb_dates`, `ct_days`, `ct_dates`, `airport`, `vip`, `lock_disc`, `preview`, `demo`, `mock_rpc` (plus invoice/service fields documented in [intake/README.md](intake/README.md) — names only, no sample values here)

- **Client and itinerary text** must only ever be passed through URL parameters on shared links, not hard-coded or committed.
- **Payment** is **Solana USDT only** (no bank transfer, no EFT fields in repo). `SHOW_PAYMENT` in `intake/config.js` stays `false` until the founder enables the live payment panel.
- **Studex checkout elsewhere** (membership, commerce): **Shopify remains the source of truth**; these HTML previews are not a replacement for Shopify.

Detail tables and behaviour notes: [intake/README.md](intake/README.md).

## Agent handoff (RS1-POC)

For Git coordination with the broader RS1-POC agent workflow, see the [RS1-POC agent guide](https://github.com/TumeloRamaphosa/RS1-POC/blob/main/agents/README.md) and that repo’s `AGENTS.md` / `agents/LOG.md`. Ryde page work still follows the branch map above.

## Status (intake-page / PR #3 focus)

**Done (preview quality)**

- Continuous-scroll intake: Global Markets copy, blog link, founder quote
- Client journey timeline and driver card (URL-driven)
- Sandton and Cape Town ride package subtotals, optional airport line, membership lock-in copy
- StudBot scripted guide (Web Speech, FAQ chips, scroll narration)
- Solana USDT payment UI (QR, tracker, test payment, receipt) behind gate — `preview`, `demo`, or `SHOW_PAYMENT`
- Track record video via `VIDEO_1_URL` (YouTube embed in Global Markets)
- StartMech placeholder form (does not submit)
- Ecosystem partner wall — generic placeholder tiles only

**Pending / awaiting founder**

- Flipping `SHOW_PAYMENT` to expose payment on real client links without `preview`
- Partner wall with cleared names and logos (after clearance workflow)
- Optional membership lock-in **discount figure** (only when `lock_disc` is on the link)
- Second video slot (`VIDEO_2_URL` still empty)
- Merge and any production hosting decision (all PRs remain draft previews)

## Local preview

Static files only: serve the repo root or open paths under `/intake/`, `/welcome/`, `/pay/` with a static server. Use `preview` and `demo` query flags for payment UI and mock confirmation without mainnet spend. See per-folder README files for scripts (e.g. screenshots).