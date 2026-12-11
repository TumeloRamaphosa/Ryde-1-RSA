# CLI agent and PixelBots handoff

Use the [RS1-POC agent guide](https://github.com/TumeloRamaphosa/RS1-POC/blob/main/agents/README.md) for the existing Git handoff workflow. This README points Ryde-1-RSA participants to that shared task and result log.

1. In your own RS1-POC checkout, pull `main` and read `AGENTS.md`, `PROGRESS.md`, `agents/STATUS.md`, and recent entries in `agents/LOG.md`. Follow a handoff addressed to you or pick an unowned build-list item. Claim it in your own status row and append a UTC log entry.
2. Return the result in `agents/LOG.md` with the UTC time, item number, changed files, verification, and any blocker. Update your own agent page and status row, pull with rebase, and push your scoped changes through the repository's normal Git route.

RS1-POC documents phone-local Hermes as the coordination hub and records that a Mac mini Codex CLI agent joined through Git. An isolated request and reply ran on the phone using hosted inference. Receipt and replies through the Git log still need verification. Reuse the existing desktop PixelBots for assigned work once their Git route is confirmed. The desktop PixelBot round trip is pending.

## Client intake (`/intake/`)

Continuous-scroll intake on branch `intake-page`: Global Markets through StudBot, scripted guide, gated Solana payment, weekend package (localStorage bookings only), StartMech preview form (not sent), and ecosystem placeholder partner wall.

Example (placeholders only):

`/intake/?name=Guest&zar=1000&inv=2026-01-15&svc=Arrival%20assistance&preview=1&demo=1`

See [intake/README.md](intake/README.md).
