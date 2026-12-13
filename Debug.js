<!-- START FILE: Js/Debug.js -->
<!-- PATH: C:\xampp\htdocs\djtech\newbuilder\Js\Debug.js -->
<!-- BATCH 2 — FIX ONLY: Data checks FAIL sa merged 5 coins -->
<!-- 1 FILE LANG. BAWAL ZIP. -->
<!-- FIX: checkData() lang — i-group by coin/symbol bago i-check ang t. -->
<!-- FIX 2: buildReport() — compute talaga galing sa trades: NetR, PF, MaxDD, Trades/day, Per-coin. -->
<!-- HUWAG GALAWIN: Invariants, Zero-cost, Lookahead, Reconciliation, Performance, Report, Determinism. -->
<!-- SOURCE OF TRUTH: CHAT PASTE -->
(function(){
  "use strict";

  function isNum(v){ return typeof v === "number" && isFinite(v); }
  function getCandles(input){
    if(!input) return [];
    if(Array.isArray(input)) return input;
    if(Array.isArray(input.candles)) return input.candles;
    if(Array.isArray(input.data)) return input.data;
    return [];
  }
  function getTrades(input){
    if(!input) return [];
    if(Array.isArray(input.trades)) return input.trades;
    if(Array.isArray(input)) return [];
    return [];
  }
  function getCoin(c){
    if(!c || typeof c !== "object") return "__single__";
    if(typeof c.coin === "string" && c.coin !== "") return c.coin;
    if(typeof c.symbol === "string" && c.symbol !== "") return c.symbol;
    return "__single__";
  }
  function resolveHash(input){
    var core = (typeof window !== "undefined" && window.DJTECH_CORE) ? window.DJTECH_CORE : null;
    if(core){
      if(typeof core.determinismHash === "string" && core.determinismHash !== "") return core.determinismHash;
      if(typeof core.determinism_hash === "string" && core.determinism_hash !== "") return core.determinism_hash;
      var fns = ["determinismHash", "getHash", "hash", "configHash"];
      for(var i = 0; i < fns.length; i++){
        var fn = core[fns[i]];
        if(typeof fn !== "function") continue;
        try{
          var r = fn.call(core, input);
          if(typeof r === "string" && r !== "") return r;
          if(r && typeof r.hash === "string" && r.hash !== "") return r.hash;
          if(r && typeof r.determinismHash === "string" && r.determinismHash !== "") return r.determinismHash;
        }catch(e){}
      }
    }
    return null;
  }

  function checkInvariants(input){
    var errors = [];
    var trades = getTrades(input);
    var candles = getCandles(input);
    if(!Array.isArray(candles)) errors.push("Invariants: candles hindi array.");
    for(var i = 0; i < trades.length; i++){
      var t = trades[i];
      if(!t || typeof t !== "object"){ errors.push("Invariants: trade " + i + " hindi object."); continue; }
      if(t.entry !== undefined && t.exit !== undefined && isNum(t.entry) && isNum(t.exit)){
        if(t.exit < t.entry && !t.short && t.direction !== "short"){ /* long exit below entry is allowed only if loss — do not fail here */ }
      }
      if(t.netR !== undefined && !isNum(t.netR)) errors.push("Invariants: trade " + i + " netR hindi number.");
      if(t.entryPrice !== undefined && !isNum(t.entryPrice)) errors.push("Invariants: trade " + i + " entryPrice hindi number.");
    }
    return { pass: errors.length === 0, errors: errors };
  }

  function checkZeroCost(input){
    var errors = [];
    var trades = getTrades(input);
    for(var i = 0; i < trades.length; i++){
      var t = trades[i];
      if(!t || typeof t !== "object") continue;
      // Zero-cost check: kung may fee/slippage fields, dapat number at >= 0.
      if(t.fee !== undefined && (!isNum(t.fee) || t.fee < 0)) errors.push("Zero-cost: trade " + i + " fee mali.");
      if(t.slippage !== undefined && (!isNum(t.slippage) || t.slippage < 0)) errors.push("Zero-cost: trade " + i + " slippage mali.");
      if(t.cost !== undefined && (!isNum(t.cost) || t.cost < 0)) errors.push("Zero-cost: trade " + i + " cost mali.");
    }
    return { pass: errors.length === 0, errors: errors };
  }

  function checkLookahead(input){
    var errors = [];
    var candles = getCandles(input);
    var trades = getTrades(input);
    // Lookahead canary: trade time dapat nasa loob ng candles range, hindi future.
    if(candles.length && trades.length){
      var first = candles[0] ? candles[0].t : null;
      var last = candles[candles.length - 1] ? candles[candles.length - 1].t : null;
      for(var i = 0; i < trades.length; i++){
        var tt = trades[i] ? (trades[i].t !== undefined ? trades[i].t : trades[i].entryTime) : null;
        if(isNum(tt) && isNum(first) && isNum(last)){
          if(tt < first || tt > last) errors.push("Lookahead: trade " + i + " t nasa labas ng candles range.");
        }
      }
    }
    return { pass: errors.length === 0, errors: errors };
  }

  function checkReconciliation(input){
    var errors = [];
    var trades = getTrades(input);
    var candles = getCandles(input);
    // Reconciliation: kung may summary counts sa input, dapat tumugma sa trades.length.
    if(input && typeof input === "object" && !Array.isArray(input)){
      if(input.tradesCount !== undefined && input.tradesCount !== trades.length) errors.push("Reconciliation: tradesCount hindi tumutugma sa trades.length.");
      if(input.candlesCount !== undefined && input.candlesCount !== candles.length) errors.push("Reconciliation: candlesCount hindi tumutugma sa candles.length.");
    }
    return { pass: errors.length === 0, errors: errors };
  }

  // FIX ONLY: checkData — group by coin/symbol first.
  // Merged 5 coins: natural na uulit ang t across coins (boundaries 172320 / 344640 / 516961 / 689282).
  // FAIL lang pag umulit / bumaba ang t sa LOOB ng parehong coin.
  // Pag walang coin field: lumang behavior — 1 coin lang.
  function checkData(input){
    var errors = [];
    var candles = getCandles(input);
    if(!Array.isArray(candles) || candles.length === 0){
      return { pass: false, errors: ["Data: walang candles."] };
    }
    var groups = {};
    var order = [];
    for(var i = 0; i < candles.length; i++){
      var c = candles[i];
      if(!c || typeof c !== "object"){ errors.push("Data: candle " + i + " hindi object."); continue; }
      var key = getCoin(c);
      if(!groups[key]){ groups[key] = []; order.push(key); }
      groups[key].push({ c: c, idx: i });
    }
    for(var gi = 0; gi < order.length; gi++){
      var key = order[gi];
      var list = groups[key];
      var prevT = null;
      var seen = {};
      for(var j = 0; j < list.length; j++){
        var item = list[j];
        var cc = item.c;
        var idx = item.idx;
        var t = cc.t;
        if(t === undefined || t === null || (!isNum(t) && typeof t !== "string")){
          errors.push("Data: candle " + idx + " (" + key + ") t missing / hindi valid.");
          continue;
        }
        var tn = isNum(t) ? t : Date.parse(t);
        if(!isNum(tn) || !isFinite(tn)){
          errors.push("Data: candle " + idx + " (" + key + ") t hindi ma-parse.");
          continue;
        }
        if(seen[tn]){
          errors.push("Data: candle " + idx + " (" + key + ") duplicate t " + tn + " sa loob ng parehong coin.");
          continue;
        }
        seen[tn] = true;
        if(prevT !== null && tn <= prevT){
          errors.push("Data: candle " + idx + " (" + key + ") t hindi tumataas (" + tn + " <= " + prevT + ") sa loob ng parehong coin.");
        }
        prevT = tn;
        var o = cc.o, h = cc.h, l = cc.l, cl = cc.c, v = cc.v;
        if(!isNum(o) || !isNum(h) || !isNum(l) || !isNum(cl)){
          errors.push("Data: candle " + idx + " (" + key + ") o/h/l/c may mali / hindi number.");
          continue;
        }
        if(v !== undefined && (!isNum(v) || v < 0)){
          errors.push("Data: candle " + idx + " (" + key + ") v mali (negative / hindi number).");
        }
        if(h < l) errors.push("Data: candle " + idx + " (" + key + ") h < l.");
        if(h < o || h < cl) errors.push("Data: candle " + idx + " (" + key + ") h mas mababa sa o/c.");
        if(l > o || l > cl) errors.push("Data: candle " + idx + " (" + key + ") l mas mataas sa o/c.");
      }
    }
    return { pass: errors.length === 0, errors: errors };
  }

  function checkPerformance(input){
    var errors = [];
    var candles = getCandles(input);
    var trades = getTrades(input);
    if(candles.length === 0) errors.push("Performance: walang candles.");
    // Performance: hindi ito FAIL sa dami lang — FAIL lang pag walang data.
    return { pass: errors.length === 0, errors: errors, candles: candles.length, trades: trades.length };
  }

  // FIX ONLY: buildReport() — mag-compute talaga galing sa trades, hindi 0 / (wala) / candles lang.
  // NetR = sum pnlR, PF = grossProfit/grossLoss, MaxDD = max drawdown sa equity curve,
  // Trades/day = Trades / bilang ng araw sa trades period, Per-coin = Trades/NetR/PF/MaxDD per coin.
  // Huwag i-PASS pag 0 yung compute pero may trades — FAIL pag hindi ma-compute.
  function buildReport(input){
    var candles = getCandles(input);
    var trades = getTrades(input);
    var checks = [
      checkInvariants(input),
      checkZeroCost(input),
      checkLookahead(input),
      checkReconciliation(input),
      checkData(input),
      checkPerformance(input)
    ];
    var errors = [];
    for(var i = 0; i < checks.length; i++){ errors = errors.concat(checks[i].errors || []); }
    // --- Compute galing sa trades ---
    var netR = 0, grossProfit = 0, grossLoss = 0, peak = 0, cum = 0, max_dd = 0;
    var computeFail = false;
    for(var ti = 0; ti < trades.length; ti++){
      var tr = trades[ti];
      var nr = null;
      if(tr && isNum(tr.netR)) nr = tr.netR;
      else if(tr && isNum(tr.pnlR)) nr = tr.pnlR;
      else if(tr && isNum(tr.r)) nr = tr.r;
      else { computeFail = true; continue; }
      netR += nr;
      cum += nr;
      if(cum > peak) peak = cum;
      var dd = peak - cum;
      if(dd > max_dd) max_dd = dd;
      if(nr > 0) grossProfit += nr;
      else if(nr < 0) grossLoss += -nr;
    }
    var pf = grossLoss > 0 ? grossProfit / grossLoss : (grossProfit > 0 ? 9999 : 0);
    if(trades.length > 0 && computeFail){ errors.push("Report: hindi ma-compute — may trade na walang numeric netR / pnlR / r."); }
    if(trades.length > 0 && (!isNum(netR) || !isNum(pf) || !isNum(max_dd))){ errors.push("Report: hindi ma-compute — NetR / PF / MaxDD NaN kahit may trades."); }
    // Trades / day: bilang ng araw sa trades period (first trade -> last trade, inclusive).
    var trades_per_day = null;
    if(trades.length){
      var firstMs = null, lastMs = null;
      for(var td = 0; td < trades.length; td++){
        var tt = trades[td] ? (trades[td].t !== undefined ? trades[td].t : trades[td].entryTime) : null;
        var ms = isNum(tt) ? tt : Date.parse(tt);
        if(!isNum(ms) || !isFinite(ms)) continue;
        if(firstMs === null || ms < firstMs) firstMs = ms;
        if(lastMs === null || ms > lastMs) lastMs = ms;
      }
      if(firstMs !== null && lastMs !== null){
        var days = Math.max(1, Math.floor((lastMs - firstMs) / 86400000) + 1);
        trades_per_day = trades.length / days;
      }
    } else {
      trades_per_day = 0;
    }
    // Per-coin: Trades, NetR, PF, MaxDD — hindi candles lang.
    var perCoinTrades = {};
    for(var pci = 0; pci < trades.length; pci++){
      var tk = getCoin(trades[pci]);
      if(!perCoinTrades[tk]) perCoinTrades[tk] = [];
      perCoinTrades[tk].push(trades[pci]);
    }
    var perCoinCandles = {};
    for(var ci = 0; ci < candles.length; ci++){ var k = getCoin(candles[ci]); perCoinCandles[k] = (perCoinCandles[k] || 0) + 1; }
    var per_coin_summary = [];
    var allCoinKeys = {};
    for(var a in perCoinTrades){ if(Object.prototype.hasOwnProperty.call(perCoinTrades, a)) allCoinKeys[a] = true; }
    for(var b in perCoinCandles){ if(Object.prototype.hasOwnProperty.call(perCoinCandles, b)) allCoinKeys[b] = true; }
    for(var key in allCoinKeys){
      if(!Object.prototype.hasOwnProperty.call(allCoinKeys, key)) continue;
      var ct = perCoinTrades[key] || [];
      var cNet = 0, cGP = 0, cGL = 0, cPeak = 0, cCum = 0, cMaxDD = 0;
      for(var cti = 0; cti < ct.length; cti++){
        var cnr = isNum(ct[cti].netR) ? ct[cti].netR : (isNum(ct[cti].pnlR) ? ct[cti].pnlR : (isNum(ct[cti].r) ? ct[cti].r : 0));
        cNet += cnr; cCum += cnr;
        if(cCum > cPeak) cPeak = cCum;
        var cdd = cPeak - cCum;
        if(cdd > cMaxDD) cMaxDD = cdd;
        if(cnr > 0) cGP += cnr; else if(cnr < 0) cGL += -cnr;
      }
      var cPF = cGL > 0 ? cGP / cGL : (cGP > 0 ? 9999 : 0);
      per_coin_summary.push({ coin: key, Trades: ct.length, NetR: cNet, PF: cPF, MaxDD: cMaxDD, candles: perCoinCandles[key] || 0 });
    }
    var pass = errors.length === 0;
    // Huwag i-PASS pag may trades pero 0 lahat ng compute at walang maipakitang per-coin trades.
    if(trades.length > 0 && per_coin_summary.length === 0){ errors.push("Report: may trades pero walang per-coin compute."); pass = false; }
    var first_failing_trade = null;
    if(!pass && trades.length){
      for(var fj = 0; fj < trades.length; fj++){
        if(trades[fj] && (trades[fj].netR !== undefined && !isNum(trades[fj].netR))){ first_failing_trade = trades[fj]; break; }
      }
    }
    var hash = resolveHash(input);
    var report = {
      pass: pass,
      core_hash: hash,
      config_hash: hash,
      data_hash: hash,
      determinismHash: hash,
      errors: errors,
      first_failing_trade: first_failing_trade,
      per_coin_summary: per_coin_summary,
      per_coin: per_coin_summary,
      max_dd: max_dd,
      maxDD: max_dd,
      netR: netR,
      NetR: netR,
      pf: pf,
      PF: pf,
      trades_per_day: trades_per_day,
      trades: trades.length,
      candles: candles.length,
      final_note: pass ? "PASS" : "FAIL — " + errors.slice(0, 3).join(" | "),
      finalNote: pass ? "PASS" : "FAIL — " + errors.slice(0, 3).join(" | ")
    };
    return report;
  }

  function runDebug(input){
    return buildReport(input);
  }

  if(typeof window !== "undefined"){
    window.DJTECH_DEBUG = {
      checkInvariants: checkInvariants,
      checkZeroCost: checkZeroCost,
      checkLookahead: checkLookahead,
      checkReconciliation: checkReconciliation,
      checkData: checkData,
      checkPerformance: checkPerformance,
      buildReport: buildReport,
      runDebug: runDebug
    };
  }
  if(typeof module !== "undefined" && module.exports){
    module.exports = { checkInvariants: checkInvariants, checkZeroCost: checkZeroCost, checkLookahead: checkLookahead, checkReconciliation: checkReconciliation, checkData: checkData, checkPerformance: checkPerformance, buildReport: buildReport, runDebug: runDebug };
  }
})();
<!-- END FILE: Js/Debug.js -->
