/* ============================================================
   dashboard.js — Populates the dashboard with summary stats,
   charts, recent transactions, and notifications.
   ============================================================ */

import { getTransactions, getBudget, getSettings } from './storage.js';
import { requireAuth, applyDarkMode, fmt, fmtDate, sumByType, groupByMonth, groupByCategory, catMeta, chartColors, healthBadge, showToast, CATEGORIES } from './utils.js';

// ---- Boot ----
const user     = requireAuth('../');
const settings = getSettings(user.id);
applyDarkMode(settings.darkMode);

const txs    = getTransactions(user.id);
const budget = getBudget(user.id);

// ---- Totals ----
const totalIncome  = sumByType(txs, 'income');
const totalExpense = sumByType(txs, 'expense');
const balance      = totalIncome - totalExpense;
const savings      = Math.max(0, balance);

// Current-month figures for budget tracking
const thisMonth = new Date().toISOString().slice(0, 7);
const monthTxs  = txs.filter(t => t.date.startsWith(thisMonth));
const monthExp  = sumByType(monthTxs, 'expense');
const monthInc  = sumByType(monthTxs, 'income');

// ---- Welcome ----
document.getElementById('welcome-name').textContent = user.name.split(' ')[0];
document.getElementById('welcome-date').textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

// ---- Render stat cards ----
function renderStats() {
  const f = v => fmt(v, user.id);
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

  set('stat-balance',  f(balance));
  set('stat-income',   f(totalIncome));
  set('stat-expense',  f(totalExpense));
  set('stat-savings',  f(savings));
  set('stat-budget',   f(budget.monthly));
  set('stat-remaining', f(Math.max(0, budget.monthly - monthExp)));

  // Financial health badge
  const hb = healthBadge(totalIncome, totalExpense);
  const hbEl = document.getElementById('health-badge');
  if (hbEl) { hbEl.textContent = hb.label; hbEl.className = `health-badge badge ${hb.cls}`; }

  // Budget progress bar
  const pct = budget.monthly > 0 ? Math.min((monthExp / budget.monthly) * 100, 100) : 0;
  const bar = document.getElementById('budget-bar');
  const pctLabel = document.getElementById('budget-pct');
  if (bar) {
    bar.style.width = pct + '%';
    bar.className = `progress-bar budget-bar ${pct >= 100 ? 'bg-danger' : pct >= 80 ? 'bg-warning' : 'bg-success'}`;
  }
  if (pctLabel) pctLabel.textContent = `${pct.toFixed(1)}% of monthly budget used`;

  // Over-budget alert
  if (budget.monthly > 0 && monthExp > budget.monthly) {
    const alertEl = document.getElementById('budget-alert');
    if (alertEl) { alertEl.classList.remove('d-none'); alertEl.textContent = `⚠️  You've exceeded your monthly budget by ${f(monthExp - budget.monthly)}!`; }
    if (settings.notifications) showToast('You have exceeded your monthly budget!', 'warning');
  }

  // Extra stats
  const months = Object.values(groupByMonth(txs));
  const avgSpend = months.length ? months.reduce((s, m) => s + m.expense, 0) / months.length : 0;
  const allIncome  = txs.filter(t => t.type === 'income');
  const allExpense = txs.filter(t => t.type === 'expense');
  const hiExp = allExpense.length ? Math.max(...allExpense.map(t => +t.amount)) : 0;
  const hiInc = allIncome.length  ? Math.max(...allIncome.map(t => +t.amount))  : 0;
  const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome * 100) : 0;

  set('stat-avg-spend',    f(avgSpend));
  set('stat-hi-expense',   f(hiExp));
  set('stat-hi-income',    f(hiInc));
  set('stat-savings-rate', savingsRate.toFixed(1) + '%');
}

// ---- Recent transactions (last 6) ----
function renderRecentTx() {
  const list = document.getElementById('recent-tx-list');
  if (!list) return;
  const recent = txs.slice(0, 6);
  if (!recent.length) { list.innerHTML = '<p class="text-muted text-center py-3 small">No transactions yet.</p>'; return; }

  list.innerHTML = recent.map(t => {
    const meta = catMeta(t.category);
    const sign = t.type === 'income' ? '+' : '−';
    return `
      <div class="tx-row">
        <div class="tx-icon" style="background:${meta.color}18">
          <i class="bi ${meta.icon}" style="color:${meta.color}"></i>
        </div>
        <div class="tx-info">
          <div class="tx-title">${t.title}</div>
          <div class="tx-meta">${t.category} · ${fmtDate(t.date)}</div>
        </div>
        <div class="tx-amount ${t.type}">${sign} ${fmt(t.amount, user.id)}</div>
      </div>`;
  }).join('');
}

// ---- Notifications ----
function renderNotifications() {
  const list = document.getElementById('notif-list');
  if (!list) return;
  const notes = [];
  if (budget.monthly > 0 && monthExp > budget.monthly)
    notes.push({ icon: 'bi-exclamation-triangle-fill', color: '#ef4444', msg: 'Monthly budget exceeded!' });
  if (txs.length === 0)
    notes.push({ icon: 'bi-info-circle-fill', color: '#6366f1', msg: 'Add your first transaction to get started.' });
  const hb = healthBadge(totalIncome, totalExpense);
  notes.push({ icon: 'bi-heart-pulse-fill', color: '#10b981', msg: `Financial health: ${hb.label}` });

  list.innerHTML = notes.map(n => `
    <div class="d-flex align-items-start gap-2 mb-2">
      <i class="bi ${n.icon} mt-1" style="color:${n.color}"></i>
      <span class="small">${n.msg}</span>
    </div>`).join('');
}

// ---- Charts ----
function initCharts() {
  const isDark  = settings.darkMode;
  const gridCol = isDark ? '#334155' : '#f1f5f9';
  const textCol = isDark ? '#94a3b8' : '#6b7280';

  Chart.defaults.font.family = 'Inter, system-ui, sans-serif';

  // 1. Income vs Expense (bar — last 6 months)
  const monthlyData = groupByMonth(txs);
  const months      = Object.keys(monthlyData).sort().slice(-6);
  const monthLabels = months.map(m => new Date(m + '-01').toLocaleDateString('en-US', { month: 'short', year: '2-digit' }));

  const barCtx = document.getElementById('chart-bar');
  if (barCtx) {
    new Chart(barCtx, {
      type: 'bar',
      data: {
        labels: monthLabels,
        datasets: [
          { label: 'Income',  data: months.map(m => monthlyData[m].income),  backgroundColor: '#10b981cc', borderRadius: 6 },
          { label: 'Expense', data: months.map(m => monthlyData[m].expense), backgroundColor: '#ef4444cc', borderRadius: 6 },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { color: textCol, font: { size: 12 } } } },
        scales: {
          x: { ticks: { color: textCol }, grid: { color: gridCol } },
          y: { ticks: { color: textCol }, grid: { color: gridCol } },
        },
      },
    });
  }

  // 2. Expense by category (doughnut)
  const catData   = groupByCategory(txs);
  const catLabels = Object.keys(catData);
  const catValues = catLabels.map(c => catData[c]);

  const dCtx = document.getElementById('chart-donut');
  if (dCtx) {
    new Chart(dCtx, {
      type: 'doughnut',
      data: {
        labels: catLabels,
        datasets: [{ data: catValues, backgroundColor: chartColors(catLabels), borderWidth: 0, hoverOffset: 8 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
          legend: { position: 'right', labels: { color: textCol, font: { size: 11 }, boxWidth: 14, padding: 12 } },
        },
      },
    });
  }
}

// ---- Run everything ----
renderStats();
renderRecentTx();
renderNotifications();
initCharts();
