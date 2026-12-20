# Studex talking guide (client page + home page)

The talking agent that walks visitors through Studex AI agent teams: what they get, the plans and the 5-day trial. Live at https://studex-group.com/agents/ (Vercel project `studex-hub`).

| Path | What it is |
|---|---|
| `index.html` | The client page at `/agents/`. Dark Factory scroll fly-through, then offer, trial, plans, rollout. `?for=<slug>` personalises it (whitelist `FOR` map in the inline script). |
| `guide.js` | The guide, served at `/agents/guide.js`. Spoken tour plus live chat. Voice in and out runs in the visitor's browser (Web Speech API, free). Prefers an African English female voice where the device has one. Built-in answers (`FAQ`) cover plans, trial, StudBot, StartMech, Global Markets and more, so it talks even with no model. |
| `api/guide.js` | Vercel function `/api/guide`. Uses Ollama Cloud when `OLLAMA_API_KEY` is set as a Vercel env var; otherwise tries Vercel AI Gateway via OIDC (needs a card on the account). If both fail, the browser falls back to the built-in answers. |
| `home/index.html` | The studex-group.com home page with the guide dock added. Deploys as `/index.html`. |
| `mac-bridge/guide-server.js` | Optional: run the brain on our own Mac or Linux box, with the key held on that machine, exposed through a Cloudflare Tunnel. |

Images and videos (`/agents/assets/...`, `mascot.webp`, `scrub-engine.js`) come from the dark-factory project and are not copied here.

## Rules
- No keys in this folder. Keys live only in Vercel env vars or on the host.
- Client pages never show internal costs, margins or suppliers.
- Production deploys of studex-group.com need Tumelo's yes.
