(function () {
  "use strict";

  const STEP_COUNT = 6;
  const STORAGE_BOOKINGS = "studex_intake_bookings";
  const cfg = typeof INTAKE_CONFIG !== "undefined" ? INTAKE_CONFIG : {};
  const params = new URLSearchParams(window.location.search);
  const previewPay = params.get("preview") === "1";

  let currentStep = 1;

  function sanitizeText(v, max) {
    if (v == null) return "";
    return String(v).replace(/[\0-\x08\x0B\x0C\x0E-\x1F]/g, "").trim().slice(0, max || 200);
  }

  function q(name, fallback) {
    const v = sanitizeText(params.get(name), 200);
    return v || fallback;
  }

  const client = {
    name: q("name", "Guest"),
    zar: Math.max(0, Number(params.get("zar")) || 0),
    inv: q("inv", "—"),
    svc: q("svc", "—"),
    lunch: q("lunch", "Your host will confirm your next engagement"),
  };

  const els = {
    progress: null,
    progressLabel: null,
    steps: [],
    prev: null,
    next: null,
    step4: null,
    payHost: null,
    payPanel: null,
    invDate: null,
    invSvc: null,
    lunchText: null,
    days: null,
    secondCar: null,
    pkgLive: null,
    invoiceList: null,
    invoiceTotal: null,
    zarEst: null,
    copySummary: null,
    fab: null,
    drawer: null,
    fabClose: null,
    inlineStudbot: null,
  };

  function paymentUnlocked() {
    return window.IntakePayment && window.IntakePayment.isConfirmed();
  }

  function showPaymentUi() {
    return cfg.SHOW_PAYMENT === true || previewPay;
  }

  function updateStep4Lock() {
    const unlocked = paymentUnlocked();
    if (els.step4) {
      els.step4.classList.toggle("is-locked", !unlocked);
    }
  }

  function setStep(n) {
    currentStep = Math.max(1, Math.min(STEP_COUNT, n));
    const segs = document.querySelectorAll(".progress-segment");
    segs.forEach((seg, i) => {
      const idx = i + 1;
      seg.classList.toggle("is-done", idx < currentStep);
      seg.classList.toggle("is-current", idx === currentStep);
    });
    if (els.progressLabel) {
      els.progressLabel.textContent = "Step " + currentStep + " of " + STEP_COUNT;
    }
    if (els.prev) els.prev.disabled = currentStep <= 1;
    if (els.next) {
      els.next.textContent = currentStep >= STEP_COUNT ? "Done" : "Next";
    }
    const target = document.getElementById("step-" + currentStep);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    if (currentStep >= 3 && els.fab) els.fab.hidden = false;
  }

  function observeSteps() {
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting && e.intersectionRatio > 0.35) {
            const id = e.target.id;
            const m = id && id.match(/^step-(\d+)$/);
            if (m) {
              const n = parseInt(m[1], 10);
              currentStep = n;
              const segs = document.querySelectorAll(".progress-segment");
              segs.forEach((seg, i) => {
                const idx = i + 1;
                seg.classList.toggle("is-done", idx < currentStep);
                seg.classList.toggle("is-current", idx === currentStep);
              });
              if (els.progressLabel) {
                els.progressLabel.textContent = "Step " + currentStep + " of " + STEP_COUNT;
              }
              if (els.prev) els.prev.disabled = currentStep <= 1;
              if (currentStep >= 3 && els.fab) els.fab.hidden = false;
            }
          }
        });
      },
      { rootMargin: "-30% 0px -45% 0px", threshold: [0.35] }
    );
    for (let i = 1; i <= STEP_COUNT; i++) {
      const el = document.getElementById("step-" + i);
      if (el) obs.observe(el);
    }
  }

  function loadBookings() {
    try {
      const raw = localStorage.getItem(STORAGE_BOOKINGS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveBookings(list) {
    try {
      localStorage.setItem(STORAGE_BOOKINGS, JSON.stringify(list));
    } catch {
      /* ignore */
    }
  }

  function packageLines() {
    const days = Math.max(1, parseInt(els.days?.value, 10) || 3);
    const second = els.secondCar?.checked;
    const chauffeur = 500 * days;
    const vip = 400;
    const car2 = second ? 100 * days : 0;
    return [
      { label: "Chauffeur day access (" + days + " d)", usd: chauffeur },
      { label: "VIP checkout", usd: vip },
      ...(second ? [{ label: "Second car (" + days + " d)", usd: car2 }] : []),
    ];
  }

  function refreshPackageSummary() {
    const lines = packageLines();
    const total = lines.reduce((s, l) => s + l.usd, 0);
    if (els.pkgLive) {
      els.pkgLive.innerHTML = lines
        .map((l) => "<div>" + l.label + ": $" + l.usd.toLocaleString() + "</div>")
        .join("");
    }
    refreshInvoiceSummary(lines, total);
  }

  function refreshInvoiceSummary(pkgLines, pkgTotal) {
    const bookings = loadBookings();
    let html = "<strong>Package</strong><ul>";
    pkgLines.forEach((l) => {
      html += "<li>" + l.label + " — $" + l.usd.toLocaleString() + "</li>";
    });
    html += "</ul>";
    if (bookings.length) {
      html += '<strong class="booking-note">Booking request: your host confirms</strong><ul>';
      bookings.forEach((b) => {
        html +=
          "<li>" +
          b.restaurant +
          " — " +
          b.datetime +
          ", party " +
          b.party +
          "</li>";
      });
      html += "</ul>";
    }
    const total = pkgTotal;
    if (els.invoiceList) els.invoiceList.innerHTML = html;
    if (els.invoiceTotal) els.invoiceTotal.textContent = "Total: $" + total.toLocaleString() + " USD";
    const rate = window.IntakePayment && window.IntakePayment.getLockedZarPerUsd();
    if (els.zarEst && rate && rate > 0) {
      els.zarEst.textContent =
        "≈ " +
        (total * rate).toLocaleString("en-ZA", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
        " ZAR (estimate)";
    } else if (els.zarEst) {
      els.zarEst.textContent = "ZAR estimate appears when USD/ZAR rate is available.";
    }
  }

  function addBooking(restaurant) {
    const panel = document.getElementById("tab-" + restaurant.toLowerCase());
    if (!panel) return;
    const dt = panel.querySelector('[name="datetime"]')?.value || "TBD";
    const party = panel.querySelector('[name="party"]')?.value || "2";
    const list = loadBookings();
    list.push({ restaurant, datetime: dt, party });
    saveBookings(list);
    refreshPackageSummary();
  }

  function copySummary() {
    const lines = packageLines();
    const bookings = loadBookings();
    let text = "Studex intake summary\n\nPackage:\n";
    lines.forEach((l) => {
      text += "- " + l.label + ": $" + l.usd + "\n";
    });
    if (bookings.length) {
      text += "\nBooking requests (host confirms):\n";
      bookings.forEach((b) => {
        text += "- " + b.restaurant + " " + b.datetime + " party " + b.party + "\n";
      });
    }
    const total = lines.reduce((s, l) => s + l.usd, 0);
    text += "\nTotal: $" + total + " USD\n";
    navigator.clipboard.writeText(text).catch(() => {});
  }

  function setupPaymentGate() {
    if (els.payHost && els.payPanel) {
      if (showPaymentUi()) {
        els.payHost.hidden = true;
        els.payPanel.hidden = false;
      } else {
        els.payHost.hidden = false;
        els.payPanel.hidden = true;
      }
    }
    if (els.invDate) els.invDate.textContent = client.inv;
    if (els.invSvc) els.invSvc.textContent = client.svc;
  }

  function initGreeting() {
    const g = document.getElementById("intake-greeting");
    if (g) g.textContent = "Hello, " + client.name;
  }

  function init() {
    els.progress = document.getElementById("progress-track");
    els.progressLabel = document.getElementById("progress-label");
    els.prev = document.getElementById("nav-prev");
    els.next = document.getElementById("nav-next");
    els.step4 = document.getElementById("step-5");
    els.payHost = document.getElementById("pay-host-msg");
    els.payPanel = document.getElementById("pay-panel");
    els.invDate = document.getElementById("pay-inv-date");
    els.invSvc = document.getElementById("pay-inv-svc");
    els.lunchText = document.getElementById("lunch-text");
    els.days = document.getElementById("pkg-days");
    els.secondCar = document.getElementById("pkg-second-car");
    els.pkgLive = document.getElementById("pkg-live-summary");
    els.invoiceList = document.getElementById("invoice-lines");
    els.invoiceTotal = document.getElementById("invoice-total");
    els.zarEst = document.getElementById("invoice-zar");
    els.copySummary = document.getElementById("copy-summary");
    els.fab = document.getElementById("studbot-fab");
    els.drawer = document.getElementById("studbot-drawer");
    els.fabClose = document.getElementById("studbot-drawer-close");
    els.inlineStudbot = document.getElementById("studbot-inline-root");

    initGreeting();
    setupPaymentGate();
    if (els.lunchText) els.lunchText.textContent = client.lunch;

    if (els.prev) els.prev.addEventListener("click", () => setStep(currentStep - 1));
    if (els.next) {
      els.next.addEventListener("click", () => {
        if (currentStep < STEP_COUNT) setStep(currentStep + 1);
      });
    }

    if (els.days) els.days.addEventListener("input", refreshPackageSummary);
    if (els.secondCar) els.secondCar.addEventListener("change", refreshPackageSummary);
    if (els.copySummary) els.copySummary.addEventListener("click", copySummary);

    document.querySelectorAll("[data-add-booking]").forEach((btn) => {
      btn.addEventListener("click", () => addBooking(btn.getAttribute("data-add-booking")));
    });

    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.getAttribute("data-tab");
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
        document.querySelectorAll(".tab-panel").forEach((p) => {
          p.hidden = p.id !== "tab-" + tab;
        });
      });
    });

    if (els.fab && els.drawer) {
      els.fab.hidden = true;
      els.fab.addEventListener("click", () => {
        els.drawer.hidden = !els.drawer.hidden;
        if (!els.drawer.hidden) {
          const dr = document.getElementById("studbot-drawer-root");
          if (dr && !dr.dataset.mounted && window.StudBotGuide) {
            dr.innerHTML = window.StudBotGuide.mountTemplateHTML();
            dr.dataset.mounted = "1";
            window.StudBotGuide.mount(dr);
          }
        }
      });
    }
    if (els.fabClose && els.drawer) {
      els.fabClose.addEventListener("click", () => {
        els.drawer.hidden = true;
        if (window.StudBotGuide) window.StudBotGuide.stopSpeech();
      });
    }

    window.addEventListener("studex-payment-confirmed", () => {
      updateStep4Lock();
      if (currentStep === 4) setStep(5);
    });

    updateStep4Lock();
    observeSteps();
    setStep(1);
    refreshPackageSummary();

    document.getElementById("greeting-name") &&
      (document.getElementById("greeting-name").textContent = client.name);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();