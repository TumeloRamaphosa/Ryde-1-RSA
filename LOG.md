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

## 2026-12-22 19:55 UTC · Claude (cloud) · agent/claude/callcentre-upgrade
- Task: call centre ready to run one per mech (client).
- Changed: `callcentre/server.py` (model-bridge agent `bridge`, `CALLCENTRE_MECH`, `CALLCENTRE_DEFAULT_AGENT`, no default supervisor email, fallback only over configured agents), `callcentre/tests/test_server.py` (+2 tests, example emails), `callcentre/Dockerfile`, `callcentre/.dockerignore`, `callcentre/mech.env.example`, `callcentre/README.md`, `STATUS.md` (hostnames, ports, file paths and emails taken out of the public repo).
- Verified: `python3 -m pytest callcentre/tests` 11 passed; server started as the container command runs it, `/api/call/start` and `/call` answered. Docker build not run (no Docker daemon here).
- Blocker: none. Needs the owner's sign-off on the PR.


## 2026-12-28 09:53 · Claude (cloud) · StudBot voice front page
- Added the call centre's public front page (`/`): StudBot asks the Hermes intake questions by voice, fills in a client sheet, and the client confirms it. The command centre moved from `/` to `/team`.
- Changed: `callcentre/server.py`, `intake.py`, `static/front.html`, `static/voice/`, `static/call.html`, `static/index.html`, tests, docs; `studbot/interview/` (sample interview demo). Partner names removed from `STATUS.md`.
- Verified: 18 tests pass; a full typed intake in headless Chrome with recorded and live Kokoro speech, a stubbed model bridge, and the sheet showing in `/team`.
- Not verified: a real microphone, a phone, a real model, the phone line, Google sign-in on `/team`.
- Not done: no deployment, no Notion write, no outgoing calls. See `callcentre/HANDOFF.md`.

## 2026-12-28 12:17 · Claude (cloud) · Safety fixes from Hermes's review
- Phone consent before saving, withdrawal and deletion, saved calls reload after a restart, a client isolation test, and `callcentre/BRAIN.md` (new-one contract, not connected).
- Verified: 22 tests pass. Not verified: a real phone call.

## 2026-12-28 12:22 · Claude (cloud) · Speaking mechs
- Added `/mech/<id>`: a company mech that talks by voice or text, answers only from approved facts, never gives a price, and passes enquiries into the client sheet. Files: `callcentre/mech.py`, `mechs/`, `MECHS.md`, `static/front.html`.
- Verified: 26 tests pass, and a full typed conversation in headless Chrome with spoken Kokoro lines.
- Not verified: a real microphone or phone. The facts are placeholders and the picture is a stand-in.
- Owner decisions on voice, brain and art are at the top of `callcentre/MECHS.md`.

## 2026-12-28 12:30 · Claude (cloud) · Speaking mechs page
- Added `studbot/hangar/`: pick a mech and talk to it, on the original StudBot voice code. Start with its README.
- Verified in headless Chrome with a stand-in model: switching mechs, separate brains, price guard, no overflow on a phone width.
- Not verified: a real microphone, or live Claude replies.
