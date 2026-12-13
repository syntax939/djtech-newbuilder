// START FILE: Js/NewbuilderUI.js
// PATH: C:\xampp\htdocs\djtech\newbuilder\Js\NewbuilderUI.js
// BAGONG FILE — UI RENDER / REPORT LANG. Lipat lang mula Js/Newbuilder.js, WALANG binago sa logic.
// Nilalaman: renderHuntResult, top1Metrics, top1ReportLines, buildReport, runOneDebug.
// Dagdag UI helpers: hideWholeSection, hideExtraBoxes, setupBottomButtons, fixHeaderName, fixStaleHuntDescriptions, top2BoxLines, collectTradesFromHunt, runBuildBacktest, debugInput, showDebugResult, fmtNum, fmtMoney.
// Umaasa sa globals: sa Js/Newbuilder.js (log, setHunt, setDebug, setReport, totalMonthsInfo, lastCandles, lastTrades, lastDetHash, lastDetError, lastHuntText, huntBox, rightReportBox, btnCopyHunt, btnCopyHuntTop, huntDoneResolver, HUNT_COINS, BUILD_FROM, BUILD_TO) + sa Js/AutoRun.js (buildEndFundOf, passCountOf, runHuntDirect, cloneStrategy) + sa Js/Newbuilder.js ulit (getDebug, getHunt, getCore, getConfig, updateDeterminismHash, runBuildBacktest via UI mismo). totalMonthsInfo, sa Js/Newbuilder.js talaga — may fallback pa rin sa baba para hindi ReferenceError.
// LOAD ORDER: Js/AutoRun.js -> Js/NewbuilderUI.js -> Js/Newbuilder.js. Classic scripts, iisang global scope.
"use strict";
  function runOneDebug(name, fnName){ var dbg = getDebug(); if(!dbg){ setDebug("fail", "DEBUG: FAIL — DJTECH_DEBUG hindi naka-load"); dlog("DEBUG FAIL — " + name + ": DJTECH_DEBUG hindi naka-load. I-check ang <script src=\"Js/Debug.js\">."); return; } if(typeof dbg[fnName] !== "function"){ setDebug("fail", "DEBUG: FAIL — " + name + " function hindi nakita"); dlog("DEBUG FAIL — " + name + ": DJTECH_DEBUG." + fnName + " hindi function."); return; } if(!lastCandles || !lastCandles.length){ setDebug("fail", "DEBUG: FAIL — " + name + " walang data"); dlog("DEBUG FAIL — " + name + ": walang candles / data. Mag-PRE CHECK muna. Hindi PASS sa empty."); return; } if(!getCore()){ setDebug("fail", "DEBUG: FAIL — " + name + " walang Core"); dlog("DEBUG FAIL — " + name + ": walang DJTECH_CORE. FAIL, hindi PASS."); return; } try{ var input = debugInput(); var r = dbg[fnName](input); showDebugResult(name, r); }catch(e){ setDebug("fail", "DEBUG: FAIL — " + name + " error"); dlog("DEBUG FAIL — " + name + " error: " + (e && e.message ? e.message : e)); } }
  function buildReport(){
    var dbg = getDebug(); updateDeterminismHash();
    if(!dbg){ setReport("fail", "REPORT: FAIL — DJTECH_DEBUG hindi naka-load"); reportBox.textContent = "REPORT FAIL\nDJTECH_DEBUG hindi naka-load. I-check ang <script src=\"Js/Debug.js\">.\nCore hash: (wala)\nConfig hash: (wala)\nData hash: (wala)\nDeterminism hash: FAIL — " + (lastDetError || "walang DJTECH_DEBUG") + "\nPASS / FAIL: FAIL\nFirst failing trade: DJTECH_DEBUG missing\nPer-coin summary: []\nMax DD: (wala)\nTrades / day: (wala)\nFinal Note: FAIL — walang DJTECH_DEBUG."; return; }
    if(!lastTrades || !lastTrades.length){ log("BUILD REPORT — lastTrades 0, tumatawag muna ng BUILD backtest (SL 2 / TP 2 / Trail 1) bago mag-Report."); runBuildBacktest(); }
    var fn = null; if(typeof dbg.buildReport === "function"){ fn = "buildReport"; } else if(typeof dbg.runDebug === "function"){ fn = "runDebug"; }
    if(!fn){ setReport("fail", "REPORT: FAIL — buildReport / runDebug hindi nakita"); reportBox.textContent = "REPORT FAIL\nDJTECH_DEBUG.buildReport / runDebug hindi nakita.\nCore hash: (wala)\nConfig hash: (wala)\nData hash: (wala)\nDeterminism hash: FAIL — " + (lastDetError || "walang buildReport") + "\nPASS / FAIL: FAIL\nFirst failing trade: buildReport missing\nPer-coin summary: []\nMax DD: (wala)\nTrades / day: (wala)\nFinal Note: FAIL — walang buildReport."; return; }
    if(!lastCandles || !lastCandles.length){ setReport("fail", "REPORT: FAIL — walang data"); reportBox.textContent = "REPORT FAIL\nWalang data para sa Debug Report.\nCore hash: (wala)\nConfig hash: (wala)\nData hash: (wala)\nDeterminism hash: " + (lastDetHash ? lastDetHash : ("FAIL — " + (lastDetError || "walang data"))) + "\nPASS / FAIL: FAIL\nFirst failing trade: walang data\nPer-coin summary: []\nMax DD: (wala)\nTrades / day: (wala)\nFinal Note: FAIL — Walang data para sa Debug Report. Huwag mag-PASS sa empty."; return; }
    if(!getCore()){ setReport("fail", "REPORT: FAIL — walang Core"); reportBox.textContent = "REPORT FAIL\nWalang DJTECH_CORE. Walang tunay na Core hash.\nCore hash: (wala)\nConfig hash: (wala)\nData hash: (wala)\nDeterminism hash: FAIL — walang Core\nPASS / FAIL: FAIL\nFirst failing trade: walang Core\nPer-coin summary: []\nMax DD: (wala)\nTrades / day: (wala)\nFinal Note: FAIL — walang Core."; return; }
    if(!lastDetHash){ setReport("fail", "REPORT: FAIL — walang Determinism hash"); reportBox.textContent = "REPORT FAIL\nWalang Determinism hash.\nCore hash: (wala)\nConfig hash: (wala)\nData hash: (wala)\nDeterminism hash: FAIL — " + (lastDetError || "walang hash function") + "\nPASS / FAIL: FAIL\nFirst failing trade: walang Determinism hash\nPer-coin summary: []\nMax DD: (wala)\nTrades / day: (wala)\nFinal Note: FAIL — walang Determinism hash. Hindi blank, hindi PASS."; return; }
    try{ var input = debugInput(); var r = dbg[fn](input); if(!r || typeof r !== "object"){ setReport("fail", "REPORT: FAIL — walang balik"); reportBox.textContent = "REPORT FAIL\nDJTECH_DEBUG." + fn + " walang balik.\nCore hash: (wala)\nConfig hash: (wala)\nData hash: (wala)\nDeterminism hash: " + (lastDetHash || ("FAIL — " + lastDetError)) + "\nPASS / FAIL: FAIL\nFirst failing trade: walang balik\nPer-coin summary: []\nMax DD: (wala)\nTrades / day: (wala)\nFinal Note: FAIL — walang balik."; return; } var pass = r.pass === true; if(pass){ setReport("pass", "REPORT: PASS"); } else { setReport("fail", "REPORT: FAIL"); } var lines = []; lines.push("REPORT " + (pass ? "PASS" : "FAIL")); lines.push("Core hash: " + (r.core_hash !== undefined && r.core_hash !== null ? r.core_hash : "(wala)")); lines.push("Config hash: " + (r.config_hash !== undefined && r.config_hash !== null ? r.config_hash : "(wala)")); lines.push("Data hash: " + (r.data_hash !== undefined && r.data_hash !== null ? r.data_hash : "(wala)")); lines.push("Determinism hash: " + (lastDetHash || ("FAIL — " + (lastDetError || "walang hash")))); lines.push("PASS / FAIL: " + (pass ? "PASS" : "FAIL")); lines.push("First failing trade: " + JSON.stringify(r.first_failing_trade || null)); lines.push("Per-coin summary: " + JSON.stringify(r.per_coin_summary || r.per_coin || [])); lines.push("Max DD: " + (r.max_dd !== undefined ? r.max_dd : (r.maxDD !== undefined ? r.maxDD : "(wala)"))); lines.push("Trades / day: " + (r.trades_per_day !== undefined && r.trades_per_day !== null ? r.trades_per_day : "(wala)")); lines.push("Trades: " + (r.trades !== undefined ? r.trades : lastTrades.length)); lines.push("Candles: " + (r.candles !== undefined ? r.candles : (lastCandles ? lastCandles.length : 0))); lines.push("Errors: " + JSON.stringify(r.errors || [])); lines.push("Final Note: " + (r.final_note || r.finalNote || (pass ? "PASS" : "FAIL"))); lines.push("Full: " + JSON.stringify(r)); reportBox.textContent = lines.join("\n"); dlog("REPORT " + (pass ? "PASS" : "FAIL") + " — core=" + r.core_hash + " config=" + r.config_hash + " data=" + r.data_hash + " determinism=" + lastDetHash); }catch(e){ setReport("fail", "REPORT: FAIL — error"); reportBox.textContent = "REPORT FAIL\nError: " + (e && e.message ? e.message : e) + "\nCore hash: (wala)\nConfig hash: (wala)\nData hash: (wala)\nDeterminism hash: " + (lastDetHash || ("FAIL — " + lastDetError)) + "\nPASS / FAIL: FAIL\nFirst failing trade: error\nPer-coin summary: []\nMax DD: (wala)\nTrades / day: (wala)\nFinal Note: FAIL — error."; }
  }
  function top1Metrics(cb){
    var bPC = passCountOf(cb, "BUILD");
    var vPC = passCountOf(cb, "VALIDATE");
    var rPC = passCountOf(cb, "ROBUSTNESS");
    var totalPC = bPC + vPC + rPC;
    var ruin = false;
    if(cb && (cb.ruin === true || cb.RUIN === true)) ruin = true;
    if(cb && cb.perPeriod){ var _rp = ["BUILD", "VALIDATE", "ROBUSTNESS"]; for(var _ri = 0; _ri < _rp.length; _ri++){ var _pp = cb.perPeriod[_rp[_ri]]; if(_pp && _pp.ruin === true) ruin = true; } }
    var quality = ruin ? 0 : Math.round((totalPC / 15) * 100);
    var monthsInfo = (typeof totalMonthsInfo === "function") ? totalMonthsInfo() : { months: 59, years: 4.91, monthsStr: "59.0", yearsStr: "4.91" }; // BLOCKER 2 FIX: fallback, hindi ReferenceError kung sakaling hindi naka-load
    var months = (monthsInfo && monthsInfo.months) ? monthsInfo.months : 59;
    var netPnl = null;
    if(cb && typeof cb.pnlPesos === "number" && isFinite(cb.pnlPesos)) netPnl = cb.pnlPesos;
    else if(cb && typeof cb.netPesos === "number" && isFinite(cb.netPesos)) netPnl = cb.netPesos;
    var monthlyIncome = (netPnl !== null && months > 0) ? (netPnl / months) : null;
    var totalTrades = null;
    if(cb && typeof cb.Trades === "number" && isFinite(cb.Trades)) totalTrades = cb.Trades;
    else if(cb && cb.perPeriod){ var tSum = 0, tOk = true; var _tp = ["BUILD", "VALIDATE", "ROBUSTNESS"]; for(var _ti = 0; _ti < _tp.length; _ti++){ var _pp3 = cb.perPeriod[_tp[_ti]]; if(_pp3 && typeof _pp3.Trades === "number" && isFinite(_pp3.Trades)){ tSum += _pp3.Trades; } else { tOk = false; break; } } if(tOk) totalTrades = tSum; }
    var monthlyTrade = (totalTrades !== null && months > 0) ? (totalTrades / months) : null;
    var wins = null;
    if(cb && typeof cb.Wins === "number" && isFinite(cb.Wins)) wins = cb.Wins;
    else if(cb && cb.perPeriod){ var wSum = 0, wOk = true; var _wp = ["BUILD", "VALIDATE", "ROBUSTNESS"]; for(var _wi = 0; _wi < _wp.length; _wi++){ var _pp4 = cb.perPeriod[_wp[_wi]]; if(_pp4 && typeof _pp4.Wins === "number" && isFinite(_pp4.Wins)){ wSum += _pp4.Wins; } else { wOk = false; break; } } if(wOk) wins = wSum; }
    var wr = null;
    if(wins !== null && totalTrades !== null && totalTrades > 0) wr = (wins / totalTrades) * 100;
    else if(cb && typeof cb.winRate === "number" && isFinite(cb.winRate)) wr = cb.winRate;
    else if(cb && cb.perPeriod && cb.perPeriod.BUILD && typeof cb.perPeriod.BUILD.winRate === "number" && isFinite(cb.perPeriod.BUILD.winRate)) wr = cb.perPeriod.BUILD.winRate;
    var loose = null;
    if(cb && typeof cb.longestLooseStrike === "number" && isFinite(cb.longestLooseStrike)) loose = cb.longestLooseStrike;
    else if(cb && typeof cb.longestLosing === "number" && isFinite(cb.longestLosing)) loose = cb.longestLosing;
    else if(cb && cb.perPeriod && cb.perPeriod.BUILD && typeof cb.perPeriod.BUILD.longestLooseStrike === "number" && isFinite(cb.perPeriod.BUILD.longestLooseStrike)) loose = cb.perPeriod.BUILD.longestLooseStrike;
    else if(cb && typeof cb.reportLine === "string"){ var _lm = cb.reportLine.match(/Longest Loose Strike:\s*(\d+)/); if(_lm) loose = parseInt(_lm[1], 10); }
    return { bPC: bPC, vPC: vPC, rPC: rPC, totalPC: totalPC, ruin: ruin, quality: quality, netPnl: netPnl, monthlyIncome: monthlyIncome, totalTrades: totalTrades, monthlyTrade: monthlyTrade, wr: wr, loose: loose, months: months };
  }
  function top1ReportLines(cb){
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
    updateDeterminismHash();
    var detStr = lastDetHash ? lastDetHash : ("FAIL — " + (lastDetError || "walang hash"));
    var combos = r.combos || [];
    var lines = [];
    lines.push("HUNT: " + (r.pass ? "PASS" : "FAIL"));
    lines.push("Determinism hash: " + detStr);
    lines.push("Combos: " + (r.combo_count !== undefined ? r.combo_count : combos.length) + ", Coins: " + HUNT_COINS.join(", "));
    lines.push("Candles: " + (r.candles !== undefined ? r.candles : (lastCandles ? lastCandles.length : 0)) + ", Candles M30: " + (r.candles_m30 !== undefined ? r.candles_m30 : "(wala)"));
    window.DJTECH_DB_M30 = r.candles_m30;
    lines.push("Errors: " + JSON.stringify(r.errors || []));
    function perStr(cb, pkey){
      var pp = cb.perPeriod ? cb.perPeriod[pkey] : null;
      if(!pp) return pkey + " (wala)";
      var net = 0;
      for(var qi = 0; qi < HUNT_COINS.length; qi++){ var m = pp[HUNT_COINS[qi]]; if(!m) continue; net += (m.NetR || 0); }
      return pkey + " NetR " + fmtNum(net) + " / passCount " + (pp.passCount !== undefined ? pp.passCount : "?") + "/5";
    }
    for(var ci = 0; ci < combos.length; ci++){
      var cb = combos[ci];
      var bPP = cb && cb.perPeriod ? cb.perPeriod.BUILD : null;
      var bRL = bPP && typeof bPP.reportLine === "string" && bPP.reportLine ? bPP.reportLine : null;
      if(bRL){
        lines.push(bRL);
        if(cb && typeof cb.reportLine === "string" && cb.reportLine){
          var mi = cb.reportLine.indexOf("Months:");
          if(mi >= 0){ lines.push(cb.reportLine.slice(mi)); }
        }
      } else {
        var trailStr = (cb.trail === null || cb.trail === undefined) ? "null" : String(cb.trail);
        lines.push("COMBO " + (ci + 1) + " | SL " + cb.sl + " | TP " + cb.tp + " | Trail " + trailStr + " | BUILD End Fund: " + fmtNum(buildEndFundOf(cb)) + " | " + perStr(cb, "BUILD") + " | " + perStr(cb, "VALIDATE") + " | " + perStr(cb, "ROBUSTNESS") + " | " + perStr(cb, "FINAL") + " | BUILD TOTAL Trades " + (cb.Trades !== undefined ? cb.Trades : "?") + " / NetR " + fmtNum(cb.NetR) + " / PF " + fmtNum(cb.PF) + " / MaxDD " + fmtNum(cb.MaxDD) + " | " + (cb.pass ? "PASS" : "FAIL"));
      }
    }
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
    passing.sort(function(a, b){ var ea = buildEndFundOf(a), eb = buildEndFundOf(b); return (eb === null ? 0 : eb) - (ea === null ? 0 : ea); }); // BLOCKER 3 FIX: iisang sort lang — TOP 10 at BEST COMBO / passing, parehong by BUILD End Fund, hindi NetR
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
    lastHuntText = lines.join("\n");
    if(top10List.length && top10List[0]){ huntBox.textContent = top1ReportLines(top10List[0]).join("\n"); }
    else { huntBox.textContent = lines.join("\n"); }
    if(rightReportBox){
      var rLines = [];
      if(top10List.length && top10List[0]){ var top1Sum = top1ReportLines(top10List[0]); rLines.push(top1Sum[0]); rLines.push(top1Sum[1]); }
      else { rLines.push("TOP 1 — (wala)"); rLines.push("(walang TOP 1 — walang combo na Trades >= 50)"); }
      rightReportBox.textContent = rLines.join("\n");
    }
    if(huntDoneResolver){ var _res = huntDoneResolver; huntDoneResolver = null; _res(true); }
    if(btnCopyHunt && combos.length){ btnCopyHunt.disabled = false; } if(btnCopyHuntTop && combos.length){ btnCopyHuntTop.disabled = false; }
  }
  function hideWholeSection(el){
    if(!el) return;
    try{
      var keep = [logEl, huntBox, rightReportBox, oneStatusLine, fromInput, toInput, coinSelect, btnPre, btnRun, btnHunt, btnAutoRun, btnCopyHunt, btnCopyHuntTop, btnClear];
      var child = el;
      var node = el.parentNode;
      var guard = 0;
      while(node && node !== document.body && node !== document.documentElement && guard < 12){
        guard++;
        var holdsKeep = false;
        for(var ki = 0; ki < keep.length; ki++){
          var k = keep[ki];
          if(k && node !== k && node.contains && node.contains(k)){ holdsKeep = true; break; }
        }
        if(holdsKeep) break;
        var tag = "";
        try{ tag = (node.tagName || "").toUpperCase(); }catch(e){}
        var cls = "";
        try{ cls = (typeof node.className === "string") ? node.className.toLowerCase() : ""; }catch(e){}
        var looksSection = (tag === "SECTION") || (cls.indexOf("section") >= 0) || (cls.indexOf("card") >= 0) || (cls.indexOf("panel") >= 0) || (cls.indexOf("group") >= 0);
        if(looksSection){ child = node; break; }
        child = node;
        node = node.parentNode;
      }
      if(child) child.style.display = "none";
      el.style.display = "none";
    }catch(e){}
  }
  function hideExtraBoxes(){
    try{
      if(debugLogEl) debugLogEl.style.display = "none";
      if(reportBox) reportBox.style.display = "none";
      if(detBox) detBox.style.display = "none";
      // WARNING FIX: HUWAG tawagin hideWholeSection dito — pwedeng madamay yung parent section / TAB CONTAINER (LOGS / HUNT LOG / CONTROL / DB). Yung 3 box lang mismo ang itago, hindi yung section nila.
      if(debugStatus) debugStatus.style.display = "none";
      if(reportStatus) reportStatus.style.display = "none";
      if(detStatus) detStatus.style.display = "none";
      if(preStatus) preStatus.style.display = "none";
      if(huntStatus) huntStatus.style.display = "none";
      var hp = document.getElementById("huntProgress"); if(hp) hp.style.display = "none";
      var hp2 = document.querySelector(".hunt-progress"); if(hp2) hp2.style.display = "none";
    }catch(e){}
  }
  function setupBottomButtons(){
    // LATEST SPEC: TOP ROW stays TOP ROW — huwag ilipat sa bottom bar. Label lang yung inaayos dito.
    // (v8 bottom-bar relocation, tinanggal — btnCopyHuntTop, sa TOP ROW: PRE CHECK | AUTO RUN | RUN | COPY HUNT REPORT | CLEAR LOG.)
    // BLOCKER 1 FIX: HUWAG i-hide yung .btn-bar-bottom — 8 bottom buttons, dapat visible lagi. Label lang ang ayusin dito.
    try{
      var defs = [
        [btnPre, "PRE", "pre check"],
        [btnRun, "RUN", "build backtest"],
        [btnAutoRun, "AUTO", "auto search"],
        [btnCopyHuntTop, "COPY", "copy hunt"],
        [btnCopyHunt, "COPY", "copy hunt"],
        [btnClear, "CLEAR", "clear log"],
        [btnDetHash, "HASH", "check hash"],
        [btnHunt, "HUNT", "run hunt"]
      ];
      for(var i = 0; i < defs.length; i++){
        var btn = defs[i][0];
        if(!btn) continue;
        var wrap = null;
        if(btn.parentNode && btn.parentNode.className === "btn-wrap") wrap = btn.parentNode;
        else continue;
        var label = wrap.querySelector(".btn-label");
        if(label) label.textContent = defs[i][2];
      }
    }catch(e){}
  }
  function fixHeaderName(){
    try{
      var keepEls = [logEl, huntBox, rightReportBox, oneStatusLine, fromInput, toInput, coinSelect, btnPre, btnRun, btnAutoRun, btnCopyHuntTop, btnCopyHunt, btnClear, btnDetHash, btnHunt];
      function containsKeep(el){
        for(var i = 0; i < keepEls.length; i++){ var k = keepEls[i]; if(k && el !== k && el.contains && el.contains(k)) return true; }
        return false;
      }
      function isVisible(el){
        var n = el;
        while(n && n !== document){
          var cs = null; try{ cs = window.getComputedStyle(n); }catch(e){}
          if(cs && (cs.display === "none" || cs.visibility === "hidden")) return false;
          n = n.parentNode;
        }
        return true;
      }
      var all = document.querySelectorAll("body *");
      var best = null, bestLen = 1e9;
      for(var i = 0; i < all.length; i++){
        var el = all[i];
        var txt = (el.textContent || "").trim();
        if(txt.length >= bestLen) continue;
        if(/2\s*[—\-]\s*PRE CHECK/i.test(txt) && /muna bago mag-run/i.test(txt)){
          if(!isVisible(el)) continue;
          if(containsKeep(el)) continue;
          best = el; bestLen = txt.length;
        }
      }
      if(best) best.textContent = "DJTECH NEWBUILDER VX";
      var best2 = null, bestLen2 = 1e9;
      for(var j = 0; j < all.length; j++){
        var el2 = all[j];
        var txt2 = (el2.textContent || "").trim();
        if(txt2.length >= bestLen2) continue;
        if(txt2.indexOf("Walang run pag walang PRE") >= 0){
          if(!isVisible(el2)) continue;
          if(containsKeep(el2)) continue;
          best2 = el2; bestLen2 = txt2.length;
        }
      }
      if(best2) best2.style.display = "none";
      else {
        for(var k = 0; k < all.length; k++){
          var cont = all[k];
          if((cont.textContent || "").indexOf("Walang run pag walang PRE") < 0) continue;
          if(!isVisible(cont)) continue;
          for(var c = 0; c < cont.childNodes.length; c++){
            var ch = cont.childNodes[c];
            if(ch.nodeType !== 1) continue;
            if((ch.textContent || "").indexOf("Walang run pag walang PRE") >= 0 && !containsKeep(ch)){ ch.style.display = "none"; break; }
          }
          break;
        }
      }
      var heads = document.querySelectorAll("h1,h2,h3,h4,h5,h6,legend");
      for(var h = 0; h < heads.length; h++){
        var hd = heads[h];
        if(!isVisible(hd)) continue;
        if(containsKeep(hd)) continue;
        var ht = (hd.textContent || "").trim();
        if(ht === "DJTECH NEWBUILDER VX") continue;
        var m = ht.match(/^\d+\s*[—\-]\s*(.+)$/);
        if(!m) continue;
        var name = m[1].split(/\s+(muna|bago|pag|para|kung|kapag)\b/i)[0].trim();
        name = name.split(/\s+[—\-]\s+/)[0].trim();
        if(/^PRE CHECK/i.test(name)) name = "DJTECH NEWBUILDER VX";
        if(name && name !== ht && name.length >= 2) hd.textContent = name;
      }
    }catch(e){}
  }
  function fixStaleHuntDescriptions(){
    try{
      if(!document.body) return;
      var fixed = 0;
      var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
      var node;
      while((node = walker.nextNode())){
        var v = node.nodeValue;
        if(v && v.indexOf("27 combos") >= 0 && v.toUpperCase().indexOf("HUNT") >= 0 && v.toUpperCase().indexOf("MIX") < 0){
          node.nodeValue = v.split("27 combos").join("9 (BASE_GRID)");
          fixed++;
        }
      }
      if(fixed){ log("FIX 5 — stale '27 combos' description, naayos: " + fixed + " text node(s) -> '9 (BASE_GRID)'."); }
    }catch(e){ log("FIX 5 — stale description fix, hindi tumakbo: " + (e && e.message ? e.message : e)); }
  }
  function top2BoxLines(cb, rank, monthsInfo){
    var pp = cb && cb.perPeriod ? cb.perPeriod.BUILD : null;
    var b = pp || {};
    function num(v){ return (typeof v === "number" && isFinite(v)) ? v : null; }
    function signed(v, dec){ if(v === null) return "(wala)"; var s = v.toFixed(dec !== undefined ? dec : 2); return (v > 0 ? "+" : "") + s; }
    var trades = num(b.Trades) !== null ? num(b.Trades) : num(cb.Trades);
    var netR = num(b.NetR) !== null ? num(b.NetR) : num(cb.NetR);
    var pf = num(b.PF) !== null ? num(b.PF) : num(cb.PF);
    var maxdd = num(b.MaxDD) !== null ? num(b.MaxDD) : num(cb.MaxDD);
    if(maxdd !== null) maxdd = Math.abs(maxdd);
    var maxddP = num(b.maxDDPesos);
    if(maxddP !== null) maxddP = Math.abs(maxddP);
    var endFund = buildEndFundOf(cb);
    var eqStart = num(b.equityStart);
    var pnlP = num(b.netPesos) !== null ? num(b.netPesos) : ((endFund !== null && eqStart !== null) ? (endFund - eqStart) : null);
    var ruin = (typeof b.ruin === "boolean") ? b.ruin : ((typeof cb.ruin === "boolean") ? cb.ruin : null);
    var wr = num(b.winRate);
    if(wr === null && num(b.Wins) !== null && trades !== null && trades > 0){ wr = (num(b.Wins) / trades) * 100; }
    if(wr === null) wr = num(cb.winRate);
    var gp = num(b.GrossPanalo) !== null ? num(b.GrossPanalo) : num(cb.GrossPanalo);
    var gl = num(b.GrossTalo) !== null ? num(b.GrossTalo) : num(cb.GrossTalo);
    if((gp === null || gl === null) && netR !== null && pf !== null){
      if(pf > 1 && netR > 0){ gl = netR / (pf - 1); gp = netR + gl; }
      else if(pf === 0){ gp = 0; gl = -netR; }
    }
    var gpAbs = (gp !== null) ? Math.abs(gp) : null;
    var glAbs = (gl !== null) ? Math.abs(gl) : null;
    var gpP = num(b.grossWinPesos);
    if(gpP !== null) gpP = Math.abs(gpP);
    var glP = num(b.grossLossPesos);
    if(glP !== null) glP = Math.abs(glP);
    var avgMonthly = (trades !== null && monthsInfo && monthsInfo.months > 0) ? (trades / monthsInfo.months) : null;
    var trailStr = (cb.trail === null || cb.trail === undefined) ? "null" : String(cb.trail);
    var W = 50;
    function rep2(ch, n){ var s = ""; for(var i = 0; i < n; i++){ s += ch; } return s; }
    function padBox(s, w){ s = String(s); if(s.length > w) s = s.slice(0, w); while(s.length < w){ s += " "; } return s; }
    function row(label){ return "║ " + padBox(label, W - 4) + " ║"; }
    var L = [];
    L.push("╔" + rep2("═", W - 2) + "╗");
    L.push(row("TOP " + rank + " — SL " + cb.sl + " / TP " + cb.tp + " / Trail " + trailStr));
    L.push("╠" + rep2("═", W - 2) + "╣");
    L.push(row("WR: " + (wr !== null ? wr.toFixed(2) + "%" : "(wala)")));
    L.push(row("NET: " + (netR !== null ? signed(netR, 2) + " R" : "(wala)")));
    L.push(row("GROSS Panalo: " + (gpAbs !== null ? signed(gpAbs, 2) + " R" + (gpP !== null ? " (" + fmtMoney(gpP) + ")" : "") : "(wala)")));
    L.push(row("GROSS Talo: " + (glAbs !== null ? signed(-glAbs, 2) + " R" + (glP !== null ? " (" + fmtMoney(-glP) + ")" : "") : "(wala)")));
    L.push(row("PF: " + (pf !== null ? pf.toFixed(2) : "(wala)")));
    L.push(row("MaxDD: " + (maxdd !== null ? maxdd.toFixed(2) + " R" + (maxddP !== null ? " (" + fmtMoney(maxddP) + ")" : "") : "(wala)")));
    L.push(row("End Fund: " + (endFund !== null ? fmtMoney(endFund) : "(wala)") + " | PnL: " + (pnlP !== null ? signed(pnlP, 2) : "(wala)")));
    L.push(row("RUIN: " + (ruin === null ? "(wala)" : (ruin ? "YES" : "NO"))));
    L.push(row("Avg monthly trade: " + (avgMonthly !== null ? avgMonthly.toFixed(2) : "(wala)")));
    L.push("╚" + rep2("═", W - 2) + "╝");
    return L;
  }
  function collectTradesFromHunt(r){
    if(!r || typeof r !== "object") return [];
    var combos = r.combos || r.results || [];
    if(Array.isArray(combos) && combos.length){
      var target = null;
      for(var ci = 0; ci < combos.length; ci++){
        var cb = combos[ci];
        if(!cb || typeof cb !== "object") continue;
        var sl = (cb.sl !== undefined ? cb.sl : cb.SL);
        var tp = (cb.tp !== undefined ? cb.tp : cb.TP);
        var tr = (cb.trail !== undefined ? cb.trail : cb.Trail);
        if(sl === 2 && tp === 2 && tr === 1){ target = cb; break; }
      }
      if(target){
        if(Array.isArray(target.trades) && target.trades.length) return target.trades;
        var pp = target.perPeriod ? (target.perPeriod.BUILD || target.perPeriod.build) : null;
        if(pp){
          if(Array.isArray(pp.trades) && pp.trades.length) return pp.trades;
          var out = [];
          for(var k in pp){ if(Object.prototype.hasOwnProperty.call(pp, k) && pp[k] && Array.isArray(pp[k].trades)) out = out.concat(pp[k].trades); }
          if(out.length) return out;
        }
        return [];
      }
      if(combos.length > 1){ return []; }
      if(Array.isArray(combos[0].trades) && combos[0].trades.length) return combos[0].trades;
    }
    if(Array.isArray(r.trades) && r.trades.length) return r.trades;
    if(Array.isArray(r.allTrades) && r.allTrades.length) return r.allTrades;
    if(Array.isArray(r.buildTrades) && r.buildTrades.length) return r.buildTrades;
    return [];
  }
  function runBuildBacktest(){
    var hunt = getHunt();
    if(!hunt || typeof hunt.runHunt !== "function"){ log("BUILD BACKTEST FAIL — DJTECH_HUNT.runHunt hindi nakita. lastTrades mananatiling []."); return []; }
    if(!prePassed || !lastCandles || !lastCandles.length || !lastStrategy){ log("BUILD BACKTEST FAIL — walang PRE / candles / strategy. Mag-RUN PRE CHECK muna."); return []; }
    try{
      log("BUILD BACKTEST — runHuntDirect lang (iisang HUNT path, cloned inputs, sa AutoRun.js). Tatakbo yung Strategy.json grid, pero 1 combo lang kukunin: SL 2 / TP 2 / Trail 1, BUILD 2022-01-01 to 2024-12-31, 5 coins. Hindi to HUNT — hindi sumusulat sa HUNT box / lastHuntResult.");
      var r = runHuntDirect(cloneStrategy(lastStrategy));
      var trades = collectTradesFromHunt(r);
      if(!trades.length){
        var core = getCore();
        if(core && typeof core.runOne === "function"){
          log("BUILD BACKTEST — Hunt summary-only (walang trades), fallback sa DJTECH_CORE.runOne per coin (SL 2 / TP 2 / Trail 1).");
          for(var qi = 0; qi < HUNT_COINS.length; qi++){
            try{
              var coinCandles = lastCandles.filter(function(c){ return (c.coin || c.symbol) === HUNT_COINS[qi]; });
              var cr = core.runOne({ candles: coinCandles, strategy: cloneStrategy(lastStrategy), config: lastConfig, coin: HUNT_COINS[qi], sl: 2, tp: 2, trail: 1, from: BUILD_FROM, to: BUILD_TO });
              var ct = (cr && Array.isArray(cr.trades)) ? cr.trades : (Array.isArray(cr) ? cr : []);
              if(ct.length) trades = trades.concat(ct);
            }catch(e){}
          }
        }
      }
      lastTrades = trades || [];
      log("BUILD BACKTEST DONE — Trades: " + lastTrades.length + (lastTrades.length ? " (hindi na 0)" : " — 0 pa rin, tingnan ang Hunt result / Core."));
      return lastTrades;
    }catch(e){ log("BUILD BACKTEST FAIL — error: " + (e && e.message ? e.message : e)); return []; }
  }
  function debugInput(){ return { trades: lastTrades || [], candles: lastCandles || [], config: getConfig(), strategy: lastStrategy || {}, pre: lastPreResult || null, preResult: lastPreResult || null }; }
  function showDebugResult(name, result){ if(!result || typeof result !== "object"){ setDebug("fail", "DEBUG: FAIL — " + name + " walang balik"); dlog("DEBUG FAIL — " + name + ": walang balik mula sa DJTECH_DEBUG."); return; } var pass = result.pass === true; var errs = Array.isArray(result.errors) ? result.errors : []; if(pass){ setDebug("pass", "DEBUG: PASS — " + name); dlog("DEBUG PASS — " + name + ": " + JSON.stringify(result)); } else { setDebug("fail", "DEBUG: FAIL — " + name); dlog("DEBUG FAIL — " + name + ": errors=" + JSON.stringify(errs) + " full=" + JSON.stringify(result)); } }
  function fmtNum(v){ if(v === null || v === undefined) return "(wala)"; if(typeof v === "number" && !isFinite(v)) return String(v); if(typeof v === "number") return v.toFixed(4); return String(v); }
  function fmtMoney(v){ if(v === null || v === undefined || typeof v !== "number" || !isFinite(v)) return "(wala)"; var s = v.toFixed(2); return s.replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
// END FILE: Js/NewbuilderUI.js