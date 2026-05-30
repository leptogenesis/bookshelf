# BookShelf — build instructions

## Prerequisites

- Node.js 18+
- JDK 17  (`java -version` must show 17.x)
- Android Studio with Android SDK, Build Tools 34, NDK 25.1.8937393
- `ANDROID_HOME` set (e.g. export ANDROID_HOME=$HOME/Library/Android/sdk on macOS)
- React Native CLI:  `npm install -g react-native`

---

## Step 1 — Scaffold the native shell (one time only)

```bash
npx react-native@0.73 init bookshelf --version 0.73.4
```

This generates the full `android/` folder including the Gradle wrapper,
debug keystore, launcher icons, and Kotlin source files.

---

## Step 2 — Overlay this zip

Extract `BookShelfApp.zip` so its contents sit alongside the scaffold's files.
Copy everything from `BookShelfApp/` INTO `bookshelf/`, overwriting when asked:

```bash
cp -r BookShelfApp/src                          bookshelf/
cp    BookShelfApp/App.js                       bookshelf/App.js
cp    BookShelfApp/index.js                     bookshelf/index.js
cp    BookShelfApp/app.json                     bookshelf/app.json
cp    BookShelfApp/package.json                 bookshelf/package.json
cp    BookShelfApp/babel.config.js              bookshelf/babel.config.js

cp    BookShelfApp/android/app/build.gradle     bookshelf/android/app/build.gradle
cp    BookShelfApp/android/gradle.properties    bookshelf/android/gradle.properties
cp    BookShelfApp/android/app/src/main/AndroidManifest.xml  bookshelf/android/app/src/main/AndroidManifest.xml
cp    BookShelfApp/android/app/proguard-rules.pro            bookshelf/android/app/proguard-rules.pro
```

DO NOT copy android/settings.gradle or android/build.gradle —
leave those exactly as the scaffold generated them.

---

## Step 3 — Install JS dependencies

```bash
cd bookshelf
npm install
```

---

## Step 4 — Build a debug APK (quickest test — no keystore needed)

```bash
cd android
./gradlew assembleDebug
```

APK at: `android/app/build/outputs/apk/debug/app-debug.apk`

Install on a connected device:
```bash
adb install android/app/build/outputs/apk/debug/app-debug.apk
```

---

## Step 5 — Build a release APK (for real devices / distribution)

### 5a. Generate a signing keystore (one time only)

```bash
cd android/app
keytool -genkey -v \
  -keystore bookshelf-release.keystore \
  -alias bookshelf \
  -keyalg RSA -keysize 2048 -validity 10000
```

**Back up this file — you need it for every future update.**

### 5b. Set passwords in android/gradle.properties

Edit `android/gradle.properties` and replace the placeholders:
```
MYAPP_UPLOAD_STORE_FILE=bookshelf-release.keystore
MYAPP_UPLOAD_KEY_ALIAS=bookshelf
MYAPP_UPLOAD_STORE_PASSWORD=your_keystore_password
MYAPP_UPLOAD_KEY_PASSWORD=your_key_password
```

### 5c. Build

```bash
cd android
./gradlew assembleRelease
```

APK at: `android/app/build/outputs/apk/release/app-release.apk`

---

## Troubleshooting

**`SDK location not found`**
Create `android/local.properties`:
```
sdk.dir=/Users/yourname/Library/Android/sdk
```

**`INSTALL_FAILED_UPDATE_INCOMPATIBLE`**
Uninstall the existing debug version first:
```bash
adb uninstall com.bookshelf
```

**`NDK not found`**
Install NDK 25.1.8937393 via Android Studio → SDK Manager → SDK Tools → NDK (Side by side)

**`Duplicate class kotlin.collections`**
Add to `android/app/build.gradle` inside `dependencies {}`:
```groovy
implementation(platform("org.jetbrains.kotlin:kotlin-bom:1.8.0"))
```
