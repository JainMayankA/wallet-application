export type TransactionType = 'CREDIT' | 'DEBIT';

export interface Account {
  id: string;
  ownerName: string;
  balance: number;
  createdAt: string;
}

export interface Transaction {
  id: number;
  accountId: string;
  type: TransactionType;
  amount: number;
  balanceAfter: number;
  description: string | null;
  createdAt: string;
}
