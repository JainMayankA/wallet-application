export class DomainError extends Error {}

export class InvalidAmountError extends DomainError {
  override name = 'InvalidAmountError';

  constructor(amount: unknown) {
    super(`Amount must be a positive number, got ${String(amount)}`);
  }
}

export class InsufficientFundsError extends DomainError {
  override name = 'InsufficientFundsError';

  constructor(balance: number, amount: number) {
    super(`Insufficient funds: balance is ${balance.toFixed(2)}, tried to debit ${amount.toFixed(2)}`);
  }
}
