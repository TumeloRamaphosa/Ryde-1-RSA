# Studex USDT payment page (`pay/`)

Static, no-build payment UI: plain HTML, CSS, and vanilla JavaScript. Preview locally or host on any static file server.

**Preview only — not live until founder approval.** Do not merge or publish without explicit sign-off.

## Configuration

Edit [`config.js`](./config.js):

| Setting | Description |
|--------|-------------|
| `RECEIVE_ADDRESS` | Public Ethereum-style receive address (MetaMask account). Placeholder: `0xYOUR_METAMASK_ADDRESS_HERE`. |
| `AMOUNT_ZAR` | Placeholder amount due in ZAR (`0` in repo). Override per link with `?amount=`. |
| `REFERENCE` | Placeholder reference (`REF-PLACEHOLDER`). Override with `?ref=`. |
| `networks.polygon` / `networks.ethereum` | Official USDT contract addresses, public RPC URLs, and required confirmation counts. |
| `priceApiUrl` | CoinGecko USDT/ZAR; combined with a 15-minute price lock in the UI. |
| `priceLockMinutes` | Lock window length (default `15`). |

**Security:** Never commit or store a seed phrase, recovery phrase, or private key. Only the public receive address belongs in config.

Contract references (verify on explorers):

- Polygon USDT: [polygonscan.com/token/0xc2132D05D31c914a87C6611C10748AEb04B58e8F](https://polygonscan.com/token/0xc2132D05D31c914a87C6611C10748AEb04B58e8F)
- Ethereum USDT: [etherscan.io/token/0xdac17f958d2ee523a2206206994597c13d831ec7](https://etherscan.io/token/0xdac17f958d2ee523a2206206994597c13d831ec7)

## Local preview

From the repository root:

```bash
npx serve pay
```

Then open the URL shown (usually `http://localhost:3000`).

Alternative:

```bash
cd pay && python3 -m http.server 8080
```

Open `http://localhost:8080/`.

**Demo mode** (simulated terminal flow + demo price lock, clearly labelled):

```text
http://localhost:3000/?demo=1
```

**Query overrides** (use placeholders only in git; real values at payout time via URL):

```text
http://localhost:3000/?amount=1234.56&ref=REF-PLACEHOLDER
```

## Brand / layout

StudEx Meat–aligned tokens (see `styles.css`): `#1a1a1a` background, `#2b2a29` panels, gold headings (Bebas Neue), body Montserrat, primary button `#1f473e`, alerts `#b43b2d`. Fonts are self-hosted under `vendor/fonts/` (OFL). Drop your logo at `assets/logo.png` (text **STUDEX** fallback if missing).

## Go-live checklist (founder approval required)

- [ ] Founder approves merge and deployment timing.
- [ ] Set real `RECEIVE_ADDRESS` in `config.js` (never private keys or seed phrases).
- [ ] Confirm USDT contract addresses and RPC endpoints against Tether/Polygonscan/Etherscan docs.
- [ ] Smoke-test: copy address, QR, price line, and tx verification on Polygon and Ethereum.
- [ ] Configure [`watcher/`](./watcher/) (n8n workflow or `watch.mjs`) with Notion/Obsidian/webhook credentials in the host environment — not in git.
- [ ] Deploy to chosen static host; verify HTTPS and that no secrets are in the bundle.
- [ ] Optional: run watcher on a schedule after credentials are set.

## Watcher (optional)

See [`watcher/README.md`](./watcher/README.md) for polling incoming USDT transfers and notifying the founder via Notion/Obsidian/webhook.

## Files

| File | Purpose |
|------|---------|
| `index.html` | Page structure |
| `styles.css` | Layout and terminal styling |
| `config.js` | Public config |
| `app.js` | QR, price, tx verification |
| `vendor/qrcode.js` | MIT QR library (vendored, no runtime CDN) |
| `watcher/` | n8n workflow + optional Node poller |