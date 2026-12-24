# Wallet Application — Specification

A single-user wallet: view the balance, credit (add) money, debit (spend) money and view the transaction history.

## 1. Scope

- One wallet: account `id = 'default'`, `ownerName = 'Main Account'`, starting balance `0`. It is created at startup if the `accounts` table is empty.
- No authentication, no multi-currency, no transfers between accounts.

## 2. Money representation

Amounts and balances are decimal numbers in major units (e.g. `10.5` = 10.50).

- An incoming amount must be a finite number. It is rounded to 2 decimal places before validation, so `0.004` becomes `0` and is rejected.
- Balances are rounded to 2 decimal places in SQL on every update (`ROUND(balance + delta, 2)`), so floating-point error cannot build up over many transactions.

## 3. Domain model

```ts
type TransactionType = 'CREDIT' | 'DEBIT';

interface Account {
  id: string;
  ownerName: string;
  balance: number;             // always >= 0
  createdAt: string;           // ISO-8601
}

interface Transaction {
  id: number;
  accountId: string;
  type: TransactionType;
  amount: number;              // always > 0
  balanceAfter: number;        // account balance right after this transaction
  description: string | null;
  createdAt: string;           // ISO-8601
}
```

Domain errors (both extend `DomainError`):

| Error                    | When                                                       |
|--------------------------|------------------------------------------------------------|
| `InvalidAmountError`     | amount is not finite, or is `<= 0` after rounding to 2 decimal places |
| `InsufficientFundsError` | debit amount is greater than the current balance           |

## 4. SQLite schema

The database runs in WAL mode (`journal_mode = WAL`) with `foreign_keys = ON`.

```sql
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
```

Seeding runs at startup and only inserts when the `accounts` table is empty:

```sql
INSERT INTO accounts (id, owner_name, balance)
SELECT 'default', 'Main Account', 0
WHERE NOT EXISTS (SELECT 1 FROM accounts);
```

The `CHECK` constraints are a last line of defence. The service layer validates first, so a constraint failure means there is a bug.

## 5. REST API

Base path: `/api/wallet`. All bodies are JSON.

### `GET /api/wallet`
```json
200 { "id": "default", "ownerName": "Main Account", "balance": 10.5, "createdAt": "..." }
```

### `POST /api/wallet/credit`
Request body: `{ "amount": 5, "description": "Salary" }`. `description` is optional.
```json
201 { "balance": 15.5, "transaction": { "id": 7, "type": "CREDIT", "amount": 5, "balanceAfter": 15.5, "description": "Salary", ... } }
```

### `POST /api/wallet/debit`
Request body: `{ "amount": 3, "description": "Coffee" }`. `description` is optional.
```json
201 { "balance": 12.5, "transaction": { "id": 8, "type": "DEBIT", "amount": 3, "balanceAfter": 12.5, ... } }
```

### `GET /api/wallet/transactions`
Returns all transactions, **newest first** (ordered by `createdAt` descending, then by `id` descending when two transactions have the same timestamp).
```json
200 { "transactions": [ { "id": 8, "type": "DEBIT", ... }, { "id": 7, "type": "CREDIT", ... } ] }
```

### Errors

| Cause                                   | Status | Body                                 |
|-----------------------------------------|--------|--------------------------------------|
| `InvalidAmountError`, `InsufficientFundsError` | 400 | `{ "error": "<message>" }`      |
| Malformed JSON body                     | 400    | `{ "error": "<message>" }`           |
| Anything else                           | 500    | `{ "error": "Internal server error" }` |

## 6. Core invariants

1. **Non-negative balance.** `accounts.balance >= 0` at all times. A debit larger than the current balance is rejected with `InsufficientFundsError`, and nothing is written.
2. **Atomic updates.** Changing the balance and inserting the transaction row happen together in one `db.transaction(...)`. Either both are saved or neither is.
3. **Positive amounts.** Every credit or debit amount must be finite and `> 0` after rounding to 2 decimal places. Anything else is rejected with `InvalidAmountError`, and nothing is written.
4. **Consistent history.** After each transaction, `balanceAfter` equals the account balance. The balance always equals the sum of credits minus the sum of debits.

## 7. Architecture

```
index.ts            Express app: JSON body parsing, mounts router at /api/wallet, error middleware
  -> WalletController  createWalletRouter(service) + errorHandler (HTTP <-> domain)
    -> WalletService      validation and business rules; no Express or SQLite imports
      -> WalletRepository   better-sqlite3, schema setup and seeding, atomic writes
```

- `WalletRepository(filename = 'wallet.db')`: `getAccount()`, `getTransactions()`, `applyTransaction(type, amount, description?)`, `close()`.
- `WalletService(repository)`: `getWallet()`, `credit(amount, description?)`, `debit(amount, description?)`, `getTransactions()`.
- Runtime: Node 24 runs the TypeScript sources directly (`node src/index.ts`, type stripping). `tsc` (`npm run build`) is used only for type checking.
- Environment: `PORT` (default `3001`), `DB_PATH` (default `wallet.db`).

### Frontend (`client/`)

React 19 + Vite 8 single-page app. In development, Vite (`http://localhost:5173`) proxies `/api` to `http://localhost:3001`, so the backend needs no CORS setup.

- **Header:** account name and current balance (USD format, e.g. `$250.00`).
- **Credit and Debit forms:** side by side, stacked below 640px wide. Each has an amount field (`step="0.01"`, `min="0.01"`), an optional description and a submit button that is disabled while the request is in flight. The form clears only when the request succeeds.
- **Feedback banner:** a success message with the new balance, or the backend's `error` message shown as it is.
- **History table:** columns `Time`, `Type` (green `CREDIT` / red `DEBIT` badge), `Description`, `Amount`, `Balance After`, newest first. Numbers use tabular numerals.

### Dev workflow (repo root)

- `npm install`: installs the root, `server/` and `client/` dependencies.
- `npm run dev`: starts the server and client together with `concurrently`.
- `npm run build`: type-checks the server, then type-checks and bundles the client.
- `npm test`: runs the server unit tests.

## 8. Testing

- Unit tests (Vitest): `server/tests/WalletService.test.ts`, which mocks `WalletRepository`.
  - `should_return_current_wallet_balance`
  - `should_credit_account_and_increase_balance`
  - `should_debit_account_and_decrease_balance_when_funds_are_sufficient`
  - `should_reject_debit_when_amount_exceeds_current_balance`
  - `should_reject_zero_or_negative_amounts`
  - `should_return_transaction_history_ordered_newest_first`
