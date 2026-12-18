require('dotenv').config();
const express = require('express');
const cors = require('cors');
require('./db');
const transactionsRouter = require('./routes/transactions');
const categoriesRouter = require('./routes/categories');
const summaryRouter = require('./routes/summary');
const app = express();
const port = Number(process.env.PORT) || 3000;
const allowedOrigins = new Set(['http://127.0.0.1:5500', 'http://localhost:5500']);

app.use(cors({ origin(origin, callback) {
  if (!origin || allowedOrigins.has(origin)) return callback(null, true);
  return callback(new Error('Origin is not allowed by CORS'));
} }));
app.use(express.json({ limit: '32kb' }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/transactions', transactionsRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/summary', summaryRouter);
app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));
app.use((error, _req, res, _next) => {
  if (res.headersSent) return;
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) return res.status(400).json({ error: 'Request body must be valid JSON' });
  if (error.message === 'Origin is not allowed by CORS') return res.status(403).json({ error: error.message });
  console.error(error);
  res.status(500).json({ error: 'Internal server error' });
});
const server = app.listen(port, () => console.log(`Pennywise API listening on http://localhost:${port}`));
function shutdown() { server.close(() => { try { require('./db').close(); } finally { process.exit(0); } }); }
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
