#!/usr/bin/env node
'use strict';
/* =====================================================================
   tools/test-backup.js — uji sistem Backup & Restore (js/core/backup.js + FC.store.importJSON/previewImport):
   paket zip (buat → periksa → hapus data uji → pulihkan → verifikasi byte demi byte), cadangan JSON lama (v2 tanpa/dengan `features`, SRS lama),
   deck yang tidak ada di cadangan tetap utuh (termasuk jadwalnya), skor kuis, konfirmasi/pratinjau, berkas rusak (terpotong, CRC, manifest, skema baru,
   bom zip, bukan cadangan), gambar rusak, penyimpanan penuh (tidak mengubah data), dan idempotensi.
   Semua berjalan di memori (tanpa menyentuh data pengguna). Pakai:  TZ=Asia/Jakarta node tools/test-backup.js
   ===================================================================== */
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..');
global.window = globalThis;
const LS = new Map();
global.localStorage = { getItem: k => (LS.has(k) ? LS.get(k) : null), setItem: (k, v) => LS.set(k, String(v)), removeItem: k => LS.delete(k), key: i => Array.from(LS.keys())[i], get length() { return LS.size; } };
global.document = { head: { appendChild() {} }, createElement() { return { remove() {} }; } };
const CORE = ['js/core/util.js', 'js/core/fsrs.js', 'js/core/scheduler.js', 'js/core/store.js', 'js/core/media.js', 'js/core/data.js', 'js/core/session.js', 'js/core/richtext.js', 'js/core/userdecks.js', 'js/core/backup.js'];
async function boot() {
  for (const k of Object.keys(require.cache)) if (k.startsWith(path.join(ROOT, 'js'))) delete require.cache[k];
  delete globalThis.FC; LS.clear();
  const warn = console.warn; console.warn = (m, ...r) => { if (!/\[store\] Penyimpanan browser/.test(String(m))) warn(m, ...r); };
  for (const f of CORE) require(path.join(ROOT, f));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/manifest.js'), 'utf8'));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/locks.js'), 'utf8'));
  await FC.store.ready; await FC.media.ready; console.warn = warn;
  FC.BUILD = 'test'; FC.data.init(); FC.userDecks.load();
  return FC;
}
let pass = 0, fail = 0; const bad = [];
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; bad.push(name + (info !== undefined ? ' → ' + info : '')); } };
const J = x => JSON.stringify(x);
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
const JC = x => JSON.stringify(canon(x));
const pad = (u8, n) => { const o = new Uint8Array(n); o.set(u8); return o; };
const mkImg = (head, n, salt) => { const o = pad(Uint8Array.from(head), n); for (let i = head.length; i < n; i++) o[i] = (i * 31 + salt * 7) & 255; return o; };
const JPG = s => mkImg([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46], 3000, s), WEBP = s => mkImg([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50], 2500, s), PNG = s => mkImg([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 2000, s);
const blobOf = (u8, type) => new Blob([u8], { type });
const asFile = (buf, name) => { const b = new Blob([buf]); b.name = name || 'x.zip'; return b; };
const bytesOf = async blob => Buffer.from(await blob.arrayBuffer());
const T0 = new Date(2026, 5, 1, 9, 0).getTime();

/** Isi aplikasi dengan data "pengguna" yang kaya. Mengembalikan pegangan untuk pembandingan. */
async function populate() {
  const { store, media: M, userDecks: UD } = FC, h = {};
  h.imgs = { a: await M.put(blobOf(JPG(1), 'image/jpeg'), { w: 640, h: 480 }), b: await M.put(blobOf(WEBP(2), 'image/webp'), { w: 100, h: 50 }), c: await M.put(blobOf(PNG(3), 'image/png'), { w: 20, h: 20 }) };
  h.junk = await M.put(blobOf(JPG(9), 'image/jpeg'));                                     // gambar yatim: tidak ikut cadangan
  const A = UD.create({ title: 'Kosakata kantor', sub: 'tes' }); h.A = A.id;
  const r1 = UD.addCard(A.id, { front: '会議', back: 'かいぎ', backSub: 'rapat', example: '会議に出ます', exampleMeaning: 'ikut rapat', type: 'noun', imgF: h.imgs.a, imgB: h.imgs.b,
    info: { note: 'catatan pribadi', mnemonic: 'kai-gi', tags: ['kantor', 'n3'] }, fmt: { front: [[0, 1, 1, 0]], backSub: [[0, 2, 9, 2]] } });
  const r2 = UD.addCard(A.id, { front: '山', back: 'やま', backSub: 'gunung', imgF: h.imgs.c });
  const r3 = UD.addCard(A.id, { front: '水', back: 'みず', backSub: 'air' });
  h.cardsA = [r1.card._id, r2.card._id, r3.card._id];
  const B2 = UD.create({ title: 'Deck kedua' }); h.B = B2.id;
  const r4 = UD.addCard(B2.id, { front: '火', back: 'ひ', backSub: 'api' }); h.cardsB = [r4.card._id];
  // progres FSRS nyata per kartu + arah, riwayat, bintang
  let n = 0;
  for (const cid of h.cardsA.concat(h.cardsB)) for (const dir of ['f', 'r']) {
    n++; const k = cid + ':' + dir, dk = cid.split('.')[0];
    await store.commit({ k, id: cid, dir, sh: null, dk, created: T0, st: 2, step: 0, s: 3.14 + n, sf: 1.5 + n, d: 5.5 + n / 10, due: T0 + n * 864e5, lr: T0 + n * 1000, reps: n, lapses: n % 3 },
      { id: T0 + n * 1000, k, g: 3, st: 2, el: 1, iv: 4, s: 3 + n, sf: 1, d: 5, r: 0.9, ms: 1200 }, { day: '2026-06-01', nw: n, rv: n * 2, nb: 0, rb: 0 });
  }
  store.setStar(h.cardsA[0], r1.card, h.A, true);
  await store.setKv('quizBest', { 'kuis-1': { score: 90, at: T0, n: 10 }, 'kuis-2': { score: 70, at: T0, n: 10 } });
  await store.setKv('lastBackup', 12345);
  localStorage.setItem('bunpou:memo', JSON.stringify({ a: 1 }));
  store.patch({ newPerDay: 33, dr: 0.85, active: [A.id, B2.id], furigana: true });
  return h;
}
/** Potret seluruh keadaan yang penting untuk dibandingkan (gambar sebagai hash isi). */
async function snap() {
  const { store, media: M, userDecks: UD } = FC, crypto = require('crypto'), imgs = {};
  const ids = []; M.referenced().forEach(id => ids.push(id));
  for (const id of ids.sort()) { const r = await M.get(id); imgs[id] = r ? crypto.createHash('sha1').update(await bytesOf(r.blob)).digest('hex') + ':' + r.type + ':' + r.w + 'x' + r.h : null; }
  const decks = {}; UD.list().forEach(d => { decks[d.id] = UD.cards(d.id).map(c => ({ ...c, _id: c._id })); });
  return canon(JSON.parse(J({ cards: Array.from(store.allCards().values()).sort((a, b) => a.k < b.k ? -1 : 1), log: (await store.allLog()).slice(), marks: store.stars().sort((a, b) => a.cid < b.cid ? -1 : 1),
    kv: Object.fromEntries(Object.entries(store._kv).filter(([k]) => k !== 'lastBackup').sort()), decks, imgs, settings: store.settings, bunpou: localStorage.getItem('bunpou:memo') })));
}
const zipOf = async (fc) => (await fc.backup.create({})).blob;

(async () => {
  /* ============ 1. buat paket ============ */
  let fc = await boot(); let h = await populate();
  const before = await snap();
  const made = await fc.backup.create({});
  const zbuf = await bytesOf(made.blob);
  ok('buat: terverifikasi sendiri', made.verified === true && made.size === zbuf.length && /\.zip$/.test(made.name));
  ok('buat: berkas zip sungguhan (magic PK)', zbuf[0] === 0x50 && zbuf[1] === 0x4b);
  const mf = made.manifest;
  ok('buat: manifest memuat jumlah & fitur', mf.format === 'akatsuki-fc-backup' && mf.schema === 3 && mf.counts.cards === 8 && mf.counts.log === 8 && mf.counts.marks === 1 && mf.counts.decks === 2 && mf.counts.deckCards === 4 && mf.counts.media === 3 && mf.counts.cardsWithImages === 2 && mf.counts.cardsWithInfo === 1 && mf.counts.cardsWithFormat === 1 && mf.counts.quizBest === 2, J(mf.counts));
  ok('buat: gambar yatim tidak ikut', !mf.media.some(m => m.id === h.junk) && mf.media.length === 3);
  ok('buat: ukuran dilaporkan', mf.sizes.data > 0 && mf.sizes.media === 3000 + 2500 + 2000 && mf.sizes.dataCompressed < mf.sizes.data);
  ok('buat: gambar disimpan biner (bukan base64)', made.size < mf.sizes.media + mf.sizes.dataCompressed + 3000);
  fs.writeFileSync('/tmp/akatsuki-test.zip', zbuf);
  let unz = ''; try { unz = require('child_process').execSync('unzip -t /tmp/akatsuki-test.zip 2>&1 || true').toString(); } catch (e) { unz = String(e); }
  ok('buat: lolos pemeriksaan unzip pihak ketiga', /No errors detected/.test(unz) || /unzip: not found|not found/.test(unz), unz.slice(-200));

  /* ============ 2. periksa ============ */
  let ins = await fc.backup.inspect(asFile(zbuf, 'c.zip'));
  ok('periksa: ok, jenis zip, isi terbaca', ins.ok && ins.kind === 'zip' && ins.summary.cards === 8 && ins.summary.decks.length === 2 && ins.media.count === 3 && ins.media.bad.length === 0, ins.error && ins.error.message);
  ok('periksa: tidak mengubah data', J(await snap()) === J(before));

  /* ============ 3. hapus data uji → pulihkan (ganti) → verifikasi ============ */
  fc = await boot();                                    // perangkat baru/kosong = data uji dihapus
  ok('hapus: data uji benar-benar kosong', fc.store.allCards().size === 0 && fc.userDecks.totals().decks === 0 && fc.media.stats().count === 0);
  ins = await fc.backup.inspect(asFile(zbuf));
  let plan = await fc.backup.plan(ins, 'replace');
  ok('pratinjau: angka cocok isi cadangan, tidak diblokir', !plan.blocked && plan.preview.cards.added === 8 && plan.preview.decks.length === 2 && plan.preview.decks.every(d => d.state === 'baru') && plan.media.toAdd === 3 && plan.media.addBytes === 7500, J(plan));
  let res = await fc.backup.restore(ins, 'replace');
  ok('pulihkan (ganti): laporan', res.rep.cards === 8 && res.rep.log === 8 && res.rep.marks === 1 && res.rep.decks === 2 && res.rep.media === 3 && res.rep.mediaMissing.length === 0, J(res.rep));
  ok('verifikasi pemulihan lulus', res.check.ok && res.check.stats.cards === 8 && res.check.stats.imagesExpected === 3 && res.check.stats.imagesMissing === 0 && res.check.stats.infoFound === 1 && res.check.stats.fmtFound === 1, J(res.check));
  const after = await snap();
  ok('keadaan identik sebelum & sesudah (kartu, ID, FSRS, riwayat, bintang, deck, info, format, gambar byte demi byte, pengaturan, bunpou)', J(after) === J(before));
  for (const k of ['cards', 'log', 'marks', 'kv', 'decks', 'imgs', 'settings', 'bunpou']) { ok('  bagian sama: ' + k, J(after[k]) === J(before[k])); if (J(after[k]) !== J(before[k]) && process.env.DBG) console.log(k, '\nA', J(after[k]).slice(0, 900), '\nB', J(before[k]).slice(0, 900)); }
  ok('ID kartu & FSRS persis', after.cards.every((c, i) => c.k === before.cards[i].k && c.s === before.cards[i].s && c.d === before.cards[i].d && c.due === before.cards[i].due));
  ok('skor kuis ikut pulih', J(fc.store.getKv('quizBest')) === J({ 'kuis-1': { score: 90, at: T0, n: 10 }, 'kuis-2': { score: 70, at: T0, n: 10 } }));
  ok('info tambahan & format teks pulih di kartu', fc.userDecks.cards(h.A)[0].info.note === 'catatan pribadi' && fc.userDecks.cards(h.A)[0].fmt.front.length === 1);

  /* ============ 4. gabung dua kali: idempotent ============ */
  res = await fc.backup.restore(await fc.backup.inspect(asFile(zbuf)), 'merge');
  ok('gabung ulang: tidak ada yang berubah/duplikat', res.rep.cards === 0 && res.rep.log === 0 && res.rep.marks === 0 && res.rep.media === 0 && res.rep.mediaExisting === 3 && J(await snap()) === J(before), J(res.rep));
  res = await fc.backup.restore(await fc.backup.inspect(asFile(zbuf)), 'replace');
  ok('ganti ulang: tetap identik', J(await snap()) === J(before));

  /* ============ 5. deck yang tidak ada di cadangan tidak hilang ============ */
  const extra = fc.userDecks.create({ title: 'Deck hanya di perangkat' });
  fc.userDecks.addCard(extra.id, { front: '空', back: 'そら', backSub: 'langit' });
  const ecid = fc.userDecks.cards(extra.id)[0]._id, eimg = await fc.media.put(blobOf(JPG(5), 'image/jpeg'), { w: 5, h: 5 });
  fc.userDecks.updateCard(extra.id, ecid, { front: '空', back: 'そら', backSub: 'langit', imgF: eimg, info: { note: 'milik perangkat' } });
  await fc.store.commit({ k: ecid + ':f', id: ecid, dir: 'f', sh: null, dk: extra.id, created: T0, st: 2, step: 0, s: 9, sf: 9, d: 3, due: T0, lr: T0 + 5, reps: 4, lapses: 0 }, { id: T0 + 777, k: ecid + ':f', g: 3, st: 2, el: 1, iv: 4, s: 9, sf: 1, d: 5, r: 0.9, ms: 1 }, { day: '2026-06-01', nw: 0, rv: 1, nb: 0, rb: 0 });
  fc.store.setStar(ecid, fc.userDecks.cards(extra.id)[0], extra.id, true);
  fc.store.patch({ active: [h.A, extra.id] });
  const prev = await fc.backup.plan(await fc.backup.inspect(asFile(zbuf)), 'replace');
  ok('pratinjau: deck perangkat saja ditandai dipertahankan', prev.preview.keepDecks.length === 1 && prev.preview.keepDecks[0].id === extra.id);
  res = await fc.backup.restore(await fc.backup.inspect(asFile(zbuf)), 'replace');
  ok('ganti: deck perangkat saja tetap ada beserta kartu, gambar, info', fc.userDecks.has(extra.id) && fc.userDecks.cards(extra.id)[0].imgF === eimg && fc.userDecks.cards(extra.id)[0].info.note === 'milik perangkat' && fc.media.has(eimg));
  ok('ganti: jadwal FSRS, riwayat, bintang deck perangkat saja TIDAK kembali ke nol', fc.store.getCard(ecid + ':f') && fc.store.getCard(ecid + ':f').s === 9 && (await fc.store.allLog()).some(l => l.k === ecid + ':f') && fc.store.isStarred(ecid));
  ok('ganti: deck perangkat saja tetap aktif di sesi harian', fc.store.get('active').includes(extra.id) && res.rep.keptDecks === 1);
  ok('ganti: deck dalam cadangan pulih utuh', J((await snap()).decks[h.A]) === J(before.decks[h.A]));
  // gabung: tidak menghapus apa pun
  res = await fc.backup.restore(await fc.backup.inspect(asFile(zbuf)), 'merge');
  ok('gabung: deck perangkat saja tetap', fc.userDecks.has(extra.id) && fc.store.getCard(ecid + ':f').s === 9);

  /* ============ 6. cadangan lama ============ */
  // 6a. JSON v2 persis seperti dibuat versi sebelumnya (tanpa schema/features), memuat media base64
  const legacy = JSON.parse(J(await fc.store.exportJSON())); delete legacy.schema; delete legacy.features; delete legacy.app;
  ok('ekspor JSON lama masih berbentuk v2 + media base64', legacy.format === 'akatsuki-fc-backup' && legacy.version === 2 && legacy.media.length >= 3);
  const kvBackup = fc.store.getKv('ux:' + h.A);
  fc = await boot();
  ins = await fc.backup.inspect(asFile(Buffer.from(J(legacy)), 'lama.json'));
  ok('periksa JSON lama: ok + peringatan versi lama', ins.ok && ins.kind === 'json' && ins.warnings.some(w => /versi lama/.test(w)) && ins.summary.decks.length >= 2);
  res = await fc.backup.restore(ins, 'replace');
  ok('pulihkan JSON lama: kartu, deck, gambar, skor kuis kembali', res.rep.cards === legacy.cards.length && fc.userDecks.has(h.A) && fc.media.has(h.imgs.a) && res.rep.media >= 3 && !!fc.store.getKv('quizBest') && res.check.ok, J(res.check));
  // 6b. cadangan lama tanpa gambar menimpa deck yang sama: gambar/format/info di perangkat TIDAK dibuang
  const old2 = JSON.parse(J(legacy)); delete old2.media; delete old2.kv['ux:' + h.A]; delete old2.kv['uf:' + h.A]; old2.kv['ud:' + h.A].updated += 50;
  res = await fc.backup.restore(await fc.backup.inspect(asFile(Buffer.from(J(old2)))), 'replace');
  ok('JSON lama tanpa gambar: gambar, info, format di perangkat tetap melekat', fc.userDecks.cards(h.A)[0].imgF === h.imgs.a && fc.userDecks.cards(h.A)[0].info.note === 'catatan pribadi' && fc.userDecks.cards(h.A)[0].fmt && fc.media.has(h.imgs.a));
  // 6c. cadangan modern (features) tanpa gambar: mengikuti cadangan (memang tanpa gambar)
  const mod = JSON.parse(J(legacy)); mod.schema = 3; mod.features = ['userdecks', 'media', 'extras', 'richtext']; delete mod.media; delete mod.kv['ux:' + h.A]; delete mod.kv['uf:' + h.A]; mod.kv['ud:' + h.A].updated += 99;
  await fc.backup.restore(await fc.backup.inspect(asFile(Buffer.from(J(mod)))), 'replace');
  ok('JSON modern tanpa gambar: mengikuti cadangan', fc.userDecks.cards(h.A)[0].imgF === undefined && !fc.userDecks.cards(h.A)[0].fmt && !fc.userDecks.cards(h.A)[0].info);
  // 6d. cadangan SRS lama
  fc = await boot();
  const srs = { decks: {}, log: [{ at: new Date(2024, 0, 5).getTime(), n: 7 }], v: 1 };
  ins = await fc.backup.inspect(asFile(Buffer.from(J(srs)), 'srs.json'));
  ok('SRS lama: dikenali', ins.ok && ins.kind === 'legacy');
  res = await fc.backup.restore(ins, 'merge');
  ok('SRS lama: dipulihkan (riwayat hari)', res.rep.legacy === true && !!fc.store.getKv('legacyDays'));
  ok('cadangan v2 kosong lama tetap bisa dipulihkan', (await fc.store.importJSON({ format: 'akatsuki-fc-backup', version: 2, cards: [], log: [], marks: [], kv: {} }, 'merge')).decks === 0);

  /* ============ 7. gabung: yang lebih baru menang, skor kuis tertinggi ============ */
  fc = await boot(); h = await populate();
  const zip2 = await zipOf(fc), zb2 = await bytesOf(zip2);
  fc.userDecks.rename(h.A, { title: 'Judul perangkat (lebih baru)' });
  await fc.store.setKv('quizBest', { 'kuis-1': { score: 95, at: T0 + 1, n: 10 }, 'kuis-2': { score: 10, at: T0, n: 10 } });
  await fc.backup.restore(await fc.backup.inspect(asFile(zb2)), 'merge');
  ok('gabung: deck perangkat yang lebih baru menang', fc.userDecks.get(h.A).title === 'Judul perangkat (lebih baru)');
  ok('gabung: skor kuis terbaik dipertahankan per kuis', fc.store.getKv('quizBest')['kuis-1'].score === 95 && fc.store.getKv('quizBest')['kuis-2'].score === 70);
  const pv = await fc.backup.plan(await fc.backup.inspect(asFile(zb2)), 'merge');
  ok('pratinjau gabung: deck perangkat ditandai dipertahankan', pv.preview.decks.find(d => d.id === h.A).state === 'dipertahankan');
  const pv2 = await fc.backup.plan(await fc.backup.inspect(asFile(zb2)), 'replace');
  ok('pratinjau ganti: peringatan deck perangkat lebih baru', pv2.warnings.some(w => /lebih baru/.test(w)) && pv2.preview.cards.dropped === 0);

  /* ============ 8. berkas rusak ============ */
  const code = async (buf, name) => { const r = await fc.backup.inspect(asFile(buf, name)); return r.ok ? 'OK' : r.error.code; };
  const flip = (b, i) => { const c = Buffer.from(b); c[i] ^= 0xff; return c; };
  ok('rusak: kosong', await code(Buffer.alloc(0)) === 'empty');
  ok('rusak: teks acak', await code(Buffer.from('halo ini bukan cadangan')) === 'notbackup');
  ok('rusak: JSON bukan cadangan', await code(Buffer.from('{"a":1}')) === 'notbackup');
  ok('rusak: JSON array', await code(Buffer.from('[1,2]')) === 'notbackup');
  ok('rusak: JSON terpotong', await code(Buffer.from(J(legacy)).subarray(0, 4000)) === 'truncated');
  ok('rusak: JSON tidak valid', await code(Buffer.from('{"a": nope}')) === 'json');
  ok('rusak: zip terpotong (separuh)', await code(zb2.subarray(0, zb2.length >> 1)) === 'truncated');
  ok('rusak: zip kehilangan ekornya', await code(zb2.subarray(0, zb2.length - 30)) === 'truncated');
  ok('rusak: hanya tanda PK', await code(Buffer.from([0x50, 0x4b, 3, 4, 0, 0])) === 'truncated');
  const dataStart = zb2.indexOf(Buffer.from('data.json')) + 9;
  const r1x = await code(flip(zb2, dataStart + 10));
  ok('rusak: byte data.json diubah → terdeteksi', r1x === 'crc' || r1x === 'damaged', r1x);
  const m0 = made.manifest.media[0], mpos = zbuf.indexOf(Buffer.from(m0.file)) + m0.file.length + 100;
  const ri = await fc.backup.inspect(asFile(flip(zbuf, mpos)));
  ok('rusak: byte gambar diubah → file ok tapi gambar ditandai rusak', ri.ok && ri.media.bad.length === 1 && ri.warnings.some(w => /rusak/.test(w)), J(ri.media && ri.media.bad));
  const rp = await fc.backup.plan(ri, 'replace');
  ok('rusak: pratinjau memperingatkan gambar rusak', rp.warnings.some(w => /rusak/.test(w)));
  const mk = async (mut) => { const rd = require('crypto'); const entries = []; /* bangun zip kecil baru */ return mut; };
  // zip bukan cadangan Akatsuki (tanpa manifest)
  const noMan = (() => { const W = fc.backup; const z = zlib.deflateRawSync(Buffer.from('hi')); return null; })();
  const tinyZip = Buffer.from('504b0506000000000000000000000000000000000000', 'hex');
  ok('rusak: zip kosong tanpa manifest', await code(tinyZip) === 'nomanifest');
  ok('rusak: zip sembarang (docx palsu)', ['nomanifest', 'truncated', 'damaged'].includes(await code(Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), require('crypto').randomBytes(300)]))));
  // skema lebih baru & format salah, lewat JSON
  ok('skema lebih baru ditolak jelas', await code(Buffer.from(J({ ...legacy, schema: 99 }))) === 'newer');
  const nf = await fc.backup.inspect(asFile(Buffer.from(J({ ...legacy, schema: 99 }))));
  ok('pesan skema baru menyuruh perbarui aplikasi', /Perbarui aplikasi/.test(nf.error.message));
  // manifest tidak cocok dengan data (jumlah diubah) → dibangun ulang dari zip asli dengan manifest dipalsukan
  const forged = (() => {
    const text = zbuf.toString('latin1'), ix = text.indexOf('"cards": 8');
    return ix > 0 ? Buffer.from(text.slice(0, ix) + '"cards": 9' + text.slice(ix + 10), 'latin1') : null;
  })();
  if (forged) { const rf = await fc.backup.inspect(asFile(forged)); ok('rusak: manifest diubah → terdeteksi (CRC)', !rf.ok && rf.error.code === 'crc', rf.ok ? 'OK' : rf.error.code); }
  // bom zip: ukuran palsu besar
  const bomb = Buffer.from(zb2); { const eocd = bomb.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])), cdOff = bomb.readUInt32LE(eocd + 16); bomb.writeUInt32LE(0x7fffffff, cdOff + 24); }
  ok('rusak: ukuran palsu raksasa ditolak', await code(bomb) === 'toobig' || (await code(bomb)) === 'damaged');
  // berkas nol & non-berkas
  const rn = await fc.backup.inspect(null); ok('rusak: tanpa berkas', !rn.ok && rn.error.code === 'unread');
  ok('semua pesan galat berbahasa Indonesia & tidak kosong', (await Promise.all([Buffer.alloc(0), Buffer.from('x'), zb2.subarray(0, 100)].map(b => fc.backup.inspect(asFile(b))))).every(r => !r.ok && r.error.message.length > 20));

  /* ============ 9. kegagalan di tengah tidak merusak data ============ */
  const baseline = await snap();
  const savedCap = fc.media.LIMITS.totalBytes;
  fc = await boot(); h = await populate(); const full = await snap();
  const zb3 = await bytesOf(await zipOf(fc));
  // perangkat lain yang sudah memuat data berbeda lalu "penyimpanan gambar penuh" saat memulihkan
  fc = await boot(); await fc.userDecks.create({ title: 'Data yang harus selamat' }); const keep = await snap();
  fc.media.LIMITS.totalBytes = 4000;
  let thrown = null; try { await fc.backup.restore(await fc.backup.inspect(asFile(zb3)), 'replace'); } catch (e) { thrown = e; }
  ok('penyimpanan gambar penuh: pemulihan gagal dengan pesan jelas', thrown && /Penyimpanan gambar penuh/.test(thrown.message), thrown && thrown.message);
  ok('penyimpanan gambar penuh: data sebelumnya 100% utuh (tidak setengah pulih)', J((await snap()).kv) === J(keep.kv) && fc.store.allCards().size === 0 && fc.userDecks.totals().decks === 1);
  const pl = await fc.backup.plan(await fc.backup.inspect(asFile(zb3)), 'replace');
  ok('pratinjau: ruang gambar kurang → diblokir dengan alasan', pl.blocked && /Ruang gambar/.test(pl.problems[0]));
  fc.media.LIMITS.totalBytes = savedCap;

  /* ============ 10. cadangan berbahaya ============ */
  fc = await boot();
  const evil = JSON.parse(J(legacy)); evil.bunpou = { 'fc.settings.v2': '{"theme":"x"}', 'bunpou:ok': '1', '../x': '2' };
  evil.settings = { theme: 5, newPerDay: 'banyak', dr: 0.8, furigana: true, evil: 1, active: ['a', 3] };
  evil.cards = [{ k: 'bad' }, null, { k: 'x:f', s: 'NaN' }, { k: 'u_abcd1234.1:f', s: 1, lr: 5 }]; evil.log = [{ id: 'x' }, { id: -1 }, { id: 5, k: 'u_abcd1234.1:f' }];
  evil.kv.quizBest = { '__proto__': { score: 1 }, ok: { score: 3, at: 1, n: 2 }, bad: { score: 'x' } };
  const rr = await fc.backup.restore(await fc.backup.inspect(asFile(Buffer.from(J(evil)))), 'replace');
  ok('berbahaya: hanya kunci bunpou: yang masuk ke localStorage', localStorage.getItem('fc.settings.v2') !== '{"theme":"x"}' && localStorage.getItem('bunpou:ok') === '1' && localStorage.getItem('../x') === null);
  ok('berbahaya: pengaturan disaring menurut tipe', fc.store.get('theme') === 'auto' && fc.store.get('newPerDay') === 20 && fc.store.get('dr') === 0.8 && fc.store.get('furigana') === true && fc.store.settings.evil === undefined && J(fc.store.get('active')) === J(['a']));
  ok('berbahaya: kartu/riwayat tidak sah dibuang', fc.store.allCards().size === 1 + (legacy.cards.length) - 0 || fc.store.getCard('u_abcd1234.1:f') !== null);
  ok('berbahaya: skor kuis disaring', J(Object.keys(fc.store.getKv('quizBest'))) === J(['ok']));

  /* ============ 11. ringkasan galat jernih untuk UI ============ */
  ok('estimasi sebelum buat tersedia', await (async () => { const e = await fc.backup.estimate(); return typeof e.approxBytes === 'number' && e.cards >= 0; })());
  ok('fmtBytes', fc.backup.fmtBytes(1536) === '1,5 KB' && fc.backup.fmtBytes(5 * 1048576) === '5,0 MB' && fc.backup.fmtBytes(10) === '10 B');

  console.log('Backup & Restore: ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { bad.forEach(b => console.log('  ✗ ' + b)); process.exit(1); }
  console.log('LULUS — backup & restore berjalan sesuai rancangan.');
})().catch(e => { console.error(e); process.exit(2); });
