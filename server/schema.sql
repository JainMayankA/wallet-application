-- Wallet Application: SQLite schema
-- Mirrors the schema created by server/src/repositories/WalletRepository.ts.

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS accounts (
  id         TEXT PRIMARY KEY,
  owner_name TEXT NOT NULL,
  balance    REAL NOT NULL DEFAULT 0 CHECK (balance >= 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS transactions (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id    TEXT    NOT NULL REFERENCES accounts(id),
  type          TEXT    NOT NULL CHECK (type IN ('CREDIT', 'DEBIT')),
  amount        REAL    NOT NULL CHECK (amount > 0),
  balance_after REAL    NOT NULL CHECK (balance_after >= 0),
  description   TEXT,
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_transactions_account_created
  ON transactions (account_id, created_at DESC, id DESC);

-- Seed the single default wallet, only when no account exists yet.
INSERT INTO accounts (id, owner_name, balance)
SELECT 'default', 'Main Account', 0
WHERE NOT EXISTS (SELECT 1 FROM accounts);
