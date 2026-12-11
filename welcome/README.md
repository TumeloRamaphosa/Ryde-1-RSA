# StudEx client welcome page

Static welcome page for prospective clients — same visual system as [`../pay/`](../pay/) (fonts, colours, header). No build step.

## Files

| File | Role |
|------|------|
| `index.html` | Page structure and personalisation script |
| `welcome.css` | Welcome-specific layout and chat widget |
| `config.js` | Runtime settings (safe to edit on deploy; do not commit PII) |
| `chat.js` | Floating chat widget |

## Configuration (`config.js`)

| Setting | Default | Notes |
|---------|---------|--------|
| `CLIENT_NAME` | `""` | Hero greeting; falls back to generic **Welcome** |
| `CLIENT_BUSINESS` | `""` | Falls back to **your business** |
| `CHAT_ENDPOINT` | `""` | POST URL for chat proxy (JSON `{ message, sessionId }`) |
| `CHAT_ENABLED` | `false` | Must be `true` and endpoint set for live chat |
| `SHOW_PAYMENT` | `false` | Shows payment card when `true` |
| `PAY_URL` | `../pay/` | Link when payment section is visible |

### URL overrides (no repo changes)

- `?name=` — display name (sanitised, text only)
- `?biz=` — business label (sanitised, text only)

Example (local):

```text
/welcome/?name=Guest&biz=Example%20Arrivals
```

## Logo and styles

- Fonts: `../pay/vendor/fonts/fonts.css` (Montserrat body; weight 600 for display headings)
- Logo: `assets/studex-logo.png` (committed in this folder)
- Page styles: `welcome.css` (premium dark theme; no dependency on `pay/styles.css`)

## Chat and OpenClaw (do not enable blindly)

Before setting `CHAT_ENABLED: true`:

1. **OpenClaw** on GCP VM `studex-dev-rome` must have **dashboard login lock** enabled.
2. Deploy an **authenticated HTTP proxy** in front of the OpenClaw gateway — **not** this repo:
   - Holds the gateway token **server-side only**
   - `Access-Control-Allow-Origin` restricted to this page’s production origin
   - Rate limiting and abuse controls
3. Set `CHAT_ENDPOINT` to that proxy’s POST URL (expects JSON body `{ message, sessionId }`; reply as `{ reply: "..." }` or `{ message: "..." }`).

Never expose the OpenClaw dashboard or raw gateway to the public internet without authentication.

This README does not include proxy implementation steps; wire the proxy in your infrastructure layer.

## Payment section

Keep `SHOW_PAYMENT` false until `pay/config.js` has a real `RECEIVE_ADDRESS` and you are ready to send clients to `PAY_URL`.

## Local preview

From the repository root:

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080/welcome/`.

## Privacy

No tracking cookies. Chat uses `sessionStorage` for session ID and consent flag only. Personal data belongs in URL params or deploy-time config — not in git.