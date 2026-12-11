/**
 * Read-only Solana Pay reference tracking + client receipt (no wallet, no backend).
 */
(function () {
  "use strict";

  const PAY_CONFIG_LOCAL = typeof PAY_CONFIG !== "undefined" ? PAY_CONFIG : {};

  function payAsset() {
    return String(PAY_CONFIG_LOCAL.PAY_ASSET || "SOL").toUpperCase() === "USDT" ? "USDT" : "SOL";
  }

  const TRACK_MS = 5000;
  const STAGES = ["waiting", "seen", "confirmed", "finalized"];
  const params = new URLSearchParams(window.location.search);
  const mockRpc = params.get("mock_rpc") === "1" || params.get("demo") === "1";

  let fullReference = "";
  let testReference = "";
  let testMode = false;
  let pollTimer = null;
  let mockTimer = null;
  let lastStage = "waiting";
  let activeReference = "";
  let sessionReceipt = null;

  const ui = {};

  function network() {
    return PAY_CONFIG_LOCAL.networks?.[PAY_CONFIG_LOCAL.primaryNetwork] || PAY_CONFIG_LOCAL.networks?.solana;
  }

  function mint() {
    return network()?.usdtMint || "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";
  }

  function receiveAddress() {
    return (PAY_CONFIG_LOCAL.RECEIVE_ADDRESS_SOLANA || "").trim();
  }

  function usdtAta() {
    return (PAY_CONFIG_LOCAL.USDT_RECEIVER_ATA || "").trim();
  }

  async function generateReferencePubkey() {
    if (!crypto.subtle?.generateKey) {
      return "11111111111111111111111111111111";
    }
    try {
      const kp = await crypto.subtle.generateKey({ name: "ED25519" }, true, ["sign", "verify"]);
      const raw = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
      return SolanaBase58.encode(raw);
    } catch {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      return SolanaBase58.encode(bytes);
    }
  }

  function expectedPaymentAmount() {
    if (testMode) {
      const t = window.IntakePayment?.getTestPaymentAmount?.();
      if (t != null && t > 0) return t;
      return payAsset() === "USDT" ? 1 : null;
    }
    const a = window.IntakePayment?.lockedPaymentAmount?.();
    if (a != null && a > 0) return a;
    return null;
  }

  function explorerTxUrl(sig) {
    return "https://explorer.solana.com/tx/" + encodeURIComponent(sig);
  }

  function formatSast(unixSec) {
    return new Date(unixSec * 1000).toLocaleString("en-ZA", {
      timeZone: "Africa/Johannesburg",
      dateStyle: "medium",
      timeStyle: "medium",
    });
  }

  function bindUi() {
    ui.track = document.getElementById("pay-chain-tracker");
    ui.steps = document.querySelectorAll(".pay-chain-step");
    ui.status = document.getElementById("pay-tracker-status");
    ui.amountState = document.getElementById("pay-tracker-amount");
    ui.sig = document.getElementById("pay-tracker-sig");
    ui.explorer = document.getElementById("pay-tracker-explorer");
    ui.testToggle = document.getElementById("pay-test-toggle");
    ui.qrTestWrap = document.getElementById("qr-wrap-test");
    ui.qrTestCanvas = document.getElementById("qr-canvas-test");
    ui.receiptWrap = document.getElementById("pay-receipt");
    ui.receiptCard = document.getElementById("receipt-content");
    ui.receiptTestWrap = document.getElementById("pay-receipt-test");
    ui.receiptTestCard = document.getElementById("receipt-content-test");
    ui.receiptDownload = document.getElementById("receipt-download");
    ui.receiptCopy = document.getElementById("receipt-copy");
    ui.receiptDownloadTest = document.getElementById("receipt-download-test");
    ui.receiptCopyTest = document.getElementById("receipt-copy-test");
    ui.referenceLine = document.getElementById("pay-reference-line");
  }

  function setStage(stage, detail) {
    lastStage = stage;
    const idx = STAGES.indexOf(stage);
    ui.steps?.forEach((el) => {
      const s = el.getAttribute("data-stage");
      const si = STAGES.indexOf(s);
      el.classList.toggle("is-active", s === stage);
      el.classList.toggle("is-done", si >= 0 && si < idx);
    });
    if (ui.status && detail) ui.status.textContent = detail;
  }

  function formatAmt(n) {
    const asset = payAsset();
    if (asset === "SOL") return n.toFixed(4) + " SOL";
    return n.toFixed(2) + " USDT";
  }

  function setAmountState(kind, received, expected) {
    if (!ui.amountState) return;
    if (kind === "ok") {
      ui.amountState.textContent = "Amount received: " + formatAmt(received) + " (matches)";
      ui.amountState.className = "pay-tracker-amount pay-tracker-amount--ok";
    } else if (kind === "under") {
      ui.amountState.textContent =
        "Underpaid: received " + formatAmt(received) + ", expected " + formatAmt(expected);
      ui.amountState.className = "pay-tracker-amount pay-tracker-amount--warn";
    } else if (kind === "over") {
      ui.amountState.textContent =
        "Overpaid: received " + formatAmt(received) + ", expected " + formatAmt(expected);
      ui.amountState.className = "pay-tracker-amount pay-tracker-amount--warn";
    } else {
      ui.amountState.textContent = "";
      ui.amountState.className = "pay-tracker-amount";
    }
  }

  function getActiveReference() {
    return testMode ? testReference : fullReference;
  }

  function buildUri(amount, reference) {
    const addr = receiveAddress();
    const q = new URLSearchParams();
    if (payAsset() === "USDT") q.set("spl-token", mint());
    if (amount != null && amount > 0) q.set("amount", String(amount));
    if (reference) q.set("reference", reference);
    return "solana:" + addr + "?" + q.toString();
  }

  function renderQr(canvas, text) {
    if (!canvas || typeof qrcode === "undefined") return;
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    const cell = 4;
    const margin = 2;
    const size = (count + margin * 2) * cell;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#000000";
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (qr.isDark(row, col)) ctx.fillRect((col + margin) * cell, (row + margin) * cell, cell, cell);
      }
    }
  }

  function refreshQrs() {
    const fullAmt = window.IntakePayment?.lockedPaymentAmount?.() ?? null;
    const testAmt = window.IntakePayment?.getTestPaymentAmount?.() ?? null;
    const rateOk = window.IntakePayment?.isRateValid?.() === true;
    const mainCanvas = document.getElementById("qr-canvas");
    const mainWrap = document.getElementById("qr-wrap");
    const showMain = rateOk && fullAmt != null && fullAmt > 0 && !testMode;
    if (showMain) {
      renderQr(mainCanvas, buildUri(fullAmt, fullReference));
    }
    if (mainWrap) mainWrap.hidden = !showMain;
    if (testAmt != null && testAmt > 0) {
      renderQr(ui.qrTestCanvas, buildUri(testAmt, testReference));
    }
    if (ui.qrTestWrap) ui.qrTestWrap.hidden = !testMode;
    activeReference = getActiveReference();
    if (ui.referenceLine) {
      ui.referenceLine.textContent =
        "Reference: " + activeReference + (testMode ? " (test)" : " (invoice)");
    }
    resetTrackerVisual();
    startPollingIfVisible();
  }

  function startPollingIfVisible() {
    const panel = document.getElementById("pay-panel");
    if (panel && panel.hidden) return;
    startPolling();
  }

  function resetTrackerVisual() {
    setStage("waiting", "Waiting for payment on reference " + activeReference.slice(0, 8) + "…");
    setAmountState();
    if (ui.sig) ui.sig.textContent = "";
    if (ui.explorer) ui.explorer.hidden = true;
  }

  async function rpc(method, rpcParams) {
    if (mockRpc) return null;
    const urls = network()?.rpcUrls || [];
    for (const url of urls) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: rpcParams }),
        });
        const data = await res.json();
        if (data.error) throw new Error(data.error.message || "rpc error");
        return data.result;
      } catch {
        /* try next */
      }
    }
    return null;
  }

  function solanaNativeReceived(tx, walletPubkey) {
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

  function solanaUsdtReceived(tx, owner, mintStr) {
    if (!tx?.meta) return null;
    const pre = new Map();
    for (const b of tx.meta.preTokenBalances || []) {
      if (b.mint === mintStr && b.owner === owner) {
        pre.set(b.accountIndex, Number(b.uiTokenAmount?.uiAmount || 0));
      }
    }
    let best = 0;
    for (const b of tx.meta.postTokenBalances || []) {
      if (b.mint !== mintStr || b.owner !== owner) continue;
      const after = Number(b.uiTokenAmount?.uiAmount || 0);
      const before = pre.has(b.accountIndex) ? pre.get(b.accountIndex) : 0;
      const delta = after - before;
      if (delta > best) best = delta;
    }
    return best > 0 ? best : null;
  }

  function txReferencesMatch(tx, ref) {
    if (!tx?.transaction || !ref) return false;
    const msg = tx.transaction.message;
    const keys = msg?.accountKeys || [];
    const keyStrs = keys.map((k) => (typeof k === "string" ? k : k.pubkey || ""));
    return keyStrs.includes(ref);
  }

  function compareAmount(received, expected) {
    if (expected == null || expected <= 0) return "ok";
    const eps =
      payAsset() === "SOL" ? Math.max(0.0001, expected * 0.002) : Math.max(0.000001, expected * 1e-6);
    if (received + eps < expected) return "under";
    if (received > expected + eps) return "over";
    return "ok";
  }

  function showSigLink(sig) {
    if (ui.sig) ui.sig.textContent = "Signature: " + sig;
    if (ui.explorer) {
      ui.explorer.href = explorerTxUrl(sig);
      ui.explorer.textContent = "View on Solana Explorer";
      ui.explorer.hidden = false;
    }
  }

  function renderReceipt(data) {
    const wrap = data.isTest ? ui.receiptTestWrap : ui.receiptWrap;
    const card = data.isTest ? ui.receiptTestCard : ui.receiptCard;
    if (!card || !wrap) return;
    const asset = data.asset || payAsset();
    const rate = window.IntakePayment?.getLockedZarRate?.() || 0;
    const zar =
      rate > 0
        ? (data.amount * rate).toLocaleString("en-ZA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : "—";
    const rateLabel = asset === "SOL" ? "SOL/ZAR (locked)" : "ZAR rate (locked)";
    const amtStr = asset === "SOL" ? data.amount.toFixed(4) + " SOL" : data.amount.toFixed(2) + " USDT";
    const testBanner = data.isTest
      ? '<p class="receipt-test-banner">TEST — ~$1 ' + asset + "</p>"
      : "";
    card.innerHTML =
      testBanner +
      '<header class="receipt-header"><img src="assets/studex-logo.png" alt="" class="receipt-logo" width="120" /><p class="receipt-brand">Studex Global Markets</p><p class="receipt-title">Payment receipt</p></header>' +
      "<dl class=\"receipt-dl\"><dt>Confirmed (SAST)</dt><dd>" +
      data.sast +
      "</dd><dt>Amount (" +
      asset +
      ")</dt><dd>" +
      amtStr +
      "</dd><dt>ZAR equivalent</dt><dd>R " +
      zar +
      "</dd><dt>" +
      rateLabel +
      "</dt><dd>R " +
      (rate > 0 ? rate.toLocaleString("en-ZA", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—") +
      "</dd><dt>Transaction</dt><dd><a href=\"" +
      explorerTxUrl(data.signature) +
      "\" rel=\"noopener noreferrer\">" +
      data.signature.slice(0, 20) +
      "…</a></dd><dt>Receiving wallet</dt><dd>" +
      data.receive +
      "</dd><dt>Reference</dt><dd>" +
      data.reference +
      "</dd></dl>";
    wrap.hidden = false;
    try {
      sessionStorage.setItem(
        "studex_intake_receipt",
        JSON.stringify({ ...data, zarDisplay: zar })
      );
    } catch {
      /* session only */
    }
  }

  function onChainConfirmed(payload) {
    showSigLink(payload.signature);
    const cmp = compareAmount(payload.amount, payload.expected);
    setAmountState(cmp, payload.amount, payload.expected);
    setStage(payload.commitment === "finalized" ? "finalized" : "confirmed", "Payment confirmed on-chain.");

    const receipt = {
      isTest: payload.isTest,
      amount: payload.amount,
      asset: payload.asset || payAsset(),
      signature: payload.signature,
      receive: receiveAddress(),
      reference: payload.reference,
      sast: formatSast(payload.blockTime),
      blockTime: payload.blockTime,
    };
    sessionReceipt = receipt;
    renderReceipt(receipt);

    if (!payload.isTest && (cmp === "ok" || cmp === "over")) {
      try {
        sessionStorage.setItem("studex_intake_payment_ok", "1");
      } catch {
        /* ignore */
      }
      window.dispatchEvent(new CustomEvent("studex-payment-confirmed"));
      window.dispatchEvent(
        new CustomEvent("studex-payment-receipt", { detail: receipt })
      );
    } else if (payload.isTest) {
      window.dispatchEvent(
        new CustomEvent("studex-test-payment-receipt", { detail: receipt })
      );
    }
  }

  async function analyzeSignature(sig, expected, ref, isTest, requireRefInTx) {
    const tx = await rpc("getTransaction", [
      sig,
      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 },
    ]);
    if (!tx) return null;
    const owner = receiveAddress();
    let received = null;
    if (payAsset() === "USDT") {
      received = solanaUsdtReceived(tx, owner, mint());
    } else {
      received = solanaNativeReceived(tx, owner);
    }
    if (received == null || received <= 0) return null;
    if (requireRefInTx && ref && !txReferencesMatch(tx, ref)) return null;

    const statuses = await rpc("getSignatureStatuses", [[sig], { searchTransactionHistory: true }]);
    const st = statuses?.value?.[0];
    let commitment = "seen";
    if (st?.confirmationStatus === "processed") commitment = "seen";
    if (st?.confirmationStatus === "confirmed") commitment = "confirmed";
    if (st?.confirmationStatus === "finalized") commitment = "finalized";
    if (!st) commitment = "seen";

    let blockTime = tx.blockTime;
    if (!blockTime && st?.slot) {
      const bt = await rpc("getBlockTime", [st.slot]);
      if (bt) blockTime = bt;
    }
    if (!blockTime) blockTime = Math.floor(Date.now() / 1000);

    return {
      signature: sig,
      amount: received,
      asset: payAsset(),
      expected,
      reference: ref,
      commitment,
      blockTime,
      isTest,
    };
  }

  async function pollOnce() {
    if (mockRpc) return;
    const ref = activeReference;
    const expected = expectedPaymentAmount();
    const isTest = testMode;

    const sigs = (await rpc("getSignaturesForAddress", [ref, { limit: 8 }])) || [];

    async function handleResult(result) {
      if (!result) return false;
      showSigLink(result.signature);
      setAmountState(compareAmount(result.amount, expected), result.amount, expected);
      if (result.commitment === "seen") {
        setStage("seen", "Transaction seen (processed).");
        return false;
      }
      if (result.commitment === "confirmed") {
        setStage("confirmed", "Confirmed on Solana.");
        onChainConfirmed(result);
        return true;
      }
      if (result.commitment === "finalized") {
        setStage("finalized", "Finalized on Solana.");
        onChainConfirmed(result);
        return true;
      }
      return false;
    }

    for (const entry of sigs) {
      if (!entry?.signature || entry.err) continue;
      if (await handleResult(await analyzeSignature(entry.signature, expected, ref, isTest, true))) {
        stopPolling();
        return;
      }
    }

    if (payAsset() === "USDT" && usdtAta()) {
      const ataSigs = (await rpc("getSignaturesForAddress", [usdtAta(), { limit: 12 }])) || [];
      for (const entry of ataSigs) {
        if (!entry?.signature || entry.err) continue;
        if (await handleResult(await analyzeSignature(entry.signature, expected, ref, isTest, false))) {
          stopPolling();
          return;
        }
      }
    }

    if (payAsset() === "SOL") {
      const walletSigs =
        (await rpc("getSignaturesForAddress", [receiveAddress(), { limit: 12 }])) || [];
      for (const entry of walletSigs) {
        if (!entry?.signature || entry.err) continue;
        if (await handleResult(await analyzeSignature(entry.signature, expected, ref, isTest, false))) {
          stopPolling();
          return;
        }
      }
    }
  }

  function startPolling() {
    stopPolling();
    if (mockRpc) {
      runMockFlow();
      return;
    }
    pollOnce();
    pollTimer = window.setInterval(pollOnce, TRACK_MS);
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (mockTimer) {
      clearTimeout(mockTimer);
      mockTimer = null;
    }
  }

  function runMockFlow() {
    const expected = expectedPaymentAmount() || (payAsset() === "USDT" ? 1 : 0.005);
    const isTest = testMode;
    const fakeSig = "5MockRpcReceiptOnlyDoNotBroadcast1234567890abcdefMOCKsig";
    const ref = activeReference;
    const steps = [
      { delay: 500, stage: "waiting", msg: "Waiting for payment (mock RPC)…" },
      { delay: 800, stage: "seen", msg: "Transaction seen (processed)." },
      { delay: 800, stage: "confirmed", msg: "Confirmed (mock)." },
      {
        delay: 800,
        stage: "finalized",
        msg: "Finalized (mock).",
        done: true,
      },
    ];
    let total = 0;
    steps.forEach((s) => {
      total += s.delay;
      mockTimer = window.setTimeout(() => {
        setStage(s.stage, s.msg);
        if (s.done) {
          onChainConfirmed({
            signature: fakeSig,
            amount: isTest ? expected : expected,
            asset: payAsset(),
            expected,
            reference: ref,
            commitment: "confirmed",
            blockTime: Math.floor(Date.now() / 1000) - 120,
            isTest,
          });
        }
      }, total);
    });
  }

  function copyReceiptText() {
    if (!sessionReceipt) return;
    const asset = sessionReceipt.asset || payAsset();
    const rate = window.IntakePayment?.getLockedZarRate?.() || 0;
    const zar = rate > 0 ? (sessionReceipt.amount * rate).toFixed(2) : "—";
    const lines = [
      sessionReceipt.isTest ? "TEST — ~$1 " + asset : "Studex Global Markets — Payment receipt",
      "Confirmed (SAST): " + sessionReceipt.sast,
      asset + ": " + (asset === "SOL" ? sessionReceipt.amount.toFixed(4) : sessionReceipt.amount.toFixed(2)),
      "ZAR equivalent: R " + zar,
      "Rate (ZAR per " + asset + "): R " + (rate > 0 ? rate.toFixed(2) : "—"),
      "Signature: " + sessionReceipt.signature,
      "Receive: " + sessionReceipt.receive,
      "Reference: " + sessionReceipt.reference,
      "Explorer: " + explorerTxUrl(sessionReceipt.signature),
    ];
    navigator.clipboard.writeText(lines.join("\n")).catch(() => {});
  }

  function downloadReceipt() {
    document.body.classList.add("receipt-print-mode");
    window.print();
    window.addEventListener(
      "afterprint",
      () => {
        document.body.classList.remove("receipt-print-mode");
      },
      { once: true }
    );
  }

  async function init() {
    bindUi();
    fullReference = await generateReferencePubkey();
    testReference = await generateReferencePubkey();
    activeReference = fullReference;

    if (ui.testToggle) {
      ui.testToggle.addEventListener("change", () => {
        testMode = ui.testToggle.checked;
        refreshQrs();
      });
    }

    ui.receiptDownload?.addEventListener("click", downloadReceipt);
    ui.receiptCopy?.addEventListener("click", copyReceiptText);
    ui.receiptDownloadTest?.addEventListener("click", downloadReceipt);
    ui.receiptCopyTest?.addEventListener("click", copyReceiptText);

    window.PaymentTracker = {
      getFullReference: () => fullReference,
      getTestReference: () => testReference,
      getActiveReference,
      buildUri,
      refreshQrs,
      startPolling: startPollingIfVisible,
      stopPolling,
      isTestMode: () => testMode,
    };

    refreshQrs();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();