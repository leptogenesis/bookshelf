// src/db/database.js
import { openDB } from 'idb';

const DB_NAME = 'bookshelf';
const DB_VERSION = 2;
const STORE = 'books';

let dbInstance = null;

export const getDB = async () => {
  if (dbInstance) return dbInstance;
  dbInstance = await openDB(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('barcode', 'barcode');
        store.createIndex('isbn13', 'isbn13');
        store.createIndex('title', 'title');
      }
    },
  });
  return dbInstance;
};

const uuid = () => crypto.randomUUID
  ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });

const now = () => new Date().toISOString();

export const getAllBooks = async () => {
  const db = await getDB();
  const all = await db.getAll(STORE);
  return all.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
};

export const searchBooks = async (query) => {
  const all = await getAllBooks();
  const q = query.toLowerCase();
  return all.filter(b =>
    (b.title  || '').toLowerCase().includes(q) ||
    (b.author || '').toLowerCase().includes(q) ||
    (b.barcode|| '').includes(q) ||
    (b.isbn13 || '').includes(q)
  );
};

export const findByBarcode = async (barcode) => {
  const db = await getDB();
  const byBarcode = await db.getFromIndex(STORE, 'barcode', barcode);
  if (byBarcode) return byBarcode;
  const byIsbn = await db.getFromIndex(STORE, 'isbn13', barcode);
  return byIsbn || null;
};

export const getBookById = async (id) => {
  const db = await getDB();
  return db.get(STORE, id);
};

export const insertBook = async (book) => {
  const db = await getDB();
  const timestamp = now();
  const newBook = { ...book, id: uuid(), addedAt: timestamp, updatedAt: timestamp };
  await db.put(STORE, newBook);
  return newBook;
};

export const updateBook = async (book) => {
  const db = await getDB();
  const updated = { ...book, updatedAt: now() };
  await db.put(STORE, updated);
  return updated;
};

export const deleteBook = async (id) => {
  const db = await getDB();
  await db.delete(STORE, id);
};

export const exportToJSON = async () => {
  const books = await getAllBooks();
  return JSON.stringify({ version: 1, exported_at: now(), books }, null, 2);
};

export const importFromJSON = async (jsonString) => {
  const { books } = JSON.parse(jsonString);
  const db = await getDB();
  const tx = db.transaction(STORE, 'readwrite');
  await tx.store.clear();
  for (const book of books) {
    await tx.store.put(book);
  }
  await tx.done;
  return books.length;
};
