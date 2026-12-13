window.DJTECH_SIGNAL = {
  timeframes: ["M30","H1","H4","D1"],
  signals: {
    "PrevDay-breakout": { type: "PrevDay High/Low breakout", source: "PrevDay" },
    "48-H1-breakout": { type: "48 H1 High/Low breakout", source: "prev N bars", exclude_signal_candle: true },
    "OB-FVG": { type: "OB+FVG", entries: ["OB","FVG"], confluence: "all" }
  },
  trends: {
    "none": { type: "none" },
    "EMA50-D1": { type: "EMA50_D1", period: 50, seed: "SMA", source: "closed D1 close" }
  },
  sessions: {
    "24h": { start_min: 0, end_min: 1440 },
    "Asia": { start_min: 0, end_min: 420 },
    "08-22": { start_min: 480, end_min: 1320 }
  }
};
