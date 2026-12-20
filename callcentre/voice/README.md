# Voice

Every voice engine talks to the same brain: the hub's OpenAI-compatible endpoint
`POST <hub>/v1/chat/completions` (Bearer `VOICE_TOKEN`, model `client:<slug>`, header `x-call-ref` per call).
So whichever engine speaks, the call shows on the Ops Floor, uses the client's script, can be taken over,
and is archived to Obsidian and Notion.

| Engine | Cost | State |
|---|---|---|
| Browser voice page `/voice/<client>` (Web Speech API in, speechSynthesis out, barge-in) | free | Built, in `hub/public/voice.*` |
| Phone: VPS Twilio bridge -> `POST /api/bridge/turn` (same contract as `../server.py`) | Twilio minutes | Hub side built and tested; bridge needs `BRIDGE_TOKEN` + tailnet ACL |
| **Pipecat** (open source, BSD-2): Silero VAD for barge-in, faster-whisper to listen, Kokoro or Piper to talk | free, runs at Robuska's house | Recommended next step, see below |
| **Gemini 4 Live** (Google's newest real-time speaking model, Live API, released 2 Dec 2026) | about $0.005/min in + $0.018/min out (~$0.023/min); check Google's pricing page first. Free tier lets Google use the data, so test only | Paid switch, not built |
| ElevenLabs Agents with a custom LLM | per minute | Point "Custom LLM" at `<PUBLIC_URL>/v1/chat/completions` with `VOICE_TOKEN` |
| Jarvis (`jarvis/`, from new-one): desktop/PWA voice app with the Ricky face, OpenAI Realtime | OpenAI Realtime per minute | Brought in as is; see `jarvis/README.md` |
| Talking guide for the client page (`talking-guide/`, from the studex-talking-guide branch) | free + optional ElevenLabs | Preview only |

## Pipecat at Robuska's house (open-source default)
```
pip install "pipecat-ai[silero,whisper,openai,kokoro]"
```
Use `OpenAILLMService(base_url="<hub>/v1", api_key=VOICE_TOKEN, model="client:<slug>")` as the LLM in the
pipeline, Silero VAD with interruptions on, `WhisperSTTService` (faster-whisper) and Kokoro or Piper TTS.
Pipecat's transports cover the browser (SmallWebRTC), phone (Twilio media streams) and Daily rooms.
Check Pipecat's current docs for exact class names before writing the bot; they change between releases.

## Gemini 4 Live (paid switch)
Same idea, one live audio stream both ways with interruptions and tools. Give it one tool, `ask_agent(text)`,
that calls the hub's `/v1/chat/completions`, so the script, takeover and archive still apply. Key goes in
Keychain or the Cloudflare Secrets Store as `GEMINI_API_KEY`, never in git.
