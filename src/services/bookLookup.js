// src/services/bookLookup.js
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── HTML stripper ────────────────────────────────────────────────────────────

const stripHtml = (html) => {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();
};
// ─── Dewey helpers ────────────────────────────────────────────────────────────

const CATEGORY_MAP = {
  'fiction':         '823',
  'science fiction': '813',
  'mystery':         '813',
  'biography':       '920',
  'history':         '900',
  'science':         '500',
  'technology':      '600',
  'computers':       '004',
  'philosophy':      '100',
  'religion':        '200',
  'social':          '300',
  'language':        '400',
  'arts':            '700',
  'travel':          '910',
  'cooking':         '641',
  'health':          '613',
  'business':        '650',
  'psychology':      '150',
  'mathematics':     '510',
  'physics':         '530',
  'chemistry':       '540',
  'biology':         '570',
  'medicine':        '610',
  'law':             '340',
  'education':       '370',
  'poetry':          '811',
  'drama':           '812',
};

const deweyFromCategories = (categories = []) => {
  for (const cat of categories) {
    const lower = cat.toLowerCase();
    for (const [key, code] of Object.entries(CATEGORY_MAP)) {
      if (lower.includes(key)) return code;
    }
  }
  return '';
};

const getDeweyFromSubjects = (subjects = []) => {
  const names = subjects.map(s => typeof s === 'string' ? s : s.name || '');
  return deweyFromCategories(names);
};

// ─── LCC formatter ────────────────────────────────────────────────────────────
const formatLCC = (raw) => {
  if (!raw) return '';
  // Remove the padding zeros Open Library adds: "PR-2823.00000000.A2" → "PR2823.A2"
  return raw
    .replace(/-/g, '')           // remove dashes
    .replace(/\.\d{8}\./g, '.') // remove 8-digit padding .00000000.
    .replace(/\s+/g, ' ')       // normalize spaces
    .trim();
};



// ─── Google Books ─────────────────────────────────────────────────────────────

const searchGoogleBooks = async (query, apiKey='') => {
  try {
    const keyParam = apiKey ? `&key=${apiKey}` : '';
    const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=5&${keyParam}`;
    const { data } = await axios.get(url, { timeout: 8000 });
    if (!data.items || data.items.length === 0) return [];
    return data.items.map((item) => {
      const info = item.volumeInfo || {};
      const isbn13 = (info.industryIdentifiers || []).find((i) => i.type === 'ISBN_13');
      const isbn10 = (info.industryIdentifiers || []).find((i) => i.type === 'ISBN_10');
      return {
        source:         'Google Books',
        title:          info.title || 'Unknown title',
        author:         (info.authors || []).join(', '),
        synopsis:       stripHtml(info.description || ''),
        isbn13:         isbn13?.identifier || '',
        isbn10:         isbn10?.identifier || '',
        barcode:        isbn13?.identifier || isbn10?.identifier || '',
        coverUrl:       info.imageLinks?.thumbnail?.replace('http://', 'https://') || null,
        publishedDate:  info.publishedDate || '',
        publisher:      info.publisher || '',
        deweyDecimal:   info.categories ? deweyFromCategories(info.categories) : '',
        locCallNumber:  '',
      };
    });
  } catch (e) {
    if (e.response?.status === 429) {
      console.warn('Google Books rate limited, waiting...');
      await new Promise(r => setTimeout(r, 1000));
    } else {
      console.warn('Google Books error:', e.message);
    }
    return [];
  }
};

// ─── Open Library ─────────────────────────────────────────────────────────────

const searchOpenLibrary = async (query, isISBN = false) => {
  try {
if (isISBN) {
  // Step 1: find the work key for this ISBN
  const searchUrl = `https://openlibrary.org/search.json?q=${query}&fields=key,title,author_name,cover_i,first_publish_year,ddc,lcc,subject&limit=1`;
  const { data: searchData } = await axios.get(searchUrl, { timeout: 10000 });
  const doc = searchData?.docs?.[0];
  if (!doc) return [];

  const workLoc = formatLCC((doc.lcc || [])[0] || '');
  const dewey   = (doc.ddc || [])[0] || '';

  // Step 2: get synopsis from work record
  let synopsis = '';
  try {
    const { data: work } = await axios.get(
      `https://openlibrary.org${doc.key}.json`,
      { timeout: 8000 }
    );
    const desc = work?.description;
    synopsis = typeof desc === 'string' ? desc : desc?.value || '';
  } catch {}

  // Step 3: get editions from work + the specific scanned ISBN edition
  let editions = [];
  try {
    const { data: edData } = await axios.get(
      `https://openlibrary.org${doc.key}/editions.json?limit=10`,
      { timeout: 10000 }
    );
    editions = edData?.entries || [];

    // Fetch the specific scanned ISBN and put it at the top
    try {
      const { data: isbnEd } = await axios.get(
        `https://openlibrary.org/isbn/${query}.json`,
        { timeout: 8000 }
      );
      if (isbnEd && isbnEd.key) {
        const already = editions.find(e =>
          (e.isbn_13 || []).includes(query) ||
          (e.isbn_10 || []).includes(query)
        );
        if (!already) {
          editions.unshift(isbnEd);
        } else {
          const idx = editions.indexOf(already);
          editions.splice(idx, 1);
          editions.unshift(already);
        }
      }
    } catch {}
  } catch {}

  if (editions.length === 0) {
    return [{
      source:        'Open Library',
      title:         doc.title || '',
      author:        (doc.author_name || []).join(', '),
      synopsis:      stripHtml(synopsis),
      isbn13:        query.length === 13 ? query : '',
      isbn10:        query.length === 10 ? query : '',
      barcode:       query,
      coverUrl:      doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null,
      publishedDate: String(doc.first_publish_year || ''),
      publisher:     '',
      deweyDecimal:  dewey,
      locCallNumber: workLoc,
    }];
  }

  // Step 4: return each edition as a separate result
  return editions.map((ed) => {
    const edIsbn13 = (ed.isbn_13 || [])[0] || '';
    const edIsbn10 = (ed.isbn_10 || [])[0] || '';
    const coverId  = (ed.covers || [])[0];
    const coverUrl = coverId
      ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg`
      : doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
      : null;

    const langKey = (ed.languages || [])[0]?.key || '';
    let lang = langKey.replace('/languages/', '');

    if (!lang) {
      const pub   = ((ed.publishers || [])[0] || '').toLowerCase();
      const title = (ed.full_title  || ed.title || '').toLowerCase();
      if (pub.includes('yayın') || pub.includes('yayinlari') || pub.includes('kitap')) lang = 'tur';
      else if (pub.includes('verlag') || title.includes('german'))                     lang = 'ger';
      else if (pub.includes('gallimard') || pub.includes('flammarion'))                lang = 'fre';
      else if (pub.includes('editions') && pub.includes('sp'))                         lang = 'spa';
    }

    const edDewey = (ed.dewey_decimal_class || [])[0] || dewey;
    const edLoc   = formatLCC((ed.lc_classifications || [])[0] || '') || workLoc;

    return {
      source:        `Open Library${lang ? ' ('+lang+')' : ''}`,
      title:         ed.full_title || ed.title || doc.title || '',
      author:        (doc.author_name || []).join(', '),
      synopsis:      stripHtml(synopsis),
      isbn13:        edIsbn13,
      isbn10:        edIsbn10,
      barcode:       edIsbn13 || edIsbn10 || query,
      coverUrl,
      publishedDate: ed.publish_date || String(doc.first_publish_year || ''),
      publisher:     (ed.publishers || [])[0] || '',
      deweyDecimal:  edDewey,
      locCallNumber: edLoc,
    };
  });
} else {
      const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=5&fields=title,author_name,isbn,cover_i,first_publish_year,publisher,ddc,lcc,subject,description`;
      const { data } = await axios.get(url, { timeout: 8000 });
      if (!data.docs || data.docs.length === 0) return [];
      return data.docs.slice(0, 5).map((doc) => {
        const isbn  = doc.isbn?.[0] || '';
        const dewey = (doc.ddc || [])[0] || '';
        const loc   = formatLCC((doc.lcc || [])[0] || '');
        return {
          source:        'Open Library',
          title:         doc.title || '',
          author:        (doc.author_name || []).join(', '),
          synopsis:      '',
          isbn13:        isbn.length === 13 ? isbn : '',
          isbn10:        isbn.length === 10 ? isbn : '',
          barcode:       isbn,
          coverUrl:      doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null,
          publishedDate: String(doc.first_publish_year || ''),
          publisher:     (doc.publisher || [])[0] || '',
          deweyDecimal:  dewey,
          locCallNumber: loc,
        };
      });
    }
  } catch (e) {
    console.warn('Open Library error:', e.message);
    return [];
  }
};

// ─── ISBNdb ───────────────────────────────────────────────────────────────────

const searchISBNdb = async (query) => {
  try {
if (!AsyncStorage || typeof AsyncStorage.getItem !== 'function') return [];
const key = await AsyncStorage.getItem('isbndb_api_key');
    if (!key) return [];
    const url = `https://api2.isbndb.com/book/${encodeURIComponent(query)}`;
    const { data } = await axios.get(url, {
      timeout: 8000,
      headers: { Authorization: key },
    });
    if (!data.book) return [];
    const b = data.book;
    return [{
      source:        'ISBNdb',
      title:         b.title || '',
      author:        (b.authors || []).join(', '),
      synopsis:      stripHtml(b.synopsis || b.overview || ''),
      isbn13:        b.isbn13 || '',
      isbn10:        b.isbn || '',
      barcode:       b.isbn13 || b.isbn || '',
      coverUrl:      b.image || null,
      publishedDate: b.date_published || '',
      publisher:     b.publisher || '',
      deweyDecimal:  b.dewey_decimal || b.dewey_normal || '',
      locCallNumber: b.lcc_number || '',
    }];
  } catch (e) {
    console.warn('ISBNdb error:', e.message);
    return [];
  }
};

// ─── Cascade search ───────────────────────────────────────────────────────────

export const lookupBook = async (query, isISBN = false, googleApiKey = '') => {
  const allResults = [];

  const [googleResults, olResults] = await Promise.allSettled([
    searchGoogleBooks(isISBN ? `isbn:${query}` : query, googleApiKey),
    searchOpenLibrary(query, isISBN),
    //searchISBNdb(query),
  ]);

 const isbndbResults = {status: 'fulfilled',value: [] };
  if (googleResults.status === 'fulfilled') allResults.push(...googleResults.value);
  if (olResults.status     === 'fulfilled') allResults.push(...olResults.value);
  if (isbndbResults.status === 'fulfilled') allResults.push(...isbndbResults.value);

  if (allResults.length === 0) return [];

  // Never deduplicate across editions — always show all results
  // Only remove exact duplicates (same isbn13 AND same source AND same title)
  const seen = new Map();
  for (const book of allResults) {
    const key = `${book.source}||${book.isbn13 || book.isbn10 || ''}||${book.title.toLowerCase()}`;
    if (!seen.has(key)) {
      seen.set(key, book);
    } else {
      // Same source + same ISBN: merge best data
      const existing = seen.get(key);
      if ((book.synopsis?.length || 0) > (existing.synopsis?.length || 0)) {
        existing.synopsis = book.synopsis;
      }
      if (!existing.deweyDecimal  && book.deweyDecimal)  existing.deweyDecimal  = book.deweyDecimal;
      if (!existing.locCallNumber && book.locCallNumber) existing.locCallNumber = book.locCallNumber;
      if (!existing.coverUrl      && book.coverUrl)      existing.coverUrl      = book.coverUrl;
    }
  }

  const results = Array.from(seen.values());

  // Sort: entries with cover first, then by source priority
  const sourcePriority = { 'Google Books': 0, 'Open Library': 1, 'ISBNdb': 2 };
  results.sort((a, b) => {
    const coverScore = (b.coverUrl ? 1 : 0) - (a.coverUrl ? 1 : 0);
    if (coverScore !== 0) return coverScore;
    return (sourcePriority[a.source] || 9) - (sourcePriority[b.source] || 9);
  });

  return results;
}; 
