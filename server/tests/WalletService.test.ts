import { beforeEach, describe, expect, it, vi, type Mocked } from 'vitest';
import { WalletService } from '../src/services/WalletService.ts';
import type { WalletRepository } from '../src/repositories/WalletRepository.ts';
import type { Account, Transaction, TransactionType } from '../src/domain/types.ts';
import { InsufficientFundsError, InvalidAmountError } from '../src/domain/errors.ts';

const account = (balance: number): Account => ({
  id: 'default',
  ownerName: 'Main Account',
  balance,
  createdAt: '2026-01-01T00:00:00.000Z',
});

const tx = (
  id: number,
  type: TransactionType,
  amount: number,
  balanceAfter: number,
  createdAt: string,
  description: string | null = null,
): Transaction => ({ id, accountId: 'default', type, amount, balanceAfter, description, createdAt });

describe('WalletService', () => {
  let repository: Mocked<Pick<WalletRepository, 'getAccount' | 'getTransactions' | 'applyTransaction'>>;
  let service: WalletService;

  beforeEach(() => {
    repository = {
      getAccount: vi.fn(),
      getTransactions: vi.fn(),
      applyTransaction: vi.fn(),
    };
    service = new WalletService(repository as unknown as WalletRepository);
  });

  it('should_return_current_wallet_balance', () => {
    repository.getAccount.mockReturnValue(account(2500));

    const result = service.getWallet();

    expect(result).toEqual(account(2500));
    expect(repository.getAccount).toHaveBeenCalledOnce();
  });

  it('should_credit_account_and_increase_balance', () => {
    repository.getAccount.mockReturnValue(account(1000));
    repository.applyTransaction.mockReturnValue(
      tx(1, 'CREDIT', 500, 1500, '2026-01-02T00:00:00.000Z', 'Salary'),
    );

    const result = service.credit(500, 'Salary');

    expect(repository.applyTransaction).toHaveBeenCalledWith('CREDIT', 500, 'Salary');
    expect(result.type).toBe('CREDIT');
    expect(result.amount).toBe(500);
    expect(result.balanceAfter).toBe(1500);
  });

  it('should_debit_account_and_decrease_balance_when_funds_are_sufficient', () => {
    repository.getAccount.mockReturnValue(account(1000));
    repository.applyTransaction.mockReturnValue(
      tx(2, 'DEBIT', 300, 700, '2026-01-02T00:00:00.000Z', 'Groceries'),
    );

    const result = service.debit(300, 'Groceries');

    expect(repository.applyTransaction).toHaveBeenCalledWith('DEBIT', 300, 'Groceries');
    expect(result.type).toBe('DEBIT');
    expect(result.balanceAfter).toBe(700);
  });

  it('should_reject_debit_when_amount_exceeds_current_balance', () => {
    repository.getAccount.mockReturnValue(account(1000));

    expect(() => service.debit(1001)).toThrow(InsufficientFundsError);
    expect(repository.applyTransaction).not.toHaveBeenCalled();
  });

  it('should_reject_zero_or_negative_amounts', () => {
    repository.getAccount.mockReturnValue(account(1000));

    for (const amount of [0, -1, -500]) {
      expect(() => service.credit(amount)).toThrow(InvalidAmountError);
      expect(() => service.debit(amount)).toThrow(InvalidAmountError);
    }
    expect(repository.applyTransaction).not.toHaveBeenCalled();
  });

  it('should_return_transaction_history_ordered_newest_first', () => {
    const oldest = tx(1, 'CREDIT', 1000, 1000, '2026-01-01T10:00:00.000Z');
    const middle = tx(2, 'DEBIT', 200, 800, '2026-01-02T10:00:00.000Z');
    const newest = tx(3, 'CREDIT', 50, 850, '2026-01-03T10:00:00.000Z');
    repository.getTransactions.mockReturnValue([middle, oldest, newest]);

    const result = service.getTransactions();

    expect(result.map((t) => t.id)).toEqual([3, 2, 1]);
  });
});
