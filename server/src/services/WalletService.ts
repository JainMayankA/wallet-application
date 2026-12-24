import { InsufficientFundsError, InvalidAmountError } from '../domain/errors.ts';
import type { Account, Transaction } from '../domain/types.ts';
import type { WalletRepository } from '../repositories/WalletRepository.ts';

// Scaling by (1 + EPSILON) nudges values like 1.005 (stored as 1.00499...) up to the
// rounding boundary, so half-cents round up the way people expect.
function toMoney(amount: number): number {
  const rounded = Math.round(amount * 100 * (1 + Number.EPSILON)) / 100;
  // Number.isFinite doesn't coerce, so a JSON string like "10" is rejected here.
  if (!Number.isFinite(amount) || rounded <= 0) throw new InvalidAmountError(amount);
  return rounded;
}

export class WalletService {
  private readonly repository: WalletRepository;

  constructor(repository: WalletRepository) {
    this.repository = repository;
  }

  getWallet(): Account {
    return this.repository.getAccount();
  }

  credit(amount: number, description?: string): Transaction {
    return this.repository.applyTransaction('CREDIT', toMoney(amount), description);
  }

  debit(amount: number, description?: string): Transaction {
    const value = toMoney(amount);
    const { balance } = this.repository.getAccount();
    if (value > balance) throw new InsufficientFundsError(balance, value);
    return this.repository.applyTransaction('DEBIT', value, description);
  }

  getTransactions(): Transaction[] {
    return this.repository
      .getTransactions()
      .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
  }
}
