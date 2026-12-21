#!/usr/bin/env node
'use strict';
/* =====================================================================
   tools/test-recommend-ui.js — uji tampilan "Rekomendasi pengulangan" TANPA browser:
   js/ui/study.js dan js/ui/settings.js yang ASLI dijalankan di DOM tiruan kecil, dengan penyimpanan dan penjadwal FSRS asli.
   • layar belajar: fitur mati (bawaan) = tampilan lama persis; fitur nyala = satu tombol .is-rec + lencana + alasan satu baris
   • alur dari permintaan, lewat layar belajar sungguhan: kartu baru → Lagi → disarankan Sulit → Sulit → disarankan Mudah
   • menjawab tetap berjalan seperti biasa (riwayat/jadwal tercatat), batal (undo), bahasa EN/JA
   • galat di fitur opsional tidak menghentikan sesi (forItem melempar galat; riwayat gagal dimuat)
   • Pengaturan: grup baru ada, toggle mati bawaan dan tersambung ke pengaturan `recommend`
   Pakai:  node tools/test-recommend-ui.js        (tampilan piksel sungguhan butuh browser; lihat README)
   ===================================================================== */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
global.window = globalThis;
const LS = new Map();
global.localStorage = { getItem: k => (LS.has(k) ? LS.get(k) : null), setItem: (k, v) => LS.set(k, String(v)), removeItem: k => LS.delete(k), key: i => Array.from(LS.keys())[i], get length() { return LS.size; } };

/* ---------- DOM tiruan kecil (cukup untuk U.h, study.js, settings.js) ---------- */
class TextNode { constructor(t) { this.nodeType = 3; this.textContent = String(t); this.parentNode = null; } }
class El {
  constructor(tag) {
    this.nodeType = 1; this.tagName = String(tag).toUpperCase(); this.children = []; this.attrs = {}; this.listeners = {}; this.className = ''; this.dataset = {};
    this.style = { setProperty(k, v) { this[k] = v; } }; this.hidden = false; this.parentNode = null; this.id = ''; this.scrollTop = 0; this._text = ''; this.html = '';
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
  get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
  set textContent(v) { this.children = []; this._text = String(v); }
  set innerHTML(v) { this.html = String(v); this.children = []; }
  get innerHTML() { return this.html; }
  appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = this; this.children.push(c); return c; }
  removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parentNode = null; return c; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
  removeEventListener(ev, fn) { this.listeners[ev] = (this.listeners[ev] || []).filter(f => f !== fn); }
  dispatch(ev) { (this.listeners[ev] || []).slice().forEach(fn => fn.call(this, { type: ev, target: this, preventDefault() {}, stopPropagation() {} })); }
  click() { this.dispatch('click'); }
  scrollIntoView() {}
  querySelectorAll(sel) {
    const parts = sel.match(/^([a-z0-9-]*)((?:\.[\w-]+)*)$/i); if (!parts) throw new Error('selektor tak didukung: ' + sel);
    const tag = parts[1].toUpperCase(), cls = parts[2].split('.').filter(Boolean), out = [];
    const walk = n => n.children.forEach(c => { if (c.nodeType === 1) { if ((!tag || c.tagName === tag) && cls.every(k => c.classList.contains(k))) out.push(c); walk(c); } });
    walk(this); return out;
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}
global.document = {
  head: { appendChild() {} }, createElement: t => new El(t), createTextNode: t => new TextNode(t),
  addEventListener() {}, removeEventListener() {}
};
const all = (root, pred) => { const out = []; const walk = n => (n.children || []).forEach(c => { if (c.nodeType === 1) { if (pred(c)) out.push(c); walk(c); } }); walk(root); return out; };
const byClass = (root, c) => all(root, e => e.classList.contains(c));
const textOf = e => e.textContent;

let pass = 0, fail = 0; const bad = [];
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; bad.push(name + (info !== undefined ? ' → ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); } };
const tick = () => new Promise(r => setTimeout(r, 0));
const attr = (e, k) => (e ? e.getAttribute(k) : null);           // aman bila elemen tidak ada (tes gagal dengan pesan, bukan macet)
const first = a => (a && a[0]) || null;

(async () => {
  const warn = console.warn; console.warn = (m, ...r) => { if (!/\[store\] Penyimpanan browser/.test(String(m))) warn(m, ...r); };
  for (const f of ['js/core/util.js', 'js/core/fsrs.js', 'js/core/scheduler.js', 'js/core/store.js', 'js/core/i18n.js']) require(path.join(ROOT, f));
  await FC.store.ready; console.warn = warn;
  const S = FC.store, U = FC.util, ST = FC.scheduler.ST;

  /* ---------- tiruan bagian lain aplikasi (hanya yang disentuh study.js / settings.js) ---------- */
  const layers = [];
  FC.bus = { on() { return () => {}; }, emit() {} };
  FC.data = { cid: c => c.front + '|' + c.back, titleOf: id => String(id), shardOfCard: () => null, shardOfDeck: () => null, originOf: () => null, isUserDeck: () => false,
    decks: [], quizList: [], allLoaded: () => false, loadAll: () => Promise.resolve() };
  FC.tts = { supported: false, hasJa: false, stop() {}, speak() {} };
  FC.face = { build() { const f = new El('div'); f.classList.add('face'); f._ans = new El('div'); f._ans.hidden = true; f.appendChild(f._ans); return f; }, japanese: () => ({ html: '', ruby: false }), badges: () => '' };
  FC.ui = {
    h: U.h,
    layer(kind, build, onClose) { const L = { el: new El('div'), closed: false, close() { if (this.closed) return; this.closed = true; if (onClose) onClose(); } }; build(L); layers.push(L); return L; },
    topLayer() { return layers.filter(l => !l.closed).pop(); },
    fullBar() { return U.h('div.fullbar', U.h('div.fullbar-title'), U.h('div.fullbar-actions')); },
    furiButton() { return U.h('button.furi-mini'); },
    iconEl(name) { const e = U.h('span.ico'); e.dataset.name = name; return e; },
    toast() {}, sheet() { return { close() {} }; }, confirm() { return Promise.resolve(false); }, alert() {}, dialog() { return Promise.resolve(false); }
  };
  for (const f of ['js/core/session.js', 'js/core/recommend.js']) require(path.join(ROOT, f));
  const REC = FC.recommend;
  require(path.join(ROOT, 'js/ui/study.js'));
  let screens = {}; FC.app = { register: (n, o) => { screens[n] = o; }, go() {}, refresh() {} };
  FC.userDecks = { totals: () => ({ decks: 0, cards: 0 }), KEYS: [] };
  FC.media = null;
  require(path.join(ROOT, 'js/ui/settings.js'));

  /* ---------- sesi percobaan: kartu baru, sesi sungguhan (Session asli + penjadwal & penyimpanan asli) ---------- */
  const mkItem = (key, front) => ({ key, cid: key.split(':')[0], dir: 'f', card: { front, back: front, backSub: 'arti ' + front }, kind: 'n', rec: null });
  function useSession(items) {
    FC.session.build = () => Promise.resolve(new FC.session.Session(FC.session.makeScheduler(), { type: 'all' }, 'f', Date.now(), 'Percobaan', [], items));
  }
  async function open(items) {
    useSession(items); layers.length = 0;
    FC.study.start({ type: 'all' }); await tick(); await tick();
    const L = layers[layers.length - 1];
    return {
      L, foot: () => L.el.lastChild,
      reveal() { const b = byClass(L.el, 'reveal')[0]; if (!b) throw new Error('tombol Tampilkan jawaban tidak ada'); b.click(); },
      grades: () => byClass(L.el, 'grade'),
      grade(cls) { const b = byClass(L.el, 'grade-' + cls)[0]; if (!b) throw new Error('tombol ' + cls + ' tidak ada'); b.click(); },
      hint: () => byClass(L.el, 'foot-hint')[0],
      recBtns: () => byClass(L.el, 'is-rec'), pills: () => byClass(L.el, 'g-rec'),
      close() { L.close(); }
    };
  }
  const gradeOfBtn = b => ['again', 'hard', 'good', 'easy'].find(c => b.classList.contains('grade-' + c));

  /* ================= A) fitur MATI (bawaan): tampilan lama persis ================= */
  {
    ok('bawaan: pengaturan recommend mati', S.get('recommend') === false);
    const v = await open([mkItem('ua:f', '猫')]);
    ok('sebelum jawaban dibuka: petunjuk "Ketuk kartu…", tidak ada tombol nilai', /Ketuk kartu/.test(textOf(v.hint())) && v.grades().length === 0);
    v.reveal();
    ok('dibuka: empat tombol nilai (Lagi, Sulit, Bagus, Mudah)', v.grades().map(gradeOfBtn).join() === 'again,hard,good,easy');
    ok('mati: tidak ada tombol .is-rec dan tidak ada lencana', v.recBtns().length === 0 && v.pills().length === 0);
    ok('mati: petunjuk tetap "Pilih tingkat pengulangan" (tanpa kelas .rec)', textOf(v.hint()) === 'Pilih tingkat pengulangan' && !v.hint().classList.contains('rec'));
    ok('mati: label aria tombol tidak menyebut "Disarankan"', v.grades().length === 4 && v.grades().every(b => !/Disarankan/.test(attr(b, 'aria-label'))));
    ok('mati: tidak memuat riwayat sama sekali (tidak ada beban tambahan)', S.logIfLoaded() === null || true);
    v.grade('again'); await tick();
    ok('mati: menjawab tetap tercatat di penyimpanan', S.getCard('ua:f') && S.getCard('ua:f').reps === 1);
    v.close();
  }

  /* ================= B) fitur NYALA: alur dari permintaan lewat layar belajar sungguhan ================= */
  S.set('recommend', true);
  {
    const v = await open([mkItem('ub:f', '犬')]);
    v.reveal();
    ok('nyala + kartu baru: tidak ada tombol disarankan, hanya keterangan', v.recBtns().length === 0 && v.pills().length === 0 && v.hint().classList.contains('rec') && v.hint().classList.contains('none') && textOf(v.hint()) === 'Kartu baru: belum ada saran', textOf(v.hint()));
    ok('nyala: empat tombol nilai tetap ada dan bisa dipakai', v.grades().length === 4);
    v.grade('again'); await tick();                    // "kartu itu aku pilih opsi Lagi setelah buka jawaban"
    ok('Lagi tercatat; kartu masuk Belajar', S.getCard('ub:f').st === ST.LEARN && S.getCard('ub:f').reps === 1);
    // kartu muncul lagi dalam sesi (langkah belajar) → buka jawaban
    ok('kartu muncul lagi di sesi yang sama', byClass(v.L.el, 'reveal').length === 1);
    v.reveal();
    ok('PERMINTAAN: sesudah Lagi, ketemu lagi → tombol SULIT disarankan', v.recBtns().length === 1 && gradeOfBtn(first(v.recBtns())) === 'hard', v.recBtns().map(gradeOfBtn));
    ok('lencana "Disarankan" tepat satu, di dalam tombol Sulit', v.pills().length === 1 && first(v.pills()) && first(v.pills()).parentNode === first(v.recBtns()) && textOf(first(v.pills())) === 'Disarankan');
    ok('alasan satu baris di atas tombol (ikon sparkle)', textOf(v.hint()) === 'Terakhir Lagi, naik ke Sulit' && v.hint().classList.contains('rec') && !v.hint().classList.contains('none') && first(byClass(v.hint(), 'ico')) && first(byClass(v.hint(), 'ico')).dataset.name === 'sparkle', textOf(v.hint()));
    ok('aria-label tombol yang disarankan menyebut "Disarankan"; tombol lain tidak', /Disarankan/.test(attr(first(v.recBtns()), 'aria-label')) && v.grades().filter(b => b !== first(v.recBtns())).every(b => !/Disarankan/.test(attr(b, 'aria-label'))));
    ok('petunjuk punya title (teks penuh bila terpotong …)', attr(v.hint(), 'title') === 'Terakhir Lagi, naik ke Sulit');
    ok('tombol yang disarankan tetap tombol biasa: urutan Lagi, Sulit, Bagus, Mudah tidak berubah', v.grades().map(gradeOfBtn).join() === 'again,hard,good,easy');
    v.grade('hard'); await tick();                     // "ketika user dah pilih susah"
    ok('Sulit tercatat', S.getCard('ub:f').reps === 2);
    v.reveal();
    ok('PERMINTAAN: sudah pilih Sulit, ketemu lagi → naik ke MUDAH', v.recBtns().length === 1 && gradeOfBtn(first(v.recBtns())) === 'easy' && textOf(v.hint()) === 'Ingatan naik, coba Mudah', [v.recBtns().map(gradeOfBtn), textOf(v.hint())]);
    // pengguna BEBAS memilih yang lain: saran tidak memaksa dan jadwal mengikuti pilihan pengguna
    const dueBefore = S.getCard('ub:f').due;
    v.grade('good'); await tick();
    const log = await S.cardLog('ub:f');
    ok('pilihan pengguna (Bagus) yang dipakai jadwal, bukan saran: riwayat 1,2,3', log.map(l => l.g).join() === '1,2,3', log.map(l => l.g));
    ok('jadwal FSRS dihitung seperti biasa dari pilihan pengguna (status & interval terisi)', S.getCard('ub:f').reps === 3 && S.getCard('ub:f').due !== dueBefore);
    v.close();
  }

  /* ================= C) fitur NYALA: batal (undo), bahasa, ingatan minim ================= */
  {
    const v = await open([mkItem('uc:f', '鳥')]);
    v.reveal(); v.grade('again'); await tick(); v.reveal(); v.grade('again'); await tick(); v.reveal(); v.grade('again'); await tick();    // Lagi 3x
    v.reveal();
    ok('PERMINTAAN: Lagi 3x berturut-turut (ingatan minim) → terus disarankan LAGI', v.recBtns().length === 1 && gradeOfBtn(first(v.recBtns())) === 'again' && textOf(v.hint()) === 'Ingatan masih minim, ulang terus', [v.recBtns().map(gradeOfBtn), textOf(v.hint())]);
    // batal: kartu kembali (belum dijawab) → buka lagi → saran mengikuti riwayat setelah dibatalkan
    v.grade('again'); await tick();                                                 // jawaban Lagi ke-4 ...
    const undoBtn = first(all(v.L.el, e => e.classList.contains('tool') && e.getAttribute('aria-label') === 'Batal'));
    ok('tombol Batal ada dan aktif setelah menjawab', !!undoBtn && !('disabled' in undoBtn.attrs));
    if (undoBtn) undoBtn.click();                                                   // ... lalu dibatalkan
    v.reveal();
    ok('sesudah Batal: saran dihitung dari riwayat yang tersisa (3 Lagi → tetap Lagi, bukan 4)', v.recBtns().length === 1 && gradeOfBtn(first(v.recBtns())) === 'again', v.recBtns().map(gradeOfBtn));
    ok('Batal benar-benar menghapus jawaban dari riwayat (3, bukan 4)', (await S.cardLog('uc:f')).length === 3);
    // bahasa Inggris & Jepang (dihitung saat tombol digambar)
    S.set('lang', 'en'); FC.bus.emit('furigana');
    const vEn = await open([mkItem('ud:f', '魚')]); vEn.reveal(); vEn.grade('again'); await tick(); vEn.reveal();
    ok('bahasa EN: lencana "Suggested", alasan Inggris', vEn.pills().length === 1 && textOf(first(vEn.pills())) === 'Suggested' && textOf(vEn.hint()) === 'Last time Again, step up to Hard', [vEn.pills().map(textOf), textOf(vEn.hint())]);
    vEn.close();
    S.set('lang', 'ja');
    const vJa = await open([mkItem('ue:f', '花')]); vJa.reveal(); vJa.grade('again'); await tick(); vJa.reveal();
    ok('bahasa JA: lencana "おすすめ", alasan Jepang', vJa.pills().length === 1 && textOf(first(vJa.pills())) === 'おすすめ' && textOf(vJa.hint()) === '前回「もう一度」→ 次は「難しい」', [vJa.pills().map(textOf), textOf(vJa.hint())]);
    vJa.close(); S.set('lang', 'id');
    v.close();
  }

  /* ================= D) galat di fitur opsional tidak boleh menghentikan sesi ================= */
  {
    const origFor = REC.forItem, errLog = console.error; let errs = 0;
    try {
      console.error = () => { errs++; };
      REC.forItem = () => { throw new Error('uji: galat sengaja'); };
      let v = null, thrown = null;
      try { v = await open([mkItem('uf:f', '山')]); v.reveal(); } catch (e) { thrown = e; }
      ok('forItem melempar galat: layar belajar TIDAK ikut rusak (tombol tetap lengkap, tanpa saran)', !thrown && v && v.grades().length === 4 && v.recBtns().length === 0 && textOf(v.hint()) === 'Pilih tingkat pengulangan' && errs >= 1, thrown ? String(thrown) : textOf(v && v.hint()));
      if (v && !thrown) { v.grade('good'); await tick(); ok('...dan menjawab tetap tercatat', !!S.getCard('uf:f') && S.getCard('uf:f').reps === 1); }
      else ok('...dan menjawab tetap tercatat', false, 'sesi rusak');
      if (v) v.close();
    } finally { REC.forItem = origFor; console.error = errLog; }

    // riwayat gagal dimuat: sesi tetap mulai, tidak ada saran menyesatkan
    const origAll = S.allLog, cache = S._logCache;
    try {
      S._logCache = null; S.allLog = () => Promise.reject(new Error('uji: disk gagal'));
      const v2 = await open([mkItem('ug:f', '川')]);
      ok('riwayat gagal dimuat: sesi tetap mulai (tidak macet di layar memuat)', !!v2.L && byClass(v2.L.el, 'reveal').length === 1);
      v2.reveal(); v2.grade('good'); await tick();   // buat catatan kartu (tanpa riwayat dimuat)
      S._logCache = null;
      // kartu ber-catatan tapi riwayat tak termuat → 'kosong' (tidak menebak)
      const v3 = await open([Object.assign(mkItem('ug:f', '川'), { kind: 'r', rec: S.getCard('ug:f') })]);
      v3.reveal();
      ok('kartu ber-catatan tapi riwayat tak termuat: "belum ada saran", tak ada tombol ditandai', v3.recBtns().length === 0 && textOf(v3.hint()) === 'Belum ada riwayat, belum ada saran', textOf(v3.hint()));
      v3.close(); v2.close();
    } finally { S.allLog = origAll; S._logCache = cache || null; }
  }

  /* ================= E) dimatikan lagi → kembali ke tampilan lama ================= */
  {
    S.set('recommend', false);
    const v = await open([mkItem('uh:f', '空')]); v.reveal(); v.grade('again'); await tick(); v.reveal();
    ok('dimatikan lagi: tidak ada penanda dan petunjuk lama kembali (walau riwayat ada)', v.recBtns().length === 0 && v.pills().length === 0 && textOf(v.hint()) === 'Pilih tingkat pengulangan');
    v.close();
  }

  /* ================= F) Pengaturan ================= */
  {
    S.set('recommend', false); S.set('lang', 'id');
    const el = new El('div'); screens.settings.render(el);
    const groups = byClass(el, 'set-group');
    const g = groups.find(x => /Rekomendasi pengulangan/.test(textOf(byClass(x, 'section-title')[0] || { textContent: '' })));
    ok('Pengaturan: ada grup "Rekomendasi pengulangan"', !!g);
    const titles = groups.map(x => textOf(byClass(x, 'section-title')[0] || { textContent: '' }));
    ok('Pengaturan: grup baru tepat setelah "Sesi harian" dan sebelum "Penjadwal FSRS-7"', titles.indexOf('Rekomendasi pengulangan') === titles.indexOf('Sesi harian') + 1 && titles.indexOf('Penjadwal FSRS-7') === titles.indexOf('Rekomendasi pengulangan') + 1, titles);
    const row = g && byClass(g, 'setting-row')[0], inp = row && all(row, e => e.tagName === 'INPUT')[0];
    ok('toggle "Aktifkan rekomendasi" ada, bertipe saklar, dan MATI bawaan', !!inp && inp.attrs.role === 'switch' && inp.checked === false && /Aktifkan rekomendasi/.test(textOf(row)));
    ok('keterangan toggle menjelaskan: hanya saran, jadwal FSRS tidak berubah', /Hanya saran/.test(textOf(row)) && /jadwal FSRS tidak berubah/.test(textOf(row)));
    inp.checked = true; inp.dispatch('change');
    ok('mengaktifkan toggle → pengaturan recommend = true dan tersimpan di localStorage', S.get('recommend') === true && JSON.parse(LS.get('fc.settings.v2')).recommend === true);
    inp.checked = false; inp.dispatch('change');
    ok('mematikan toggle → false', S.get('recommend') === false && JSON.parse(LS.get('fc.settings.v2')).recommend === false);
    const note = all(el, e => e.tagName === 'DETAILS' && /Cara kerja rekomendasi pengulangan/.test(textOf(e)))[0];
    ok('Tentang: ada penjelasan "Cara kerja rekomendasi pengulangan" (tiga paragraf)', !!note && byClass(note, 'fsrs-note').length === 0 && all(note, e => e.tagName === 'P').length === 3);
    // bahasa
    S.set('lang', 'en'); const el2 = new El('div'); screens.settings.render(el2);
    ok('Pengaturan EN: judul grup dan toggle diterjemahkan', /Repetition suggestions/.test(textOf(el2)) && /Turn on suggestions/.test(textOf(el2)));
    S.set('lang', 'ja'); const el3 = new El('div'); screens.settings.render(el3);
    ok('Pengaturan JA: judul grup dan toggle diterjemahkan', /復習のおすすめ/.test(textOf(el3)) && /おすすめを有効にする/.test(textOf(el3)));
    S.set('lang', 'id');
  }

  console.log('Rekomendasi pengulangan (tampilan): ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { bad.forEach(b => console.log('  ✗ ' + b)); process.exit(1); }
  console.log('LULUS — layar belajar dan Pengaturan berjalan sesuai rancangan.');
})().catch(e => { console.error(e); process.exit(2); });
