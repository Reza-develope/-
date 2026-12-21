/* =====================================================================
   js/core/deckpack.js — PAKET DECK (.akdeck): bertukar SATU deck lengkap antar-pengguna, tanpa server dan tanpa internet.
   Hanya urusan pertukaran deck. Cadangan seluruh aplikasi (Pengaturan → Unduh cadangan) tidak disentuh.

   Format .akdeck = berkas ZIP biasa (bisa dibuka dengan aplikasi ZIP mana pun) berisi:
       manifest.json   keterangan ringkas: format, versi, pembuat, tanggal, judul, hitungan (kartu, gambar, berformat, berinformasi)
       deck.json       isi deck: judul, keterangan, daftar kartu (tulisan, bacaan, arti, contoh, jenis, format teks, informasi tambahan,
                       rujukan gambar) dan indeks gambar
       images/iNNNN.webp|jpg|png   gambar apa adanya (sudah terkompresi, jadi disimpan tanpa kompresi ulang)
       README.txt      penjelasan singkat untuk manusia (diabaikan saat impor)
   Yang TIDAK ikut: jadwal belajar (FSRS), bintang, riwayat, dan pengaturan. Paket hanya membawa isi deck, bukan kemajuan belajar pemiliknya.

   Keamanan (berkas dari orang lain tidak dipercaya):
   • Batas ukuran berkas, jumlah entri, ukuran tiap entri setelah dikembang, dan rasio kompresi (penangkal "zip bomb").
   • Hanya nama entri yang dikenal yang dibaca; nama berbahaya (.., \\, awalan /, karakter kontrol) atau ganda ditolak. Tidak ada yang ditulis ke
     sistem berkas.
   • Setiap entri diperiksa CRC32-nya. Entri terenkripsi, ZIP64, dan metode selain simpan/deflate ditolak.
   • Teks kartu dibersihkan lagi lewat FC.userDecks (batas panjang, karakter kontrol, NFC), format lewat FC.richText, informasi tambahan lewat
     UD.cleanInfo. Isi kartu hanya pernah ditampilkan sebagai teks, jadi HTML di dalamnya tidak dijalankan.
   • Gambar dicek dari isinya (magic bytes: WebP/JPEG/PNG saja; SVG dan lainnya ditolak), dibatasi per gambar dan per jatah penyimpanan.
   • Impor selalu membuat deck BARU, tidak menimpa deck yang ada. Gambar disimpan lebih dulu; bila ada yang gagal, semuanya dibatalkan
     dan tidak ada deck setengah jadi.

   Tanpa DOM; hanya butuh Uint8Array, Blob, dan (opsional) CompressionStream/DecompressionStream. Bila tidak ada, ZIP ditulis tanpa kompresi
   dan dibaca dengan inflate murni JS. Dites di tools/test-deckpack.js.
   ===================================================================== */
(function (root) {
  'use strict';
  var FC = root.FC = root.FC || {};
  if (!FC.userDecks && typeof require === 'function') { try { require('./userdecks.js'); } catch (e) {} }
  if (!FC.media && typeof require === 'function') { try { require('./media.js'); } catch (e) {} }
  var U = FC.util, UD = FC.userDecks, M = FC.media;

  var FORMAT = 'akatsuki-deck', VERSION = 1;
  var LIMITS = {
    fileBytes: 120 * 1024 * 1024,        // berkas paket maksimal 120 MB
    entries: 6300,                       // 3.000 kartu x 2 gambar + berkas tetap, dengan sedikit ruang
    manifestBytes: 256 * 1024,
    deckBytes: 16 * 1024 * 1024,         // deck.json setelah dikembang
    totalBytes: 330 * 1024 * 1024,       // jumlah ukuran semua entri setelah dikembang
    ratio: 200                           // entri > 1 MB yang mengembang lebih dari 200x dianggap bom kompresi
  };
  var NAME_OK = /^(manifest\.json|deck\.json|images\/[A-Za-z0-9][A-Za-z0-9._-]{0,63})$/;
  var NAME_BAD = /(^|\/)\.\.(\/|$)|\\|^\/|[\u0000-\u001f]/;
  var KEY_RE = /^[A-Za-z0-9_-]{1,32}$/;
  var IMG_TYPES = ['image/webp', 'image/jpeg', 'image/png'], IMG_EXT = { 'image/webp': '.webp', 'image/jpeg': '.jpg', 'image/png': '.png' };

  var DP = FC.deckPack = { FORMAT: FORMAT, VERSION: VERSION, EXT: '.akdeck', MIME: 'application/octet-stream', LIMITS: LIMITS };

  function bad(code, msg) { var e = new Error(msg); e.dp = true; e.code = code; return e; }
  var fmtSize = DP.fmtSize = function (n) {
    n = +n || 0;
    return n >= 1048576 ? (n / 1048576).toFixed(n >= 10485760 ? 0 : 1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  };
  var fmtNum = function (n) { return U && U.fmtNum ? U.fmtNum(n) : String(n); };
  var asText = function (v) { return typeof v === 'string' ? v : ''; };
  var isObj = function (v) { return !!v && typeof v === 'object' && !Array.isArray(v); };

  /* =====================================================================
     CRC32, teks, dan gabung potongan
     ===================================================================== */
  var CRC_T = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; }
    return t;
  })();
  var crc32 = DP.crc32 = function (u8) { var c = 0xffffffff; for (var i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  var encode = function (s) { return new TextEncoder().encode(s); };
  function concat(parts, total) {
    if (total === undefined) { total = 0; parts.forEach(function (p) { total += p.length; }); }
    var out = new Uint8Array(total), o = 0;
    parts.forEach(function (p) { out.set(p, o); o += p.length; });
    return out;
  }

  /* =====================================================================
     Inflate murni JS (RFC 1951) dengan batas keluaran. Dipakai bila DecompressionStream tidak ada.
     ===================================================================== */
  var LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  var LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  var DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  var DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  var CLORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  function huff(lengths, n) {
    var count = new Uint16Array(16), symbol = new Uint16Array(n), offs = new Uint16Array(17), i;
    for (i = 0; i < n; i++) count[lengths[i]]++;
    for (i = 1; i < 16; i++) offs[i + 1] = offs[i] + count[i];
    for (i = 0; i < n; i++) if (lengths[i]) symbol[offs[lengths[i]]++] = i;
    return { count: count, symbol: symbol };
  }
  var FIXED = null;
  function fixedTables() {
    if (FIXED) return FIXED;
    var l = new Uint8Array(288), d = new Uint8Array(30), i;
    for (i = 0; i < 144; i++) l[i] = 8; for (; i < 256; i++) l[i] = 9; for (; i < 280; i++) l[i] = 7; for (; i < 288; i++) l[i] = 8;
    for (i = 0; i < 30; i++) d[i] = 5;
    return (FIXED = { lit: huff(l, 288), dist: huff(d, 30) });
  }
  /** Raw deflate → Uint8Array sepanjang tepat `size` byte (galat bila datanya lebih pendek/panjang atau rusak). */
  var inflateJs = DP._inflateJs = function (src, size) {
    var pos = 0, buf = 0, cnt = 0, out = new Uint8Array(size), op = 0;
    var fail = function () { throw bad('corrupt', 'Data terkompresi di dalam paket rusak.'); };
    function bits(n) {
      while (cnt < n) { if (pos >= src.length) fail(); buf |= src[pos++] << cnt; cnt += 8; }
      var v = buf & ((1 << n) - 1); buf >>>= n; cnt -= n; return v;
    }
    function sym(h) {
      var code = 0, first = 0, index = 0;
      for (var len = 1; len < 16; len++) {
        code |= bits(1);
        var c = h.count[len];
        if (code - c < first) return h.symbol[index + (code - first)];
        index += c; first += c; first <<= 1; code <<= 1;
      }
      return fail();
    }
    var last, type, i;
    do {
      last = bits(1); type = bits(2);
      if (type === 0) {
        buf = 0; cnt = 0;
        if (pos + 4 > src.length) fail();
        var len = src[pos] | (src[pos + 1] << 8), nlen = src[pos + 2] | (src[pos + 3] << 8); pos += 4;
        if ((len ^ 0xffff) !== nlen || pos + len > src.length || op + len > size) fail();
        out.set(src.subarray(pos, pos + len), op); op += len; pos += len;
      } else if (type === 1 || type === 2) {
        var tb;
        if (type === 1) tb = fixedTables();
        else {
          var nlen2 = bits(5) + 257, ndist = bits(5) + 1, ncode = bits(4) + 4;
          if (nlen2 > 286 || ndist > 30) fail();
          var lens = new Uint8Array(320);
          for (i = 0; i < ncode; i++) lens[CLORDER[i]] = bits(3);
          var cl = huff(lens.subarray(0, 19), 19), idx = 0, all = new Uint8Array(320);
          while (idx < nlen2 + ndist) {
            var s = sym(cl), rep, val = 0;
            if (s < 16) { all[idx++] = s; continue; }
            if (s === 16) { if (!idx) fail(); val = all[idx - 1]; rep = 3 + bits(2); }
            else if (s === 17) rep = 3 + bits(3); else rep = 11 + bits(7);
            if (idx + rep > nlen2 + ndist) fail();
            while (rep--) all[idx++] = val;
          }
          if (!all[256]) fail();
          tb = { lit: huff(all.subarray(0, nlen2), nlen2), dist: huff(all.subarray(nlen2, nlen2 + ndist), ndist) };
        }
        for (;;) {
          var sy = sym(tb.lit);
          if (sy < 256) { if (op >= size) fail(); out[op++] = sy; }
          else if (sy === 256) break;
          else {
            sy -= 257; if (sy >= 29) fail();
            var ln = LBASE[sy] + bits(LEXT[sy]), ds = sym(tb.dist);
            if (ds >= 30) fail();
            var dist = DBASE[ds] + bits(DEXT[ds]);
            if (dist > op || op + ln > size) fail();
            while (ln--) { out[op] = out[op - dist]; op++; }
          }
        }
      } else fail();
    } while (!last);
    if (op !== size) fail();
    return out;
  };

  /** Baca seluruh aliran sampai habis; lebih dari `cap` byte → galat. */
  function collect(stream, cap) {
    var reader = stream.getReader(), parts = [], total = 0;
    return (function pump() {
      return reader.read().then(function (r) {
        if (r.done) return concat(parts, total);
        total += r.value.length;
        if (total > cap) { try { reader.cancel(); } catch (e) {} throw bad('corrupt', 'Data terkompresi di dalam paket rusak.'); }
        parts.push(r.value); return pump();
      });
    })();
  }
  function deflateRaw(u8) {
    if (typeof CompressionStream !== 'function' || typeof Blob !== 'function') return Promise.resolve(null);
    try { return collect(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate-raw')), u8.length + 1024).catch(function () { return null; }); } catch (e) { return Promise.resolve(null); }
  }
  function inflateRaw(packed, size) {
    var viaJs = function () { try { return Promise.resolve(inflateJs(packed, size)); } catch (e) { return Promise.reject(e); } };
    if (typeof DecompressionStream !== 'function' || typeof Blob !== 'function') return viaJs();
    var ds;
    try { ds = new DecompressionStream('deflate-raw'); } catch (e) { return viaJs(); }
    try {
      return collect(new Blob([packed]).stream().pipeThrough(ds), size).then(function (out) { return out; }, function () { return viaJs(); });
    } catch (e) { return viaJs(); }
  }

  /* =====================================================================
     ZIP: tulis
     ===================================================================== */
  /** files = [{name, u8, packed?}] → Uint8Array ZIP. `packed` = isi yang sudah di-deflate (metode 8), kalau tidak ada: disimpan apa adanya. */
  function zipBuild(files) {
    var chunks = [], central = [], off = 0;
    files.forEach(function (f) {
      var name = encode(f.name), data = f.packed || f.u8, method = f.packed ? 8 : 0, crc = crc32(f.u8);
      var lh = new Uint8Array(30 + name.length), dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, method ? 20 : 10, true); dv.setUint16(6, 0x0800, true); dv.setUint16(8, method, true);
      dv.setUint16(10, 0, true); dv.setUint16(12, 0x21, true);                  // 1 Januari 1980: tanggal tetap, supaya hasilnya bisa diulang persis
      dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, f.u8.length, true);
      dv.setUint16(26, name.length, true); dv.setUint16(28, 0, true); lh.set(name, 30);
      var ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, method ? 20 : 10, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, method, true);
      cv.setUint16(12, 0, true); cv.setUint16(14, 0x21, true); cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, f.u8.length, true);
      cv.setUint16(28, name.length, true); cv.setUint32(42, off, true); ch.set(name, 46);
      chunks.push(lh, data); central.push(ch); off += lh.length + data.length;
    });
    var cdSize = 0; central.forEach(function (c) { cdSize += c.length; });
    var end = new Uint8Array(22), ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true); ev.setUint32(12, cdSize, true); ev.setUint32(16, off, true);
    return concat(chunks.concat(central, [end]));
  }

  /* =====================================================================
     ZIP: baca (daftar entri dari direktori pusat, lalu isi per entri)
     ===================================================================== */
  var isZip = DP.isZip = function (u8) { return !!u8 && u8.length >= 4 && u8[0] === 0x50 && u8[1] === 0x4b && ((u8[2] === 3 && u8[3] === 4) || (u8[2] === 5 && u8[3] === 6)); };
  function zipList(u8) {
    var n = u8.length, dv = new DataView(u8.buffer, u8.byteOffset, u8.length), e = -1, i;
    for (i = n - 22; i >= Math.max(0, n - 22 - 65535); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw bad('truncated', 'Berkas tidak lengkap atau terpotong (akhir paket tidak ditemukan). Minta pengirim mengirim ulang.');
    var disk = dv.getUint16(e + 4, true), cdDisk = dv.getUint16(e + 6, true), count = dv.getUint16(e + 10, true), cdSize = dv.getUint32(e + 12, true), cdOff = dv.getUint32(e + 16, true);
    if (disk || cdDisk) throw bad('format', 'Paket terpecah ke beberapa berkas, ini tidak didukung.');
    if (count === 0xffff || cdSize === 0xffffffff || cdOff === 0xffffffff) throw bad('format', 'Paket ZIP64 tidak didukung.');
    if (count > LIMITS.entries) throw bad('toomany', 'Paket berisi terlalu banyak berkas (' + fmtNum(count) + ').');
    if (cdOff + cdSize > e) throw bad('corrupt', 'Daftar isi paket rusak.');
    var map = new Map(), p = cdOff, total = 0;
    for (i = 0; i < count; i++) {
      if (p + 46 > n || dv.getUint32(p, true) !== 0x02014b50) throw bad('corrupt', 'Daftar isi paket rusak.');
      var flags = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true), crc = dv.getUint32(p + 16, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
      var nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      if (p + 46 + nl > n) throw bad('corrupt', 'Daftar isi paket rusak.');
      var raw = u8.subarray(p + 46, p + 46 + nl), name = '';
      try { name = new TextDecoder('utf-8', { fatal: true }).decode(raw); } catch (x) { name = String.fromCharCode.apply(null, Array.prototype.slice.call(raw)); }
      p += 46 + nl + xl + cl;
      if (name.charAt(name.length - 1) === '/') continue;                      // entri folder
      if (NAME_BAD.test(name)) throw bad('unsafe', 'Paket berisi nama berkas yang tidak aman. Berkas ditolak.');
      if (map.has(name)) throw bad('dupname', 'Paket berisi nama berkas ganda. Berkas ditolak.');
      if (flags & 1) throw bad('encrypted', 'Paket ini terenkripsi atau diberi kata sandi, ini tidak didukung.');
      if (method !== 0 && method !== 8) throw bad('format', 'Paket memakai metode kompresi yang tidak didukung.');
      if (csize === 0xffffffff || usize === 0xffffffff) throw bad('format', 'Paket ZIP64 tidak didukung.');
      if (lo + 30 > n || dv.getUint32(lo, true) !== 0x04034b50) throw bad('corrupt', 'Paket rusak (kepala berkas tidak cocok).');
      var start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
      if (start + csize > cdOff) throw bad('truncated', 'Berkas tidak lengkap atau terpotong. Minta pengirim mengirim ulang.');
      if (method === 0 && csize !== usize) throw bad('corrupt', 'Paket rusak (ukuran berkas tidak cocok).');
      if (usize > 1048576 && csize > 0 && usize / csize > LIMITS.ratio) throw bad('bomb', 'Paket ditolak karena rasio kompresinya tidak wajar.');
      total += usize;
      if (total > LIMITS.totalBytes) throw bad('toobig', 'Isi paket terlalu besar setelah dikembang.');
      map.set(name, { name: name, method: method, crc: crc, csize: csize, usize: usize, start: start });
    }
    return map;
  }
  function readEntry(u8, e, cap) {
    if (e.usize > cap) return Promise.reject(bad('toobig', 'Berkas "' + e.name + '" terlalu besar.'));
    var raw = u8.subarray(e.start, e.start + e.csize);
    var p = e.method === 0 ? Promise.resolve(raw) : inflateRaw(raw, e.usize);
    return p.then(function (out) {
      if (out.length !== e.usize) throw bad('corrupt', 'Berkas "' + e.name + '" rusak (ukuran tidak cocok).');
      if (crc32(out) !== e.crc) throw bad('crc', 'Berkas "' + e.name + '" rusak (checksum tidak cocok). Minta pengirim mengirim ulang.');
      return out;
    });
  }
  function readJson(u8, e, cap, label) {
    return readEntry(u8, e, cap).then(function (out) {
      var s;
      try { s = new TextDecoder('utf-8', { fatal: true }).decode(out); } catch (x) { throw bad('json', '"' + label + '" bukan teks UTF-8 yang sah.'); }
      if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);
      try { return JSON.parse(s); } catch (x) { throw bad('json', '"' + label + '" bukan JSON yang sah (paket rusak).'); }
    });
  }
  DP._zip = { build: zipBuild, list: zipList, read: readEntry };

  /* =====================================================================
     EKSPOR: deck pengguna → paket
     ===================================================================== */
  var sniffType = function (u8) { return M && M.sniff ? M.sniff(u8) : null; };
  var clone = function (v) { return JSON.parse(JSON.stringify(v)); };
  var pad = function (n, w) { var s = String(n); while (s.length < w) s = '0' + s; return s; };

  /**
   * Bangun paket untuk deck `id`. opts.images === false → tanpa gambar. Promise<{ok, bytes, name, report}> atau {ok:false, error}.
   * report = {cards, images, imageCards, imageBytes, missingImages, formatted, withInfo, bytes, withImages}.
   */
  DP.build = function (id, opts) {
    opts = opts || {};
    var withImages = opts.images !== false, info = UD.get(id);
    if (!info) return Promise.resolve({ ok: false, error: 'Deck tidak ditemukan.' });
    var cards = UD.cards(id), ids = [], seen = new Set();
    if (!cards.length) return Promise.resolve({ ok: false, error: 'Deck ini masih kosong. Tambahkan kartu dulu.' });
    if (withImages) cards.forEach(function (c) { [c.imgF, c.imgB].forEach(function (m) { if (m && !seen.has(m)) { seen.add(m); ids.push(m); } }); });
    var got = new Map(), missing = new Set(), imgBytes = 0;
    var chain = ids.reduce(function (p, mid) {
      return p.then(function () {
        return (M ? M.bytes(mid) : Promise.resolve(null)).then(function (r) {
          var type = r && r.u8 ? sniffType(r.u8) : null;
          if (!r || IMG_TYPES.indexOf(type) < 0) { missing.add(mid); return; }
          got.set(mid, { u8: r.u8, type: type, w: r.w, h: r.h }); imgBytes += r.u8.length;
        }, function () { missing.add(mid); });
      });
    }, Promise.resolve());
    return chain.then(function () {
      var keyOf = new Map(), images = {}, files = [], n = 0, formatted = 0, withInfo = 0, imageCards = 0;
      got.forEach(function (im, mid) {
        n++; var key = 'i' + pad(n, 4), file = 'images/' + key + IMG_EXT[im.type];
        keyOf.set(mid, key); images[key] = { file: file, type: im.type, w: im.w, h: im.h, size: im.u8.length };
        files.push({ name: file, u8: im.u8 });
      });
      var outCards = cards.map(function (c) {
        var o = { front: c.front, back: c.back, backSub: c.backSub };
        if (c.example) o.example = c.example;
        if (c.exampleMeaning) o.exampleMeaning = c.exampleMeaning;
        if (c.type) o.type = c.type;
        if (c.fmt) { o.fmt = clone(c.fmt); formatted++; }
        var inf = UD.cleanInfo(c.info); if (inf) { o.info = inf; withInfo++; }
        var im = {}; if (c.imgF && keyOf.has(c.imgF)) im.f = keyOf.get(c.imgF); if (c.imgB && keyOf.has(c.imgB)) im.b = keyOf.get(c.imgB);
        if (im.f || im.b) { o.img = im; imageCards++; }
        return o;
      });
      var now = new Date(), report = { cards: outCards.length, images: got.size, imageCards: imageCards, imageBytes: imgBytes, missingImages: missing.size, formatted: formatted, withInfo: withInfo, withImages: withImages };
      var deckJson = { format: FORMAT, version: VERSION, deck: { title: info.title, sub: info.sub, created: info.created, updated: info.updated }, images: images, cards: outCards };
      var manifest = {
        format: FORMAT, version: VERSION, generator: { app: 'Akatsuki Flashcard', build: (FC.BUILD || '') }, exported: now.toISOString(),
        deck: { title: info.title, sub: info.sub },
        counts: { cards: report.cards, images: report.images, imageCards: imageCards, imageBytes: imgBytes, formatted: formatted, withInfo: withInfo },
        files: { deck: 'deck.json', images: 'images/' }
      };
      var readme = 'Paket deck Flashcard Akatsuki (.akdeck)\r\n\r\nBerkas ini adalah ZIP biasa: manifest.json (keterangan), deck.json (isi deck), dan folder images/ (gambar).\r\n' +
        'Cara memakai: buka aplikasi Flashcard Akatsuki, tab Deck, bagian Deck Saya, ketuk Impor deck, lalu pilih berkas ini.\r\n' +
        'Paket hanya membawa isi deck, bukan jadwal belajar atau data pribadi pemiliknya.\r\n';
      var texts = [{ name: 'manifest.json', u8: encode(JSON.stringify(manifest)) }, { name: 'deck.json', u8: encode(JSON.stringify(deckJson)) }, { name: 'README.txt', u8: encode(readme) }];
      return Promise.all(texts.map(function (f) { return deflateRaw(f.u8).then(function (z) { if (z && z.length < f.u8.length) f.packed = z; return f; }); })).then(function (list) {
        var bytes = zipBuild(list.concat(files));
        if (bytes.length > LIMITS.fileBytes) return { ok: false, code: 'toobig', error: 'Paket ini ' + fmtSize(bytes.length) + ', melebihi batas ' + fmtSize(LIMITS.fileBytes) + '. Ekspor tanpa gambar, atau kurangi gambar di deck.' };
        report.bytes = bytes.length;
        return { ok: true, bytes: bytes, name: UD.fileName(id, DP.EXT), report: report };
      });
    });
  };

  /* =====================================================================
     IMPOR: baca & periksa (tanpa menyimpan apa pun)
     ===================================================================== */
  /** Ukuran piksel dari paket (tidak dipercaya) → bilangan bulat 0..20000. */
  function dim(v) { v = +v; return isFinite(v) ? Math.max(0, Math.min(20000, Math.floor(v))) : 0; }
  function dateOf(v) { var t = typeof v === 'string' ? Date.parse(v) : NaN; return isFinite(t) && t > 0 && t < 4102444800000 ? t : 0; }

  /**
   * Periksa paket (Uint8Array) sepenuhnya: struktur ZIP, CRC, manifest, deck.json, kartu, gambar. Tidak ada yang disimpan.
   * Promise<{ok:true, pkg}> atau {ok:false, code, error}. pkg.warnings = hal yang tidak menggagalkan impor tetapi perlu diketahui.
   */
  DP.parse = function (u8) {
    var warnings = [], skipped = [], warn = function (code, text) { warnings.push({ code: code, text: text }); };
    return Promise.resolve().then(function () {
      if (!(u8 instanceof Uint8Array)) throw bad('read', 'Berkas tidak terbaca.');
      if (!u8.length) throw bad('empty', 'Berkas kosong.');
      if (u8.length > LIMITS.fileBytes) throw bad('toobig', 'Berkas terlalu besar (' + fmtSize(u8.length) + '). Batasnya ' + fmtSize(LIMITS.fileBytes) + '.');
      if (!isZip(u8)) throw bad('notzip', 'Ini bukan paket deck (.akdeck). Berkasnya mungkin rusak, salah pilih, atau bukan dibuat dari aplikasi ini.');
      var list = zipList(u8), em = list.get('manifest.json'), ed = list.get('deck.json');
      if (!em || !ed) throw bad('missing', 'Paket tidak lengkap: ' + (!em ? 'manifest.json' : 'deck.json') + ' tidak ada. Mungkin bukan paket deck Akatsuki.');
      return readJson(u8, em, LIMITS.manifestBytes, 'manifest.json').then(function (man) {
        if (!isObj(man) || man.format !== FORMAT) throw bad('format', 'Paket ini bukan paket deck Flashcard Akatsuki.');
        if (!Number.isInteger(man.version) || man.version < 1) throw bad('format', 'Versi paket tidak dikenali.');
        if (man.version > VERSION) throw bad('newer', 'Paket ini dibuat dengan versi aplikasi yang lebih baru (format ' + man.version + '). Perbarui aplikasi dulu, lalu coba lagi.');
        return readJson(u8, ed, LIMITS.deckBytes, 'deck.json').then(function (deck) { return { man: man, deck: deck, list: list }; });
      });
    }).then(function (ctx) {
      var man = ctx.man, deck = ctx.deck, list = ctx.list, cap = UD.LIMITS;
      if (!isObj(deck) || deck.format !== FORMAT) throw bad('format', 'Isi paket (deck.json) bukan format deck Akatsuki.');
      var dm = isObj(deck.deck) ? deck.deck : {};
      var title = UD.clean(dm.title, cap.title), sub = UD.clean(dm.sub, cap.sub);
      if (!title) { title = UD.clean(isObj(man.deck) ? man.deck.title : '', cap.title) || 'Deck tanpa nama'; }
      var raws = deck.cards;
      if (!Array.isArray(raws)) throw bad('nocards', 'Paket tidak memuat daftar kartu.');
      if (!raws.length) throw bad('nocards', 'Deck di dalam paket ini kosong.');
      if (raws.length > cap.cards) throw bad('toomany', 'Paket berisi ' + fmtNum(raws.length) + ' kartu, melebihi batas ' + fmtNum(cap.cards) + ' kartu per deck.');
      var index = isObj(deck.images) ? deck.images : {}, imgMax = (M && M.LIMITS && M.LIMITS.importBytes) || 2 * 1024 * 1024, imgTotalMax = (M && M.LIMITS && M.LIMITS.totalBytes) || 250 * 1024 * 1024;

      // Putaran 1: bersihkan kartu, catat gambar yang dirujuk.
      var cards = [], need = new Set(), seen = new Set(), dupInside = 0;
      raws.forEach(function (raw, i) {
        if (!isObj(raw)) { skipped.push({ n: i + 1, reason: 'bukan kartu yang sah' }); return; }
        var chk = UD.check(raw);
        if (!chk.ok) { skipped.push({ n: i + 1, reason: chk.field === 'front' ? 'bagian depan kosong' : 'arti kosong' }); return; }
        var c = chk.card, inf = UD.cleanInfo(raw.info); if (inf) c.info = inf;
        var im = isObj(raw.img) ? raw.img : {};
        ['f', 'b'].forEach(function (side) {
          var k = typeof im[side] === 'string' ? im[side] : '';
          if (!k) return;
          if (!KEY_RE.test(k) || !isObj(index[k]) || typeof index[k].file !== 'string') { c['miss' + side] = true; return; }
          c['key' + side] = k; need.add(k);
        });
        var dk = JSON.stringify([c.front, c.back, c.backSub, c.example || '', c.exampleMeaning || '', c.keyf || '', c.keyb || '', c.fmt || null, c.info || null]);
        if (seen.has(dk)) { dupInside++; return; }
        seen.add(dk); cards.push(c);
      });
      if (!cards.length) throw bad('nocards', 'Tidak ada kartu yang sah di dalam paket ini.');

      // Putaran 2: baca & periksa gambar yang dirujuk (satu per satu; yang rusak tidak menggagalkan seluruh paket).
      var images = new Map(), lost = new Set(), total = 0, reasons = { crc: 0, kind: 0, size: 0, none: 0 };
      var jobs = Array.from(need).reduce(function (p, key) {
        return p.then(function () {
          var meta = index[key], name = meta.file, e = NAME_OK.test(name) && /^images\//.test(name) ? list.get(name) : null;
          if (!e) { lost.add(key); reasons.none++; return; }
          if (e.usize > imgMax) { lost.add(key); reasons.size++; return; }
          return readEntry(u8, e, imgMax).then(function (data) {
            var type = sniffType(data);
            if (IMG_TYPES.indexOf(type) < 0) { lost.add(key); reasons.kind++; return; }
            total += data.length;
            if (total > imgTotalMax) throw bad('imgtotal', 'Gambar di dalam paket terlalu besar (melebihi ' + Math.round(imgTotalMax / 1048576) + ' MB).');
            images.set(key, { u8: data, type: type, w: dim(meta.w), h: dim(meta.h) });
          }, function (err) { if (err && err.dp && (err.code === 'crc' || err.code === 'corrupt' || err.code === 'toobig')) { lost.add(key); reasons.crc++; return; } throw err; });
        });
      }, Promise.resolve());
      return jobs.then(function () {
        var brokenCards = 0, missCards = 0;
        cards.forEach(function (c) {
          var hit = false, miss = false;
          ['f', 'b'].forEach(function (side) {
            var k = c['key' + side];
            if (k && lost.has(k)) { delete c['key' + side]; hit = true; }
            if (c['miss' + side]) { miss = true; delete c['miss' + side]; }
          });
          if (hit) brokenCards++; if (miss) missCards++;
        });
        if (brokenCards || missCards) {
          var n = brokenCards + missCards, bits = [];
          if (reasons.crc) bits.push(fmtNum(reasons.crc) + ' rusak');
          if (reasons.none || missCards) bits.push('hilang dari paket');
          if (reasons.kind) bits.push(fmtNum(reasons.kind) + ' bukan gambar yang didukung');
          if (reasons.size) bits.push(fmtNum(reasons.size) + ' terlalu besar');
          warn('images', 'Gambar pada ' + fmtNum(n) + ' kartu tidak bisa dipulihkan (' + (bits.join(', ') || 'tidak sah') + '). Kartunya tetap diimpor tanpa gambar itu.');
        }
        if (skipped.length) warn('skipped', fmtNum(skipped.length) + ' kartu di dalam paket tidak sah dan akan dilewati.');
        if (dupInside) warn('dupinside', fmtNum(dupInside) + ' kartu kembar di dalam paket akan dilewati (cukup satu).');
        var mc = isObj(man.counts) ? man.counts : {};
        if (Number.isInteger(mc.cards) && mc.cards !== raws.length) warn('count', 'Jumlah kartu menurut keterangan paket (' + fmtNum(mc.cards) + ') berbeda dengan isinya (' + fmtNum(raws.length) + '). Paket mungkin diubah setelah dibuat.');

        var used = new Set(), formatted = 0, withInfo = 0, imageCards = 0, tags = new Set();
        cards.forEach(function (c) {
          if (c.fmt) formatted++;
          if (c.info) { withInfo++; (c.info.tags || []).forEach(function (t) { tags.add(t.toLowerCase()); }); }
          if (c.keyf || c.keyb) imageCards++;
          if (c.keyf) used.add(c.keyf); if (c.keyb) used.add(c.keyb);
        });
        var imgs = new Map(), bytes = 0;
        used.forEach(function (k) { imgs.set(k, images.get(k)); bytes += images.get(k).u8.length; });
        return {
          ok: true,
          pkg: {
            title: title, sub: sub, version: man.version, size: u8.length, exported: dateOf(man.exported), created: +dm.created || 0,
            build: isObj(man.generator) ? UD.clean(man.generator.build, 40) : '', app: isObj(man.generator) ? UD.clean(man.generator.app, 40) : '',
            cards: cards, images: imgs, warnings: warnings, skipped: skipped, dupInside: dupInside,
            counts: { cards: cards.length, images: imgs.size, imageCards: imageCards, imageBytes: bytes, formatted: formatted, withInfo: withInfo, tags: tags.size,
              withExample: cards.filter(function (c) { return !!c.example; }).length }
          }
        };
      });
    }).catch(function (e) {
      if (e && e.dp) return { ok: false, code: e.code, error: e.message };
      if (typeof console !== 'undefined') console.warn('[deckpack] parse', e);
      return { ok: false, code: 'unknown', error: 'Berkas tidak bisa dibaca. Kemungkinan rusak.' };
    });
  };

  /* ---------- perbandingan dengan deck yang sudah ada ---------- */
  var norm = function (s) { var t = asText(s); try { t = t.normalize('NFC'); } catch (e) {} return t.trim().toLowerCase(); };
  /** Judul yang belum dipakai deck lain: "Judul", lalu "Judul (2)", "Judul (3)", … */
  DP.uniqueTitle = function (title) {
    var taken = new Set(UD.list().map(function (d) { return norm(d.title); })), t = UD.clean(title, UD.LIMITS.title) || 'Deck tanpa nama';
    if (!taken.has(norm(t))) return t;
    for (var n = 2; n < 1000; n++) {
      var suf = ' (' + n + ')', cand = Array.from(t).slice(0, UD.LIMITS.title - suf.length).join('').trim() + suf;
      if (!taken.has(norm(cand))) return cand;
    }
    return t;
  };
  /**
   * Deck pengguna yang mirip dengan isi paket: bernama sama, atau minimal separuh kartunya (tulisan, bacaan, arti) sama.
   * → [{id, title, sameName, same, total, pct}] terurut dari yang paling mirip. Tidak mengubah apa pun.
   */
  DP.findSimilar = function (pkg) {
    var sigs = pkg.cards.map(function (c) { return UD.signatureOf(c); }).filter(Boolean), out = [];
    UD.list().forEach(function (d) {
      var have = UD.signatures(d.id), same = 0;
      sigs.forEach(function (s) { if (have.has(s)) same++; });
      var pct = sigs.length ? same / sigs.length : 0, sameName = norm(d.title) === norm(pkg.title);
      if (sameName || pct >= 0.5) out.push({ id: d.id, title: d.title, sameName: sameName, same: same, total: sigs.length, pct: pct });
    });
    return out.sort(function (a, b) { return b.pct - a.pct || (b.sameName ? 1 : 0) - (a.sameName ? 1 : 0); });
  };

  /* =====================================================================
     IMPOR: simpan (setelah pengguna mengonfirmasi)
     ===================================================================== */
  /**
   * Simpan paket yang sudah lolos DP.parse sebagai deck BARU. opts = {title, sub}. Gambar disimpan dulu; kalau ada yang gagal, semua gambar
   * yang sudah masuk dibuang lagi dan tidak ada deck dibuat. Promise<{ok, id, added, skipped, images}> atau {ok:false, error}.
   */
  DP.install = function (pkg, opts) {
    opts = opts || {};
    var title = UD.clean(opts.title === undefined ? pkg.title : opts.title, UD.LIMITS.title);
    if (!title) return Promise.resolve({ ok: false, field: 'title', error: 'Beri nama deck dulu.' });
    if (UD.totals().decks >= UD.LIMITS.decks) return Promise.resolve({ ok: false, error: 'Maksimal ' + UD.LIMITS.decks + ' deck. Hapus deck yang tidak dipakai dulu.' });
    var keys = Array.from(pkg.images.keys()), map = {}, made = [];
    var undoImages = function () { return Promise.all(made.map(function (id) { return M.remove(id); })).then(function () { made = []; }); };
    var fail = function (e) {
      return undoImages().then(function () { return { ok: false, error: (e && e.message) || 'Deck gagal diimpor.' }; });
    };
    return keys.reduce(function (p, k) {
      return p.then(function () {
        var im = pkg.images.get(k);
        return M.addImported(im.u8, im).then(function (id) { map[k] = id; made.push(id); });
      });
    }, Promise.resolve()).then(function () {
      var cards = pkg.cards.map(function (c) {
        var o = { front: c.front, back: c.back, backSub: c.backSub, example: c.example, exampleMeaning: c.exampleMeaning, type: c.type, fmt: c.fmt, info: c.info };
        if (c.keyf && map[c.keyf]) o.imgF = map[c.keyf];
        if (c.keyb && map[c.keyb]) o.imgB = map[c.keyb];
        return o;
      });
      var res = UD.importDeck({ title: title, sub: opts.sub === undefined ? pkg.sub : opts.sub, cards: cards });
      if (!res.ok) throw new Error(res.error || 'Deck gagal dibuat.');
      return res.saved.then(function () {
        return { ok: true, id: res.id, added: res.added, skipped: res.skipped, images: made.length };
      }, function () {
        return UD.remove(res.id).then(function () { throw new Error('Deck gagal disimpan di perangkat. Penyimpanan mungkin penuh.'); });
      });
    }).catch(fail);
  };

  /** Jenis isi berkas untuk pemilih berkas: 'package' (ZIP), 'text', atau 'binary' (bukan keduanya). Tidak mengandalkan nama berkas. */
  DP.kindOf = function (u8) {
    if (isZip(u8)) return 'package';
    var n = Math.min(u8.length, 4096);
    for (var i = 0; i < n; i++) if (u8[i] === 0) return 'binary';
    return 'text';
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = DP;
})(typeof window !== 'undefined' ? window : globalThis);
