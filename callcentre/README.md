# Call centre command centre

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
- **Front page (`/`):** StudBot runs the Hermes intake by voice or typing. See "Voice intake" below.
- **Supervisor:** `/team` needs Google sign-in; only emails in `CALLCENTRE_ALLOWED_EMAILS`
  (set per mech; no default) get in.

## Run on the Mac mini

```bash
cd callcentre
python3 server.py --check-google      # validates the Google client JSON, prints the redirect URI to register
python3 server.py                     # http://127.0.0.1:8790  (front page /, command centre /team, caller line /call)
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
| `CALLCENTRE_ALLOWED_EMAILS` | none: set it, comma separated; empty = nobody can sign in |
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

- **Consent:** web callers tick a box. Phone callers are asked, and nothing is written until they say yes. A no, or two unclear
  answers, means the call carries on unsaved and is dropped when it ends.
- **Withdrawal:** `POST /api/call/<id>/withdraw` deletes the conversation from disk and memory. Both web pages have a button.
- **Restarts:** saved calls come back into `/team`. A call active in the last two hours can carry on.

- Public callers reach agents that have tools. The prompt forbids file changes and internal details,
  but keep the server on 127.0.0.1 or the tailnet until it has been tested with real callers.
- Transcripts are stored locally under `CALLCENTRE_DATA`, not in either vault.

## Per-mech deployment (one call centre per client)

Each client (mech) gets its own call centre with its own supervisors, data folder and model key:

1. Copy `mech.env.example` to the host (or Secret Manager) and fill it for that mech. Never commit it.
2. Build and run the container: `docker build -t studex-callcentre callcentre/`, then
   `docker run --env-file <mech>.env -p 127.0.0.1:<port>:8080 studex-callcentre`.
   Publish it on the tailnet with Tailscale Serve, or deploy the image to Cloud Run.
3. `CALLCENTRE_DEFAULT_AGENT=bridge` answers through the model bridge (LiteLLM) with that mech's key,
   so no local Hermes or OpenClaw is needed and each client's spend is tracked separately.
   Hermes and OpenClaw remain available where their CLIs are installed.

Browser text-to-speech (`/api/tts`) still needs macOS `say`; in a container the caller page falls back
to the browser's own voice.


## Voice intake (front page)

StudBot asks five set questions (goals, what to build, what it should do, timeline, budget). The sheet beside it
fills in from the answers, the client corrects it, adds contact details and sends it. The option values match the
hermes-intake form. It asks for consent first, says it is an AI, and stops for a person when asked.

| Part | How it works |
|---|---|
| Questions | Fixed in `intake.py`, each with a recorded clip in `static/voice/` (Kokoro, voice `bm_george`, speed 0.94) |
| Brain | Optional. With `CALLCENTRE_MODEL_BRIDGE_*` set, the model adds one sentence that responds to the client. Hermes and OpenClaw are never used here, because they have tools and this page is public |
| Live voice | Optional. `pip install kokoro-onnx soundfile`, ffmpeg, and `CALLCENTRE_KOKORO_MODEL` / `CALLCENTRE_KOKORO_VOICES` pointing at the files from the kokoro-onnx `model-files-v1.0` release. Without it, new sentences appear as text only |
| Client sheet | Saved with the call under `CALLCENTRE_DATA` and shown in `/team`, with a preview of its Mechs row (`Pending KYC`, basics only). Nothing is sent to Notion |

To change a question, edit `static/voice/lines.json` and record the clip again with the same voice.
