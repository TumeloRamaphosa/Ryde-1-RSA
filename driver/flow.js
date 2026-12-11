/**
 * Ryde driver onboarding — three-step flow, local video blob only (no upload).
 */
(function () {
  "use strict";

  const cfg = typeof DRIVER_CONFIG !== "undefined" ? DRIVER_CONFIG : {};
  const MIN_S = Number(cfg.VIDEO_MIN_SECONDS) || 30;
  const MAX_S = Number(cfg.VIDEO_MAX_SECONDS) || 60;
  const TZ = cfg.TIMEZONE || "Africa/Johannesburg";

  let step = 0;
  let mediaStream = null;
  let mediaRecorder = null;
  let recordedChunks = [];
  let recordedBlob = null;
  let recordUrl = null;
  let recordSeconds = 0;
  let recordTimerId = null;
  let recordStartedAt = 0;

  const els = {};

  function param(name) {
    try {
      return new URLSearchParams(window.location.search).get(name);
    } catch {
      return null;
    }
  }

  function todayInTz() {
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: TZ,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return "today's date";
    try {
      const [y, m, d] = isoDate.split("-").map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      return new Intl.DateTimeFormat("en-ZA", {
        timeZone: TZ,
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(dt);
    } catch {
      return isoDate;
    }
  }

  function getDateLabel() {
    const input = els.dateInput;
    const val = input && input.value ? input.value : todayInTz();
    return formatDisplayDate(val);
  }

  function driverName() {
    return window.DriverGuide ? window.DriverGuide.driverName() : "Driver";
  }

  function cacheEls() {
    els.greeting = document.getElementById("driver-greeting");
    els.progressTrack = document.getElementById("progress-track");
    els.progressLabel = document.getElementById("progress-label");
    els.steps = [
      document.getElementById("step-date"),
      document.getElementById("step-video"),
      document.getElementById("step-submit"),
    ];
    els.dateInput = document.getElementById("onboarding-date");
    els.scriptDate = document.getElementById("script-date");
    els.navPrev = document.getElementById("nav-prev");
    els.navNext = document.getElementById("nav-next");
    els.livePreview = document.getElementById("live-preview");
    els.playbackPreview = document.getElementById("playback-preview");
    els.reviewPlayback = document.getElementById("review-playback");
    els.videoPlaceholder = document.getElementById("video-placeholder");
    els.recBadge = document.getElementById("recording-badge");
    els.timerEl = document.getElementById("record-timer");
    els.videoStatus = document.getElementById("video-status");
    els.btnStartCamera = document.getElementById("btn-start-camera");
    els.btnStopCamera = document.getElementById("btn-stop-camera");
    els.btnStartRec = document.getElementById("btn-start-rec");
    els.btnStopRec = document.getElementById("btn-stop-rec");
    els.btnRerecord = document.getElementById("btn-rerecord");
    els.btnPlayLocal = document.getElementById("btn-play-local");
    els.confirmCheck = document.getElementById("confirm-check");
    els.btnSubmit = document.getElementById("btn-submit");
    els.submitDone = document.getElementById("submit-done");
    els.btnVideoNext = document.getElementById("btn-video-next");
  }

  function updateGreeting() {
    if (els.greeting) els.greeting.textContent = "Hello, " + driverName();
  }

  function updateProgress() {
    const segments = els.progressTrack ? els.progressTrack.querySelectorAll(".progress-segment") : [];
    segments.forEach((seg, i) => {
      seg.classList.remove("is-done", "is-current");
      if (i < step) seg.classList.add("is-done");
      if (i === step) seg.classList.add("is-current");
    });
    if (els.progressLabel) {
      els.progressLabel.textContent = "Step " + (step + 1) + " of " + els.steps.length;
    }
  }

  function showStep(index, narrate) {
    step = index;
    els.steps.forEach((s, i) => {
      if (s) s.hidden = i !== step;
    });
    updateProgress();
    updateNav();
    syncScriptDate();
    if (step === 2) attachReviewVideo();
    if (window.DriverGuide && narrate) {
      window.DriverGuide.narrateStep(step, getDateLabel(), true);
    }
  }

  function syncScriptDate() {
    if (els.scriptDate) els.scriptDate.textContent = getDateLabel();
  }

  function updateNav() {
    if (els.navPrev) els.navPrev.disabled = step === 0;
    const okVideo = recordedBlob && recordSeconds >= MIN_S;
    if (els.navNext) {
      if (step === 0) {
        els.navNext.textContent = "Next";
        els.navNext.hidden = false;
        els.navNext.disabled = false;
      } else {
        els.navNext.hidden = true;
      }
    }
    if (els.btnVideoNext) {
      els.btnVideoNext.disabled = !okVideo;
    }
  }

  function formatTimer(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function setVideoStatus(msg, kind) {
    if (!els.videoStatus) return;
    els.videoStatus.textContent = msg || "";
    els.videoStatus.classList.remove("is-error", "is-ok");
    if (kind) els.videoStatus.classList.add(kind === "error" ? "is-error" : "is-ok");
  }

  function clearRecordTimer() {
    if (recordTimerId) {
      clearInterval(recordTimerId);
      recordTimerId = null;
    }
  }

  function revokeRecordUrl() {
    if (recordUrl) {
      URL.revokeObjectURL(recordUrl);
      recordUrl = null;
    }
  }

  function resetRecording() {
    clearRecordTimer();
    recordedChunks = [];
    recordedBlob = null;
    recordSeconds = 0;
    revokeRecordUrl();
    if (els.playbackPreview) {
      els.playbackPreview.hidden = true;
      els.playbackPreview.removeAttribute("src");
    }
    if (els.timerEl) els.timerEl.textContent = "00:00 / " + formatTimer(MAX_S);
    if (els.recBadge) els.recBadge.hidden = true;
    updateNav();
  }

  async function startCamera() {
    setVideoStatus("");
    try {
      if (mediaStream) stopCamera();
      mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });
      if (els.livePreview) {
        els.livePreview.srcObject = mediaStream;
        els.livePreview.hidden = false;
      }
      if (els.videoPlaceholder) els.videoPlaceholder.hidden = true;
      if (els.btnStartCamera) els.btnStartCamera.disabled = true;
      if (els.btnStopCamera) els.btnStopCamera.disabled = false;
      if (els.btnStartRec) els.btnStartRec.disabled = false;
      setVideoStatus("Camera ready. Start recording when you are ready.", "ok");
    } catch (err) {
      setVideoStatus(
        "Could not access camera or microphone. Use HTTPS and allow permissions, then try again.",
        "error"
      );
    }
  }

  function stopCamera() {
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop());
      mediaStream = null;
    }
    if (els.livePreview) {
      els.livePreview.srcObject = null;
    }
    if (els.btnStartCamera) els.btnStartCamera.disabled = false;
    if (els.btnStopCamera) els.btnStopCamera.disabled = true;
    if (els.btnStartRec) els.btnStartRec.disabled = true;
  }

  function startRecording() {
    if (!mediaStream || typeof MediaRecorder === "undefined") {
      setVideoStatus("Recording is not supported in this browser.", "error");
      return;
    }
    resetRecording();
    recordedChunks = [];
    const mime =
      MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
        ? "video/webm;codecs=vp9,opus"
        : MediaRecorder.isTypeSupported("video/webm")
          ? "video/webm"
          : "";
    try {
      mediaRecorder = mime
        ? new MediaRecorder(mediaStream, { mimeType: mime })
        : new MediaRecorder(mediaStream);
    } catch {
      mediaRecorder = new MediaRecorder(mediaStream);
    }
    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size) recordedChunks.push(e.data);
    };
    mediaRecorder.onstop = () => {
      clearRecordTimer();
      if (els.recBadge) els.recBadge.hidden = true;
      if (recordedChunks.length) {
        recordedBlob = new Blob(recordedChunks, { type: mediaRecorder.mimeType || "video/webm" });
        recordUrl = URL.createObjectURL(recordedBlob);
        if (els.playbackPreview) {
          els.playbackPreview.src = recordUrl;
          els.playbackPreview.hidden = false;
        }
        if (recordSeconds < MIN_S) {
          setVideoStatus(
            "Recording is too short. You need at least " + MIN_S + " seconds. Please re-record.",
            "error"
          );
        } else {
          setVideoStatus("Recording saved on this device only. You can play it back or re-record.", "ok");
        }
      }
      updateNav();
      if (els.btnStartRec) els.btnStartRec.disabled = !mediaStream;
      if (els.btnStopRec) els.btnStopRec.disabled = true;
      if (els.btnRerecord) els.btnRerecord.disabled = !mediaStream;
      if (els.btnPlayLocal) els.btnPlayLocal.disabled = !recordUrl;
    };
    recordStartedAt = Date.now();
    recordSeconds = 0;
    mediaRecorder.start(250);
    if (els.recBadge) els.recBadge.hidden = false;
    if (els.btnStartRec) els.btnStartRec.disabled = true;
    if (els.btnStopRec) els.btnStopRec.disabled = false;
    if (els.btnRerecord) els.btnRerecord.disabled = true;
    setVideoStatus("Recording… speak your onboarding script clearly.", "ok");
    recordTimerId = setInterval(() => {
      recordSeconds = Math.floor((Date.now() - recordStartedAt) / 1000);
      if (els.timerEl) {
        els.timerEl.textContent = formatTimer(recordSeconds) + " / " + formatTimer(MAX_S);
      }
      if (recordSeconds >= MAX_S) {
        stopRecording();
      }
    }, 200);
  }

  function stopRecording() {
    clearRecordTimer();
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      mediaRecorder.stop();
    }
  }

  function attachReviewVideo() {
    if (!els.reviewPlayback || !recordUrl) return;
    els.reviewPlayback.src = recordUrl;
  }

  function onSubmit() {
    if (!els.confirmCheck || !els.confirmCheck.checked) {
      setVideoStatus("Please confirm before submitting.", "error");
      return;
    }
    if (!recordedBlob || recordSeconds < MIN_S) {
      setVideoStatus("A valid recording of at least " + MIN_S + " seconds is required.", "error");
      return;
    }
    if (els.btnSubmit) els.btnSubmit.disabled = true;
    if (els.submitDone) {
      els.submitDone.hidden = false;
    }
    if (window.DriverGuide) {
      window.DriverGuide.narrateStep(3, getDateLabel(), true);
    }
  }

  function wireEvents() {
    if (els.dateInput) {
      els.dateInput.value = todayInTz();
      els.dateInput.addEventListener("change", () => {
        syncScriptDate();
      });
    }
    if (els.navPrev) {
      els.navPrev.addEventListener("click", () => {
        if (step > 0) {
          if (window.DriverGuide) window.DriverGuide.stopSpeech();
          showStep(step - 1, true);
        }
      });
    }
    if (els.navNext) {
      els.navNext.addEventListener("click", () => {
        if (step === 0 && els.dateInput && !els.dateInput.value) {
          els.dateInput.value = todayInTz();
        }
        if (step < els.steps.length - 1) {
          if (window.DriverGuide) window.DriverGuide.stopSpeech();
          showStep(step + 1, true);
        }
      });
    }
    if (els.btnStartCamera) els.btnStartCamera.addEventListener("click", startCamera);
    if (els.btnStopCamera) {
      els.btnStopCamera.disabled = true;
      els.btnStopCamera.addEventListener("click", () => {
        if (mediaRecorder && mediaRecorder.state === "recording") stopRecording();
        stopCamera();
        setVideoStatus("Camera stopped.", "");
      });
    }
    if (els.btnStartRec) {
      els.btnStartRec.disabled = true;
      els.btnStartRec.addEventListener("click", startRecording);
    }
    if (els.btnStopRec) {
      els.btnStopRec.disabled = true;
      els.btnStopRec.addEventListener("click", stopRecording);
    }
    if (els.btnRerecord) {
      els.btnRerecord.disabled = true;
      els.btnRerecord.addEventListener("click", () => {
        resetRecording();
        if (mediaStream) {
          setVideoStatus("Ready to record again. Tap Start recording.", "ok");
        } else {
          setVideoStatus("Start the camera first.", "error");
        }
      });
    }
    if (els.btnPlayLocal) {
      els.btnPlayLocal.disabled = true;
      els.btnPlayLocal.addEventListener("click", () => {
        if (els.playbackPreview) {
          els.playbackPreview.hidden = false;
          els.playbackPreview.play().catch(() => {});
        }
      });
    }
    if (els.confirmCheck && els.btnSubmit) {
      els.confirmCheck.addEventListener("change", () => {
        els.btnSubmit.disabled = !els.confirmCheck.checked;
      });
      els.btnSubmit.disabled = true;
      els.btnSubmit.addEventListener("click", onSubmit);
    }

    /** Advance from video step when recording is valid */
    const videoNext = document.getElementById("btn-video-next");
    if (videoNext) {
      videoNext.addEventListener("click", () => {
        if (!recordedBlob || recordSeconds < MIN_S) {
          setVideoStatus("Record at least " + MIN_S + " seconds before continuing.", "error");
          return;
        }
        if (window.DriverGuide) window.DriverGuide.stopSpeech();
        showStep(2, true);
      });
    }
  }

  function init() {
    cacheEls();
    updateGreeting();
    if (els.timerEl) els.timerEl.textContent = "00:00 / " + formatTimer(MAX_S);
    syncScriptDate();
    showStep(0, false);
    wireEvents();
    window.DriverGuide.mount(getDateLabel);
  }

  function currentStep() {
    return step;
  }

  window.DriverFlow = { currentStep };

  document.addEventListener("DOMContentLoaded", init);
})();