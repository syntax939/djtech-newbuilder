<?php
// START FILE: PHP/logger.php
// PATH: C:\xampp\htdocs\djtech\newbuilder\PHP\logger.php
// FILENAME LOCK: PHP/logger.php lang. Replace lang, huwag palitan.
// FINAL NOTE (basahin ng 2nd AI nang hindi na kailangan buksan ibang files):
// ANO GINAGAWA NG FILE NA TO:
//   SAVE lang. Tumatanggap ng POST JSON galing sa Js/Logger.js at Js/Hunt.js, INSERT sa nb_ledger lang.
//   Walang compute ng ATR, breakout, exit, pass. Walang simulate. Log lang.
// PAANO GUMAGANA:
//   POST JSON, Content-Type: application/json, fetch() lang. Tatlong type ang tinatanggap:
//     type "strategy"  — galing sa Logger.js logStrategy: name, filename, strategy_hash, combinations_used, hunt_result, status.
//     type "trade"     — galing sa Logger.js logTrade: strategy_hash, coin, period, entry_time, entry_price, exit_price, direction, sl/tp/trail, netR.
//     type "hunt_run"  — galing sa Logger.js logHuntRun o sa Hunt.js saveHuntLogs: strategy_hash, run_at, determinism_hash, combos, passing, closest_combo, closest_netR.
//   Pag walang type pero may combos/passing (raw runHunt result na pinasa ng Hunt), ituturing na "hunt_run".
//   Pag walang type at walang combos, ituturing na "strategy" pag may name/strategy_hash, kundi ERROR.
// MAP SA nb_ledger (6 columns lang, tulad ng api.php — WALANG ibang column na ina-assume):
//   strategy_name = payload.name / strategy.name / "Strategy 1"
//   strategy_file = payload.filename / "Strategy/Strategy.json"
//   combination   = JSON string ng combination / combos / sl-tp-trail (depende sa type)
//   logtrade      = JSON string ng buong payload (trade o hunt run) — para buo yung record, hindi putol.
//   result        = status / "TESTED" / "PASS" / "FAIL" — galing sa payload, hindi kinocompute dito.
//   notes         = JSON string: { strategy_hash, determinism_hash, warning, saved_at } — para mahanap ulit.
// PAG NA-TEST NA YUNG strategy_hash, MAGBABALA BAGO TUMAKBO ULIT:
//   Bago mag-INSERT ng type "strategy" o "hunt_run" na may strategy_hash, chine-check kung may row na
//   sa nb_ledger na may parehong strategy_hash (hinahanap sa notes, LIKE "%strategy_hash%").
//   Pag meron na: HINDI mag-i-insert ng duplicate. Babalik ng:
//     { ok: false, warning: "NA-TEST NA: strategy_hash ... — magbabala bago tumakbo ulit. Pag gusto mo pa rin tumakbo, i-send ulit na may force: true.", already_tested: true, previous: { ... } }
//   Pag pinadala ulit na may force: true, mag-i-insert pa rin, at notes.warning = "FORCED RE-RUN".
//   Yung type "trade", HINDI chine-check ng duplicate — bawat trade, isang row. Yung strategy/hunt_run lang yung may babala.
// BAWAL gumawa ng table:
//   Pag wala yung nb_ledger table, babalik ng { ok: false, reason: "nb_ledger wala pa — HAYAAAN MUNA, hindi FAIL" }, hindi crash.
//   Pag hindi ma-reach yung DB, babalik ng { ok: false, reason: "DB hindi ma-reach — HAYAAAN MUNA, hindi FAIL (...)" }.
//   Hindi sya mag-FAIL ng HUNT — yung JS caller yung magpapakita ng reason, HAYAAAN MUNA.
// DB: SAME 127.0.0.1 / djtech / root / walang pass, PDO, charset=utf8mb4 (tulad ng candles.php).
// HINDI NYA BINAGO / GINAGALAW:
//   Hindi nya binago Hunt.js, Core.js, Logger.js, candles.php, api.php, Strategy.json, ibang file. logger.php lang.
//   Hindi nya dine-define yung schema — INSERT / SELECT lang. Yung schema, hiwalay na file, hindi ginagawa ngayon.
//   Hindi sya gumagawa ng Live.html, Merger, Updater, Fixer.
//   SYSTEM yung binubuo, hindi FINAL PASS. HUNT pa rin, hindi LOCK.
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

function logger_out($arr, $code = 200){
    http_response_code($code);
    echo json_encode($arr);
    exit;
}
function logger_fail($reason, $code = 200){
    logger_out(array('ok' => false, 'reason' => $reason), $code);
}
if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    logger_out(array('ok' => true));
}

// ---- DB: SAME tulad ng candles.php ----
$host = '127.0.0.1';
$db = 'djtech';
$user = 'root';
$pass = '';
try {
    $pdo = new PDO('mysql:host=' . $host . ';dbname=' . $db . ';charset=utf8mb4', $user, $pass, array(
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ));
} catch (Exception $e) {
    logger_fail('DB hindi ma-reach — HAYAAAN MUNA, hindi FAIL (' . $e->getMessage() . ')');
}

// ---- nb_ledger: check kung existing. BAWAL gumawa ng table. ----
try {
    $pdo->query('SELECT 1 FROM nb_ledger LIMIT 1');
} catch (Exception $e) {
    logger_fail('nb_ledger wala pa — HAYAAAN MUNA, hindi FAIL');
}

// ---- GET: check lang kung na-test na yung strategy_hash ----
$method = isset($_SERVER['REQUEST_METHOD']) ? $_SERVER['REQUEST_METHOD'] : 'POST';
if ($method === 'GET') {
    $hash = isset($_GET['strategy_hash']) ? trim((string)$_GET['strategy_hash']) : '';
    if ($hash === '') { logger_fail('Kulang ang strategy_hash — ERROR.'); }
    try {
        $st = $pdo->prepare('SELECT strategy_name, strategy_file, combination, logtrade, result, notes FROM nb_ledger WHERE notes LIKE :needle ORDER BY 1 LIMIT 1');
        // notes LIKE: hinahanap yung hash sa notes JSON. Walang ibang column na ina-assume.
        $st->execute(array(':needle' => '%' . $hash . '%'));
        $row = $st->fetch();
    } catch (Exception $e) {
        logger_fail('nb_ledger wala pa — HAYAAAN MUNA, hindi FAIL');
    }
    if ($row) {
        logger_out(array('ok' => true, 'already_tested' => true, 'warning' => 'NA-TEST NA: strategy_hash ' . $hash . ' — magbabala bago tumakbo ulit.', 'previous' => $row));
    }
    logger_out(array('ok' => true, 'already_tested' => false));
}

// ---- POST: tanggapin yung JSON ----
$raw = file_get_contents('php://input');
$payload = json_decode($raw, true);
if (!is_array($payload)) { logger_fail('Kulang ang JSON body — ERROR. POST JSON lang, fetch() lang.'); }

$type = isset($payload['type']) ? (string)$payload['type'] : '';
if ($type === '') {
    if (isset($payload['combos']) || isset($payload['passing'])) { $type = 'hunt_run'; }
    elseif (isset($payload['name']) || isset($payload['strategy_hash'])) { $type = 'strategy'; }
    else { logger_fail('Kulang ang type (strategy / trade / hunt_run) — ERROR.'); }
}
if ($type !== 'strategy' && $type !== 'trade' && $type !== 'hunt_run') {
    logger_fail('Mali ang type: ' . $type . ' — strategy / trade / hunt_run lang.');
}

$strategy_hash = '';
if (isset($payload['strategy_hash']) && is_string($payload['strategy_hash'])) { $strategy_hash = trim($payload['strategy_hash']); }
if ($strategy_hash === '' && isset($payload['file_hash']) && is_string($payload['file_hash'])) { $strategy_hash = trim($payload['file_hash']); }
if ($strategy_hash === '' && isset($payload['hunt_result']) && is_array($payload['hunt_result']) && isset($payload['hunt_result']['strategy_hash'])) { $strategy_hash = trim((string)$payload['hunt_result']['strategy_hash']); }
$force = !empty($payload['force']);

// ---- Pag na-test na, magbabala bago tumakbo ulit (strategy / hunt_run lang, hindi trade) ----
$previous = null;
if (($type === 'strategy' || $type === 'hunt_run') && $strategy_hash !== '' && !$force) {
    try {
        $st = $pdo->prepare('SELECT strategy_name, strategy_file, combination, logtrade, result, notes FROM nb_ledger WHERE notes LIKE :needle ORDER BY 1 LIMIT 1');
        $st->execute(array(':needle' => '%' . $strategy_hash . '%'));
        $previous = $st->fetch();
    } catch (Exception $e) {
        logger_fail('nb_ledger wala pa — HAYAAAN MUNA, hindi FAIL');
    }
    if ($previous) {
        $warnMsg = 'NA-TEST NA: strategy_hash ' . $strategy_hash . ' — magbabala bago tumakbo ulit. Pag gusto mo pa rin tumakbo, i-send ulit na may force: true.';
        logger_out(array(
            'ok' => false,
            'reason' => $warnMsg,
            'warning' => $warnMsg,
            'already_tested' => true,
            'previous' => $previous
        ));
    }
}

// ---- Map sa nb_ledger columns ----
$strategy_name = 'Strategy 1';
if (isset($payload['name']) && is_string($payload['name']) && $payload['name'] !== '') { $strategy_name = $payload['name']; }
elseif (isset($payload['strategy']) && is_array($payload['strategy']) && isset($payload['strategy']['name'])) { $strategy_name = (string)$payload['strategy']['name']; }
elseif (isset($payload['strategy_name']) && is_string($payload['strategy_name'])) { $strategy_name = $payload['strategy_name']; }

$strategy_file = 'Strategy/Strategy.json';
if (isset($payload['filename']) && is_string($payload['filename']) && $payload['filename'] !== '') { $strategy_file = $payload['filename']; }
elseif (isset($payload['strategy_file']) && is_string($payload['strategy_file'])) { $strategy_file = $payload['strategy_file']; }

if ($type === 'trade') {
    $combination = json_encode(array(
        'coin' => isset($payload['coin']) ? $payload['coin'] : null,
        'period' => isset($payload['period']) ? $payload['period'] : null,
        'direction' => isset($payload['direction']) ? $payload['direction'] : null,
        'sl' => isset($payload['sl']) ? $payload['sl'] : null,
        'tp' => isset($payload['tp']) ? $payload['tp'] : null,
        'trail' => isset($payload['trail']) ? $payload['trail'] : null,
    ));
    $result = 'TRADE';
} elseif ($type === 'hunt_run') {
    $combination = json_encode(array(
        'combos' => isset($payload['combos']) ? $payload['combos'] : null,
        'passing' => isset($payload['passing']) ? $payload['passing'] : null,
        'closest_combo' => isset($payload['closest_combo']) ? $payload['closest_combo'] : null,
        'closest_netR' => isset($payload['closest_netR']) ? $payload['closest_netR'] : null,
        'determinism_hash' => isset($payload['determinism_hash']) ? $payload['determinism_hash'] : null,
    ));
    $result = 'HUNT_RUN';
    if (isset($payload['status']) && is_string($payload['status']) && $payload['status'] !== '') { $result = $payload['status']; }
} else {
    $combination = json_encode(array(
        'combinations_used' => isset($payload['combinations_used']) ? $payload['combinations_used'] : null,
        'hunt_result' => isset($payload['hunt_result']) ? $payload['hunt_result'] : null,
        'status' => isset($payload['status']) ? $payload['status'] : 'TESTED',
    ));
    $result = isset($payload['status']) && is_string($payload['status']) && $payload['status'] !== '' ? $payload['status'] : 'TESTED';
}
$logtrade = json_encode($payload);
$notes = json_encode(array(
    'strategy_hash' => $strategy_hash,
    'determinism_hash' => isset($payload['determinism_hash']) ? $payload['determinism_hash'] : null,
    'type' => $type,
    'warning' => $force ? 'FORCED RE-RUN — na-test na dati, pinilit tumakbo ulit.' : null,
    'saved_at' => gmdate('Y-m-d H:i:s'),
));

// ---- INSERT sa nb_ledger lang. BAWAL gumawa ng table. ----
try {
    $st = $pdo->prepare('INSERT INTO nb_ledger (strategy_name, strategy_file, combination, logtrade, result, notes) VALUES (:strategy_name, :strategy_file, :combination, :logtrade, :result, :notes)');
    $st->execute(array(
        ':strategy_name' => $strategy_name,
        ':strategy_file' => $strategy_file,
        ':combination' => $combination,
        ':logtrade' => $logtrade,
        ':result' => $result,
        ':notes' => $notes,
    ));
    $id = $pdo->lastInsertId();
} catch (Exception $e) {
    $msg = $e->getMessage();
    if (stripos($msg, "doesn't exist") !== false || stripos($msg, 'Base table') !== false || stripos($msg, '1146') !== false) {
        logger_fail('nb_ledger wala pa — HAYAAAN MUNA, hindi FAIL');
    }
    logger_fail('INSERT FAIL: ' . $msg);
}

logger_out(array(
    'ok' => true,
    'saved' => true,
    'id' => $id,
    'type' => $type,
    'strategy_hash' => $strategy_hash,
    'warning' => $force ? 'FORCED RE-RUN — na-test na dati, pinilit tumakbo ulit.' : null,
));
