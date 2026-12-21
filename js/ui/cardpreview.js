/* =====================================================================
   js/ui/cardpreview.js — "Pratinjau kartu" langsung di formulir kartu (tambah & ubah).
   • FC.cardPreview.toCard(raw)   isian formulir mentah → objek kartu (dibersihkan oleh aturan yang sama dengan saat menyimpan)
   • FC.cardPreview.create(opts)  panel pratinjau: tombol buka/tutup, pilihan Depan/Belakang, dan kartunya
       opts.get()        fungsi yang mengembalikan isian formulir saat ini (tanpa efek samping)
       opts.saveLabel    nama tombol simpan, untuk keterangan "belum tersimpan"
     mengembalikan { el, update(), flush(), setSide(s), side(), isOpen(), setOpen(b) }
   Kartu TIDAK digambar oleh kode sendiri: panel memanggil FC.face.build (berkas cardface.js), yang sama dengan layar belajar,
   latihan, dan daftar kartu. Jadi huruf, furigana, sorotan contoh, gambar, dan informasi tambahan selalu sama dengan aslinya.
   Pratinjau hanya MEMBACA isian: tidak menyimpan apa pun ke deck, jadwal belajar, atau penyimpanan lain (kecuali pilihan
   buka/tutup panel ini, yang diingat di browser). Semuanya lokal, jadi bekerja tanpa internet.
   ===================================================================== */
(function (root) {
  'use strict';
  var FC = root.FC = root.FC || {};
  var CP = FC.cardPreview = {};
  var KEY = 'fc.cardpreview.open', seq = 0;
  var DELAY = 90;               // jeda pendek supaya mengetik cepat tidak menggambar ulang di setiap huruf
  var IMG_WAIT = 450;           // paling lama menunggu gambar siap sebelum kartu diganti (mencegah kedip)

  /** Isian formulir → objek kartu yang diterima FC.face.build. Aturan pembersihan sama dengan UD.addCard/updateCard. */
  CP.toCard = function (raw) {
    raw = raw || {};
    var UD = FC.userDecks, M = FC.media, c = {}, f = UD.check(raw).card;
    Object.keys(f).forEach(function (k) { c[k] = f[k]; });
    ['imgF', 'imgB'].forEach(function (k) { if (typeof raw[k] === 'string' && M && M.isId(raw[k])) c[k] = raw[k]; });
    var info = UD.cleanInfo(raw.info); if (info) c.info = info;
    return c;
  };

  function readOpen() {
    try { var v = root.localStorage.getItem(KEY); if (v === '1') return true; if (v === '0') return false; } catch (e) {}
    return !(root.matchMedia && root.matchMedia('(max-width: 639px)').matches);      // HP: tertutup dulu supaya formulir tetap di depan
  }
  function writeOpen(on) { try { root.localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {} }

  CP.create = function (o) {
    o = o || {};
    var U = FC.util, UI = FC.ui, h = U.h, id = 'cp' + (++seq);
    var state = { open: readOpen(), side: 'front', token: 0, timer: 0, tries: 0, seen: false, dead: false, dirty: true, infoOpen: true, shown: false };

    var toggle = h('button.cp-head', { type: 'button', 'aria-controls': id + '-body', onclick: function () { api.setOpen(!state.open); } },
      UI.iconEl('decks', 'sm'), h('span.cp-head-t', 'Pratinjau kartu'), h('span.cp-head-s'), UI.iconEl('down', 'sm'));
    var tabs = {};
    var seg = h('div.seg.seg-sm.cp-seg', { role: 'tablist', 'aria-label': 'Sisi kartu yang dilihat' });
    [['front', 'Depan'], ['back', 'Belakang']].forEach(function (t) {
      var b = h('button', { type: 'button', role: 'tab', id: id + '-' + t[0], 'aria-controls': id + '-stage', onclick: function () { api.setSide(t[0]); } }, t[1]);
      b.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); api.setSide(t[0] === 'front' ? 'back' : 'front'); tabs[state.side].focus(); }
      });
      tabs[t[0]] = b; seg.appendChild(b);
    });
    var stage = h('div.cp-stage', { id: id + '-stage', role: 'tabpanel', tabindex: '-1' });
    var note = h('p.cp-note', { role: 'status' });
    var foot = h('p.cp-foot', 'Hanya pratinjau. ' + (o.saveLabel ? 'Kartu baru tersimpan setelah kamu menekan “' + o.saveLabel + '”.' : 'Belum tersimpan.'));
    var body = h('div.cp-body', { id: id + '-body' }, seg, stage, note, foot);
    var el = h('section.cp', { 'aria-label': 'Pratinjau kartu' }, toggle, body);

    function syncChrome() {
      toggle.setAttribute('aria-expanded', state.open ? 'true' : 'false');
      toggle.querySelector('.cp-head-s').textContent = state.open ? 'Sembunyikan' : 'Tampilkan';
      body.hidden = !state.open; el.classList.toggle('open', state.open);
      Object.keys(tabs).forEach(function (k) {
        var on = state.side === k;
        tabs[k].setAttribute('aria-selected', on ? 'true' : 'false'); tabs[k].tabIndex = on ? 0 : -1;
      });
      stage.setAttribute('aria-labelledby', id + '-' + state.side);
    }

    /** Gambar sudah siap (atau gagal/hilang) → aman mengganti kartu lama tanpa kedip. */
    function mediaSettled(face) {
      return U.$$('.face-media', face).every(function (b) { var im = b.querySelector('img'); return b.hidden || (im && im.getAttribute('src') && im.complete); });
    }
    function swap(face, tk) {
      if (tk !== state.token || !el.isConnected) return;
      U.clear(stage); stage.appendChild(face); state.shown = true;
    }

    function render() {
      state.timer = 0;
      if (state.dead) return;
      if (!state.open) { state.dirty = true; return; }
      if (!el.isConnected) {          // belum dipasang di halaman (formulir masih dirakit): coba lagi sebentar
        state.dirty = true;
        if (state.tries++ < 12) state.timer = setTimeout(render, 80);
        return;
      }
      state.dirty = false; state.tries = 0; state.seen = true;
      var tk = ++state.token, raw = o.get ? o.get() : {}, card = CP.toCard(raw);
      var face = FC.face.build(card, 'f', state.side === 'back', { preview: true, infoOpen: state.infoOpen });
      face.classList.add('cp-face');
      var det = face.querySelector('details.face-info');
      if (det) det.addEventListener('toggle', function () { state.infoOpen = det.open; });       // pilihan buka/tutup tetap saat kartu digambar ulang
      // mengetuk kartu membalikkannya, seperti saat belajar (ketukan pada tombol, tautan, dan bagian info tidak dihitung)
      face.addEventListener('click', function (e) { if (!e.target.closest('button,a,details,summary')) api.setSide(state.side === 'front' ? 'back' : 'front'); });
      var chk = FC.userDecks.check(raw);
      note.textContent = chk.ok ? '' : 'Belum bisa disimpan: ' + chk.error.replace(/ dulu\.?$/, '').replace(/^./, function (m) { return m.toLowerCase(); }) + '.';
      note.hidden = chk.ok;

      if (!state.shown || mediaSettled(face)) { swap(face, tk); return; }
      var t0 = Date.now();
      (function wait() {
        if (tk !== state.token) return;
        if (mediaSettled(face) || Date.now() - t0 > IMG_WAIT) swap(face, tk); else setTimeout(wait, 30);
      })();
    }

    var api = { el: el };
    api.update = function () {
      state.dirty = true;
      if (!state.open || state.dead) return;
      clearTimeout(state.timer); state.tries = 0; state.timer = setTimeout(render, DELAY);
    };
    /** Gambar ulang sekarang juga (dipakai saat panel dibuka dan oleh pengujian). */
    api.flush = function () { clearTimeout(state.timer); state.tries = 0; render(); };
    api.setSide = function (s) {
      if (s !== 'front' && s !== 'back') return;
      var changed = s !== state.side; state.side = s; syncChrome();
      if (changed) api.flush();
    };
    api.setOpen = function (on) {
      on = !!on; if (on === state.open) return;
      state.open = on; writeOpen(on); syncChrome();
      if (on) api.flush(); else clearTimeout(state.timer);
    };
    /** Formulir ditutup: lepas langganan dan hentikan penjadwalan. */
    api.destroy = function () { state.dead = true; clearTimeout(state.timer); state.token++; if (off) off(); off = null; };
    api.side = function () { return state.side; };
    api.isOpen = function () { return state.open; };

    var off = FC.bus && FC.bus.on('furigana', function () { if (!el.isConnected) { if (state.seen) api.destroy(); return; } api.update(); });      // furigana mengikuti pengaturan global
    syncChrome();
    if (state.open) api.update();
    return api;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CP;
})(typeof window !== 'undefined' ? window : globalThis);
