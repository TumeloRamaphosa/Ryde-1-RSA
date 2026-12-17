# Status

| Agent | Branch | Task | State | Updated (UTC) |
|---|---|---|---|---|
| Gareth (Claude on the Mac mini) | feat/callcentre-command-centre | Call centre command centre v1 | In review | 2026-12-17 16:55 |
| Kimi Claw | (VPS) | Point the VPS phone bridge at `/api/bridge/turn` | Bridge patched; waiting on token + tailnet ACL to :8444 | 2026-12-17 18:05 |
| Claude (Mac mini, Phatu) | claude/studio-access (PR #7) | Studex Studio: Doop, OpenHiggsfield, LiteLLM gateway, integrations | Live on tailnet; see studio/README.md | 2026-12-17 18:05 |

## Waiting on Tumelo
- **Call centre token to Kimi:** token generated at `~/.studex/callcentre/bridge-token` on the Mac (600). Tailnet one-time link was declined; Tumelo copies it to `/opt/studex-voice/.callcentre-token` on the VPS, or names another route.
- **Call centre restart with the token:** it runs by hand (`python3 server.py --host 127.0.0.1 --port 8790`, started by Codex); restart with `CALLCENTRE_BRIDGE_TOKEN` loaded from that file. Whoever restarts must keep its other env (Google sign-in, public URL).
- **Tailscale ACL:** let `tag:kimi-vps` reach :8444 (call centre moved there; :8443 is Jitsi). Kimi's bridge URL becomes `https://projects-mac-mini.tailf7273b.ts.net:8444/api/bridge/turn`.
- **LiteLLM Ollama key:** copy `OLLAMA_API_KEY` from `~/.hermes/.env` into `~/studex-studio/litellm/litellm.env` (blocked for agents), plus `ANTHROPIC_API_KEY`; then `studio.sh stop && studio.sh start`.
- **Codex Notion/ClickUp sign-in:** `codex mcp login notion` (t.ramaphosa@studex.dev) and `codex mcp login clickup` (info@studexmeat.com).
- **Website:** what (if anything) goes on www.studex-group.com — StudBot page at /studbot or homepage. Not deployed.
- **Mechs:** `mech-vaults/red-armadillo` and `mech-vaults/natalia-kroienendal` skeletons exist locally (no remote); confirm spelling, scope, Notion rows.
