(function () {
  "use strict";

  const STORAGE_BOOKINGS = "studex_intake_bookings";
  const DAILY_USD = 500;
  const AIRPORT_USD = 500;
  const TRIPS_LABEL = "4 trips/day (reduced from 5–6)";
  const cfg = typeof INTAKE_CONFIG !== "undefined" ? INTAKE_CONFIG : {};
  const params = new URLSearchParams(window.location.search);
  const previewPay = params.get("preview") === "1";
  const demoPay = params.get("demo") === "1";
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function sanitizeText(v, max) {
    if (v == null) return "";
    return String(v).replace(/[\0-\x08\x0B\x0C\x0E-\x1F]/g, "").trim().slice(0, max || 200);
  }

  function q(name, fallback) {
    const v = sanitizeText(params.get(name), 200);
    return v || fallback;
  }

  function todaySastDate() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Johannesburg" }).format(new Date());
  }

  function isDemoOrPreviewMode() {
    return previewPay || demoPay;
  }

  function parseCtDays() {
    const raw = params.get("ct_days");
    if (raw == null || raw === "") return 0;
    const n = parseInt(sanitizeText(raw, 10), 10);
    if (Number.isNaN(n) || n < 0) return 0;
    return Math.min(14, n);
  }

  function parseJhbDays() {
    const raw = params.get("jhb_days");
    if (raw == null || raw === "") return null;
    const n = parseInt(sanitizeText(raw, 10), 10);
    if (Number.isNaN(n) || n < 1) return null;
    return Math.min(14, n);
  }

  function parseAirportFlag() {
    return params.get("airport") === "1";
  }

  function parseVipFlag() {
    return params.get("vip") === "1";
  }

  function parseLockDisc() {
    const raw = params.get("lock_disc");
    if (raw == null || raw === "") return null;
    const n = Number(sanitizeText(raw, 10));
    if (Number.isNaN(n) || n <= 0 || n > 100) return null;
    return n;
  }

  const client = {
    name: q("name", "Guest"),
    inv: sanitizeText(params.get("inv"), 200) || todaySastDate(),
    svc: sanitizeText(params.get("svc"), 200) || "VIP arrival and clearance",
    lunch: q("lunch", "Your host will confirm your next engagement"),
    hotel: q("hotel", "Your hotel"),
    until: q("until", "Details shared by your host"),
    day1: q("day1", "Details shared by your host"),
    day2: q("day2", "Details shared by your host"),
    day3: q("day3", "Details shared by your host"),
    driver: q("driver", "Your driver"),
    jhbDays: parseJhbDays(),
    jhbDates: q("jhb_dates", ""),
    ctDays: parseCtDays(),
    ctDates: q("ct_dates", ""),
    ctHotel: q("ct_hotel", "Your host will confirm your stay"),
    airport: parseAirportFlag(),
    vip: parseVipFlag(),
    lockDisc: parseLockDisc(),
  };

  const els = {};

  function paymentUnlocked() {
    return window.IntakePayment && window.IntakePayment.isConfirmed();
  }

  function showPaymentUi() {
    return cfg.SHOW_PAYMENT === true || previewPay || demoPay;
  }

  function updateAfterPaymentLock() {
    const section = document.getElementById("section-after-payment");
    if (!section) return;
    section.classList.toggle("is-locked", !paymentUnlocked());
  }

  function updateScrollProgress() {
    const fill = document.getElementById("scroll-progress-fill");
    if (!fill) return;
    const doc = document.documentElement;
    const scrollTop = doc.scrollTop || document.body.scrollTop;
    const height = doc.scrollHeight - doc.clientHeight;
    const pct = height > 0 ? Math.min(100, (scrollTop / height) * 100) : 0;
    fill.style.width = pct + "%";
  }

  function initReveal() {
    const sections = document.querySelectorAll(".journey-section");
    if (reducedMotion) {
      sections.forEach((s) => s.classList.add("is-visible"));
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) e.target.classList.add("is-visible");
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );
    sections.forEach((s) => obs.observe(s));
  }

  function initFabGate() {
    const fab = document.getElementById("studbot-fab");
    const payment = document.getElementById("section-payment");
    if (!fab || !payment) return;
    fab.hidden = true;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) fab.hidden = false;
        });
      },
      { threshold: 0.15 }
    );
    obs.observe(payment);
  }

  function renderPartnerWall() {
    const wall = document.getElementById("partner-wall");
    if (!wall) return;
    const list = Array.isArray(cfg.PARTNERS) ? cfg.PARTNERS : [];
    wall.innerHTML = "";
    list.forEach((p, i) => {
      const tile = document.createElement("article");
      tile.className = "partner-tile";
      tile.innerHTML =
        '<div class="partner-tile__logo" aria-hidden="true"></div>' +
        '<p class="partner-tile__name">Partner (name pending clearance)</p>' +
        "<p class=\"partner-tile__desc\">" +
        escapeHtml(p.descriptor || "Ecosystem partner") +
        "</p>";
      tile.setAttribute("aria-label", "Partner tile " + (i + 1) + ", name pending clearance");
      wall.appendChild(tile);
    });
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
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

  function departureLabel() {
    const u = client.until;
    if (!u || u === "Details shared by your host") return "departure day";
    return u;
  }

  function sandtonDayCount() {
    if (client.jhbDays != null) return client.jhbDays;
    return Math.max(1, parseInt(els.days?.value, 10) || 3);
  }

  function datedChauffeurLabel(region, dayCount, datesText) {
    let label =
      "Chauffeur day access — " +
      region +
      " (" +
      dayCount +
      " d) — $500/day, " +
      TRIPS_LABEL;
    if (datesText) label += " · " + datesText;
    return label;
  }

  function includeVip() {
    return client.vip === true || els.vipCheckout?.checked === true;
  }

  function buildPackage() {
    const jhbDays = sandtonDayCount();
    const dep = departureLabel();

    const jhbLines = [
      {
        label: datedChauffeurLabel("Johannesburg / Sandton", jhbDays, client.jhbDates),
        usd: DAILY_USD * jhbDays,
      },
    ];
    if (client.airport) {
      jhbLines.push({
        label: "Departure day airport transfer (" + dep + ")",
        usd: AIRPORT_USD,
      });
    }
    if (includeVip()) {
      jhbLines.push({ label: "VIP checkout", usd: 400 });
    }
    if (els.secondCar?.checked) {
      jhbLines.push({ label: "Second car (" + jhbDays + " d)", usd: 100 * jhbDays });
    }
    const jhbSubtotal = jhbLines.reduce((s, l) => s + l.usd, 0);

    const ctLines = [];
    const ctDays = client.ctDays;
    if (ctDays > 0) {
      ctLines.push({
        label: datedChauffeurLabel("Cape Town", ctDays, client.ctDates),
        usd: DAILY_USD * ctDays,
      });
    }
    const ctSubtotal = DAILY_USD * ctDays;

    const grandTotal = jhbSubtotal + ctSubtotal;

    return {
      jhbLines,
      jhbSubtotal,
      ctLines,
      ctSubtotal,
      grandTotal,
    };
  }

  function renderLineList(lines) {
    return lines
      .map((l) => "<li>" + escapeHtml(l.label) + " — $" + l.usd.toLocaleString() + "</li>")
      .join("");
  }

  function renderSummaryHtml(pkg) {
    let html =
      '<div class="pkg-summary__group"><strong>Johannesburg / Sandton</strong><ul>' +
      renderLineList(pkg.jhbLines) +
      "</ul><p class=\"pkg-summary__subtotal\">Subtotal: $" +
      pkg.jhbSubtotal.toLocaleString() +
      " USD</p></div>";
    if (pkg.ctLines.length) {
      html +=
        '<div class="pkg-summary__group"><strong>Cape Town</strong><ul>' +
        renderLineList(pkg.ctLines) +
        "</ul><p class=\"pkg-summary__subtotal\">Subtotal: $" +
        pkg.ctSubtotal.toLocaleString() +
        " USD</p></div>";
    }
    html +=
      '<p class="pkg-summary__grand"><strong>Grand total: $' +
      pkg.grandTotal.toLocaleString() +
      " USD</strong></p>";
    return html;
  }

  function refreshPackageSummary() {
    const pkg = buildPackage();
    if (els.pkgLive) els.pkgLive.innerHTML = renderSummaryHtml(pkg);
    refreshInvoiceSummary(pkg);
  }

  function refreshInvoiceSummary(pkg) {
    const bookings = loadBookings();
    let html = renderSummaryHtml(pkg);
    if (bookings.length) {
      html += '<strong class="booking-note">Booking request: your host confirms</strong><ul>';
      bookings.forEach((b) => {
        html += "<li>" + b.restaurant + " — " + b.datetime + ", party " + b.party + "</li>";
      });
      html += "</ul>";
    }
    const total = pkg.grandTotal;
    if (els.invoiceList) els.invoiceList.innerHTML = html;
    if (els.invoiceTotal) els.invoiceTotal.textContent = "Grand total: $" + total.toLocaleString() + " USD";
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
    const pkg = buildPackage();
    const bookings = loadBookings();
    let text = "Studex intake summary\n\nJohannesburg / Sandton:\n";
    pkg.jhbLines.forEach((l) => {
      text += "- " + l.label + ": $" + l.usd + "\n";
    });
    text += "Subtotal: $" + pkg.jhbSubtotal + " USD\n";
    if (pkg.ctLines.length) {
      text += "\nCape Town:\n";
      pkg.ctLines.forEach((l) => {
        text += "- " + l.label + ": $" + l.usd + "\n";
      });
      text += "Subtotal: $" + pkg.ctSubtotal + " USD\n";
    }
    if (bookings.length) {
      text += "\nBooking requests (host confirms):\n";
      bookings.forEach((b) => {
        text += "- " + b.restaurant + " " + b.datetime + " party " + b.party + "\n";
      });
    }
    text += "\nGrand total: $" + pkg.grandTotal + " USD\n";
    navigator.clipboard.writeText(text).catch(() => {});
  }

  function isYoutubeEmbedUrl(url) {
    return /youtube-nocookie\.com\/embed|youtube\.com\/embed/i.test(url);
  }

  function initTrackRecordVideo() {
    const url = cfg.VIDEO_1_URL && String(cfg.VIDEO_1_URL).trim();
    const block = document.getElementById("track-record-video");
    const iframe = document.getElementById("track-record-video-iframe");
    if (!block || !iframe || !url || !isYoutubeEmbedUrl(url)) return;
    iframe.src = url;
    block.hidden = false;
  }

  function initClientFacingCopy() {
    const lockMsg = document.getElementById("after-payment-lock-msg");
    if (lockMsg) {
      lockMsg.textContent = demoPay
        ? "Complete payment verification to unlock (or use ?demo=1)."
        : "Complete payment verification to unlock.";
    }
    const startmechPreview = document.getElementById("startmech-preview-note");
    const startmechLead = document.getElementById("startmech-lead-copy");
    if (!isDemoOrPreviewMode()) {
      if (startmechPreview) startmechPreview.hidden = true;
      if (startmechLead) {
        startmechLead.textContent =
          "StartMech is where your company profile lives inside Studex so agents and approved partners can work with your business context safely. Add your details below when you are ready — submissions are not wired on this page yet.";
      }
    }
  }

  function initMembershipLockIn() {
    const offer = document.getElementById("lock-disc-line");
    if (!offer) return;
    if (client.lockDisc != null) {
      offer.textContent =
        "Lock-in discount: " + client.lockDisc + "% off membership when you commit today.";
      offer.hidden = false;
    } else {
      offer.textContent = "";
      offer.hidden = true;
    }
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
    if (showPaymentUi() && window.PaymentTracker?.startPolling) {
      window.PaymentTracker.refreshQrs();
      window.PaymentTracker.startPolling();
    }
  }

  function initClientJourney() {
    const map = {
      "journey-hotel": client.hotel,
      "journey-until": client.until,
      "journey-day1": client.day1,
      "journey-day2": client.day2,
      "journey-day3": client.day3,
    };
    Object.keys(map).forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = map[id];
    });
    const driverName = document.getElementById("journey-driver-name");
    if (driverName) driverName.textContent = client.driver;
    const depLabel = document.getElementById("journey-departure-label");
    if (depLabel) depLabel.textContent = departureLabel();
    const jhbDatesEl = document.getElementById("journey-jhb-dates");
    if (jhbDatesEl) {
      if (client.jhbDates) {
        jhbDatesEl.textContent = client.jhbDates;
        jhbDatesEl.hidden = false;
      } else {
        jhbDatesEl.hidden = true;
      }
    }
    const airportNote = document.getElementById("journey-airport-note");
    if (airportNote) airportNote.hidden = !client.airport;

    const ctCard = document.getElementById("journey-cape-town");
    if (ctCard) {
      const show = client.ctDays > 0;
      ctCard.hidden = !show;
      if (show) {
        const hotel = document.getElementById("journey-ct-hotel");
        const daysEl = document.getElementById("journey-ct-days");
        const datesEl = document.getElementById("journey-ct-dates");
        if (hotel) hotel.textContent = client.ctHotel;
        if (daysEl) daysEl.textContent = String(client.ctDays);
        if (datesEl) {
          if (client.ctDates) {
            datesEl.textContent = client.ctDates;
            datesEl.hidden = false;
          } else {
            datesEl.textContent = "";
            datesEl.hidden = true;
          }
        }
      }
    }
  }

  function initStartMech() {
    const form = document.getElementById("startmech-form");
    const success = document.getElementById("startmech-success");
    const sector = document.getElementById("startmech-sector");
    const otherWrap = document.getElementById("sector-other-wrap");
    if (!form) return;

    sector?.addEventListener("change", () => {
      const isOther = sector.value === "other";
      if (otherWrap) otherWrap.hidden = !isOther;
    });

    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      const company = sanitizeText(fd.get("company"), 120);
      const reg = sanitizeText(fd.get("registration"), 64);
      const sec = sanitizeText(fd.get("sector"), 40);
      const secOther = sanitizeText(fd.get("sector_other"), 80);
      const offers = sanitizeText(fd.get("offers"), 500);

      if (!company || !reg || !sec || !offers) {
        form.reportValidity();
        return;
      }
      if (sec === "other" && !secOther) {
        const otherInput = form.querySelector('[name="sector_other"]');
        if (otherInput) otherInput.setCustomValidity("Describe your sector");
        form.reportValidity();
        otherInput?.setCustomValidity("");
        return;
      }
      form.hidden = true;
      if (success) success.hidden = false;
    });
  }

  function initStudbotDrawer() {
    if (!els.fab || !els.drawer) return;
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
    els.fabClose?.addEventListener("click", () => {
      els.drawer.hidden = true;
      window.StudBotGuide?.stopSpeech();
    });
  }

  function init() {
    els.payHost = document.getElementById("pay-host-msg");
    els.payPanel = document.getElementById("pay-panel");
    els.invDate = document.getElementById("pay-inv-date");
    els.invSvc = document.getElementById("pay-inv-svc");
    els.lunchText = document.getElementById("lunch-text");
    els.days = document.getElementById("pkg-days");
    els.vipCheckout = document.getElementById("pkg-vip-checkout");
    els.secondCar = document.getElementById("pkg-second-car");
    els.pkgLive = document.getElementById("pkg-live-summary");
    els.invoiceList = document.getElementById("invoice-lines");
    els.invoiceTotal = document.getElementById("invoice-total");
    els.zarEst = document.getElementById("invoice-zar");
    els.copySummary = document.getElementById("copy-summary");
    els.fab = document.getElementById("studbot-fab");
    els.drawer = document.getElementById("studbot-drawer");
    els.fabClose = document.getElementById("studbot-drawer-close");

    const greeting = document.getElementById("intake-greeting");
    if (greeting) greeting.textContent = "Hello, " + client.name;
    if (els.lunchText) els.lunchText.textContent = client.lunch;
    if (client.jhbDays != null && els.days) {
      els.days.value = String(client.jhbDays);
      els.days.disabled = true;
    }
    if (client.vip && els.vipCheckout) {
      els.vipCheckout.checked = true;
    }

    setupPaymentGate();
    initClientJourney();
    initTrackRecordVideo();
    initClientFacingCopy();
    initMembershipLockIn();
    renderPartnerWall();
    initStartMech();
    initReveal();
    initFabGate();
    initStudbotDrawer();

    window.addEventListener("scroll", updateScrollProgress, { passive: true });
    updateScrollProgress();

    if (els.days) els.days.addEventListener("input", refreshPackageSummary);
    if (els.vipCheckout) els.vipCheckout.addEventListener("change", refreshPackageSummary);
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

    window.addEventListener("studex-payment-confirmed", () => {
      updateAfterPaymentLock();
    });

    updateAfterPaymentLock();
    refreshPackageSummary();

    if (window.StudBotGuide?.initScrollNarration) {
      window.StudBotGuide.initScrollNarration();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();