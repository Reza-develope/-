#!/usr/bin/env node
'use strict';
/* =====================================================================
   tools/test-cardpreview.js — uji logika "Pratinjau kartu" tanpa browser:
   • CP.toCard memakai aturan pembersihan yang sama dengan penyimpanan (UD.check / UD.cleanInfo), tanpa mengubah deck
   • FC.face.parts: tanpa opts hasilnya sama seperti sebelum fitur ini; mode pratinjau mengisi kolom kosong dengan keterangan
     redup, memaksa contoh kalimat tampil, dan tidak pernah memuat HTML dari isian pengguna
   • pratinjau tidak menulis ke penyimpanan
   Pakai:  TZ=Asia/Jakarta node tools/test-cardpreview.js     (tampilan sungguhan: python3 tools/qa-cardpreview.py)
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
const CORE = ['js/core/util.js', 'js/core/fsrs.js', 'js/core/scheduler.js', 'js/core/store.js', 'js/core/data.js', 'js/core/session.js', 'js/core/userdecks.js', 'js/core/furigana-data.js', 'js/core/furigana.js', 'js/ui/cardface.js', 'js/ui/cardpreview.js'];

let pass = 0, fail = 0;
const ok = (c, name, info) => { if (c) pass++; else { fail++; console.log('  GAGAL ' + name + (info !== undefined ? ' → ' + JSON.stringify(info) : '')); } };

(async () => {
  const warn = console.warn; console.warn = (m, ...r) => { if (!/\[store\] Penyimpanan browser/.test(String(m))) warn(m, ...r); };
  for (const f of CORE) require(path.join(ROOT, f));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/manifest.js'), 'utf8'));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/locks.js'), 'utf8'));
  await FC.store.ready; console.warn = warn; FC.data.init();
  const CP = FC.cardPreview, F = FC.face, UD = FC.userDecks;
  FC.store.set('furigana', false);

  console.log('== toCard');
  let c = CP.toCard({});
  ok(c.front === '' && c.backSub === '' && !c.info && !c.imgF, 'kosong → kartu kosong tanpa galat', c);
  c = CP.toCard({ front: '  犬 ', back: '', backSub: 'anjing' });
  ok(c.front === '犬' && c.back === '' && c.backSub === 'anjing', 'kanji tanpa bacaan: bacaan tetap kosong (tidak dikarang)', c);
  c = CP.toCard({ front: 'ごみ', back: '', backSub: 'sampah' });
  ok(c.back === 'ごみ', 'kana murni: bacaan = tulisan (sama seperti saat disimpan)', c);
  c = CP.toCard({ front: '犬', backSub: 'anjing', example: '犬が好きです。', exampleMeaning: 'Saya suka anjing.', type: 'noun', imgF: 'bukan-id', imgB: 5 });
  ok(c.example && c.exampleMeaning && c.type === 'noun', 'contoh, arti contoh, jenis kata terbawa');
  ok(c.imgF === undefined && c.imgB === undefined, 'id gambar yang tidak sah dibuang');
  c = CP.toCard({ front: 'x', backSub: 'y', info: { note: '  catatan ', mnemonic: '', tags: ['N5', 'n5', ' ', 'baru'] } });
  ok(JSON.stringify(c.info) === JSON.stringify({ note: 'catatan', tags: ['N5', 'baru'] }), 'info dibersihkan seperti saat menyimpan', c.info);
  c = CP.toCard({ front: 'x', backSub: 'y', info: { note: '', tags: [] } });
  ok(c.info === undefined, 'info kosong tidak membuat properti info');
  c = CP.toCard({ front: 'a'.repeat(500), backSub: 'y' });
  ok(c.front.length === UD.LIMITS.front, 'teks terlalu panjang dipotong sesuai batas');
  const before = JSON.stringify(UD.list());
  CP.toCard({ front: '犬', backSub: 'anjing' });
  ok(JSON.stringify(UD.list()) === before && UD.list().length === 0, 'toCard tidak membuat/menambah deck apa pun');

  console.log('== FC.face.parts: perilaku lama tidak berubah');
  const card = { front: '会社', back: 'かいしゃ', backSub: 'perusahaan', example: '会社に行きます。', exampleMeaning: 'Pergi ke kantor.' };
  FC.store.set('showExample', false);
  let p = F.parts(card, 'f');
  ok(p.example === '', 'tanpa opts + pengaturan contoh mati: contoh tidak tampil (seperti dulu)');
  FC.store.set('showExample', true);
  p = F.parts(card, 'f');
  ok(p.example.indexOf('hl') > 0 && p.q.html === '会社' && p.a.html === 'かいしゃ' && p.aSub.html === 'perusahaan', 'tanpa opts: isi sama seperti dulu', p);
  p = F.parts({ front: '', back: '', backSub: '' }, 'f');
  ok(p.q.html === '' && p.a.html === '' && p.aSub.html === '', 'tanpa opts: kolom kosong tetap kosong (layar belajar tak berubah)', p);

  console.log('== FC.face.parts: mode pratinjau');
  FC.store.set('showExample', false);
  p = F.parts(card, 'f', { preview: true });
  ok(p.example.indexOf('Contoh penggunaan') > 0 && p.example.indexOf('<mark class="hl">') > 0, 'contoh + sorotan tampil walau pengaturan contoh mati');
  p = F.parts({ front: '', back: '', backSub: '' }, 'f', { preview: true });
  ok(/face-ph/.test(p.q.html) && /face-ph/.test(p.a.html) && /face-ph/.test(p.aSub.html), 'semua kolom kosong → keterangan redup', p);
  ok(p.q.empty && p.q.size === 's5' && !p.q.jp, 'keterangan depan: huruf kecil, bukan huruf kanji besar');
  p = F.parts({ front: '犬', back: '', backSub: '' }, 'f', { preview: true });
  ok(p.q.html === '犬' && /Cara baca belum diisi/.test(p.a.html) && /Arti belum diisi/.test(p.aSub.html), 'sebagian terisi: hanya yang kosong diberi keterangan', p);
  p = F.parts({ front: '犬', back: 'いぬ', backSub: '' }, 'r', { preview: true });
  ok(/Arti belum diisi/.test(p.q.html), 'arah ID→JP: sisi depan = arti, kosong → keterangan', p.q);
  p = F.parts({ front: '<img src=x onerror=alert(1)>', back: '', backSub: '<b>x</b>' }, 'f', { preview: true });
  ok(p.q.html.indexOf('<img') < 0 && p.aSub.html.indexOf('<b>') < 0, 'HTML dari isian pengguna di-escape di pratinjau', p);
  p = F.parts({ front: 'x', backSub: 'y', example: '<script>alert(1)</script>犬<ruby>犬<rt>いぬ</rt></ruby>' }, 'f', { preview: true });
  ok(p.example.indexOf('<script') < 0 && p.example.indexOf('<ruby>') >= 0, 'contoh: tag selain ruby/rt dilucuti', p.example);

  console.log('\n' + (fail ? 'GAGAL' : 'LULUS') + ' — ' + pass + ' lulus, ' + fail + ' gagal');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
