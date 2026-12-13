// START FILE: Js/DbSave.js
// PATH: C:\xampp\htdocs\djtech\newbuilder\Js\DbSave.js
// BAGONG FILE — STANDALONE. 2 klase ng record, magkahiwalay: per-round record at summary record. Mag-save ng per-round record at summary record, 2 klase, magkahiwalay.
// WALANG HOOK DITO — walang tawag sa AutoRun. 2 function lang na naghihintay tawagin: saveAutoRunRound (per-round) at saveAutoRunSummary (summary). Yung hook sa AutoRun.js, HIWALAY na file task yun, pagkatapos ma-QA to.
// WALANG binabago dito: grid, Pass rules, Strategy14-MIX12 LOCKED, HUNT logic, TOP 1 sort, Monthly Income, COPY, fetch (sa Newbuilder.js / Hunt.js), buttons, header, tabs, HUNT box, Right box, 1 STATUS LINE.
// WALANG global na ni-overwrite (maliban sa 2 function + helpers na bago dito sa file na to). Walang binabago sa lastHuntText, lastAutoText, huntBox, rightReportBox, lastHuntResult.
// Pag fail: return false lang + 1 line na DB SAVE FAIL log. HINDI mag-crash, HINDI hihinto yung AUTO RUN, HINDI magpapakita ng popup/alert. Walang retry, walang queue.
"use strict";
  // oneFailLog(msg) — 1 line lang na fail log, kahit anong mangyari. Shared ng postToDb + 2 public functions — hindi inuulit sa bawat function. log() galing sa wiring (Newbuilder.js) — pag wala, console.log. Hindi nag-throw.
  function oneFailLog(msg){
    try{
      if(typeof log === "function"){ log(msg); }
      else if(typeof console !== "undefined" && typeof console.log === "function"){ console.log(msg); }
    }catch(e){ /* log mismo nag-fail — hindi pwedeng mag-crash yung save, hindi pwedeng mag-throw */ }
  }
  // postToDb(payload, failLabel) — 1 SHARED PRIVATE HELPER lang. Sya lang yung mag-POST sa PHP + mag-fail-log. Yung 2 public functions, tatawag lang dito. Hindi dinoble yung fetch / error handling.
  // Endpoint: PHP/dbsave.php?action=save_round — JSON body lang. Walang ibang endpoint. Yung kind ("round" vs "summary") sa body, yun yung babasahin ng PHP para malaman kung per-round record o summary record.
  // Pag success (response.ok): return true lang, walang log — para hindi dumumi yung LOG box (4-line SUMMARY + 1 DONE lang).
  // Pag fail: return false lang + 1 line na failLabel + detalye. Walang throw, walang alert, walang popup, walang retry, walang queue.
  async function postToDb(payload, failLabel){
    try{
      if(typeof fetch !== "function"){
        oneFailLog(failLabel + " — fetch, wala.");
        return false;
      }
      var body = JSON.stringify(payload); // Pag hindi ma-stringify (circular), mahuhuli ng catch sa baba — return false, 1 log lang.
      var res = await fetch("PHP/dbsave.php?action=save_round", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body
      });
      if(!res || res.ok !== true){
        oneFailLog(failLabel + ", hindi OK (status: " + String(res && res.status !== undefined ? res.status : "(wala)") + ").");
        return false;
      }
      return true;
    }catch(e){
      // Kahit anong error — fetch nag-reject, network down, walang PHP, JSON.stringify nag-fail — dito lang bumabagsak, 1 log lang, return false.
      oneFailLog(failLabel + " — fetch error (error: " + String((e && e.message) ? e.message : e) + ").");
      return false;
    }
  }
  // saveAutoRunRound(roundData) — per-round record LANG. Tumatanggap ng 1 object, nag-POST sa PHP, nagbabalik ng true / false (Promise).
  // roundData, LAHAT galing sa caller — hindi nagco-compute dito:
  //   { runId, round, grid: { sl, tp, trail }, top1: { sl, tp, trail, buildEndFund }, top3: [ { kind, sl, tp, trail } ], determinismHash, savedAt }
  // WALANG status, stopReason, screeningCount, finalPassCount dito — hindi nya fields yun, sa summary yun.
  // Tinatawag to ng hook sa AutoRun.js (HIWALAY na task) sa dulo ng BAWAT successful round, agad-agad — hindi hihintayin yung dulo ng run. Kaya pag nag-crash / nag-STOP / nag-brownout sa Round 3, naka-save na yung Round 1 at Round 2.
  async function saveAutoRunRound(roundData){
    if(!roundData || typeof roundData !== "object"){
      oneFailLog("DB SAVE FAIL — round, hindi object (runId: (wala)).");
      return false;
    }
    if(!roundData.runId){
      oneFailLog("DB SAVE FAIL — round, walang runId.");
      return false;
    }
    if(typeof roundData.round !== "number"){
      oneFailLog("DB SAVE FAIL — round, round hindi numero (runId: " + String(roundData.runId) + ").");
      return false;
    }
    var payload = {
      kind: "round",
      runId: roundData.runId,
      round: roundData.round,
      grids: roundData.grids,
      top1: roundData.top1,
      top3: roundData.top3,
      determinismHash: roundData.determinismHash || "",
      savedAt: roundData.savedAt || new Date().toISOString()
    };
    return postToDb(payload, "DB SAVE FAIL — round (runId: " + String(roundData.runId) + ", round: " + String(roundData.round) + ")");
  }
  // saveAutoRunSummary(summaryData) — summary record LANG. Tumatanggap ng 1 object, nag-POST sa PHP, nagbabalik ng true / false (Promise).
  // summaryData, LAHAT galing sa caller — hindi nagco-compute dito:
  //   { runId, status, stopReason, screeningCount, finalPassCount, determinismHash, savedAt }
  // WALANG round, grid, top1, top3 dito — hindi nya fields yun, sa per-round yun.
  // Tinatawag to ng hook sa AutoRun.js (HIWALAY na task) 1 beses lang sa dulo ng AUTO RUN.
  async function saveAutoRunSummary(summaryData){
    if(!summaryData || typeof summaryData !== "object"){
      oneFailLog("DB SAVE FAIL — summary, hindi object (runId: (wala)).");
      return false;
    }
    if(!summaryData.runId){
      oneFailLog("DB SAVE FAIL — summary, walang runId.");
      return false;
    }
    if(typeof summaryData.status !== "string"){
      oneFailLog("DB SAVE FAIL — summary, status hindi string (runId: " + String(summaryData.runId) + ").");
      return false;
    }
    var payload = {
      kind: "summary",
      runId: summaryData.runId,
      status: summaryData.status,
      stopReason: summaryData.stopReason || "",
      screeningCount: typeof summaryData.screeningCount === "number" ? summaryData.screeningCount : 0,
      finalPassCount: typeof summaryData.finalPassCount === "number" ? summaryData.finalPassCount : 0,
      determinismHash: summaryData.determinismHash || "",
      savedAt: summaryData.savedAt || new Date().toISOString()
    };
    return postToDb(payload, "DB SAVE FAIL — summary (runId: " + String(summaryData.runId) + ")");
  }

// END FILE: Js/DbSave.js
