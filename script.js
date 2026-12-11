/* SecureGate is a browser-only demonstration, not production authentication. */
(() => {
  'use strict';
  const USERS_KEY = 'securegate_demo_users';
  const SESSION_KEY = 'securegate_demo_session';
  const REMEMBER_KEY = 'securegate_demo_remembered_session';
  const page = document.body.dataset.page;
  const $ = (selector) => document.querySelector(selector);

  document.querySelectorAll('[data-year]').forEach((element) => { element.textContent = new Date().getFullYear(); });

  function readUsers() {
    try {
      const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
      return Array.isArray(users) ? users : [];
    } catch { return []; }
  }

  function showMessage(element, message, type = 'error') {
    element.textContent = message;
    element.classList.toggle('success', type === 'success');
  }

  function clearInvalid(form) {
    form.querySelectorAll('[aria-invalid="true"]').forEach((field) => field.removeAttribute('aria-invalid'));
  }

  function validEmail(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value); }

  async function hashPassword(password) {
    if (!globalThis.crypto?.subtle) throw new Error('Secure hashing is unavailable in this browser context. Open this demo on localhost or HTTPS.');
    const bytes = new TextEncoder().encode(password);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  function setSession(user, remember) {
    const value = JSON.stringify({ email: user.email, name: user.name });
    sessionStorage.setItem(SESSION_KEY, value);
    if (remember) localStorage.setItem(REMEMBER_KEY, value);
    else localStorage.removeItem(REMEMBER_KEY);
  }

  function getSession() {
    for (const storage of [sessionStorage, localStorage]) {
      try {
        const raw = storage.getItem(storage === sessionStorage ? SESSION_KEY : REMEMBER_KEY);
        if (!raw) continue;
        const session = JSON.parse(raw);
        const user = readUsers().find((item) => item.email === session.email);
        if (user && user.name === session.name) return user;
      } catch { /* Ignore malformed demo session data. */ }
    }
    return null;
  }

  document.querySelectorAll('[data-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.toggle);
      const showing = input.type === 'password';
      input.type = showing ? 'text' : 'password';
      button.textContent = showing ? 'Hide' : 'Show';
      button.setAttribute('aria-label', showing ? 'Hide password' : 'Show password');
      button.setAttribute('aria-pressed', String(showing));
    });
  });

  if (page === 'register') {
    const form = $('#register-form');
    const message = $('#register-message');
    const password = $('#register-password');
    const strength = $('#password-strength');
    password.addEventListener('input', () => {
      const value = password.value;
      const checks = [value.length >= 8, /[a-z]/.test(value) && /[A-Z]/.test(value), /\d/.test(value), /[^A-Za-z0-9]/.test(value)];
      const score = value ? checks.filter(Boolean).length : 0;
      const labels = ['Use at least 8 characters', 'Weak password', 'Fair password', 'Good password', 'Strong password'];
      strength.querySelector('.strength-track span').style.width = `${score * 25}%`;
      strength.querySelector('.strength-track span').style.background = score < 2 ? '#e45b68' : score < 4 ? '#e4a33f' : '#38a879';
      strength.querySelector('.strength-label').textContent = labels[score];
    });
    form.addEventListener('submit', async (event) => {
      event.preventDefault(); clearInvalid(form); showMessage(message, '');
      const name = $('#register-name').value.trim();
      const email = $('#register-email').value.trim().toLowerCase();
      const pass = password.value;
      const confirm = $('#confirm-password').value;
      let error = '';
      if (!name) { $('#register-name').setAttribute('aria-invalid', 'true'); error = 'Please enter your full name.'; }
      else if (!validEmail(email)) { $('#register-email').setAttribute('aria-invalid', 'true'); error = 'Enter a valid email address.'; }
      else if (pass.length < 8) { password.setAttribute('aria-invalid', 'true'); error = 'Choose a password with at least 8 characters.'; }
      else if (!confirm) { $('#confirm-password').setAttribute('aria-invalid', 'true'); error = 'Please confirm your password.'; }
      else if (pass !== confirm) { $('#confirm-password').setAttribute('aria-invalid', 'true'); error = 'Those passwords do not match. Please try again.'; }
      if (error) { showMessage(message, error); return; }
      const users = readUsers();
      if (users.some((user) => user.email === email)) { $('#register-email').setAttribute('aria-invalid', 'true'); showMessage(message, 'An account with that email already exists. Try signing in.'); return; }
      try {
        const passwordHash = await hashPassword(pass);
        users.push({ name, email, passwordHash });
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
        showMessage(message, 'Account created. Taking you to sign in…', 'success');
        window.setTimeout(() => { window.location.href = 'index.html'; }, 700);
      } catch (error) { showMessage(message, error.message || 'Your account could not be saved in this browser.'); }
    });
  }

  if (page === 'login') {
    const form = $('#login-form');
    const message = $('#login-message');
    if (getSession()) window.location.replace('dashboard.html');
    form.addEventListener('submit', async (event) => {
      event.preventDefault(); clearInvalid(form); showMessage(message, '');
      const emailInput = $('#login-email');
      const passwordInput = $('#login-password');
      const email = emailInput.value.trim().toLowerCase();
      const password = passwordInput.value;
      if (!validEmail(email)) { emailInput.setAttribute('aria-invalid', 'true'); showMessage(message, 'Enter a valid email address.'); return; }
      if (!password) { passwordInput.setAttribute('aria-invalid', 'true'); showMessage(message, 'Please enter your password.'); return; }
      try {
        const passwordHash = await hashPassword(password);
        const user = readUsers().find((item) => item.email === email && item.passwordHash === passwordHash);
        if (!user) { showMessage(message, 'That email and password don’t match. Check your details and try again.'); return; }
        setSession(user, $('#remember-me').checked);
        window.location.href = 'dashboard.html';
      } catch (error) { showMessage(message, error.message || 'Sign in could not be completed.'); }
    });
  }

  if (page === 'dashboard') {
    const user = getSession();
    if (!user) { window.location.replace('index.html'); return; }
    $('#welcome-name').textContent = user.name.split(/\s+/)[0];
    $('#account-email').textContent = user.email;
    $('#logout-button').addEventListener('click', () => {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(REMEMBER_KEY);
      window.location.replace('index.html');
    });
  }
})();
