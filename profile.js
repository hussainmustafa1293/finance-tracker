/* ============================================================
   profile.js — Display & edit user profile, change password.
   ============================================================ */

import { getCurrentUser, getUsers, saveUsers, getProfile, saveProfile, getSettings } from './storage.js';
import { requireAuth, applyDarkMode, showToast, validateForm, resetForm } from './utils.js';

// ---- Boot ----
const user     = requireAuth('../');
const settings = getSettings(user.id);
applyDarkMode(settings.darkMode);

let profile = getProfile(user.id);

// ---- Render avatar (initials) ----
function renderAvatar() {
  const name    = profile.displayName || user.name;
  const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  document.querySelectorAll('.user-avatar-initials').forEach(el => el.textContent = initials);
}

// ---- Populate profile view ----
function renderProfile() {
  const name  = profile.displayName || user.name;
  const email = profile.email || user.email;
  const phone = profile.phone || '';
  const loc   = profile.location || '';
  const since = new Date(user.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  document.getElementById('prof-name').textContent     = name;
  document.getElementById('prof-email').textContent    = email;
  document.getElementById('prof-name-detail').textContent  = name;
  document.getElementById('prof-email-detail').textContent = email;
  document.getElementById('prof-phone').textContent    = phone || '—';
  document.getElementById('prof-location').textContent = loc || '—';
  document.getElementById('prof-since').textContent    = since;
  renderAvatar();
}

// ---- Edit profile form ----
const editForm = document.getElementById('edit-profile-form');
if (editForm) {
  // Pre-fill the edit form with current values
  document.getElementById('edit-name').value     = profile.displayName || user.name;
  document.getElementById('edit-email').value    = profile.email || user.email;
  document.getElementById('edit-phone').value    = profile.phone || '';
  document.getElementById('edit-location').value = profile.location || '';

  editForm.addEventListener('submit', e => {
    e.preventDefault();
    if (!validateForm(editForm)) return;

    profile = {
      ...profile,
      displayName: document.getElementById('edit-name').value.trim(),
      email:       document.getElementById('edit-email').value.trim(),
      phone:       document.getElementById('edit-phone').value.trim(),
      location:    document.getElementById('edit-location').value.trim(),
    };

    saveProfile(user.id, profile);
    renderProfile();
    showToast('Profile updated successfully!', 'success');
    bootstrap.Modal.getInstance(document.getElementById('edit-modal'))?.hide();
  });
}

// ---- Change password form ----
const pwForm = document.getElementById('change-pw-form');
if (pwForm) {
  pwForm.addEventListener('submit', e => {
    e.preventDefault();
    if (!validateForm(pwForm)) return;

    const current = document.getElementById('current-pw').value;
    const next    = document.getElementById('new-pw').value;
    const confirm = document.getElementById('confirm-pw').value;

    if (user.password !== current) {
      showToast('Current password is incorrect.', 'danger');
      return;
    }
    if (next !== confirm) {
      showToast('New passwords do not match.', 'danger');
      return;
    }
    if (next.length < 6) {
      showToast('Password must be at least 6 characters.', 'warning');
      return;
    }

    // Update password in users array
    const users   = getUsers();
    const updated = users.map(u => u.id === user.id ? { ...u, password: next } : u);
    saveUsers(updated);

    showToast('Password changed successfully!', 'success');
    resetForm(pwForm);
    bootstrap.Modal.getInstance(document.getElementById('pw-modal'))?.hide();
  });
}

// ---- Init ----
renderProfile();
