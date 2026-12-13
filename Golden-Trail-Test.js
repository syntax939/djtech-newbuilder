<!-- START FILE: Tools/golden-trail-test.js -->
<!-- PATH: C:\xampp\htdocs\djtech\newbuilder\Tools\golden-trail-test.js -->
<!-- FILENAME LOCK: Tools/golden-trail-test.js lang. BAGO. Replace lang, huwag palitan. -->
<!-- ANO GINAGAWA NG FILE NA TO: -->
<!--   GOLDEN TEST lang. Tawagin yung totoong Js/Core.js, hindi kopya, hindi sariling simulate. -->
<!--   Case 1-11. I-print EXPECTED vs ACTUAL, PASS / FAIL per case. 1 FAIL = FAIL all. -->
<!--   Hindi sya nagko-compute ng strategy. Hindi sya nag-LOCK. HUNT pa rin, hindi FINAL PASS. -->
<!-- PAANO BASAHIN YUNG CASES: -->
<!--   Entry 100 palagi, slDist 10 palagi maliban kung nakasulat. Bars: t = 0, 1800000, 3600000, ... (M30). -->
<!--   Case 10: gap-fill sa trail stop mismo — open == stop (95). Case 11: gap-fill sa open — open (92) lampas sa trail stop (95), fill sa open. -->
<!--   Case 9: funding_R lang yung chine-check (-0.01 long / +0.01 short), hindi netR. Funding formula, nasa Core. -->
<!-- PAANO I-RUN SA BROWSER (XAMPP): -->
<!--   1) I-save sa C:\xampp\htdocs\djtech\newbuilder\Tools\golden-trail-test.js -->
<!--   2) Sa Newbuilder.html, bago yung test script, i-load: <script src="Js/Core.js"></script> -->
<!--      tapos <script src="Tools/golden-trail-test.js"></script> -->
<!--   3) Buksan http://localhost/djtech/newbuilder/Newbuilder.html, buksan DevTools Console (F12). -->
<!--      Makikita mo yung 11 cases + TOTAL. O kaya i-paste yung buong file sa Console pagkatapos i-load yung Core.js. -->
<!--   4) PASS = lahat ng 11 PASS. 1 FAIL = FAIL all — huwag i-save yung Core/Hunt hangga't hindi PASS lahat. -->
(function(){
  "use strict";
  function getCore(){
    if(typeof window !== "undefined" && window.DJTECH_CORE) return window.DJTECH_CORE;
    if(typeof module !== "undefined" && module.exports && module.exports.simulate) return module.exports;
    return null;
  }
  function bar(t, o, h, l, c){ return { t: t, o: o, h: h, l: l, c: c }; }
  var M30 = 1800000;
  function close(a, b){ return Math.abs(a - b) < 0.000001; }
  function run(){
    var Core = getCore();
    if(!Core || typeof Core.simulate !== "function"){
      console.log("[GOLDEN] FAIL — DJTECH_CORE.simulate wala. I-load muna Js/Core.js. Bawal kopya, bawal sariling simulate.");
      return { pass: false, cases: [], reason: "Core wala" };
    }
    var cases = [];
    function check(name, actual, exp){
      var ok = true;
      if(exp.exitBarIndex !== undefined && actual.exitBarIndex !== exp.exitBarIndex) ok = false;
      if(exp.exitPrice !== undefined && !close(actual.exitPrice, exp.exitPrice)) ok = false;
      if(exp.exitReason !== undefined && actual.exitReason !== exp.exitReason) ok = false;
      if(exp.netR !== undefined && !close(actual.netR, exp.netR)) ok = false;
      if(exp.funding_R !== undefined && !close(actual.funding_R, exp.funding_R)) ok = false;
      if(exp.exited !== undefined && actual.exited !== exp.exited) ok = false;
      cases.push({ name: name, pass: ok, expected: exp, actual: { exited: actual.exited, exitBarIndex: actual.exitBarIndex, exitPrice: actual.exitPrice, exitReason: actual.exitReason, netR: actual.netR, funding_R: actual.funding_R } });
      console.log("[GOLDEN] " + (ok ? "PASS" : "FAIL") + " — " + name + " | EXPECTED " + JSON.stringify(exp) + " | ACTUAL " + JSON.stringify({ exited: actual.exited, exitBarIndex: actual.exitBarIndex, exitPrice: actual.exitPrice, exitReason: actual.exitReason, netR: actual.netR, funding_R: actual.funding_R }));
      return ok;
    }
    var base = { entryPrice: 100, feeR: 0, slippageR: 0, slDist: 10, entryTime: 0 };

    // Case 1 — SL hit, long. Bar1 low 89 <= stop 90 -> exit 90, -1R.
    check("Case 1 SL long", Core.simulate({ bars: [bar(0,100,101,99,100), bar(M30,100,102,89,95)], direction: "long", slPrice: 90, tpPrice: 130, trailDist: null, feeR: 0, slippageR: 0, slDist: 10, entryTime: 0, entryPrice: 100 }),
      { exited: true, exitBarIndex: 1, exitPrice: 90, exitReason: "SL", netR: -1 });
    // Case 2 — TP hit, long. Bar1 high 121 >= TP 120 -> exit 120, +2R.
    check("Case 2 TP long", Core.simulate({ bars: [bar(0,100,101,99,100), bar(M30,100,121,99,118)], direction: "long", slPrice: 90, tpPrice: 120, trailDist: null, feeR: 0, slippageR: 0, slDist: 10, entryTime: 0, entryPrice: 100 }),
      { exited: true, exitBarIndex: 1, exitPrice: 120, exitReason: "TP", netR: 2 });
    // Case 3 — Same-bar SL wins. Bar0 high 115 + low 85 sabay -> SL, hindi TP.
    check("Case 3 Same-bar SL wins", Core.simulate({ bars: [bar(0,100,115,85,100)], direction: "long", slPrice: 90, tpPrice: 110, trailDist: null, feeR: 0, slippageR: 0, slDist: 10, entryTime: 0, entryPrice: 100 }),
      { exited: true, exitBarIndex: 0, exitPrice: 90, exitReason: "SL", netR: -1 });
    // Case 4 — SL hit, short. Bar1 high 111 >= stop 110 -> exit 110, -1R.
    check("Case 4 SL short", Core.simulate({ bars: [bar(0,100,105,99,100), bar(M30,100,111,95,98)], direction: "short", slPrice: 110, tpPrice: 80, trailDist: null, feeR: 0, slippageR: 0, slDist: 10, entryTime: 0, entryPrice: 100 }),
      { exited: true, exitBarIndex: 1, exitPrice: 110, exitReason: "SL", netR: -1 });
    // Case 5 — TP hit, short. Bar1 low 79 <= TP 80 -> exit 80, +2R.
    check("Case 5 TP short", Core.simulate({ bars: [bar(0,100,105,99,100), bar(M30,100,105,79,82)], direction: "short", slPrice: 110, tpPrice: 80, trailDist: null, feeR: 0, slippageR: 0, slDist: 10, entryTime: 0, entryPrice: 100 }),
      { exited: true, exitBarIndex: 1, exitPrice: 80, exitReason: "TP", netR: 2 });
    // Case 6 — Trail mula sa naunang bars lang + SL mas mahigpit wins. trailDist 20, best Bar0=105 -> trail stop 85, SL 90 mas mahigpit -> stop 90. Bar2 low 88 <= 90 -> exit 90, -1R.
    check("Case 6 Trail prior bars + SL tighter wins", Core.simulate({ bars: [bar(0,100,105,99,102), bar(M30,105,106,98,103), bar(2*M30,106,108,88,95)], direction: "long", slPrice: 90, tpPrice: 130, trailDist: 20, feeR: 0, slippageR: 0, slDist: 10, entryTime: 0, entryPrice: 100 }),
      { exited: true, exitBarIndex: 2, exitPrice: 90, exitReason: "SL", netR: -1 });
    // Case 7 — Trail mas mahigpit wins. trailDist 10, best Bar0=110 -> trail stop 100 > SL 90 -> stop 100. Bar1 low 100 <= 100 -> exit 100, 0R, TRAIL.
    check("Case 7 Trail tighter wins", Core.simulate({ bars: [bar(0,100,110,99,108), bar(M30,110,112,100,105)], direction: "long", slPrice: 90, tpPrice: 200, trailDist: 10, feeR: 0, slippageR: 0, slDist: 10, entryTime: 0, entryPrice: 100 }),
      { exited: true, exitBarIndex: 1, exitPrice: 100, exitReason: "TRAIL", netR: 0 });
    // Case 8 — Trail: fee=0, slippage=0, exit Bar3, -0.5R. trailDist 20. Best: Bar0 110, Bar1 115, Bar2 114 -> trail stop Bar3 = 115-20 = 95. Bar3 low 94 <= 95 -> exit 95, (95-100)/10 = -0.5R.
    check("Case 8 Trail", Core.simulate({ bars: [bar(0,100,110,99,105), bar(M30,105,115,100,112), bar(2*M30,112,114,110,113), bar(3*M30,118,119,94,96)], direction: "long", slPrice: 90, tpPrice: 200, trailDist: 20, feeR: 0, slippageR: 0, slDist: 10, entryTime: 0, entryPrice: 100 }),
      { exited: true, exitBarIndex: 3, exitPrice: 95, exitReason: "TRAIL", netR: -0.5 });
    // Case 9a — Funding long: funding_R -0.01R. rate 0.001 x mark 100 / denom 10 = 0.01. Long: bawas.
    check("Case 9 Funding long", Core.simulate({ bars: [bar(0,100,101,99,100), bar(M30,100,131,99,125)], direction: "long", slPrice: 90, tpPrice: 130, trailDist: null, feeR: 0, slippageR: 0, slDist: 10, entryTime: 0, entryPrice: 100, fundingEvents: [{ t: M30, rate: 0.001, mark: 100 }] }),
      { exited: true, exitBarIndex: 1, exitPrice: 130, exitReason: "TP", netR: 2.99, funding_R: -0.01 });
    // Case 9b — Funding short: funding_R +0.01R. Short: dagdag.
    check("Case 9 Funding short", Core.simulate({ bars: [bar(0,100,105,99,100), bar(M30,100,105,69,72)], direction: "short", slPrice: 110, tpPrice: 70, trailDist: null, feeR: 0, slippageR: 0, slDist: 10, entryTime: 0, entryPrice: 100, fundingEvents: [{ t: M30, rate: 0.001, mark: 100 }] }),
      { exited: true, exitBarIndex: 1, exitPrice: 70, exitReason: "TP", netR: 3.01, funding_R: 0.01 });
    // Case 10 — Gap-fill stop: exit 95, -0.5R. Trail stop Bar1 = best Bar0 (115) - 20 = 95. Open Bar1 == stop 95 -> fill sa open 95.
    check("Case 10 Gap-fill stop", Core.simulate({ bars: [bar(0,100,115,99,110), bar(M30,95,96,94,95)], direction: "long", slPrice: 90, tpPrice: 200, trailDist: 20, feeR: 0, slippageR: 0, slDist: 10, entryTime: 0, entryPrice: 100 }),
      { exited: true, exitBarIndex: 1, exitPrice: 95, exitReason: "TRAIL", netR: -0.5 });
    // Case 11 — Gap-fill open: exit 92, -0.8R. Trail stop Bar1 = 95. Open Bar1 = 92, lampas sa stop -> fill sa open 92, hindi sa stop 95.
    check("Case 11 Gap-fill open", Core.simulate({ bars: [bar(0,100,115,99,110), bar(M30,92,93,91,92)], direction: "long", slPrice: 90, tpPrice: 200, trailDist: 20, feeR: 0, slippageR: 0, slDist: 10, entryTime: 0, entryPrice: 100 }),
      { exited: true, exitBarIndex: 1, exitPrice: 92, exitReason: "TRAIL", netR: -0.8 });

    var fails = 0;
    for(var i = 0; i < cases.length; i++) if(!cases[i].pass) fails++;
    var allPass = fails === 0;
    console.log("[GOLDEN] TOTAL: " + cases.length + " cases, " + (cases.length - fails) + " PASS, " + fails + " FAIL. " + (allPass ? "PASS — lahat PASS." : "FAIL — 1 FAIL = FAIL all. Huwag i-save hangga't hindi PASS lahat."));
    return { pass: allPass, cases: cases };
  }
  if(typeof window !== "undefined"){ window.DJTECH_GOLDEN = { run: run }; }
  if(typeof module !== "undefined" && module.exports){ module.exports = { run: run }; }
})();
<!-- END FILE: Tools/golden-trail-test.js -->
