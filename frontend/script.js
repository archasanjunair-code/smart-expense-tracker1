const API_BASE_URL = 'http://localhost:3000/api';
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const categoryThemes = {
  Housing: { icon: 'house', color: '#eeeaff', ink: '#735be1' },
  Food: { icon: 'utensils', color: '#fff0e8', ink: '#e28a56' },
  Transport: { icon: 'train-front', color: '#e8f4ff', ink: '#5495cc' },
  Shopping: { icon: 'shopping-bag', color: '#fcebf3', ink: '#d26b9a' },
  Health: { icon: 'heart-pulse', color: '#e8f7f0', ink: '#48a581' },
  Entertainment: { icon: 'music-2', color: '#f2ecff', ink: '#9068d7' },
  Salary: { icon: 'briefcase-business', color: '#e7f7f0', ink: '#35a77e' },
  Other: { icon: 'circle-ellipsis', color: '#f0f0f5', ink: '#77778a' }
};
let transactions = [];
let categories = [];
let summary = { totalIncome: 0, totalExpenses: 0, totalBalance: 0, topCategories: [] };
let dailyTotals = [];
let filterMode = 'all';
let chart;
let editingId = null;
const money = value => currency.format(Number(value) || 0);
const today = () => new Date().toLocaleDateString('en-US', { weekday: 'long', hour: 'numeric' }).split(', ')[1]?.toLowerCase() || '';
const dateString = date => {
  const y = date.getFullYear(); const m = String(date.getMonth() + 1).padStart(2, '0'); const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};
const currentMonth = () => dateString(new Date()).slice(0, 7);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

async function api(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers }
    });
  } catch {
    throw new Error('Cannot reach the Pennywise API. Start the backend with npm run dev in the backend folder, then retry.');
  }
  if (!response.ok) {
    let data = {};
    try { data = await response.json(); } catch { /* Keep a readable fallback for non-JSON errors. */ }
    const detail = Array.isArray(data.details) ? data.details.join('. ') : data.error;
    throw new Error(detail || `Request failed (${response.status})`);
  }
  return response.status === 204 ? null : response.json();
}
function showApiStatus(message, isError = false) {
  const banner = document.querySelector('#apiStatus');
  banner.hidden = !message;
  banner.classList.toggle('is-error', isError);
  banner.innerHTML = message ? `${escapeHtml(message)}${isError ? ' <button type="button" class="retry-button" id="retryButton">Retry</button>' : ''}` : '';
  if (isError) document.querySelector('#retryButton')?.addEventListener('click', loadDashboard);
}
function setLoading(isLoading) {
  document.body.classList.toggle('api-loading', isLoading);
  const button = document.querySelector('#openModal');
  if (button) button.disabled = isLoading || categories.length === 0;
}
async function loadDashboard() {
  showApiStatus('Loading your Pennywise data...');
  setLoading(true);
  try {
    const month = currentMonth();
    const [nextSummary, nextCategories, nextTransactions, nextDaily] = await Promise.all([
      api(`/summary?month=${month}`), api('/categories'), api('/transactions'), api(`/summary/daily?month=${month}`)
    ]);
    summary = nextSummary;
    categories = nextCategories;
    transactions = nextTransactions;
    dailyTotals = nextDaily;
    renderSummary();
    renderCategories();
    renderTransactions();
    populateCategorySelect();
    renderChart();
    showApiStatus('');
  } catch (error) {
    showApiStatus(error.message, true);
  } finally {
    setLoading(false);
  }
}
function renderSummary() {
  document.querySelector('#incomeValue').textContent = money(summary.totalIncome);
  document.querySelector('#expenseValue').textContent = money(summary.totalExpenses);
  document.querySelector('#balanceValue').textContent = money(summary.totalBalance);
  document.querySelector('#chartTotal').textContent = money(summary.totalExpenses);
}
function renderCategories() {
  const target = document.querySelector('#categoryList');
  target.innerHTML = summary.topCategories.length ? summary.topCategories.map(item => {
    const category = categories.find(entry => entry.name === item.name);
    const theme = categoryThemes[item.name] || { icon: category?.icon || 'circle-ellipsis', color: category?.color || '#f0f0f5', ink: category?.color || '#77778a' };
    return `<div class="category-row"><div class="category-icon" style="background:${theme.color};color:${theme.ink}"><i data-lucide="${escapeHtml(theme.icon)}"></i></div><div class="category-info"><div class="category-name-line"><span>${escapeHtml(item.name)} <small style="color:#aaa;font-weight:500">${item.percent}%</small></span><span>${money(item.amount)}</span></div><div class="category-track"><div class="category-fill" style="width:${Math.max(5, item.percent)}%;background:${theme.ink}"></div></div></div><span class="category-total">${item.percent}%</span></div>`;
  }).join('') : '<div class="empty-state">No expenses recorded this month.</div>';
  createIcons();
}
function renderTransactions() {
  const sorted = [...transactions].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const filtered = filterMode === 'all' ? sorted : sorted.filter(item => item.type === filterMode);
  const shown = filtered.slice(0, 6);
  document.querySelector('#emptyState').hidden = shown.length > 0;
  document.querySelector('#transactionRows').innerHTML = shown.map(item => {
    const theme = categoryThemes[item.category] || { icon: item.categoryIcon || 'circle-ellipsis', color: item.categoryColor || '#f0f0f5', ink: '#77778a' };
    const date = new Date(`${item.date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    return `<tr><td><div class="transaction-name"><span class="transaction-icon" style="background:${theme.color};color:${theme.ink}"><i data-lucide="${escapeHtml(theme.icon)}"></i></span>${escapeHtml(item.description)}</div></td><td><span class="category-tag">${escapeHtml(item.category)}</span></td><td class="transaction-date">${date}</td><td class="amount ${item.type}">${item.type === 'income' ? '+' : '-'}${money(item.amount)}</td><td class="row-actions"><button type="button" data-edit="${item.id}" aria-label="Edit ${escapeHtml(item.description)}"><i data-lucide="pencil"></i></button><button type="button" data-delete="${item.id}" aria-label="Delete ${escapeHtml(item.description)}"><i data-lucide="trash-2"></i></button></td></tr>`;
  }).join('');
  document.querySelectorAll('[data-edit]').forEach(button => button.addEventListener('click', () => beginEdit(Number(button.dataset.edit))));
  document.querySelectorAll('[data-delete]').forEach(button => button.addEventListener('click', () => deleteTransaction(Number(button.dataset.delete))));
  createIcons();
}
function populateCategorySelect(selectedId) {
  const select = document.querySelector('#categorySelect');
  select.innerHTML = categories.map(item => `<option value="${item.id}" ${Number(selectedId) === item.id ? 'selected' : ''}>${escapeHtml(item.name)}</option>`).join('');
}
function renderChart() {
  const canvas = document.querySelector('#expenseChart');
  if (!canvas || typeof Chart === 'undefined') return;
  const period = document.querySelector('#chartPeriod').value;
  let labels = []; let expense = []; let income = [];
  if (period === 'year') {
    const year = new Date().getFullYear();
    labels = Array.from({ length: 12 }, (_, month) => new Date(year, month, 1).toLocaleDateString('en-US', { month: 'short' }));
    expense = Array(12).fill(0); income = Array(12).fill(0);
    transactions.forEach(item => {
      const date = new Date(`${item.date}T12:00:00`);
      if (date.getFullYear() === year) (item.type === 'income' ? income : expense)[date.getMonth()] += Number(item.amount);
    });
  } else {
    const monthRows = dailyTotals;
    const days = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
    let dateKeys = Array.from({ length: days }, (_, index) => `${currentMonth()}-${String(index + 1).padStart(2, '0')}`);
    if (period === 'week') {
      const todayDate = new Date();
      const mondayOffset = (todayDate.getDay() + 6) % 7;
      const monday = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() - mondayOffset);
      dateKeys = Array.from({ length: 7 }, (_, index) => { const date = new Date(monday); date.setDate(monday.getDate() + index); return dateString(date); });
    }
    labels = dateKeys.map(key => new Date(`${key}T12:00:00`).toLocaleDateString('en-US', period === 'week' ? { weekday: 'short' } : { day: 'numeric' }));
    const dailyValues = period === 'week' ? transactions.reduce((byDate, item) => {
      if (!byDate.has(item.date)) byDate.set(item.date, { expense: 0, income: 0 });
      byDate.get(item.date)[item.type] += Number(item.amount);
      return byDate;
    }, new Map()) : new Map(monthRows.map(row => [row.date, row]));
    expense = dateKeys.map(key => dailyValues.get(key)?.expense || 0);
    income = dateKeys.map(key => dailyValues.get(key)?.income || 0);
  }
  if (chart) chart.destroy();
  chart = new Chart(canvas, { type: 'line', data: { labels, datasets: [
    { label: 'Expenses', data: expense, borderColor: '#765ce7', backgroundColor: '#765ce719', fill: true, tension: 0, borderWidth: 2, pointRadius: period === 'month' ? 2 : 3, pointHoverRadius: 5 },
    { label: 'Income', data: income, borderColor: '#c9cad5', backgroundColor: 'transparent', tension: 0, borderWidth: 2, pointRadius: period === 'month' ? 2 : 3, pointHoverRadius: 5 }
  ] }, options: { maintainAspectRatio: false, interaction: { intersect: false, mode: 'index' }, plugins: { legend: { display: false }, tooltip: { backgroundColor: '#24243a', padding: 10, callbacks: { label: context => ` ${context.dataset.label}: ${money(context.raw)}` } } }, scales: { x: { grid: { display: false }, border: { display: false }, ticks: { color: '#aaaab8', font: { family: 'DM Sans', size: 9 }, maxTicksLimit: period === 'month' ? 8 : 7 } }, y: { beginAtZero: true, border: { display: false }, grid: { color: '#f1f1f5' }, ticks: { color: '#aaaab8', font: { family: 'DM Sans', size: 9 }, maxTicksLimit: 4, callback: value => value >= 1000 ? `$${value / 1000}k` : `$${value}` } } } } });
}
function createIcons() { if (window.lucide) window.lucide.createIcons(); }
function setGreeting() {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  document.querySelector('.welcome-row h1').innerHTML = `${greeting}, Jamie <span class="welcome-sparkle"><i data-lucide="sparkles"></i></span>`;
  document.querySelector('#todayLabel').textContent = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}
function openModal() {
  editingId = null;
  document.querySelector('#transactionForm').reset();
  document.querySelector('#modalTitle').textContent = 'Add transaction';
  document.querySelector('[name="date"]').value = dateString(new Date());
  document.querySelector('[name="type"][value="expense"]').checked = true;
  document.querySelector('#modalBackdrop').hidden = false;
  document.querySelector('[name="description"]').focus();
  createIcons();
}
function closeModal() { document.querySelector('#modalBackdrop').hidden = true; editingId = null; }
function beginEdit(id) {
  const item = transactions.find(transaction => transaction.id === id);
  if (!item) return;
  editingId = id;
  const form = document.querySelector('#transactionForm');
  populateCategorySelect(item.categoryId);
  form.elements.description.value = item.description;
  form.elements.amount.value = item.amount;
  form.elements.date.value = item.date;
  form.elements.category.value = item.categoryId;
  form.elements.type.value = item.type;
  document.querySelector('#modalTitle').textContent = 'Edit transaction';
  document.querySelector('#modalBackdrop').hidden = false;
  form.elements.description.focus();
}
async function deleteTransaction(id) {
  if (!window.confirm('Delete this transaction?')) return;
  try { await api(`/transactions/${id}`, { method: 'DELETE' }); showToast('Transaction deleted'); await loadDashboard(); }
  catch (error) { showApiStatus(error.message, true); }
}
function showToast(message) { const toast = document.querySelector('#toast'); toast.textContent = message; toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 2400); }
function init() {
  setGreeting();
  document.querySelector('#openModal').addEventListener('click', openModal);
  document.querySelector('#closeModal').addEventListener('click', closeModal);
  document.querySelector('#cancelModal').addEventListener('click', closeModal);
  document.querySelector('#modalBackdrop').addEventListener('click', event => { if (event.target.id === 'modalBackdrop') closeModal(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeModal(); });
  document.querySelector('#chartPeriod').addEventListener('change', renderChart);
  document.querySelector('#filterButton').addEventListener('click', () => { filterMode = filterMode === 'all' ? 'expense' : filterMode === 'expense' ? 'income' : 'all'; document.querySelector('#filterButton span').textContent = filterMode === 'all' ? 'All transactions' : filterMode === 'expense' ? 'Expenses only' : 'Income only'; renderTransactions(); });
  document.querySelector('#menuButton').addEventListener('click', () => document.querySelector('#sidebar').classList.toggle('open'));
  document.querySelectorAll('.nav-item').forEach(link => link.addEventListener('click', () => document.querySelector('#sidebar').classList.remove('open')));
  document.querySelector('#transactionForm').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const body = { type: form.elements.type.value, description: form.elements.description.value.trim(), amount: Number(form.elements.amount.value), categoryId: Number(form.elements.category.value), date: form.elements.date.value };
    const saveButton = form.querySelector('[type="submit"]'); saveButton.disabled = true;
    try {
      const wasEditing = editingId !== null;
      await api(wasEditing ? `/transactions/${editingId}` : '/transactions', { method: wasEditing ? 'PUT' : 'POST', body: JSON.stringify(body) });
      closeModal(); showToast(wasEditing ? 'Transaction updated' : 'Transaction added'); await loadDashboard();
    } catch (error) { showToast(error.message); }
    finally { saveButton.disabled = false; }
  });
  document.querySelector('[name="date"]').value = dateString(new Date());
  createIcons();
  loadDashboard();
}
document.addEventListener('DOMContentLoaded', init);
