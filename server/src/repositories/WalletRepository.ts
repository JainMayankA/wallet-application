import Database from 'better-sqlite3';
import type { Account, Transaction, TransactionType } from '../domain/types.ts';

const DEFAULT_ACCOUNT_ID = 'default';

const SCHEMA = `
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
`;

const TRANSACTION_COLUMNS = `
  id, account_id AS accountId, type, amount, balance_after AS balanceAfter,
  description, created_at AS createdAt
`;

export class WalletRepository {
  private readonly db: Database.Database;

  constructor(filename = 'wallet.db') {
    this.db = new Database(filename);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.db.exec(SCHEMA);
    this.db
      .prepare(
        `INSERT INTO accounts (id, owner_name, balance)
         SELECT ?, 'Main Account', 0 WHERE NOT EXISTS (SELECT 1 FROM accounts)`,
      )
      .run(DEFAULT_ACCOUNT_ID);
  }

  getAccount(): Account {
    return this.db
      .prepare(
        `SELECT id, owner_name AS ownerName, balance, created_at AS createdAt
         FROM accounts WHERE id = ?`,
      )
      .get(DEFAULT_ACCOUNT_ID) as Account;
  }

  getTransactions(): Transaction[] {
    return this.db
      .prepare(
        `SELECT ${TRANSACTION_COLUMNS} FROM transactions
         WHERE account_id = ? ORDER BY created_at DESC, id DESC`,
      )
      .all(DEFAULT_ACCOUNT_ID) as Transaction[];
  }

  applyTransaction(type: TransactionType, amount: number, description?: string): Transaction {
    // Balance update and ledger insert commit together or not at all. If the
    // balance CHECK rejects the update, the insert never runs and nothing is written.
    // ROUND keeps the stored balance at 2 decimal places so float error can't accumulate.
    return this.db.transaction(() => {
      const { balance } = this.db
        .prepare('UPDATE accounts SET balance = ROUND(balance + ?, 2) WHERE id = ? RETURNING balance')
        .get(type === 'CREDIT' ? amount : -amount, DEFAULT_ACCOUNT_ID) as { balance: number };

      return this.db
        .prepare(
          `INSERT INTO transactions (account_id, type, amount, balance_after, description)
           VALUES (?, ?, ?, ?, ?) RETURNING ${TRANSACTION_COLUMNS}`,
        )
        .get(DEFAULT_ACCOUNT_ID, type, amount, balance, description ?? null) as Transaction;
    })();
  }

  close(): void {
    this.db.close();
  }
}
