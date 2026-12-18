# Pennywise

Pennywise is a vanilla JavaScript expense tracker frontend with a Node.js, Express, and SQLite API.

## Requirements

- Node.js 20 or later and npm
- VS Code Live Server for the frontend (port 5500)

## Run locally

1. In a terminal, open the backend folder: `cd backend`.
2. Install dependencies: `npm install`.
3. Copy `.env.example` to `.env` if you want to customize the port or database path. The defaults use port 3000 and `backend/pennywise.db`.
4. Start the API in development mode: `npm run dev` (or `npm start`).
5. Open `frontend/index.html` with VS Code Live Server. Use `http://127.0.0.1:5500` or `http://localhost:5500`; those origins are allowed by the API.

The first start creates the SQLite schema and six default categories. A fresh database also receives the six dashboard sample transactions. The `.db` file is local and ignored by Git. The dashboard calls `http://localhost:3000/api`.

## API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | API health check |
| GET | `/api/transactions?type=&category=&month=YYYY-MM&search=` | List transactions, newest first; filters are optional |
| POST | `/api/transactions` | Create transaction |
| PUT | `/api/transactions/:id` | Update transaction |
| DELETE | `/api/transactions/:id` | Delete transaction |
| GET | `/api/categories` | List categories |
| POST | `/api/categories` | Create category |
| GET | `/api/summary?month=YYYY-MM` | Income, expenses, balance, top expense categories |
| GET | `/api/summary/daily?month=YYYY-MM` | Daily income and expense totals |

Transaction create/update bodies use `type`, positive `amount`, `categoryId`, `description`, and `date` (`YYYY-MM-DD`). Category create bodies use `name`, and optional `icon` and `color` (`#RRGGBB`). Invalid input returns JSON with a 400 status; missing records return 404.
