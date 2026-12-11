# USDT incoming watcher

Optional background polling for USDT `Transfer` events to `RECEIVE_ADDRESS` on Polygon (primary) and Ethereum (fallback). Intended for founder notifications and bookkeeping — not required for the static pay page to work.

**Import with workflow `active: false`.** Enable only after credentials and addresses are configured.

## n8n workflow

File: [`usdt-incoming-to-notion.json`](./usdt-incoming-to-notion.json)

1. Import in n8n (JSON).
2. Create credentials in n8n UI (never commit secrets):
   - **HTTP / JSON-RPC** — Polygon and Ethereum RPC (or reuse public endpoints with rate-limit awareness).
   - **Notion** — integration token; set database ID placeholder in the Notion node.
   - **Webhook or HTTP** — Obsidian vault sync endpoint or local relay (placeholder URL).
   - **Email / Slack / etc.** — founder notification channel.
3. Replace placeholder environment values:
   - `RECEIVE_ADDRESS` (same public address as `pay/config.js`).
   - `NOTION_DATABASE_ID` — e.g. `00000000-0000-0000-0000-000000000000`.
   - `OBSIDIAN_VAULT_WEBHOOK_URL` — e.g. `https://your-sync.example/webhook/incoming-usdt`.
4. Workflow stores `lastProcessedBlockPolygon` and `lastProcessedBlockEthereum` in **workflow static data** between runs.
5. Set schedule interval (default idea: every 5 minutes).
6. Turn **Active** on only after founder approval.

Validate JSON locally:

```bash
jq empty pay/watcher/usdt-incoming-to-notion.json
```

## Node script (`watch.mjs`)

Lightweight poller for dev or cron. Reads config from environment variables only.

```bash
export RECEIVE_ADDRESS=0xYourPublicAddressHere
export POLYGON_RPC_URL=https://polygon-rpc.com
export ETHEREUM_RPC_URL=https://ethereum.publicnode.com
export NOTIFY_WEBHOOK_URL=https://your-placeholder-webhook.example/usdt-incoming
# optional: START_BLOCK_POLYGON=0 START_BLOCK_ETHEREUM=0
node pay/watcher/watch.mjs
```

Writes state to `pay/watcher/.watch-state.json` (gitignored if you add it locally — do not commit state with PII).

## Contract addresses

Same as `pay/config.js`:

- Polygon USDT: `0xc2132D05D31c914a87C6611C10748AEb04B58e8F`
- Ethereum USDT: `0xdAC17F958D2ee523a2206206994597C13D831ec7`

Transfer topic: `0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef`