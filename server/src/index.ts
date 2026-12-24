import express from 'express';
import { createWalletRouter, errorHandler } from './controllers/WalletController.ts';
import { WalletRepository } from './repositories/WalletRepository.ts';
import { WalletService } from './services/WalletService.ts';

const port = Number(process.env.PORT ?? 3001);
const repository = new WalletRepository(process.env.DB_PATH ?? 'wallet.db');

const app = express();
app.use(express.json());
app.use('/api/wallet', createWalletRouter(new WalletService(repository)));
app.use(errorHandler);

const server = app.listen(port, (error) => {
  if (error) {
    const inUse = (error as NodeJS.ErrnoException).code === 'EADDRINUSE';
    console.error(inUse ? `Port ${port} is already in use. Stop the other process or set PORT.` : error);
    process.exit(1);
  }
  console.log(`Wallet API listening on http://localhost:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => repository.close()));
}
