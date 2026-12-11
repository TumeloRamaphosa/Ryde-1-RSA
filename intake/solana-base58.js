/** Minimal base58 for Solana pubkeys (no dependencies). */
(function (global) {
  "use strict";
  const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

  function encode(buffer) {
    if (!buffer.length) return "";
    const digits = [0];
    for (let i = 0; i < buffer.length; i++) {
      let carry = buffer[i];
      for (let j = 0; j < digits.length; j++) {
        carry += digits[j] << 8;
        digits[j] = carry % 58;
        carry = (carry / 58) | 0;
      }
      while (carry > 0) {
        digits.push(carry % 58);
        carry = (carry / 58) | 0;
      }
    }
    let str = "";
    for (let i = 0; buffer[i] === 0 && i < buffer.length - 1; i++) str += ALPHABET[0];
    for (let i = digits.length - 1; i >= 0; i--) str += ALPHABET[digits[i]];
    return str;
  }

  global.SolanaBase58 = { encode };
})(typeof window !== "undefined" ? window : globalThis);