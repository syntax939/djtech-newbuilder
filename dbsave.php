<?php
// START FILE: PHP/dbsave.php
// PATH: C:\xampp\htdocs\djtech\newbuilder\PHP\dbsave.php
// BAGONG FILE — STORE LANG. Walang compute, walang SQL, walang eval.
// Tumatanggap ng POST JSON lang, mula sa Js/DbSave.js (postToDb).
// Endpoint: PHP/dbsave.php?action=save_round — 1 endpoint lang.
// 2 klase ng record, magkahiwalay na file:
//   kind = "round"   -> PHP/data/autorun_rounds.jsonl
//   kind = "summary" -> PHP/data/autorun_summaries.jsonl
// Bawat record, 1 linya lang (JSON per line), i-append lang sa dulo.
// WALANG binabago dito: grid, Pass rules, Strategy14-MIX12 LOCKED, HUNT logic, TOP 1 sort, Monthly Income, COPY, fetch, buttons, header, tabs, HUNT box, Right box, 1 STATUS LINE.
// WALANG ibang file na gagalawin — PHP/dbsave.php lang, + yung 2 JSONL file na sya mismo yung gagawa.
// Pag fail: HTTP status lang + JSON { ok: false }. Walang HTML, walang echo ng record.

// fail(code, msg) — 1 SHARED HELPER lang para sa lahat ng fail. HTTP status + JSON lang, tapos exit. Walang HTML.
function fail($code, $msg){
  http_response_code($code);
  header("Content-Type: application/json");
  echo json_encode(array("ok" => false, "error" => $msg));
  exit;
}

// 1. Method: POST lang. Pag hindi POST, 405.
if(!isset($_SERVER["REQUEST_METHOD"]) || $_SERVER["REQUEST_METHOD"] !== "POST"){
  fail(405, "POST lang.");
}

// 2. Query: ?action=save_round lang. Pag ibang action, 400.
if(!isset($_GET["action"]) || $_GET["action"] !== "save_round"){
  fail(400, "action=save_round lang.");
}

// 3. Body: JSON lang, basahin sa php://input. Pag hindi valid JSON, 400.
$raw = file_get_contents("php://input");
$body = json_decode($raw, true);
if(!is_array($body)){
  fail(400, "JSON body lang.");
}

// 4. kind sa body — "round" vs "summary". Pag wala o ibang value, 400. Hindi huhulaan.
if(!isset($body["kind"]) || ($body["kind"] !== "round" && $body["kind"] !== "summary")){
  fail(400, "kind round o summary lang.");
}
$kind = $body["kind"];

// 5. Validate bawat kind, bago i-store. Yung known fields lang yung i-store, hindi yung buong body.
$record = array("kind" => $kind);
if($kind === "round"){
  // runId — hindi blank. Pag wala, 400.
  if(!isset($body["runId"]) || !is_string($body["runId"]) || trim($body["runId"]) === ""){
    fail(400, "round, walang runId.");
  }
  // round — numero. Pag wala o hindi numero, 400.
  if(!isset($body["round"]) || !is_numeric($body["round"])){
    fail(400, "round, round hindi numero.");
  }
  // grids — array. Pag wala o hindi array, 400.
  if(!isset($body["grids"]) || !is_array($body["grids"])){
    fail(400, "round, grids hindi array.");
  }
  // top1 — PWEDE NULL O OBJECT. Pag null, tanggapin, i-store. Yan yung legit na round na natapos yung HUNT pero walang TOP 3.
  // Pag wala yung field, tanggapin pa rin, i-store bilang null. Pag ibang type (string, numero, boolean), 400.
  if(!array_key_exists("top1", $body)){
    $top1 = null;
  }else if($body["top1"] === null || is_array($body["top1"])){
    $top1 = $body["top1"];
  }else{
    fail(400, "round, top1 null o object lang.");
  }
  // top3 — PWEDE EMPTY ARRAY. Pag [], tanggapin, i-store. Yan yung kasama ng top1: null.
  // Pag wala yung field, tanggapin pa rin, i-store bilang []. Pag hindi array, 400.
  if(!array_key_exists("top3", $body)){
    $top3 = array();
  }else if(is_array($body["top3"])){
    $top3 = $body["top3"];
  }else{
    fail(400, "round, top3 array lang.");
  }
  $record["runId"] = $body["runId"];
  $record["round"] = (int)$body["round"];
  $record["grids"] = $body["grids"];
  $record["top1"] = $top1;
  $record["top3"] = $top3;
  $record["determinismHash"] = (isset($body["determinismHash"]) && is_string($body["determinismHash"])) ? $body["determinismHash"] : "";
  $record["savedAt"] = (isset($body["savedAt"]) && is_string($body["savedAt"]) && trim($body["savedAt"]) !== "") ? $body["savedAt"] : date("c");
  $fileName = "autorun_rounds.jsonl";
}else{
  // Summary.
  // runId — hindi blank. Pag wala, 400.
  if(!isset($body["runId"]) || !is_string($body["runId"]) || trim($body["runId"]) === ""){
    fail(400, "summary, walang runId.");
  }
  // status — string. Pag wala o hindi string, 400.
  if(!isset($body["status"]) || !is_string($body["status"])){
    fail(400, "summary, status hindi string.");
  }
  // Yung iba, optional — default lang pag wala, hindi FAIL.
  $record["runId"] = $body["runId"];
  $record["status"] = $body["status"];
  $record["stopReason"] = (isset($body["stopReason"]) && is_string($body["stopReason"])) ? $body["stopReason"] : "";
  $record["screeningCount"] = (isset($body["screeningCount"]) && is_numeric($body["screeningCount"])) ? (int)$body["screeningCount"] : 0;
  $record["finalPassCount"] = (isset($body["finalPassCount"]) && is_numeric($body["finalPassCount"])) ? (int)$body["finalPassCount"] : 0;
  $record["determinismHash"] = (isset($body["determinismHash"]) && is_string($body["determinismHash"])) ? $body["determinismHash"] : "";
  $record["savedAt"] = (isset($body["savedAt"]) && is_string($body["savedAt"]) && trim($body["savedAt"]) !== "") ? $body["savedAt"] : date("c");
  $fileName = "autorun_summaries.jsonl";
}

// 6. Storage — __DIR__ + /data/, hindi current working directory. Kahit saan tawagin yung PHP, tama pa rin yung pupuntahan.
$dir = __DIR__ . "/data";
if(!is_dir($dir)){
  if(!mkdir($dir, 0777, true)){
    fail(500, "hindi magawa yung data folder.");
  }
}
$line = json_encode($record);
if($line === false){
  fail(500, "hindi ma-encode yung record.");
}
// Append lang, hindi o-overwrite. LOCK_EX = file-lock, para pag sabay-sabay dumating yung Round 2 at Round 3, hindi magkakahalo yung linya.
$written = file_put_contents($dir . "/" . $fileName, $line . "\n", FILE_APPEND | LOCK_EX);
if($written === false){
  fail(500, "hindi ma-append yung record.");
}

// 7. Success — HTTP 200 + { ok: true, kind }. Walang HTML, walang echo ng record.
http_response_code(200);
header("Content-Type: application/json");
echo json_encode(array("ok" => true, "kind" => $kind));
// END FILE: PHP/dbsave.php
