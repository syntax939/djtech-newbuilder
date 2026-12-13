"use strict";
/* Newbuilder.js — BUILD LANG — FINAL PLAN — Strategy14-MIX12 LOCKED */
/* BASE: Strategy.json lookback 48, signal 48-H1-breakout, H1, session 08-22, coins BTC ETH SOL XRP BNB */
/* BASE_GRID: sl [4.5,4.5,4.5], tp [6.25,6.5,6.75], trail [1.5,1.55,1.6] */
/* HUWAG GALAWIN: Pass rules, Strategy14-MIX12 LOCKED, HUNT logic, TOP 1 sort, Monthly Income, COPY, fetch, buttons, header, tabs, HUNT box, Right box, 1 STATUS LINE */

var HUNT_COINS = ["BTC","ETH","SOL","XRP","BNB"];
var lastCandles = [], lastStrategy = null, lastConfig = {}, lastPreResult = null;
var lastDetHash = "", lastDetError = "", lastHuntText = "", lastAutoText = "";
var huntBusy = false, autoRunning = false, prePassed = false;
var huntResultCache = {}, candleCacheId = "";
var huntBox = null, rightReportBox = null, oneStatusLine = null;
var btnCopyHunt = null, btnCopyHuntTop = null, huntDoneResolver = null;

function isNumB(v){ return typeof v === "number" && isFinite(v); }
function log(m){ try{ if(typeof console !== "undefined") console.log(m); }catch(e){} }
function setHunt(status, msg){
  try{ if(oneStatusLine) oneStatusLine.textContent = msg; }catch(e){}
  try{ if(typeof document !== "undefined" && document.getElementById){ var el = document.getElementById("statusLine"); if(el) el.textContent = msg; } }catch(e){}
  // FIX 1: bukod sa statusLine, i-append din sa huntBox / LOGS box — bagong line, huwag burahin yung luma.
  try{
    var lb = huntBox;
    if(!lb && typeof document !== "undefined"){ lb = document.getElementById("huntBox") || document.getElementById("logsBox") || document.getElementById("LOGS_BOX") || document.getElementById("logs-box") || document.getElementById("hunt-box"); }
    if(lb){
      var line = String(msg == null ? "" : msg);
      if("value" in lb && typeof lb.value === "string"){ lb.value = lb.value ? (lb.value + "\n" + line) : line; try{ lb.scrollTop = lb.scrollHeight; }catch(e){} }
      else { lb.textContent = lb.textContent ? (lb.textContent + "\n" + line) : line; try{ lb.scrollTop = lb.scrollHeight; }catch(e){} }
    }
  }catch(e){}
}
function fmtNum(v){ if(v===null||v===undefined) return "(wala)"; if(typeof v==="number" && !isFinite(v)) return String(v); if(typeof v==="number") return v.toFixed(4); return String(v); }
function cloneStrategy(s){ return JSON.parse(JSON.stringify(s || {})); }
function deepCloneKeepFn(v){
  if(Array.isArray(v)) return v.map(deepCloneKeepFn);
  if(v && typeof v === "object"){ var o={}; for(var k in v){ if(Object.prototype.hasOwnProperty.call(v,k)) o[k]=deepCloneKeepFn(v[k]); } return o; }
  return v;
}
function getHunt(){ return (typeof window!=="undefined" && window.DJTECH_HUNT) ? window.DJTECH_HUNT : null; }
function totalMonthsInfo(){ return { months: 59 }; }
function updateDeterminismHash(){}

/* ---------- PRE — FIX 2: PRE MAG-LOAD + PER-COIN + TIMEOUT 15s ---------- */
function fetchWithTimeout(url, ms){
  var timeoutMs = ms || 15000;
  return new Promise(function(resolve, reject){
    var done=false, timer=null, ctrl=null;
    try{
      if(typeof AbortController !== "undefined"){ ctrl = new AbortController(); }
      timer = setTimeout(function(){
        if(done) return; done=true;
        try{ if(ctrl) ctrl.abort(); }catch(e){}
        var err = new Error("TIMEOUT after "+timeoutMs+"ms: "+url); err.name="TimeoutError"; reject(err);
      }, timeoutMs);
      var opts = { cache:"no-store" };
      if(ctrl) opts.signal = ctrl.signal;
      fetch(url, opts).then(function(r){
        if(done) return; done=true; clearTimeout(timer); resolve(r);
      }, function(e){
        if(done) return; done=true; clearTimeout(timer); reject(e);
      });
    }catch(e){ if(timer) clearTimeout(timer); reject(e); }
  });
}
function loadScriptOnce(src){
  return new Promise(function(resolve){
    try{
      if(typeof document === "undefined"){ resolve(false); return; }
      var ex = document.querySelector('script[src="'+src+'"]');
      if(ex){ resolve(true); return; }
      var done=false;
      var timer=setTimeout(function(){ if(done) return; done=true; resolve(false); }, 15000);
      var sc = document.createElement("script");
      sc.src = src;
      sc.onload = function(){ if(done) return; done=true; clearTimeout(timer); resolve(true); };
      sc.onerror = function(){ if(done) return; done=true; clearTimeout(timer); resolve(false); };
      document.head.appendChild(sc);
    }catch(e){ resolve(false); }
  });
}
async function fetchJSONFirst(urls){
  for(var i=0;i<urls.length;i++){
    try{
      var r = await fetchWithTimeout(urls[i], 15000);
      if(!r.ok) continue;
      var j = await r.json();
      if(j) return j;
    }catch(e){
      if(e && e.name==="TimeoutError"){ throw e; }
    }
  }
  return null;
}
function normalizeCandles(raw){
  if(Array.isArray(raw)) return raw;
  if(raw && Array.isArray(raw.candles)) return raw.candles;
  if(raw && Array.isArray(raw.data)) return raw.data;
  if(raw && raw.BTC && Array.isArray(raw.BTC)) {
    var out=[];
    ["BTC","ETH","SOL","XRP","BNB"].forEach(function(c){ (raw[c]||[]).forEach(function(b){ var nb=Object.assign({},b); nb.coin=c; out.push(nb); }); });
    return out;
  }
  return [];
}
async function runPre(){
  if(prePassed && lastCandles && lastCandles.length && lastStrategy) return true;
  setHunt("idle","PRE LOADING...");
  try{
    var strat = null;
    try{ strat = await fetchJSONFirst(["Strategy/Strategy.json","../Strategy/Strategy.json","Strategy.json","./Strategy/Strategy.json"]); }
    catch(e){ if(e && e.name==="TimeoutError"){ setHunt("fail","PRE FAIL — Strategy timeout 15s"); log("PRE FAIL — Strategy timeout 15s"); prePassed=false; return false; } throw e; }
    if(!strat || !strat.grid){ setHunt("fail","PRE FAIL — kulang Strategy.json"); log("PRE FAIL — kulang Strategy.json"); prePassed=false; return false; }
    if(typeof window!=="undefined" && !window.DJTECH_SIGNAL){ var sigOk = await loadScriptOnce("Js/Signal.js"); if(!sigOk) sigOk = await loadScriptOnce("../Js/Signal.js"); if(!sigOk){ setHunt("fail","PRE FAIL — Signal timeout 15s / load fail"); log("PRE FAIL — Signal timeout 15s / load fail"); prePassed=false; return false; } }
    if(typeof window!=="undefined" && !window.DJTECH_SYSTEM){ var sysOk = await loadScriptOnce("Js/System.js"); if(!sysOk) sysOk = await loadScriptOnce("../Js/System.js"); if(!sysOk){ setHunt("fail","PRE FAIL — System timeout 15s / load fail"); log("PRE FAIL — System timeout 15s / load fail"); prePassed=false; return false; } }
    var sig = (typeof window!=="undefined") ? window.DJTECH_SIGNAL : null;
    var sys = (typeof window!=="undefined") ? window.DJTECH_SYSTEM : null;
    if(!sig || !sys){ setHunt("fail","PRE FAIL — kulang Signal / System"); log("PRE FAIL — kulang Signal / System"); prePassed=false; return false; }
    // CANDLES: PER-COIN, tulad ng Hunt.js. Plural nag-400. Singular, 1 coin per fetch. YYYY-MM-DD lang.
    var from="2022-01-01", to="2026-11-30";
    var candles=[];
    var coinList=["BTC","ETH","SOL","XRP","BNB"];
    for(var ci2=0; ci2<coinList.length; ci2++){
      var cCoin=coinList[ci2];
      var cUrl="PHP/candles.php?action=candles&from="+from+"&to="+to+"&coin="+cCoin;
      var cRaw=null;
      try{
        var cRes=null;
        try{ cRes=await fetchWithTimeout(cUrl, 15000); }
        catch(e){ if(e && e.name==="TimeoutError"){ setHunt("fail","PRE FAIL — candles "+cCoin+" timeout 15s"); log("PRE FAIL — candles "+cCoin+" timeout 15s"); prePassed=false; return false; } throw e; }
        if(!cRes || !cRes.ok){ setHunt("fail","PRE FAIL — candles "+cCoin+" fetch "+(cRes?cRes.status:"no response")); log("PRE FAIL — candles "+cCoin+" fetch "+(cRes?cRes.status:"no response")); prePassed=false; return false; }
        var cTxt=await cRes.text();
        try{ cRaw=JSON.parse(cTxt); }catch(e){ cRaw=null; }
      }catch(e){
        if(prePassed===false) return false;
        setHunt("fail","PRE FAIL — candles "+cCoin+" fetch error"); log("PRE FAIL — candles "+cCoin+" fetch error: "+(e&&e.message?e.message:e)); prePassed=false; return false;
      }
      var cArr=normalizeCandles(cRaw);
      if(!cArr || !cArr.length){
        setHunt("fail","PRE FAIL — candles "+cCoin+" 0");
        log("PRE FAIL — candles "+cCoin+" 0");
        prePassed=false; return false;
      }
      for(var cj2=0; cj2<cArr.length; cj2++){ var nb=Object.assign({}, cArr[cj2]); nb.coin=cCoin; candles.push(nb); }
      setHunt("idle","PRE — "+cCoin+" candles "+cArr.length+" OK");
    }
    if(!candles || !candles.length){ setHunt("fail","PRE FAIL — kulang candles (0)"); log("PRE FAIL — kulang candles"); prePassed=false; return false; }
    lastStrategy = strat;
    lastCandles = candles;
    lastConfig = { strategy:strat, signal:sig, system:sys, coins:HUNT_COINS.slice(), from:from, to:to, candlesFetch:"per-coin" };
    lastPreResult = { ok:true, strategy:strat, signal:sig, system:sys, candles:candles.length, from:from, to:to };
    candleCacheId = from+"|"+to+"|per-coin:BTC,ETH,SOL,XRP,BNB|"+candles.length;
    prePassed = true;
    setHunt("idle","PRE PASS — candles "+candles.length+" | READY");
    return true;
  }catch(e){
    prePassed=false;
    setHunt("fail","PRE FAIL — "+(e && e.message ? e.message : e));
    log("PRE FAIL — "+(e && e.message ? e.message : e));
    return false;
  }
}

/* ---------- 1. RUIN fix ---------- */
function periodPassOf(cb, period){ return !!(cb && cb.perPeriod && cb.perPeriod[period] && cb.perPeriod[period].periodPass === true); }
function passCountOf(cb, period){ var pp = cb && cb.perPeriod ? cb.perPeriod[period] : null; return pp && isNumB(pp.passCount) ? pp.passCount : 0; }
function screenFinalPass(cb){
  var b = periodPassOf(cb,"BUILD"), v = periodPassOf(cb,"VALIDATE"), r = periodPassOf(cb,"ROBUSTNESS");
  var ruin = false;
  if(cb && (cb.ruin===true || cb.RUIN===true)) ruin = true;
  if(cb && cb.perPeriod){ ["BUILD","VALIDATE","ROBUSTNESS"].forEach(function(p){ var pp=cb.perPeriod[p]; if(pp && pp.ruin===true) ruin=true; }); }
  return { buildPass:b, validatePass:v, robustnessPass:r, ruin:ruin, finalPass:(b===true && v===true && r===true && !ruin) };
}

/* ---------- BUILD-only helpers ---------- */
function comboKey(sl,tp,trail){ return sl+"|"+tp+"|"+String(trail); }
function topKey(t){ return t ? (t.sl+"|"+t.tp+"|"+String(t.trail)) : "(wala)"; }
function round2(v){ return Math.round(v*100)/100; }
function buildEndFundOf(cb){ var pp=cb && cb.perPeriod ? cb.perPeriod.BUILD : null; if(pp && isNumB(pp.equityEnd)) return pp.equityEnd; return null; }
function buildMaxDDOf(cb){ var pp=cb && cb.perPeriod ? cb.perPeriod.BUILD : null; if(pp && isNumB(pp.maxDDPesos)) return pp.maxDDPesos; if(pp && isNumB(pp.MaxDD)) return pp.MaxDD; return 0; }
function medianOf(a){ var s=a.slice().sort(function(x,y){return x-y;}); var m=Math.floor(s.length/2); return s.length%2 ? s[m] : (s[m-1]+s[m])/2; }
function buildMetrics(cb){
  var pp = cb && cb.perPeriod ? cb.perPeriod.BUILD : null;
  if(!pp) return { complete:false };
  var nets=[];
  for(var i=0;i<HUNT_COINS.length;i++){ var s=pp[HUNT_COINS[i]]; if(!s || !isNumB(s.NetR)) return { complete:false }; nets.push(s.NetR); }
  var prof=0; for(var j=0;j<nets.length;j++){ if(nets[j]>0) prof++; }
  var bef=buildEndFundOf(cb); if(bef===null) return { complete:false };
  return { complete:true, key:comboKey(cb.sl,cb.tp,cb.trail), buildPass:pp.periodPass===true, buildNetR:isNumB(pp.NetR)?pp.NetR:0, buildEndFund:bef, buildMaxDD:buildMaxDDOf(cb), passCount:isNumB(pp.passCount)?pp.passCount:0, profitableCoins:prof, medianNetR:medianOf(nets), worstNetR:Math.min.apply(null,nets) };
}

/* ---------- 2. MIX center galing r.combos + perPeriod.BUILD.equityEnd ---------- */
var BASE_GRID = { sl:[4.5,4.5,4.5], tp:[6.25,6.5,6.75], trail:[1.5,1.55,1.6] };
function dedupeGrid(g){ function uq(a){ if(!Array.isArray(a)) return []; var o=[],seen={}; for(var i=0;i<a.length;i++){ var k=String(a[i]); if(seen[k]) continue; seen[k]=true; o.push(a[i]); } return o; } g=g||{}; return { sl:uq(g.sl), tp:uq(g.tp), trail:uq(g.trail) }; }
function dedupeCombos(list){ var o=[],seen={}; for(var i=0;i<list.length;i++){ var cb=list[i]; if(!cb) continue; var k=comboKey(cb.sl,cb.tp,cb.trail); if(seen[k]) continue; seen[k]=true; o.push(cb); } return o; }
function huntStrategy(s){ var ns=cloneStrategy(s||{}); ns.grid=dedupeGrid(BASE_GRID); return ns; }
function gridCenterOf(strategy){
  var g=strategy && strategy.grid; if(!g || !Array.isArray(g.sl) || !Array.isArray(g.tp) || !Array.isArray(g.trail)) return null;
  function c(a){ if(!a.length) return null; if(a.length===1) return a[0]; return a[Math.floor(a.length/2)]; }
  var a=c(g.sl), b=c(g.tp), d=c(g.trail); if(a===null||b===null||d===null) return null; return { sl:a, tp:b, trail:d };
}

/* ---------- 3. BUILD-only Stability Ranking ---------- */
function stabilityRank(combos){
  var ranked=[];
  for(var i=0;i<combos.length;i++){ var m=buildMetrics(combos[i]); if(m.complete) ranked.push({ cb:combos[i], m:m }); }
  ranked.sort(function(a,b){
    if(a.m.passCount!==b.m.passCount) return b.m.passCount-a.m.passCount;
    if(a.m.profitableCoins!==b.m.profitableCoins) return b.m.profitableCoins-a.m.profitableCoins;
    if(a.m.medianNetR!==b.m.medianNetR) return b.m.medianNetR-a.m.medianNetR;
    if(a.m.worstNetR!==b.m.worstNetR) return b.m.worstNetR-a.m.worstNetR;
    return a.m.key<b.m.key?-1:1;
  });
  return ranked;
}
function isBetterStability(a,b){
  if(a.passCount!==b.passCount) return a.passCount>b.passCount;
  if(a.profitableCoins!==b.profitableCoins) return a.profitableCoins>b.profitableCoins;
  if(a.medianNetR!==b.medianNetR) return a.medianNetR>b.medianNetR;
  if(a.worstNetR!==b.worstNetR) return a.worstNetR>b.worstNetR;
  return a.key<b.key;
}

/* ---------- 5. TOP 3 centers ---------- */
function top3Centers(combos){
  var c1=null,c2=null,c3=null;
  for(var i=0;i<combos.length;i++){ var cb=combos[i]; var m=buildMetrics(cb); if(!m.complete) continue;
    if(!c1 || m.buildEndFund>buildMetrics(c1).buildEndFund || (m.buildEndFund===buildMetrics(c1).buildEndFund && m.key<buildMetrics(c1).key)) c1=cb;
    if(!c2 || isBetterStability(m,buildMetrics(c2))) c2=cb;
    if(!c3 || m.buildMaxDD<buildMetrics(c3).buildMaxDD || (m.buildMaxDD===buildMetrics(c3).buildMaxDD && m.key<buildMetrics(c3).key)) c3=cb;
  }
  var out=[],seen={};
  [{cb:c1,kind:"C1 Profit"},{cb:c2,kind:"C2 Stability"},{cb:c3,kind:"C3 Lowest MaxDD"}].forEach(function(p){
    if(!p.cb) return; var k=comboKey(p.cb.sl,p.cb.tp,p.cb.trail); if(seen[k]) return; seen[k]=true; out.push({ cb:p.cb, m:buildMetrics(p.cb), kind:p.kind });
  });
  return out;
}

/* ---------- 4. Neighborhood + ISOLATED ---------- */
function neighborhoodCheck(gridResults){
  var iso={};
  for(var gi=0;gi<gridResults.length;gi++){
    var gr=gridResults[gi]; if(!gr.center) continue;
    var cKey=comboKey(gr.center.sl,gr.center.tp,gr.center.trail);
    var centerCb=null, neighbors=[];
    for(var ci=0;ci<gr.combos.length;ci++){ var cb=gr.combos[ci]; if(comboKey(cb.sl,cb.tp,cb.trail)===cKey) centerCb=cb; else neighbors.push(cb); }
    if(!centerCb || !neighbors.length) continue;
    var cM=buildMetrics(centerCb); if(!cM.complete || !(cM.buildNetR>0)) continue;
    var nPass=0; for(var ni=0;ni<neighbors.length;ni++){ var nM=buildMetrics(neighbors[ni]); if(nM.complete && nM.buildPass) nPass++; }
    if(nPass/neighbors.length < 1/3){ iso[cKey]={ center:gr.center, neighborsTotal:neighbors.length, neighborsPass:nPass }; }
  }
  return iso;
}

/* ---------- MIX grid + QA ---------- */
function buildMixGrid(top1, lockedSL){
  var tpC=top1.tp, trC=top1.trail;
  var tp0=round2(tpC-0.25); if(tp0<=0) tp0=0.25;
  var tp=[tp0,round2(tpC),round2(tpC+0.25)];
  var trail;
  if(trC===null||trC===undefined){ trail=[null,null,null]; }
  else { var tr0=round2(trC-0.05); if(tr0<0.05) tr0=0.05; trail=[tr0,round2(trC),round2(trC+0.05)]; }
  return { sl:[lockedSL,lockedSL,lockedSL], tp:tp, trail:trail };
}
function mixQACheck(newStrat, baseStrat){
  var errs=[]; var g=newStrat.grid||{};
  if(!Array.isArray(g.sl)||g.sl.length!==3) errs.push("grid.sl hindi array ng 3");
  if(!Array.isArray(g.tp)||g.tp.length!==3) errs.push("grid.tp hindi array ng 3");
  if(!Array.isArray(g.trail)||g.trail.length!==3) errs.push("grid.trail hindi array ng 3");
  if(newStrat.timeframe!==baseStrat.timeframe) errs.push("timeframe nagbago");
  if(newStrat.signal!==baseStrat.signal) errs.push("signal nagbago");
  if(newStrat.lookback!==baseStrat.lookback) errs.push("lookback nagbago");
  if(newStrat.trend!==baseStrat.trend) errs.push("trend nagbago");
  if(newStrat.session!==baseStrat.session) errs.push("session nagbago");
  if(JSON.stringify(newStrat.coins||[])!==JSON.stringify(baseStrat.coins||[])) errs.push("coins nagbago");
  return { pass:errs.length===0, errors:errs };
}

/* ---------- HUNT direct ---------- */
function runHuntDirect(strategy){
  var hunt=getHunt(); if(!hunt || typeof hunt.runHunt!=="function"){ log("DJTECH_HUNT.runHunt hindi nakita."); return null; }
  var hKey="";
  try{ hKey=JSON.stringify(strategy||{})+"|candleCacheId="+candleCacheId+"|detHash="+(lastDetHash||"")+"|config="+JSON.stringify(lastConfig||{}); }catch(e){ hKey=""; }
  if(hKey && huntResultCache[hKey]){ var c=deepCloneKeepFn(huntResultCache[hKey]); if(c && Array.isArray(c.combos)) c.combos=dedupeCombos(c.combos); return c; }
  try{
    var hr=hunt.runHunt({ candles:deepCloneKeepFn(lastCandles), strategy:deepCloneKeepFn(strategy), signal:deepCloneKeepFn(window.DJTECH_SIGNAL), system:deepCloneKeepFn(window.DJTECH_SYSTEM), config:deepCloneKeepFn(lastConfig), coins:HUNT_COINS.slice(), pre:deepCloneKeepFn(lastPreResult) });
    if(hr && Array.isArray(hr.combos)) hr.combos=dedupeCombos(hr.combos);
    if(hKey && hr && typeof hr==="object"){ if(Object.keys(huntResultCache).length>=50) huntResultCache={}; huntResultCache[hKey]=deepCloneKeepFn(hr); }
    return hr;
  }catch(e){ log("HUNT error: "+(e&&e.message?e.message:e)); return null; }
}

/* ---------- 10. Flow: PRE -> BUILD HUNT -> BUILD ranking -> MIX (BUILD lang) -> FREEZE -> SCREENING ---------- */
/* ---------- 9. Budget: max 5 rounds, max 27 / round ---------- */
/* ---------- 7. Status: FINAL PASS FOUND / NO FINAL PASS FOUND / NO ELIGIBLE CANDIDATES ---------- */
/* ---------- 8. FINAL = report lang, hindi kasama sa PASS ---------- */
async function runAuto(){
  if(huntBusy) return false;
  huntBusy=true; autoRunning=true;
  try{
    var runId="AUTO-"+new Date().toISOString().replace(/[:.]/g,"-");
    setHunt("idle","AUTO RUN TUMATAKBO... PRE -> Round 1/5");
    await new Promise(function(r){ setTimeout(r,50); });
    if(!prePassed || !lastCandles || !lastCandles.length || !lastStrategy){
      var preOk=false; try{ preOk=await runPre(); }catch(e){ preOk=false; }
      if(!preOk || !prePassed){ setHunt("fail","AUTO RUN TAPOS — PRE FAIL | rounds 0/5"); return false; }
    }
    var baseStrategy=huntStrategy(lastStrategy);
    var lockedSL=baseStrategy.grid.sl[0];
    var baseCenter=gridCenterOf(baseStrategy);
    var rounds=0, stopReason="", autoStatus="RUNNING";
    var prevTop1Key=null, sameStreak=0;
    var shortlist=[], shortlistKeys={}, frozenCombos={}, dataIncomplete=false, roundLines=[], screenLines=[];
    var roundCenters=null, lastTestedGrid=null, lastTestedRound=0, bestPass=null, finalPassCount=0;
    while(rounds<5){
      rounds++;
      if(window.DJTECH_CONTROL && window.DJTECH_CONTROL.state && window.DJTECH_CONTROL.state.stop){ autoStatus="STOPPED BY USER"; stopReason="STOPPED BY USER"; break; }
      var gridStrategies=[], centersUsedKeys=[];
      if(rounds===1){ gridStrategies.push({ strategy:cloneStrategy(baseStrategy), center:baseCenter }); if(baseCenter) centersUsedKeys.push(comboKey(baseCenter.sl,baseCenter.tp,baseCenter.trail)); }
      else{
        for(var ci=0;ci<roundCenters.length;ci++){
          var ng=buildMixGrid(roundCenters[ci],lockedSL);
          var ns=cloneStrategy(baseStrategy); ns.grid=ng;
          if(!mixQACheck(ns,baseStrategy).pass) continue;
          gridStrategies.push({ strategy:ns, center:roundCenters[ci] });
          centersUsedKeys.push(comboKey(roundCenters[ci].sl,roundCenters[ci].tp,roundCenters[ci].trail));
        }
      }
      if(!gridStrategies.length){ stopReason="SEARCH Round "+rounds+": walang valid center grid (MIX QA FAIL lahat)"; autoStatus="NO FINAL PASS FOUND"; break; }
      setHunt("idle","AUTO RUN TUMATAKBO... Round "+rounds+"/5");
      await new Promise(function(r){ setTimeout(r,50); });
      var gridResults=[], merged=[], mergedKeys={};
      for(var gi=0;gi<gridStrategies.length;gi++){
        var gs=gridStrategies[gi];
        lastTestedGrid=gs.strategy && gs.strategy.grid ? JSON.parse(JSON.stringify(gs.strategy.grid)) : null; lastTestedRound=rounds;
        var nr=runHuntDirect(gs.strategy); if(!nr || !nr.combos || !nr.combos.length) continue;
        gridResults.push({ center:gs.center, strategy:gs.strategy, combos:nr.combos });
        for(var cj=0;cj<nr.combos.length;cj++){ var cb=nr.combos[cj]; var ck=comboKey(cb.sl,cb.tp,cb.trail); if(!mergedKeys[ck]){ mergedKeys[ck]=true; merged.push(cb); } }
      }
      if(!merged.length){ stopReason="SEARCH Round "+rounds+": walang combos"; autoStatus="NO FINAL PASS FOUND"; break; }
      var incomplete=null; for(var di=0;di<merged.length;di++){ if(!buildMetrics(merged[di]).complete){ incomplete=merged[di]; break; } }
      if(incomplete){ stopReason="DATA INCOMPLETE — walang per-coin BUILD NetR para sa combo SL "+incomplete.sl+" / TP "+incomplete.tp+" / Trail "+String(incomplete.trail); autoStatus="DATA INCOMPLETE"; dataIncomplete=true; break; }
      /* BUILD-only ranking + neighborhood — VALIDATE/ROBUSTNESS/FINAL, hindi binabasa dito */
      var stabilityOrdered=stabilityRank(merged);
      var iso=neighborhoodCheck(gridResults);
      var eligible=merged.filter(function(cb){ return !iso[comboKey(cb.sl,cb.tp,cb.trail)]; });
      var top3=top3Centers(eligible);
      var bpCount=0; for(var bc=0;bc<merged.length;bc++){ if(buildMetrics(merged[bc]).buildPass) bpCount++; }
      var rLine="SEARCH ROUND "+rounds+": combos "+merged.length+" (max "+(gridStrategies.length*9)+") | BUILD PASS "+bpCount+" | centers "+gridStrategies.length;
      roundLines.push(rLine);
      for(var si=0;si<top3.length;si++){ var sc=top3[si].cb; var sKey=comboKey(sc.sl,sc.tp,sc.trail); if(!shortlistKeys[sKey]){ shortlistKeys[sKey]=true; shortlist.push({ sl:sc.sl, tp:sc.tp, trail:sc.trail }); frozenCombos[sKey]=JSON.parse(JSON.stringify(sc)); } }
      if(!top3.length){ stopReason="SEARCH Round "+rounds+": walang TOP 3 centers (lahat ISOLATED o walang combos)"; autoStatus="NO ELIGIBLE CANDIDATES"; break; }
      var top1=top3[0].cb;
      if(topKey(top1)===prevTop1Key) sameStreak++; else sameStreak=0;
      prevTop1Key=topKey(top1);
      if(sameStreak>=2){ stopReason="bagong TOP 1 same na sa lumang TOP 1, 2 beses sunod"; autoStatus="SAFETY STOP"; break; }
      var nextCenterKeys=top3.map(function(t){ return comboKey(t.cb.sl,t.cb.tp,t.cb.trail); }).sort();
      var usedSorted=centersUsedKeys.slice().sort();
      if(JSON.stringify(nextCenterKeys)===JSON.stringify(usedSorted)){ stopReason="bagong grid same na sa lumang grid"; autoStatus="SAFETY STOP"; break; }
      if(rounds>=5){ stopReason="max 5 rounds"; autoStatus="NO FINAL PASS FOUND"; break; }
      roundCenters=top3.map(function(t){ return { sl:t.cb.sl, tp:t.cb.tp, trail:t.cb.trail }; });
    }
    /* ---------- 6. FREEZE -> saka lang VALIDATE + ROBUSTNESS screening ---------- */
    if(dataIncomplete){ screenLines.push("SCREENING: ni-skip — DATA INCOMPLETE."); }
    for(var fi=0;fi<shortlist.length && !dataIncomplete;fi++){
      var cand=shortlist[fi]; var cKey=comboKey(cand.sl,cand.tp,cand.trail); var ccb=frozenCombos[cKey];
      if(!ccb){ screenLines.push("SCREEN "+(fi+1)+": SL "+cand.sl+" / TP "+cand.tp+" / Trail "+String(cand.trail)+" — walang frozen combo."); continue; }
      var sp=screenFinalPass(ccb); var bM=buildMetrics(ccb);
      screenLines.push("SCREEN "+(fi+1)+": SL "+cand.sl+" / TP "+cand.tp+" / Trail "+String(cand.trail)+" | BUILD End Fund: "+fmtNum(bM.complete?bM.buildEndFund:0)+" | BUILD "+passCountOf(ccb,"BUILD")+"/5 "+(sp.buildPass?"PASS":"FAIL")+" | VALIDATE "+passCountOf(ccb,"VALIDATE")+"/5 "+(sp.validatePass?"PASS":"FAIL")+" | ROBUSTNESS "+passCountOf(ccb,"ROBUSTNESS")+"/5 "+(sp.robustnessPass?"PASS":"FAIL")+" | RUIN: "+(sp.ruin?"YES":"NO")+" | FINAL PASS: "+(sp.finalPass?"YES":"NO"));
      if(sp.finalPass){ finalPassCount++; var befS=buildEndFundOf(ccb); if(befS!==null && (!bestPass || befS>buildEndFundOf(bestPass))) bestPass=ccb; }
    }
    var passStrategy=null;
    if(dataIncomplete){ autoStatus="DATA INCOMPLETE"; }
    else if(bestPass){
      autoStatus="FINAL PASS FOUND"; stopReason=stopReason ? ("SEARCH: "+stopReason+" | SCREENING: FINAL PASS FOUND") : "FINAL PASS FOUND";
      passStrategy=cloneStrategy(baseStrategy);
      passStrategy.grid={ sl:[bestPass.sl,bestPass.sl,bestPass.sl], tp:[bestPass.tp,bestPass.tp,bestPass.tp], trail:[bestPass.trail,bestPass.trail,bestPass.trail] };
    } else if(autoStatus==="RUNNING" || autoStatus==="NO FINAL PASS FOUND" || autoStatus==="SAFETY STOP"){
      if(autoStatus==="RUNNING") autoStatus="NO FINAL PASS FOUND";
      if(autoStatus==="NO FINAL PASS FOUND" && !stopReason) stopReason="SCREENING: walang FINAL PASS";
      if(autoStatus==="NO FINAL PASS FOUND") stopReason=stopReason+" | SCREENING: walang FINAL PASS";
    }
    var sumLines=[];
    sumLines.push(""); sumLines.push("AUTO RUN — BUILD-ONLY SEARCH + FREEZE + SCREENING — DONE"); sumLines.push("Test run ID: "+runId);
    sumLines.push("Determinism hash: "+(lastDetHash||("FAIL — "+(lastDetError||"walang hash"))));
    sumLines.push("AUTO RUN status: "+autoStatus+" | search rounds: "+rounds+" / 5 | stop: "+(stopReason||"(wala)"));
    sumLines.push("SEARCH PHASE (BUILD lang):"); roundLines.forEach(function(l){ sumLines.push("  "+l); });
    sumLines.push("FROZEN SHORTLIST ("+shortlist.length+" candidate(s)):");
    shortlist.forEach(function(s){ sumLines.push("  SL "+s.sl+" / TP "+s.tp+" / Trail "+String(s.trail)); });
    sumLines.push("SCREENING PHASE (VALIDATE / ROBUSTNESS, frozen candidates lang):"); screenLines.forEach(function(l){ sumLines.push("  "+l); });
    if(bestPass){ sumLines.push("BEST FINAL PASS: SL "+bestPass.sl+" / TP "+bestPass.tp+" / Trail "+String(bestPass.trail)); sumLines.push("FINAL STRATEGY (memory lang, HINDI pa naka-save sa Strategy.json): "+JSON.stringify(passStrategy)); }
    else if(dataIncomplete){ sumLines.push("DATA INCOMPLETE — hindi nag-screening."); sumLines.push("LAST TESTED GRID (hindi FINAL): "+(lastTestedGrid ? ("SEARCH Round "+lastTestedRound+" | "+JSON.stringify(lastTestedGrid)) : "(wala)")); }
    else if(autoStatus==="NO ELIGIBLE CANDIDATES"){ sumLines.push("NO ELIGIBLE CANDIDATES — walang TOP 3 (lahat ISOLATED o walang combos)."); }
    else { sumLines.push("NO FINAL PASS FOUND — walang frozen candidate na PASS sa BUILD + VALIDATE + ROBUSTNESS + !ruin."); sumLines.push("LAST TESTED GRID (hindi FINAL): "+(lastTestedGrid ? ("SEARCH Round "+lastTestedRound+" | "+JSON.stringify(lastTestedGrid)) : "(wala)")); }
    /* FINAL = report lang, hindi kasama sa PASS — nasa ibaba lang ng summary, hindi binilang sa screenFinalPass */
    lastAutoText=sumLines.join("\n");
    setHunt(autoStatus==="FINAL PASS FOUND"?"pass":"idle","AUTO RUN TAPOS — "+autoStatus+" | rounds "+rounds+"/5");
    return true;
  } finally { huntBusy=false; autoRunning=false; }
}

/* ---------- FIX: WIRE-UP RETRY + OVERRIDE + TEXT FALLBACK ---------- */
function pickEl(ids){
  if(typeof document === "undefined") return null;
  for(var i=0;i<ids.length;i++){ var el=document.getElementById(ids[i]); if(el) return el; }
  return null;
}
function findBtnByText(needle){
  if(typeof document === "undefined") return null;
  try{
    var btns = document.querySelectorAll("button");
    for(var i=0;i<btns.length;i++){
      var t = (btns[i].textContent || "").toUpperCase();
      if(t.indexOf(needle) !== -1) return btns[i];
    }
  }catch(e){}
  return null;
}
var _wireUpTried = 0, _wireUpTimer = null, _wireUpReadyLogged = false;
function wireUp(){
  huntBox = pickEl(["huntBox","HUNT_BOX","hunt-box","logsBox","LOGS_BOX","logs-box"]);
  rightReportBox = pickEl(["rightReportBox","rightBox","RIGHT_BOX","right-report-box"]);
  oneStatusLine = pickEl(["oneStatusLine","statusLine","STATUS_LINE","status-line","one-status-line"]);
  btnCopyHunt = pickEl(["btnCopyHunt","copyHunt","btn-copy-hunt"]);
  btnCopyHuntTop = pickEl(["btnCopyHuntTop","copyHuntTop","btn-copy-hunt-top"]);
  // 1. ID muna, pag wala — TEXT fallback sa lahat ng <button>
  var btnAuto = pickEl(["btnAutoRun","autoRunBtn","AUTO_RUN","btn-auto-run","auto-run","btnAuto","runAutoBtn"]);
  if(!btnAuto) btnAuto = findBtnByText("AUTO RUN");
  var btnPre = pickEl(["btnPreCheck","runPreCheckBtn","RUN_PRE_CHECK","btn-run-pre-check","preCheckBtn","btnPre","btnRunPre"]);
  if(!btnPre) btnPre = findBtnByText("RUN PRE CHECK");
  // 2. onclick = override — HINDI lang addEventListener, para ma-overwrite yung luma galing NewbuilderUI.js
  if(btnAuto){
    btnAuto.onclick = function(){
      setHunt("idle","AUTO RUN TUMATAKBO... Round 1/5");
      runAuto();
    };
  }
  if(btnPre){
    btnPre.onclick = function(){ runPre(); };
  }
  if(btnCopyHunt){
    btnCopyHunt.onclick = function(){
      var txt = (lastHuntText && lastHuntText.trim()) ? lastHuntText : lastAutoText;
      try{ if(txt && navigator.clipboard) navigator.clipboard.writeText(txt); }catch(e){}
    };
  }
  if(btnCopyHuntTop){
    btnCopyHuntTop.onclick = function(){
      var txt = (lastHuntText && lastHuntText.trim()) ? lastHuntText : lastAutoText;
      try{ if(txt && navigator.clipboard) navigator.clipboard.writeText(txt); }catch(e){}
    };
  }
  if(!_wireUpReadyLogged){ _wireUpReadyLogged = true; setHunt("idle","READY"); }
}
function wireUpRetry(){
  // 3. Ulitin kada 500ms, hanggang 10 beses — kahit late mag-load yung HTML, makakabit pa rin
  wireUp();
  _wireUpTried = 1;
  if(_wireUpTimer) clearInterval(_wireUpTimer);
  _wireUpTimer = setInterval(function(){
    _wireUpTried++;
    wireUp();
    if(_wireUpTried >= 10){ clearInterval(_wireUpTimer); _wireUpTimer = null; }
  }, 500);
}
if(typeof window!=="undefined"){
  window.DJTECH_NEWBUILDER = { runAuto:runAuto, runPre:runPre, screenFinalPass:screenFinalPass, buildMetrics:buildMetrics, stabilityRank:stabilityRank, neighborhoodCheck:neighborhoodCheck, top3Centers:top3Centers, buildMixGrid:buildMixGrid, mixQACheck:mixQACheck, runHuntDirect:runHuntDirect, wireUp:wireUp, wireUpRetry:wireUpRetry };
  window.runAuto = window.runAuto || runAuto;
  if(typeof document!=="undefined"){
    if(document.readyState==="loading"){ document.addEventListener("DOMContentLoaded", wireUpRetry); }
    else { wireUpRetry(); }
  }
}
if(typeof module!=="undefined" && module.exports){
  module.exports = { runAuto:runAuto, runPre:runPre, screenFinalPass:screenFinalPass, buildMetrics:buildMetrics, stabilityRank:stabilityRank, neighborhoodCheck:neighborhoodCheck, top3Centers:top3Centers, buildMixGrid:buildMixGrid, mixQACheck:mixQACheck, runHuntDirect:runHuntDirect };
}
