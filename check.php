<?php
// BATCH 1 FILE 11 — Tools/check.php
// Path LOCKED: C:\xampp\htdocs\djtech\newbuilder\Tools\check.php
// Directory LOCKED Option B: Js / PHP / SQL / Strategy / Tools (case-sensitive)
// Check lang. READ-ONLY. Walang compute ng backtest, walang loop, walang result, walang real action, walang real action.
// Walang DB write. Walang insert, walang update, walang delete.
header('Content-Type: text/html; charset=utf-8');
$base = realpath(__DIR__ . '/..'); // newbuilder/
function chk_file($rel){
  global $base;
  $p = $base . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel);
  return ['file'=>$rel, 'exists'=>file_exists($p), 'size'=>file_exists($p)?filesize($p):0, 'path'=>$p];
}
$files = [
  'Js/Config.js','Js/Core.js','Js/Pre.js',
  'PHP/candles.php','PHP/api.php',
  'SQL/schema.sql','Strategy/Strategy1-v1.json',
  'Newbuilder.html','Live.html','Index.html','Tools/check.php',
];
$results = [];
foreach($files as $f){ $results[] = chk_file($f); }
// Marker checks — naglo-load ba yung Js files (content markers, hindi compute)
function contains_marker($rel,$marker){
  global $base;
  $p = $base . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel);
  if(!file_exists($p)) return false;
  $c = file_get_contents($p);
  return strpos($c,$marker)!==false;
}
$markers = [
  ['Js/Config.js','DJTECH_CONFIG'],
  ['Js/Core.js','DJTECH_CORE'],
  ['Js/Core.js','runOne'],
  ['Js/Core.js','checkGolden'],
  ['Js/Pre.js','DJTECH_PRE'],
  ['Js/Pre.js','preCheck'],
];
// Schema tables — nasa SQL/schema.sql ba
$schema = '';
$sp = $base . DIRECTORY_SEPARATOR . 'SQL' . DIRECTORY_SEPARATOR . 'schema.sql';
if(file_exists($sp)) $schema = file_get_contents($sp);
$tables = ['csv_files','csv_candles','nb_stage_results','nb_ledger'];
$tableResults = [];
foreach($tables as $t){ $tableResults[] = ['table'=>$t,'in_schema'=>strpos($schema,$t)!==false]; }
// Candles endpoint — PHP/candles.php?action=candles nagbabalik ba ng t/o/h/l/c/v
// 1 request lang, read-only, 1 coin, maliit na window.
$candles = ['ok'=>false,'error'=>'','sample'=>null,'keys'=>[]];
$fromMs = strtotime('2022-01-03 00:00:00 UTC')*1000;
$toMs = strtotime('2022-01-04 00:00:00 UTC')*1000;
$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS']!=='off') ? 'https' : 'http';
$host = isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : 'localhost';
// Tools/ -> parent dir = newbuilder/
$dir = rtrim(dirname($_SERVER['SCRIPT_NAME'] ?? '/Tools/check.php'), '/');
$parentDir = $dir === '/Tools' ? '' : preg_replace('#/Tools$#','',$dir);
$url = $scheme.'://'.$host.$parentDir.'/PHP/candles.php?action=candles&coin=BTC&from_ms='.$fromMs.'&to_ms='.$toMs;
$raw = @file_get_contents($url);
if($raw===false){ $candles['error']='fetch failed: '.$url; }
else{
  $j = json_decode($raw,true);
  if(!is_array($j)){ $candles['error']='not JSON'; }
  else{
    $arr = null;
    if(isset($j['data']['BTC']) && is_array($j['data']['BTC'])) $arr=$j['data']['BTC'];
    elseif(isset($j['data']) && is_array($j['data'])) $arr=$j['data'];
    elseif(isset($j['candles']) && is_array($j['candles'])) $arr=$j['candles'];
    if(is_array($arr) && count($arr)>0){
      $first=$arr[0];
      $keys=array_keys($first);
      $need=['t','o','h','l','c','v'];
      $missing=[];
      foreach($need as $n){ if(!array_key_exists($n,$first)) $missing[]=$n; }
      $candles['ok']=count($missing)===0;
      $candles['error']=count($missing)===0?'':'missing keys: '.implode(',',$missing);
      $candles['keys']=$keys;
      $candles['sample']=$first;
      $candles['count']=count($arr);
    } else { $candles['error']='no candles array returned'; }
  }
}
$allFiles = true;
foreach($results as $r){ if(!$r['exists']) $allFiles=false; }
$allMarkers = true;
foreach($markers as $m){ if(!contains_marker($m[0],$m[1])) $allMarkers=false; }
$allTables = true;
foreach($tableResults as $t){ if(!$t['in_schema']) $allTables=false; }
?>
<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tools/check.php — BATCH 1 Check — READ ONLY</title>
<style>body{font-family:system-ui,Arial,sans-serif;margin:16px;max-width:1000px}pre{white-space:pre-wrap;background:#f4f4f4;padding:12px;border:1px solid #ddd}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px 8px}</style>
<script src="../Js/Config.js"></script>
<script src="../Js/Core.js"></script>
<script src="../Js/Pre.js"></script>
</head><body>
<h1>Tools/check.php — BATCH 1 Check</h1>
<p><b>READ-ONLY check lang.</b> Walang backtest compute, walang loop, walang result, walang real action, walang DB write.</p>
<h2>1. Files — Option B paths</h2>
<table><tr><th>File</th><th>Exists</th><th>Size</th></tr>
<?php foreach($results as $r): ?><tr><td><?php echo htmlspecialchars($r['file']); ?></td><td><?php echo $r['exists']?'PASS':'FAIL'; ?></td><td><?php echo $r['size']; ?></td></tr><?php endforeach; ?>
</table>
<p>All files: <b><?php echo $allFiles?'PASS':'FAIL'; ?></b></p>
<h2>2. Js load markers — Config / Core / Pre</h2>
<table><tr><th>File</th><th>Marker</th><th>Found</th></tr>
<?php foreach($markers as $m): ?><tr><td><?php echo htmlspecialchars($m[0]); ?></td><td><?php echo htmlspecialchars($m[1]); ?></td><td><?php echo contains_marker($m[0],$m[1])?'PASS':'FAIL'; ?></td></tr><?php endforeach; ?>
</table>
<p>All markers: <b><?php echo $allMarkers?'PASS':'FAIL'; ?></b></p>
<h2>3. SQL/schema.sql tables</h2>
<table><tr><th>Table</th><th>In schema.sql</th></tr>
<?php foreach($tableResults as $t): ?><tr><td><?php echo htmlspecialchars($t['table']); ?></td><td><?php echo $t['in_schema']?'PASS':'FAIL'; ?></td></tr><?php endforeach; ?>
</table>
<p>All tables: <b><?php echo $allTables?'PASS':'FAIL'; ?></b></p>
<h2>4. PHP/candles.php?action=candles — t/o/h/l/c/v</h2>
<pre><?php echo htmlspecialchars(json_encode($candles, JSON_PRETTY_PRINT)); ?></pre>
<p>Candles check: <b><?php echo $candles['ok']?'PASS':'FAIL'; ?></b> — URL: <?php echo htmlspecialchars($url); ?></p>
<h2>5. Core.checkGolden — 6/6 (JS, sa browser)</h2>
<pre id="goldenOut">Running Core.checkGolden...</pre>
<script>
(function(){
  try{
    var r = window.DJTECH_CORE.checkGolden(window.DJTECH_CONFIG||{});
    document.getElementById('goldenOut').textContent = 'Core.checkGolden:\n' + JSON.stringify(r,null,2) + '\n' + (r.pass ? 'GOLDEN 6/6 PASS' : 'GOLDEN FAIL');
  }catch(e){
    document.getElementById('goldenOut').textContent = 'Core.checkGolden ERROR: ' + e.message;
  }
})();
</script>
<h2>Summary (PHP checks)</h2>
<pre><?php echo htmlspecialchars(json_encode(['files'=>$allFiles,'markers'=>$allMarkers,'tables'=>$allTables,'candles'=>$candles['ok']], JSON_PRETTY_PRINT)); ?></pre>
<p><a href="../Index.html">Back to Menu</a> | <a href="../Newbuilder.html">Newbuilder</a> | <a href="../Live.html">Live</a></p>
</body></html>
