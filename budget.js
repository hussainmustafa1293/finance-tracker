/* ============================================================
   budget.js — Monthly budget management.
   Shows overall budget health + per-category breakdowns.
   ============================================================ */

import { getBudget, saveBudget, getTransactions, getSettings } from './storage.js';
import { requireAuth, applyDarkMode, fmt, sumByType, groupByCategory, catMeta, showToast, validateForm, resetForm, CATEGORIES } from './utils.js';

// ---- Boot ----
const user     = requireAuth('../');
const settings = getSettings(user.id);
applyDarkMode(settings.darkMode);

// ---- State ----
let budget = getBudget(user.id);

const thisMonth = new Date().toISOString().slice(0, 7);
const monthTxs  = getTransactions(user.id).filter(t => t.date.startsWith(thisMonth));
const monthExp  = sumByType(monthTxs, 'expense');

// ---- Render overall budget summary ----
function renderSummary() {
  const f       = v => fmt(v, user.id);
  const used    = monthExp;
  const total   = budget.monthly;
  const pct     = total > 0 ? Math.min((used / total) * 100, 100) : 0;
  const over    = used > total && total > 0;
  const barCls  = pct >= 100 ? 'bg-danger' : pct >= 80 ? 'bg-warning' : 'bg-success';

  document.getElementById('bud-total').textContent    = f(total);
  document.getElementById('bud-used').textContent     = f(used);
  document.getElementById('bud-remaining').textContent = f(Math.max(0, total - used));
  document.getElementById('bud-pct').textContent      = `${pct.toFixed(1)}%`;

  const bar = document.getElementById('bud-bar');
  bar.style.width   = pct + '%';
  bar.className     = `progress-bar ${barCls}`;
  bar.setAttribute('aria-valuenow', pct);

  const alertEl = document.getElementById('bud-alert');
  if (over) {
    alertEl.className  = 'alert alert-danger py-2 small mt-2';
    alertEl.textContent = `🚨 Over budget by ${f(used - total)} this month!`;
  } else if (pct >= 80) {
    alertEl.className  = 'alert alert-warning py-2 small mt-2';
    alertEl.textContent = `⚠️  You've used ${pct.toFixed(1)}% of your budget — approaching the limit.`;
  } else {
    alertEl.className = 'd-none';
  }
}

// ---- Render per-category breakdown ----
function renderCategories() {
  const catTotals = groupByCategory(monthTxs);
  const container = document.getElementById('cat-breakdown');
  if (!container) return;

  const catBudgets = budget.categories || {};

  container.innerHTML = CATEGORIES.expense.map(cat => {
    const spent    = catTotals[cat] || 0;
    const catBud   = catBudgets[cat] || 0;
    const pct      = catBud > 0 ? Math.min((spent / catBud) * 100, 100) : 0;
    const barCls   = pct >= 100 ? 'bg-danger' : pct >= 80 ? 'bg-warning' : 'bg-success';
    const meta     = catMeta(cat);

    return `
      <div class="mb-3">
        <div class="d-flex align-items-center justify-content-between mb-1">
          <div class="d-flex align-items-center gap-2">
            <div style="width:28px;height:28px;border-radius:7px;background:${meta.color}18;display:flex;align-items:center;justify-content:center">
              <i class="bi ${meta.icon}" style="color:${meta.color};font-size:0.8rem"></i>
            </div>
            <span class="small fw-600">${cat}</span>
          </div>
          <span class="small text-muted">${fmt(spent, user.id)} ${catBud > 0 ? '/ ' + fmt(catBud, user.id) : ''}</span>
        </div>
        <div class="progress" style="height:6px;border-radius:3px">
          <div class="progress-bar ${barCls}" style="width:${pct}%" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"></div>
        </div>
        ${catBud > 0 && spent > catBud ? '<div class="text-danger mt-1" style="font-size:0.7rem">Over category budget</div>' : ''}
      </div>`;
  }).join('');
}

// ---- Monthly budget form ----
const monthlyForm = document.getElementById('monthly-budget-form');
if (monthlyForm) {
  document.getElementById('monthly-amount').value = budget.monthly || '';

  monthlyForm.addEventListener('submit', e => {
    e.preventDefault();
    if (!validateForm(monthlyForm)) return;
    budget.monthly = parseFloat(document.getElementById('monthly-amount').value);
    saveBudget(user.id, budget);
    showToast('Monthly budget saved!', 'success');
    renderSummary();
  });
}

// ---- Category budget form ----
const catForm = document.getElementById('cat-budget-form');
if (catForm) {
  // Dynamically build inputs for each expense category
  const grid = document.getElementById('cat-budget-grid');
  if (grid) {
    grid.innerHTML = CATEGORIES.expense.map(cat => {
      const meta = catMeta(cat);
      return `
        <div class="col-md-6">
          <label class="form-label small fw-600 d-flex align-items-center gap-1">
            <i class="bi ${meta.icon}" style="color:${meta.color}"></i> ${cat}
          </label>
          <input type="number" class="form-control form-control-sm" id="catbud-${cat}"
            min="0" step="0.01" placeholder="0.00" value="${budget.categories?.[cat] || ''}">
        </div>`;
    }).join('');
  }

  catForm.addEventListener('submit', e => {
    e.preventDefault();
    budget.categories = {};
    CATEGORIES.expense.forEach(cat => {
      const val = parseFloat(document.getElementById(`catbud-${cat}`)?.value || 0);
      if (val > 0) budget.categories[cat] = val;
    });
    saveBudget(user.id, budget);
    showToast('Category budgets saved!', 'success');
    renderCategories();
  });
}

// ---- Init ----
renderSummary();
renderCategories();
