#!/usr/bin/env node
'use strict';
/* =====================================================================
   tools/test-userparts-ui.js — uji tampilan "part di dalam satu deck" TANPA browser:
   js/ui/decks.js dan js/ui/mydecks.js yang ASLI dijalankan di DOM tiruan kecil, dengan penyimpanan, data, sesi, dan deck-pengguna asli.
   • lembar deck buatan sendiri: baris "Bagi jadi part" → dialog (stepper, ringkasan ukuran part) → deck dibagi; daftar "Bagian" muncul
   • daftar "Bagian" berisi Part 1…n seperti deck bawaan; membuka sebuah part = lembar deck biasa (tanpa Edit/Hapus), tombol Belajar memakai id part
   • Urungkan, Atur part (bagi ulang / satukan lagi), baris di daftar Deck Saya ("n bagian", tanpa deck baru bernama Part 1,2,3)
   • tempel banyak kartu / impor dari teks: "Bagi jadi part" menghasilkan SATU deck (deck baru maupun deck kosong), bukan banyak deck
   Pakai:  node tools/test-userparts-ui.js        (tampilan piksel sungguhan butuh browser; lihat README)
   ===================================================================== */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
global.window = globalThis;
const LS = new Map();
global.localStorage = { getItem: k => (LS.has(k) ? LS.get(k) : null), setItem: (k, v) => LS.set(k, String(v)), removeItem: k => LS.delete(k), key: i => Array.from(LS.keys())[i], get length() { return LS.size; } };

/* ---------- DOM tiruan kecil (cukup untuk U.h, decks.js, mydecks.js) ---------- */
class TextNode { constructor(t) { this.nodeType = 3; this.textContent = String(t); this.parentNode = null; } }
class El {
  constructor(tag) {
    this.nodeType = 1; this.tagName = String(tag).toUpperCase(); this.children = []; this.attrs = {}; this.listeners = {}; this.className = ''; this.dataset = {};
    this.style = { setProperty(k, v) { this[k] = v; } }; this.hidden = false; this.parentNode = null; this.id = ''; this.scrollTop = 0; this._text = ''; this.html = ''; this.value = ''; this.disabled = false;
    const self = this;
    this.classList = {
      _s() { return new Set(self.className.split(/\s+/).filter(Boolean)); },
      add(...c) { const s = this._s(); c.forEach(x => s.add(x)); self.className = Array.from(s).join(' '); },
      remove(...c) { const s = this._s(); c.forEach(x => s.delete(x)); self.className = Array.from(s).join(' '); },
      contains(c) { return this._s().has(c); },
      toggle(c, force) { const on = force === undefined ? !this.contains(c) : !!force; on ? this.add(c) : this.remove(c); return on; }
    };
  }
  get firstChild() { return this.children[0] || null; }
  get lastChild() { return this.children[this.children.length - 1] || null; }
  get isConnected() { return true; }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(' '); }
  set textContent(v) { this.children = []; this._text = String(v); }
  set innerHTML(v) { this.html = String(v); this.children = []; }
  get innerHTML() { return this.html; }
  appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = this; this.children.push(c); return c; }
  removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parentNode = null; return c; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
  removeEventListener(ev, fn) { this.listeners[ev] = (this.listeners[ev] || []).filter(f => f !== fn); }
  dispatch(ev) { (this.listeners[ev] || []).slice().forEach(fn => fn.call(this, { type: ev, target: this, key: '', preventDefault() {}, stopPropagation() {} })); }
  click() { if (this.disabled) return; this.dispatch('click'); }
  focus() {} blur() {} select() {} setSelectionRange() {} scrollIntoView() {} getBoundingClientRect() { return { top: 0, left: 0, width: 0, height: 0 }; }
  querySelectorAll(sel) {
    const segs = sel.trim().split(/\s+/);
    if (segs.length > 1) { let cur = [this]; segs.forEach(sg => { const nx = []; cur.forEach(n => n.querySelectorAll(sg).forEach(x => { if (nx.indexOf(x) < 0) nx.push(x); })); cur = nx; }); return cur; }
    const parts = sel.match(/^([a-z0-9-]*)((?:\.[\w-]+)*)$/i); if (!parts) throw new Error('selektor tak didukung: ' + sel);
    const tag = parts[1].toUpperCase(), cls = parts[2].split('.').filter(Boolean), out = [];
    const walk = n => n.children.forEach(c => { if (c.nodeType === 1) { if ((!tag || c.tagName === tag) && cls.every(k => c.classList.contains(k))) out.push(c); walk(c); } });
    walk(this); return out;
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}
global.requestAnimationFrame = fn => setTimeout(fn, 0); global.cancelAnimationFrame = id => clearTimeout(id);
global.document = {
  head: { appendChild() {} }, createElement: t => new El(t), createTextNode: t => new TextNode(t), createDocumentFragment: () => new El('fragment'),
  addEventListener() {}, removeEventListener() {}, getElementById: () => null
};
const all = (root, pred) => { const out = []; const walk = n => (n.children || []).forEach(c => { if (c.nodeType === 1) { if (pred(c)) out.push(c); walk(c); } }); walk(root); return out; };
const byClass = (root, c) => all(root, e => e.classList.contains(c));
const textOf = e => e.textContent.replace(/\s+/g, ' ').trim();
const byLabel = (root, label) => all(root, e => e.attrs['aria-label'] === label)[0] || null;
const btnWith = (root, text) => all(root, e => e.tagName === 'BUTTON' && textOf(e) === text)[0] || null;
const rowTitled = (root, title) => { const t = all(root, e => e.classList.contains('row-title') && textOf(e) === title)[0]; let n = t; while (n && !(n.tagName === 'BUTTON' && n.classList.contains('row'))) n = n.parentNode; return n || null; };

let pass = 0, fail = 0; const bad = [];
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; bad.push(name + (info !== undefined ? ' → ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); } };
const wait = ms => new Promise(r => setTimeout(r, ms));
const J = x => JSON.stringify(x);

(async () => {
  const warn = console.warn; console.warn = (m, ...r) => { if (!/\[store\] Penyimpanan browser/.test(String(m))) warn(m, ...r); };
  for (const f of ['js/core/util.js', 'js/core/fsrs.js', 'js/core/scheduler.js', 'js/core/store.js', 'js/core/i18n.js', 'js/core/data.js', 'js/core/session.js', 'js/core/userdecks.js', 'js/core/cardsearch.js']) require(path.join(ROOT, f));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/manifest.js'), 'utf8'));
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/locks.js'), 'utf8'));
  await FC.store.ready; console.warn = warn;
  const U = FC.util, UD = FC.userDecks, D = FC.data; D.init();

  /* ---------- tiruan bagian lain aplikasi (hanya yang disentuh decks.js / mydecks.js) ---------- */
  const open = [], toasts = [], studyCalls = [];
  const mkLayer = kind => { const L = { kind, el: new El('div'), closed: false, onClose: null, close() { if (this.closed) return; this.closed = true; const i = open.indexOf(this); if (i >= 0) open.splice(i, 1); if (this.onClose) this.onClose(); } }; open.push(L); return L; };
  FC.bus = { on() { return () => {}; }, emit() {} };
  FC.app = { register() {}, current: () => 'decks', go() {} };
  FC.study = { start(scope) { studyCalls.push(['start', scope]); }, cram(scope) { studyCalls.push(['cram', scope]); }, cardInfo() {} };
  FC.ui = {
    h: U.h, icon: () => '', iconEl: (name, cls) => { const e = new El('span'); e.classList.add('ico'); e.attrs['data-icon'] = name; return e; },
    layer(kind, build, onClose) { const L = mkLayer(kind); L.onClose = onClose; build(L); return L; },
    sheet(opts, onClose) { const L = mkLayer('sheet'); L.onClose = onClose; L.opts = opts; L.el.appendChild(U.h('div.sheet', U.h('h2.sheet-title', opts.title || ''), opts.sub ? U.h('p.sheet-sub', opts.sub) : null, opts.body)); return L; },
    layers: () => open.slice(), topLayer: () => open[open.length - 1] || null,
    fullBar: o => U.h('div.fullbar', U.h('button.btn.btn-icon', { type: 'button', 'aria-label': o.backLabel || 'Kembali', onclick: o.onBack }, new El('span')), U.h('div.fullbar-title', U.h('div.t', { text: o.title || '' }), o.sub ? U.h('div.s', { text: o.sub }) : null), U.h('div.fullbar-actions', o.actions || [])), furiButton: () => U.h('button.furi-mini'),
    toast(msg, opts) { toasts.push({ msg, opts: opts || {} }); }, confirm: () => Promise.resolve(true), askPassword: () => Promise.resolve(true),
    tier: t => U.h('span.tier', String(t)), starButton: () => U.h('button.star')
  };
  for (const f of ['js/core/richtext.js', 'js/core/media.js', 'js/core/furigana-data.js', 'js/core/furigana.js', 'js/ui/cardface.js', 'js/ui/cardpreview.js', 'js/ui/richedit.js', 'js/ui/cardmanage.js', 'js/ui/decks.js', 'js/ui/mydecks.js']) require(path.join(ROOT, f));
  const DU = FC.decksUI, MD = FC.myDecks;
  FC.store.patch({ newPerDay: 20, revPerDay: 200, dir: 'f' });
  const mk = (n, pfx) => Array.from({ length: n }, (_, i) => ({ front: pfx + i, back: 'b' + i, backSub: 'arti ' + i }));
  const lastToast = () => toasts[toasts.length - 1];
  const top = () => open[open.length - 1];

  /* ---------- 1. lembar deck biasa (belum dibagi): ada baris "Bagi jadi part", belum ada daftar Bagian ---------- */
  const N4 = UD.create({ title: 'N4 uji', sub: 'Tambahan', cards: mk(40, 'k') }).id;
  DU.openDeck(N4); await wait(30);
  let sheet = top(), body = sheet && sheet.opts.body;
  ok('lembar deck terbuka: judul "N4 uji", keterangan "Tambahan"', !!sheet && sheet.opts.title === 'N4 uji' && sheet.opts.sub === 'Tambahan');
  ok('deck belum dibagi: ada baris "Edit deck" dan "Bagi jadi part", belum ada daftar "Bagian"', !!rowTitled(body, 'Edit deck') && !!rowTitled(body, 'Bagi jadi part') && !all(body, e => e.classList.contains('subhead') && textOf(e) === 'Bagian').length, textOf(body).slice(0, 200));
  ok('baris "Bagi jadi part" menjelaskan fungsinya', /di dalam deck ini/.test(textOf(rowTitled(body, 'Bagi jadi part'))));

  /* ---------- 2. dialog Bagi jadi part ---------- */
  rowTitled(body, 'Bagi jadi part').click();
  const dlg = top(), dbody = dlg.opts.body;
  ok('dialog: judul "Bagi jadi part", sub = nama deck, bawaan 3 part (40 kartu → 14/13/13)', dlg.opts.title === 'Bagi jadi part' && dlg.opts.sub === 'N4 uji' && /Part 1: 14 kartu · Part 2–3: 13 kartu/.test(textOf(dbody)), textOf(dbody));
  ok('dialog: tombol utama "Bagi jadi 3 part", penjelasan "di dalam deck ini" (bukan deck baru)', !!btnWith(dbody, 'Bagi jadi 3 part') && /di dalam deck ini/.test(textOf(dbody)) && !/deck sendiri/.test(textOf(dbody)));
  byLabel(dbody, 'Tambah jumlah part').click();
  ok('dialog: tombol + → 4 part (10/10/10/10), ringkasan ikut berubah', !!btnWith(dbody, 'Bagi jadi 4 part') && /Part 1–4: 10 kartu/.test(textOf(dbody)), textOf(dbody));
  const inp = all(dbody, e => e.tagName === 'INPUT')[0]; inp.value = '999'; inp.dispatch('change');
  ok('dialog: angka dibatasi jumlah kartu dan batas part (maks 20)', inp.value === '20' && !!btnWith(dbody, 'Bagi jadi 20 part'), inp.value);
  inp.value = '4'; inp.dispatch('change');
  const decksBefore = UD.totals().decks;
  btnWith(dbody, 'Bagi jadi 4 part').click();
  ok('terapkan: dialog menutup, deck TETAP satu (tidak ada deck baru), 4 part terbentuk', dlg.closed && UD.totals().decks === decksBefore && UD.partsInfo(N4).count === 4 && J(UD.partsInfo(N4).list.map(p => p.count)) === J([10, 10, 10, 10]));
  ok('terapkan: toast "Deck dibagi jadi 4 part" dengan tombol Urungkan', /dibagi jadi 4 part/.test(lastToast().msg) && lastToast().opts.action.label === 'Urungkan');
  const splitToast = lastToast();
  await wait(30);

  /* ---------- 3. lembar deck sekarang memuat daftar Bagian (seperti deck bawaan) ---------- */
  body = sheet.opts.body;
  const subhead = all(body, e => e.classList.contains('subhead') && textOf(e) === 'Bagian')[0];
  ok('lembar deck dimuat ulang sendiri: muncul judul "Bagian"', !!subhead);
  const titles = byClass(body, 'row-title').map(textOf);
  ok('daftar Bagian: Part 1, Part 2, Part 3, Part 4 (urut, tepat sekali)', ['Part 1', 'Part 2', 'Part 3', 'Part 4'].every(t => titles.filter(x => x === t).length === 1), titles);
  ok('tiap part menampilkan "10 kartu"', ['Part 1', 'Part 2', 'Part 3', 'Part 4'].every(t => /10 kartu/.test(textOf(rowTitled(body, t)))), textOf(rowTitled(body, 'Part 1')));
  ok('baris pengatur sekarang bernama "Atur part" dan menyebut "4 part"', !!rowTitled(body, 'Atur part') && /4 part/.test(textOf(rowTitled(body, 'Atur part'))) && !rowTitled(body, 'Bagi jadi part'));
  ok('statistik lembar deck induk tetap untuk SEMUA kartu (Total 40)', byClass(body, 'dstat-n').map(textOf).join() === '40,0,0,40', byClass(body, 'dstat-n').map(textOf));

  /* ---------- 4. membuka sebuah part = lembar deck biasa, tanpa Edit/Hapus ---------- */
  rowTitled(body, 'Part 2').click(); await wait(30);
  const psheet = top(), pbody = psheet.opts.body;
  ok('lembar Part 2: judul "Part 2", keterangan = nama deck induk', psheet.opts.title === 'Part 2' && psheet.opts.sub === 'N4 uji', [psheet.opts.title, psheet.opts.sub]);
  ok('lembar Part 2: Baru 10, Total 10', byClass(pbody, 'dstat-n').map(textOf).join() === '10,0,0,10', byClass(pbody, 'dstat-n').map(textOf));
  ok('lembar Part 2: tidak ada Edit deck / Bagi jadi part / Hapus deck / Bagikan (itu hanya di deck induk)', !rowTitled(pbody, 'Edit deck') && !rowTitled(pbody, 'Atur part') && !btnWith(pbody, 'Hapus deck') && !all(pbody, e => /Hapus deck|Bagikan deck/.test(textOf(e)) && e.tagName === 'BUTTON').length);
  ok('lembar Part 2: Belajar, Latihan bebas, Ikut sesi harian, Daftar kartu ada; tidak ada daftar Bagian lagi', !!btnWith(pbody, 'Belajar') && !!btnWith(pbody, 'Latihan bebas') && !!rowTitled(pbody, 'Daftar kartu') && /Ikut sesi harian/.test(textOf(pbody)) && !all(pbody, e => e.classList.contains('subhead')).length);
  btnWith(pbody, 'Belajar').click();
  ok('tombol Belajar di part memulai sesi dengan id part', J(studyCalls[0]) === J(['start', { type: 'deck', id: N4 + '_p2' }]), J(studyCalls));
  btnWith(pbody, 'Latihan bebas') && btnWith(pbody, 'Latihan bebas').click();
  ok('tombol Latihan bebas di part memakai id part', J(studyCalls[1]) === J(['cram', { type: 'deck', id: N4 + '_p2' }]), J(studyCalls));
  const sw = all(pbody, e => e.tagName === 'INPUT' && e.attrs.role === 'switch')[0]; sw.checked = true; sw.dispatch('change');
  ok('"Ikut sesi harian" di part menambahkan id part ke daftar aktif', (FC.store.get('active') || []).indexOf(N4 + '_p2') >= 0, FC.store.get('active'));
  while (open.length && top() !== sheet) top().close();      // tutup lembar Part (dan yang di atasnya), kembali ke lembar deck

  /* ---------- 5. Urungkan, Atur part (bagi ulang / satukan) ---------- */
  splitToast.opts.action.onclick(); await wait(30);
  ok('Urungkan: deck kembali tanpa part, daftar Bagian hilang, id part keluar dari sesi harian', UD.partsInfo(N4).count === 0 && !all(sheet.opts.body, e => e.classList.contains('subhead')).length && !!rowTitled(sheet.opts.body, 'Bagi jadi part') && (FC.store.get('active') || []).indexOf(N4 + '_p2') < 0, FC.store.get('active'));
  rowTitled(sheet.opts.body, 'Bagi jadi part').click();
  btnWith(top().opts.body, 'Bagi jadi 3 part').click(); await wait(30);
  ok('bagi 3 part: Part 1–3 (14/13/13) tampil di lembar deck', ['Part 1', 'Part 2', 'Part 3'].every(t => !!rowTitled(sheet.opts.body, t)) && !rowTitled(sheet.opts.body, 'Part 4') && /14 kartu/.test(textOf(rowTitled(sheet.opts.body, 'Part 1'))) && /13 kartu/.test(textOf(rowTitled(sheet.opts.body, 'Part 3'))));
  rowTitled(sheet.opts.body, 'Atur part').click();
  const dlg2 = top();
  ok('Atur part: judul "Atur part", ada ringkasan "Sekarang: …", bawaan = jumlah part sekarang (3)', dlg2.opts.title === 'Atur part' && /Sekarang: Part 1: 14 kartu · Part 2–3: 13 kartu/.test(textOf(dlg2.opts.body)) && !!btnWith(dlg2.opts.body, 'Bagi ulang jadi 3 part'), textOf(dlg2.opts.body));
  byLabel(dlg2.opts.body, 'Kurangi jumlah part').click(); byLabel(dlg2.opts.body, 'Kurangi jumlah part').click();
  ok('Atur part: 1 part = "Satukan lagi tanpa part" (tombol aktif karena deck sedang dibagi)', !!btnWith(dlg2.opts.body, 'Satukan lagi tanpa part') && btnWith(dlg2.opts.body, 'Satukan lagi tanpa part').disabled === false && /disatukan lagi/.test(textOf(dlg2.opts.body)));
  btnWith(dlg2.opts.body, 'Satukan lagi tanpa part').click(); await wait(30);
  ok('satukan lagi: deck biasa tanpa part, toast "Part disatukan lagi jadi satu deck"', UD.partsInfo(N4).count === 0 && D.childDecks(N4).length === 0 && /disatukan lagi/.test(lastToast().msg) && !all(sheet.opts.body, e => e.classList.contains('subhead')).length);
  rowTitled(sheet.opts.body, 'Bagi jadi part').click();
  ok('deck belum dibagi: tombol "Bagi jadi 3 part" aktif; 1 part tidak bisa diterapkan', !btnWith(top().opts.body, 'Bagi jadi 3 part').disabled && (byLabel(top().opts.body, 'Kurangi jumlah part').click(), byLabel(top().opts.body, 'Kurangi jumlah part').click(), btnWith(top().opts.body, 'Satukan lagi tanpa part').disabled === true));
  top().close(); sheet.close();

  /* ---------- 6. daftar Deck Saya: deck induk saja, "n bagian", tanpa deck bernama Part ---------- */
  UD.splitDeck(N4, 4);
  const sec = MD.section(FC.session.leafStats()), rows = byClass(sec, 'row-title').map(textOf);
  const rowN4 = rowTitled(sec, 'N4 uji');
  ok('daftar Deck Saya: "N4 uji" saja dengan "4 bagian"; TIDAK ada baris "Part 1…4" sebagai deck', !!rowN4 && /4 bagian/.test(textOf(rowN4)) && /40 kartu/.test(textOf(rowN4)) && !rows.some(t => /^Part \d/.test(t)), rows);

  /* ---------- 7. tempel banyak kartu / impor dari teks: bagi jadi part = SATU deck ---------- */
  const realEditor = MD.openEditor; MD.openEditor = function () {};          // jalur tanpa part membuka editor penuh: dilewati di bagian ini
  const lines = n => Array.from({ length: n }, (_, i) => '語' + i + ' | よみ' + i + ' | arti ' + i).join('\n');
  const dA = UD.totals().decks;
  let bulk = MD.openBulk();
  let ta = all(bulk.el, e => e.tagName === 'TEXTAREA')[0], ins = all(bulk.el, e => e.tagName === 'INPUT');
  ta.value = lines(30); ta.dispatch('input'); await wait(300);
  ins[0].value = 'Bulk uji'; ins[0].dispatch('input');
  byLabel(bulk.el, 'Tambah jumlah part').click(); byLabel(bulk.el, 'Tambah jumlah part').click();
  const pv = byClass(bulk.el, 'my-pv')[0];
  ok('impor teks: pratinjau "30 kartu dibagi jadi 3 part" dan ukuran tiap part', /30/.test(textOf(pv)) && /dibagi jadi 3 part/.test(textOf(pv)) && /Part 1–3: 10 kartu/.test(textOf(pv)), textOf(pv).slice(0, 160));
  ok('impor teks: petunjuk menyebut part ada DI DALAM satu deck (bukan deck sendiri-sendiri)', /di dalam satu deck/.test(textOf(bulk.el)) && !/deck sendiri/.test(textOf(bulk.el)));
  const goBtn = all(bulk.el, e => e.tagName === 'BUTTON' && e.classList.contains('btn-primary'))[0];
  ok('impor teks: tombol "Buat deck dengan 30 kartu dalam 3 part"', textOf(goBtn) === 'Buat deck dengan 30 kartu dalam 3 part' && !goBtn.disabled, textOf(goBtn));
  goBtn.click();
  const bulkDeck = UD.list().filter(d => d.title === 'Bulk uji')[0];
  ok('impor teks: SATU deck baru "Bulk uji" berisi 30 kartu dalam 3 part (bukan tiga deck)', !!bulkDeck && UD.totals().decks === dA + 1 && bulkDeck.count === 30 && J(UD.partsInfo(bulkDeck.id).list.map(p => p.count)) === J([10, 10, 10]) && !UD.list().some(d => /Bulk uji · Part/.test(d.title)), UD.list().map(d => d.title));
  ok('impor teks: deck baru ikut sesi harian, toast menyebut 3 part, jendela tertutup', (FC.store.get('active') || []).indexOf(bulkDeck.id) >= 0 && /dibagi jadi 3 part/.test(lastToast().msg) && bulk.closed, lastToast().msg);
  // deck kosong yang sudah ada: kartunya dibagi di dalam deck itu
  const empty = UD.create({ title: 'Kosong uji' }).id, dB = UD.totals().decks;
  bulk = MD.openBulk({ deck: empty }); ta = all(bulk.el, e => e.tagName === 'TEXTAREA')[0];
  ta.value = lines(12); ta.dispatch('input'); await wait(300);
  byLabel(bulk.el, 'Tambah jumlah part').click(); byLabel(bulk.el, 'Tambah jumlah part').click();
  const goE = all(bulk.el, e => e.tagName === 'BUTTON' && e.classList.contains('btn-primary'))[0];
  ok('deck kosong: tombol "Tambahkan 12 kartu dalam 3 part"', textOf(goE) === 'Tambahkan 12 kartu dalam 3 part', textOf(goE));
  goE.click();
  ok('deck kosong dibagi di tempat: id sama, tidak ada deck baru, 3 part × 4 kartu', UD.totals().decks === dB && UD.get(empty).count === 12 && J(UD.partsInfo(empty).list.map(p => p.count)) === J([4, 4, 4]) && /dibagi jadi 3 part/.test(lastToast().msg), lastToast().msg);
  // tanpa part (bawaan): jalur lama tidak berubah
  bulk = MD.openBulk(); ta = all(bulk.el, e => e.tagName === 'TEXTAREA')[0]; ins = all(bulk.el, e => e.tagName === 'INPUT');
  ta.value = lines(5); ta.dispatch('input'); await wait(300); ins[0].value = 'Biasa uji'; ins[0].dispatch('input');
  const goP = all(bulk.el, e => e.tagName === 'BUTTON' && e.classList.contains('btn-primary'))[0];
  ok('tanpa part: tombol "Buat deck dengan 5 kartu" (tanpa kata part) dan deck biasa tanpa part', textOf(goP) === 'Buat deck dengan 5 kartu', textOf(goP));
  goP.click();
  const plain = UD.list().filter(d => d.title === 'Biasa uji')[0];
  ok('tanpa part: deck biasa 5 kartu, tanpa part', !!plain && plain.count === 5 && UD.partsInfo(plain.id).count === 0 && D.childDecks(plain.id).length === 0);

  MD.openEditor = realEditor;

  /* ---------- 8. editor deck: Pindah ke part lain di deck yang sama (dan pindah ke deck lain tetap jalan) ---------- */
  const E = UD.create({ title: 'Editor uji', cards: mk(12, 'e') }).id; UD.splitDeck(E, 3);            // 4 / 4 / 4
  const ed = MD.openEditor(E); await wait(40);
  const cnt = id => J(UD.partsInfo(id).list.map(p => p.count));
  const pickMode = () => btnWith(ed.el, 'Pilih').click();
  const selRows = () => all(ed.el, e => e.classList.contains('is-selectable'));
  const undoText = () => textOf(byClass(ed.el, 'my-undo')[0]);
  pickMode();
  ok('editor: mode Pilih menampilkan 12 baris kartu yang bisa dipilih', selRows().length === 12, selRows().length);
  selRows()[0].click(); selRows()[1].click();
  const pindah = () => all(ed.el, e => e.tagName === 'BUTTON' && textOf(e) === 'Pindah')[0];
  ok('editor: tombol Pindah tampil dan aktif untuk deck ber-part (2 kartu terpilih)', !!pindah() && !pindah().hidden && !pindah().disabled);
  pindah().click();
  const pick = top(), pickRows = byClass(pick.opts.body, 'row-title').map(textOf);
  ok('Pindah: tujuan memuat Part 1, Part 2, Part 3 (bagian di deck ini) lebih dulu, lalu deck lain', J(pickRows.slice(0, 3)) === J(['Part 1', 'Part 2', 'Part 3']) && pickRows.indexOf('N4 uji') > 2 && pickRows.indexOf('Editor uji') < 0, pickRows);
  ok('Pindah: baris part menyebut "4 kartu · bagian di deck ini"', /4 kartu · bagian di deck ini/.test(textOf(rowTitled(pick.opts.body, 'Part 3'))), textOf(rowTitled(pick.opts.body, 'Part 3')));
  rowTitled(pick.opts.body, 'Part 3').click(); await wait(30);
  ok('pilih Part 3: 2 kartu pindah (Part 1 = 2, Part 3 = 6), urutan deck tetap, deck tetap satu', cnt(E) === J([2, 4, 6]) && J(UD.cards(E).slice(0, 3).map(c => c.front)) === J(['e0', 'e1', 'e2']) && UD.get(E).count === 12 && D.partIdOf(UD.cards(E)[0]._id) === E + '_p3', cnt(E));
  ok('bilah bawah: "2 kartu dipindah ke Part 3." dengan tombol Urungkan', /2 kartu dipindah ke Part 3\./.test(undoText()) && !!btnWith(byClass(ed.el, 'my-undo')[0], 'Urungkan'), undoText());
  btnWith(byClass(ed.el, 'my-undo')[0], 'Urungkan').click();
  ok('Urungkan di bilah bawah: kembali 4/4/4', cnt(E) === J([4, 4, 4]) && D.partIdOf(UD.cards(E)[0]._id) === E + '_p1', cnt(E));
  // pindah ke DECK lain (jalur lama tidak berubah) dari deck ber-part
  pickMode(); selRows()[5].click();
  pindah().click();
  const pick2 = top(); rowTitled(pick2.opts.body, 'Biasa uji').click(); await wait(30);
  ok('pindah ke deck lain dari deck ber-part: 11 kartu tersisa (4/3/4), "Biasa uji" jadi 6 kartu', UD.get(E).count === 11 && cnt(E) === J([4, 3, 4]) && UD.get(plain.id).count === 6 && UD.partsInfo(plain.id).count === 0, cnt(E));
  ok('bilah bawah: pesan menyebut nama deck tujuan', /1 kartu dipindah ke "Biasa uji"\./.test(undoText()), undoText());
  btnWith(byClass(ed.el, 'my-undo')[0], 'Urungkan').click();
  ok('Urungkan pindah deck: kartu kembali ke Part 2 di deck asal (4/4/4, 12 kartu)', UD.get(E).count === 12 && cnt(E) === J([4, 4, 4]) && UD.get(plain.id).count === 5, cnt(E));
  // deck ber-part tanpa deck lain pun tetap bisa memindah antar part: tombol Pindah tidak disembunyikan
  pickMode(); selRows()[0].click();
  const movables = UD.moveTargets(E).length;
  ok('tombol Pindah tampil karena ada tujuan (deck lain: ' + movables + ') dan part', !pindah().hidden);
  ed.close();

  console.log('Part di dalam satu deck (tampilan): ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { bad.forEach(b => console.log('  ✗ ' + b)); process.exit(1); }
  console.log('LULUS — part di dalam satu deck berjalan sesuai rancangan di lembar deck, daftar Bagian, dan impor teks.');
})().catch(e => { console.error(e); process.exit(1); });
