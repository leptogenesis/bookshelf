// src/main.js
import { getDB } from './db/database.js';
import { downloadLibrary, loadWebDAVConfig } from './services/webdavSync.js';
import { renderLibrary } from './screens/library.js';
import { renderScan }    from './screens/scan.js';
import { renderSettings } from './screens/settings.js';
import './styles.css';

// ─── State ────────────────────────────────────────────────────────────────────
export const state = {
  tab: 'library',
  readOnly: false,
  notification: null,
};

// ─── Notification ─────────────────────────────────────────────────────────────
export const showNotification = (message, type = 'info', duration = 3000) => {
  const el = document.getElementById('notification');
  if (!el) return;
  el.textContent = message;
  el.className = `notification notification--${type} notification--show`;
  clearTimeout(window._notifTimer);
  window._notifTimer = setTimeout(() => el.classList.remove('notification--show'), duration);
};

// ─── Router ───────────────────────────────────────────────────────────────────
export const navigate = (tab) => {
  state.tab = tab;
  render();
};

const render = () => {
  const app = document.getElementById('app');
  const tabs = ['library','scan','settings'];

  app.innerHTML = `
    <div class="app-shell">
      <div class="screen-area" id="screen-area"></div>
      <nav class="bottom-nav">
        ${tabs.map(t => `
          <button class="nav-btn ${state.tab===t?'nav-btn--active':''}" data-tab="${t}">
            <span class="nav-icon">${t==='library'?'📚':t==='scan'?'⊙':'⚙'}</span>
            <span class="nav-label">${t.charAt(0).toUpperCase()+t.slice(1)}</span>
          </button>
        `).join('')}
      </nav>
      <div id="notification" class="notification"></div>
    </div>
  `;

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.tab));
  });

  const screen = document.getElementById('screen-area');
  if (state.tab === 'library')  renderLibrary(screen);
  if (state.tab === 'scan')     renderScan(screen);
  if (state.tab === 'settings') renderSettings(screen);
};

// ─── Init ─────────────────────────────────────────────────────────────────────
const init = async () => {
  // Show splash
  document.getElementById('app').innerHTML = `
    <div class="splash">
      <div class="splash__icon">📚</div>
      <div class="splash__title">BookShelf</div>
      <div class="splash__sub">Loading your library…</div>
    </div>
  `;

  await getDB();

  // Auto-sync WebDAV on launch
  const cfg = loadWebDAVConfig();
  if (cfg) {
    const result = await downloadLibrary();
    state.readOnly = result.readOnly || false;
  }

  render();
};

init();
