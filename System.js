window.DJTECH_SYSTEM = {
  coins: ["BTC","ETH","SOL","XRP","BNB"],
  market: "Futures",
  base_timeframe: "M15",
  periods: {
    BUILD: { from: "2022-01-01T00:00:00Z", to: "2024-12-31T23:59:59Z" },
    VALIDATE: { from: "2025-01-01T00:00:00Z", to: "2025-06-30T23:59:59Z" },
    ROBUSTNESS: { from: "2025-07-01T00:00:00Z", to: "2026-03-31T23:59:59Z" },
    FINAL: { from: "2026-04-01T00:00:00Z", to: "2026-11-30T23:59:59Z" }
  },
  atr: { period: 14, type: "Wilder" },
  FEE_A: { feePerSide: 0.0005, slippagePerSide: 0.0005 },
  risk_per_trade: 0.01,
  max_open: 1,
  trades_per_coin_per_day: 1,
  one_trade_per_coin_per_day: true,
  first_only: true
};
