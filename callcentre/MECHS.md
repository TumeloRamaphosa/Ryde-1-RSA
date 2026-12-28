# Company mechs

> **Owner's decisions, 28 December 2026. Don't change these.**
> - **Voice:** the original StudBot page's voice (`studbot/interview/`): a Claude voice first, then the device's, then the
>   recorded Kokoro `bm_george`. This server can only use the last one, because Claude's voice works only inside Claude
>   pages. Tumelo is confirming which one he means. Don't choose another.
> - **Brain:** Claude, reading only that mech's own vault. The word matching below isn't the brain. Keep it as the safety
>   check: prices, unknown answers and handover.
> - **One Obsidian vault per mech.** Never let one mech read another's.
> - **Art:** use the mech images and videos already in the Studex Freepik (Magnific) account. Don't generate new ones.

A mech is a company's character on `/mech/<id>`. It answers by voice or text from facts that company has approved, word for
word. If nothing matches it says so and offers a person. No model writes its answers, and it never gives a price.

## Add a company

1. Check the Mechs register. If the company isn't cleared, stop: no profile, no facts, no name in any public place.
2. On the host, create a private folder and set `CALLCENTRE_MECHS_DIR` to it. **This repo is public. Real profiles never go in it.**
3. Copy `mechs/red-armadillo.json` to `<id>.json` there. The file name must match the `id`.
4. Fill in `facts`. Each needs:

| Field | Meaning |
|---|---|
| `ask` | A few ways a client would ask it |
| `answer` | The exact words the mech says |
| `source` | Where the fact comes from. Shown to supervisors, never to clients |
| `approved_by` | The person who approved it |

5. Remove `test_version`, set `cleared` to `true`, and restart the server. Check its log: a profile with a problem is not
   loaded, and the reason is printed.

A private profile replaces the public sample with the same id. If the private one has a problem, neither loads.

## How well it understands

Matching is by words, so it can miss a question phrased in a new way. It then offers a person, which is the safe failure.
Supervisors see "no approved answer used" in `/team`. Use those to add new `ask` phrases.

## Pictures and voice

`static/mech-placeholder.jpg` is a Studex bull mech, standing in until artwork is chosen. All mechs share StudBot's voice for now.
With Kokoro set up, the server prepares each mech's lines when it starts. Allow a few minutes on a small machine.

## Each mech's vault

| Note | Holds |
|---|---|
| `Company.md` | Who they are and their story |
| `Products.md` | What they sell |
| `Approved answers.md` | What the mech may say, with a source and who approved it |
| `Never say.md` | Prices, promises and private matters |
| `Contacts.md` | Who takes over from the mech |

Only `Approved answers.md` feeds what the mech says. Vaults stay on a private host.

## Next steps

| # | Task | Suits | Done when |
|---|---|---|---|
| 1 | Turn a vault's `Approved answers.md` into that mech's profile file | Hermes | A changed note appears in the mech after a reload, and an unapproved line never does |
| 2 | Let Claude word the answer from the matched facts, with the current checks still applied | Claude | Questions outside the vault are still refused, and no price gets through |
| 3 | Add the Freepik mech videos, one per mech | Dot | Each cleared mech has its own video, tested on desktop, Fold and Pixel |
| 4 | Run it privately over Tailscale for a real microphone test | OpenClaw | Tumelo talks to a mech on his phone |
| 5 | Check the voice against the original page | Claude, Tumelo approves | Tumelo says it is the right voice |
