#!/usr/bin/env node
/**
 * Minimal USDT Transfer poller (Polygon + Ethereum).
 * Credentials and addresses via env vars only — never commit secrets.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const TRANSFER_TOPIC =
  "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

const NETWORKS = {
  polygon: {
    usdt: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
    decimals: 6,
    rpcEnv: "POLYGON_RPC_URL",
    defaultRpc: "https://polygon-rpc.com",
    startEnv: "START_BLOCK_POLYGON",
    stateKey: "lastBlockPolygon",
  },
  ethereum: {
    usdt: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
    decimals: 6,
    rpcEnv: "ETHEREUM_RPC_URL",
    defaultRpc: "https://ethereum.publicnode.com",
    startEnv: "START_BLOCK_ETHEREUM",
    stateKey: "lastBlockEthereum",
  },
};

const RECEIVE = (process.env.RECEIVE_ADDRESS || "").trim();
const WEBHOOK = (process.env.NOTIFY_WEBHOOK_URL || "").trim();
const STATE_FILE =
  process.env.WATCH_STATE_FILE ||
  path.join(__dirname, ".watch-state.json");

function padTopicAddress(addr) {
  return "0x" + addr.toLowerCase().replace(/^0x/, "").padStart(64, "0");
}

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  } catch {
    return {};
  }
}

function saveState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + "\n");
}

async function rpc(url, method, params) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const body = await res.json();
  if (body.error) throw new Error(body.error.message || "RPC error");
  return body.result;
}

function formatAmount(hex, decimals) {
  const v = BigInt(hex);
  const d = BigInt(10 ** decimals);
  const w = v / d;
  const f = v % d;
  const fs = f.toString().padStart(decimals, "0").replace(/0+$/, "");
  return fs ? `${w}.${fs}` : String(w);
}

async function pollNetwork(name, cfg, state) {
  const rpcUrl = process.env[cfg.rpcEnv] || cfg.defaultRpc;
  const toTopic = padTopicAddress(RECEIVE);
  const head = parseInt(await rpc(rpcUrl, "eth_blockNumber", []), 16);
  let from =
    state[cfg.stateKey] != null
      ? parseInt(state[cfg.stateKey], 10)
      : parseInt(process.env[cfg.startEnv] || "0", 10);
  if (!from) from = Math.max(0, head - 500);

  const logs = await rpc(rpcUrl, "eth_getLogs", [
    {
      address: cfg.usdt,
      fromBlock: "0x" + from.toString(16),
      toBlock: "0x" + head.toString(16),
      topics: [TRANSFER_TOPIC, null, toTopic],
    },
  ]);

  const transfers = [];
  for (const log of logs || []) {
    const txHash = log.transactionHash;
    const block = parseInt(log.blockNumber, 16);
    const amount = formatAmount(log.data, cfg.decimals);
    transfers.push({ network: name, txHash, block, amount });
  }

  state[cfg.stateKey] = head + 1;
  return transfers;
}

async function notify(payload) {
  if (!WEBHOOK || WEBHOOK.includes("placeholder")) {
    console.log("[notify]", JSON.stringify(payload));
    return;
  }
  await fetch(WEBHOOK, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

async function main() {
  if (!RECEIVE || !RECEIVE.startsWith("0x") || RECEIVE.length < 42) {
    console.error("Set RECEIVE_ADDRESS (public address) in the environment.");
    process.exit(1);
  }

  const state = loadState();
  const all = [];

  for (const [name, cfg] of Object.entries(NETWORKS)) {
    try {
      const found = await pollNetwork(name, cfg, state);
      all.push(...found);
      console.log(`[${name}] ${found.length} new transfer(s), head persisted`);
    } catch (e) {
      console.error(`[${name}] error:`, e.message);
    }
  }

  saveState(state);

  for (const t of all) {
    await notify({
      type: "usdt_incoming",
      ...t,
      receiveAddress: RECEIVE,
      at: new Date().toISOString(),
    });
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});