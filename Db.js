// START FILE: Js/Db.js
// PATH: C:\xampp\htdocs\djtech\newbuilder\Js\Db.js
// DB / CACHE STATUS lang. Basa lang sa #log / #huntBox / #detBox. Maliit lang, isang trabaho.
// Walang bagong fetch, walang bagong compute, hindi ginalaw yung fetch URL, hindi ginalaw
// yung HUNT compute / cache / Pass rules / grid / Monthly Income / COPY.
// TANDAAN: yung candleCache / huntResultCache / lastDetHash, nasa loob ng IIFE ni
// Newbuilder.js — hindi sila global, hindi sila mababasa mula dito. Kaya yung ipinapakita
// dito, galing sa mga log lines + box text na sinusulat na mismo ng Newbuilder.js
// (CACHE HIT/MISS — candles, FETCH OK, CACHE HIT/MISS — HUNT result, Candles M30:,
// Determinism hash:, DETERMINISM PASS — hash=). Walang iniimbentong numero.
// BAKIT BINAGO (DB TAB FAIL): yung parsing mismo, tumatama sa totoong v8 log text
// (na-test: CACHE MISS -> candles + last fetch + MISS + hash; CACHE HIT -> HIT;
// HUNT -> M30 + HUNT cache). Yung bug, yung observer lang yung trigger — pag hindi
// naka-attach / hindi nag-fire yung MutationObserver (o hindi pa ready yung elements
// nung nag-load si Db.js), hindi kailanman mag-u-update yung DB tab. Kaya ngayon,
// 3 trigger: MutationObserver + poll kada 2s + render pag binuksan yung DB tab.
// Pag hindi pa nag-PRE, (wala pa) lang — tama yun. Pag nag-HUNT na, saka lang
// mag-update yung M30 at Cache — HUNT result (gagaling lang sila sa HUNT lines).
// KEEP-LAST (DB M30 + HASH FIX): pag HUNT cache HIT, ni-o-overwrite yung huntBox /
// detBox ng bagong render na minsan walang valid M30 / hash ("(wala)" o walang
// "Candles M30:" line) — kaya (wala pa) / blanko yung DB tab kahit may HUNT na.
// Kaya i-keep yung huling M30 at huling hash na nabasa nung huling HUNT na MISS.
// Pag wala pang MISS, saka lang (wala pa). Hindi iniimbento: yung huling nabasa lang
// yung pinapakita, hindi hardcode na 43080 / 741638a5.
(function(){
  var lastM30 = null; // Huling valid M30 galing sa huling HUNT na MISS (hal. "43080 M30 candles").
  var lastHash = null; // Huling valid hash galing sa huling HUNT na MISS (hal. "741638a5").
  function el(id){ return document.getElementById(id); }
  function set(id, v){ var n = el(id); if(n) n.textContent = v; }
  function text(id){ var n = el(id); return n ? n.textContent : ""; }
  function lastMatch(re, src){
    var g = new RegExp(re.source, "g");
    var m = null, cur = null;
    while((cur = g.exec(src)) !== null){ m = cur; }
    return m;
  }
  function lineOf(src, idx){
    var start = src.lastIndexOf("\n", idx) + 1;
    var end = src.indexOf("\n", idx);
    if(end < 0) end = src.length;
    return src.slice(start, end);
  }
  function tsOf(line){
    var m = /\[([^\]]+)\]/.exec(line);
    return m ? m[1] : "";
  }
  function render(){
    var log = text("log");
    // Candles + cache (candles) + last fetch — galing sa pinakahuling candle cache line sa #log.
    // Totooong v8 log text (Js/Newbuilder.js, runPre):
    //   "CACHE HIT — candles: N candles. Hindi na nag-fetch..."
    //   "CACHE MISS — candles: nag-fetch, N candles. Ni-cache..."
    //   "FETCH OK — total merged candles (5 coins): N"
    var candles = "(wala pa — mag-PRE CHECK muna)";
    var cacheCandles = "(wala pa)";
    var lastFetch = "(wala pa)";
    var cm = lastMatch(/(CACHE HIT — candles: |CACHE MISS — candles: nag-fetch, |FETCH OK — total merged candles \(5 coins\): )([\d,]+)/, log);
    if(cm){
      candles = cm[2] + " candles";
      if(cm[1].indexOf("CACHE HIT") === 0){
        cacheCandles = "HIT — " + cm[2] + " candles (hindi nag-fetch)";
      } else {
        cacheCandles = "MISS — nag-fetch, " + cm[2] + " candles";
      }
    }
    // Last fetch = timestamp nung huling totoong fetch (CACHE MISS line). Pag CACHE HIT lang,
    // walang bagong fetch — mananatili yung huling MISS timestamp (tama: yun yung huling fetch).
    var mm = lastMatch(/CACHE MISS — candles: nag-fetch, [\d,]+/, log);
    if(mm) lastFetch = tsOf(lineOf(log, mm.index)) || "(walang timestamp)";
    // Cache (HUNT result) — pinakahuling HUNT cache line sa #log. Pag wala pa nag-HUNT, (wala pa).
    // Totoong v8 log text: "CACHE HIT — HUNT result (grid ...)" / "CACHE MISS — HUNT result (grid ...)".
    var hm = lastMatch(/CACHE (HIT|MISS) — HUNT result/, log);
    var cacheHunt = hm
      ? (hm[1] === "HIT" ? "HIT — ni-reuse yung HUNT result, hindi nag-compute" : "MISS — nag-compute, ni-cache")
      : "(wala pa)";
    // M30 — kung saan man may "Candles M30: N": #huntBox muna, #log pangalawa,
    // buong page (body) pangatlo — dun minsan naka-render yung COPY report text.
    // BAKIT: pag HUNT FAIL / may TOP 1, yung #huntBox, TOP 1 block lang (walang
    // "Candles M30:" line) o FAIL text. Yung buong report na may M30, nasa COPY
    // text / #log. KEEP-LAST pa rin: pag valid yung bagong M30, i-store. Pag hindi
    // valid, i-keep yung huli. Pag wala pang HUNT na MISS, saka lang (wala pa).
    // M30 = bilang lang, kaya numeric lang yung valid — "(wala)" / hindi numero,
    // hindi i-store (kaya hindi ma-capture ng label lang). Hindi iniimbento:
    // kung ano yung nabasa sa huntBox / log / page, yun yung ipapakita.
    var hb = text("huntBox");
    var m30raw = "";
    // EXPOSE (1-line sa Newbuilder.js): window.DJTECH_DB_M30 = N, galing mismo sa
    // HUNT result. Pinaka-una: kahit TOP 1 / FAIL yung huntBox, nandito yung M30.
    // Pag wala pa (undefined / hindi numero), fall through sa huntBox / log / page / keep-last.
    try{ var wM30 = (typeof window !== "undefined") ? window.DJTECH_DB_M30 : null; if(wM30 !== null && wM30 !== undefined && /^[\d,]+$/.test(String(wM30).trim())) m30raw = String(wM30).trim(); }catch(e){}
    if(!/^[\d,]+$/.test(m30raw)){
      var m30m = /Candles M30:\s*([^\n,]+)/.exec(hb);
      if(m30m) m30raw = m30m[1].trim();
    }
    if(!/^[\d,]+$/.test(m30raw)){
      var lm30 = lastMatch(/Candles M30:\s*([^\n,]+)/, log);
      if(lm30) m30raw = lm30[1].trim();
    }
    if(!/^[\d,]+$/.test(m30raw)){
      var bodyText = "";
      try{ bodyText = (document.body && document.body.textContent) || ""; }catch(e){ bodyText = ""; }
      var bm30 = lastMatch(/Candles M30:\s*([^\n,]+)/, bodyText);
      if(bm30) m30raw = bm30[1].trim();
    }
    if(/^[\d,]+$/.test(m30raw)) lastM30 = m30raw + " M30 candles";
    var m30 = lastM30 || "(wala pa — mag-HUNT muna)";
    // Determinism hash — #detBox muna, #huntBox pangalawa, #log pangatlo.
    // #detBox (updateDeterminismHash): "Determinism hash: 741638a5\nSource: ...".
    // #log fallback: "DETERMINISM PASS — hash=741638a5 ..." at "HUNT DONE — ... determinism=741638a5".
    // Kung FAIL yung hash (walang Core / walang hash), (wala pa) — hindi FAIL text yung ipapakita.
    var hash = "(wala pa)";
    var dm = /Determinism hash:\s*([^\n]+)/.exec(text("detBox"));
    if(dm && dm[1].indexOf("FAIL") < 0){
      hash = dm[1].trim();
    } else {
      var hb2 = /Determinism hash:\s*([^\n]+)/.exec(hb);
      if(hb2 && hb2[1].indexOf("FAIL") < 0){
        hash = hb2[1].trim();
      } else {
        var hm2 = /DETERMINISM PASS — hash=([A-Za-z0-9]+)/.exec(log);
        if(hm2) hash = hm2[1];
        else {
          var lm = /determinism=([^\s\n]+)/.exec(log);
          if(lm && lm[1].indexOf("FAIL") < 0) hash = lm[1];
        }
      }
    }
    // KEEP-LAST: pag HUNT cache HIT at walang valid hash sa bagong render,
    // i-keep yung huling hash galing sa huling HUNT na MISS. Pag wala pang MISS, (wala pa).
    // FAIL / "(wala)" / blanko, hindi i-store — hindi nila buburahin yung huling valid hash.
    if(hash !== "(wala pa)" && hash !== "(wala)" && hash.indexOf("FAIL") < 0) lastHash = hash;
    hash = lastHash || "(wala pa)";
    set("dbCandles", candles);
    set("dbM30", m30);
    set("dbLastFetch", lastFetch);
    set("dbCacheCandles", cacheCandles);
    set("dbCacheHunt", cacheHunt);
    set("dbHash", hash);
  }
  // SELF-HEALING attach: pag wala pa yung elements nung nag-load si Db.js, mag-retry
  // (hindi tulad ng dati na isang beses lang nag-try, pag wala, hindi na nag-observe).
  var watching = false;
  function startWatch(){
    if(watching) return;
    var logEl = el("log"), hbEl = el("huntBox"), detEl = el("detBox");
    if(!logEl || !hbEl || !detEl) return;
    var mo = new MutationObserver(function(){ render(); });
    [logEl, hbEl, detEl].forEach(function(n){
      mo.observe(n, { childList: true, characterData: true, subtree: true });
    });
    watching = true;
  }
  render();
  startWatch();
  // Fallback poll: kahit hindi nag-fire yung MutationObserver, mag-update pa rin yung
  // DB tab (max 2s delay). At sinubukan ulit i-attach yung observer pag wala pa.
  setInterval(function(){ startWatch(); render(); }, 2000);
  // Render pag binuksan yung DB tab — sigurado, fresh yung makikita pag nag-click ka ng DB.
  var tabRadio = el("tabDb");
  if(tabRadio) tabRadio.addEventListener("change", function(){ render(); });
  var tabLabel = (typeof document.querySelector === "function") ? document.querySelector('label[for="tabDb"]') : null;
  if(tabLabel) tabLabel.addEventListener("click", function(){ setTimeout(render, 50); });
})();
// END FILE: Js/Db.js
