/**
 * Ryde driver onboarding — public flags only. First name via ?name= query param.
 */
/* eslint-disable no-unused-vars */

const DRIVER_CONFIG = {
  /** Live LLM / network chat — off; guide is scripted + on-device voice only */
  CHAT_ENABLED: false,
  /** Recording limits (seconds) */
  VIDEO_MIN_SECONDS: 30,
  VIDEO_MAX_SECONDS: 60,
  TIMEZONE: "Africa/Johannesburg",
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = { DRIVER_CONFIG };
}