-- START FILE: PHP/schema.sql
-- PATH: C:\xampp\htdocs\djtech\newbuilder\PHP\schema.sql
-- FILENAME LOCK: PHP/schema.sql lang. Replace lang, huwag palitan.
-- BUILDER BUILD — DEFINE LANG.
-- ANO GINAGAWA NG FILE NA TO:
--   Define lang ng DALAWANG table: nb_ledger at funding_rates.
--   Walang ibang table dito. Walang compute. Walang data.
-- HUWAG BAGUHIN: csv_files at csv_candles — hayaan lang. Hindi sila dito.
--   Yung csv_files / csv_candles, may sarili nang schema / data sa DB mo. Hindi sila gagalawin ng file na to.
--   Pag ni-run mo tong file na to, nb_ledger at funding_rates lang yung mabubuo / mabe-verify.
-- PAANO I-RUN (XAMPP):
--   1) Buksan phpMyAdmin -> piliin yung djtech database.
--   2) Pindutin SQL tab -> i-paste tong buong file -> Go.
--   O sa terminal: mysql -u root djtech < C:\xampp\htdocs\djtech\newbuilder\PHP\schema.sql
--   CREATE TABLE IF NOT EXISTS lang — pag may table na, hindi mabubura yung laman. Hindi nagda-DROP.
-- SYSTEM yung binubuo, hindi FINAL PASS. HUNT pa rin, hindi LOCK.

-- ============================================================
-- TABLE 1: nb_ledger
--   Saan nagsi-save yung PHP/logger.php (INSERT lang, galing sa Js/Logger.js at Js/Hunt.js).
--   6 columns na pinag-usapan:
--     strategy_name  — pangalan ng strategy. Hal. "Strategy 1 — PrevDay Breakout".
--     strategy_file  — filename. Hal. "Strategy/Strategy.json".
--     combination    — JSON string ng combination. Hal. {"sl":2,"tp":2,"trail":1} o yung buong hunt_result.
--     logtrade       — JSON string ng per-trade log o hunt_run log. Hal. {"coin":"BTC","period":"BUILD",...}.
--     result         — JSON string ng resulta. Hal. {"pass":true,"netR":12.3,"pf":1.4} o "TESTED".
--     notes          — libreng text. Hal. "FORCED RE-RUN" pag force:true, o yung warning.
--   Plus 2 housekeeping columns lang (hindi binibilang sa 6):
--     id         — auto-increment, para may order yung rows (pinakaluma -> pinakabago).
--     created_at — kailan na-save. DEFAULT CURRENT_TIMESTAMP, hindi kailangang ipasa ng PHP.
--   Walang ibang column. Pag may kulang na column sa INSERT ng logger.php, ERROR yun — hindi dito aayusin
--   sa pamamagitan ng pagdagdag ng column nang hindi sinasabi. Sabihin muna sa Builder.
-- ============================================================
CREATE TABLE IF NOT EXISTS nb_ledger (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  strategy_name VARCHAR(255) NULL,
  strategy_file VARCHAR(255) NULL,
  combination MEDIUMTEXT NULL,
  logtrade MEDIUMTEXT NULL,
  result MEDIUMTEXT NULL,
  notes MEDIUMTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_nb_ledger_strategy_name (strategy_name),
  KEY idx_nb_ledger_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE 2: funding_rates
--   Saan nagsi-save yung PHP/funding.php (INSERT lang, galing sa Binance GET /fapi/v1/fundingRate).
--   4 columns na pinag-usapan:
--     symbol       — hal. "BTCUSDT". Binance symbol mismo, hindi "BTC" lang.
--     funding_time — Binance fundingTime, BIGINT ms UTC. Sundin to, huwag i-assume every 8h, huwag i-round.
--     funding_rate — Binance fundingRate. Hal. 0.0001.
--     mark_price   — Binance markPrice nung fundingTime na yun. Pwedeng NULL pag walang markPrice yung balik.
--   Plus 2 housekeeping columns lang (hindi binibilang sa 4):
--     id         — auto-increment, para may order yung rows.
--     created_at — kailan na-save sa DB natin (hindi funding_time). DEFAULT CURRENT_TIMESTAMP.
--   UNIQUE (symbol, funding_time) — isang row lang per symbol per fundingTime.
--   Pag nag-import ulit ng parehong fundingTime, SKIP (INSERT ... ON DUPLICATE KEY UPDATE, nasa funding.php),
--   hindi duplicate row.
-- ============================================================
CREATE TABLE IF NOT EXISTS funding_rates (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  symbol VARCHAR(32) NOT NULL,
  funding_time BIGINT NOT NULL,
  funding_rate DOUBLE NOT NULL,
  mark_price DOUBLE NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_funding_rates_symbol_time (symbol, funding_time),
  KEY idx_funding_rates_symbol (symbol),
  KEY idx_funding_rates_time (funding_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- HINDI DITO: csv_files at csv_candles — HAYAAN LANG.
--   Hindi sila naka-CREATE dito. Hindi sila naka-ALTER dito. Hindi sila naka-DROP dito.
--   Yung csv_files (id, coin, filename, created_at) at csv_candles (id, file_id, ts BIGINT ms,
--   open_price, high_price, low_price, close_price, volume), nandoon na sa DB mo. Huwag galawin.
-- ============================================================
-- END FILE: PHP/schema.sql
