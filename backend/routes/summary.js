const express = require('express');
const db = require('../db');
const router = express.Router();
const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
function requestedMonth(value, res) {
  const month = value || new Date().toISOString().slice(0, 7);
  if (!monthPattern.test(month)) { res.status(400).json({ error: 'month must use YYYY-MM format' }); return null; }
  return month;
}

router.get('/', (req, res) => {
  const month = requestedMonth(req.query.month, res);
  if (!month) return;
  const totals = db.prepare(`SELECT type, COALESCE(SUM(amount), 0) AS amount FROM transactions WHERE substr(date, 1, 7) = ? GROUP BY type`).all(month);
  const totalIncome = totals.find(row => row.type === 'income')?.amount || 0;
  const totalExpenses = totals.find(row => row.type === 'expense')?.amount || 0;
  const topCategories = db.prepare(`
    SELECT c.name, SUM(t.amount) AS amount
    FROM transactions t JOIN categories c ON c.id = t.category_id
    WHERE t.type = 'expense' AND substr(t.date, 1, 7) = ?
    GROUP BY c.id, c.name ORDER BY amount DESC LIMIT 5`).all(month);
  const expenseDenominator = totalExpenses || 1;
  res.json({ totalIncome, totalExpenses, totalBalance: totalIncome - totalExpenses,
    topCategories: topCategories.map(row => ({ ...row, percent: Math.round(row.amount / expenseDenominator * 100) })) });
});

router.get('/daily', (req, res) => {
  const month = requestedMonth(req.query.month, res);
  if (!month) return;
  const rows = db.prepare(`
    SELECT date, type, SUM(amount) AS amount FROM transactions
    WHERE substr(date, 1, 7) = ? GROUP BY date, type ORDER BY date`).all(month);
  const byDay = new Map();
  for (const row of rows) {
    if (!byDay.has(row.date)) byDay.set(row.date, { date: row.date, income: 0, expense: 0 });
    byDay.get(row.date)[row.type] = row.amount;
  }
  res.json([...byDay.values()]);
});
module.exports = router;
