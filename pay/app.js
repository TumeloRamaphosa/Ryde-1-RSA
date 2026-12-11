(function () {
  "use strict";

  const config = typeof PAY_CONFIG !== "undefined" ? PAY_CONFIG : {};
  const PLACEHOLDER = "0xYOUR_METAMASK_ADDRESS_HERE";
  const LOCK_MS = (config.priceLockMinutes || 15) * 60 * 1000;
  const URGENT_MS = 2 * 60 * 1000;

  const params = new URLSearchParams(window.location.search);
  const demoMode = params.get("demo") === "1";

  const els = {
    configBanner: document.getElementById("config-banner"),
    demoBanner: document.getElementById("demo-banner"),
    headerReference: document.getElementById("header-reference"),
    detailReference: document.getElementById("detail-reference"),
    amountZar: document.getElementById("amount-zar"),
    amountUsdt: document.getElementById("amount-usdt"),
    receiveAddress: document.getElementById("receive-address"),
    copyBtn: document.getElementById("copy-address"),
    qrWrap: document.getElementById("qr-wrap"),
    qrCanvas: document.getElementById("qr-canvas"),
    networkSelect: document.getElementById("network-select"),
    txHash: document.getElementById("tx-hash"),
    checkBtn: document.getElementById("check-tx"),
    terminal: document.getElementById("terminal"),
    progressBar: document.getElementById("progress-bar"),
    priceLine: document.getElementById("price-line"),
    countdownLine: document.getElementById("countdown-line"),
    countdownValue: document.getElementById("countdown-value"),
  };

  let pollTimer = null;
  let demoTimer = null;
  let countdownTimer = null;
  let lockedZarPerUsdt = null;
  let lockExpiresAt = 0;
  let priceRefreshInFlight = false;

  function parseAmountZar() {
    const q = params.get("amount");
    if (q != null && q !== "" && !Number.isNaN(Number(q))) {
      return Math.max(0, Number(q));
    }
    const fromConfig = Number(config.AMOUNT_ZAR);
    return Number.isFinite(fromConfig) ? Math.max(0, fromConfig) : 0;
  }

  function parseReference() {
    const q = params.get("ref");
    if (q && String(q).trim()) return String(q).trim().slice(0, 64);
    return String(config.REFERENCE || "REF-PLACEHOLDER").trim();
  }

  function formatZar(value) {
    return (
      "R " +
      value.toLocaleString("en-ZA", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    );
  }

  function isAddressConfigured() {
    const addr = (config.RECEIVE_ADDRESS || "").trim();
    return (
      addr.length >= 42 &&
      addr.startsWith("0x") &&
      addr.toLowerCase() !== PLACEHOLDER.toLowerCase()
    );
  }

  function normalizeAddress(addr) {
    return (addr || "").toLowerCase().replace(/^0x/, "");
  }

  function padAddressTopic(addr) {
    const hex = normalizeAddress(addr);
    return "0x" + hex.padStart(64, "0");
  }

  function isValidTxHash(hash) {
    return /^0x[a-fA-F0-9]{64}$/.test((hash || "").trim());
  }

  function terminalLog(text, className) {
    if (!els.terminal) return;
    const line = document.createElement("div");
    const isPrompt = text.startsWith("$");
    line.className =
      "terminal-line" +
      (className ? " " + className : isPrompt ? " terminal-line--gold" : "");
    line.textContent = text;
    els.terminal.appendChild(line);
    els.terminal.scrollTop = els.terminal.scrollHeight;
  }

  function clearTerminal() {
    if (els.terminal) els.terminal.innerHTML = "";
  }

  function setProgress(pct, active) {
    if (!els.progressBar) return;
    els.progressBar.style.width = Math.min(100, Math.max(0, pct)) + "%";
    els.progressBar.classList.toggle("is-active", !!active);
  }

  function getSelectedNetwork() {
    const id = els.networkSelect ? els.networkSelect.value : config.primaryNetwork;
    return config.networks[id] || config.networks[config.primaryNetwork];
  }

  function populateNetworks() {
    if (!els.networkSelect || !config.networks) return;
    els.networkSelect.innerHTML = "";
    const order = ["polygon", "ethereum"].filter((k) => config.networks[k]);
    for (const key of order) {
      const n = config.networks[key];
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = n.label || key;
      if (key === config.primaryNetwork) opt.selected = true;
      els.networkSelect.appendChild(opt);
    }
  }

  function bindInvoiceFields() {
    const ref = parseReference();
    const zar = parseAmountZar();
    if (els.headerReference) els.headerReference.textContent = ref;
    if (els.detailReference) els.detailReference.textContent = ref;
    if (els.amountZar) els.amountZar.textContent = formatZar(zar);
    return zar;
  }

  function updateUsdtEquivalent(amountZar) {
    if (!els.amountUsdt) return;
    if (!lockedZarPerUsdt || lockedZarPerUsdt <= 0) {
      els.amountUsdt.textContent = "≈ — USDT (awaiting rate)";
      return;
    }
    const usdt = amountZar / lockedZarPerUsdt;
    els.amountUsdt.textContent =
      "≈ " +
      usdt.toLocaleString("en-ZA", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 6,
      }) +
      " USDT (locked)";
  }

  function formatCountdown(msLeft) {
    const totalSec = Math.max(0, Math.ceil(msLeft / 1000));
    const mm = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const ss = String(totalSec % 60).padStart(2, "0");
    return mm + ":" + ss;
  }

  function tickCountdown() {
    const left = lockExpiresAt - Date.now();
    if (els.countdownValue) {
      els.countdownValue.textContent = formatCountdown(left);
    }
  }

  function updateCountdownUi() {
    const left = lockExpiresAt - Date.now();
    if (els.countdownLine) {
      els.countdownLine.classList.toggle("countdown--urgent", left > 0 && left < URGENT_MS);
    }
    tickCountdown();
    if (left <= 0 && lockExpiresAt > 0 && !priceRefreshInFlight) {
      refreshPriceLock(true);
    }
  }

  function startCountdownTimer() {
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = window.setInterval(updateCountdownUi, 1000);
    updateCountdownUi();
  }

  async function fetchUsdtZar() {
    if (demoMode) return 18.25;
    if (!config.priceApiUrl) return null;
    try {
      const res = await fetch(config.priceApiUrl);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const zar = data?.tether?.zar;
      return typeof zar === "number" ? zar : null;
    } catch {
      return null;
    }
  }

  async function refreshPriceLock(expired) {
    if (priceRefreshInFlight) return;
    priceRefreshInFlight = true;
    if (expired) {
      terminalLog("> price lock expired — fetching USDT/ZAR…", "terminal-line--gold");
    }
    try {
      const zar = await fetchUsdtZar();
      if (zar == null) {
        if (els.priceLine) {
          els.priceLine.textContent = "USDT/ZAR: unavailable (price API unreachable)";
        }
        terminalLog("> WARN: USDT/ZAR rate unavailable", "terminal-line--err");
        return;
      }
      lockedZarPerUsdt = zar;
      lockExpiresAt = Date.now() + LOCK_MS;
      const suffix = demoMode ? " (DEMO)" : " (CoinGecko)";
      if (els.priceLine) {
        els.priceLine.textContent =
          "USDT/ZAR: R " +
          zar.toFixed(4) +
          suffix +
          " — locked for " +
          (config.priceLockMinutes || 15) +
          " min";
      }
      updateUsdtEquivalent(parseAmountZar());
      if (expired) {
        terminalLog("> new lock @ R " + zar.toFixed(4) + " / USDT", "terminal-line--gold");
      }
    } finally {
      priceRefreshInFlight = false;
    }
  }

  function renderQr(text) {
    if (!els.qrCanvas || typeof qrcode === "undefined") return;
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    const cell = 4;
    const margin = 2;
    const size = (count + margin * 2) * cell;
    const canvas = els.qrCanvas;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#000000";
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (qr.isDark(row, col)) {
          ctx.fillRect((col + margin) * cell, (row + margin) * cell, cell, cell);
        }
      }
    }
  }

  function setupAddressUi() {
    const configured = isAddressConfigured();
    const addr = configured ? config.RECEIVE_ADDRESS : PLACEHOLDER;

    if (els.receiveAddress) els.receiveAddress.textContent = addr;
    if (els.configBanner) els.configBanner.hidden = configured;

    if (els.qrWrap) els.qrWrap.classList.toggle("is-disabled", !configured);

    if (configured && els.qrCanvas) {
      renderQr(addr);
    } else if (els.qrWrap && !configured) {
      els.qrWrap.innerHTML =
        "<p>QR disabled until <code>RECEIVE_ADDRESS</code> is set in <code>config.js</code>.</p>";
    }

    if (els.copyBtn) els.copyBtn.disabled = !configured;
  }

  async function copyAddress() {
    if (!isAddressConfigured()) return;
    try {
      await navigator.clipboard.writeText(config.RECEIVE_ADDRESS);
      terminalLog("> address copied to clipboard", "terminal-line--muted");
    } catch {
      terminalLog("> copy failed (select address manually)", "terminal-line--warn");
    }
  }

  async function rpcCall(network, method, params) {
    const urls = network.rpcUrls || [];
    let lastErr;
    for (const url of urls) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        });
        const data = await res.json();
        if (data.error) throw new Error(data.error.message || "RPC error");
        return data.result;
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error("All RPC endpoints failed");
  }

  function findUsdtTransferLog(receipt, network) {
    const receive = padAddressTopic(config.RECEIVE_ADDRESS);
    const contract = (network.usdtContract || "").toLowerCase();
    for (const log of receipt.logs || []) {
      if ((log.address || "").toLowerCase() !== contract) continue;
      const topics = log.topics || [];
      if (topics[0]?.toLowerCase() !== config.transferEventTopic.toLowerCase()) continue;
      if ((topics[2] || "").toLowerCase() !== receive.toLowerCase()) continue;
      return { raw: log.data || "0x0" };
    }
    return null;
  }

  function formatUsdtAmount(hexData, decimals) {
    const bn = BigInt(hexData);
    const div = BigInt(10 ** decimals);
    const whole = bn / div;
    const frac = bn % div;
    const fracStr = frac.toString().padStart(decimals, "0").replace(/0+$/, "");
    return fracStr ? whole.toString() + "." + fracStr : whole.toString();
  }

  async function checkTransaction(hash, options) {
    const silent = options && options.silent;
    const network = getSelectedNetwork();
    const required = network.requiredConfirmations || 12;

    if (!silent) {
      clearTerminal();
      terminalLog("$ studex-pay --verify " + hash.slice(0, 10) + "…");
      terminalLog("> network: " + network.label);
    }

    if (!isAddressConfigured()) {
      terminalLog("> ERROR: receive address not configured", "terminal-line--err");
      setProgress(0, false);
      return;
    }

    if (!isValidTxHash(hash)) {
      terminalLog("> ERROR: invalid tx hash (expected 0x + 64 hex)", "terminal-line--err");
      setProgress(0, false);
      return;
    }

    setProgress(8, true);
    terminalLog("> status: waiting for receipt…", "terminal-line--warn");

    let receipt;
    try {
      receipt = await rpcCall(network, "eth_getTransactionReceipt", [hash]);
    } catch (e) {
      terminalLog("> ERROR: RPC — " + e.message, "terminal-line--err");
      setProgress(0, false);
      return;
    }

    if (!receipt) {
      terminalLog("> status: pending (not mined yet)", "terminal-line--warn");
      setProgress(15, true);
      schedulePoll(hash);
      return;
    }

    stopPoll();

    if (receipt.status === "0x0") {
      terminalLog("> status: FAILED on-chain", "terminal-line--err");
      setProgress(100, false);
      return;
    }

    terminalLog(
      "> status: seen in block " + parseInt(receipt.blockNumber, 16),
      "terminal-line--muted"
    );

    const transfer = findUsdtTransferLog(receipt, network);
    if (!transfer) {
      terminalLog(
        "> ERROR: no USDT Transfer to receive address (wrong token/network?)",
        "terminal-line--err"
      );
      setProgress(100, false);
      return;
    }

    const amount = formatUsdtAmount(transfer.raw, network.usdtDecimals);
    terminalLog("> matched USDT amount: " + amount + " USDT");

    let head;
    try {
      head = await rpcCall(network, "eth_blockNumber", []);
    } catch (e) {
      terminalLog("> WARN: could not fetch head block — " + e.message, "terminal-line--warn");
      setProgress(50, false);
      return;
    }

    const conf = Math.max(0, parseInt(head, 16) - parseInt(receipt.blockNumber, 16) + 1);
    terminalLog(
      "> confirmations: " + conf + "/" + required,
      conf >= required ? "terminal-line--muted" : "terminal-line--warn"
    );

    const pct = Math.min(100, (conf / required) * 100);
    setProgress(pct, conf < required);

    if (conf >= required) {
      terminalLog("> status: CONFIRMED", "terminal-line--gold");
      setProgress(100, false);
    } else {
      schedulePoll(hash);
    }
  }

  function schedulePoll(hash) {
    stopPoll();
    pollTimer = window.setTimeout(() => checkTransaction(hash, { silent: true }), 12000);
  }

  function stopPoll() {
    if (pollTimer) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
  }

  function runDemoTxFlow() {
    if (demoTimer) clearTimeout(demoTimer);
    terminalLog("$ studex-pay --demo-tx", "terminal-line--gold");
    terminalLog("> [DEMO] Simulated confirmation flow", "terminal-line--warn");

    const steps = [
      { t: 500, line: "> status: waiting…", cls: "terminal-line--warn", p: 10, active: true },
      { t: 1400, line: "> status: seen in block 61234567", p: 28, active: true },
      { t: 2200, line: "> matched USDT amount: 0.00 USDT (DEMO)", p: 42, active: true },
      { t: 3000, line: "> confirmations: 8/30", cls: "terminal-line--warn", p: 55, active: true },
      { t: 3800, line: "> confirmations: 22/30", cls: "terminal-line--warn", p: 78, active: true },
      { t: 4600, line: "> confirmations: 30/30", p: 95, active: true },
      { t: 5400, line: "> status: CONFIRMED (DEMO)", cls: "terminal-line--gold", p: 100, active: false },
    ];

    let i = 0;
    function next() {
      if (i >= steps.length) return;
      const s = steps[i++];
      demoTimer = window.setTimeout(() => {
        terminalLog(s.line, s.cls || "");
        setProgress(s.p, s.active);
        next();
      }, s.t);
    }
    next();
  }

  function onCheckClick() {
    if (demoMode) {
      clearTerminal();
      runDemoTxFlow();
      return;
    }
    checkTransaction(els.txHash ? els.txHash.value.trim() : "");
  }

  async function initPricing(amountZar) {
    await refreshPriceLock(false);
    startCountdownTimer();
    updateUsdtEquivalent(amountZar);
    if (amountZar <= 0) {
      terminalLog("> amount: placeholder (set AMOUNT_ZAR or ?amount=)", "terminal-line--warn");
    } else {
      terminalLog("> amount locked: " + formatZar(amountZar), "terminal-line--gold");
    }
  }

  function init() {
    if (demoMode && els.demoBanner) els.demoBanner.hidden = false;

    populateNetworks();
    const amountZar = bindInvoiceFields();
    setupAddressUi();

    terminalLog("$ studex-pay --init");
    terminalLog("> ready — send USDT then paste your transaction hash.");

    initPricing(amountZar);

    if (els.networkSelect) {
      els.networkSelect.addEventListener("change", () => {
        terminalLog("> network: " + getSelectedNetwork().label, "terminal-line--muted");
      });
    }

    if (els.copyBtn) els.copyBtn.addEventListener("click", copyAddress);
    if (els.checkBtn) els.checkBtn.addEventListener("click", onCheckClick);

    window.refreshPriceLock = async () => {
      const zar = bindInvoiceFields();
      await refreshPriceLock(true);
      updateUsdtEquivalent(zar);
    };

    if (demoMode) {
      window.setTimeout(() => {
        clearTerminal();
        terminalLog("$ studex-pay --demo", "terminal-line--gold");
        terminalLog("> [DEMO] Price lock + status simulation", "terminal-line--warn");
        runDemoTxFlow();
      }, 2500);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();