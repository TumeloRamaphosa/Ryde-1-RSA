# Connecting StudBot to the new-one brain

Status: **not connected yet.** This is the plan and the contract. Checked against new-one PR #15 (`0ed9f46`).

## What works now

StudBot calls any OpenAI-compatible endpoint: `CALLCENTRE_MODEL_BRIDGE_URL` + `/chat/completions`, with that mech's own
key. LiteLLM and Ollama (`http://127.0.0.1:11434/v1`) both speak this. new-one's talking-agent server does **not**: it has
its own route, so pointing the setting at it fails.

## new-one's contract

| | |
|---|---|
| Request | `POST /api/chat` with `{"agent": "studbot", "messages": [{"role": "user", "content": "..."}], "client": "<mech>"}` |
| Access | `Authorization: Bearer <MODEL_BRIDGE_UI_TOKEN>` when that token is set |
| Reply | `{"reply", "model", "mode"}`. `mode: "sample"` means no live model: treat it as a failure, never read it to a client |
| Errors | 400 bad input, 401 token, 404 unknown agent, 413 too large, 502 model unreachable |

## Before connecting

1. **One record per conversation.** new-one saves every exchange itself. Set its `CONVERSATIONS_DIR` empty for this use,
   or a client who deletes their conversation here still has a copy there.
2. Run it with `SHOW_CREW=false TALK_AGENT=studbot`, so only StudBot is reachable.
3. Add a runner named `newone` beside `run_bridge` in `server.py`. Keep the 220-character, no-price check in
   `intake.clean_ack`.
4. Accept when: a live reply works, a sample reply is refused, a stopped server falls back to the set question, and
   deleting a conversation leaves nothing behind in either place.
