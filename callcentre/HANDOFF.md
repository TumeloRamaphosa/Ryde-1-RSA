# Handoff: StudBot voice front page

For the next agent (Hermes, Claude Code, OpenClaw, or one in a Herdr or Orca session). This repo is public:
no keys, addresses, machine names, client names or partner names.

## Start here

```bash
git fetch origin && git checkout agent/claude/hermes-voice-front
cd callcentre
python3 -m unittest discover -s tests       # 22 tests, no installs needed
python3 server.py --dev-login               # http://127.0.0.1:8790  ->  /  and  /auth/dev
```

Claim one task in `STATUS.md`, work on your own branch `agent/<name>/<task>`, open a draft PR, and add to `LOG.md`.
Nothing merges, deploys, calls anyone or spends money without the owner's typed yes.

## Tasks

| # | Task | Suits | Done when |
|---|---|---|---|
| 1 | Run it on a private host with Tailscale Serve, with the real model bridge and Kokoro | Hermes | The owner completes one intake by voice on a phone, and it shows in `/team` |
| 2 | Limits before it goes public: calls per visitor, live calls at once, daily model budget, abandoned calls close themselves | Claude Code | Tests show the limits hold |
| 3 | Privacy notice page linked from the consent box, a retention period, and deletion on request | Claude Code, owner approves wording | Linked and approved |
| 4 | Notion: after a supervisor presses Approve, create one Mechs row from `notion_preview`, once only | Hermes | A made-up client creates exactly one `Pending KYC` row |
| 4b | Connect the new-one brain. Contract and checks: `BRAIN.md` | Claude Code | The four checks in `BRAIN.md` pass |
| 5 | Join up with the live hermes-intake site, which already has `/api/submit` and `/api/voice-intake`. Get its full source with the Vercel CLI first | Claude Code | One intake, one place where requests land |
| 5b | Done: `intake.form_payload()` builds the live form's body, and a test locks the accepted values. It sends nothing | Claude Code | Extend the test once `api/submit.js` can be read in full |
| 6 | Public address, then a "Talk to StudBot" button on the main site | Owner approves | Tasks 2 and 3 done first |
| 7 | Outgoing calls through the phone bridge, only to clients who asked for a call | OpenClaw | AI disclosure and consent are spoken first; one approved test call |
| 8 | New look, once the owner has chosen the style | Claude Code | Owner signs off screenshots |

## Speaking mechs

The current focus. Read `MECHS.md` first: it has the owner's decisions and the task list. Branch: `agent/claude/speaking-mechs`.
Partner names, clearances and company facts are never written in this public repo. Ask Tumelo for the private project brief.

## Known gaps

- A phone caller can refuse saving, but can only withdraw later by asking a person. The web pages have a delete button.
- Deleting removes this server's copy. Backups and anything already copied elsewhere need their own deletion step.
- `/team` does not yet send an alert when a client asks for a person.
- The questions are in English only.
