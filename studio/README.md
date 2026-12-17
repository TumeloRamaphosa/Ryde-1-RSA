# Studex Studio — access sheet

Runs on the Mac mini (`projects-mac-mini`). Tailnet only — nothing here is public.
Turn Tailscale on, then open:

| Tool | Tailnet link | On the Mac itself |
|---|---|---|
| Doop design canvas (MCP at `/mcp`) | https://projects-mac-mini.tailf7273b.ts.net:4300 | http://localhost:4301 (API :4400) |
| OpenHiggsfield image/video studio | https://projects-mac-mini.tailf7273b.ts.net:4500 | http://127.0.0.1:4500 |
| LiteLLM model gateway | https://projects-mac-mini.tailf7273b.ts.net:4010/health/liveliness | http://127.0.0.1:4010 |
| Call centre | https://projects-mac-mini.tailf7273b.ts.net:8444 | http://127.0.0.1:8790 |
| Voice-agent portal | https://projects-mac-mini.tailf7273b.ts.net | http://127.0.0.1:8100 |

Port notes: 4000 belongs to NoMachine, 8443 to the Jitsi meeting room — hence 4010 and 8444.

## Models (LiteLLM aliases, Bearer = LITELLM_MASTER_KEY)
- `studex-routine` → Ollama Cloud gpt-oss:120b
- `studex-client` → Claude Sonnet 5.5
- `studex-code` → Claude Opus 5.5

## Control (on the Mac)
`~/studex-studio/studio.sh status | start | stop`

## Where keys live (values never in git or chat)
- `~/studex-studio/litellm/litellm.env` — OLLAMA_API_KEY (same as `~/.hermes/.env`), ANTHROPIC_API_KEY, LITELLM_MASTER_KEY
- `~/studex-studio/secrets/integrations.env` — AGENTMAIL_API_KEY
- `~/.studex/callcentre/bridge-token` — CALLCENTRE_BRIDGE_TOKEN (call centre must be restarted with it loaded)

## Accounts to sign in with
- Notion: t.ramaphosa@studex.dev · ClickUp: info@studexmeat.com
- AgentMail: reuse the 10 existing inboxes, never create new ones.

## Files in this folder
`studio.sh` (control), `litellm-start.sh` + `litellm-config.yaml` (gateway), `skills/studex-studio/SKILL.md` (agent skill).
Upstream apps (Doop, OpenHiggsfield) are cloned unmodified under `~/studex-studio/`.
