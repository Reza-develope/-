#!/usr/bin/env node
'use strict';
/* =====================================================================
   tools/test-deckpack.js — tes paket deck (.akdeck): ekspor, impor, validasi, berkas rusak, duplikasi, keamanan, dan teks/CSV lama.
   Jalankan:  node tools/test-deckpack.js        (Node 18+, tanpa paket tambahan)
   Opsional:  python3 dan perintah `zip`/`unzip` dipakai untuk membuktikan paket bisa dibuka alat ZIP lain.
   Perangkat B (pengguna lain) disimulasikan dengan proses Node baru yang hanya menerima BERKAS paketnya (bukan memori perangkat A).
   ===================================================================== */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), os = require('os'), cp = require('child_process');
const CORE = path.join(__dirname, '..', 'js', 'core') + path.sep;

async function boot() {
  for (const k of Object.keys(require.cache)) if (k.startsWith(CORE)) delete require.cache[k];
  delete globalThis.FC;
  const warn = console.warn, errl = console.error; console.warn = () => {}; console.error = () => {};
  ['util', 'richtext', 'store', 'media', 'data', 'userdecks', 'deckpack'].forEach(f => require(CORE + f + '.js'));
  await globalThis.FC.store.ready;                 // pesan "IndexedDB tidak tersedia" (normal di Node: mode memori) keluar di sini
  console.warn = warn; console.error = errl;
  const FC = globalThis.FC;
  FC.manifest = { groups: [], decks: [], quiz: [] };
  FC.data.init();
  return FC;
}

/* ---------- gambar uji: PNG sungguhan, WebP/JPEG berkepala sah (isinya hanya perlu dikenali dari magic bytes) ---------- */
function crcPng(buf) { let c = ~0; for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crcPng(td)); return Buffer.concat([len, td, crc]); }
function png(w, h, rgb) {
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => rgb).flat())]);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return new Uint8Array(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
function webp(n, seed) { const b = Buffer.alloc(12 + n); b.write('RIFF', 0); b.writeUInt32LE(n + 4, 4); b.write('WEBP', 8); for (let i = 0; i < n; i++) b[12 + i] = (i * 31 + seed) & 255; return new Uint8Array(b); }
function jpeg(n, seed) { const b = Buffer.alloc(n); b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; b[3] = 0xe0; for (let i = 4; i < n; i++) b[i] = (i * 17 + seed) & 255; return new Uint8Array(b); }

let pass = 0, fail = 0;
function ok(name, cond, info) { if (cond) { pass++; console.log('  OK   ' + name); } else { fail++; console.log('  GAGAL ' + name + (info !== undefined ? ' → ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); } }
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sec = t => console.log('\n== ' + t);

/* ---------- ZIP buatan tangan untuk kasus rusak/berbahaya ---------- */
function crc32(u8) { return globalThis.FC.deckPack.crc32(u8); }
function zip(entries, opt) {
  opt = opt || {};
  const parts = [], cds = []; let off = 0;
  entries.forEach(e => {
    const name = Buffer.from(e.name), data = Buffer.from(e.data), method = e.method || 0;
    const comp = method === 8 ? zlib.deflateRawSync(data) : data, crc = e.crc !== undefined ? e.crc : crc32(new Uint8Array(data));
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(e.flags || 0, 6); lh.writeUInt16LE(method, 8); lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(e.usize !== undefined ? e.usize : data.length, 22); lh.writeUInt16LE(name.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(e.flags || 0, 8); ch.writeUInt16LE(method, 10); ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(e.usize !== undefined ? e.usize : data.length, 24); ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(off, 42);
    parts.push(lh, name, comp); cds.push(Buffer.concat([ch, name])); off += 30 + name.length + comp.length;
  });
  const cd = Buffer.concat(cds), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return new Uint8Array(Buffer.concat(parts.concat([cd, end])));
}
const J = o => JSON.stringify(o);
function goodPkg(over) {
  over = over || {};
  const deck = over.deck || { format: 'akatsuki-deck', version: 1, deck: { title: 'Uji', sub: 'ket' }, images: over.images || {}, cards: over.cards || [{ front: '犬', back: 'いぬ', backSub: 'anjing' }] };
  const man = over.man || { format: 'akatsuki-deck', version: 1, deck: { title: 'Uji' }, counts: { cards: deck.cards ? deck.cards.length : 0 } };
  return zip([{ name: 'manifest.json', data: J(man) }, { name: 'deck.json', data: J(deck) }].concat(over.extra || []));
}

/* ===================================================================== */
async function deviceB(file) {                    // perangkat lain: hanya punya berkasnya
  const FC = await boot(); await FC.media.ready;
  const u8 = new Uint8Array(fs.readFileSync(file));
  const r = await FC.deckPack.parse(u8);
  if (!r.ok) { console.log(JSON.stringify({ ok: false, error: r.error })); return; }
  const res = await FC.deckPack.install(r.pkg, { title: r.pkg.title });
  const cards = FC.userDecks.cards(res.id).map(c => ({ front: c.front, back: c.back, backSub: c.backSub, example: c.example, exampleMeaning: c.exampleMeaning, type: c.type, fmt: c.fmt, info: c.info, f: !!c.imgF, b: !!c.imgB }));
  const imgs = [];
  for (const c of FC.userDecks.cards(res.id)) for (const k of ['imgF', 'imgB']) if (c[k]) { const x = await FC.media.bytes(c[k]); imgs.push(Buffer.from(x.u8).toString('base64')); }
  console.log(JSON.stringify({ ok: true, res: { added: res.added, skipped: res.skipped, images: res.images }, title: FC.userDecks.get(res.id).title, cards, imgs }));
}

async function main() {
  const FC = await boot(); await FC.media.ready;
  const DP = FC.deckPack, UD = FC.userDecks, M = FC.media;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'akdeck-'));

  /* ----------------------------------------------------------------- 1 */
  sec('1. Deck uji: kartu biasa, berformat, bergambar, dengan informasi tambahan');
  const img1 = png(40, 30, [200, 30, 30]), img2 = webp(3000, 7), img3 = jpeg(5000, 3);
  const id1 = await M.put(new Blob([img1], { type: 'image/png' }), { w: 40, h: 30 });
  const id2 = await M.put(new Blob([img2], { type: 'image/webp' }), { w: 640, h: 480 });
  const id3 = await M.put(new Blob([img3], { type: 'image/jpeg' }), { w: 800, h: 600 });
  const created = UD.create({ title: 'Kosakata kantor', sub: 'Bab 5 ' });
  const D1 = created.id;
  const add = (raw) => { const r = UD.addCard(D1, raw); if (!r.ok) throw new Error(JSON.stringify(r)); return r.card; };
  add({ front: '会社', back: 'かいしゃ', backSub: 'perusahaan' });                                              // biasa
  add({ front: 'ごみ', back: '', backSub: 'sampah', example: 'ごみを捨てます。', exampleMeaning: 'Saya membuang sampah.', type: 'noun' });
  add({ front: '毎日食べる', back: 'まいにちたべる', backSub: 'makan setiap hari', example: '毎日ごはんを食べます。', exampleMeaning: 'Saya makan nasi tiap hari.',
    fmt: { front: [[0, 2, 1 | 8, 1]], backSub: [[6, 8, 2 | 4, 0]], example: [[0, 2, 8, 3]] },
    info: { note: 'Catatan baris 1\nbaris 2', mnemonic: 'Mai-nichi = "my niece"', syn: 'いつも', ant: 'たまに', tags: ['N5', 'kerja', 'n5'], remark: 'dari Bab 5' } });   // berformat + info
  add({ front: '桜', back: 'さくら', backSub: 'sakura', imgF: id1 });                                          // gambar depan
  add({ front: '山', back: 'やま', backSub: 'gunung', imgF: id2, imgB: id3, info: { tags: ['alam'] }, fmt: { backSub: [[0, 6, 1, 0]] } });  // dua gambar + format + info
  add({ front: '川', back: 'かわ', backSub: 'sungai', imgB: id2 });                                            // gambar yang sama dipakai dua kartu
  const orig = UD.cards(D1).map(c => ({ front: c.front, back: c.back, backSub: c.backSub, example: c.example, exampleMeaning: c.exampleMeaning, type: c.type, fmt: c.fmt, info: c.info, imgF: c.imgF, imgB: c.imgB }));
  ok('deck uji punya 6 kartu', UD.cards(D1).length === 6);

  /* ----------------------------------------------------------------- 2 */
  sec('2. Ekspor');
  const ex = await DP.build(D1);
  ok('ekspor berhasil', ex.ok, ex);
  ok('nama berkas .akdeck', ex.name === 'Kosakata-kantor.akdeck', ex.name);
  ok('berkas diawali tanda ZIP (PK)', ex.bytes[0] === 0x50 && ex.bytes[1] === 0x4b);
  ok('laporan: 6 kartu, 3 gambar unik, 5 kartu... (3 bergambar), 2 berformat, 2 berinformasi', ex.report.cards === 6 && ex.report.images === 3 && ex.report.imageCards === 3 && ex.report.formatted === 2 && ex.report.withInfo === 2 && ex.report.missingImages === 0, ex.report);
  const pkgFile = path.join(tmp, ex.name); fs.writeFileSync(pkgFile, ex.bytes);
  const noImg = await DP.build(D1, { images: false });
  ok('ekspor tanpa gambar: lebih kecil, tanpa gambar', noImg.ok && noImg.report.images === 0 && noImg.bytes.length < ex.bytes.length);
  const empty = UD.create({ title: 'Kosong' });
  const exEmpty = await DP.build(empty.id);
  ok('deck kosong tidak diekspor', !exEmpty.ok && /kosong/i.test(exEmpty.error));
  ok('deck tidak dikenal ditolak', !(await DP.build('u_zzzzzzzz')).ok);
  UD.remove(empty.id);

  sec('3. Paket adalah ZIP yang sah (dibuka alat lain)');
  try {
    const t = cp.execFileSync('python3', ['-c', 'import zipfile,sys,json;z=zipfile.ZipFile(sys.argv[1]);print(json.dumps({"bad":z.testzip(),"names":sorted(z.namelist()),"man":json.loads(z.read("manifest.json")),"deck":json.loads(z.read("deck.json"))["cards"][2]}))', pkgFile]).toString();
    const r = JSON.parse(t);
    ok('python zipfile.testzip() bersih', r.bad === null);
    ok('isi paket: manifest, deck, README, 3 gambar', eq(r.names, ['README.txt', 'deck.json', 'images/i0001.png', 'images/i0002.webp', 'images/i0003.jpg', 'manifest.json']), r.names);
    ok('manifest memuat format, versi, hitungan', r.man.format === 'akatsuki-deck' && r.man.version === 1 && r.man.counts.cards === 6 && r.man.counts.images === 3);
    ok('deck.json memuat format teks dan info kartu ke-3', r.deck.fmt && r.deck.info && r.deck.info.tags.length === 2 && r.deck.info.mnemonic.includes('niece'), r.deck);
  } catch (e) { ok('python zipfile tersedia', false, e.message); }
  try { cp.execFileSync('unzip', ['-tq', pkgFile]); ok('unzip -t lolos', true); } catch (e) { ok('unzip -t lolos', false, String(e.stdout || e.message)); }

  /* ----------------------------------------------------------------- 4 */
  sec('4. Impor (perangkat lain hanya membawa berkasnya)');
  const outB = JSON.parse(cp.execFileSync(process.execPath, [__filename, '--device-b', pkgFile], { stdio: ['ignore', 'pipe', 'inherit'] }).toString());
  ok('perangkat B: impor berhasil', outB.ok && outB.res.added === 6 && outB.res.skipped === 0 && outB.res.images === 3, outB);
  ok('judul dipertahankan', outB.title === 'Kosakata kantor');
  const same = orig.every((o, i) => { const c = outB.cards[i]; return c.front === o.front && c.back === o.back && c.backSub === o.backSub && c.example === o.example && c.exampleMeaning === o.exampleMeaning && c.type === o.type && eq(c.fmt, o.fmt) && eq(c.info, o.info) && c.f === !!o.imgF && c.b === !!o.imgB; });
  ok('semua kartu sama persis: teks, bacaan, arti, contoh, jenis, format, informasi', same, outB.cards.map((c, i) => [c.front, eq(c.fmt, orig[i].fmt), eq(c.info, orig[i].info)]));
  const wantSeq =  /* urutan: kartu 4 (depan), kartu 5 (depan, belakang), kartu 6 (belakang) */ [img1, img2, img3, img2].map(u => Buffer.from(u).toString('base64'));
  ok('gambar pulih byte demi byte dan terpasang di sisi yang benar', eq(outB.imgs, wantSeq), outB.imgs.map(s => s.length));
  ok('format teks: rentang & warna sama', eq(outB.cards[2].fmt, orig[2].fmt) && outB.cards[2].fmt.front[0][3] === 1);
  ok('tag: duplikat (n5/N5) sudah digabung', eq(outB.cards[2].info.tags, ['N5', 'kerja']));
  ok('catatan beberapa baris utuh', outB.cards[2].info.note === 'Catatan baris 1\nbaris 2');

  /* ----------------------------------------------------------------- 5 */
  sec('5. Pratinjau, duplikasi, dan tidak menimpa diam-diam');
  const parsed = await DP.parse(ex.bytes);
  ok('parse berhasil, tanpa peringatan', parsed.ok && parsed.pkg.warnings.length === 0, parsed.ok ? parsed.pkg.warnings : parsed);
  const pk = parsed.pkg;
  ok('pratinjau: judul, keterangan, jumlah', pk.title === 'Kosakata kantor' && pk.sub === 'Bab 5' && pk.counts.cards === 6 && pk.counts.images === 3 && pk.counts.imageCards === 3 && pk.counts.formatted === 2 && pk.counts.withInfo === 2 && pk.counts.tags === 3 && pk.counts.withExample === 2, pk.counts);
  ok('pratinjau: ukuran berkas & tanggal ekspor', pk.size === ex.bytes.length && pk.exported > 0 && pk.counts.imageBytes === img1.length + img2.length + img3.length);
  const decksBefore = UD.list().length, mediaBefore = M.stats().count;
  const sim = DP.findSimilar(pk);
  ok('duplikasi terdeteksi: deck asal 100% sama dan bernama sama', sim.length === 1 && sim[0].id === D1 && sim[0].sameName && sim[0].same === 6 && sim[0].pct === 1, sim);
  ok('parse/findSimilar tidak mengubah apa pun', UD.list().length === decksBefore && M.stats().count === mediaBefore);
  ok('judul usulan unik: "Kosakata kantor (2)"', DP.uniqueTitle(pk.title) === 'Kosakata kantor (2)');
  const r2 = await DP.install(pk, { title: DP.uniqueTitle(pk.title) });
  ok('impor ke perangkat yang sudah punya deck: jadi deck BARU', r2.ok && r2.id !== D1 && UD.list().length === decksBefore + 1, r2);
  ok('deck asal tidak berubah (kartu, judul, gambar)', UD.cards(D1).length === 6 && UD.get(D1).title === 'Kosakata kantor' && eq(UD.cards(D1).map(c => c.imgF || ''), orig.map(o => o.imgF || '')));
  ok('gambar hasil impor memakai id BARU (tidak menimpa)', UD.cards(r2.id).filter(c => c.imgF).every(c => !orig.some(o => o.imgF === c.imgF)) && M.stats().count === mediaBefore + 3);
  ok('kartu hasil impor punya id kartu baru (jadwal belajar terpisah)', UD.cards(r2.id)[0]._id.startsWith(r2.id + '.') && UD.cards(r2.id)[0]._id !== UD.cards(D1)[0]._id);
  const r3 = await DP.install(pk, { title: 'Kosakata kantor' });
  ok('nama sama dipilih pengguna: tetap deck baru, deck lama utuh', r3.ok && UD.list().filter(d => d.title === 'Kosakata kantor').length === 2 && UD.cards(D1).length === 6);
  ok('judul kosong ditolak', !(await DP.install(pk, { title: '   ' })).ok);
  const part = UD.create({ title: 'Sebagian', cards: [{ front: '会社', back: 'かいしゃ', backSub: 'perusahaan' }, { front: '山', back: 'やま', backSub: 'gunung' }, { front: 'x', back: 'x', backSub: 'x' }] });
  const sim2 = DP.findSimilar(pk).find(s => s.id === part.id);
  ok('kemiripan sebagian dilaporkan hanya bila >= 50% (2 dari 6 = 33% tidak)', !sim2);
  UD.addCards(part.id, [{ front: '桜', back: 'さくら', backSub: 'sakura' }]);
  ok('3 dari 6 = 50% → ikut diperingatkan', !!DP.findSimilar(pk).find(s => s.id === part.id));

  /* ----------------------------------------------------------------- 6 */
  sec('6. Berkas rusak dan berbahaya');
  const code = async (u8) => { const r = await DP.parse(u8); return r.ok ? 'ok' : r.code; };
  ok('berkas kosong → empty', (await code(new Uint8Array(0))) === 'empty');
  ok('teks biasa bukan paket → notzip', (await code(new TextEncoder().encode('会社 | かいしゃ | perusahaan'))) === 'notzip');
  ok('bukan Uint8Array → read', (await code('abc')) === 'read');
  ok('paket terpotong (separuh) → truncated', (await code(ex.bytes.slice(0, ex.bytes.length >> 1))) === 'truncated');
  ok('paket terpotong 10 byte terakhir → truncated', (await code(ex.bytes.slice(0, ex.bytes.length - 10))) === 'truncated');
  ok('hanya tanda PK (4 byte) → truncated', (await code(new Uint8Array([0x50, 0x4b, 3, 4]))) === 'truncated');
  { const b = ex.bytes.slice(); const k = b.length >> 1; b[k] ^= 0xff; b[k + 1] ^= 0x55; const r = await DP.parse(b); ok('byte di tengah paket rusak → ditolak dengan kode jelas, atau diterima dengan peringatan; tidak crash', r.ok ? r.pkg.warnings.length > 0 : ['crc', 'corrupt', 'json', 'truncated'].includes(r.code), r.ok ? 'ok tanpa peringatan' : r.code); }
  { // gambar rusak (CRC): kartu tetap masuk tanpa gambar itu
    const b = ex.bytes.slice(); const nameAt = Buffer.from(b).indexOf('images/i0002.webp'); const dataAt = nameAt + 'images/i0002.webp'.length + 100; b[dataAt] ^= 0xff;
    const r = await DP.parse(b);
    ok('gambar rusak: paket tetap terbaca, ada peringatan, gambar itu dilepas', r.ok && r.pkg.warnings.some(w => w.code === 'images') && r.pkg.counts.images === 2 && r.pkg.cards.length === 6, r.ok ? r.pkg.warnings : r);
    const inst = await DP.install(r.pkg, { title: 'Sebagian rusak' });
    ok('impor paket dengan gambar rusak: 6 kartu masuk, hanya 2 kartu yang masih bergambar (yang memakai gambar rusak kehilangannya)', inst.ok && inst.added === 6 && UD.cards(inst.id).filter(c => c.imgF || c.imgB).length === 2, inst);
    UD.remove(inst.id);
  }
  ok('tanpa deck.json → missing', (await code(zip([{ name: 'manifest.json', data: J({ format: 'akatsuki-deck', version: 1 }) }]))) === 'missing');
  ok('tanpa manifest.json → missing', (await code(zip([{ name: 'deck.json', data: '{}' }]))) === 'missing');
  ok('ZIP biasa (bukan deck) → missing', (await code(zip([{ name: 'foto.jpg', data: 'x' }, { name: 'catatan.txt', data: 'y' }]))) === 'missing');
  ok('JSON manifest rusak → json', (await code(zip([{ name: 'manifest.json', data: '{rusak' }, { name: 'deck.json', data: '{}' }]))) === 'json');
  ok('deck.json bukan UTF-8 → json', (await code(zip([{ name: 'manifest.json', data: J({ format: 'akatsuki-deck', version: 1 }) }, { name: 'deck.json', data: Buffer.from([0xff, 0xfe, 0xfd]) }]))) === 'json');
  ok('format salah → format', (await code(goodPkg({ man: { format: 'lain', version: 1 } }))) === 'format');
  ok('versi lebih baru → newer (pesan menyuruh memperbarui aplikasi)', (await DP.parse(goodPkg({ man: { format: 'akatsuki-deck', version: 99 } }))).error.includes('Perbarui aplikasi'));
  ok('versi bukan angka → format', (await code(goodPkg({ man: { format: 'akatsuki-deck', version: 'satu' } }))) === 'format');
  ok('deck.json format salah → format', (await code(goodPkg({ deck: { format: 'x', cards: [] } }))) === 'format');
  ok('kartu bukan larik → nocards', (await code(goodPkg({ deck: { format: 'akatsuki-deck', version: 1, cards: 'abc' } }))) === 'nocards');
  ok('kartu kosong → nocards', (await code(goodPkg({ cards: [] }))) === 'nocards');
  ok('semua kartu tidak sah → nocards', (await code(goodPkg({ cards: [{ front: '' }, 5, null, { front: 'a' }] }))) === 'nocards');
  { const r = await DP.parse(goodPkg({ cards: [{ front: '犬', back: 'いぬ', backSub: 'anjing' }, { front: '' }, 7, { front: 'x', backSub: '' }] })); ok('kartu tidak sah dilewati dengan keterangan', r.ok && r.pkg.cards.length === 1 && r.pkg.skipped.length === 3 && r.pkg.warnings.some(w => w.code === 'skipped'), r); }
  { const many = Array.from({ length: 3001 }, (_, i) => ({ front: 'k' + i, back: 'k' + i, backSub: 'a' + i })); ok('3.001 kartu → toomany', (await code(goodPkg({ cards: many }))) === 'toomany');
    const maxed = Array.from({ length: 3000 }, (_, i) => ({ front: 'k' + i, back: 'k' + i, backSub: 'a' + i })); const r = await DP.parse(goodPkg({ cards: maxed })); ok('3.000 kartu (batas) diterima', r.ok && r.pkg.cards.length === 3000); }
  { const r = await DP.parse(goodPkg({ cards: [{ front: '犬', back: 'いぬ', backSub: 'anjing' }, { front: '犬', back: 'いぬ', backSub: 'anjing' }] })); ok('kartu kembar di dalam paket dilewati + peringatan', r.ok && r.pkg.cards.length === 1 && r.pkg.dupInside === 1 && r.pkg.warnings.some(w => w.code === 'dupinside')); }
  { const r = await DP.parse(goodPkg({ man: { format: 'akatsuki-deck', version: 1, counts: { cards: 50 } } })); ok('hitungan manifest tak cocok → peringatan', r.ok && r.pkg.warnings.some(w => w.code === 'count')); }

  sec('7. Keamanan: ZIP berbahaya');
  ok('nama berkas ../ → unsafe', (await code(goodPkg({ extra: [{ name: '../../evil.txt', data: 'x' }] }))) === 'unsafe');
  ok('nama berkas mutlak → unsafe', (await code(goodPkg({ extra: [{ name: '/etc/passwd', data: 'x' }] }))) === 'unsafe');
  ok('nama berkas berisi \\ → unsafe', (await code(goodPkg({ extra: [{ name: 'a\\b.txt', data: 'x' }] }))) === 'unsafe');
  ok('nama berkas ganda → dupname', (await code(zip([{ name: 'manifest.json', data: '{}' }, { name: 'manifest.json', data: '{}' }, { name: 'deck.json', data: '{}' }]))) === 'dupname');
  ok('entri terenkripsi → encrypted', (await code(goodPkg({ extra: [{ name: 'images/x.png', data: 'x', flags: 1 }] }))) === 'encrypted');
  { const b = zip([{ name: 'deck.json', data: 'x' }, { name: 'manifest.json', data: 'y' }]); const dv = new DataView(b.buffer); let i = b.length - 22; const cd = dv.getUint32(i + 16, true); dv.setUint16(cd + 10, 14, true); ok('metode 14 (LZMA) → format', (await code(b)) === 'format'); }
  { const big = Buffer.alloc(4 * 1024 * 1024, 0x41); const b = zip([{ name: 'manifest.json', data: J({ format: 'akatsuki-deck', version: 1 }) }, { name: 'deck.json', data: big, method: 8 }]);
    ok('"zip bomb" (4 MB jadi ±4 KB, rasio > 200x) → bomb', (await code(b)) === 'bomb'); }
  { const b = zip([{ name: 'manifest.json', data: J({ format: 'akatsuki-deck', version: 1 }) }, { name: 'deck.json', data: 'x', usize: 20 * 1024 * 1024 }]); ok('deck.json mengaku 20 MB (> batas) → ditolak sebelum dikembang', ['toobig', 'corrupt'].includes(await code(b)), await code(b)); }
  { const b = zip([{ name: 'manifest.json', data: J({ format: 'akatsuki-deck', version: 1 }) }, { name: 'deck.json', data: 'x', method: 8, usize: 5000 }]); ok('ukuran dikembang tak sesuai pengakuan → corrupt', ['corrupt', 'crc'].includes(await code(b))); }
  { const b = zip([{ name: 'manifest.json', data: J({ format: 'akatsuki-deck', version: 1 }) }, { name: 'deck.json', data: '{"a":1}', crc: 12345 }]); ok('CRC salah → crc', (await code(b)) === 'crc'); }
  { const b = zip([{ name: 'manifest.json', data: J({ format: 'akatsuki-deck', version: 1 }) }, { name: 'deck.json', data: '{}' }]); const dv = new DataView(b.buffer); dv.setUint16(b.length - 22 + 10, 0xffff, true); ok('ZIP64 (jumlah entri 0xFFFF) → format', (await code(b)) === 'format'); }
  { const tooMany = Array.from({ length: 6400 }, (_, i) => ({ name: 'images/a' + i + '.png', data: 'x' })); ok('6.400 entri → toomany', (await code(zip(tooMany))) === 'toomany'); }
  ok('berkas 121 MB → toobig (tanpa dibaca)', (await code(Object.assign(new Uint8Array(121 * 1024 * 1024), { 0: 0x50, 1: 0x4b, 2: 3, 3: 4 }))) === 'toobig');
  ok('entri tak dikenal (README, __MACOSX) diabaikan', (await code(goodPkg({ extra: [{ name: 'README.txt', data: 'hai' }, { name: '__MACOSX/._deck.json', data: 'x' }, { name: 'folder/', data: '' }] }))) === 'ok');

  sec('8. Keamanan: isi kartu dan gambar');
  { const html = '<img src=x onerror=alert(1)>'; const r = await DP.parse(goodPkg({ cards: [{ front: html, back: 'x', backSub: '<script>alert(1)</script>', fmt: { front: [[0, 9999, 255, 99], 'x', [-5, 3, 1], null, [0, 3, 'a']] }, info: { note: { toString: 'x' }, tags: [1, {}, '#ok'] } }] }));
    ok('HTML di kartu tetap teks biasa (tidak dijalankan: aplikasi hanya memasang sebagai teks/escape)', r.ok && r.pkg.cards[0].front === html && FC.richText.html(r.pkg.cards[0].front, r.pkg.cards[0].fmt && r.pkg.cards[0].fmt.front).indexOf('<img') < 0);
    ok('rentang format tidak sah dibersihkan', r.ok && (!r.pkg.cards[0].fmt || r.pkg.cards[0].fmt.front.every(x => x[0] >= 0 && x[1] <= html.length && x[3] >= 0 && x[3] < 5)), r.ok && r.pkg.cards[0].fmt);
    ok('info berbentuk aneh dibersihkan (objek dibuang, angka jadi teks, # di depan tag dibuang)', r.ok && eq(r.pkg.cards[0].info, { tags: ['1', 'ok'] }), r.ok && r.pkg.cards[0].info); }
  { const long = 'あ'.repeat(5000); const r = await DP.parse(goodPkg({ cards: [{ front: long, back: long, backSub: long, example: long }] })); ok('teks kepanjangan dipotong sesuai batas', r.ok && r.pkg.cards[0].front.length === UD.LIMITS.front && r.pkg.cards[0].backSub.length === UD.LIMITS.backSub); }
  { const r = await DP.parse(goodPkg({ cards: [{ front: 'a\u0000b\u202ec', back: 'x', backSub: 'y\u200bz' }] })); ok('karakter kontrol dan pembalik arah dibuang', r.ok && r.pkg.cards[0].front === 'abc' && r.pkg.cards[0].backSub === 'yz'); }
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  { const r = await DP.parse(goodPkg({ cards: [{ front: 'a', back: 'a', backSub: 'b', img: { f: 'i1' } }], images: { i1: { file: 'images/i1.png' } }, extra: [{ name: 'images/i1.png', data: svg }] }));
    ok('SVG berkedok .png ditolak dari isinya (magic bytes), kartu tetap masuk tanpa gambar', r.ok && r.pkg.counts.images === 0 && r.pkg.warnings.some(w => w.code === 'images' && /bukan gambar/.test(w.text)), r.ok ? r.pkg.warnings : r); }
  { const r = await DP.parse(goodPkg({ cards: [{ front: 'a', back: 'a', backSub: 'b', img: { f: 'i1', b: 'tidakada' } }], images: { i1: { file: 'images/i1.png' } } })); ok('gambar dirujuk tetapi tidak ada di paket → peringatan, kartu tetap masuk', r.ok && r.pkg.cards.length === 1 && r.pkg.counts.images === 0 && r.pkg.warnings.some(w => w.code === 'images')); }
  { const r = await DP.parse(goodPkg({ cards: [{ front: 'a', back: 'a', backSub: 'b', img: { f: 'i1' } }], images: { i1: { file: '../../x.png' } } })); ok('indeks gambar menunjuk jalur berbahaya → diabaikan', r.ok && r.pkg.counts.images === 0); }
  { const big = Buffer.alloc(2 * 1024 * 1024 + 10, 0); big[0] = 0xff; big[1] = 0xd8; big[2] = 0xff; const r = await DP.parse(goodPkg({ cards: [{ front: 'a', back: 'a', backSub: 'b', img: { f: 'i1' } }], images: { i1: { file: 'images/i1.jpg' } }, extra: [{ name: 'images/i1.jpg', data: big }] })); ok('gambar > 2 MB ditolak', r.ok && r.pkg.counts.images === 0 && r.pkg.warnings.some(w => /terlalu besar/.test(w.text)), r.ok ? r.pkg.warnings : r); }
  { const gif = Buffer.from('GIF89a' + 'x'.repeat(50)); const r = await DP.parse(goodPkg({ cards: [{ front: 'a', back: 'a', backSub: 'b', img: { f: 'i1' } }], images: { i1: { file: 'images/i1.gif' } }, extra: [{ name: 'images/i1.gif', data: gif }] })); ok('GIF/BMP tidak diterima dari paket (hanya WebP, JPEG, PNG)', r.ok && r.pkg.counts.images === 0); }
  { const r = await DP.parse(goodPkg({ cards: [{ front: 'a', back: 'a', backSub: 'b', img: { f: 'i1' } }], images: { i1: { file: 'images/i1.png', w: 1e12, h: -5 } }, extra: [{ name: 'images/i1.png', data: png(4, 4, [1, 2, 3]) }, { name: 'images/tak-dipakai.png', data: png(4, 4, [9, 9, 9]) }] })); ok('gambar sah diterima; gambar yang tak dirujuk diabaikan; ukuran aneh dijepit', r.ok && r.pkg.counts.images === 1 && r.pkg.images.get('i1').w === 20000 && r.pkg.images.get('i1').h === 0); }

  sec('9. Impor atomik: gagal di tengah → tidak ada deck setengah jadi, gambar dibersihkan');
  { const r = await DP.parse(ex.bytes), before = M.stats().count, decks0 = UD.list().length, orgAdd = M.addImported; let n = 0;
    M.addImported = function (u8, meta) { if (++n === 2) return Promise.reject(new Error('Penyimpanan perangkat penuh.')); return orgAdd.call(M, u8, meta); };
    const res = await DP.install(r.pkg, { title: 'Gagal tengah' }); M.addImported = orgAdd;
    ok('install gagal dengan pesan jelas', !res.ok && /penuh/.test(res.error), res);
    ok('tidak ada deck baru', UD.list().length === decks0 && !UD.list().some(d => d.title === 'Gagal tengah'));
    ok('gambar yang sudah masuk dibuang lagi', M.stats().count === before, [M.stats().count, before]); }
  { const r = await DP.parse(ex.bytes), org = FC.store.setKv; let first = true;
    FC.store.setKv = function (k, v) { if (first && /^ud:/.test(k)) { first = false; return Promise.reject(new Error('quota')); } return org.call(FC.store, k, v); };
    const before = M.stats().count, decks0 = UD.list().length, res = await DP.install(r.pkg, { title: 'Gagal simpan' }); FC.store.setKv = org;
    ok('gagal menulis deck: impor dibatalkan, deck dilepas, gambar dibuang', !res.ok && UD.list().length === decks0 && M.stats().count === before, res); }
  { const r = await DP.parse(ex.bytes); const keep = UD.list().map(d => d.id); const made = [];
    for (let i = UD.list().length; i < UD.LIMITS.decks; i++) made.push(UD.create({ title: 'isi ' + i }).id);
    const res = await DP.install(r.pkg, { title: 'Melebihi' }); ok('batas 100 deck ditolak dengan pesan', !res.ok && /100/.test(res.error), res);
    made.forEach(id => UD.remove(id)); }

  sec('10. Pembaca ZIP dari alat lain (deflate sungguhan) dan inflate murni JS');
  { const dir = path.join(tmp, 'x'); fs.mkdirSync(dir); cp.execFileSync('unzip', ['-q', pkgFile, '-d', dir]);
    const out = path.join(tmp, 'ulang.zip'); cp.execFileSync('zip', ['-q', '-r', '-9', out, '.'], { cwd: dir });
    const r = await DP.parse(new Uint8Array(fs.readFileSync(out))); ok('paket dikemas ulang dengan `zip -9` (deflate) tetap terbaca utuh', r.ok && r.pkg.counts.cards === 6 && r.pkg.counts.images === 3, r.ok ? '' : r); }
  { const rnd = Buffer.from(Array.from({ length: 70000 }, (_, i) => (i * 2654435761 >>> 24) & 255)), txt = Buffer.from(J(Array.from({ length: 3000 }, (_, i) => ({ front: '犬' + i, back: 'いぬ', backSub: 'anjing ' + i })))), rep = Buffer.alloc(100000, 'ab');
    const samples = { acak: rnd, teks: txt, berulang: rep, kosong: Buffer.alloc(0), satu: Buffer.from('a') };
    for (const [nm, buf] of Object.entries(samples)) for (const lvl of [0, 1, 9]) {
      const z = zlib.deflateRawSync(buf, { level: lvl }); let good = false;
      try { good = Buffer.from(DP._inflateJs(new Uint8Array(z), buf.length)).equals(buf); } catch (e) { good = e.message; }
      ok('inflate JS: ' + nm + ' level ' + lvl, good === true, good);
    }
    const fixed = zlib.deflateRawSync(Buffer.from('halo halo halo'), { strategy: zlib.constants.Z_FIXED }); ok('inflate JS: blok Huffman tetap', Buffer.from(DP._inflateJs(new Uint8Array(fixed), 14)).toString() === 'halo halo halo');
    let threw = false; try { DP._inflateJs(new Uint8Array(zlib.deflateRawSync(txt)), 10); } catch (e) { threw = true; } ok('inflate JS: keluaran melebihi ukuran yang diumumkan → galat', threw);
    threw = false; try { DP._inflateJs(new Uint8Array(zlib.deflateRawSync(txt)).slice(0, 100), txt.length); } catch (e) { threw = true; } ok('inflate JS: data terpotong → galat', threw);
    threw = false; try { DP._inflateJs(new Uint8Array(Array.from({ length: 200 }, (_, i) => (i * 97 + 13) & 255)), 1000); } catch (e) { threw = true; } ok('inflate JS: sampah acak → galat, bukan macet', threw);
    // paket dengan CompressionStream dimatikan: ditulis tanpa kompresi, tetap terbaca; dan dibaca dengan inflate JS bila DecompressionStream dimatikan
    const CS = globalThis.CompressionStream, DS = globalThis.DecompressionStream;
    globalThis.CompressionStream = undefined; const plain = await DP.build(D1); globalThis.CompressionStream = CS;
    ok('tanpa CompressionStream: paket tetap dibuat (tanpa kompresi) dan sah', plain.ok && (await DP.parse(plain.bytes)).ok && plain.bytes.length > ex.bytes.length - 1);
    globalThis.DecompressionStream = undefined; const viaJs = await DP.parse(ex.bytes); globalThis.DecompressionStream = DS;
    ok('tanpa DecompressionStream: paket terkompresi dibaca lewat inflate JS', viaJs.ok && viaJs.pkg.counts.cards === 6); }

  sec('11. Format lama tetap utuh: teks, CSV, Tab, tabel Markdown, ekspor teks');
  { const t1 = UD.parseText('# Deck: Tes lama\n会社 | かいしゃ | perusahaan\nごみ | ごみ | sampah\n食べる | たべる | makan | 毎日ごはんを食べます。 | Saya makan nasi setiap hari. | verb\n');
    ok('teks | : 3 kartu, judul dari # Deck', t1.cards.length === 3 && t1.title === 'Tes lama' && t1.cards[2].type === 'verb' && t1.cards[2].example.startsWith('毎日'));
    const t2 = UD.parseText('Kanji;Hiragana;Arti\n犬;いぬ;anjing\n猫;ねこ;kucing\n'); ok('CSV titik koma + judul kolom dilewati', t2.cards.length === 2 && t2.delimiter === ';' && t2.cards[1].backSub === 'kucing');
    const t3 = UD.parseText('犬\tいぬ\tanjing\n猫\tねこ\tkucing\n'); ok('Tab (salinan Excel)', t3.cards.length === 2 && t3.delimiter === 'tab');
    const t4 = UD.parseText('| 犬 | いぬ | anjing |\n|---|---|---|\n| 猫 | ねこ | kucing |\n'); ok('tabel Markdown', t4.cards.length === 2);
    const t5 = UD.parseText('犬,いぬ,"anjing, hewan"\n'); ok('CSV koma dengan kutipan', t5.cards.length === 1 && t5.cards[0].backSub === 'anjing, hewan');
    const c = UD.create({ title: 'Teks lama', cards: t1.cards }); ok('UD.create dengan kartu hasil parseText', c.ok && c.added === 3);
    const txt = UD.toText(c.id); ok('UD.toText (ekspor teks lama) masih menghasilkan teks yang bisa ditempel lagi', txt.startsWith('# Deck: Teks lama') && UD.parseText(txt).cards.length === 3);
    ok('UD.fileName lama (.txt) tidak berubah', UD.fileName(c.id) === 'Teks-lama.txt' && UD.fileName(c.id, '.akdeck') === 'Teks-lama.akdeck');
    ok('berkas teks dikenali sebagai teks, paket sebagai paket', DP.kindOf(new TextEncoder().encode('犬 | いぬ | anjing')) === 'text' && DP.kindOf(ex.bytes) === 'package' && DP.kindOf(new Uint8Array([1, 0, 2, 0])) === 'binary'); }

  sec('12. Ekspor memakai data yang rusak/hilang');
  { const dd = UD.create({ title: 'Gambar hilang' }).id; UD.addCard(dd, { front: 'a', back: 'a', backSub: 'b', imgF: id1 }); UD.addCard(dd, { front: 'c', back: 'c', backSub: 'd', imgF: 'm_hilang0000' });
    const r = await DP.build(dd); ok('gambar yang hilang dari penyimpanan: ekspor tetap jalan, jumlahnya dilaporkan', r.ok && r.report.images === 1 && r.report.missingImages === 1, r.ok && r.report);
    const p = await DP.parse(r.bytes); ok('hasilnya sah dan memuat kedua kartu', p.ok && p.pkg.cards.length === 2); }

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('\n' + (fail ? 'GAGAL: ' + fail + ' pemeriksaan gagal, ' + pass + ' lolos.' : 'LOLOS: ' + pass + ' pemeriksaan.'));
  process.exit(fail ? 1 : 0);
}

if (process.argv[2] === '--device-b') deviceB(process.argv[3]).catch(e => { console.log(JSON.stringify({ ok: false, error: String(e && e.stack || e) })); process.exit(1); });
else main().catch(e => { console.error(e); process.exit(2); });
