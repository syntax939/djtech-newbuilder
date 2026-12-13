<?php
// START FILE: PHP/funding.php
// PATH: C:\xampp\htdocs\djtech\newbuilder\PHP\funding.php
// FILENAME LOCK: PHP/funding.php lang. Replace lang, huwag palitan.
// FINAL NOTE (basahin ng 2nd AI nang hindi na kailangan buksan ibang files):
// ANO GINAGAWA NG FILE NA TO:
//   IMPORT lang. Kumukuha ng funding_rates mula sa Binance GET /fapi/v1/fundingRate (libre, walang API key),
//   INSERT lang sa funding_rates. Walang compute ng ATR, breakout, exit, pass. Walang simulate. Import lang.
// PAANO GUMAGANA:
//   GET / POST na may ?action=import&symbols=BTCUSDT,ETHUSDT&limit=100
//     - symbols: comma-separated na Binance symbols (hal. BTCUSDT). Pag wala, default = BTCUSDT,ETHUSDT,SOLUSDT,XRPUSDT,BNBUSDT.
//       Yung 5 coins ng Strategy (BTC/ETH/SOL/XRP/BNB) + USDT suffix. Pag pinasa mo "BTC" lang, dadagdagan ng USDT.
//     - limit: 1-1000, default 100. Binance mismo yung limit, hindi dito.
//     - Bawat symbol, isang GET sa https://fapi.binance.com/fapi/v1/fundingRate?symbol=...&limit=...
//   GET ?action=recent&symbol=BTCUSDT&from=...&to=...
//     - READ lang sa funding_rates, para sa Hunt (fundingEvents). Balik ng rows na { symbol, funding_time, funding_rate, mark_price }.
//     - from/to: ISO date o ms. Pag wala, huling 100 rows.
// HUWAG I-ASSUME EVERY 8h:
//   Sundin funding_time na galing mismo sa Binance. Hindi sya ini-round sa 00:00 / 08:00 / 16:00.
//   Yung funding_time, ms (BIGINT) — yun yung ginagamit sa unique check at sa Hunt (entryTime vs fundingTime).
//   Yung Binance, pwedeng magbalik ng funding_time na hindi exactly 8h apart — sundin lang, huwag ayusin.
// UNIQUE symbol + funding_time:
//   Bago mag-INSERT, chine-check kung may row na sa funding_rates na may parehong symbol + funding_time.
//   Pag meron na, SKIP — hindi mag-i-insert ng duplicate, kahit walang UNIQUE KEY sa table.
//   Pag wala pa, INSERT. Kaya safe i-run ulit — hindi dudoble.
// BAWAL gumawa ng table:
//   Pag wala yung funding_rates table, babalik ng { ok: false, reason: "funding_rates wala pa — HAYAAAN MUNA, hindi FAIL" }, hindi crash.
//   Pag hindi ma-reach yung Binance, babalik ng { ok: false, reason: "Binance hindi ma-reach — HAYAAAN MUNA, hindi FAIL (...)" }, hindi crash.
//   Hindi sya mag-FAIL ng HUNT — yung JS caller yung magpapakita ng reason, HAYAAAN MUNA.
// DB: SAME 127.0.0.1 / djtech / root / walang pass, PDO, charset=utf8mb4 (tulad ng candles.php).
// COLUMNS NA GINAGAMIT (INSERT / SELECT lang, hindi define):
//   funding_rates: symbol, funding_time, funding_rate, mark_price.
//   Pag iba yung totoong columns sa DB mo, sabihin mo — yung totoong DB yung susundin, hindi yung hula.
// HINDI NYA BINAGO / GINAGALAW:
//   Hindi nya binago Hunt.js, Core.js, Logger.js, candles.php, api.php, logger.php, Strategy.json, ibang file. funding.php lang.
//   Hindi nya dine-define yung schema — INSERT / SELECT lang. Yung schema, hiwalay na file, hindi ginagawa ngayon.
//   Hindi sya gumagawa ng Live.html, Merger, Updater, Fixer.
//   SYSTEM yung binubuo, hindi FINAL PASS. HUNT pa rin, hindi LOCK.
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

function funding_out($arr, $code = 200){
    http_response_code($code);
    echo json_encode($arr);
    exit;
}
function funding_fail($reason){
    funding_out(array('ok' => false, 'reason' => $reason));
}
if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    funding_out(array('ok' => true));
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
    funding_fail('DB hindi ma-reach — HAYAAAN MUNA, hindi FAIL (' . $e->getMessage() . ')');
}

// ---- funding_rates: check kung existing. BAWAL gumawa ng table. ----
try {
    $pdo->query('SELECT 1 FROM funding_rates LIMIT 1');
} catch (Exception $e) {
    funding_fail('funding_rates wala pa — HAYAAAN MUNA, hindi FAIL');
}

// ---- Helper: GET sa Binance, cURL muna, file_get_contents fallback ----
function binance_get($url){
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 30);
        curl_setopt($ch, CURLOPT_USERAGENT, 'DJTECH-Newbuilder/1.0');
        $body = curl_exec($ch);
        $http = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        curl_close($ch);
        if ($body === false || $http !== 200) {
            return array('ok' => false, 'reason' => 'Binance HTTP ' . $http . ' — ' . $err);
        }
        return array('ok' => true, 'body' => $body);
    }
    $ctx = stream_context_create(array('http' => array('timeout' => 30, 'header' => "User-Agent: DJTECH-Newbuilder/1.0\r\n")));
    $body = @file_get_contents($url, false, $ctx);
    if ($body === false) {
        return array('ok' => false, 'reason' => 'Binance hindi ma-reach — file_get_contents fail.');
    }
    return array('ok' => true, 'body' => $body);
}

$action = isset($_GET['action']) ? trim((string)$_GET['action']) : 'import';
if ($action === '') { $action = 'import'; }

// ---- READ lang: funding_events para sa Hunt ----
if ($action === 'recent') {
    $symbol = isset($_GET['symbol']) ? strtoupper(trim((string)$_GET['symbol'])) : '';
    if ($symbol === '') { funding_fail('Kulang ang symbol — ERROR. Hal. ?action=recent&symbol=BTCUSDT'); }
    if (strpos($symbol, 'USDT') === false) { $symbol = $symbol . 'USDT'; }
    $from = isset($_GET['from']) ? trim((string)$_GET['from']) : '';
    $to = isset($_GET['to']) ? trim((string)$_GET['to']) : '';
    $limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 100;
    if ($limit < 1) { $limit = 100; }
    if ($limit > 1000) { $limit = 1000; }
    try {
        if ($from !== '' && $to !== '') {
            $fromMs = is_numeric($from) ? (int)$from : (int)(strtotime($from) * 1000);
            $toMs = is_numeric($to) ? (int)$to : (int)(strtotime($to) * 1000);
            $st = $pdo->prepare('SELECT symbol, funding_time, funding_rate, mark_price FROM funding_rates WHERE symbol = :symbol AND funding_time >= :fromMs AND funding_time <= :toMs ORDER BY funding_time ASC LIMIT ' . $limit);
            $st->execute(array(':symbol' => $symbol, ':fromMs' => $fromMs, ':toMs' => $toMs));
        } else {
            $st = $pdo->prepare('SELECT symbol, funding_time, funding_rate, mark_price FROM funding_rates WHERE symbol = :symbol ORDER BY funding_time DESC LIMIT ' . $limit);
            $st->execute(array(':symbol' => $symbol));
        }
        $rows = $st->fetchAll();
    } catch (Exception $e) {
        funding_fail('funding_rates wala pa — HAYAAAN MUNA, hindi FAIL');
    }
    // Balik ng ASC para sa Hunt (entryTime vs fundingTime, sunod-sunod).
    if ($from === '' || $to === '') { $rows = array_reverse($rows); }
    funding_out(array('ok' => true, 'symbol' => $symbol, 'rows' => $rows, 'count' => count($rows)));
}

// ---- IMPORT: Binance -> funding_rates ----
if ($action !== 'import') {
    funding_fail('Mali ang action: ' . $action . ' — import / recent lang.');
}

$symbolsRaw = isset($_GET['symbols']) ? trim((string)$_GET['symbols']) : '';
if ($symbolsRaw === '') {
    $symbolsRaw = isset($_POST['symbols']) ? trim((string)$_POST['symbols']) : '';
}
if ($symbolsRaw === '') {
    $symbols = array('BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'BNBUSDT');
} else {
    $symbols = array();
    foreach (explode(',', $symbolsRaw) as $s) {
        $s = strtoupper(trim($s));
        if ($s === '') { continue; }
        if (strpos($s, 'USDT') === false) { $s = $s . 'USDT'; }
        $symbols[] = $s;
    }
    $symbols = array_values(array_unique($symbols));
}
if (empty($symbols)) { funding_fail('Kulang ang symbols — ERROR. Hal. ?symbols=BTCUSDT,ETHUSDT'); }

$limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 100;
if ($limit < 1) { $limit = 100; }
if ($limit > 1000) { $limit = 1000; }

$imported = 0;
$skipped = 0;
$perSymbol = array();
$errors = array();

foreach ($symbols as $symbol) {
    $url = 'https://fapi.binance.com/fapi/v1/fundingRate?symbol=' . urlencode($symbol) . '&limit=' . $limit;
    $res = binance_get($url);
    if (!$res['ok']) {
        $errors[] = $symbol . ': ' . $res['reason'];
        $perSymbol[$symbol] = array('imported' => 0, 'skipped' => 0, 'error' => $res['reason']);
        continue;
    }
    $data = json_decode($res['body'], true);
    if (!is_array($data)) {
        $errors[] = $symbol . ': Binance balik, hindi JSON.';
        $perSymbol[$symbol] = array('imported' => 0, 'skipped' => 0, 'error' => 'Binance balik, hindi JSON.');
        continue;
    }
    // FINAL CHECK: pag nagbalik si Binance ng {"code": ...} error JSON, ibalik na error — huwag 0 imported lang.
    // Hal. {"code":-1121,"msg":"Invalid symbol."} o {"code":-1003,"msg":"Too many requests."}
    if (isset($data['code'])) {
        $binErr = 'Binance error code ' . $data['code'] . ': ' . (isset($data['msg']) ? $data['msg'] : 'unknown');
        $errors[] = $symbol . ': ' . $binErr;
        $perSymbol[$symbol] = array('imported' => 0, 'skipped' => 0, 'error' => $binErr);
        continue;
    }
    $imp = 0; $sk = 0;
    foreach ($data as $row) {
        // Binance fields: symbol, fundingTime (ms), fundingRate, markPrice.
        // HUWAG i-assume every 8h — sundin fundingTime mismo, huwag i-round.
        if (!isset($row['fundingTime']) || !isset($row['fundingRate'])) { continue; }
        $fundingTime = (int)$row['fundingTime'];
        $fundingRate = (float)$row['fundingRate'];
        $markPrice = isset($row['markPrice']) ? (float)$row['markPrice'] : null;
        $sym = isset($row['symbol']) ? strtoupper((string)$row['symbol']) : $symbol;
        try {
            // UNIQUE symbol + funding_time: check muna, skip pag meron na — hindi magdo-double kahit walang UNIQUE KEY.
            $chk = $pdo->prepare('SELECT 1 FROM funding_rates WHERE symbol = :symbol AND funding_time = :funding_time LIMIT 1');
            $chk->execute(array(':symbol' => $sym, ':funding_time' => $fundingTime));
            if ($chk->fetch()) { $sk++; continue; }
            $ins = $pdo->prepare('INSERT INTO funding_rates (symbol, funding_time, funding_rate, mark_price) VALUES (:symbol, :funding_time, :funding_rate, :mark_price)');
            $ins->execute(array(
                ':symbol' => $sym,
                ':funding_time' => $fundingTime,
                ':funding_rate' => $fundingRate,
                ':mark_price' => $markPrice,
            ));
            $imp++;
        } catch (Exception $e) {
            $msg = $e->getMessage();
            if (stripos($msg, "doesn't exist") !== false || stripos($msg, 'Base table') !== false || stripos($msg, '1146') !== false) {
                funding_fail('funding_rates wala pa — HAYAAAN MUNA, hindi FAIL');
            }
            $errors[] = $sym . ': INSERT FAIL — ' . $msg;
        }
    }
    $perSymbol[$symbol] = array('imported' => $imp, 'skipped' => $sk);
    $imported += $imp;
    $skipped += $sk;
}

if ($imported === 0 && !empty($errors) && $skipped === 0) {
    funding_out(array('ok' => false, 'reason' => 'Binance hindi ma-reach — HAYAAAN MUNA, hindi FAIL (' . implode('; ', $errors) . ')', 'imported' => 0, 'skipped' => 0, 'perSymbol' => $perSymbol));
}

funding_out(array(
    'ok' => true,
    'imported' => $imported,
    'skipped' => $skipped,
    'perSymbol' => $perSymbol,
    'errors' => $errors,
    'note' => 'funding_time galing sa Binance mismo — hindi ni-round sa 8h. Ulitin mo, skipped lang yung meron na.',
));
