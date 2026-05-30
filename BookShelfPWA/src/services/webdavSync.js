// src/services/webdavSync.js
import axios from 'axios';
import { exportToJSON, importFromJSON } from '../db/database.js';

const SETTINGS_KEY = 'bookshelf_webdav_config';
const REMOTE_PATH  = '/bookshelf/library.json';
const CACHE_KEY    = 'bookshelf_library_cache';

export const saveWebDAVConfig = (config) => {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(config));
};

export const loadWebDAVConfig = () => {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
};

export const clearWebDAVConfig = () => localStorage.removeItem(SETTINGS_KEY);

const btoa64 = (str) => btoa(unescape(encodeURIComponent(str)));

const makeHeaders = (config, extra = {}) => ({
  Authorization: `Basic ${btoa64(`${config.username}:${config.password}`)}`,
  'User-Agent': 'BookShelf-PWA/1.0',
  ...extra,
});

const webdavRequest = async (method, path, config, data = null, extraHeaders = {}) => {
  const base = config.url.endsWith('/') ? config.url.slice(0,-1) : config.url;
  const headers = makeHeaders(config, extraHeaders);
  if (method === 'PROPFIND') {
    headers['Content-Type'] = 'application/xml';
    headers['Depth'] = '0';
    data = '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/></d:prop></d:propfind>';
  }
  return axios({ method, url: `${base}${path}`, headers, data, timeout: 15000, validateStatus: s => s < 500 });
};

export const testConnection = async (config) => {
  try {
    const base = config.url.endsWith('/') ? config.url.slice(0,-1) : config.url;
    const res = await axios({
      method: 'PROPFIND',
      url: base,
      headers: { ...makeHeaders(config), 'Content-Type': 'application/xml', Depth: '0' },
      data: '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/></d:prop></d:propfind>',
      timeout: 15000,
      validateStatus: s => s < 600,
    });
    if (res.status === 207) return { ok: true, message: 'Connected successfully' };
    if (res.status === 401) return { ok: false, message: 'Authentication failed — check username/password' };
    if (res.status === 404) return { ok: false, message: 'Path not found — check URL' };
    if (res.status === 400) return { ok: false, message: 'Bad request — try https://server/remote.php/dav/files/USERNAME/' };
    return { ok: false, message: `Server returned ${res.status}` };
  } catch (e) {
    return { ok: false, message: `Cannot reach server: ${e.message}` };
  }
};

export const downloadLibrary = async () => {
  const config = loadWebDAVConfig();
  if (!config) return { ok: false, readOnly: false, message: 'WebDAV not configured' };
  try {
    const res = await webdavRequest('GET', REMOTE_PATH, config);
    if (res.status === 200) {
      const json = typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
      const count = await importFromJSON(json);
      localStorage.setItem(CACHE_KEY, json);
      return { ok: true, readOnly: false, message: `Downloaded ${count} books` };
    }
    if (res.status === 404) return { ok: true, readOnly: false, message: 'No remote file yet — will create on first upload' };
    throw new Error(`HTTP ${res.status}`);
  } catch (e) {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      await importFromJSON(cached);
      return { ok: true, readOnly: true, message: 'Server unreachable — loaded offline cache (read-only)' };
    }
    return { ok: false, readOnly: false, message: `Cannot reach server: ${e.message}` };
  }
};

export const uploadLibrary = async () => {
  const config = loadWebDAVConfig();
  if (!config) return { ok: false, message: 'WebDAV not configured' };
  try {
    const json = await exportToJSON();
    // Ensure /bookshelf/ collection exists
    try { await webdavRequest('MKCOL', '/bookshelf/', config); } catch {}
    const base = config.url.endsWith('/') ? config.url.slice(0,-1) : config.url;
    const res = await axios({
      method: 'PUT',
      url: `${base}${REMOTE_PATH}`,
      headers: { ...makeHeaders(config), 'Content-Type': 'application/octet-stream' },
      data: json, timeout: 15000, validateStatus: s => s < 500,
    });
    if ([200,201,204].includes(res.status)) {
      localStorage.setItem(CACHE_KEY, json);
      return { ok: true, message: 'Library uploaded successfully' };
    }
    throw new Error(`HTTP ${res.status}`);
  } catch (e) {
    return { ok: false, message: `Upload failed: ${e.message}` };
  }
};
