/**
 * Studex client intake — public flags only. Client data via URL query params.
 */
/* eslint-disable no-unused-vars */

const INTAKE_CONFIG = {
  SHOW_PAYMENT: false,
  CHAT_ENABLED: false,
  VIDEO_1_URL: "https://www.youtube-nocookie.com/embed/DM79Iog_ZF8",
  VIDEO_2_URL: "",
  /**
   * Ecosystem wall placeholders only — no cleared partner names or logo URLs in repo.
   * Each tile shows a generic descriptor; display label is fixed in the UI.
   */
  PARTNERS: [
    { id: "eco-1", descriptor: "Industrial technology partner" },
    { id: "eco-2", descriptor: "Healthcare partner" },
    { id: "eco-3", descriptor: "Global technology partner" },
    { id: "eco-4", descriptor: "Headquarters presence: Silicon Valley" },
    { id: "eco-5", descriptor: "Agricultural supply partner" },
    { id: "eco-6", descriptor: "Logistics and trade partner" },
    { id: "eco-7", descriptor: "Advanced manufacturing partner" },
    { id: "eco-8", descriptor: "Regional market access partner" },
  ],
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = { INTAKE_CONFIG };
}