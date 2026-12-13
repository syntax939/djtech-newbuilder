<!-- START FILE: Js/Core.js -->
<!-- PATH: C:\xampp\htdocs\djtech\newbuilder\Js\Core.js -->
<!-- FILENAME LOCK: Js/Core.js lang. Replace lang, huwag palitan. -->
<!-- FINAL NOTE (basahin ng 2nd AI nang hindi na kailangan buksan ibang files): -->
<!-- ANO GINAGAWA NG FILE NA TO: -->
<!--   ISANG ENGINE LANG. Dito lang yung exit logic — simulate(). -->
<!--   Yung Hunt (Js/Hunt.js), tatawag lang dito mamaya — hindi sya magkakaroon ng sariling simulate(). -->
<!--   Yung golden test (Tools/golden-trail-test.js), tatawag lang din dito — hindi sya magkakaroon ng kopya. -->
<!--   Dalawang engine dati (Core + Hunt may sariling simulate) — yun yung bug na inaayos ng file na to. -->
<!-- PAANO GUMAGANA: -->
<!--   simulate() — isang trade, mula entry bar hanggang exit. Bawat bar, isa lang yung stop na chine-check: -->
<!--   Stop = MAS MAHIGPIT sa initial SL at trail. Trail = mula sa NAUNANG bars lang. BAWAL same-bar trail. -->
<!--   Yung trail sa Bar2, epekto sa Bar3. Yung trail stop, hindi pwedeng mas maluwag sa SL — pag mas -->
<!--   maluwag, SL pa rin yung stop. Hal: trail 88, SL 90 (long) -> stop 90 pa rin. -->
<!--   Open lampas sa stop = fill sa open. Gap fill. Pag nag-open na lampas na sa stop, sa open mag-fill, -->
<!--   hindi sa stop. Hal: stop 95, open 92 -> fill 92. Pag open 110, nasa taas pa ng stop 95 -> fill 95. -->
<!--   Same-bar SL at TP sabay tinamaan: SL wins. -->
<!--   1 open trade per coin — yung runOne() dito, isang trade lang yung sine-simulate. Yung Hunt, hindi -->
<!--   pwedeng magbukas ng pangalawang trade sa coin na may open trade pa. -->
<!--   checkGolden(): 7 cases, gamit lang simulate() — walang bagong engine. Balik { pass, errors, golden }. -->
<!--   determinismHash(trades): sort by entryT + coin + sl + tp + trail, JSON lang yung 10 fields, FNV-1a hash -> hex. -->
<!--   Walang random, walang Date.now, walang Math.random. Alias: getHash at hash, parehong function. -->
<!--   Walang default sa combo / fee / ATR / session: ERROR. Pag may kulang sa JSON / Config, mag-error, -->
<!--   hindi gagamit ng default. Walang 14, walang 0.0005, walang grid na hardcoded dito. -->
<!-- ANO BINABASA NYA: -->
<!--   Yung pinapasa lang ng tumatawag: bars, entry, direction, SL, TP, trail, fee, ATR, session, funding. -->
<!--   Hindi nya binubuksan yung Strategy JSON o Config mismo — yung tumatawag yung magpapasa, at pag kulang, ERROR. -->
<!-- ANO HINDI NYA BINAGO / GINAGALAW: -->
<!--   Hunt.js, tumatawag na dito — walang sariling simulate() doon. Isang engine lang. -->
<!--   Hindi nya binago Pre.js, Newbuilder.js, Strategy.json, Config.js, Debug.js, Logger.js. Core.js lang. -->
<!--   Hindi sya nagko-compute ng breakout / PrevDay / Asia / signal. Entry logic, nasa Hunt pa rin. -->
<!--   SYSTEM yung binubuo, hindi FINAL PASS. HUNT pa rin, hindi LOCK. -->
(function(){
  "use strict";

  function isNum(v){ return typeof v === "number" && isFinite(v); }
  function fail(msg){ throw new Error("[DJTECH_CORE] " + msg); }
  function req(cond, msg){ if(!cond) fail(msg); }

  // ATR WILDER — v2. Unang ATR = SMA ng unang P TR. Saka lang Wilder: atr = (prevAtr*(P-1) + tr)/P.
  // Walang default period. Pag kulang, ERROR.
  function atr(candles, period){
    req(Array.isArray(candles) && candles.length > 0, "ATR: kulang ang candles — ERROR, walang default");
    req(isNum(period) && period > 0, "ATR: kulang ang period — ERROR, walang default (bawal hardcode 14)");
    req(candles.length >= 2, "ATR: kulang ang candles para sa ATR — ERROR");
    var trs = [];
    for(var i = 1; i < candles.length; i++){
      var h = candles[i].h, l = candles[i].l, pc = candles[i - 1].c;
      req(isNum(h) && isNum(l) && isNum(pc), "ATR: kulang ang h/l/c sa candle — ERROR");
      trs.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
    }
    var P = Math.floor(period);
    if(trs.length <= P){
      var s0 = 0;
      for(var j0 = 0; j0 < trs.length; j0++) s0 += trs[j0];
      return s0 / trs.length;
    }
    var sum = 0;
    for(var j = 0; j < P; j++) sum += trs[j];
    var a = sum / P;
    for(var k = P; k < trs.length; k++) a = (a * (P - 1) + trs[k]) / P;
    return a;
  }

  // Funding R — formula lang, walang assume every 8h. Sundin funding_time.
  // Bilangin: lahat ng funding_time na entry_time < t <= exit_time.
  // Funding R = rate x mark_price / |entry - SL initial|. Positive rate: bawas sa long, dagdag sa short.
  // Partial exit: sa natitirang size lang (remainingSize 0..1, default 1 — pinapasa ng tumatawag).
  // Kung walang mark_price, close ng candle. Kulang ang data = ERROR, hindi zero.
  function fundingR(opts, exitTime, exitBar){
    if(!opts || opts.fundingEvents === undefined || opts.fundingEvents === null){
      if(opts && opts.fundingRequired) fail("Funding: kulang ang funding data — ERROR, hindi zero");
      return 0;
    }
    req(Array.isArray(opts.fundingEvents), "Funding: fundingEvents dapat array — ERROR");
    var denom = Math.abs(opts.entryPrice - opts.slPrice);
    req(isNum(denom) && denom > 0, "Funding: |entry - SL| = 0 o kulang — ERROR");
    var total = 0;
    for(var i = 0; i < opts.fundingEvents.length; i++){
      var ev = opts.fundingEvents[i];
      req(ev && isNum(ev.t) && isNum(ev.rate), "Funding: kulang ang funding_time / rate — ERROR, hindi zero");
      if(ev.t > opts.entryTime && ev.t <= exitTime){
        var mark = isNum(ev.mark) ? ev.mark : (exitBar && isNum(exitBar.c) ? exitBar.c : null);
        req(isNum(mark), "Funding: walang mark_price at walang candle close — ERROR, hindi zero");
        var fr = ev.rate * mark / denom;
        total += (opts.direction === "long" ? -fr : fr) * (isNum(opts.remainingSize) ? opts.remainingSize : 1);
      }
    }
    return total;
  }

  // simulate() — ISANG ENGINE. Gagamitin ng runOne at ng golden test.
  // opts (LAHAT REQUIRED, walang default — kulang = ERROR):
  //   bars: array ng {t,o,h,l,c} — bars[0] = entry bar. entryPrice = open ng bars[0] pag hindi pinasa.
  //   entryPrice, direction ("long"/"short"), slPrice, tpPrice, trailDist (number o null = walang trail),
  //   feeR, slippageR (R units, pwedeng 0 — pero KAILANGANG ipasa, hindi default 0),
  //   slDist (R denominator = |entry - SL initial|; pag hindi pinasa, compute mula entry/slPrice),
  //   entryTime (para sa funding; pag may fundingEvents, required).
  // Optional: fundingEvents, fundingRequired, remainingSize.
  // Return: { exited, exitBarIndex, exitPrice, exitTime, exitReason ("SL"/"TRAIL"/"TP"/"OPEN"/"CLOSE"),
  //           grossR, feeR, slippageR, funding_R, netR, trailStopUsed }
  function simulate(opts){
    req(opts && typeof opts === "object", "simulate: kulang ang opts — ERROR");
    req(Array.isArray(opts.bars) && opts.bars.length > 0, "simulate: kulang ang bars — ERROR");
    var bars = opts.bars;
    var entryPrice = isNum(opts.entryPrice) ? opts.entryPrice : (isNum(bars[0].o) ? bars[0].o : null);
    req(isNum(entryPrice), "simulate: kulang ang entryPrice — ERROR");
    req(opts.direction === "long" || opts.direction === "short", "simulate: kulang ang direction (long/short) — ERROR");
    var dir = opts.direction;
    req(isNum(opts.slPrice), "simulate: kulang ang slPrice — ERROR, walang default combo");
    req(isNum(opts.tpPrice), "simulate: kulang ang tpPrice — ERROR, walang default combo");
    req(opts.trailDist === null || isNum(opts.trailDist), "simulate: kulang ang trailDist (number o null) — ERROR");
    req(isNum(opts.feeR), "simulate: kulang ang feeR — ERROR, walang default fee");
    req(isNum(opts.slippageR), "simulate: kulang ang slippageR — ERROR, walang default slippage");
    var slDist = isNum(opts.slDist) ? opts.slDist : Math.abs(entryPrice - opts.slPrice);
    req(isNum(slDist) && slDist > 0, "simulate: |entry - SL| = 0 o kulang — ERROR");
    for(var b = 0; b < bars.length; b++){
      req(isNum(bars[b].o) && isNum(bars[b].h) && isNum(bars[b].l) && isNum(bars[b].c), "simulate: kulang ang o/h/l/c sa bar " + b + " — ERROR");
    }
    if(opts.fundingEvents !== undefined && opts.fundingEvents !== null) req(isNum(opts.entryTime), "simulate: may fundingEvents pero kulang ang entryTime — ERROR");

    var best = null; // best high (long) / best low (short) MULA SA NAUNANG BARS LANG
    for(var j = 0; j < bars.length; j++){
      var bar = bars[j];
      // Trail stop mula sa NAUNANG bars lang — best ay mula bars[0..j-1]. BAWAL same-bar trail.
      var trailStop = null;
      if(opts.trailDist !== null && best !== null){
        trailStop = (dir === "long") ? (best - opts.trailDist) : (best + opts.trailDist);
      }
      // Stop = MAS MAHIGPIT sa initial SL at trail. Trail hindi pwedeng mas maluwag sa SL.
      var stop = opts.slPrice;
      var stopReason = "SL";
      if(trailStop !== null){
        if(dir === "long" && trailStop > stop){ stop = trailStop; stopReason = "TRAIL"; }
        if(dir === "short" && trailStop < stop){ stop = trailStop; stopReason = "TRAIL"; }
      }
      // GAP FILL: open lampas sa stop = fill sa open, hindi sa stop.
      if(dir === "long" && bar.o <= stop){
        var exitT1 = isNum(bar.t) ? bar.t : null;
        var fr1 = fundingR({ entryPrice: entryPrice, slPrice: opts.slPrice, direction: dir, fundingEvents: opts.fundingEvents, fundingRequired: opts.fundingRequired, remainingSize: opts.remainingSize, entryTime: opts.entryTime }, exitT1 !== null ? exitT1 : 0, bar);
        var gross1 = (bar.o - entryPrice) / slDist;
        return { exited: true, exitBarIndex: j, exitPrice: bar.o, exitTime: exitT1, exitReason: stopReason, grossR: gross1, feeR: opts.feeR, slippageR: opts.slippageR, funding_R: fr1, netR: gross1 - opts.feeR - opts.slippageR + fr1, trailStopUsed: stop };
      }
      if(dir === "short" && bar.o >= stop){
        var exitT2 = isNum(bar.t) ? bar.t : null;
        var fr2 = fundingR({ entryPrice: entryPrice, slPrice: opts.slPrice, direction: dir, fundingEvents: opts.fundingEvents, fundingRequired: opts.fundingRequired, remainingSize: opts.remainingSize, entryTime: opts.entryTime }, exitT2 !== null ? exitT2 : 0, bar);
        var gross2 = (entryPrice - bar.o) / slDist;
        return { exited: true, exitBarIndex: j, exitPrice: bar.o, exitTime: exitT2, exitReason: stopReason, grossR: gross2, feeR: opts.feeR, slippageR: opts.slippageR, funding_R: fr2, netR: gross2 - opts.feeR - opts.slippageR + fr2, trailStopUsed: stop };
      }
      // Hit sa loob ng bar — SL / trail UNA, TP pangalawa. Same-bar SL wins.
      if(dir === "long"){
        if(bar.l <= stop){
          var exitT3 = isNum(bar.t) ? bar.t : null;
          var fr3 = fundingR({ entryPrice: entryPrice, slPrice: opts.slPrice, direction: dir, fundingEvents: opts.fundingEvents, fundingRequired: opts.fundingRequired, remainingSize: opts.remainingSize, entryTime: opts.entryTime }, exitT3 !== null ? exitT3 : 0, bar);
          var gross3 = (stop - entryPrice) / slDist;
          return { exited: true, exitBarIndex: j, exitPrice: stop, exitTime: exitT3, exitReason: stopReason, grossR: gross3, feeR: opts.feeR, slippageR: opts.slippageR, funding_R: fr3, netR: gross3 - opts.feeR - opts.slippageR + fr3, trailStopUsed: stop };
        }
        if(bar.h >= opts.tpPrice){
          var exitT4 = isNum(bar.t) ? bar.t : null;
          var fr4 = fundingR({ entryPrice: entryPrice, slPrice: opts.slPrice, direction: dir, fundingEvents: opts.fundingEvents, fundingRequired: opts.fundingRequired, remainingSize: opts.remainingSize, entryTime: opts.entryTime }, exitT4 !== null ? exitT4 : 0, bar);
          var gross4 = (opts.tpPrice - entryPrice) / slDist;
          return { exited: true, exitBarIndex: j, exitPrice: opts.tpPrice, exitTime: exitT4, exitReason: "TP", grossR: gross4, feeR: opts.feeR, slippageR: opts.slippageR, funding_R: fr4, netR: gross4 - opts.feeR - opts.slippageR + fr4, trailStopUsed: stop };
        }
        if(best === null || bar.h > best) best = bar.h;
      } else {
        if(bar.h >= stop){
          var exitT5 = isNum(bar.t) ? bar.t : null;
          var fr5 = fundingR({ entryPrice: entryPrice, slPrice: opts.slPrice, direction: dir, fundingEvents: opts.fundingEvents, fundingRequired: opts.fundingRequired, remainingSize: opts.remainingSize, entryTime: opts.entryTime }, exitT5 !== null ? exitT5 : 0, bar);
          var gross5 = (entryPrice - stop) / slDist;
          return { exited: true, exitBarIndex: j, exitPrice: stop, exitTime: exitT5, exitReason: stopReason, grossR: gross5, feeR: opts.feeR, slippageR: opts.slippageR, funding_R: fr5, netR: gross5 - opts.feeR - opts.slippageR + fr5, trailStopUsed: stop };
        }
        if(bar.l <= opts.tpPrice){
          var exitT6 = isNum(bar.t) ? bar.t : null;
          var fr6 = fundingR({ entryPrice: entryPrice, slPrice: opts.slPrice, direction: dir, fundingEvents: opts.fundingEvents, fundingRequired: opts.fundingRequired, remainingSize: opts.remainingSize, entryTime: opts.entryTime }, exitT6 !== null ? exitT6 : 0, bar);
          var gross6 = (entryPrice - opts.tpPrice) / slDist;
          return { exited: true, exitBarIndex: j, exitPrice: opts.tpPrice, exitTime: exitT6, exitReason: "TP", grossR: gross6, feeR: opts.feeR, slippageR: opts.slippageR, funding_R: fr6, netR: gross6 - opts.feeR - opts.slippageR + fr6, trailStopUsed: stop };
        }
        if(best === null || bar.l < best) best = bar.l;
      }
    }
    // Walang exit — bukas pa. Hindi nag-i-invent ng exit.
    var last = bars[bars.length - 1];
    return { exited: false, exitBarIndex: -1, exitPrice: null, exitTime: null, exitReason: "OPEN", grossR: null, feeR: opts.feeR, slippageR: opts.slippageR, funding_R: 0, netR: null, trailStopUsed: null };
  }

  // runOne() — isang trade lang, 1 open trade per coin.
  // opts (LAHAT REQUIRED, walang default — kulang = ERROR):
  //   coin, bars (mula entry bar), direction, combo {sl, tp, trail} — sl/tp/trail dito ay R units
  //   (hal. sl=2, tp=3, trail=2), atr (number, galing sa JSON/Config — hindi hardcoded),
  //   fee {feeR, slippageR} (R units, galing sa Config — hindi hardcoded),
  //   session {startMin, endMin} (galing sa JSON/Config — hindi hardcoded),
  //   entryTime, fundingEvents (optional), fundingRequired (optional).
  // Yung SL/TP/trail price, compute mula entry + combo x R, kung saan R = sl x ATR.
  // Return: simulate() result + { coin, entryPrice, slPrice, tpPrice, trailDist, open: !exited }.
  function runOne(opts){
    req(opts && typeof opts === "object", "runOne: kulang ang opts — ERROR");
    req(isNum(opts.atr) && opts.atr > 0, "runOne: kulang ang ATR — ERROR, walang default (bawal hardcode 14 / ATR)");
    req(opts.combo && typeof opts.combo === "object", "runOne: kulang ang combo — ERROR, walang default combo");
    req(isNum(opts.combo.sl) && isNum(opts.combo.tp), "runOne: kulang ang combo.sl / combo.tp — ERROR");
    req(opts.combo.trail === null || isNum(opts.combo.trail), "runOne: kulang ang combo.trail (number o null) — ERROR");
    req(opts.fee && typeof opts.fee === "object", "runOne: kulang ang fee — ERROR, walang default fee");
    req(isNum(opts.fee.feeR) && isNum(opts.fee.slippageR), "runOne: kulang ang fee.feeR / fee.slippageR — ERROR, walang default");
    req(opts.session && typeof opts.session === "object", "runOne: kulang ang session — ERROR, walang default session");
    req(isNum(opts.session.startMin) && isNum(opts.session.endMin), "runOne: kulang ang session.startMin / session.endMin — ERROR");
    req(typeof opts.coin === "string" && opts.coin.length > 0, "runOne: kulang ang coin — ERROR");
    req(Array.isArray(opts.bars) && opts.bars.length > 0, "runOne: kulang ang bars — ERROR");
    var entryPrice = isNum(opts.entryPrice) ? opts.entryPrice : opts.bars[0].o;
    req(isNum(entryPrice), "runOne: kulang ang entryPrice — ERROR");
    var R = opts.combo.sl * opts.atr; // R = SL distance
    req(isNum(R) && R > 0, "runOne: R = sl x ATR = 0 o kulang — ERROR");
    var dir = opts.direction;
    req(dir === "long" || dir === "short", "runOne: kulang ang direction — ERROR");
    var slPrice = (dir === "long") ? (entryPrice - R) : (entryPrice + R);
    var tpPrice = (dir === "long") ? (entryPrice + opts.combo.tp * R) : (entryPrice - opts.combo.tp * R);
    var trailDist = (opts.combo.trail === null) ? null : (opts.combo.trail * R);
    var res = simulate({
      bars: opts.bars, entryPrice: entryPrice, direction: dir,
      slPrice: slPrice, tpPrice: tpPrice, trailDist: trailDist,
      feeR: opts.fee.feeR, slippageR: opts.fee.slippageR, slDist: R,
      entryTime: opts.entryTime, fundingEvents: opts.fundingEvents,
      fundingRequired: opts.fundingRequired, remainingSize: opts.remainingSize
    });
    res.coin = opts.coin;
    res.entryPrice = entryPrice;
    res.slPrice = slPrice;
    res.tpPrice = tpPrice;
    res.trailDist = trailDist;
    res.open = !res.exited;
    res.sl = opts.combo.sl; res.tp = opts.combo.tp; res.trail = opts.combo.trail;
    return res;
  }

  // determinismHash(trades) — DAGDAG LANG, walang ibang binago.
  // Kunin yung trades array, i-sort by entryT + coin + sl + tp + trail, i-JSON.stringify lang
  // yung entryT, entryPrice, exitPrice, exitTime, exitReason, netR, coin, sl, tp, trail per trade,
  // tapos FNV-1a string hash, balik bilang hex string. Walang random, walang Date.now, walang Math.random.
  // Yung sort, hindi nagbabago ng original array (slice muna). Pag kulang yung trades, ERROR.
  // Pag undefined / null yung pinasa (gaya ng tawag ni Newbuilder), gawing [] — hash ng [] yung balik, hindi throw.
  function determinismHash(trades){
    if(trades === undefined || trades === null) trades = [];
    req(Array.isArray(trades), "determinismHash: trades dapat array — ERROR");
    var arr = trades.slice();
    function cmpVal(a, b){
      if(a === b) return 0;
      if(a === undefined || a === null) return -1;
      if(b === undefined || b === null) return 1;
      if(typeof a === "number" && typeof b === "number") return a - b;
      var sa = String(a), sb = String(b);
      return sa < sb ? -1 : (sa > sb ? 1 : 0);
    }
    arr.sort(function(a, b){
      var d = cmpVal(a.entryT !== undefined ? a.entryT : a.entryTime, b.entryT !== undefined ? b.entryT : b.entryTime);
      if(d) return d;
      d = cmpVal(a.coin, b.coin);
      if(d) return d;
      d = cmpVal(a.sl, b.sl);
      if(d) return d;
      d = cmpVal(a.tp, b.tp);
      if(d) return d;
      return cmpVal(a.trail, b.trail);
    });
    var slim = [];
    for(var i = 0; i < arr.length; i++){
      var t = arr[i] || {};
      slim.push({
        entryT: t.entryT, entryPrice: t.entryPrice, exitPrice: t.exitPrice,
        exitTime: t.exitTime, exitReason: t.exitReason, netR: t.netR,
        coin: t.coin, sl: t.sl, tp: t.tp, trail: t.trail
      });
    }
    var str = JSON.stringify(slim);
    var h = 0x811c9dc5; // FNV-1a 32-bit offset basis
    for(var j = 0; j < str.length; j++){
      h ^= str.charCodeAt(j);
      h = Math.imul(h, 0x01000193) >>> 0; // FNV prime, deterministic — walang random
    }
    var hex = h.toString(16);
    while(hex.length < 8) hex = "0" + hex;
    return hex;
  }

  // checkGolden() — DAGDAG LANG, walang ibang binago. Walang pinapasa, balik { pass, errors, golden }.
  // Gamit lang simulate() mismo — walang bagong engine. 7 cases, lahat long, entry 100, feeR/slippageR 0.
  // Case 1: Trail mas mahigpit sa SL — dapat TRAIL yung exitReason.
  // Case 2: Trail mas maluwag sa SL — dapat SL pa rin yung stop, hindi trail (exitPrice = SL, hindi trail stop).
  // Case 3: Gap — open lampas sa stop, fill sa open.
  // Case 4: Same-bar SL at TP sabay tinamaan — SL wins.
  // Case 5: TP tinamaan — TP exit.
  // Case 6: Walang exit — OPEN, exited: false, netR: null.
  // Case 7: Same-bar trail — trail sa Bar2, epekto sa Bar3 lang, hindi sa Bar2 mismo.
  function checkGolden(){
    var errors = [];
    var golden = [];
    function bar(o, h, l, c, t){ return { t: t || 0, o: o, h: h, l: l, c: c }; }
    function runCase(name, opts, want){
      var res = null, err = null;
      try{ res = simulate(opts); }catch(e){ err = e && e.message ? e.message : String(e); }
      var ok = !err;
      var detail = "";
      if(err){ ok = false; detail = "throw: " + err; }
      else{
        for(var k in want){
          if(res[k] !== want[k]){ ok = false; detail = k + " = " + res[k] + ", dapat " + want[k]; break; }
        }
      }
      golden.push({ case: name, pass: ok, exitReason: res ? res.exitReason : null, exitPrice: res ? res.exitPrice : null, exitBarIndex: res ? res.exitBarIndex : null, exited: res ? res.exited : null, netR: res ? res.netR : null, detail: detail });
      if(!ok) errors.push(name + (detail ? " (" + detail + ")" : ""));
    }
    // Case 1: Bar1, trailStop = best(101) - 2 = 99 > SL 90 -> stop 99 TRAIL, low 99 tumama -> TRAIL sa 99.
    runCase("Case 1: Trail mas mahigpit sa SL -> TRAIL", {
      bars: [bar(100, 101, 99, 100), bar(100, 110, 99, 110)],
      entryPrice: 100, direction: "long", slPrice: 90, tpPrice: 130, trailDist: 2,
      feeR: 0, slippageR: 0, slDist: 10
    }, { exitReason: "TRAIL", exitPrice: 99 });
    // Case 2: Bar1, trailStop = best(101) - 20 = 81 < SL 90 -> stop SL pa rin, low 89 tumama -> SL sa 90, hindi 81.
    runCase("Case 2: Trail mas maluwag sa SL -> SL pa rin", {
      bars: [bar(100, 101, 99, 100), bar(100, 102, 89, 100)],
      entryPrice: 100, direction: "long", slPrice: 90, tpPrice: 130, trailDist: 20,
      feeR: 0, slippageR: 0, slDist: 10
    }, { exitReason: "SL", exitPrice: 90 });
    // Case 3: Bar1, open 92 lampas sa stop 95 -> fill sa open 92.
    runCase("Case 3: Gap - open lampas sa stop, fill sa open", {
      bars: [bar(100, 101, 99, 100), bar(92, 93, 91, 92)],
      entryPrice: 100, direction: "long", slPrice: 95, tpPrice: 130, trailDist: null,
      feeR: 0, slippageR: 0, slDist: 5
    }, { exitReason: "SL", exitPrice: 92 });
    // Case 4: Bar1, low 94 <= SL 95 at high 106 >= TP 105 sabay -> SL wins sa 95.
    runCase("Case 4: Same-bar SL at TP sabay - SL wins", {
      bars: [bar(100, 101, 99, 100), bar(100, 106, 94, 100)],
      entryPrice: 100, direction: "long", slPrice: 95, tpPrice: 105, trailDist: null,
      feeR: 0, slippageR: 0, slDist: 5
    }, { exitReason: "SL", exitPrice: 95 });
    // Case 5: Bar1, high 106 >= TP 105, low 99 > SL 90 -> TP sa 105.
    runCase("Case 5: TP tinamaan - TP exit", {
      bars: [bar(100, 101, 99, 100), bar(100, 106, 99, 105)],
      entryPrice: 100, direction: "long", slPrice: 90, tpPrice: 105, trailDist: null,
      feeR: 0, slippageR: 0, slDist: 10
    }, { exitReason: "TP", exitPrice: 105 });
    // Case 6: Walang bar na tumama sa SL 90 o TP 130 -> OPEN, exited false, netR null.
    runCase("Case 6: Walang exit - OPEN", {
      bars: [bar(100, 101, 99, 100), bar(100, 102, 99, 101), bar(101, 103, 100, 102)],
      entryPrice: 100, direction: "long", slPrice: 90, tpPrice: 130, trailDist: null,
      feeR: 0, slippageR: 0, slDist: 10
    }, { exited: false, exitReason: "OPEN", netR: null });
    // Case 7: Bar index 2 (yung 130 bar), best = 101 lang (mula Bar index 1) -> trailStop 96, low 98 > 96 -> WALANG exit.
    //         Bar index 3, best = 130 na (mula Bar index 2) -> trailStop 125, open 120 <= 125 -> gap fill sa open 120, TRAIL.
    //         Kung same-bar trail yung gamit, mag-e-exit na sa Bar index 2 sa 125 — kaya exitBarIndex 3 + exitPrice 120 yung patunay.
    runCase("Case 7: Same-bar trail - trail sa Bar2, epekto sa Bar3 lang", {
      bars: [bar(100, 100, 100, 100), bar(100, 101, 100, 101), bar(101, 130, 98, 120), bar(120, 120, 114, 114)],
      entryPrice: 100, direction: "long", slPrice: 80, tpPrice: 200, trailDist: 5,
      feeR: 0, slippageR: 0, slDist: 20
    }, { exitReason: "TRAIL", exitPrice: 120, exitBarIndex: 3 });
    return { pass: errors.length === 0, errors: errors, golden: golden };
  }

  if(typeof window !== "undefined"){
    window.DJTECH_CORE = { simulate: simulate, runOne: runOne, atr: atr, fundingR: fundingR, determinismHash: determinismHash, getHash: determinismHash, hash: determinismHash, checkGolden: checkGolden };
  }
  if(typeof module !== "undefined" && module.exports){
    module.exports = { simulate: simulate, runOne: runOne, atr: atr, fundingR: fundingR, determinismHash: determinismHash, getHash: determinismHash, hash: determinismHash, checkGolden: checkGolden };
  }
})();
<!-- END FILE: Js/Core.js -->