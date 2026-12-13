// START FILE: Js/Sleep.js
// PATH: C:\xampp\htdocs\djtech\newbuilder\Js\Sleep.js
// SLEEPMODE lang, para sa v8. Sensor + setter lang — mag-set lang ng sleep = true,
// HINDI mag-block ng call. Hindi ginalaw: HUNT compute, Pass rules, grid, cache,
// Monthly Income (FULL/59.0), COPY logic, fetch PHP/candles.php?action=candles,
// Js/Newbuilder.js (maliban sa 3-line hook + 2 supporting lines), Js/Hunt.js file,
// header, TAB LOGS / HUNT LOG, 8 buttons sa baba, <style>, Css/Newbuilder.css.
// 2 TRIGGER, parehong nagse-set lang ng sleep (yung hook sa Newbuilder.js yung
// mag-skip ng 1 round, auto-clear, tuloy):
//  (1) 2x sunod AUTO RUN DONE — status: NO FINAL PASS FOUND -> log "SLEEPMODE — pause 1 round".
//      Yung DONE line, nasa #log (v8 format: "AUTO RUN DONE — status: X | search rounds: N / 5").
//      Yung ibang status (FINAL PASS FOUND / DATA INCOMPLETE / STOPPED BY USER / PRE FAIL),
//      nagre-reset ng streak — hindi sila NO FINAL PASS.
//  (2) Idle 5 min habang naka-AUTO -> log "SLEEPMODE — idle, pause".
// CONTINUE / START, gumigising via wake() — tinatawag ni Control.js.
// Shared state: window.DJTECH_CONTROL.state (si Control.js yung may-ari). Pag wala si Control.js,
// local state lang — log pa rin, pero walang hook na maghihintay (hindi naka-install si Control.js).
(function(){
  var st = (window.DJTECH_CONTROL && window.DJTECH_CONTROL.state) || { stop: false, pause: false, sleep: false, sleepReason: "", streak: 0, paper: true, pausedAtRound: 0 };
  function el(id){ return document.getElementById(id); }
  function logToLog(msg){
    var l = el("log"); if(!l) return;
    l.textContent += "\n[" + new Date().toISOString() + "] " + msg;
    l.scrollTop = l.scrollHeight;
  }
  function render(){ var c = window.DJTECH_CONTROL; if(c && typeof c.render === "function") c.render(); }
  function huntStatusText(){ var n = el("huntStatus"); return n ? n.textContent : ""; }
  function autoActive(){ return huntStatusText().indexOf("AUTO RUN TUMATAKBO") >= 0; }
  function wake(){
    if(!st.sleep) return;
    st.sleep = false; st.sleepReason = "";
    logToLog("SLEEPMODE — gising, tuloy.");
    render();
  }
  // TRIGGER 1: bantayan yung #log. Bawat AUTO RUN DONE, i-check yung status.
  // setTimeout 3s — para naka-load na si Control.js / #log bago mag-observe.
  setTimeout(function(){
    var logEl = el("log"); if(!logEl) return;
    var lastLen = logEl.textContent.length;
    var mo = new MutationObserver(function(){
      var full = logEl.textContent;
      if(full.length <= lastLen) return;
      var fresh = full.slice(lastLen); lastLen = full.length;
      var m = /AUTO RUN DONE — status: ([^|]+)/.exec(fresh); if(!m) return;
      var status = m[1].trim();
      if(status === "NO FINAL PASS FOUND"){
        st.streak++;
        if(st.streak >= 2){
          st.streak = 0; st.sleep = true; st.sleepReason = "cooldown";
          logToLog("SLEEPMODE — pause 1 round");
          render();
        } else { render(); }
      } else { if(st.streak !== 0){ st.streak = 0; render(); } }
    });
    mo.observe(logEl, { childList: true, characterData: true, subtree: true });
  }, 3000);
  // TRIGGER 2: idle 5 min habang naka-AUTO. User activity = click / key / galaw ng mouse / scroll.
  var lastActivity = Date.now();
  function poke(){ lastActivity = Date.now(); }
  ["click", "keydown", "mousemove", "wheel", "touchstart"].forEach(function(t){
    document.addEventListener(t, poke, true);
  });
  setInterval(function(){
    if(st.sleep) return;
    if(!autoActive()) return;
    if(Date.now() - lastActivity > 5 * 60 * 1000){
      st.sleep = true; st.sleepReason = "idle";
      logToLog("SLEEPMODE — idle, pause");
      render();
    }
  }, 30000);
  window.DJTECH_SLEEP = { wake: wake };
})();
// END FILE: Js/Sleep.js
