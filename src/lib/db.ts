import Database from 'better-sqlite3';
import path from 'path';

const DB_PATH = path.join(process.cwd(), 'portfolio.db');

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initializeDb(db);
  }
  return db;
}

function initializeDb(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS holdings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticker TEXT NOT NULL UNIQUE,
      name TEXT,
      exchange TEXT,
      currency TEXT DEFAULT 'AUD',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      holding_id INTEGER NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('BUY', 'SELL')),
      quantity REAL NOT NULL,
      price REAL NOT NULL,
      fees REAL DEFAULT 0,
      date TEXT NOT NULL,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS market_data_cache (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticker TEXT NOT NULL,
      date TEXT NOT NULL,
      open REAL,
      high REAL,
      low REAL,
      close REAL,
      volume INTEGER,
      cached_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(ticker, date)
    );

    CREATE TABLE IF NOT EXISTS dividend_cache (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticker TEXT NOT NULL,
      ex_date TEXT NOT NULL,
      amount REAL NOT NULL,
      currency TEXT,
      cached_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(ticker, ex_date)
    );

    CREATE TABLE IF NOT EXISTS fx_rates_cache (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_currency TEXT NOT NULL,
      to_currency TEXT NOT NULL,
      date TEXT NOT NULL,
      rate REAL NOT NULL,
      cached_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(from_currency, to_currency, date)
    );

    CREATE TABLE IF NOT EXISTS quote_cache (
      ticker TEXT PRIMARY KEY,
      price REAL NOT NULL,
      change_percent REAL,
      day_high REAL,
      day_low REAL,
      volume INTEGER,
      market_cap REAL,
      name TEXT,
      currency TEXT,
      exchange TEXT,
      cached_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

export function seedExampleData(db: Database.Database) {
  const count = db.prepare('SELECT COUNT(*) as c FROM holdings').get() as { c: number };
  if (count.c > 0) return;

  const insertHolding = db.prepare(
    'INSERT INTO holdings (ticker, name, exchange, currency) VALUES (?, ?, ?, ?)'
  );
  const insertTransaction = db.prepare(
    'INSERT INTO transactions (holding_id, type, quantity, price, fees, date, notes) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );

  const seed = db.transaction(() => {
    // ASX holdings
    const bhp = insertHolding.run('BHP.AX', 'BHP Group Ltd', 'ASX', 'AUD');
    insertTransaction.run(bhp.lastInsertRowid, 'BUY', 100, 42.50, 9.95, '2023-06-15', 'Initial purchase');
    insertTransaction.run(bhp.lastInsertRowid, 'BUY', 50, 45.20, 9.95, '2024-01-10', 'Added to position');

    const cba = insertHolding.run('CBA.AX', 'Commonwealth Bank', 'ASX', 'AUD');
    insertTransaction.run(cba.lastInsertRowid, 'BUY', 80, 98.50, 9.95, '2023-03-20', 'Initial purchase');

    const wds = insertHolding.run('WDS.AX', 'Woodside Energy', 'ASX', 'AUD');
    insertTransaction.run(wds.lastInsertRowid, 'BUY', 200, 32.10, 9.95, '2023-09-01', 'Initial purchase');

    // US holdings
    const aapl = insertHolding.run('AAPL', 'Apple Inc', 'NASDAQ', 'USD');
    insertTransaction.run(aapl.lastInsertRowid, 'BUY', 30, 175.50, 0, '2023-07-01', 'Initial purchase');

    const msft = insertHolding.run('MSFT', 'Microsoft Corp', 'NASDAQ', 'USD');
    insertTransaction.run(msft.lastInsertRowid, 'BUY', 20, 340.00, 0, '2023-11-15', 'Initial purchase');

    const voo = insertHolding.run('VOO', 'Vanguard S&P 500 ETF', 'NYSE', 'USD');
    insertTransaction.run(voo.lastInsertRowid, 'BUY', 15, 410.00, 0, '2024-02-01', 'Index ETF');
  });

  seed();
}
