/**
 * StudEx client welcome page — public configuration only.
 *
 * Do not commit client names, amounts, contact details, or secrets here.
 * Use runtime overrides (?name=, ?biz=) or deploy-time edits to this file.
 */
/* eslint-disable no-unused-vars */

const WELCOME_CONFIG = {
  /** Display name; empty uses generic "Welcome" in the hero. */
  CLIENT_NAME: "",
  /** Business label; empty uses "your business". */
  CLIENT_BUSINESS: "",

  /** Authenticated proxy URL (POST JSON). Leave empty until the proxy is live. */
  CHAT_ENDPOINT: "",
  CHAT_ENABLED: false,

  /** Show payment card and link when a receive address is configured on the pay page. */
  SHOW_PAYMENT: false,
  PAY_URL: "../pay/",
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = { WELCOME_CONFIG };
}