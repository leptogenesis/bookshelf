// src/services/webdavSync.js
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RNFS from 'react-native-fs';
import { Buffer } from 'buffer';
import { exportToJSON, importFromJSON, logSync } from '../db/database';

const SETTINGS_KEY = 'webdav_config';
const REMOTE_PATH  = '/bookshelf/library.json';
const LOCAL_CACHE  = `${RNFS.DocumentDirectoryPath}/library_cache.json`;

// ─── Config ───────────────────────────────────────────────────────────────────

export const saveWebDAVConfig = async (config) => {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(config));
};

export const loadWebDAVConfig = async () => {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const clearWebDAVConfig = async () => {
  await AsyncStorage.removeItem(SETTINGS_KEY);
};

// ─── HTTP helpers ─────────────────────────────────────────────────────────────
const btoa = (str) => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
  let output = '';
  for (let block = 0, charCode, i = 0, map = chars;
    str.charAt(i | 0) || (map = '=', i % 1);
    output += map.charAt(63 & block >> 8 - i % 1 * 8)) {
    charCode = str.charCodeAt(i += 3/4);
    block = block << 8 | charCode;
  }
  return output;
};

const makeClient = (config) => {
  const { url, username, password } = config;
  const base = url.endsWith('/') ? url.slice(0, -1) : url;
  const auth = btoa(`${username}:${password}`);
  return { base, auth };
};

const webdavRequest = async (method, path, config, data = null) => {
  const { base, auth } = makeClient(config);
  const headers = {
    Authorization: `Basic ${auth}`,
    'User-Agent': 'BookShelf/1.0',
    'Accept': '*/*',
  };

  if (method === 'PROPFIND') {
    headers['Content-Type'] = 'application/xml';
    headers['Depth'] = '0';
    data = '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/></d:prop></d:propfind>';
  } else if (method === 'PUT') {
    headers['Content-Type'] = 'application/octet-stream';
  } else {
    headers['Content-Type'] = 'application/json';
  }

  return axios({
    method,
    url: `${base}${path}`,
    headers,
    data,
    timeout: 15000,
    validateStatus: (s) => s < 500,
  });
};

export const testConnection = async (config) => {
  try {
    const { base, auth } = makeClient(config);
    const response = await axios({
      method: 'PROPFIND',
      url: base,
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/xml',
        'Depth': '0',
        'User-Agent': 'BookShelf/1.0',
      },
      data: '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/></d:prop></d:propfind>',
      timeout: 15000,
      validateStatus: (s) => s < 600,
    });

    if (response.status === 207) {
      return { ok: true, message: 'Connected successfully' };
    }
    if (response.status === 401) {
      return { ok: false, message: 'Authentication failed — check username/password' };
    }
    if (response.status === 404) {
      return { ok: false, message: 'Path not found — check URL format' };
    }
    if (response.status === 400) {
      return { ok: false, message: 'Bad request — check URL format. Try: https://server/remote.php/dav/files/USERNAME/' };
    }
    return { ok: false, message: `Server returned ${response.status}` };
  } catch (e) {
    return { ok: false, message: `Cannot reach server: ${e.message}` };
  }
};

/**
 * Ensure the /bookshelf/ collection exists on the server.
 */
const ensureCollection = async (config) => {
  try {
    // Check if directory exists first
    const check = await webdavRequest('PROPFIND', '/bookshelf/', config);
    if (check.status === 404) {
      // Create it
      const create = await webdavRequest('MKCOL', '/bookshelf/', config);
      console.log('MKCOL status:', create.status);
    }
  } catch (e) {
    console.warn('ensureCollection error:', e.message);
  }
};

/**
 * Download latest library from WebDAV.
 * Returns { ok, readOnly, message }
 * - readOnly=true when server unreachable but cache exists
 */
export const downloadLibrary = async () => {
  const config = await loadWebDAVConfig();
  if (!config) return { ok: false, readOnly: false, message: 'WebDAV not configured' };

  try {
    const response = await webdavRequest('GET', REMOTE_PATH, config);

    if (response.status === 200) {
      const json = typeof response.data === 'string'
        ? response.data
        : JSON.stringify(response.data);
      await importFromJSON(json);
      // Cache locally
      await RNFS.writeFile(LOCAL_CACHE, json, 'utf8');
      await logSync('download', 'ok');
      return { ok: true, readOnly: false, message: 'Library downloaded' };
    }

    if (response.status === 404) {
      // No remote file yet — start fresh but allow writes
      await logSync('download', 'not_found');
      return { ok: true, readOnly: false, message: 'No remote file yet — will create on upload' };
    }

    throw new Error(`HTTP ${response.status}`);
  } catch (e) {
    await logSync('download', 'error', e.message);
    // Fall back to local cache
    const cacheExists = await RNFS.exists(LOCAL_CACHE);
    if (cacheExists) {
      const json = await RNFS.readFile(LOCAL_CACHE, 'utf8');
      await importFromJSON(json);
      return {
        ok: true,
        readOnly: true,
        message: 'Server unreachable — loaded offline cache (read-only)',
      };
    }
    return { ok: false, readOnly: false, message: `Cannot reach server: ${e.message}` };
  }
};

/**
 * Upload local database to WebDAV.
 * Returns { ok, message }
 */
export const uploadLibrary = async () => {
  const config = await loadWebDAVConfig();
  if (!config) return { ok: false, message: 'WebDAV not configured' };

  try {
    const json = await exportToJSON();
    await ensureCollection(config);
const client = makeClient(config);
const response = await axios({
  method: 'PUT',
  url: `${client.base}${REMOTE_PATH}`,
  headers: {
    Authorization: `Basic ${client.auth}`,
    'Content-Type': 'application/octet-stream',
    'User-Agent': 'BookShelf/1.0',
  },
  data: json,
  timeout: 15000,
  validateStatus: (s) => s < 500,
});

    if (response.status === 200 || response.status === 201 || response.status === 204) {
      await RNFS.writeFile(LOCAL_CACHE, json, 'utf8');
      await logSync('upload', 'ok');
      return { ok: true, message: 'Library uploaded successfully' };
    }
    throw new Error(`HTTP ${response.status}`);
  } catch (e) {
    await logSync('upload', 'error', e.message);
    return { ok: false, message: `Upload failed: ${e.message}` };
  }
};
