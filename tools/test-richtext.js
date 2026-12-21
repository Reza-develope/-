#!/usr/bin/env node
'use strict';
/* =====================================================================
   tools/test-richtext.js — uji format teks kartu (js/core/richtext.js + penyimpanannya di userdecks.js/store.js + tampilannya di cardface.js):
   model rentang, operasi format, pembersihan teks yang menjaga posisi format (diuji terhadap pembersih asli), HTML aman (XSS), sorotan
   manual vs otomatis, furigana, kartu lama tanpa format, penyimpanan terpisah "uf:", muat ulang, cadangan/pulihkan, hapus/urungkan, data berbahaya.
   Penyunting di layar (contenteditable, seleksi, IME) dites di browser sungguhan: python3 tools/qa-richtext.py
   Pakai:  TZ=Asia/Jakarta node tools/test-richtext.js
   ===================================================================== */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
global.window = globalThis;

const LS = new Map();
global.localStorage = { getItem: k => (LS.has(k) ? LS.get(k) : null), setItem: (k, v) => LS.set(k, String(v)), removeItem: k => LS.delete(k), key: i => Array.from(LS.keys())[i], get length() { return LS.size; } };
global.document = { head: { appendChild() {} }, createElement() { return { remove() {} }; } };
const CORE = ['js/core/util.js', 'js/core/fsrs.js', 'js/core/scheduler.js', 'js/core/store.js', 'js/core/data.js', 'js/core/session.js', 'js/core/richtext.js', 'js/core/userdecks.js', 'js/core/furigana-data.js', 'js/core/furigana.js', 'js/ui/cardface.js'];
const clone = x => JSON.parse(JSON.stringify(x));
async function boot(state) {
  for (const k of Object.keys(require.cache)) if (k.startsWith(path.join(ROOT, 'js'))) delete require.cache[k];
  delete globalThis.FC; LS.clear();
  const warn = console.warn; console.warn = (m, ...r) => { if (!/\[store\] Penyimpanan browser/.test(String(m))) warn(m, ...r); };
  for (const f of CORE) require(path.join(ROOT, f));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/manifest.js'), 'utf8'));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/locks.js'), 'utf8'));
  await FC.store.ready; console.warn = warn;
  if (state) { state = clone(state); FC.store._kv = state.kv || {}; (state.cards || []).forEach(r => FC.store._cards.set(r.k, r)); (state.marks || []).forEach(m => FC.store._marks.set(m.cid, m)); }
  FC.data.init();
  return FC;
}
const takeState = () => clone({ kv: FC.store._kv, cards: Array.from(FC.store.allCards().values()), marks: FC.store.stars() });

let pass = 0, fail = 0; const bad = [];
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; bad.push(name + (info !== undefined ? ' → ' + info : '')); } };
const J = x => JSON.stringify(x);
const B = 1, I = 2, U = 4, H = 8;

(async () => {
  let fc = await boot();
  let { store, userDecks: UD, face: F, richText: RT } = fc;
  const refresh = () => ({ store, userDecks: UD, face: F, richText: RT } = FC);
  const SENT = '私は毎日日本語を勉強しています。';                 // 毎日 = [2,4)
  const at = SENT.indexOf('毎日');

  /* ============ 1. model: normalisasi ============ */
  ok('contoh kalimat: 毎日 ada di [2,4)', at === 2);
  ok('normalize: masukan bukan larik → []', J(RT.normalize('abc', null)) === '[]' && J(RT.normalize('abc', 'x')) === '[]' && J(RT.normalize('abc', {})) === '[]');
  ok('normalize: rentang rusak dilewati (bukan angka, pecahan, topeng 0, terbalik, di luar teks)', J(RT.normalize('abcdef', ['x', null, [1], [1.5, 3, 1, 0], ['1', 3, 1, 0], [2, 4, 0, 0], [4, 2, 1, 0], [9, 12, 1, 0], [-5, -1, 1, 0]])) === '[]');
  ok('normalize: dijepit ke teks, topeng dibatasi 4 bit, warna di luar daftar → 0', J(RT.normalize('abcdef', [[-3, 99, 255, 77]])) === J([[0, 6, 15, 0]]));
  ok('normalize: warna tanpa stabilo dibuang (0)', J(RT.normalize('abcdef', [[0, 3, B, 3]])) === J([[0, 3, B, 0]]));
  ok('normalize: tumpang tindih digabung (topeng OR, warna terakhir menang)', J(RT.normalize('abcdef', [[0, 4, B, 0], [2, 6, I | H, 2]])) === J([[0, 2, B, 0], [2, 4, B | I | H, 2], [4, 6, I | H, 2]]));
  ok('normalize: bersebelahan dan sama → satu rentang', J(RT.normalize('abcdef', [[0, 3, B, 0], [3, 6, B, 0]])) === J([[0, 6, B, 0]]));
  ok('normalize: pasangan surrogate tidak terpotong', J(RT.normalize('a😀b', [[2, 3, B, 0]])) === J([[1, 3, B, 0]]) && J(RT.normalize('a😀b', [[1, 2, B, 0]])) === J([[1, 3, B, 0]]));
  ok('normalize: teks kosong / bukan string → []', J(RT.normalize('', [[0, 1, B, 0]])) === '[]' && J(RT.normalize(null, [[0, 1, B, 0]])) === '[]' && J(RT.normalize(42, [[0, 1, B, 0]])) === '[]');
  const many = Array.from({ length: 500 }, (_, i) => [i * 2, i * 2 + 1, B, 0]);
  ok('normalize: jumlah rentang dibatasi', RT.normalize('x'.repeat(1000), many).length <= RT.MAX_RUNS);
  ok('normalize: teks terlalu panjang diabaikan', RT.normalize('x'.repeat(5000), [[0, 10, B, 0]]).length === 0);
  const fmtN = RT.normalizeFmt({ front: 'abc', backSub: '', example: 'xyz' }, { front: [[0, 1, B, 0]], backSub: [[0, 1, B, 0]], example: [[0, 9, I, 0]], back: [[0, 1, B, 0]], __proto__: { front: [[0, 1, B, 0]] }, evil: [[0, 1, B, 0]] });
  ok('normalizeFmt: kolom kosong/tak dikenal dibuang, sisanya dijepit', J(fmtN) === J({ front: [[0, 1, B, 0]], example: [[0, 3, I, 0]] }), J(fmtN));
  ok('normalizeFmt: tidak ada format → undefined', RT.normalizeFmt({ front: 'a' }, { front: [] }) === undefined && RT.normalizeFmt({ front: 'a' }, null) === undefined);

  /* ============ 2. operasi format ============ */
  let sp = RT.highlight(SENT, [], at, at + 2, 0);
  ok('contoh utama: stabilo 毎日 saja, bagian lain tak berubah', J(sp) === J([[2, 4, H, 0]]));
  ok('  HTML: hanya 毎日 yang dibungkus', RT.html(SENT, sp) === '私は<mark class="uhl uhl-0">毎日</mark>日本語を勉強しています。');
  ok('stabilo warna sama lagi → dihapus (toggle)', J(RT.highlight(SENT, sp, 2, 4, 0)) === '[]');
  ok('stabilo warna lain → diganti warnanya', J(RT.highlight(SENT, sp, 2, 4, 3)) === J([[2, 4, H, 3]]));
  ok('stabilo sebagian sudah berwarna → seluruh pilihan jadi berwarna', J(RT.highlight(SENT, sp, 2, 6, 0)) === J([[2, 6, H, 0]]));
  ok('stabilo bertumpuk: warna beda per bagian', J(RT.highlight(SENT, sp, 3, 6, 1)) === J([[2, 3, H, 0], [3, 6, H, 1]]));
  let b = RT.toggle(SENT, sp, 2, 4, B);
  ok('tebal pada teks yang sudah berstabilo: stabilo tetap, tebal bertambah', J(b) === J([[2, 4, H | B, 0]]));
  ok('tebal lagi → tebal dilepas, stabilo tetap', J(RT.toggle(SENT, b, 2, 4, B)) === J(sp));
  ok('tebal pada pilihan campuran (sebagian tebal) → semua jadi tebal', J(RT.toggle('abcdef', [[0, 2, B, 0]], 0, 4, B)) === J([[0, 4, B, 0]]));
  ok('miring dan garis bawah independen', J(RT.toggle('abc', RT.toggle('abc', [], 0, 3, I), 1, 2, U)) === J([[0, 1, I, 0], [1, 2, I | U, 0], [2, 3, I, 0]]));
  ok('toggle tanpa pilihan (caret) tidak mengubah apa pun', J(RT.toggle('abc', [[0, 1, B, 0]], 2, 2, B)) === J([[0, 1, B, 0]]) && J(RT.highlight('abc', [], 1, 1, 0)) === '[]');
  ok('toggle dengan flag tak sah (stabilo lewat toggle) tidak berefek', J(RT.toggle('abc', [], 0, 3, H)) === '[]' && J(RT.toggle('abc', [], 0, 3, 0)) === '[]');
  ok('highlight warna tak sah tidak berefek', J(RT.highlight('abc', [], 0, 3, 9)) === '[]' && J(RT.highlight('abc', [], 0, 3, -1)) === '[]' && J(RT.highlight('abc', [], 0, 3, 1.5)) === '[]');
  ok('hapus stabilo saja: tebal tetap', J(RT.unhighlight('abc', [[0, 3, B | H, 2]], 0, 3)) === J([[0, 3, B, 0]]));
  ok('hapus format: semuanya hilang di pilihan, di luar pilihan utuh', J(RT.clear('abcdef', [[0, 6, B | I | U | H, 1]], 2, 4)) === J([[0, 2, B | I | U | H, 1], [4, 6, B | I | U | H, 1]]));
  ok('hapus format pada seluruh teks → kosong', J(RT.clear('abc', [[0, 3, B | I, 0]], 0, 3)) === '[]');
  ok('pilihan terbalik (e < s) dan di luar batas diterima', J(RT.toggle('abcdef', [], 4, 1, B)) === J([[1, 4, B, 0]]) && J(RT.toggle('abc', [], -5, 99, B)) === J([[0, 3, B, 0]]));
  ok('operasi tidak mengubah masukan', (() => { const a = [[0, 3, B, 0]], s0 = J(a); RT.toggle('abc', a, 0, 3, I); RT.highlight('abc', a, 0, 3, 1); RT.clear('abc', a, 0, 3); return J(a) === s0; })());
  const stt = RT.stateOf('abcdef', [[0, 4, B | H, 2], [4, 6, I, 0]], 0, 4);
  ok('stateOf: flag hanya bila SEMUA huruf pilihan punya, warna seragam', stt.b && stt.h && !stt.i && !stt.u && stt.color === 2 && !stt.empty);
  ok('stateOf: pilihan campuran → flag mati', !RT.stateOf('abcdef', [[0, 4, B, 0]], 2, 6).b && RT.stateOf('abcdef', [[0, 2, H, 1], [2, 4, H, 2]], 0, 4).color === -1);
  ok('stateOf: pilihan kosong', RT.stateOf('abc', [[0, 3, B, 0]], 1, 1).empty);

  /* ---- splice (tempel) ---- */
  let r = RT.splice('abcdef', [[2, 4, B, 0]], 3, 3, 'XY');
  ok('splice di tengah rentang: sisipan mewarisi format', r.text === 'abcXYdef' && J(r.spans) === J([[2, 6, B, 0]]));
  r = RT.splice('abcdef', [[2, 4, B, 0]], 4, 4, 'XY');
  ok('splice di ujung rentang: sisipan tidak berformat (kanan tak berformat)', r.text === 'abcdXYef' && J(r.spans) === J([[2, 4, B, 0]]));
  r = RT.splice('abcdef', [[4, 6, B, 0]], 0, 2, '');
  ok('hapus bagian depan: format bergeser', r.text === 'cdef' && J(r.spans) === J([[2, 4, B, 0]]));
  r = RT.splice('abcdef', [[1, 5, B, 0]], 2, 4, 'Z');
  ok('ganti bagian tengah rentang', r.text === 'abZef' && J(r.spans) === J([[1, 4, B, 0]]));
  r = RT.splice('abcdef', [[0, 6, B | H, 1]], 0, 6, '');
  ok('hapus semuanya → tanpa format', r.text === '' && J(r.spans) === '[]');

  /* ============ 3. pembersihan teks menjaga posisi format (diuji terhadap pembersih ASLI) ============ */
  const clean = (s, m) => UD.clean(s, m);
  let cl = RT.cleaned('  ' + SENT + '  ', [[4, 6, H, 0]], 100, clean);          // 毎日 sekarang di [4,6) karena 2 spasi di depan
  ok('cleaned: spasi pangkal/ujung dipangkas, 毎日 tetap tersorot', cl.text === SENT && J(cl.spans) === J([[2, 4, H, 0]]) && cl.text === clean('  ' + SENT + '  ', 100));
  cl = RT.cleaned('a   b\t\tc', [[4, 5, B, 0]], 50, clean);                     // 'b' di indeks 4
  ok('cleaned: spasi ganda & tab dirapatkan, huruf berformat tetap yang sama', cl.text === 'a b c' && cl.text[cl.spans[0][0]] === 'b' && cl.spans[0][1] - cl.spans[0][0] === 1, J(cl));
  cl = RT.cleaned('か\u3099き', [[0, 2, B, 0]], 50, clean);                      // か + dakuten terurai → が
  ok('cleaned: NFC (が terurai → utuh) — format ikut ke huruf yang menyatu', cl.text === 'がき' && J(cl.spans) === J([[0, 1, B, 0]]), J(cl));
  cl = RT.cleaned('ab\u200bcd\u0000e', [[2, 5, I, 0]], 50, clean);               // 'cd' di indeks 3-4 (setelah ZWSP) → +e? [2,5) = ZWSP c d
  ok('cleaned: karakter tak terlihat dibuang, format tetap pada huruf yang sama', cl.text === 'abcde' && cl.text.slice(cl.spans[0][0], cl.spans[0][1]) === 'cd', J(cl));
  cl = RT.cleaned('abcdefghij', [[7, 10, B, 0]], 5, clean);
  ok('cleaned: terpotong batas panjang → format di luar batas hilang', cl.text === 'abcde' && cl.spans.length === 0);
  cl = RT.cleaned('abcdefghij', [[3, 10, B, 0]], 5, clean);
  ok('cleaned: format yang melewati batas dipotong di batas', cl.text === 'abcde' && J(cl.spans) === J([[3, 5, B, 0]]));
  cl = RT.cleaned('   ', [[0, 3, B, 0]], 50, clean);
  ok('cleaned: teks habis dipangkas → tanpa format', cl.text === '' && cl.spans.length === 0);
  cl = RT.cleaned('a😀b', [[1, 3, H, 1]], 50, clean);
  ok('cleaned: emoji (surrogate) tetap utuh', cl.text === 'a😀b' && J(cl.spans) === J([[1, 3, H, 1]]));

  // uji diferensial: pembersih referensi yang melacak indeks huruf demi huruf (tanpa NFC) vs RT.cleaned
  let seed = 12345; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  const ALPHA = ['a', 'b', 'c', ' ', ' ', '\t', '\n', '毎', '日', 'あ', '\u200b', '\u0001', '😀'];
  function refClean(text, max) {                                              // meniru urutan UD.clean: pecah baris → spasi, buang tak terlihat, rapatkan spasi, pangkas, batasi
    const out = []; let prevSpace = true;                                    // prevSpace = true di awal → spasi depan terbuang
    const cps = []; for (let i = 0; i < text.length;) { const cp = text.codePointAt(i), len = cp > 0xffff ? 2 : 1; cps.push([i, len]); i += len; }
    cps.forEach(([i, len]) => {
      const ch = text.substr(i, len); let c = ch;
      if (/[\t-\r\u2028\u2029]/.test(c)) c = ' ';
      if (/[\u0000-\u001f\u007f-\u009f\u200b\u202a-\u202e\u2066-\u2069\ufeff]/.test(c) && c !== ' ') return;
      if (c === ' ') { if (prevSpace) return; prevSpace = true; } else prevSpace = false;
      for (let k = 0; k < len; k++) out.push(i + k);
    });
    while (out.length && text[out[out.length - 1]] === ' ' || (out.length && /[\t-\r]/.test(text[out[out.length - 1]]))) out.pop();
    let res = out.map(i => (/[\t-\r\u2028\u2029]/.test(text[i]) ? ' ' : text[i])).join('');
    if (Array.from(res).length > max) { const keep = Array.from(res).slice(0, max); const n = keep.join('').length; res = keep.join('').trim(); out.length = Math.min(out.length, n); }
    return { text: res, src: out.slice(0, res.length) };
  }
  let diffOk = 0, diffBad = null;
  for (let t = 0; t < 400 && !diffBad; t++) {
    const len = 1 + rnd(24); let text = ''; for (let i = 0; i < len; i++) text += ALPHA[rnd(ALPHA.length)];
    const spans = []; for (let k = 0; k < 1 + rnd(3); k++) { const s = rnd(text.length), e = Math.min(text.length, s + 1 + rnd(6)); spans.push([s, e, [B, I, U, H, B | H][rnd(5)], rnd(5)]); }
    const max = rnd(3) ? 300 : 3 + rnd(10), got = RT.cleaned(text, spans, max, clean), ref = refClean(text, max);
    if (got.text !== clean(text, max)) { diffBad = ['teks beda dari UD.clean', text, max]; break; }
    if (ref.text === got.text) {
      const want = RT.normalize(text, spans), p = new Map(); want.forEach(([s, e, m, c]) => { for (let i = s; i < e; i++) p.set(i, m + ':' + c); });
      const exp = []; ref.src.forEach((si, i) => { exp[i] = p.get(si) || '0:0'; });
      const have = []; RT.segments(got.text, got.spans).forEach(g => { for (let i = 0; i < g.t.length; i++) have.push(g.m + ':' + g.c); });
      // batasi: bagian yang sama persis kecuali huruf di batas pemangkasan (spasi yang digabung boleh mewarisi format tetangganya)
      let same = true; for (let i = 0; i < exp.length; i++) if (text[ref.src[i]] !== ' ' && exp[i] !== have[i]) same = false;
      if (!same) { diffBad = ['format tidak mengikuti huruf yang sama', J(text), J(spans), J(got), J(exp)]; break; }
    }
    diffOk++;
  }
  ok('cleaned: 400 acak — teks sama dengan UD.clean dan format menempel pada huruf yang sama', !diffBad && diffOk === 400, J(diffBad));

  /* ============ 4. HTML aman ============ */
  const ATK = '<img src=x onerror=alert(1)>"\'&<script>alert(1)</script>';
  const evHtml = RT.html(ATK, [[0, ATK.length, B | I | U | H, 1]]);
  ok('html: teks berbahaya selalu di-escape (tak ada tag selain b/i/u/mark kita)', !/<(img|script)/i.test(evHtml) && evHtml.indexOf('&lt;img') > 0 && /^<mark class="uhl uhl-1"><b><i><u>/.test(evHtml), evHtml);
  const tags = s => (s.match(/<[^>]*>/g) || []);
  ok('html: hanya tag dari daftar putih', tags(evHtml).every(t => /^<\/?(b|i|u|mark)>$|^<mark class="uhl uhl-[0-4]">$|^<mark class="hl">$/.test(t)), J(tags(evHtml)));
  const evil2 = RT.html('abc', [[0, 3, H, '"><script>x</script>'], [0, 3, 'x', 1], { 0: 1 }, [0, 3, H, 1, '"onmouseover=1']]);
  ok('html: warna/tipe aneh tidak bisa menyuntik atribut', !/script|onmouse/.test(evil2) && tags(evil2).every(t => /^<\/?mark( class="uhl uhl-[0-4]")?>$|^<\/?(b|i|u)>$/.test(t)), evil2);
  ok('html: kelas warna selalu angka bulat 0..4', /uhl-(\d)/.test(RT.html('abc', [[0, 3, H, 4]])) && !/uhl-(5|-)/.test(RT.html('abc', [[0, 3, H, 5]])));
  ok('html: tanpa format = teks ter-escape biasa', RT.html('a<b>&"\'', []) === 'a&lt;b&gt;&amp;&quot;&#39;');
  ok('html: teks bukan string → kosong, tidak error', RT.html(null, [[0, 1, B, 0]]) === '' && RT.html(undefined, null) === '');

  /* ---- sorotan manual vs otomatis ---- */
  ok('auto saja: <mark class="hl"> pada kata yang dipelajari', RT.html(SENT, [[0, 1, B, 0]], { auto: [2, 4] }) === '<b>私</b>は<mark class="hl">毎日</mark>日本語を勉強しています。');
  ok('manual menimpa otomatis di huruf yang sama (tidak bersarang)', RT.html(SENT, [[2, 4, H, 0]], { auto: [2, 4] }) === '私は<mark class="uhl uhl-0">毎日</mark>日本語を勉強しています。');
  const part = RT.html(SENT, [[3, 5, H, 2]], { auto: [2, 4] });
  ok('tumpang tindih sebagian: otomatis hanya di bagian tanpa stabilo manual', part === '私は<mark class="hl">毎</mark><mark class="uhl uhl-2">日日</mark>本語を勉強しています。', part);
  ok('tidak pernah ada <mark> di dalam <mark>', (() => { for (let t = 0; t < 300; t++) { const s = rnd(14), e = s + 1 + rnd(6), a0 = rnd(14), h = RT.html(SENT, [[s, e, [B, H, H | B][rnd(3)], rnd(5)]], { auto: [a0, a0 + 1 + rnd(5)] }); let d = 0; const re = /<(\/?)mark/g; let m; while ((m = re.exec(h))) { d += m[1] ? -1 : 1; if (d > 1) return false; } } return true; })());
  ok('tebal di dalam kata yang disorot otomatis: <b> di dalam <mark class="hl">, tidak ada mark bersarang', RT.html(SENT, [[2, 3, B, 0]], { auto: [2, 4] }) === '私は<mark class="hl"><b>毎</b></mark><mark class="hl">日</mark>日本語を勉強しています。');

  /* ---- furigana ---- */
  const FM = '<ruby>毎<rt>まい</rt></ruby><ruby>日<rt>にち</rt></ruby><ruby>勉強<rt>べんきょう</rt></ruby>';
  ok('ruby: seluruh dasar bergaya sama → ruby dibungkus utuh (furigana ikut tersorot)', RT.htmlRuby('毎日勉強', FM, [[0, 2, H, 1]]) === '<mark class="uhl uhl-1"><ruby>毎<rt>まい</rt></ruby><ruby>日<rt>にち</rt></ruby></mark><ruby>勉強<rt>べんきょう</rt></ruby>');
  ok('ruby: format hanya sebagian dasar → dipasang di dalam dasar', RT.htmlRuby('毎日勉強', FM, [[2, 3, B, 0]]) === '<ruby>毎<rt>まい</rt></ruby><ruby>日<rt>にち</rt></ruby><ruby><b>勉</b>強<rt>べんきょう</rt></ruby>');
  ok('ruby: huruf biasa di antara ruby ikut berformat', RT.htmlRuby('食べる', '<ruby>食<rt>た</rt></ruby>べる', [[1, 3, U, 0]]) === '<ruby>食<rt>た</rt></ruby><u>べる</u>');
  ok('ruby: sorotan otomatis pada ruby', RT.htmlRuby('毎日', '<ruby>毎<rt>まい</rt></ruby><ruby>日<rt>にち</rt></ruby>', [], { auto: [0, 2] }) === '<mark class="hl"><ruby>毎<rt>まい</rt></ruby><ruby>日<rt>にち</rt></ruby></mark>');
  ok('ruby: markup tidak cocok dengan teks → jatuh ke teks aman tanpa furigana', RT.htmlRuby('犬', '<ruby>猫<rt>ねこ</rt></ruby>', [[0, 1, B, 0]]) === '<b>犬</b>');
  ok('ruby: markup berisi tag asing ditolak', RT.htmlRuby('a', '<img src=x>a', [[0, 1, B, 0]]) === '<b>a</b>' && RT.htmlRuby('<b>', '<b>', [[0, 1, B, 0]]) === '<b>&lt;</b>b&gt;');
  ok('ruby: tanpa ruby di markup (kana saja) berfungsi', RT.htmlRuby('たべる', 'たべる', [[0, 1, H, 0]]) === '<mark class="uhl uhl-0">た</mark>べる');

  /* ============ 5. tampilan kartu (cardface) ============ */
  const card = (o) => Object.assign({ front: '毎日', back: 'まいにち', backSub: 'setiap hari' }, o);
  store.set('showExample', true); store.set('furigana', false);
  ok('kartu lama (tanpa fmt): F.japanese identik dengan jalur lama', F.japanese(card()).html === '毎日' && !F.japanese(card()).ruby);
  ok('kartu lama: F.parts tak berubah', J(F.parts(card({ example: '私は毎日<ruby>勉強<rt>べんきょう</rt></ruby>します。' }), 'f')) === J({ badges: '', example: '<div class="example"><div class="example-label">Contoh penggunaan</div><div class="example-jp jp">私は<mark class="hl">毎日</mark><ruby>勉強<rt>べんきょう</rt></ruby>します。</div></div>', spoken: 'まいにち', q: { html: '毎日', jp: true, ruby: false, size: 's1' }, a: { html: 'まいにち', jp: true, ruby: false, size: 's2' }, aSub: { html: 'setiap hari', jp: false } }));
  const cf = card({ example: SENT, exampleMeaning: 'Saya belajar bahasa Jepang setiap hari.', fmt: { backSub: [[0, 8, B, 0]], example: [[2, 4, H, 0]], exampleMeaning: [[27, 38, I, 0]], front: [[0, 1, U, 0]] } });
  const pf = F.parts(cf, 'f'), pr = F.parts(cf, 'r');
  ok('kartu berformat: depan (arah f) berformat', pf.q.html === '<u>毎</u>日', pf.q.html);
  ok('kartu berformat: arti di sisi jawaban berformat (arah f)', pf.aSub.html === '<b>setiap h</b>ari', pf.aSub.html);
  ok('kartu berformat: arah r — arti sebagai soal, depan sebagai jawaban', pr.q.html === '<b>setiap h</b>ari' && pr.a.html === '<u>毎</u>日', J([pr.q.html, pr.a.html]));
  ok('kartu berformat: contoh — stabilo manual pada kata yang dipelajari menggantikan sorotan otomatis tanpa bersarang', pf.example.indexOf('<mark class="uhl uhl-0">毎日</mark>') > 0 && pf.example.indexOf('class="hl"') < 0, pf.example);
  ok('kartu berformat: arti contoh berformat', pf.example.indexOf('<div class="example-id">Saya belajar bahasa Jepang <i>setiap hari</i>.') > 0, pf.example);
  const cg = card({ example: SENT, fmt: { example: [[0, 1, B, 0]] } });
  ok('contoh berformat TANPA stabilo manual: sorotan otomatis tetap muncul pada kata yang dipelajari', F.parts(cg, 'f').example.indexOf('<b>私</b>は<mark class="hl">毎日</mark>日本語') > 0, F.parts(cg, 'f').example);
  ok('sorotan otomatis tidak muncul bila kata tidak ada di contoh', F.parts(card({ example: 'これはペンです。', fmt: { example: [[0, 1, B, 0]] } }), 'f').example.indexOf('class="hl"') < 0);
  store.set('furigana', true);
  const cr = card({ fmt: { front: [[0, 2, H, 1]] } });
  const pj = F.japanese(cr);
  ok('furigana menyala + format: ruby tetap ada dan ikut tersorot', /^<mark class="uhl uhl-1">(<ruby>.*<\/ruby>)+<\/mark>$/.test(pj.html) && pj.ruby, pj.html);
  store.set('furigana', false);
  ok('fmt tidak sah di kartu (bentuk salah) diabaikan, tampil biasa', F.japanese(card({ fmt: { front: 'abc' } })).html === '毎日' && F.parts(card({ fmt: { backSub: [[5, 2, B, 0]] } }), 'f').aSub.html === 'setiap hari');
  ok('fmt di kartu dengan teks berbahaya tetap ter-escape', F.parts(card({ backSub: '<img src=x onerror=alert(1)>', fmt: { backSub: [[0, 4, B, 0]] } }), 'f').aSub.html === '<b>&lt;img</b> src=x onerror=alert(1)&gt;');
  ok('F.richHtml kosong untuk kolom kosong', F.richHtml(card({ backSub: '' }), 'backSub') === '');

  /* ============ 6. penyimpanan & siklus hidup ============ */
  fc = await boot(); refresh();
  const dk = UD.create({ title: 'Format' });
  const raw = { front: '  ' + SENT + ' ', back: '', backSub: 'Saya belajar bahasa Jepang setiap hari', fmt: { front: [[4, 6, H, 0]], backSub: [[0, 4, B, 0], [6, 10, I, 0]] } };
  let add = UD.addCard(dk.id, raw), cid = add.card && add.card._id;
  ok('addCard dengan format: ok, teks bersih, posisi format digeser mengikuti pembersihan', add.ok && add.card.front === SENT && J(add.card.fmt.front) === J([[2, 4, H, 0]]) && J(add.card.fmt.backSub) === J([[0, 4, B, 0], [6, 10, I, 0]]), J(add.card.fmt));
  ok('teks kolom tetap teks biasa (tanpa HTML/penanda)', add.card.front === SENT && !/[<>]/.test(add.card.front + add.card.backSub));
  const uf = store.getKv('uf:' + dk.id);
  ok('format disimpan di kunci terpisah "uf:" berbentuk {v:1,id,cards}', uf && uf.v === 1 && uf.id === dk.id && J(Object.keys(uf.cards)) === J([cid]) && J(uf.cards[cid].front) === J([[2, 4, H, 0]]), J(uf));
  const ud = store.getKv('ud:' + dk.id);
  ok('rekaman "ud:" TIDAK berubah bentuk (tanpa fmt) → versi aplikasi lama tidak rusak', ud.cards.length === 1 && !('fmt' in ud.cards[0]) && J(Object.keys(ud.cards[0])) === J(['id', 'front', 'back', 'backSub']), J(ud.cards[0]));
  ok('kunci uf berada dalam UD.KEYS (cadangan/hapus progres memperlakukannya sama dengan ud/ux)', UD.KEYS.indexOf('uf:') >= 0 && UD.FKEY === 'uf:');
  ok('UD.formatCount', UD.formatCount(dk.id) === 1);

  // muat ulang aplikasi (IndexedDB bertahan): kartu berformat kembali, formatnya sama
  const snap = takeState();
  fc = await boot(snap); refresh(); UD.load();
  ok('muat ulang: format kartu kembali persis', J(UD.cards(dk.id)[0].fmt) === J({ front: [[2, 4, H, 0]], backSub: [[0, 4, B, 0], [6, 10, I, 0]] }) && UD.cards(dk.id)[0].front === SENT);
  ok('muat ulang: tampil di kartu belajar (arah f dan r)', F.parts(UD.cards(dk.id)[0], 'f').q.html === '私は<mark class="uhl uhl-0">毎日</mark>日本語を勉強しています。' && F.parts(UD.cards(dk.id)[0], 'r').q.html.startsWith('<b>Saya</b>'));

  // ubah kartu
  let up = UD.updateCard(dk.id, cid, { front: SENT, back: '', backSub: 'Saya belajar bahasa Jepang setiap hari', fmt: { front: [[2, 4, H, 3]] } });
  ok('updateCard: format diganti seluruhnya (warna baru, backSub tanpa format)', up.ok && J(UD.cards(dk.id)[0].fmt) === J({ front: [[2, 4, H, 3]] }) && J(store.getKv('uf:' + dk.id).cards[cid]) === J({ front: [[2, 4, H, 3]] }));
  up = UD.updateCard(dk.id, cid, { front: SENT, back: '', backSub: 'Saya belajar bahasa Jepang setiap hari' });
  ok('updateCard tanpa fmt (mis. pemanggil lama): format dibuang, bukan salah tempat', up.ok && UD.cards(dk.id)[0].fmt === undefined && store.getKv('uf:' + dk.id) === undefined);
  ok('  uf dihapus bila tidak ada kartu berformat', !store.kvKeys('uf:').length);
  up = UD.updateCard(dk.id, cid, { front: SENT, back: '', backSub: 'Saya', fmt: { front: [[0, 1, B, 0]], backSub: [[0, 99, U, 0]] } });
  ok('updateCard: rentang melewati teks dijepit', up.ok && J(UD.cards(dk.id)[0].fmt) === J({ front: [[0, 1, B, 0]], backSub: [[0, 4, U, 0]] }));
  up = UD.updateCard(dk.id, cid, { front: SENT, backSub: 'Saya', example: '', exampleMeaning: 'arti contoh tanpa contoh', fmt: { exampleMeaning: [[0, 4, B, 0]], example: [[0, 1, B, 0]], front: [[0, 1, B, 0]] } });
  ok('updateCard: format kolom yang kosong/terbuang (contoh kosong → arti contoh ikut terbuang) tidak disimpan', up.ok && J(UD.cards(dk.id)[0].fmt) === J({ front: [[0, 1, B, 0]] }), J(UD.cards(dk.id)[0].fmt));

  // duplikat: teks sama, format beda → bukan kembar; persis sama → kembar
  fc = await boot(); refresh();
  const d2 = UD.create({ title: 'Dup' });
  const a1 = UD.addCard(d2.id, { front: '犬', back: 'いぬ', backSub: 'anjing' }), a2 = UD.addCard(d2.id, { front: '犬', back: 'いぬ', backSub: 'anjing', fmt: { backSub: [[0, 3, B, 0]] } });
  const a3 = UD.addCard(d2.id, { front: '犬', back: 'いぬ', backSub: 'anjing', fmt: { backSub: [[0, 3, B, 0]] } }), a4 = UD.addCard(d2.id, { front: '犬', back: 'いぬ', backSub: 'anjing' });
  ok('duplikat: teks sama tapi format beda diterima; persis sama (teks + format) ditolak', a1.ok && a2.ok && !a3.ok && a3.duplicate && !a4.ok && a4.duplicate);
  ok('impor teks (parseText/addCards) tidak membuat format dan kartu lama berjalan seperti biasa', (() => { const res = UD.addCards(d2.id, UD.parseText('猫 | ねこ | kucing').cards); return res.added === 1 && UD.cards(d2.id).slice(-1)[0].fmt === undefined; })());

  // hapus kartu + urungkan
  const rc = UD.removeCard(d2.id, a2.card._id);
  ok('removeCard: format kartu itu hilang dari uf', rc.ok && !store.getKv('uf:' + d2.id));
  rc.undo();
  ok('urungkan hapus kartu: format kembali di kartu dan di uf', UD.cards(d2.id).find(c => c._id === a2.card._id).fmt.backSub[0][2] === B && !!store.getKv('uf:' + d2.id).cards[a2.card._id]);

  // hapus deck + urungkan
  const del = await UD.remove(d2.id);
  ok('hapus deck: uf ikut terhapus', del.ok && store.getKv('uf:' + d2.id) === undefined && store.getKv('ud:' + d2.id) === undefined);
  await del.undo();
  ok('urungkan hapus deck: format kembali', UD.cards(d2.id).find(c => c._id === a2.card._id).fmt.backSub[0][1] === 3 && !!store.getKv('uf:' + d2.id));

  // kartu bintang menyimpan salinan berformat
  const star = UD.cards(d2.id).find(c => c._id === a2.card._id);
  store.setStar(star._id, star, d2.id, true);
  ok('bintang: salinan di Kartu Susah membawa format', store.stars()[0].c.fmt && store.stars()[0].c.fmt.backSub[0][2] === B);
  UD.updateCard(d2.id, star._id, { front: '犬', back: 'いぬ', backSub: 'anjing', fmt: { backSub: [[0, 2, I, 0]] } });
  ok('bintang: salinan ikut diperbarui saat kartu diubah', store.stars()[0].c.fmt.backSub[0][2] === I);

  /* ============ 7. cadangan, pulihkan, hapus progres ============ */
  fc = await boot(); refresh();
  const dkB = UD.create({ title: 'Cadangan' }); const cB = UD.addCard(dkB.id, { front: SENT, back: '', backSub: 'arti', fmt: { front: [[2, 4, H, 0]] } }).card;
  const backup = await store.exportJSON();
  ok('ekspor: kunci uf ada di kv, format cadangan tidak berubah', !!backup.kv['uf:' + dkB.id] && backup.format === 'akatsuki-fc-backup' && backup.version === 2);
  const rawB = JSON.parse(JSON.stringify(backup));
  fc = await boot(); refresh();
  await store.importJSON(rawB, 'replace'); UD.load();
  ok('pulihkan (ganti) di perangkat baru: format kembali', J(UD.cards(dkB.id)[0].fmt) === J({ front: [[2, 4, H, 0]] }));
  await store.importJSON(rawB, 'merge'); UD.load();
  ok('pulihkan (gabung) dua kali: tidak merusak', UD.cards(dkB.id).length === 1 && J(UD.cards(dkB.id)[0].fmt) === J({ front: [[2, 4, H, 0]] }));
  const oldB = JSON.parse(JSON.stringify(rawB)); delete oldB.kv['uf:' + dkB.id]; oldB.kv['ud:' + dkB.id].updated += 10;
  await store.importJSON(oldB, 'replace'); UD.load();
  ok('cadangan lama (tanpa uf) menimpa deck yang sama: kartu utuh, format dibuang, tanpa error', UD.cards(dkB.id).length === 1 && UD.cards(dkB.id)[0].fmt === undefined && store.getKv('uf:' + dkB.id) === undefined);
  fc = await boot(); refresh(); await store.importJSON(rawB, 'replace'); UD.load();
  await store.reset(false, UD.KEYS); UD.load();
  ok('hapus semua progres: deck dan formatnya tetap ada', UD.cards(dkB.id)[0].front === SENT && !!UD.cards(dkB.id)[0].fmt && !!store.getKv('uf:' + dkB.id));

  /* ============ 8. data rusak / berbahaya ============ */
  const LID = 'u_abcd1234', KID = LID + '.1';
  const base = (ufv) => ({ kv: { ['ud:' + LID]: { v: 1, id: LID, title: 'X', seq: 3, cards: [{ id: KID, front: SENT, back: '', backSub: 'arti <b>x</b>' }, { id: LID + '.2', front: '犬', back: 'いぬ', backSub: 'anjing' }] }, ['uf:' + LID]: ufv } });
  fc = await boot(base(undefined)); refresh();
  ok('kartu lama tanpa uf: dimuat normal tanpa format', J(UD.load()) === J({ decks: 1, skipped: 0 }) && UD.cards(LID).every(c => c.fmt === undefined));
  const evilUf = { v: 1, id: LID, cards: {
    [KID]: { front: [[2, 4, H, 0], [0, 1, B, '"><img src=x onerror=alert(1)>'], 'x', null, [1e9, 2e9, B, 0]], backSub: [[0, 9999, 255, 99]], example: [[0, 3, B, 0]], back: [[0, 1, B, 0]], __proto__: { front: [[0, 5, B, 0]] }, '<script>': [[0, 1, B, 0]] },
    [LID + '.99']: { front: [[0, 1, B, 0]] }, [LID + '.2']: 'bukan objek', '__proto__': { front: [[0, 1, B, 0]] }, constructor: { front: [[0, 1, B, 0]] }
  } };
  fc = await boot(base(evilUf)); refresh();
  ok('uf berbahaya: deck tetap termuat', J(UD.load()) === J({ decks: 1, skipped: 0 }) && UD.cards(LID).length === 2);
  const c1 = UD.cards(LID)[0], c2 = UD.cards(LID)[1];
  ok('uf berbahaya: hanya rentang sah pada kolom yang dikenal dan berteks', J(c1.fmt) === J({ front: [[2, 4, H, 0]], backSub: [[0, c1.backSub.length, 15, 0]] }), J(c1.fmt));
  ok('uf berbahaya: kartu yatim/bukan objek/__proto__ diabaikan', c2.fmt === undefined && ({}).front === undefined);
  const html = F.parts(c1, 'f'), htmlR = F.parts(c1, 'r');
  ok('uf berbahaya: HTML yang tampil tetap hanya tag daftar putih', [html.q.html, html.aSub.html, htmlR.q.html].every(x => tags(x).every(t => /^<\/?(b|i|u)>$|^<\/?mark( class="uhl uhl-[0-4]")?>$/.test(t))) && html.aSub.html.indexOf('&lt;b&gt;x&lt;/b&gt;') > 0, html.aSub.html);
  fc = await boot(base('rusak')); refresh();
  ok('uf bukan objek: deck tetap termuat tanpa format', J(UD.load()) === J({ decks: 1, skipped: 0 }) && UD.cards(LID).every(c => c.fmt === undefined));
  fc = await boot(base({ v: 1, id: LID, cards: 'x' })); refresh();
  ok('uf.cards bukan objek: aman', UD.load().decks === 1 && UD.cards(LID).every(c => c.fmt === undefined));
  fc = await boot({ kv: { ['ud:' + LID]: { v: 1, id: LID, title: 'X', cards: [{ id: KID, front: SENT, backSub: 'a', fmt: { front: [[2, 4, H, 1]] } }] } } }); refresh(); UD.load();
  ok('kunci fmt di dalam rekaman ud: pun divalidasi (tidak dipercaya)', J(UD.cards(LID)[0].fmt) === J({ front: [[2, 4, H, 1]] }));
  fc = await boot({ kv: { ['ud:' + LID]: { v: 1, id: LID, title: 'X', cards: [{ id: KID, front: SENT, backSub: 'a', fmt: { front: [[0, 1, B, '<script>']], backSub: 7, example: [[0, 1, B, 0]] } }] } } }); refresh(); UD.load();
  ok('fmt jelek di dalam ud (warna bukan angka, tipe salah): dibuang seluruhnya', UD.cards(LID)[0].fmt === undefined);
  // bintang dari cadangan dengan fmt jelek
  const badStar = { cid: 'zzz', c: { front: '犬', back: 'いぬ', backSub: 'anjing', fmt: { backSub: [[0, 2, B, 'x'], [0, 2, 'y', 1]], front: '<img>' } }, sh: null, ts: 1 };
  const ps = F.parts(badStar.c, 'f');
  ok('kartu bintang dengan fmt jelek: tampil biasa, aman', ps.aSub.html === 'anjing' && ps.q.html === '犬');

  /* ============ 9. kompatibilitas: kartu bawaan & tampilan lama tidak berubah ============ */
  fc = await boot(); refresh(); store.set('showExample', true);
  const shard = {}; global.FC.defineShard = (id, obj) => { Object.assign(shard, obj); };
  let nCards = 0, diffs = 0;
  for (const f of ['Irodori_A2_1', 'Irodori_A3_12', 'N3_kotoba', 'kanji_n5_100', 'tematik']) {
    const file = path.join(ROOT, 'data/decks', f + '.js'); if (!fs.existsSync(file)) continue;
    Object.keys(shard).forEach(k => delete shard[k]); vm.runInThisContext(fs.readFileSync(file, 'utf8'));
    Object.values(shard).forEach(list => list.forEach(c => {
      nCards++;
      [true, false].forEach(fu => { store.set('furigana', fu); ['f', 'r'].forEach(d => { const p = F.parts(c, d); if (/uhl/.test(J(p)) || p.q.html === undefined) diffs++; }); });
    }));
  }
  ok('kartu bawaan (' + nCards + ' kartu × 2 arah × furigana): tidak ada markup format yang bocor', nCards > 100 && diffs === 0);

  console.log('Format teks: ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { bad.forEach(b => console.log('  ✗ ' + b)); process.exit(1); }
  console.log('LULUS — format teks berjalan sesuai rancangan.');
})().catch(e => { console.error(e); process.exit(1); });
