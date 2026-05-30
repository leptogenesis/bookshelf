// src/screens/library.js
import { getAllBooks, searchBooks, deleteBook } from '../db/database.js';
import { uploadLibrary, loadWebDAVConfig } from '../services/webdavSync.js';
import { navigate, showNotification, state } from '../main.js';
import { renderDetail } from './detail.js';
import { renderEdit }   from './edit.js';

let allBooks = [];
let currentFilter = 'all';
let searchQuery = '';

export const renderLibrary = async (container) => {
  allBooks = await getAllBooks();
  drawLibrary(container);
};

const drawLibrary = (container) => {
  const filtered = filterBooks(allBooks, currentFilter, searchQuery);
  const loaned    = allBooks.filter(b => b.loanTo).length;
  const available = allBooks.filter(b => !b.loanTo).length;

  container.innerHTML = `
    <div class="screen library-screen">
      <header class="screen-header">
        <div class="screen-header__top">
          <h1 class="screen-title">My Library</h1>
          <span class="book-count">${allBooks.length} book${allBooks.length!==1?'s':''}</span>
        </div>
        <div class="search-bar">
          <span class="search-bar__icon">⌕</span>
          <input class="search-bar__input" id="search-input" placeholder="Title, author, ISBN…" value="${searchQuery}"/>
          ${searchQuery ? `<button class="search-bar__clear" id="search-clear">✕</button>` : ''}
        </div>
        <div class="filter-chips">
          ${[['all',`All (${allBooks.length})`],['available',`Available (${available})`],['loaned',`On loan (${loaned})`]].map(([k,l])=>`
            <button class="chip ${currentFilter===k?'chip--active':''}" data-filter="${k}">${l}</button>
          `).join('')}
        </div>
      </header>
      <div class="book-list" id="book-list">
        ${filtered.length === 0 ? `
          <div class="empty-state">
            <div class="empty-state__icon">${searchQuery?'⌕':'📚'}</div>
            <div class="empty-state__title">${searchQuery?'No books found':'Your library is empty'}</div>
            <div class="empty-state__sub">${searchQuery?'Try a different search':'Tap Scan to add your first book'}</div>
          </div>
        ` : filtered.map(book => bookCard(book)).join('')}
      </div>
    </div>
  `;

  // Events
  const searchInput = document.getElementById('search-input');
  searchInput?.addEventListener('input', e => {
    searchQuery = e.target.value;
    drawLibrary(container);
  });

  document.getElementById('search-clear')?.addEventListener('click', () => {
    searchQuery = '';
    drawLibrary(container);
  });

  document.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      currentFilter = chip.dataset.filter;
      drawLibrary(container);
    });
  });

  document.querySelectorAll('.book-card').forEach(card => {
    card.addEventListener('click', () => {
      const book = allBooks.find(b => b.id === card.dataset.id);
      if (book) renderDetail(container, book, () => renderLibrary(container));
    });
  });
};

const filterBooks = (books, filter, query) => {
  let list = books;
  if (query) {
    const q = query.toLowerCase();
    list = list.filter(b =>
      (b.title||'').toLowerCase().includes(q) ||
      (b.author||'').toLowerCase().includes(q) ||
      (b.barcode||'').includes(q) ||
      (b.isbn13||'').includes(q)
    );
  }
  if (filter === 'loaned')    return list.filter(b => b.loanTo);
  if (filter === 'available') return list.filter(b => !b.loanTo);
  return list;
};

const bookCard = (book) => `
  <div class="book-card" data-id="${book.id}">
    <div class="book-card__cover">
      ${book.coverUrl
        ? `<img src="${book.coverUrl}" alt="" class="book-card__img" loading="lazy"/>`
        : `<div class="book-card__placeholder">📖</div>`}
    </div>
    <div class="book-card__info">
      <div class="book-card__title">${esc(book.title)}</div>
      <div class="book-card__author">${esc(book.author||'Unknown author')}</div>
      <div class="book-card__badges">
        ${book.location ? `<span class="badge badge--info">📍 ${esc(book.location)}</span>` : ''}
        ${book.loanTo   ? `<span class="badge badge--warn">👤 ${esc(book.loanTo)}</span>` : ''}
        ${book.deweyDecimal ? `<span class="badge">${esc(book.deweyDecimal)}</span>` : ''}
      </div>
    </div>
    <span class="book-card__arrow">›</span>
  </div>
`;

export const esc = (str) => String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
