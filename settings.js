/* ============================================================
   settings.js — Manages currency, dark mode,
   and the "reset all data" nuclear option.
   ============================================================ */

import { getSettings, saveSettings, clearSession, getTransactions, saveTransactions, getBudget, saveBudget, saveProfile } from './storage.js';
import { requireAuth, applyDarkMode, showToast } from './utils.js';

// ---- Boot ----
const user     = requireAuth('../');
let settings   = getSettings(user.id);
applyDarkMode(settings.darkMode);

// ---- Currency options ----
const CURRENCIES = [
  { code: 'PKR', symbol: '₨', label: 'Pakistani Rupee (PKR)' },
  { code: 'USD', symbol: '$', label: 'US Dollar (USD)'        },
  { code: 'EUR', symbol: '€', label: 'Euro (EUR)'             },
  { code: 'GBP', symbol: '£', label: 'British Pound (GBP)'    },
  { code: 'INR', symbol: '₹', label: 'Indian Rupee (INR)'     },
  { code: 'AED', symbol: 'د.إ', label: 'UAE Dirham (AED)'    },
  { code: 'SAR', symbol: '﷼', label: 'Saudi Riyal (SAR)'     },
];

// ---- Populate currency select ----
const currencySelect = document.getElementById('currency-select');
if (currencySelect) {
  currencySelect.innerHTML = CURRENCIES.map(c =>
    `<option value="${c.code}" data-symbol="${c.symbol}" ${settings.currency === c.code ? 'selected' : ''}>${c.label}</option>`
  ).join('');
}

// ---- Load current values into UI ----
function loadSettings() {
  const dmToggle = document.getElementById('dark-mode-toggle');
  if (dmToggle)    dmToggle.checked    = settings.darkMode;
}

// ---- Save on any change ----

document.getElementById('dark-mode-toggle')?.addEventListener('change', e => {
  settings.darkMode = e.target.checked;
  applyDarkMode(settings.darkMode);
  saveSettings(user.id, settings);
  showToast(settings.darkMode ? 'Dark mode enabled.' : 'Light mode enabled.', 'info');
});

document.getElementById('save-currency')?.addEventListener('click', () => {
  const opt = currencySelect.options[currencySelect.selectedIndex];
  settings.currency       = opt.value;
  settings.currencySymbol = opt.dataset.symbol;
  saveSettings(user.id, settings);
  showToast(`Currency set to ${opt.value}.`, 'success');
});

// ---- Reset all data ----
document.getElementById('reset-btn')?.addEventListener('click', () => {
  const modal = new bootstrap.Modal(document.getElementById('reset-modal'));
  modal.show();
});

document.getElementById('confirm-reset')?.addEventListener('click', () => {
  // Clear transactions, budgets, profile for this user only
  saveTransactions(user.id, []);
  saveBudget(user.id, { monthly: 0, categories: {} });
  saveProfile(user.id, {});
  saveSettings(user.id, { currency: 'PKR', currencySymbol: '₨', darkMode: false});
  bootstrap.Modal.getInstance(document.getElementById('reset-modal')).hide();
  showToast('All data has been reset.', 'warning');
  setTimeout(() => window.location.reload(), 1200);
});

// ---- Init ----
loadSettings();
