/* ============================================================
   transactions.js — Full CRUD for transactions.
   One modal handles both Add and Edit (populated differently).
   ============================================================ */

import { getTransactions, addTransaction, updateTransaction, deleteTransaction, getSettings } from './storage.js';
import { requireAuth, applyDarkMode, fmt, fmtDate, uid, today, catMeta, CATEGORIES, populateCategorySelect, showToast, validateForm, resetForm } from './utils.js';

// ---- Boot ----
const user     = requireAuth('../');
const settings = getSettings(user.id);
applyDarkMode(settings.darkMode);

// ---- State ----
let editingId = null; // null = adding new, string = editing existing

// ---- DOM refs ----
const tbody       = document.getElementById('tx-tbody');
const searchInput = document.getElementById('search-input');
const filterCat   = document.getElementById('filter-cat');
const filterMonth = document.getElementById('filter-month');
const filterType  = document.getElementById('filter-type');
const sortSelect  = document.getElementById('sort-select');
const txForm      = document.getElementById('tx-form');
const modalTitle  = document.getElementById('modal-title');
const txModal     = new bootstrap.Modal(document.getElementById('tx-modal'));

// Category select updates when type changes
const typeSelect  = document.getElementById('tx-type');
const catSelect   = document.getElementById('tx-category');

typeSelect.addEventListener('change', () => populateCategorySelect(catSelect, typeSelect.value));

// ---- Render helpers ----

function renderRows(list) {
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">No transactions found.</td></tr>`;
    return;
  }
  tbody.innerHTML = list.map(t => {
    const meta = catMeta(t.category);
    const sign = t.type === 'income' ? '+' : '−';
    const amtCls = t.type === 'income' ? 'text-income' : 'text-expense';
    return `
      <tr>
        <td>
          <div class="d-flex align-items-center gap-2">
            <div class="tx-icon" style="width:32px;height:32px;border-radius:8px;background:${meta.color}18;display:flex;align-items:center;justify-content:center">
              <i class="bi ${meta.icon}" style="color:${meta.color};font-size:0.9rem"></i>
            </div>
            <div>
              <div class="fw-600 small">${t.title}</div>
              <div class="text-muted" style="font-size:0.72rem">${t.description || '—'}</div>
            </div>
          </div>
        </td>
        <td><span class="category-badge" style="background:${meta.color}18;color:${meta.color}">${t.category}</span></td>
        <td class="${amtCls} fw-600">${sign} ${fmt(t.amount, user.id)}</td>
        <td>${fmtDate(t.date)}</td>
        <td>${t.paymentMethod || '—'}</td>
        <td><span class="badge ${t.type === 'income' ? 'bg-success' : 'bg-danger'} bg-opacity-10 ${t.type === 'income' ? 'text-success' : 'text-danger'}">${t.type.charAt(0).toUpperCase() + t.type.slice(1)}</span></td>
        <td>
          <button class="btn btn-sm btn-outline-secondary me-1" onclick="openEdit('${t.id}')" aria-label="Edit">
            <i class="bi bi-pencil-fill"></i>
          </button>
          <button class="btn btn-sm btn-outline-danger" onclick="confirmDelete('${t.id}')" aria-label="Delete">
            <i class="bi bi-trash-fill"></i>
          </button>
        </td>
      </tr>`;
  }).join('');
}

// ---- Filter + Sort pipeline ----

function getFiltered() {
  let list = getTransactions(user.id);

  const q  = searchInput.value.trim().toLowerCase();
  const cat = filterCat.value;
  const mon = filterMonth.value;
  const typ = filterType.value;
  const srt = sortSelect.value;

  if (q)   list = list.filter(t => t.title.toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q));
  if (cat) list = list.filter(t => t.category === cat);
  if (mon) list = list.filter(t => t.date.startsWith(mon));
  if (typ) list = list.filter(t => t.type === typ);

  const sorters = {
    newest:  (a, b) => new Date(b.date) - new Date(a.date),
    oldest:  (a, b) => new Date(a.date) - new Date(b.date),
    highest: (a, b) => b.amount - a.amount,
    lowest:  (a, b) => a.amount - b.amount,
  };
  list.sort(sorters[srt] ?? sorters.newest);
  return list;
}

function refresh() { renderRows(getFiltered()); }

// Wire filters to refresh
[searchInput, filterCat, filterMonth, filterType, sortSelect].forEach(el => el.addEventListener('input', refresh));

// ---- Modal: open for Add ----
window.openAdd = function () {
  editingId = null;
  resetForm(txForm);
  modalTitle.textContent = 'Add Transaction';
  document.getElementById('tx-date').value = today();
  populateCategorySelect(catSelect, typeSelect.value || 'expense');
  txModal.show();
};

// ---- Modal: open for Edit ----
window.openEdit = function (id) {
  const t = getTransactions(user.id).find(t => t.id === id);
  if (!t) return;
  editingId = id;
  modalTitle.textContent = 'Edit Transaction';
  resetForm(txForm);

  // Populate all fields
  document.getElementById('tx-title').value         = t.title;
  document.getElementById('tx-description').value   = t.description || '';
  document.getElementById('tx-amount').value        = t.amount;
  document.getElementById('tx-date').value          = t.date;
  document.getElementById('tx-type').value          = t.type;
  document.getElementById('tx-payment').value       = t.paymentMethod || '';
  document.getElementById('tx-notes').value         = t.notes || '';

  populateCategorySelect(catSelect, t.type);
  catSelect.value = t.category;

  txModal.show();
};

// ---- Form submit (Add or Edit) ----
txForm.addEventListener('submit', e => {
  e.preventDefault();
  if (!validateForm(txForm)) return;

  const tx = {
    id:            editingId ?? uid(),
    title:         document.getElementById('tx-title').value.trim(),
    description:   document.getElementById('tx-description').value.trim(),
    amount:        parseFloat(document.getElementById('tx-amount').value),
    date:          document.getElementById('tx-date').value,
    type:          document.getElementById('tx-type').value,
    category:      catSelect.value,
    paymentMethod: document.getElementById('tx-payment').value,
    notes:         document.getElementById('tx-notes').value.trim(),
  };

  if (editingId) {
    updateTransaction(user.id, tx);
    showToast('Transaction updated.', 'success');
  } else {
    addTransaction(user.id, tx);
    showToast('Transaction added.', 'success');
  }

  txModal.hide();
  refresh();
});

// ---- Delete with confirmation ----
window.confirmDelete = function (id) {
  if (!confirm('Delete this transaction? This cannot be undone.')) return;
  deleteTransaction(user.id, id);
  showToast('Transaction deleted.', 'danger');
  refresh();
};

// ---- Populate category filter with all categories ----
function buildCategoryFilter() {
  const all = [...CATEGORIES.income, ...CATEGORIES.expense];
  filterCat.innerHTML = '<option value="">All Categories</option>' +
    all.map(c => `<option value="${c}">${c}</option>`).join('');
}

// ---- Init ----
buildCategoryFilter();
populateCategorySelect(catSelect, 'expense');
refresh();
