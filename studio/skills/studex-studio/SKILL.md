---
name: studex-studio
description: Run, check, stop or extend the Studex Studio at Robuska's house (LiteLLM gateway on 127.0.0.1:4010 with Ollama Cloud + Anthropic aliases, Doop design canvas on :4300, OpenHiggsfield image/video studio on :4500). Use when the founder says "studio", asks to start/stop/check the design studio, add a model alias, or wire an agent to Doop's MCP.
---

# Studex Studio

Work fast, solo-founder style: act, verify with `status`, report in a few lines. Localhost / Tailscale only, never public.

## Control
- `~/studex-studio/studio.sh status` — health of every service + free disk
- `~/studex-studio/studio.sh start` / `stop`

## Services
| Service | URL | Folder | Log |
|---|---|---|---|
| LiteLLM gateway | http://127.0.0.1:4010 (port 4000 is NoMachine's) | litellm/ | litellm/litellm.log |
| Doop design canvas | http://localhost:4300 (API/MCP :4400, MCP at :4300/mcp) | doop/ (upstream code, never edit) | doop/dev.log |
| OpenHiggsfield | http://127.0.0.1:4500 | open-higgsfield/ (upstream, never edit) | open-higgsfield/dev.log |

## Models (LiteLLM aliases, OpenAI-compatible, Bearer = LITELLM_MASTER_KEY)
- `studex-routine` → Ollama Cloud gpt-oss:120b (online; no local models, disk is small)
- `studex-client` → anthropic/claude-sonnet-5-5
- `studex-code` → anthropic/claude-opus-5-5
Edit `litellm/config.yaml`, then `studio.sh stop && studio.sh start`.

## Keys
`~/studex-studio/litellm/litellm.env` (chmod 600): OLLAMA_API_KEY, ANTHROPIC_API_KEY, LITELLM_MASTER_KEY.
The founder pastes keys there themselves. Never print, log or paste values; check presence with
`grep -c '^OLLAMA_API_KEY=.' litellm.env`.
OpenHiggsfield takes its own platform key in its UI (stored in an httpOnly cookie).

## Connect agents to Doop
`claude mcp add --transport http doop http://localhost:4300/mcp`

## Gotchas
- Doop declares Node >=26 but runs on the installed Node 22.
- Disk is tight (~10 GB free): run `~/agent-activity/bin/cache-clean` after heavy installs; no local Ollama models.
- litellm needs `--with a2a-sdk` (`uv tool install --force 'litellm[proxy]' --with a2a-sdk`), and start via uvicorn (start.sh), not the `litellm` CLI, which picks a random port.

## Integration keys
`~/studex-studio/secrets/integrations.env` (chmod 600, folder 700): `AGENTMAIL_API_KEY` (set 2026-12-17, verified 200 against api.agentmail.to).
Load with `set -a; . ~/studex-studio/secrets/integrations.env; set +a`. Never print values. Plan cap: 10 inboxes, all in use. Founder decision 2026-12-17: REUSE existing inboxes, do not create new ones or upgrade.
AgentMail MCP for local agents: `~/studex-studio/bin/agentmail-mcp` (stdio, loads the key itself). Example: `codex mcp add agentmail -- ~/studex-studio/bin/agentmail-mcp`. Claude already has the claude.ai AgentMail connector.
Notion for local agents: official hosted MCP with OAuth, no token on disk — e.g. `codex mcp add notion --url https://mcp.notion.com/mcp` then the founder signs in once in the browser. ClickUp works the same way: `codex mcp add clickup --url https://mcp.clickup.com/mcp`, founder approves sign-in once. Claude already has the claude.ai Notion and ClickUp connectors.
