# StudBot / Studex Studio handoff (17 Dec 2026, 20:05 SAST)

Read this first if you are an agent picking up StudBot work. Log your result in RS1-POC `agents/LOG.md` as the root README says.

## Done
- Studex Studio runs on the Mac mini, localhost only: design canvas (Doop) :4300 (API :4400, MCP at :4300/mcp), image/video studio (OpenHiggsfield) :4500, LiteLLM gateway 127.0.0.1:4010 (port 4000 belongs to NoMachine).
  Control: `~/studex-studio/studio.sh start|stop|status`. Skill: `~/.claude/skills/studex-studio`.
- Studio code, configs and skill: TumeloRamaphosa/studex-agent-os, branch `studio/litellm-doop`, PR #1 (CI green, waiting for the founder to merge).
- StudBot station page for Ryde: `studbot/index.html` in this repo (branch `studbot/station`).
- StudBot inbox: support.superagents@studex-group.com ("StudBot by Studex", AgentMail).
- Tasks live in ClickUp list "StudBot" (StudEx Operations space). Notion page "StudBot HQ" is the overview.

## Waiting on the founder
1. Put new Ollama and Anthropic keys in `~/studex-studio/litellm/litellm.env` on the Mac mini, then `studio.sh stop && studio.sh start`. The old keys were pasted in chat and must be rotated.
2. Merge studex-agent-os PR #1.
3. Create an empty Vercel project "studbot" so the station can go to studbot.studex-group.com.
4. Put the studio on the tailnet (Tailscale Serve, tailnet only, never Funnel). Ports 443/8443 are the call centre: do not touch them.
5. Hand the call-centre bridge token to Kimi Claw.
6. Turn GCP billing back on for openopc (Paperclip target host).

## Next for agents
- After keys: check `studio.sh status`, then wire agents to Doop with `claude mcp add --transport http doop http://localhost:4300/mcp`.
- Connect real agents to the station so the floor stops simulating.
- First deliverable: weekly Ryde recap video (Open Notebook -> Remotion -> approval in StudBot).

## Rules
- Never put keys, tokens or passwords in git, chat, Notion or memory. Host env files only, chmod 600.
- Internal material (margins, token spend, agent budgets, gareth-internal vault) never goes into this client repo.
- Ryde data goes only to paid, approved models, never free-tier routers.
- Merges to main, public deploys, installs, spend and outbound messages need the founder's yes.
- Doop (AGPL) and OpenHiggsfield (no licence) run unmodified and internal only.
