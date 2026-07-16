/* ============================================================
   reports.js — All Chart.js visualisations and summary stats.
   ============================================================ */

import { getTransactions, getSettings } from './storage.js';
import { requireAuth, applyDarkMode, fmt, fmtMonth, sumByType, groupByMonth, groupByCategory, chartColors, healthBadge, catMeta } from './utils.js';

// ---- Boot ----
const user     = requireAuth('../');
const settings = getSettings(user.id);
applyDarkMode(settings.darkMode);

const txs = getTransactions(user.id);

const isDark  = settings.darkMode;
const gridCol = isDark ? '#334155' : '#f1f5f9';
const textCol = isDark ? '#94a3b8' : '#6b7280';

Chart.defaults.font.family = 'Inter, system-ui, sans-serif';
Chart.defaults.color       = textCol;

// ---- Summary cards ----
function renderSummaryCards() {
  const f = v => fmt(v, user.id);
  const income  = sumByType(txs, 'income');
  const expense = sumByType(txs, 'expense');
  const savings = Math.max(0, income - expense);
  const rate    = income > 0 ? ((income - expense) / income * 100) : 0;

  const months      = Object.values(groupByMonth(txs));
  const avgSpend    = months.length ? months.reduce((s, m) => s + m.expense, 0) / months.length : 0;
  const allExpenses = txs.filter(t => t.type === 'expense');
  const hiExpense   = allExpenses.length ? Math.max(...allExpenses.map(t => +t.amount)) : 0;

  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('rep-income',      f(income));
  set('rep-expense',     f(expense));
  set('rep-savings',     f(savings));
  set('rep-rate',        rate.toFixed(1) + '%');
  set('rep-avg',         f(avgSpend));
  set('rep-hi-expense',  f(hiExpense));

  const hb = healthBadge(income, expense);
  const hbEl = document.getElementById('rep-health');
  if (hbEl) { hbEl.textContent = hb.label; hbEl.className = `health-badge badge ${hb.cls}`; }
}

// ---- Chart 1: Monthly Income vs Expense (line chart) ----
function chartMonthlyTrend() {
  const data      = groupByMonth(txs);
  const months    = Object.keys(data).sort().slice(-12);   // last 12 months
  const labels    = months.map(m => new Date(m + '-01').toLocaleDateString('en-US', { month: 'short', year: '2-digit' }));

  const ctx = document.getElementById('chart-trend');
  if (!ctx) return;
  new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Income',
          data: months.map(m => data[m].income),
          borderColor: '#10b981', backgroundColor: '#10b98120',
          fill: true, tension: 0.4, pointRadius: 4,
        },
        {
          label: 'Expense',
          data: months.map(m => data[m].expense),
          borderColor: '#ef4444', backgroundColor: '#ef444420',
          fill: true, tension: 0.4, pointRadius: 4,
        },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { labels: { color: textCol } } },
      scales: {
        x: { ticks: { color: textCol }, grid: { color: gridCol } },
        y: { ticks: { color: textCol }, grid: { color: gridCol } },
      },
    },
  });
}

// ---- Chart 2: Expense by category (doughnut) ----
function chartByCategory() {
  const catData   = groupByCategory(txs);
  const labels    = Object.keys(catData);
  const values    = labels.map(c => catData[c]);
  const ctx       = document.getElementById('chart-category');
  if (!ctx) return;

  new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data: values, backgroundColor: chartColors(labels), borderWidth: 0, hoverOffset: 10 }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      cutout: '60%',
      plugins: { legend: { position: 'right', labels: { color: textCol, boxWidth: 14, padding: 14 } } },
    },
  });
}

// ---- Chart 3: Top spending categories (horizontal bar) ----
function chartTopCategories() {
  const catData  = groupByCategory(txs);
  const sorted   = Object.entries(catData).sort((a, b) => b[1] - a[1]).slice(0, 7);
  const labels   = sorted.map(([c]) => c);
  const values   = sorted.map(([, v]) => v);
  const ctx      = document.getElementById('chart-top-cats');
  if (!ctx) return;

  new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{ label: 'Total Spent', data: values, backgroundColor: chartColors(labels), borderRadius: 6 }],
    },
    options: {
      indexAxis: 'y',                         // horizontal bars
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: textCol }, grid: { color: gridCol } },
        y: { ticks: { color: textCol }, grid: { color: gridCol } },
      },
    },
  });
}

// ---- Chart 4: Monthly savings bar ----
function chartSavings() {
  const data   = groupByMonth(txs);
  const months = Object.keys(data).sort().slice(-6);
  const labels = months.map(m => new Date(m + '-01').toLocaleDateString('en-US', { month: 'short', year: '2-digit' }));
  const savings = months.map(m => Math.max(0, data[m].income - data[m].expense));
  const ctx    = document.getElementById('chart-savings');
  if (!ctx) return;

  new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{ label: 'Net Savings', data: savings, backgroundColor: '#f59e0bcc', borderRadius: 6 }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { labels: { color: textCol } } },
      scales: {
        x: { ticks: { color: textCol }, grid: { color: gridCol } },
        y: { ticks: { color: textCol }, grid: { color: gridCol } },
      },
    },
  });
}

// ---- Monthly table ----
function renderMonthlyTable() {
  const tbody  = document.getElementById('monthly-tbody');
  if (!tbody) return;
  const data   = groupByMonth(txs);
  const months = Object.keys(data).sort().reverse();

  if (!months.length) { tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted py-3">No data yet.</td></tr>'; return; }

  tbody.innerHTML = months.map(m => {
    const { income, expense } = data[m];
    const savings = income - expense;
    const rate    = income > 0 ? ((savings / income) * 100).toFixed(1) : '0.0';
    return `
      <tr>
        <td>${new Date(m + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</td>
        <td class="text-income fw-600">${fmt(income, user.id)}</td>
        <td class="text-expense fw-600">${fmt(expense, user.id)}</td>
        <td class="${savings >= 0 ? 'text-income' : 'text-expense'} fw-600">${fmt(Math.abs(savings), user.id)} ${savings < 0 ? '(deficit)' : ''}</td>
        <td>${rate}%</td>
      </tr>`;
  }).join('');
}

// ---- Init ----
renderSummaryCards();
chartMonthlyTrend();
chartByCategory();
chartTopCategories();
chartSavings();
renderMonthlyTable();
