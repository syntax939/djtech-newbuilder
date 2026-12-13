<!-- START FILE: Js/Logger.js -->
<!-- PATH: C:\xampp\htdocs\djtech\newbuilder\Js\Logger.js -->
<!-- FILENAME LOCK: Js/Logger.js lang. Replace lang, huwag palitan. -->
<!-- FINAL NOTE (basahin ng 2nd AI nang hindi na kailangan buksan ibang files): -->
<!-- ANO GINAGAWA NG FILE NA TO: -->
<!--   Log lang. Sya lang pwedeng mag-save ng log. Walang ibang Js file pwedeng mag-save. -->
<!--   Ngayon, display lang yung HUNT log — pag refresh, burado. Walang record kung nagamit na yung strategy. -->
<!--   Kaya kailangan ng Logger: pag nagamit na yung strategy, may record — strategy hash, hunt run, per-trade. -->
<!--   Para malaman kung nagamit na yung strategy — hindi sya gumagawa ng strategy. -->
<!-- ANO BINABASA NYA: -->
<!--   Strategy object lang (pinapasa ng tumatawag, hindi nya binubuksan yung Strategy file mismo). -->
<!--   Hunt result object lang (pinapasa ng tumatawag — PASSING, CLOSEST, NetR, PF, combos). -->
<!--   Trade object lang (pinapasa ng tumatawag — coin, period, entry/exit, direction, sl/tp/trail, netR). -->
<!--   Determinism hash lang (pinapasa ng tumatawag — para sa logHuntRun, hindi nya kinocompute). -->
<!-- ANO HINDI NYA GINAGALAW: -->
<!--   Hindi nya binabago Hunt.js, Pre.js, Newbuilder.js, Strategy.json, Index.html, Config.js, Debug.js. -->
<!--   Walang compute ng ATR. Walang compute ng breakout. Walang baguhin sa Hunt/Pre. Log lang. -->
<!--   Walang fixed amount / fixed strategy numbers dito — column names lang, hindi values. -->
<!--   Walang Live.html, Merger, Updater, Fixer dito. List lang yung mga yun sa Index, hindi gagawin ngayon. -->
<!--   Walang PHP/logger.php dito — Logger.js lang. Yung PHP, next file pa. Pag wala pa yung PHP, HAYAAAN MUNA, hindi FAIL. -->
<!-- SYSTEM yung binubuo, hindi FINAL PASS. HUNT pa rin, hindi LOCK. Log lang ginagawa nito. -->
(function(){
  "use strict";

  var LOGGER_ENDPOINT = "PHP/logger.php";
  var FALLBACK_REASON = "PHP/logger.php wala pa — HAYAAAN MUNA, hindi FAIL";

  // Sorted-keys JSON.stringify — para stable yung hash kahit iba yung key order ng strategy object.
  function stableStringify(value){
    if(value === null || typeof value !== "object") return JSON.stringify(value);
    if(Array.isArray(value)){
      var parts = [];
      for(var i = 0; i < value.length; i++) parts.push(stableStringify(value[i]));
      return "[" + parts.join(",") + "]";
    }
    var keys = Object.keys(value).sort();
    var out = [];
    for(var k = 0; k < keys.length; k++){
      out.push(JSON.stringify(keys[k]) + ":" + stableStringify(value[keys[k]]));
    }
    return "{" + out.join(",") + "}";
  }

  function bytesToHex(bytes){
    var hex = "";
    for(var i = 0; i < bytes.length; i++){
      var h = bytes[i].toString(16);
      hex += (h.length === 1 ? "0" + h : h);
    }
    return hex;
  }

  // Sync fallback hash lang pag walang crypto.subtle (hal. non-secure context).
  // Deterministic pa rin, pero HINDI to yung SHA-256 — pang-fallback lang, at naka-log na fallback sya.
  function fallbackHash(text){
    var hash = 2166136261;
    for(var i = 0; i < text.length; i++){
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return "fallback-fnv1a-" + (hash >>> 0).toString(16);
  }

  // getStrategyHash(strategy) — SHA-256 ng JSON.stringify ng strategy (sorted keys).
  // Ito yung fingerprint — pag same hash, same strategy, nagamit na.
  // HINDI to determinism hash. Yung determinism hash ay candles+logic, hindi strategy.
  // Async: nagbabalik ng Promise<string> — crypto.subtle.digest ay async sa browser.
  function getStrategyHash(strategy){
    var text = stableStringify(strategy || {});
    try{
      var cryptoObj = (typeof window !== "undefined" && window.crypto) ? window.crypto : (typeof crypto !== "undefined" ? crypto : null);
      if(cryptoObj && cryptoObj.subtle && typeof cryptoObj.subtle.digest === "function"){
        var data = new TextEncoder().encode(text);
        return cryptoObj.subtle.digest("SHA-256", data).then(function(buf){
          return bytesToHex(new Uint8Array(buf));
        }).catch(function(){
          return fallbackHash(text);
        });
      }
    }catch(e){}
    // Walang crypto.subtle — fallback, hindi crash.
    return Promise.resolve(fallbackHash(text));
  }

  // Sync na hash para sa mga caller na hindi pwedeng mag-await.
  // HINDI to SHA-256 — fallback lang. Gamitin lang pang-display / pang-debug, hindi pang-fingerprint.
  function getStrategyHashSync(strategy){
    return fallbackHash(stableStringify(strategy || {}));
  }

  function safeString(v){
    if(v === null || v === undefined) return null;
    if(typeof v === "string") return v;
    try{ return JSON.stringify(v); }catch(e){ return String(v); }
  }

  function safeNum(v){
    return (typeof v === "number" && isFinite(v)) ? v : null;
  }

  // Save via PHP/logger.php. Pag wala pa yung PHP (404 / network error / hindi JSON),
  // huwag mag-crash. Fallback: console.log + { ok: false, reason: FALLBACK_REASON }.
  // Hindi pwedeng mag-FAIL yung HUNT dahil lang walang Logger.
  function postLog(payload){
    try{
      if(typeof fetch !== "function"){
        try{ console.log("[DJTECH_LOGGER] fetch wala — log hindi na-save (HAYAAAN MUNA):", payload); }catch(e){}
        return Promise.resolve({ ok: false, reason: FALLBACK_REASON });
      }
      return fetch(LOGGER_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }).then(function(res){
        if(!res || !res.ok) throw new Error("HTTP " + (res ? res.status : "no-response"));
        return res.text().then(function(txt){
          try{
            var parsed = JSON.parse(txt);
            if(parsed && typeof parsed === "object" && parsed.ok === true) return { ok: true, reason: null, warning: (parsed.warning || null), server: parsed };
            // FINAL CHECK: pag bumalik { ok:false, reason:"NA-TEST NA..." }, ipakita yung reason, hindi generic "wala pa".
            if(parsed && typeof parsed === "object" && parsed.ok === false) return { ok: false, reason: parsed.reason || parsed.warning || FALLBACK_REASON, warning: (parsed.warning || null), already_tested: !!parsed.already_tested, previous: (parsed.previous || null) };
            return { ok: true, reason: null, server: parsed };
          }catch(e){
            // Hindi JSON yung bumalik (hal. PHP file wala pa, HTML 404 page) — HAYAAAN MUNA, hindi FAIL.
            return { ok: false, reason: FALLBACK_REASON };
          }
        });
      }).catch(function(err){
        try{ console.log("[DJTECH_LOGGER] PHP/logger.php wala pa / hindi ma-reach — log hindi na-save (HAYAAAN MUNA, hindi FAIL):", payload, err); }catch(e){}
        return { ok: false, reason: FALLBACK_REASON };
      });
    }catch(e){
      try{ console.log("[DJTECH_LOGGER] log error — HAYAAAN MUNA, hindi FAIL:", payload, e); }catch(err){}
      return Promise.resolve({ ok: false, reason: FALLBACK_REASON });
    }
  }

  // logStrategy(strategy, huntResult)
  // I-save: name, filename, file_hash, combinations_used (SL/TP/Trail JSON), hunt_result (PASSING, CLOSEST, NetR, PF), status, created_at.
  // Status: TESTED / FINAL PASS / LIVE / RETIRED — pinapasa ng tumatawag. Default: TESTED.
  // Walang fixed strategy numbers dito — yung SL/TP/Trail, galing sa huntResult na pinasa, hindi hardcoded.
  function logStrategy(strategy, huntResult){
    var strat = strategy || {};
    var hunt = huntResult || {};
    return getStrategyHash(strat).then(function(hash){
      var payload = {
        type: "strategy",
        name: safeString(strat.name),
        filename: "Strategy/Strategy.json",
        file_hash: hash,
        strategy_hash: hash,
        combinations_used: safeString(hunt.combinations_used !== undefined ? hunt.combinations_used : (hunt.combos !== undefined ? hunt.combos : null)),
        hunt_result: {
          passing: (hunt.passing !== undefined ? hunt.passing : null),
          passing_total: (hunt.passing_total !== undefined ? hunt.passing_total : (hunt.combos ? hunt.combos.length : null)),
          closest: (hunt.closest !== undefined ? hunt.closest : (hunt.closest_combo !== undefined ? hunt.closest_combo : null)),
          closest_combo: (hunt.closest_combo !== undefined ? hunt.closest_combo : null),
          closest_netR: safeNum(hunt.closest_netR !== undefined ? hunt.closest_netR : hunt.closestNetR),
          netR: safeNum(hunt.netR),
          pf: safeNum(hunt.pf !== undefined ? hunt.pf : hunt.PF),
          pass: (hunt.pass !== undefined ? hunt.pass : null)
        },
        status: safeString(hunt.status) || "TESTED",
        created_at: new Date().toISOString()
      };
      return postLog(payload).then(function(r){
        return { ok: r.ok, reason: r.reason || null, warning: (r.warning || null), already_tested: !!r.already_tested, previous: (r.previous || null), strategy_hash: hash };
      });
    }).catch(function(){
      return { ok: false, reason: FALLBACK_REASON, strategy_hash: null };
    });
  }

  // logTrade(trade, strategyHash)
  // I-save per trade: strategy_hash, coin, period (BUILD/VALIDATE/ROBUSTNESS/FINAL/UNSEEN), entry_time, entry_price, exit_price, direction, sl, tp, trail, netR.
  // Period: pinapasa ng trade object mismo (trade.period). Pag wala, UNSEEN — hindi hinuhulaan dito.
  function logTrade(trade, strategyHash){
    var t = trade || {};
    var payload = {
      type: "trade",
      strategy_hash: safeString(strategyHash) || safeString(t.strategy_hash) || null,
      coin: safeString(t.coin !== undefined ? t.coin : t.symbol),
      period: safeString(t.period) || "UNSEEN",
      entry_time: safeString(t.entry_time !== undefined ? t.entry_time : (t.t !== undefined ? t.t : t.entryTime)),
      entry_price: safeNum(t.entry_price !== undefined ? t.entry_price : t.entry),
      exit_price: safeNum(t.exit_price !== undefined ? t.exit_price : t.exit),
      direction: safeString(t.direction),
      sl: (t.sl !== undefined ? t.sl : (t.SL !== undefined ? t.SL : null)),
      tp: (t.tp !== undefined ? t.tp : (t.TP !== undefined ? t.TP : null)),
      trail: (t.trail !== undefined ? t.trail : (t.Trail !== undefined ? t.Trail : null)),
      netR: safeNum(t.netR !== undefined ? t.netR : (t.pnlR !== undefined ? t.pnlR : t.r))
    };
    return postLog(payload).then(function(r){
      return { ok: r.ok, reason: r.reason || null, warning: (r.warning || null), already_tested: !!r.already_tested, previous: (r.previous || null) };
    }).catch(function(){
      return { ok: false, reason: FALLBACK_REASON };
    });
  }

  // logHuntRun(strategyHash, huntResult)
  // I-save: strategy_hash, run_at, determinism_hash, combos, passing, closest_combo, closest_netR.
  function logHuntRun(strategyHash, huntResult){
    var hunt = huntResult || {};
    var payload = {
      type: "hunt_run",
      strategy_hash: safeString(strategyHash) || safeString(hunt.strategy_hash) || null,
      run_at: new Date().toISOString(),
      determinism_hash: safeString(hunt.determinism_hash !== undefined ? hunt.determinism_hash : hunt.determinismHash),
      combos: (hunt.combos !== undefined ? (Array.isArray(hunt.combos) ? hunt.combos.length : hunt.combos) : null),
      passing: (hunt.passing !== undefined ? hunt.passing : null),
      closest_combo: (hunt.closest_combo !== undefined ? hunt.closest_combo : (hunt.closest !== undefined ? hunt.closest : null)),
      closest_netR: safeNum(hunt.closest_netR !== undefined ? hunt.closest_netR : hunt.closestNetR)
    };
    return postLog(payload).then(function(r){
      return { ok: r.ok, reason: r.reason || null, warning: (r.warning || null), already_tested: !!r.already_tested, previous: (r.previous || null) };
    }).catch(function(){
      return { ok: false, reason: FALLBACK_REASON };
    });
  }

  if(typeof window !== "undefined"){
    window.DJTECH_LOGGER = {
      logStrategy: logStrategy,
      logTrade: logTrade,
      logHuntRun: logHuntRun,
      getStrategyHash: getStrategyHash,
      getStrategyHashSync: getStrategyHashSync
    };
  }
  if(typeof module !== "undefined" && module.exports){
    module.exports = {
      logStrategy: logStrategy,
      logTrade: logTrade,
      logHuntRun: logHuntRun,
      getStrategyHash: getStrategyHash,
      getStrategyHashSync: getStrategyHashSync
    };
  }
})();
<!-- END FILE: Js/Logger.js -->
