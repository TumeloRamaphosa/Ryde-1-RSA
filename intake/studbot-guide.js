/**
 * Scripted StudBot guide — on-device speech only, no network.
 */
(function () {
  "use strict";

  const cfg = typeof INTAKE_CONFIG !== "undefined" ? INTAKE_CONFIG : {};

  function param(name) {
    try {
      return new URLSearchParams(window.location.search).get(name);
    } catch {
      return null;
    }
  }

  function guestName() {
    const n = (param("name") || "Guest").replace(/[\0-\x08\x0B\x0C\x0E-\x1F]/g, "").trim().slice(0, 80);
    return n || "Guest";
  }

  const WALKTHROUGH = function (name) {
    return (
      "Hello " +
      name +
      ". I am StudBot, Studex's guide for your visit. " +
      "Studex Global Markets is an AI-native operating company. We help with arrival assistance, VIP concierge, " +
      "agent-run businesses, and supply lines for coffee and meat. " +
      "Your business can partner with Studex through a pilot, a technical integration, or a revenue share model — terms to be agreed with your Studex host. " +
      "Use the steps on this page for payment on Solana when your host enables it, and for weekend ride and restaurant requests. " +
      "I do not connect to the internet for answers here; your host is available for anything live."
    );
  };

  const FAQ = {
    "What is Studex?":
      "Studex builds agent-powered business operations: persistent memory, approvals, and concierge-style service delivery. This intake page walks you through working with us — no client data is stored on our servers here.",
    "What is Global Markets?":
      "Studex Global Markets is a permanent virtual trade floor for international business, built in three layers: (1) the shared ecosystem, with a company directory, matchmaking, and shared market intelligence; (2) each member company's own private, isolated AI agent workspace; (3) the Studex Super Agents, specialist AI agents in strategy, market intelligence, outreach, content, partnerships, deal structuring, analytics, and market navigation, that run continuously and learn the member's business. It launched at SA-Russia Trade Week, 9–11 June 2026, in Johannesburg.",
    "What is StudBot?":
      "StudBot is Studex's business agent concept: a persistent business memory plus an agent OS with approvals. On this page I am a scripted guide only — not a live model.",
    "How do we partner?":
      "Typical paths are a pilot project, integrating your systems with Studex tooling, or a revenue-share arrangement. Commercial terms are to be agreed with your Studex host.",
    "How does payment work?":
      "When enabled, payment is Solana USDT only — SPL token on Solana mainnet. Scan the Solana Pay QR or send to the shown address. We verify on-chain via public RPC. Studex will never ask for your wallet recovery phrase or private key.",
    "What's in the weekend package?":
      "Chauffeur-driven day access at five hundred US dollars per day through your departure day, VIP checkout at four hundred US dollars after discount, optional second car at one hundred US dollars per day. Restaurants and destinations within the package are covered; George is your chauffeur.",
    "Who is my chauffeur?":
      "Your chauffeur is George. He handles chauffeur-driven access within the weekend ride package. Details are confirmed by your Studex host.",
    "How do I book Tang or Blockman?":
      "On the weekend package step, open the Tang or Blockman tab, pick date, time, and party size, then tap Add to my invoice. That adds a booking request to your on-page summary only — your host confirms; nothing is sent from this page.",
  };

  const speech =
    typeof window !== "undefined" && window.speechSynthesis ? window.speechSynthesis : null;
  let utterance = null;
  let speaking = false;
  let muted = false;
  let paused = false;

  const els = {
    caption: null,
    playBtn: null,
    pauseBtn: null,
    muteBtn: null,
    chips: null,
    answer: null,
    stub: null,
    video1: null,
    video2: null,
    poster1: null,
    poster2: null,
  };

  function bindEls(root) {
    els.caption = root.querySelector("#studbot-caption");
    els.playBtn = root.querySelector("#studbot-play");
    els.pauseBtn = root.querySelector("#studbot-pause");
    els.muteBtn = root.querySelector("#studbot-mute");
    els.chips = root.querySelector("#studbot-chips");
    els.answer = root.querySelector("#studbot-faq-answer");
    els.stub = root.querySelector("#studbot-live-stub");
    els.video1 = root.querySelector("#studbot-video-1");
    els.video2 = root.querySelector("#studbot-video-2");
    els.poster1 = root.querySelector("#video-poster-1");
    els.poster2 = root.querySelector("#video-poster-2");
  }

  function setCaption(text) {
    if (els.caption) els.caption.textContent = text;
  }

  function stopSpeech() {
    if (!speech) return;
    speech.cancel();
    speaking = false;
    paused = false;
    utterance = null;
    if (els.playBtn) els.playBtn.disabled = false;
    if (els.pauseBtn) els.pauseBtn.disabled = true;
  }

  function speakText(text) {
    if (!speech || muted) {
      setCaption(text);
      return;
    }
    stopSpeech();
    utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.onstart = () => {
      speaking = true;
      paused = false;
      if (els.playBtn) els.playBtn.disabled = true;
      if (els.pauseBtn) els.pauseBtn.disabled = false;
    };
    utterance.onend = utterance.onerror = () => {
      speaking = false;
      paused = false;
      if (els.playBtn) els.playBtn.disabled = false;
      if (els.pauseBtn) els.pauseBtn.disabled = true;
    };
    setCaption(text);
    speech.speak(utterance);
  }

  function onVideoPlay(which) {
    stopSpeech();
    const other = which === 1 ? els.video2 : els.video1;
    if (other && !other.paused) other.pause();
    document.querySelector(".studbot-with-video")?.classList.add("is-playing");
  }

  function onVideoPause() {
    document.querySelector(".studbot-with-video")?.classList.remove("is-playing");
  }

  function setupVideos(root) {
    const v1 = cfg.VIDEO_1_URL && String(cfg.VIDEO_1_URL).trim();
    const v2 = cfg.VIDEO_2_URL && String(cfg.VIDEO_2_URL).trim();

    function attach(videoEl, posterEl, url, title) {
      if (!videoEl) return;
      if (url) {
        videoEl.src = url;
        if (posterEl) posterEl.hidden = true;
        videoEl.hidden = false;
      } else {
        videoEl.hidden = true;
        if (posterEl) posterEl.hidden = false;
      }
      videoEl.addEventListener("play", () => onVideoPlay(videoEl.id === "studbot-video-1" ? 1 : 2));
      videoEl.addEventListener("pause", onVideoPause);
      videoEl.addEventListener("ended", onVideoPause);
    }

    attach(els.video1, els.poster1, v1, "Studex and Global Markets in one minute");
    attach(els.video2, els.poster2, v2, "Your company with Studex in one minute");
  }

  function renderChips(container) {
    if (!container) return;
    container.innerHTML = "";
    Object.keys(FAQ).forEach((q) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "faq-chip";
      btn.textContent = q;
      btn.addEventListener("click", () => {
        container.querySelectorAll(".faq-chip").forEach((c) => c.classList.remove("is-active"));
        btn.classList.add("is-active");
        const a = FAQ[q];
        if (els.answer) els.answer.textContent = a;
        speakText(q + ". " + a);
      });
      container.appendChild(btn);
    });
  }

  function wireControls() {
    const script = WALKTHROUGH(guestName());
    if (els.playBtn) {
      els.playBtn.addEventListener("click", () => {
        speakText(script);
      });
    }
    if (els.pauseBtn) {
      els.pauseBtn.disabled = true;
      els.pauseBtn.addEventListener("click", () => {
        if (!speech) return;
        if (speaking && !paused) {
          speech.pause();
          paused = true;
          els.pauseBtn.textContent = "Resume";
        } else if (paused) {
          speech.resume();
          paused = false;
          els.pauseBtn.textContent = "Pause";
        }
      });
    }
    if (els.muteBtn) {
      els.muteBtn.addEventListener("click", () => {
        muted = !muted;
        els.muteBtn.textContent = muted ? "Unmute voice" : "Mute voice";
        if (muted) stopSpeech();
      });
    }
  }

  function showLiveStub() {
    if (!els.stub) return;
    if (cfg.CHAT_ENABLED) {
      els.stub.hidden = true;
    } else {
      els.stub.hidden = false;
      els.stub.textContent =
        "Live answers coming soon: your Studex host is on hand. This guide uses on-device voice only — no data is sent for chat.";
    }
  }

  function mount(root) {
    if (!root) return;
    bindEls(root);
    showLiveStub();
    renderChips(els.chips);
    setupVideos(root);
    wireControls();
    setCaption("Tap Play walkthrough to hear the guide. FAQ chips answer common questions on-device.");
  }

  function mountTemplateHTML() {
    const name = guestName();
    return (
      '<div class="studbot-panel studbot-with-video">' +
      '<div id="studbot-live-stub" class="studbot-live-stub" role="status"></div>' +
      '<p class="kicker">Step 3 · Talk to StudBot</p>' +
      '<h3 class="slide-card__title">Guided <span class="text-accent">walkthrough</span></h3>' +
      '<p class="lead-copy">Hello, <strong>' +
      escapeHtml(name) +
      "</strong>. Scripted guide only — no live AI on this page.</p>" +
      '<div class="voice-controls">' +
      '<button type="button" id="studbot-play" class="btn btn--primary">Play walkthrough</button>' +
      '<button type="button" id="studbot-pause" class="btn btn--ghost">Pause</button>' +
      '<button type="button" id="studbot-mute" class="btn btn--ghost">Mute voice</button>' +
      "</div>" +
      '<div id="studbot-caption" class="caption-box" aria-live="polite"></div>' +
      '<p class="lead-copy">Quick answers</p>' +
      '<div id="studbot-chips" class="faq-chips"></div>' +
      '<p id="studbot-faq-answer" class="faq-answer">Choose a topic above.</p>' +
      '<div class="video-slots">' +
      '<div class="video-card">' +
      "<h3>Studex and Global Markets in one minute</h3>" +
      '<div id="video-poster-1" class="video-poster">Video coming soon</div>' +
      '<video id="studbot-video-1" controls playsinline hidden aria-label="Studex and Global Markets in one minute"></video>' +
      '<p class="video-caption">Overview of Global Markets services.</p>' +
      "</div>" +
      '<div class="video-card">' +
      "<h3>Your company with Studex in one minute</h3>" +
      '<div id="video-poster-2" class="video-poster">Video coming soon</div>' +
      '<video id="studbot-video-2" controls playsinline hidden aria-label="Your company with Studex in one minute"></video>' +
      '<p class="video-caption">How partnering with Studex can work.</p>' +
      "</div>" +
      "</div></div>"
    );
  }

  function escapeHtml(s) {
  return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  window.StudBotGuide = {
    mount,
    mountTemplateHTML,
    stopSpeech,
  };

  document.addEventListener("DOMContentLoaded", () => {
    const inline = document.getElementById("studbot-inline-root");
    if (inline) mount(inline);
    const drawerRoot = document.getElementById("studbot-drawer-root");
    if (drawerRoot && !drawerRoot.dataset.mounted) {
      drawerRoot.innerHTML = mountTemplateHTML();
      drawerRoot.dataset.mounted = "1";
      mount(drawerRoot);
    }
  });
})();