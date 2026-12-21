# Ryde One airport desk
Review branch. Synthetic-only workflow for dispatch, airport escort and chauffeur.

## Try locally

From repository root run `python3 -m http.server 8080 --bind 127.0.0.1` and open
`http://127.0.0.1:8080/airport-staff/`. No dependency install, paid service, database, API key or real flight lookup is used. Do not open via file://: browser module and shared storage behavior varies.

1. Dispatch assigns one synthetic escort and one synthetic driver to a requested trip.
2. Switch to Escort; record meeting point ready, then guest met.
3. Switch to Driver; accept handoff/start transfer and confirm vehicle drop-off.
4. Switch to Escort; confirm the service handover (for departure, AFTER driver drop-off).
5. Switch to Dispatch; confirm completion only once both evidence flags exist. Download the synthetic service-confirmation JSON.
6. Any role can flag an enumerated exception; Dispatch must resolve it before milestones continue.

`node --test airport-staff/dispatch.test.mjs` exercises state/role restrictions, optimistic revision checks, exception blocking, timestamps, evidence gates, and safe passenger bridge. The small role switcher only emulates permissions; it is NOT authentication. State is browser demo data, never a real service receipt, boarding confirmation, invoice, or confirmed payment.

## Passenger preview handoff

The designated trip DEMO-RYDE-001 (departure) updates a same-origin localStorage record at `ryde-demo-journey-v1`. Contract: `{ id, status, direction, updatedAt }` with synthetic id, status from REQUESTED, ASSIGNED, MEET_READY, MET_GUEST, IN_TRANSIT, COMPLETED, direction lowercase, and ISO timestamp. Only this specific synthetic record is exported; no client or staff names, payment data, geolocation, or documents. Same browser/origin only, not cross-device sync, not tamper-proof. This page writes the bridge; the passenger page can read it. The full simulated command history uses tab-specific sessionStorage with validation on replay. Multiple demo tabs can overwrite the localStorage preview; no multi-worker consistency claim.

## Existing service integration, not a replacement

Ryde-1-RSA has a separate driver onboarding prototype (#4), client intake (#3), call centre hub (#9) and sanitized cleanup (#12). RS1-POC is an agent-coordination repo, not the airport production DB. This module does not replace the established Hermes or Kimi agent lanes, add a Buzz identity, send messages or change their deployments.

Before a physical pilot:
- Verify approved airport staff and vehicles, staff access controls and insurance/airport requirements. Keep booking details out of public Git.
- Put journey creation and state behind an authenticated server (roles resolved from authenticated identity, staff assignments enforced server-side). Store opaque job IDs, revisions, time-stamped immutable service events, minimal necessary client/flight info in a restricted database with defined retention. Reject stale/concurrent commands and unauthorized assignments. Use separate scoped passenger read token; never trust browser state as proof of real service.
- Integrate existing call centre hub with a scoped booking/status adapter (no contact/secrets in URLs). Hermes/Buzz may receive sanitised approved updates; booking receipt and staff acknowledgement must come from authoritative service events. Only human-reviewed approved external notifications.
- Use private Tailscale/Cloudflare Access to host authenticated staff app; do not publish operator routes anonymously. Test authorization, assignment ownership, retries, exceptions, offline/timeout behavior, device audit and data redaction. Confirm actual pilot staff acknowledgement before marking available.
- Finance owns price, approved payment method, receiving wallet, invoice and settlement ledger. Airport desk records service completion only and never changes finance status.

No customer-specific data, new paid tools, live deployment or actual staff contact.
