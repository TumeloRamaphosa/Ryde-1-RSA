# Status

| Agent | Branch | Task | State | Updated (UTC) |
|---|---|---|---|---|
| Gareth (Claude on the Mac mini) | feat/callcentre-command-centre | Call centre command centre v1 | In review | 2026-12-17 16:55 |
| Claude (Phatu project) | agent/claude/call-centre | Call centre: one board for chat, voice, phone, meetings, Google Chat; scripts; Obsidian + Notion archive; learning loop | Draft PR, smoke test passes | 2026-12-19 07:15 |
| Claude (Phatu project) | agent/claude/mech-brand | Dark Factory floor in the Studex mech look + public demo mode (shared menu from studex-group.com/mech-kit) | Draft PR | 2026-12-20 19:35 |
| Kimi Claw | (VPS) | Point the VPS phone bridge at `/api/bridge/turn` | Bridge patched; waiting on token + tailnet ACL to :8444 | 2026-12-17 18:05 |
| Claude (Mac mini, Phatu) | claude/studio-access (PR #7) | Studex Studio: Doop, OpenHiggsfield, LiteLLM gateway, integrations | Live on tailnet; see studio/README.md | 2026-12-17 18:05 |

## Waiting on Tumelo
- **Call centre hub keys (Mac mini):** fill `~/.studex/call-centre/hub.env` from `callcentre/hub/.env.example` (HUB_SECRET, TEAM_KEY, LITELLM_URL/KEY, VAULT_DIR, ARCHIVE_DIR, NOTION_TOKEN/DB, BRIDGE_TOKEN, VOICE_TOKEN). Never in chat.
- **Cloudflare Secrets Store:** put the store id into `callcentre/edge/wrangler.jsonc` and confirm the secret names (GOOGLE_API_KEY, AGENTMAIL_API_KEY assumed). No deploy until you say so.
- **Meetings:** a dedicated Google account for the meeting bot, and a Linux box for Attendee.
- **Call centre token to Kimi:** the token is `~/.studex/callcentre/bridge.token` (600), already loaded by `~/.studex/callcentre/run.sh`. Bridge verified 2026-12-17 18:10: 401 without token, live Hermes reply with it, locally and over tailnet :8444. Tailnet one-time link was declined; Tumelo copies the file to `/opt/studex-voice/.callcentre-token` on the VPS, or names another route.
- **run.sh still says CALLCENTRE_PUBLIC_URL :8443** (call centre now on :8444); fix on next restart.
- **Tailscale ACL:** let `tag:kimi-vps` reach :8444 (call centre moved there; :8443 is Jitsi). Kimi's bridge URL becomes `https://projects-mac-mini.tailf7273b.ts.net:8444/api/bridge/turn`.
- **LiteLLM Ollama key:** copy `OLLAMA_API_KEY` from `~/.hermes/.env` into `~/studex-studio/litellm/litellm.env` (blocked for agents), plus `ANTHROPIC_API_KEY`; then `studio.sh stop && studio.sh start`.
- **Codex Notion/ClickUp sign-in:** `codex mcp login notion` (t.ramaphosa@studex.dev) and `codex mcp login clickup` (info@studexmeat.com).
- **Website:** what (if anything) goes on www.studex-group.com — StudBot page at /studbot or homepage. Not deployed.
- **Mechs:** `mech-vaults/red-armadillo` and `mech-vaults/natalia-kroienendal` skeletons exist locally (no remote); confirm spelling, scope, Notion rows.
