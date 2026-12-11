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

  function showPaymentUi() {
    return cfg.SHOW_PAYMENT === true || param("preview") === "1" || param("demo") === "1";
  }

  function payAssetLabel() {
    const p = typeof PAY_CONFIG !== "undefined" ? PAY_CONFIG : {};
    return String(p.PAY_ASSET || "SOL").toUpperCase() === "USDT" ? "USDT" : "native SOL";
  }

  function sectionNarration() {
    const name = guestName();
    const payLine = showPaymentUi()
      ? "When payment is enabled on your link, send " +
        payAssetLabel() +
        " on Solana mainnet using the QR code. We never ask for your recovery phrase."
      : "Payment details are shared by your Studex host when your invoice is ready.";
    return {
      "section-global-markets":
        "Hello " +
        name +
        ". Welcome to Studex Global Markets — a shared trade floor, your private AI workspace, and eight Super Agents for continuous specialist support.",
      "section-client-journey":
        "Your visit timeline covers arrival, today's activities, Sandton days through departure, and settlement in the payment section. Chauffeur day access is five hundred US dollars per day with four trips a day, reduced from five to six. Departure day adds a five hundred dollar airport transfer on top. When Cape Town days are on your link, a Cape Town card appears with the same daily rate and trip allowance.",
      "section-studbot":
        "StudBot is Studex's business agent: persistent business memory and an agent OS with approvals. You can partner through a pilot, integration, or revenue share — terms to be agreed with your host.",
      "section-talk-studbot":
        "This is your scripted guide. Tap Play journey to hear each part as you scroll, or use the FAQ chips for quick answers. Live chat is not on yet — your host is on hand.",
      "section-payment": payLine,
      "section-after-payment":
        "After payment is confirmed, your next engagement details appear here. Studex supplies the coffee and meat for your visit.",
      "section-weekend":
        "Ride package totals use jhb days and optional jhb dates for Sandton, ct days for Cape Town, and airport equals one for a five hundred dollar transfer on your until day. Grand total is Sandton subtotal plus Cape Town subtotal plus airport when set. Membership lock-in keeps today's membership price when you commit. George is your chauffeur. Tang and Blockman tabs add booking requests to your summary only.",
      "section-startmech":
        "StartMech is where your company profile will live so Studex agents can work with your context. The form below is a preview — nothing is sent yet.",
      "section-ecosystem":
        "This ecosystem wall previews partners cleared for the Global Markets network. Names and logos appear after approval. Studex Global Markets connects you with established companies across Africa, Europe, Asia and the US.",
    };
  }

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
      "When enabled, payment is native SOL on Solana mainnet — not a bank transfer and not other networks. Scan the Solana Pay QR or send to the shown wallet. We verify native SOL on-chain via public RPC. Studex will never ask for your wallet recovery phrase or private key.",
    "What's in the weekend package?":
      "Johannesburg and Sandton chauffeur day access at five hundred US dollars per day, four trips a day reduced from five to six, plus a five hundred dollar departure-day airport transfer on top, plus Cape Town days at the same rate when your link includes them. VIP checkout at four hundred US dollars after discount, optional second car at one hundred US dollars per day. Membership lock-in text sits under the totals; an optional lock-in discount percentage appears only when your host adds it to the link. Restaurants and destinations within the package are covered; George is your chauffeur.",
    "Who is my chauffeur?":
      "Your chauffeur is George. He handles chauffeur-driven access within the weekend ride package. Details are confirmed by your Studex host.",
    "How do I book Tang or Blockman?":
      "In the weekend package section, open the Tang or Blockman tab, pick date, time, and party size, then tap Add to my invoice. That adds a booking request to your on-page summary only — your host confirms; nothing is sent from this page.",
  };

  const speech =
    typeof window !== "undefined" && window.speechSynthesis ? window.speechSynthesis : null;
  let speaking = false;
  let muted = false;
  let paused = false;
  let tourMode = false;
  const narratedSections = new Set();
  let narrateObserver = null;

  const els = {};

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
    if (els.playBtn) els.playBtn.disabled = false;
    if (els.pauseBtn) {
      els.pauseBtn.disabled = true;
      els.pauseBtn.textContent = "Pause";
    }
  }

  function speakText(text, opts) {
    const options = opts || {};
    if (!speech || muted) {
      setCaption(text);
      return Promise.resolve();
    }
    stopSpeech();
    return new Promise((resolve) => {
      const utterance = new SpeechSynthesisUtterance(text);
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
        if (els.playBtn) els.playBtn.disabled = tourMode;
        if (els.pauseBtn) els.pauseBtn.disabled = true;
        if (options.onEnd) options.onEnd();
        resolve();
      };
      setCaption(text);
      speech.speak(utterance);
    });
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

  function isYoutubeEmbedUrl(url) {
    return /youtube-nocookie\.com\/embed|youtube\.com\/embed/i.test(url);
  }

  function setupVideos(root) {
    const v1 = cfg.VIDEO_1_URL && String(cfg.VIDEO_1_URL).trim();
    const v2 = cfg.VIDEO_2_URL && String(cfg.VIDEO_2_URL).trim();
    const cards = root.querySelectorAll(".video-card");
    const slots = root.querySelector(".video-slots");

    function attach(videoEl, posterEl, url) {
      if (!videoEl) return;
      videoEl.src = url;
      if (posterEl) posterEl.hidden = true;
      videoEl.hidden = false;
      videoEl.addEventListener("play", () => onVideoPlay(videoEl.id === "studbot-video-1" ? 1 : 2));
      videoEl.addEventListener("pause", onVideoPause);
      videoEl.addEventListener("ended", onVideoPause);
    }

    function mountEmbedIframe(card, url, iframeTitle) {
      if (!card) return;
      let wrap = card.querySelector(".embed-video");
      if (!wrap) {
        card.innerHTML = "";
        wrap = document.createElement("div");
        wrap.className = "embed-video";
        const iframe = document.createElement("iframe");
        iframe.loading = "lazy";
        iframe.title = iframeTitle;
        iframe.allow =
          "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
        iframe.allowFullscreen = true;
        iframe.referrerPolicy = "strict-origin-when-cross-origin";
        iframe.src = url;
        wrap.appendChild(iframe);
        card.appendChild(wrap);
      }
      card.hidden = false;
    }

    const card1 = cards[0];
    const card2 = cards[1];

    if (card1) {
      if (v1 && isYoutubeEmbedUrl(v1)) {
        card1.hidden = true;
      } else if (v1) {
        card1.hidden = false;
        attach(els.video1, els.poster1, v1);
      } else {
        card1.hidden = true;
      }
    }

    if (card2) {
      if (!v2) {
        card2.hidden = true;
      } else if (isYoutubeEmbedUrl(v2)) {
        mountEmbedIframe(card2, v2, "Studex partnership video");
      } else {
        card2.hidden = false;
        attach(els.video2, els.poster2, v2);
      }
    }

    if (slots && cards.length && Array.from(cards).every((c) => c.hidden)) {
      slots.hidden = true;
    }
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
        tourMode = false;
        container.querySelectorAll(".faq-chip").forEach((c) => c.classList.remove("is-active"));
        btn.classList.add("is-active");
        const a = FAQ[q];
        if (els.answer) els.answer.textContent = a;
        speakText(q + ". " + a);
      });
      container.appendChild(btn);
    });
  }

  function narrateSection(sectionId) {
    const scripts = sectionNarration();
    const text = scripts[sectionId];
    if (!text || narratedSections.has(sectionId)) return;
    narratedSections.add(sectionId);
    speakText(text);
  }

  function initScrollNarration() {
    if (narrateObserver) return;
    narrateObserver = new IntersectionObserver(
      (entries) => {
        if (!tourMode) return;
        entries.forEach((e) => {
          if (e.isIntersecting && e.intersectionRatio >= 0.35) {
            narrateSection(e.target.id);
          }
        });
      },
      { threshold: [0.35, 0.5] }
    );
    document.querySelectorAll(".journey-section[data-narrate-order]").forEach((s) => {
      narrateObserver.observe(s);
    });
  }

  function wireControls() {
    if (els.playBtn) {
      els.playBtn.addEventListener("click", () => {
        tourMode = true;
        narratedSections.clear();
        if (els.playBtn) els.playBtn.disabled = true;
        setCaption("Journey mode on — scroll to hear each section. FAQ chips pause the tour.");
        const first = document.getElementById("section-global-markets");
        if (first) {
          const scripts = sectionNarration();
          narratedSections.add("section-global-markets");
          speakText(scripts["section-global-markets"]);
        }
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
    setCaption(
      "Tap Play journey, then scroll the page to hear each section. FAQ chips answer common questions on-device."
    );
  }

  function mountTemplateHTML() {
    const name = guestName();
    return (
      '<div class="studbot-panel studbot-with-video">' +
      '<div id="studbot-live-stub" class="studbot-live-stub" role="status"></div>' +
      '<p class="kicker">Talk to StudBot</p>' +
      '<h3 class="slide-card__title">Guided <span class="text-accent">walkthrough</span></h3>' +
      '<p class="lead-copy">Hello, <strong>' +
      escapeHtml(name) +
      "</strong>. Scripted guide only — no live AI on this page.</p>" +
      '<div class="voice-controls">' +
      '<button type="button" id="studbot-play" class="btn btn--primary">Play journey</button>' +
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
      '<video id="studbot-video-1" controls playsinline hidden aria-label="Overview video placeholder"></video>' +
      '<p class="video-caption">Overview of Global Markets services.</p>' +
      "</div>" +
      '<div class="video-card">' +
      "<h3>Your company with Studex in one minute</h3>" +
      '<div id="video-poster-2" class="video-poster">Video coming soon</div>' +
      '<video id="studbot-video-2" controls playsinline hidden aria-label="Partnership video placeholder"></video>' +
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
    initScrollNarration,
  };

  document.addEventListener("DOMContentLoaded", () => {
    const inline = document.getElementById("studbot-inline-root");
    if (inline) {
      inline.innerHTML = mountTemplateHTML();
      mount(inline);
    }
  });
})();