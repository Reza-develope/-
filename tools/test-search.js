#!/usr/bin/env node
'use strict';
/* =====================================================================
   tools/test-search.js — uji perbaikan pencarian (v50): pencocok kata kunci (U.matcher), pencarian deck (D.searchDecks),
   Buku Bunpou (B.search) dan kotoba (CS.kotoba.search): "bab 7" tidak menyeret Bab 17 / Part 7 bab lain, satu huruf Latin dilewati,
   "a2" tidak menyeret "a2.2", kata pendek tidak nyangkut di tengah kata, kata panjang tetap boleh (keluar → mengeluarkan).
   Pakai:  TZ=Asia/Jakarta node tools/test-search.js
   ===================================================================== */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
global.window = globalThis;
const LS = new Map();
global.localStorage = { getItem: k => (LS.has(k) ? LS.get(k) : null), setItem: (k, v) => LS.set(k, String(v)), removeItem: k => LS.delete(k), key: i => Array.from(LS.keys())[i], get length() { return LS.size; } };
global.document = { head: { appendChild() {} }, createElement() { return { remove() {} }; } };
let pass = 0, fail = 0; const bad = [];
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; bad.push(name + (info !== undefined ? ' → ' + info : '')); } };

(async () => {
  const warn = console.warn; console.warn = () => {};
  for (const f of ['util', 'fsrs', 'scheduler', 'store', 'data', 'session', 'userdecks', 'cardsearch', 'buku']) require(path.join(ROOT, 'js/core/' + f + '.js'));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/manifest.js'), 'utf8'));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/locks.js'), 'utf8'));
  await FC.store.ready; console.warn = warn;
  FC.data.init();
  for (const f of fs.readdirSync(path.join(ROOT, 'data/decks'))) vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/decks', f), 'utf8'));
  const U = FC.util, D = FC.data, KS = FC.cardSearch.kotoba, B = FC.buku, M = (q, hay) => { const m = U.matcher(q); return !!m && m(U.norm(hay)); };

  /* ---- pencocok ---- */
  ok('kosong / spasi → null', U.matcher('') === null && U.matcher('   ') === null);
  ok('satu huruf Latin dilewati', U.matcher('a') === null && U.matcher('Ｘ') === null);
  ok('satu angka tetap dipakai', U.matcher('7') !== null);
  ok('satu kanji tetap dipakai', M('山', 'やま 山 gunung'));
  ok('"bab 7" cocok Bab 7 dan Bab 7–12', M('bab 7', 'Irodori A1 Bab 7') && M('bab 7', 'Bab 7–12'));
  ok('"bab 7" TIDAK cocok Bab 17 / Part 7 milik bab lain', !M('bab 7', 'bab 17') && !M('bab 7', 'part 7 irodori a3 16 7 bab 16'));
  ok('angka berawalan nol tetap cocok ("bab 7" ↔ "bab 07"), "bab 1" tidak menyeret "bab 10"', M('bab 7', 'irodori a2 bab 07') && M('bab 1', 'bab 01') && !M('bab 1', 'irodori a2 bab 10'));
  ok('"bab7" (tanpa spasi) = "bab 7"', M('bab7', 'bab 7') && !M('bab7', 'bab 17'));
  ok('angka utuh: "7" tidak cocok 17 / 7.5', M('7', 'part 7') && !M('7', 'bab 17') && !M('7', 'versi 7.5'));
  ok('"a2" tidak menyeret "a2.2", "a2.2" cocok A2.2', M('a2', 'irodori a2 bab 1') && !M('a2', 'irodori a2.2 bab 1') && M('a2.2', 'irodori a2.2 bab 1'));
  ok('kata pendek hanya di awal kata ("ni" ≠ "ini")', M('ni', 'nikko') && M('ni', 'jeruk nipis') && !M('ni', 'ini') && !M('ni', 'sini'));
  ok('kata ≥4 huruf boleh di tengah (kolah → sekolah)', M('kolah', 'sekolah') && M('keluar', 'keluarga'));
  ok('semua kata harus cocok', M('irodori bab 7', 'irodori a1 bab 7') && !M('irodori bab 7', 'kanji bab 7 part'));
  ok('kana/kanji cocok di mana saja', M('出る', '火が出る') && M('でる', 'ゆでる'));
  ok('karakter khusus regex aman', (() => { try { return !M('(a+', 'abc') && !M('a.2', 'a12'); } catch (e) { return false; } })());

  /* ---- deck ---- */
  const ids = q => D.searchDecks(q).map(d => d.id);
  ok('searchDecks("a") kosong (bukan 300 deck)', ids('a').length === 0);
  const b7 = D.searchDecks('bab 7');
  ok('searchDecks("bab 7"): ada hasil', b7.length > 0, b7.length);
  ok('searchDecks("bab 7"): tidak ada Bab 17 / Part 7 bab lain', b7.every(d => !/_17(_|$)/.test(d.id) && !/_16_7$/.test(d.id)), b7.map(d => d.id).filter(i => /_17(_|$)|_16_7$/.test(i)).join(','));
  ok('searchDecks("bab 7"): Bab 7 tiap level ikut', ['Irodori_A1_7', 'Irodori_A2_7', 'Irodori_A3_7'].every(i => ids('bab 7').includes(i)));
  ok('searchDecks("irodori a2 bab 1") tidak menyeret A2.2 / Bab 10–18', (() => { const r = ids('irodori a2 bab 1'); return r.includes('Irodori_A2_1') && !r.includes('Irodori_A3_1') && !r.includes('Irodori_A2_10') && !r.includes('Irodori_A2_10_1'); })());
  ok('searchDecks("n5") tetap menemukan deck kanji N5', ids('n5').includes('kanji_n5_100'));

  /* ---- Buku Bunpou ---- */
  const babs = [7, 17].map(n => ({ n, pola: [{ name: 'ので', arti: 'karena', inti: 'alasan', kw: '' }, { name: 'ば', arti: 'jika', inti: 'syarat', kw: '' }] }));
  ok('B.search("bab 7") hanya bab 7', B.search(babs, 'bab 7').every(r => r.bab.n === 7) && B.search(babs, 'bab 7').length === 2);
  ok('B.search("a") kosong; kata biasa tetap jalan', B.search(babs, 'a').length === 0 && B.search(babs, 'karena').length === 2 && B.search(babs, 'ので').length === 2);

  /* ---- kotoba ---- */
  const items = KS.items(), got = q => KS.search(items, q);
  ok('kotoba: data termuat', items.length > 3000, items.length);
  ok('kotoba "keluar": 出る ada di atas', got('keluar').slice(0, 5).some(it => /出/.test(it.c.front)));
  ok('kotoba "keluar": kata kata berimbuhan (mengeluarkan) tetap ketemu lewat "keluar"', got('keluar').some(it => /mengeluarkan/i.test(it.c.backSub)));
  const ni = got('ni');
  ok('kotoba "ni": tidak ada hasil yang hanya cocok di tengah kata (ini, sini)', ni.every(it => /(^|[^a-z0-9])ni/i.test(it.c.backSub) || it.c.front.includes('ni') || it.c.back.includes('ni')), ni.filter(it => !/(^|[^a-z0-9])ni/i.test(it.c.backSub)).slice(0, 3).map(it => it.c.front + '|' + it.c.backSub).join(' ; '));
  ok('kotoba "ni": jauh lebih sedikit dari sebelumnya (144)', ni.length < 60, ni.length);
  ok('kotoba satu huruf Latin → kosong', got('a').length === 0);
  ok('kotoba "出る" & "でる" tetap ketemu', got('出る').length >= 3 && got('でる').length >= 3);

  console.log('Pencarian: ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { bad.forEach(b => console.log('  ✗ ' + b)); process.exit(1); }
  console.log('LULUS — pencarian deck, Buku Bunpou, dan kotoba berjalan sesuai rancangan.');
})().catch(e => { console.error(e); process.exit(1); });
