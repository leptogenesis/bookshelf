// src/screens/edit.js
import { updateBook } from '../db/database.js';
import { uploadLibrary, loadWebDAVConfig } from '../services/webdavSync.js';
import { showNotification } from '../main.js';
import { esc } from './library.js';

export const renderEdit = (container, book, onSave, onCancel) => {
  const fields = [
    ['title',         'Title *',           'text',   book.title||''],
    ['author',        'Author',            'text',   book.author||''],
    ['isbn13',        'ISBN-13',           'text',   book.isbn13||''],
    ['isbn10',        'ISBN-10',           'text',   book.isbn10||''],
    ['barcode',       'Barcode',           'text',   book.barcode||''],
    ['deweyDecimal',  'Dewey decimal',     'text',   book.deweyDecimal||''],
    ['locCallNumber', 'LoC call number',   'text',   book.locCallNumber||''],
    ['location',      'Location on shelf', 'text',   book.location||''],
    ['publisher',     'Publisher',         'text',   book.publisher||''],
    ['publishedDate', 'Published date',    'text',   book.publishedDate||''],
    ['loanTo',        'On loan to',        'text',   book.loanTo||''],
    ['loanDate',      'Loan date',         'date',   book.loanDate||''],
    ['coverUrl',      'Cover URL',         'url',    book.coverUrl||''],
  ];

  container.innerHTML = `
    <div class="screen edit-screen">
      <header class="screen-header screen-header--back">
        <button class="back-btn" id="cancel-btn">✕ Cancel</button>
        <button class="edit-btn" id="save-btn">Save ✓</button>
      </header>
      <form class="edit-form" id="edit-form">
        <div class="form-section-label">Book info</div>
        ${fields.map(([name, label, type, value]) => `
          <div class="field-group">
            <label class="field-label">${label}</label>
            ${name === 'synopsis'
              ? `<textarea class="field-input field-input--textarea" name="${name}">${esc(value)}</textarea>`
              : `<input class="field-input" type="${type}" name="${name}" value="${esc(value)}"/>`
            }
          </div>
        `).join('')}
        <div class="field-group">
          <label class="field-label">Synopsis</label>
          <textarea class="field-input field-input--textarea" name="synopsis" rows="4">${esc(book.synopsis||'')}</textarea>
        </div>
      </form>
    </div>
  `;

  document.getElementById('cancel-btn')?.addEventListener('click', onCancel);

  document.getElementById('save-btn')?.addEventListener('click', async () => {
    const form = document.getElementById('edit-form');
    const data = Object.fromEntries(new FormData(form));
    if (!data.title?.trim()) { alert('Title is required'); return; }
    const updated = await updateBook({ ...book, ...data });
    if (loadWebDAVConfig()) await uploadLibrary();
    showNotification('Book saved', 'success');
    onSave(updated);
  });
};
