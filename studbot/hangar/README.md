# Speaking mechs page

The front page where a visitor picks a mech and talks to it. It reuses the voice, microphone and turn-taking code from
`studbot/interview/`. Don't change that voice.

- **Brain:** Claude, given one mech's facts per call. Each mech has its own conversation.
- **Voice order:** Claude voice, then the device's, then recorded Kokoro clips in `voice.js` (`bm_george`, speed 0.94).
- **Where it runs in full:** as a Claude page. On our own website there is no Claude voice or brain, so it falls back to the
  device's voice and set answers until a server supplies them. `callcentre/` is where to add that.
- **Add a mech:** add an entry to `MECHS` in `index.html` and to `mechs.json`. Only use facts Tumelo has approved. Never put a
  partner's name or facts in this public repo.

## To do
1. Swap the Red Armadillo stand-in picture for its Freepik video.
2. Feed each mech's facts from its own Obsidian vault.
3. Connect a server brain and voice for the public website, with visitor and spend limits.
4. Test a real microphone on desktop, Fold and Pixel.
