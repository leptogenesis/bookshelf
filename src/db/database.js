// src/db/database.js
import SQLite from 'react-native-sqlite-storage';

SQLite.enablePromise(true);

let db = null;

export const getDB = async () => {
  if (db) return db;
  if (!SQLite || !SQLite.openDatabase) {
    console.warn('SQLite not available');
    return null;
  }
  db = await SQLite.openDatabase({ name: 'bookshelf.db', location: 'default' });
  await initDB(db);
  return db;
};

// Normalize string for Turkish-aware case-insensitive search
const normalize = (str) => {
  if (!str) return '';
  return str
    .replace(/İ/g, 'i')   // Turkish capital I-dot → i
    .replace(/I/g, 'i')   // Latin capital I → i
    .replace(/ı/g, 'i')   // Turkish lowercase dotless-i → i
    .replace(/Ğ/g, 'g').replace(/ğ/g, 'g')
    .replace(/Ü/g, 'u').replace(/ü/g, 'u')
    .replace(/Ş/g, 's').replace(/ş/g, 's')
    .replace(/Ö/g, 'o').replace(/ö/g, 'o')
    .replace(/Ç/g, 'c').replace(/ç/g, 'c')
    .toLowerCase();
};

const initDB = async (database) => {
  await database.executeSql(`
    CREATE TABLE IF NOT EXISTS books (
      id            TEXT PRIMARY KEY,
      barcode       TEXT,
      isbn10        TEXT,
      isbn13        TEXT,
      title         TEXT NOT NULL,
      author        TEXT,
      synopsis      TEXT,
      dewey_decimal TEXT,
      loca_call_number   TEXT,
      location      TEXT,
      loan_to       TEXT,
      loan_date     TEXT,
      cover_url     TEXT,
      added_at      TEXT NOT NULL,
      updated_at    TEXT NOT NULL
    );
  `);
  await database.executeSql(`
    CREATE TABLE IF NOT EXISTS sync_log (
      id        TEXT PRIMARY KEY,
      event     TEXT,
      status    TEXT,
      timestamp TEXT,
      details   TEXT
    );
  `);
  await database.executeSql(`
    CREATE INDEX IF NOT EXISTS idx_books_barcode ON books(barcode);
  `);
  await database.executeSql(`
    CREATE INDEX IF NOT EXISTS idx_books_isbn13 ON books(isbn13);
  `);
// Migration: add loc_call_number if not exists
await database.executeSql(
  `ALTER TABLE books ADD COLUMN loc_call_number TEXT;`
).catch(() => {}); // ignore if column already exists
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const uuid = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

const now = () => new Date().toISOString();

const rowToBook = (row) => ({
  id:           row.id,
  barcode:      row.barcode,
  isbn10:       row.isbn10,
  isbn13:       row.isbn13,
  title:        row.title,
  author:       row.author,
  synopsis:     row.synopsis,
  deweyDecimal: row.dewey_decimal,
  locCallNumber: row.loc_call_number,
  location:     row.location,
  loanTo:       row.loan_to,
  loanDate:     row.loan_date,
  coverUrl:     row.cover_url,
  addedAt:      row.added_at,
  updatedAt:    row.updated_at,
});

// ─── Queries ──────────────────────────────────────────────────────────────────

export const getAllBooks = async () => {
  try {
    const database = await getDB();
    const [result] = await database.executeSql(
      'SELECT * FROM books ORDER BY title ASC;'
    );
    const books = [];
    for (let i = 0; i < result.rows.length; i++) {
      books.push(rowToBook(result.rows.item(i)));
    }
    return books;
  } catch (e) {
    console.warn('getAllBooks error:', e.message);
    return [];
  }
};

export const searchBooks = async (query) => {
  const database = await getDB();
  const all = await getAllBooks();
  const q = normalize(query);
  return all.filter(b =>
    normalize(b.title)   .includes(q) ||
    normalize(b.author)  .includes(q) ||
    normalize(b.barcode  || '').includes(q) ||
    normalize(b.isbn13   || '').includes(q) ||
    normalize(b.location || '').includes(q)
  );
};


export const findByBarcode = async (barcode) => {
  const database = await getDB();
  const [result] = await database.executeSql(
    'SELECT * FROM books WHERE barcode = ? OR isbn13 = ? OR isbn10 = ? LIMIT 1;',
    [barcode, barcode, barcode]
  );
  if (result.rows.length === 0) return null;
  return rowToBook(result.rows.item(0));
};

export const getBookById = async (id) => {
  const database = await getDB();
  const [result] = await database.executeSql(
    'SELECT * FROM books WHERE id = ? LIMIT 1;',
    [id]
  );
  if (result.rows.length === 0) return null;
  return rowToBook(result.rows.item(0));
};

export const insertBook = async (book) => {
  const database = await getDB();
  const id = uuid();
  const timestamp = now();
  await database.executeSql(
    `INSERT INTO books
      (id, barcode, isbn10, isbn13, title, author, synopsis,
       dewey_decimal, loc_call_number, location, loan_to, loan_date, cover_url,
       added_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?);`,
    [
      id,
      book.barcode    || null,
      book.isbn10     || null,
      book.isbn13     || null,
      book.title,
      book.author     || null,
      book.synopsis   || null,
      book.deweyDecimal || null,
      book.locCallNumber || null,
      book.location   || null,
      book.loanTo     || null,
      book.loanDate   || null,
      book.coverUrl   || null,
      timestamp,
      timestamp,
    ]
  );
  return { ...book, id, addedAt: timestamp, updatedAt: timestamp };
};

export const updateBook = async (book) => {
  const database = await getDB();
  const timestamp = now();
  await database.executeSql(
    `UPDATE books SET
       barcode=?, isbn10=?, isbn13=?, title=?, author=?, synopsis=?,
       dewey_decimal=?, loc_call_number=?, location=?, loan_to=?, loan_date=?, cover_url=?,
       updated_at=?
     WHERE id=?;`,
    [
      book.barcode    || null,
      book.isbn10     || null,
      book.isbn13     || null,
      book.title,
      book.author     || null,
      book.synopsis   || null,
      book.deweyDecimal || null,
      book.locCallNumber || null,
      book.location   || null,
      book.loanTo     || null,
      book.loanDate   || null,
      book.coverUrl   || null,
      timestamp,
      book.id,
    ]
  );
  return { ...book, updatedAt: timestamp };
};

export const deleteBook = async (id) => {
  const database = await getDB();
  await database.executeSql('DELETE FROM books WHERE id = ?;', [id]);
};

// ─── Import / Export (JSON) ───────────────────────────────────────────────────

export const exportToJSON = async () => {
  const books = await getAllBooks();
  return JSON.stringify({ version: 1, exported_at: now(), books }, null, 2);
};

export const importFromJSON = async (jsonString) => {
  const { books } = JSON.parse(jsonString);
  const database = await getDB();
  await database.executeSql('DELETE FROM books;');
  for (const book of books) {
    await database.executeSql(
      `INSERT INTO books
        (id, barcode, isbn10, isbn13, title, author, synopsis,
         dewey_decimal, location, loan_to, loan_date, cover_url,
         added_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?);`,
      [
        book.id,
        book.barcode      || null,
        book.isbn10       || null,
        book.isbn13       || null,
        book.title,
        book.author       || null,
        book.synopsis     || null,
        book.deweyDecimal || null,
        book.location     || null,
        book.loanTo       || null,
        book.loanDate     || null,
        book.coverUrl     || null,
        book.addedAt,
        book.updatedAt,
      ]
    );
  }
};

// ─── Sync log ─────────────────────────────────────────────────────────────────

export const logSync = async (event, status, details = '') => {
  const database = await getDB();
  await database.executeSql(
    'INSERT INTO sync_log (id, event, status, timestamp, details) VALUES (?,?,?,?,?);',
    [uuid(), event, status, now(), details]
  );
};

export const getLastSync = async () => {
  const database = await getDB();
  const [result] = await database.executeSql(
    "SELECT * FROM sync_log WHERE event='upload' AND status='ok' ORDER BY timestamp DESC LIMIT 1;"
  );
  if (result.rows.length === 0) return null;
  return result.rows.item(0);
};
