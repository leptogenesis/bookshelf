# BookShelf 📚

A personal book inventory app available as a native Android app and a Progressive Web App (PWA) for iOS and desktop browsers. Both versions share the same library database via WebDAV sync (e.g. Nextcloud).

---

## Features

- **Barcode scanning** — scan any book's ISBN barcode with your camera to instantly look it up
- **Online book lookup** — searches Google Books and Open Library automatically to retrieve:
  - Title, author, synopsis, cover image
  - Dewey Decimal Classification number
  - Library of Congress (LoC) call number
  - Publisher, publication date
- **Multiple editions** — when scanning an ISBN, choose from multiple editions (language, publisher) before adding
- **Manual entry** — add books manually by typing ISBN, title, or author
- **Library management** — browse, search, and filter your entire collection
- **Loan tracking** — mark books as on loan and record who borrowed them
- **Shelf location** — record where each book is physically located
- **Edit & delete** — update any book's information at any time
- **WebDAV sync** — sync your library to a Nextcloud (or any WebDAV) server so all your devices share the same database
- **Offline support** — works offline using a local cache; switches to read-only mode when the server is unreachable
- **Dark mode** — both apps use a refined dark theme

---

## Project structure

```
bookshelf/                          ← React Native Android app
├── App.js                          ← Entry point
├── index.js
├── package.json
├── babel.config.js
├── metro.config.js
├── android/                        ← Native Android build files
│   ├── app/build.gradle
│   ├── build.gradle
│   ├── gradle.properties           ← Add signing config here
│   └── app/src/main/
│       ├── AndroidManifest.xml
│       └── java/com/bookshelf/
└── src/
    ├── db/database.js              ← SQLite: all CRUD operations
    ├── services/
    │   ├── bookLookup.js           ← Google Books + Open Library cascade
    │   └── webdavSync.js           ← WebDAV download / upload / test
    ├── components/
    │   ├── theme.js                ← Light/dark color tokens
    │   └── ui.js                   ← Shared UI components
    ├── navigation/AppNavigator.js  ← Bottom tabs + stack navigators
    └── screens/
        ├── LibraryScreen.js        ← Book list with search and filters
        ├── ScanScreen.js           ← Camera scanner + manual entry
        ├── DetailScreen.js         ← Full book detail view
        ├── EditScreen.js           ← Edit all book fields
        └── SettingsScreen.js       ← Storage, WebDAV, API keys

BookShelfPWA/                       ← Progressive Web App (iOS + desktop)
├── index.html
├── package.json
├── vite.config.js
└── src/
    ├── main.js                     ← App entry + router
    ├── styles.css
    ├── db/database.js              ← IndexedDB storage
    ├── services/
    │   ├── bookLookup.js           ← Same API cascade as Android
    │   └── webdavSync.js           ← WebDAV sync for browser
    └── screens/
        ├── library.js
        ├── detail.js
        ├── edit.js
        ├── scan.js                 ← BarcodeDetector API
        └── settings.js
```

---

## Android app

### Prerequisites

- Node.js 18+
- JDK 17 (`java -version` must show 17.x)
- Android Studio with:
  - Android SDK Build Tools 34
  - Android SDK Platform 34
  - NDK 25.1.8937393 (install via SDK Manager → SDK Tools → NDK Side by side)
- `ANDROID_HOME` environment variable set
- React Native CLI: `npm install -g react-native`

### Setup

**1. Scaffold the native shell (one time only):**
```bash
npx react-native@0.73 init bookshelf --version 0.73.4
```

**2. Copy source files over the scaffold:**
```bash
cp -r src android App.js index.js package.json babel.config.js metro.config.js bookshelf/
```

**3. Install JS dependencies:**
```bash
cd bookshelf
npm install
```

**4. Create a release signing keystore (one time only):**
```bash
cd android/app
keytool -genkey -v \
  -keystore bookshelf-release.keystore \
  -alias bookshelf \
  -keyalg RSA -keysize 2048 -validity 10000
```
⚠️ Keep this file safe — you need it for every future update. Never commit it to git.

**5. Set signing passwords in `android/gradle.properties`:**
```
MYAPP_UPLOAD_STORE_FILE=bookshelf-release.keystore
MYAPP_UPLOAD_KEY_ALIAS=bookshelf
MYAPP_UPLOAD_STORE_PASSWORD=your_password
MYAPP_UPLOAD_KEY_PASSWORD=your_password
```

**6. Bundle the JavaScript:**
```bash
cd bookshelf
mkdir -p android/app/src/main/assets
npx react-native bundle \
  --platform android \
  --dev false \
  --entry-file index.js \
  --bundle-output android/app/src/main/assets/index.android.bundle \
  --assets-dest android/app/src/main/res
```

**7. Build the APK:**
```bash
cd android
./gradlew assembleRelease
```

Output: `android/app/build/outputs/apk/release/app-release.apk`

**8. Install on device:**
```bash
adb install android/app/build/outputs/apk/release/app-release.apk
```
Or copy the APK to your phone and install manually (requires "Install from unknown sources" enabled).

### Debug build (no keystore needed)
```bash
cd android
./gradlew assembleDebug
adb install app/build/outputs/apk/debug/app-debug.apk
```

### Troubleshooting

| Error | Fix |
|---|---|
| `SDK location not found` | Create `android/local.properties` with `sdk.dir=/path/to/Android/Sdk` |
| `NDK not found` | Install NDK 25.1.8937393 via Android Studio SDK Manager |
| `Gradle version` error | Edit `android/gradle/wrapper/gradle-wrapper.properties` — set `gradle-8.4-all.zip` |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | Run `adb uninstall com.bookshelf` first |
| `Cannot read property getItem` | Run `rm -rf node_modules && npm install` |

---

## PWA (iOS, desktop, Android browser)

### Prerequisites
- Node.js 18+

### Local development
```bash
cd BookShelfPWA
npm install
npm run dev
```
Open http://localhost:5173

### Build & deploy

```bash
cd BookShelfPWA
npm run build
# Output in dist/
```

**Deploy to Vercel (free, recommended):**
```bash
npm install -g vercel
vercel
```

**Deploy to Netlify (free):**
Go to netlify.com → drag and drop the `dist/` folder.

**Deploy to your own server:**
Copy `dist/` contents to your web root. For Nginx add:
```nginx
location / { try_files $uri $uri/ /index.html; }
```

### Adding to home screen

**iPhone (iOS Safari):**
1. Open the app URL in Safari
2. Tap Share → "Add to Home Screen"

**Android Chrome:**
1. Open the app URL in Chrome
2. Tap menu → "Add to Home screen"

### Browser compatibility

| Browser | Scanning | Manual entry |
|---|---|---|
| iOS Safari 17+ | ✅ | ✅ |
| iOS Safari 16 | ❌ (use manual) | ✅ |
| Android Chrome | ✅ | ✅ |
| Desktop Chrome/Edge | ✅ | ✅ |
| Firefox | ❌ (use manual) | ✅ |

---

## API keys

Both apps support optional API keys configured in Settings:

| Key | Required | Where to get |
|---|---|---|
| Google Books | Recommended | [console.cloud.google.com](https://console.cloud.google.com) → Enable Books API → Create API key. Free tier: 1000 requests/day |
| ISBNdb | Optional | [isbndb.com](https://isbndb.com) — paid, provides additional metadata |

Without a Google Books key the app falls back to Open Library only, which still provides good metadata.

---

## WebDAV sync

Both the Android app and PWA are compatible with the same WebDAV database.

**Supported servers:** Nextcloud, ownCloud, Synology DSM, any standard WebDAV server.

**Nextcloud URL format:**
```
https://your-server/remote.php/dav/files/YOUR_USERNAME/
```

The database is stored at `/bookshelf/library.json` on the server. Create the `bookshelf` folder manually in Nextcloud before first upload.

**Sync behaviour:**
- On app launch, the latest database is downloaded from the server
- After every add, edit, or delete, the database is uploaded automatically
- If the server is unreachable, the app loads from a local cache in read-only mode

---

## License

MIT
