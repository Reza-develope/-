/* =====================================================================
   js/ui/kit.js — perangkat UI bersama: ikon, lapisan (lembar/dialog/layar penuh) yang menghormati tombol
   Kembali, toast, konfirmasi, kata sandi deck, bulan merah, lencana gembok, pesan antar-modul (FC.bus).
   ===================================================================== */
(function (root) {
  'use strict';
  var FC = root.FC = root.FC || {};
  var U = FC.util, h = U.h;

  /* ---------- pesan antar-modul ---------- */
  var subs = {};
  FC.bus = {
    on: function (ev, fn) { (subs[ev] = subs[ev] || []).push(fn); return function () { subs[ev] = (subs[ev] || []).filter(function (f) { return f !== fn; }); }; },
    emit: function (ev, a) { (subs[ev] || []).slice().forEach(function (fn) { try { fn(a); } catch (e) { console.error(e); } }); }
  };

  var UI = FC.ui = { h: h };

  /* ---------- ikon (garis 24×24) ---------- */
  var P = {
    home: 'M3.5 11 12 4l8.5 7M5.5 9.5V20h5v-5.5h3V20h5V9.5',
    decks: 'M5 4.5h10a2 2 0 0 1 2 2V19H7a2 2 0 0 1-2-2zM9 2.5h10a2 2 0 0 1 2 2V16M8.5 9h5M8.5 12.5h5',
    pencil: 'M4 20l.9-4L16.2 4.7a2 2 0 0 1 2.8 0l.3.3a2 2 0 0 1 0 2.8L8 19.1zM14.2 6.7l3.1 3.1',
    chart: 'M5 20V11M12 20V4M19 20v-6',
    sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
    star: 'M12 3.6l2.6 5.5 6 .8-4.4 4.2 1.1 6L12 17.2 6.7 20l1.1-6L3.4 9.9l6-.8z',
    back: 'M15 5l-7 7 7 7',
    chev: 'M9 5l7 7-7 7',
    down: 'M6 9l6 6 6-6',
    more: 'M5 10.75a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 1 0 0-2.5zM12 10.75a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 1 0 0-2.5zM19 10.75a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 1 0 0-2.5z',      // tiga titik penuh (garis nol-panjang terlalu kecil dilihat)
    undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-4',
    speaker: 'M4 9.5v5h4l5 4v-13l-5 4zM16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    history: 'M4 12a8 8 0 1 0 2.4-5.7L4 8.7M4 4.5v4.2h4.2M12 8v4.2l2.8 1.8',      // layar belajar: "Pilih tingkat pengulangan"
    eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z',      // layar belajar: petunjuk sebelum jawaban dibuka
    close: 'M6 6l12 12M18 6 6 18',
    search: 'M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM20 20l-4.2-4.2',
    plus: 'M12 5v14M5 12h14',
    info: 'M12 11v5.5M12 7.5h.01M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z',
    lock: 'M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13V20h-13z',
    download: 'M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14',
    upload: 'M12 15V4M7.5 8 12 3.5 16.5 8M5 20h14',
    trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 13h9.4l.8-13',
    flame: 'M12 3c.8 3.2 4.5 4.6 4.5 9.2a4.5 4.5 0 0 1-9 0c0-1.8.8-3 1.6-4 .3 1 1 1.7 1.9 1.8C11.3 8.2 11.8 5.8 12 3z',
    moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z',
    skip: 'M5 5l9 7-9 7zM18 5v14',
    clock: 'M12 7v5l3 2M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z',
    shuffle: 'M4 7h3.5c4 0 5 10 9 10H20M4 17h3.5c1.4 0 2.4-1.2 3.3-2.6M13.2 9.6C14 8.2 15 7 16.5 7H20M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5',
    book: 'M5 4.5h11a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11',
    paste: 'M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1zM8 6H6.5A1.5 1.5 0 0 0 5 7.5v12A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-12A1.5 1.5 0 0 0 17.5 6H16M9 12h6M9 16h4',
    share: 'M12 15V4M8 7.5l4-4 4 4M6.5 11H6a1.5 1.5 0 0 0-1.5 1.5v6A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 18 11h-.5',
    copy: 'M9 8.5h10.5V20H9zM5 15.5V4h10.5',
    image: 'M4.5 5.5h15v13h-15zM8.6 10.2a1.4 1.4 0 1 0 0-2.8 1.4 1.4 0 0 0 0 2.8zM4.5 16l4.6-4.6 3.6 3.6 2.8-2.8 4 4',
    up: 'M6 15l6-6 6 6',
    move: 'M4 7.5h6.5l2 2.5H20v9H4zM9.5 14.5h6M13.5 12l2.5 2.5-2.5 2.5',
    sort: 'M8 5v14M4.5 15.5 8 19l3.5-3.5M16 19V5M12.5 8.5 16 5l3.5 3.5',
    grip: 'M9 5.9a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 1 0 0-2.2zM15 5.9a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 1 0 0-2.2zM9 10.9a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 1 0 0-2.2zM15 10.9a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 1 0 0-2.2zM9 15.9a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 1 0 0-2.2zM15 15.9a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 1 0 0-2.2z',
    sparkle: 'M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9zM18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z'      // layar belajar: penanda saran (rekomendasi pengulangan)
  };
  UI.icon = function (name, cls) {
    var d = P[name] || '';
    return '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
  };
  UI.iconEl = function (name, cls) { var t = document.createElement('span'); t.innerHTML = UI.icon(name, cls); return t.firstChild; };

  /** Bilah atas untuk lapisan layar penuh: tombol kembali, judul, aksi di kanan. */
  UI.fullBar = function (o) {
    var back = h('button.btn.btn-icon', { type: 'button', 'aria-label': o.backLabel || __t('Kembali'), onclick: o.onBack }, UI.iconEl(o.backIcon || 'back'));
    return h('div.fullbar', back,
      h('div.fullbar-title', h('div.t', { text: o.title || '' }), o.sub ? h('div.s', { text: o.sub }) : null),
      h('div.fullbar-actions', o.actions || []));
  };
  /** Tombol kecil "ふ" untuk menyalakan furigana dari dalam layar penuh. */
  UI.furiButton = function () {
    var b = h('button.furi-mini.jp', { type: 'button', title: 'Furigana (cara baca kanji)', 'aria-label': 'Furigana' }, 'ふ');
    var sync = function () { b.setAttribute('aria-pressed', FC.store.get('furigana') ? 'true' : 'false'); };
    b.addEventListener('click', function () { FC.store.set('furigana', !FC.store.get('furigana')); });
    var off = FC.bus.on('furigana', function () { if (!b.isConnected) return off(); sync(); });
    sync(); return b;
  };

  /* ---------- lapisan + tombol Kembali ---------- */
  /* Semua lapisan berbagi SATU entri riwayat browser: dibuat saat lapisan pertama dibuka, dilepas saat yang terakhir tertutup.
     Pelepasan ditunda satu putaran (relTimer) dan dibatalkan kalau lapisan baru langsung dibuka (dialog password → lembar deck),
     serta pendorongan entri baru menunggu history.back() yang masih berjalan (pendingPush). Tanpa ini tombol Kembali bisa
     mundur satu langkah terlalu jauh dan melempar pengguna ke Beranda. */
  var stack = [], entry = false, ignorePop = 0, relTimer = 0, pendingPush = false;
  function pushEntry() { try { history.pushState({ fc: 1 }, ''); entry = true; } catch (e) {} }
  function ensureEntry() {
    if (relTimer) { clearTimeout(relTimer); relTimer = 0; }
    if (entry) return;
    if (ignorePop > 0) { pendingPush = true; return; }
    pushEntry();
  }
  function releaseEntry() {
    if (!entry || stack.length || relTimer) return;
    relTimer = setTimeout(function () {
      relTimer = 0;
      if (entry && !stack.length) { entry = false; ignorePop++; try { history.back(); } catch (e) { ignorePop--; } }
    }, 0);
  }
  window.addEventListener('popstate', function () {
    if (ignorePop > 0) {
      ignorePop--;
      if (!ignorePop && pendingPush) { pendingPush = false; if (stack.length) pushEntry(); }
      return;
    }
    entry = false;
    if (stack.length) closeLayer(stack[stack.length - 1], true);
    if (stack.length) ensureEntry();
  });
  function closeLayer(L, fromPop) {
    if (L.closed) return;
    L.closed = true;
    var i = stack.indexOf(L); if (i >= 0) stack.splice(i, 1);
    L.el.classList.remove('in');
    var gone = function () { if (L.el.parentNode) L.el.parentNode.removeChild(L.el); };
    setTimeout(gone, L.kind === 'full' ? 0 : 260);
    document.body.classList.toggle('layer-full', stack.some(function (x) { return x.kind === 'full'; }));
    try { if (L.onClose) L.onClose(); } catch (e) { console.error(e); }
    if (!fromPop) releaseEntry();
  }
  /**
   * Buka lapisan. kind: 'sheet' | 'dialog' | 'full'. build(layer) mengisi layer.el.
   * Kembalikan {el, close}. Tombol Kembali (HP) menutup lapisan paling atas.
   */
  UI.layer = function (kind, build, onClose) {
    var el = h('div.layer' + (kind === 'full' ? '.full' : ''));
    var L = { el: el, kind: kind, closed: false, onClose: onClose, close: function () { closeLayer(L, false); } };
    stack.push(L);
    el.style.zIndex = String(50 + stack.length);          // yang dibuka belakangan selalu di atas (di bawah toast z=90)
    document.getElementById('layers').appendChild(el);
    if (kind !== 'full') {
      var bd = h('div.backdrop', { onclick: function () { if (L.dismissable !== false) L.close(); } });
      el.appendChild(bd);
    }
    L.dismissable = true;
    build(L);
    ensureEntry();
    document.body.classList.toggle('layer-full', kind === 'full' || stack.some(function (x) { return x.kind === 'full'; }));
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('in'); }); });
    return L;
  };
  UI.topLayer = function () { return stack[stack.length - 1] || null; };
  /** Salinan daftar lapisan yang terbuka (dari bawah ke atas). */
  UI.layers = function () { return stack.slice(); };
  UI.closeAllLayers = function () { stack.slice().reverse().forEach(function (L) { closeLayer(L, false); }); };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && stack.length) { var t = stack[stack.length - 1]; if (t.kind !== 'full' && t.dismissable !== false) { e.preventDefault(); t.close(); } }
  });

  /** Lembar bawah (di layar lebar jadi dialog di tengah). body: Node. Mengembalikan layer. */
  UI.sheet = function (opts, onClose) {
    return UI.layer('sheet', function (L) {
      var head = h('div.sheet-head', h('div', h('h2.sheet-title', opts.title || ''), opts.sub ? h('p.sheet-sub', opts.sub) : null),
        h('button.btn.btn-icon', { type: 'button', 'aria-label': __t('Tutup'), onclick: function () { L.close(); } }, UI.iconEl('close')));
      var sh = h('div.sheet', { role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.title || 'Lembar' }, h('div.sheet-grip'), head, opts.body);
      L.sheet = sh; L.el.appendChild(sh);
      setTimeout(function () { var f = sh.querySelector('[autofocus],button.btn-primary,button,input'); if (f && opts.focus !== false) f.focus({ preventScroll: true }); }, 60);
    }, onClose);
  };

  /** Dialog tengah dengan tombol. actions: [{label, primary, danger, value, keepOpen, onclick}] → Promise<value> */
  UI.dialog = function (opts) {
    return new Promise(function (resolve) {
      var done = false, input = null, err = null;
      var finish = function (v) { if (!done) { done = true; resolve(v); } };
      var L = UI.layer('dialog', function (L) {
        if (opts.input) { input = h('input.input', { type: opts.input.type || 'text', placeholder: opts.input.placeholder || '', autocomplete: 'off', 'aria-label': opts.input.label || opts.title, autofocus: true }); }
        err = h('p.err', { role: 'alert' });
        var btns = opts.actions.map(function (a) {
          return h('button.btn' + (a.primary ? '.btn-primary' : '') + (a.danger ? '.btn-danger' + (a.primary ? '.solid' : '') : ''), { type: 'button', onclick: function () {
            if (a.onclick) { var r = a.onclick({ input: input, error: err, shake: function () { if (input) { input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake'); input.focus(); } } }); if (r === false) return; }
            finish(a.value); L.close();
          } }, a.label);
        });
        var d = h('div.dialog', { role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.title }, h('h2', opts.title), opts.text ? h('p', opts.text) : null, opts.body || null, input, opts.input ? err : null, h('div.actions', btns));
        if (input) input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var p = btns[opts.actions.findIndex(function (a) { return a.primary; })]; if (p) p.click(); } });
        L.el.appendChild(d);
        setTimeout(function () { (input || d.querySelector('.btn-primary') || d.querySelector('button')).focus(); }, 60);
      }, function () { finish(opts.cancelValue === undefined ? false : opts.cancelValue); });
    });
  };
  UI.confirm = function (opts) {
    return UI.dialog({ title: opts.title, text: opts.text, cancelValue: false, actions: [
      { label: opts.cancel || __t('Batal'), value: false },
      { label: opts.ok || 'Ya', value: true, primary: true, danger: !!opts.danger }
    ] });
  };
  UI.alert = function (title, text, ok) { return UI.dialog({ title: title, text: text, actions: [{ label: ok || __t('Mengerti'), value: true, primary: true }] }); };

  /** Minta kata sandi untuk deck/kuis terkunci. Teksnya sama dengan aplikasi lama (data/locks.js). */
  UI.askPassword = function (title, kind, lock, key) {
    var D = FC.data;
    if (D.isUnlocked(key)) return Promise.resolve(true);
    return UI.dialog({
      title: '🔒 ' + title, text: D.lockText(kind, lock.tier), input: { type: 'password', placeholder: 'Password…', label: 'Password' }, cancelValue: false,
      actions: [
        { label: __t('Batal'), value: false },
        { label: 'Buka 🔓', value: true, primary: true, onclick: function (ctx) {
          if (ctx.input.value === lock.pw) { D.unlock(key); return true; }
          ctx.error.textContent = D.wrongText(); ctx.input.value = ''; ctx.shake(); return false;
        } }
      ]
    });
  };

  /** Lencana gembok: PRO / Exclusive / Admin (admin bergantian "Admin"/"Danger" seperti dulu). */
  UI.tier = function (tier) {
    if (tier === 'admin') return h('span.tier.tier-admin', { title: 'Deck admin' }, '💀', h('span.alt', h('span', 'Admin'), h('span', 'Danger')));
    if (tier === 'exclusive') return h('span.tier.tier-exclusive', { title: 'Deck exclusive' }, '👑', 'Exclusive', '💎');
    return h('span.tier.tier-pro', { title: 'Deck pro' }, UI.iconEl('lock', 'sm'), 'PRO');
  };

  /** Dialog kemajuan yang tidak bisa ditutup (pekerjaan panjang: cadangan, pemulihan). Mengembalikan {set(pecahan 0..1, teks), close()}. */
  UI.progress = function (title, text) {
    var bar = h('div.bar', h('i')), msg = h('p.bk-msg', text || ''), closed = false;
    var L = UI.layer('dialog', function (L) {
      L.dismissable = false;
      L.el.appendChild(h('div.dialog', { role: 'alertdialog', 'aria-modal': 'true', 'aria-label': title }, h('h2', title), msg, bar));
    }, function () { return false; });
    return {
      set: function (f, t) { if (closed) return; bar.firstChild.style.width = Math.round(Math.max(0, Math.min(1, f || 0)) * 100) + '%'; if (t != null) msg.textContent = t; },
      close: function () { if (closed) return; closed = true; L.close(); }
    };
  };

  /* ---------- toast ---------- */
  UI.toast = function (msg, opts) {
    opts = opts || {};
    var box = document.getElementById('toasts'), el = h('div.toast', { role: 'status' }, h('span', msg));
    if (opts.action) el.appendChild(h('button', { type: 'button', onclick: function () { try { opts.action.onclick(); } finally { gone(); } } }, opts.action.label));
    box.appendChild(el);
    var t = setTimeout(gone, opts.ms || 3800);
    function gone() { clearTimeout(t); if (!el.parentNode) return; el.classList.add('out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260); }
    return { close: gone };
  };

  /* ---------- bulan merah (赤月) ---------- */
  // luas bagian terang (0..1) untuk bulan sabit hasil dua lingkaran sepusat bergeser sejauh d (satuan r)
  function litFraction(d) { if (d <= 0) return 0; if (d >= 2) return 1; var lens = 2 * Math.acos(d / 2) - (d / 2) * Math.sqrt(4 - d * d); return 1 - lens / Math.PI; }
  function offsetFor(p) { var lo = 0, hi = 2; for (var i = 0; i < 30; i++) { var mid = (lo + hi) / 2; if (litFraction(mid) < p) lo = mid; else hi = mid; } return (lo + hi) / 2; }
  var moonSeq = 0;
  /** SVG bulan: p = 0..1 bagian yang menyala. Mengembalikan {el, set(p, animateMs)}. */
  UI.moon = function (p, size, opts) {
    opts = opts || {};
    var R = 44, id = 'mk' + (++moonSeq), NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('width', size); svg.setAttribute('height', size); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', opts.label || __t('Kemajuan hari ini'));
    svg.innerHTML = '<defs><mask id="' + id + '"><rect width="100" height="100" fill="#000"/><circle cx="50" cy="50" r="' + R + '" fill="#fff"/><circle class="shade" cx="50" cy="50" r="' + (R + 0.4) + '" fill="#000"/></mask></defs>' +
      '<circle cx="50" cy="50" r="' + R + '" fill="var(--moon-body)" stroke="var(--moon-track)" stroke-width="' + (opts.ring || 2.2) + '"/>' +
      '<circle cx="50" cy="50" r="' + R + '" fill="var(--seal)" mask="url(#' + id + ')"/>';
    var shade = svg.querySelector('.shade'), cur = 0, raf = 0;
    function draw(v) { cur = v; shade.setAttribute('cx', 50 + offsetFor(Math.min(1, Math.max(0, v))) * R + (v >= 0.999 ? 10 : 0)); }
    draw(p || 0);
    return {
      el: svg,
      set: function (to, ms) {
        cancelAnimationFrame(raf);
        if (!ms || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return draw(to);
        var from = cur, t0 = performance.now();
        (function step(now) { var k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3); draw(from + (to - from) * e); if (k < 1) raf = requestAnimationFrame(step); })(t0);
      }
    };
  };

  /* ---------- lain-lain ---------- */
  /* APK: isi berkas dititipkan dulu ke berkas sementara di sisi native (potongan kecil) SEBELUM dialog Android dibuka; dialog
     "Simpan sebagai" / menu "Bagikan" hanya membawa nama berkas. Dulu seluruh isi ikut dalam satu panggilan: bila Android
     mematikan/memuat ulang aplikasi saat dialog terbuka, isinya hilang dan berkas yang terbentuk 0 B.
     Isi boleh teks (string) atau biner (Blob atau Uint8Array, mis. paket cadangan .zip / paket deck .akdeck): biner dikirim per potongan base64 dan didekode di sisi native.
     APK lama yang belum bisa menulis biner menjawab tanpa `binary: true`; galatnya berkode 'oldapk' supaya pemanggil bisa memakai cadangan JSON. */
  var CHUNK_BYTES = 196608;      // kelipatan 3 supaya potongan base64 bisa didekode sendiri-sendiri
  function nativeErr(e) {
    var m = (e && e.message) || String(e || '');
    if (/ENOSPC|No space|space left|tidak ada ruang/i.test(m)) m = 'Ruang penyimpanan HP penuh. Kosongkan ruang (hapus berkas atau aplikasi yang tidak dipakai) lalu coba lagi.';
    var x = new Error(m); x.code = e && e.code; return x;
  }
  function nativeSave(filename, payload, o) {
    o = typeof o === 'string' ? { note: o } : (o || {});   // o = {note, label, title}; string = catatan saja
    var note = o.note;
    if (typeof payload !== 'string' && !(payload instanceof Blob)) payload = new Blob([payload]);   // Uint8Array (paket .akdeck) -> Blob
    var P = function (m, o) { return window.Capacitor.nativePromise('AkatsukiFiles', m, o); };
    var bin = typeof payload !== 'string', want = bin ? payload.size : new Blob([payload]).size, parts = [], chain = Promise.resolve(), i = 0, j, c;
    if (!want) return Promise.reject(new Error('Isi berkas kosong.'));
    var kb = function (n) { return n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB'; };
    var spaceCheck = P('space', {}).then(function (r) {
      if (r && r.free != null && r.free < want * 1.3 + 2097152) throw new Error('Ruang penyimpanan HP kurang. Berkas ini ' + kb(want) + ' dan butuh ruang kosong sekitar ' + kb(Math.round(want * 1.3)) + ' (tersisa ' + kb(r.free) + '). Kosongkan ruang lalu coba lagi.');
    }, function () { /* APK lama tanpa metode ini: lanjut */ });
    if (bin) { for (i = 0; i < want; i += CHUNK_BYTES) parts.push([i, Math.min(want, i + CHUNK_BYTES)]); }
    else {
      while (i < payload.length) { j = Math.min(i + 150000, payload.length); c = payload.charCodeAt(j - 1); if (j < payload.length && c >= 0xD800 && c <= 0xDBFF) j--; parts.push(payload.slice(i, j)); i = j; }
    }
    return spaceCheck.then(function () {
      parts.forEach(function (p, k) {
        chain = chain.then(function () {
          if (!bin) return P('stage', { filename: filename, index: k, data: p });
          return payload.slice(p[0], p[1]).arrayBuffer().then(function (buf) { return P('stage', { filename: filename, index: k, data: FC.media.toB64(buf), encoding: 'base64' }); }).then(function (r) {
            if (!r || r.binary !== true) { var e = new Error('APK ini belum bisa menyimpan berkas cadangan terkompresi.'); e.code = 'oldapk'; throw e; }
          });
        });
      });
      return chain;
    }).then(function () {
      return UI.dialog({ title: o.title || ((o.label || 'Cadangan') + ' siap'), text: 'Ukuran ' + kb(want) + '. ' + (note ? note + ' ' : '') + '"Simpan ke folder" membuka dialog Android (pilih folder Download). Kalau gagal atau hasilnya kosong, pakai "Bagikan" lalu pilih Drive, Telegram, atau WhatsApp.', cancelValue: false, actions: [
        { label: __t('Batal'), value: false }, { label: __t('Bagikan'), value: 'share' }, { label: 'Simpan ke folder', value: 'save', primary: true }] });
    }).then(function (mode) {
      if (!mode) return { cancelled: true };
      if (mode === 'share') return P('share', { filename: filename }).then(function () { return { shared: true }; });
      return P('saveAs', { filename: filename }).then(function (r) {
        if (r && r.cancelled) return r;
        if (!r || !r.bytes || (bin ? r.bytes !== want : r.bytes < want * 0.98)) throw new Error('Berkas tersimpan tidak lengkap (' + ((r && r.bytes) || 0) + ' dari ' + want + ' byte). Coba tombol "Bagikan".');
        return r;
      });
    }).catch(function (e) { throw nativeErr(e); });
  }
  /** Simpan/unduh berkas. data: string (teks), Blob atau Uint8Array (biner). opts = {note, label, title} (teks dialog APK). Mengembalikan null (unduhan browser) atau {uri,name,bytes} / {cancelled} / {shared} / {failed} (APK). */
  UI.download = function (filename, data, type, opts) {
    var C = window.Capacitor;
    if (C && C.nativePromise && C.isNativePlatform && C.isNativePlatform()) {   // APK
      return nativeSave(filename, typeof data === 'string' || data == null ? String(data) : data, opts).then(function (r) {
        if (r && r.name) UI.toast('Tersimpan: ' + r.name, { ms: 6000 });
        return r || {};
      }).catch(function (e) {
        var m = (e && e.message) || '';
        if (e && e.code === 'oldapk') return { failed: true, oldApk: true };
        UI.alert('Berkas gagal disimpan', /unable to find plugin|not implemented/i.test(m) ? 'Fitur simpan berkas belum terpasang di APK ini. Bangun ulang APK dari zip terbaru.' : (m || 'Coba lagi.'));
        return { failed: true };
      });
    }
    var blob = data instanceof Blob ? data : new Blob([data], { type: type || 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 30000);
    return Promise.resolve(null);
  };
  UI.pickFile = function (accept) {
    return new Promise(function (resolve) {
      var inp = h('input', { type: 'file', accept: accept || '.json', style: { display: 'none' } });
      inp.addEventListener('change', function () { var f = inp.files && inp.files[0]; if (!f) return resolve(null); var r = new FileReader(); r.onload = function () { resolve({ name: f.name, text: r.result }); }; r.onerror = function () { resolve(null); }; r.readAsText(f); });
      document.body.appendChild(inp); inp.click(); setTimeout(function () { inp.remove(); }, 60000);
    });
  };

  /** Pilih satu berkas TANPA membacanya ke memori (cadangan besar). Promise<File|null>. */
  UI.pickBlob = function (accept) {
    return new Promise(function (resolve) {
      var done = false, inp = h('input', { type: 'file', accept: accept || '', style: { display: 'none' }, 'aria-hidden': 'true', tabindex: '-1' });
      var fin = function (f) { if (done) return; done = true; resolve(f || null); };
      inp.addEventListener('change', function () { fin(inp.files && inp.files[0]); });
      inp.addEventListener('cancel', function () { fin(null); });
      document.body.appendChild(inp); inp.click(); setTimeout(function () { inp.remove(); }, 600000);
    });
  };

  /**
   * Pilih satu berkas APA PUN dan baca sebagai byte (dipakai impor deck: paket .akdeck atau teks). max = batas ukuran (byte).
   * Promise<null | {name, size, u8} | {name, size, tooBig:true} | {name, size, failed:true}>. Tanpa izin tambahan.
   */
  UI.pickBinary = function (accept, max) {
    return new Promise(function (resolve) {
      var done = false, inp = h('input', { type: 'file', accept: accept || '', style: { display: 'none' }, 'aria-hidden': 'true', tabindex: '-1' });
      var fin = function (v) { if (done) return; done = true; resolve(v); };
      inp.addEventListener('cancel', function () { fin(null); });
      inp.addEventListener('change', function () {
        var f = inp.files && inp.files[0]; if (!f) return fin(null);
        if (max && f.size > max) return fin({ name: f.name, size: f.size, tooBig: true });
        var r = new FileReader();
        r.onload = function () { fin({ name: f.name, size: f.size, u8: new Uint8Array(r.result) }); };
        r.onerror = function () { fin({ name: f.name, size: f.size, failed: true }); };
        r.readAsArrayBuffer(f);
      });
      document.body.appendChild(inp); inp.click(); setTimeout(function () { inp.remove(); }, 60000);
    });
  };

  /** Pilih satu gambar dari galeri atau penyimpanan perangkat (tanpa izin tambahan). Promise<File|null>. */
  UI.pickImage = function () {
    return new Promise(function (resolve) {
      var done = false, inp = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, 'aria-hidden': 'true', tabindex: '-1' });
      var fin = function (f) { if (done) return; done = true; resolve(f || null); };
      inp.addEventListener('change', function () { fin(inp.files && inp.files[0]); });
      inp.addEventListener('cancel', function () { fin(null); });
      document.body.appendChild(inp); inp.click(); setTimeout(function () { inp.remove(); }, 60000);
    });
  };

  /** Cantumkan tombol ★ yang sinkron dengan penyimpanan. */
  UI.starButton = function (card, sh) {
    var cid = FC.data.cid(card);
    var b = h('button.btn.btn-icon', { type: 'button', 'aria-label': 'Tandai kartu susah' });
    function sync() { var on = FC.store.isStarred(cid); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.setAttribute('aria-label', on ? 'Lepas bintang kartu' : 'Tandai kartu susah'); b.innerHTML = UI.icon('star', on ? 'fill' : ''); }
    b.addEventListener('click', function (e) { e.stopPropagation(); var on = FC.store.setStar(cid, card, sh || FC.data.shardOfCard(cid), undefined); sync(); U.vibrate(8); FC.bus.emit('stars'); if (on) UI.toast('Masuk ke Kartu Susah'); });
    sync(); return b;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = UI;
})(typeof window !== 'undefined' ? window : globalThis);
