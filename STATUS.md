# Status

| Agent | Branch | Task | State | Updated (UTC) |
|---|---|---|---|---|
| Gareth (Claude on the call-centre host) | feat/callcentre-command-centre | Call centre command centre v1 | In review | 2026-12-17 16:55 |
| Kimi Claw | (VPS) | Point the VPS phone bridge at `/api/bridge/turn` | Bridge patched; waiting on token + tailnet ACL to the call-centre port | 2026-12-17 18:05 |
| Claude (cloud) | agent/claude/callcentre-upgrade | Call centre per mech: model-bridge agent, container, no default supervisor, scrub public status | In review | 2026-12-22 19:55 |
| Claude (studio host, Phatu) | claude/studio-access (PR #7) | Studex Studio: Doop, OpenHiggsfield, LiteLLM gateway, integrations | Live on tailnet; see studio/README.md | 2026-12-17 18:05 |
| Claude (cloud) | agent/claude/hermes-voice-front | StudBot voice front page: Hermes intake by voice, client sheet, handoff | In review | 2026-12-28 09:53 |
| Claude (cloud) | agent/claude/speaking-mechs | Company mechs that speak: page, approved answers, handover to the client sheet. Tasks for others in `callcentre/MECHS.md` | Ready for others to continue | 2026-12-28 12:22 |

## Waiting on Tumelo
- **Call centre token to Kimi:** the token is (path kept off the public repo) (600), already loaded by (path kept off the public repo). Bridge verified 2026-12-17 18:10: 401 without token, live Hermes reply with it, locally and over tailnet the call-centre port. Tailnet one-time link was declined; Tumelo copies the file to (path kept off the public repo) on the VPS, or names another route.
- **run.sh still says CALLCENTRE_PUBLIC_URL the old port** (call centre now on the call-centre port); fix on next restart.
- **Tailscale ACL:** let `tag:kimi-vps` reach the call-centre port (call centre moved there; the old port is Jitsi). Kimi's bridge URL becomes `<call-centre tailnet URL>/api/bridge/turn`.
- **LiteLLM Ollama key:** copy `OLLAMA_API_KEY` from (path kept off the public repo) into (path kept off the public repo) (blocked for agents), plus `ANTHROPIC_API_KEY`; then `studio.sh stop && studio.sh start`.
- **Codex Notion/ClickUp sign-in:** `codex mcp login notion` (Studex account) and `codex mcp login clickup` (Studex account).
- **Website:** what (if anything) goes on www.studex-group.com — StudBot page at /studbot or homepage. Not deployed.
- **Mechs:** two partner vault skeletons exist locally (no remote); confirm spelling, scope, Notion rows. Names stay off this public repo.
