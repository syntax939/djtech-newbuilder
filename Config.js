// BATCH 1 FILE 1 — Js/Config.js
// Path LOCKED: C:\xampp\htdocs\djtech\newbuilder\Js\Config.js
// Directory LOCKED Option B: Js / PHP / SQL / Strategy / Tools (case-sensitive)
// Fees lang. Walang compute, walang strategy logic, walang entry, walang trail.

(function (global) {
  'use strict';

  // ---- Fee A — LOCKED ----
  // 0.05% fee + 0.05% slippage per side, 0.20% round trip.
  // Cost = fee lang, slippage nagbabago ng fill.
  // Lahat ay decimal fraction, hindi percent string.
  // Halimbawa: 0.0005 = 0.05%.
  var FEE_A = Object.freeze({
    name: 'Fee A',
    feePerSide: 0.0005,       // 0.05% fee per side
    slippagePerSide: 0.0005,  // 0.05% slippage per side
    // Round trip = (fee + slippage) * 2 sides = 0.002 = 0.20%
    roundTrip: 0.002,
    // Cost rate na ginagamit ng Core.js sa Net R:
    // fee lang ang cost, slippage ay fill adjustment.
    costPerSide: 0.0005,
    costRoundTrip: 0.001
  });

  // ---- Config object — LOCKED shape ----
  // Core.js ang gagamit nito. Hindi ito magbabago ng logic.
  // Isang fee lang ang active: Fee A.
  var CONFIG = Object.freeze({
    FEE_A: FEE_A,
    ACTIVE_FEE: 'A',
    // Para sa Report to AI: hash / version ng Config.
    // Hindi ito computation. Identifier lang para malaman kung nagbago ang file.
    hash: 'CONFIG-FEE-A-v1',
    version: 'v1'
  });

  // Expose sa dalawang pangalan para hindi magkamali ang loader:
  // window.DJTECH_CONFIG (ginagamit ng Newbuilder.html / Live.html)
  // window.DJTECH_CONFIG_FEE_A (shortcut kung kailangan ng Core.js)
  global.DJTECH_CONFIG = CONFIG;
  global.DJTECH_CONFIG_FEE_A = FEE_A;

  // Kung Node / CommonJS environment, export din.
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CONFIG;
  }
})(typeof window !== 'undefined' ? window : this);
