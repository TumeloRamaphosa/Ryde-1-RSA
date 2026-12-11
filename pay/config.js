/**
 * Studex USDT payment page — public configuration only.
 *
 * NEVER put a seed phrase, recovery phrase, or private key in this file or anywhere
 * in the repository. Only public receive addresses belong here.
 */
/* eslint-disable no-unused-vars */

const PAY_CONFIG = {
  /** Solana wallet (primary). Placeholder must stay valid for safe offline preview. */
  RECEIVE_ADDRESS_SOLANA: "EfKSsNsqrVXCEgi2pkmvPpTgp3cWppCr7ManyVBzMe5Z",
  /** EVM wallet (optional / secondary). */
  RECEIVE_ADDRESS_EVM: "0xYOUR_METAMASK_ADDRESS_HERE",

  /**
   * Amounts and references come from URL query only (?zar=, ?amount=, ?ref=).
   * Do not commit client names, invoice references, or rand amounts.
   */

  priceLockMinutes: 15,
  /** USDT≈USD; USD/ZAR from CoinGecko (no API key). */
  usdZarPriceApiUrl:
    "https://api.coingecko.com/api/v3/simple/price?ids=usd&vs_currencies=zar",

  primaryNetwork: "solana",
  showEvmNetworks: true,

  networks: {
    solana: {
      id: "solana",
      type: "solana",
      label: "Solana (recommended)",
      /**
       * Official Tether USD₮ on Solana (verify):
       * https://tether.to/en/supported-protocols/
       * https://explorer.solana.com/address/Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB
       */
      usdtMint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
      usdtDecimals: 6,
      rpcUrls: ["https://api.mainnet-beta.solana.com"],
      requiredConfirmations: 32,
    },
    polygon: {
      id: "polygon",
      type: "evm",
      label: "Polygon",
      chainId: 137,
      usdtContract: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
      usdtDecimals: 6,
      rpcUrls: ["https://polygon-bor-rpc.publicnode.com"],
      requiredConfirmations: 30,
    },
    ethereum: {
      id: "ethereum",
      type: "evm",
      label: "Ethereum",
      chainId: 1,
      usdtContract: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
      usdtDecimals: 6,
      rpcUrls: ["https://ethereum.publicnode.com"],
      requiredConfirmations: 12,
    },
  },

  transferEventTopic:
    "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = { PAY_CONFIG };
}