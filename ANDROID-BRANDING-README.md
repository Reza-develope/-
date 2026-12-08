# Akatsuki Flashcard — Crimson Android Assets

This package includes the existing Akatsuki Flashcard v26 project with a new
Japanese Crimson Night visual identity.

## New assets
- `assets/icon-only.png` — 1024×1024 app icon
- `assets/icon-foreground.png` and `assets/icon-background.png` — Android adaptive icon layers
- `assets/splash.png` and `assets/splash-dark.png` — 2732×2732 splash artwork
- `assets/icons/*` — updated PWA icon sizes
- `assets/icon.svg` — updated favicon

## Build
Install dependencies, build the web bundle, add the Android platform, generate
native resources, sync Capacitor, then build the APK:

```bash
npm install
npm run build:web
npx cap add android
npx capacitor-assets generate --android
npx cap sync android
cd android
./gradlew assembleDebug
```

Android 12 and newer use the system splash screen layout, which centers the app
branding icon on a background; older Android versions can show the generated
splash artwork more fully.

## Update v2 (APK)
- Ikon: logo bulan sabit merah (`icon-only`, `icon-foreground`, `icon-background` putih) dipas ke safe zone adaptive icon.
- Splash native (`splash*.png`) & loading in-app (`assets/boot-cat.jpg` + teks ちょっと待ってください) memakai gambar kucing.
- `css/apk.css`: penyesuaian ukuran HP, notch, landscape, tablet.

## Update v3 (APK)
- Jarak kosong di atas dihapus (safe-area hanya dari env(), tidak dobel dengan inset Capacitor).
- Pengaturan > Penyimpanan di APK: hanya menampilkan penyimpanan terpakai.
- Cadangkan/CSV/deck: disimpan ke Download/Akatsuki lewat plugin native `native/AkatsukiFilesPlugin.java` (disalin workflow setelah `cap add android`).

## Update v4 (APK)
- Ruang kosong di atas: viewport-fit=cover dihapus & inset safe-area di CSS di-nol-kan (HP tertentu melaporkan inset notch padahal WebView sudah di bawah status bar). Android 15+: `adjustMarginsForEdgeToEdge: auto`.
- Cadangkan/CSV/deck: dialog "Simpan sebagai" Android (pilih folder & nama sendiri, tanpa izin penyimpanan) lewat plugin `native/AkatsukiFilesPlugin.java`.
- Plugin dipasang otomatis oleh hook `capacitor:sync:before` (`scripts/add-native.cjs`), jadi workflow lama pun cukup.

## Update v5 (APK)
- Ikon: latar `icon-background.png` kini hitam polos; bulan merah + awan + bintang putih (`icon-foreground.png`) diperkecil sedikit agar tidak terpotong masker bulat launcher. `icon-only`, `icons/*`, `splash*.png` juga berlatar hitam.
- Loading screen in-app: video `assets/boot-intro.mp4` (Celestial Moon Intro, 5 detik, tanpa suara) menggantikan gambar kucing. Layar loading hilang setelah video selesai dan aplikasi siap.
- Latar native (`capacitor.config.json`) dan splash Android 12+ dibuat hitam.

## Update v6 (APK)
- Loading screen in-app: video `assets/boot-intro.mp4` diubah ke 720×1280, 30 fps, H.264 Main (sebelumnya 1080×1920, 60 fps, High 4.2, 3,7 MB) supaya ringan dan lancar diputar di HP entry-level. Isi video sama dan tetap tanpa suara.
- `<video>` di loading screen diberi `poster` hitam, sehingga sebelum video mulai tidak lagi muncul placeholder bawaan browser (abu-abu dan melar).
- `FC.BUILD` di `index.html` dan `BUILD` di `sw.js` dinaikkan ke `2026.12.06-loading1` agar WebView mengambil berkas baru.

## Update v7 (APK)
- Loading screen in-app dihapus: markup `#boot`, CSS, dan script pengatur video dibuang dari `index.html`. Aplikasi langsung tampil setelah siap.
- Berkas `assets/boot-intro.mp4` dihapus dari source.
- `FC.BUILD` di `index.html` dan `BUILD` di `sw.js` dinaikkan ke `2026.12.06-noloader1`.
