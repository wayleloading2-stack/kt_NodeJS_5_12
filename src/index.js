import express from 'express';
import { filesDir, port, prisma } from './config/index.js';
import { errorHandler } from './middleware/errorHandler.js';
import users from './routes/users.js';
import posts from './routes/posts.js';
import products from './routes/products.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '128kb' }));
app.use('/files', express.static(filesDir, { index: false, dotfiles: 'deny' }));
app.use('/api', users);
app.use('/api/posts', posts);
app.use('/api/products', products);
app.use((req, res) => res.status(404).json({ message: 'Маршрут не найден.' }));
app.use(errorHandler);

await prisma.$connect();
const server = app.listen(port, () => console.log('Сервер запущен на порту ' + port));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(async () => { await prisma.$disconnect(); }));
}
