const path = require('node:path');
const Database = require('better-sqlite3');
require('dotenv').config();

const dbPath = process.env.DB_FILE || './pennywise.db';
const resolvedDbPath = path.isAbsolute(dbPath) ? dbPath : path.resolve(__dirname, dbPath);
const db = new Database(resolvedDbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    icon TEXT NOT NULL DEFAULT 'circle-ellipsis',
    color TEXT NOT NULL DEFAULT '#77778a'
  );
  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    amount REAL NOT NULL CHECK (amount > 0),
    category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    description TEXT NOT NULL,
    date TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date DESC, id DESC);
  CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category_id);
`);

const seedCategories = [
  ['Housing', 'house', '#735be1'], ['Food', 'utensils', '#e28a56'],
  ['Shopping', 'shopping-bag', '#d26b9a'], ['Transport', 'train-front', '#5495cc'],
  ['Other', 'circle-ellipsis', '#77778a'], ['Salary', 'briefcase-business', '#35a77e']
];
const insertCategory = db.prepare('INSERT OR IGNORE INTO categories (name, icon, color) VALUES (?, ?, ?)');
const seed = db.transaction(() => seedCategories.forEach(category => insertCategory.run(...category)));
seed();

// Keep the existing dashboard sample transactions visible on a fresh database.
const seedTransactions = db.transaction(() => {
  if (db.prepare('SELECT COUNT(*) AS count FROM transactions').get().count > 0) return;
  const categoryIds = Object.fromEntries(db.prepare('SELECT id, name FROM categories').all().map(row => [row.name, row.id]));
  const insert = db.prepare('INSERT INTO transactions (type, amount, category_id, description, date) VALUES (?, ?, ?, ?, ?)');
  const dateFor = daysAgo => {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    const year = date.getFullYear(); const month = String(date.getMonth() + 1).padStart(2, '0'); const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };
  [
    ['income', 4200, 'Salary', 'Monthly salary', 1],
    ['expense', 84.65, 'Food', 'Weekly groceries', 1],
    ['expense', 1250, 'Housing', 'Rent payment', 2],
    ['expense', 32.5, 'Transport', 'Metro card refill', 3],
    ['expense', 12.8, 'Food', 'Coffee with Alex', 4],
    ['expense', 96, 'Shopping', 'New running shoes', 5]
  ].forEach(([type, amount, category, description, days]) => insert.run(type, amount, categoryIds[category], description, dateFor(days)));
});
seedTransactions();

module.exports = db;
