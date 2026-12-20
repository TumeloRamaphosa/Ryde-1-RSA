# Studex call centre

Talking agents that close deals. Every client gets its own agent room; every conversation (web chat, voice,
phone, Google Meet / Zoom, Google Chat) shows on one live board where a person can take over; every
conversation is saved to the Obsidian vault and Notion; and a nightly loop turns those notes into memory
and lessons, so the agents get better at selling.

```
 client page /c/<slug>   voice page /voice/<slug>   phone (VPS Twilio bridge)   Meet/Zoom (Attendee)   Google Chat
          \                     |                           |                         |                  /
           \------------------- hub/server.js  (brain + one live board + take-over) -----------------/
                                   |                     |                       |
                   Model House (LiteLLM) -> Ollama   sales vault (Obsidian)   archive -> Obsidian + Notion
                                                         ^                           |
                                                         '------ learn/learn.mjs ----'  (nightly memory + lessons)
```

| Folder | What | State |
|---|---|---|
| `hub/` | The core (Node 22, no dependencies). Client rooms, Ops Floor with Take over / Hand back / team notes, deal outcome buttons, script designer, phone bridge, OpenAI-compatible brain for voice engines, voice page, Google Chat app, meeting launcher, Obsidian + Notion archive | Built. `npm test` runs an end-to-end smoke test of every channel |
| `edge/` | The same rooms and Ops Floor on Cloudflare Workers + one Durable Object (always on, free plan). Reads keys from `wrangler secret` or the Cloudflare Secrets Store | Bundles (`wrangler deploy --dry-run`). Not deployed. Voice, phone, meetings and archive are Node-only for now |
| `server.py`, `static/`, `tests/` | Phone desk from PR #5: browser caller line, Google sign-in supervisor board, Hermes / OpenClaw agents | Built, 9 tests pass |
| `vault/sales-vault/` | Copy of gareth-brain `10-Sales-Vault` (PR 1): what agents say, sell and quote, `agent-brain` tags, client cards | Copy; the source of truth stays in gareth-brain |
| `learn/` | Nightly loop: per-client memory (`05-Clients/<slug>-memory.md`) and anonymous lessons from won/lost deals (`03-Agent-Playbook/lessons-learned.md`, draft until reviewed) | Built, needs a brain to run |
| `voice/` | Voice engines (browser, Pipecat, Gemini 4 Live, ElevenLabs), Jarvis app (from new-one), talking guide (from PR #8) | See `voice/README.md` |
| `meetings/` | Agents in Google Meet / Zoom / Teams: Attendee (default), joinly, Vexa, Recall.ai | See `meetings/README.md` |
| `brain/` | Company brain: `company/` plus one folder per department and one `.md` per job (who does it, how often, steps, who signs off). Client agents read company + sales, deals, customer jobs; finance and back office never. `value-jobs.mjs` ranks jobs by hours x cost so you automate the top one first | Example jobs, fill with real ones |
| `hub/public/floor.*` | The Dark Factory floor at `/floor`: the call centre as a pixel factory, one worker per live conversation in its channel room, red dot when someone is blocked on you, gold crown when a person has the line, deals filing into the Scribe Bay. Tap a worker to open the conversation. Feed: `GET /api/t/floor` (StarNet can poll it too) | Built, original art |
| `deploy/mac/` | launchd for the hub (always on) and the learning loop (02:30 nightly) | Ready to install |

## Run the hub at Robuska's house (pilot)
```bash
mkdir -p ~/.studex/call-centre && cp callcentre/hub/.env.example ~/.studex/call-centre/hub.env && chmod 600 ~/.studex/call-centre/hub.env
# fill HUB_SECRET, TEAM_KEY, LITELLM_URL (Model House), VAULT_DIR, ARCHIVE_DIR (see below)
cd callcentre/hub && node server.js add-client demo "Guest" "Demo Co" "Studex Guide"   # prints the access code once
sh ../deploy/mac/run-hub.sh        # Ops Floor at http://127.0.0.1:4700 , client room at /c/demo
npm test                           # smoke test, no keys needed
```
On the Mac set `VAULT_DIR` to the gareth-brain `10-Sales-Vault` folder and `ARCHIVE_DIR` to a client-facing
folder such as `gareth-brain/11-Conversations`, so brain-sync.sh pushes the notes. Never point either at
Gareth- Intenal. Team notes never leave the hub; the archive holds only what the client could see.

Linux box instead: `cd callcentre/hub && cp .env.example .env && docker compose up -d` (add `--profile tunnel`
with `CF_TUNNEL_TOKEN` for a public hostname).

## How the agents close deals
- **Script designer** (Ops Floor > Scripts): per client, the opening line, goal, what to sell, allowed topics,
  topics to avoid, when to bring in a person, voice and channels. Saved as the client card
  `05-Clients/<slug>.md` in the vault and used from the next message. "Preview as client" opens their room.
- **Sales vault**: golden rules, pricing, objections, closing and trial playbooks, loaded by topic.
- **Outcome buttons** on every conversation: Won / Follow up / Lost / Open plus a next step. If you don't set one,
  the hub asks the model for a summary, outcome and next step when the conversation goes quiet.
- **Learning loop**: `learn/learn.mjs` reads the archive and writes what the agents remember about each client and
  what is winning and losing deals. Lessons stay a draft until you add `agent-brain` to their tags.

## Notion
Create a database "Client Conversations" with these columns, share it with your Notion integration, and set
`NOTION_TOKEN` and `NOTION_DB`: Name (title), Client (text), Channel (select), Outcome (select), Summary (text),
Next step (text), Date (date), Note (text). Each conversation is one row, updated as it changes.

## Google Chat
Create a Google Chat app (HTTP endpoint) in Google Cloud pointing at `<PUBLIC_URL>/api/x/gchat`, set
`GCHAT_AUDIENCE` to the project number and `GCHAT_SPACES` to map spaces to clients. The hub checks Google's
signature on every request. Replies from a teammate in take-over are only seen on the caller's next message
for now (sending them straight away needs the Chat API with a service account).

## Keys
Never in git or chat. Robuska's house: `~/.studex/call-centre/hub.env` (chmod 600) or Keychain. Cloudflare: `wrangler
secret put NAME` or the Secrets Store (bindings in `edge/wrangler.jsonc`, names only).

## Free and paid options
| Need | Free / open source (default) | Paid option |
|---|---|---|
| Brain | Model House (LiteLLM) with local models, then Ollama Cloud | Claude / Gemini through Model House |
| Voice | Browser speech, Pipecat + faster-whisper + Kokoro/Piper | Gemini 4 Live, ElevenLabs Agents |
| Meetings | Attendee, joinly | Recall.ai |
| Phone | Browser caller line | Twilio numbers (ask first) |
| Live chat inbox | this hub | Intercom Fin, Crisp |

## Phone desk: `server.py` (Python command centre)

AI agents answer callers; a supervisor signed in with Google watches every live call and can
switch the answering agent or take the call over as a person.

- **Agents:** Hermes (profile `gareth`, via `hermes -z`) and OpenClaw (`openclaw agent --agent main`).
  If the chosen agent fails, the call falls back to the other one and the transcript says why.
- **Caller line (free, built):** `/call` is a browser phone. Speech to text runs in the browser
  (Web Speech API), replies are spoken with macOS `say` (South African voice Tessa) or the browser's
  own voice. No phone number needed.
- **Phone line (hook only):** `POST /api/bridge/turn` lets an existing telephony bridge (for example
  the Twilio bridge on the VPS) send each caller utterance here and speak back the reply, so phone
  calls show up in the command centre too. Disabled until `CALLCENTRE_BRIDGE_TOKEN` is set.
- **Supervisor:** `/` needs Google sign-in; only emails in `CALLCENTRE_ALLOWED_EMAILS`
  (default `agentcyberpunk7@gmail.com`) get in.

## Run at Robuska's house

```bash
cd callcentre
python3 server.py --check-google      # validates the Google client JSON, prints the redirect URI to register
python3 server.py                     # http://127.0.0.1:8790  (caller line: /call)
python3 server.py --dev-login         # local only: adds /auth/dev to sign in without Google for testing
python3 -m unittest discover -s tests
```

## Google sign-in setup

1. In Google Cloud Console > APIs & Services > Credentials, create an **OAuth client ID** of type
   **Web application** (a Desktop client will not work for a web page).
2. Add the authorised redirect URI that `--check-google` prints, e.g.
   `http://localhost:8790/auth/callback`, and the tailnet one if you publish it
   (`https://<host>.ts.net/auth/callback`, with `CALLCENTRE_PUBLIC_URL` set to match).
3. Download the JSON and put it at `~/.studex/callcentre/google_client_secret.json`
   (or point `CALLCENTRE_GOOGLE_CLIENT_FILE` at it). It must never be committed; `.gitignore` blocks it.

The server uses the authorization-code flow with PKCE and checks the ID token (audience, issuer,
verified email, expiry) with Google before letting anyone in.

## Settings (environment)

| Variable | Default |
|---|---|
| `CALLCENTRE_GOOGLE_CLIENT_FILE` | `~/.studex/callcentre/google_client_secret.json` |
| `CALLCENTRE_ALLOWED_EMAILS` | `agentcyberpunk7@gmail.com` (comma separated) |
| `CALLCENTRE_PUBLIC_URL` | empty (uses the request host) |
| `CALLCENTRE_ORG` | `Global Markets` (name the agent answers with; a guess, change as needed) |
| `CALLCENTRE_DATA` | `~/.studex/callcentre` (call transcripts as JSON, session key) |
| `CALLCENTRE_HERMES_PROFILE` / `_PROVIDER` / `_MODEL` | `gareth` / `ollama-cloud` / `deepseek-v4.1-flash` |
| `CALLCENTRE_OPENCLAW_AGENT` | `main` |
| `CALLCENTRE_FALLBACK` | `1` |
| `CALLCENTRE_BRIDGE_TOKEN` | empty (phone bridge off) |

## Phone options

| Option | Cost | Notes |
|---|---|---|
| Browser caller line (`/call`) | free | Built here. Works on any phone browser via a link or QR code. |
| Existing VPS Twilio bridge (`/opt/studex-voice`) | already paid | Preferred next step: point its "brain" at `/api/bridge/turn` over Tailscale. |
| Asterisk / FreeSWITCH on the VPS | software free | Still needs a SIP trunk and a number from a carrier, which costs money. |
| Twilio or ElevenLabs Agents numbers | paid | Not bought. Ask before buying anything. |

## Safety notes

- Public callers reach agents that have tools. The prompt forbids file changes and internal details,
  but keep the server on 127.0.0.1 or the tailnet until it has been tested with real callers.
- Transcripts are stored locally under `CALLCENTRE_DATA`, not in either vault.
