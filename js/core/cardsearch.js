/* =====================================================================
   js/core/cardsearch.js — PENCARIAN & FILTER KARTU di "Deck Saya" (tanpa DOM, hanya MEMBACA; tidak pernah mengubah kartu).
   • CS.index(cards)           sekali per perubahan data: teks tiap kolom dilipat (huruf kecil, NFKC, katakana → hiragana) dan disimpan,
                               supaya mengetik hanya menyaring larik yang sudah jadi (tidak membaca ulang isi deck setiap ketukan).
   • CS.run(index, state, fn)  → butir yang cocok, urutan deck tetap. state = { q, scopes[], types[], tags[], tagMode, status[] }.
   • CS.explain(butir, state)  kolom TERSEMBUNYI (contoh, catatan, tag…) yang membuat kartu cocok, lengkap dengan cuplikan.
   • CS.statusFn()             status belajar kartu (baru / dipelajari / dikuasai) dari jadwal FSRS — hanya FC.store.getCard (baca saja).
   Aturan pencarian:
   • Beberapa kata dipisah spasi = SEMUA harus ketemu (boleh di kolom yang berbeda). "dalam tanda kutip" dicari sebagai satu frasa.
   • #kata hanya mencari di tag. Huruf besar/kecil, lebar penuh/setengah, dan hiragana/katakana dianggap sama.
   • "Cari di" (scopes) kosong = semua kolom. Filter: di dalam satu kelompok = salah satu (tag bisa "semua"); antar kelompok = harus semuanya.
   Kartu lama tanpa info tambahan/jenis kata tetap bisa dicari (kolom yang tidak ada dianggap kosong). Tanpa DOM; dites di tools/test-cardsearch.js.
   ===================================================================== */
(function (root) {
  'use strict';
  var FC = root.FC = root.FC || {};
  var CS = FC.cardSearch = {};

  /** Kolom yang bisa dipilih di "Cari di". Id 'rel' (sinonim/antonim) hanya ikut saat tidak ada pembatasan kolom. */
  CS.SCOPES = [
    { id: 'front', label: 'Tulisan utama' },
    { id: 'read', label: 'Cara baca' },
    { id: 'mean', label: 'Arti' },
    { id: 'example', label: 'Contoh kalimat' },
    { id: 'note', label: 'Catatan & mnemonic' },
    { id: 'tag', label: 'Tag' }
  ];
  var ALL = ['front', 'read', 'mean', 'example', 'note', 'rel', 'tag'];
  var LABEL = { front: 'Tulisan utama', read: 'Cara baca', mean: 'Arti', example: 'Contoh kalimat', note: 'Catatan & mnemonic', rel: 'Sinonim & antonim', tag: 'Tag' };
  CS.LABEL = LABEL;
  CS.NO_TYPE = '-';                       // nilai filter "jenis kata tidak diisi"
  CS.STATUS = [{ id: 'new', label: 'Baru' }, { id: 'learn', label: 'Dipelajari' }, { id: 'mature', label: 'Dikuasai' }];     // sama dengan legenda di tab Deck

  /* ---------- pelipatan teks ---------- */
  var KATA = /[\u30a1-\u30f6]/g;
  /** Huruf kecil + NFKC (lebar penuh → biasa) + katakana → hiragana. Panjang hampir selalu tetap. */
  function fold(s) {
    s = s == null ? '' : String(s);
    try { s = s.normalize('NFKC'); } catch (e) {}
    return s.toLowerCase().replace(KATA, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
  }
  CS.fold = fold;

  /** Teks pencarian → [{k:'text'|'tag', v}] (sudah dilipat). "frasa" dalam kutip dicari utuh; #kata hanya di tag. */
  CS.tokens = function (q) {
    var out = [], re = /"([^"]*)"|\u201c([^\u201d]*)\u201d|(\S+)/g, m;
    q = fold(q);
    while ((m = re.exec(q))) {
      var phrase = m[1] != null ? m[1] : m[2];
      if (phrase != null) { phrase = phrase.trim(); if (phrase) out.push({ k: 'text', v: phrase }); continue; }
      var w = m[3];
      if (w.charAt(0) === '#') { w = w.replace(/^#+/, ''); if (w) out.push({ k: 'tag', v: w }); }
      else out.push({ k: 'text', v: w });
    }
    return out;
  };

  /* ---------- teks mentah tiap kolom (untuk indeks dan cuplikan) ---------- */
  var join = function (a) { return a.filter(Boolean).join('\n'); };
  function raw(c, scope) {
    var i = c.info && typeof c.info === 'object' ? c.info : {};
    switch (scope) {
      case 'front': return c.front || '';
      case 'read': return c.back || '';
      case 'mean': return c.backSub || '';
      case 'example': return join([c.example, c.exampleMeaning]);
      case 'note': return join([i.note, i.mnemonic, i.remark]);
      case 'rel': return join([i.syn, i.ant]);
      case 'tag': return Array.isArray(i.tags) ? i.tags.join('\n') : '';
    }
    return '';
  }
  CS.raw = raw;

  /* ---------- indeks ---------- */
  /**
   * Bangun indeks dari daftar kartu (dibaca saja). Kembalikan { items, types: Map jenis → jumlah, tags: Map kunci → {label, n}, noType }.
   * item = { c: kartu, n: nomor urut di deck (0…), h: {kolom → teks terlipat}, t: jenis kata ('' bila kosong), tg: [kunci tag] }.
   */
  CS.index = function (cards) {
    var items = [], types = new Map(), tags = new Map(), noType = 0;
    (cards || []).forEach(function (c, n) {
      var h = {}, tg = [], seen = {};
      ALL.forEach(function (s) { h[s] = fold(raw(c, s)); });
      var list = c.info && Array.isArray(c.info.tags) ? c.info.tags : [];
      list.forEach(function (t) {
        var k = fold(t).trim();
        if (!k || seen[k]) return;
        seen[k] = 1; tg.push(k);
        var e = tags.get(k) || { label: String(t), n: 0, forms: {} };
        e.n++; e.forms[t] = (e.forms[t] || 0) + 1; tags.set(k, e);
      });
      var t = typeof c.type === 'string' ? c.type : '';
      if (t) types.set(t, (types.get(t) || 0) + 1); else noType++;
      items.push({ c: c, n: n, h: h, t: t, tg: tg });
    });
    tags.forEach(function (e) {                                     // tulis tag dengan huruf yang paling sering dipakai
      var best = e.label, bn = 0;
      Object.keys(e.forms).forEach(function (f) { if (e.forms[f] > bn) { bn = e.forms[f]; best = f; } });
      e.label = best; delete e.forms;
    });
    return { items: items, types: types, tags: tags, noType: noType, size: items.length };
  };

  /* ---------- status filter ---------- */
  /** Kosong: tidak ada pencarian dan tidak ada filter. */
  CS.newState = function () { return { q: '', scopes: [], types: [], tags: [], tagMode: 'any', status: [] }; };
  CS.copyState = function (s) { return { q: s.q, scopes: s.scopes.slice(), types: s.types.slice(), tags: s.tags.slice(), tagMode: s.tagMode, status: s.status.slice() }; };
  /** Berapa kelompok filter yang aktif (untuk lencana tombol Filter). Teks pencarian tidak dihitung. */
  CS.activeCount = function (s) { return (s.scopes.length ? 1 : 0) + (s.types.length ? 1 : 0) + (s.tags.length ? 1 : 0) + (s.status.length ? 1 : 0); };
  CS.hasQuery = function (s) { return CS.tokens(s.q).length > 0; };
  /** Reset Filter: semua pilihan filter kembali kosong. Teks pencarian tidak disentuh. */
  CS.resetFilters = function (s) { s.scopes = []; s.types = []; s.tags = []; s.tagMode = 'any'; s.status = []; return s; };
  /** Buang pilihan yang tidak ada lagi di deck (mis. kartu terakhir berjenis itu sudah dihapus). true bila ada yang dibuang. */
  CS.prune = function (s, idx) {
    var before = s.types.length + s.tags.length;
    s.types = s.types.filter(function (t) { return t === CS.NO_TYPE ? idx.noType > 0 : idx.types.has(t); });
    s.tags = s.tags.filter(function (k) { return idx.tags.has(k); });
    return s.types.length + s.tags.length !== before;
  };
  /** Teks pencarian dan filter keduanya kosong? */
  CS.isEmpty = function (s) { return !CS.hasQuery(s) && CS.activeCount(s) === 0; };

  /** Fungsi status kartu: 'new' | 'learn' | 'mature' (aturan sama dengan hitungan di tab Deck). Hanya membaca FC.store. */
  CS.statusFn = function () {
    var S = FC.store, ST = FC.scheduler.ST, dir = S.get('dir') === 'r' ? 'r' : 'f';
    return function (c) {
      var r = S.getCard(FC.data.cid(c) + ':' + dir);
      if (!r) return 'new';
      return r.st === ST.REVIEW && (r.ivl || 0) >= 21 ? 'mature' : 'learn';
    };
  };
  /** Jumlah kartu per status (untuk angka di pilihan filter). */
  CS.statusCounts = function (idx, statusFn) {
    var o = { new: 0, learn: 0, mature: 0 };
    idx.items.forEach(function (it) { o[statusFn(it.c)]++; });
    return o;
  };

  /* ---------- menyaring ---------- */
  function scopesOf(s) {
    var sel = s.scopes.filter(function (x) { return ALL.indexOf(x) >= 0; });
    return sel.length ? sel : ALL;
  }
  /** Jalankan pencarian + filter. Mengembalikan larik butir indeks (urutan deck); tidak menyentuh kartu. statusFn dibutuhkan hanya bila filter status aktif. */
  CS.run = function (idx, s, statusFn) {
    var toks = CS.tokens(s.q), sc = scopesOf(s), items = idx.items;
    var types = s.types.length ? new Set(s.types) : null, tags = s.tags, stat = s.status.length && statusFn ? new Set(s.status) : null;
    if (!toks.length && !types && !tags.length && !stat) return items;
    var all = s.tagMode === 'all';
    return items.filter(function (it) {
      if (types && !types.has(it.t || CS.NO_TYPE)) return false;
      if (tags.length) {
        var has = function (k) { return it.tg.indexOf(k) >= 0; };
        if (all ? !tags.every(has) : !tags.some(has)) return false;
      }
      if (stat && !stat.has(statusFn(it.c))) return false;
      for (var i = 0; i < toks.length; i++) {
        var t = toks[i], ok = false;
        if (t.k === 'tag') ok = it.h.tag.indexOf(t.v) >= 0;
        else for (var j = 0; j < sc.length; j++) { if (it.h[sc[j]].indexOf(t.v) >= 0) { ok = true; break; } }
        if (!ok) return false;
      }
      return true;
    });
  };

  /* ---------- penjelasan "cocok di mana" ---------- */
  var VISIBLE = { front: 1, read: 1, mean: 1 };      // sudah tampil di baris daftar; sisanya diberi cuplikan
  function snippet(rawText, tok) {
    var flat = rawText.replace(/\s*\n\s*/g, ' · '), f = fold(flat), at = f.indexOf(tok), len = tok.length;
    if (at < 0 || f.length !== flat.length) return { pre: flat.length > 70 ? flat.slice(0, 70) + '…' : flat, hit: '', post: '' };
    var a = Math.max(0, at - 18), b = Math.min(flat.length, at + len + 36);
    return { pre: (a > 0 ? '…' : '') + flat.slice(a, at), hit: flat.slice(at, at + len), post: flat.slice(at + len, b) + (b < flat.length ? '…' : '') };
  }
  /** Untuk satu butir yang cocok: kolom tersembunyi (bukan tulisan/bacaan/arti) tempat kata pencarian ketemu → [{scope, label, pre, hit, post}] (maks. 2). */
  CS.explain = function (it, s) {
    var toks = CS.tokens(s.q).filter(function (t) { return t.k === 'text' || t.k === 'tag'; }), sc = scopesOf(s), out = [], done = {};
    toks.forEach(function (t) {
      var order = t.k === 'tag' ? ['tag'] : sc;
      var seenVisible = order.some(function (x) { return VISIBLE[x] && it.h[x].indexOf(t.v) >= 0; });
      if (seenVisible) return;                                  // sudah kelihatan di baris
      for (var j = 0; j < order.length; j++) {
        var x = order[j];
        if (VISIBLE[x] || done[x] || it.h[x].indexOf(t.v) < 0) continue;
        done[x] = 1;
        var sn = snippet(raw(it.c, x), t.v); sn.scope = x; sn.label = LABEL[x]; out.push(sn);
        break;
      }
    });
    return out.slice(0, 2);
  };

  /* ---------- KOTOBA LINTAS DECK (kolom cari di tab Deck) ---------- */
  /* Cari kata di SEMUA deck sekaligus: tulisan (kanji/kana), cara baca, dan arti Indonesia. Hasil diurut dari yang paling tepat
     (arti persis "keluar" di atas "keluarga" dan "mengeluarkan") dan membawa asalnya (Irodori A2.2 · Bab 12 · Part 1).
     Hanya membaca. Deck terkunci yang belum dibuka tidak ikut dicari. Kata yang sama di beberapa deck jadi satu hasil (kunci depan|baca). */
  var KS = CS.kotoba = {}, kLoad = null, kMemo = null, LATIN = /[a-z0-9]/;
  function isLocked(D, id) {
    var d = D.deck(id), chain = d && d.parent ? [d.parent, id] : [id];
    return chain.some(function (x) { return D.lockOf(x) && !D.isUnlocked('deck:' + x); });
  }
  /** Unduh semua shard kartu yang belum ada (yang gagal dilewati). Promise<boolean>: true bila semuanya sudah ada. */
  KS.warm = function () {
    var D = FC.data, ids = [];
    D.decks.forEach(function (d) { if (d.shard && !d.soon && !D.shards[d.shard] && ids.indexOf(d.shard) < 0) ids.push(d.shard); });
    if (!ids.length) return Promise.resolve(true);
    if (!kLoad) kLoad = Promise.all(ids.map(function (s) { return D.loadShard(s).then(function () { return true; }, function () { return false; }); }))
      .then(function (r) { kLoad = null; return r.every(Boolean); });
    return kLoad;
  };
  /** Daftar kata lintas deck, dibuat ulang hanya bila deck/gembok berubah. Butir: { c, places[], g:{grup:1}, front, read, mean (terlipat) }. */
  KS.items = function () {
    var D = FC.data, sig = String(Object.keys(D.shards).length);
    D.decks.forEach(function (d) { if (d.user) sig += ':' + (d.updated || 0) + '.' + (d.count || 0); else if (D.lockOf(d.id) && D.isUnlocked('deck:' + d.id)) sig += ':' + d.id; });
    if (kMemo && kMemo.sig === sig) return kMemo.items;
    var seen = new Map(), items = [];
    D.decks.forEach(function (d) {
      if (!d.shard || d.uPart || d.soon || !D.shards[d.shard] || isLocked(D, d.id)) return;      // part deck buatan sendiri tidak dihitung lagi: kartunya sudah ada di deck induknya
      var cards; try { cards = D.resolveSync(d.id); } catch (e) { return; }
      var g = D.groupById.get(d.group), par = d.parent ? D.byId.get(d.parent) : null;
      var place = [g && g.title, par && par.title, d.title].filter(Boolean).join(' · ');
      cards.forEach(function (c) {
        var k = D.cardKey(c), it = seen.get(k);
        if (!it) { it = { c: c, places: [], g: {}, front: fold(c.front), read: fold(c.back), mean: fold(c.backSub) }; seen.set(k, it); items.push(it); }
        it.g[d.group] = 1; if (it.places.indexOf(place) < 0) it.places.push(place);
      });
    });
    kMemo = { sig: sig, items: items };
    return items;
  };
  /** Skor satu kata di satu butir (0 = tidak cocok). Tulisan/baca: persis > awal > di dalam. Arti: bagian persis > awal kata > kata utuh > awal kata lain > tengah kata. */
  function tokScore(it, t) {
    var best = 0, f = it.front, r = it.read;
    if (f === t || r === t) best = 100;
    else if (f.indexOf(t) === 0 || r.indexOf(t) === 0) best = 80;
    else if (f.indexOf(t) >= 0 || r.indexOf(t) >= 0) best = 50;
    if (it.mean.indexOf(t) < 0) return best;
    var s = 0;
    it.mean.split(/\s*[;,\/]\s*/).forEach(function (g) {
      if (g === t) { s = 100; return; }
      for (var at = g.indexOf(t); at >= 0; at = g.indexOf(t, at + 1)) {
        var pre = LATIN.test(g.charAt(at - 1) || ' '), post = LATIN.test(g.charAt(at + t.length) || ' ');
        if (pre && t.length < 4 && LATIN.test(t.charAt(0))) continue;      // kata pendek tidak boleh nyangkut di tengah kata ("ni" ≠ "ini")
        var v = at === 0 ? (post ? 75 : 90) : pre ? 30 : post ? 55 : 70;
        if (v > s) s = v;
      }
    });
    return Math.max(best, s);
  }
  /** Semua kata di `q` harus cocok (tulisan, baca, atau arti). Satu huruf Latin terlalu luas, jadi dilewati. */
  KS.search = function (items, q) {
    var toks = CS.tokens(q).filter(function (t) { return t.k === 'text'; }).map(function (t) { return t.v; });
    if (!toks.length || (toks.join('').length < 2 && !/[^\x00-\x7f]/.test(toks[0]))) return [];
    var out = [];
    items.forEach(function (it, i) {
      var sum = 0;
      for (var k = 0; k < toks.length; k++) { var s = tokScore(it, toks[k]); if (!s) return; sum += s; }
      out.push({ it: it, s: sum, i: i });
    });
    return out.sort(function (a, b) { return b.s - a.s || a.i - b.i; }).map(function (x) { return x.it; });
  };
})(window);
