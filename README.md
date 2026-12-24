# Wallet Application

A single-user wallet: view the balance, credit (add) money, debit (spend) money and browse the transaction history.

- **Backend:** Node 24 + TypeScript, Express 5, SQLite (`better-sqlite3`, WAL mode)
- **Frontend:** React 19 + Vite 8
- **Tests:** Vitest

## Architecture

```
server/src/
  index.ts                       Express app, JSON parsing, error middleware
  controllers/WalletController   HTTP <-> domain mapping (routes under /api/wallet)
  services/WalletService         Validation and business rules (no Express/SQLite)
  repositories/WalletRepository  SQLite schema, seeding, atomic writes
  domain/                        Types and domain errors
client/src/                      React single-page app
```

Key invariants: the balance never goes negative, every balance change and its transaction row are written in one atomic DB transaction, and amounts are rounded to 2 decimal places. See [SPEC.md](SPEC.md) for the full specification.

## API

| Method | Path                        | Body                                  |
|--------|-----------------------------|---------------------------------------|
| GET    | `/api/wallet`               | –                                     |
| POST   | `/api/wallet/credit`        | `{ "amount": 5, "description"?: "" }` |
| POST   | `/api/wallet/debit`         | `{ "amount": 3, "description"?: "" }` |
| GET    | `/api/wallet/transactions`  | – (newest first)                      |

Validation errors return `400 { "error": "<message>" }`.

## Getting started

Requires Node.js 24+.

```bash
npm install      # installs root, server and client dependencies
npm run dev      # API on http://localhost:3001, UI on http://localhost:5173
npm test         # server unit tests
npm run build    # type-check server, type-check and bundle client
```

Environment variables: `PORT` (default `3001`), `DB_PATH` (default `wallet.db`).
