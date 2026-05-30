// src/screens/scan.js
import { findByBarcode, insertBook } from '../db/database.js';
import { lookupBook } from '../services/bookLookup.js';
import { uploadLibrary, loadWebDAVConfig } from '../services/webdavSync.js';
import { showNotification, navigate, state } from '../main.js';
import { esc } from './library.js';

let stream = null;
let scanning = false;
let barcodeDetector = null;
let animFrame = null;

export const renderScan = (container) => {
  container.innerHTML = `
    <div class="screen scan-screen">
      <div class="scan-tabs">
        <button class="scan-tab scan-tab--active" id="tab-scan">📷 Scan</button>
        <button class="scan-tab" id="tab-manual">⌨ Manual</button>
      </div>
      <div id="scan-panel">
        <div class="camera-area" id="camera-area">
          <video id="scan-video" autoplay playsinline muted></video>
          <div class="scan-frame">
            <div class="scan-corner scan-corner--tl"></div>
            <div class="scan-corner scan-corner--tr"></div>
            <div class="scan-corner scan-corner--bl"></div>
            <div class="scan-corner scan-corner--br"></div>
            <div class="scan-line" id="scan-line"></div>
          </div>
          <p class="scan-hint" id="scan-hint">Starting camera…</p>
        </div>
      </div>
      <div id="manual-panel" style="display:none" class="manual-panel">
        <div class="card">
          <h3 class="card-title">Search for a book</h3>
          <div class="field-group">
            <label class="field-label">ISBN / Barcode</label>
            <input class="field-input" id="m-isbn" placeholder="978-…" inputmode="numeric"/>
          </div>
          <div class="divider-text">— or —</div>
          <div class="field-group">
            <label class="field-label">Title</label>
            <input class="field-input" id="m-title" placeholder="Book title"/>
          </div>
          <div class="field-group">
            <label class="field-label">Author</label>
            <input class="field-input" id="m-author" placeholder="Author name"/>
          </div>
          <button class="btn btn--primary" id="manual-search-btn">Search &amp; Add</button>
          <button class="btn btn--secondary" id="manual-add-btn" style="margin-top:8px">Add without searching</button>
        </div>
        ${state.readOnly ? `<div class="warning-card">⚠️ Offline read-only mode. New books cannot be added.</div>` : ''}
      </div>

      <!-- Searching overlay -->
      <div id="searching-overlay" class="searching-overlay" style="display:none">
        <div class="searching-spinner"></div>
        <div class="searching-text">Searching…</div>
      </div>

      <!-- Results modal -->
      <div id="results-modal" class="modal-overlay" style="display:none">
        <div class="modal-sheet">
          <div class="modal-title">Choose an edition</div>
          <div class="modal-sub">Select the correct edition to add</div>
          <div class="results-list" id="results-list"></div>
          <button class="btn btn--secondary" id="results-cancel">Cancel</button>
        </div>
      </div>

      <!-- Add modal -->
      <div id="add-modal" class="modal-overlay" style="display:none">
        <div class="modal-sheet">
          <div class="modal-title" id="add-title"></div>
          <div class="modal-sub" id="add-author"></div>
          <div id="add-form-fields"></div>
          <button class="btn btn--primary" id="add-confirm-btn">Add to library</button>
          <button class="btn btn--secondary" id="add-cancel-btn" style="margin-top:8px">Cancel</button>
        </div>
      </div>
    </div>
  `;

  setupTabs(container);
  startCamera(container);
};

const setupTabs = (container) => {
  document.getElementById('tab-scan').addEventListener('click', () => {
    document.getElementById('tab-scan').classList.add('scan-tab--active');
    document.getElementById('tab-manual').classList.remove('scan-tab--active');
    document.getElementById('scan-panel').style.display = '';
    document.getElementById('manual-panel').style.display = 'none';
    if (!stream) startCamera(container);
  });
  document.getElementById('tab-manual').addEventListener('click', () => {
    document.getElementById('tab-manual').classList.add('scan-tab--active');
    document.getElementById('tab-scan').classList.remove('scan-tab--active');
    document.getElementById('scan-panel').style.display = 'none';
    document.getElementById('manual-panel').style.display = '';
    stopCamera();
  });

  document.getElementById('manual-search-btn').addEventListener('click', () => {
    const isbn   = document.getElementById('m-isbn').value.replace(/-/g,'').trim();
    const title  = document.getElementById('m-title').value.trim();
    const author = document.getElementById('m-author').value.trim();
    const q = isbn || [title,author].filter(Boolean).join(' ');
    if (!q) { alert('Enter an ISBN or title'); return; }
    processQuery(q, !!isbn, container);
  });

  document.getElementById('manual-add-btn').addEventListener('click', () => {
    const title  = document.getElementById('m-title').value.trim();
    const author = document.getElementById('m-author').value.trim();
    const isbn   = document.getElementById('m-isbn').value.replace(/-/g,'').trim();
    if (!title) { alert('Enter at least a title'); return; }
    openAddModal({ title, author, isbn13: isbn.length===13?isbn:'', isbn10: isbn.length===10?isbn:'', barcode: isbn, source: 'Manual entry' }, container);
  });
};

// ─── Camera ───────────────────────────────────────────────────────────────────

import { BrowserMultiFormatReader } from '@zxing/browser';

let zxingReader = null;

const startCamera = async (container) => {
  const hint = document.getElementById('scan-hint');
  const videoEl = document.getElementById('scan-video');
  if (!videoEl) return;
  videoEl.style.display = 'block';

  try {
    if ('BarcodeDetector' in window) {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      videoEl.srcObject = stream;
      await videoEl.play();
      if (hint) hint.textContent = 'Point at a barcode';
      barcodeDetector = new BarcodeDetector({ formats: ['ean_13', 'ean_8'] });
      scanning = true;
      scanLoop(container);
    } else {
      // ZXing fallback for Safari, Firefox, Brave
      if (hint) hint.textContent = 'Point camera at a barcode';
      zxingReader = new BrowserMultiFormatReader();
      let processingBarcode = false;

      await zxingReader.decodeFromConstraints(
        { video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } },
        videoEl,
        async (result, error) => {
          // Ignore NotFoundException — fired every frame when no barcode visible
          if (error && error?.name !== 'NotFoundException') {
            console.warn('ZXing error:', error.message);
          }

          if (!result) return;
          if (processingBarcode) return; // prevent double-firing

          const now = Date.now();
          if (now - lastScan < 2000) return;
          lastScan = now;
          processingBarcode = true;

          const code = result.getText().replace(/-/g, '');
          if (hint) hint.textContent = `Found: ${code}`;

          // Do NOT reset ZXing here — it kills the camera
          // Just pause processing while we handle the result
          await processQuery(code, true, container);
          processingBarcode = false;
          if (hint) hint.textContent = 'Point camera at a barcode';
        }
      );
    }
  } catch (e) {
    if (hint) hint.innerHTML = `Camera error: ${e.message}<br><small>Use the Manual tab instead.</small>`;
  }
};

const stopCamera = () => {
  scanning = false;
  if (animFrame) { cancelAnimationFrame(animFrame); animFrame = null; }
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  if (zxingReader) {
    try { zxingReader.reset(); } catch {}
    zxingReader = null;
  }
};

const resumeScanning = (container) => {
  // For native BarcodeDetector path — restart scan loop
  if (barcodeDetector) {
    scanning = true;
    scanLoop(container);
    return;
  }
  // For ZXing path — camera is still running, just reset the hint
  const hint = document.getElementById('scan-hint');
  if (hint) hint.textContent = 'Point camera at a barcode';
};


let lastScan = 0;
const scanLoop = async (container) => {
  if (!scanning) return;
  const video = document.getElementById('scan-video');
  if (!video || video.readyState < 2) { animFrame = requestAnimationFrame(() => scanLoop(container)); return; }
  try {
    const barcodes = await barcodeDetector.detect(video);
    const now = Date.now();
    if (barcodes.length > 0 && now - lastScan > 2000) {
      lastScan = now;
      scanning = false;
      const code = barcodes[0].rawValue;
      await processQuery(code.replace(/-/g,''), true, container);
      return;
    }
  } catch {}
  animFrame = requestAnimationFrame(() => scanLoop(container));
};

// ─── Search flow ──────────────────────────────────────────────────────────────

const processQuery = async (query, isISBN, container) => {
  if (state.readOnly) { showNotification('Read-only mode — cannot add books', 'warn'); resumeScanning(container); return; }

  setSearching(true);
  try {
    if (isISBN) {
      const found = await findByBarcode(query);
      if (found) {
        setSearching(false);
        showNotification(`"${found.title}" is already in your library`, 'info', 4000);
        resumeScanning(container);
        return;
      }
    }

    const googleKey = localStorage.getItem('bookshelf_google_key') || '';
    const results   = await lookupBook(query, isISBN, googleKey);
    setSearching(false);

    if (!results.length) {
      const go = confirm(`No books found for "${query}". Add manually?`);
      if (go) {
        document.getElementById('tab-manual')?.click();
        if (isISBN) { const el = document.getElementById('m-isbn'); if(el) el.value = query; }
        else        { const el = document.getElementById('m-title'); if(el) el.value = query; }
      } else { resumeScanning(container); }
      return;
    }

    if (results.length === 1) { openAddModal(results[0], container); return; }
    showResults(results, container);
  } catch (e) {
    setSearching(false);
    showNotification('Search error: ' + e.message, 'error');
    resumeScanning(container);
  }
};

const setSearching = (on) => {
  const el = document.getElementById('searching-overlay');
  if (el) el.style.display = on ? 'flex' : 'none';
};

// ─── Results modal ────────────────────────────────────────────────────────────

const showResults = (results, container) => {
  const list = document.getElementById('results-list');
  const modal = document.getElementById('results-modal');
  if (!list || !modal) return;

  list.innerHTML = results.map((r, i) => `
    <div class="result-item" data-idx="${i}">
      ${r.coverUrl ? `<img src="${r.coverUrl}" class="result-cover" loading="lazy"/>` : `<div class="result-cover result-cover--placeholder">📖</div>`}
      <div class="result-info">
        <div class="result-title">${esc(r.title)}</div>
        <div class="result-meta">${esc(r.author||'')} · ${esc(r.publishedDate||'')} · ${esc(r.source)}</div>
        ${r.isbn13 ? `<div class="result-isbn">${esc(r.isbn13)}</div>` : ''}
        ${r.publisher ? `<div class="result-isbn">${esc(r.publisher)}</div>` : ''}
      </div>
    </div>
  `).join('');

  modal.style.display = 'flex';

  list.querySelectorAll('.result-item').forEach(item => {
    item.addEventListener('click', () => {
      modal.style.display = 'none';
      openAddModal(results[parseInt(item.dataset.idx)], container);
    });
  });

  document.getElementById('results-cancel').addEventListener('click', () => {
    modal.style.display = 'none';
    resumeScanning(container);
  });
};

// ─── Add modal ────────────────────────────────────────────────────────────────

let pendingBook = null;

const openAddModal = (book, container) => {
  pendingBook = book;
  const modal = document.getElementById('add-modal');
  if (!modal) return;

  document.getElementById('add-title').textContent  = book.title || 'Add book';
  document.getElementById('add-author').textContent = [book.author, book.publishedDate].filter(Boolean).join(' · ');

  const isManual = book.source === 'Manual entry';
  document.getElementById('add-form-fields').innerHTML = `
    ${isManual ? `
      <div class="field-group"><label class="field-label">Title *</label><input class="field-input" id="af-title" value="${esc(book.title||'')}"/></div>
      <div class="field-group"><label class="field-label">Author</label><input class="field-input" id="af-author" value="${esc(book.author||'')}"/></div>
      <div class="field-group"><label class="field-label">ISBN-13</label><input class="field-input" id="af-isbn13" value="${esc(book.isbn13||'')}"/></div>
      <div class="field-group"><label class="field-label">Publisher</label><input class="field-input" id="af-publisher" value="${esc(book.publisher||'')}"/></div>
      <div class="field-group"><label class="field-label">Year</label><input class="field-input" id="af-year" value="${esc(book.publishedDate||'')}"/></div>
      <div class="field-group"><label class="field-label">Dewey decimal</label><input class="field-input" id="af-dewey" value="${esc(book.deweyDecimal||'')}"/></div>
      <div class="field-group"><label class="field-label">LoC call number</label><input class="field-input" id="af-loc" value="${esc(book.locCallNumber||'')}"/></div>
    ` : `
      <div class="result-preview">
        ${book.coverUrl ? `<img src="${book.coverUrl}" class="add-cover"/>` : ''}
        <div>
          ${book.deweyDecimal ? `<span class="badge">${esc(book.deweyDecimal)}</span>` : ''}
          ${book.source ? `<span class="badge badge--info">${esc(book.source)}</span>` : ''}
        </div>
      </div>
    `}
    <div class="field-group"><label class="field-label">Location on shelf</label><input class="field-input" id="af-location" placeholder="e.g. Living room, shelf 2"/></div>
  `;

  modal.style.display = 'flex';

  document.getElementById('add-confirm-btn').onclick = async () => {
    const location = document.getElementById('af-location')?.value || '';
    let bookToAdd = { ...pendingBook, location };
    if (isManual) {
      bookToAdd.title        = document.getElementById('af-title')?.value || bookToAdd.title;
      bookToAdd.author       = document.getElementById('af-author')?.value || '';
      bookToAdd.isbn13       = document.getElementById('af-isbn13')?.value || '';
      bookToAdd.publisher    = document.getElementById('af-publisher')?.value || '';
      bookToAdd.publishedDate = document.getElementById('af-year')?.value || '';
      bookToAdd.deweyDecimal = document.getElementById('af-dewey')?.value || '';
      bookToAdd.locCallNumber = document.getElementById('af-loc')?.value || '';
      bookToAdd.barcode      = bookToAdd.isbn13 || bookToAdd.isbn10 || '';
    }
    if (!bookToAdd.title) { alert('Title is required'); return; }
    await insertBook(bookToAdd);
    if (loadWebDAVConfig()) await uploadLibrary();
    modal.style.display = 'none';
    showNotification(`"${bookToAdd.title}" added to library`, 'success', 4000);
    navigate('library');
  };

  document.getElementById('add-cancel-btn').onclick = () => {
    modal.style.display = 'none';
    resumeScanning(container);
  };
};
