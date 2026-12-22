# Ryde driver onboarding (static)

One-page driver onboarding at `driver/index.html`: date, onboarding video (30–60s, browser `getUserMedia`), and local-only submit preview.

## Query params

| Param | Default | Purpose |
|-------|---------|---------|
| `name` | `Driver` | Driver first name only (greeting + voice guide) |
| `preview` | — | Reserved for preview hosts (e.g. githack); no upload in any case |

## Privacy

- No personal data in source; no analytics or third-party scripts.
- Video stays as a **local blob** in the browser — no `POST`, upload, or storage.
- Scripted voice guide via `speechSynthesis` only (`CHAT_ENABLED: false`).

## Screenshots

```bash
# From repo root, with a static server on :8765
python3 -m http.server 8765
# In another terminal (requires Playwright)
node driver/scripts/capture-screenshots.mjs
```

## Preview URL (HTTPS)

`https://raw.githack.com/TumeloRamaphosa/Ryde-1-RSA/driver-intake/driver/index.html?name=George&preview=1`

Camera access requires HTTPS (githack provides it).