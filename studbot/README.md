# StudBot station for Ryde

StudBot is Ryde's station view of its AI team: who is working, what they are doing, and what needs Ryde's approval. It is run by Studex on Paperclip.

## What is here

| File | What it is |
|---|---|
| `index.html` | The station page: studio floor, approval card, task wall and goal. Static, opens in any browser. Activity is simulated until each agent is connected. |

Open it locally: `open studbot/index.html` (Mac) or double-click the file.

## How Ryde's work gets made

Studex makes Ryde's designs, images and videos in the Studex Studio, a private design studio on Studex hardware. It is reachable only over Studex's private network (Tailscale) and is never public. Finished work comes to Ryde through StudBot for approval before anything ships.

- Design canvas: layouts and screens for the Ryde app and site.
- Image and video studio: visuals and the weekly Ryde recap video.
- Models are routed through one gateway, and Ryde data only goes to paid, approved models.

## Rules

- No keys, passwords or tokens in this repo. They live on the host only.
- Nothing ships to Ryde customers without Ryde's approval in StudBot.

## Next

1. Connect the real agents so the floor shows live activity.
2. Host the station at a Ryde link, behind login.
3. First deliverable: the weekly Ryde recap video.
