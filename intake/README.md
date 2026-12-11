# Client intake (`/intake/`)

Single continuous-scroll client journey. **No backend**, no cookies, no analytics. Client-specific fields come only from URL query parameters.

## Example URLs

```
/intake/?name=Guest&zar=1000&inv=2026-01-15&svc=Arrival%20assistance&lunch=Host%20follow-up%20TBD&preview=1&demo=1
```

| Param | Purpose |
| --- | --- |
| `name` | Greeting (default `Guest`) |
| `zar` | Amount due in rand |
| `inv` | Invoice date text |
| `svc` | Service description |
| `lunch` | Post-payment line |
| `ref` | Optional reference |
| `preview=1` | Show Solana payment UI when `SHOW_PAYMENT` is false |
| `demo=1` | Simulated payment confirmation |

## Journey sections

Global Markets → StudBot → Talk to StudBot → Payment → After payment → Weekend package → StartMech (preview form, not sent) → Ecosystem partner wall (placeholder tiles from `PARTNERS`).

## Configuration (`config.js`)

- `SHOW_PAYMENT`, `CHAT_ENABLED`, `VIDEO_1_URL`, `VIDEO_2_URL`
- `PARTNERS` — generic descriptor strings only; UI label is always “Partner (name pending clearance)”

## StudBot guide

Play journey enables scroll-synced narration (Web Speech API, on-device). Floating button from Payment onward. FAQ chips and video placeholders. No network calls for chat.

## Payment

Solana USDT via `payment-config.js` and `payment.js`: Solana Pay QR, 15-minute USD/ZAR lock, signature verify, public RPC poll.