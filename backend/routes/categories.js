const express = require('express');
const db = require('../db');
const router = express.Router();
const validColor = value => /^#[0-9a-fA-F]{6}$/.test(value);

router.get('/', (_req, res) => {
  res.json(db.prepare('SELECT id, name, icon, color FROM categories ORDER BY id').all());
});
router.post('/', (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const icon = typeof req.body?.icon === 'string' && req.body.icon.trim() ? req.body.icon.trim() : 'circle-ellipsis';
  const color = typeof req.body?.color === 'string' ? req.body.color : '#77778a';
  const errors = [];
  if (!name || name.length > 50) errors.push('name is required and must be 50 characters or fewer');
  if (icon.length > 60) errors.push('icon must be 60 characters or fewer');
  if (!validColor(color)) errors.push('color must be a six-digit hex color');
  if (errors.length) return res.status(400).json({ error: 'Validation failed', details: errors });
  try {
    const result = db.prepare('INSERT INTO categories (name, icon, color) VALUES (?, ?, ?)').run(name, icon, color);
    res.status(201).json(db.prepare('SELECT id, name, icon, color FROM categories WHERE id = ?').get(result.lastInsertRowid));
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(400).json({ error: 'A category with that name already exists' });
    throw error;
  }
});
module.exports = router;
