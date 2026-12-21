/* =====================================================================
   js/core/store.js — PENYIMPANAN & PENCATATAN.
   • IndexedDB (database "akatsuki-fc"): cards (status SRS per kartu+arah), log (riwayat review,
     hanya ditambah), marks (⭐), kv (hitungan harian, deck buatan pengguna `ud:*`, dll). Semua dibaca ke memori saat mulai,
     jadi UI tidak pernah menunggu disk; tulis ke disk dilakukan per jawaban dalam satu transaksi.
   • localStorage hanya untuk pengaturan kecil (butuh sinkron saat halaman dimuat: tema, dst).
   • Cadangan JSON (gabung/ganti), ekspor CSV riwayat, migrasi dari versi lama, minta penyimpanan permanen.
   • Kalau IndexedDB tidak tersedia (mis. mode privat tertentu) → jatuh ke mode memori + peringatan.
   ===================================================================== */
(function (root) {
  'use strict';
  var FC = root.FC = root.FC || {};
  if (!FC.util && typeof require === 'function') require('./util.js');
  var U = FC.util;

  var DB_NAME = 'akatsuki-fc', DB_VER = 1, SET_KEY = 'fc.settings.v2', MIG_KEY = 'fc.migrated.v2';
  var UD_PREFIX = 'ud:';    // kunci kv deck buatan pengguna (satu kunci per deck) — ikut cadangan karena kv diekspor utuh
  var UX_PREFIX = 'ux:';    // referensi gambar kartu per deck (isi gambar ada di FC.media, database terpisah)
  var UF_PREFIX = 'uf:';    // format teks kartu per deck (tebal, miring, garis bawah, stabilo): rentang saja, lihat js/core/richtext.js

  var DEFAULTS = {
    theme: 'auto',            // auto | light | dark
    uiSize: 'l',              // ukuran aplikasi: l = besar (tampilan asli) · m = sedang · s = kecil
    lang: 'id',               // bahasa tampilan aplikasi (hanya menu & tombol, bukan kartu): id | en | ja
    furigana: false,
    dir: 'f',                 // f = Jepang → Indonesia · r = Indonesia → Jepang
    newPerDay: 20,
    revPerDay: 200,
    dr: 0.9,
    learnSteps: '1 10',
    relearnSteps: '10',
    override: true,
    fuzz: true,
    leech: 8,
    rollover: 4,
    newOrder: 'urut',         // urut | acak
    mix: 'campur',            // campur | setelah | sebelum
    revOrder: 'retensi',      // retensi (peluang ingat terendah dulu) | tempo (paling lama jatuh tempo dulu)
    tts: false,               // ucapkan kartu otomatis
    ttsRate: 0.9,
    haptics: true,
    recommend: false,         // rekomendasi pengulangan: tandai satu tombol Lagi/Sulit/Bagus/Mudah yang disarankan (js/core/recommend.js); mati bawaan
    showExample: true,
    active: [],               // id deck yang kartu barunya ikut sesi harian
    lastDeck: '',
    intro: false
  };

  var S = {
    DEFAULTS: DEFAULTS, mode: 'idb', persisted: false, error: null,
    settings: Object.assign({}, DEFAULTS),
    _db: null, _cards: new Map(), _marks: new Map(), _kv: {}, _logCache: null, _lastLogId: 0, _pending: [], _listeners: [], _errListeners: []
  };

  /* ---------- pengaturan (localStorage, sinkron) ---------- */
  function loadSettings() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(SET_KEY)) || {}; } catch (e) {}
    S.settings = Object.assign({}, DEFAULTS, s);
    if (!Array.isArray(S.settings.active)) S.settings.active = [];
  }
  function saveSettings() { try { localStorage.setItem(SET_KEY, JSON.stringify(S.settings)); } catch (e) {} }
  S.get = function (k) { return S.settings[k]; };
  S.set = function (k, v) { var o = {}; o[k] = v; S.patch(o); };
  S.patch = function (obj) {
    var changed = [];
    Object.keys(obj).forEach(function (k) { if (JSON.stringify(S.settings[k]) !== JSON.stringify(obj[k])) { S.settings[k] = obj[k]; changed.push(k); } });
    if (!changed.length) return;
    saveSettings();
    S._listeners.slice().forEach(function (fn) { try { fn(changed); } catch (e) { console.error(e); } });
  };
  S.onChange = function (fn) { S._listeners.push(fn); return function () { S._listeners = S._listeners.filter(function (f) { return f !== fn; }); }; };
  S.onError = function (fn) { S._errListeners.push(fn); };
  function fail(e, what) { console.warn('[store] ' + what, e); S.error = what; S._errListeners.forEach(function (fn) { try { fn(what, e); } catch (_) {} }); }

  /* ---------- IndexedDB ---------- */
  var rq = function (r) { return new Promise(function (res, rej) { r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); };
  var txDone = function (tx) { return new Promise(function (res, rej) { tx.oncomplete = function () { res(); }; tx.onerror = function () { rej(tx.error); }; tx.onabort = function () { rej(tx.error || new Error('transaksi dibatalkan')); }; }); };

  function openDb() {
    return new Promise(function (resolve, reject) {
      var idb = root.indexedDB;
      if (!idb) return reject(new Error('IndexedDB tidak tersedia'));
      var req;
      try { req = idb.open(DB_NAME, DB_VER); } catch (e) { return reject(e); }
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains('cards')) db.createObjectStore('cards', { keyPath: 'k' });
        if (!db.objectStoreNames.contains('log')) db.createObjectStore('log', { keyPath: 'id' }).createIndex('k', 'k', { unique: false });
        if (!db.objectStoreNames.contains('marks')) db.createObjectStore('marks', { keyPath: 'cid' });
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'key' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
      req.onblocked = function () { reject(new Error('database terblokir oleh tab lain')); };
    });
  }

  function track(p) {
    S._pending.push(p);
    var done = function () { S._pending = S._pending.filter(function (x) { return x !== p; }); };
    p.then(done, function (e) { done(); fail(e, 'Gagal menyimpan ke browser'); });
    return p;
  }
  S.flush = function () { return Promise.all(S._pending.slice().map(function (p) { return p.catch(function () {}); })); };

  S.ready = (function () {
    loadSettings();
    return openDb().then(function (db) {
      S._db = db;
      db.onversionchange = function () { db.close(); };
      var tx = db.transaction(['cards', 'marks', 'kv'], 'readonly');
      return Promise.all([rq(tx.objectStore('cards').getAll()), rq(tx.objectStore('marks').getAll()), rq(tx.objectStore('kv').getAll())]);
    }).then(function (r) {
      r[0].forEach(function (c) { S._cards.set(c.k, c); });
      r[1].forEach(function (m) { S._marks.set(m.cid, m); });
      r[2].forEach(function (x) { S._kv[x.key] = x.val; });
      return S;
    }).catch(function (e) {
      S.mode = 'memory'; S._db = null; fail(e, 'Penyimpanan browser tidak tersedia — progres hanya disimpan sementara. Unduh cadangan secara berkala.');
      return S;
    }).then(function () {
      try {
        if (navigator.storage && navigator.storage.persisted) navigator.storage.persisted().then(function (p) { S.persisted = !!p; });
      } catch (e) {}
      return S;
    });
  })();

  S.requestPersist = function () {
    try { if (navigator.storage && navigator.storage.persist) return navigator.storage.persist().then(function (p) { S.persisted = !!p; return S.persisted; }); } catch (e) {}
    return Promise.resolve(false);
  };
  S.estimate = function () {
    try { if (navigator.storage && navigator.storage.estimate) return navigator.storage.estimate(); } catch (e) {}
    return Promise.resolve(null);
  };

  /* ---------- kartu & hitungan harian ---------- */
  S.getCard = function (k) { return S._cards.get(k) || null; };
  S.allCards = function () { return S._cards; };
  S.daily = function (day) {
    var d = S._kv.daily;
    if (!d || d.day !== day) return { day: day, nw: 0, rv: 0, nb: 0, rb: 0 };
    return { day: d.day, nw: d.nw || 0, rv: d.rv || 0, nb: d.nb || 0, rb: d.rb || 0 };
  };
  function kvPut(store, key, val) { S._kv[key] = val; if (store) store.put({ key: key, val: val }); }

  /** Simpan hasil satu jawaban secara atomik: kartu + riwayat + hitungan harian. */
  S.commit = function (rec, log, daily) {
    log.id = Math.max(log.id, S._lastLogId + 1); S._lastLogId = log.id;
    S._cards.set(rec.k, rec);
    S._kv.daily = daily;
    if (S._logCache) S._logCache.push(log);
    if (!S._db) { S._memLog = S._memLog || []; S._memLog.push(log); return Promise.resolve(); }
    var tx = S._db.transaction(['cards', 'log', 'kv'], 'readwrite');
    tx.objectStore('cards').put(rec); tx.objectStore('log').put(log); tx.objectStore('kv').put({ key: 'daily', val: daily });
    return track(txDone(tx));
  };
  /** Batalkan jawaban terakhir: pulihkan kartu (atau hapus bila tadinya baru), buang barisnya dari riwayat. */
  S.undo = function (k, prev, logId, daily) {
    if (prev) S._cards.set(k, prev); else S._cards.delete(k);
    S._kv.daily = daily;
    if (S._logCache) S._logCache = S._logCache.filter(function (l) { return l.id !== logId; });
    if (!S._db) { S._memLog = (S._memLog || []).filter(function (l) { return l.id !== logId; }); return Promise.resolve(); }
    var tx = S._db.transaction(['cards', 'log', 'kv'], 'readwrite');
    if (prev) tx.objectStore('cards').put(prev); else tx.objectStore('cards').delete(k);
    tx.objectStore('log').delete(logId); tx.objectStore('kv').put({ key: 'daily', val: daily });
    return track(txDone(tx));
  };
  /** Ubah catatan kartu tanpa riwayat (mis. tandai sibling, reset kartu). */
  S.putCard = function (rec) {
    S._cards.set(rec.k, rec);
    if (!S._db) return Promise.resolve();
    var tx = S._db.transaction('cards', 'readwrite'); tx.objectStore('cards').put(rec);
    return track(txDone(tx));
  };
  S.deleteCards = function (keys) {
    keys.forEach(function (k) { S._cards.delete(k); });
    if (!S._db) return Promise.resolve();
    var tx = S._db.transaction('cards', 'readwrite'); keys.forEach(function (k) { tx.objectStore('cards').delete(k); });
    return track(txDone(tx));
  };
  S.getKv = function (key) { return S._kv[key]; };
  S.setKv = function (key, val) {
    S._kv[key] = val;
    if (!S._db) return Promise.resolve();
    var tx = S._db.transaction('kv', 'readwrite'); tx.objectStore('kv').put({ key: key, val: val });
    return track(txDone(tx));
  };
  S.delKv = function (key) {
    delete S._kv[key];
    if (!S._db) return Promise.resolve();
    var tx = S._db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(key);
    return track(txDone(tx));
  };
  /** semua kunci kv berawalan tertentu (dipakai deck buatan pengguna: "ud:<id>") */
  S.kvKeys = function (prefix) { return Object.keys(S._kv).filter(function (k) { return k.indexOf(prefix) === 0; }); };

  /* ---------- riwayat ---------- */
  S.allLog = function () {
    if (S._logCache) return Promise.resolve(S._logCache);
    if (!S._db) { S._logCache = (S._memLog || []).slice(); return Promise.resolve(S._logCache); }
    var tx = S._db.transaction('log', 'readonly');
    return rq(tx.objectStore('log').getAll()).then(function (rows) {
      rows.sort(function (a, b) { return a.id - b.id; });
      if (rows.length) S._lastLogId = Math.max(S._lastLogId, rows[rows.length - 1].id);
      S._logCache = rows; return rows;
    });
  };
  S.cardLog = function (k) { return S.allLog().then(function (rows) { return rows.filter(function (l) { return l.k === k; }); }); };
  /** Riwayat yang sudah dimuat ke memori (urut lama → baru), atau null bila belum dimuat. Hanya membaca, tanpa menunggu disk (dipakai js/core/recommend.js). */
  S.logIfLoaded = function () { return S._logCache || null; };

  /* ---------- ⭐ kartu susah ---------- */
  S.isStarred = function (cid) { return S._marks.has(cid); };
  S.stars = function () { return Array.from(S._marks.values()); };
  S.starCount = function () { return S._marks.size; };
  S.setStar = function (cid, card, sh, on) {
    if (on === undefined) on = !S._marks.has(cid);
    var tx = S._db ? S._db.transaction('marks', 'readwrite') : null;
    if (on) {
      var m = { cid: cid, c: { front: card.front, back: card.back, backSub: card.backSub, level: card.level, type: card.type, example: card.example, exampleMeaning: card.exampleMeaning, imgF: card.imgF, imgB: card.imgB, info: card.info, fmt: card.fmt }, sh: sh || null, ts: Date.now() };
      Object.keys(m.c).forEach(function (k) { if (m.c[k] === undefined) delete m.c[k]; });
      S._marks.set(cid, m); if (tx) tx.objectStore('marks').put(m);
    } else { S._marks.delete(cid); if (tx) tx.objectStore('marks').delete(cid); }
    if (tx) track(txDone(tx));
    return on;
  };

  /* ---------- cadangan ---------- */
  // Skema cadangan: 3 = daftar fitur eksplisit (`features`). Cadangan tanpa `features` berasal dari versi lama: ketiadaan gambar/format di dalamnya
  // berarti "tidak diketahui", bukan "tidak ada", jadi saat dipulihkan gambar dan format yang sudah ada di perangkat tidak dibuang.
  var SCHEMA = 3, FEATURES = ['userdecks', 'media', 'extras', 'richtext', 'quizBest'];
  S.SCHEMA = SCHEMA; S.FEATURES = FEATURES;
  function bunpouKeys() {
    var out = {};
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf('bunpou:') === 0) out[k] = localStorage.getItem(k); } } catch (e) {}
    return out;
  }
  /** Cadangan JSON utuh. opts.media === false: tanpa gambar (dipakai paket terkompresi, yang menyimpan gambar sebagai berkas biner). */
  S.exportJSON = function (opts) {
    var wantMedia = !(opts && opts.media === false);
    // gambar kartu (FC.media) ikut sebagai daftar base64 di kunci `media`; versi lama mengabaikan kunci ini. Gagal membaca gambar = cadangan gagal (bukan cadangan tanpa gambar).
    var mediaP = wantMedia && FC.media && FC.media.exportAll ? FC.media.exportAll() : Promise.resolve([]);
    return Promise.all([S.allLog(), mediaP]).then(function (r) {
      var o = {
        format: 'akatsuki-fc-backup', version: 2, schema: SCHEMA, features: FEATURES.slice(), exportedAt: Date.now(), app: FC.BUILD || null,
        settings: S.settings,
        cards: Array.from(S._cards.values()), log: r[0], marks: Array.from(S._marks.values()),
        kv: S._kv, bunpou: bunpouKeys()
      };
      if (r[1].length) o.media = r[1];
      return o;
    });
  };
  S.exportCSV = function () {
    return S.allLog().then(function (log) {
      var G = ['', 'Lagi', 'Sulit', 'Bagus', 'Mudah'], T = ['Baru', 'Belajar', 'Review', 'Belajar-ulang'];
      var rows = ['waktu,kartu,arah,nilai,status_sebelum,jarak_hari,interval_hari,stabilitas,stabilitas_cepat,kesulitan,peluang_ingat,durasi_ms'];
      log.forEach(function (l) {
        var p = String(l.k).split(':');
        rows.push([new Date(l.id).toISOString(), p[0], p[1] === 'r' ? 'ID→JP' : 'JP→ID', G[l.g], T[l.st], l.el, l.iv, l.s, l.sf, l.d, l.r == null ? '' : l.r, l.ms || 0].join(','));
      });
      return rows.join('\n');
    });
  };

  /* ---------- pemulihan: validasi rekaman (isi cadangan tidak dipercaya) ---------- */
  var CARD_NUM = ['st', 's', 'sf', 'd', 'due', 'lr', 'step', 'reps', 'lapses'];
  var isNum = function (v) { return typeof v === 'number' && isFinite(v); };
  function validCard(c) {
    if (!c || typeof c !== 'object' || typeof c.k !== 'string' || !/^[^\u0000-\u001f]{1,120}:(f|r)$/.test(c.k)) return false;
    return CARD_NUM.every(function (f) { return c[f] === undefined || isNum(c[f]); });
  }
  var validLog = function (l) { return !!l && typeof l === 'object' && isNum(l.id) && l.id > 0; };
  var validMark = function (m) { return !!m && typeof m === 'object' && typeof m.cid === 'string' && !!m.cid && m.cid.length <= 120; };
  /** Skor kuis terbaik: {kuis: {score, at, n}}; yang tidak sah dibuang. */
  function cleanQuizBest(q) {
    var out = {}, n = 0;
    if (!q || typeof q !== 'object' || Array.isArray(q)) return out;
    Object.keys(q).forEach(function (k) {
      var v = q[k];
      if (n >= 1000 || !k || k.length > 200 || k === '__proto__' || !v || typeof v !== 'object' || !isNum(v.score)) return;
      out[k] = { score: v.score, at: isNum(v.at) ? v.at : 0, n: isNum(v.n) ? v.n : 0 }; n++;
    });
    return out;
  }
  function mergeQuizBest(cur, inc) {
    var out = Object.assign({}, cleanQuizBest(cur));
    Object.keys(inc).forEach(function (k) { var a = out[k], b = inc[k]; if (!a || b.score > a.score || (b.score === a.score && b.at > a.at)) out[k] = b; });
    return out;
  }
  function cleanSettings(raw) {
    var out = {};
    if (!raw || typeof raw !== 'object') return out;
    Object.keys(DEFAULTS).forEach(function (k) {
      if (!Object.prototype.hasOwnProperty.call(raw, k)) return;
      var d = DEFAULTS[k], v = raw[k];
      if (Array.isArray(d) ? Array.isArray(v) : typeof v === typeof d && (typeof v !== 'number' || isFinite(v))) out[k] = Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string'; }).slice(0, 500) : v;
    });
    return out;
  }
  var isDeckRec = function (v) { return !!v && typeof v === 'object' && Array.isArray(v.cards); };
  var deckIdOfCard = function (cid) { var s = String(cid); if (s.indexOf('u_') !== 0) return ''; var d = s.indexOf('.'); return d > 0 ? s.slice(0, d) : ''; };
  var deckIdOfKey = function (k) { var s = String(k), i = s.lastIndexOf(':'); return deckIdOfCard(i > 0 ? s.slice(0, i) : s); };

  /**
   * Hitung hasil pemulihan TANPA mengubah apa pun (dipakai pratinjau dan pemulihan sebenarnya, jadi angka di layar = yang terjadi).
   * mode 'replace': yang tercakup cadangan diganti; deck buatan sendiri yang HANYA ada di perangkat ini dipertahankan bersama jadwal, riwayat, dan bintangnya.
   */
  function planImport(obj, mode) {
    var replace = mode === 'replace', kv = (obj.kv && typeof obj.kv === 'object') ? obj.kv : {};
    var feat = new Set(Array.isArray(obj.features) ? obj.features : []);
    var P = { replace: replace, cardsPut: [], logPut: [], marksPut: [], kvPut: {}, kvDel: [], settings: null, bunpou: {}, keepDecks: [], decks: [],
      cards: { backup: 0, added: 0, updated: 0, kept: 0, rejected: 0, dropped: 0 }, log: { backup: 0, added: 0, dropped: 0 }, marks: { backup: 0, added: 0, dropped: 0 }, quiz: 0 };

    // deck buatan sendiri
    var winners = new Set(), backupIds = new Set();
    Object.keys(kv).forEach(function (k) {
      var v = kv[k];
      if (k.indexOf(UD_PREFIX) !== 0 || !isDeckRec(v)) return;
      var id = k.slice(UD_PREFIX.length); backupIds.add(id);
      var cur = S._kv[k], title = typeof v.title === 'string' ? v.title : id;
      var d = { id: id, title: title, cards: v.cards.length, state: '' };
      if (!cur) d.state = 'baru';
      else if (replace) { d.state = 'diganti'; d.deviceCards = isDeckRec(cur) ? cur.cards.length : 0; d.deviceNewer = (+cur.updated || 0) > (+v.updated || 0); }
      else if ((+v.updated || 0) > (+cur.updated || 0)) d.state = 'diperbarui';
      else d.state = 'dipertahankan';
      if (!cur || replace || (+v.updated || 0) > (+cur.updated || 0)) winners.add(id);
      P.decks.push(d);
    });
    var deviceOnly = new Set();
    S.kvKeys(UD_PREFIX).forEach(function (k) { var id = k.slice(UD_PREFIX.length); if (!backupIds.has(id)) { deviceOnly.add(id); var c = S._kv[k]; P.keepDecks.push({ id: id, title: c && typeof c.title === 'string' ? c.title : id, cards: isDeckRec(c) ? c.cards.length : 0 }); } });
    var keepOwn = function (id) { return !!id && deviceOnly.has(id); };

    // basis (yang tetap ada) dan tambahan
    var baseCards = new Map(), baseMarks = new Map(), gone = [], goneMarks = [];
    if (replace) {
      S._cards.forEach(function (c, k) { if (keepOwn(c.dk) || keepOwn(deckIdOfKey(k))) baseCards.set(k, c); else gone.push(k); });
      S._marks.forEach(function (m, cid) { if (keepOwn(m.sh) || keepOwn(deckIdOfCard(cid))) baseMarks.set(cid, m); else goneMarks.push(cid); });
      P.baseLogKeep = function (l) { return keepOwn(deckIdOfKey(l.k)); };
    } else { baseCards = new Map(S._cards); baseMarks = new Map(S._marks); }
    P.finalCards = baseCards; P.finalMarks = baseMarks;
    (Array.isArray(obj.cards) ? obj.cards : []).forEach(function (c) {
      P.cards.backup++;
      if (!validCard(c)) { P.cards.rejected++; return; }
      var cur = baseCards.get(c.k);
      if (!cur) { P.cards.added++; P.cardsPut.push(c); baseCards.set(c.k, c); }
      else if ((c.lr || 0) > (cur.lr || 0)) { P.cards.updated++; P.cardsPut.push(c); baseCards.set(c.k, c); }
      else P.cards.kept++;
    });
    (Array.isArray(obj.marks) ? obj.marks : []).forEach(function (m) {
      P.marks.backup++;
      if (!validMark(m) || baseMarks.has(m.cid)) return;
      P.marksPut.push(m); baseMarks.set(m.cid, m); P.marks.added++;
    });
    // "hilang" = yang ada di perangkat, tidak ada di cadangan, dan bukan milik deck perangkat-saja (akan hilang bila mode Ganti dijalankan)
    var inCards = new Set(), inMarks = new Set();
    (Array.isArray(obj.cards) ? obj.cards : []).forEach(function (c) { if (validCard(c)) inCards.add(c.k); });
    (Array.isArray(obj.marks) ? obj.marks : []).forEach(function (m) { if (validMark(m)) inMarks.add(m.cid); });
    P.cards.dropped = gone.filter(function (k) { return !inCards.has(k); }).length;
    P.marks.dropped = goneMarks.filter(function (k) { return !inMarks.has(k); }).length;
    P.incomingLog = Array.isArray(obj.log) ? obj.log : [];
    P.log.backup = P.incomingLog.length;

    // kv: daily, legacy, skor kuis, deck
    var curKv = replace ? {} : S._kv;
    var setKv = function (k, v) { P.kvPut[k] = v; };
    if ((replace || !S._kv.daily) && kv.daily && typeof kv.daily === 'object') setKv('daily', kv.daily);
    ['legacyDays', 'legacySrs'].forEach(function (k) { if (kv[k] && typeof kv[k] === 'object' && (replace || !S._kv[k])) setKv(k, kv[k]); });
    var qb = cleanQuizBest(kv.quizBest);
    if (Object.keys(qb).length) { P.quiz = Object.keys(qb).length; setKv('quizBest', replace ? qb : mergeQuizBest(S._kv.quizBest, qb)); }
    backupIds.forEach(function (id) {
      if (!winners.has(id)) return;
      var k = UD_PREFIX + id, v = kv[k];
      setKv(k, v);
      [[UX_PREFIX, 'media'], [UF_PREFIX, 'richtext']].forEach(function (p) {
        var xk = p[0] + id, bx = kv[xk];
        if (bx && typeof bx === 'object' && bx.cards && typeof bx.cards === 'object') setKv(xk, bx);
        else if (feat.has(p[1]) && xk in S._kv) P.kvDel.push(xk);      // cadangan modern: tidak ada berarti memang tanpa gambar/format. Cadangan lama: biarkan yang ada di perangkat
      });
    });
    // gambar & format milik deck yang kalah/tidak disebut cadangan tidak disentuh (replace: deck perangkat saja tetap utuh)
    if (replace) {
      var kept = {}; Object.keys(S._kv).forEach(function (k) {
        var pre = [UD_PREFIX, UX_PREFIX, UF_PREFIX].filter(function (p) { return k.indexOf(p) === 0; })[0];
        if (!pre) { if (k === 'lastBackup') kept[k] = S._kv[k]; return; }
        if (P.kvDel.indexOf(k) < 0) kept[k] = S._kv[k];
      });
      P.finalKv = Object.assign(kept, P.kvPut);
      if (obj.settings && typeof obj.settings === 'object') {
        var st = Object.assign({}, DEFAULTS, cleanSettings(obj.settings));
        var act = (S.settings.active || []).filter(keepOwn);      // deck perangkat saja yang aktif di sesi harian tetap aktif
        st.active = (st.active || []).concat(act.filter(function (x) { return (st.active || []).indexOf(x) < 0; }));
        P.settings = st;
      }
    } else {
      P.finalKv = Object.assign({}, S._kv, P.kvPut); P.kvDel.forEach(function (k) { delete P.finalKv[k]; });
    }
    if (obj.bunpou && typeof obj.bunpou === 'object') Object.keys(obj.bunpou).forEach(function (k) {
      var v = obj.bunpou[k];
      if (k.indexOf('bunpou:') !== 0 || k.length > 200 || typeof v !== 'string' || v.length > 200000) return;
      try { if (replace || localStorage.getItem(k) == null) P.bunpou[k] = v; } catch (e) {}
    });
    P.decksApplied = winners.size;
    return P;
  }
  /** Pratinjau murni: angka-angka yang akan terjadi bila cadangan ini dipulihkan dengan mode tertentu (tidak mengubah apa pun). */
  S.previewImport = function (obj, mode) {
    return S.allLog().then(function (cur) {
      var P = planImport(obj, mode), seen = new Set((P.replace ? cur.filter(P.baseLogKeep) : cur).map(function (l) { return l.id; })), add = 0;
      P.incomingLog.forEach(function (l) { if (validLog(l) && !seen.has(l.id)) { seen.add(l.id); add++; } });
      if (P.replace) { var inIds = new Set(); P.incomingLog.forEach(function (l) { if (validLog(l)) inIds.add(l.id); }); P.log.dropped = cur.filter(function (l) { return !P.baseLogKeep(l) && !inIds.has(l.id); }).length; }
      P.log.added = add;
      return { decks: P.decks, keepDecks: P.keepDecks, cards: P.cards, log: P.log, marks: P.marks, quiz: P.quiz, replace: P.replace, settings: !!P.settings };
    });
  };

  /**
   * Impor cadangan (format v2/v3 atau cadangan SRS lama). mode: 'merge' | 'replace'.
   * opts.media = { entries:[{id,type,w,h}], read(id)→Promise<Uint8Array>, onProgress } untuk paket terkompresi (gambar biner). Cadangan JSON memuat gambar di obj.media (base64).
   * Urutan demi konsistensi: (1) gambar ditulis lebih dulu (hanya menambah; gagal = tidak ada perubahan lain), (2) jadwal, riwayat, bintang, deck, dan pengaturan
   * ditulis dalam SATU transaksi (semua atau tidak sama sekali), (3) baru setelah transaksi berhasil memori diganti. Tidak ada keadaan setengah pulih.
   */
  S.importJSON = function (obj, mode, opts) {
    opts = opts || {};
    if (!obj || typeof obj !== 'object') return Promise.reject(new Error('Berkas bukan cadangan yang valid'));
    var rep = { cards: 0, log: 0, marks: 0, decks: 0, legacy: false };
    if (obj.format !== 'akatsuki-fc-backup') {
      if (obj.decks && obj.log) { S.setKv('legacySrs', obj); rep.legacy = true; mergeLegacyDays(obj); return Promise.resolve(rep); }
      return Promise.reject(new Error('Format cadangan tidak dikenali'));
    }
    if (+obj.schema > SCHEMA) return Promise.reject(new Error('Cadangan ini dibuat oleh versi aplikasi yang lebih baru. Perbarui aplikasi dulu.'));
    var replace = mode === 'replace';
    var mediaP;
    if (opts.media && opts.media.entries && FC.media && FC.media.importFrom) mediaP = FC.media.importFrom(opts.media.entries, opts.media.read, opts.media.onProgress);
    else if (FC.media && FC.media.importAll && Array.isArray(obj.media)) mediaP = FC.media.importAll(obj.media).catch(function () { return null; }).then(function (mr) { return mr && { added: mr.added, existing: 0, failed: [], skipped: mr.skipped, legacy: true }; });
    else mediaP = Promise.resolve(null);
    return mediaP.then(function (mr) {
      return S.allLog().then(function (curLog) {
        var P = planImport(obj, mode);
        var logBase = replace ? curLog.filter(P.baseLogKeep) : curLog, seen = new Set(logBase.map(function (l) { return l.id; })), logNew = [];
        P.incomingLog.forEach(function (l) { if (validLog(l) && !seen.has(l.id)) { logNew.push(l); seen.add(l.id); } });
        var finalLog = logBase.concat(logNew).sort(function (a, b) { return a.id - b.id; });
        var lastId = finalLog.length ? finalLog[finalLog.length - 1].id : 0;
        rep.cards = P.cards.added + P.cards.updated; rep.log = logNew.length; rep.marks = P.marks.added; rep.decks = P.decksApplied;
        rep.quiz = P.quiz; rep.rejected = P.cards.rejected; rep.kept = P.cards.kept; rep.keptDecks = P.keepDecks.length;
        if (mr) { rep.media = mr.added; rep.mediaSkipped = mr.skipped !== undefined ? mr.skipped : mr.existing + mr.failed.length; rep.mediaExisting = mr.existing; rep.mediaFailed = mr.failed; }

        var apply = function () {
          // memori diganti hanya setelah penyimpanan berhasil
          if (P.replace) { S._cards = new Map(P.finalCards); S._marks = new Map(P.finalMarks); S._kv = P.finalKv; S._logCache = finalLog; S._lastLogId = Math.max(S._lastLogId, lastId); S._memLog = S._db ? S._memLog : finalLog.slice(); if (P.settings) { S.settings = P.settings; saveSettings(); } }
          else { S._cards = P.finalCards; S._marks = P.finalMarks; S._kv = P.finalKv; if (S._logCache) S._logCache = finalLog; S._lastLogId = Math.max(S._lastLogId, lastId); if (!S._db) S._memLog = finalLog.slice(); }
          Object.keys(P.bunpou).forEach(function (k) { try { localStorage.setItem(k, P.bunpou[k]); } catch (e) {} });
          var miss = FC.media && FC.media.missing ? FC.media.missing() : Promise.resolve([]);
          return miss.catch(function () { return []; }).then(function (m) { rep.mediaMissing = m; return rep; });
        };
        if (!S._db) return apply();
        var tx = S._db.transaction(['cards', 'log', 'marks', 'kv'], 'readwrite'), done = txDone(tx);
        // Galat saat MENYUSUN perintah tidak membatalkan transaksi dengan sendirinya: perintah yang sudah terkirim (mis. clear) akan ikut tersimpan.
        // Karena itu setiap kegagalan di sini membatalkan transaksi secara eksplisit, supaya data di disk tetap persis seperti semula.
        try {
          if (P.replace) ['cards', 'log', 'marks', 'kv'].forEach(function (n) { tx.objectStore(n).clear(); });
          var putCards = P.replace ? Array.from(P.finalCards.values()) : P.cardsPut, putLog = P.replace ? finalLog : logNew, putMarks = P.replace ? Array.from(P.finalMarks.values()) : P.marksPut;
          putCards.forEach(function (c) { tx.objectStore('cards').put(c); });
          putLog.forEach(function (l) { tx.objectStore('log').put(l); });
          putMarks.forEach(function (m) { tx.objectStore('marks').put(m); });
          Object.keys(P.replace ? P.finalKv : P.kvPut).forEach(function (k) { tx.objectStore('kv').put({ key: k, val: P.finalKv[k] }); });
          P.kvDel.forEach(function (k) { if (!P.replace) tx.objectStore('kv').delete(k); });
        } catch (e) {
          try { tx.abort(); } catch (e2) {}
          return done.then(function () { throw e; }, function () { throw new Error('Penyimpanan gagal menulis (' + ((e && e.message) || 'galat') + '). Data di perangkat ini tidak diubah.'); });
        }
        return done.then(apply);
      });
    });
  };

  /** Hapus semua progres. internal=true dipakai saat "ganti" cadangan (pengaturan tidak direset).
      keepPrefix: kunci kv berawalan ini dipertahankan (deck buatan pengguna bukan progres, jadi tidak ikut terhapus). */
  S.reset = function (internal, keepPrefix) {
    var keep = {}, prefixes = keepPrefix ? [].concat(keepPrefix) : [];      // satu awalan atau daftar awalan
    if (prefixes.length) Object.keys(S._kv).forEach(function (k) { if (prefixes.some(function (p) { return k.indexOf(p) === 0; })) keep[k] = S._kv[k]; });
    S._cards = new Map(); S._marks = new Map(); S._kv = Object.assign({}, keep); S._logCache = []; S._lastLogId = 0; S._memLog = [];
    if (!internal) { S.settings = Object.assign({}, DEFAULTS); saveSettings(); try { localStorage.setItem(MIG_KEY, '1'); } catch (e) {} }
    if (!S._db) return Promise.resolve();
    var tx = S._db.transaction(['cards', 'log', 'marks', 'kv'], 'readwrite');
    ['cards', 'log', 'marks', 'kv'].forEach(function (n) { tx.objectStore(n).clear(); });
    Object.keys(keep).forEach(function (k) { tx.objectStore('kv').put({ key: k, val: keep[k] }); });
    return txDone(tx);
  };

  /* ---------- migrasi dari versi lama (sekali jalan) ---------- */
  function mergeLegacyDays(srs) {
    var days = Object.assign({}, S._kv.legacyDays || {});
    (srs.log || []).forEach(function (l) {
      if (!l || !l.at) return;
      var d = new Date(l.at), key = d.getFullYear() + '-' + U.pad2(d.getMonth() + 1) + '-' + U.pad2(d.getDate());
      days[key] = (days[key] || 0) + Math.max(1, +l.n || 1);
    });
    S.setKv('legacyDays', days);
  }
  S.migrateLegacy = function () {
    var rep = { stars: 0, srsLog: 0, settings: [] };
    try { if (localStorage.getItem(MIG_KEY)) return Promise.resolve(rep); } catch (e) { return Promise.resolve(rep); }
    var jobs = [];
    try {
      var stars = JSON.parse(localStorage.getItem('fcStarredCards') || 'null');
      if (stars && typeof stars === 'object') Object.keys(stars).forEach(function (key) {
        var c = stars[key]; if (!c || c.front == null || c.back == null) return;
        var cid = U.cardId(c.front, c.back);
        if (!S._marks.has(cid)) { S.setStar(cid, c, null, true); rep.stars++; }
      });
    } catch (e) {}
    try {
      var o = {}, fm = localStorage.getItem('furiganaMode'), rv = localStorage.getItem('fc_reverse_mode');
      if (fm === '1') { o.furigana = true; rep.settings.push('furigana'); }
      if (rv === '1') { o.dir = 'r'; rep.settings.push('arah'); }
      if (Object.keys(o).length) S.patch(o);
    } catch (e) {}
    try {
      var srs = JSON.parse(localStorage.getItem('fcSrsV1') || 'null');
      if (srs && srs.decks && srs.log) { jobs.push(S.setKv('legacySrs', srs)); mergeLegacyDays(srs); rep.srsLog = srs.log.length; }
    } catch (e) {}
    try { localStorage.setItem(MIG_KEY, '1'); } catch (e) {}
    return Promise.all(jobs).then(function () { return rep; });
  };

  FC.store = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
