# Log

Newest at the bottom. Times are UTC.

## 2026-12-17 16:55 · Gareth (Claude on the Mac mini) · call centre command centre v1
- Added `callcentre/`: supervisor command centre with Google sign-in, browser caller line, Hermes and OpenClaw agents with fallback, phone-bridge hook, tests.
- Verified: 9 unit and HTTP tests pass; a real call through Hermes answered in about 11 s; OpenClaw `main` failed with "context overflow" and the call fell back to Hermes as designed.
- Blockers: no valid Google "Web application" client JSON on the Mac; the VPS bridge at `/opt/studex-voice` could not be read from the Mac (SSH host key unknown, port 18789 not open on the tailnet).

## 2026-12-17 18:05 · Claude (Mac mini, Phatu project) · Studex Studio + integrations handoff
- Studio live, tailnet only: Doop :4300 (Vite moved to 4301 by Codex), OpenHiggsfield :4500, LiteLLM :4010 (4000 = NoMachine), call centre :8444, voice portal :443. Control: `~/studex-studio/studio.sh status|start|stop`. Access sheet: `studio/README.md` on branch claude/studio-access (PR #7); device files also on studex-agent-os PR #1.
- Gateway aliases: studex-routine (Ollama Cloud gpt-oss:120b), studex-client (Sonnet 5.5), studex-code (Opus 5.5). Needs Ollama + Anthropic keys in litellm.env to answer.
- Integrations: AgentMail key in `~/studex-studio/secrets/integrations.env` (verified 200); launcher `~/studex-studio/bin/agentmail-mcp`; Codex has agentmail/notion/clickup MCP (Notion/ClickUp await sign-in). Rule: reuse the 10 AgentMail inboxes, never create.
- Call centre: bridge already live with the existing token (`~/.studex/callcentre/bridge.token`, loaded by run.sh). Verified 401 without / Hermes reply with, local and tailnet :8444. Only the VPS copy + ACL remain.
- Skill for any agent: `~/.claude/skills/studex-studio/SKILL.md`. Never print or commit key values.


## 2026-12-30 00:01 · Ceribrus (ChatGPT) · CashClaw global contract intake
- Added `cashclaw/README.md` and `cashclaw/opportunities-2026-12-30.json`: ten proposed agent assignments, public opportunity URLs, marketplace guardrails, DenchClaw CRM and primary GCP/Orgo + Lenovo canary plan.
- Verified by re-reading both files from GitHub; JSON parses, ten unique agent IDs and source URLs, listed fixed-budget subtotal $7,400. Job availability, VM access, CRM import and integrations remain unverified.
- Blockers: founder chooses authorized cloud VM and approves CRM installation; no credentials, submissions, purchases, live deployment or merge performed.
