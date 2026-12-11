/**
 * StudEx welcome page — floating chat widget.
 * No API keys in the browser; POST goes to WELCOME_CONFIG.CHAT_ENDPOINT when enabled.
 */
(function () {
  const MAX_LEN = 1000;
  const RATE_WINDOW_MS = 60_000;
  const RATE_MAX = 8;
  const SESSION_KEY = "studex_welcome_chat_session";
  const CONSENT_KEY = "studex_welcome_chat_consent";

  const cfg = typeof WELCOME_CONFIG !== "undefined" ? WELCOME_CONFIG : {};

  const launcher = document.getElementById("chat-launcher");
  const panel = document.getElementById("chat-panel");
  const closeBtn = document.getElementById("chat-close");
  const messagesEl = document.getElementById("chat-messages");
  const consentEl = document.getElementById("chat-consent");
  const consentBtn = document.getElementById("chat-consent-accept");
  const composeEl = document.getElementById("chat-compose");
  const inputEl = document.getElementById("chat-input");
  const sendBtn = document.getElementById("chat-send");
  const countEl = document.getElementById("chat-char-count");
  const openFromContact = document.getElementById("open-chat");

  if (!launcher || !panel || !messagesEl) return;

  const chatActive =
    Boolean(cfg.CHAT_ENABLED) && typeof cfg.CHAT_ENDPOINT === "string" && cfg.CHAT_ENDPOINT.length > 0;

  let sendTimes = [];

  function getSessionId() {
    try {
      let id = sessionStorage.getItem(SESSION_KEY);
      if (!id) {
        id =
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : "s-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
        sessionStorage.setItem(SESSION_KEY, id);
      }
      return id;
    } catch {
      return "s-anon-" + Date.now().toString(36);
    }
  }

  function hasConsent() {
    try {
      return sessionStorage.getItem(CONSENT_KEY) === "1";
    } catch {
      return false;
    }
  }

  function setConsent() {
    try {
      sessionStorage.setItem(CONSENT_KEY, "1");
    } catch {
      /* ignore */
    }
  }

  function appendMessage(text, kind) {
    const div = document.createElement("div");
    div.className = "chat-msg chat-msg--" + (kind || "bot");
    div.textContent = text;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function updateComposeVisibility() {
    if (!chatActive) {
      if (consentEl) consentEl.hidden = true;
      if (composeEl) composeEl.hidden = true;
      return;
    }
    if (hasConsent()) {
      if (consentEl) consentEl.hidden = true;
      if (composeEl) composeEl.hidden = false;
    } else {
      if (consentEl) consentEl.hidden = false;
      if (composeEl) composeEl.hidden = true;
    }
  }

  function openPanel() {
    panel.hidden = false;
    launcher.setAttribute("aria-expanded", "true");
    if (!messagesEl.dataset.ready) {
      messagesEl.dataset.ready = "1";
      if (!chatActive) {
        appendMessage("Chat opens soon — our team will be in touch.", "bot");
      } else {
        appendMessage("Hello. Ask a question and we will reply here.", "bot");
      }
    }
    updateComposeVisibility();
  }

  function closePanel() {
    panel.hidden = true;
    launcher.setAttribute("aria-expanded", "false");
  }

  function checkRateLimit() {
    const now = Date.now();
    sendTimes = sendTimes.filter((t) => now - t < RATE_WINDOW_MS);
    if (sendTimes.length >= RATE_MAX) {
      return false;
    }
    sendTimes.push(now);
    return true;
  }

  function updateCharCount() {
    if (!inputEl || !countEl) return;
    const len = inputEl.value.length;
    countEl.textContent = len + " / " + MAX_LEN;
    countEl.classList.toggle("is-over", len > MAX_LEN);
    if (sendBtn) sendBtn.disabled = len === 0 || len > MAX_LEN;
  }

  async function sendMessage() {
    if (!chatActive || !inputEl) return;
    const raw = inputEl.value.trim();
    if (!raw || raw.length > MAX_LEN) return;
    if (!checkRateLimit()) {
      appendMessage("Please wait a moment before sending another message.", "system");
      return;
    }

    appendMessage(raw, "user");
    inputEl.value = "";
    updateCharCount();
    if (sendBtn) sendBtn.disabled = true;

    try {
      const res = await fetch(cfg.CHAT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: raw, sessionId: getSessionId() }),
      });
      if (!res.ok) {
        throw new Error("Request failed");
      }
      const data = await res.json();
      const reply =
        data && typeof data.reply === "string"
          ? data.reply
          : data && typeof data.message === "string"
            ? data.message
            : "Thanks — we received your message.";
      appendMessage(reply, "bot");
    } catch {
      appendMessage("We could not send that right now. Please try again shortly.", "system");
    } finally {
      updateCharCount();
    }
  }

  launcher.addEventListener("click", () => {
    if (panel.hidden) openPanel();
    else closePanel();
  });
  closeBtn.addEventListener("click", closePanel);
  if (openFromContact) {
    openFromContact.addEventListener("click", () => {
      openPanel();
    });
  }

  if (consentBtn) {
    consentBtn.addEventListener("click", () => {
      setConsent();
      updateComposeVisibility();
      if (inputEl) inputEl.focus();
    });
  }

  if (inputEl) {
    inputEl.addEventListener("input", updateCharCount);
    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (sendBtn && !sendBtn.disabled) sendMessage();
      }
    });
  }
  if (sendBtn) {
    sendBtn.addEventListener("click", sendMessage);
  }

  updateCharCount();
  launcher.setAttribute("aria-expanded", "false");
})();