/**
 * Studex USDT payment page — public configuration only.
 *
 * NEVER put a seed phrase, recovery phrase, or private key in this file or anywhere
 * in the repository. Only the public receive address belongs here.
 */
/* eslint-disable no-unused-vars */

const PAY_CONFIG = {
  RECEIVE_ADDRESS: "0xYOUR_METAMASK_ADDRESS_HERE",

  /** Placeholder invoice fields — override per visit with ?amount=&ref= (no real client data in git). */
  AMOUNT_ZAR: 0,
  REFERENCE: "REF-PLACEHOLDER",

  /** USDT/ZAR spot price + 15-minute lock window (see app.js). */
  priceApiUrl:
    "https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=zar",
  priceLockMinutes: 15,

  /**
   * Official Tether USD₮ (USDT) ERC-20 contracts (verify on explorers):
   * - Polygon PoS: https://polygonscan.com/token/0xc2132D05D31c914a87C6611C10748AEb04B58e8F
   *   (also https://docs.polygon.technology/pos/reference/mapped-tokens — PoS-USDT child chain)
   * - Ethereum: https://etherscan.io/token/0xdac17f958d2ee523a2206206994597c13d831ec7
   *   (https://tether.to/en/supported-protocols/)
   */
  networks: {
    polygon: {
      id: "polygon",
      label: "Polygon (recommended)",
      chainId: 137,
      usdtContract: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
      usdtDecimals: 6,
      rpcUrls: [
        "https://polygon-bor-rpc.publicnode.com",
      ],
      requiredConfirmations: 30,
    },
    ethereum: {
      id: "ethereum",
      label: "Ethereum (fallback)",
      chainId: 1,
      usdtContract: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
      usdtDecimals: 6,
      rpcUrls: [
        "https://ethereum.publicnode.com",
      ],
      requiredConfirmations: 12,
    },
  },

  primaryNetwork: "polygon",

  /** ERC-20 Transfer(address,address,uint256) */
  transferEventTopic:
    "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = { PAY_CONFIG };
}