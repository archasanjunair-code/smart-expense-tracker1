const STORAGE_KEY = 'pennywise-transactions-v1';
const categories = {
  Housing: { icon: 'house', color: '#eeeaff', ink: '#735be1' },
  Food: { icon: 'utensils', color: '#fff0e8', ink: '#e28a56' },
  Transport: { icon: 'train-front', color: '#e8f4ff', ink: '#5495cc' },
  Shopping: { icon: 'shopping-bag', color: '#fcebf3', ink: '#d26b9a' },
  Health: { icon: 'heart-pulse', color: '#e8f7f0', ink: '#48a581' },
  Entertainment: { icon: 'music-2', color: '#f2ecff', ink: '#9068d7' },
  Salary: { icon: 'briefcase-business', color: '#e7f7f0', ink: '#35a77e' },
  Other: { icon: 'circle-ellipsis', color: '#f0f0f5', ink: '#77778a' }
};
const seedTransactions = [
  { id: 'a1', description: 'Monthly salary', category: 'Salary', type: 'income', amount: 4200, date: daysAgo(1) },
  { id: 'a2', description: 'Weekly groceries', category: 'Food', type: 'expense', amount: 84.65, date: daysAgo(1) },
  { id: 'a3', description: 'Rent payment', category: 'Housing', type: 'expense', amount: 1250, date: daysAgo(2) },
  { id: 'a4', description: 'Metro card refill', category: 'Transport', type: 'expense', amount: 32.5, date: daysAgo(3) },
  { id: 'a5', description: 'Coffee with Alex', category: 'Food', type: 'expense', amount: 12.8, date: daysAgo(4) },
  { id: 'a6', description: 'New running shoes', category: 'Shopping', type: 'expense', amount: 96, date: daysAgo(5) }
];
function daysAgo(days) { const d = new Date(); d.setDate(d.getDate() - days); return d.toISOString().slice(0, 10); }
function loadTransactions() {
  try { const saved = localStorage.getItem(STORAGE_KEY); return saved ? JSON.parse(saved) : seedTransactions; }
  catch { return seedTransactions; }
}
let transactions = loadTransactions();
let filterMode = 'all';
let chart;
const money = value => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
const byDate = (a, b) => new Date(b.date) - new Date(a.date);
const thisMonth = item => { const date = new Date(`${item.date}T12:00:00`); const now = new Date(); return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear(); };
function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions)); }
function render() {
  const monthItems = transactions.filter(thisMonth);
  const income = monthItems.filter(item => item.type === 'income').reduce((sum, item) => sum + item.amount, 0);
  const expenses = monthItems.filter(item => item.type === 'expense').reduce((sum, item) => sum + item.amount, 0);
  document.querySelector('#incomeValue').textContent = money(income);
  document.querySelector('#expenseValue').textContent = money(expenses);
  document.querySelector('#balanceValue').textContent = money(income - expenses);
  document.querySelector('#chartTotal').textContent = money(expenses);
  renderCategories(monthItems.filter(item => item.type === 'expense'));
  renderTransactions();
  renderChart();
}
function renderCategories(items) {
  const totals = Object.entries(items.reduce((acc, item) => { acc[item.category] = (acc[item.category] || 0) + item.amount; return acc; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const max = totals[0]?.[1] || 1;
  document.querySelector('#categoryList').innerHTML = totals.length ? totals.map(([name, amount]) => {
    const theme = categories[name] || categories.Other;
    const share = Math.round(amount / totals.reduce((sum, entry) => sum + entry[1], 0) * 100);
    return `<div class="category-row"><div class="category-icon" style="background:${theme.color};color:${theme.ink}"><i data-lucide="${theme.icon}"></i></div><div class="category-info"><div class="category-name-line"><span>${escapeHtml(name)} <small style="color:#aaa;font-weight:500">${share}%</small></span><span>${money(amount)}</span></div><div class="category-track"><div class="category-fill" style="width:${Math.max(5, amount / max * 100)}%;background:${theme.ink}"></div></div></div><span class="category-total">${share}%</span></div>`;
  }).join('') : '<div class="empty-state">Add an expense to see your categories.</div>';
  if (window.lucide) lucide.createIcons();
}
function renderTransactions() {
  const sorted = [...transactions].sort(byDate);
  const shown = (filterMode === 'all' ? sorted : sorted.filter(item => item.type === filterMode)).slice(0, 6);
  document.querySelector('#emptyState').hidden = shown.length > 0;
  document.querySelector('#transactionRows').innerHTML = shown.map(item => {
    const theme = categories[item.category] || categories.Other;
    const date = new Date(`${item.date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    return `<tr><td><div class="transaction-name"><span class="transaction-icon" style="background:${theme.color};color:${theme.ink}"><i data-lucide="${theme.icon}"></i></span>${escapeHtml(item.description)}</div></td><td><span class="category-tag">${escapeHtml(item.category)}</span></td><td class="transaction-date">${date}</td><td class="amount ${item.type}">${item.type === 'income' ? '+' : '-'}${money(item.amount)}</td></tr>`;
  }).join('');
  if (window.lucide) lucide.createIcons();
}
function renderChart() {
  const canvas = document.querySelector('#expenseChart');
  if (!canvas || typeof Chart === 'undefined') return;
  const period = document.querySelector('#chartPeriod').value;
  let labels, buckets, units;
  if (period === 'week') {
    labels = []; buckets = Array.from({ length: 7 }, () => ({ expense: 0, income: 0 })); units = [];
    for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); labels.push(d.toLocaleDateString('en-US', { weekday: 'short' })); units.push(d.toISOString().slice(0, 10)); }
  } else if (period === 'year') {
    labels = Array.from({ length: 12 }, (_, i) => new Date(new Date().getFullYear(), i, 1).toLocaleDateString('en-US', { month: 'short' })); buckets = Array.from({ length: 12 }, () => ({ expense: 0, income: 0 })); units = Array.from({ length: 12 }, (_, i) => i);
  } else {
    const days = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
    labels = Array.from({ length: days }, (_, i) => String(i + 1)); buckets = Array.from({ length: days }, () => ({ expense: 0, income: 0 })); units = Array.from({ length: days }, (_, i) => i + 1);
  }
  transactions.filter(thisMonth).forEach(item => {
    const date = new Date(`${item.date}T12:00:00`);
    const index = period === 'week' ? units.indexOf(item.date) : period === 'year' ? date.getMonth() : date.getDate() - 1;
    if (index >= 0 && buckets[index]) buckets[index][item.type] += item.amount;
  });
  if (chart) chart.destroy();
  chart = new Chart(canvas, { type: 'line', data: { labels, datasets: [
    { label: 'Expenses', data: buckets.map(item => item.expense), borderColor: '#765ce7', backgroundColor: '#765ce719', fill: true, tension: .38, borderWidth: 2, pointRadius: period === 'month' ? 0 : 3, pointHoverRadius: 5 },
    { label: 'Income', data: buckets.map(item => item.income), borderColor: '#c9cad5', backgroundColor: 'transparent', tension: .38, borderWidth: 2, pointRadius: period === 'month' ? 0 : 3, pointHoverRadius: 5 }
  ] }, options: { maintainAspectRatio: false, interaction: { intersect: false, mode: 'index' }, plugins: { legend: { display: false }, tooltip: { backgroundColor: '#24243a', padding: 10, callbacks: { label: context => ` ${context.dataset.label}: ${money(context.raw)}` } } }, scales: { x: { grid: { display: false }, border: { display: false }, ticks: { color: '#aaaab8', font: { family: 'DM Sans', size: 9 }, maxTicksLimit: period === 'month' ? 8 : 7 } }, y: { beginAtZero: true, border: { display: false }, grid: { color: '#f1f1f5' }, ticks: { color: '#aaaab8', font: { family: 'DM Sans', size: 9 }, maxTicksLimit: 4, callback: value => value >= 1000 ? `$${value / 1000}k` : `$${value}` } } } } });
}
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]); }
function showToast(message) { const toast = document.querySelector('#toast'); toast.textContent = message; toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 2400); }
function openModal() { const modal = document.querySelector('#modalBackdrop'); modal.hidden = false; document.querySelector('[name="description"]').focus(); }
function closeModal() { document.querySelector('#modalBackdrop').hidden = true; }
function init() {
  document.querySelector('#todayLabel').textContent = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const categorySelect = document.querySelector('#categorySelect');
  categorySelect.innerHTML = Object.keys(categories).map(name => `<option>${name}</option>`).join('');
  document.querySelector('#openModal').addEventListener('click', openModal);
  document.querySelector('#closeModal').addEventListener('click', closeModal);
  document.querySelector('#cancelModal').addEventListener('click', closeModal);
  document.querySelector('#modalBackdrop').addEventListener('click', event => { if (event.target.id === 'modalBackdrop') closeModal(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeModal(); });
  document.querySelector('#chartPeriod').addEventListener('change', renderChart);
  document.querySelector('#filterButton').addEventListener('click', () => { filterMode = filterMode === 'all' ? 'expense' : filterMode === 'expense' ? 'income' : 'all'; document.querySelector('#filterButton span').textContent = filterMode === 'all' ? 'All transactions' : filterMode === 'expense' ? 'Expenses only' : 'Income only'; renderTransactions(); });
  document.querySelector('#menuButton').addEventListener('click', () => document.querySelector('#sidebar').classList.toggle('open'));
  document.querySelectorAll('.nav-item').forEach(link => link.addEventListener('click', () => document.querySelector('#sidebar').classList.remove('open')));
  document.querySelector('#transactionForm').addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const type = data.get('type');
    transactions.push({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), description: data.get('description').trim(), category: data.get('category'), type, amount: Number(data.get('amount')), date: data.get('date') });
    save(); render(); event.currentTarget.reset(); document.querySelector('[name="date"]').value = daysAgo(0); closeModal(); showToast(`${type === 'income' ? 'Income' : 'Expense'} added successfully`);
  });
  document.querySelector('[name="date"]').value = daysAgo(0);
  render();
}
document.addEventListener('DOMContentLoaded', () => { init(); if (window.lucide) lucide.createIcons(); });
