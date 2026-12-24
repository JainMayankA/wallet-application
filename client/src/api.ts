export interface Account {
  id: string;
  ownerName: string;
  balance: number;
  createdAt: string;
}

export interface Transaction {
  id: number;
  accountId: string;
  type: 'CREDIT' | 'DEBIT';
  amount: number;
  balanceAfter: number;
  description: string | null;
  createdAt: string;
}

export type Operation = 'credit' | 'debit';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/wallet${path}`, init);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? `Request failed with status ${res.status}`);
  return body as T;
}

export const getWallet = () => request<Account>('');

export const getTransactions = () =>
  request<{ transactions: Transaction[] }>('/transactions').then((r) => r.transactions);

export const submitTransaction = (operation: Operation, amount: number, description: string) =>
  request<{ balance: number; transaction: Transaction }>(`/${operation}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount, description: description || undefined }),
  });
