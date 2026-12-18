const express = require('express');
const db = require('../db');
const router = express.Router();

const selectTransactions = `
  SELECT t.id, t.type, t.amount, t.category_id AS categoryId, c.name AS category,
         c.icon AS categoryIcon, c.color AS categoryColor, t.description, t.date, t.created_at AS createdAt
  FROM transactions t JOIN categories c ON c.id = t.category_id`;
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
function validate(body) {
  const errors = [];
  if (!body || !['income', 'expense'].includes(body.type)) errors.push('type must be income or expense');
  const amount = Number(body?.amount);
  if (!Number.isFinite(amount) || amount <= 0) errors.push('amount must be a positive number');
  if (!Number.isInteger(Number(body?.categoryId)) || Number(body.categoryId) <= 0) errors.push('categoryId must be a valid category ID');
  if (typeof body?.description !== 'string' || !body.description.trim() || body.description.trim().length > 120) errors.push('description is required and must be 120 characters or fewer');
  if (!validDate(body?.date)) errors.push('date must be a real date in YYYY-MM-DD format');
  return errors;
}
function categoryExists(categoryId) { return Boolean(db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId)); }

router.get('/', (req, res) => {
  const { type, category, month, search } = req.query;
  if (type && !['income', 'expense'].includes(type)) return res.status(400).json({ error: 'type must be income or expense' });
  if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return res.status(400).json({ error: 'month must use YYYY-MM format' });
  const where = []; const params = [];
  if (type) { where.push('t.type = ?'); params.push(type); }
  if (category) { where.push('(c.name = ? OR CAST(c.id AS TEXT) = ?)'); params.push(category, category); }
  if (month) { where.push("substr(t.date, 1, 7) = ?"); params.push(month); }
  if (search) { where.push('(t.description LIKE ? OR c.name LIKE ?)'); params.push(`%${search}%`, `%${search}%`); }
  const rows = db.prepare(`${selectTransactions}${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY t.date DESC, t.id DESC`).all(...params);
  res.json(rows);
});

router.post('/', (req, res) => {
  const errors = validate(req.body);
  if (errors.length) return res.status(400).json({ error: 'Validation failed', details: errors });
  const categoryId = Number(req.body.categoryId);
  if (!categoryExists(categoryId)) return res.status(400).json({ error: 'categoryId does not match an existing category' });
  const result = db.prepare('INSERT INTO transactions (type, amount, category_id, description, date) VALUES (?, ?, ?, ?, ?)')
    .run(req.body.type, Number(req.body.amount), categoryId, req.body.description.trim(), req.body.date);
  const created = db.prepare(`${selectTransactions} WHERE t.id = ?`).get(result.lastInsertRowid);
  res.status(201).json(created);
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'id must be a positive integer' });
  if (!db.prepare('SELECT id FROM transactions WHERE id = ?').get(id)) return res.status(404).json({ error: 'Transaction not found' });
  const errors = validate(req.body);
  if (errors.length) return res.status(400).json({ error: 'Validation failed', details: errors });
  const categoryId = Number(req.body.categoryId);
  if (!categoryExists(categoryId)) return res.status(400).json({ error: 'categoryId does not match an existing category' });
  db.prepare('UPDATE transactions SET type = ?, amount = ?, category_id = ?, description = ?, date = ? WHERE id = ?')
    .run(req.body.type, Number(req.body.amount), categoryId, req.body.description.trim(), req.body.date, id);
  res.json(db.prepare(`${selectTransactions} WHERE t.id = ?`).get(id));
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'id must be a positive integer' });
  const result = db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
  if (!result.changes) return res.status(404).json({ error: 'Transaction not found' });
  res.status(204).end();
});

module.exports = router;
