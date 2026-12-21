# Laporan Tahap 2 — Parser & Rangkaian Kata (Akatsuki Flashcard v49)

## Ringkasan
- Keempat kalimat bug sekarang mempertahankan semua kegiatan dan objek menempel ke kata kerja yang benar:

| Input | Sebelum | Sesudah |
|---|---|---|
| Aku makan dan minum | 私は飲食です。 | 私は食べたり、飲んだりします。 |
| Aku ingin makan dan minum | (dibaca sebagai satu kata 飲食) | 私は食べたり、飲んだりしたいです。 |
| Aku tidak makan dan minum | (idem) | 私は食べたり、飲んだりしません。 |
| Aku makan dan minum air | 水の飲食 | 私は食べたり、水を飲んだりします。 |

- Bug turunan yang ikut ditemukan dan diperbaiki saat jalur lama diuji: "ingin／tidak" hilang untuk kegiatan kedua, kala lampau hilang di klausa kedua ("Kemarin aku makan lalu minum" → …飲みます), "dan juga minum" membuang kata kerja kedua, "dll." memakan batas kalimat, "Ibu memasak dan aku makan" melebur jadi satu frasa benda.
- Pembanding: dari ZIP asli, 311 kalimat `sentence-battery.txt` menghasilkan keluaran **identik** sebelum dan sesudah perubahan.

## Akar masalah
1. `unitAt` (sentence.js) mencocokkan frasa kamus "makan dan minum" sebagai satu kata (kartu 飲食). `NOPHRASE` hanya memeriksa kata pertama frasa. Sekarang frasa yang memuat penghubung／preposisi di dalamnya (`NOINNER`) tidak boleh dicocokkan, tiap kata diproses sendiri.
2. Setelah itu, jalur klausa lama memperlakukan "dan" sebagai dua kalimat terpisah: kata bantu, negasi, dan kala tidak diwariskan. Kini kata kerja berurutan dengan subjek sama dirangkai oleh `planChain／genChain` (sentence-gen.js) dan cakupan kata bantu diputuskan di satu tempat.

## Aturan pemilihan pola penghubung
| Jenis kalimat | Pola | Contoh |
|---|---|---|
| Benda dan benda, daftar lengkap | と | 本と雑誌を買います |
| Benda dan benda, daftar contoh ("dll", "dan sebagainya", "dan lain-lain", "misalnya", "antara lain") | や…など | 本や雑誌などを買います |
| Kata kerja dan kata kerja, subjek sama, ada kata bantu／negasi bersama (ingin, tidak, bisa, harus, boleh, suka, sedang, belum, pernah, jangan) | V1-たり、V2-たり + する berbentuk kata bantu itu (kata bantu berlaku untuk SEMUA kegiatan) | 食べたり、飲んだりしたいです |
| V dan V, ada kata kekerapan (sering, setiap …) | たり〜たり | よく食べたり、飲んだりします |
| V dan V, kegiatan sejenis (makan／minum, baca／nonton, nyanyi／menari, belajar／kerja) tanpa petunjuk lain | たり〜たり | 食べたり、飲んだりします |
| V dan V, berurutan: kata kerja gerak／awal (pergi, bangun, masuk …) atau peristiwa tertentu (kemarin, besok, sudah) atau kegiatan beda jenis | V1-て、V2 | 店に行って、本を買います |
| Ajakan／permintaan (mari, tolong) | て pada tiap kegiatan | 食べて、飲みましょう |
| "makan dan tidak minum" (negasi hanya di kegiatan terakhir) | て, negasi di yang terakhir | 食べて、飲みません |
| Subjek berbeda ("dan") | kalimat terpisah dengan そして | 母は…。そして、私は食べます |
| "lalu／kemudian" | 。それから、 (perilaku lama dipertahankan, tabel emas lama) | |

Setiap hasil V dan V mencantumkan catatan alasan pola dan alternatifnya. Bila ada kata bantu／negasi, ada catatan bahwa kata itu dianggap berlaku untuk semua kegiatan.

## File dan fungsi yang diubah
- `js/core/sentence.js`: `tokenize` (dll／dsb／dst → "dan lain-lain"/"dan sebagainya"/"dan seterusnya", titik tidak dimakan), `NOINNER`, `unitAt` (etc, eg), `meVerb` + `splitClauses／hasPredIn` (kata berimbuhan me-/ber-/ter- jadi tanda klausa baru; "dan juga" + kata kerja), `readNP` (etc), `parseClause` (eg).
- `js/core/sentence-gen.js`: `genNP` (と／や／など), `planChain`, `mergeChains`, `genChain` (baru), `verbForm` (opsi `tari`), `genClause` (opsi `omitLead, noMou, preMou`, hook rangkaian), `inferPick` (する = vs), `canTeF`, `genSentence` (merge, warisan kata waktu ke klausa berikutnya, そして untuk "dan", peringatan penjalaran juga untuk "lalu").
- `js/core/sentence-data.js`: kartu bunpou `tari` (tautan Buku A2 Bab 16 + Latihan), `ya` (Buku A2 Bab 3), `soshite` (belum punya tautan Buku/Latihan), tabel `SD.ETC`, `SD.EG`, `SD.SEQ_FIRST`, `SD.PARALLEL`.
- `tools/test-sentence.js`: 1 pemeriksaan lama diganti karena perilakunya memang berubah ("aku harus bekerja dan pergi ke sekolah" dulu memberi peringatan "harus hanya diterapkan pada klausa pertama"; sekarang "harus" berlaku untuk kedua kegiatan).
- `tools/test-sentence-chain.js`: baru. `README.md`: satu baris perintah test.
- Tidak mengubah `index.html`, `sw.js`, UI, atau CSS.

## Hasil test (semua benar-benar dijalankan)
| Test | Sebelum | Sesudah |
|---|---|---|
| `node tools/test-sentence.js` | 436 lulus / 0 gagal | 436 lulus / 0 gagal |
| `node tools/test-sentence-chain.js` (baru) | n/a | **816 lulus / 0 gagal** |
| `node tools/verify-sentence.js` | 0 kesalahan | 0 kesalahan (peringatan: bab Buku belum ada; bunpou `soshite` tanpa tautan) |
| `python3 tools/qa-sentence.py` (Chromium) | 93/0 (laporan tahap 1) | 93 pemeriksaan, 0 gagal |

Test baru: 60+ kalimat emas sopan (+5 bentuk biasa), 16 kata bantu × 3 pasangan kegiatan × sopan／biasa (96 kalimat) dengan pemeriksaan tiap kegiatan muncul tepat sekali, urutan, kata bantu ikut, objek tidak tertukar, 飲食 tidak muncul; pemeriksaan struktur pengurai, aturan pola, dan kasus tepi (input janggal, kamus kosong, kata tak dikenal tetap `ok=false`).

## Bug tersisa / di luar cakupan tahap 2 (hanya dicatat)
1. **Pemilihan て／たり adalah heuristik** (kelompok kegiatan sejenis, kata kerja awal, kata waktu). Keduanya gramatikal; catatan di kartu menjelaskan alternatifnya. Daftar `SD.PARALLEL／SEQ_FIRST` masih kecil dan bisa diperluas.
2. **Cakupan "tidak／ingin" diputuskan berlaku untuk semua kegiatan** (kecuali "makan dan tidak minum"). Diberi catatan, bukan peringatan.
3. Negasi daftar benda: "tidak membeli buku dan majalah" → 本と雑誌を買いません (makna "tidak keduanya" lebih tepat 本も雑誌も買いません). Belum diubah.
4. Rangkaian di dalam anak kalimat ("Setelah makan dan minum, aku pulang", "karena …") tidak digabung, jalur lama dipakai (`mergeChains` sengaja dilewati). Belum diuji mendalam.
5. Sifat dan benda tidak masuk rangkaian baru: "besar dan bagus" tetap memakai jalur て lama.
6. "Coba ubah": kalimat rangkaian tidak menawarkan variasi (kosong, bukan salah). Tahap 8.
7. "Ibu memasak" masih menjadi 母は調理します (kata kerja masak hanya ada sebagai benda 調理 di deck). Masalah pemilihan kosakata, tahap 4.
8. Dari tahap 1 dan belum disentuh: `ok` belum memperhitungkan peringatan, UI belum membaca status, "atau／kalau／hanya／untuk + V" belum didukung, "Aku pelajar", "Hujan turun", "benci apel".
9. `soshite` belum punya tautan Buku／Latihan (Irodori mengajarkan それから／あと, bukan そして); kartunya tampil tanpa tombol.

## Cara menjalankan
```
node tools/test-sentence-chain.js      # tahap 2 (keluar 1 bila ada gagal)
node tools/test-sentence.js            # semua test lama
node tools/verify-sentence.js          # verifikasi tautan bunpou
python3 tools/qa-sentence.py           # browser (butuh playwright + Chromium)
```
Semua dijalankan dari akar proyek (folder yang berisi `index.html`). `qa-sentence.py` mencoba memuat Google Fonts; di lingkungan tanpa internet muncul peringatan koneksi, tetapi tidak memengaruhi hasil.
