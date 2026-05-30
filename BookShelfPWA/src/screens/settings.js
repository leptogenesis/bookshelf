// src/screens/settings.js
import {
  saveWebDAVConfig, loadWebDAVConfig, clearWebDAVConfig,
  testConnection, downloadLibrary, uploadLibrary
} from '../services/webdavSync.js';
import { showNotification, state } from '../main.js';
import { esc } from './library.js';

export const renderSettings = (container) => {
  const cfg = loadWebDAVConfig();
  const googleKey = localStorage.getItem('bookshelf_google_key') || '';
  const isbndbKey = localStorage.getItem('bookshelf_isbndb_key') || '';
  const mode = cfg ? 'webdav' : 'local';

  container.innerHTML = `
    <div class="screen settings-screen">
      <header class="screen-header">
        <h1 class="screen-title">Settings</h1>
      </header>
      <div class="settings-content">

        <div class="settings-section-label">Storage</div>
        <div class="card">
          <div class="toggle-row">
            <span>Local only</span>
            <label class="toggle"><input type="radio" name="mode" value="local" ${mode==='local'?'checked':''}><span class="toggle-track"></span></label>
          </div>
          <div class="divider"></div>
          <div class="toggle-row">
            <span>WebDAV sync</span>
            <label class="toggle"><input type="radio" name="mode" value="webdav" ${mode==='webdav'?'checked':''}><span class="toggle-track"></span></label>
          </div>
        </div>

        <div class="settings-section-label">WebDAV configuration</div>
        <div class="card">
          <div class="field-group">
            <label class="field-label">Server URL</label>
            <input class="field-input" id="dav-url" value="${esc(cfg?.url||'')}" placeholder="https://cloud.example.com/remote.php/dav/files/user/" autocapitalize="none"/>
          </div>
          <div class="field-group">
            <label class="field-label">Username</label>
            <input class="field-input" id="dav-user" value="${esc(cfg?.username||'')}" autocapitalize="none"/>
          </div>
          <div class="field-group">
            <label class="field-label">Password</label>
            <input class="field-input" type="password" id="dav-pass" value="${esc(cfg?.password||'')}"/>
          </div>
          <div class="btn-row">
            <button class="btn btn--secondary" id="test-btn">Test connection</button>
            <button class="btn btn--primary"   id="save-dav-btn">Save</button>
          </div>
          <div id="test-result" style="margin-top:8px;font-size:13px"></div>
        </div>

        <div class="settings-section-label">Sync</div>
        <div class="card">
          <div class="detail-row">
            <span class="detail-row__label">Mode</span>
            <span class="detail-row__value">${state.readOnly ? '⚠️ Read-only (offline)' : cfg ? 'WebDAV' : 'Local'}</span>
          </div>
          <div class="btn-row" style="margin-top:12px">
            <button class="btn btn--secondary" id="download-btn">⬇ Download</button>
            <button class="btn btn--primary"   id="upload-btn" ${state.readOnly?'disabled':''}>⬆ Upload</button>
          </div>
        </div>

        <div class="settings-section-label">API keys</div>
        <div class="card">
          <div class="field-group">
            <label class="field-label">Google Books API key</label>
            <input class="field-input" id="google-key" value="${esc(googleKey)}" placeholder="AIza…" autocapitalize="none"/>
            <div class="field-hint">Free key from console.cloud.google.com — 1000 requests/day</div>
          </div>
          <button class="btn btn--secondary" id="save-google-btn">Save Google key</button>
          <div style="height:16px"></div>
          <div class="field-group">
            <label class="field-label">ISBNdb API key (optional)</label>
            <input class="field-input" id="isbndb-key" value="${esc(isbndbKey)}" placeholder="Enter key…" autocapitalize="none"/>
          </div>
          <button class="btn btn--secondary" id="save-isbndb-btn">Save ISBNdb key</button>
        </div>

        ${cfg ? `
          <div class="settings-section-label">Danger zone</div>
          <button class="btn btn--danger" id="clear-dav-btn">Remove WebDAV configuration</button>
        ` : ''}

        <div style="height:32px"></div>
      </div>
    </div>
  `;

  // Mode toggle
  document.querySelectorAll('input[name="mode"]').forEach(r => {
    r.addEventListener('change', () => {
      if (r.value === 'local') { clearWebDAVConfig(); showNotification('Switched to local storage', 'info'); renderSettings(container); }
    });
  });

  // WebDAV
  document.getElementById('test-btn').addEventListener('click', async () => {
    const config = getDAVConfig();
    if (!config.url) { alert('Enter a server URL'); return; }
    document.getElementById('test-result').textContent = 'Testing…';
    const result = await testConnection(config);
    document.getElementById('test-result').textContent = (result.ok ? '✅ ' : '❌ ') + result.message;
  });

  document.getElementById('save-dav-btn').addEventListener('click', () => {
    const config = getDAVConfig();
    if (!config.url) { alert('Enter a server URL'); return; }
    saveWebDAVConfig(config);
    showNotification('WebDAV configuration saved', 'success');
    renderSettings(container);
  });

  document.getElementById('download-btn').addEventListener('click', async () => {
    showNotification('Downloading…', 'info');
    const result = await downloadLibrary();
    state.readOnly = result.readOnly || false;
    showNotification(result.message, result.ok ? 'success' : 'error', 4000);
    renderSettings(container);
  });

  document.getElementById('upload-btn').addEventListener('click', async () => {
    showNotification('Uploading…', 'info');
    const result = await uploadLibrary();
    showNotification(result.message, result.ok ? 'success' : 'error', 4000);
  });

  document.getElementById('save-google-btn').addEventListener('click', () => {
    localStorage.setItem('bookshelf_google_key', document.getElementById('google-key').value.trim());
    showNotification('Google Books key saved', 'success');
  });

  document.getElementById('save-isbndb-btn').addEventListener('click', () => {
    localStorage.setItem('bookshelf_isbndb_key', document.getElementById('isbndb-key').value.trim());
    showNotification('ISBNdb key saved', 'success');
  });

  document.getElementById('clear-dav-btn')?.addEventListener('click', () => {
    if (!confirm('Remove WebDAV configuration?')) return;
    clearWebDAVConfig();
    showNotification('WebDAV configuration removed', 'info');
    renderSettings(container);
  });
};

const getDAVConfig = () => ({
  url:      document.getElementById('dav-url')?.value.trim()  || '',
  username: document.getElementById('dav-user')?.value.trim() || '',
  password: document.getElementById('dav-pass')?.value        || '',
});
