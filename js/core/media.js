/* =====================================================================
   js/core/media.js — GAMBAR KARTU: penyimpanan Blob, validasi, kompresi, cadangan, dan pembersihan.
   • Gambar TIDAK disimpan di objek kartu. Kartu hanya memegang id media (kartu.imgF / kartu.imgB, "m_xxxxxxxx"); isi gambarnya
     ada di IndexedDB terpisah "akatsuki-media" (store "media": {id, blob, thumb, type, w, h, size, ts}). Database progres
     "akatsuki-fc" TIDAK disentuh (versinya tetap 1), jadi APK/versi lama tetap bisa membukanya.
   • Semua gambar dikompres ulang di perangkat: sisi terpanjang <= 1280 px, WebP (atau JPEG), diusahakan <= 300 KB. Metadata EXIF
     (termasuk lokasi GPS) ikut terbuang. Jenis berkas dicek dari isi (magic bytes), bukan dari nama atau tipe yang dilaporkan.
   • Berjalan tanpa internet: hanya memakai IndexedDB dan canvas bawaan browser/WebView, tanpa izin Android tambahan.
   • Gambar yang tidak dipakai kartu mana pun (atau bintang) dibersihkan saat aplikasi dimulai (gc), setelah usia minimal tertentu,
     sehingga "Urungkan" hapus kartu/deck dan ganti gambar tidak pernah kehilangan data.
   • Bila IndexedDB tidak ada: jatuh ke penyimpanan memori (mode "memory") supaya fitur tetap jalan sampai halaman ditutup.
   Logika murni (sniff, fitSize, id, base64, gc, cadangan) dites di tools/test-media.js; kompresi dites di browser (tools/qa-media.py).
   ===================================================================== */
(function (root) {
  'use strict';
  var FC = root.FC = root.FC || {};

  var DB_NAME = 'akatsuki-media', DB_VER = 1, STORE = 'media';
  var ID_RE = /^m_[a-z0-9]{6,20}$/;
  var LIMITS = {
    inputBytes: 20 * 1024 * 1024,      // berkas pilihan pengguna maksimal 20 MB sebelum dikompres
    pixels: 80e6,                      // 80 megapiksel (foto kamera biasa 12 sampai 50 MP)
    edge: 1280,                        // sisi terpanjang hasil kompresi
    minEdge: 480,                      // batas terkecil saat memperkecil demi ukuran berkas
    targetBytes: 300 * 1024,           // sasaran ukuran per gambar
    maxBytes: 900 * 1024,              // gambar hasil kompresi di atas ini ditolak
    thumbEdge: 192,
    totalBytes: 250 * 1024 * 1024,     // jatah seluruh gambar di perangkat
    importBytes: 2 * 1024 * 1024       // batas per gambar saat memulihkan cadangan (tidak dipercaya)
  };
  var KEEP_TYPES = ['image/webp', 'image/jpeg', 'image/png'];      // jenis yang diterima dari cadangan

  var M = FC.media = { LIMITS: LIMITS, mode: 'idb', error: null };
  var db = null, idx = new Map(), mem = new Map(), urls = new Map(), urlJobs = new Map();

  /* ---------- logika murni ---------- */
  M.isId = function (id) { return typeof id === 'string' && ID_RE.test(id); };
  function rid(len) {
    var chars = '0123456789abcdefghijklmnopqrstuvwxyz', out = '', buf = null;
    try { if (root.crypto && root.crypto.getRandomValues) buf = root.crypto.getRandomValues(new Uint8Array(len)); } catch (e) {}
    for (var i = 0; i < len; i++) out += chars.charAt((buf ? buf[i] : Math.floor(Math.random() * 256)) % 36);
    return out;
  }
  M.newId = function () { var id; do { id = 'm_' + rid(10); } while (idx.has(id)); return id; };

  /** Jenis gambar dari 16 byte pertama, atau null. SVG (bisa memuat skrip) dan jenis lain sengaja tidak dikenali. */
  M.sniff = function (u8) {
    if (!u8 || u8.length < 4) return null;
    var asc = function (a, b) { var s = ''; for (var i = a; i < b && i < u8.length; i++) s += String.fromCharCode(u8[i]); return s; };
    if (u8[0] === 0xff && u8[1] === 0xd8 && u8[2] === 0xff) return 'image/jpeg';
    if (u8[0] === 0x89 && asc(1, 4) === 'PNG') return 'image/png';
    if (asc(0, 4) === 'GIF8') return 'image/gif';
    if (asc(0, 4) === 'RIFF' && asc(8, 12) === 'WEBP') return 'image/webp';
    if (u8[0] === 0x42 && u8[1] === 0x4d) return 'image/bmp';
    if (asc(4, 8) === 'ftyp' && /^(heic|heix|hevc|heim|heis|mif1|msf1)$/.test(asc(8, 12))) return 'image/heic';
    return null;
  };
  /** Ukuran akhir: hanya memperkecil, proporsional, sisi terpanjang <= max. */
  M.fitSize = function (w, h, max) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    var long = Math.max(w, h);
    if (long <= max) return { w: w, h: h };
    var k = max / long;
    return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
  };
  var toU8 = function (buf) { return new Uint8Array(buf); };
  function readBuf(blob) {
    if (blob.arrayBuffer) return blob.arrayBuffer();
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; r.readAsArrayBuffer(blob); });
  }
  M.toB64 = function (buf) {
    var u8 = toU8(buf), parts = [];
    for (var i = 0; i < u8.length; i += 0x8000) parts.push(String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)));
    return btoa(parts.join(''));
  };
  M.fromB64 = function (s) {
    var bin = atob(s), u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  };

  /** Periksa berkas pilihan pengguna tanpa memprosesnya. Promise<{ok, type} | {ok:false, error}>. */
  M.check = function (file) {
    if (!file || typeof file.size !== 'number') return Promise.resolve({ ok: false, error: 'Berkas tidak terbaca.' });
    if (!file.size) return Promise.resolve({ ok: false, error: 'Berkas kosong.' });
    if (file.size > LIMITS.inputBytes) return Promise.resolve({ ok: false, error: 'Berkas terlalu besar (maksimal ' + Math.round(LIMITS.inputBytes / 1048576) + ' MB).' });
    return readBuf(file.slice(0, 16)).then(function (buf) {
      var type = M.sniff(toU8(buf));
      if (!type) return { ok: false, error: 'Berkas ini bukan gambar yang didukung. Pilih foto JPG, PNG, WebP, GIF, atau BMP.' };
      return { ok: true, type: type };
    }, function () { return { ok: false, error: 'Berkas tidak terbaca.' }; });
  };

  /* ---------- kompresi (butuh browser) ---------- */
  function decode(file) {
    var viaImg = function () {
      return new Promise(function (res, rej) {
        var url = URL.createObjectURL(file), im = new Image();
        im.onload = function () { res({ src: im, w: im.naturalWidth, h: im.naturalHeight, close: function () { URL.revokeObjectURL(url); } }); };
        im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('decode')); };
        im.src = url;
      });
    };
    if (typeof createImageBitmap === 'function') {
      return createImageBitmap(file).then(function (bm) { return { src: bm, w: bm.width, h: bm.height, close: function () { try { bm.close(); } catch (e) {} } }; }, viaImg);
    }
    return viaImg();
  }
  function canvasBlob(src, w, h, type, q) {
    return new Promise(function (res, rej) {
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      var ctx = cv.getContext('2d');
      if (!ctx) return rej(new Error('canvas'));
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);          // latar putih: PNG/GIF transparan tidak jadi hitam di JPEG
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(src, 0, 0, w, h);
      var done = false;
      try { cv.toBlob(function (b) { done = true; if (b) res(b); else rej(new Error('toBlob')); }, type, q); } catch (e) { return rej(e); }
      setTimeout(function () { if (!done) rej(new Error('timeout')); }, 20000);
    });
  }
  /** Pilih WebP bila canvas perangkat mampu menulisnya, kalau tidak JPEG. */
  var outType = null;
  function pickOutType(src) {
    if (outType) return Promise.resolve(outType);
    return canvasBlob(src, 8, 8, 'image/webp', 0.8).then(function (b) { return b.type === 'image/webp' ? 'image/webp' : 'image/jpeg'; }, function () { return 'image/jpeg'; })
      .then(function (t) { outType = t; return t; });
  }
  /**
   * Berkas pilihan pengguna → { ok, blob, thumb, w, h, type, size } atau { ok:false, error }.
   * Lolos validasi jenis/ukuran, dikecilkan, dikompres, dan dibersihkan dari metadata.
   */
  M.process = function (file) {
    return M.check(file).then(function (c) {
      if (!c.ok) return c;
      return decode(file).then(function (d) {
        var fail = function (msg) { d.close(); return { ok: false, error: msg }; };
        if (!d.w || !d.h) return fail('Gambar tidak bisa dibaca.');
        if (d.w * d.h > LIMITS.pixels) return fail('Resolusi gambar terlalu besar (maksimal ' + Math.round(LIMITS.pixels / 1e6) + ' megapiksel).');
        return pickOutType(d.src).then(function (type) {
          var dim = M.fitSize(d.w, d.h, LIMITS.edge), q = 0.86, tries = 0;
          var attempt = function () {
            return canvasBlob(d.src, dim.w, dim.h, type, q).then(function (blob) {
              if (blob.size > LIMITS.targetBytes && tries < 9) {
                tries++;
                if (q > 0.56) q = Math.round((q - 0.1) * 100) / 100;
                else {
                  var long = Math.max(dim.w, dim.h);
                  if (long <= LIMITS.minEdge) return blob;
                  dim = M.fitSize(dim.w, dim.h, Math.max(LIMITS.minEdge, Math.round(long * 0.85)));
                }
                return attempt();
              }
              return blob;
            });
          };
          return attempt().then(function (blob) {
            if (blob.size > LIMITS.maxBytes) return fail('Gambar masih terlalu besar setelah dikompres. Pilih gambar yang lebih sederhana.');
            var tdim = M.fitSize(d.w, d.h, LIMITS.thumbEdge);
            return canvasBlob(d.src, tdim.w, tdim.h, type, 0.7).catch(function () { return null; }).then(function (thumb) {
              d.close();
              return { ok: true, blob: blob, thumb: thumb, w: dim.w, h: dim.h, type: blob.type || type, size: blob.size };
            });
          });
        });
      }, function () { return { ok: false, error: c.type === 'image/heic' ? 'Format HEIC belum bisa dibaca di perangkat ini. Pilih JPG atau PNG.' : 'Gambar tidak bisa dibaca. Berkasnya mungkin rusak.' }; });
    });
  };
  /** Thumbnail dari Blob yang sudah ada (dipakai saat memulihkan cadangan). Null bila canvas tidak ada. */
  function makeThumb(blob) {
    if (typeof document === 'undefined' || !document.createElement || (typeof createImageBitmap !== 'function')) return Promise.resolve(null);
    return createImageBitmap(blob).then(function (bm) {
      var t = M.fitSize(bm.width, bm.height, LIMITS.thumbEdge);
      return canvasBlob(bm, t.w, t.h, blob.type === 'image/png' ? 'image/jpeg' : (blob.type || 'image/jpeg'), 0.7).then(function (b) { try { bm.close(); } catch (e) {} return b; }, function () { return null; });
    }).catch(function () { return null; });
  }

  /* ---------- IndexedDB ---------- */
  var rq = function (r) { return new Promise(function (res, rej) { r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); };
  var txDone = function (tx) { return new Promise(function (res, rej) { tx.oncomplete = function () { res(); }; tx.onerror = function () { rej(tx.error); }; tx.onabort = function () { rej(tx.error || new Error('transaksi dibatalkan')); }; }); };
  function openDb() {
    return new Promise(function (resolve, reject) {
      var idb = root.indexedDB;
      if (!idb) return reject(new Error('IndexedDB tidak tersedia'));
      var req;
      try { req = idb.open(DB_NAME, DB_VER); } catch (e) { return reject(e); }
      req.onupgradeneeded = function () { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' }); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
      req.onblocked = function () { reject(new Error('database gambar terblokir oleh tab lain')); };
    });
  }
  M.ready = openDb().then(function (d) {
    db = d; d.onversionchange = function () { d.close(); db = null; };
    return rq(d.transaction(STORE, 'readonly').objectStore(STORE).getAll());
  }).then(function (rows) {
    rows.forEach(function (r) { if (r && M.isId(r.id)) idx.set(r.id, { size: r.size || (r.blob && r.blob.size) || 0, type: r.type, w: r.w, h: r.h, ts: r.ts || 0, thumb: !!r.thumb }); });
    return M;
  }).catch(function (e) {
    M.mode = 'memory'; db = null; M.error = (e && e.message) || 'gagal';
    return M;
  });

  var wait = function (fn) { return M.ready.then(fn); };
  function putRec(rec) {
    idx.set(rec.id, { size: rec.size, type: rec.type, w: rec.w, h: rec.h, ts: rec.ts, thumb: !!rec.thumb });
    if (!db) { mem.set(rec.id, rec); return Promise.resolve(rec.id); }
    var tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(rec);
    return txDone(tx).then(function () { return rec.id; }, function (e) {
      idx.delete(rec.id);
      var q = e && /quota/i.test(e.name + ' ' + e.message);
      throw new Error(q ? 'Penyimpanan perangkat penuh. Kosongkan ruang lalu coba lagi.' : 'Gambar gagal disimpan.');
    });
  }

  /* ---------- API ---------- */
  M.stats = function () { var n = 0, b = 0; idx.forEach(function (m) { n++; b += m.size || 0; }); return { count: n, bytes: b }; };
  M.info = function (id) { return idx.get(id) || null; };
  M.has = function (id) { return idx.has(id); };

  /** Simpan hasil M.process (atau Blob apa pun yang sudah dikompres). Promise<id>. */
  M.put = function (blob, o) {
    o = o || {};
    return wait(function () {
      if (!blob || !blob.size) throw new Error('Gambar kosong.');
      if (M.stats().bytes + blob.size > LIMITS.totalBytes) throw new Error('Penyimpanan gambar penuh (' + Math.round(LIMITS.totalBytes / 1048576) + ' MB). Hapus gambar yang tidak dipakai dulu.');
      return putRec({ id: M.newId(), blob: blob, thumb: o.thumb || null, type: blob.type || o.type || 'image/jpeg', w: o.w | 0, h: o.h | 0, size: blob.size, ts: Date.now() });
    });
  };
  M.get = function (id) {
    if (!M.isId(id)) return Promise.resolve(null);
    return wait(function () {
      if (!db) return mem.get(id) || null;
      return rq(db.transaction(STORE, 'readonly').objectStore(STORE).get(id)).then(function (r) { return r || null; }, function () { return null; });
    });
  };
  /** URL objek untuk <img>; di-cache supaya kartu yang sama tidak dibaca ulang. thumb=true: versi kecil bila ada. Promise<string|null>. */
  M.url = function (id, thumb) {
    var key = id + (thumb ? ':t' : '');
    if (urls.has(key)) return Promise.resolve(urls.get(key));
    if (urlJobs.has(key)) return urlJobs.get(key);
    var p = M.get(id).then(function (r) {
      urlJobs.delete(key);
      if (!r || !r.blob) return null;
      var u = URL.createObjectURL(thumb && r.thumb ? r.thumb : r.blob);
      urls.set(key, u); return u;
    }, function () { urlJobs.delete(key); return null; });
    urlJobs.set(key, p); return p;
  };
  M.remove = function (id) {
    if (!M.isId(id)) return Promise.resolve(false);
    idx.delete(id);
    [id, id + ':t'].forEach(function (k) { var u = urls.get(k); if (u) { try { URL.revokeObjectURL(u); } catch (e) {} urls.delete(k); } });
    return wait(function () {
      if (!db) { mem.delete(id); return true; }
      var tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).delete(id);
      return txDone(tx).then(function () { return true; }, function () { return false; });
    });
  };

  /** Id media yang masih dipakai: kartu deck pengguna (kunci kv ux:*) dan salinan di Kartu Susah. */
  M.referenced = function () {
    var out = new Set(), S = FC.store;
    if (FC.userDecks && FC.userDecks.mediaRefs) FC.userDecks.mediaRefs().forEach(function (id) { out.add(id); });
    if (S && S.stars) S.stars().forEach(function (m) { var c = m && m.c; if (c) { if (M.isId(c.imgF)) out.add(c.imgF); if (M.isId(c.imgB)) out.add(c.imgB); } });
    return out;
  };
  /**
   * Hapus gambar yang tidak dipakai siapa pun dan sudah lebih tua dari minAge (ms). Promise<jumlah>.
   * Hanya aman bila penyimpanan progres dalam keadaan normal (bukan mode memori): data kosong akan dianggap "tidak ada yang memakai".
   */
  M.gc = function (minAge) {
    return wait(function () {
      var S = FC.store;
      if (S && S.mode !== 'idb') return 0;
      var keep = M.referenced(), now = Date.now(), dead = [];
      idx.forEach(function (m, id) { if (!keep.has(id) && now - (m.ts || 0) >= (minAge || 0)) dead.push(id); });
      return Promise.all(dead.map(M.remove)).then(function () { return dead.length; });
    });
  };

  /** Cadangan JSON lama: gambar yang dipakai (atau daftar id tertentu) sebagai [{id,type,w,h,data(base64)}]. Gagal membaca = galat (bukan daftar kosong diam-diam). */
  M.exportAll = function (ids) {
    return wait(function () {
      var want = ids ? new Set(ids) : M.referenced(), list = [];
      want.forEach(function (id) { if (M.isId(id) && idx.has(id)) list.push(id); });
      return list.reduce(function (p, id) {
        return p.then(function (out) {
          return M.get(id).then(function (r) {
            if (!r || !r.blob) throw new Error('Gambar ' + id + ' tidak terbaca dari penyimpanan.');
            return readBuf(r.blob).then(function (buf) { out.push({ id: id, type: r.type, w: r.w, h: r.h, data: M.toB64(buf) }); return out; });
          });
        });
      }, Promise.resolve([]));
    });
  };
  /** Id media yang dirujuk tetapi isinya tidak ada di penyimpanan (rujukan menggantung). */
  M.missing = function (ids) {
    return wait(function () { var out = []; (ids || M.referenced()).forEach(function (id) { if (M.isId(id) && !idx.has(id)) out.push(id); }); return out; });
  };
  /** Cadangan terkompresi: gambar yang dipakai sebagai [{id,type,w,h,size,blob}] (Blob mentah, tanpa base64). Satu per satu lewat onItem agar memori tidak menumpuk. */
  M.exportBlobs = function (ids, onItem) {
    return wait(function () {
      var want = ids ? new Set(ids) : M.referenced(), list = [], missing = [];
      want.forEach(function (id) { if (!M.isId(id)) return; if (idx.has(id)) list.push(id); else missing.push(id); });
      return list.reduce(function (p, id) {
        return p.then(function (n) {
          return M.get(id).then(function (r) {
            if (!r || !r.blob) { missing.push(id); return n; }
            return Promise.resolve(onItem({ id: id, type: r.type, w: r.w, h: r.h, size: r.blob.size, blob: r.blob })).then(function () { return n + 1; });
          });
        });
      }, Promise.resolve(0)).then(function (n) { return { count: n, missing: missing }; });
    });
  };
  function accept(e, bytes) {
    var u8 = bytes, type = M.sniff(u8);
    if (!e || typeof e !== 'object' || !M.isId(e.id)) return null;
    if (!u8 || !u8.length || u8.length > LIMITS.importBytes || KEEP_TYPES.indexOf(type) < 0) return null;
    return type;
  }
  /** Pulihkan dari cadangan (isinya tidak dipercaya). Yang sudah ada dilewati. Promise<{added, skipped}>. */
  M.importAll = function (list) {
    return wait(function () {
      var res = { added: 0, skipped: 0 };
      if (!Array.isArray(list)) return res;
      return list.slice(0, 5000).reduce(function (p, e) {
        return p.then(function () {
          try {
            if (!e || typeof e !== 'object' || !M.isId(e.id) || typeof e.data !== 'string' || e.data.length > LIMITS.importBytes * 1.4) { res.skipped++; return; }
            if (idx.has(e.id)) { res.skipped++; return; }
            var u8 = M.fromB64(e.data), type = M.sniff(u8);
            if (!u8.length || u8.length > LIMITS.importBytes || KEEP_TYPES.indexOf(type) < 0) { res.skipped++; return; }
            if (M.stats().bytes + u8.length > LIMITS.totalBytes) { res.skipped++; return; }
            var blob = new Blob([u8], { type: type });
            return makeThumb(blob).then(function (thumb) {
              return putRec({ id: e.id, blob: blob, thumb: thumb, type: type, w: Math.max(0, Math.min(20000, +e.w | 0)), h: Math.max(0, Math.min(20000, +e.h | 0)), size: u8.length, ts: Date.now() });
            }).then(function () { res.added++; }, function () { res.skipped++; });
          } catch (err) { res.skipped++; }
        });
      }, Promise.resolve()).then(function () { return res; });
    });
  };
  /**
   * Pulihkan dari paket cadangan terkompresi. entries: [{id,type,w,h}]; read(id) → Promise<Uint8Array|null> membaca satu gambar saat dibutuhkan
   * (memori tidak menumpuk). Isinya tidak dipercaya (jenis dari isi, batas ukuran, id sah). Yang sudah ada dilewati (existing).
   * Penyimpanan penuh MENGGAGALKAN seluruh pemulihan (galat dilempar) supaya kartu tidak pulih tanpa gambarnya. Promise<{added, existing, failed:[id], bytes}>.
   */
  M.importFrom = function (entries, read, onProgress) {
    return wait(function () {
      var res = { added: 0, existing: 0, failed: [], bytes: 0 }, list = Array.isArray(entries) ? entries.slice(0, 20000) : [], n = 0;
      return list.reduce(function (p, e) {
        return p.then(function () {
          n++; if (onProgress) onProgress(n, list.length);
          if (!e || typeof e !== 'object' || !M.isId(e.id)) { res.failed.push(e && e.id ? String(e.id) : '?'); return; }
          if (idx.has(e.id)) { res.existing++; return; }
          return Promise.resolve(read(e.id)).then(function (u8) {
            if (!accept(e, u8)) { res.failed.push(e.id); return; }
            if (M.stats().bytes + u8.length > LIMITS.totalBytes) throw new Error('Penyimpanan gambar penuh (' + Math.round(LIMITS.totalBytes / 1048576) + ' MB). Hapus gambar atau deck yang tidak dipakai, lalu coba lagi.');
            var type = M.sniff(u8), blob = new Blob([u8], { type: type });
            return makeThumb(blob).then(function (thumb) {
              return putRec({ id: e.id, blob: blob, thumb: thumb, type: type, w: Math.max(0, Math.min(20000, +e.w | 0)), h: Math.max(0, Math.min(20000, +e.h | 0)), size: u8.length, ts: Date.now() });
            }).then(function () { res.added++; res.bytes += u8.length; });
          });
        });
      }, Promise.resolve()).then(function () { return res; });
    });
  };

  /* ---------- paket deck (.akdeck): baca & tulis satu gambar ---------- */
  /** Isi satu gambar (untuk diekspor ke paket deck): Promise<{u8, type, w, h}|null>. */
  M.bytes = function (id) {
    return M.get(id).then(function (r) {
      if (!r || !r.blob) return null;
      return readBuf(r.blob).then(function (buf) { return { u8: toU8(buf), type: r.type, w: r.w | 0, h: r.h | 0 }; });
    });
  };
  /**
   * Simpan satu gambar dari paket deck yang diimpor (isinya TIDAK dipercaya: jenis dicek dari isi, ukuran dibatasi, jatah penyimpanan dijaga).
   * Selalu memakai id BARU, jadi tidak pernah menimpa gambar yang sudah ada. Promise<id>; menolak dengan Error bila gambarnya tidak sah.
   */
  M.addImported = function (u8, meta) {
    meta = meta || {};
    return wait(function () {
      var type = u8 && u8.length ? M.sniff(u8) : null;
      if (!type || KEEP_TYPES.indexOf(type) < 0 || u8.length > LIMITS.importBytes) throw new Error('Gambar dalam paket tidak sah.');
      if (M.stats().bytes + u8.length > LIMITS.totalBytes) throw new Error('Penyimpanan gambar penuh (' + Math.round(LIMITS.totalBytes / 1048576) + ' MB). Hapus gambar yang tidak dipakai dulu.');
      var blob = new Blob([u8], { type: type });
      return makeThumb(blob).then(function (thumb) {
        return putRec({ id: M.newId(), blob: blob, thumb: thumb, type: type, w: dim(meta.w), h: dim(meta.h), size: u8.length, ts: Date.now() });
      });
    });
  };
  function dim(v) { v = +v; return isFinite(v) ? Math.max(0, Math.min(20000, Math.floor(v))) : 0; }

  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof window !== 'undefined' ? window : globalThis);
