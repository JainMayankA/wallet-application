import { useEffect, useState } from 'react';
import {
  getTransactions,
  getWallet,
  submitTransaction,
  type Account,
  type Operation,
  type Transaction,
} from './api.ts';
import './App.css';

type Banner = { kind: 'success' | 'error'; text: string };

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const dateTime = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'medium' });

export default function App() {
  const [wallet, setWallet] = useState<Account | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [banner, setBanner] = useState<Banner | null>(null);

  useEffect(() => {
    Promise.all([getWallet(), getTransactions()])
      .then(([w, t]) => {
        setWallet(w);
        setTransactions(t);
      })
      .catch((err: Error) => setBanner({ kind: 'error', text: `Could not load wallet: ${err.message}` }));
  }, []);

  async function handleSubmit(operation: Operation, amount: number, description: string) {
    try {
      const { balance, transaction } = await submitTransaction(operation, amount, description);
      setWallet((w) => w && { ...w, balance });
      setTransactions((t) => [transaction, ...t]);
      setBanner({
        kind: 'success',
        text: `${operation === 'credit' ? 'Credited' : 'Debited'} ${currency.format(transaction.amount)}. New balance: ${currency.format(balance)}.`,
      });
      return true;
    } catch (err) {
      setBanner({ kind: 'error', text: err instanceof Error ? err.message : String(err) });
      return false;
    }
  }

  return (
    <main className="page">
      <header className="card account">
        <div>
          <p className="label">Account</p>
          <h1>{wallet?.ownerName ?? '…'}</h1>
        </div>
        <div className="balance">
          <p className="label">Current balance</p>
          <p className="balance-amount">{wallet ? currency.format(wallet.balance) : '…'}</p>
        </div>
      </header>

      {banner && (
        <div className={`banner banner-${banner.kind}`} role={banner.kind === 'error' ? 'alert' : 'status'}>
          {banner.text}
        </div>
      )}

      <section className="forms">
        <TransactionForm operation="credit" hint="Add money to the wallet." onSubmit={handleSubmit} />
        <TransactionForm operation="debit" hint="Spend money from the wallet." onSubmit={handleSubmit} />
      </section>

      <section className="card">
        <h2>Transaction history</h2>
        {transactions.length === 0 ? (
          <p className="empty">No transactions yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th className="num">Amount</th>
                  <th className="num">Balance After</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="nowrap">{dateTime.format(new Date(t.createdAt))}</td>
                    <td>
                      <span className={`badge badge-${t.type.toLowerCase()}`}>{t.type}</span>
                    </td>
                    <td>{t.description ?? <span className="muted">—</span>}</td>
                    <td className={`num amount-${t.type.toLowerCase()}`}>
                      {t.type === 'CREDIT' ? '+' : '−'}
                      {currency.format(t.amount)}
                    </td>
                    <td className="num">{currency.format(t.balanceAfter)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

interface TransactionFormProps {
  operation: Operation;
  hint: string;
  onSubmit: (operation: Operation, amount: number, description: string) => Promise<boolean>;
}

function TransactionForm({ operation, hint, onSubmit }: TransactionFormProps) {
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const title = operation === 'credit' ? 'Credit' : 'Debit';

  return (
    <form
      className="card form"
      onSubmit={async (e) => {
        e.preventDefault();
        setSubmitting(true);
        if (await onSubmit(operation, Number(amount), description.trim())) {
          setAmount('');
          setDescription('');
        }
        setSubmitting(false);
      }}
    >
      <h2>{title}</h2>
      <p className="hint">{hint}</p>
      <label>
        Amount
        <input
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0.01"
          placeholder="0.00"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </label>
      <label>
        Description <span className="muted">(optional)</span>
        <input
          type="text"
          maxLength={100}
          placeholder={operation === 'credit' ? 'e.g. Salary' : 'e.g. Groceries'}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <button type="submit" disabled={submitting}>
        {submitting ? 'Saving…' : title}
      </button>
    </form>
  );
}
