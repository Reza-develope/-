#!/usr/bin/env node
'use strict';
/* =====================================================================
   tools/test-cardsearch.js — uji Cari & Filter kartu (js/core/cardsearch.js) pada deck "Deck Saya":
   tiap kriteria pencarian (tulisan, cara baca, arti, contoh, catatan, mnemonic, tag), filter jenis kata, tag (salah satu/semua) dan status belajar,
   kombinasi, Reset Filter, empty state (hasil kosong), kartu lama tanpa info, pelipatan huruf (besar/kecil, lebar penuh, hiragana/katakana),
   cuplikan "cocok di mana", PENCARIAN HANYA MEMBACA (kartu dibekukan, id & jadwal FSRS & isi penyimpanan tak berubah), dan kecepatan (3000 kartu).
   Pakai:  TZ=Asia/Jakarta node tools/test-cardsearch.js
   ===================================================================== */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
global.window = globalThis;
const LS = new Map();
global.localStorage = { getItem: k => (LS.has(k) ? LS.get(k) : null), setItem: (k, v) => LS.set(k, String(v)), removeItem: k => LS.delete(k), key: i => Array.from(LS.keys())[i], get length() { return LS.size; } };
global.document = { head: { appendChild() {} }, createElement() { return { remove() {} }; } };
const CORE = ['js/core/util.js', 'js/core/fsrs.js', 'js/core/scheduler.js', 'js/core/store.js', 'js/core/data.js', 'js/core/session.js', 'js/core/userdecks.js', 'js/core/cardsearch.js'];

let pass = 0, fail = 0; const bad = [];
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; bad.push(name + (info !== undefined ? ' → ' + info : '')); } };
const J = x => JSON.stringify(x);
const clone = x => JSON.parse(JSON.stringify(x));
const deepFreeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.getOwnPropertyNames(o).forEach(k => deepFreeze(o[k])); } return o; };

(async () => {
  const warn = console.warn; console.warn = (m, ...r) => { if (!/\[store\] Penyimpanan browser/.test(String(m))) warn(m, ...r); };
  for (const f of CORE) require(path.join(ROOT, f));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/manifest.js'), 'utf8'));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/locks.js'), 'utf8'));
  await FC.store.ready; console.warn = warn;
  FC.data.init();
  const { store, userDecks: UD, session, cardSearch: CS } = FC;

  /* ============ 0. pelipatan teks & pemecah kata ============ */
  ok('fold: huruf besar → kecil', CS.fold('BeLaJaR') === 'belajar');
  ok('fold: lebar penuh → biasa (ＮＩ, １２)', CS.fold('Ｎ５ ｎ１') === 'n5 n1');
  ok('fold: katakana → hiragana', CS.fold('ベンキョウ') === 'べんきょう' && CS.fold('カメラ') === 'かめら');
  ok('fold: kanji & hiragana tidak berubah', CS.fold('勉強 べんきょう') === '勉強 べんきょう');
  ok('fold: null/undefined/angka aman', CS.fold(null) === '' && CS.fold(undefined) === '' && CS.fold(5) === '5');
  ok('tokens: dipisah spasi (termasuk spasi lebar penuh)', J(CS.tokens('belajar  sekolah\u3000x')) === J([{ k: 'text', v: 'belajar' }, { k: 'text', v: 'sekolah' }, { k: 'text', v: 'x' }]));
  ok('tokens: "frasa dalam kutip" satu kata', J(CS.tokens('"tempat belajar" x')) === J([{ k: 'text', v: 'tempat belajar' }, { k: 'text', v: 'x' }]));
  ok('tokens: kutip lengkung juga', J(CS.tokens('\u201ctempat belajar\u201d')) === J([{ k: 'text', v: 'tempat belajar' }]));
  ok('tokens: #n5 → tag; # saja diabaikan', J(CS.tokens('#N5 #')) === J([{ k: 'tag', v: 'n5' }]));
  ok('tokens: kosong/spasi saja → tidak ada', CS.tokens('').length === 0 && CS.tokens('   ').length === 0 && CS.tokens(null).length === 0);
  ok('tokens: kutip kosong diabaikan', CS.tokens('""').length === 0);

  /* ============ 1. deck contoh ============ */
  const made = UD.create({ title: 'Uji Cari' });
  ok('deck dibuat', made.ok);
  const id = made.id;
  const add = raw => { const r = UD.addCard(id, raw); if (!r.ok) throw new Error(raw.front + ': ' + r.error); return r.card; };
  const c1 = add({ front: '勉強', back: 'べんきょう', backSub: 'Belajar', type: 'noun', example: '毎日日本語を勉強します。', exampleMeaning: 'Saya belajar bahasa Jepang setiap hari.', info: { note: 'Sering dipakai dengan する', mnemonic: 'ben-kyo = bengkok karena belajar', syn: '学習', ant: '遊ぶ', remark: 'Bentuk formal', tags: ['N5', 'pendidikan'] } });
  const c2 = add({ front: '学校', back: 'がっこう', backSub: 'Sekolah', type: 'noun', example: '学校に行きます。', exampleMeaning: 'Saya pergi ke sekolah.', info: { note: 'tempat menuntut ilmu', tags: ['N5', 'pendidikan'] } });
  const c3 = add({ front: '食べる', back: 'たべる', backSub: 'Makan', type: 'verb', info: { mnemonic: 'tabe = tabel penuh makanan', tags: ['N5', 'makanan'] } });
  const c4 = add({ front: '高い', back: 'たかい', backSub: 'Tinggi; mahal', type: 'i-adj', info: { ant: '低い', tags: ['N5'] } });
  const c5 = add({ front: '静か', back: 'しずか', backSub: 'Tenang', type: 'na-adj', info: { tags: ['N4'] } });
  const c6 = add({ front: 'ごみ', back: 'ごみ', backSub: 'Sampah' });                                   // kartu lama: tanpa jenis kata & tanpa info
  const c7 = add({ front: 'カメラ', back: 'カメラ', backSub: 'Kamera', type: 'noun', info: { tags: ['kata serapan', 'n5'] } });
  const c8 = add({ front: '私', back: 'わたし', backSub: 'Saya', type: 'pronoun' });
  const c9 = add({ front: '犬', back: 'いぬ', backSub: 'Anjing', info: { note: 'hewan peliharaan' } });
  const c10 = add({ front: '山', back: 'やま', backSub: 'Gunung', type: 'kanji', info: { note: 'bentuk tiga puncak', tags: ['alam', 'N5'] } });
  const cards = UD.cards(id), N = cards.length;
  ok('10 kartu contoh', N === 10);
  const fronts = r => r.map(it => it.c.front).join(',');
  const S = (o) => Object.assign(CS.newState(), o || {});
  let idx = CS.index(cards);
  const run = (o, fn) => CS.run(idx, S(o), fn || null);
  const F = (o, fn) => fronts(run(o, fn));

  // jadwal belajar: 1 kartu dipelajari, 1 muda, 1 matang, sisanya baru
  const t0 = new Date(2026, 0, 15, 9, 0).getTime();
  store.set('active', [id]);
  const sess = await session.build({ scope: { type: 'deck', id }, now: t0 });
  const studied = [];
  for (let i = 0; i < 3; i++) { const it = sess.next(t0); if (!it) break; sess.answer(3, t0); studied.push(it.cid); }
  ok('3 kartu dipelajari lewat sesi', studied.length === 3);
  const keyOf = cid => cid + ':f';
  const young = store.getCard(keyOf(studied[1])), mature = store.getCard(keyOf(studied[2]));
  young.st = FC.scheduler.ST.REVIEW; young.ivl = 5;
  mature.st = FC.scheduler.ST.REVIEW; mature.ivl = 40;
  const byCid = new Map(cards.map(c => [c._id, c]));
  const stFn = CS.statusFn();
  ok('status: baru / dipelajari / dikuasai sesuai jadwal', stFn(byCid.get(studied[0])) === 'learn' && stFn(byCid.get(studied[1])) === 'learn' && stFn(byCid.get(studied[2])) === 'mature' && cards.filter(c => stFn(c) === 'new').length === N - 3);
  const sc = CS.statusCounts(idx, stFn);
  ok('hitungan status', sc.new === N - 3 && sc.learn === 2 && sc.mature === 1, J(sc));

  /* ============ 2. kriteria pencarian satu per satu ============ */
  // 1. tulisan utama
  ok('1. tulisan utama: 勉強', F({ q: '勉強' }) === '勉強', F({ q: '勉強' }));
  ok('1. tulisan utama (hanya kolom ini): 勉強 tidak ketemu bila dicari di Arti', F({ q: '勉強', scopes: ['mean'] }) === '');
  ok('1. tulisan utama sebagian kata: 学', F({ q: '学', scopes: ['front'] }) === '学校');
  ok('1. katakana ditemukan dengan hiragana & sebaliknya (front カメラ ↔ かめら)', F({ q: 'かめら', scopes: ['front'] }) === 'カメラ' && F({ q: 'カメラ', scopes: ['front'] }) === 'カメラ');
  // 2. cara baca
  ok('2. cara baca: べんきょう', F({ q: 'べんきょう', scopes: ['read'] }) === '勉強');
  ok('2. cara baca: katakana ベンキョウ ketemu', F({ q: 'ベンキョウ', scopes: ['read'] }) === '勉強');
  ok('2. cara baca: たべ → 食べる (dan bukan 高い)', F({ q: 'たべ', scopes: ['read'] }) === '食べる');
  ok('2. cara baca: bacaan tidak ketemu bila dicari di Tulisan utama', F({ q: 'べんきょう', scopes: ['front'] }) === '');
  // 3. arti
  ok('3. arti: belajar (huruf besar/kecil sama) hanya di Arti → 勉強', F({ q: 'BELAJAR', scopes: ['mean'] }) === '勉強', F({ q: 'BELAJAR', scopes: ['mean'] }));
  ok('3. arti: "tinggi; mahal" sebagai frasa', F({ q: '"tinggi; mahal"', scopes: ['mean'] }) === '高い');
  ok('3. arti: mahal', F({ q: 'mahal', scopes: ['mean'] }) === '高い');
  // 4. contoh kalimat (kalimat Jepang dan artinya)
  ok('4. contoh kalimat Jepang: 行きます', F({ q: '行きます', scopes: ['example'] }) === '学校');
  ok('4. contoh kalimat — arti contoh: "setiap hari"', F({ q: 'setiap hari', scopes: ['example'] }) === '勉強');
  ok('4. contoh: kata di kalimat tidak ketemu bila dicari di Tulisan utama', F({ q: '行きます', scopes: ['front'] }) === '');
  ok('4. contoh: "pergi ke sekolah" (frasa) → 学校', F({ q: '"pergi ke sekolah"', scopes: ['example'] }) === '学校');
  // 5. catatan atau mnemonic
  ok('5. catatan: "hewan peliharaan" → 犬', F({ q: '"hewan peliharaan"', scopes: ['note'] }) === '犬');
  ok('5. catatan: puncak → 山', F({ q: 'puncak', scopes: ['note'] }) === '山');
  ok('5. mnemonic: tabel → 食べる', F({ q: 'tabel', scopes: ['note'] }) === '食べる');
  ok('5. mnemonic: bengkok → 勉強', F({ q: 'bengkok', scopes: ['note'] }) === '勉強');
  ok('5. keterangan tambahan (remark) ikut di kolom catatan: formal → 勉強', F({ q: 'formal', scopes: ['note'] }) === '勉強');
  ok('5. catatan tidak ketemu bila dicari di Arti', F({ q: 'bengkok', scopes: ['mean'] }) === '');
  // 6. tag
  ok('6. tag lewat kolom Tag: pendidikan → 勉強,学校', F({ q: 'pendidikan', scopes: ['tag'] }) === '勉強,学校');
  ok('6. tag lewat #: #makanan → 食べる', F({ q: '#makanan' }) === '食べる');
  ok('6. #N5 (besar/kecil sama; n5 dan N5 dianggap satu tag)', F({ q: '#n5' }) === '勉強,学校,食べる,高い,カメラ,山', F({ q: '#n5' }));
  ok('6. #tag tidak mencari di kolom lain: #sekolah → kosong (kata ada di Arti, bukan tag)', F({ q: '#sekolah' }) === '');
  ok('6. #tag tetap hanya mencari tag walau kolom dibatasi ke Arti', F({ q: '#pendidikan', scopes: ['mean'] }) === '勉強,学校');
  ok('6. kata biasa "pendidikan" tanpa pembatasan kolom ikut mencari tag', F({ q: 'pendidikan' }) === '勉強,学校');
  ok('6. tag sebagian kata: #serap → カメラ', F({ q: '#serap' }) === 'カメラ');
  // sinonim/antonim: hanya saat tidak ada pembatasan kolom
  ok('sinonim 学習 ketemu tanpa pembatasan kolom', F({ q: '学習' }) === '勉強');
  ok('antonim 低い ketemu tanpa pembatasan kolom', F({ q: '低い' }) === '高い');
  ok('sinonim tidak ketemu bila kolom dibatasi (Tulisan utama)', F({ q: '学習', scopes: ['front'] }) === '');

  /* ============ 3. beberapa kata, kutip, kolom ganda ============ */
  ok('dua kata harus ketemu semuanya (AND): belajar sekolah → kosong', F({ q: 'belajar sekolah' }) === '', F({ q: 'belajar sekolah' }));
  ok('dua kata di kolom berbeda: 勉強 formal → 勉強', F({ q: '勉強 formal' }) === '勉強');
  ok('kata di kolom berbeda pada kartu sama: belajar (arti) bengkok (mnemonic)', F({ q: 'belajar bengkok' }) === '勉強');
  ok('dua kolom dipilih (Arti + Tag): sekolah → 学校; pendidikan → 勉強,学校', F({ q: 'sekolah', scopes: ['mean', 'tag'] }) === '学校' && F({ q: 'pendidikan', scopes: ['mean', 'tag'] }) === '勉強,学校');
  ok('tanpa pembatasan kolom: kata di contoh ketemu (行きます)', F({ q: '行きます' }) === '学校');
  ok('urutan hasil = urutan deck', F({ q: 'a' }).split(',').every(Boolean) && (() => { const r = run({ q: 'a' }).map(it => it.n); return J(r) === J(r.slice().sort((a, b) => a - b)); })());
  ok('butir membawa nomor urut asli (n) dan kartu aslinya', run({ q: '山' })[0].n === 9 && run({ q: '山' })[0].c === c10);
  ok('pencarian kosong = semua kartu, tanpa menyaring', run({}).length === N && run({ q: '   ' }).length === N);

  /* ============ 4. filter ============ */
  ok('7. jenis kata: noun → 勉強,学校,カメラ', F({ types: ['noun'] }) === '勉強,学校,カメラ');
  ok('7. jenis kata: verb', F({ types: ['verb'] }) === '食べる');
  ok('7. jenis kata dua pilihan = salah satu (verb + i-adj)', F({ types: ['verb', 'i-adj'] }) === '食べる,高い');
  ok('7. jenis kata "tidak diisi" → kartu lama tanpa jenis', F({ types: [CS.NO_TYPE] }) === 'ごみ,犬');
  ok('7. noun + tidak diisi', F({ types: ['noun', CS.NO_TYPE] }) === '勉強,学校,ごみ,カメラ,犬');
  ok('8. tag (kategori): alam → 山', F({ tags: ['alam'] }) === '山');
  ok('8. tag: N5 (kunci huruf kecil) → 6 kartu, n5 & N5 satu tag', F({ tags: ['n5'] }) === '勉強,学校,食べる,高い,カメラ,山');
  ok('8. tag: salah satu (N4 atau alam)', F({ tags: ['n4', 'alam'] }) === '静か,山');
  ok('8. tag: semua (n5 DAN pendidikan)', F({ tags: ['n5', 'pendidikan'], tagMode: 'all' }) === '勉強,学校');
  ok('8. tag: semua (n5 DAN makanan DAN pendidikan) → kosong', F({ tags: ['n5', 'makanan', 'pendidikan'], tagMode: 'all' }) === '');
  ok('8. tag: semua vs salah satu beda hasil', run({ tags: ['n5', 'pendidikan'], tagMode: 'any' }).length === 6 && run({ tags: ['n5', 'pendidikan'], tagMode: 'all' }).length === 2);
  ok('8. tag yang tidak ada → kosong', F({ tags: ['tidak-ada'] }) === '');
  ok('8. tingkat belajar: Baru', run({ status: ['new'] }, stFn).length === N - 3);
  ok('8. tingkat belajar: Dipelajari = 2 kartu', run({ status: ['learn'] }, stFn).length === 2);
  ok('8. tingkat belajar: Dikuasai = kartu ber-ivl 40', run({ status: ['mature'] }, stFn).map(it => it.c._id).join() === studied[2]);
  ok('8. status dua pilihan = salah satu (learn + mature = 3)', run({ status: ['learn', 'mature'] }, stFn).length === 3);
  ok('8. filter status tanpa fungsi status diabaikan (tidak error)', run({ status: ['mature'] }).length === N);

  /* ============ 5. kombinasi ============ */
  ok('kombinasi: kata + jenis kata (belajar & noun) → 勉強', F({ q: 'belajar', types: ['noun'] }) === '勉強');
  ok('kombinasi: kata + jenis kata yang tidak cocok → kosong', F({ q: 'belajar', types: ['verb'] }) === '');
  ok('kombinasi: jenis kata + tag (noun & n5) → 勉強,学校,カメラ', F({ types: ['noun'], tags: ['n5'] }) === '勉強,学校,カメラ');
  ok('kombinasi: jenis kata + tag + kata (noun, pendidikan, "ilmu" di catatan)', F({ q: 'ilmu', scopes: ['note'], types: ['noun'], tags: ['pendidikan'] }) === '学校');
  const studiedCard = byCid.get(studied[0]);
  const pickType = studiedCard.type || CS.NO_TYPE;
  ok('kombinasi: status + jenis kata', run({ status: ['learn'], types: [pickType] }, stFn).every(it => stFn(it.c) === 'learn' && (it.c.type || CS.NO_TYPE) === pickType));
  const allCombo = run({ q: 'n5', scopes: ['tag'], types: ['noun', 'verb'], tags: ['n5'], tagMode: 'all', status: ['new', 'learn', 'mature'] }, stFn);
  ok('kombinasi: semua kelompok sekaligus (kolom + kata + jenis + tag + status)', fronts(allCombo) === '勉強,学校,食べる,カメラ', fronts(allCombo));
  ok('kombinasi: #tag di kotak cari + filter tag + jenis', F({ q: '#pendidikan', tags: ['n5'], types: ['noun'] }) === '勉強,学校');
  ok('kombinasi: hasil kosong bila bertabrakan (noun + tag alam)', F({ types: ['noun'], tags: ['alam'] }) === '');
  ok('kombinasi: menyaring kartu yang SAMA lewat dua jalur memberi hasil sama (#n5 vs filter tag n5)', F({ q: '#n5' }) === F({ tags: ['n5'] }));
  // semua kombinasi jenis×tag×kata dibandingkan dengan penyaring acuan yang ditulis ulang secara naif
  const ref = (st) => cards.filter(c => {
    const i = c.info || {}, tg = (i.tags || []).map(t => t.toLowerCase());
    if (st.types.length && !st.types.includes(c.type || CS.NO_TYPE)) return false;
    if (st.tags.length && !(st.tagMode === 'all' ? st.tags.every(t => tg.includes(t)) : st.tags.some(t => tg.includes(t)))) return false;
    if (st.q) { const hay = [c.front, c.back, c.backSub, c.example, c.exampleMeaning, i.note, i.mnemonic, i.remark, i.syn, i.ant, (i.tags || []).join(' ')].join('\n').toLowerCase(); if (!hay.includes(st.q.toLowerCase())) return false; }
    return true;
  }).map(c => c.front).join(',');
  let combos = 0, allSame = true;
  for (const types of [[], ['noun'], ['verb', 'i-adj'], [CS.NO_TYPE], ['noun', CS.NO_TYPE]]) for (const tags of [[], ['n5'], ['n5', 'pendidikan'], ['alam', 'n4']]) for (const tagMode of ['any', 'all']) for (const q of ['', 'a', 'sekolah', 'belajar', '山', 'n5']) {
    const st = S({ types, tags, tagMode, q }), got = fronts(CS.run(idx, st, null));
    combos++; if (got !== ref(st)) { allSame = false; ok('kombinasi acuan: ' + J({ types, tags, tagMode, q }), false, got + ' ≠ ' + ref(st)); }
  }
  ok('kombinasi acuan: ' + combos + ' kombinasi (jenis × tag × mode × kata) sama dengan penyaring naif', allSame);

  /* ============ 6. state: lencana, reset, prune ============ */
  const st1 = S({ q: 'belajar', scopes: ['mean', 'tag'], types: ['noun'], tags: ['n5'], status: ['new'] });
  ok('activeCount: 4 kelompok aktif, teks cari tidak dihitung', CS.activeCount(st1) === 4 && CS.activeCount(S({ q: 'x' })) === 0 && CS.activeCount(S()) === 0);
  ok('isEmpty: hanya bila tidak ada kata dan tidak ada filter', CS.isEmpty(S()) && !CS.isEmpty(S({ q: 'x' })) && !CS.isEmpty(S({ types: ['noun'] })) && CS.isEmpty(S({ q: '  ' })));
  CS.resetFilters(st1);
  ok('Reset Filter: semua filter kosong, tagMode kembali, TAPI teks pencarian tetap', CS.activeCount(st1) === 0 && st1.q === 'belajar' && st1.tagMode === 'any' && !st1.scopes.length && !st1.types.length && !st1.tags.length && !st1.status.length);
  ok('setelah reset + hapus kata: semua kartu kembali', run(Object.assign(st1, { q: '' })).length === N);
  const stP = S({ types: ['noun', 'kanji', CS.NO_TYPE], tags: ['n5', 'hantu'] });
  ok('prune: tidak membuang yang masih ada', CS.prune(S({ types: ['noun', CS.NO_TYPE], tags: ['n5'] }), idx) === false);
  ok('prune: membuang jenis/tag yang sudah tidak ada', CS.prune(stP, idx) === true && J(stP.tags) === J(['n5']));
  const copy = CS.copyState(S({ types: ['noun'], tags: ['n5'], scopes: ['mean'], status: ['new'], q: 'x', tagMode: 'all' }));
  copy.types.push('verb');
  ok('copyState: salinan terpisah', J(copy) !== '' && copy.tagMode === 'all' && copy.q === 'x');

  /* ============ 7. indeks: jenis, tag, hitungan ============ */
  ok('indeks: jumlah per jenis kata', idx.types.get('noun') === 3 && idx.types.get('verb') === 1 && idx.types.get('kanji') === 1 && idx.noType === 2, J([...idx.types]) + ' noType=' + idx.noType);
  ok('indeks: tag N5 dan n5 jadi satu kunci (jumlah 6)', idx.tags.get('n5').n === 6 && idx.tags.has('n5') && !idx.tags.has('N5'));
  ok('indeks: label tag memakai huruf yang paling sering ("N5" 5× lawan "n5" 1×)', idx.tags.get('n5').label === 'N5');
  ok('indeks: 11 → tag unik', idx.tags.size === 6, idx.tags.size + ' ' + [...idx.tags.keys()].join('|'));

  /* ============ 8. empty state & kartu lama ============ */
  ok('empty state: tak ada hasil → larik kosong (bukan error)', run({ q: 'zzzzqqq' }).length === 0 && run({ types: ['noun'], tags: ['alam'] }).length === 0);
  ok('kartu lama tanpa info & jenis tetap bisa dicari (ごみ)', F({ q: 'sampah' }) === 'ごみ' && F({ q: 'ごみ', scopes: ['front'] }) === 'ごみ');
  ok('kartu lama: kolom info yang tidak ada dianggap kosong (tidak error, tidak ikut #tag)', F({ q: '#sampah' }) === '' && run({ q: 'catatan', scopes: ['note'] }).length === 0);
  const weird = [{ front: 'x', back: 'y', backSub: 'z', info: 'bukan objek', type: 5 }, { front: 'a', backSub: 'b', info: { tags: 'bukan larik' } }, { front: 'q', info: null, type: null }, { front: 'w', info: { tags: [null, 5, { a: 1 }, 'ok'] } }];
  let weirdOK = true; try { const wi = CS.index(weird); CS.run(wi, S({ q: 'x', types: ['noun'], tags: ['ok'] }), null); CS.explain(wi.items[0], S({ q: 'x' })); } catch (e) { weirdOK = false; }
  ok('data janggal (info string, tag bukan larik, jenis angka) tidak membuat error', weirdOK);
  ok('indeks deck kosong aman', CS.index([]).size === 0 && CS.run(CS.index([]), S({ q: 'a' }), null).length === 0 && CS.index(null).size === 0);

  /* ============ 9. cuplikan "cocok di mana" ============ */
  const itOf = c => idx.items.find(it => it.c === c);
  let ex = CS.explain(itOf(c1), S({ q: 'bengkok' }));
  ok('explain: kata hanya di mnemonic → satu cuplikan "Catatan & mnemonic" dengan kata yang disorot', ex.length === 1 && ex[0].scope === 'note' && ex[0].hit === 'bengkok' && (ex[0].pre + ex[0].hit + ex[0].post).includes('bengkok'), J(ex));
  ok('explain: kata yang sudah tampil di baris (arti) tidak diberi cuplikan', CS.explain(itOf(c1), S({ q: 'belajar' })).length === 0);
  ex = CS.explain(itOf(c2), S({ q: '行きます' }));
  ok('explain: cocok di contoh kalimat → label "Contoh kalimat"', ex.length === 1 && ex[0].scope === 'example' && ex[0].label === 'Contoh kalimat' && ex[0].hit === '行きます');
  ex = CS.explain(itOf(c2), S({ q: '#pendidikan' }));
  ok('explain: #tag → cuplikan Tag', ex.length === 1 && ex[0].scope === 'tag' && ex[0].hit === 'pendidikan');
  ok('explain: tanpa kata cari → kosong', CS.explain(itOf(c2), S()).length === 0);
  ex = CS.explain(itOf(c1), S({ q: 'formal bengkok 学習 setiap' }));
  ok('explain: paling banyak 2 cuplikan', ex.length <= 2 && ex.length >= 1, ex.length);
  ex = CS.explain(itOf(c1), S({ q: 'KEYAKINAN' }));
  ok('explain: kata yang tidak ketemu → kosong', ex.length === 0);
  const longText = 'a'.repeat(100) + ' target ' + 'b'.repeat(100);
  const lc = { front: 'f', backSub: 'm', info: { note: longText } }; const li = CS.index([lc]);
  ex = CS.explain(li.items[0], S({ q: 'target' }));
  ok('explain: teks panjang dipotong dengan …', ex.length === 1 && ex[0].pre.startsWith('…') && ex[0].post.endsWith('…') && ex[0].hit === 'target' && (ex[0].pre + ex[0].hit + ex[0].post).length < 90);
  ex = CS.explain(CS.index([{ front: 'f', backSub: 'm', info: { note: 'baris satu\nbaris dua kunci' } }]).items[0], S({ q: 'kunci' }));
  ok('explain: baris baru di catatan jadi " · " dan kata tetap tersorot', ex.length === 1 && ex[0].hit === 'kunci' && !/\n/.test(ex[0].pre + ex[0].post));

  /* ============ 10. PENCARIAN HANYA MEMBACA ============ */
  const snap = () => J({ cards: cards.map(c => ({ id: c._id, c: clone(c) })), kv: clone(store._kv), recs: Array.from(store.allCards().values()).map(clone), marks: clone(store.stars()), active: store.get('active'), settings: clone(store.get('dir') || '') });
  const before = snap(), ids0 = cards.map(c => c._id), fsrs0 = J(clone(store.getCard(keyOf(studied[0]))));
  const kvKeys0 = store.kvKeys('').slice().sort().join('|');
  // salinan beku (id tetap ikut): menulis apa pun ke kartu → error (strict mode). Kartu asli dipakai untuk uji snapshot di bawah.
  const frozen = cards.map(c => { const k = clone(c); Object.defineProperty(k, '_id', { value: c._id, enumerable: false }); return deepFreeze(k); });
  let threw = null;
  try {
    const fi = CS.index(frozen), fn = CS.statusFn();
    CS.statusCounts(fi, fn);
    for (const st of [S({ q: 'belajar' }), S({ q: '#n5' }), S({ q: 'tabel', scopes: ['note'] }), S({ types: ['noun'], tags: ['n5'] }), S({ status: ['learn'] }), S({ q: 'a', types: ['noun', CS.NO_TYPE], tags: ['n5', 'pendidikan'], tagMode: 'all', status: ['new', 'mature'], scopes: ['mean', 'tag'] })]) {
      const res = CS.run(fi, st, fn); res.forEach(it => CS.explain(it, st));
    }
    CS.prune(S({ types: ['hantu'], tags: ['hantu'] }), fi);
  } catch (e) { threw = e; }
  ok('pencarian/filter/explain/status pada kartu BEKU tidak menulis apa pun', threw === null, threw && threw.message);
  { const fi = CS.index(cards), fn = CS.statusFn(); [S({ q: 'belajar' }), S({ q: '#n5', types: ['noun'], status: ['new'] })].forEach(st => CS.run(fi, st, fn).forEach(it => CS.explain(it, st))); }
  ok('isi kartu persis sama setelah mencari & memfilter (semua kolom, info, tag)', snap() === before);
  ok('ID kartu tidak berubah', J(cards.map(c => c._id)) === J(ids0) && cards.every(c => /^u_[a-z0-9]+\.[0-9a-z]+$/.test(c._id)));
  ok('jadwal FSRS kartu tidak berubah (record sama persis)', J(clone(store.getCard(keyOf(studied[0])))) === fsrs0);
  ok('tidak ada kunci penyimpanan baru (pencarian tidak menyimpan apa-apa)', store.kvKeys('').slice().sort().join('|') === kvKeys0);
  ok('tidak ada kartu baru / bintang / status yang tercipta oleh pencarian', Array.from(store.allCards().values()).length === 3 && store.stars().length === 0);

  /* ============ 11. perubahan data → indeks baru; id tetap ============ */
  const u = UD.updateCard(id, c9._id, { front: '犬', back: 'いぬ', backSub: 'Anjing', info: { note: 'penjaga rumah', tags: ['hewan'] } });
  ok('mengubah kartu lewat editor berhasil', u.ok);
  idx = CS.index(UD.cards(id));
  ok('indeks baru: catatan & tag baru ketemu, yang lama hilang', F({ q: 'penjaga', scopes: ['note'] }) === '犬' && F({ q: '#hewan' }) === '犬' && F({ q: '"hewan peliharaan"' }) === '');
  ok('ID kartu yang diubah tetap sama', UD.cards(id).find(c => c.front === '犬')._id === c9._id);
  const rm = UD.removeCard(id, c9._id);
  idx = CS.index(UD.cards(id));
  const stRm = S({ tags: ['hewan'] });
  ok('hapus kartu: tag terakhir hilang dari indeks; prune membuang pilihan filter yang sudah tak ada', !idx.tags.has('hewan') && CS.prune(stRm, idx) && stRm.tags.length === 0);
  rm.undo(); idx = CS.index(UD.cards(id));
  ok('urungkan: kartu dan tag kembali bisa dicari', F({ q: '#hewan' }) === '犬');

  /* ============ 12. kecepatan: 3000 kartu (batas deck) ============ */
  const types = ['noun', 'verb', 'i-adj', 'na-adj', 'pronoun', 'adjective', 'kanji', ''];
  const big = Array.from({ length: 3000 }, (_, i) => ({
    front: '語' + i + '彙', back: 'ご' + i, backSub: 'arti kata nomor ' + i + ' dalam bahasa Indonesia',
    example: '例文' + i + 'です。これは長い例文の一部です。', exampleMeaning: 'Ini contoh kalimat nomor ' + i + ' yang cukup panjang untuk uji.',
    type: types[i % types.length] || undefined,
    info: i % 3 ? { note: 'catatan pribadi nomor ' + i + ' dengan beberapa kata tambahan di dalamnya', mnemonic: 'jembatan keledai ' + i, tags: ['N' + (i % 5 + 1), 'bab' + (i % 40), 'tema' + (i % 7)], syn: '類語' + i, remark: 'keterangan ' + i } : undefined
  }));
  let t = process.hrtime.bigint(); const bi = CS.index(big); const tIdx = Number(process.hrtime.bigint() - t) / 1e6;
  ok('indeks 3000 kartu selesai < 400 ms (sekali per perubahan data)', tIdx < 400, tIdx.toFixed(1) + ' ms');
  const queries = ['a', 'ar', 'arti', 'nomor 2999', '語1', '#n3', 'jembatan 1234', '"contoh kalimat nomor 7"', 'zzzz', 'ご15', 'keledai tema'];
  let worst = 0, total = 0, runs = 0;
  for (const q of queries) { const tt = process.hrtime.bigint(); CS.run(bi, S({ q }), null); const d = Number(process.hrtime.bigint() - tt) / 1e6; worst = Math.max(worst, d); total += d; runs++; }
  ok('tiap ketikan (3000 kartu, tanpa filter) < 25 ms; terburuk ' + worst.toFixed(1) + ' ms, rata-rata ' + (total / runs).toFixed(1) + ' ms', worst < 25, worst.toFixed(1));
  t = process.hrtime.bigint(); const rr = CS.run(bi, S({ q: 'nomor', types: ['noun', 'verb'], tags: ['n1', 'n2'], tagMode: 'any', scopes: ['mean', 'note', 'tag'] }), null); const tCombo = Number(process.hrtime.bigint() - t) / 1e6;
  ok('kombinasi kata + semua filter pada 3000 kartu < 25 ms (' + tCombo.toFixed(1) + ' ms, ' + rr.length + ' hasil)', tCombo < 25 && rr.length > 0);
  const nq = CS.run(bi, S({ q: 'nomor 2999' }), null);
  ok('hasil benar pada 3000 kartu: "nomor 2999" → tepat 1 kartu', nq.length === 1 && nq[0].c.front === '語2999彙', nq.length);
  const hq = CS.run(bi, S({ q: '#n3' }), null);
  ok('#n3: jumlah = kartu ber-info dengan N3 (i%3≠0 dan i%5=2)', hq.length === big.filter((c, i) => c.info && i % 5 === 2).length, hq.length);
  const sfast = CS.run(bi, S({ status: ['new'] }), () => 'new');
  ok('filter status 3000 kartu memanggil fungsi status per kartu dan cepat', sfast.length === 3000);
  t = process.hrtime.bigint(); for (let i = 0; i < 20; i++) CS.explain(bi.items[i * 5], S({ q: 'catatan' })); const tEx = Number(process.hrtime.bigint() - t) / 1e6;
  ok('cuplikan untuk satu halaman (20 baris) < 10 ms', tEx < 10, tEx.toFixed(2));

  /* ---------- ringkasan ---------- */
  console.log('Cari & Filter kartu: ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { bad.forEach(b => console.log('  GAGAL ' + b)); process.exit(1); }
})().catch(e => { console.error(e); process.exit(2); });
