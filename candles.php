<?php
// START FILE: PHP/candles.php
// PATH: C:\xampp\htdocs\djtech\newbuilder\PHP\candles.php
// BUILDER BUILD — UPDATE: fallback chain, hindi na aasa sa isang hula sa JOIN.
// BATCH 1 base: csv_candles + csv_files, dedup file_id + ts, DB INLINE 127.0.0.1/djtech/root/no password.
// Schema (totoo, galing live SQL): csv_candles = id, file_id, ts DATETIME, open_price, high_price, low_price, close_price, volume. csv_files = id, coin, tf, filename, rows_count, date_from, date_to.
// csv_files = may coin.
// FIX: susubukan ng code, sa loob mismo, ang bawat mapping hanggang may laman:
//  1) csv_candles may coin/symbol column -> WHERE coin = 'BTC'
//  2) csv_files coin/symbol/pair exact -> file_id IN (...)
//  3) csv_files filename/name LIKE '%BTC%' -> file_id IN (...)
//  4) csv_files pair/filename base-symbol (BTCUSDT -> BTC) -> file_id IN (...)
// Pag may laman na ang isang strategy, yun na ang gagamitin. Pag lahat 0, empty JSON, hindi 500.
// Hindi ginalaw: _price pick, dedup by ts, DB connection, UTC, no strtotime, JSON return.
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
function candles_fail($msg) {
    http_response_code(500);
    echo json_encode(array('error' => $msg));
    exit;
}
try {
    $action = isset($_GET['action']) ? $_GET['action'] : '';
    if ($action !== 'candles') {
        http_response_code(400);
        echo json_encode(array('error' => 'Invalid action. Use action=candles.'));
        exit;
    }
    $coin = isset($_GET['coin']) ? strtoupper(trim($_GET['coin'])) : '';
    $from = isset($_GET['from']) ? trim($_GET['from']) : '';
    $to = isset($_GET['to']) ? trim($_GET['to']) : '';
    if ($coin === '' || $from === '' || $to === '') {
        http_response_code(400);
        echo json_encode(array('error' => 'Missing coin/from/to params.'));
        exit;
    }
    // UTC only. No strtotime. ISO dates -> ms via DateTime.
    $fromDt = new DateTime($from, new DateTimeZone('UTC'));
    $toDt = new DateTime($to, new DateTimeZone('UTC'));
    $fromDt->setTimezone(new DateTimeZone('UTC'));
    $toDt->setTimezone(new DateTimeZone('UTC'));
    $fromMs = (int)($fromDt->format('U') * 1000);
    $toMs = (int)($toDt->format('U') * 1000);
    if ($fromMs >= $toMs) {
        http_response_code(400);
        echo json_encode(array('error' => 'from must be earlier than to.'));
        exit;
    }
    // DB connection — djtech, XAMPP/MySQL, gaya ng dati.
    $host = '127.0.0.1';
    $db = 'djtech';
    $user = 'root';
    $pass = '';
    $pdo = new PDO('mysql:host=' . $host . ';dbname=' . $db . ';charset=utf8mb4', $user, $pass, array(
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ));
    // Detect totoong columns ng csv_candles.
    $colRows = $pdo->query('SHOW COLUMNS FROM csv_candles')->fetchAll();
    $cols = array();
    $colTypes = array();
    foreach ($colRows as $cr) { $cols[] = strtolower($cr['Field']); $colTypes[strtolower($cr['Field'])] = strtolower((string)$cr['Type']); }
    $has = function ($name) use ($cols) { return in_array(strtolower($name), $cols, true); };
    $pick = function ($names) use ($has) {
        foreach ($names as $n) { if ($has($n)) { return $n; } }
        return null;
    };
    $oCol = $pick(array('o', 'open', 'open_price', 'openPrice'));
    $hCol = $pick(array('h', 'high', 'high_price', 'highPrice'));
    $lCol = $pick(array('l', 'low', 'low_price', 'lowPrice'));
    $cCol = $pick(array('c', 'close', 'close_price', 'closePrice'));
    $vCol = $pick(array('v', 'volume', 'vol'));
    $timeCol = $pick(array('t', 'ts', 'timestamp', 'time', 'datetime', 'date'));
    $coinCol = $pick(array('coin', 'symbol', 'pair'));
    $fileIdCol = $pick(array('file_id', 'fileid', 'csv_file_id'));
    if ($timeCol === null || $oCol === null || $hCol === null || $lCol === null || $cCol === null) {
        candles_fail('csv_candles schema hindi tugma: kulang ang t/o/h/l/c columns.');
    }
    // FIX: ts DATETIME vs ms — Type ang titingnan, hindi pangalan ng column.
    // Totoo: csv_candles.ts DATETIME. Kaya WHERE ts >= 'Y-m-d H:i:s', hindi ms number.
    // Pag Type ay bigint/int lang saka gagamit ng ms numbers.
    $tsType = isset($colTypes[strtolower($timeCol)]) ? $colTypes[strtolower($timeCol)] : '';
    $isDatetimeCol = (strpos($tsType, 'datetime') !== false) || (strpos($tsType, 'timestamp') !== false) || (strpos($tsType, 'date') !== false);
    $isMsCol = !$isDatetimeCol;
    $fromV = $isMsCol ? $fromMs : gmdate('Y-m-d H:i:s', (int)($fromMs / 1000));
    $toV = $isMsCol ? $toMs : gmdate('Y-m-d H:i:s', (int)($toMs / 1000));
    // Helper: query candles by file_id list. Balik rows, hindi mag-500 pag 0.
    $queryByFileIds = function ($fileIds) use ($pdo, $timeCol, $oCol, $hCol, $lCol, $cCol, $vCol, $fileIdCol, $fromV, $toV) {
        if (empty($fileIds)) { return array(); }
        $fileIds = array_values(array_unique($fileIds));
        $placeholders = implode(',', array_fill(0, count($fileIds), '?'));
        $sql = 'SELECT `' . $timeCol . '` AS t, `' . $oCol . '` AS o, `' . $hCol . '` AS h, `' . $lCol . '` AS l, `' . $cCol . '` AS c' . ($vCol !== null ? ', `' . $vCol . '` AS v' : '') . ' FROM csv_candles WHERE `' . $fileIdCol . '` IN (' . $placeholders . ') AND `' . $timeCol . '` >= ? AND `' . $timeCol . '` <= ? ORDER BY `' . $timeCol . '` ASC';
        $stmt = $pdo->prepare($sql);
        $params = array_merge($fileIds, array($fromV, $toV));
        $stmt->execute($params);
        return $stmt->fetchAll();
    };
    $rows = array();
    // STRATEGY 1: csv_candles mismo may coin/symbol column.
    if ($coinCol !== null) {
        $stmt = $pdo->prepare('SELECT `' . $timeCol . '` AS t, `' . $oCol . '` AS o, `' . $hCol . '` AS h, `' . $lCol . '` AS l, `' . $cCol . '` AS c' . ($vCol !== null ? ', `' . $vCol . '` AS v' : '') . ' FROM csv_candles WHERE `' . $coinCol . '` = :coin AND `' . $timeCol . '` >= :fromV AND `' . $timeCol . '` <= :toV ORDER BY `' . $timeCol . '` ASC');
        $stmt->execute(array(':coin' => $coin, ':fromV' => $fromV, ':toV' => $toV));
        $rows = $stmt->fetchAll();
    }
    // STRATEGY 2-4: via csv_files -> file_id list. Tumakbo lang pag 0 pa ang rows.
    if (empty($rows) && $fileIdCol !== null) {
        $fRows = $pdo->query('SHOW COLUMNS FROM csv_files')->fetchAll();
        $fCols = array();
        foreach ($fRows as $fr) { $fCols[] = strtolower($fr['Field']); }
        $fHas = function ($name) use ($fCols) { return in_array(strtolower($name), $fCols, true); };
        $fIdCol = null;
        foreach (array('id', 'file_id', 'fileid') as $n) { if ($fHas($n)) { $fIdCol = $n; break; } }
        if ($fIdCol !== null) {
            $allFiles = $pdo->query('SELECT * FROM csv_files')->fetchAll();
            $coinU = strtoupper($coin);
            $baseOf = function ($valU) {
                $b = $valU;
                foreach (array('USDT', 'USD', 'BUSD', 'FDUSD', 'USDC', 'TUSD') as $suf) {
                    if (substr($b, -strlen($suf)) === $suf && strlen($b) > strlen($suf)) { $b = substr($b, 0, strlen($b) - strlen($suf)); break; }
                }
                $b = preg_replace('/\.[A-Z0-9]+$/', '', $b);
                $b = preg_replace('/[^A-Z0-9]/', '', $b);
                return $b;
            };
            // STRATEGY 2: exact coin/symbol/pair = 'BTC' (case-insensitive).
            $ids2 = array();
            foreach ($allFiles as $frow) {
                foreach (array('coin', 'symbol', 'pair') as $mc) {
                    if (!isset($frow[$mc]) || $frow[$mc] === null) { continue; }
                    if (strtoupper(trim((string)$frow[$mc])) === $coinU) { $ids2[] = $frow[$fIdCol]; break; }
                }
            }
            if (!empty($ids2)) { $rows = $queryByFileIds($ids2); }
            // STRATEGY 3: filename/name/file/path LIKE '%BTC%'.
            if (empty($rows)) {
                $ids3 = array();
                foreach ($allFiles as $frow) {
                    foreach (array('filename', 'file_name', 'name', 'file', 'path') as $mc) {
                        if (!isset($frow[$mc]) || $frow[$mc] === null) { continue; }
                        $valU = strtoupper(trim((string)$frow[$mc]));
                        if ($valU !== '' && strpos($valU, $coinU) !== false) { $ids3[] = $frow[$fIdCol]; break; }
                    }
                }
                if (!empty($ids3)) { $rows = $queryByFileIds($ids3); }
            }
            // STRATEGY 4: base-symbol — 'BTCUSDT', 'BTCUSDT_15m.csv', 'btcusdt' -> base 'BTC'.
            if (empty($rows)) {
                $ids4 = array();
                foreach ($allFiles as $frow) {
                    foreach (array('coin', 'symbol', 'pair', 'filename', 'file_name', 'name', 'file', 'path') as $mc) {
                        if (!isset($frow[$mc]) || $frow[$mc] === null) { continue; }
                        $valU = strtoupper(trim((string)$frow[$mc]));
                        if ($valU !== '' && $baseOf($valU) === $coinU) { $ids4[] = $frow[$fIdCol]; break; }
                    }
                }
                if (!empty($ids4)) { $rows = $queryByFileIds($ids4); }
            }
        }
    }
    // DEDUP lang: by ts (BIGINT ms UTC). Keep una, drop sumunod. Huwag i-average, huwag baguhin ang presyo.
    $seen = array();
    $candles = array();
    foreach ($rows as $r) {
        $rawT = $r['t'];
        if (is_numeric($rawT)) {
            $t = (int)$rawT;
            if ($t > 0 && $t < 100000000000) { $t = $t * 1000; }
        } else {
            $dt = new DateTime($rawT, new DateTimeZone('UTC'));
            $t = (int)($dt->format('U') * 1000);
        }
        if (isset($seen[$t])) { continue; }
        $seen[$t] = true;
        $candles[] = array('t' => $t, 'o' => (float)$r['o'], 'h' => (float)$r['h'], 'l' => (float)$r['l'], 'c' => (float)$r['c'], 'v' => isset($r['v']) ? (float)$r['v'] : 0, 'coin' => $coin, 'symbol' => $coin);
    }
    echo json_encode($candles);
    exit;
} catch (Throwable $e) {
    candles_fail($e->getMessage());
}
// END FILE: PHP/candles.php
