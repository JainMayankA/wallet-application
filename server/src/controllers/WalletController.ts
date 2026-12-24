import { Router, type ErrorRequestHandler, type Request } from 'express';
import { DomainError } from '../domain/errors.ts';
import type { WalletService } from '../services/WalletService.ts';

function readBody(req: Request): [amount: number, description?: string] {
  const { amount, description } = req.body ?? {};
  return [amount, typeof description === 'string' && description.trim() ? description.trim() : undefined];
}

export function createWalletRouter(service: WalletService): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json(service.getWallet());
  });

  router.post('/credit', (req, res) => {
    const transaction = service.credit(...readBody(req));
    res.status(201).json({ balance: transaction.balanceAfter, transaction });
  });

  router.post('/debit', (req, res) => {
    const transaction = service.debit(...readBody(req));
    res.status(201).json({ balance: transaction.balanceAfter, transaction });
  });

  router.get('/transactions', (_req, res) => {
    res.json({ transactions: service.getTransactions() });
  });

  return router;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof DomainError) {
    res.status(400).json({ error: err.message });
    return;
  }
  // body-parser marks client errors (e.g. malformed JSON) with expose + status.
  if (err?.expose && typeof err.status === 'number') {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
};
