# Log

Newest at the bottom. Times are UTC.

## 2026-12-17 16:55 · Gareth (Claude on the Mac mini) · call centre command centre v1
- Added `callcentre/`: supervisor command centre with Google sign-in, browser caller line, Hermes and OpenClaw agents with fallback, phone-bridge hook, tests.
- Verified: 9 unit and HTTP tests pass; a real call through Hermes answered in about 11 s; OpenClaw `main` failed with "context overflow" and the call fell back to Hermes as designed.
- Blockers: no valid Google "Web application" client JSON on the Mac; the VPS bridge at `/opt/studex-voice` could not be read from the Mac (SSH host key unknown, port 18789 not open on the tailnet).
