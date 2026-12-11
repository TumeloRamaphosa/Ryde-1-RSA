(function () {
  "use strict";

  const config = typeof PAY_CONFIG !== "undefined" ? PAY_CONFIG : {};

  function payAsset() {
    return String(config.PAY_ASSET || "SOL").toUpperCase() === "USDT" ? "USDT" : "SOL";
  }
  const SOL_PLACEHOLDER = "YOUR_SOLANA_ADDRESS_HERE";
  const EVM_PLACEHOLDER = "0xYOUR_METAMASK_ADDRESS_HERE";
  const LOCK_MS = (config.priceLockMinutes || 15) * 60 * 1000;
  const URGENT_MS = 2 * 60 * 1000;
  const INCOMING_POLL_MS = 15000;

  const params = new URLSearchParams(window.location.search);
  const demoMode = params.get("demo") === "1";

  const els = {
    configBanner: document.getElementById("config-banner"),
    demoBanner: document.getElementById("demo-banner"),
    headerReference: document.getElementById("header-reference"),
    headerReferenceRow: document.getElementById("header-reference-row"),
    detailReference: document.getElementById("detail-reference"),
    referenceRow: document.getElementById("reference-row"),
    referenceDt: document.getElementById("reference-dt"),
    amountZar: document.getElementById("amount-zar"),
    amountUsdt: document.getElementById("amount-usdt"),
    receiveAddress: document.getElementById("receive-address"),
    copyBtn: document.getElementById("copy-address"),
    qrWrap: document.getElementById("qr-wrap"),
    qrCanvas: document.getElementById("qr-canvas"),
    networkSelect: document.getElementById("network-select"),
    txHash: document.getElementById("tx-hash"),
    txHashLabel: document.getElementById("tx-hash-label"),
    checkBtn: document.getElementById("check-tx"),
    pollBtn: document.getElementById("poll-incoming"),
    terminal: document.getElementById("terminal"),
    progressBar: document.getElementById("pay-progress-bar"),
    priceLine: document.getElementById("price-line"),
    countdownLine: document.getElementById("countdown-line"),
    countdownValue: document.getElementById("countdown-value"),
    payNoteList: document.getElementById("pay-note-list"),
  };

  let pollTimer = null;
  let demoTimer = null;
  let countdownTimer = null;
  let incomingPollTimer = null;
  let lockedZarPerUsd = null;
  let lockedZarPerSol = null;
  let lockedSolUsd = null;
  let lockExpiresAt = 0;
  let priceRefreshInFlight = false;
  let rateValid = false;
  let rateSourceLabel = "";
  const RATE_MIN_ZAR_PER_USDT = config.zarPerUsdtMin ?? 10;
  const RATE_MAX_ZAR_PER_USDT = config.zarPerUsdtMax ?? 30;
  const RATE_MIN_ZAR_PER_SOL = config.zarPerSolMin ?? 500;
  const RATE_MAX_ZAR_PER_SOL = config.zarPerSolMax ?? 20000;
  let lastSeenIncomingSig = null;
  let paymentConfirmed = false;

  function notifyPaymentConfirmed() {
    if (paymentConfirmed) return;
    paymentConfirmed = true;
    try {
      sessionStorage.setItem("studex_intake_payment_ok", "1");
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new CustomEvent("studex-payment-confirmed"));
  }

  function getNetwork(id) {
    const key = id || config.primaryNetwork;
    return config.networks?.[key] || config.networks?.[config.primaryNetwork];
  }

  function getSelectedNetwork() {
    const id = els.networkSelect ? els.networkSelect.value : config.primaryNetwork;
    return getNetwork(id);
  }

  function isSolanaNetwork(network) {
    return (network?.type || network?.id) === "solana";
  }

  function receiveForNetwork(network) {
    if (isSolanaNetwork(network)) {
      return (config.RECEIVE_ADDRESS_SOLANA || "").trim();
    }
    return (config.RECEIVE_ADDRESS_EVM || config.RECEIVE_ADDRESS || "").trim();
  }

  function isPlaceholderAddress(network, addr) {
    if (!addr) return true;
    if (isSolanaNetwork(network)) {
      return (
        addr === SOL_PLACEHOLDER ||
        addr.toLowerCase() === SOL_PLACEHOLDER.toLowerCase()
      );
    }
    return addr.toLowerCase() === EVM_PLACEHOLDER.toLowerCase();
  }

  function isAddressConfigured(network) {
    network = network || getSelectedNetwork();
    const addr = receiveForNetwork(network);
    if (isSolanaNetwork(network)) {
      return addr.length >= 32 && addr.length <= 44 && !isPlaceholderAddress(network, addr);
    }
    return addr.length >= 42 && addr.startsWith("0x") && !isPlaceholderAddress(network, addr);
  }

  function parseReference() {
    const q = params.get("ref");
    return q && String(q).trim() ? String(q).trim().slice(0, 64) : null;
  }

  /** @returns {{ zar: number|null, usdt: number|null }} */
  function parsePaymentFromQuery() {
    const zarRaw = params.get("zar");
    const usdtRaw = params.get("amount");
    let zar = null;
    let usdt = null;
    if (zarRaw != null && zarRaw !== "" && !Number.isNaN(Number(zarRaw))) {
      zar = Math.max(0, Number(zarRaw));
    }
    if (usdtRaw != null && usdtRaw !== "" && !Number.isNaN(Number(usdtRaw))) {
      usdt = Math.max(0, Number(usdtRaw));
    }
    return { zar, usdt };
  }

  function lockedUsdtAmount() {
    if (payAsset() !== "USDT") return null;
    const { zar, usdt } = parsePaymentFromQuery();
    if (usdt != null && usdt > 0) return roundUsdt(usdt);
    if (zar != null && zar > 0 && rateValid && lockedZarPerUsd && lockedZarPerUsd > 0) {
      return roundUsdt(zar / lockedZarPerUsd);
    }
    return null;
  }

  function lockedSolAmount() {
    if (payAsset() !== "SOL") return null;
    const { zar, usdt: solFromAmount } = parsePaymentFromQuery();
    if (solFromAmount != null && solFromAmount > 0) return roundSol(solFromAmount);
    if (zar != null && zar > 0 && rateValid && lockedZarPerSol && lockedZarPerSol > 0) {
      return roundSol(zar / lockedZarPerSol);
    }
    return null;
  }

  function lockedPaymentAmount() {
    return payAsset() === "USDT" ? lockedUsdtAmount() : lockedSolAmount();
  }

  function getTestPaymentAmount() {
    if (payAsset() === "USDT") return 1;
    if (lockedSolUsd && lockedSolUsd > 0) return roundSol(1 / lockedSolUsd);
    return null;
  }

  function roundUsdt(n) {
    if (n == null || Number.isNaN(n)) return null;
    return Math.round(n * 100) / 100;
  }

  function roundSol(n) {
    if (n == null || Number.isNaN(n)) return null;
    return Math.round(n * 10000) / 10000;
  }

  function zarPerUsdtInBounds(rate) {
    return typeof rate === "number" && rate >= RATE_MIN_ZAR_PER_USDT && rate <= RATE_MAX_ZAR_PER_USDT;
  }

  function zarPerSolInBounds(rate) {
    return typeof rate === "number" && rate >= RATE_MIN_ZAR_PER_SOL && rate <= RATE_MAX_ZAR_PER_SOL;
  }

  function lockedZarRate() {
    return payAsset() === "USDT" ? lockedZarPerUsd : lockedZarPerSol;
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

  function formatUsdt(value) {
    const n = roundUsdt(value);
    if (n == null) return "— USDT";
    return (
      n.toLocaleString("en-ZA", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }) + " USDT"
    );
  }

  function formatSol(value) {
    const n = roundSol(value);
    if (n == null) return "— SOL";
    return (
      n.toLocaleString("en-ZA", {
        minimumFractionDigits: 4,
        maximumFractionDigits: 4,
      }) + " SOL"
    );
  }

  function formatCryptoAmount(value) {
    return payAsset() === "USDT" ? formatUsdt(value) : formatSol(value);
  }

  function setRateUnavailableUi() {
    rateValid = false;
    lockedZarPerUsd = null;
    lockedZarPerSol = null;
    lockedSolUsd = null;
    rateSourceLabel = "";
    if (els.priceLine) els.priceLine.textContent = "Live rate unavailable, please refresh";
    if (els.qrWrap) els.qrWrap.hidden = true;
    if (els.amountUsdt) {
      const { zar, usdt: amt } = parsePaymentFromQuery();
      if (amt != null && amt > 0) {
        els.amountUsdt.textContent = formatCryptoAmount(amt) + " (locked)";
      } else if (zar != null && zar > 0) {
        els.amountUsdt.textContent = "≈ — " + payAsset() + " (live rate unavailable)";
      }
    }
    if (window.PaymentTracker?.refreshQrs) window.PaymentTracker.refreshQrs();
  }

  function bindInvoiceFields() {
    const ref = parseReference();
    if (els.headerReference) els.headerReference.textContent = ref || "—";
    if (els.detailReference) els.detailReference.textContent = ref || "—";
    const showRef = !!ref;
    if (els.referenceRow) els.referenceRow.hidden = !showRef;
    if (els.referenceDt) els.referenceDt.hidden = !showRef;
    if (els.headerReferenceRow) els.headerReferenceRow.hidden = !showRef;

    const { zar, usdt } = parsePaymentFromQuery();
    refreshAmountDisplay(zar, usdt);
    return { zar, usdt };
  }

  function refreshAmountDisplay(zar, usdt) {
    const rate = lockedZarRate();
    if (!zar && !usdt) {
      if (els.amountZar) els.amountZar.textContent = "—";
      if (els.amountUsdt) els.amountUsdt.textContent = "Add ?zar= or ?amount= to the link";
      return;
    }
    if (usdt != null && usdt > 0) {
      if (els.amountUsdt) els.amountUsdt.textContent = formatCryptoAmount(usdt) + " (locked)";
      if (els.amountZar) {
        if (rate && rate > 0) {
          els.amountZar.textContent = formatZar(usdt * rate);
        } else {
          els.amountZar.textContent = "—";
        }
      }
      return;
    }
    if (zar != null && zar > 0) {
      if (els.amountZar) els.amountZar.textContent = formatZar(zar);
      if (els.amountUsdt) {
        if (rateValid && rate && rate > 0) {
          els.amountUsdt.textContent = "≈ " + formatCryptoAmount(zar / rate) + " (locked)";
        } else if (!rateValid && !demoMode) {
          els.amountUsdt.textContent = "≈ — " + payAsset() + " (live rate unavailable)";
        } else {
          els.amountUsdt.textContent = "≈ — " + payAsset() + " (awaiting rate)";
        }
      }
    }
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

  function populateNetworks() {
    if (!els.networkSelect || !config.networks) return;
    els.networkSelect.innerHTML = "";
    const order = ["solana"];
    if (config.showEvmNetworks !== false) order.push("polygon", "ethereum");
    for (const key of order) {
      if (!config.networks[key]) continue;
      const n = config.networks[key];
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = n.label || key;
      if (key === config.primaryNetwork) opt.selected = true;
      els.networkSelect.appendChild(opt);
    }
  }

  function updatePayNote(network) {
    if (!els.payNoteList) return;
    if (isSolanaNetwork(network)) {
      if (payAsset() === "SOL") {
        els.payNoteList.innerHTML =
          "<li>Send <strong>native SOL</strong> on <strong>Solana mainnet</strong>.</li>" +
          "<li>Scan the Solana Pay QR or paste your <strong>transaction signature</strong> after sending.</li>" +
          "<li>StudEx will <strong>never</strong> ask for your recovery phrase or private key.</li>";
      } else {
        els.payNoteList.innerHTML =
          "<li>Send <strong>SPL USDT</strong> on <strong>Solana</strong>.</li>" +
          "<li>Scan the Solana Pay QR or paste your <strong>transaction signature</strong> after sending.</li>" +
          "<li>Wrong network or token can mean <strong>lost funds</strong>.</li>" +
          "<li>StudEx will <strong>never</strong> ask for your recovery phrase or private key.</li>";
      }
    } else {
      els.payNoteList.innerHTML =
        "<li>Send <strong>USDT</strong> on this EVM network (secondary).</li>" +
        "<li>Only USDT on the selected chain. Wrong network or token can mean <strong>lost funds</strong>.</li>" +
        "<li>StudEx will <strong>never</strong> ask for your recovery phrase or private key.</li>";
    }
  }

  function buildSolanaPayUri(network, addr, cryptoAmount) {
    if (window.PaymentTracker?.buildUri) {
      return window.PaymentTracker.buildUri(cryptoAmount, window.PaymentTracker.getActiveReference());
    }
    const q = new URLSearchParams();
    if (payAsset() === "USDT") q.set("spl-token", network.usdtMint);
    if (cryptoAmount != null && cryptoAmount > 0) q.set("amount", String(cryptoAmount));
    return "solana:" + addr + "?" + q.toString();
  }

  function formatCountdown(msLeft) {
    const totalSec = Math.max(0, Math.ceil(msLeft / 1000));
    const mm = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const ss = String(totalSec % 60).padStart(2, "0");
    return mm + ":" + ss;
  }

  function updateCountdownUi() {
    const left = lockExpiresAt - Date.now();
    if (els.countdownLine) {
      els.countdownLine.classList.toggle("countdown--urgent", left > 0 && left < URGENT_MS);
    }
    if (els.countdownValue) els.countdownValue.textContent = formatCountdown(left);
    if (left <= 0 && lockExpiresAt > 0 && !priceRefreshInFlight) {
      refreshPriceLock(true);
    }
  }

  function startCountdownTimer() {
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = window.setInterval(updateCountdownUi, 1000);
    updateCountdownUi();
  }

  async function fetchCoingeckoTetherZar() {
    const url =
      config.usdZarPriceApiUrl ||
      "https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=zar";
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const zar = data?.tether?.zar;
      return typeof zar === "number" ? zar : null;
    } catch {
      return null;
    }
  }

  async function fetchErApiUsdZar() {
    const url = config.usdZarFallbackApiUrl || "https://open.er-api.com/v6/latest/USD";
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const zar = data?.rates?.ZAR;
      return typeof zar === "number" ? zar : null;
    } catch {
      return null;
    }
  }

  async function fetchCoingeckoSolZarUsd() {
    const url =
      config.solZarPriceApiUrl ||
      "https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=zar,usd";
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const zar = data?.solana?.zar;
      const usd = data?.solana?.usd;
      return {
        zar: typeof zar === "number" ? zar : null,
        usd: typeof usd === "number" ? usd : null,
      };
    } catch {
      return { zar: null, usd: null };
    }
  }

  async function fetchZarPerUsdt() {
    if (demoMode) return { rate: 17.45, usd: 1, source: "DEMO" };
    let rate = await fetchCoingeckoTetherZar();
    let source = "CoinGecko";
    if (!zarPerUsdtInBounds(rate)) {
      rate = await fetchErApiUsdZar();
      source = "open.er-api.com";
    }
    if (!zarPerUsdtInBounds(rate)) return null;
    return { rate, usd: 1, source };
  }

  async function fetchZarPerSol() {
    if (demoMode) return { rate: 3500, usd: 200, source: "DEMO" };
    const cg = await fetchCoingeckoSolZarUsd();
    let rate = cg.zar;
    let usd = cg.usd;
    let source = "CoinGecko";
    if (!zarPerSolInBounds(rate)) {
      if (!usd || usd <= 0) {
        const solo = await fetchCoingeckoSolZarUsd();
        usd = solo.usd;
      }
      const zarPerUsd = await fetchErApiUsdZar();
      if (usd && zarPerUsd) rate = usd * zarPerUsd;
      source = "CoinGecko+open.er-api.com";
    }
    if (!zarPerSolInBounds(rate)) return null;
    if (!usd || usd <= 0) {
      const solo = await fetchCoingeckoSolZarUsd();
      usd = solo.usd;
    }
    return { rate, usd, source };
  }

  async function refreshPriceLock(expired) {
    if (priceRefreshInFlight) return;
    priceRefreshInFlight = true;
    const asset = payAsset();
    if (expired) {
      terminalLog(
        "> price lock expired — fetching " + (asset === "SOL" ? "SOL/ZAR" : "USD/ZAR") + "…",
        "terminal-line--gold"
      );
    }
    try {
      const fetched = asset === "SOL" ? await fetchZarPerSol() : await fetchZarPerUsdt();
      if (!fetched) {
        setRateUnavailableUi();
        terminalLog("> WARN: live rate unavailable or out of bounds", "terminal-line--err");
        return;
      }
      rateValid = true;
      rateSourceLabel = fetched.source;
      lockExpiresAt = Date.now() + LOCK_MS;
      const suffix = demoMode ? " (DEMO)" : "";
      if (asset === "SOL") {
        lockedZarPerSol = fetched.rate;
        lockedSolUsd = fetched.usd || null;
        lockedZarPerUsd = null;
        if (els.priceLine) {
          els.priceLine.textContent =
            "SOL/ZAR: R " +
            fetched.rate.toLocaleString("en-ZA", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
            suffix +
            " · locked " +
            (config.priceLockMinutes || 15) +
            " min";
        }
        if (expired) {
          terminalLog("> new lock @ R " + fetched.rate.toFixed(2) + " per SOL", "terminal-line--gold");
        }
      } else {
        lockedZarPerUsd = fetched.rate;
        lockedZarPerSol = null;
        lockedSolUsd = null;
        if (els.priceLine) {
          els.priceLine.textContent =
            "USD/ZAR: R " +
            fetched.rate.toFixed(2) +
            suffix +
            " · locked " +
            (config.priceLockMinutes || 15) +
            " min";
        }
        if (expired) {
          terminalLog("> new lock @ R " + fetched.rate.toFixed(2) + " per USDT", "terminal-line--gold");
        }
      }
      if (els.qrWrap && isAddressConfigured(getSelectedNetwork())) {
        els.qrWrap.hidden = false;
      }
      bindInvoiceFields();
      setupAddressUi();
      if (window.PaymentTracker?.refreshQrs) window.PaymentTracker.refreshQrs();
    } finally {
      priceRefreshInFlight = false;
    }
  }

  function renderQr(text) {
    if (!els.qrCanvas || typeof qrcode === "undefined") return;
    if (!els.qrWrap) return;
    if (!els.qrWrap.querySelector("canvas")) {
      els.qrWrap.innerHTML = "";
      els.qrWrap.appendChild(els.qrCanvas);
    }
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
    const network = getSelectedNetwork();
    const configured = isAddressConfigured(network);
    const addr = configured ? receiveForNetwork(network) : isSolanaNetwork(network) ? SOL_PLACEHOLDER : EVM_PLACEHOLDER;

    if (els.receiveAddress) els.receiveAddress.textContent = addr;
    if (els.configBanner) {
      els.configBanner.hidden = configured;
      els.configBanner.textContent = "";
      els.configBanner.innerHTML =
        "<strong>Address not configured.</strong> Set the public receive address in <code>pay/config.js</code>. QR and copy stay disabled until then.";
    }

    if (els.qrWrap) els.qrWrap.classList.toggle("is-disabled", !configured);

    if (els.txHashLabel) {
      els.txHashLabel.textContent = isSolanaNetwork(network)
        ? "Transaction signature"
        : "Transaction hash";
    }
    if (els.txHash) {
      els.txHash.placeholder = isSolanaNetwork(network) ? "base58 signature…" : "0x…";
    }
    if (els.pollBtn) els.pollBtn.hidden = !isSolanaNetwork(network);

    updatePayNote(network);

    if (configured && els.qrWrap && window.PaymentTracker?.refreshQrs) {
      window.PaymentTracker.refreshQrs();
    } else if (configured && els.qrWrap && rateValid) {
      const amt = lockedPaymentAmount();
      if (amt != null && amt > 0) {
        renderQr(buildSolanaPayUri(network, addr, amt));
        els.qrWrap.hidden = false;
      } else {
        els.qrWrap.hidden = true;
      }
    } else if (configured && els.qrWrap && !rateValid) {
      els.qrWrap.hidden = true;
    } else if (els.qrWrap && !configured) {
      els.qrWrap.innerHTML =
        "<p>QR disabled until receive address is configured in <code>config.js</code>.</p>";
    }

    if (els.copyBtn) els.copyBtn.disabled = !configured;
  }

  async function copyAddress() {
    const network = getSelectedNetwork();
    if (!isAddressConfigured(network)) return;
    try {
      await navigator.clipboard.writeText(receiveForNetwork(network));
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

  function isValidEvmHash(hash) {
    return /^0x[a-fA-F0-9]{64}$/.test((hash || "").trim());
  }

  function isValidSolanaSig(sig) {
    return /^[1-9A-HJ-NP-Za-km-z]{87,88}$/.test((sig || "").trim());
  }

  function padAddressTopic(addr) {
    const hex = (addr || "").toLowerCase().replace(/^0x/, "");
    return "0x" + hex.padStart(64, "0");
  }

  function findEvmUsdtTransfer(receipt, network, receiveEvm) {
    const receive = padAddressTopic(receiveEvm);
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

  function formatEvmUsdtAmount(hexData, decimals) {
    const bn = BigInt(hexData);
    const div = BigInt(10 ** decimals);
    const whole = bn / div;
    const frac = bn % div;
    const fracStr = frac.toString().padStart(decimals, "0").replace(/0+$/, "");
    return fracStr ? whole.toString() + "." + fracStr : whole.toString();
  }

  function solanaNativeSolReceived(tx, walletPubkey) {
    if (!tx?.meta?.preBalances || !tx?.transaction?.message) return null;
    const msg = tx.transaction.message;
    const keys = (msg.accountKeys || []).map((k) =>
      typeof k === "string" ? k : k.pubkey?.toString?.() || k.pubkey || ""
    );
    const idx = keys.indexOf(walletPubkey);
    if (idx < 0) return null;
    const pre = tx.meta.preBalances[idx];
    const post = tx.meta.postBalances[idx];
    if (pre == null || post == null) return null;
    const lamports = post - pre;
    if (lamports <= 0) return null;
    return lamports / 1e9;
  }

  function solanaUsdtReceived(tx, owner, mint) {
    if (!tx?.meta) return null;
    const pre = new Map();
    for (const b of tx.meta.preTokenBalances || []) {
      if (b.mint === mint && b.owner === owner) {
        pre.set(b.accountIndex, Number(b.uiTokenAmount?.uiAmount || 0));
      }
    }
    let best = 0;
    for (const b of tx.meta.postTokenBalances || []) {
      if (b.mint !== mint || b.owner !== owner) continue;
      const after = Number(b.uiTokenAmount?.uiAmount || 0);
      const before = pre.has(b.accountIndex) ? pre.get(b.accountIndex) : 0;
      const delta = after - before;
      if (delta > best) best = delta;
    }
    if (best > 0) return { amount: best };
    return null;
  }

  async function checkSolanaSignature(sig, options) {
    const silent = options && options.silent;
    const network = getSelectedNetwork();
    const required = network.requiredConfirmations || 32;
    const owner = receiveForNetwork(network);
    const mint = network.usdtMint;

    if (!silent) {
      if (!options?.keepLog) clearTerminal();
      terminalLog("$ studex-pay --verify " + sig.slice(0, 12) + "…");
      terminalLog("> network: " + network.label);
    }

    if (!isAddressConfigured(network)) {
      terminalLog("> ERROR: receive address not configured", "terminal-line--err");
      setProgress(0, false);
      return;
    }

    if (!isValidSolanaSig(sig)) {
      terminalLog("> ERROR: invalid signature (base58, ~88 chars)", "terminal-line--err");
      setProgress(0, false);
      return;
    }

    setProgress(10, true);
    terminalLog("> status: waiting…", "terminal-line--warn");

    let statuses;
    try {
      statuses = await rpcCall(network, "getSignatureStatuses", [[sig], { searchTransactionHistory: true }]);
    } catch (e) {
      terminalLog("> ERROR: RPC — " + e.message, "terminal-line--err");
      setProgress(0, false);
      return;
    }

    const st = statuses?.value?.[0];
    if (!st) {
      terminalLog("> status: not found (pending or unknown signature)", "terminal-line--warn");
      setProgress(12, true);
      schedulePoll(sig, "solana");
      return;
    }

    if (st.err) {
      terminalLog("> status: FAILED on-chain", "terminal-line--err");
      setProgress(100, false);
      return;
    }

    terminalLog("> status: seen (slot " + st.slot + ")", "terminal-line--muted");

    let tx;
    try {
      tx = await rpcCall(network, "getTransaction", [
        sig,
        { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 },
      ]);
    } catch (e) {
      terminalLog("> WARN: could not load tx — " + e.message, "terminal-line--warn");
    }

    let receivedSol = null;
    let receivedUsdt = null;
    if (tx) {
      if (payAsset() === "SOL") {
        receivedSol = solanaNativeSolReceived(tx, owner);
      } else {
        receivedUsdt = solanaUsdtReceived(tx, owner, mint);
      }
    }
    if (!receivedSol && !receivedUsdt) {
      terminalLog(
        payAsset() === "SOL"
          ? "> ERROR: no native SOL credit to receive wallet (wrong network or token?)"
          : "> ERROR: no USDT credit to receive address (wrong token/network?)",
        "terminal-line--err"
      );
      setProgress(100, false);
      return;
    }

  if (receivedSol != null) {
      terminalLog("> matched SOL amount: " + receivedSol.toFixed(4) + " SOL");
    } else {
      terminalLog("> matched amount: " + receivedUsdt.amount + " USDT");
    }

    const conf = st.confirmations ?? 0;
    const status = st.confirmationStatus;
    const done =
      status === "finalized" || (typeof conf === "number" && conf >= required);
    terminalLog(
      "> confirmations: " +
        (status || conf) +
        (typeof conf === "number" ? " (" + conf + "/" + required + ")" : ""),
      done ? "terminal-line--muted" : "terminal-line--warn"
    );

    const pct =
      typeof conf === "number" ? Math.min(100, (conf / required) * 100) : status === "finalized" ? 100 : 40;
    setProgress(pct, !done);

    if (done) {
      terminalLog("> status: CONFIRMED", "terminal-line--gold");
      setProgress(100, false);
      stopPoll();
      notifyPaymentConfirmed();
    } else {
      schedulePoll(sig, "solana");
    }
  }

  async function checkEvmTransaction(hash, options) {
    const silent = options && options.silent;
    const network = getSelectedNetwork();
    const required = network.requiredConfirmations || 12;
    const receiveEvm = receiveForNetwork(network);

    if (!silent) {
      clearTerminal();
      terminalLog("$ studex-pay --verify " + hash.slice(0, 10) + "…");
      terminalLog("> network: " + network.label);
    }

    if (!isAddressConfigured(network)) {
      terminalLog("> ERROR: receive address not configured", "terminal-line--err");
      setProgress(0, false);
      return;
    }

    if (!isValidEvmHash(hash)) {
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
      schedulePoll(hash, "evm");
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

    const transfer = findEvmUsdtTransfer(receipt, network, receiveEvm);
    if (!transfer) {
      terminalLog("> ERROR: no USDT Transfer to receive address", "terminal-line--err");
      setProgress(100, false);
      return;
    }

    const amount = formatEvmUsdtAmount(transfer.raw, network.usdtDecimals);
    terminalLog("> matched USDT amount: " + amount + " USDT");

    let head;
    try {
      head = await rpcCall(network, "eth_blockNumber", []);
    } catch (e) {
      terminalLog("> WARN: could not fetch head block", "terminal-line--warn");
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
      schedulePoll(hash, "evm");
    }
  }

  let pollKind = "solana";

  function schedulePoll(id, kind) {
    stopPoll();
    pollKind = kind || pollKind;
    pollTimer = window.setTimeout(() => {
      if (pollKind === "solana") checkSolanaSignature(id, { silent: true, keepLog: true });
      else checkEvmTransaction(id, { silent: true });
    }, 12000);
  }

  function stopPoll() {
    if (pollTimer) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
  }

  async function pollIncomingTransfers() {
    const network = getSelectedNetwork();
    if (!isSolanaNetwork(network) || !isAddressConfigured(network) || demoMode) return;
    const owner = receiveForNetwork(network);
    const mint = network.usdtMint;
    terminalLog(
      "> polling incoming " + payAsset() + " to " + owner.slice(0, 8) + "…",
      "terminal-line--muted"
    );
    setProgress(5, true);
    try {
      const sigs = await rpcCall(network, "getSignaturesForAddress", [owner, { limit: 12 }]);
      for (const entry of sigs || []) {
        if (!entry?.signature || entry.err) continue;
        if (entry.signature === lastSeenIncomingSig) break;
        const tx = await rpcCall(network, "getTransaction", [
          entry.signature,
          { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 },
        ]);
        const got =
          payAsset() === "SOL"
            ? solanaNativeSolReceived(tx, owner)
            : solanaUsdtReceived(tx, owner, mint);
        const amt = payAsset() === "SOL" ? got : got?.amount;
        if (amt != null && amt > 0) {
          lastSeenIncomingSig = entry.signature;
          terminalLog(
            "> incoming " +
              payAsset() +
              " detected: " +
              (payAsset() === "SOL" ? amt.toFixed(4) + " SOL" : amt + " USDT"),
            "terminal-line--gold"
          );
          await checkSolanaSignature(entry.signature, { silent: true, keepLog: true });
          return;
        }
      }
      terminalLog("> no new " + payAsset() + " transfers yet", "terminal-line--muted");
      setProgress(0, false);
    } catch (e) {
      terminalLog("> poll error: " + e.message, "terminal-line--err");
      setProgress(0, false);
    }
  }

  function startIncomingPoll() {
    if (incomingPollTimer) clearInterval(incomingPollTimer);
    const network = getSelectedNetwork();
    if (!isSolanaNetwork(network)) return;
    incomingPollTimer = window.setInterval(pollIncomingTransfers, INCOMING_POLL_MS);
  }

  function runDemoTxFlow() {
    if (demoTimer) clearTimeout(demoTimer);
    const locked = lockedPaymentAmount();
    terminalLog("$ studex-pay --demo-tx", "terminal-line--gold");
    terminalLog("> [DEMO] Solana-style confirmation flow", "terminal-line--warn");
    const amt = locked != null ? formatCryptoAmount(locked) : "—";
    const steps = [
      { t: 400, line: "> status: waiting…", cls: "terminal-line--warn", p: 10, active: true },
      { t: 1200, line: "> status: seen (slot 298001234)", p: 30, active: true },
      {
        t: 2000,
        line: "> matched " + payAsset() + " amount: " + amt + " (DEMO)",
        p: 45,
        active: true,
      },
      { t: 2800, line: "> confirmations: 12/32", cls: "terminal-line--warn", p: 60, active: true },
      { t: 3600, line: "> confirmations: 32/32", p: 90, active: true },
      { t: 4400, line: "> status: CONFIRMED (DEMO)", cls: "terminal-line--gold", p: 100, active: false },
    ];
    let i = 0;
    function next() {
      if (i >= steps.length) {
        notifyPaymentConfirmed();
        return;
      }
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
    const network = getSelectedNetwork();
    const raw = els.txHash ? els.txHash.value.trim() : "";
    if (demoMode) {
      clearTerminal();
      runDemoTxFlow();
      return;
    }
    if (isSolanaNetwork(network)) checkSolanaSignature(raw);
    else checkEvmTransaction(raw);
  }

  async function initPricing() {
    await refreshPriceLock(false);
    startCountdownTimer();
    const { zar, usdt } = parsePaymentFromQuery();
    if (!zar && !usdt) {
      terminalLog("> amount: pass ?zar= or ?amount= in the payment link", "terminal-line--warn");
    } else if (zar) {
      terminalLog("> ZAR due locked: " + formatZar(zar), "terminal-line--gold");
    } else {
      terminalLog("> " + payAsset() + " due locked: " + formatCryptoAmount(usdt), "terminal-line--gold");
    }
  }

  function init() {
    if (demoMode && els.demoBanner) els.demoBanner.hidden = false;
    populateNetworks();
    bindInvoiceFields();
    setupAddressUi();

    terminalLog("$ studex-pay --init");
    terminalLog(
      "> Solana " +
        payAsset() +
        " primary — paste signature or poll incoming."
    );

    initPricing();

    if (els.networkSelect) {
      els.networkSelect.addEventListener("change", () => {
        setupAddressUi();
        terminalLog("> network: " + getSelectedNetwork().label, "terminal-line--muted");
        startIncomingPoll();
      });
    }

    if (els.copyBtn) els.copyBtn.addEventListener("click", copyAddress);
    if (els.checkBtn) els.checkBtn.addEventListener("click", onCheckClick);
    if (els.pollBtn) {
      els.pollBtn.addEventListener("click", () => {
        pollIncomingTransfers();
      });
    }

    if (isSolanaNetwork(getSelectedNetwork()) && (parsePaymentFromQuery().zar || parsePaymentFromQuery().usdt)) {
      startIncomingPoll();
    }

    if (demoMode && !window.PaymentTracker) {
      window.setTimeout(() => {
        clearTerminal();
        terminalLog("$ studex-pay --demo", "terminal-line--gold");
        terminalLog("> [DEMO] Price lock + Solana status", "terminal-line--warn");
        runDemoTxFlow();
      }, 2000);
    }
  }

  window.IntakePayment = {
    getPayAsset: () => payAsset(),
    getLockedZarPerUsd: () => lockedZarPerUsd,
    getLockedZarPerSol: () => lockedZarPerSol,
    getLockedZarRate: () => lockedZarRate(),
    getTestPaymentAmount: () => getTestPaymentAmount(),
    isRateValid: () => rateValid,
    isConfirmed: () =>
      paymentConfirmed ||
      (function () {
        try {
          return sessionStorage.getItem("studex_intake_payment_ok") === "1";
        } catch {
          return false;
        }
      })(),
    lockedUsdtAmount,
    lockedSolAmount,
    lockedPaymentAmount,
    formatZar,
    refreshQr: () => setupAddressUi(),
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();