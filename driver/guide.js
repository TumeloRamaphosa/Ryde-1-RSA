/**
 * Scripted Ryde onboarding guide — on-device speech only, no network.
 */
(function () {
  "use strict";

  const cfg = typeof DRIVER_CONFIG !== "undefined" ? DRIVER_CONFIG : {};

  function param(name) {
    try {
      return new URLSearchParams(window.location.search).get(name);
    } catch {
      return null;
    }
  }

  function driverName() {
    const n = (param("name") || "Driver")
      .replace(/[\0-\x08\x0B\x0C\x0E-\x1F]/g, "")
      .trim()
      .slice(0, 80);
    return n || "Driver";
  }

  function stepNarration(stepIndex, dateLabel) {
    const name = driverName();
    const date = dateLabel || "today's date";
    switch (stepIndex) {
      case 0:
        return (
          "Hello " +
          name +
          ". Welcome to Ryde driver onboarding. " +
          "Step one is your onboarding date. We have filled in today's date for Johannesburg. " +
          "Check it is correct, edit if you need to, then tap Next to continue."
        );
      case 1:
        return (
          "Step two is your onboarding video. Use clear light and face the camera. " +
          "You will record between thirty and sixty seconds. " +
          "On camera, say who you are, state " +
          date +
          ", read out your ID number, say your name and surname, and say that you are onboarded. Nothing else. " +
          "When you are ready, tap Start camera, then Start recording. You can re-record if needed."
        );
      case 2:
        return (
          "Step three is review and confirm. Watch your recording, tick the confirmation box, and tap Submit. " +
          "Preview only tonight: your video stays on this device only. Nothing is uploaded yet."
        );
      default:
        return "Onboarding complete in preview mode. Thank you, " + name + ".";
    }
  }

  const speech =
    typeof window !== "undefined" && window.speechSynthesis ? window.speechSynthesis : null;
  let utterance = null;
  let speaking = false;
  let muted = false;

  const els = { caption: null, muteBtn: null, replayBtn: null, stub: null };

  function bindEls() {
    els.caption = document.getElementById("guide-caption");
    els.muteBtn = document.getElementById("guide-mute");
    els.replayBtn = document.getElementById("guide-replay");
    els.stub = document.getElementById("guide-stub");
  }

  function setCaption(text) {
    if (els.caption) els.caption.textContent = text;
  }

  function stopSpeech() {
    if (!speech) return;
    speech.cancel();
    speaking = false;
    utterance = null;
  }

  function speakText(text) {
    if (!text) return;
    setCaption(text);
    if (!speech || muted) return;
    stopSpeech();
    utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.onstart = () => {
      speaking = true;
    };
    utterance.onend = utterance.onerror = () => {
      speaking = false;
    };
    speech.speak(utterance);
  }

  function showStub() {
    if (!els.stub) return;
    if (cfg.CHAT_ENABLED) {
      els.stub.hidden = true;
    } else {
      els.stub.hidden = false;
      els.stub.textContent =
        "Scripted voice guide only — no live AI and no network calls for chat on this page.";
    }
  }

  function wireControls(getDateLabel) {
    if (els.muteBtn) {
      els.muteBtn.addEventListener("click", () => {
        muted = !muted;
        els.muteBtn.textContent = muted ? "Unmute voice" : "Mute voice";
        if (muted) stopSpeech();
      });
    }
    if (els.replayBtn) {
      els.replayBtn.addEventListener("click", () => {
        const step = window.DriverFlow ? window.DriverFlow.currentStep() : 0;
        const script = stepNarration(step, getDateLabel ? getDateLabel() : "today's date");
        speakText(script);
      });
    }
  }

  function narrateStep(stepIndex, dateLabel, fromUserGesture) {
    const script = stepNarration(stepIndex, dateLabel);
    if (fromUserGesture) {
      speakText(script);
    } else {
      setCaption(script);
    }
  }

  function mount(getDateLabel) {
    bindEls();
    showStub();
    wireControls(getDateLabel);
    narrateStep(0, getDateLabel ? getDateLabel() : "today's date", false);
  }

  window.DriverGuide = {
    mount,
    narrateStep,
    stopSpeech,
    driverName,
    stepNarration,
  };
})();