/* =====================================================================
   js/core/backup.js — PAKET CADANGAN: buat, periksa, pratinjau, pulihkan, dan verifikasi. Tanpa DOM (kecuali Blob/Response/CompressionStream bawaan browser).
   Format baru (skema 3) = berkas .zip biasa (bisa dibuka di HP/komputer mana pun):
       manifest.json   daftar isi: format, skema, versi aplikasi, waktu, fitur, jumlah, ukuran, deck, daftar gambar
       data.json       progres FSRS, riwayat, bintang, deck buatan pengguna (+ gambar/info tambahan/format teks lewat kunci ux:/uf:), pengaturan, skor kuis
       media/<id>.<jpg|png|webp>   gambar kartu sebagai berkas biner (bukan base64: lebih kecil 25% dan tidak memenuhi memori)
       BACA-SAYA.txt   penjelasan singkat
   • data.json dimampatkan (deflate); gambar sudah terkompresi jadi disimpan apa adanya. Tiap berkas dijaga CRC-32 bawaan zip.
   • Isi data.json SAMA dengan cadangan JSON lama (format 'akatsuki-fc-backup', version 2) tanpa kunci `media`, sehingga satu jalur pemulihan
     (FC.store.importJSON) melayani cadangan zip, cadangan JSON v2, dan cadangan SRS lama.
   • Membaca zip memakai Blob.slice: hanya bagian yang dibutuhkan masuk memori (aman untuk HP). Membuat zip menyusun potongan Blob, bukan string raksasa.
   • Sebelum pemulihan, berkas DIPERIKSA penuh (inspect): struktur zip, CRC semua berkas, manifest, kecocokan jumlah, jenis gambar. Tidak mengubah data apa pun.
   • Setelah dibuat, paket dibaca ulang dan dicocokkan dengan data sumber (verify) supaya tidak ada cadangan yang ternyata tidak bisa dipulihkan.
   • Setelah dipulihkan, hasilnya diperiksa lagi (verifyRestore): tiap kartu, deck, gambar, info tambahan, dan format teks yang dijanjikan cadangan harus ada.
   Dites di tools/test-backup.js (Node) dan tools/qa-backup.py (Chromium sungguhan, IndexedDB sungguhan).
   ===================================================================== */
(function (root) {
  'use strict';
  var FC = root.FC = root.FC || {};
  var B = FC.backup = {};

  var FORMAT = 'akatsuki-fc-backup', SCHEMA = 3, UD = 'ud:', UX = 'ux:', UF = 'uf:';
  var LIM = { manifest: 4 * 1048576, data: 256 * 1048576, media: 3 * 1048576, entries: 60000, json: 300 * 1048576 };
  B.FORMAT = FORMAT; B.SCHEMA = SCHEMA; B.LIMITS = LIM;

  var MSG = {
    empty: 'Berkas kosong (0 byte). Unduhan atau penyalinan cadangan mungkin tidak selesai.',
    notbackup: 'Berkas ini bukan cadangan Akatsuki. Pilih berkas .zip (atau .json lama) hasil "Cadangkan" dari aplikasi ini.',
    truncated: 'Berkas cadangan terpotong: bagian akhirnya tidak ada. Biasanya unduhan, penyalinan, atau pengiriman belum selesai. Salin ulang berkasnya atau pakai cadangan yang lebih lama.',
    damaged: 'Berkas cadangan rusak',
    crc: 'Isi berkas cadangan rusak: sidik jari (CRC) tidak cocok',
    nomanifest: 'Zip ini bukan cadangan Akatsuki (daftar isi manifest.json tidak ada).',
    newer: 'Cadangan ini dibuat oleh versi aplikasi yang lebih baru. Perbarui aplikasi dulu, lalu coba lagi.',
    unsupported: 'Berkas zip ini memakai fitur yang tidak didukung (terenkripsi atau terlalu besar).',
    inconsistent: 'Isi cadangan tidak cocok dengan daftar isinya. Berkas mungkin diubah atau rusak, jadi tidak dipulihkan.',
    toobig: 'Berkas terlalu besar untuk dibuka dengan aman di perangkat ini.',
    json: 'Cadangan JSON tidak bisa dibaca',
    memory: 'Memori perangkat tidak cukup untuk membuka berkas ini. Tutup aplikasi lain lalu coba lagi.',
    unread: 'Berkas tidak bisa dibaca. Pilih ulang berkasnya (bisa jadi izin akses dicabut atau berkas dipindah).'
  };
  function err(code, detail) { var e = new Error(MSG[code] + (detail ? ' (' + detail + ').' : (/[.]$/.test(MSG[code]) ? '' : '.'))); e.code = code; e.backup = true; return e; }
  B.error = err;

  /* ---------- umum ---------- */
  var isNum = function (v) { return typeof v === 'number' && isFinite(v); };
  var enc = function (s) { return new TextEncoder().encode(s); };
  var dec = function (u8) { return new TextDecoder('utf-8').decode(u8); };
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  B.fmtBytes = function (n) { n = +n || 0; return n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(n < 10240 ? 1 : 0).replace('.', ',') + ' KB' : n < 1073741824 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : (n / 1073741824).toFixed(2).replace('.', ',') + ' GB'; };
  var readBuf = function (blob) {
    if (blob.arrayBuffer) return blob.arrayBuffer();
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; r.readAsArrayBuffer(blob); });
  };
  var readU8 = function (blob) { return readBuf(blob).then(function (b) { return new Uint8Array(b); }); };
  var tick = function () { return new Promise(function (res) { setTimeout(res, 0); }); };      // beri napas ke UI di antara pekerjaan panjang

  /* ---------- CRC-32 ---------- */
  var CRC_T = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  B.crc32 = function (u8, crc) {
    var c = crc ? ~crc : 0xffffffff;
    for (var i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
    return (~c) >>> 0;
  };

  /* ---------- deflate / inflate ---------- */
  function deflateRaw(u8) {
    if (typeof CompressionStream !== 'function' || typeof Response !== 'function' || typeof Blob !== 'function') return Promise.resolve(null);
    try {
      var cs = new CompressionStream('deflate-raw');
      return new Response(new Blob([u8]).stream().pipeThrough(cs)).arrayBuffer().then(function (b) { return new Uint8Array(b); }, function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  /** Inflate murni JS (cadangan bila DecompressionStream('deflate-raw') tidak ada di WebView lama). */
  var LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  var LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  var DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  var DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  var CLORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  function huff(lengths, n) {
    var count = new Uint16Array(16), symbol = new Uint16Array(n), offs = new Uint16Array(16), i;
    for (i = 0; i < n; i++) count[lengths[i]]++;
    for (i = 1; i < 15; i++) offs[i + 1] = offs[i] + count[i];
    for (i = 0; i < n; i++) if (lengths[i]) symbol[offs[lengths[i]]++] = i;
    return { count: count, symbol: symbol };
  }
  var FIXED = null;
  function fixedTables() {
    if (FIXED) return FIXED;
    var l = new Uint8Array(288), i;
    for (i = 0; i < 144; i++) l[i] = 8; for (; i < 256; i++) l[i] = 9; for (; i < 280; i++) l[i] = 7; for (; i < 288; i++) l[i] = 8;
    var d = new Uint8Array(30); for (i = 0; i < 30; i++) d[i] = 5;
    return (FIXED = { lit: huff(l, 288), dist: huff(d, 30) });
  }
  B.inflateJS = function (src, max) {
    var pos = 0, bb = 0, bc = 0, out = new Uint8Array(Math.max(1024, Math.min(src.length * 3, max))), op = 0;
    var bad = function () { return err('damaged', 'data terkompresi tidak valid'); };
    var bits = function (n) {
      while (bc < n) { if (pos >= src.length) throw bad(); bb |= src[pos++] << bc; bc += 8; }
      var v = bb & ((1 << n) - 1); bb >>>= n; bc -= n; return v;
    };
    var sym = function (h) {
      var code = 0, first = 0, index = 0;
      for (var len = 1; len <= 15; len++) {
        code |= bits(1);
        var c = h.count[len];
        if (code - c < first) return h.symbol[index + (code - first)];
        index += c; first += c; first <<= 1; code <<= 1;
      }
      throw bad();
    };
    var put = function (b) { if (op >= out.length) { if (out.length >= max) throw err('toobig'); var n = new Uint8Array(Math.min(max, out.length * 2)); n.set(out); out = n; } out[op++] = b; };
    var last;
    do {
      last = bits(1);
      var type = bits(2), i;
      if (type === 0) {
        bb = 0; bc = 0;
        if (pos + 4 > src.length) throw bad();
        var len = src[pos] | (src[pos + 1] << 8), nlen = src[pos + 2] | (src[pos + 3] << 8); pos += 4;
        if ((len ^ 0xffff) !== nlen || pos + len > src.length) throw bad();
        for (i = 0; i < len; i++) put(src[pos++]);
      } else if (type === 1 || type === 2) {
        var T;
        if (type === 1) T = fixedTables();
        else {
          var nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, lens = new Uint8Array(320);
          if (nl > 286 || nd > 30) throw bad();
          var cl = new Uint8Array(19);
          for (i = 0; i < nc; i++) cl[CLORDER[i]] = bits(3);
          var clh = huff(cl, 19), idx = 0;
          while (idx < nl + nd) {
            var s = sym(clh);
            if (s < 16) lens[idx++] = s;
            else {
              var prev = 0, rep;
              if (s === 16) { if (!idx) throw bad(); prev = lens[idx - 1]; rep = 3 + bits(2); } else if (s === 17) rep = 3 + bits(3); else rep = 11 + bits(7);
              if (idx + rep > nl + nd) throw bad();
              while (rep--) lens[idx++] = prev;
            }
          }
          T = { lit: huff(lens.subarray(0, nl), nl), dist: huff(lens.subarray(nl, nl + nd), nd) };
        }
        for (;;) {
          var s2 = sym(T.lit);
          if (s2 < 256) put(s2);
          else if (s2 === 256) break;
          else {
            s2 -= 257; if (s2 >= 29) throw bad();
            var ln = LBASE[s2] + bits(LEXT[s2]), ds = sym(T.dist);
            if (ds >= 30) throw bad();
            var dist = DBASE[ds] + bits(DEXT[ds]);
            if (dist > op) throw bad();
            for (var k = 0; k < ln; k++) put(out[op - dist]);
          }
        }
      } else throw bad();
    } while (!last);
    return out.subarray(0, op);
  };
  function inflateRaw(u8, max) {
    var native = null;
    if (typeof DecompressionStream === 'function' && typeof Blob === 'function') { try { native = new DecompressionStream('deflate-raw'); } catch (e) { native = null; } }
    if (!native) { try { return Promise.resolve(B.inflateJS(u8, max)); } catch (e) { return Promise.reject(e); } }
    var reader = new Blob([u8]).stream().pipeThrough(native).getReader(), chunks = [], total = 0;
    var pump = function () {
      return reader.read().then(function (r) {
        if (r.done) { var out = new Uint8Array(total), o = 0; chunks.forEach(function (c) { out.set(c, o); o += c.length; }); return out; }
        total += r.value.length;
        if (total > max) { try { reader.cancel(); } catch (e) {} throw err('toobig'); }
        chunks.push(r.value); return pump();
      });
    };
    return pump().catch(function (e) { throw e && e.backup ? e : err('damaged', 'data terkompresi tidak valid'); });
  }

  /* ---------- ZIP: tulis ---------- */
  function dosTime(d) { return { t: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), d: (Math.max(0, d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() }; }
  function ZipWriter() { this.parts = []; this.offset = 0; this.entries = []; this.when = dosTime(new Date()); }
  /** data: Uint8Array atau Blob. info: {crc, usize, csize?, method (0|8)}. */
  ZipWriter.prototype.add = function (name, data, info) {
    var nb = enc(name), h = new DataView(new ArrayBuffer(30)), csize = info.csize != null ? info.csize : info.usize;
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, info.method, true);
    h.setUint16(10, this.when.t, true); h.setUint16(12, this.when.d, true); h.setUint32(14, info.crc >>> 0, true);
    h.setUint32(18, csize, true); h.setUint32(22, info.usize, true); h.setUint16(26, nb.length, true); h.setUint16(28, 0, true);
    this.entries.push({ name: nb, crc: info.crc >>> 0, csize: csize, usize: info.usize, method: info.method, off: this.offset });
    this.parts.push(new Uint8Array(h.buffer), nb, data);
    this.offset += 30 + nb.length + csize;
  };
  ZipWriter.prototype.finish = function () {
    var cd = [], cdSize = 0, self = this;
    if (this.entries.length > 65000 || this.offset > 0xfffffff0) throw err('unsupported', 'terlalu banyak berkas');
    this.entries.forEach(function (e) {
      var h = new DataView(new ArrayBuffer(46));
      h.setUint32(0, 0x02014b50, true); h.setUint16(4, 20, true); h.setUint16(6, 20, true); h.setUint16(8, 0x0800, true); h.setUint16(10, e.method, true);
      h.setUint16(12, self.when.t, true); h.setUint16(14, self.when.d, true); h.setUint32(16, e.crc, true); h.setUint32(20, e.csize, true); h.setUint32(24, e.usize, true);
      h.setUint16(28, e.name.length, true); h.setUint32(42, e.off, true);
      cd.push(new Uint8Array(h.buffer), e.name); cdSize += 46 + e.name.length;
    });
    var t = new DataView(new ArrayBuffer(22));
    t.setUint32(0, 0x06054b50, true); t.setUint16(8, this.entries.length, true); t.setUint16(10, this.entries.length, true); t.setUint32(12, cdSize, true); t.setUint32(16, this.offset, true);
    return new Blob(this.parts.concat(cd, [new Uint8Array(t.buffer)]), { type: 'application/zip' });
  };

  /* ---------- ZIP: baca (Blob.slice, tanpa memuat seluruh berkas) ---------- */
  var u16 = function (v, o) { return v.getUint16(o, true); }, u32 = function (v, o) { return v.getUint32(o, true); };
  /** Buka zip: Promise<{size, entries: Map(nama → {name, method, crc, csize, usize, off, flags})}>. Galat berkode untuk berkas terpotong/rusak. */
  B.zipOpen = function (blob) {
    var size = blob.size;
    if (!size) return Promise.reject(err('empty'));
    if (size < 22) return Promise.reject(err('truncated'));
    var tailLen = Math.min(size, 22 + 65535);
    return readU8(blob.slice(size - tailLen)).then(function (tail) {
      var v = new DataView(tail.buffer, tail.byteOffset, tail.byteLength), p = -1;
      for (var i = tail.length - 22; i >= 0; i--) if (u32(v, i) === 0x06054b50) { p = i; break; }
      if (p < 0) throw err('truncated');
      var total = u16(v, p + 10), cdSize = u32(v, p + 12), cdOff = u32(v, p + 16);
      if (total === 0xffff || cdSize === 0xffffffff || cdOff === 0xffffffff) throw err('unsupported');
      if (cdOff + cdSize > size) throw err('truncated');
      if (total > LIM.entries) throw err('unsupported', 'terlalu banyak berkas');
      return readU8(blob.slice(cdOff, cdOff + cdSize)).then(function (cd) {
        var dv = new DataView(cd.buffer, cd.byteOffset, cd.byteLength), o = 0, map = new Map();
        for (var n = 0; n < total; n++) {
          if (o + 46 > cd.length || u32(dv, o) !== 0x02014b50) throw err('damaged', 'daftar isi zip rusak');
          var flags = u16(dv, o + 8), nameLen = u16(dv, o + 28), extraLen = u16(dv, o + 30), cmLen = u16(dv, o + 32);
          if (o + 46 + nameLen > cd.length) throw err('damaged', 'daftar isi zip rusak');
          var name = dec(cd.subarray(o + 46, o + 46 + nameLen));
          var e = { name: name, flags: flags, method: u16(dv, o + 10), crc: u32(dv, o + 16), csize: u32(dv, o + 20), usize: u32(dv, o + 24), off: u32(dv, o + 42) };
          if (!/(^\/)|(\.\.)|\\|[\u0000-\u001f]/.test(name) && !map.has(name)) map.set(name, e);      // nama berbahaya atau ganda diabaikan
          o += 46 + nameLen + extraLen + cmLen;
        }
        return { size: size, entries: map };
      });
    });
  };
  /** Baca satu berkas dari zip, memeriksa ukuran dan CRC-32. max = batas ukuran hasil (tidak dipercaya: ukuran di zip bisa dipalsukan). */
  B.zipRead = function (blob, e, max) {
    if (e.flags & 1) return Promise.reject(err('unsupported'));
    if (e.method !== 0 && e.method !== 8) return Promise.reject(err('unsupported', 'metode kompresi ' + e.method));
    if (e.usize > max || e.csize > max + (max >> 3) + 1024) return Promise.reject(err('toobig', e.name));
    if (e.off + 30 > blob.size) return Promise.reject(err('truncated'));
    return readU8(blob.slice(e.off, e.off + 30)).then(function (h) {
      var v = new DataView(h.buffer, h.byteOffset, h.byteLength);
      if (u32(v, 0) !== 0x04034b50) throw err('damaged', 'kepala berkas "' + e.name + '" rusak');
      var start = e.off + 30 + u16(v, 26) + u16(v, 28);
      if (start + e.csize > blob.size) throw err('truncated');
      return readU8(blob.slice(start, start + e.csize));
    }).then(function (raw) {
      if (e.method === 0) { if (raw.length !== e.usize) throw err('damaged', 'ukuran "' + e.name + '" tidak cocok'); return raw; }
      return inflateRaw(raw, e.usize).then(function (out) { if (out.length !== e.usize) throw err('damaged', 'ukuran "' + e.name + '" tidak cocok'); return out; });
    }).then(function (u8) {
      if (B.crc32(u8) !== (e.crc >>> 0)) throw err('crc', '"' + e.name + '"');
      return u8;
    });
  };

  /* ---------- ringkasan isi (dari data.json atau JSON lama) ---------- */
  var refIdsOf = function (kv, marks) {
    var out = new Set();
    Object.keys(kv || {}).forEach(function (k) {
      if (k.indexOf(UX) !== 0) return;
      var x = kv[k]; if (!x || typeof x !== 'object' || !x.cards || typeof x.cards !== 'object') return;
      Object.keys(x.cards).forEach(function (cid) { var e = x.cards[cid]; if (e && typeof e === 'object') { if (typeof e.f === 'string') out.add(e.f); if (typeof e.b === 'string') out.add(e.b); } });
    });
    (marks || []).forEach(function (m) { var c = m && m.c; if (c) { if (typeof c.imgF === 'string') out.add(c.imgF); if (typeof c.imgB === 'string') out.add(c.imgB); } });
    return out;
  };
  B.refIds = function (data) { var s = refIdsOf(data.kv, data.marks), o = []; s.forEach(function (id) { if (FC.media ? FC.media.isId(id) : /^m_[a-z0-9]{6,20}$/.test(id)) o.push(id); }); return o; };
  /** Ringkasan isi cadangan (deck, kartu, gambar, info, format, dll.) dari objek data. */
  B.summarize = function (d) {
    var kv = (d && d.kv && typeof d.kv === 'object') ? d.kv : {}, decks = [], deckCards = 0, images = 0, info = 0, fmt = 0;
    Object.keys(kv).forEach(function (k) {
      var v = kv[k];
      if (k.indexOf(UD) !== 0 || !v || typeof v !== 'object' || !Array.isArray(v.cards)) return;
      var id = k.slice(UD.length), x = kv[UX + id], f = kv[UF + id], im = 0, nf = 0, fm = 0;
      if (x && typeof x === 'object' && x.cards && typeof x.cards === 'object') Object.keys(x.cards).forEach(function (c) { var e = x.cards[c]; if (!e || typeof e !== 'object') return; if (e.f || e.b) im++; if (e.x && typeof e.x === 'object') nf++; });
      if (f && typeof f === 'object' && f.cards && typeof f.cards === 'object') fm = Object.keys(f.cards).length;
      decks.push({ id: id, title: typeof v.title === 'string' ? v.title : id, cards: v.cards.length, images: im, info: nf, fmt: fm, updated: +v.updated || 0 });
      deckCards += v.cards.length; images += im; info += nf; fmt += fm;
    });
    decks.sort(function (a, b) { return a.title < b.title ? -1 : a.title > b.title ? 1 : 0; });
    var q = kv.quizBest && typeof kv.quizBest === 'object' ? Object.keys(kv.quizBest).length : 0;
    return { cards: Array.isArray(d.cards) ? d.cards.length : 0, log: Array.isArray(d.log) ? d.log.length : 0, marks: Array.isArray(d.marks) ? d.marks.length : 0,
      decks: decks, deckCards: deckCards, cardsWithImages: images, cardsWithInfo: info, cardsWithFormat: fmt, quizBest: q,
      bunpou: d.bunpou && typeof d.bunpou === 'object' ? Object.keys(d.bunpou).length : 0, settings: !!d.settings, refs: B.refIds(d).length };
  };

  var extOf = function (type) { return type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg'; };
  var stamp = function (d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes()); };
  B.fileName = function (ext, d) { return 'flashcard-akatsuki-cadangan-' + stamp(d || new Date()) + (ext || '.zip'); };

  /* ---------- perkiraan sebelum membuat ---------- */
  B.estimate = function () {
    var S = FC.store, M = FC.media, mst = M ? M.stats() : { count: 0, bytes: 0 };
    return S.allLog().then(function (log) {
      var kvBytes = 0; try { kvBytes = JSON.stringify(S._kv).length; } catch (e) {}
      var raw = S._cards.size * 260 + log.length * 150 + S._marks.size * 420 + kvBytes, refs = M ? M.referenced().size : 0;
      return { cards: S._cards.size, log: log.length, marks: S._marks.size, decks: FC.userDecks ? FC.userDecks.totals().decks : 0, images: refs, imageBytes: mst.bytes, rawBytes: raw,
        approxBytes: Math.round(raw / 4) + mst.bytes };
    });
  };

  /* ---------- buat ---------- */
  /**
   * Buat paket cadangan. Promise<{blob, name, size, manifest, warnings:[], verified:true}>.
   * Galat dilempar bila ada yang tidak beres (gambar tak terbaca, paket gagal diverifikasi): tidak pernah memberi cadangan yang diam-diam tidak lengkap.
   */
  B.create = function (opts) {
    opts = opts || {};
    var S = FC.store, M = FC.media, say = function (f, t) { if (opts.onProgress) opts.onProgress(f, t); }, now = new Date(), zw = new ZipWriter(), warnings = [], mediaList = [], dataObj;
    say(0.02, 'Menyiapkan data');
    return S.flush().then(function () { return M ? M.ready : null; }).then(function () { return S.exportJSON({ media: false }); }).then(function (obj) {
      dataObj = obj; dataObj.exportedAt = now.getTime();
      say(0.08, 'Memampatkan data');
      var json = enc(JSON.stringify(obj));
      return deflateRaw(json).then(function (z) {
        var useZ = z && z.length < json.length;
        zw.add('data.json', useZ ? z : json, { crc: B.crc32(json), usize: json.length, csize: useZ ? z.length : json.length, method: useZ ? 8 : 0 });
        dataObj._jsonBytes = json.length; dataObj._zBytes = useZ ? z.length : json.length;
      });
    }).then(function () {
      var refs = M ? B.refIds(dataObj) : [], done = 0;
      if (!refs.length) return { count: 0, missing: [] };
      say(0.15, 'Menyalin gambar');
      return M.exportBlobs(refs, function (it) {
        return readU8(it.blob).then(function (u8) {
          var type = M.sniff(u8);
          if (!type || ['image/jpeg', 'image/png', 'image/webp'].indexOf(type) < 0) { warnings.push('Gambar ' + it.id + ' berjenis tidak didukung dan tidak ikut dicadangkan.'); return; }
          var file = 'media/' + it.id + '.' + extOf(type);
          zw.add(file, it.blob.slice(0, it.blob.size, type), { crc: B.crc32(u8), usize: u8.length, method: 0 });
          mediaList.push({ id: it.id, file: file, type: type, w: it.w | 0, h: it.h | 0, size: u8.length });
          done++; if (done % 8 === 0) { say(0.15 + 0.55 * Math.min(1, done / refs.length), 'Menyalin gambar ' + done + ' dari ' + refs.length); return tick(); }
        });
      }).then(function (r) { r.count = mediaList.length; return r; });
    }).then(function (mr) {
      if (mr.missing.length) warnings.push(mr.missing.length + ' gambar dirujuk kartu tetapi tidak ada di penyimpanan perangkat, jadi tidak bisa dicadangkan (kartunya tetap ikut tanpa gambar itu).');
      var sum = B.summarize(dataObj), mbytes = mediaList.reduce(function (a, m) { return a + m.size; }, 0);
      var manifest = {
        format: FORMAT, schema: SCHEMA, app: FC.BUILD || null, createdAt: now.getTime(), features: S.FEATURES ? S.FEATURES.slice() : [],
        counts: { cards: sum.cards, log: sum.log, marks: sum.marks, decks: sum.decks.length, deckCards: sum.deckCards, media: mediaList.length, cardsWithImages: sum.cardsWithImages, cardsWithInfo: sum.cardsWithInfo, cardsWithFormat: sum.cardsWithFormat, quizBest: sum.quizBest, bunpou: sum.bunpou },
        sizes: { data: dataObj._jsonBytes, dataCompressed: dataObj._zBytes, media: mbytes },
        decks: sum.decks, media: mediaList, missingMedia: mr.missing
      };
      var mj = enc(JSON.stringify(manifest, null, 1));
      zw.add('manifest.json', mj, { crc: B.crc32(mj), usize: mj.length, method: 0 });
      var rd = enc('Cadangan Flashcard Akatsuki (赤月)\r\n\r\ndata.json = progres belajar, riwayat, deck buatan sendiri, pengaturan.\r\nmedia/ = gambar kartu.\r\nmanifest.json = daftar isi.\r\n\r\nJangan diubah. Pulihkan lewat Pengaturan > Pulihkan cadangan di aplikasi.\r\n');
      zw.add('BACA-SAYA.txt', rd, { crc: B.crc32(rd), usize: rd.length, method: 0 });
      var blob = zw.finish();
      say(0.75, 'Memeriksa hasil cadangan');
      return B.inspect(blob, { onProgress: function (f, t) { say(0.75 + 0.24 * f, 'Memeriksa hasil cadangan'); } }).then(function (r) {
        if (!r.ok) throw new Error('Cadangan yang baru dibuat gagal diperiksa, jadi tidak disimpan: ' + r.error.message);
        if (r.media.bad.length) throw new Error('Cadangan yang baru dibuat memuat gambar rusak, jadi tidak disimpan. Coba lagi.');
        var c = r.manifest.counts;
        if (c.cards !== sum.cards || c.log !== sum.log || c.marks !== sum.marks || c.media !== mediaList.length || r.data.cards.length !== sum.cards || r.data.log.length !== sum.log) throw new Error('Cadangan yang baru dibuat tidak cocok dengan data aslinya, jadi tidak disimpan. Coba lagi.');
        say(1, 'Selesai');
        return { blob: blob, name: B.fileName('.zip', now), size: blob.size, manifest: manifest, summary: sum, warnings: warnings, verified: true };
      });
    });
  };

  /* ---------- periksa ---------- */
  var fail = function (e) { return { ok: false, error: { code: e.code || 'damaged', message: e.message } }; };
  var memErr = function (e) { return e && e.backup ? e : (e && (e.name === 'RangeError' || /memory|alloc/i.test(String(e.message))) ? err('memory') : e); };

  /**
   * Periksa berkas cadangan TANPA mengubah apa pun. Promise<{ok:true, kind, name, size, createdAt, schema, app, features, data, summary, media:{...}, warnings} | {ok:false, error:{code,message}}>.
   * kind: 'zip' (paket skema 3) · 'json' (cadangan JSON v2) · 'legacy' (cadangan SRS lama). file: Blob/File (nama dari file.name).
   */
  B.inspect = function (file, opts) {
    opts = opts || {};
    var say = function (f, t) { if (opts.onProgress) opts.onProgress(f, t); };
    if (!file || typeof file.size !== 'number') return Promise.resolve(fail(err('unread')));
    if (!file.size) return Promise.resolve(fail(err('empty')));
    return readU8(file.slice(0, 4)).then(function (head) {
      if (head[0] === 0x50 && head[1] === 0x4b) return inspectZip(file, say);
      return inspectJson(file, say);
    }).then(function (r) { if (r.ok) { r.name = file.name || ''; r.size = file.size; } return r; }, function (e) { e = memErr(e); return e && e.backup ? fail(e) : fail(err('unread', e && e.message)); });
  };

  function inspectZip(file, say) {
    var Z, manifest, warnings = [];
    return B.zipOpen(file).then(function (z) {
      Z = z; var me = Z.entries.get('manifest.json');
      if (!me) throw err('nomanifest');
      say(0.03, 'Membaca daftar isi');
      return B.zipRead(file, me, LIM.manifest);
    }).then(function (mu) {
      try { manifest = JSON.parse(dec(mu)); } catch (e) { throw err('nomanifest'); }
      if (!manifest || manifest.format !== FORMAT) throw err('nomanifest');
      if (!Number.isInteger(manifest.schema) || manifest.schema < 3) throw err('damaged', 'versi cadangan tidak dikenali');
      if (manifest.schema > SCHEMA) throw err('newer');
      var de = Z.entries.get('data.json'); if (!de) throw err('damaged', 'data.json tidak ada');
      say(0.08, 'Memeriksa data');
      return B.zipRead(file, de, LIM.data);
    }).then(function (du) {
      var data; try { data = JSON.parse(dec(du)); } catch (e) { throw err('damaged', 'data.json tidak bisa dibaca'); }
      du = null;
      if (!data || data.format !== FORMAT || !Array.isArray(data.cards) || !Array.isArray(data.log) || !Array.isArray(data.marks)) throw err('damaged', 'isi data.json tidak lengkap');
      var c = manifest.counts || {};
      if (c.cards !== data.cards.length || c.log !== data.log.length || c.marks !== data.marks.length) throw err('inconsistent');
      var sum = B.summarize(data), mlist = Array.isArray(manifest.media) ? manifest.media : [], bad = [], good = [], bytes = 0, ids = new Set();
      if (c.media !== mlist.length) throw err('inconsistent');
      var refs = B.refIds(data), n = 0;
      return mlist.reduce(function (p, m) {
        return p.then(function () {
          n++; if (n % 6 === 0) { say(0.12 + 0.86 * n / Math.max(1, mlist.length), 'Memeriksa gambar ' + n + ' dari ' + mlist.length); return tick(); }
        }).then(function () {
          if (!m || typeof m !== 'object' || !(FC.media ? FC.media.isId(m.id) : /^m_[a-z0-9]{6,20}$/.test(m.id)) || typeof m.file !== 'string' || ids.has(m.id)) { bad.push(m && m.id ? String(m.id) : '?'); return; }
          ids.add(m.id);
          var e = Z.entries.get(m.file);
          if (!e) { bad.push(m.id); return; }
          return B.zipRead(file, e, LIM.media).then(function (u8) {
            var type = FC.media ? FC.media.sniff(u8) : null;
            if (FC.media && ['image/jpeg', 'image/png', 'image/webp'].indexOf(type) < 0) { bad.push(m.id); return; }
            good.push({ id: m.id, file: m.file, type: type || m.type, w: m.w | 0, h: m.h | 0, size: u8.length }); bytes += u8.length;
          }, function (e2) { if (e2 && (e2.code === 'crc' || e2.code === 'damaged' || e2.code === 'toobig')) { bad.push(m.id); return; } throw e2; });
        });
      }, Promise.resolve()).then(function () {
        var have = new Set(good.map(function (g) { return g.id; })), dangling = refs.filter(function (id) { return !have.has(id); });
        if (bad.length) warnings.push(bad.length + ' gambar di dalam berkas ini rusak atau hilang.');
        if (dangling.length - bad.length > 0 && (manifest.missingMedia || []).length) warnings.push((manifest.missingMedia || []).length + ' gambar sudah tidak ada di perangkat asal saat cadangan dibuat.');
        var entries = good.slice(), byId = new Map(good.map(function (g) { return [g.id, g]; }));
        return { ok: true, kind: 'zip', schema: manifest.schema, app: manifest.app || null, createdAt: manifest.createdAt || data.exportedAt || 0, features: manifest.features || data.features || [],
          data: data, manifest: manifest, summary: sum, warnings: warnings,
          media: { entries: entries, count: entries.length, bytes: bytes, bad: bad, dangling: dangling,
            read: function (id) { var g = byId.get(id), e = g && Z.entries.get(g.file); return e ? B.zipRead(file, e, LIM.media) : Promise.resolve(null); } } };
      });
    });
  }

  function inspectJson(file, say) {
    if (file.size > LIM.json) return Promise.reject(err('toobig'));
    say(0.1, 'Membaca berkas');
    var read = file.text ? file.text() : new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; r.readAsText(file); });
    return read.then(function (text) {
      var obj;
      try { obj = JSON.parse(text); } catch (e) {
        var tr = text.replace(/\s+$/, ''), cut = tr.length && tr.charAt(tr.length - 1) !== '}' && tr.charAt(0) === '{';
        if (cut) throw err('truncated');
        throw err(/^[\s\uFEFF]*[{[]/.test(text) ? 'json' : 'notbackup', /^[\s\uFEFF]*[{[]/.test(text) ? 'JSON tidak valid' : '');
      }
      text = null; say(0.7, 'Memeriksa isi');
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw err('notbackup');
      if (obj.format === FORMAT) {
        if (+obj.schema > SCHEMA) throw err('newer');
        if (!Array.isArray(obj.cards) && !Array.isArray(obj.log) && !Array.isArray(obj.marks) && !obj.kv) throw err('damaged', 'tidak ada data kartu');
        obj.cards = Array.isArray(obj.cards) ? obj.cards : []; obj.log = Array.isArray(obj.log) ? obj.log : []; obj.marks = Array.isArray(obj.marks) ? obj.marks : [];
        var inline = Array.isArray(obj.media) ? obj.media : [], bytes = 0, entries = [], bad = [];
        inline.forEach(function (m) {
          if (!m || typeof m !== 'object' || typeof m.data !== 'string' || !(FC.media ? FC.media.isId(m.id) : true)) { bad.push(m && m.id ? String(m.id) : '?'); return; }
          var sz = Math.floor(m.data.length * 3 / 4); bytes += sz; entries.push({ id: m.id, size: sz, type: m.type });
        });
        var sum = B.summarize(obj), have = new Set(entries.map(function (e) { return e.id; })), refs = B.refIds(obj), dangling = refs.filter(function (id) { return !have.has(id); });
        var w = [];
        if (!obj.features) w.push('Cadangan versi lama: gambar, info tambahan, dan format teks yang sudah ada di perangkat ini tidak akan dihapus.');
        if (bad.length) w.push(bad.length + ' gambar di dalam berkas ini rusak.');
        return { ok: true, kind: 'json', schema: obj.schema || 2, app: obj.app || null, createdAt: obj.exportedAt || 0, features: obj.features || [], data: obj, manifest: null, summary: sum, warnings: w,
          media: { entries: entries, count: entries.length, bytes: bytes, bad: bad, dangling: dangling, inline: true } };
      }
      if (obj.decks && obj.log) return { ok: true, kind: 'legacy', schema: 1, app: null, createdAt: 0, features: [], data: obj, manifest: null, warnings: [],
        summary: { cards: 0, log: Array.isArray(obj.log) ? obj.log.length : 0, marks: 0, decks: [], deckCards: 0, cardsWithImages: 0, cardsWithInfo: 0, cardsWithFormat: 0, quizBest: 0, bunpou: 0, settings: false, refs: 0 }, media: { entries: [], count: 0, bytes: 0, bad: [], dangling: [] } };
      throw err('notbackup');
    });
  }

  /* ---------- pratinjau pemulihan ---------- */
  B.freeSpace = function () {
    try { if (navigator.storage && navigator.storage.estimate) return navigator.storage.estimate().then(function (e) { return e && e.quota ? { quota: e.quota, usage: e.usage || 0, free: Math.max(0, e.quota - (e.usage || 0)) } : null; }, function () { return null; }); } catch (e) {}
    return Promise.resolve(null);
  };
  /** Apa yang akan terjadi bila `r` (hasil inspect) dipulihkan dengan `mode`. Tidak mengubah apa pun. */
  B.plan = function (r, mode) {
    var S = FC.store, M = FC.media, problems = [], warns = [];
    if (r.kind === 'legacy') return Promise.resolve({ legacy: true, problems: problems, warnings: ['Cadangan SRS versi lama: riwayat harinya dihitung di Statistik; jadwal kartu dimulai dari awal dengan FSRS.'], blocked: false });
    return Promise.all([S.previewImport(r.data, mode), B.freeSpace()]).then(function (a) {
      var pv = a[0], sp = a[1], add = 0, addBytes = 0, exist = 0, mst = M ? M.stats() : { count: 0, bytes: 0, };
      r.media.entries.forEach(function (e) { if (M && M.has(e.id)) exist++; else { add++; addBytes += e.size || 0; } });
      var cap = M ? M.LIMITS.totalBytes : Infinity;
      if (M && mst.bytes + addBytes > cap) problems.push('Ruang gambar aplikasi (' + B.fmtBytes(cap) + ') tidak cukup: perlu tambahan ' + B.fmtBytes(addBytes) + ', terpakai ' + B.fmtBytes(mst.bytes) + '. Hapus gambar atau deck yang tidak dipakai dulu.');
      var need = Math.round(addBytes * 1.15 + (r.size || 0) * 0.5 + 4 * 1048576);
      if (sp && sp.free < need) warns.push('Ruang penyimpanan mungkin tidak cukup (perlu sekitar ' + B.fmtBytes(need) + ', tersisa sekitar ' + B.fmtBytes(sp.free) + '). Kalau penuh, pemulihan dibatalkan tanpa mengubah data.');
      if (r.media.bad.length) warns.push(r.media.bad.length + ' gambar di berkas rusak: kartu terkait dipulihkan tanpa gambar itu.');
      else if (r.media.dangling.length) warns.push(r.media.dangling.length + ' gambar yang dirujuk kartu tidak ada di cadangan: kartu terkait dipulihkan tanpa gambar itu.');
      if (mode === 'replace') pv.decks.forEach(function (d) { if (d.deviceNewer) warns.push('Deck "' + d.title + '" di perangkat ini lebih baru (' + d.deviceCards + ' kartu) daripada di cadangan (' + d.cards + ' kartu); akan diganti versi cadangan.'); });
      return { legacy: false, mode: mode, preview: pv, media: { inBackup: r.media.count, existing: exist, toAdd: add, addBytes: addBytes, used: mst.bytes, cap: cap }, space: sp, need: need, problems: problems, warnings: warns, blocked: problems.length > 0 };
    });
  };

  /* ---------- pulihkan + verifikasi ---------- */
  /** Pulihkan hasil inspect `r` dengan mode 'merge' | 'replace'. Promise<{rep, check}>; galat bila gagal (data tidak berubah kecuali gambar tambahan yang aman). */
  B.restore = function (r, mode, opts) {
    opts = opts || {};
    if (!r || !r.ok) return Promise.reject(new Error('Berkas cadangan belum diperiksa.'));
    var S = FC.store, say = function (f, t) { if (opts.onProgress) opts.onProgress(f, t); };
    say(0.02, 'Menyimpan');
    var o = {};
    if (r.kind === 'zip') o.media = { entries: r.media.entries, read: r.media.read, onProgress: function (n, t) { say(0.05 + 0.75 * n / Math.max(1, t), 'Memulihkan gambar ' + n + ' dari ' + t); } };
    return S.flush().then(function () { return S.importJSON(r.data, mode, o); }).then(function (rep) {
      say(0.9, 'Memuat ulang deck');
      if (FC.userDecks && FC.userDecks.load) FC.userDecks.load();
      var check = B.verifyRestore(r, mode, rep);
      say(1, 'Selesai');
      return { rep: rep, check: check };
    });
  };
  /**
   * Cocokkan keadaan sekarang dengan yang dijanjikan cadangan (dipanggil setelah FC.userDecks.load()):
   * tiap kartu progres cadangan ada (dan tidak lebih lama), tiap deck pemenang ada dengan jumlah kartu yang sama, tiap gambar yang dirujuk ada,
   * info tambahan dan format teks terpasang, skor kuis ada. Mengembalikan {ok, problems:[teks], stats:{...}}.
   */
  B.verifyRestore = function (r, mode, rep) {
    var S = FC.store, M = FC.media, UDK = FC.userDecks, d = r.data, problems = [], st = { cards: 0, cardsExpected: 0, decks: 0, decksExpected: 0, imagesExpected: 0, imagesMissing: 0, infoExpected: 0, infoFound: 0, fmtExpected: 0, fmtFound: 0 };
    if (r.kind === 'legacy') return { ok: true, problems: problems, stats: st };
    (d.cards || []).forEach(function (c) {
      if (!c || typeof c.k !== 'string' || !/:(f|r)$/.test(c.k)) return;
      st.cardsExpected++; var cur = S.getCard(c.k);
      if (cur && (cur.lr || 0) >= (c.lr || 0)) st.cards++;
    });
    if (st.cards < st.cardsExpected) problems.push((st.cardsExpected - st.cards) + ' kartu belajar tidak ditemukan atau lebih lama dari cadangan.');
    var kv = d.kv || {}, won = new Set();
    S.kvKeys(UD).forEach(function (k) { var id = k.slice(UD.length), v = kv[k]; if (v && Array.isArray(v.cards)) { var cur = S.getKv(k); if (cur === v || (cur && JSON.stringify(cur) === JSON.stringify(v))) won.add(id); } });
    won.forEach(function (id) {
      var v = kv[UD + id], cards = UDK ? UDK.cards(id) : [];
      st.decksExpected++;
      if (!UDK || !UDK.has(id)) { problems.push('Deck "' + (v.title || id) + '" tidak termuat setelah dipulihkan.'); return; }
      st.decks++;
      if (cards.length !== v.cards.length) problems.push('Deck "' + (v.title || id) + '": ' + cards.length + ' kartu termuat dari ' + v.cards.length + ' di cadangan.');
      var x = kv[UX + id], f = kv[UF + id];
      cards.forEach(function (c) {
        [c.imgF, c.imgB].forEach(function (m) { if (m) { st.imagesExpected++; if (M && !M.has(m)) st.imagesMissing++; } });
      });
      if (x && x.cards) Object.keys(x.cards).forEach(function (cid) { var e = x.cards[cid]; if (e && e.x) { st.infoExpected++; var c = cards.filter(function (q) { return q._id === cid; })[0]; if (c && c.info) st.infoFound++; } });
      if (f && f.cards) Object.keys(f.cards).forEach(function (cid) { st.fmtExpected++; var c = cards.filter(function (q) { return q._id === cid; })[0]; if (c && c.fmt) st.fmtFound++; });
    });
    if (st.imagesMissing) problems.push(st.imagesMissing + ' gambar kartu tidak ada di penyimpanan.');
    if (st.infoFound < st.infoExpected) problems.push((st.infoExpected - st.infoFound) + ' kartu kehilangan informasi tambahan.');
    if (st.fmtFound < st.fmtExpected) problems.push((st.fmtExpected - st.fmtFound) + ' kartu kehilangan format teks.');
    return { ok: problems.length === 0, problems: problems, stats: st };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = B;
})(typeof window !== 'undefined' ? window : globalThis);
