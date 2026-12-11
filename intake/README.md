# Client intake (`/intake/`)

Single continuous-scroll client journey. **No backend**, no cookies, no analytics. Client-specific fields come only from URL query parameters.

## Example URLs

```
/intake/?name=Guest&zar=1000&inv=2026-01-15&svc=Arrival%20assistance&lunch=Host%20follow-up%20TBD&preview=1&demo=1
```

| Param | Purpose |
| --- | --- |
| `name` | Greeting (default `Guest`) |
| `hotel` | Stay / hotel line on journey timeline |
| `until` | Stay-through date or text |
| `day1`, `day2`, `day3` | Free-text lines for yesterday / today / next days |
| `driver` | Driver first name on driver card |
| `jhb_days` | Sandton chauffeur days for ride totals (if omitted, use the on-page day counter) |
| `jhb_dates` | Optional date range label on Sandton lines (e.g. `Fri 11 – Sun 13 Dec`) |
| `airport` | Set to `1` to add a $500 departure-day airport transfer (label from `until`) |
| `vip` | Set to `1` to include VIP checkout ($400) in Sandton subtotal (or use the on-page checkbox) |
| `ct_days` | Cape Town chauffeur days (`0` hides the Cape Town journey card and Cape Town subtotal) |
| `ct_hotel` | Cape Town stay line on the journey card |
| `ct_dates` | Optional free-text dates for the Cape Town leg |
| `lock_disc` | Optional membership lock-in discount % (e.g. `10`); omitted hides any discount figure |
| `zar` | Amount due in rand |
| `inv` | Invoice date text |
| `svc` | Service description |
| `lunch` | Post-payment line |
| `ref` | Optional reference |
| `preview=1` | Show Solana payment UI when `SHOW_PAYMENT` is false |
| `demo=1` | Simulated payment confirmation + mock on-chain tracker |
| `mock_rpc=1` | Mock RPC polling (screenshots); no live Solana calls |

## Journey sections

Global Markets → Client journey (URL params) → StudBot → Talk to StudBot → Payment (Solana USDT, gated) → After payment → Weekend package → StartMech (preview form, not sent) → Ecosystem partner wall (placeholder tiles from `PARTNERS`).

## Configuration (`config.js`)

- `SHOW_PAYMENT`, `CHAT_ENABLED`, `VIDEO_1_URL`, `VIDEO_2_URL`
- `PARTNERS` — generic descriptor strings only; UI label is always “Partner (name pending clearance)”

## StudBot guide

Play journey enables scroll-synced narration (Web Speech API, on-device). Floating button from Payment onward. FAQ chips and video placeholders. No network calls for chat.

## Payment

Solana USDT inline: Solana Pay URI with client-generated `reference`, QR on-page, CoinGecko USD/ZAR lock, read-only tracker (5s poll), optional $1 test QR, branded receipt on confirm (session only). Manual signature verify remains available.