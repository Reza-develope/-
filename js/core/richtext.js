/* =====================================================================
   js/core/richtext.js — FORMAT TEKS KARTU (tebal, miring, garis bawah, stabilo berwarna). Tanpa DOM; dites di tools/test-richtext.js.

   Rancangan:
   • Teks kartu tetap TEKS BIASA di kolomnya (front, backSub, example, exampleMeaning). Pencarian, suara (TTS), furigana, dan ID kartu
     tidak berubah. Format disimpan terpisah sebagai daftar rentang di kartu.fmt:
         kartu.fmt = { front: [[mulai, akhir, topeng, warna], …], backSub: […], … }
     mulai/akhir = posisi UTF-16 pada teks kolom itu (akhir tidak ikut), topeng = jumlah bit B=1, I=2, U=4, H=8 (stabilo),
     warna = nomor di RT.COLORS (hanya berarti bila H menyala). Rentang selalu rapi: terurut, tidak tumpang tindih, tidak kosong.
   • TIDAK ADA HTML yang disimpan. HTML dibuat ulang saat menampilkan, hanya dari <b> <i> <u> <mark class="uhl uhl-N"> (N = angka 0..4)
     dan <mark class="hl"> (sorotan otomatis kata yang dipelajari). Semua teks di-escape. Data tersimpan/impor/cadangan tidak dipercaya:
     setiap rentang divalidasi ulang (RT.normalize) setiap kali dipakai.
   • Sorotan manual (uhl) dan otomatis (hl) tidak pernah bersarang: di huruf yang sama, sorotan manual menang dan yang otomatis
     tidak digambar di sana.
   • Kartu lama tanpa fmt tidak melewati kode ini sama sekali (pemanggil memakai jalur lama).
   ===================================================================== */
(function (root) {
  'use strict';
  var FC = root.FC = root.FC || {};

  var B = 1, I = 2, U = 4, H = 8, ALL = 15;
  var FIELDS = ['front', 'backSub', 'example', 'exampleMeaning'];                 // kolom yang boleh berformat (bacaan/hiragana tidak: ia bahan furigana)
  var COLORS = [
    { id: 'kuning', label: 'Kuning' }, { id: 'hijau', label: 'Hijau' }, { id: 'biru', label: 'Biru' },
    { id: 'merah-muda', label: 'Merah muda' }, { id: 'oranye', label: 'Oranye' }
  ];
  var MAX_RUNS = 60;                                                              // batas rentang per kolom (data berbahaya tidak bisa membengkak)
  var MAX_TEXT = 2000;                                                            // batas panjang teks yang diproses (kolom terpanjang 300)

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); };
  var isHi = function (c) { return c >= 0xd800 && c <= 0xdbff; }, isLo = function (c) { return c >= 0xdc00 && c <= 0xdfff; };
  var isStr = function (s) { return typeof s === 'string'; };

  var RT = { B: B, I: I, U: U, H: H, FIELDS: FIELDS, COLORS: COLORS, MAX_RUNS: MAX_RUNS };

  /* ---------- larik atribut per huruf ---------- */
  /** (teks, rentang mentah) → {m, c}: topeng dan warna tiap unit UTF-16. Masukan tidak dipercaya: yang tidak sah dilewati. */
  function paint(text, spans) {
    var n = text.length, m = new Uint8Array(n), c = new Uint8Array(n);
    if (!Array.isArray(spans)) return { m: m, c: c };
    for (var k = 0; k < spans.length && k < MAX_RUNS * 4; k++) {
      var r = spans[k];
      if (!Array.isArray(r) || r.length < 3) continue;
      var s = r[0], e = r[1], mask = r[2], col = r[3] === undefined ? 0 : r[3];
      if (!Number.isInteger(s) || !Number.isInteger(e) || !Number.isInteger(mask) || !Number.isInteger(col)) continue;
      mask &= ALL; if (!mask) continue;
      if (col < 0 || col >= COLORS.length) col = 0;
      if (s < 0) s = 0; if (e > n) e = n; if (e <= s) continue;
      if (s > 0 && s < n && isLo(text.charCodeAt(s)) && isHi(text.charCodeAt(s - 1))) s--;      // jangan memotong pasangan surrogate
      if (e > 0 && e < n && isLo(text.charCodeAt(e)) && isHi(text.charCodeAt(e - 1))) e++;
      for (var i = s; i < e; i++) { m[i] |= mask; if (mask & H) c[i] = col; }
    }
    for (var j = 0; j < n; j++) if (!(m[j] & H)) c[j] = 0;
    return { m: m, c: c };
  }
  /** Larik atribut → rentang rapi (gabung yang bersebelahan dan sama). */
  function runsOf(p, n) {
    var out = [], i = 0;
    while (i < n) {
      if (!p.m[i]) { i++; continue; }
      var j = i + 1; while (j < n && p.m[j] === p.m[i] && p.c[j] === p.c[i]) j++;
      if (out.length >= MAX_RUNS) break;
      out.push([i, j, p.m[i], p.c[i]]); i = j;
    }
    return out;
  }
  /** Rentang tidak tepercaya → rentang rapi dan sah untuk teks itu ([] bila tidak ada). */
  RT.normalize = function (text, spans) {
    if (!isStr(text) || !text || text.length > MAX_TEXT) return [];
    return runsOf(paint(text, spans), text.length);
  };
  /** Seluruh fmt kartu → fmt rapi (hanya kolom berteks yang berformat), atau undefined bila tidak ada format. */
  RT.normalizeFmt = function (card, raw) {
    if (!raw || typeof raw !== 'object' || !card) return undefined;
    var out = {}, any = false;
    FIELDS.forEach(function (f) {
      if (!Object.prototype.hasOwnProperty.call(raw, f)) return;
      var sp = RT.normalize(card[f], raw[f]);
      if (sp.length) { out[f] = sp; any = true; }
    });
    return any ? out : undefined;
  };
  RT.fmtSig = function (fmt) { return fmt ? JSON.stringify(fmt) : ''; };
  RT.hasFmt = function (card) { return !!(card && card.fmt && Object.keys(card.fmt).length); };

  /* ---------- operasi penyuntingan (murni: mengembalikan rentang baru) ---------- */
  function range(text, s, e) {
    s = Math.max(0, Math.min(s, text.length)); e = Math.max(0, Math.min(e, text.length));
    if (e < s) { var t = s; s = e; e = t; }
    if (s > 0 && s < text.length && isLo(text.charCodeAt(s)) && isHi(text.charCodeAt(s - 1))) s--;
    if (e > 0 && e < text.length && isLo(text.charCodeAt(e)) && isHi(text.charCodeAt(e - 1))) e++;
    return [s, e];
  }
  /** Keadaan pilihan [s,e): flag mana yang menyala di SEMUA huruf pilihan, dan warna stabilo bila seragam (-1 bila beragam/tanpa). */
  RT.stateOf = function (text, spans, s, e) {
    var r = range(text, s, e); s = r[0]; e = r[1];
    var res = { b: false, i: false, u: false, h: false, color: -1, empty: e <= s };
    if (e <= s) return res;
    var p = paint(text, spans), all = ALL, col = p.c[s], same = true;
    for (var k = s; k < e; k++) { all &= p.m[k]; if (p.c[k] !== col) same = false; }
    res.b = !!(all & B); res.i = !!(all & I); res.u = !!(all & U); res.h = !!(all & H);
    if (res.h && same) res.color = col;
    return res;
  };
  /** Nyalakan flag B/I/U pada pilihan; bila SEMUA huruf pilihan sudah punya flag itu, matikan (seperti tombol Tebal di mana pun). */
  RT.toggle = function (text, spans, s, e, flag) {
    var r = range(text, s, e); s = r[0]; e = r[1];
    if (e <= s || !(flag & (B | I | U))) return RT.normalize(text, spans);
    var p = paint(text, spans), on = true, k;
    for (k = s; k < e; k++) if (!(p.m[k] & flag)) { on = false; break; }
    for (k = s; k < e; k++) { if (on) p.m[k] &= ~flag; else p.m[k] |= flag; }
    return runsOf(p, text.length);
  };
  /** Stabilo warna `color` pada pilihan. Bila semua huruf pilihan sudah berstabilo warna itu → dihapus; warna lain → diganti. */
  RT.highlight = function (text, spans, s, e, color) {
    var r = range(text, s, e); s = r[0]; e = r[1];
    if (e <= s || !Number.isInteger(color) || color < 0 || color >= COLORS.length) return RT.normalize(text, spans);
    var p = paint(text, spans), same = true, k;
    for (k = s; k < e; k++) if (!(p.m[k] & H) || p.c[k] !== color) { same = false; break; }
    for (k = s; k < e; k++) { if (same) { p.m[k] &= ~H; p.c[k] = 0; } else { p.m[k] |= H; p.c[k] = color; } }
    return runsOf(p, text.length);
  };
  /** Hapus stabilo saja dari pilihan. */
  RT.unhighlight = function (text, spans, s, e) {
    var r = range(text, s, e), p = paint(text, spans);
    for (var k = r[0]; k < r[1]; k++) { p.m[k] &= ~H; p.c[k] = 0; }
    return runsOf(p, text.length);
  };
  /** Hapus SEMUA format (tebal, miring, garis bawah, stabilo) dari pilihan. */
  RT.clear = function (text, spans, s, e) {
    var r = range(text, s, e), p = paint(text, spans);
    for (var k = r[0]; k < r[1]; k++) { p.m[k] = 0; p.c[k] = 0; }
    return runsOf(p, text.length);
  };
  /** Ganti [s,e) dengan `ins` (tempel, ketik terprogram). Format sesudahnya bergeser; teks sisipan mewarisi format di sekelilingnya bila sama di kedua sisi. */
  RT.splice = function (text, spans, s, e, ins) {
    var r = range(text, s, e); s = r[0]; e = r[1]; ins = String(ins == null ? '' : ins);
    var p = paint(text, spans), n = text.length;
    var left = s > 0 ? p.m[s - 1] : 0, lc = s > 0 ? p.c[s - 1] : 0;
    var inherit = left && (e >= n || (p.m[e] === left && p.c[e] === lc));
    var total = s + ins.length + (n - e), m = new Uint8Array(total), c = new Uint8Array(total), k;
    for (k = 0; k < s; k++) { m[k] = p.m[k]; c[k] = p.c[k]; }
    for (k = 0; k < ins.length; k++) { m[s + k] = inherit ? left : 0; c[s + k] = inherit ? lc : 0; }
    for (k = e; k < n; k++) { m[s + ins.length + (k - e)] = p.m[k]; c[s + ins.length + (k - e)] = p.c[k]; }
    return { text: text.slice(0, s) + ins + text.slice(e), spans: runsOf({ m: m, c: c }, total) };
  };

  /* ---------- pembersihan teks sambil menjaga posisi format ---------- */
  /**
   * Bersihkan teks dengan fungsi pembersih aplikasi (FC.userDecks.clean: NFC, buang karakter kontrol, rapikan spasi, pangkas, batasi panjang)
   * dan geser rentang ke posisi baru. Hasil teks SAMA PERSIS dengan clean(text, max), jadi tidak ada dua aturan pembersihan yang bisa berbeda.
   * Posisi lama p dipetakan ke panjang bersih dari awalan text[0..p) — ditambah huruf penjaga agar spasi di ujung awalan tidak terpangkas.
   */
  RT.cleaned = function (text, spans, max, clean) {
    var out = clean(text, max), sp = RT.normalize(text, spans);
    if (!sp.length || !out) return { text: out, spans: [] };
    var cache = new Map();
    var pos = function (b) {
      if (cache.has(b)) return cache.get(b);
      var v = b <= 0 ? 0 : clean(text.slice(0, b) + 'x', 1e9).length - 1;
      v = Math.max(0, Math.min(v, out.length)); cache.set(b, v); return v;
    };
    return { text: out, spans: RT.normalize(out, sp.map(function (r) { return [pos(r[0]), pos(r[1]), r[2], r[3]]; })) };
  };

  /* ---------- potongan bergaya (dipakai penyunting dan penampil) ---------- */
  /** Teks → [{t, m, c}] berurutan tanpa celah (m=0 untuk bagian tanpa format). */
  RT.segments = function (text, spans) {
    text = isStr(text) ? text : '';
    var p = paint(text, spans), out = [], i = 0, n = text.length;
    while (i < n) {
      var j = i + 1; while (j < n && p.m[j] === p.m[i] && p.c[j] === p.c[i]) j++;
      out.push({ t: text.slice(i, j), m: p.m[i], c: p.c[i] }); i = j;
    }
    return out;
  };

  /* ---------- HTML aman untuk tampilan ---------- */
  function wrap(m, c, a, inner) {
    if (m & U) inner = '<u>' + inner + '</u>';
    if (m & I) inner = '<i>' + inner + '</i>';
    if (m & B) inner = '<b>' + inner + '</b>';
    if (m & H) return '<mark class="uhl uhl-' + (c | 0) + '">' + inner + '</mark>';
    return a ? '<mark class="hl">' + inner + '</mark>' : inner;
  }
  function autoArray(text, auto) {
    var a = new Uint8Array(text.length);
    if (Array.isArray(auto) && Number.isInteger(auto[0]) && Number.isInteger(auto[1])) {
      for (var i = Math.max(0, auto[0]); i < Math.min(text.length, auto[1]); i++) a[i] = 1;
    }
    return a;
  }
  /** Gabungkan unit bersebelahan yang bergaya sama, lalu bungkus. unit = {k: kunci gaya, m, c, a, h: html isi}. Unit k=null tidak digabung. */
  function emit(units) {
    var out = '', i = 0;
    while (i < units.length) {
      var u = units[i], j = i + 1, inner = u.h;
      if (u.k !== null) while (j < units.length && units[j].k === u.k) { inner += units[j].h; j++; }
      out += u.k === null ? u.h : wrap(u.m, u.c, u.a, inner); i = j;
    }
    return out;
  }
  /**
   * Teks + rentang → HTML aman. opts.auto = [mulai, akhir] untuk sorotan otomatis (<mark class="hl">); di huruf yang sudah berstabilo manual,
   * sorotan otomatis tidak digambar (manual menang), jadi tidak ada <mark> bersarang.
   */
  RT.html = function (text, spans, opts) {
    text = isStr(text) ? text : '';
    var p = paint(text, spans), au = autoArray(text, opts && opts.auto), units = [], i = 0;
    while (i < text.length) {
      var cp = text.codePointAt(i), len = cp > 0xffff ? 2 : 1, a = (au[i] && !(p.m[i] & H)) ? 1 : 0;
      units.push({ k: p.m[i] + '.' + p.c[i] + '.' + a, m: p.m[i], c: p.c[i], a: a, h: esc(text.substr(i, len)) });
      i += len;
    }
    return emit(units);
  };
  /**
   * Seperti RT.html untuk teks berfurigana. `markup` = keluaran FC.furigana.render(teks, bacaan): huruf biasa dan <ruby>dasar<rt>bacaan</rt></ruby>
   * saja. Format dipasang pada huruf dasar; ruby yang seluruh dasarnya bergaya sama dibungkus utuh (furigana ikut tersorot).
   * Bila markup tidak sesuai teks (tidak mungkin dari mesin furigana, tetapi dicek), jatuh ke RT.html tanpa furigana: tidak pernah menampilkan yang salah.
   */
  RT.htmlRuby = function (text, markup, spans, opts) {
    text = isStr(text) ? text : '';
    markup = isStr(markup) ? markup : '';
    var re = /<ruby>([^<>]*)<rt>([^<>]*)<\/rt><\/ruby>/g, items = [], last = 0, m, joined = '';
    while ((m = re.exec(markup))) {
      if (m.index > last) items.push({ lit: markup.slice(last, m.index) });
      items.push({ base: m[1], rt: m[2] }); last = re.lastIndex;
    }
    if (last < markup.length) items.push({ lit: markup.slice(last) });
    for (var q = 0; q < items.length; q++) {
      var it = items[q], t = it.lit !== undefined ? it.lit : it.base;
      if (/[<>&"]/.test(t) || (it.rt !== undefined && /[&"]/.test(it.rt))) return RT.html(text, spans, opts);
      joined += t;
    }
    if (joined !== text) return RT.html(text, spans, opts);

    var p = paint(text, spans), au = autoArray(text, opts && opts.auto), units = [], pos = 0;
    var key = function (i) { var a = (au[i] && !(p.m[i] & H)) ? 1 : 0; return { k: p.m[i] + '.' + p.c[i] + '.' + a, m: p.m[i], c: p.c[i], a: a }; };
    var chars = function (s, from) {                                    // huruf-huruf s (mulai di posisi `from` pada teks) → unit
      var us = [], i = 0;
      while (i < s.length) {
        var len = s.codePointAt(i) > 0xffff ? 2 : 1, k = key(from + i);
        us.push({ k: k.k, m: k.m, c: k.c, a: k.a, h: esc(s.substr(i, len)) }); i += len;
      }
      return us;
    };
    items.forEach(function (it) {
      if (it.lit !== undefined) { units = units.concat(chars(it.lit, pos)); pos += it.lit.length; return; }
      var us = chars(it.base, pos), uniform = us.every(function (x) { return x.k === us[0].k; });
      var rt = '<rt>' + esc(it.rt) + '</rt>';
      if (uniform && us.length) units.push({ k: us[0].k, m: us[0].m, c: us[0].c, a: us[0].a, h: '<ruby>' + us.map(function (x) { return x.h; }).join('') + rt + '</ruby>' });
      else units.push({ k: null, h: '<ruby>' + emit(us) + rt + '</ruby>' });
      pos += it.base.length;
    });
    return emit(units);
  };

  FC.richText = RT;
  if (typeof module !== 'undefined' && module.exports) module.exports = RT;
})(typeof window !== 'undefined' ? window : globalThis);
