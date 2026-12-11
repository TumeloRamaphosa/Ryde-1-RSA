/**
 * Studex client intake — public flags only. Client data via URL query params.
 */
/* eslint-disable no-unused-vars */

const INTAKE_CONFIG = {
  /** When false, payment step shows host message unless ?preview=1 */
  SHOW_PAYMENT: false,
  /** Live LLM chat — off; stub only */
  CHAT_ENABLED: false,
  /** Optional hosted video URLs (empty = poster placeholder) */
  VIDEO_1_URL: "",
  VIDEO_2_URL: "",
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = { INTAKE_CONFIG };
}