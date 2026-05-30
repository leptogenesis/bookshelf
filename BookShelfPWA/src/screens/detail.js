// src/screens/detail.js
import { deleteBook } from '../db/database.js';
import { uploadLibrary, loadWebDAVConfig } from '../services/webdavSync.js';
import { showNotification, state } from '../main.js';
import { renderEdit } from './edit.js';
import { esc } from './library.js';

export const renderDetail = (container, book, onBack) => {
  container.innerHTML = `
    <div class="screen detail-screen">
      <header class="screen-header screen-header--back">
        <button class="back-btn" id="back-btn">‹ Library</button>
        ${!state.readOnly ? `<button class="edit-btn" id="edit-btn">Edit</button>` : ''}
      </header>
      <div class="detail-content">
        <div class="detail-hero">
          ${book.coverUrl
            ? `<img src="${book.coverUrl}" alt="" class="detail-cover"/>`
            : `<div class="detail-cover-placeholder">📖</div>`}
          <h2 class="detail-title">${esc(book.title)}</h2>
          <p class="detail-author">${esc(book.author||'Unknown author')}</p>
          <div class="detail-badges">
            ${book.loanTo
              ? `<span class="badge badge--warn">On loan to ${esc(book.loanTo)}</span>`
              : `<span class="badge badge--ok">Available</span>`}
            ${book.deweyDecimal ? `<span class="badge">Dewey ${esc(book.deweyDecimal)}</span>` : ''}
          </div>
        </div>

        <div class="detail-section">
          <div class="detail-label">Details</div>
          ${detailRow('ISBN-13',         book.isbn13)}
          ${detailRow('ISBN-10',         book.isbn10)}
          ${detailRow('Barcode',         book.barcode)}
          ${detailRow('Dewey decimal',   book.deweyDecimal)}
          ${detailRow('LoC call number', book.locCallNumber)}
          ${detailRow('Location',        book.location)}
          ${detailRow('Publisher',       book.publisher)}
          ${detailRow('Published',       book.publishedDate)}
          ${detailRow('Added',           book.addedAt ? new Date(book.addedAt).toLocaleDateString() : '')}
        </div>

        ${book.loanTo ? `
          <div class="detail-section">
            <div class="detail-label">Loan</div>
            ${detailRow('On loan to', book.loanTo)}
            ${book.loanDate ? detailRow('Loan date', new Date(book.loanDate).toLocaleDateString()) : ''}
          </div>
        ` : ''}

        ${book.synopsis ? `
          <div class="detail-section">
            <div class="detail-label">Synopsis</div>
            <p class="detail-synopsis">${esc(book.synopsis)}</p>
          </div>
        ` : ''}

        ${!state.readOnly ? `
          <button class="btn btn--danger" id="delete-btn">🗑 Delete book</button>
        ` : ''}
      </div>
    </div>
  `;

  document.getElementById('back-btn')?.addEventListener('click', onBack);

  document.getElementById('edit-btn')?.addEventListener('click', () => {
    renderEdit(container, book, () => renderDetail(container, book, onBack), onBack);
  });

  document.getElementById('delete-btn')?.addEventListener('click', async () => {
    if (!confirm(`Delete "${book.title}" from your library?`)) return;
    await deleteBook(book.id);
    if (loadWebDAVConfig()) await uploadLibrary();
    showNotification('Book deleted', 'success');
    onBack();
  });
};

const detailRow = (label, value) => value ? `
  <div class="detail-row">
    <span class="detail-row__label">${label}</span>
    <span class="detail-row__value">${esc(value)}</span>
  </div>` : '';
