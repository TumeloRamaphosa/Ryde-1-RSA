# Meetings: send an agent into Google Meet, Zoom or Teams

The agent joins as a participant, listens, answers with the client's script, and the meeting shows on the
Ops Floor like any other conversation, so you can take over (your typed reply is spoken by the agent).

## Default: Attendee (open source, Apache-2.0, self-hosted)
Attendee runs one Django container plus Postgres and Redis (about 2-4 GB RAM), so put it on a Linux box,
not Robuska's house: openopc once GCP billing is fixed, otherwise studex-coffee.

1. On the Linux box: `git clone https://github.com/attendee-labs/attendee && cd attendee`, then follow its
   "Self hosting" section (`docker compose up`). Create an API token in its dashboard.
2. Google Meet needs a Google account for the bot to sign in with. Make a dedicated one (not your own).
   Zoom needs a Zoom Marketplace app (Meeting SDK) with its client id and secret set in Attendee.
3. In the hub's env: `ATTENDEE_URL=http://<linux-box>:8000`, `ATTENDEE_KEY=<token>`, and `PUBLIC_URL` set to the
   hub's public HTTPS address (Attendee loads `PUBLIC_URL/voice/<client>?mode=meeting...` inside the meeting).
4. Ops Floor > Meeting: pick the client, paste the meeting link, Send agent.

How it works: the hub calls `POST /api/v1/bots` with `voice_agent_settings.url` = the client's voice page.
Attendee opens that page in its own Chrome, gives it the meeting audio as the microphone, and plays what the page
says into the meeting. The page sends each sentence to the hub (`/api/v/turn`), so takeover and the archive work.

Not yet tested in a live meeting. The browser's built-in speech recognition needs Chrome with network access
inside the Attendee container; if it does not work there, switch the voice page to the Pipecat engine (../voice).

## Also good
- **joinly** (open source MCP server, Docker image ~2.3 GB): joins Meet/Zoom/Teams and speaks, with Whisper or
  Deepgram to listen and Kokoro or ElevenLabs to talk. Point its LLM at the hub
  (`OPENAI_BASE_URL=<PUBLIC_URL>/v1`, `OPENAI_API_KEY=<VOICE_TOKEN>`, model `client:<slug>`, header `x-channel: meeting`).
  OpenClaw can drive joinly as an MCP tool.
- **Vexa** (Apache-2.0): best for transcripts and notes. Its "speak into the call" endpoint was not wired as of Dec 2026.
- **Recall.ai** (paid, hosted, per recording hour): the least work, no servers. Ask Tumelo before signing up.
