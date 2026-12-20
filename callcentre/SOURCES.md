# Where each piece came from (19 Dec 2026)

| Piece | From |
|---|---|
| `server.py`, `static/`, `tests/` | this repo, branch `feat/callcentre-command-centre` (PR #5) |
| `hub/` | Agent hub project files `agent-hub/node-docker/` (per-client agents + Ops Floor), extended here with phone, voice, meetings, Google Chat, scripts, archive |
| `edge/` | Agent hub project files `agent-hub/src/worker.js` (Cloudflare Worker + Durable Object) |
| `vault/sales-vault/` | gareth-brain PR 1 `10-Sales-Vault` (client-facing only) |
| `voice/talking-guide/` | this repo, branch `studex-talking-guide` (PR #8) |
| `voice/jarvis/` | new-one, branch `cursor/jarvis-web-pwa-dd86` (`jarvis/`) |
| Ideas, not code | Linux-Studex- `docs/AGENT-CALLING.md` and branch `coms/crm-calling-os-cfd6313` (agent mesh + Hermes/Jarvis adapters), studex-agent-workspace `OPS-VOICE-INTAKE-2026-11-09.md` (OpenClaw voice-call plugin on Twilio), new-one `factory/` (whisper + piper voice, LLM wiki) and `fleet-link/` (Notion <-> Obsidian) |

Nothing from gareth-internal is in this folder.
