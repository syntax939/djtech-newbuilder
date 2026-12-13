// START FILE: Js/AutoRun.js
// PATH: C:\xampp\htdocs\djtech\newbuilder\Js\AutoRun.js
// BAGONG FILE — DITO LAHAT NG AUTO RUN COMPUTE. Lipat lang mula Js/Newbuilder.js, WALANG binago sa logic.
// Order (hindi pwedeng baliktarin): PRE 1 beses -> HUNT (BUILD lang) -> BUILD metrics -> STABILITY -> NEIGHBORHOOD/ISOLATED -> TOP 3 -> MIX -> FREEZE -> SCREENING.
// Bawal basahin VALIDATE / ROBUSTNESS / FINAL habang nag-MIX.
// LOAD ORDER: Js/AutoRun.js BAGO Js/Newbuilder.js. Classic scripts, iisang global scope — yung functions dito, tinatawag lang pag pindot na (PRE/HUNT state, galing Newbuilder.js).
// Strategy14-MIX12 LOCKED. Hunt.js compute, hindi ginalaw dito.
"use strict";
  // AUTO RUN — BUILD-ONLY SEARCH -> FREEZE -> SCREENING.
  // PHASE 1 SEARCH (BUILD lang): HUNT -> BUILD-only eval -> Neighborhood Check -> TOP 3 centers (C1 Profit + C2 Stability + C3 Lowest BUILD MaxDD, dedupe) -> MIX (max 3 centers x max 9 combos = max 27 / MIX round, max 5 rounds, max 13 HUNT executions). HUNT mismo, 9 lang (1 center x 9).
  // Habang nagmi-MIX, perPeriod.BUILD lang yung binabasa. BAWAL sa MIX loop: screenFinalPass, combo.pass, perPeriod.VALIDATE, perPeriod.ROBUSTNESS, perPeriod.FINAL.
  // TWIN-DATASET GUARANTEE: pag binago yung VALIDATE / ROBUSTNESS, hindi magbabago yung BUILD ranking, TOP 3, MIX sequence, o frozen shortlist — kasi hindi sila binabasa habang nagmi-MIX.
  // PHASE 2 FREEZE: pag ubos na yung search (max rounds / same TOP 1 2x / same grid / walang centers / DATA INCOMPLETE), FREEZE yung shortlist (array ng {sl,tp,trail} values, hindi reference).
  // PHASE 3 SCREENING: VALIDATE / ROBUSTNESS, sa frozen candidates lang. FINAL PASS = BUILD + VALIDATE + ROBUSTNESS + !ruin, sa dulo lang. Pag fail -> NO FINAL PASS FOUND, hindi restart.
  function isNumB(v){ return typeof v === "number" && isFinite(v); }
  // FIX fmtNum, dito mismo sa AutoRun.js — self-contained. Dating nasa lumang monolith Newbuilder.js lang, NAKA-LOOB sa ibang function (hindi global), at yung NewbuilderUI.js na may fmtNum, hindi naka-load sa HTML. Kaya pag tumawag si fmtTop ng fmtNum, "fmtNum is not defined" — nag-crash yung AUTO RUN sa pag-print pa lang ng TOP. Exact dating formatter: null/undefined -> "(wala)", non-finite number -> String(v), number -> toFixed(4), iba -> String(v). Kaya same format yung TOP print sa dati.
  function fmtNum(v){ if(v === null || v === undefined) return "(wala)"; if(typeof v === "number" && !isFinite(v)) return String(v); if(typeof v === "number") return v.toFixed(4); return String(v); }
  // FIX renderHuntResult + helpers, dito mismo sa AutoRun.js — self-contained, katulad ng fmtNum. Walang renderHuntResult na naka-define sa AutoRun.js, at wala rin sya sa ibang naka-load na JS (nasa NewbuilderUI.js lang sya, hindi naka-load) — kaya nag-crash yung runAuto sa dulo, bago mag-render ng HUNT box / Right box at bago ma-enable yung COPY buttons. Kinopya verbatim mula sa current TOP-1 version (NewbuilderUI.js), display lang, walang binago sa logic — HUNT box = TOP 1 block, Right box = 2-line TOP 1, lastHuntText = full HUNT report. GUARD lang yung nadagdag (typeof checks) para hindi mag-crash kung may helper na hindi naka-load.
  function top1Metrics(cb){
    // REPORT — TOP 1 LANG, 5 METRICS LANG. Display lang. Lahat ng values, galing sa existing compute (Hunt.js / perPeriod), walang bagong logic, walang imbento.
    // 1. Quality % = (BUILD passCount + VALIDATE passCount + ROBUSTNESS passCount) / 15 x 100. Pag RUIN = YES, 0% agad.
    var bPC = passCountOf(cb, "BUILD");
    var vPC = passCountOf(cb, "VALIDATE");
    var rPC = passCountOf(cb, "ROBUSTNESS");
    var totalPC = bPC + vPC + rPC;
    var ruin = false;
    if(cb && (cb.ruin === true || cb.RUIN === true)) ruin = true;
    if(cb && cb.perPeriod){ var _rp = ["BUILD", "VALIDATE", "ROBUSTNESS"]; for(var _ri = 0; _ri < _rp.length; _ri++){ var _pp = cb.perPeriod[_rp[_ri]]; if(_pp && _pp.ruin === true) ruin = true; } }
    var quality = ruin ? 0 : Math.round((totalPC / 15) * 100);
    var monthsInfo = (typeof totalMonthsInfo === "function") ? totalMonthsInfo() : null; // GUARD: totalMonthsInfo, baka hindi naka-load — fallback 59 months pa rin (dating fallback).
    var months = (monthsInfo && monthsInfo.months) ? monthsInfo.months : 59;
    // 2. Monthly Income (less lahat) = Net PnL (less fees) / 59.0 months. Net PnL = FULL / overall lang (cb.pnlPesos / cb.netPesos, yung overall galing Hunt.js). HUWAG i-sum yung BUILD+VALIDATE+ROBUSTNESS perPeriod netPesos — double-count, may overlap yung periods. FIX1: tinanggal yung sum.
    var netPnl = null;
    if(cb && typeof cb.pnlPesos === "number" && isFinite(cb.pnlPesos)) netPnl = cb.pnlPesos;
    else if(cb && typeof cb.netPesos === "number" && isFinite(cb.netPesos)) netPnl = cb.netPesos;
    var monthlyIncome = (netPnl !== null && months > 0) ? (netPnl / months) : null;
    // 3. Monthly Trade = Total Trades / 59.0 months. Total Trades = overall (cb.Trades, fallback sum perPeriod).
    var totalTrades = null;
    if(cb && typeof cb.Trades === "number" && isFinite(cb.Trades)) totalTrades = cb.Trades;
    else if(cb && cb.perPeriod){ var tSum = 0, tOk = true; var _tp = ["BUILD", "VALIDATE", "ROBUSTNESS"]; for(var _ti = 0; _ti < _tp.length; _ti++){ var _pp3 = cb.perPeriod[_tp[_ti]]; if(_pp3 && typeof _pp3.Trades === "number" && isFinite(_pp3.Trades)){ tSum += _pp3.Trades; } else { tOk = false; break; } } if(tOk) totalTrades = tSum; }
    var monthlyTrade = (totalTrades !== null && months > 0) ? (totalTrades / months) : null;
    // 4. WR = Wins / Trades x 100 (overall). Fallback: cb.winRate, tapos BUILD winRate.
    var wins = null;
    if(cb && typeof cb.Wins === "number" && isFinite(cb.Wins)) wins = cb.Wins;
    else if(cb && cb.perPeriod){ var wSum = 0, wOk = true; var _wp = ["BUILD", "VALIDATE", "ROBUSTNESS"]; for(var _wi = 0; _wi < _wp.length; _wi++){ var _pp4 = cb.perPeriod[_wp[_wi]]; if(_pp4 && typeof _pp4.Wins === "number" && isFinite(_pp4.Wins)){ wSum += _pp4.Wins; } else { wOk = false; break; } } if(wOk) wins = wSum; }
    var wr = null;
    if(wins !== null && totalTrades !== null && totalTrades > 0) wr = (wins / totalTrades) * 100;
    else if(cb && typeof cb.winRate === "number" && isFinite(cb.winRate)) wr = cb.winRate;
    else if(cb && cb.perPeriod && cb.perPeriod.BUILD && typeof cb.perPeriod.BUILD.winRate === "number" && isFinite(cb.perPeriod.BUILD.winRate)) wr = cb.perPeriod.BUILD.winRate;
    // 5. Loose Strike = Longest Loose Strike galing sa existing compute (Hunt.js: cb.longestLooseStrike, overall). Hindi binago. Fallback: longestLosing, perPeriod.BUILD.longestLooseStrike, parse reportLine.
    var loose = null;
    if(cb && typeof cb.longestLooseStrike === "number" && isFinite(cb.longestLooseStrike)) loose = cb.longestLooseStrike;
    else if(cb && typeof cb.longestLosing === "number" && isFinite(cb.longestLosing)) loose = cb.longestLosing;
    else if(cb && cb.perPeriod && cb.perPeriod.BUILD && typeof cb.perPeriod.BUILD.longestLooseStrike === "number" && isFinite(cb.perPeriod.BUILD.longestLooseStrike)) loose = cb.perPeriod.BUILD.longestLooseStrike;
    else if(cb && typeof cb.reportLine === "string"){ var _lm = cb.reportLine.match(/Longest Loose Strike:\s*(\d+)/); if(_lm) loose = parseInt(_lm[1], 10); }
    return { bPC: bPC, vPC: vPC, rPC: rPC, totalPC: totalPC, ruin: ruin, quality: quality, netPnl: netPnl, monthlyIncome: monthlyIncome, totalTrades: totalTrades, monthlyTrade: monthlyTrade, wr: wr, loose: loose, months: months };
  }
  function fmtMoney(v){ if(v === null || v === undefined || typeof v !== "number" || !isFinite(v)) return "(wala)"; var s = v.toFixed(2); return s.replace(/\B(?=(\d{3})+(?!\d))/g, ","); } // Display lang: pesos, 2 decimals + thousands separator.
  function top1ReportLines(cb){
    // REPORT — TOP 1 LANG, 5 METRICS LANG. Display lang. Lines 1-2 = 2-line summary sa taas (header + one-liner). Blank. Lines 4-8 = 5 metric lines. Header, 1 beses lang (summary line 1 = detail header).
    var m = top1Metrics(cb);
    var trailStr = (cb.trail === null || cb.trail === undefined) ? "null" : String(cb.trail);
    var header = "TOP 1 — SL " + cb.sl + " / TP " + cb.tp + " / Trail " + trailStr;
    var miStr = (m.monthlyIncome !== null) ? ((m.monthlyIncome > 0 ? "+" : "") + fmtMoney(m.monthlyIncome) + " / mo (less lahat)") : "(wala)";
    var mtStr = (m.monthlyTrade !== null) ? (m.monthlyTrade.toFixed(1) + " / mo") : "(wala)";
    var wrStr = (m.wr !== null) ? (Math.round(m.wr) + "%") : "(wala)";
    var looseStr = (m.loose !== null) ? String(m.loose) : "(wala)";
    var oneLiner = "TOP 1: Quality " + m.quality + "% (" + m.totalPC + "/15) | Monthly Income " + miStr + " | Monthly Trade " + mtStr + " | WR " + wrStr + " | Loose Strike " + looseStr;
    var L = [];
    L.push(header);
    L.push(oneLiner);
    L.push("");
    L.push("Quality %: " + m.quality + "% (" + m.totalPC + "/15) | BUILD " + m.bPC + "/5 | VALIDATE " + m.vPC + "/5 | ROBUSTNESS " + m.rPC + "/5 | RUIN: " + (m.ruin ? "YES" : "NO"));
    L.push("Monthly Income (less lahat): " + ((m.monthlyIncome !== null) ? ((m.monthlyIncome > 0 ? "+" : "") + fmtMoney(m.monthlyIncome) + " / month") : "(wala)"));
    L.push("Monthly Trade: " + ((m.monthlyTrade !== null) ? (m.monthlyTrade.toFixed(1) + " / month") : "(wala)"));
    L.push("WR: " + wrStr);
    L.push("Loose Strike: " + looseStr);
    return L;
  }
  function renderHuntResult(r){
    if(typeof updateDeterminismHash === "function") updateDeterminismHash(); // GUARD: baka hindi naka-load — lastDetHash, naka-set na galing PRE.
    var detStr = lastDetHash ? lastDetHash : ("FAIL — " + (lastDetError || "walang hash"));
    var combos = r.combos || [];
    var lines = [];
    lines.push("HUNT: " + (r.pass ? "PASS" : "FAIL"));
    lines.push("Determinism hash: " + detStr);
    lines.push("Combos: " + (r.combo_count !== undefined ? r.combo_count : combos.length) + ", Coins: " + HUNT_COINS.join(", "));
    lines.push("Candles: " + (r.candles !== undefined ? r.candles : (lastCandles ? lastCandles.length : 0)) + ", Candles M30: " + (r.candles_m30 !== undefined ? r.candles_m30 : "(wala)"));
    window.DJTECH_DB_M30 = r.candles_m30; // 1-LINE EXPOSE (M30): yung M30, galing mismo sa HUNT result — Db.js, ito yung babasahin. Hindi nito ginalaw yung HUNT compute / COPY / kahit ano. Pag undefined, hindi numeric — Db.js, i-ignore, keep-last pa rin.
    lines.push("Errors: " + JSON.stringify(r.errors || []));
    function perStr(cb, pkey){
      var pp = cb.perPeriod ? cb.perPeriod[pkey] : null;
      if(!pp) return pkey + " (wala)";
      var net = 0;
      for(var qi = 0; qi < HUNT_COINS.length; qi++){ var m = pp[HUNT_COINS[qi]]; if(!m) continue; net += (m.NetR || 0); }
      return pkey + " NetR " + fmtNum(net) + " / passCount " + (pp.passCount !== undefined ? pp.passCount : "?") + "/5";
    }
    // V8 BUG FIX 4: DISPLAY LANG — per-combo, BUILD reportLine lang (perPeriod.BUILD.reportLine: BUILD R-line + BUILD equity line). HINDI cb.reportLine — overall/FULL equity yun, kaya iba yung End Fund sa AUTO RUN (BUILD). IISANG BUILD compute: HUNT at AUTO RUN, buildEndFundOf lang.
    for(var ci = 0; ci < combos.length; ci++){
      var cb = combos[ci];
      var bPP = cb && cb.perPeriod ? cb.perPeriod.BUILD : null;
      var bRL = bPP && typeof bPP.reportLine === "string" && bPP.reportLine ? bPP.reportLine : null;
      if(bRL){
        lines.push(bRL);
        // Months/buckets block lang (mula "Months:" pataas) — walang End Fund dito, kaya hindi nakaka-conflict sa BUILD compute. Pinapanatili yung buckets/months display.
        if(cb && typeof cb.reportLine === "string" && cb.reportLine){
          var mi = cb.reportLine.indexOf("Months:");
          if(mi >= 0){ lines.push(cb.reportLine.slice(mi)); }
        }
      } else {
        var trailStr = (cb.trail === null || cb.trail === undefined) ? "null" : String(cb.trail);
        lines.push("COMBO " + (ci + 1) + " | SL " + cb.sl + " | TP " + cb.tp + " | Trail " + trailStr + " | BUILD End Fund: " + fmtNum(buildEndFundOf(cb)) + " | " + perStr(cb, "BUILD") + " | " + perStr(cb, "VALIDATE") + " | " + perStr(cb, "ROBUSTNESS") + " | " + perStr(cb, "FINAL") + " | BUILD TOTAL Trades " + (cb.Trades !== undefined ? cb.Trades : "?") + " / NetR " + fmtNum(cb.NetR) + " / PF " + fmtNum(cb.PF) + " / MaxDD " + fmtNum(cb.MaxDD) + " | " + (cb.pass ? "PASS" : "FAIL"));
      }
    }
    // V8 BUG FIX 4: TOP 10 — LAGING compute dito mula combos, sort by BUILD End Fund (buildEndFundOf = perPeriod.BUILD.equityEnd). HINDI r.top10[] — yun, naka-sort by OVERALL equityEnd (cb.equityEnd), kaya iba yung HUNT TOP 1 sa AUTO RUN C1. IISANG BUILD compute.
    var top10List = combos.filter(function(c){ return (c.Trades || 0) >= 50; }).slice().sort(function(x, y){ var ex = buildEndFundOf(x), ey = buildEndFundOf(y); return (ey === null ? 0 : ey) - (ex === null ? 0 : ex); }).slice(0, 10);
    if(top10List.length){
      lines.push("");
      lines.push("TOP 10 by BUILD End Fund:");
      for(var ti = 0; ti < top10List.length; ti++){
        var top = top10List[ti];
        var tBPP = top && top.perPeriod ? top.perPeriod.BUILD : null;
        var tBRL = tBPP && typeof tBPP.reportLine === "string" && tBPP.reportLine ? tBPP.reportLine : null;
        if(tBRL){
          lines.push("TOP " + (ti + 1) + " | " + tBRL);
        } else if(top){
          var tTrail = (top.trail === null || top.trail === undefined) ? "null" : String(top.trail);
          lines.push("TOP " + (ti + 1) + " | SL " + top.sl + " / TP " + top.tp + " / Trail " + tTrail + " | BUILD End Fund: " + fmtNum(buildEndFundOf(top)) + " | " + (top.pass ? "PASS" : "FAIL"));
        }
      }
    }
    var passing = [];
    for(var bi = 0; bi < combos.length; bi++){ if(combos[bi].pass) passing.push(combos[bi]); }
    passing.sort(function(a, b){ return (b.NetR || 0) - (a.NetR || 0); });
    if(passing.length){
      var best = passing[0];
      var bTrail = (best.trail === null || best.trail === undefined) ? "null" : String(best.trail);
      lines.push("BEST COMBO: SL " + best.sl + " / TP " + best.tp + " / Trail " + bTrail + " — Trades " + best.Trades + " / NetR " + fmtNum(best.NetR) + " / PF " + fmtNum(best.PF) + " / MaxDD " + fmtNum(best.MaxDD));
      lines.push("CLOSEST COMBO: Best na rin (may passing combo), hindi na inulit.");
    } else {
      lines.push("BEST COMBO: WALA");
      if(r.closestCombo){
        var cc = r.closestCombo;
        var ccTrail = (cc.trail === null || cc.trail === undefined) ? "null" : String(cc.trail);
        var cpt = 0;
        if(cc.perPeriod){ var keys = ["BUILD", "VALIDATE", "ROBUSTNESS"]; for(var ki = 0; ki < keys.length; ki++){ var pp2 = cc.perPeriod[keys[ki]]; if(pp2 && pp2.passCount !== undefined) cpt += pp2.passCount; } }
        lines.push("CLOSEST COMBO: SL " + cc.sl + " / TP " + cc.tp + " / Trail " + ccTrail + " — coinPassTotal " + cpt + " / 15 — NetR " + fmtNum(cc.NetR) + " / PF " + fmtNum(cc.PF) + " / MaxDD " + fmtNum(cc.MaxDD));
      } else if(combos.length){
        var cc2 = combos[0];
        for(var cci = 1; cci < combos.length; cci++){ if((combos[cci].NetR || 0) > (cc2.NetR || 0)) cc2 = combos[cci]; }
        var cc2Trail = (cc2.trail === null || cc2.trail === undefined) ? "null" : String(cc2.trail);
        var cpt2 = 0;
        if(cc2.perPeriod){ var keys2 = ["BUILD", "VALIDATE", "ROBUSTNESS"]; for(var ki2 = 0; ki2 < keys2.length; ki2++){ var pp2b = cc2.perPeriod[keys2[ki2]]; if(pp2b && pp2b.passCount !== undefined) cpt2 += pp2b.passCount; } }
        var cc2Idx = combos.indexOf(cc2) + 1;
        lines.push("CLOSEST COMBO: SL " + cc2.sl + " / TP " + cc2.tp + " / Trail " + cc2Trail + " — coinPassTotal " + cpt2 + " / 15 — NetR " + fmtNum(cc2.NetR) + " / PF " + fmtNum(cc2.PF) + " / MaxDD " + fmtNum(cc2.MaxDD) + " (COMBO " + cc2Idx + ", computed dito — walang closestCombo galing kay Hunt)");
      } else {
        lines.push("CLOSEST COMBO: WALA");
      }
    }
    lines.push("PASSING: " + passing.length + " / " + combos.length);
    if(passing.length){ setHunt("pass", "HUNT: PASS — may " + passing.length + " passing combo(s)"); }
    else { setHunt("fail", "HUNT: FAIL — walang passing combo (pero " + combos.length + " combos na-render)"); }
    lastHuntText = lines.join("\n"); // REPORT TOP 1: full HUNT report, naka-store pa rin pang-COPY lang (COPY HUNT REPORT, ito yung kinokopya). Hindi na pinapakita sa HUNT box.
    // REPORT — TOP 1 LANG, 5 METRICS LANG. Display lang. HUNT box, TOP 1 block lang (2-line summary sa taas + 5 metric lines). Yung iba (End Fund, Gross, Fees, PF, MaxDD, Total months, mahabang report), TAGO NA.
    if(typeof huntBox !== "undefined" && huntBox){ if(top10List.length && top10List[0]){ huntBox.textContent = top1ReportLines(top10List[0]).join("\n"); } else { huntBox.textContent = lines.join("\n"); } } // GUARD: huntBox — Walang TOP 1 (walang combo na Trades >= 50) — full report pa rin, para may makita.
    // 1BOX-FIX2: kanan, 2-line lang TALAGA: header + one-liner lang. Tinanggal yung "TOP 1 SUMMARY" line, blank line, at "Full report..." note. Full report, sa lastHuntText pa rin pang-COPY.
    if(typeof rightReportBox !== "undefined" && rightReportBox){ // GUARD
      var rLines = [];
      if(top10List.length && top10List[0]){ var top1Sum = top1ReportLines(top10List[0]); rLines.push(top1Sum[0]); rLines.push(top1Sum[1]); }
      else { rLines.push("TOP 1 — (wala)"); rLines.push("(walang TOP 1 — walang combo na Trades >= 50)"); }
      rightReportBox.textContent = rLines.join("\n");
    }
    if(typeof huntDoneResolver !== "undefined" && huntDoneResolver){ var _res = huntDoneResolver; huntDoneResolver = null; _res(true); } // GUARD
    if(typeof btnCopyHunt !== "undefined" && btnCopyHunt && combos.length){ btnCopyHunt.disabled = false; } if(typeof btnCopyHuntTop !== "undefined" && btnCopyHuntTop && combos.length){ btnCopyHuntTop.disabled = false; } // GUARD
  }
  function cloneStrategy(s){ return JSON.parse(JSON.stringify(s)); }
  // V8 BUG FIX 2: deep-clone na nagpe-preserve ng functions. JSON clone, tinatanggal yung functions (signal.getSession / signal.sig) — kaya hindi pwedeng gamitin sa signal/system.
  function deepCloneKeepFn(v){
    if(Array.isArray(v)) return v.map(deepCloneKeepFn);
    if(v && typeof v === "object"){
      var out = {};
      for(var k in v){ if(Object.prototype.hasOwnProperty.call(v, k)) out[k] = deepCloneKeepFn(v[k]); }
      return out;
    }
    return v; // primitives + functions, by reference
  }
  // V8 BUG FIX — BASE Strategy14 grid. HUNT laging BASE grid lang. Hindi kailanman LAST TESTED GRID / MIX grid. Hindi kailanman merge ng 2 grids.
  var BASE_GRID = { sl: [4.5, 4.5, 4.5], tp: [6.25, 6.5, 6.75], trail: [1.5, 1.55, 1.6] };
  // Dedupe grid arrays: unique values lang, order preserved. SL [4.5,4.5,4.5] -> [4.5]. 1 combo = 1 beses lang.
  function dedupeGrid(g){
    function uq(a){ if(!Array.isArray(a)) return []; var out = [], seen = {}; for(var i = 0; i < a.length; i++){ var k = String(a[i]); if(seen[k]) continue; seen[k] = true; out.push(a[i]); } return out; }
    g = g || {};
    return { sl: uq(g.sl), tp: uq(g.tp), trail: uq(g.trail) };
  }
  // Dedupe combos: 1 combo (sl,tp,trail) = 1 beses lang, first occurrence lang.
  function dedupeCombos(list){
    var out = [], seen = {};
    for(var i = 0; i < list.length; i++){
      var cb = list[i]; if(!cb) continue;
      var k = cb.sl + "|" + cb.tp + "|" + String(cb.trail);
      if(seen[k]) continue; seen[k] = true; out.push(cb);
    }
    return out;
  }
  // HUNT strategy: clone ng strategy, pero grid = BASE_GRID (deduped) lang. Hindi lastStrategy.grid, hindi lastTestedGrid, hindi MIX grid.
  function huntStrategy(s){
    var ns = cloneStrategy(s || {});
    if(!ns || typeof ns !== "object") ns = {};
    ns.grid = dedupeGrid(BASE_GRID);
    log("HUNT source = BASE_GRID"); // V8 BUG FIX 3: kada BASE_GRID HUNT lang to — manual HUNT at AUTO RUN Round 1 lang yung dumadaan sa huntStrategy. MIX rounds, hindi.
    return ns;
  }
  function gridKey(g){ return JSON.stringify([g.sl, g.tp, g.trail]); }
  function topKey(t){ return t ? (t.sl + "|" + t.tp + "|" + String(t.trail)) : "(wala)"; }
  function comboKey(sl, tp, trail){ return sl + "|" + tp + "|" + String(trail); }
  function round2(v){ return Math.round(v * 100) / 100; }
  function periodPassOf(cb, period){ return !!(cb && cb.perPeriod && cb.perPeriod[period] && cb.perPeriod[period].periodPass === true); }
  function passCountOf(cb, period){ var pp = cb && cb.perPeriod ? cb.perPeriod[period] : null; return pp && isNumB(pp.passCount) ? pp.passCount : 0; }
  // BUG 1 FIX: EXACT field lang — perPeriod.BUILD.equityEnd. Ito yung SAME eq na pinapakita ng HUNT sa BUILD reportLine ("End Fund: " + eq, Hunt.js equity loop).
  // WALANG fallback sa cb.equityEnd (overall, pagkatapos ng FINAL) — yun yung nagpa-mismatch: NetR tugma (BUILD-only) pero End Fund overall.
  // Pag walang perPeriod.BUILD.equityEnd -> null -> buildMetrics() complete=false -> DATA INCOMPLETE.
  function buildEndFundOf(cb){ var pp = cb && cb.perPeriod ? cb.perPeriod.BUILD : null; if(pp && isNumB(pp.equityEnd)) return pp.equityEnd; return null; }
  function buildMaxDDOf(cb){ var pp = cb && cb.perPeriod ? cb.perPeriod.BUILD : null; if(pp && isNumB(pp.maxDDPesos)) return pp.maxDDPesos; if(pp && isNumB(pp.MaxDD)) return pp.MaxDD; return 0; }
  function medianOf(arr){ var a = arr.slice().sort(function(x, y){ return x - y; }); var m = Math.floor(a.length / 2); if(a.length % 2) return a[m]; return (a[m - 1] + a[m]) / 2; }
  // SCREENING ONLY — bawal sa MIX loop. FINAL PASS = BUILD + VALIDATE + ROBUSTNESS + !ruin. Hunt.js: cb.pass = cb.pass && !ruin.
  function screenFinalPass(cb){
    var b = periodPassOf(cb, "BUILD");
    var v = periodPassOf(cb, "VALIDATE");
    var r = periodPassOf(cb, "ROBUSTNESS");
    var ruin = false;
    if(cb && (cb.ruin === true || cb.RUIN === true)) ruin = true;
    if(cb && cb.perPeriod){
      var _rp = ["BUILD", "VALIDATE", "ROBUSTNESS"];
      for(var _ri = 0; _ri < _rp.length; _ri++){
        var _pp = cb.perPeriod[_rp[_ri]];
        if(_pp && _pp.ruin === true) ruin = true;
      }
    }
    return { buildPass: b, validatePass: v, robustnessPass: r, ruin: ruin, finalPass: (b === true && v === true && r === true && !ruin) };
  }
  // BUILD-ONLY metrics. Bawal dito VALIDATE / ROBUSTNESS / FINAL. Pag walang per-coin BUILD NetR -> complete=false (DATA INCOMPLETE).
  function buildMetrics(cb){
    var pp = cb && cb.perPeriod ? cb.perPeriod.BUILD : null;
    if(!pp) return { complete: false };
    var nets = [];
    for(var i = 0; i < HUNT_COINS.length; i++){
      var s = pp[HUNT_COINS[i]];
      if(!s || !isNumB(s.NetR)) return { complete: false };
      nets.push(s.NetR);
    }
    var prof = 0; for(var j = 0; j < nets.length; j++){ if(nets[j] > 0) prof++; }
    // BUG 1 FIX: pag walang perPeriod.BUILD.equityEnd, DATA INCOMPLETE — hindi gagamitin yung overall equityEnd.
    var bef = buildEndFundOf(cb);
    if(bef === null) return { complete: false };
    return { complete: true, key: comboKey(cb.sl, cb.tp, cb.trail), buildPass: pp.periodPass === true, buildNetR: isNumB(pp.NetR) ? pp.NetR : 0, buildEndFund: bef, buildMaxDD: buildMaxDDOf(cb), passCount: isNumB(pp.passCount) ? pp.passCount : 0, profitableCoins: prof, medianNetR: medianOf(nets), worstNetR: Math.min.apply(null, nets) };
  }
  function gridCenterOf(strategy){
    // ERROR 2 FIX: tanggapin yung DEDUPED grid. BASE_GRID pag na-dedupe, sl length 1 lang — hindi 3. Kaya yung dating length-3 requirement, null lagi, baseCenter null lagi.
    // length 1 -> yun na yung center. length 3 -> gitna yung center. Walang bracket syntax dito para buo yung makita sa paste.
    var g = strategy && strategy.grid;
    if(!g || !Array.isArray(g.sl) || !Array.isArray(g.tp) || !Array.isArray(g.trail)) return null;
    function centerOf(a){ if(!a.length) return null; if(a.length === 1) return a.at(0); return a.at(Math.floor(a.length / 2)); }
    var cSl = centerOf(g.sl), cTp = centerOf(g.tp), cTr = centerOf(g.trail);
    if(cSl === null || cTp === null || cTr === null) return null;
    return { sl: cSl, tp: cTp, trail: cTr };
  }
  // STABILITY RANKING (bago): BUILD-only. Sort: passCount desc -> profitableCoins desc -> medianNetR desc -> worstNetR desc -> key asc. Walang VALIDATE/ROBUSTNESS/FINAL dito.
  function stabilityRank(combos){
    var ranked = [];
    for(var si2 = 0; si2 < combos.length; si2++){ var oneCb = combos.at(si2); // ERROR 1 FIX: ISA lang na combo — combos.at(si2), yung pang-si2 sa loop. HINDI buong combos array. Walang bracket syntax dito para buo yung makita sa paste. Pag buong array yung pinasa, buildMetrics walang perPeriod.BUILD, complete=false lagi, ranked empty lagi.
      var mm2 = buildMetrics(oneCb); if(mm2.complete) ranked.push({ cb: oneCb, m: mm2 }); }
    ranked.sort(function(a, b){
      if(a.m.passCount !== b.m.passCount) return b.m.passCount - a.m.passCount;
      if(a.m.profitableCoins !== b.m.profitableCoins) return b.m.profitableCoins - a.m.profitableCoins;
      if(a.m.medianNetR !== b.m.medianNetR) return b.m.medianNetR - a.m.medianNetR;
      if(a.m.worstNetR !== b.m.worstNetR) return b.m.worstNetR - a.m.worstNetR;
      return a.m.key < b.m.key ? -1 : 1;
    });
    return ranked;
  }
  // TOP 3 — tig-isa, hindi combined score. C1 = Profit #1 (BUILD End Fund), C2 = Stability #1 (passCount -> profitable -> median -> worst), C3 = Lowest BUILD MaxDD #1. Pag pare-pareho, dedupe.
  function isBetterStability(a, b){
    if(a.passCount !== b.passCount) return a.passCount > b.passCount;
    if(a.profitableCoins !== b.profitableCoins) return a.profitableCoins > b.profitableCoins;
    if(a.medianNetR !== b.medianNetR) return a.medianNetR > b.medianNetR;
    if(a.worstNetR !== b.worstNetR) return a.worstNetR > b.worstNetR;
    return a.key < b.key;
  }
  function top3Centers(combos){
    var c1 = null, c2 = null, c3 = null;
    for(var i = 0; i < combos.length; i++){
      var cb = combos[i];
      var m = buildMetrics(cb);
      if(!m.complete) continue;
      if(!c1 || m.buildEndFund > buildMetrics(c1).buildEndFund || (m.buildEndFund === buildMetrics(c1).buildEndFund && m.key < buildMetrics(c1).key)) c1 = cb;
      if(!c2 || isBetterStability(m, buildMetrics(c2))) c2 = cb;
      if(!c3 || m.buildMaxDD < buildMetrics(c3).buildMaxDD || (m.buildMaxDD === buildMetrics(c3).buildMaxDD && m.key < buildMetrics(c3).key)) c3 = cb;
    }
    var out = [], seen = {};
    var picks = [{ cb: c1, kind: "C1 Profit" }, { cb: c2, kind: "C2 Stability" }, { cb: c3, kind: "C3 Lowest MaxDD" }];
    for(var j = 0; j < picks.length; j++){
      if(!picks[j].cb) continue;
      var k = comboKey(picks[j].cb.sl, picks[j].cb.tp, picks[j].cb.trail);
      if(seen[k]) continue; // dedupe — pag pare-pareho sila, isang beses lang.
      seen[k] = true;
      out.push({ cb: picks[j].cb, m: buildMetrics(picks[j].cb), kind: picks[j].kind });
    }
    return out;
  }
  // Neighborhood Check — existing 3x3 MIX grid lang. Sentro na BUILD NetR > 0 pero < 1/3 ng katabi ang BUILD PASS -> ISOLATED. Hindi pwedeng maging MIX center. Mananatili sa report.
  function neighborhoodCheck(gridResults){
    var iso = {};
    for(var gi = 0; gi < gridResults.length; gi++){
      var gr = gridResults[gi];
      if(!gr.center) continue;
      var cKey = comboKey(gr.center.sl, gr.center.tp, gr.center.trail);
      var centerCb = null, neighbors = [];
      for(var ci = 0; ci < gr.combos.length; ci++){
        var cb = gr.combos[ci];
        if(comboKey(cb.sl, cb.tp, cb.trail) === cKey) centerCb = cb; else neighbors.push(cb);
      }
      if(!centerCb || !neighbors.length) continue;
      var cM = buildMetrics(centerCb);
      if(!cM.complete || !(cM.buildNetR > 0)) continue;
      var nPass = 0;
      for(var ni = 0; ni < neighbors.length; ni++){ var nM = buildMetrics(neighbors[ni]); if(nM.complete && nM.buildPass) nPass++; }
      if(nPass / neighbors.length < 1 / 3){ iso[cKey] = { center: gr.center, neighborsTotal: neighbors.length, neighborsPass: nPass }; }
    }
    return iso;
  }
  // BUILD-ONLY display. Walang VALIDATE / ROBUSTNESS / FINAL dito.
  function fmtTop(t, label){
    if(!t) return label + ": (wala)";
    var m = buildMetrics(t);
    if(!m.complete) return label + ": SL " + t.sl + " / TP " + t.tp + " / Trail " + String(t.trail) + " | DATA INCOMPLETE";
    return label + ": SL " + t.sl + " / TP " + t.tp + " / Trail " + String(t.trail) + " | BUILD End Fund: " + fmtNum(m.buildEndFund) + " | BUILD " + m.passCount + "/5 " + (m.buildPass ? "PASS" : "FAIL") + " | BUILD NetR: " + fmtNum(m.buildNetR) + " | BUILD MaxDD: " + fmtNum(m.buildMaxDD) + " | Stability: passCount " + m.passCount + " / profitable " + m.profitableCoins + "/5 / median " + fmtNum(m.medianNetR) + " / worst " + fmtNum(m.worstNetR);
  }
  function perCoinLine(cb, period){
    var pp = cb && cb.perPeriod ? cb.perPeriod[period] : null;
    if(!pp) return period + ": (wala)";
    var parts = [];
    for(var i = 0; i < HUNT_COINS.length; i++){ var c = HUNT_COINS[i]; var s = pp[c]; parts.push(c + " " + (s && s.coinPass === true ? "PASS" : "FAIL")); }
    return period + " passCount " + (isNumB(pp.passCount) ? pp.passCount : "?") + "/5 (" + (pp.periodPass === true ? "PASS" : "FAIL") + ") | per-coin: " + parts.join(", ");
  }
  function buildMixGrid(top1, lockedSL){
    var tpC = top1.tp, trC = top1.trail;
    var tp0 = round2(tpC - 0.25); if(tp0 <= 0) tp0 = 0.25;
    var tp = [tp0, round2(tpC), round2(tpC + 0.25)];
    var trail;
    if(trC === null || trC === undefined){ trail = [null, null, null]; }
    else { var tr0 = round2(trC - 0.05); if(tr0 < 0.05) tr0 = 0.05; trail = [tr0, round2(trC), round2(trC + 0.05)]; }
    return { sl: [lockedSL, lockedSL, lockedSL], tp: tp, trail: trail };
  }
  function mixQACheck(newStrat, baseStrat){
    var errs = [];
    var g = newStrat.grid || {};
    if(!Array.isArray(g.sl) || g.sl.length !== 3) errs.push("grid.sl hindi array ng 3");
    if(!Array.isArray(g.tp) || g.tp.length !== 3) errs.push("grid.tp hindi array ng 3");
    if(!Array.isArray(g.trail) || g.trail.length !== 3) errs.push("grid.trail hindi array ng 3");
    function chkArr(a, name, min){
      if(!Array.isArray(a)) return;
      for(var i = 0; i < a.length; i++){
        if(a[i] === null && name === "trail") continue;
        if(!isNumB(a[i]) || a[i] < min) errs.push(name + "[" + i + "] invalid: " + String(a[i]));
      }
    }
    chkArr(g.sl, "sl", 0.01); chkArr(g.tp, "tp", 0.01); chkArr(g.trail, "trail", 0);
    if(newStrat.timeframe !== baseStrat.timeframe) errs.push("timeframe nagbago");
    if(newStrat.signal !== baseStrat.signal) errs.push("signal nagbago");
    if(newStrat.lookback !== baseStrat.lookback) errs.push("lookback nagbago");
    if(newStrat.trend !== baseStrat.trend) errs.push("trend nagbago");
    if(newStrat.session !== baseStrat.session) errs.push("session nagbago");
    if(JSON.stringify(newStrat.coins || []) !== JSON.stringify(baseStrat.coins || [])) errs.push("coins nagbago");
    return { pass: errs.length === 0, errors: errs };
  }
  function runHuntDirect(strategy){
    var hunt = getHunt();
    if(!hunt || typeof hunt.runHunt !== "function"){ log("AUTO RUN LOOP — DJTECH_HUNT.runHunt hindi nakita."); return null; }
    // PAMPABILIS: HUNT RESULT CACHE — key = strategy (grid + session + lookback + trend + lahat) + candles (candleCacheId) + determinism hash + config. Deterministic yung HUNT: same inputs = same result (same combos 9, same TOP 1, same End Fund, same hash). Pag HIT, hindi na tatawagin si Hunt.js — kaya 0 M30 conversion (43,080) + 0 BUILD compute (9 combos). Pag MISS, compute + i-cache.
    // M30 NOTE: yung M30 conversion mismo, nasa loob ng Hunt.js (hindi sa Newbuilder.js). Hindi ko ginalaw Hunt.js (1 file lang). Ang ni-cache ko, yung BUONG HUNT result — kaya pag same grid ulit, hindi na magco-convert ng M30 ulit AT hindi na magco-compute ng BUILD ulit. Sa UNANG compute ng isang grid (CACHE MISS), Hunt.js pa rin yung nagco-convert ng M30. Para ma-cache yung M30 sa loob ng Hunt.js (1x lang kada HUNT call, reuse sa 9 combos), kailangan galawin Hunt.js — hiwalay na task yun.
    var hKey = "";
    try{ hKey = JSON.stringify(strategy || {}) + "|candleCacheId=" + candleCacheId + "|detHash=" + (lastDetHash || "") + "|config=" + JSON.stringify(lastConfig || {}); }catch(e){ hKey = ""; }
    if(hKey && huntResultCache[hKey]){
      log("CACHE HIT — HUNT result (grid " + JSON.stringify((strategy && strategy.grid) || {}) + "). Hindi na nag-HUNT ulit. M30 + BUILD, ni-reuse. Same result, same End Fund.");
      var cachedOut = deepCloneKeepFn(huntResultCache[hKey]); // Exact copy (pinapanatili Infinity/NaN, hindi tulad ng JSON) — hindi yung cached object mismo, para hindi ma-pollute yung cache.
      if(cachedOut && Array.isArray(cachedOut.combos)) cachedOut.combos = dedupeCombos(cachedOut.combos);
      return cachedOut;
    }
    try{
      // HUNT GRID SOURCE: yung strategy na ipinapasa dito, clone lang. Yung naka-store na lastStrategy (Strategy.json grid, galing PRE), hindi kailanman pinapasa by reference, hindi kailanman minu-mutate.
      // V8 BUG FIX 2: IISANG HUNT PATH — manual HUNT at AUTO RUN Round 1, dito pareho dumadaan. Lahat ng input, deep-clone — hindi pwedeng ma-mutate ni Hunt yung shared state (lastCandles, lastConfig, lastPreResult, window.DJTECH_SIGNAL / SYSTEM), kaya order-independent: HUNT muna o AUTO RUN muna, same result.
      var hr = hunt.runHunt({ candles: deepCloneKeepFn(lastCandles), strategy: deepCloneKeepFn(strategy), signal: deepCloneKeepFn(window.DJTECH_SIGNAL), system: deepCloneKeepFn(window.DJTECH_SYSTEM), config: deepCloneKeepFn(lastConfig), coins: HUNT_COINS.slice(), pre: deepCloneKeepFn(lastPreResult) });
      if(hr && Array.isArray(hr.combos)) hr.combos = dedupeCombos(hr.combos); // V8 BUG FIX: 1 combo = 1 beses lang.
      if(hKey && hr && typeof hr === "object"){
        var cacheKeys = Object.keys(huntResultCache);
        if(cacheKeys.length >= 50){ huntResultCache = {}; log("HUNT RESULT CACHE, puno (50 entries), ni-clear. Susunod na same grid, CACHE MISS ulit (compute ulit, tama pa rin)."); } // Safety valve — hindi lumobo yung memory.
        huntResultCache[hKey] = deepCloneKeepFn(hr); // Pristine copy sa cache — hindi yung object na ibabalik sa caller, para hindi ma-pollute.
        log("CACHE MISS — HUNT result (grid " + JSON.stringify((strategy && strategy.grid) || {}) + "). Nag-compute, ni-cache para sa susunod na same grid.");
      }
      return hr;
    }catch(e){ log("AUTO RUN LOOP — HUNT error: " + (e && e.message ? e.message : e)); return null; }
  }
  function shortStopLabel(reason, status, dataIncomplete){
    // 1BOX FIX: stop reason, SHORT lang para sa 4-line summary (LOG box). Display lang — yung totoong stopReason, buo pa rin sa lastAutoText.
    if(dataIncomplete) return "DATA INCOMPLETE";
    var r = reason || "";
    if(r.indexOf("same na sa lumang grid") >= 0) return "same grid";
    if(r.indexOf("same na sa lumang TOP 1") >= 0) return "same TOP 1";
    if(r.indexOf("max 5 rounds") >= 0) return "max rounds";
    if(r.indexOf("FINAL PASS FOUND") >= 0) return "FINAL PASS FOUND";
    if(r.indexOf("walang FINAL PASS") >= 0) return "no FINAL PASS";
    if(r.indexOf("walang valid center") >= 0) return "no valid grid";
    if(r.indexOf("walang combos") >= 0) return "no combos";
    if(r.indexOf("walang TOP 3") >= 0) return "no TOP 3";
    if(r.indexOf("DATA INCOMPLETE") >= 0) return "DATA INCOMPLETE";
    if(r) return r;
    return "(wala)";
  }
  async function runAuto(){
    if(huntBusy){ return false; } // 1BOX-FIX2: busy log, tinanggal — LOG box, 4-line SUMMARY + 1 DONE lang.
    huntBusy = true;
    autoRunning = true; // 1BOX-FIX3: AUTO RUN yung may-ari ng ISANG STATUS LINE habang tumatakbo siya — setPre, hindi ni-overwrite.
    try{
      var runId = "AUTO-" + new Date().toISOString().replace(/[:.]/g, "-");
      // 1BOX-FIX2: START log, tinanggal — LOG box, 4-line SUMMARY + 1 DONE lang.
      setHunt("idle", "AUTO RUN TUMATAKBO... PRE → Round 1/5"); // 1BOX-FIX3: AUTO RUN TUMATAKBO... Round X/5 format.
      // 1BOX-FIX2: HUNT box, HINDI ni-overwrite ng AUTO RUN TUMATAKBO. TOP 1 lang lagi. Status, nasa status label lang.
      await new Promise(function(res){ setTimeout(res, 50); });
      // PRE 1 BESES LANG: pag PRE PASS na + may candles na sa memory, reuse. Pag hindi pa, runPre() 1 beses.
      if(!prePassed || !lastCandles || !lastCandles.length || !lastStrategy){
        var preOk = false;
        try{ preOk = await runPre(); }catch(e){ preOk = false; } // 1BOX-FIX2: PRE error log, tinanggal — LOG box, 4-line SUMMARY + 1 DONE lang.
        if(!preOk || !prePassed){
          setHunt("fail", "AUTO RUN TAPOS — PRE FAIL | rounds 0/5"); // 1BOX-FIX3: DONE format — TAPOS, hindi TUMATAKBO.
          // 1BOX-FIX2: HUNT box, HINDI ni-overwrite ng AUTO RUN PRE FAIL. TOP 1 lang lagi. PRE FAIL, nasa status label lang (walang log() dito).
          return false;
        }
      } // 1BOX-FIX2: PRE PASS reuse log, tinanggal — LOG box, 4-line SUMMARY + 1 DONE lang.
      var baseStrategy = huntStrategy(lastStrategy); // V8 BUG FIX: Round 1, BASE Strategy14 grid lang.
      var lockedSL = baseStrategy.grid.sl.at(0); // sl.at(0) — same value, walang bracket syntax para buo sa paste.
      var baseCenter = gridCenterOf(baseStrategy);
      var rounds = 0, stopReason = "", autoStatus = "RUNNING";
      var stoppedByUser = false; // HOOK: STOPPED BY USER — screening, hindi mag-o-overwrite (tingnan yung guard bago mag-sumLines).
      var prevTop1Key = null, sameStreak = 0;
      var shortlist = [], shortlistKeys = {};
      var dataIncomplete = false; // DATA INCOMPLETE = hiwalay na status. Hinto, ni-skip yung screening. Hindi NO FINAL PASS FOUND.
      var frozenCombos = {}; // key -> BUONG combo object (kasama perPeriod), deep-copy nung oras na ni-shortlist. Dito lang magbabasa yung SCREENING — hindi sa latest HUNT result.
      var roundLines = [];
      var round1Result = null; // 1BOX FIX: Round 1 HUNT result (BASE grid) — pang-render ng HUNT box = TOP 1 + lastHuntText (full HUNT report) pag AUTO RUN DONE. HINDI ni-overwrite ng AUTO RUN summary.
      var lastMerged = null, lastTestedGrid = null, lastTestedRound = 0, autoFinalStrategy = null;
      var roundCenters = null; // null = Round 1, gamitin yung base grid mismo.
      // 1BOX-FIX2: SEARCH PHASE log, tinanggal — LOG box, 4-line SUMMARY + 1 DONE lang.
      // ================= PHASE 1: SEARCH (BUILD lang) =================
      while(rounds < 5){
        rounds++;
        // HOOK — DJTECH_CONTROL: PAUSE / STOP / SLEEPMODE. 3 linya lang. Hindi ginalaw yung HUNT compute / Pass / grid / cache / Monthly Income / COPY / fetch. (Hook, pagkatapos ng rounds++ — kaya PAUSE sa Round 3/5 -> CONTINUE -> Round 4/5, hindi Round 1.)
        while(window.DJTECH_CONTROL && window.DJTECH_CONTROL.state && window.DJTECH_CONTROL.state.pause && !window.DJTECH_CONTROL.state.stop){ await new Promise(function(r){ setTimeout(r, 200); }); }
        if(window.DJTECH_CONTROL && window.DJTECH_CONTROL.state && window.DJTECH_CONTROL.state.stop){ autoStatus = "STOPPED BY USER"; stopReason = "STOPPED BY USER"; stoppedByUser = true; break; }
        if(window.DJTECH_CONTROL && window.DJTECH_CONTROL.state && window.DJTECH_CONTROL.state.sleep){ window.DJTECH_CONTROL.state.sleep = false; window.DJTECH_CONTROL.state.sleepReason = ""; if(window.DJTECH_CONTROL.render) window.DJTECH_CONTROL.render(); continue; }
        var gridStrategies = [];
        var roundGrids = []; // DB SAVE — OPTION C: LAHAT ng grids na ni-HUNT NGAYONG round. Bagong empty array kada round (nasa loob ng while loop) — hindi pwedeng humalo yung Round 2 sa Round 3. Round 1: 1 entry (BASE grid). Round 2-5: hanggang 3 entries (1 grid per center).
        var centersUsedKeys = [];
        if(rounds === 1){
          gridStrategies.push({ strategy: cloneStrategy(baseStrategy), center: baseCenter });
          roundGrids.push(JSON.parse(JSON.stringify(baseStrategy.grid))); // DB SAVE — OPTION C: Round 1, BASE grid branch — 1 push. Deep-copy, para hindi ma-mutate ng next round.
          if(baseCenter) centersUsedKeys.push(comboKey(baseCenter.sl, baseCenter.tp, baseCenter.trail));
        } else {
          for(var ci = 0; ci < roundCenters.length; ci++){
            var ng = buildMixGrid(roundCenters[ci], lockedSL);
            var ns = cloneStrategy(baseStrategy); ns.grid = ng;
            var qa = mixQACheck(ns, baseStrategy);
            if(!qa.pass){ continue; } // 1BOX-FIX2: MIX QA FAIL log, tinanggal — LOG box, 4-line SUMMARY + 1 DONE lang.
            gridStrategies.push({ strategy: ns, center: roundCenters[ci] });
            roundGrids.push(JSON.parse(JSON.stringify(ng))); // DB SAVE — OPTION C: Round 2-5, MIX center loop — 1 push per center, pag QA PASS lang (yung ni-HUNT lang yung naka-record). Deep-copy, para hindi ma-mutate ng next center.
            centersUsedKeys.push(comboKey(roundCenters[ci].sl, roundCenters[ci].tp, roundCenters[ci].trail));
          }
        }
        if(!gridStrategies.length){
          stopReason = "SEARCH Round " + rounds + ": walang valid center grid (MIX QA FAIL lahat)"; autoStatus = "NO FINAL PASS FOUND";
          break;
        }
        // 1BOX-FIX2: SEARCH Round log, tinanggal — LOG box, 4-line SUMMARY + 1 DONE lang.
        setHunt("idle", "AUTO RUN TUMATAKBO... Round " + rounds + "/5"); // 1BOX-FIX3: AUTO RUN TUMATAKBO... Round X/5 format.
        await new Promise(function(res){ setTimeout(res, 50); });
        var gridResults = [];
        var merged = [], mergedKeys = {};
        for(var gi = 0; gi < gridStrategies.length; gi++){
          var gs = gridStrategies[gi];
          // BUG 2 FIX: lastTestedGrid, deep-copy nung grid na TALAGANG ni-HUNT ngayon. I-update kada HUNT call, hindi kada round, hindi galing sa lastStrategy.
          lastTestedGrid = (gs.strategy && gs.strategy.grid) ? JSON.parse(JSON.stringify(gs.strategy.grid)) : null;
          lastTestedRound = rounds;
          var nr = runHuntDirect(gs.strategy);
          if(!nr || !nr.combos || !nr.combos.length){ continue; } // 1BOX-FIX2: walang-combos log, tinanggal — LOG box, 4-line SUMMARY + 1 DONE lang.
          if(rounds === 1 && !round1Result) round1Result = nr; // 1BOX FIX: Round 1 lang (BASE grid) — pang-HUNT box TOP 1 + lastHuntText.
          gridResults.push({ center: gs.center, strategy: gs.strategy, combos: nr.combos });
          for(var cj = 0; cj < nr.combos.length; cj++){
            var cb = nr.combos[cj];
            var ck = comboKey(cb.sl, cb.tp, cb.trail);
            if(!mergedKeys[ck]){ mergedKeys[ck] = true; merged.push(cb); }
          }
        }
        if(!merged.length){
          stopReason = "SEARCH Round " + rounds + ": walang combos"; autoStatus = "NO FINAL PASS FOUND";
          break;
        }
        // DATA INCOMPLETE check — BUILD per-coin lang. Pag kulang, hinto, walang estimate.
        var incomplete = null;
        for(var di = 0; di < merged.length; di++){ if(!buildMetrics(merged[di]).complete){ incomplete = merged[di]; break; } }
        if(incomplete){
          stopReason = "DATA INCOMPLETE — walang per-coin BUILD NetR para sa combo SL " + incomplete.sl + " / TP " + incomplete.tp + " / Trail " + String(incomplete.trail) + ". Hindi nag-Stability Ranking, hindi nag-estimate.";
          autoStatus = "DATA INCOMPLETE";
          dataIncomplete = true;
          lastMerged = { pass: false, errors: [], logs: [], combos: merged, top10: [], candles: lastCandles ? lastCandles.length : 0, combo_count: merged.length };
          // V8 BUG FIX 3: lastHuntResult, HINDI ni-overwrite ng AUTO RUN — manual HUNT lang yung nagsa-set nito. Kaya COPY HUNT, HUNT result lang lagi, hindi MIX.
          break;
        }
        var stabilityOrdered = stabilityRank(merged); // STEP 2 STABILITY — BUILD-only ranking, bago Neighborhood.
        var iso = neighborhoodCheck(gridResults); // STEP 3 NEIGHBORHOOD / ISOLATED — ISOLATED, hindi MIX center.
        // TOP 3 = C1 Profit + C2 Stability + C3 Lowest BUILD MaxDD, dedupe. ISOLATED, hindi kasama (hindi MIX center).
        var eligible = merged.filter(function(cb){ return !iso[comboKey(cb.sl, cb.tp, cb.trail)]; });
        var top3 = top3Centers(eligible);
        // DB SAVE — PER-ROUND (OPTION C): sa loob ng loop, pagkatapos ng top3, bago mag-desisyon kung tutuloy o titigil. Kahit empty yung top3, save pa rin (top1 = null) — natapos yung HUNT ng round na yun, may saysay pa rin yung record.
        // Fire-and-forget — HINDI await, HINDI hihinto yung AUTO RUN pag mabagal/walang DB. Guard + try/catch — pag hindi naka-load yung DbSave.js, skip lang, walang save, walang log, walang fail log.
        // 7 fields lang, bagong object literal — WALANG status, stopReason, screeningCount, finalPassCount. grids = LAHAT ng grids na ni-HUNT ngayong round (roundGrids, deep-copy). top1 = C1 Profit ng round na to (top3[0], C1 lagi yung una).
        if(typeof saveAutoRunRound === "function"){
          try{
            var _dbTop3 = [];
            for(var _dbi = 0; _dbi < top3.length; _dbi++){ var _dbT = top3[_dbi]; _dbTop3.push({ kind: _dbT.kind, sl: _dbT.cb.sl, tp: _dbT.cb.tp, trail: _dbT.cb.trail }); }
            var _dbTop1 = top3.length ? top3[0].cb : null;
            var _dbTop1EF = _dbTop1 ? buildEndFundOf(_dbTop1) : null;
            saveAutoRunRound({
              runId: runId,
              round: rounds,
              grids: JSON.parse(JSON.stringify(roundGrids)),
              top1: _dbTop1 ? { sl: _dbTop1.sl, tp: _dbTop1.tp, trail: _dbTop1.trail, buildEndFund: _dbTop1EF } : null,
              top3: _dbTop3,
              determinismHash: lastDetHash || "",
              savedAt: new Date().toISOString()
            });
          }catch(e){ /* hook mismo nag-fail — hindi pwedeng mag-crash yung AUTO RUN, hindi pwedeng mag-throw */ }
        }
        var bpCount = 0; for(var bc = 0; bc < merged.length; bc++){ if(buildMetrics(merged[bc]).buildPass) bpCount++; }
        var rLine = "SEARCH ROUND " + rounds + ": combos " + merged.length + " (max " + (gridStrategies.length * 9) + ") | BUILD PASS " + bpCount + " | centers " + gridStrategies.length;
        for(var tli = 0; tli < top3.length; tli++){ rLine += " | " + fmtTop(top3[tli].cb, top3[tli].kind); }
        var isoKeys = [];
        for(var ik in iso){ if(Object.prototype.hasOwnProperty.call(iso, ik)) isoKeys.push(ik); }
        if(isoKeys.length) rLine += " | ISOLATED (hindi MIX center): " + isoKeys.join(", ");
        roundLines.push(rLine);
        // 1BOX-FIX2: rLine log, tinanggal — rLine, sa lastAutoText lang (sumLines), hindi sa log().
        // Shortlist: TOP 3 value copies (frozen values, hindi reference) + BUONG combo object (deep-copy, kasama perPeriod) nung oras na ni-shortlist — para hindi ma-miss yung Round 1-3 candidates sa screening.
        for(var si = 0; si < top3.length; si++){
          var sc = top3[si].cb;
          var sKey = comboKey(sc.sl, sc.tp, sc.trail);
          if(!shortlistKeys[sKey]){ shortlistKeys[sKey] = true; shortlist.push({ sl: sc.sl, tp: sc.tp, trail: sc.trail }); frozenCombos[sKey] = JSON.parse(JSON.stringify(sc)); }
        }
        // Last merged result — pang-display lang sa dulo (pagkatapos ma-freeze).
        lastMerged = { pass: false, errors: [], logs: [], combos: merged, top10: merged.filter(function(c){ return (c.Trades || 0) >= 50; }).slice().sort(function(a, b){ var eaM = buildEndFundOf(a), ebM = buildEndFundOf(b); return (ebM === null ? 0 : ebM) - (eaM === null ? 0 : eaM); }).slice(0, 10), candles: lastCandles ? lastCandles.length : 0, combo_count: merged.length };
        // V8 BUG FIX 3: lastHuntResult, HINDI ni-overwrite ng AUTO RUN MIX loop — manual HUNT lang.
        if(!top3.length){
          stopReason = "SEARCH Round " + rounds + ": walang TOP 3 centers (lahat ISOLATED o walang combos)"; autoStatus = "NO FINAL PASS FOUND";
          break;
        }
        var top1 = top3[0].cb; // TOP 1 = C1 Profit (top3[0], C1 lagi yung una).
        if(topKey(top1) === prevTop1Key){ sameStreak++; } else { sameStreak = 0; }
        prevTop1Key = topKey(top1);
        if(sameStreak >= 2){ stopReason = "bagong TOP 1 same na sa lumang TOP 1, 2 beses sunod"; autoStatus = "SAFETY STOP"; break; }
        var nextCenterKeys = [];
        for(var nk = 0; nk < top3.length; nk++){ nextCenterKeys.push(comboKey(top3[nk].cb.sl, top3[nk].cb.tp, top3[nk].cb.trail)); }
        nextCenterKeys.sort();
        var usedSorted = centersUsedKeys.slice().sort();
        if(JSON.stringify(nextCenterKeys) === JSON.stringify(usedSorted)){ stopReason = "bagong grid same na sa lumang grid"; autoStatus = "SAFETY STOP"; break; }
        if(rounds >= 5){ stopReason = "max 5 rounds"; autoStatus = "NO FINAL PASS FOUND"; break; }
        roundCenters = [];
        for(var rc = 0; rc < top3.length; rc++){ var tcb = top3[rc].cb; roundCenters.push({ sl: tcb.sl, tp: tcb.tp, trail: tcb.trail }); }
        // 1BOX-FIX2: MIXING log, tinanggal — LOG box, 4-line SUMMARY + 1 DONE lang.
      }
      // ================= PHASE 2: FREEZE =================
      // 1BOX-FIX2: SEARCH TAPOS log, tinanggal — LOG box, 4-line SUMMARY + 1 DONE lang.
      // ================= PHASE 3: SCREENING (frozen candidates lang) =================
      var screenLines = [];
      var bestPass = null;
      var finalPassCount = 0; // 1BOX FIX: bilang ng FINAL PASS sa SCREENING — para sa 4-line summary (LOG box). Display lang, hindi binabago yung Pass logic.
      if(dataIncomplete){
        screenLines.push("SCREENING: ni-skip — DATA INCOMPLETE. Hinto, hindi nag-screening, hindi nag-estimate."); // 1BOX-FIX2: SCREENING skip log, tinanggal — nasa lastAutoText lang.
      }
      for(var fi = 0; fi < shortlist.length && !dataIncomplete; fi++){
        var cand = shortlist[fi];
        var cKey = comboKey(cand.sl, cand.tp, cand.trail);
        var ccb = frozenCombos[cKey]; // frozen copy nung oras na ni-shortlist — hindi latest HUNT result.
        if(!ccb){ var missLine = "SCREEN " + (fi + 1) + ": SL " + cand.sl + " / TP " + cand.tp + " / Trail " + String(cand.trail) + " — walang frozen combo (hindi ma-screen)."; screenLines.push(missLine); continue; } // 1BOX-FIX2: missLine log, tinanggal — missLine, sa lastAutoText lang (screenLines), hindi sa log().
        var sp = screenFinalPass(ccb);
        var bM = buildMetrics(ccb);
        var sLine = "SCREEN " + (fi + 1) + ": SL " + cand.sl + " / TP " + cand.tp + " / Trail " + String(cand.trail) + " | BUILD End Fund: " + fmtNum(bM.complete ? bM.buildEndFund : 0) + " | BUILD " + passCountOf(ccb, "BUILD") + "/5 " + (sp.buildPass ? "PASS" : "FAIL") + " | VALIDATE " + passCountOf(ccb, "VALIDATE") + "/5 " + (sp.validatePass ? "PASS" : "FAIL") + " | ROBUSTNESS " + passCountOf(ccb, "ROBUSTNESS") + "/5 " + (sp.robustnessPass ? "PASS" : "FAIL") + " | RUIN: " + (sp.ruin ? "YES" : "NO") + " | FINAL PASS: " + (sp.finalPass ? "YES" : "NO");
        screenLines.push(sLine);
        // 1BOX-FIX2: sLine log, tinanggal — sLine, sa lastAutoText lang (screenLines), hindi sa log().
        if(sp.finalPass){
          finalPassCount++; // 1BOX FIX: bilang lang, para sa 4-line summary.
          var befS = buildEndFundOf(ccb);
          if(befS !== null && (!bestPass || befS > buildEndFundOf(bestPass))){ bestPass = ccb; }
        }
      }
      var passStrategy = null;
      if(dataIncomplete){
        autoStatus = "DATA INCOMPLETE";
        // stopReason naka-set na sa DATA INCOMPLETE message. Hindi ni-screen, hindi ni-overwrite sa NO FINAL PASS FOUND.
        // BUG 3 FIX: hindi na ginagalaw yung lastStrategy — mananatili yung Strategy.json grid para sa susunod na manual HUNT.
      } else if(bestPass){
        autoStatus = "FINAL PASS FOUND";
        stopReason = stopReason ? ("SEARCH: " + stopReason + " | SCREENING: FINAL PASS FOUND") : "FINAL PASS FOUND";
        // FINAL STRATEGY: yung frozen candidate mismo. Grid = candidate x3 (dedupe sa Hunt -> 1 combo; length-3 arrays para sa Pre).
        passStrategy = cloneStrategy(baseStrategy);
        passStrategy.grid = { sl: [bestPass.sl, bestPass.sl, bestPass.sl], tp: [bestPass.tp, bestPass.tp, bestPass.tp], trail: [bestPass.trail, bestPass.trail, bestPass.trail] };
        autoFinalStrategy = passStrategy; // BUG 3 FIX: memory lang, hindi lastStrategy. Yung susunod na manual HUNT, Strategy.json grid pa rin.
      } else {
        autoStatus = "NO FINAL PASS FOUND";
        stopReason = stopReason ? (stopReason + " | SCREENING: walang FINAL PASS") : "SCREENING: walang FINAL PASS";
        // BUG 3 FIX: hindi na ginagalaw yung lastStrategy — mananatili yung Strategy.json grid para sa susunod na manual HUNT.
      }
      if(stoppedByUser){ autoStatus = "STOPPED BY USER"; stopReason = "STOPPED BY USER"; autoFinalStrategy = null; } // HOOK: screening, hindi mag-o-overwrite ng STOPPED BY USER. Final strategy, hindi rin ma-store (STOP = hinto).
      // 1BOX FIX: FINAL DISPLAY — sumLines (buong AUTO RUN summary), naka-store lang sa lastAutoText (hindi ina-append sa HUNT/Right box). HUNT box + Right box, TOP 1 lang lagi (renderHuntResult, Round 1). 4-line summary lang, sa LOG box.
      var sumLines = [];
      sumLines.push("");
      sumLines.push("AUTO RUN — BUILD-ONLY SEARCH + FREEZE + SCREENING — DONE");
      sumLines.push("Test run ID: " + runId);
      sumLines.push("Determinism hash: " + (lastDetHash || ("FAIL — " + (lastDetError || "walang hash"))));
      sumLines.push("AUTO RUN status: " + autoStatus + " | search rounds: " + rounds + " / 5 | stop: " + (stopReason || "(wala)"));
      sumLines.push("SEARCH PHASE (BUILD lang — VALIDATE / ROBUSTNESS / FINAL, hindi binasa habang nagmi-MIX):");
      for(var ri = 0; ri < roundLines.length; ri++){ sumLines.push("  " + roundLines[ri]); }
      sumLines.push("FROZEN SHORTLIST (" + shortlist.length + " candidate(s), values lang, hindi reference):");
      for(var fli = 0; fli < shortlist.length; fli++){ sumLines.push("  SL " + shortlist[fli].sl + " / TP " + shortlist[fli].tp + " / Trail " + String(shortlist[fli].trail)); }
      sumLines.push("SCREENING PHASE (VALIDATE / ROBUSTNESS, frozen candidates lang):");
      for(var sli = 0; sli < screenLines.length; sli++){ sumLines.push("  " + screenLines[sli]); }
      if(bestPass){
        sumLines.push("BEST FINAL PASS: SL " + bestPass.sl + " / TP " + bestPass.tp + " / Trail " + String(bestPass.trail));
        sumLines.push("  BUILD End Fund: " + fmtNum(buildEndFundOf(bestPass)) + " | Overall End Fund: " + fmtNum(bestPass.equityEnd) + " | RUIN: " + (bestPass.ruin ? "YES" : "NO"));
        sumLines.push("  " + perCoinLine(bestPass, "BUILD"));
        sumLines.push("  " + perCoinLine(bestPass, "VALIDATE"));
        sumLines.push("  " + perCoinLine(bestPass, "ROBUSTNESS"));
        var fpp = bestPass.perPeriod ? bestPass.perPeriod.FINAL : null;
        sumLines.push("  FINAL (report-only, hindi kasama sa PASS): passCount " + (fpp && isNumB(fpp.passCount) ? fpp.passCount : "?") + "/5 | End Fund: " + fmtNum(fpp && isNumB(fpp.equityEnd) ? fpp.equityEnd : 0));
        if(fpp && typeof fpp.reportLine === "string" && fpp.reportLine){ sumLines.push("  FINAL reportLine: " + fpp.reportLine); }
        sumLines.push("  Passing combo: SL " + bestPass.sl + " / TP " + bestPass.tp + " / Trail " + String(bestPass.trail));
        sumLines.push("FINAL STRATEGY (memory lang, HINDI pa naka-save sa Strategy.json): " + JSON.stringify(passStrategy));
        sumLines.push("Para i-save: kopyahin yung FINAL STRATEGY sa taas, i-paste sa Strategy/Strategy.json, ikaw mag-decide.");
      } else if(dataIncomplete){
        sumLines.push("DATA INCOMPLETE — kulang yung data (walang per-coin BUILD NetR). Hindi ito NO FINAL PASS FOUND — hindi nag-search ng buo, hindi nag-screening.");
        sumLines.push("SCREENING: ni-skip — DATA INCOMPLETE.");
        sumLines.push("LAST TESTED GRID (hindi FINAL, HINDI i-save bilang FINAL Strategy): " + (lastTestedGrid ? ("SEARCH Round " + lastTestedRound + " | " + JSON.stringify(lastTestedGrid)) : "(wala)"));
      } else {
        sumLines.push("NO FINAL PASS FOUND — walang frozen candidate na PASS sa BUILD + VALIDATE + ROBUSTNESS + !ruin.");
        sumLines.push("Hindi ibig sabihin wala nang posibleng strategy. Ibig sabihin lang, hindi nakahanap yung AUTO RUN sa loob ng search limit.");
        sumLines.push("LAST TESTED GRID (hindi FINAL, HINDI i-save bilang FINAL Strategy): " + (lastTestedGrid ? ("SEARCH Round " + lastTestedRound + " | " + JSON.stringify(lastTestedGrid)) : "(wala)"));
      }
      lastAutoText = sumLines.join("\n"); // 1BOX FIX: buong AUTO RUN summary, naka-store lang sa memory (lastAutoText). HINDI ina-append sa HUNT box, HINDI sa Right box — kaya hindi na doble yung mahaba. COPY lang yung makakakuha nito (pag AUTO RUN lang yung ni-run).
      // 1BOX FIX: HUNT box + Right box, HINDI ginagalaw ng AUTO RUN DONE. TOP 1 lang lagi (mula Round 1 HUNT, BASE grid — same compute sa manual HUNT). renderHuntResult(Round 1), nagsa-set ng HUNT box = TOP 1 block, Right box = TOP 1 SUMMARY, lastHuntText = full HUNT report. HINDI ni-overwrite ng AUTO RUN summary.
      if(round1Result){ renderHuntResult(round1Result); }
      // 1BOX-FIX2: 4-line AUTO RUN summary lang + 1 DONE line lang, sa LOG box lang (log()). Walang ibang log() sa loob ng runAuto maliban dun.
      var shortStop = shortStopLabel(stopReason, autoStatus, dataIncomplete);
      // Best BUILD = pinakamataas na BUILD End Fund sa frozen shortlist (C1 ng bawat round, nandun lahat sa shortlist). Best Stable = pinakamataas na BUILD passCount (tie-break: BUILD End Fund). Display lang, galing sa frozenCombos (existing compute).
      var bestBuild = null, bestBuildEF = null, bestStable = null, bestStablePC = -1, bestStableEF = null;
      for(var bbi = 0; bbi < shortlist.length; bbi++){
        var bcc = frozenCombos[comboKey(shortlist[bbi].sl, shortlist[bbi].tp, shortlist[bbi].trail)];
        if(!bcc) continue;
        var befB = buildEndFundOf(bcc);
        if(befB !== null && (bestBuildEF === null || befB > bestBuildEF)){ bestBuild = bcc; bestBuildEF = befB; }
        var bpcB = passCountOf(bcc, "BUILD");
        if(bpcB > bestStablePC || (bpcB === bestStablePC && befB !== null && (bestStableEF === null || befB > bestStableEF))){ bestStable = bcc; bestStablePC = bpcB; bestStableEF = befB; }
      }
      var autoSummary = [];
      autoSummary.push("AUTO RUN: " + autoStatus + " | rounds " + rounds + "/5 | stop: " + shortStop);
      if(bestBuild){ autoSummary.push("Best BUILD: SL " + bestBuild.sl + " / TP " + bestBuild.tp + " / Trail " + String(bestBuild.trail) + " | End Fund " + fmtNum(bestBuildEF)); }
      else { autoSummary.push("Best BUILD: (wala)"); }
      if(bestStable){ var bsb = buildMetrics(bestStable); autoSummary.push("Best Stable BUILD: SL " + bestStable.sl + " / TP " + bestStable.tp + " / Trail " + String(bestStable.trail) + " | BUILD " + bestStablePC + "/5 " + (bsb && bsb.buildPass ? "PASS" : "FAIL")); }
      else { autoSummary.push("Best Stable BUILD: (wala)"); }
      if(dataIncomplete){ autoSummary.push("SCREENING: ni-skip — DATA INCOMPLETE"); }
      else { autoSummary.push("SCREENING: " + shortlist.length + " candidates, " + finalPassCount + " FINAL PASS"); }
      for(var asi = 0; asi < autoSummary.length; asi++){ log("AUTO RUN SUMMARY — " + autoSummary[asi]); }
      log("AUTO RUN DONE — status: " + autoStatus + " | search rounds: " + rounds + " / 5 | stop: " + (stopReason || "(wala)") + ". Test run ID: " + runId);
      // 1BOX-FIX2: BEST FINAL PASS / DATA INCOMPLETE / NO FINAL PASS logs, tinanggal — nasa 4-line SUMMARY + 1 DONE line na yung status. Buong detalye, nasa lastAutoText lang.
      // V8 BUG FIX 4: DONE label — nag-update na (dati, "TUMATAKBO" pa rin kahit DONE na).
      setHunt(autoStatus === "FINAL PASS FOUND" ? "pass" : "idle", "AUTO RUN TAPOS — " + autoStatus + " | rounds " + rounds + "/5"); // 1BOX-FIX3: DONE format lang — stop, nasa 4-line SUMMARY + lastAutoText na.
      // V8 BUG FIX 5: COPY buttons, i-enable pag may output (HUNT report o AUTO RUN summary). copyHuntReport, lastHuntText || huntBox.textContent — kaya kahit AUTO RUN lang, may mako-copy.
      if(btnCopyHunt && ((lastHuntText && lastHuntText.trim()) || (lastAutoText && lastAutoText.trim()) || (huntBox && huntBox.textContent && huntBox.textContent.trim()))){ btnCopyHunt.disabled = false; }
      if(btnCopyHuntTop && ((lastHuntText && lastHuntText.trim()) || (lastAutoText && lastAutoText.trim()) || (huntBox && huntBox.textContent && huntBox.textContent.trim()))){ btnCopyHuntTop.disabled = false; }
      // DB SAVE — SUMMARY: 1 beses lang sa dulo, pagkatapos maging final yung status / stopReason / screeningCount / finalPassCount, sa pwesto ng lumang hook, bago mag-return true. Kahit nag-STOP si Stian, dadaan pa rin dito yung runAuto — may summary pa rin.
      // Fire-and-forget — HINDI await. Guard + try/catch — pag hindi naka-load yung DbSave.js, skip lang, walang save, walang log, walang fail log.
      // 7 fields lang, bagong object literal — WALANG round, grids, top1, top3.
      if(typeof saveAutoRunSummary === "function"){
        try{
          saveAutoRunSummary({
            runId: runId,
            status: autoStatus,
            stopReason: stopReason || "",
            screeningCount: shortlist.length,
            finalPassCount: finalPassCount,
            determinismHash: lastDetHash || "",
            savedAt: new Date().toISOString()
          });
        }catch(e){ /* hook mismo nag-fail — hindi pwedeng mag-crash yung AUTO RUN, hindi pwedeng mag-throw */ }
      }
      return true;
    } finally { huntBusy = false; autoRunning = false; if(oneStatusLine && oneStatusLine.textContent.indexOf("TUMATAKBO") >= 0){ setHunt(autoStatus === "FINAL PASS FOUND" ? "pass" : "idle", "AUTO RUN TAPOS — " + (autoStatus === "RUNNING" ? "ERROR" : autoStatus) + " | rounds " + rounds + "/5"); } } // STATUS LINE FIX: runAuto, WALANG catch — pag may exception sa DONE section bago umabot sa TAPOS (line 1161), naiiwan sa "TUMATAKBO... Round X/5". Yung finally, laging tumatakbo (normal, early return, exception) — pag TUMATAKBO pa rin yung STATUS LINE, palitan agad ng TAPOS. Status text lang, hindi ginalaw yung HUNT compute. Pag TAPOS na (line 1161 / PRE FAIL), hindi na i-overwrite.
  }

// END FILE: Js/AutoRun.js
