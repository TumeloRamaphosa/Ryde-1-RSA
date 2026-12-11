# Client intake (`/intake/`)

Static, mobile-first client intake flow. **No backend**, no cookies, no analytics. Client-specific fields come only from URL query parameters.

## Example URLs

Use placeholder values only in docs and screenshots:

```
/intake/?name=Guest&zar=1000&inv=2026-01-15&svc=Arrival%20assistance&lunch=Host%20follow-up%20TBD&preview=1&demo=1
```

| Param | Purpose |
| --- | --- |
| `name` | Greeting (default `Guest`) |
| `zar` | Amount due in rand |
| `inv` | Invoice date text |
| `svc` | Service description |
| `lunch` | Post-payment line (step 5) |
| `ref` | Optional reference |
| `preview=1` | Show Solana payment UI when `SHOW_PAYMENT` is false |
| `demo=1` | Simulated payment confirmation |

## Configuration (`config.js`)

- `SHOW_PAYMENT` — default `false`; payment step shows host message unless `preview=1`
- `CHAT_ENABLED` — default `false`; live LLM off, StudBot is scripted + on-device voice only
- `VIDEO_1_URL`, `VIDEO_2_URL` — optional MP4/WebM URLs for guide videos

## StudBot guide

Step 3 and the floating **Talk to StudBot** button (from step 3 onward) provide FAQ chips, Web Speech API walkthrough (user must tap Play), and placeholder video slots. No network calls for chat.

## Payment

Solana USDT (`payment-config.js` + `payment.js`), aligned with the `usdt-pay-page` branch: Solana Pay QR, 15-minute USD/ZAR lock, signature verify, public RPC poll.