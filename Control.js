// START FILE: Js/Control.js
// PATH: C:\xampp\htdocs\djtech\newbuilder\Js\Control.js
// START / PAUSE / CONTINUE / STOP + PAPER MODE. FLAG-ONLY lang — mag-set lang ng flags.
// Para sa v8 (5-round loop). Hindi ginalaw: HUNT compute, Pass rules, grid, cache,
// Monthly Income (FULL/59.0), COPY logic, fetch PHP/candles.php?action=candles,
// Js/Newbuilder.js (maliban sa 3-line hook + 2 supporting lines), Js/Hunt.js file,
// header, TAB LOGS / HUNT LOG, 8 buttons sa baba, <style>, Css/Newbuilder.css.
// WALANG WRAPPER NA DITO. Yung wrapper (block ng runHunt), TINANGGAL — yung hook sa
// Newbuilder.js (while(rounds < 5), pagkatapos ng rounds++) na yung naghihintay.
// Pag naiwan yung wrapper, papatayin niya yung run (null -> walang combos -> break)
// bago pa makarating sa hook, kaya hindi magiging totoong resume.
// PAANO GUMAGANA NGAYON (v8):
//  START — bagong AUTO RUN (btnAutoRun.click()), pag walang tumatakbo.
//  PAUSE — pause = true lang. Yung runAuto, naghihintay sa hook sa next round boundary.
//    Hindi nag-exit, hindi nag-reset, hindi nag-next round. Yung run, buhay pa.
//  CONTINUE — pause = false + sleep = false lang. HINDI nag-click ng AUTO ulit.
//    Yung naghihintay na run mismo yung tumutuloy sa NEXT ROUND. Totoong resume:
//    PAUSE sa Round 3/5 -> CONTINUE -> Round 4/5, hindi Round 1.
//  STOP — stop = true lang (+ pause = false). Yung runAuto, mag-a-abort sa hook
//    (break), status STOPPED BY USER (hindi ma-overwrite ng screening).
//    Hindi magtutuloy kahit i-CONTINUE. Kailangan START ulit para bagong run.
//  SLEEPMODE — sleep = true lang (si Sleep.js yung nagse-set). Yung runAuto, sa next
//    round boundary, i-skip yung round na yun (pause 1 round), auto-clear, tuloy.
//  HONEST LIMIT: yung hook, round boundary lang (pagkatapos ng rounds++). Pag nasa
//    gitna na ng HUNT compute ng isang round (sync, sa loob ng Hunt.js), hindi siya
//    ma-pause / ma-stop — tatapusin muna yung round na yun. Yung PAUSE / STOP,
//    gagana sa next round boundary.
//  PAPER MODE: default ON. Walang live order kahit kailan. Pag pinindot yung toggle,
//  log lang yung safety line, PAPER pa rin.
(function(){
  var st = { stop: false, pause: false, sleep: false, sleepReason: "", streak: 0, paper: true, pausedAtRound: 0 };
  window.DJTECH_CONTROL = { state: st, start: doStart, pause: doPause, continueRun: doContinue, stop: doStop, render: render, wakeSleep: wakeSleep };
  function el(id){ return document.getElementById(id); }
  function logToLog(msg){
    var l = el("log"); if(!l) return;
    l.textContent += "\n[" + new Date().toISOString() + "] " + msg;
    l.scrollTop = l.scrollHeight;
  }
  function huntStatusText(){ var n = el("huntStatus"); return n ? n.textContent : ""; }
  function autoActive(){ return huntStatusText().indexOf("AUTO RUN TUMATAKBO") >= 0; }
  function statusRound(){
    var m = /Round\s+(\d+)\s*\/\s*5/.exec(huntStatusText());
    return m ? parseInt(m[1], 10) : 0;
  }
  function sleepReasonText(){
    if(!st.sleep) return "";
    return st.sleepReason === "idle" ? "IDLE — 5 min walang galaw" : "COOLDOWN — 2x NO FINAL PASS";
  }
  function render(){
    var s = el("controlStatusText");
    if(s){
      if(st.stop) s.textContent = "STATUS: STOPPED BY USER";
      else if(st.pause) s.textContent = "STATUS: PAUSED — Round " + st.pausedAtRound + "/5";
      else if(st.sleep) s.textContent = "STATUS: SLEEPMODE — " + sleepReasonText();
      else s.textContent = "STATUS: READY";
    }
    var p = el("paperModeText");
    if(p) p.textContent = "PAPER MODE — walang live order";
    var pb = el("btnPaperToggle");
    if(pb) pb.textContent = "PAPER MODE: ON";
    var c = el("cooldownText");
    if(c) c.textContent = "COOLDOWN / SLEEPMODE: " + (st.sleep ? "ON — " + sleepReasonText() : "OFF") + " — NO FINAL PASS streak: " + st.streak + "/2";
    var sl = el("sleepText");
    if(sl) sl.textContent = "SLEEPMODE: " + (st.sleep ? "ON — " + sleepReasonText() + " — susunod na round, i-skip" : "OFF");
    var bStart = el("btnStart"); if(bStart) bStart.disabled = false;
    var bPause = el("btnPause"); if(bPause) bPause.disabled = st.stop || st.pause;
    var bCont = el("btnContinue"); if(bCont) bCont.disabled = st.stop || (!st.pause && !st.sleep);
    var bStop = el("btnStop"); if(bStop) bStop.disabled = st.stop;
  }
  function wakeSleep(){
    if(window.DJTECH_SLEEP && typeof window.DJTECH_SLEEP.wake === "function"){ window.DJTECH_SLEEP.wake(); return; }
    if(!st.sleep) return;
    st.sleep = false; st.sleepReason = "";
    logToLog("SLEEPMODE — gising, tuloy.");
    render();
  }
  function clickAuto(){
    var b = el("btnAutoRun");
    if(b){ b.click(); return true; }
    logToLog("START FAIL — btnAutoRun hindi nakita.");
    return false;
  }
  function doStart(){
    if(autoActive()){ logToLog("START — may tumatakbo pang AUTO RUN, hindi nag-START ulit."); return; }
    st.stop = false; st.pause = false; st.pausedAtRound = 0;
    wakeSleep();
    logToLog("START — bagong AUTO RUN, same flow ng AUTO ngayon.");
    render();
    clickAuto();
  }
  function doPause(){
    if(st.stop){ logToLog("PAUSE — naka-STOP na. Pindutin START para bagong run."); return; }
    if(st.pause) return;
    if(!autoActive()){ logToLog("PAUSE — walang tumatakbong AUTO RUN."); return; }
    st.pause = true;
    st.pausedAtRound = statusRound();
    logToLog("PAUSED — hihinto sa next round. Naka-save: Round " + st.pausedAtRound + "/5. Pindutin CONTINUE para tumuloy.");
    render();
  }
  function doContinue(){
    if(st.stop){ logToLog("CONTINUE — STOPPED BY USER. Hindi magtutuloy kahit i-CONTINUE. Pindutin START para bagong run."); return; }
    if(!st.pause && !st.sleep){ logToLog("CONTINUE — walang naka-PAUSE / SLEEPMODE. Pindutin START para bagong run."); return; }
    st.pause = false; st.pausedAtRound = 0;
    wakeSleep();
    logToLog("CONTINUE — tuloy. Yung naghihintay na run mismo yung tumutuloy sa next round — hindi nag-restart sa Round 1.");
    render();
  }
  function doStop(){
    if(st.stop) return;
    st.stop = true; st.pause = false; st.pausedAtRound = 0;
    logToLog("STOPPED BY USER — hinto na talaga. Hindi magtutuloy kahit i-CONTINUE. Pindutin START para bagong run.");
    render();
  }
  function doPaperToggle(){
    logToLog("LIVE MODE — hindi pa enabled, PAPER pa rin. Walang live order, walang real money.");
    render();
  }
  // Buttons sa TAB 3 CONTROL. Hindi ito yung 8 buttons sa baba.
  var bStart = el("btnStart"); if(bStart) bStart.addEventListener("click", doStart);
  var bPause = el("btnPause"); if(bPause) bPause.addEventListener("click", doPause);
  var bCont = el("btnContinue"); if(bCont) bCont.addEventListener("click", doContinue);
  var bStop = el("btnStop"); if(bStop) bStop.addEventListener("click", doStop);
  var bPaper = el("btnPaperToggle"); if(bPaper) bPaper.addEventListener("click", doPaperToggle);
  render();
  logToLog("PAPER MODE — walang live order");
})();
// END FILE: Js/Control.js
