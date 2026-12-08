# 赤月 Flashcard — Belajar Bahasa Jepang

Aplikasi flashcard bahasa Jepang (Irodori A1 – A2.2, kanji, kosakata tematik) yang jalan murni di browser:
tanpa server, tanpa build, tanpa framework. Bisa dibuka langsung dari `index.html`, di-host di GitHub Pages,
dan dipasang di layar utama HP sebagai aplikasi (PWA, bisa offline).

## Yang ada di dalamnya

- **Jadwal ulang FSRS-7.** Setiap kartu punya jadwal sendiri (sistem yang sama dengan Anki modern, generasi terbaru).
  Kamu menilai kartu dengan **Lagi / Sulit / Bagus / Mudah**, dan aplikasi menghitung kapan kartu itu perlu muncul lagi
  supaya kamu mengingatnya pada kira-kira 90% (bisa diubah di Pengaturan).
- **Sesi harian ala Anki.** Kartu langkah-belajar → kartu jatuh tempo (yang paling hampir lupa dulu) → kartu baru,
  dengan batas harian global (baru 20, ulasan 200) dan tombol "Belajar lebih" kalau mau lanjut. Ada Batal (undo),
  Tunda sampai besok, Bintang, dan kartu susah (leech) otomatis diberi ⭐.
- **Latihan bebas (cram).** Mengulang deck tanpa mengubah jadwal.
- **Deck dimuat per bagian.** Isi kartu dipecah jadi 62 berkas kecil yang baru diunduh saat dibutuhkan,
  bukan satu berkas 1,4 MB yang dimuat di awal.
- **Deck Saya: bikin deck sendiri tanpa coding.** Siswa bisa membuat, mengubah, menghapus, dan membagikan deck langsung dari web
  (satu per satu, tempel dari Excel/WhatsApp, atau impor `.txt`/`.csv`). Deck buatan sendiri memakai mesin yang sama dengan deck
  bawaan: jadwal FSRS-7, sesi harian, bintang, statistik, offline, dan cadangan. Lihat [Deck Saya](#deck-saya-siswa-bikin-deck-sendiri).
- **Pilihan ganda & Bunpou.** Kuis pilihan ganda dengan skor terbaik tersimpan, plus latihan tata bahasa A1/A2/A2.2.
- **Buku Bunpou.** Penjelasan tata bahasa Irodori yang gampang, per pola: intinya, rumus, penjelasan, contoh bersuara, dan jebakan yang
  sering terjadi. Sekarang berisi A2 (初級1) Bab 13–18 dan A2.2 (初級2) Bab 1–18. Lihat [Buku Bunpou](#buku-bunpou-penjelasan-gampang-per-pola).
- **Statistik.** Heatmap 20 minggu, perkiraan ulasan ke depan, sebaran status kartu, retensi 30 hari vs target, sebaran jawaban.
  Setiap grafik punya versi tabel.
- **Furigana, arah kartu (JP→ID / ID→JP), mode gelap, suara, getar** — semuanya di Pengaturan.
- **Penyimpanan di IndexedDB** dengan cadangan JSON/CSV, dan migrasi otomatis dari versi lama.

## Menjalankan di komputer sendiri

Cara paling mudah: dobel-klik `index.html`. Semua berjalan lewat `file://` (tanpa module ES).
Yang tidak aktif lewat `file://` hanya mode offline (service worker) dan pemasangan sebagai aplikasi.

Untuk meniru kondisi sebenarnya, jalankan server kecil di folder ini:

```bash
python -m http.server 8080      # lalu buka http://localhost:8080
# atau
npx serve .
```

## Memasang di GitHub Pages

1. Buat repo baru, upload seluruh isi folder ini (`index.html` harus berada di akar repo).
2. Settings → Pages → Source: *Deploy from a branch* → branch `main`, folder `/ (root)`.
3. Buka `https://<username>.github.io/<nama-repo>/`.

Semua alamat berkas di aplikasi bersifat relatif, jadi tidak perlu pengaturan tambahan walau repo ada di sub-folder.

### Setiap kali mengubah isi atau kode, naikkan versi

Browser menyimpan salinan berkas supaya aplikasi cepat dan bisa offline. Agar pengguna mendapat berkas terbaru:

```bash
node tools/bump-build.js            # versi otomatis dari tanggal dan jam
node tools/bump-build.js 2026.12.1  # atau tentukan sendiri
```

Perintah ini mengganti nomor versi di `index.html` dan `sw.js` sekaligus. Pengguna akan melihat
"Versi baru siap dipakai." saat membuka aplikasi lagi. Progres belajar mereka tidak tersentuh.

## Format teks kartu (Deck Saya)

Di formulir kartu, kolom **Tulisan Jepang**, **Arti**, **Contoh kalimat**, dan **Arti contoh** adalah penyunting teks berformat. Pilih sebagian teks
(mis. 毎日), lalu ketuk **B** tebal, **I** miring, **U** garis bawah, **stabilo** (5 warna lewat tombol panah), **hapus format**, atau **urungkan/ulangi**.
Format hanya berlaku pada teks yang dipilih, tersimpan permanen, ikut cadangan, dan tampil saat belajar.

- Teks kartu tetap teks biasa; rentang format disimpan terpisah di kunci `uf:<id deck>` (`js/core/richtext.js`). Tidak ada HTML yang disimpan,
  dan data cadangan/impor divalidasi ulang setiap dimuat. Kartu lama tanpa format berjalan seperti biasa.
- Stabilo manual (pastel) dan sorotan otomatis kata yang dipelajari di contoh kalimat (merah transparan) tidak pernah bersarang; di huruf yang sama stabilo manual menang.
- Tes: `node tools/test-richtext.js` (inti, penyimpanan, keamanan) dan `python3 tools/qa-richtext.py` (Chromium sungguhan: seleksi, IME, tempel, simpan, tampilan belajar).

- Pratinjau kartu (di atas formulir) ikut menampilkan format secara langsung, termasuk saat mengetik dengan IME Jepang.

## Cadangan dan pemulihan

Pengaturan → Data dan cadangan. Cadangan baru berupa **satu berkas `.zip`** (bisa dibuka di HP/komputer mana pun): `manifest.json` (daftar isi), `data.json` (jadwal FSRS, riwayat, bintang,
deck buatan sendiri beserta ID kartunya, info tambahan, format teks, skor kuis, pengaturan, progres bunpou), dan `media/` (gambar kartu sebagai berkas biner, bukan base64).
Kode: `js/core/backup.js` (paket), `js/core/store.js` (`importJSON`, `previewImport`).

- **Dibuat lalu diperiksa ulang.** Sebelum ditawarkan untuk disimpan, paket dibaca ulang dan dicocokkan dengan data sumber. Cadangan yang tidak bisa dipulihkan tidak pernah disodorkan. Gambar yang gagal terbaca membatalkan cadangan (tidak ada lagi cadangan "tanpa gambar" diam-diam).
- **Diperiksa sebelum memulihkan.** Struktur zip, CRC semua berkas, manifest, kecocokan jumlah, jenis gambar. Ditampilkan nama, ukuran, tanggal, versi aplikasi, dan isi. Berkas terpotong, rusak, bukan cadangan, atau dari versi aplikasi lebih baru ditolak dengan pesan yang jelas, tanpa mengubah data.
- **Konfirmasi sebelum menimpa.** "Gabung" (yang lebih baru menang, tidak ada yang dihapus) atau "Ganti" (menimpa), masing-masing dengan rincian angka dan peringatan.
- **Konsisten.** Gambar ditulis lebih dulu (hanya menambah); jadwal, riwayat, bintang, deck, dan pengaturan ditulis dalam satu transaksi (semua atau tidak sama sekali); memori diganti hanya setelah berhasil. Sesudahnya hasil diverifikasi (kartu, deck, gambar, info, format).
- **Deck yang tidak ada di cadangan tidak hilang.** Pada "Ganti", deck buatan sendiri yang hanya ada di perangkat tetap utuh bersama jadwal, riwayat, bintang, dan statusnya di sesi harian.
- **Cadangan lama tetap bisa dipulihkan:** JSON v2 (dengan atau tanpa gambar base64) dan cadangan SRS versi awal. Pada cadangan lama (tanpa penanda `features`), gambar/info/format yang sudah ada di perangkat tidak dibuang.
- **Kapasitas.** Zip dibaca per bagian (Blob.slice) dan disusun dari potongan Blob, bukan string raksasa. Di APK, berkas dititipkan ke native per potongan 192 KB; ruang kosong diperiksa dulu. Batas ruang gambar (250 MB) dan perkiraan ruang kosong diperiksa sebelum memulihkan.
- APK: plugin `native/AkatsukiFilesPlugin.java` kini bisa menulis berkas biner. APK lama otomatis menawarkan cadangan JSON sampai APK dibangun ulang.
- Tes: `node tools/test-backup.js` (logika, tanpa menyentuh data pengguna) dan `python3 tools/qa-backup.py` (Chromium sungguhan, profil kosong baru).
## Cari & Filter kartu (Deck Saya)

Di editor deck, kolom cari dan tombol **Filter** ada satu baris di atas daftar kartu (kolom cari menempel di atas saat menggulir; hasil langsung digulir ke bawahnya).

- **Cari di**: tulisan utama, cara baca, arti, contoh kalimat (beserta artinya), catatan & mnemonic (termasuk keterangan tambahan), dan tag. Tanpa pilihan, semua kolom dicari (sinonim/antonim ikut).
- Beberapa kata dipisah spasi = semuanya harus ketemu. `"dalam kutip"` = frasa. `#n5` = hanya mencari tag. Huruf besar/kecil, lebar penuh/setengah, dan hiragana/katakana dianggap sama.
- **Filter** (bisa digabung): jenis kata (salah satu, termasuk "Tidak diisi"), tag/kategori (salah satu atau semua), dan status belajar (Baru / Dipelajari / Dikuasai, dari jadwal FSRS arah kartu yang sedang dipakai). Antar-kelompok harus terpenuhi semuanya. Deck buatan sendiri tidak punya "level", jadi tag berfungsi sebagai kategori dan status belajar sebagai tingkat belajar.
- Lencana di tombol Filter, chip filter aktif (ketuk × untuk lepas satu), **Reset filter** (tidak menghapus kata cari), jumlah hasil ("12 dari 340 kartu cocok"), dan empty state dengan tombol Reset filter / Hapus pencarian. Baris hasil menunjukkan kolom tersembunyi tempat kata ketemu (mis. "Contoh kalimat: …").
- Cepat: indeks (teks terlipat per kolom) dibangun **sekali per perubahan isi deck**, bukan tiap ketikan; daftar tetap dimuat bertahap (40 baris per halaman). Pencarian hanya membaca: tidak mengubah kartu, id, atau jadwal FSRS, dan tidak menulis apa pun ke penyimpanan.
- Kode: `js/core/cardsearch.js` (logika, tanpa DOM) dan bagian "Cari & Filter" di `js/ui/mydecks.js`.
- Tes: `node tools/test-cardsearch.js` (125 pemeriksaan: tiap kriteria, kombinasi, kartu lama, hanya-baca, kecepatan 3000 kartu) dan `python3 tools/qa-cardsearch.py` (Chromium sungguhan, HP 390/360px, mode gelap, 3000 kartu).

## Struktur folder

```
index.html              cangkang aplikasi (pemuatan skrip, versi BUILD)
manifest.webmanifest    metadata PWA (nama, ikon, pintasan)
sw.js                   service worker (offline)
assets/                 ikon bulan merah (SVG + PNG)
bunpou/                 tiga halaman latihan tata bahasa (A1, A2, A2.2)
css/                    tokens.css (warna, huruf, mode gelap) · base.css (komponen) · screens.css (layar) · study.css (layar belajar bergaya sakura) · createdeck.css (penyempurnaan visual Create Deck)
data/
  manifest.js           daftar grup, deck, dan kuis (tanpa isi kartu)
  locks.js              gembok deck dan kuis
  decks/*.js            isi kartu, satu berkas per deck (dimuat saat dibutuhkan)
  quiz/*.js             isi soal pilihan ganda, satu berkas per kuis
  buku/index.js         daftar level dan bab Buku Bunpou
  buku/<level>_<nn>.js  isi Buku Bunpou, satu berkas per bab (dimuat saat bab dibuka), mis. a22_01.js
js/core/                mesin: util, deckpack (paket deck .akdeck), backup (paket cadangan .zip), cardsearch (cari & filter kartu), richtext (format teks kartu), fsrs, scheduler, store (IndexedDB), data, session, furigana, tts, userdecks (deck buatan pengguna), buku (pemuat Buku Bunpou)
js/ui/                  tampilan: app (rute, tema), kit (komponen), richedit (penyunting teks berformat), cardface (isi sisi kartu), cardpreview (pratinjau kartu di formulir), home, decks, cardmanage (kelola kartu: seret-urut, pilih banyak, Urungkan), mydecks (editor Deck Saya), deckio (impor/ekspor paket deck), study, practice, buku (Buku Bunpou), stats, settings
tools/                  skrip pembangun dan tes (tidak ikut dimuat browser)
```

## Menambah atau mengubah deck

Setiap deck punya dua bagian: satu entri di `data/manifest.js` dan satu berkas kartu di `data/decks/`.

1. **Berkas kartu** `data/decks/nama_deck.js`:

   ```js
   FC.defineShard("nama_deck", {
     "nama_deck": [
       { front: "段ボール", back: "だんボール", backSub: "kardus" },
       { front: "ごみ",     back: "ごみ",       backSub: "sampah" }
     ]
   });
   ```

   `front` = tulisan Jepang (kanji), `back` = cara baca, `backSub` = arti. Kartu kosakata/bunpou boleh menambah
   `level`, `type`, `example`, `exampleMeaning`.

2. **Entri** di `FC.manifest.decks` pada `data/manifest.js`, misalnya
   `{ id: "nama_deck", group: "a1", title: "Judul", sub: "Keterangan", shard: "nama_deck", count: 0 }`.
3. Jalankan `node tools/update-counts.js` untuk mengisi `count` otomatis, lalu `node tools/bump-build.js`.

Deck gabungan memakai `children: ["id_a", "id_b"]` sebagai pengganti `shard`; kartu dari anak-anaknya digabung
dan duplikat (depan + baca sama) dibuang. Ketentuan kolom lainnya (`parent`, `pack`, `patch`, `soon`, `keywords`)
ada di komentar kepala `data/manifest.js`.

**Identitas kartu.** Setiap kartu dikenali dari isi tulisan depan dan belakangnya (bukan dari nomor urut atau nama deck).
Artinya kartu yang sama di dua deck memakai satu jadwal belajar, dan menyisipkan kartu di tengah deck tidak merusak progres.
Konsekuensinya: kalau kamu mengubah tulisan `front` atau `back` sebuah kartu, ia dianggap kartu baru. Mengubah `backSub` (arti) aman.

## Deck Saya: siswa bikin deck sendiri

Siapa pun yang memakai aplikasi bisa membuat deck sendiri langsung dari web, tanpa coding dan tanpa minta ke pemilik situs.
Deck buatan sendiri memakai mesin yang sama dengan deck bawaan (jadwal FSRS-7, sesi harian, bintang, statistik, mode offline).

**Cara pakai (untuk siswa)**

1. Buka tab **Deck** → bagian **Deck Saya** → **Buat deck**, lalu beri nama.
2. Isi kartunya dengan salah satu cara:
   - **Satu per satu** di editor: tulisan Jepang → cara baca → arti, Enter untuk pindah kolom. Cara baca boleh dikosongkan
     kalau katanya hanya hiragana/katakana (otomatis diisi sama dengan tulisannya).
   - **Tempel banyak**: tempel daftar dari catatan, WhatsApp, Excel, atau Google Sheets. Pratinjau menunjukkan kartu yang akan masuk
     dan baris yang tidak terbaca beserta alasannya.
   - **Impor deck dari teks** (di tab Deck): sama, tetapi langsung membuat deck baru. Bisa juga memilih berkas `.txt` atau `.csv`.
3. Deck baru otomatis ikut sesi harian di Beranda (bisa dimatikan di editor). Kartu bisa diubah lagi kapan saja,
   termasuk dari menu ⋯ di tengah sesi belajar.
4. **Bagikan deck** menghasilkan teks untuk dikirim lewat WhatsApp; penerima cukup memakai *Impor deck dari teks*.

**Format teks tempelan** (satu kartu per baris, pemisah dikenali otomatis):

```
# Deck: Kosakata kantor
# Keterangan: Bab 5
会社 | かいしゃ | perusahaan
ごみ | ごみ | sampah
食べる | たべる | makan | 毎日ごはんを食べます。 | Saya makan nasi setiap hari. | verb
```

- Kolom: `tulisan Jepang | cara baca | arti | contoh kalimat | arti contoh | jenis kata`. Hanya dua yang pertama wajib:
  dua kolom dibaca `tulisan Jepang | arti`.
- Jenis kata yang dikenal: `noun`, `verb`, `i-adj`, `na-adj`, `pronoun`, `adjective`, `kanji`.
- Pemisah: `|` (atau `｜`), Tab (hasil salin dari Excel/Google Sheets), titik koma atau koma (CSV), dan tabel Markdown.
  Baris yang diawali `#` diabaikan; `# Deck:` dan `# Keterangan:` mengisi nama deck. Baris yang tidak terbaca dilewati dan dijelaskan di pratinjau.
- Kartu yang persis sama (tulisan, cara baca, arti) di dalam satu deck dilewati.

**Batas**: 100 deck; 3.000 kartu per deck; nama deck 60 karakter, keterangan 80, tulisan Jepang 100, cara baca 150,
arti 300, contoh kalimat dan artinya masing-masing 300; satu tempelan maksimal 600.000 karakter.

**Di balik layar**

- Setiap deck disimpan sebagai satu entri `ud:<id>` di tabel `kv` IndexedDB (skema database tidak berubah).
  Kodenya ada di `js/core/userdecks.js` (data, penyimpanan, pembaca teks) dan `js/ui/mydecks.js` (tampilan).
- Kartu punya nomor tetap `<id deck>.<urutan>`, jadi **mengubah tulisan sebuah kartu tidak mengulang jadwalnya**
  (beda dengan deck bawaan yang mengenali kartu dari isinya). Menghapus kartu atau deck ikut menghapus jadwal dan bintangnya;
  tombol **Urungkan** mengembalikan semuanya.
- **Informasi tambahan (opsional)**: di formulir kartu ada bagian *Informasi tambahan* yang tertutup secara bawaan, berisi catatan pribadi,
  mnemonic, sinonim, antonim, tag (chip yang bisa ditambah/dihapus), dan keterangan. Semua kolom boleh kosong. Saat belajar, isinya muncul
  di sisi jawaban sebagai bagian yang bisa dibuka (tertutup dulu). Disimpan di entri `ux:<id deck>` yang sama dengan gambar (`kartu.x`),
  bukan di `ud:`, jadi kartu lama tidak berubah bentuk dan ID serta jadwal FSRS tidak tersentuh. Ikut cadangan JSON; tidak ikut teks Bagikan deck.
- **Pratinjau kartu langsung**: di atas formulir kartu (tambah dan ubah) ada panel *Pratinjau kartu* dengan tombol **Depan / Belakang**.
  Kartunya digambar oleh `FC.face.build` (`js/ui/cardface.js`), renderer yang sama dengan layar belajar, jadi furigana, sorotan contoh,
  gambar, mnemonic, catatan, dan informasi tambahan tampil persis seperti saat dipelajari; `js/ui/cardpreview.js` hanya panel pembungkusnya
  (dan bisa dipakai ulang di layar lain: `FC.cardPreview.create({ get: function () { return isianMentah; } })`). Pratinjau mengikuti setiap
  ketikan, kolom yang masih kosong diberi keterangan redup, dan tidak ada yang tersimpan sampai *Tambah kartu* / *Simpan* ditekan.
  Panel bisa dibuka/ditutup (di HP tertutup dulu; pilihan terakhir diingat) dan tidak butuh internet.
- Apa pun yang dibaca dari penyimpanan atau berkas cadangan dibersihkan lagi (karakter kontrol, batas panjang), dan isi kartu hanya
  ditampilkan sebagai teks, jadi tulisan yang berisi kode HTML tidak dijalankan.
- Deck buatan sendiri **ikut cadangan JSON**. Pulihkan → *Gabung* menambahkan deck dari cadangan (yang lebih baru menang);
  *Ganti* menghapus progres lebih dulu, tetapi deck yang hanya ada di perangkat itu tetap dipertahankan.
  *Hapus semua progres* tidak menghapus deck buatan sendiri, hanya jadwal belajarnya.
- Deck hanya ada di browser pemakainya. Kalau sebuah deck bagus ingin dijadikan deck resmi untuk semua siswa,
  minta pembuatnya memakai **Bagikan deck**, lalu masukkan teksnya sebagai deck bawaan (bagian di atas).

## Impor & ekspor deck lanjutan (paket .akdeck)

Untuk membagikan **satu deck lengkap** ke orang lain tanpa kehilangan isi. Tanpa server, tanpa internet: cukup kirim berkasnya (WhatsApp, Drive, kabel, dll.).
Ini hanya pertukaran deck; **cadangan seluruh aplikasi** (Pengaturan → Unduh cadangan) tidak berubah.

**Cara pakai**

- **Ekspor**: buka deck buatan sendiri → menu ⋯ → *Bagikan deck* → **Ekspor paket (.akdeck)**. Opsi *Sertakan gambar* bisa dimatikan untuk berkas yang lebih kecil.
  Di bawahnya (*Bagikan sebagai teks saja*) format teks lama tetap ada: salin, unduh `.txt`, kirim.
- **Impor**: tab Deck → Deck Saya → **Impor deck** → *Dari berkas di perangkat* (atau *Tempel teks*, alur lama). Aplikasi memeriksa berkas lebih dulu dan menampilkan
  nama dan keterangan deck, jumlah kartu/gambar/kartu berformat/kartu berinformasi tambahan, ukuran berkas, peringatan, dan isi kartu (ketuk kartu untuk membuka bacaan,
  contoh, gambar, mnemonic, catatan, tag). Tidak ada yang tersimpan sampai kamu menekan **Impor deck** dan menyetujui konfirmasi.
- Berkas `.txt`, `.csv`, `.tsv`, `.md` yang dipilih lewat *Impor deck* otomatis diarahkan ke alur impor teks lama. Jenis berkas dilihat dari isinya, bukan nama.

**Yang dibawa paket**: nama dan keterangan deck; semua kartu; tulisan, cara baca, arti, contoh kalimat dan artinya, jenis kata; format teks (tebal, miring, garis bawah, stabilo
berwarna); gambar depan/belakang; mnemonic, catatan, sinonim, antonim, tag, keterangan. **Tidak ikut**: jadwal belajar (FSRS), bintang, riwayat, pengaturan.

**Format berkas.** `.akdeck` adalah ZIP biasa (bisa dibuka dengan aplikasi ZIP mana pun):

```
manifest.json   format "akatsuki-deck", versi, pembuat (build), tanggal ekspor, judul, hitungan
deck.json       {format, version, deck:{title, sub, created, updated}, images:{i0001:{file, type, w, h, size}}, cards:[{front, back, backSub, example?, exampleMeaning?, type?, fmt?, info?, img?:{f,b}}]}
images/i0001.webp|jpg|png   gambar apa adanya
README.txt      penjelasan singkat (diabaikan saat impor)
```

`fmt` memakai rentang yang sama dengan penyimpanan lokal (`[mulai, akhir, topeng, warna]`), `info` = `{note, mnemonic, syn, ant, tags[], remark}`, `img.f/b` = kunci di `images`.
Versi format sekarang 1; paket dari versi yang lebih baru ditolak dengan pesan untuk memperbarui aplikasi. Kolom yang tidak dikenal diabaikan.

**Keamanan dan batas** (berkas dari orang lain tidak dipercaya): berkas maks. 120 MB; maks. 6.300 entri; deck.json maks. 16 MB setelah dikembang; gambar maks. 2 MB per gambar dan
mengikuti jatah 250 MB di perangkat; maks. 3.000 kartu per deck dan 100 deck; entri yang mengembang lebih dari 200x ditolak (zip bomb). Nama entri berbahaya (`..`, `\`, awalan `/`)
atau ganda, entri terenkripsi, ZIP64, dan kompresi selain simpan/deflate ditolak. CRC32 tiap entri diperiksa. Gambar dikenali dari isinya (hanya WebP, JPEG, PNG; SVG ditolak).
Semua teks, format, dan informasi dibersihkan ulang lewat aturan Deck Saya. Berkas terpotong, rusak, atau bukan paket menghasilkan pesan yang jelas dan tidak mengubah apa pun.
Gambar yang rusak/hilang tidak menggagalkan paket: kartunya tetap masuk tanpa gambar itu, disertai peringatan.

**Duplikasi dan tidak menimpa.** Impor selalu membuat deck **baru**. Bila ada deck bernama sama atau minimal separuh kartunya (tulisan, bacaan, arti) sama, pratinjau
memberi peringatan, nama diberi nomor ("Judul (2)") dan konfirmasi menyebut kemiripannya. Gambar disimpan lebih dulu; bila ada yang gagal (mis. penyimpanan penuh),
semua dibatalkan dan tidak ada deck setengah jadi.

**Di balik layar**: `js/core/deckpack.js` (ZIP tanpa pustaka, inflate JS bila `DecompressionStream` tidak ada, validasi, bangun, baca, pasang, pembanding duplikat),
`js/ui/deckio.js` (menu impor, pratinjau, bagian ekspor), tambahan kecil di `userdecks.js` (`importDeck`, `signatures`), `media.js` (`bytes`, `addImported`), `kit.js`
(`UI.pickBinary`, `UI.download` menerima byte) dan `native/AkatsukiFilesPlugin.java` (menulis byte lewat base64; **bangun ulang APK** agar ekspor paket jalan di APK).
Tes: `node tools/test-deckpack.js` (123 pemeriksaan, tanpa paket tambahan) dan `python3 tools/qa-deckio.py` (Chromium: ekspor, impor di "perangkat lain", pratinjau, duplikat, berkas rusak, CSV/teks lama).
## Kelola kartu (Deck Saya)

Di editor deck, di atas daftar kartu ada dua tombol kecil: **Pilih** dan **Urutkan** (atau tekan lama sebuah kartu untuk langsung memilih). Panel lain disembunyikan saat mode aktif, dan tombol Kembali Android keluar dari mode dulu.

- **Pilih**: ketuk kartu (atau *Pilih semua*; yang dipilih ditampilkan di bilah atas, "N kartu dipilih"). Bilah bawah: **Duplikat**, **Pindah** (ke deck pengguna lain), **Hapus**.
- **Duplikat**: salinan di belakang sumbernya, ID baru, isi lengkap (teks, contoh, format, informasi tambahan, gambar). Jadwal FSRS dan bintang **tidak** disalin; salinan bebas dari sumber (gambar dibagi lewat id media yang tak pernah diubah di tempat).
- **Hapus**: selalu minta konfirmasi (menyebut jumlah dan berapa yang punya jadwal belajar, termasuk yang tersembunyi oleh pencarian). Sesudahnya baris **Urungkan** menetap di bawah (tidak hilang sendiri) dan memulihkan posisi, jadwal, dan bintang. Gambar tidak pernah dihapus langsung; `FC.media.gc` hanya membuang gambar yang tak dipakai kartu mana pun, jadi gambar bersama aman. Menghapus satu kartu dari lembar ubah juga bisa diurungkan, dan minta konfirmasi bila kartunya sudah dipelajari.
- **Pindah**: kartu yang sama berpindah deck, **ID tetap** sehingga jadwal, riwayat, dan bintang ikut utuh. Karena ID memuat id deck asal, di rekaman `ud:` deck tujuan kartu itu diberi penanda `o` (deck asal); hanya ID asing yang bertanda `o` cocok yang diterima saat memuat, dan satu ID tidak pernah hidup di dua deck (yang kedua diberi ID baru). Versi aplikasi lama menganggap kartu bertanda itu ID rusak dan memberinya ID baru (jadwalnya terlepas), jadi hindari memuat data baru di versi lama.
- **Urutkan**: seret gagang ⠿ (jari, stilus, mouse; menggulung otomatis di tepi), atau tombol ▲ ▼ (fokus tetap di tombol sehingga bisa ditekan berulang), atau ketuk nomor untuk "pindah ke nomor…" di deck besar. Urutan = urutan larik `cards` di rekaman `ud:` (tanpa skema baru) dan dipakai untuk urutan kartu baru di sesi belajar.

Kode: aturan data di `js/core/userdecks.js` (`duplicateCards`, `removeCards`, `moveCards`, `reorderCard`, `moveTargets`, semuanya mengembalikan `undo()`), alat tampilan di `js/ui/cardmanage.js`, penyambungan di `js/ui/mydecks.js`.

## Buku Bunpou: penjelasan gampang per pola

Dibuka dari **Latihan → Buku Bunpou**. Daftar bab → ketuk satu bab → baca ringkasannya, lalu geser per pola dengan tombol bawah
(atau panah kiri/kanan di keyboard). Tiap pola berisi: **Intinya** (satu kalimat), **Rumus** (bagian tetap berwarna merah, bagian yang
diisi berwarna abu), tabel bentuk bila perlu, **Penjelasan**, 4–6 **Contoh** (ada tombol suara, terjemahan, dan bagian pola disorot),
**Awas!** (kesalahan yang sering terjadi), dan tombol **Tandai sudah paham**. Tombol **ふ** menyalakan furigana, ada kotak cari
(nama pola, kata kunci, arti, atau “bab 4”). Contoh kalimat dan penjelasannya ditulis sendiri, bukan salinan buku pelajaran.

**Menambah bab** (misalnya Bab 13 untuk A2.2):

1. Salin `data/buku/a22_01.js` menjadi `data/buku/a22_13.js`, ubah `n: 13` lalu isi judul, “bisa”, dan pola-polanya. Format penandanya
   dijelaskan di kepala berkas `a22_01.js`: `漢字[よみ]` untuk furigana (setiap kanji harus punya bacaan), `{sorot}`, `**tebal**`,
   `「kutipan Jepang」`; di rumus, token berawalan `=` adalah bagian tetap.
2. Tambahkan angka bab ke daftar `babs` level itu di `data/buku/index.js`.
3. Jalankan `node tools/verify-buku.js` (struktur, kanji tanpa furigana, kurung tak seimbang, jumlah baris contoh vs terjemahan,
   bacaan yang tidak cocok dengan mesin furigana). Tambahkan `--list` untuk mencetak semua kalimat beserta bacaan kana-nya supaya
   bisa dibaca ulang.
4. `node tools/bump-build.js` supaya pengguna mendapat versi terbaru.

**Menambah level baru** (misalnya A2 atau A1): tambahkan satu objek di `levels` pada `data/buku/index.js`
(`id` huruf kecil/angka, `title`, `sub`, `total` bab, `babs` yang sudah ada) dan berkas `data/buku/<id>_<nn>.js`
yang memanggil `FC.defineBuku('<id>', { n: … })`. Tidak ada kode lain yang perlu diubah.

## Gembok deck dan kuis

Diatur di `data/locks.js`. Ini **gembok lunak di sisi browser**: password dan isi deck tetap bisa dibaca lewat View Source,
jadi cukup untuk membatasi iseng, bukan untuk menyimpan rahasia. Deck yang terkunci tidak ikut sesi harian
kecuali sudah dibuka pada sesi halaman itu.

## Data belajar, cadangan, dan migrasi

- Progres disimpan di **IndexedDB** (`akatsuki-fc`) di browser masing-masing: jadwal tiap kartu, riwayat jawaban,
  kartu bintang, batas harian. Pengaturan kecil ada di `localStorage`.
- Deck buatan sendiri (Deck Saya) ada di tabel `kv` yang sama dan ikut dalam cadangan JSON.
- Tanda “sudah paham” di Buku Bunpou ada di `localStorage` (kunci `bunpou:buku`) dan ikut dalam cadangan JSON.
- **Pengaturan → Data dan cadangan** menyediakan cadangan JSON (bisa digabung atau menimpa) dan riwayat CSV.
  Progres hanya ada di perangkat itu; pindah HP atau hapus data situs berarti hilang kalau belum dicadangkan.
- Pengguna versi lama dimigrasi otomatis saat pertama membuka: kartu bintang (⭐), mode furigana, dan arah kartu dibawa ke
  sistem baru, dan riwayat hari belajar dari pencatatan lama (`fcSrsV1`) tetap dihitung di statistik dan hari beruntun.
  Jadwal lama dicatat per deck, bukan per kartu, jadi tidak bisa diterjemahkan ke jadwal FSRS per kartu: kartu mulai sebagai
  kartu baru dan jadwalnya terbentuk dari jawabanmu. Data lama tidak dihapus, hanya diarsipkan di dalam IndexedDB.

## Catatan FSRS-7

- Implementasi di `js/core/fsrs.js` dicocokkan angka demi angka dengan pustaka rujukan `ts-fsrs` v6
  (2.539 pemeriksaan, lihat `tools/test-fsrs.js`). Bobot bawaan 34 parameter.
- Langkah belajar kartu baru: 1 menit lalu 10 menit. Langkah ulang setelah lupa: 10 menit.
- **Lompatan awal (model override) aktif secara bawaan**: menjawab *Bagus* pada kartu yang benar-benar baru bisa langsung
  melompat sekitar 5 hari, karena FSRS-7 menilai kamu sudah mengenalnya. Matikan lewat Pengaturan → Penjadwal FSRS-7 →
  "Lompatan awal dari FSRS" kalau ingin langkah belajar yang lebih konservatif.
- Pengacakan jarak kecil (fuzz) bersifat deterministik dan hanya untuk jarak ≥ 2,5 hari, supaya kartu yang dipelajari
  bareng tidak selalu jatuh tempo bersamaan. Jarak maksimum 36.500 hari. Kartu yang gagal 8 kali dianggap leech.
- Hari baru dimulai pukul **04.00** waktu setempat, jadi belajar larut malam masih dihitung hari yang sama.

## Tes

Semua dijalankan dengan Node 18+ tanpa instalasi paket:

```bash
node tools/test-fsrs.js                    # FSRS-7 vs nilai rujukan
node tools/test-scheduler.js               # penjadwal: langkah belajar, lapse, undo, fuzz
TZ=Asia/Jakarta node tools/test-core.js    # store, sesi harian, batas, backup, migrasi
node tools/test-furigana.js                # mesin furigana vs hasil versi lama
node tools/test-userdecks.js               # deck buatan pengguna: pembaca teks, batas, simpan/muat, undo, cadangan, keamanan
node tools/test-cardmanage.js             # kelola kartu: duplikat, urutan, hapus banyak + undo, pindah deck, media bersama, data rusak
node tools/test-cardinfo.js               # informasi tambahan kartu: buat/ubah/simpan/muat ulang, kartu lama, data rusak, FSRS tak berubah
node tools/test-richtext.js              # format teks: inti, penyimpanan, keamanan
node tools/test-deckpack.js              # paket deck .akdeck: ekspor/impor, berkas rusak, keamanan, duplikasi, teks/CSV lama
python3 tools/qa-deckio.py               # (opsional, butuh Playwright) uji impor/ekspor deck di Chromium
node tools/test-cardpreview.js             # pratinjau kartu: toCard, kolom kosong, perilaku lama FC.face tidak berubah, HTML tak dijalankan
node tools/test-cardsearch.js              # cari & filter kartu: tiap kriteria, kombinasi, kartu lama, hanya-baca, kecepatan
python3 tools/qa-cardsearch.py            # (opsional, butuh Playwright) uji cari & filter di Chromium: HP, gelap, 3000 kartu, tanpa tulis ke penyimpanan
python3 tools/qa-cardpreview.py            # (opsional, butuh Playwright + pillow) uji pratinjau di Chromium: HP/360px/lebar, gambar, offline, tanpa simpan
python3 tools/qa-richtext.py             # (opsional, butuh Playwright) uji penyunting format teks di Chromium: seleksi, IME, tempel, simpan, tampilan belajar
python3 tools/qa-richpreview.py          # (opsional, butuh Playwright) uji gabungan: format tampil langsung di pratinjau kartu
python3 tools/qa-cardmanage.py             # (opsional, butuh Playwright) uji kelola kartu di Chromium: tekan lama, seret (mouse & sentuh), konfirmasi, Urungkan
python3 tools/qa-search-manage.py          # (opsional, butuh Playwright) uji gabungan Cari & Filter x Kelola kartu: Pilih semua hanya yang tampil, Urutkan mereset filter
python3 tools/qa-cardinfo.py               # (opsional, butuh Playwright) uji tampilan informasi tambahan di Chromium
node tools/verify-buku.js                  # isi Buku Bunpou: struktur, furigana, penanda, jumlah contoh (--list untuk baca ulang)
node tools/verify-data.js "<folder versi lama>"   # (opsional) bukti pemecahan data tidak menghilangkan kartu
```


## Catatan penggabungan (v30)

Build ini menggabungkan empat patch: Backup & Restore (.zip), Cari & Filter kartu, Impor/Ekspor deck (.akdeck), dan Kelola kartu. Titik temu yang perlu diketahui:

- **Cari/Filter x Kelola kartu**: *Pilih semua* hanya memilih kartu yang sedang tampil (jumlah yang tersembunyi oleh pencarian ditampilkan). Mode **Urutkan** selalu memakai daftar lengkap: saat dibuka, kata cari dan filter direset, dan kolom cari + tombol Filter dinonaktifkan sampai selesai. Nomor di baris tetap nomor kartu di deck.
- **Simpan berkas di APK** (`UI.download` / `nativeSave` di `kit.js`, `AkatsukiFilesPlugin.java`): satu jalur untuk teks, Blob (cadangan .zip), dan Uint8Array (paket .akdeck), dengan cek ruang kosong dari patch Backup. Plugin menerima `encoding:"base64"` maupun `base64:true`. **Bangun ulang APK** agar Java terbaru terpakai.
- `BUILD` di `index.html` dan `sw.js` kini `2026.12.04-gabung1` dan daftar `SHELL_FILES` memuat semua berkas baru.


## Catatan audit akhir Create Deck (v31)

Audit akhir fitur **Deck Saya / Create Deck** tidak mengubah kode aplikasi (`js/`, `css/`, `index.html`, `sw.js`, `data/`), sehingga `BUILD` tetap `2026.12.04-createdeck1`. Yang berubah hanya alat uji, konfigurasi build, dan dokumen:

- `tools/test-core.js` dan `tools/qa-media.py`: tes disesuaikan dengan isi data/UI terbaru (bukan perbaikan bug aplikasi).
- `package.json`: `@capacitor/assets` dari `^4.0.0` menjadi `^3.0.5` (versi terbaru yang ditemukan di sumber publik; versi 4.x tidak ditemukan). Jalankan `npm view @capacitor/assets versions` di komputer yang online untuk memastikan; kembalikan bila ternyata 4.x memang ada.
- `ANDROID-BUILD-ID.md`: nama artifact disamakan dengan workflow (`Akatsuki-Flashcard-Crimson-APK`) dan langkah build lokal dilengkapi (`add-native.cjs`, `capacitor-assets`).
- Skrip uji baru (opsional, butuh Playwright + Pillow; tidak ikut masuk APK):

```bash
python3 tools/qa-audit-e2e.py . /tmp/hasil-audit                 # perjalanan pengguna utuh, 13 bagian (profil Chromium baru)
python3 -I tools/qa-audit-security.py . /tmp/hasil-audit /tmp/hasil-audit/audit-akhir.akdeck /tmp/hasil-audit/cadangan-audit.zip   # jalankan SETELAH e2e (memakai dua berkas contoh darinya)
python3 tools/qa-audit-offline.py . /tmp/hasil-audit             # PWA offline
python3 tools/qa-audit-scale.py . /tmp/hasil-audit               # 3.000 kartu + batas 100 deck
```


## Tampilan layar belajar bergaya sakura (v39)

Sesi belajar (SRS) dan latihan bebas mendapat tampilan baru: latar lavender, kartu putih besar dengan bunga sakura di dua pojok, tulisan depan dalam kapsul → bacaan besar → pemisah sakura → arti, empat tombol nilai berwarna yang bentuknya sama (Spasi/Enter tetap = Bagus), dan bilah alat putih berlapis garis pemisah. Mode gelap ikut pengaturan tema.

- **Hanya tampilan.** Jadwal FSRS, urutan kartu, pintasan papan ketik, Batal/Tunda/Bintang/Suara/Info, dan data tidak berubah. Perubahan kode di `js/ui/study.js` hanya menambah satu baris petunjuk di atas tombol bawah (`.foot-hint`); `js/ui/kit.js` menambah ikon `history` dan `eye`.
- **`css/study.css`** (baru, dimuat setelah `screens.css`, sudah masuk `SHELL_FILES` di `sw.js`). Semua aturannya menempel pada `.study`, jadi kartu di pratinjau editor, daftar kartu, dan info kartu tetap seperti semula. Warna layar ini ada di blok `--st-*` paling atas berkas itu (terang dan gelap); bunga sakura berupa SVG kecil di `--sakura-tl`, `--sakura-br`, `--sakura-mini` (data-URI, tetap tampil saat offline).
- Tombol furigana tetap huruf **ふ** (di bilah atas, kiri tombol ⋯) supaya jelas fungsinya.
- `BUILD` dinaikkan ke `2026.12.08-sakura2`. Bangun ulang APK agar tampilan baru ikut masuk.


## Ukuran aplikasi (Kecil / Sedang / Besar)

Pengaturan > Tampilan > "Ukuran aplikasi" menyimpan `uiSize` (`l` besar = tampilan asli, `m` sedang = 88%, `s` kecil = 76%). `js/ui/app.js` (`applySize`) memasang `data-size` di `<html>`, lalu `css/tokens.css` menggeser `--k`; `--u = 1px x --k`.
Semua ukuran piksel di CSS ditulis `calc(N * var(--u))` dan huruf rem ikut lewat `html{font-size}` (css/apk.css), jadi jarak, ikon, foto, dan huruf mengecil bersama. Halaman latihan bunpou (iframe) memakai `zoom` yang sama lewat `?size=` / pesan `fc-size`.
**Saat menulis CSS baru:** tulis ukuran dalam `rem` atau `calc(N * var(--u))`, bukan `px` mentah, atau jalankan `python3 tools/scale-css.py` (aman diulang) supaya ukuran barunya ikut berskala. Garis tipis (<= 1.5px) sengaja tidak berskala. Mengubah angka skala cukup di `css/tokens.css` (dan `Z` di skrip awal `bunpou/*.html`).
