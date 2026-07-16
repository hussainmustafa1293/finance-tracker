/* ============================================================
   auth.js — Handles signup, login, logout.
   Runs on login.html and signup.html.
   ============================================================ */

import { getUsers, saveUsers, setSession, getSession, clearSession, getSettings } from './storage.js';
import { uid, applyDarkMode, showToast, validateForm, resetForm } from './utils.js';

// ---- Bootstrap dark-mode preference on auth pages ----
// We don't have a userId yet, but we still respect the last saved dark-mode pref.
(function applyStoredDark() {
  // Try to load from the active session first, otherwise skip.
  const sid = getSession();
  if (sid) {
    const s = getSettings(sid);
    applyDarkMode(s.darkMode);
  }
})();

// ---- Redirect already-logged-in users away from auth pages ----
if (getSession()) {
  window.location.href = 'dashboard.html';
}

// ============================================================
// Signup
// ============================================================

const signupForm = document.getElementById('signup-form');
if (signupForm) {
  signupForm.addEventListener('submit', e => {
    e.preventDefault();
    if (!validateForm(signupForm)) return;

    const name     = document.getElementById('name').value.trim();
    const email    = document.getElementById('email').value.trim().toLowerCase();
    const password = document.getElementById('password').value;
    const confirm  = document.getElementById('confirm-password').value;

    // Extra check: passwords must match
    if (password !== confirm) {
      showToast('Passwords do not match.', 'danger');
      return;
    }

    const users = getUsers();

    // Prevent duplicate accounts
    if (users.some(u => u.email === email)) {
      showToast('An account with this email already exists.', 'danger');
      return;
    }

    // Create & persist the new user object
    const newUser = { id: uid(), name, email, password, createdAt: new Date().toISOString() };
    users.push(newUser);
    saveUsers(users);

    showToast('Account created! Redirecting…', 'success');
    setTimeout(() => {
      setSession(newUser.id);
      window.location.href = 'dashboard.html';
    }, 1000);
  });
}

// ============================================================
// Login
// ============================================================

const loginForm = document.getElementById('login-form');
if (loginForm) {
  loginForm.addEventListener('submit', e => {
    e.preventDefault();
    if (!validateForm(loginForm)) return;

    const email    = document.getElementById('email').value.trim().toLowerCase();
    const password = document.getElementById('password').value;
    const users    = getUsers();

    const user = users.find(u => u.email === email && u.password === password);
    if (!user) {
      showToast('Incorrect email or password.', 'danger');
      return;
    }

    setSession(user.id);
    showToast('Welcome back, ' + user.name + '!', 'success');
    setTimeout(() => { window.location.href = 'dashboard.html'; }, 800);
  });
}
