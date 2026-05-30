// src/services/bookLookup.js
import axios from 'axios';

const stripHtml = (html) => {
  if (!html) return '';
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.textContent || div.innerText || '';
};

const CATEGORY_MAP = {
  'fiction': '823', 'science fiction': '813', 'mystery': '813',
  'biography': '920', 'history': '900', 'science': '500',
  'technology': '600', 'computers': '004', 'philosophy': '100',
  'religion': '200', 'social': '300', 'language': '400',
  'arts': '700', 'travel': '910', 'cooking': '641', 'health': '613',
  'business': '650', 'psychology': '150', 'mathematics': '510',
  'physics': '530', 'chemistry': '540', 'biology': '570',
  'medicine': '610', 'law': '340', 'education': '370',
  'poetry': '811', 'drama': '812',
};

const deweyFromCategories = (cats = []) => {
  for (const cat of cats) {
    const l = cat.toLowerCase();
    for (const [k, v] of Object.entries(CATEGORY_MAP)) if (l.includes(k)) return v;
  }
  return '';
};

export const formatLCC = (raw) => {
  if (!raw) return '';
  return raw.replace(/-/g, '').replace(/\.\d{8}\./g, '.').replace(/\s+/g, ' ').trim();
};

// ─── Google Books ─────────────────────────────────────────────────────────────

const searchGoogleBooks = async (query, apiKey = '') => {
  try {
    const keyParam = apiKey ? `&key=${apiKey}` : '';
    const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=5${keyParam}`;
    const { data } = await axios.get(url, { timeout: 8000 });
    if (!data.items?.length) return [];
    return data.items.map(item => {
      const info = item.volumeInfo || {};
      const isbn13 = (info.industryIdentifiers || []).find(i => i.type === 'ISBN_13');
      const isbn10 = (info.industryIdentifiers || []).find(i => i.type === 'ISBN_10');
      return {
        source: 'Google Books',
        title: info.title || '',
        author: (info.authors || []).join(', '),
        synopsis: stripHtml(info.description || ''),
        isbn13: isbn13?.identifier || '',
        isbn10: isbn10?.identifier || '',
        barcode: isbn13?.identifier || isbn10?.identifier || '',
        coverUrl: info.imageLinks?.thumbnail?.replace('http://', 'https://') || null,
        publishedDate: info.publishedDate || '',
        publisher: info.publisher || '',
        deweyDecimal: info.categories ? deweyFromCategories(info.categories) : '',
        locCallNumber: '',
      };
    });
  } catch (e) {
    console.warn('Google Books:', e.message);
    return [];
  }
};

// ─── Open Library ─────────────────────────────────────────────────────────────

const searchOpenLibrary = async (query, isISBN = false) => {
  try {
    if (isISBN) {
      const searchUrl = `https://openlibrary.org/search.json?q=${query}&fields=key,title,author_name,cover_i,first_publish_year,ddc,lcc,subject&limit=1`;
      const { data: searchData } = await axios.get(searchUrl, { timeout: 10000 });
      const doc = searchData?.docs?.[0];
      if (!doc) return [];

      const workLoc = formatLCC((doc.lcc || [])[0] || '');
      const dewey   = (doc.ddc || [])[0] || '';

      let synopsis = '';
      try {
        const { data: work } = await axios.get(`https://openlibrary.org${doc.key}.json`, { timeout: 8000 });
        const desc = work?.description;
        synopsis = typeof desc === 'string' ? desc : desc?.value || '';
      } catch {}

      let editions = [];
      try {
        const { data: edData } = await axios.get(`https://openlibrary.org${doc.key}/editions.json?limit=10`, { timeout: 10000 });
        editions = edData?.entries || [];
        try {
          const { data: isbnEd } = await axios.get(`https://openlibrary.org/isbn/${query}.json`, { timeout: 8000 });
          if (isbnEd?.key) {
            const already = editions.find(e => (e.isbn_13||[]).includes(query)||(e.isbn_10||[]).includes(query));
            if (!already) editions.unshift(isbnEd);
            else { editions.splice(editions.indexOf(already), 1); editions.unshift(already); }
          }
        } catch {}
      } catch {}

      if (!editions.length) return [{
        source: 'Open Library', title: doc.title || '',
        author: (doc.author_name||[]).join(', '), synopsis: stripHtml(synopsis),
        isbn13: query.length===13?query:'', isbn10: query.length===10?query:'',
        barcode: query, coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null,
        publishedDate: String(doc.first_publish_year||''), publisher: '',
        deweyDecimal: dewey, locCallNumber: workLoc,
      }];

      return editions.map(ed => {
        const edIsbn13 = (ed.isbn_13||[])[0]||'';
        const edIsbn10 = (ed.isbn_10||[])[0]||'';
        const coverId  = (ed.covers||[])[0];
        const coverUrl = coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg`
          : doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null;
        const langKey = (ed.languages||[])[0]?.key||'';
        let lang = langKey.replace('/languages/','');
        if (!lang) {
          const pub = ((ed.publishers||[])[0]||'').toLowerCase();
          if (pub.includes('yayın')||pub.includes('yayinlari')||pub.includes('kitap')) lang='tur';
          else if (pub.includes('verlag')) lang='ger';
          else if (pub.includes('gallimard')||pub.includes('flammarion')) lang='fre';
        }
        return {
          source: `Open Library${lang?' ('+lang+')':''}`,
          title: ed.full_title||ed.title||doc.title||'',
          author: (doc.author_name||[]).join(', '),
          synopsis: stripHtml(synopsis),
          isbn13: edIsbn13, isbn10: edIsbn10,
          barcode: edIsbn13||edIsbn10||query, coverUrl,
          publishedDate: ed.publish_date||String(doc.first_publish_year||''),
          publisher: (ed.publishers||[])[0]||'',
          deweyDecimal: (ed.dewey_decimal_class||[])[0]||dewey,
          locCallNumber: formatLCC((ed.lc_classifications||[])[0]||'')||workLoc,
        };
      });
    } else {
      const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=5&fields=title,author_name,isbn,cover_i,first_publish_year,publisher,ddc,lcc`;
      const { data } = await axios.get(url, { timeout: 8000 });
      if (!data.docs?.length) return [];
      return data.docs.slice(0,5).map(doc => {
        const isbn = doc.isbn?.[0]||'';
        return {
          source: 'Open Library', title: doc.title||'',
          author: (doc.author_name||[]).join(', '), synopsis: '',
          isbn13: isbn.length===13?isbn:'', isbn10: isbn.length===10?isbn:'',
          barcode: isbn, coverUrl: doc.cover_i?`https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`:null,
          publishedDate: String(doc.first_publish_year||''),
          publisher: (doc.publisher||[])[0]||'',
          deweyDecimal: (doc.ddc||[])[0]||'',
          locCallNumber: formatLCC((doc.lcc||[])[0]||''),
        };
      });
    }
  } catch (e) {
    console.warn('Open Library:', e.message);
    return [];
  }
};

// ─── Cascade ──────────────────────────────────────────────────────────────────

export const lookupBook = async (query, isISBN = false, googleApiKey = '') => {
  const [googleRes, olRes] = await Promise.allSettled([
    searchGoogleBooks(isISBN ? `isbn:${query}` : query, googleApiKey),
    searchOpenLibrary(query, isISBN),
  ]);

  const all = [
    ...(googleRes.status==='fulfilled' ? googleRes.value : []),
    ...(olRes.status==='fulfilled'     ? olRes.value     : []),
  ];

  if (!all.length) return [];

  const seen = new Map();
  for (const book of all) {
    const key = `${book.source}||${book.isbn13||book.isbn10||''}||${book.title.toLowerCase()}`;
    if (!seen.has(key)) { seen.set(key, book); }
    else {
      const ex = seen.get(key);
      if ((book.synopsis?.length||0)>(ex.synopsis?.length||0)) ex.synopsis=book.synopsis;
      if (!ex.deweyDecimal  && book.deweyDecimal)  ex.deweyDecimal  = book.deweyDecimal;
      if (!ex.locCallNumber && book.locCallNumber) ex.locCallNumber = book.locCallNumber;
      if (!ex.coverUrl      && book.coverUrl)      ex.coverUrl      = book.coverUrl;
    }
  }

  return Array.from(seen.values()).sort((a,b) => (b.coverUrl?1:0)-(a.coverUrl?1:0));
};
