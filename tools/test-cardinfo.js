#!/usr/bin/env node
'use strict';
/* =====================================================================
   tools/test-cardinfo.js — uji "Informasi tambahan kartu" (catatan pribadi, mnemonic, sinonim, antonim, tag, keterangan):
   buat, ubah, simpan, baca ulang setelah muat ulang, kartu lama tetap utuh, data rusak/berbahaya, pembersihan tag,
   ID dan progres FSRS tidak berubah, salinan Kartu Susah, dan tampilan (FC.face) tidak error saat informasi kosong.
   Pakai:  TZ=Asia/Jakarta node tools/test-cardinfo.js     (tampilan sungguhan dites di browser: tools/qa-cardinfo.py)
   ===================================================================== */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
global.window = globalThis;

const LS = new Map();
global.localStorage = { getItem: k => (LS.has(k) ? LS.get(k) : null), setItem: (k, v) => LS.set(k, String(v)), removeItem: k => LS.delete(k), key: i => Array.from(LS.keys())[i], get length() { return LS.size; } };
global.document = {
  head: { appendChild(s) { const f = path.join(ROOT, s.src.split('?')[0]); setTimeout(() => { if (!fs.existsSync(f)) return s.onerror && s.onerror(); vm.runInThisContext(fs.readFileSync(f, 'utf8'), { filename: f }); }, 0); } },
  createElement() { return { remove() {} }; }
};
const CORE = ['js/core/util.js', 'js/core/fsrs.js', 'js/core/scheduler.js', 'js/core/store.js', 'js/core/data.js', 'js/core/session.js', 'js/core/userdecks.js', 'js/core/furigana-data.js', 'js/core/furigana.js', 'js/ui/cardface.js'];

const clone = x => JSON.parse(JSON.stringify(x));
async function boot(state) {
  for (const k of Object.keys(require.cache)) if (k.startsWith(path.join(ROOT, 'js'))) delete require.cache[k];
  delete globalThis.FC; LS.clear();
  const warn = console.warn; console.warn = (m, ...r) => { if (!/\[store\] Penyimpanan browser/.test(String(m))) warn(m, ...r); };
  for (const f of CORE) require(path.join(ROOT, f));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/manifest.js'), 'utf8'));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/locks.js'), 'utf8'));
  await FC.store.ready; console.warn = warn;
  if (state) {
    state = clone(state);
    FC.store._kv = state.kv || {};
    (state.cards || []).forEach(r => FC.store._cards.set(r.k, r));
    (state.marks || []).forEach(m => FC.store._marks.set(m.cid, m));
  }
  FC.data.init();
  return FC;
}
const takeState = () => clone({ kv: FC.store._kv, cards: Array.from(FC.store.allCards().values()), marks: FC.store.stars() });

let pass = 0, fail = 0; const bad = [];
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; bad.push(name + (info !== undefined ? ' → ' + info : '')); } };
const J = x => JSON.stringify(x);

(async () => {
  let fc = await boot();
  let { util: U, store, data: D, session, userDecks: UD, face: F } = fc;
  const refresh = () => ({ util: U, store, data: D, session, userDecks: UD, face: F } = FC);
  const card = (id, cid) => UD.cards(id).find(c => c._id === cid);

  /* ============ 1. buat: contoh dari permintaan ============ */
  const dk = UD.create({ title: 'Info tambahan' }), id = dk.id;
  const full = { note: 'Sering tertukar dengan 勉強する.', mnemonic: 'Mengingat kata ini sebagai aktivitas untuk memperoleh ilmu.', syn: '学習', ant: '', tags: ['N5', 'pendidikan', 'kata benda'], remark: 'Kata benda; bisa jadi kata kerja dengan する.' };
  const a = UD.addCard(id, { front: '勉強', back: 'べんきょう', backSub: 'Belajar.', type: 'noun', info: full });
  ok('addCard dengan semua informasi tambahan berhasil', a.ok, J(a));
  const cid = a.card._id;
  ok('kartu memegang info yang bersih (antonim kosong tidak disimpan)', J(a.card.info) === J({ note: full.note, mnemonic: full.mnemonic, syn: '学習', tags: ['N5', 'pendidikan', 'kata benda'], remark: full.remark }), J(a.card.info));
  const ux = store.getKv('ux:' + id), ud = store.getKv('ud:' + id);
  ok('informasi tambahan disimpan di kunci ux:, bukan ud:', ux && ux.v === 1 && J(ux.cards[cid].x) === J(a.card.info) && !('info' in ud.cards[0]) && !('x' in ud.cards[0]), J(ux));
  ok('kartu tanpa gambar: ux tidak memuat f/b', ux.cards[cid].f === undefined && ux.cards[cid].b === undefined);
  const saved = clone(a.card.info);      // bentuk bersih yang tersimpan (antonim kosong tidak ikut)

  /* kartu tanpa informasi: tidak punya properti info, ux tidak ada */
  const b = UD.addCard(id, { front: '犬', back: 'いぬ', backSub: 'anjing' });
  ok('kartu tanpa informasi tidak punya properti info', b.ok && b.card.info === undefined && !('info' in b.card));
  ok('info semua kosong → tidak disimpan', (r => r.ok && r.card.info === undefined)(UD.addCard(id, { front: '猫', back: 'ねこ', backSub: 'kucing', info: { note: '  ', mnemonic: '', syn: '\n', ant: '', tags: [], remark: '' } })));
  ok('info bukan objek (string/larik/angka) diabaikan, bukan error', [UD.addCard(id, { front: 'a1', backSub: 'x', info: 'halo' }), UD.addCard(id, { front: 'a2', backSub: 'x', info: ['n'] }), UD.addCard(id, { front: 'a3', backSub: 'x', info: 42 }), UD.addCard(id, { front: 'a4', backSub: 'x', info: null })].every(r => r.ok && r.card.info === undefined));
  ok('ux hanya memuat kartu yang punya sesuatu', Object.keys(store.getKv('ux:' + id).cards).length === 1);

  /* ============ 2. pembersihan ============ */
  const C = UD.cleanInfo;
  ok('tag: # di depan dibuang, koma di dalam satu tag jadi spasi, duplikat (huruf beda) dibuang', J(UD.cleanTags(['#N5', 'n5', ' pendidikan ', 'kata, benda', 'x;y'])) === J(['N5', 'pendidikan', 'kata benda', 'x y']), J(UD.cleanTags(['#N5', 'n5', ' pendidikan ', 'kata, benda', 'x;y'])));
  ok('tag dari teks dipisah koma', J(UD.cleanTags('N5, pendidikan ,, kata benda')) === J(['N5', 'pendidikan', 'kata benda']));
  ok('tag: maksimal ' + UD.LIMITS.tags + ' tag, tiap tag maks ' + UD.LIMITS.tag + ' huruf', UD.cleanTags(Array.from({ length: 30 }, (_, i) => 't' + i)).length === UD.LIMITS.tags && Array.from(UD.cleanTags(['あ'.repeat(80)])[0]).length === UD.LIMITS.tag);
  ok('tag bukan teks (objek, angka, null) dibuang tanpa error', J(UD.cleanTags([{ a: 1 }, null, undefined, ['x'], 5, 'ok'])) === J(['5', 'ok']), J(UD.cleanTags([{ a: 1 }, null, undefined, ['x'], 5, 'ok'])));
  ok('catatan: baris baru dipertahankan, maks satu baris kosong', C({ note: 'a\r\n\r\n\r\n\r\nb\nc' }).note === 'a\n\nb\nc', J(C({ note: 'a\r\n\r\n\r\n\r\nb\nc' })));
  ok('karakter kontrol & pembalik arah dibuang dari semua kolom', J(C({ note: 'a\u0000b\u202ec', syn: 'x\u200by', tags: ['t\u0007g'] })) === J({ note: 'abc', syn: 'xy', tags: ['tg'] }), J(C({ note: 'a\u0000b\u202ec', syn: 'x\u200by', tags: ['t\u0007g'] })));
  const L = UD.LIMITS;
  const long = C({ note: 'x'.repeat(2000), mnemonic: 'x'.repeat(2000), syn: 'x'.repeat(2000), ant: 'x'.repeat(2000), remark: 'x'.repeat(2000) });
  ok('panjang tiap kolom dibatasi', long.note.length === L.note && long.mnemonic.length === L.mnemonic && long.syn.length === L.syn && long.ant.length === L.ant && long.remark.length === L.remark);
  ok('sinonim/antonim satu baris (baris baru jadi spasi)', C({ syn: 'a\nb' }).syn === 'a b');
  ok('kunci asing dan __proto__ tidak ikut', J(C(JSON.parse('{"note":"n","evil":"x","__proto__":{"note":"p"},"tags":["t"]}'))) === J({ note: 'n', tags: ['t'] }));

  /* ============ 3. ubah ============ */
  const base = { front: '勉強', back: 'べんきょう', backSub: 'Belajar.', type: 'noun' };
  let r = UD.updateCard(id, cid, Object.assign({}, base, { info: { mnemonic: 'Baru', tags: ['N5'] } }));
  ok('updateCard mengganti seluruh informasi tambahan', r.ok && J(card(id, cid).info) === J({ mnemonic: 'Baru', tags: ['N5'] }), J(card(id, cid).info));
  ok('ux ikut berubah', J(store.getKv('ux:' + id).cards[cid].x) === J({ mnemonic: 'Baru', tags: ['N5'] }));
  r = UD.updateCard(id, cid, base);
  ok('updateCard TANPA kunci info = informasi tidak diubah (pemanggil lama aman)', r.ok && J(card(id, cid).info) === J({ mnemonic: 'Baru', tags: ['N5'] }));
  r = UD.updateCard(id, cid, Object.assign({}, base, { backSub: 'Belajar (ilmu)', info: { mnemonic: 'Baru', tags: ['N5'] } }));
  ok('ubah teks utama + info bersamaan', r.ok && card(id, cid).backSub === 'Belajar (ilmu)' && card(id, cid).info.mnemonic === 'Baru');
  r = UD.updateCard(id, cid, Object.assign({}, base, { backSub: 'Belajar (ilmu)', info: { tags: [] } }));
  ok('info dikosongkan (kolom kosong semua) = informasi dihapus', r.ok && card(id, cid).info === undefined && !('info' in card(id, cid)));
  ok('ux dibersihkan setelah informasi terakhir dihapus', store.getKv('ux:' + id) === undefined && !store.kvKeys('ux:').includes('ux:' + id));
  UD.updateCard(id, cid, Object.assign({}, base, { backSub: 'Belajar (ilmu)', info: full }));
  ok('isi lagi: ux kembali ada', !!store.getKv('ux:' + id));
  r = UD.updateCard(id, b.card._id, { front: '犬', back: 'いぬ', backSub: 'anjing', info: { note: 'hewan peliharaan' } });
  ok('menambah informasi ke kartu yang tadinya tanpa informasi', r.ok && card(id, b.card._id).info.note === 'hewan peliharaan');
  const dupe = UD.updateCard(id, b.card._id, { front: '勉強', back: 'べんきょう', backSub: 'Belajar (ilmu)', info: { note: 'beda' } });
  ok('aturan duplikat tidak berubah (teks sama = ditolak walau info beda)', !dupe.ok && dupe.duplicate === true);
  ok('kartu ditolak tidak berubah infonya', card(id, b.card._id).info.note === 'hewan peliharaan');

  /* ============ 4. ID dan progres FSRS tidak tersentuh ============ */
  const t0 = new Date(2026, 0, 15, 9, 0).getTime();
  const sess = await session.build({ scope: { type: 'deck', id }, now: t0 }).catch(() => null);
  let studied = null;
  if (sess) { const it = sess.next(t0); if (it) { sess.answer(3, t0); studied = it; } }
  ok('sesi belajar berjalan pada deck dengan informasi tambahan', !!studied);
  const sid = studied.cid, keyF = sid + ':f';
  const before = clone(store.getCard(keyF)), idsBefore = UD.cards(id).map(c => c._id);
  const cur = card(id, sid.split(':')[0] === sid ? sid : sid);
  UD.updateCard(id, sid, { front: cur.front, back: cur.back, backSub: cur.backSub, type: cur.type, info: { note: 'diubah setelah dipelajari', tags: ['baru'] } });
  ok('ID kartu tidak berubah setelah info diubah', J(UD.cards(id).map(c => c._id)) === J(idsBefore));
  ok('progres FSRS kartu persis sama setelah info diubah', J(store.getCard(keyF)) === J(before), J(store.getCard(keyF)));
  UD.updateCard(id, sid, { front: cur.front, back: cur.back, backSub: cur.backSub, type: cur.type, info: null });
  ok('progres FSRS tetap sama setelah info dihapus', J(store.getCard(keyF)) === J(before));
  UD.updateCard(id, sid, { front: cur.front, back: cur.back, backSub: cur.backSub, type: cur.type, info: full });

  /* ============ 5. Kartu Susah (bintang) ============ */
  store.setStar(sid, card(id, sid), id, true);
  ok('salinan Kartu Susah membawa info', J(store.stars().find(m => m.cid === sid).c.info) === J(saved));
  UD.updateCard(id, sid, { front: cur.front, back: cur.back, backSub: cur.backSub, type: cur.type, info: { note: 'segar' } });
  ok('salinan Kartu Susah ikut diperbarui', J(store.stars().find(m => m.cid === sid).c.info) === J({ note: 'segar' }));
  store.setStar(sid, null || card(id, sid), id, false);
  UD.updateCard(id, sid, { front: cur.front, back: cur.back, backSub: cur.backSub, type: cur.type, info: full });

  /* ============ 6. hapus kartu/deck + urungkan ============ */
  const rm = UD.removeCard(id, sid);
  ok('hapus kartu: ux kartu itu hilang', rm.ok && !(store.getKv('ux:' + id) && store.getKv('ux:' + id).cards[sid]));
  rm.undo();
  ok('urungkan hapus kartu: info kembali (kartu & ux)', J(card(id, sid).info) === J(saved) && J(store.getKv('ux:' + id).cards[sid].x) === J(saved));
  const del = await UD.remove(id);
  ok('hapus deck: ux ikut terhapus', del.ok && store.getKv('ux:' + id) === undefined);
  ok('urungkan hapus deck: info kartu kembali', await del.undo() && J(card(id, sid).info) === J(saved) && J(store.getKv('ux:' + id).cards[sid].x) === J(saved));

  /* ============ 7. tersimpan permanen: muat ulang aplikasi ============ */
  const snap = takeState();
  fc = await boot(snap); refresh();
  UD.load();
  ok('muat ulang: informasi tambahan terbaca kembali persis sama', J(card(id, sid).info) === J(saved), J(card(id, sid).info));
  ok('muat ulang: info kartu lain juga terbaca', J(card(id, b.card._id).info) === J({ note: 'hewan peliharaan' }) && card(id, UD.cards(id)[2]._id).info === undefined);
  ok('muat ulang: ID kartu sama', J(UD.cards(id).map(c => c._id)) === J(idsBefore));
  ok('muat ulang: progres FSRS sama', J(store.getCard(keyF)) === J(before));
  ok('muat ulang: infoCount benar', UD.infoCount(id) === UD.cards(id).filter(c => c.info).length && UD.infoCount(id) >= 2);

  /* ============ 8. cadangan: ekspor lalu pulihkan ============ */
  const backup = JSON.parse(JSON.stringify(await store.exportJSON()));
  ok('ekspor: info ada di kv ux:', backup.kv['ux:' + id] && J(backup.kv['ux:' + id].cards[sid].x) === J(saved));
  fc = await boot(); refresh();
  await store.importJSON(backup, 'replace'); UD.load();
  ok('pulihkan di perangkat baru: info kembali', UD.has(id) && J(card(id, sid).info) === J(saved), J(UD.has(id)));
  const oldBackup = clone(backup); delete oldBackup.kv['ux:' + id]; oldBackup.kv['ud:' + id].updated += 10;
  await store.importJSON(oldBackup, 'merge'); UD.load();
  ok('pulihkan cadangan lama (tanpa ux): kartu utuh, info dibuang, tidak error', UD.cards(id).length === idsBefore.length && card(id, sid).info === undefined);

  /* ============ 9. kartu lama tetap kompatibel ============ */
  const legacy = {
    'ud:u_lama0001': { v: 1, id: 'u_lama0001', title: 'Deck lama', created: 1, updated: 2, seq: 3, cards: [{ id: 'u_lama0001.1', front: '会社', back: 'かいしゃ', backSub: 'perusahaan', type: 'noun', example: '会社に行く。' }, { id: 'u_lama0001.2', front: 'ごみ', backSub: 'sampah' }] },
    'ud:u_lama0002': { v: 1, id: 'u_lama0002', title: 'Lama + gambar', cards: [{ id: 'u_lama0002.1', front: 'a', backSub: 'b' }] },
    'ux:u_lama0002': { v: 1, id: 'u_lama0002', cards: { 'u_lama0002.1': { f: 'm_gambar12345' } } }      // rekaman ux versi gambar saja (tanpa x)
  };
  fc = await boot({ kv: legacy }); refresh(); UD.load();
  const lc = UD.cards('u_lama0001'), lc2 = UD.cards('u_lama0002');
  ok('deck lama termuat tanpa error; kartu tidak punya info', lc.length === 2 && lc.every(c => c.info === undefined));
  ok('ux lama (hanya gambar) tetap terbaca, info kosong', lc2.length === 1 && lc2[0].imgF === 'm_gambar12345' && lc2[0].info === undefined);
  ok('ID kartu lama utuh', J(lc.map(c => c._id)) === J(['u_lama0001.1', 'u_lama0001.2']));
  ok('mengubah kartu lama tanpa info tetap menyimpan seperti biasa', UD.updateCard('u_lama0001', 'u_lama0001.2', { front: 'ごみ', back: 'ごみ', backSub: 'sampah (rumah)' }).ok && store.getKv('ux:u_lama0001') === undefined);
  ok('menambah info ke kartu lama yang punya gambar: gambar tidak hilang', UD.updateCard('u_lama0002', 'u_lama0002.1', { front: 'a', backSub: 'b', info: { note: 'n' } }).ok && J(store.getKv('ux:u_lama0002').cards['u_lama0002.1']) === J({ f: 'm_gambar12345', x: { note: 'n' } }), J(store.getKv('ux:u_lama0002')));
  ok('mediaRefs tidak terganggu rekaman x', UD.mediaRefs().has('m_gambar12345') && UD.mediaRefs().size === 1);

  /* ============ 10. data rusak / berbahaya ============ */
  const evil = {
    'ud:u_rusak0001': { v: 1, id: 'u_rusak0001', title: 'Rusak', cards: [1, 2, 3, 4, 5, 6].map(n => ({ id: 'u_rusak0001.' + n, front: 'k' + n, backSub: 'v' + n })) },
    'ux:u_rusak0001': { v: 1, id: 'u_rusak0001', cards: {
      'u_rusak0001.1': { x: 'bukan objek' },
      'u_rusak0001.2': { x: ['larik'] },
      'u_rusak0001.3': { x: { note: { a: 1 }, mnemonic: 123, syn: null, tags: 'bukan larik', remark: '<img src=x onerror=alert(1)>' } },
      'u_rusak0001.4': { x: { tags: [1, null, {}, 'ok', 'ok', '#ok'] } },
      'u_rusak0001.5': { x: { note: 'a'.repeat(99999) } },
      'u_rusak0001.9': { x: { note: 'kartu hantu' } }
    } }
  };
  fc = await boot({ kv: evil }); refresh(); UD.load();
  const ec = UD.cards('u_rusak0001');
  ok('ux rusak tidak membuat error, 6 kartu utuh', ec.length === 6);
  ok('x bukan objek / larik diabaikan', ec[0].info === undefined && ec[1].info === undefined);
  ok('kolom bertipe salah diabaikan; angka jadi teks; tag berupa teks dibaca sebagai satu tag; HTML tetap teks', J(ec[2].info) === J({ mnemonic: '123', tags: ['bukan larik'], remark: '<img src=x onerror=alert(1)>' }), J(ec[2].info));
  ok('tag campuran dibersihkan dan tanpa duplikat', J(ec[3].info) === J({ tags: ['1', 'ok'] }), J(ec[3].info));
  ok('catatan raksasa dipangkas', ec[4].info.note.length === UD.LIMITS.note);
  ok('info untuk kartu yang tidak ada dibuang', ec.length === 6 && !ec.some(c => c.info && c.info.note === 'kartu hantu'));

  /* ============ 11. tampilan: aman bila info kosong atau aneh ============ */
  const weird = [undefined, null, '', 'teks', 0, 5, [], ['x'], {}, { tags: 'x' }, { tags: [] }, { tags: [1, {}, null] }, { note: '   ' }, { note: 5, tags: {} }];
  ok('FC.face.infoOf: nilai kosong/aneh → null tanpa error', weird.every(w => F.infoOf({ front: 'a', info: w }) === null));
  ok('FC.face.infoOf: kartu tanpa properti info → null', F.infoOf({ front: 'a' }) === null && F.infoOf(null) === null && F.infoOf(undefined) === null);
  ok('FC.face.infoOf: info yang sah → hanya kolom bertipe teks', J(F.infoOf({ info: { note: 'n', mnemonic: 5, syn: 's', tags: ['a', 1, '', 'b'] } })) === J({ note: 'n', syn: 's', tags: ['a', 'b'] }), J(F.infoOf({ info: { note: 'n', mnemonic: 5, syn: 's', tags: ['a', 1, '', 'b'] } })));
  ok('FC.face.parts & badges tetap jalan untuk kartu tanpa info', (() => { try { const p = F.parts({ front: '犬', back: 'いぬ', backSub: 'anjing' }, 'f'); return p.q.html === '犬' && p.a.html === 'いぬ'; } catch (e) { return false; } })());
  ok('pencarian deck & kartu tidak error ketika info kosong/ada', (() => { try { D.search('Deck lama'); UD.cards('u_lama0001').forEach(c => U.norm(c.front + ' ' + c.back + ' ' + (c.backSub || ''))); D.search('Rusak'); return true; } catch (e) { return String(e); } })());

  console.log('Informasi tambahan kartu: ' + pass + ' lulus, ' + fail + ' gagal');
  bad.forEach(x => console.log('  ✗ ' + x));
  if (fail) { console.log('GAGAL'); process.exit(1); }
  console.log('LULUS — informasi tambahan kartu berjalan sesuai rancangan.');
})().catch(e => { console.error(e); process.exit(1); });
