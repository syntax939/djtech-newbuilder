<?php
// START FILE: PHP/api.php
// PATH: C:\xampp\htdocs\djtech\newbuilder\PHP\api.php
// FILENAME LOCK: PHP/api.php lang. Replace lang, huwag palitan.
// BUILDER BUILD — READ LANG.
// ANO GINAGAWA NG FILE NA TO:
//   READ lang sa nb_ledger. Ibalik yung naka-save na logs, walang iba.
//   Walang compute. Walang simulate. Walang backtest. Walang Net R, walang PF, walang PASS/FAIL compute.
//   Yung PASS/FAIL, nasa result column na — binabasa lang, hindi kinocompute dito.
// ANO HINDI NYA GINAGALAW:
//   Hindi sya nagse-save. Hindi sya nag-INSERT, nag-UPDATE, nag-DELETE. Save, nasa PHP/logger.php lang.
//   Hindi sya gumagawa ng table. BAWAL CREATE TABLE dito.
//   Pag wala yung nb_ledger table, { ok:false, reason:"... wala pa — HAYAAAN MUNA, hindi FAIL" }. Hindi 500.
// DB: SAME 127.0.0.1 / djtech / root / walang password. PDO, charset=utf8mb4.
// PAANO GAMITIN:
//   GET PHP/api.php?action=list
//   GET PHP/api.php?action=list&strategy_name=Strategy%201&limit=50&offset=0
//   GET PHP/api.php?action=list&strategy_file=Strategy%2FStrategy.json&limit=50
//   GET PHP/api.php?action=latest&limit=20  (pinakabagong rows, id DESC)
// BALIK:
//   { "ok": true, "rows": [ { "id":..., "strategy_name":..., "strategy_file":..., "combination":..., "logtrade":..., "result":..., "notes":... }, ... ] }
//   Pag wala table: { "ok": false, "reason": "nb_ledger wala pa — HAYAAAN MUNA, hindi FAIL" }
// SYSTEM yung binubuo, hindi FINAL PASS. HUNT pa rin, hindi LOCK.
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');

function api_out($data){
    echo json_encode($data);
    exit;
}
function api_missing_table(){
    api_out(array('ok' => false, 'reason' => 'nb_ledger wala pa — HAYAAAN MUNA, hindi FAIL'));
}
try{
    $action = isset($_GET['action']) ? trim((string)$_GET['action']) : 'list';
    if($action === ''){ $action = 'list'; }
    if($action !== 'list' && $action !== 'latest'){
        http_response_code(400);
        api_out(array('ok' => false, 'reason' => 'Invalid action. Use action=list o action=latest.'));
    }
    // DB connection — SAME, gaya ng candles.php / logger.php.
    $host = '127.0.0.1';
    $db = 'djtech';
    $user = 'root';
    $pass = '';
    $pdo = new PDO('mysql:host=' . $host . ';dbname=' . $db . ';charset=utf8mb4', $user, $pass, array(
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ));
    // BAWAL CREATE TABLE. Check lang kung may nb_ledger na. Pag wala, HAYAAAN MUNA, hindi FAIL.
    $exists = $pdo->query("SHOW TABLES LIKE 'nb_ledger'")->fetch();
    if(!$exists){
        api_missing_table();
    }
    // Limit / offset — READ lang. Walang compute dito.
    $limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 100;
    if($limit < 1){ $limit = 1; }
    if($limit > 500){ $limit = 500; }
    $offset = isset($_GET['offset']) ? (int)$_GET['offset'] : 0;
    if($offset < 0){ $offset = 0; }
    // Optional filter — exact match lang, walang LIKE, walang compute.
    $strategy_name = isset($_GET['strategy_name']) ? trim((string)$_GET['strategy_name']) : '';
    $strategy_file = isset($_GET['strategy_file']) ? trim((string)$_GET['strategy_file']) : '';
    $where = array();
    $params = array();
    if($strategy_name !== ''){
        $where[] = 'strategy_name = :strategy_name';
        $params[':strategy_name'] = $strategy_name;
    }
    if($strategy_file !== ''){
        $where[] = 'strategy_file = :strategy_file';
        $params[':strategy_file'] = $strategy_file;
    }
    $whereSql = '';
    if(!empty($where)){
        $whereSql = ' WHERE ' . implode(' AND ', $where);
    }
    // READ lang: SELECT lang. Walang INSERT / UPDATE / DELETE / CREATE dito.
    // Order: latest pinakauna pag action=latest, pinakaluma pinakauna pag action=list.
    $order = ($action === 'latest') ? ' ORDER BY id DESC ' : ' ORDER BY id ASC ';
    $sql = 'SELECT id, strategy_name, strategy_file, combination, logtrade, result, notes, created_at FROM nb_ledger' . $whereSql . $order . ' LIMIT :limit OFFSET :offset';
    $stmt = $pdo->prepare($sql);
    foreach($params as $k => $v){
        $stmt->bindValue($k, $v, PDO::PARAM_STR);
    }
    $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
    $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
    $stmt->execute();
    $rows = $stmt->fetchAll();
    // Huwag baguhin yung laman ng rows. Ibalik lang kung ano yung nasa DB.
    api_out(array('ok' => true, 'action' => $action, 'count' => count($rows), 'limit' => $limit, 'offset' => $offset, 'rows' => $rows));
}catch(Throwable $e){
    // Pag yung error ay "table doesn't exist" (hal. na-delete yung nb_ledger habang tumatakbo),
    // HAYAAAN MUNA pa rin, hindi 500.
    $msg = $e->getMessage();
    if(stripos($msg, "doesn't exist") !== false || stripos($msg, 'Base table') !== false || stripos($msg, '1146') !== false){
        api_missing_table();
    }
    http_response_code(500);
    api_out(array('ok' => false, 'reason' => $msg));
}
// END FILE: PHP/api.php
