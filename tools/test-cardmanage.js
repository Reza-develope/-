#!/usr/bin/env node
'use strict';
/* =====================================================================
   tools/test-cardmanage.js — uji "Kelola kartu" (js/core/userdecks.js: duplicateCards, removeCards, moveCards, reorderCard, moveTargets):
   duplikat (isi lengkap, ID baru, tanpa jadwal/bintang, bebas dari sumber, gambar dibagi aman), urutan (tersimpan, jadwal tak berubah, undo),
   hapus banyak (satu kali simpan, jadwal & bintang ikut, undo persis, gambar bersama tidak hilang), pindah deck (ID/jadwal/bintang tetap,
   muat ulang, hapus deck asal tidak merusak kartu pindahan, penanda `o`), dan data rusak.
   Pakai:  TZ=Asia/Jakarta node tools/test-cardmanage.js
   ===================================================================== */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
global.window = globalThis;
const LS = new Map();
global.localStorage = { getItem: k => (LS.has(k) ? LS.get(k) : null), setItem: (k, v) => LS.set(k, String(v)), removeItem: k => LS.delete(k), key: i => Array.from(LS.keys())[i], get length() { return LS.size; } };
global.document = { head: { appendChild() {} }, createElement() { return { remove() {} }; } };
const CORE = ['js/core/util.js', 'js/core/fsrs.js', 'js/core/scheduler.js', 'js/core/store.js', 'js/core/media.js', 'js/core/data.js', 'js/core/session.js', 'js/core/richtext.js', 'js/core/userdecks.js'];

const clone = x => JSON.parse(JSON.stringify(x));
async function boot(state) {
  for (const k of Object.keys(require.cache)) if (k.startsWith(path.join(ROOT, 'js'))) delete require.cache[k];
  delete globalThis.FC; LS.clear();
  const warn = console.warn; console.warn = (m, ...r) => { if (!/\[store\] Penyimpanan browser/.test(String(m))) warn(m, ...r); };
  for (const f of CORE) require(path.join(ROOT, f));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/manifest.js'), 'utf8'));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/locks.js'), 'utf8'));
  await FC.store.ready; await FC.media.ready; console.warn = warn;
  if (state) { state = clone(state); FC.store._kv = state.kv || {}; (state.cards || []).forEach(r => FC.store._cards.set(r.k, r)); (state.marks || []).forEach(m => FC.store._marks.set(m.cid, m)); }
  FC.data.init();
  return FC;
}
const takeState = () => clone({ kv: FC.store._kv, cards: Array.from(FC.store.allCards().values()), marks: FC.store.stars() });

let pass = 0, fail = 0; const bad = [];
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; bad.push(name + (info !== undefined ? ' → ' + info : '')); } };
const J = x => JSON.stringify(x);
const T0 = new Date(2026, 0, 15, 9, 0).getTime();
const pad = (u8, n) => { const o = new Uint8Array(n); o.set(u8); return o; };
const JPG = pad(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46]), 400);
const variant = (u8, n) => { const o = pad(u8, u8.length + 1); o[o.length - 1] = n; return o; };
const mk = u8 => new Blob([u8], { type: 'image/jpeg' });

(async () => {
  let fc = await boot();
  let { store, data: D, session, userDecks: UD, media: M } = fc;
  const refresh = () => ({ store, data: D, session, userDecks: UD, media: M } = FC);
  const ids = id => UD.cards(id).map(c => c._id);
  const fronts = id => UD.cards(id).map(c => c.front).join(',');
  const answer = async (deckId, grade, at) => { const s = await session.build({ scope: { type: 'deck', id: deckId }, now: at }); const it = s.next(at); s.answer(grade, at + 1000); return it; };
  const events = []; let off = null;
  const watch = () => { events.length = 0; if (off) off(); off = UD.onChange(e => events.push(e)); };

  /* deck contoh: 5 kartu, kartu 2 punya gambar + informasi tambahan + format + contoh; kartu 1 sudah dipelajari dan berbintang */
  const gA = await M.put(mk(variant(JPG, 1))), gB = await M.put(mk(variant(JPG, 2)));
  const mkDeck = (title, list) => { const d = UD.create({ title }); list.forEach(c => { const r = UD.addCard(d.id, c); if (!r.ok) throw new Error(J(r)); }); return d.id; };
  const A = mkDeck('A', [
    { front: '会社', back: 'かいしゃ', backSub: 'perusahaan' },
    { front: '学校', back: 'がっこう', backSub: 'sekolah', example: '学校に行きます。', exampleMeaning: 'Saya pergi ke sekolah.', type: 'noun', imgF: gA, imgB: gB,
      info: { note: 'catatan', tags: ['N5', 'tempat'], syn: '学び舎' }, fmt: { front: [[0, 1, 1, 0]], example: [[0, 2, 2, 0]] } },
    { front: '犬', back: 'いぬ', backSub: 'anjing' }, { front: '猫', back: 'ねこ', backSub: 'kucing' }, { front: '鳥', back: 'とり', backSub: 'burung' }
  ]);
  const B = mkDeck('B', [{ front: '水', back: 'みず', backSub: 'air' }]);
  const [a1, a2, a3, a4, a5] = ids(A), [b1] = ids(B);
  await answer(A, 3, T0);                                             // kartu pertama (a1) dipelajari
  store.setStar(a1, UD.cards(A)[0], A, true); store.setStar(a2, UD.cards(A)[1], A, true);
  const rec1 = clone(store.getCard(a1 + ':f'));
  ok('(persiapan) a1 punya jadwal, a1 dan a2 berbintang', rec1 && rec1.dk === A && store.isStarred(a1) && store.isStarred(a2));

  /* ============ 1. duplikasi ============ */
  watch();
  const dup = UD.duplicateCards(A, [a2]);
  const d2 = dup.cards[0];
  ok('duplikat: berhasil, 1 salinan, deck jadi 6 kartu', dup.ok && dup.cards.length === 1 && UD.cards(A).length === 6);
  ok('duplikat: ID baru (bukan ID sumber, berawalan deck ini), unik', d2._id !== a2 && d2._id.indexOf(A + '.') === 0 && new Set(ids(A)).size === 6, d2._id);
  ok('duplikat: ditaruh tepat di belakang sumber', J(ids(A).slice(0, 4)) === J([a1, a2, d2._id, a3]), ids(A).join());
  const src = UD.cards(A)[1];
  ok('duplikat: teks, contoh, jenis, gambar depan & belakang tersalin', ['front', 'back', 'backSub', 'example', 'exampleMeaning', 'type', 'imgF', 'imgB'].every(k => d2[k] === src[k]) && d2.imgF === gA && d2.imgB === gB);
  ok('duplikat: informasi tambahan dan format teks tersalin utuh', J(d2.info) === J(src.info) && J(d2.fmt) === J(src.fmt) && d2.info.tags.length === 2);
  ok('duplikat: informasi & format adalah salinan sendiri (bukan objek yang sama)', d2.info !== src.info && d2.info.tags !== src.info.tags && d2.fmt !== src.fmt && d2.fmt.front !== src.fmt.front);
  ok('duplikat: TANPA jadwal FSRS dan TANPA bintang kartu sumber', !store.getCard(d2._id + ':f') && !store.getCard(d2._id + ':r') && !store.isStarred(d2._id) && store.isStarred(a2));
  ok('duplikat: jadwal & bintang sumber tidak tersentuh', J(store.getCard(a1 + ':f')) === J(rec1) && store.isStarred(a1) && store.isStarred(a2));
  ok('duplikat: satu kali simpan (satu kejadian deck)', events.filter(e => e.type === 'deck').length === 1, J(events));
  ok('duplikat: terdaftar di FC.data (findCard) dan jumlah deck naik', D.findCard(d2._id) === d2 && D.deck(A).count === 6 && D.shardOfCard(d2._id) === A);
  ok('duplikat: kartu baru di sesi belajar (belum punya jadwal)', (await session.build({ scope: { type: 'deck', id: A }, now: T0 + 2000 })).counts().n >= 5);
  /* independen */
  UD.updateCard(A, d2._id, { front: '学校!', back: 'がっこう', backSub: 'sekolah', info: { note: 'beda', tags: ['X'] }, fmt: { front: [[0, 1, 4, 0]] }, imgF: null });
  const s2 = UD.cards(A)[1], d2n = UD.cards(A)[2];
  ok('independen: mengubah duplikat tidak memengaruhi sumber', s2.front === '学校' && s2.info.note === 'catatan' && J(s2.info.tags) === '["N5","tempat"]' && s2.imgF === gA && J(s2.fmt.front) === '[[0,1,1,0]]' && s2.example === '学校に行きます。');
  ok('independen: duplikat benar-benar berubah', d2n.front === '学校!' && d2n.info.note === 'beda' && !d2n.imgF && d2n.imgB === gB);
  UD.updateCard(A, a2, { front: '学校', back: 'がっこう', backSub: 'sekolah negeri', info: { tags: ['baru'] }, imgB: null });
  ok('independen: mengubah sumber tidak memengaruhi duplikat', UD.cards(A)[2].backSub === 'sekolah' && UD.cards(A)[2].imgB === gB && UD.cards(A)[2].info.note === 'beda');
  ok('independen: tag duplikat tidak ikut berubah saat tag sumber diubah', J(UD.cards(A)[2].info.tags) === '["X"]');
  UD.updateCard(A, a2, { front: '学校', back: 'がっこう', backSub: 'sekolah', example: '学校に行きます。', exampleMeaning: 'Saya pergi ke sekolah.', type: 'noun', imgF: gA, imgB: gB, info: { note: 'catatan', tags: ['N5', 'tempat'], syn: '学び舎' }, fmt: { front: [[0, 1, 1, 0]], example: [[0, 2, 2, 0]] } });
  /* kembar dengan sumber boleh disimpan/diubah sebagian, tapi tidak boleh menyamai kartu LAIN */
  const dd = UD.duplicateCards(A, [a3]).cards[0];
  ok('kembar: menyimpan duplikat tanpa perubahan tidak ditolak', UD.updateCard(A, dd._id, { front: '犬', back: 'いぬ', backSub: 'anjing' }).ok === true);
  ok('kembar: mengubah hanya contoh kalimat salah satu kembar diterima', UD.updateCard(A, dd._id, { front: '犬', back: 'いぬ', backSub: 'anjing', example: '犬がいます。' }).ok === true && UD.cards(A).find(c => c._id === dd._id).example === '犬がいます。');
  ok('kembar: mengubah kartu jadi sama dengan kartu LAIN tetap ditolak', UD.updateCard(A, dd._id, { front: '猫', back: 'ねこ', backSub: 'kucing' }).duplicate === true);
  ok('kembar: addCard kartu yang sama persis tetap ditolak', UD.addCard(A, { front: '猫', back: 'ねこ', backSub: 'kucing' }).duplicate === true);
  /* beberapa sekaligus */
  const before6 = ids(A).length;
  const multi = UD.duplicateCards(A, [a4, a5, 'u_tidakada.1']);
  ok('duplikat banyak: tiap salinan di belakang sumbernya, id yang tak dikenal diabaikan', multi.ok && multi.cards.length === 2 && ids(A).length === before6 + 2 && ids(A)[ids(A).indexOf(a4) + 1] === multi.cards[0]._id && ids(A)[ids(A).indexOf(a5) + 1] === multi.cards[1]._id);
  ok('duplikat: pilihan kosong / deck tidak ada ditolak', UD.duplicateCards(A, []).ok === false && UD.duplicateCards(A, ['x']).ok === false && UD.duplicateCards('u_nope', [a1]).ok === false);
  /* undo */
  const nowN = ids(A).length;
  ok('undo duplikat: salinan hilang, kartu asli utuh', multi.undo() === true && ids(A).length === nowN - 2 && D.findCard(multi.cards[0]._id) === null && ids(A).includes(a4) && ids(A).includes(a5));
  ok('undo duplikat: kedua kali tidak berlaku', multi.undo() === false);
  const dStudied = UD.duplicateCards(A, [a5]);
  store.putCard({ k: dStudied.cards[0]._id + ':f', id: dStudied.cards[0]._id, dir: 'f', sh: A, dk: A, st: 2, due: T0, ivl: 3, created: T0 });
  ok('undo duplikat: ditolak bila salinannya sudah punya jadwal (tak ada progres yang hilang)', dStudied.undo() === false && D.findCard(dStudied.cards[0]._id) !== null);
  /* batas */
  const big = UD.create({ title: 'Besar' }); UD.addCards(big.id, Array.from({ length: 2999 }, (_, i) => ({ front: 'k' + i, back: 'k' + i, backSub: 'a' + i })));
  const bigIds = ids(big.id);
  const cap1 = UD.duplicateCards(big.id, [bigIds[0], bigIds[1]]);
  ok('batas 3.000: semua-atau-tidak-sama-sekali, pesan jelas, deck tak berubah', !cap1.ok && /1 kartu/.test(cap1.error) && UD.cards(big.id).length === 2999 && cap1.room === 1, J(cap1));
  ok('batas 3.000: yang muat bisa diduplikasi', UD.duplicateCards(big.id, [bigIds[5]]).ok && UD.cards(big.id).length === 3000);
  ok('batas 3.000: deck penuh menolak dengan pesan', /maksimal/.test(UD.duplicateCards(big.id, [bigIds[6]]).error));

  /* ============ 2. persistensi & muat ulang ============ */
  const snapIds = ids(A), snapFronts = fronts(A);
  const state = takeState();
  fc = await boot(state); refresh(); UD.load();
  ok('muat ulang: urutan dan ID kartu sama persis', J(ids(A)) === J(snapIds) && fronts(A) === snapFronts);
  const rd = UD.cards(A).find(c => c._id === d2._id);
  ok('muat ulang: duplikat tetap punya gambar belakang dan informasi sendiri', rd.imgB === gB && !rd.imgF && rd.info.note === 'beda' && J(rd.info.tags) === '["X"]' && rd.front === '学校!');
  ok('muat ulang: sumber tetap utuh (gambar, info, format)', UD.cards(A)[1].imgF === gA && UD.cards(A)[1].info.note === 'catatan' && J(UD.cards(A)[1].fmt.front) === '[[0,1,1,0]]');
  ok('muat ulang: jadwal dan bintang sumber tetap nyambung', J(store.getCard(a1 + ':f')) === J(rec1) && store.isStarred(a1));

  /* ============ 3. urutan ============ */
  const O = mkDeck('Urut', ['a', 'b', 'c', 'd', 'e'].map(x => ({ front: x, back: x, backSub: x + '1' })));
  const [o1, o2, o3, o4, o5] = ids(O);
  const recBefore = J(Array.from(store.allCards().values()));
  watch();
  let mv = UD.reorderCard(O, o1, 3);
  ok('urutan: kartu pertama ke posisi 4 → b,c,d,a,e', mv.ok && mv.moved && mv.from === 0 && mv.to === 3 && fronts(O) === 'b,c,d,a,e', fronts(O));
  ok('urutan: satu kali simpan; ID tidak berubah; jadwal tak tersentuh', events.filter(e => e.type === 'deck').length === 1 && new Set(ids(O)).size === 5 && J(Array.from(store.allCards().values())) === recBefore);
  mv = UD.reorderCard(O, o5, 0); ok('urutan: ke paling atas', fronts(O) === 'e,b,c,d,a');
  mv = UD.reorderCard(O, o5, 99); ok('urutan: nomor melewati batas dirapatkan ke akhir', fronts(O) === 'b,c,d,a,e');
  mv = UD.reorderCard(O, o5, -7); ok('urutan: nomor negatif dirapatkan ke awal', fronts(O) === 'e,b,c,d,a');
  mv = UD.reorderCard(O, o5, 0); ok('urutan: tidak berpindah → moved=false, tanpa simpan', mv.ok && !mv.moved && mv.undo() === false);
  ok('urutan: input tidak valid ditolak', UD.reorderCard(O, o5, 'abc').ok === false && UD.reorderCard(O, 'u_x.1', 1).ok === false && UD.reorderCard('u_nope', o1, 1).ok === false && UD.reorderCard(O, o5, NaN).ok === false);
  const mv3 = UD.reorderCard(O, o2, 4);
  ok('urutan: undo mengembalikan posisi semula', fronts(O) === 'e,c,d,a,b' && mv3.undo() === true && fronts(O) === 'e,b,c,d,a' && mv3.undo() === false);
  ok('urutan: FC.data dan resolve mengikuti urutan baru (urutan kartu baru di sesi)', (await D.resolve(O)).map(c => c.front).join() === 'e,b,c,d,a');
  const sOrd = await session.build({ scope: { type: 'deck', id: O }, now: T0 }); ok('urutan: kartu baru pertama di sesi = kartu teratas', sOrd.next(T0).card.front === 'e');
  const st2 = takeState(); fc = await boot(st2); refresh(); UD.load();
  ok('urutan: bertahan setelah muat ulang', fronts(O) === 'e,b,c,d,a' && ids(O).length === 5);
  const recs = store.getKv('ud:' + O).cards.map(c => c.front).join();
  ok('urutan: tersimpan di rekaman ud: (skema lama, tanpa kolom baru)', recs === 'e,b,c,d,a' && Object.keys(store.getKv('ud:' + O)).sort().join() === 'cards,created,id,seq,sub,title,updated,v');

  /* ============ 4. hapus banyak + undo ============ */
  const gShared = await M.put(mk(variant(JPG, 7))); const gOnly = await M.put(mk(variant(JPG, 8)));
  const H = mkDeck('Hapus', [
    { front: 'h1', back: 'h1', backSub: 'x1', imgF: gShared }, { front: 'h2', back: 'h2', backSub: 'x2', imgF: gShared, imgB: gOnly }, { front: 'h3', back: 'h3', backSub: 'x3' },
    { front: 'h4', back: 'h4', backSub: 'x4' }, { front: 'h5', back: 'h5', backSub: 'x5' }, { front: 'h6', back: 'h6', backSub: 'x6' }
  ]);
  const [h1, h2, h3, h4, h5, h6] = ids(H);
  store.putCard({ k: h2 + ':f', id: h2, dir: 'f', sh: H, dk: H, st: 2, due: T0, ivl: 5, created: T0 }); store.putCard({ k: h2 + ':r', id: h2, dir: 'r', sh: H, dk: H, st: 1, due: T0, ivl: 0, created: T0 });
  store.putCard({ k: h4 + ':f', id: h4, dir: 'f', sh: H, dk: H, st: 2, due: T0, ivl: 9, created: T0 });
  store.setStar(h4, UD.cards(H)[3], H, true);
  const preH = J([store.getCard(h2 + ':f'), store.getCard(h2 + ':r'), store.getCard(h4 + ':f')]);
  const orderH = ids(H).join();
  watch();
  const rmN = UD.removeCards(H, [h2, h4, h5, 'u_x.1']);
  ok('hapus banyak: 3 kartu terhapus, id tak dikenal diabaikan, 2 punya jadwal', rmN.ok && rmN.count === 3 && rmN.withProgress === 2 && ids(H).join() === [h1, h3, h6].join());
  ok('hapus banyak: satu kali simpan', events.filter(e => e.type === 'deck').length === 1);
  ok('hapus banyak: jadwal (f dan r), bintang, dan pencarian kartu ikut hilang', !store.getCard(h2 + ':f') && !store.getCard(h2 + ':r') && !store.getCard(h4 + ':f') && !store.isStarred(h4) && D.findCard(h2) === null && D.deck(H).count === 3);
  ok('hapus banyak: kartu lain tak tersentuh', J(ids(H)) === J([h1, h3, h6]) && UD.cards(H)[0].imgF === gShared);
  ok('media bersama: gambar yang masih dipakai kartu tersisa tetap terdaftar; yang tak dipakai siapa pun tidak', UD.mediaRefs().has(gShared) && !UD.mediaRefs().has(gOnly));
  /* undo */
  ok('undo hapus banyak: kartu kembali di posisi semula', rmN.undo() === true && ids(H).join() === orderH, ids(H).join());
  ok('undo hapus banyak: jadwal, bintang, dan jumlah kembali persis', J([store.getCard(h2 + ':f'), store.getCard(h2 + ':r'), store.getCard(h4 + ':f')]) === preH && store.isStarred(h4) && D.deck(H).count === 6 && D.findCard(h2) !== null);
  ok('undo hapus banyak: gambar bersama masih terpasang di kedua kartu', UD.cards(H)[0].imgF === gShared && UD.cards(H)[1].imgF === gShared);
  ok('undo hapus banyak: kedua kali tidak berlaku', rmN.undo() === false);
  const rmEdge = UD.removeCards(H, [h1, h6]); UD.addCard(H, { front: 'baru', backSub: 'x' });
  ok('undo setelah deck berubah: tetap memulihkan kartu (posisi dirapatkan)', rmEdge.undo() === true && ids(H).includes(h1) && ids(H).includes(h6) && ids(H)[0] === h1 && ids(H).length === 7);
  const rmAll = UD.removeCards(H, ids(H));
  ok('hapus semua kartu: deck kosong tetap ada', rmAll.ok && UD.cards(H).length === 0 && !!D.deck(H) && D.deck(H).count === 0 && rmAll.undo() === true && UD.cards(H).length === 7);
  ok('hapus banyak: pilihan kosong / deck tak ada ditolak', UD.removeCards(H, []).ok === false && UD.removeCards('u_nope', [h1]).ok === false);
  /* reload setelah hapus + undo */
  const st3 = takeState(); fc = await boot(st3); refresh(); UD.load();
  ok('muat ulang setelah hapus+undo: urutan, gambar, jadwal utuh', ids(H).includes(h2) && UD.cards(H).find(c => c._id === h2).imgB === gOnly && store.getCard(h2 + ':f').ivl === 5);
  /* hapus lalu muat ulang tanpa undo: benar-benar hilang dan tidak muncul lagi */
  const rm3 = UD.removeCards(H, [h3, h5]); const st4 = takeState(); fc = await boot(st4); refresh(); UD.load();
  ok('hapus lalu muat ulang: kartu tidak kembali sendiri; data kartu lain utuh', !ids(H).includes(h3) && !ids(H).includes(h5) && ids(H).includes(h2) && store.getKv('ud:' + H).cards.length === 5);
  ok('hapus lalu muat ulang: ID baru tidak menabrak ID kartu yang pernah dihapus', (() => { const r = UD.addCard(H, { front: 'zz', backSub: 'zz' }); return r.ok && ![h3, h5].includes(r.card._id); })());

  /* ---- gambar bersama & pembersihan (gc) ---- */
  fc = await boot(); refresh();
  const gS = await M.put(mk(variant(JPG, 31))), gT = await M.put(mk(variant(JPG, 32)));
  const G = mkDeck('G', [{ front: 'g1', backSub: 'a', imgF: gS, imgB: gT }, { front: 'g2', backSub: 'b', imgF: gS }, { front: 'g3', backSub: 'c' }]);
  const [g1, g2, g3] = ids(G);
  const dupG = UD.duplicateCards(G, [g1]).cards[0];
  const old = () => { for (const m of [gS, gT]) if (M.info(m)) M.info(m).ts = Date.now() - 2 * 3600000; };
  store.mode = 'idb';                                         // gc menolak bekerja pada mode darurat (memori); tes ini memang mau menjalankannya
  UD.removeCards(G, [g1]); old(); await M.gc(3600000);
  ok('gambar bersama: hapus kartu sumber → gambar tetap ada karena dipakai duplikat & kartu lain', M.has(gS) && M.has(gT) && UD.mediaRefs().has(gS) && UD.mediaRefs().has(gT));
  UD.removeCards(G, [dupG._id]); old(); await M.gc(3600000);
  ok('gambar bersama: gambar yang masih dipakai g2 tetap ada, yang tak dipakai siapa pun baru dibuang (oleh gc, bukan saat hapus)', M.has(gS) && !M.has(gT));
  UD.removeCards(G, [g2]); old(); await M.gc(3600000);
  ok('gambar bersama: setelah kartu terakhir yang memakainya dihapus, gc membuangnya', !M.has(gS));
  store.mode = 'memory';
  const gU = await M.put(mk(variant(JPG, 33)));
  const G2 = mkDeck('G2', [{ front: 'u1', backSub: 'a', imgF: gU }]); const dupG2 = UD.duplicateCards(G2, [ids(G2)[0]]).cards[0];
  const delG2 = UD.removeCards(G2, ids(G2)); ok('gambar bersama: undo hapus massal mengembalikan kartu dengan gambar yang sama', delG2.undo() && UD.cards(G2).every(c => c.imgF === gU) && M.has(gU) && UD.cards(G2).length === 2);
  UD.updateCard(G2, dupG2._id, { front: 'u1', backSub: 'a', imgF: null });
  ok('gambar bersama: menghapus gambar di duplikat tidak menyentuh gambar sumber', UD.cards(G2)[0].imgF === gU && !UD.cards(G2)[1].imgF && M.has(gU) && UD.mediaRefs().has(gU));

  /* ============ 5. pindah deck ============ */
  fc = await boot(); refresh();
  const gM = await M.put(mk(variant(JPG, 21)));
  const S1 = mkDeck('Asal', [
    { front: 'm1', back: 'm1', backSub: 'x1' }, { front: 'm2', back: 'm2', backSub: 'x2', imgF: gM, info: { note: 'n', tags: ['t'] }, fmt: { front: [[0, 1, 1, 0]] } },
    { front: 'm3', back: 'm3', backSub: 'x3' }, { front: 'm4', back: 'm4', backSub: 'x4' }
  ]);
  const S2 = mkDeck('Tujuan', [{ front: 't1', back: 't1', backSub: 'y1' }]);
  const [m1, m2, m3, m4] = ids(S1); const [t1] = ids(S2);
  store.putCard({ k: m2 + ':f', id: m2, dir: 'f', sh: S1, dk: S1, st: 2, due: T0, ivl: 6, s: 4.2, d: 5.1, created: T0 });
  store.putCard({ k: m2 + ':r', id: m2, dir: 'r', sh: S1, dk: S1, st: 1, due: T0, ivl: 0, created: T0 });
  store.putCard({ k: m3 + ':f', id: m3, dir: 'f', sh: S1, dk: S1, st: 2, due: T0 + 86400000 * 9, ivl: 12, created: T0 });
  store.setStar(m2, UD.cards(S1)[1], S1, true);
  ok('pindah: daftar deck tujuan hanya deck pengguna lain, lengkap dengan sisa ruang', UD.moveTargets(S1).length === 1 && UD.moveTargets(S1)[0].id === S2 && UD.moveTargets(S1)[0].room === 2999 && UD.moveTargets(S2)[0].id === S1);
  ok('pindah: deck yang tidak ada tidak punya tujuan', UD.moveTargets('u_nope').length === 2);
  const lStats0 = session.leafStats(T0 + 5000);
  ok('(persiapan) statistik deck asal: 2 kartu dipelajari', lStats0[S1] && lStats0[S1].learned === 2, J(lStats0[S1]));
  watch();
  const pm = UD.moveCards(S1, [m2, m3], S2);
  ok('pindah: berhasil, 2 kartu, deck asal tinggal 2, tujuan 3', pm.ok && pm.count === 2 && ids(S1).join() === [m1, m4].join() && ids(S2).join() === [t1, m2, m3].join(), ids(S2).join());
  ok('pindah: ID kartu TETAP sama (tidak berawalan deck tujuan)', ids(S2).slice(1).every(x => x.indexOf(S1 + '.') === 0) && D.findCard(m2) === UD.cards(S2)[1] && D.shardOfCard(m2) === S2 && D.shardOfCard(m1) === S1);
  ok('pindah: jumlah deck di daftar diperbarui', D.deck(S1).count === 2 && D.deck(S2).count === 3);
  ok('pindah: jadwal FSRS tetap (ID sama), hanya deck-nya yang berganti', (() => { const r = store.getCard(m2 + ':f'); return r.ivl === 6 && r.s === 4.2 && r.d === 5.1 && r.dk === S2 && r.sh === S2 && store.getCard(m2 + ':r').dk === S2 && store.getCard(m3 + ':f').ivl === 12 && store.getCard(m3 + ':f').dk === S2; })());
  ok('pindah: bintang ikut, tercatat milik deck tujuan', store.isStarred(m2) && store.stars().find(x => x.cid === m2).sh === S2);
  ok('pindah: gambar, info, format ikut utuh', (c => c.imgF === gM && c.info.note === 'n' && J(c.fmt.front) === '[[0,1,1,0]]')(UD.cards(S2)[1]));
  ok('pindah: statistik per deck ikut pindah', (() => { const s = session.leafStats(T0 + 5000); return (s[S2] && s[S2].learned === 2) && (!s[S1]); })(), J(session.leafStats(T0 + 5000)));
  ok('pindah: dua simpan (tujuan dan asal), keduanya tercatat', events.filter(e => e.type === 'deck').map(e => e.id).sort().join() === [S1, S2].sort().join());
  ok('pindah: ke deck yang sama / tak ada / pilihan kosong ditolak', !UD.moveCards(S1, [m1], S1).ok && !UD.moveCards(S1, [m1], 'u_nope').ok && !UD.moveCards('u_nope', [m1], S2).ok && !UD.moveCards(S1, [], S2).ok && !UD.moveCards(S1, [m2], S2).ok);
  const sMoved = await session.build({ scope: { type: 'deck', id: S2 }, now: T0 + 86400000 * 20 });
  ok('pindah: sesi deck tujuan menganggap kartu pindahan sebagai review (bukan kartu baru)', sMoved.initial.r === 2 && sMoved.initial.n === 1, J(sMoved.initial));
  /* simpan & muat ulang */
  const stored2 = store.getKv('ud:' + S2).cards;
  ok('pindah: rekaman tujuan menandai kartu pindahan dengan `o` (deck asal), kartu sendiri tanpa `o`', stored2[0].o === undefined && stored2[1].o === S1 && stored2[2].o === S1 && store.getKv('ud:' + S1).cards.every(c => c.o === undefined), J(stored2.map(c => c.o)));
  const st5 = takeState(); fc = await boot(st5); refresh(); const ld = UD.load();
  ok('muat ulang: kartu pindahan tetap di deck tujuan dengan ID lama', ld.decks === 2 && ids(S2).join() === [t1, m2, m3].join() && ids(S1).join() === [m1, m4].join());
  ok('muat ulang: jadwal dan bintang nyambung ke kartu yang sama', store.getCard(m2 + ':f').ivl === 6 && D.findCard(m2).front === 'm2' && store.isStarred(m2) && session.leafStats(T0 + 5000)[S2].learned === 2);
  ok('muat ulang: gambar/info/format kartu pindahan utuh', (c => c.imgF === gM && c.info.note === 'n' && J(c.fmt.front) === '[[0,1,1,0]]')(UD.cards(S2)[1]));
  /* hapus deck asal tidak boleh merusak kartu pindahan */
  const sBefore = J([store.getCard(m2 + ':f'), store.getCard(m3 + ':f')]);
  const rmDeck = await UD.remove(S1);
  ok('hapus deck asal: kartu pindahan, jadwal, dan bintangnya selamat di deck tujuan', rmDeck.ok && ids(S2).join() === [t1, m2, m3].join() && J([store.getCard(m2 + ':f'), store.getCard(m3 + ':f')]) === sBefore && store.isStarred(m2) && D.findCard(m2) !== null);
  const st6 = takeState(); fc = await boot(st6); refresh(); UD.load();
  ok('hapus deck asal lalu muat ulang: kartu pindahan tetap hidup walau deck asalnya sudah tidak ada', ids(S2).join() === [t1, m2, m3].join() && store.getCard(m2 + ':f').ivl === 6 && D.deck(S1) === null, ids(S2).join());
  ok('hapus deck asal lalu muat ulang: ID baru deck tujuan tak bentrok', (() => { const r = UD.addCard(S2, { front: 'baru', backSub: 'z' }); return r.ok && r.card._id.indexOf(S2 + '.') === 0 && new Set(ids(S2)).size === 4; })());
  /* undo hapus deck asal setelah kartu dipindah keluar: tidak mengembalikan kartu yang sudah pindah */
  fc = await boot(); refresh();
  const U1 = mkDeck('U1', [{ front: 'p1', backSub: 'q1' }, { front: 'p2', backSub: 'q2' }]), U2 = mkDeck('U2', [{ front: 'r1', backSub: 's1' }]);
  const [p1, p2] = ids(U1);
  const mvU = UD.moveCards(U1, [p2], U2);
  ok('undo pindah: kartu kembali ke deck dan posisi asal, ID sama', mvU.undo() === true && ids(U1).join() === [p1, p2].join() && ids(U2).length === 1 && D.shardOfCard(p2) === U1);
  ok('undo pindah: kedua kali tidak berlaku', mvU.undo() === false);
  store.putCard({ k: p2 + ':f', id: p2, dir: 'f', sh: U1, dk: U1, st: 2, due: T0, ivl: 4, created: T0 }); store.setStar(p2, UD.cards(U1)[1], U1, true);
  const mvU2 = UD.moveCards(U1, [p2], U2);
  await answer(U2, 3, T0 + 86400000 * 10);                                      // belajar lagi setelah pindah: catatan berubah, jangan tertimpa snapshot lama
  const recNew = clone(store.getCard(p2 + ':f'));
  ok('undo pindah: jadwal terbaru dipertahankan (hanya deck-nya dikembalikan)', mvU2.undo() === true && (r => r.dk === U1 && r.sh === U1 && r.ivl === recNew.ivl && r.lr === recNew.lr)(store.getCard(p2 + ':f')) && store.stars().find(x => x.cid === p2).sh === U1, J(store.getCard(p2 + ':f')));
  /* penuh */
  const full = UD.create({ title: 'Penuh' }); UD.addCards(full.id, Array.from({ length: 3000 }, (_, i) => ({ front: 'f' + i, back: 'f' + i, backSub: 'a' + i })));
  const pf = UD.moveCards(U1, [p1], full.id);
  ok('pindah ke deck penuh ditolak dengan pesan, tak ada yang berubah', !pf.ok && /penuh/.test(pf.error) && ids(U1).includes(p1) && UD.cards(full.id).length === 3000);
  const room1 = UD.create({ title: 'Hampir' }); UD.addCards(room1.id, Array.from({ length: 2999 }, (_, i) => ({ front: 'g' + i, back: 'g' + i, backSub: 'a' + i })));
  const pf2 = UD.moveCards(U1, [p1, p2], room1.id);
  ok('pindah melebihi ruang tujuan: semua-atau-tidak, pesan menyebut sisa ruang', !pf2.ok && /1 kartu/.test(pf2.error) && ids(U1).length === 2);

  /* ============ 6. data rusak / tidak dipercaya ============ */
  fc = await boot(); refresh();
  const X = mkDeck('X', [{ front: 'x1', backSub: 'a' }]), Y = mkDeck('Y', [{ front: 'y1', backSub: 'b' }]);
  const [x1] = ids(X), [y1] = ids(Y);
  const kvX = clone(store.getKv('ud:' + X)), kvY = clone(store.getKv('ud:' + Y));
  /* ID deck lain TANPA penanda `o` tetap dianggap rusak (perilaku lama) */
  let stt = takeState(); stt.kv['ud:' + Y].cards.push({ id: x1, front: 'curian', back: 'curian', backSub: 'tanpa penanda' });
  fc = await boot(stt); refresh(); UD.load();
  const yc = UD.cards(Y).find(c => c.front === 'curian');
  ok('data rusak: ID deck lain tanpa penanda `o` diberi ID baru', yc && yc._id.indexOf(Y + '.') === 0 && ids(X).join() === x1 && D.findCard(x1).front === 'x1');
  /* penanda `o` yang tidak cocok dengan awalan ID ditolak */
  stt = takeState(); stt.kv['ud:' + Y].cards.push({ id: x1, o: 'u_lainnya1', front: 'palsu', backSub: 'o salah' });
  fc = await boot(stt); refresh(); UD.load();
  ok('data rusak: penanda `o` yang tak cocok dengan awalan ID ditolak', UD.cards(Y).find(c => c.front === 'palsu')._id.indexOf(Y + '.') === 0);
  /* ID pindahan sah, tapi kartu itu sudah dipegang deck lain (mis. simpan terputus di tengah pemindahan) → tidak boleh ada di dua deck */
  stt = takeState(); stt.kv['ud:' + Y].cards.push({ id: x1, o: X, front: 'x1', back: 'x1', backSub: 'a' });
  fc = await boot(stt); refresh(); UD.load();
  const all = [...ids(X), ...ids(Y)], holders = [X, Y].filter(d => ids(d).includes(x1));
  ok('data rusak: satu ID tidak pernah hidup di dua deck sekaligus (yang kedua diberi ID baru, kartunya tetap ada)', new Set(all).size === all.length && holders.length === 1 && [...UD.cards(X), ...UD.cards(Y)].filter(c => c.front === 'x1').length === 2, all.join());
  /* penanda `o` dengan awalan yang tidak sah */
  stt = takeState(); stt.kv['ud:' + Y].cards.push({ id: '../x.1', o: '../x', front: 'jahat', backSub: 'z' }, { id: 'u_a.1', o: 'u_a', front: 'pendek', backSub: 'z' });
  fc = await boot(stt); refresh(); const lj = UD.load();
  ok('data rusak: awalan ID yang tidak sah (pola deck) ditolak walau bertanda `o`', lj.decks === 2 && UD.cards(Y).filter(c => ['jahat', 'pendek'].includes(c.front)).every(c => c._id.indexOf(Y + '.') === 0));
  /* urutan dari data kacau: tetap array, tidak error */
  stt = takeState(); stt.kv['ud:' + X].cards = [stt.kv['ud:' + X].cards[0], null, 5, { front: '' }];
  fc = await boot(stt); refresh(); let thr = null; try { UD.load(); } catch (e) { thr = e; }
  ok('data rusak: daftar kartu berisi sampah tidak membuat load() gagal', !thr && ids(X).length === 1);

  /* ============ 7. operasi berantai di satu deck (urutan + duplikat + hapus + undo bergantian) ============ */
  fc = await boot(); refresh();
  const Z = mkDeck('Z', ['a', 'b', 'c', 'd', 'e', 'f'].map(x => ({ front: x, back: x, backSub: x })));
  const [z1, z2, z3, z4, z5, z6] = ids(Z);
  const r1 = UD.reorderCard(Z, z6, 0), r2 = UD.duplicateCards(Z, [z1, z2]), r3 = UD.removeCards(Z, [z3, z4]);
  ok('berantai: urutan akhir sesuai (f dulu, a dan b berkembar, c dan d hilang)', fronts(Z) === 'f,a,a,b,b,e', fronts(Z));
  ok('berantai: undo berurutan terbalik memulihkan keadaan awal', r3.undo() && r2.undo() && r1.undo() && fronts(Z) === 'a,b,c,d,e,f' && J(ids(Z)) === J([z1, z2, z3, z4, z5, z6]), fronts(Z));
  const stZ = takeState(); fc = await boot(stZ); refresh(); UD.load();
  ok('berantai: setelah muat ulang tetap sama', fronts(Z) === 'a,b,c,d,e,f' && ids(Z).length === 6);

  console.log('Kelola kartu: ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { bad.forEach(b => console.log('  ✗ ' + b)); process.exit(1); }
  console.log('LULUS — kelola kartu berjalan sesuai rancangan.');
})().catch(e => { console.error(e); process.exit(1); });
