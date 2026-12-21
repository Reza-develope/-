/* =====================================================================
   js/core/userdecks.js — DECK BUATAN PENGGUNA: bikin, ubah, dan hapus deck & kartu langsung dari web, tanpa coding.
   • Tiap deck disimpan sebagai satu kunci kv "ud:<id>" (IndexedDB, lewat FC.store), jadi otomatis ikut cadangan JSON.
   • Deck dipasang ke FC.data sebagai deck daun biasa (D.setUserDeck) → jadwal FSRS, sesi harian, bintang, latihan bebas,
     statistik, dan pencarian bekerja tanpa kode khusus.
   • Kartu memegang ID tetap "<deck>.<nomor>", bukan hash isi seperti kartu bawaan. Akibatnya: memperbaiki salah ketik tidak
     mengubah jadwal belajar, dan kartu yang kebetulan sama dengan kartu bawaan tidak berbagi progres.
   • Semua teks dibersihkan (panjang dibatasi, karakter kontrol dibuang, NFC). Isi dari cadangan atau impor tidak dipercaya:
     dibersihkan lagi setiap kali deck dimuat.
   • Format tukar-menukar berupa teks: satu kartu per baris, "depan | bacaan | arti" (juga Tab dari Excel/Sheets,
     tabel Markdown, dan CSV). Baris berawalan # adalah komentar; "# Deck: nama" memberi nama deck.
   • Gambar kartu: kartu memegang id media di kartu.imgF (sisi depan) dan kartu.imgB (sisi belakang); isinya ada di js/core/media.js.
     Referensinya disimpan di kunci kv TERPISAH "ux:<id deck>" ({v:1, id, cards:{<id kartu>:{f,b}}}), bukan di rekaman "ud:", sehingga
     rekaman deck tetap berformat lama dan versi aplikasi yang lebih tua tidak bisa merusaknya.
   • Informasi tambahan (opsional): kartu boleh memegang kartu.info = {note, mnemonic, syn, ant, tags[], remark} (catatan pribadi, jembatan
     keledai, sinonim, antonim, label, keterangan). Disimpan di rekaman "ux:" yang sama dengan gambar (kartu.<id>.x), bukan di "ud:".
     Kartu tanpa informasi tambahan sama sekali tidak punya properti info, sehingga kartu lama tetap utuh dan kompatibel.
   • Format teks (tebal, miring, garis bawah, stabilo): teks kolom tetap teks biasa; rentang formatnya disimpan di kartu.fmt dan, sama seperti gambar,
     di kunci kv TERPISAH \"uf:<id deck>\" ({v:1, id, cards:{<id kartu>:{front:[[mulai,akhir,topeng,warna]…], …}}}). Rekaman \"ud:\" tetap berformat lama.
     Rentang divalidasi ulang setiap kali deck dimuat (js/core/richtext.js), jadi data cadangan/impor yang rusak atau berbahaya tidak berpengaruh.
   • Kelola kartu (js/ui/cardmanage.js memakai ini): duplikat, hapus banyak sekaligus (dengan Urungkan), ubah urutan, dan pindah ke deck lain.
     Urutan kartu = urutan larik `cards` di rekaman "ud:", jadi sudah tersimpan tanpa skema baru. Duplikat mendapat ID baru dan TIDAK membawa jadwal
     FSRS atau bintang kartu sumber; id gambar dibagi dengan sumber (gambar tidak pernah diubah di tempat, dan FC.media.gc menghitung semua pemakainya,
     jadi menghapus salah satu kartu tidak menghapus gambar yang masih dipakai kartu lain). Kartu yang dipindah ke deck lain MEMPERTAHANKAN ID-nya
     (jadwal, riwayat, dan bintang ikut utuh); di rekaman "ud:" tujuan kartu itu diberi penanda `o` = deck asal ID, yang menjadi satu-satunya syarat
     agar ID berawalan deck lain diterima saat memuat (tanpa `o`, ID asing tetap dianggap rusak dan diberi ID baru).
   • Bagian (part): sebuah deck bisa dibagi jadi beberapa part DI DALAM deck itu (bukan deck baru): tiap kartu membawa nomor bagian `p` di rekaman "ud:"; lihat "bagian (part) di dalam satu deck".
   Tanpa DOM. Dites di tools/test-userdecks.js, tools/test-media.js, tools/test-cardinfo.js, tools/test-richtext.js, dan tools/test-cardmanage.js.
   ===================================================================== */
(function (root) {
  'use strict';
  var FC = root.FC = root.FC || {};
  if (!FC.util && typeof require === 'function') require('./util.js');
  if (!FC.richText && typeof require === 'function') { try { require('./richtext.js'); } catch (e) {} }
  var U = FC.util, RT = FC.richText;

  var KEY = 'ud:', XKEY = 'ux:', FKEY = 'uf:', ID_RE = /^u_[a-z0-9]{4,16}$/, MEDIA_RE = /^m_[a-z0-9]{6,20}$/;
  var LIMITS = { decks: 100, cards: 3000, parts: 20, title: 60, sub: 80, front: 100, back: 150, backSub: 300, example: 300, exampleMeaning: 300, paste: 600000,
    note: 500, mnemonic: 300, syn: 150, ant: 150, remark: 500, tag: 24, tags: 10 };      // batas informasi tambahan (kolom teks, panjang satu tag, jumlah tag)
  var TYPES = ['noun', 'verb', 'i-adj', 'na-adj', 'pronoun', 'adjective', 'kanji'];     // sama dengan label di cardface.js
  // Kelas karakter ditulis lewat kode angka (bukan literal) supaya berkas tetap bersih dari karakter tak terlihat.
  var cp = function (a, b) { return String.fromCodePoint(a) + (b ? '-' + String.fromCodePoint(b) : ''); };
  var charClass = function (ranges, flags) { return new RegExp('[' + ranges.map(function (r) { return cp(r[0], r[1]); }).join('') + ']', flags); };
  var KANJI = charClass([[0x3400, 0x4dbf], [0x4e00, 0x9fff], [0xf900, 0xfaff], [0x3005], [0x3006], [0x20000, 0x2fa1f]], 'u');     // kanji (termasuk 々 dan 〆)
  var BREAKS = charClass([[0x09, 0x0d], [0x2028], [0x2029]], 'g');                                   // tab, baris baru, pemisah baris/paragraf → spasi
  var INVISIBLE = charClass([[0x00, 0x1f], [0x7f, 0x9f], [0x200b], [0x202a, 0x202e], [0x2066, 0x2069], [0xfeff]], 'g');   // kontrol, spasi lebar-nol, pembalik arah teks, BOM

  var UD = FC.userDecks = { LIMITS: LIMITS, TYPES: TYPES, KEY: KEY, XKEY: XKEY, FKEY: FKEY, KEYS: [KEY, XKEY, FKEY] };
  var decks = new Map(), listeners = [];     // id → { meta:{id,title,sub,created,updated,seq}, cards:[objek kartu] }
  var D = function () { return FC.data; }, S = function () { return FC.store; };

  UD.onChange = function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (f) { return f !== fn; }); }; };
  function changed(ev) { listeners.slice().forEach(function (fn) { try { fn(ev); } catch (e) { console.error(e); } }); }

  /* ---------- pembersihan teks ---------- */
  // Hanya teks dan angka yang dianggap isian. Objek/larik/fungsi (mustahil dari JSON yang sah) dibuang tanpa memanggil toString().
  var asText = function (v) { return typeof v === 'string' ? v : (typeof v === 'number' && isFinite(v) ? String(v) : ''); };
  function clean(s, max) {
    s = asText(s);
    try { s = s.normalize('NFC'); } catch (e) {}
    s = s.replace(BREAKS, ' ').replace(INVISIBLE, '').replace(/ {2,}/g, ' ').trim();
    if (s.length > max) s = Array.from(s).slice(0, max).join('').trim();
    return s;
  }
  UD.clean = clean;

  /** Isian kartu mentah → kolom bersih. Kana murni tanpa bacaan: bacaan = tulisannya (kebiasaan deck bawaan). */
  function fields(raw) {
    raw = raw || {};
    var f = { front: clean(raw.front, LIMITS.front), back: clean(raw.back, LIMITS.back), backSub: clean(raw.backSub, LIMITS.backSub) };
    var ex = clean(raw.example, LIMITS.example), em = clean(raw.exampleMeaning, LIMITS.exampleMeaning), ty = asText(raw.type).trim().toLowerCase();
    if (ex) { f.example = ex; if (em) f.exampleMeaning = em; }
    if (TYPES.indexOf(ty) >= 0) f.type = ty;
    if (!f.back && f.front && !KANJI.test(f.front)) f.back = f.front;
    var fm = fmtOf(raw, f);
    if (fm) f.fmt = fm;
    return f;
  }
  /**
   * Format teks dari isian mentah (raw.fmt = {kolom: [[mulai,akhir,topeng,warna]…]}, posisi terhadap teks MENTAH kolom itu) → format untuk teks yang
   * sudah dibersihkan. Posisi digeser mengikuti pembersihan (RT.cleaned); kolom yang kosong/terbuang setelah dibersihkan tidak berformat.
   */
  function fmtOf(raw, f) {
    if (!RT || !raw.fmt || typeof raw.fmt !== 'object') return null;
    var out = {}, any = false;
    RT.FIELDS.forEach(function (k) {
      if (!f[k] || !Object.prototype.hasOwnProperty.call(raw.fmt, k)) return;
      var r = RT.cleaned(asText(raw[k]), raw.fmt[k], LIMITS[k], clean);
      if (r.text === f[k] && r.spans.length) { out[k] = r.spans; any = true; }
    });
    return any ? out : null;
  }
  function problem(f) {
    if (!f.front) return { field: 'front', error: 'Isi bagian depan kartu dulu.' };
    if (!f.backSub) return { field: 'backSub', error: 'Isi arti kartunya dulu.' };
    return null;
  }
  /** Periksa isian kartu tanpa menyimpan: {ok, card} atau {ok:false, field, error}. */
  UD.check = function (raw) { var f = fields(raw), p = problem(f); return p ? { ok: false, field: p.field, error: p.error, card: f } : { ok: true, card: f }; };
  var sig = function (f) { return f.front + '\u0001' + (f.back || '') + '\u0001' + (f.backSub || ''); };     // dua kartu "persis sama" bila ketiganya sama

  /* ---------- gambar kartu (hanya referensi; isi gambar di FC.media) ---------- */
  var mediaId = function (v) { return typeof v === 'string' && MEDIA_RE.test(v) ? v : ''; };
  /** Isian mentah → {f?, b?}. Kunci tidak ada = tidak diubah; null atau kosong = hapus gambar; id yang tidak sah diabaikan. */
  function imgsOf(raw) {
    var o = {}; raw = raw || {};
    [['imgF', 'f'], ['imgB', 'b']].forEach(function (p) {
      if (!Object.prototype.hasOwnProperty.call(raw, p[0])) return;
      var v = raw[p[0]];
      if (v == null || v === '') o[p[1]] = null; else if (mediaId(v)) o[p[1]] = v;
    });
    return o;
  }
  function setImgs(c, im) {
    if ('f' in im) { if (im.f) c.imgF = im.f; else delete c.imgF; }
    if ('b' in im) { if (im.b) c.imgB = im.b; else delete c.imgB; }
  }
  var imgSig = function (x) { return (x.imgF || '') + '\u0001' + (x.imgB || ''); };
  var fmtSig = function (x) { return RT ? RT.fmtSig(x.fmt) : ''; };
  var fullSig = function (x) { return sig(x) + '\u0002' + imgSig(x) + '\u0003' + fmtSig(x); };      // kartu bertulisan sama tetapi beda gambar atau beda format bukan kembar
  /** Referensi gambar dan informasi tambahan satu deck → rekaman ux, atau null bila tidak ada kartu yang memakainya. */
  function extrasOf(rec) {
    var cards = {}, n = 0;
    rec.cards.forEach(function (c) {
      var inf = cleanInfo(c.info);
      if (!c.imgF && !c.imgB && !inf) return;
      var e = {}; if (c.imgF) e.f = c.imgF; if (c.imgB) e.b = c.imgB; if (inf) e.x = inf;
      cards[c._id] = e; n++;
    });
    return n ? { v: 1, id: rec.meta.id, cards: cards } : null;
  }
  /** Pasang isi rekaman ux (tidak dipercaya: hanya id media yang sah, informasi yang lolos pembersihan, dan kartu yang memang ada). */
  function applyExtras(rec, x) {
    if (!x || typeof x !== 'object' || !x.cards || typeof x.cards !== 'object') return;
    var byId = new Map(rec.cards.map(function (c) { return [c._id, c]; }));
    Object.keys(x.cards).forEach(function (cid) {
      var c = byId.get(cid), e = x.cards[cid];
      if (!c || !e || typeof e !== 'object') return;
      var f = mediaId(e.f), b = mediaId(e.b), inf = cleanInfo(e.x);
      if (f) c.imgF = f; if (b) c.imgB = b; if (inf) c.info = inf;
    });
  }
  /* ---------- format teks kartu (rentang saja; isinya ada di richtext.js) ---------- */
  /** Format satu deck → rekaman uf, atau null bila tidak ada kartu berformat. */
  function fmtRecOf(rec) {
    var cards = {}, n = 0;
    rec.cards.forEach(function (c) { if (c.fmt) { cards[c._id] = c.fmt; n++; } });
    return n ? { v: 1, id: rec.meta.id, cards: cards } : null;
  }
  /** Pasang format dari rekaman uf (tidak dipercaya: hanya kartu yang memang ada, kolom yang dikenal, rentang yang lolos RT.normalize). */
  function applyFmt(rec, x) {
    if (!RT || !x || typeof x !== 'object' || !x.cards || typeof x.cards !== 'object') return;
    var byId = new Map(rec.cards.map(function (c) { return [c._id, c]; }));
    Object.keys(x.cards).forEach(function (cid) {
      var c = byId.get(cid), e = x.cards[cid];
      if (!c || !e || typeof e !== 'object') return;
      var fm = RT.normalizeFmt(c, e);
      if (fm) c.fmt = fm; else delete c.fmt;
    });
  }
  /** Berapa kartu di deck ini yang punya format teks. */
  UD.formatCount = function (id) { var r = decks.get(id), n = 0; if (r) r.cards.forEach(function (c) { if (c.fmt) n++; }); return n; };

  /** Id media yang dipakai kartu deck pengguna (dibaca langsung dari penyimpanan). */
  UD.mediaRefs = function () {
    var out = new Set(), st = S();
    st.kvKeys(XKEY).forEach(function (k) {
      var x = st.getKv(k); if (!x || typeof x !== 'object' || !x.cards || typeof x.cards !== 'object') return;
      Object.keys(x.cards).forEach(function (cid) { var e = x.cards[cid]; if (e && typeof e === 'object') { if (mediaId(e.f)) out.add(e.f); if (mediaId(e.b)) out.add(e.b); } });
    });
    return out;
  };
  /** Berapa kartu di deck ini yang bergambar. */
  UD.imageCount = function (id) { var r = decks.get(id), n = 0; if (r) r.cards.forEach(function (c) { if (c.imgF || c.imgB) n++; }); return n; };

/* ---------- informasi tambahan (opsional) ---------- */
  var INFO_TEXT = ['note', 'mnemonic', 'syn', 'ant', 'remark'];      // kolom teks; urutan ini juga urutan tampil & simpan
  /** Teks beberapa baris (catatan, mnemonic, keterangan): baris baru dipertahankan (maks. satu baris kosong berturut-turut), selebihnya dibersihkan seperti biasa. */
  function cleanMulti(s, max) {
    s = asText(s); try { s = s.normalize('NFC'); } catch (e) {}
    s = s.replace(/\r\n?|\u2028|\u2029/g, '\n').split('\n').map(function (l) { return clean(l, max); }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    if (s.length > max) s = Array.from(s).slice(0, max).join('').trim();
    return s;
  }
  /** Satu tag: tanpa tanda # di depan, tanpa koma, spasi dirapikan, panjang dibatasi. */
  function cleanTag(t) { return clean(asText(t).replace(/^[#＃\s]+/, '').replace(/[,，、;；]/g, ' '), LIMITS.tag); }
  /** Daftar tag dari larik (atau teks dipisah koma): dibersihkan, tanpa duplikat (huruf besar/kecil dianggap sama), maksimal LIMITS.tags. */
  function cleanTags(v) {
    var list = Array.isArray(v) ? v : (typeof v === 'string' ? v.split(/[,，、;；\n]/) : []), seen = new Set(), out = [];
    list.forEach(function (t) {
      var x = cleanTag(t), k = x.toLowerCase();
      if (!x || seen.has(k) || out.length >= LIMITS.tags) return;
      seen.add(k); out.push(x);
    });
    return out;
  }
  /** Isian mentah (tidak dipercaya) → {note?, mnemonic?, syn?, ant?, tags?, remark?} bersih, atau null bila semuanya kosong / bukan objek. */
  function cleanInfo(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    var o = {}, n = 0;
    INFO_TEXT.forEach(function (k) {
      var v = (k === 'syn' || k === 'ant') ? clean(raw[k], LIMITS[k]) : cleanMulti(raw[k], LIMITS[k]);
      if (v) { o[k] = v; n++; }
    });
    var t = cleanTags(raw.tags); if (t.length) { o.tags = t; n++; }
    if (!n) return null;
    // urutan kunci tetap, supaya perbandingan JSON saat menyimpan stabil
    var out = {}; ['note', 'mnemonic', 'syn', 'ant', 'tags', 'remark'].forEach(function (k) { if (o[k]) out[k] = o[k]; });
    return out;
  }
  UD.cleanInfo = cleanInfo; UD.cleanTags = cleanTags;
  /** Isian kartu mentah → undefined (kunci `info` tidak ada: informasi tambahan tidak diubah) atau info bersih / null (kosong = hapus). */
  function infoOf(raw) {
    if (!raw || !Object.prototype.hasOwnProperty.call(raw, 'info')) return undefined;
    return cleanInfo(raw.info);
  }
  function setInfo(c, info) { if (info === undefined) return; if (info) c.info = info; else delete c.info; }
  /** Berapa kartu di deck ini yang punya informasi tambahan. */
  /** Berapa kartu di deck ini yang punya format teks. */
  UD.infoCount = function (id) { var r = decks.get(id), n = 0; if (r) r.cards.forEach(function (c) { if (c.info) n++; }); return n; };

  /* ---------- id ---------- */
  function rid(len) {
    var chars = '0123456789abcdefghijklmnopqrstuvwxyz', out = '', buf = null;
    try { if (root.crypto && root.crypto.getRandomValues) buf = root.crypto.getRandomValues(new Uint8Array(len)); } catch (e) {}
    for (var i = 0; i < len; i++) out += chars.charAt((buf ? buf[i] : Math.floor(Math.random() * 256)) % 36);
    return out;
  }
  function newDeckId() {
    var id, data = D();
    do { id = 'u_' + rid(8); } while (decks.has(id) || (data.byId && data.byId.has(id)));
    return id;
  }
  function nextCardId(rec) {
    var id, data = D();
    do { id = rec.meta.id + '.' + (rec.meta.seq++).toString(36); } while (data && data.findCard && data.findCard(id));      // kartu yang pernah dipindah keluar masih memakai awalan deck ini
    return id;
  }

  /* ---------- kartu & deck ---------- */
  function makeCard(id, f) {
    var c = { front: f.front, back: f.back, backSub: f.backSub };
    if (f.example) c.example = f.example;
    if (f.exampleMeaning) c.exampleMeaning = f.exampleMeaning;
    if (f.type) c.type = f.type;
    if (f.fmt) c.fmt = f.fmt;
    Object.defineProperty(c, '_id', { value: id, enumerable: false });      // FC.data.cid() memakai ini, bukan hash isi
    return c;
  }
  function stored(rec) {
    var m = rec.meta;
    return {
      v: 1, id: m.id, title: m.title, sub: m.sub, created: m.created, updated: m.updated, seq: m.seq,
      cards: rec.cards.map(function (c) {
        var o = { id: c._id, front: c.front, back: c.back, backSub: c.backSub }, pm = /^(.+)\.[0-9a-z]+$/.exec(c._id);
        if (pm && pm[1] !== m.id) o.o = pm[1];                  // kartu pindahan dari deck lain: ID lama dipertahankan, penandanya yang membuat ID itu sah di sini
        if (c.example) o.example = c.example;
        if (c.exampleMeaning) o.exampleMeaning = c.exampleMeaning;
        if (c.type) o.type = c.type;
        if (c._p) o.p = c._p;                                  // nomor bagian (part) di dalam deck; lihat "bagian (part) di dalam satu deck" di bawah
        return o;
      })
    };
  }
  /** Dari data tersimpan/impor (tidak dipercaya) → rekaman bersih, atau null bila bukan deck yang sah. */
  function fromStored(raw, keyId, claimed) {
    if (!raw || typeof raw !== 'object') return null;
    var id = asText(raw.id) || String(keyId || '');
    if (!ID_RE.test(id) || (keyId && id !== keyId)) return null;
    var now = Date.now(), created = +raw.created || now;
    var rec = { meta: { id: id, title: clean(raw.title, LIMITS.title) || 'Deck tanpa nama', sub: clean(raw.sub, LIMITS.sub), created: created, updated: +raw.updated || created, seq: 1 }, cards: [] };
    var seen = new Set(), maxSeq = 0, orphans = [];
    (Array.isArray(raw.cards) ? raw.cards : []).slice(0, LIMITS.cards).forEach(function (rc) {
      if (!rc || typeof rc !== 'object') return;
      var f = fields(rc); if (!f.front) return;
      var cid = typeof rc.id === 'string' ? rc.id : '', m = /^(.+)\.([0-9a-z]{1,8})$/.exec(cid);
      var own = !!m && m[1] === id, moved = !!m && !own && ID_RE.test(m[1]) && asText(rc.o) === m[1];      // pindahan dari deck lain sah hanya bila bertanda `o`
      if (!m || !(own || moved) || seen.has(cid) || (claimed && claimed.has(cid))) { orphans.push(f); return; }      // id rusak, ganda, atau sudah dipegang deck lain: diberi id baru di bawah
      seen.add(cid); if (own) { var n = parseInt(m[2], 36); if (n > maxSeq) maxSeq = n; }
      var mc = makeCard(cid, f), pn = Math.floor(+rc.p);
      if (pn >= 1 && pn <= PART_NO_MAX) setPartNo(mc, pn);        // nomor bagian: hanya bilangan bulat yang wajar, selebihnya diabaikan
      rec.cards.push(mc);
    });
    rec.meta.seq = Math.max(Math.floor(+raw.seq) || 1, maxSeq + 1);
    orphans.forEach(function (f) { rec.cards.push(makeCard(nextCardId(rec), f)); });
    settle(rec);
    return rec;
  }
  /** Id semua kartu yang dipegang deck pengguna lain (selain `id`). */
  function idsOutside(id) { var out = new Set(); decks.forEach(function (r, k) { if (k !== id) r.cards.forEach(function (c) { out.add(c._id); }); }); return out; }
  function install(rec) { decks.set(rec.meta.id, rec); D().setUserDeck(rec.meta, rec.cards, partsOf(rec)); }
  /** Simpan perubahan: perbarui memori (FC.data) lalu penyimpanan. */
  function commit(rec) {
    settle(rec);
    rec.meta.updated = Date.now();
    D().setUserDeck(rec.meta, rec.cards, partsOf(rec));
    var p = S().setKv(KEY + rec.meta.id, stored(rec)), jobs = [p];
    [[extrasOf(rec), XKEY], [fmtRecOf(rec), FKEY]].forEach(function (pair) {      // gambar (ux) dan format teks (uf): ditulis hanya bila berubah, dihapus bila habis
      var x = pair[0], k = pair[1] + rec.meta.id, had = S().getKv(k);
      if (x) { if (JSON.stringify(had) !== JSON.stringify(x)) jobs.push(S().setKv(k, x)); }
      else if (had !== undefined) jobs.push(S().delKv(k));
    });
    changed({ type: 'deck', id: rec.meta.id });
    return jobs.length > 1 ? Promise.all(jobs) : p;
  }
  /** Tambah banyak kartu: lewati yang tidak sah dan yang persis sama; berhenti di batas per deck. */
  function fill(rec, list) {
    var seen = new Set(rec.cards.map(sig)), added = 0, skipped = 0, capped = false;
    list.forEach(function (raw) {
      var f = fields(raw);
      if (problem(f)) { skipped++; return; }
      var s = sig(f); if (seen.has(s)) { skipped++; return; }
      if (rec.cards.length >= LIMITS.cards) { capped = true; skipped++; return; }
      seen.add(s); rec.cards.push(makeCard(nextCardId(rec), f)); added++;
    });
    return { added: added, skipped: skipped, capped: capped };
  }
  var info = function (rec) { var m = rec.meta; return { id: m.id, title: m.title, sub: m.sub, created: m.created, updated: m.updated, count: rec.cards.length }; };

  /* ---------- memuat ---------- */
  /** Pasang semua deck pengguna dari penyimpanan ke FC.data. Aman dipanggil ulang (mis. setelah memulihkan cadangan). */
  UD.load = function () {
    var st = S(), data = D(), n = 0, bad = 0;
    Array.from(decks.keys()).forEach(function (id) { data.dropUserDeck(id); });
    decks.clear();
    var claimed = new Set();            // id kartu yang sudah dipegang deck lain (kartu pindahan tidak boleh muncul di dua deck)
    st.kvKeys(KEY).sort().forEach(function (k) {
      if (decks.size >= LIMITS.decks) { bad++; return; }
      try {
        var rec = fromStored(st.getKv(k), k.slice(KEY.length), claimed);
        if (rec) { rec.cards.forEach(function (c) { claimed.add(c._id); }); applyExtras(rec, st.getKv(XKEY + rec.meta.id)); applyFmt(rec, st.getKv(FKEY + rec.meta.id)); install(rec); n++; } else bad++;
      } catch (e) { bad++; console.warn('[userdecks] gagal memuat ' + k, e); }
    });
    changed({ type: 'load' });
    return { decks: n, skipped: bad };
  };

  /* ---------- baca ---------- */
  UD.has = function (id) { return decks.has(id); };
  UD.get = function (id) { var r = decks.get(id); return r ? info(r) : null; };
  UD.cards = function (id) { var r = decks.get(id); return r ? r.cards : []; };      // daftar hidup (sama dengan yang dipakai FC.data)
  UD.list = function () { return D().decks.filter(function (d) { return d.user && decks.has(d.id); }).map(function (d) { return info(decks.get(d.id)); }); };
  UD.totals = function () { var c = 0; decks.forEach(function (r) { c += r.cards.length; }); return { decks: decks.size, cards: c }; };

  /* ---------- deck: buat, ganti nama, hapus ---------- */
  UD.create = function (opts) {
    opts = opts || {};
    var title = clean(opts.title, LIMITS.title);
    if (!title) return { ok: false, error: 'Beri nama deck dulu.' };
    if (decks.size >= LIMITS.decks) return { ok: false, error: 'Maksimal ' + LIMITS.decks + ' deck. Hapus deck yang tidak dipakai dulu.' };
    var now = Date.now(), id = newDeckId();
    var rec = { meta: { id: id, title: title, sub: clean(opts.sub, LIMITS.sub), created: now, updated: now, seq: 1 }, cards: [] };
    var res = opts.cards && opts.cards.length ? fill(rec, opts.cards) : { added: 0, skipped: 0, capped: false };
    decks.set(id, rec); commit(rec);
    return { ok: true, id: id, added: res.added, skipped: res.skipped, capped: res.capped };
  };

  /* ---------- bagian (part) di dalam satu deck ---------- */
  /* Deck tetap SATU deck: satu rekaman "ud:", satu daftar kartu, satu id. Yang ditambahkan hanya nomor bagian pada tiap kartu (kartu._p, disimpan sebagai
     `p` di rekaman "ud:"), jadi menambah, mengurutkan, memindah, menghapus, mengekspor, dan jadwal belajar bekerja persis seperti biasa, dan membagi deck
     tidak menyentuh satu pun catatan belajar. FC.data memasang tiap bagian sebagai deck anak maya "<id deck>_p<nomor>" (data.js), sehingga lembar deck
     menampilkannya di daftar "Bagian" seperti Bab pada deck bawaan. Semua kartu punya nomor bagian atau tidak satu pun (settle): kartu baru, impor, atau
     pindahan dari deck lain masuk ke bagian terakhir. Nomor bersifat tetap (bukan urutan tampil): bagian yang kosong tidak ditampilkan, sisanya diberi
     nama "Part 1…n" menurut urutannya, dan deck yang hanya punya satu bagian dianggap tidak dibagi. */
  var PART_NO_MAX = 99;
  function setPartNo(c, n) { if (n > 0) Object.defineProperty(c, '_p', { value: n, writable: true, configurable: true, enumerable: false }); else delete c._p; }
  /** Bagian-bagian deck, urut nomor: [{n, cards}], atau [] bila deck tidak dibagi (tanpa nomor, atau hanya satu bagian yang berisi). */
  function partsOf(rec) {
    var max = 0;
    rec.cards.forEach(function (c) { if (c._p > max) max = c._p; });
    if (!max) return [];
    var by = new Map();
    rec.cards.forEach(function (c) { var n = c._p || max, a = by.get(n); if (!a) by.set(n, a = []); a.push(c); });
    if (by.size < 2) return [];
    return Array.from(by.keys()).sort(function (x, y) { return x - y; }).map(function (n) { return { n: n, cards: by.get(n) }; });
  }
  /** Semua kartu punya nomor bagian atau tidak satu pun: kartu tanpa nomor (baru ditambah, diimpor, atau pindahan) masuk ke bagian terakhir. */
  function settle(rec) {
    var max = 0;
    rec.cards.forEach(function (c) { if (c._p > max) max = c._p; });
    if (max) rec.cards.forEach(function (c) { if (!c._p) setPartNo(c, max); });
  }
  /** Beri nomor menurut urutan kartu. sizes = ukuran tiap bagian; kosong = lepas semua bagian. */
  function assignParts(rec, sizes) {
    var upto = 0, k = 0;
    rec.cards.forEach(function (c, i) {
      if (!sizes.length) { setPartNo(c, 0); return; }
      while (k < sizes.length - 1 && i >= upto + sizes[k]) { upto += sizes[k]; k++; }
      setPartNo(c, k + 1);
    });
  }
  /** Buang id bagian yang sudah tidak ada dari daftar sesi harian (setelah deck dibagi ulang atau disatukan). */
  function pruneActive() {
    var st = S(), cur = st.get('active') || [], data = D();
    var keep = cur.filter(function (x) { return !/^u_[a-z0-9]+_p\d+$/.test(x) || !!data.deck(x); });
    if (keep.length !== cur.length) st.set('active', keep);
  }

  /** Ukuran tiap part saat `total` kartu dibagi `n`: sama rata, sisanya masuk ke part paling depan. */
  function partSizes(total, n) {
    var out = [], base = Math.floor(total / n), extra = total % n;
    for (var i = 0; i < n; i++) out.push(base + (i < extra ? 1 : 0));
    return out;
  }
  UD.partSizes = partSizes;
  /**
   * Rencana "bagi jadi part" untuk isian mentah `cards`: buang yang tak sah dan kembar (urutan tetap), lalu tentukan jumlah part
   * (dibatasi jumlah kartu dan LIMITS.parts) dan ukuran tiap part. Pratinjau dan UD.createParts memakai ini, jadi hasilnya selalu sama. Tidak menyimpan apa pun.
   */
  UD.partPlan = function (cards, parts) {
    var seen = new Set(), pool = [], dup = 0, bad = 0;
    (Array.isArray(cards) ? cards : []).forEach(function (raw) {
      var f = fields(raw); if (problem(f)) { bad++; return; }
      var s = sig(f); if (seen.has(s)) { dup++; return; }
      seen.add(s); pool.push(raw);
    });
    var n = Math.max(1, Math.min(Math.floor(+parts) || 1, pool.length || 1, LIMITS.parts));
    return { cards: pool, parts: pool.length ? n : 0, sizes: pool.length ? partSizes(pool.length, n) : [], dup: dup, bad: bad };
  };
  /**
   * Buat SATU deck yang kartunya dibagi rata jadi part di dalamnya (sesuai urutan). Satu part = deck biasa tanpa part.
   * opts = {title, sub, cards:[isian mentah], parts, into?}. `into` = id deck yang masih kosong: deck itu dipakai (judul dan keterangannya tetap), bukan deck baru.
   * Semua atau tidak sama sekali (batas deck dan kartu dicek dulu). Mengembalikan {ok, id, ids:[id], parts, added, skipped, sizes}, atau {ok:false, error}.
   */
  UD.createParts = function (opts) {
    opts = opts || {};
    var title = clean(opts.title, LIMITS.title);
    if (!title) return { ok: false, error: 'Beri nama deck dulu.' };
    var plan = UD.partPlan(opts.cards, opts.parts);
    if (!plan.parts) return { ok: false, error: 'Tidak ada kartu yang bisa dibuat.' };
    if (plan.cards.length > LIMITS.cards) return { ok: false, error: 'Satu deck maksimal ' + U.fmtNum(LIMITS.cards) + ' kartu.' };
    var first = opts.into && decks.get(opts.into), reuse = !!first && first.cards.length === 0;      // deck kosong yang diberikan dipakai sebagai wadahnya
    if (!reuse && decks.size >= LIMITS.decks) return { ok: false, error: 'Maksimal ' + LIMITS.decks + ' deck. Hapus deck yang tidak dipakai dulu.' };
    var rec, now = Date.now();
    if (reuse) rec = first;
    else {
      var id = newDeckId();
      rec = { meta: { id: id, title: title, sub: clean(opts.sub, LIMITS.sub), created: now, updated: now, seq: 1 }, cards: [] };
      decks.set(id, rec);
    }
    var res = fill(rec, plan.cards), n = Math.min(plan.parts, rec.cards.length), sizes = n > 1 ? partSizes(rec.cards.length, n) : [];
    assignParts(rec, sizes);
    commit(rec);
    return { ok: true, id: rec.meta.id, ids: [rec.meta.id], parts: sizes.length || 1, added: res.added, skipped: plan.dup + plan.bad + res.skipped, sizes: sizes.length ? sizes : [rec.cards.length] };
  };
  /**
   * Bagi kartu deck jadi `n` part di dalam deck itu sendiri, sama rata sesuai urutan kartu (sisa masuk ke part paling depan). n = 1 menyatukan lagi
   * (semua nomor bagian dilepas). Deck tetap satu dan jadwal belajar tidak berubah. Mengembalikan {ok, parts (0 = tidak dibagi), sizes, undo()};
   * undo() mengembalikan nomor bagian semula.
   */
  UD.splitDeck = function (id, n) {
    var rec = decks.get(id); if (!rec) return { ok: false, error: 'Deck tidak ditemukan.' };
    var total = rec.cards.length;
    if (!total) return { ok: false, error: 'Deck masih kosong. Tambahkan kartu dulu.' };
    n = Math.floor(+n); if (!isFinite(n) || n < 1) n = 1;
    n = Math.min(n, LIMITS.parts, total);
    var snap = rec.cards.map(function (c) { return [c, c._p || 0]; }), sizes = n > 1 ? partSizes(total, n) : [];
    assignParts(rec, sizes); commit(rec); pruneActive();
    var used = false;
    return {
      ok: true, parts: sizes.length, sizes: sizes,
      undo: function () {
        if (used || decks.get(id) !== rec) return false;
        used = true;
        var here = new Set(rec.cards); snap.forEach(function (x) { if (here.has(x[0])) setPartNo(x[0], x[1]); });
        commit(rec); pruneActive();
        return true;
      }
    };
  };
  /** Part sebuah deck: { count (0 = tidak dibagi), list:[{n (nomor tetap), rank (urutan tampil, mulai 1), id (id deck maya), count}] }. */
  UD.partsInfo = function (id) {
    var rec = decks.get(id), ps = rec ? partsOf(rec) : [];
    return { count: ps.length, list: ps.map(function (p, i) { return { n: p.n, rank: i + 1, id: id + '_p' + p.n, count: p.cards.length }; }) };
  };
  /** Pindahkan kartu ke part lain di deck yang sama (n = nomor tetap part tujuan, lihat UD.partsInfo). Jadwal belajar tidak berubah. Mengembalikan {ok, count, undo()}. */
  UD.moveToPart = function (id, cardIds, n) {
    var rec = decks.get(id); if (!rec) return { ok: false, error: 'Deck tidak ditemukan.' };
    var ps = partsOf(rec), found = ps.some(function (p) { return p.n === n; });
    if (!found) return { ok: false, error: 'Part tujuan tidak ditemukan.' };
    var want = wanted(cardIds), picks = rec.cards.filter(function (c) { return want.has(c._id) && c._p !== n; });
    if (!picks.length) return { ok: false, error: want.size ? 'Kartu itu sudah ada di part tersebut.' : 'Pilih kartu dulu.' };
    var snap = picks.map(function (c) { return [c, c._p || 0]; }), used = false;
    picks.forEach(function (c) { setPartNo(c, n); });
    commit(rec); pruneActive();
    return {
      ok: true, count: picks.length,
      undo: function () {
        if (used || decks.get(id) !== rec) return false;
        used = true;
        var here = new Set(rec.cards); snap.forEach(function (x) { if (here.has(x[0])) setPartNo(x[0], x[1]); });
        commit(rec); pruneActive();
        return true;
      }
    };
  };
  UD.rename = function (id, opts) {
    var rec = decks.get(id); if (!rec) return { ok: false, error: 'Deck tidak ditemukan.' };
    var title = clean(opts && opts.title, LIMITS.title);
    if (!title) return { ok: false, error: 'Nama deck tidak boleh kosong.' };
    var sub = clean(opts && opts.sub, LIMITS.sub);
    if (title !== rec.meta.title || sub !== rec.meta.sub) { rec.meta.title = title; rec.meta.sub = sub; commit(rec); }
    return { ok: true, title: title, sub: sub };
  };
  /**
   * Hapus deck beserta jadwal belajar, bintang, dan keanggotaannya di sesi harian. Promise<{ok, cards, records, undo}>.
   * undo() (Promise<boolean>, sekali pakai) mengembalikan semuanya persis seperti semula; dipakai tombol "Urungkan" di toast.
   */
  UD.remove = function (id) {
    var rec = decks.get(id); if (!rec) return Promise.resolve({ ok: false, error: 'Deck tidak ditemukan.' });
    var st = S(), keys = new Set(), n = rec.cards.length;
    rec.cards.forEach(function (c) { ['f', 'r'].forEach(function (d) { var k = c._id + ':' + d; if (st.getCard(k)) keys.add(k); }); });
    st.allCards().forEach(function (r) { if (r.dk === id) keys.add(r.k); });                  // catatan yatim milik deck ini ikut dibersihkan
    var saved = Array.from(keys).map(function (k) { return st.getCard(k); }).filter(Boolean);
    // bintang milik deck ini: pemilik kartu yang sekarang menentukan (kartu yang sudah dipindah ke deck lain tetap berawalan id deck ini, tapi bukan miliknya lagi)
    var marks = st.stars().filter(function (m) { var o = D().shardOfCard(m.cid); return o ? o === id : (m.sh === id || String(m.cid).indexOf(id + '.') === 0); });
    var wasActive = (st.get('active') || []).indexOf(id) >= 0, snapshot = stored(rec), xsnap = extrasOf(rec), fsnap = fmtRecOf(rec);
    marks.forEach(function (m) { st.setStar(m.cid, m.c, m.sh, false); });
    return st.deleteCards(Array.from(keys)).then(function () {
      decks.delete(id); D().dropUserDeck(id);
      st.set('active', (st.get('active') || []).filter(function (x) { return x !== id && x.indexOf(id + '_p') !== 0; }));      // bagian (part) deck ini ikut keluar dari sesi harian
      return Promise.all([st.delKv(KEY + id), st.delKv(XKEY + id), st.delKv(FKEY + id)]);
    }).then(function () {
      changed({ type: 'remove', id: id });
      var used = false;
      return {
        ok: true, cards: n, records: saved.length,
        undo: function () {
          if (used || decks.has(id) || decks.size >= LIMITS.decks) return Promise.resolve(false);
          var back = fromStored(snapshot, id, idsOutside(id)); if (!back) return Promise.resolve(false);
          used = true;
          applyExtras(back, xsnap);                 // gambar ikut kembali (isinya tidak pernah dihapus langsung; pembersihan menunggu aplikasi dimulai ulang)
          applyFmt(back, fsnap);                    // format teks juga
          install(back);
          saved.forEach(function (r) { st.putCard(r); });
          marks.forEach(function (m) { st.setStar(m.cid, m.c, m.sh, true); });
          if (wasActive) st.set('active', (st.get('active') || []).filter(function (x) { return x !== id; }).concat([id]));
          var jobs = [st.setKv(KEY + id, stored(back))];
          if (xsnap) jobs.push(st.setKv(XKEY + id, xsnap));
          if (fsnap) jobs.push(st.setKv(FKEY + id, fsnap));
          return Promise.all(jobs).then(function () { changed({ type: 'deck', id: id }); return true; });
        }
      };
    });
  };

  /* ---------- kartu: tambah, ubah, hapus ---------- */
  UD.addCard = function (id, raw) {
    var rec = decks.get(id); if (!rec) return { ok: false, error: 'Deck tidak ditemukan.' };
    var f = fields(raw), p = problem(f), im = imgsOf(raw), inf = infoOf(raw);
    if (p) return { ok: false, field: p.field, error: p.error };
    if (rec.cards.length >= LIMITS.cards) return { ok: false, error: 'Satu deck maksimal ' + U.fmtNum(LIMITS.cards) + ' kartu.' };
    var s = fullSig({ front: f.front, back: f.back, backSub: f.backSub, imgF: im.f || '', imgB: im.b || '', fmt: f.fmt });
    if (rec.cards.some(function (c) { return fullSig(c) === s; })) return { ok: false, duplicate: true, error: 'Kartu yang persis sama sudah ada di deck ini.' };
    var c = makeCard(nextCardId(rec), f); setImgs(c, im); setInfo(c, inf); rec.cards.push(c); commit(rec);
    return { ok: true, card: c, total: rec.cards.length };
  };
  /**
   * Pratinjau impor: berapa kartu yang benar-benar akan masuk ke deck `id` (null = deck baru), berapa yang sudah ada/rusak.
   * `cards` = kartu (sudah dibersihkan) yang akan masuk, berurutan, sebanyak `fresh`.
   */
  UD.countNew = function (id, list) {
    var rec = id ? decks.get(id) : null, seen = new Set(rec ? rec.cards.map(sig) : []), fresh = [], dup = 0, bad = 0;
    (list || []).forEach(function (raw) {
      var f = fields(raw); if (problem(f)) { bad++; return; }
      var s = sig(f); if (seen.has(s)) { dup++; return; }
      seen.add(s); fresh.push(f);
    });
    var room = Math.max(0, LIMITS.cards - (rec ? rec.cards.length : 0));
    return { fresh: Math.min(fresh.length, room), dup: dup, bad: bad, room: room, over: Math.max(0, fresh.length - room), cards: fresh.slice(0, room) };
  };
  /**
   * Impor deck dari paket (.akdeck): SELALU membuat deck BARU, tidak pernah menimpa atau menggabung ke deck yang ada.
   * opts = {title, sub, cards:[isian mentah + imgF/imgB (id media yang SUDAH tersimpan) + info + fmt]}. Isian dibersihkan lagi di sini
   * (paket tidak dipercaya). Kartu kembar (tulisan, gambar, dan format sama) dilewati. Mengembalikan {ok, id, added, skipped, saved:Promise}.
   */
  UD.importDeck = function (opts) {
    opts = opts || {};
    var title = clean(opts.title, LIMITS.title);
    if (!title) return { ok: false, field: 'title', error: 'Beri nama deck dulu.' };
    if (decks.size >= LIMITS.decks) return { ok: false, error: 'Maksimal ' + LIMITS.decks + ' deck. Hapus deck yang tidak dipakai dulu.' };
    var now = Date.now(), id = newDeckId(), seen = new Set(), added = 0, skipped = 0;
    var rec = { meta: { id: id, title: title, sub: clean(opts.sub, LIMITS.sub), created: now, updated: now, seq: 1 }, cards: [] };
    (Array.isArray(opts.cards) ? opts.cards : []).forEach(function (raw) {
      if (!raw || typeof raw !== 'object') { skipped++; return; }
      var f = fields(raw), im = imgsOf(raw), inf = cleanInfo(raw.info);
      if (problem(f) || rec.cards.length >= LIMITS.cards) { skipped++; return; }
      var s = fullSig({ front: f.front, back: f.back, backSub: f.backSub, imgF: im.f || '', imgB: im.b || '', fmt: f.fmt });
      if (seen.has(s)) { skipped++; return; }
      seen.add(s);
      var c = makeCard(nextCardId(rec), f); setImgs(c, im); if (inf) c.info = inf;
      rec.cards.push(c); added++;
    });
    decks.set(id, rec);
    var saved = commit(rec);
    return { ok: true, id: id, added: added, skipped: skipped, saved: Promise.resolve(saved) };
  };
  /** Tanda tangan isi (depan, bacaan, arti) semua kartu satu deck: dipakai membandingkan deck dari paket dengan deck yang sudah ada. */
  UD.signatures = function (id) { var r = decks.get(id); return new Set(r ? r.cards.map(sig) : []); };
  /** Tanda tangan satu isian kartu mentah (null bila kartunya tidak sah). */
  UD.signatureOf = function (raw) { var f = fields(raw); return problem(f) ? null : sig(f); };

  /** Tambah banyak kartu sekaligus (hasil parseText). Satu kali simpan. */
  UD.addCards = function (id, list) {
    var rec = decks.get(id); if (!rec) return { ok: false, error: 'Deck tidak ditemukan.' };
    var res = fill(rec, list || []);
    if (res.added) commit(rec);
    return { ok: true, added: res.added, skipped: res.skipped, capped: res.capped, total: rec.cards.length };
  };
  UD.updateCard = function (id, cardId, raw) {
    var rec = decks.get(id), c = rec && rec.cards.filter(function (x) { return x._id === cardId; })[0];
    if (!c) return { ok: false, error: 'Kartu tidak ditemukan.' };
    var f = fields(raw), p = problem(f), im = imgsOf(raw), inf = infoOf(raw);
    if (p) return { ok: false, field: p.field, error: p.error };
    var nf = 'f' in im ? im.f : c.imgF, nb = 'b' in im ? im.b : c.imgB;
    var s = fullSig({ front: f.front, back: f.back, backSub: f.backSub, imgF: nf || '', imgB: nb || '', fmt: f.fmt });
    // Menyimpan tanpa mengubah kunci kembar (mis. kartu hasil Duplikat, yang memang kembar dengan sumbernya) tidak dianggap bentrok; mengubahnya jadi sama dengan kartu LAIN tetap ditolak.
    if (s !== fullSig(c) && rec.cards.some(function (x) { return x !== c && fullSig(x) === s; })) return { ok: false, duplicate: true, error: 'Kartu lain di deck ini sudah persis sama.' };
    delete c.example; delete c.exampleMeaning; delete c.type; delete c.fmt;
    c.front = f.front; c.back = f.back; c.backSub = f.backSub; setImgs(c, im); setInfo(c, inf);
    if (f.example) c.example = f.example;
    if (f.exampleMeaning) c.exampleMeaning = f.exampleMeaning;
    if (f.type) c.type = f.type;
    if (f.fmt) c.fmt = f.fmt;
    commit(rec);
    if (S().isStarred(cardId)) S().setStar(cardId, c, id, true);          // salinan di Kartu Susah ikut diperbarui
    return { ok: true, card: c };
  };
  /** Hapus satu kartu beserta jadwal dan bintangnya. Mengembalikan undo() untuk membatalkan (jadwal ikut kembali). */
  UD.removeCard = function (id, cardId) {
    var rec = decks.get(id), idx = rec ? rec.cards.findIndex(function (x) { return x._id === cardId; }) : -1;
    if (idx < 0) return { ok: false, error: 'Kartu tidak ditemukan.' };
    var st = S(), c = rec.cards[idx], keys = ['f', 'r'].map(function (d) { return cardId + ':' + d; });
    var saved = keys.map(function (k) { return st.getCard(k); }).filter(Boolean);
    var starred = st.isStarred(cardId), used = false;
    rec.cards.splice(idx, 1);
    if (saved.length) st.deleteCards(saved.map(function (r) { return r.k; }));
    if (starred) st.setStar(cardId, c, id, false);
    commit(rec);
    return {
      ok: true, card: c, hadProgress: saved.length > 0,
      undo: function () {
        if (used || decks.get(id) !== rec) return false;
        used = true;
        rec.cards.splice(Math.min(idx, rec.cards.length), 0, c);
        saved.forEach(function (r) { st.putCard(r); });
        if (starred) st.setStar(cardId, c, id, true);
        commit(rec);
        return true;
      }
    };
  };

  /* ---------- kelola kartu: duplikat, hapus banyak, pindah deck, urutan ---------- */
  var plain = function (x) { return x == null ? x : JSON.parse(JSON.stringify(x)); };
  var fmtN = function (n) { return U.fmtNum(n); };
  /** Salinan lengkap satu kartu dengan ID baru: teks, contoh, jenis, format teks, informasi tambahan (salinan sendiri), dan gambar (id media dibagi). Tanpa jadwal/bintang. */
  function copyOf(rec, src) {
    var f = { front: src.front, back: src.back, backSub: src.backSub };
    if (src.example) f.example = src.example;
    if (src.exampleMeaning) f.exampleMeaning = src.exampleMeaning;
    if (src.type) f.type = src.type;
    if (src.fmt) f.fmt = plain(src.fmt);
    var c = makeCard(nextCardId(rec), f);
    if (src.imgF) c.imgF = src.imgF;
    if (src.imgB) c.imgB = src.imgB;
    if (src.info) c.info = plain(src.info);
    if (src._p) setPartNo(c, src._p);                      // salinan tetap di bagian yang sama
    return c;
  }
  var recordsOf = function (st, cid) { return ['f', 'r'].map(function (d) { return st.getCard(cid + ':' + d); }).filter(Boolean); };
  /** Ganti isi larik hidup `cards` di tempat (FC.data memegang larik yang sama). */
  function setCards(rec, list) { rec.cards.length = 0; for (var i = 0; i < list.length; i++) rec.cards.push(list[i]); }
  var wanted = function (ids) { return new Set(Array.isArray(ids) ? ids : []); };

  /** Posisi (0 = pertama) satu kartu di dalam deck, atau -1. */
  UD.indexOf = function (id, cardId) { var r = decks.get(id); return r ? r.cards.findIndex(function (c) { return c._id === cardId; }) : -1; };

  /**
   * Duplikat kartu. Setiap salinan ditaruh tepat di belakang kartu sumbernya, dengan ID baru. Yang disalin: seluruh isi kartu (teks, contoh, jenis, format teks,
   * informasi tambahan, gambar). Yang TIDAK disalin: jadwal FSRS, riwayat, dan bintang kartu sumber, jadi salinan mulai sebagai kartu baru.
   * Semua atau tidak sama sekali (bila ruang deck kurang, tidak ada yang disalin). Mengembalikan {ok, cards:[salinan], undo()}.
   * undo() membuang salinan; ditolak (false) bila salah satunya sudah punya jadwal belajar, supaya tidak ada progres yang hilang.
   */
  UD.duplicateCards = function (id, cardIds) {
    var rec = decks.get(id); if (!rec) return { ok: false, error: 'Deck tidak ditemukan.' };
    var want = wanted(cardIds), n = 0;
    rec.cards.forEach(function (c) { if (want.has(c._id)) n++; });
    if (!n) return { ok: false, error: 'Pilih kartu dulu.' };
    var room = LIMITS.cards - rec.cards.length;
    if (n > room) return { ok: false, room: room, error: room > 0 ? 'Ruang deck tinggal ' + fmtN(room) + ' kartu, sedangkan ' + fmtN(n) + ' kartu mau diduplikasi.' : 'Satu deck maksimal ' + fmtN(LIMITS.cards) + ' kartu.' };
    var made = [], out = [];
    rec.cards.forEach(function (c) { out.push(c); if (want.has(c._id)) { var d = copyOf(rec, c); made.push(d); out.push(d); } });
    setCards(rec, out); commit(rec);
    var used = false;
    return {
      ok: true, cards: made,
      undo: function () {
        if (used || decks.get(id) !== rec) return false;
        var st = S(), ids = new Set(made.map(function (c) { return c._id; }));
        if (made.some(function (c) { return recordsOf(st, c._id).length || st.isStarred(c._id); })) return false;
        used = true;
        setCards(rec, rec.cards.filter(function (c) { return !ids.has(c._id); })); commit(rec);
        return true;
      }
    };
  };

  /**
   * Hapus beberapa kartu sekaligus beserta jadwal dan bintangnya. Satu kali simpan. Mengembalikan {ok, count, withProgress, undo()}.
   * undo() mengembalikan kartu di posisi semula (kalau deck belum berubah, persis sama) beserta jadwal dan bintangnya. Gambar tidak disentuh sama sekali:
   * pembersihan gambar (FC.media.gc) hanya menghapus gambar yang tidak dipakai kartu mana pun, jadi gambar yang dibagi dengan kartu lain tetap aman.
   */
  UD.removeCards = function (id, cardIds) {
    var rec = decks.get(id); if (!rec) return { ok: false, error: 'Deck tidak ditemukan.' };
    var want = wanted(cardIds), picks = [];
    rec.cards.forEach(function (c, i) { if (want.has(c._id)) picks.push({ c: c, idx: i }); });
    if (!picks.length) return { ok: false, error: 'Pilih kartu dulu.' };
    var st = S(), saved = [], starred = [], withProgress = 0, used = false;
    picks.forEach(function (p) {
      var rs = recordsOf(st, p.c._id); if (rs.length) withProgress++;
      rs.forEach(function (r) { saved.push(r); });
      if (st.isStarred(p.c._id)) starred.push(p.c);
    });
    var gone = new Set(picks.map(function (p) { return p.c._id; }));
    setCards(rec, rec.cards.filter(function (c) { return !gone.has(c._id); }));
    if (saved.length) st.deleteCards(saved.map(function (r) { return r.k; }));
    starred.forEach(function (c) { st.setStar(c._id, c, id, false); });
    commit(rec);
    return {
      ok: true, count: picks.length, withProgress: withProgress,
      undo: function () {
        if (used || decks.get(id) !== rec) return false;
        var have = new Set(rec.cards.map(function (c) { return c._id; })), back = picks.filter(function (p) { return !have.has(p.c._id); });
        if (rec.cards.length + back.length > LIMITS.cards) return false;
        used = true;
        back.forEach(function (p) { rec.cards.splice(Math.min(p.idx, rec.cards.length), 0, p.c); });         // indeks naik: tiap sisipan menggeser yang di belakangnya ke tempat semula
        saved.forEach(function (r) { st.putCard(r); });
        starred.forEach(function (c) { st.setStar(c._id, c, id, true); });
        commit(rec);
        return true;
      }
    };
  };

  /** Jumlah deck pengguna lain yang bisa jadi tujuan pemindahan kartu dari deck `id`: [{id, title, count, room}]. */
  UD.moveTargets = function (id) {
    return D().decks.filter(function (d) { return d.user && d.id !== id && decks.has(d.id); }).map(function (d) {
      var r = decks.get(d.id);
      return { id: d.id, title: r.meta.title, sub: r.meta.sub, count: r.cards.length, room: Math.max(0, LIMITS.cards - r.cards.length) };
    });
  };

  /**
   * Pindahkan kartu ke deck lain. Kartu yang dipindah adalah kartu yang SAMA: ID, jadwal FSRS, riwayat, bintang, gambar, informasi tambahan, dan format teks
   * ikut utuh (catatan jadwal dan bintang hanya dipindahkan "deck asal"-nya). Kartu masuk di akhir deck tujuan dengan urutan relatif yang sama.
   * Mengembalikan {ok, count, undo()}; undo() mengembalikan kartu ke deck dan posisi semula.
   */
  UD.moveCards = function (fromId, cardIds, toId) {
    var src = decks.get(fromId), dst = decks.get(toId);
    if (!src) return { ok: false, error: 'Deck asal tidak ditemukan.' };
    if (!dst) return { ok: false, error: 'Deck tujuan tidak ditemukan.' };
    if (src === dst) return { ok: false, error: 'Pilih deck tujuan yang berbeda.' };
    var want = wanted(cardIds), picks = [];
    src.cards.forEach(function (c, i) { if (want.has(c._id)) picks.push({ c: c, idx: i }); });
    if (!picks.length) return { ok: false, error: 'Pilih kartu dulu.' };
    var room = LIMITS.cards - dst.cards.length;
    if (picks.length > room) return { ok: false, room: room, error: room > 0 ? 'Deck tujuan hanya muat ' + fmtN(room) + ' kartu lagi.' : 'Deck tujuan sudah penuh (maksimal ' + fmtN(LIMITS.cards) + ' kartu).' };
    var st = S(), stars = new Map(st.stars().map(function (m) { return [m.cid, m]; })), was = [];      // catatan yang diubah: [{k, dk, sh}] dan bintang: [{c, sh}]
    var wasStar = [];
    picks.forEach(function (p) {
      var cid = p.c._id;
      recordsOf(st, cid).forEach(function (r) {
        var o = { k: r.k, dk: r.dk, sh: r.sh };
        if (r.dk !== fromId && r.sh !== fromId) return;
        was.push(o);
        st.putCard(Object.assign({}, r, { dk: r.dk === fromId ? toId : r.dk, sh: r.sh === fromId ? toId : r.sh }));
      });
      var m = stars.get(cid); if (m) { wasStar.push({ c: p.c, sh: m.sh }); st.setStar(cid, p.c, toId, true); }
    });
    var gone = new Set(picks.map(function (p) { return p.c._id; }));
    setCards(src, src.cards.filter(function (c) { return !gone.has(c._id); }));
    picks.forEach(function (p) { p.pp = p.c._p || 0; setPartNo(p.c, 0); dst.cards.push(p.c); });      // nomor bagian hanya berlaku di deck asal; di tujuan kartu masuk ke bagian terakhir (bila deck itu dibagi)
    commit(dst); commit(src);          // tujuan lebih dulu: bila aplikasi mati di tengah, kartu ada di dua deck (aman) dan bukan hilang
    var used = false;
    return {
      ok: true, count: picks.length,
      undo: function () {
        if (used || decks.get(fromId) !== src || decks.get(toId) !== dst) return false;
        var here = new Set(dst.cards.map(function (c) { return c._id; })), back = picks.filter(function (p) { return here.has(p.c._id); });
        if (!back.length || src.cards.length + back.length > LIMITS.cards) return false;
        used = true;
        var ids = new Set(back.map(function (p) { return p.c._id; }));
        setCards(dst, dst.cards.filter(function (c) { return !ids.has(c._id); }));
        back.forEach(function (p) { src.cards.splice(Math.min(p.idx, src.cards.length), 0, p.c); setPartNo(p.c, p.pp || 0); });
        was.forEach(function (o) {
          var r = st.getCard(o.k); if (!r || !ids.has(r.id)) return;
          st.putCard(Object.assign({}, r, { dk: o.dk, sh: o.sh }));
        });
        wasStar.forEach(function (o) { if (ids.has(o.c._id) && st.isStarred(o.c._id)) st.setStar(o.c._id, o.c, o.sh, true); });
        commit(src); commit(dst);
        return true;
      }
    };
  };

  /**
   * Ubah urutan: pindahkan satu kartu ke posisi `to` (0 = paling atas; di luar batas dirapatkan). Urutan ini yang dipakai daftar kartu dan urutan kartu baru
   * di sesi belajar; jadwal FSRS tidak tersentuh. Mengembalikan {ok, from, to, undo()}.
   */
  UD.reorderCard = function (id, cardId, to) {
    var rec = decks.get(id), from = UD.indexOf(id, cardId);
    if (!rec || from < 0) return { ok: false, error: 'Kartu tidak ditemukan.' };
    to = Math.floor(+to);
    if (!isFinite(to)) return { ok: false, error: 'Nomor tidak valid.' };
    to = Math.max(0, Math.min(rec.cards.length - 1, to));
    if (to === from) return { ok: true, from: from, to: to, moved: false, undo: function () { return false; } };
    var c = rec.cards.splice(from, 1)[0]; rec.cards.splice(to, 0, c); commit(rec);
    var used = false;
    return {
      ok: true, from: from, to: to, moved: true,
      undo: function () {
        if (used || decks.get(id) !== rec) return false;
        var i = rec.cards.indexOf(c); if (i < 0) return false;
        used = true; rec.cards.splice(i, 1); rec.cards.splice(Math.min(from, rec.cards.length), 0, c); commit(rec);
        return true;
      }
    };
  };

  /* ---------- teks: baca & tulis ---------- */
  var HEADER = new Set(['kanji', 'kana', 'hiragana', 'katakana', 'bacaan', 'baca', 'cara baca', 'arti', 'artinya', 'indonesia', 'bahasa indonesia',
    'depan', 'belakang', 'jepang', 'bahasa jepang', 'kosakata', 'kotoba', 'kata', 'front', 'back', 'meaning', 'reading', 'japanese', 'indonesian',
    'contoh', 'contoh kalimat', 'arti contoh', 'jenis', 'no', 'nomor', '#', '漢字', 'ひらがな', 'かな', '読み', '読み方', '意味', '日本語', 'インドネシア語']);
  function isHeader(cells) {
    var seen = 0;
    for (var i = 0; i < cells.length; i++) {
      var c = cells[i].toLowerCase().replace(/[:：]\s*$/, '').trim();
      if (!c) continue;
      if (!HEADER.has(c)) return false;
      seen++;
    }
    return seen >= 2;
  }
  var TAB_RE = /\t/, PIPE_RE = /[|｜]/;
  var usable = function (cells) { var n = 0; for (var i = 0; i < cells.length; i++) if (String(cells[i]).trim()) n++; return n; };      // sel yang ada isinya
  /**
   * Pemisah yang dipakai teks tempelan. Yang dihitung baris yang benar-benar terbelah jadi >= 2 sel berisi, jadi satu Tab nyasar
   * (mis. indentasi di depan baris `a | b | c`) tidak mengubah cara baca seluruh daftar. Seri → Tab (hasil salin dari Excel).
   */
  function detectDelimiter(lines) {
    var sample = lines.slice(0, 200), tab = 0, pipe = 0, anyTab = false, anyPipe = false;
    sample.forEach(function (l) {
      if (l.indexOf('\t') >= 0) { anyTab = true; if (usable(l.split(TAB_RE)) >= 2) tab++; }
      if (PIPE_RE.test(l)) { anyPipe = true; if (usable(l.split(PIPE_RE)) >= 2) pipe++; }
    });
    if (tab || pipe) return tab >= pipe ? 'tab' : 'pipe';
    var comma = 0, semi = 0;
    sample.forEach(function (l) { comma += (l.match(/,/g) || []).length; semi += (l.match(/;/g) || []).length; });
    if (comma || semi) return semi > comma ? ';' : ',';          // Excel berbahasa Indonesia mengekspor CSV dengan titik koma
    return anyTab ? 'tab' : anyPipe ? 'pipe' : null;
  }
  /** CSV (RFC 4180 ringkas): sel boleh dikutip, "" = tanda kutip, baris baru boleh ada di dalam kutipan. */
  function parseCSV(text, d) {
    var rows = [], row = [], cell = '', q = false, line = 1, start = 1;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (q) {
        if (ch === '"') { if (text.charAt(i + 1) === '"') { cell += '"'; i++; } else q = false; }
        else { if (ch === '\n') line++; cell += ch; }
      } else if (ch === '"' && cell === '') q = true;
      else if (ch === d) { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push({ n: start, cells: row, raw: row.join(d) }); row = []; cell = ''; line++; start = line; }
      else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push({ n: start, cells: row, raw: row.join(d) }); }
    return rows;
  }
  /** Baris yang tidak terbelah oleh pemisah utama tetapi terbelah oleh pemisah Tab/garis tegak yang lain dibaca dengan yang lain itu (`via`). */
  function splitRows(text, delim) {
    if (delim === ',' || delim === ';') return parseCSV(text, delim);
    var re = delim === 'tab' ? TAB_RE : delim === 'pipe' ? PIPE_RE : null, alt = delim === 'tab' ? PIPE_RE : delim === 'pipe' ? TAB_RE : null;
    return text.split('\n').map(function (l, i) {
      var cells = re ? l.split(re) : [l], via = delim;
      if (alt && usable(cells) < 2) { var other = l.split(alt); if (usable(other) >= 2) { cells = other; via = delim === 'tab' ? 'pipe' : 'tab'; } }
      return { n: i + 1, cells: cells, raw: l, via: via };
    });
  }

  /**
   * Teks → kartu. Mengembalikan { cards:[{front,back,backSub,example?,exampleMeaning?,type?}], skipped:[{line,reason}],
   * title, sub, delimiter, rows, truncated }. Kolom: depan | bacaan | arti | contoh | arti contoh | jenis.
   * Baris dua kolom dibaca "depan | arti". Judul kolom di baris pertama, garis tabel Markdown, dan baris # dilewati.
   * Bila SELURUH teks hanya memakai dua kolom, kolom kosong di ujung baris (mis. Excel yang menambah Tab) diabaikan.
   */
  UD.parseText = function (text) {
    var out = { cards: [], skipped: [], title: '', sub: '', delimiter: null, rows: 0, truncated: false };
    text = String(text == null ? '' : text);
    if (text.length > LIMITS.paste) { text = text.slice(0, LIMITS.paste); out.truncated = true; }
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    text = text.replace(/\r\n?/g, '\n');
    var body = text.split('\n').filter(function (l) { var t = l.trim(); return t && t.charAt(0) !== '#'; });
    out.delimiter = detectDelimiter(body);

    // Putaran 1: buang baris kosong, komentar, garis tabel; kupas tanda | di tepi baris tabel Markdown.
    var rows = [];
    splitRows(text, out.delimiter).forEach(function (r) {
      var cells = r.cells.map(function (c) { return String(c).trim(); });
      if (!cells.some(Boolean)) return;
      var lead = cells.filter(Boolean)[0] || '';
      if (lead.charAt(0) === '#') {
        var m = /^#\s*(deck|judul|nama)\s*[:：]\s*(.+)$/i.exec(r.raw.trim()), k = /^#\s*(keterangan|ket|sub|deskripsi)\s*[:：]\s*(.+)$/i.exec(r.raw.trim());
        if (m && !out.title) out.title = clean(m[2], LIMITS.title);
        if (k && !out.sub) out.sub = clean(k[2], LIMITS.sub);
        return;
      }
      if (r.via === 'pipe') {                                                 // tabel Markdown: | a | b | c |
        var t = r.raw.trim();
        if (/^[|｜]/.test(t) && cells[0] === '') {
          cells.shift();
          if (/[|｜]$/.test(t) && cells.length && cells[cells.length - 1] === '') cells.pop();
        }
      }
      if (cells.some(Boolean) && cells.every(function (c) { return !c || /^:?-{2,}:?$/.test(c); })) return;    // |---|---|
      rows.push({ n: r.n, cells: cells });
    });
    if (rows.length && isHeader(rows[0].cells)) rows.shift();                  // judul kolom ("Kanji | Hiragana | Arti")

    // Lebar tabel = kolom terjauh yang terisi di baris mana pun.
    var cols = 0;
    rows.forEach(function (r) { var n = r.cells.length; while (n && !r.cells[n - 1]) n--; if (n > cols) cols = n; });

    // Putaran 2: satu baris satu kartu.
    var seen = new Set();
    rows.forEach(function (r) {
      var cells = r.cells.slice();
      out.rows++;
      if (out.cards.length >= LIMITS.cards) { out.truncated = true; out.skipped.push({ line: r.n, reason: 'melebihi batas ' + U.fmtNum(LIMITS.cards) + ' kartu per deck' }); return; }
      if (cols <= 2) cells.length = Math.min(cells.length, 2);               // tabel dua kolom: sisa sel kosong di ujung bukan kolom
      else while (cells.length > 3 && !cells[cells.length - 1]) cells.pop();   // tabel penuh: sel kosong di ujung tidak berarti
      if (cells.length < 2) { out.skipped.push({ line: r.n, reason: 'hanya satu kolom (tulis depan | bacaan | arti)' }); return; }
      var raw = cells.length === 2 ? { front: cells[0], back: '', backSub: cells[1] }
        : { front: cells[0], back: cells[1], backSub: cells[2], example: cells[3], exampleMeaning: cells[4], type: cells[5] };
      var f = fields(raw), p = problem(f);
      if (p) { out.skipped.push({ line: r.n, reason: p.field === 'front' ? 'bagian depan kosong' : 'arti kosong' }); return; }
      var s = sig(f);
      if (seen.has(s)) { out.skipped.push({ line: r.n, reason: 'sama persis dengan kartu sebelumnya' }); return; }
      seen.add(s); out.cards.push(f);
    });
    return out;
  };

  var cellText = function (s) { return String(s || '').replace(/[|｜]/g, '¦'); };      // tanda | di dalam isi kartu diganti agar tidak dibaca sebagai pemisah
  /** Isi deck sebagai teks yang bisa ditempel lagi lewat parseText. Kolom contoh/jenis hanya ada bila dipakai. */
  UD.toText = function (id) {
    var rec = decks.get(id); if (!rec) return '';
    var extra = rec.cards.some(function (c) { return c.example || c.exampleMeaning || c.type; });
    var out = ['# Deck: ' + rec.meta.title];
    if (rec.meta.sub) out.push('# Keterangan: ' + rec.meta.sub);
    out.push('# Format: ' + (extra ? 'depan | bacaan | arti | contoh | arti contoh | jenis' : 'depan | bacaan | arti'));
    rec.cards.forEach(function (c) {
      var row = [c.front, c.back || '', c.backSub];
      if (extra) row.push(c.example || '', c.exampleMeaning || '', c.type || '');
      while (row.length > 3 && !row[row.length - 1]) row.pop();
      out.push(row.map(cellText).join(' | '));
    });
    return out.join('\n') + '\n';
  };
  /** Nama berkas aman untuk unduhan, mis. "Kosakata-kantor.txt". */
  UD.fileName = function (id, ext) {
    var r = decks.get(id), t = r ? r.meta.title : 'deck';
    t = Array.from(t.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().replace(/\s+/g, '-')).slice(0, 40).join('') || 'deck';
    return t + (ext || '.txt');
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = UD;
})(typeof window !== 'undefined' ? window : globalThis);
