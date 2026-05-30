# BookShelf PWA — Setup & Deployment

## What this is
A Progressive Web App version of BookShelf that works on iOS (Safari),
Android (Chrome), and desktop browsers. No app store, no installation
required — users just visit a URL and optionally add it to their home screen.

It shares the same WebDAV database format as the Android app, so both
can use the same Nextcloud library.

---

## Prerequisites
- Node.js 18+
- npm

---

## Local development

```bash
cd BookShelfPWA
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

---

## Build for deployment

```bash
npm run build
```

This creates a `dist/` folder with the complete app ready to deploy.

---

## Deployment options (all free)

### Option A — Vercel (easiest, recommended)
1. Install Vercel CLI: `npm install -g vercel`
2. Run: `vercel` inside the BookShelfPWA folder
3. Follow the prompts — it auto-detects Vite
4. You get a URL like `https://bookshelf-xyz.vercel.app`

Or connect your GitHub repo at vercel.com for automatic deploys.

### Option B — Netlify
1. Go to netlify.com → "Add new site" → "Deploy manually"
2. Drag and drop the `dist/` folder after running `npm run build`
3. You get a URL like `https://bookshelf-xyz.netlify.app`

### Option C — GitHub Pages
1. Push the project to a GitHub repo
2. Run: `npm run build`
3. Deploy the `dist/` folder to the `gh-pages` branch
4. Enable GitHub Pages in repo Settings

### Option D — Your own server (Nginx/Apache)
Copy the `dist/` folder contents to your web server root.
Add this to your Nginx config for SPA routing:
```nginx
location / {
    try_files $uri $uri/ /index.html;
}
```

---

## Adding to home screen

### iPhone (iOS Safari)
1. Open the URL in Safari
2. Tap the Share button (box with arrow)
3. Tap "Add to Home Screen"
4. The app icon appears on the home screen — works like a native app

### Android (Chrome)
1. Open the URL in Chrome
2. Tap the menu (three dots)
3. Tap "Add to Home screen"
4. Or Chrome shows an install banner automatically

---

## App icons
The app uses emoji as placeholder icons. To use real icons:
1. Create PNG files: `public/icons/icon-192.png` and `public/icons/icon-512.png`
2. Rebuild: `npm run build`

You can generate icons at https://favicon.io or https://realfavicongenerator.net

---

## Features
- 📚 Library with search and filter (all / available / on loan)
- 📷 Barcode scanning via device camera (uses BarcodeDetector API)
- ⌨️ Manual ISBN / title search
- 🌐 Online lookup: Google Books + Open Library (DDC + LCC + synopsis + covers)
- 💾 Local storage via IndexedDB (works offline)
- ☁️ WebDAV sync (compatible with Android app database)
- ✏️ Edit and delete books
- 🌙 Dark mode only

## Browser compatibility
- iOS Safari 16+ ✅ (camera scanning requires iOS 17+ for BarcodeDetector)
- Android Chrome ✅
- Desktop Chrome/Edge ✅
- Firefox: manual entry only (no BarcodeDetector support)

## Note on barcode scanning
BarcodeDetector API is supported in Chrome/Edge and iOS 17+ Safari.
On unsupported browsers the camera tab shows a message and the manual
entry tab works fully.

## Shared database with Android app
Both apps use the same JSON format for WebDAV sync:
```json
{ "version": 1, "exported_at": "...", "books": [...] }
```
Configure both apps to point to the same Nextcloud folder and they
will share the same library automatically.
