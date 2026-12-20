# Agents working in Ryde-1-RSA

Two agents run one call centre for the client. Coordination follows the RS1-POC pattern:
claim work in `STATUS.md`, record results in `LOG.md`, and work on your own branch.

| Agent | Runs on | Owns |
|---|---|---|
| **Gareth** (Hermes, profile `gareth`) | Robuska's house | Client-facing pages in this repo, the call centre command centre (`callcentre/`), vault notes (client notes in the client vault, internal notes in Gareth- Intenal) |
| **Kimi Claw** (OpenClaw) | VPS on the tailnet | The 24/7 backend: the Twilio phone bridge (`/opt/studex-voice`), httpSMS, payment checks |

How the call centre joins up: the VPS phone bridge answers the phone line and sends each caller
utterance to the command centre's `POST /api/bridge/turn` over Tailscale. The command centre picks
the agent (Hermes or OpenClaw), logs the call, and lets a signed-in supervisor take over.

## Rules

1. Branch per task: `agent/<name>/<task>`, for example `agent/kimi/twilio-bridge-hook`.
2. Nothing merges to `main` without the owner's sign-off on the pull request.
3. Claim before you start: add or update your row in `STATUS.md`.
4. When you finish or get blocked, append a UTC entry to `LOG.md`: time, task, changed files,
   how you verified it, and any blocker.
5. Never commit secrets: no Google client JSON, Twilio keys, tokens or `.env` files.
6. Ask the owner before buying a phone number or anything paid.
