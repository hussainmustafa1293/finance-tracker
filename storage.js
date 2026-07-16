/* ============================================================
   storage.js — Single source of truth for LocalStorage I/O
   All reads/writes go through here so the rest of the app
   never calls localStorage directly.
   ============================================================ */

// ---- Keys ---- (centralised so a typo only breaks one place)
const KEYS = {
  users:        'ft_users',
  session:      'ft_session',       // currently logged-in user id
  transactions: 'ft_transactions',  // keyed by userId
  budgets:      'ft_budgets',       // keyed by userId
  settings:     'ft_settings',      // keyed by userId
  profiles:     'ft_profiles',      // keyed by userId
};

// ---- Low-level helpers ----

/** Read & JSON-parse a key; return defaultValue on miss/error. */
function load(key, defaultValue = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw !== null ? JSON.parse(raw) : defaultValue;
  } catch { return defaultValue; }
}

/** JSON-stringify & store a value. */
function save(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// ---- Session ----

export function getSession()            { return load(KEYS.session); }
export function setSession(userId)      { save(KEYS.session, userId); }
export function clearSession()          { localStorage.removeItem(KEYS.session); }

// ---- Users ----

export function getUsers()              { return load(KEYS.users, []); }
export function saveUsers(users)        { save(KEYS.users, users); }

export function getUserById(id) {
  return getUsers().find(u => u.id === id) ?? null;
}

export function getCurrentUser() {
  const id = getSession();
  return id ? getUserById(id) : null;
}

// ---- Transactions (per-user array) ----

function txKey(userId)                  { return `${KEYS.transactions}_${userId}`; }

export function getTransactions(userId) { return load(txKey(userId), []); }

export function saveTransactions(userId, txs) { save(txKey(userId), txs); }

export function addTransaction(userId, tx) {
  const txs = getTransactions(userId);
  txs.unshift(tx);                      // newest first
  saveTransactions(userId, txs);
}

export function updateTransaction(userId, updated) {
  const txs = getTransactions(userId).map(t => t.id === updated.id ? updated : t);
  saveTransactions(userId, txs);
}

export function deleteTransaction(userId, id) {
  const txs = getTransactions(userId).filter(t => t.id !== id);
  saveTransactions(userId, txs);
}

// ---- Budget (per-user object: { monthly, categories:{} }) ----

function budgetKey(userId)              { return `${KEYS.budgets}_${userId}`; }

export function getBudget(userId) {
  return load(budgetKey(userId), { monthly: 0, categories: {} });
}

export function saveBudget(userId, budget) { save(budgetKey(userId), budget); }

// ---- Settings (per-user) ----

function settingsKey(userId)            { return `${KEYS.settings}_${userId}`; }

const DEFAULT_SETTINGS = {
  currency: 'PKR',
  currencySymbol: '₨',
  darkMode: false,
  notifications: true,
};

export function getSettings(userId) {
  return { ...DEFAULT_SETTINGS, ...load(settingsKey(userId), {}) };
}

export function saveSettings(userId, settings) { save(settingsKey(userId), settings); }

// ---- Profile (per-user) ----

function profileKey(userId)             { return `${KEYS.profiles}_${userId}`; }

export function getProfile(userId) {
  return load(profileKey(userId), {});
}

export function saveProfile(userId, profile) { save(profileKey(userId), profile); }
