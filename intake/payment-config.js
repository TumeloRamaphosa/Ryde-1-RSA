/**
 * Solana USDT payment — public configuration only.
 * NEVER put recovery phrases or private keys in this repository.
 */
/* eslint-disable no-unused-vars */

const PAY_CONFIG = {
  RECEIVE_ADDRESS_SOLANA: "EfKSsNsqrVXCEgi2pkmvPpTgp3cWppCr7ManyVBzMe5Z",
  /** Associated token account for SPL USDT at the receive wallet (public derivation). */
  USDT_RECEIVER_ATA: "G7pPMFFGkep95aVq84sRKsq3S8nxWEK6cxLNW2Ba6XVf",

  priceLockMinutes: 15,
  usdZarPriceApiUrl:
    "https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=zar",
  usdZarFallbackApiUrl: "https://open.er-api.com/v6/latest/USD",

  primaryNetwork: "solana",
  showEvmNetworks: false,

  networks: {
    solana: {
      id: "solana",
      type: "solana",
      label: "Solana",
      usdtMint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
      usdtDecimals: 6,
      rpcUrls: ["https://api.mainnet-beta.solana.com"],
      requiredConfirmations: 32,
    },
  },

  transferEventTopic:
    "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = { PAY_CONFIG };
}