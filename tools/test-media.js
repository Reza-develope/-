#!/usr/bin/env node
'use strict';
/* =====================================================================
   tools/test-media.js — uji gambar kartu (js/core/media.js + referensinya di userdecks.js/store.js):
   deteksi jenis dari isi berkas, batas ukuran, penyimpanan Blob, referensi per kartu, ganti/hapus gambar, urungkan hapus kartu/deck,
   jadwal FSRS tidak tersentuh, bentuk rekaman lama tidak berubah, cadangan & pulihkan (gabung/ganti), data cadangan berbahaya,
   dan pembersihan gambar yatim. Kompresi (canvas) dan IndexedDB dites di browser: tools/qa-media.py.
   Pakai:  TZ=Asia/Jakarta node tools/test-media.js
   ===================================================================== */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
global.window = globalThis;
const LS = new Map();
global.localStorage = { getItem: k => (LS.has(k) ? LS.get(k) : null), setItem: (k, v) => LS.set(k, String(v)), removeItem: k => LS.delete(k), key: i => Array.from(LS.keys())[i], get length() { return LS.size; } };
global.document = { head: { appendChild() {} }, createElement() { return { remove() {} }; } };
const CORE = ['js/core/util.js', 'js/core/fsrs.js', 'js/core/scheduler.js', 'js/core/store.js', 'js/core/media.js', 'js/core/data.js', 'js/core/session.js', 'js/core/userdecks.js'];

async function boot(state) {
  for (const k of Object.keys(require.cache)) if (k.startsWith(path.join(ROOT, 'js'))) delete require.cache[k];
  delete globalThis.FC; LS.clear();
  const warn = console.warn; console.warn = (m, ...r) => { if (!/\[store\] Penyimpanan browser/.test(String(m))) warn(m, ...r); };
  for (const f of CORE) require(path.join(ROOT, f));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/manifest.js'), 'utf8'));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/locks.js'), 'utf8'));
  await FC.store.ready; await FC.media.ready; console.warn = warn;
  if (state) { state = JSON.parse(JSON.stringify(state)); FC.store._kv = state.kv || {}; (state.cards || []).forEach(r => FC.store._cards.set(r.k, r)); (state.marks || []).forEach(m => FC.store._marks.set(m.cid, m)); }
  FC.data.init();
  return FC;
}
const takeState = () => JSON.parse(JSON.stringify({ kv: FC.store._kv, cards: Array.from(FC.store.allCards().values()), marks: FC.store.stars() }));

let pass = 0, fail = 0; const bad = [];
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; bad.push(name + (info !== undefined ? ' → ' + info : '')); } };
const J = x => JSON.stringify(x);
const T0 = new Date(2026, 0, 15, 9, 0).getTime();
const bytes = (...a) => new Uint8Array(a);
const pad = (u8, n) => { const o = new Uint8Array(n); o.set(u8); return o; };
const JPG = pad(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46), 400);
const PNG = pad(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), 300);
const WEBP = pad(bytes(0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50), 300);
const mk = (u8, type) => new Blob([u8], { type: type || 'image/webp' });
const variant = (u8, n) => { const o = pad(u8, u8.length + 1); o[o.length - 1] = n; return o; };      // isi berbeda, tipe sama

(async () => {
  let fc = await boot();
  let { store, data: D, session, userDecks: UD, media: M } = fc;
  const refresh = () => ({ store, data: D, session, userDecks: UD, media: M } = FC);

  /* ============ 1. jenis & ukuran ============ */
  ok('sniff: JPEG', M.sniff(JPG) === 'image/jpeg');
  ok('sniff: PNG', M.sniff(PNG) === 'image/png');
  ok('sniff: WebP', M.sniff(WEBP) === 'image/webp');
  ok('sniff: GIF', M.sniff(pad(bytes(0x47, 0x49, 0x46, 0x38, 0x39, 0x61), 20)) === 'image/gif');
  ok('sniff: BMP', M.sniff(pad(bytes(0x42, 0x4d), 20)) === 'image/bmp');
  ok('sniff: HEIC dikenali (supaya pesan galatnya tepat)', M.sniff(pad(bytes(0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63), 24)) === 'image/heic');
  ok('sniff: SVG ditolak (bisa memuat skrip)', M.sniff(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')) === null);
  ok('sniff: HTML/teks/berkas acak/pendek ditolak', M.sniff(new TextEncoder().encode('<html>')) === null && M.sniff(bytes(1, 2, 3, 4, 5, 6)) === null && M.sniff(bytes(0xff, 0xd8)) === null && M.sniff(null) === null);
  ok('fitSize: kecil tidak diperbesar', J(M.fitSize(800, 600, 1280)) === J({ w: 800, h: 600 }));
  ok('fitSize: landscape diperkecil proporsional', J(M.fitSize(4000, 3000, 1280)) === J({ w: 1280, h: 960 }));
  ok('fitSize: portrait diperkecil proporsional', J(M.fitSize(3000, 4000, 1280)) === J({ w: 960, h: 1280 }));
  ok('fitSize: gambar sangat panjang tetap >= 1 px', M.fitSize(100000, 10, 1280).h >= 1);
  ok('id media: bentuk sah dan tidak sah', M.isId('m_abcd1234ef') && !M.isId('m_AB') && !M.isId('x_abcd1234') && !M.isId('m_../../x1234') && !M.isId(null) && !M.isId({}));
  ok('newId: unik dan sah', (() => { const s = new Set(); for (let i = 0; i < 200; i++) s.add(M.newId()); return s.size === 200 && [...s].every(M.isId); })());

  let c = await M.check(mk(JPG, 'image/jpeg'));
  ok('check: JPEG sah lolos', c.ok && c.type === 'image/jpeg');
  c = await M.check(mk(JPG, 'text/plain'));
  ok('check: jenis dinilai dari isi, bukan dari tipe yang dilaporkan', c.ok && c.type === 'image/jpeg');
  c = await M.check(mk(new TextEncoder().encode('<svg onload=alert(1)></svg>'), 'image/png'));
  ok('check: SVG berkedok .png ditolak', !c.ok && /bukan gambar/.test(c.error), J(c));
  c = await M.check(mk(new Uint8Array(0)));
  ok('check: berkas kosong ditolak', !c.ok);
  c = await M.check({ size: M.LIMITS.inputBytes + 1, slice: () => mk(JPG) });
  ok('check: berkas melebihi batas ukuran ditolak', !c.ok && /terlalu besar/.test(c.error));
  c = await M.check(null);
  ok('check: bukan berkas ditolak', !c.ok);

  /* ============ 2. penyimpanan Blob (mode memori) ============ */
  ok('mode: tanpa IndexedDB jatuh ke memori', M.mode === 'memory');
  const id1 = await M.put(mk(JPG, 'image/jpeg'), { w: 100, h: 80 });
  ok('put: id sah dan terdaftar', M.isId(id1) && M.has(id1) && M.info(id1).w === 100 && M.stats().count === 1 && M.stats().bytes === JPG.length);
  const rec = await M.get(id1);
  ok('get: Blob kembali utuh', rec && rec.blob.size === JPG.length && Buffer.from(await rec.blob.arrayBuffer()).equals(Buffer.from(JPG)));
  ok('get: id tidak sah/tidak ada → null', (await M.get('m_nonexist01')) === null && (await M.get('../x')) === null);
  const u1 = await M.url(id1), u2 = await M.url(id1);
  ok('url: dibuat sekali dan di-cache', typeof u1 === 'string' && u1 === u2 && u1.startsWith('blob:'));
  ok('url: id hilang → null', (await M.url('m_hilang1234')) === null);
  let thrown = '';
  const keep = M.LIMITS.totalBytes; M.LIMITS.totalBytes = M.stats().bytes + 10;
  try { await M.put(mk(JPG)); } catch (e) { thrown = e.message; }
  M.LIMITS.totalBytes = keep;
  ok('put: jatah total gambar ditegakkan', /penuh/.test(thrown), thrown);
  try { thrown = ''; await M.put(mk(new Uint8Array(0))); } catch (e) { thrown = e.message; }
  ok('put: Blob kosong ditolak', /kosong/.test(thrown));
  await M.remove(id1);
  ok('remove: hilang dari penyimpanan dan indeks', !M.has(id1) && (await M.get(id1)) === null && M.stats().count === 0);

  /* ============ 3. gambar di kartu ============ */
  const mA = await M.put(mk(variant(JPG, 1), 'image/jpeg'), { w: 10, h: 10 }), mB = await M.put(mk(variant(PNG, 2), 'image/png'), { w: 10, h: 10 });
  const made = UD.create({ title: 'Bergambar' });
  const id = made.id; session && 0;
  let res = UD.addCard(id, { front: '犬', back: 'いぬ', backSub: 'anjing', imgF: mA, imgB: mB });
  ok('addCard: gambar depan & belakang menempel', res.ok && res.card.imgF === mA && res.card.imgB === mB);
  const cid = res.card._id;
  ok('rekaman "ud:" TIDAK berubah bentuk (tanpa id gambar) — aman untuk versi lama', !/m_[a-z0-9]{6,}/.test(J(store.getKv('ud:' + id))) && J(Object.keys(store.getKv('ud:' + id).cards[0]).sort()) === J(['backSub', 'front', 'back', 'id'].sort()), J(store.getKv('ud:' + id).cards[0]));
  const ux = store.getKv('ux:' + id);
  ok('referensi gambar di kunci terpisah "ux:"', ux && ux.v === 1 && ux.cards[cid].f === mA && ux.cards[cid].b === mB, J(ux));
  ok('mediaRefs: kedua id terdaftar', UD.mediaRefs().has(mA) && UD.mediaRefs().has(mB) && UD.imageCount(id) === 1);

  res = UD.addCard(id, { front: '猫', back: 'ねこ', backSub: 'kucing' });
  ok('addCard: kartu tanpa gambar tidak punya properti gambar', res.ok && res.card.imgF === undefined && res.card.imgB === undefined);
  const plainId = res.card._id;
  res = UD.addCard(id, { front: '猫', back: 'ねこ', backSub: 'kucing' });
  ok('addCard: kartu tanpa gambar yang kembar tetap ditolak', !res.ok && res.duplicate);
  res = UD.addCard(id, { front: '猫', back: 'ねこ', backSub: 'kucing', imgF: mA });
  ok('addCard: tulisan sama tetapi gambar beda dianggap kartu lain', res.ok);
  const photoCid = res.card._id;
  res = UD.addCard(id, { front: '猫', back: 'ねこ', backSub: 'kucing', imgF: mA });
  ok('addCard: tulisan DAN gambar sama ditolak', !res.ok && res.duplicate);
  ok('addCard: id gambar tidak sah diabaikan (bukan gagal)', (r => r.ok && r.card.imgF === undefined)(UD.addCard(id, { front: '鳥', backSub: 'burung', imgF: '../../etc/passwd', imgB: { a: 1 } })));

  // ---- ubah kartu ----
  const mC = await M.put(mk(variant(WEBP, 3)), { w: 10, h: 10 });
  res = UD.updateCard(id, cid, { front: '犬', back: 'いぬ', backSub: 'anjing', imgF: mC, imgB: mB });
  ok('updateCard: ganti gambar depan, belakang tetap', res.ok && UD.cards(id).find(x => x._id === cid).imgF === mC && UD.cards(id).find(x => x._id === cid).imgB === mB);
  ok('updateCard: ux ikut berubah', store.getKv('ux:' + id).cards[cid].f === mC);
  res = UD.updateCard(id, cid, { front: '犬', back: 'いぬ', backSub: 'anjing (hewan)', imgF: mC, imgB: null });
  const cd = UD.cards(id).find(x => x._id === cid);
  ok('updateCard: hapus gambar belakang (null), teks berubah', res.ok && cd.imgB === undefined && cd.imgF === mC && cd.backSub === 'anjing (hewan)' && store.getKv('ux:' + id).cards[cid].b === undefined);
  res = UD.updateCard(id, cid, { front: '犬', back: 'いぬ', backSub: 'anjing (hewan)' });
  ok('updateCard: tanpa kunci gambar = gambar tidak diubah', res.ok && UD.cards(id).find(x => x._id === cid).imgF === mC);
  res = UD.updateCard(id, plainId, { front: '猫', back: 'ねこ', backSub: 'kucing', imgF: mC });
  ok('updateCard: tulisan sama dengan kartu lain tetapi gambar beda tetap boleh', res.ok === true);
  res = UD.updateCard(id, photoCid, { front: '猫', back: 'ねこ', backSub: 'kucing', imgF: mC });
  ok('updateCard: kembar (tulisan + gambar sama dengan kartu lain) ditolak', !res.ok && res.duplicate);
  ok('updateCard: kartu tidak berubah saat ditolak', UD.cards(id).find(x => x._id === photoCid).imgF === mA);
  UD.updateCard(id, plainId, { front: '猫', back: 'ねこ', backSub: 'kucing', imgF: null });
  ok('updateCard: hapus gambar terakhir → tetap ada kartu lain bergambar, ux terjaga', !!store.getKv('ux:' + id));

  /* ---- hapus kartu + urungkan ---- */
  const rm = UD.removeCard(id, cid);
  ok('removeCard: referensi gambar kartu itu hilang dari ux', rm.ok && !(store.getKv('ux:' + id).cards[cid]));
  ok('removeCard: file gambar tidak dihapus langsung (untuk Urungkan)', M.has(mC));
  rm.undo();
  ok('undo hapus kartu: gambar kembali di kartu dan di ux', UD.cards(id).find(x => x._id === cid).imgF === mC && store.getKv('ux:' + id).cards[cid].f === mC);

  /* ---- deck ---- */
  const d2 = UD.create({ title: 'Satu gambar' }), x1 = UD.addCard(d2.id, { front: 'a', backSub: 'b', imgF: mA });
  ok('ux dibuat saat ada gambar pertama', !!store.getKv('ux:' + d2.id));
  UD.removeCard(d2.id, x1.card._id);
  ok('ux dibersihkan saat gambar terakhir hilang', store.getKv('ux:' + d2.id) === undefined && !store.kvKeys('ux:').includes('ux:' + d2.id));
  const del = await UD.remove(id);
  ok('hapus deck: ux ikut terhapus', del.ok && store.getKv('ux:' + id) === undefined && store.getKv('ud:' + id) === undefined);
  ok('hapus deck: gambar belum dihapus', M.has(mA) && M.has(mB) && M.has(mC));
  ok('undo hapus deck berhasil', await del.undo());
  ok('undo hapus deck: gambar kartu kembali', UD.cards(id).find(x => x._id === cid).imgF === mC && UD.cards(id).find(x => x._id === photoCid).imgF === mA && store.getKv('ux:' + id).cards[cid].f === mC);

  /* ============ 4. jadwal FSRS tidak tersentuh ============ */
  fc = await boot(takeState()); refresh();
  // pindahkan media lintas boot (memori modul ikut hilang saat boot ulang; di perangkat nyata ia tetap di IndexedDB)
  UD.load();
  ok('muat ulang: referensi gambar pulih dari penyimpanan', UD.cards(id).find(x => x._id === cid).imgF === mC && UD.cards(id).find(x => x._id === cid).imgB === undefined && UD.imageCount(id) === 2);
  const ses = await session.build({ scope: { type: 'deck', id }, now: T0 });
  const it = ses.next(T0); ses.answer(3, T0 + 1000);
  const key = it.key, before = J(store.getCard(key));
  const logBefore = (await store.allLog()).length;
  UD.updateCard(id, it.cid, { front: it.card.front, back: it.card.back, backSub: it.card.backSub, imgF: null, imgB: mB });
  ok('FSRS: mengganti/menghapus gambar tidak mengubah jadwal kartu', J(store.getCard(key)) === before && store.getCard(key).id === it.cid);
  ok('FSRS: riwayat jawaban utuh', (await store.allLog()).length === logBefore);
  ok('FSRS: id kartu tetap (jadwal tetap menempel)', it.cid === it.card._id);
  UD.updateCard(id, it.cid, { front: it.card.front, back: it.card.back, backSub: it.card.backSub, imgF: mB });
  const rm2 = UD.removeCard(id, it.cid);
  ok('FSRS: hapus kartu membersihkan jadwalnya seperti sebelumnya, undo mengembalikannya', rm2.ok && !store.getCard(key) && (rm2.undo(), J(store.getCard(key)) === before));

  /* ============ 5. bintang (Kartu Susah) ============ */
  const cardObj = UD.cards(id).find(x => x._id === photoCid);
  store.setStar(photoCid, cardObj, id, true);
  const mk1 = store.stars().find(m => m.cid === photoCid);
  ok('bintang: salinan kartu membawa id gambar', mk1.c.imgF === mA && mk1.c.imgB === undefined, J(mk1.c));
  UD.updateCard(id, photoCid, { front: '猫', back: 'ねこ', backSub: 'kucing', imgF: mB });
  ok('bintang: salinan ikut diperbarui saat gambar diganti', store.stars().find(m => m.cid === photoCid).c.imgF === mB);

  /* ============ 6. data tidak tepercaya ============ */
  fc = await boot({ kv: {
    'ud:u_abcd1234': { v: 1, id: 'u_abcd1234', title: 'X', sub: '', created: 1, updated: 1, seq: 3, cards: [{ id: 'u_abcd1234.1', front: 'a', back: 'a', backSub: 'b' }, { id: 'u_abcd1234.2', front: 'c', back: 'c', backSub: 'd' }] },
    'ux:u_abcd1234': { v: 1, id: 'u_abcd1234', cards: { 'u_abcd1234.1': { f: 'm_valid12345', b: '<img src=x onerror=alert(1)>' }, 'u_abcd1234.9': { f: 'm_hantu12345' }, 'u_abcd1234.2': 'bukan objek', '__proto__': { f: 'm_proto12345' } } }
  } }); refresh(); UD.load();
  const cs = UD.cards('u_abcd1234');
  ok('ux rusak: hanya id sah di kartu yang ada yang dipakai', cs[0].imgF === 'm_valid12345' && cs[0].imgB === undefined && cs[1].imgF === undefined && cs.length === 2, J(cs));
  ok('mediaRefs: id dari kartu hantu/berbahaya tetap tidak merusak', [...UD.mediaRefs()].every(x => M.isId(x)));
  fc = await boot({ kv: { 'ud:u_abcd1234': { v: 1, id: 'u_abcd1234', title: 'X', cards: [{ id: 'u_abcd1234.1', front: 'a', backSub: 'b' }] }, 'ux:u_abcd1234': 'rusak' } }); refresh();
  ok('ux bukan objek: deck tetap termuat', J(UD.load()) === J({ decks: 1, skipped: 0 }) && UD.cards('u_abcd1234').length === 1);

  /* ============ 7. cadangan & pulihkan ============ */
  fc = await boot(); refresh();
  const bA = await M.put(mk(variant(JPG, 7), 'image/jpeg'), { w: 33, h: 22 }), bB = await M.put(mk(variant(WEBP, 8)), { w: 11, h: 12 }), bJunk = await M.put(mk(variant(PNG, 9), 'image/png'));
  const dk = UD.create({ title: 'Cadangan' }); UD.addCard(dk.id, { front: '山', back: 'やま', backSub: 'gunung', imgF: bA, imgB: bB });
  const backup = await store.exportJSON();
  ok('ekspor: gambar yang dipakai ikut (bukan yang yatim)', Array.isArray(backup.media) && backup.media.length === 2 && backup.media.every(m => M.isId(m.id) && typeof m.data === 'string') && !backup.media.some(m => m.id === bJunk));
  ok('ekspor: referensi ux ada di kv, bentuk lain tidak berubah', !!backup.kv['ux:' + dk.id] && backup.format === 'akatsuki-fc-backup' && backup.version === 2);
  const raw = JSON.parse(JSON.stringify(backup));

  fc = await boot(); refresh();                         // perangkat baru, kosong
  let rep = await store.importJSON(raw, 'replace'); UD.load();
  ok('pulihkan (ganti): gambar masuk, deck + referensi pulih', rep.media === 2 && UD.cards(dk.id)[0].imgF === bA && UD.cards(dk.id)[0].imgB === bB && M.has(bA) && M.has(bB));
  const back = await M.get(bA);
  ok('pulihkan: isi gambar identik byte demi byte', Buffer.from(await back.blob.arrayBuffer()).equals(Buffer.from(variant(JPG, 7))) && M.info(bA).w === 33);
  rep = await store.importJSON(raw, 'merge');
  ok('pulihkan (gabung) dua kali: tidak ada duplikat gambar', rep.media === 0 && rep.mediaSkipped === 2 && M.stats().count === 2);

  // cadangan lama (tanpa ux & media) menimpa deck yang sama saat "ganti" → deck kembali ke keadaan itu, tanpa gambar
  const old = JSON.parse(JSON.stringify(raw)); delete old.media; delete old.kv['ux:' + dk.id]; old.kv['ud:' + dk.id].updated += 10;
  await store.importJSON(old, 'replace'); UD.load();
  ok('pulihkan cadangan lama (tanpa gambar): kartu utuh, referensi gambar dibuang, tidak error', UD.cards(dk.id).length === 1 && UD.cards(dk.id)[0].imgF === undefined && store.getKv('ux:' + dk.id) === undefined);
  // deck lokal lebih baru menang saat "gabung"
  fc = await boot(); refresh(); await store.importJSON(raw, 'replace'); UD.load();
  UD.updateCard(dk.id, UD.cards(dk.id)[0]._id, { front: '山', back: 'やま', backSub: 'gunung (lokal)', imgF: bA, imgB: null });
  const oldMerge = JSON.parse(JSON.stringify(raw)); oldMerge.kv['ud:' + dk.id].updated = 1;
  await store.importJSON(oldMerge, 'merge'); UD.load();
  ok('pulihkan (gabung): deck lokal yang lebih baru menang, gambarnya tetap', UD.cards(dk.id)[0].backSub === 'gunung (lokal)' && UD.cards(dk.id)[0].imgF === bA && UD.cards(dk.id)[0].imgB === undefined);

  // cadangan berbahaya
  fc = await boot(); refresh();
  const evil = JSON.parse(JSON.stringify(raw));
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>').toString('base64');
  evil.media = [
    { id: 'm_svg0000001', type: 'image/svg+xml', data: svg },
    { id: '../../x', type: 'image/png', data: Buffer.from(PNG).toString('base64') },
    { id: 'm_bigdata001', type: 'image/png', data: 'A'.repeat(M.LIMITS.importBytes * 2) },
    { id: 'm_notb64data', type: 'image/png', data: '%%%not base64%%%' },
    { id: 'm_nodata0001', type: 'image/png' }, null, 'x', 42,
    { id: 'm_good0000001', type: 'image/png', w: 99999999, h: -5, data: Buffer.from(PNG).toString('base64') }
  ];
  rep = await store.importJSON(evil, 'replace');
  ok('cadangan berbahaya: hanya gambar sah yang masuk', rep.media === 1 && M.has('m_good0000001') && !M.has('m_svg0000001') && M.stats().count === 1 && rep.mediaSkipped === 8, J(rep));
  ok('cadangan berbahaya: ukuran w/h dibatasi', M.info('m_good0000001').w <= 20000 && M.info('m_good0000001').h >= 0);

  /* ============ 8. hapus progres tidak menghapus deck & gambar ============ */
  fc = await boot(); refresh();
  const mm = await M.put(mk(variant(JPG, 4), 'image/jpeg'));
  const dw = UD.create({ title: 'Tetap' }); UD.addCard(dw.id, { front: 'a', backSub: 'b', imgF: mm });
  await store.reset(false, UD.KEYS); UD.load();
  ok('hapus semua progres: deck, referensi gambar, dan gambar tetap ada', UD.cards(dw.id)[0].imgF === mm && M.has(mm) && !!store.getKv('ux:' + dw.id));

  /* ============ 9. pembersihan gambar yatim ============ */
  fc = await boot(); refresh();
  const gUsed = await M.put(mk(variant(JPG, 11), 'image/jpeg')), gOrphan = await M.put(mk(variant(JPG, 12), 'image/jpeg')), gStar = await M.put(mk(variant(JPG, 13), 'image/jpeg')), gYoung = await M.put(mk(variant(JPG, 14), 'image/jpeg'));
  const dg = UD.create({ title: 'GC' }); const ca = UD.addCard(dg.id, { front: 'a', backSub: 'b', imgF: gUsed }); const cb = UD.addCard(dg.id, { front: 'c', backSub: 'd', imgF: gStar });
  UD.removeCard(dg.id, cb.card._id);
  store.setStar('salinanlama', { front: 'c', back: 'c', backSub: 'd', imgF: gStar }, dg.id, true);   // salinan di Kartu Susah masih memakai gambar yang kartunya sudah tidak ada
  for (const m of [gUsed, gOrphan, gStar]) M.info(m).ts = Date.now() - 2 * 3600000;               // sudah lama; gYoung baru
  store.mode = 'memory';
  ok('gc: tidak menghapus apa pun saat penyimpanan progres dalam mode darurat', (await M.gc(3600000)) === 0 && M.has(gOrphan));
  store.mode = 'idb';
  const nGone = await M.gc(3600000);
  ok('gc: hanya gambar yatim yang sudah lama dihapus', nGone === 1 && !M.has(gOrphan) && M.has(gUsed) && M.has(gStar) && M.has(gYoung), 'removed=' + nGone);
  ok('gc: gambar yang dipakai Kartu Susah dipertahankan', M.has(gStar));
  ok('gc: gambar baru (belum berumur) dipertahankan', M.has(gYoung));

  console.log('Gambar kartu: ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { bad.forEach(b => console.log('  ✗ ' + b)); process.exit(1); }
  console.log('LULUS — gambar kartu berjalan sesuai rancangan.');
})().catch(e => { console.error(e); process.exit(1); });
