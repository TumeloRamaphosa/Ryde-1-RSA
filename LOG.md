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


## 2026-12-19 07:15 · Claude (Phatu project) · call centre assembled
- Branch `agent/claude/call-centre` (on top of PR #5). Added `callcentre/hub/` (per-client rooms + Ops Floor, now also phone bridge, `/v1/chat/completions` for voice engines and meeting bots, voice page with barge-in, Google Chat app, Attendee meeting launcher, deal outcome, script designer writing client cards to the vault, Obsidian Markdown + Notion archive), `callcentre/edge/` (Cloudflare build, WebSocket feed, Secrets Store bindings), `callcentre/learn/learn.mjs` (nightly client memory + lessons), `callcentre/voice/`, `callcentre/meetings/`, `callcentre/deploy/mac/`, `callcentre/vault/sales-vault/`.
- Verified: `node callcentre/hub/test/smoke.mjs` passes (chat, script, phone bridge + takeover, OpenAI endpoint plain + stream, voice link, outcome + archive, team notes kept out); `python3 -m unittest discover -s callcentre/tests` 9 OK; `wrangler deploy --dry-run` bundles the edge build; learn.mjs ran against a mock model.
- Not tested live: real model, Notion API, Google Chat signature, Attendee in a real meeting, edge on Cloudflare.

## 2026-12-19 07:25 · Claude (Phatu project) · company brain + Dark Factory floor
- Added `callcentre/brain/` (company + departments + one file per job, `value-jobs.mjs` ranks by hours x cost). The hub now reads company notes and the sales, deals and customer jobs; finance and back office never load (`BRAIN_DEPARTMENTS`).
- Added the Dark Factory floor `/floor` with `GET /api/t/floor`; Ops Floor deep links `#convo=`, `#scripts`, `#meeting`; fixed the Ops Floor sidebar layout.
- Verified: smoke test now also checks the brain loading rules and the floor feed, all pass; screenshots of /floor and Scripts taken in headless Chrome.

## 2026-12-20 19:35 · Claude (Phatu project) · Dark Factory floor in the mech brand
- Branch `agent/claude/mech-brand` (on top of `agent/claude/call-centre`). `/floor` now uses the Studex mech look (black, gold, red visors), draws each worker as a small mech, and loads the shared studex-group.com menu (`mech-kit/mech-nav.js`, deferred).
- New demo mode (`window.FLOOR_DEMO` or `?demo`): made-up traffic with generic business types, no login, no data, no live feed. The public copy runs at studex-group.com/floor (preview only so far).
- Verified: `node --check` on floor.js, `node callcentre/hub/test/smoke.mjs`, headless Chrome screenshots of the demo floor at 1280 and 390 px.
