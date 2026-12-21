/* =====================================================================
   js/ui/richedit.js — PENYUNTING TEKS BERFORMAT untuk formulir kartu (tebal, miring, garis bawah, stabilo berwarna, hapus format, undo/redo).
   • RE.editor(opts)   satu kolom teks satu baris (contenteditable). Sumber kebenaran BUKAN HTML-nya, melainkan model {teks, rentang}
                       dari js/core/richtext.js: setiap perubahan DOM dibaca ulang menjadi teks + rentang (hanya <b> <i> <u> <mark class=uhl-N>
                       yang dikenali; gaya, atribut, dan elemen lain diabaikan), dan setiap perintah format menggambar ulang DOM dari model.
                       Jadi HTML tempelan atau seretan tidak pernah masuk: tempel dan seret selalu diubah menjadi teks biasa.
   • RE.toolbar()      satu bilah alat kecil per formulir; bekerja pada kolom yang terakhir difokus.
   Perhatian HP:
   • Tombol bilah memakai pointerdown/mousedown preventDefault, jadi fokus dan seleksi tetap di kolom (papan ketik tidak menutup, seleksi tidak hilang).
     Seleksi disimpan juga sebagai posisi angka dan dipulihkan setelah penggambaran ulang, sehingga format bisa ditumpuk tanpa memilih ulang.
   • IME Jepang: selama komposisi (compositionstart..end, atau input isComposing) DOM tidak pernah disentuh, tidak dibaca, tidak digambar ulang.
     Enter dibaca lewat keydown (bukan saat komposisi) dan beforeinput insertParagraph (Android sering mengirim keyCode 229).
   • Undo/redo dikelola sendiri (riwayat model), bukan riwayat bawaan browser yang rusak bila DOM digambar ulang.
   • Bilah memakai position: sticky; bottom: var(--rte-kb) supaya tetap di atas papan ketik (visualViewport menghitung --rte-kb).
   ===================================================================== */
(function (root) {
  'use strict';
  var FC = root.FC, U = FC.util, UI = FC.ui, RT = FC.richText, h = U.h;
  var RE = FC.richEdit = {};
  var HIST = 100, COALESCE = 900, COMPOSE_STALE = 6000;
  var json = JSON.stringify, cpLen = function (s) { return Array.from(s).length; };
  var BREAKS_SRC = '[\\t-\\r\\u2028\\u2029]', JUNK_SRC = '[\\u0000-\\u0008\\u000e-\\u001f\\u007f-\\u009f\\u200b\\u202a-\\u202e\\u2066-\\u2069\\ufeff]';
  var BREAKS = new RegExp(BREAKS_SRC, 'g'), JUNK = new RegExp(JUNK_SRC, 'g');         // untuk mengganti
  var HAS_ODD = new RegExp(BREAKS_SRC + '|' + JUNK_SRC);                              // untuk memeriksa (tanpa flag g: tidak menyimpan lastIndex)
  var active = null;                                                // kolom yang terakhir difokus (untuk pembaruan keadaan tombol)

  /* =====================================================================
     Kolom
     ===================================================================== */
  RE.editor = function (o) {
    o = o || {};
    var max = o.max || 300, bar = o.bar || null;
    var el = h('div.input.rte' + (o.jp ? '.jp' : ''), {
      contenteditable: 'true', role: 'textbox', 'aria-multiline': 'false', tabindex: '0', lang: o.lang || '',
      autocapitalize: 'off', autocorrect: 'off', spellcheck: o.spell ? 'true' : 'false', enterkeyhint: o.enter || 'next',
      'data-placeholder': o.placeholder || '', 'data-rte': '1', 'data-field': o.field || '', translate: 'no'
    });
    var st = { text: '', spans: [] }, undo = [], redo = [], lastKind = '', lastAt = 0, saved = null;
    var composing = false, composeAt = 0, ed = { el: el, bar: bar };

    /* ---------- DOM ⇄ model ---------- */
    function readDom() {
      var text = '', runs = [];
      (function walk(node, m, c) {
        for (var n = node.firstChild; n; n = n.nextSibling) {
          if (n.nodeType === 3) {
            var d = n.data.replace(/\u00a0/g, ' ');
            if (d) { runs.push([text.length, text.length + d.length, m, c]); text += d; }
          } else if (n.nodeType === 1) {
            var tag = n.nodeName.toLowerCase(), m2 = m, c2 = c;
            if (tag === 'br' || tag === 'script' || tag === 'style' || tag === 'template') continue;
            if (tag === 'b' || tag === 'strong') m2 |= RT.B;
            else if (tag === 'i' || tag === 'em') m2 |= RT.I;
            else if (tag === 'u') m2 |= RT.U;
            else if (tag === 'mark') { var k = /(?:^|\s)uhl-(\d)(?:\s|$)/.exec(n.getAttribute('class') || ''); if (k) { m2 |= RT.H; c2 = +k[1]; } }
            walk(n, m2, c2);
          }
        }
      })(el, 0, 0);
      return { text: text, spans: RT.normalize(text, runs) };
    }
    function wrapEl(tag, child) { var e = document.createElement(tag); e.appendChild(child); return e; }
    function segNode(g) {
      var n = document.createTextNode(g.t);
      if (g.m & RT.U) n = wrapEl('u', n);
      if (g.m & RT.I) n = wrapEl('i', n);
      if (g.m & RT.B) n = wrapEl('b', n);
      if (g.m & RT.H) { var mk = wrapEl('mark', n); mk.className = 'uhl uhl-' + (g.c | 0); n = mk; }
      return n;
    }
    function offsetOf(node, o2) {
      var r = document.createRange(); r.setStart(el, 0);
      try { r.setEnd(node, o2); } catch (x) { return 0; }
      return r.toString().length;
    }
    function selOffsets() {
      var s = root.getSelection && root.getSelection();
      if (!s || !s.rangeCount) return null;
      var r = s.getRangeAt(0);
      if (!el.contains(r.startContainer) || !el.contains(r.endContainer)) return null;
      return { s: offsetOf(r.startContainer, r.startOffset), e: offsetOf(r.endContainer, r.endOffset) };
    }
    function place(p) {
      var w = document.createTreeWalker(el, 4 /* SHOW_TEXT */, null), acc = 0, n, last = null;
      while ((n = w.nextNode())) { var L = n.data.length; if (p <= acc + L) return [n, p - acc]; acc += L; last = n; }
      return last ? [last, last.data.length] : [el, 0];
    }
    function setSel(s, e) {
      var sel = root.getSelection && root.getSelection(); if (!sel) return;
      var a = place(s), b = place(e), r = document.createRange();
      try { r.setStart(a[0], a[1]); r.setEnd(b[0], b[1]); sel.removeAllRanges(); sel.addRange(r); } catch (x) { /* abaikan */ }
    }
    /** Gambar ulang DOM dari model. s/e (opsional) = seleksi yang dipulihkan; kolom difokuskan bila perlu. */
    function render(text, spans, s, e) {
      U.clear(el);
      RT.segments(text, spans).forEach(function (g) { el.appendChild(segNode(g)); });
      if (s != null) {
        if (document.activeElement !== el) { try { el.focus({ preventScroll: true }); } catch (x) { el.focus(); } }
        setSel(s, e == null ? s : e);
      }
    }
    var fire = function () { try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (x) { /* abaikan */ } };
    var isComposing = function () { if (composing && Date.now() - composeAt > COMPOSE_STALE) composing = false; return composing; };   // jaga-jaga compositionend yang tak pernah datang

    /* ---------- riwayat ---------- */
    function commit(next, kind, sel) {
      var now = Date.now();
      if (!(kind === 'type' && lastKind === 'type' && now - lastAt < COALESCE)) {
        undo.push({ text: st.text, spans: st.spans, sel: sel || null });
        if (undo.length > HIST) undo.shift();
      }
      redo = []; st = next; lastKind = kind; lastAt = now;
      if (bar) bar.refresh();
    }
    /** Ambil perubahan yang dibuat browser (ketikan, hapus, koreksi) yang belum masuk model. */
    function flush() {
      var cur = readDom();
      if (cur.text !== st.text || json(cur.spans) !== json(st.spans)) commit(cur, 'type');
    }
    var sameModel = function (a, b) { return a.text === b.text && json(a.spans) === json(b.spans); };
    function diffEnd(from, to) {                                      // akhir bagian yang berbeda pada `to` (letak caret setelah undo/redo)
      var p = 0, n = Math.min(from.length, to.length);
      while (p < n && from.charCodeAt(p) === to.charCodeAt(p)) p++;
      var q = 0; while (q < n - p && from.charCodeAt(from.length - 1 - q) === to.charCodeAt(to.length - 1 - q)) q++;
      return to.length - q;
    }
    function restore(snap, redoSel) {
      var from = st; st = { text: snap.text, spans: snap.spans }; lastKind = 'undo'; lastAt = 0;
      var s, e;
      if (snap.sel && snap.text === from.text) { s = snap.sel.s; e = snap.sel.e; } else { s = e = diffEnd(from.text, snap.text); }
      render(snap.text, snap.spans, s, e); saved = { s: s, e: e }; fire();
      if (bar) bar.refresh();
    }
    ed.undo = function () {
      if (isComposing() || !undo.length) return false;
      flush(); if (!undo.length) return false;
      var prev = undo.pop(); redo.push({ text: st.text, spans: st.spans, sel: liveSel() });
      restore(prev); return true;
    };
    ed.redo = function () {
      if (isComposing() || !redo.length) return false;
      flush(); if (!redo.length) return false;
      var nxt = redo.pop(); undo.push({ text: st.text, spans: st.spans, sel: liveSel() });
      restore(nxt); return true;
    };
    ed.canUndo = function () { return undo.length > 0; };
    ed.canRedo = function () { return redo.length > 0; };

    /* ---------- seleksi & perintah format ---------- */
    function liveSel() { var s = selOffsets(); return s ? { s: s.s, e: s.e } : saved; }
    ed.captureSel = function () { if (document.activeElement === el) { var s = selOffsets(); if (s) saved = s; } };
    function range() {
      var live = selOffsets(), sel = live && live.s !== live.e ? live : saved;
      if (!sel || sel.s === sel.e) return null;
      return { s: Math.min(sel.s, sel.e), e: Math.max(sel.s, sel.e) };
    }
    /** Keadaan pilihan saat ini untuk tombol: {b,i,u,h,color,empty}. */
    ed.stateNow = function () {
      var r = range();
      if (!r || isComposing()) return { b: false, i: false, u: false, h: false, color: -1, empty: true };
      var cur = sameModel(readDomSafe(), st) ? st : readDomSafe();
      return RT.stateOf(cur.text, cur.spans, r.s, r.e);
    };
    function readDomSafe() { return isComposing() ? st : readDom(); }
    /** Terapkan fungsi format fn(teks, rentang, s, e) pada pilihan. Mengembalikan true bila ada pilihan (walau tanpa perubahan). */
    function apply(fn) {
      if (isComposing()) { UI.toast('Selesaikan dulu ketikanmu, baru beri format.'); return false; }
      flush();
      var r = range();
      if (!r) { UI.toast('Pilih dulu teks yang mau diberi format.'); return false; }
      var spans = fn(st.text, st.spans, r.s, r.e);
      if (json(spans) === json(st.spans)) return true;
      commit({ text: st.text, spans: spans }, 'fmt', { s: r.s, e: r.e });
      render(st.text, st.spans, r.s, r.e); saved = { s: r.s, e: r.e }; fire();
      return true;
    }
    ed.flag = function (f) { return apply(function (t, sp, s, e) { return RT.toggle(t, sp, s, e, f); }); };
    ed.highlight = function (color) { return apply(function (t, sp, s, e) { return RT.highlight(t, sp, s, e, color); }); };
    ed.unhighlight = function () { return apply(RT.unhighlight); };
    ed.clearFormat = function () { return apply(RT.clear); };

    /* ---------- isi ---------- */
    ed.getRich = function () { var c = isComposing() ? st : readDom(); return { text: c.text, spans: c.spans.map(function (r) { return r.slice(); }) }; };
    ed.setRich = function (text, spans) {
      text = String(text == null ? '' : text);
      st = { text: text, spans: RT.normalize(text, spans) }; undo = []; redo = []; lastKind = 'set'; lastAt = 0; saved = null; composing = false;
      render(st.text, st.spans);
      if (bar) bar.refresh();
    };
    ed.focus = function (o2) { try { el.focus(o2 || {}); } catch (x) { el.focus(); } };
    Object.defineProperty(el, 'value', { get: function () { return ed.getRich().text; }, set: function (v) { ed.setRich(v, []); } });
    el.rte = ed; el.rteGet = ed.getRich; el.rteSet = ed.setRich;

    /** Tempel / sisipkan teks BIASA di posisi seleksi (format sekitar diwarisi bila sama di kedua sisi). */
    function insert(t) {
      t = String(t == null ? '' : t).replace(BREAKS, ' ').replace(JUNK, '');
      if (!t || isComposing()) return;
      flush();
      var live = liveSel() || { s: st.text.length, e: st.text.length }, s = Math.min(live.s, live.e), e = Math.max(live.s, live.e);
      var room = max - (cpLen(st.text) - cpLen(st.text.slice(s, e)));
      if (room <= 0) { UI.toast('Sudah mencapai batas ' + max + ' huruf.'); return; }
      var arr = Array.from(t); if (arr.length > room) { t = arr.slice(0, room).join(''); UI.toast('Teks dipotong sampai batas ' + max + ' huruf.'); }
      var r = RT.splice(st.text, st.spans, s, e, t), p = s + t.length;
      commit({ text: r.text, spans: r.spans }, 'paste', { s: s, e: e });
      render(st.text, st.spans, p, p); saved = { s: p, e: p }; fire();
    }

    /* ---------- peristiwa ---------- */
    function sync() {
      if (isComposing()) return;
      var cur = readDom(), sel = null;
      if (HAS_ODD.test(cur.text)) {                                  // baris baru dari papan ketik/IME → spasi (1 : 1, rentang tetap)
        sel = selOffsets();
        var t2 = cur.text.replace(BREAKS, ' ').replace(JUNK, ''); cur = { text: t2, spans: RT.normalize(t2, cur.spans) };
        render(cur.text, cur.spans, sel ? Math.min(sel.s, cur.text.length) : null, sel ? Math.min(sel.e, cur.text.length) : null);
      }
      if (cpLen(cur.text) > max) {
        var cut = Array.from(cur.text).slice(0, max).join('');
        cur = { text: cut, spans: RT.normalize(cut, cur.spans) };
        render(cur.text, cur.spans, cut.length); UI.toast('Sudah mencapai batas ' + max + ' huruf.');
      } else if (!cur.text && el.firstChild) { U.clear(el); }         // sisa <br> dari penghapusan: kosongkan agar placeholder tampil
      if (!sameModel(cur, st)) commit(cur, 'type');
    }
    el.addEventListener('compositionstart', function () { composing = true; composeAt = Date.now(); });
    el.addEventListener('compositionupdate', function () { composing = true; composeAt = Date.now(); });
    el.addEventListener('compositionend', function () { composing = false; sync(); });
    el.addEventListener('input', function (e) {
      if (e.isComposing) { composing = true; composeAt = Date.now(); return; }
      if (composing && !e.isComposing && e.inputType !== 'insertCompositionText') composing = false;
      sync();
    });
    el.addEventListener('beforeinput', function (e) {
      var t = e.inputType;
      if (t === 'insertParagraph' || t === 'insertLineBreak') {      // kolom satu baris; Enter = ke kolom berikutnya / kirim (diatur formulir)
        e.preventDefault();
        if (!composing && !e.isComposing && typeof el.rteEnter === 'function') el.rteEnter();
      } else if (t === 'historyUndo') { e.preventDefault(); ed.undo(); }
      else if (t === 'historyRedo') { e.preventDefault(); ed.redo(); }
      else if (t === 'formatBold') { e.preventDefault(); ed.flag(RT.B); }
      else if (t === 'formatItalic') { e.preventDefault(); ed.flag(RT.I); }
      else if (t === 'formatUnderline') { e.preventDefault(); ed.flag(RT.U); }
      else if (/^format/.test(t)) e.preventDefault();                // format lain (warna, rata, dll.) tidak didukung
      else if (t === 'insertFromPaste' || t === 'insertFromPasteAsQuotation' || t === 'insertFromDrop' || t === 'insertFromYank') {
        e.preventDefault();                                          // normalnya sudah ditangani paste/drop di bawah; ini jaring pengaman
        var d = e.dataTransfer; insert(d ? d.getData('text/plain') : e.data);
      }
    });
    el.addEventListener('paste', function (e) {
      e.preventDefault();
      var d = e.clipboardData || root.clipboardData;
      insert(d ? (d.getData('text/plain') || d.getData('text')) : '');
    });
    el.addEventListener('drop', function (e) { e.preventDefault(); var d = e.dataTransfer; if (d) insert(d.getData('text/plain')); });
    el.addEventListener('dragover', function (e) { e.preventDefault(); });
    el.addEventListener('keydown', function (e) {
      if (isComposing() || e.isComposing || e.keyCode === 229) return;
      var mod = (e.ctrlKey || e.metaKey) && !e.altKey, k = (e.key || '').toLowerCase();
      if (!mod) return;
      if (k === 'b') { e.preventDefault(); ed.flag(RT.B); }
      else if (k === 'i') { e.preventDefault(); ed.flag(RT.I); }
      else if (k === 'u') { e.preventDefault(); ed.flag(RT.U); }
      else if (k === 'z') { e.preventDefault(); if (e.shiftKey) ed.redo(); else ed.undo(); }
      else if (k === 'y') { e.preventDefault(); ed.redo(); }
    });
    el.addEventListener('focus', function () { active = ed; if (bar) bar.attach(ed); });
    el.addEventListener('blur', function () {
      composing = false;
      var cur = readDom(); if (!sameModel(cur, st)) commit(cur, 'type');
      render(st.text, st.spans);                                     // bentuk DOM baku (buang sisa elemen/gaya buatan browser)
      setTimeout(function () {
        var a = document.activeElement;
        if (bar && !(a && (bar.el.contains(a) || (a.getAttribute && a.getAttribute('data-rte'))))) bar.attach(null);
      }, 0);
    });
    el.addEventListener('mouseup', function () { ed.captureSel(); });
    el.addEventListener('touchend', function () { setTimeout(ed.captureSel, 0); });
    return el;
  };

  // seleksi berubah di mana pun: simpan untuk kolom aktif dan segarkan tombol
  var rafSel = 0;
  document.addEventListener('selectionchange', function () {
    if (!active) return;
    active.captureSel();
    if (rafSel) return;
    rafSel = requestAnimationFrame(function () { rafSel = 0; if (active && active.el.isConnected && active.bar) active.bar.refresh(); });
  });

  /* =====================================================================
     Bilah alat
     ===================================================================== */
  var SVG = function (path) { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>'; };
  var ICON = {
    h: SVG('<path d="M9 11l-5 5v4h4l5-5"/><path d="M15.5 4.5l4 4L11 17l-4-4z"/>'),
    caret: SVG('<path d="M7 10l5 5 5-5"/>'),
    clear: SVG('<path d="M4 7V5h16v2"/><path d="M12 5v6"/><path d="M9 20h6"/><path d="M5 19L19 13" /><path d="M16 16l4 4M20 16l-4 4" />'),
    undo: SVG('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>'),
    redo: SVG('<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/>')
  };

  RE.toolbar = function () {
    var ed = null, cur = 0, btns = {}, T = { ed: null };
    var colors = h('div.rte-colors', { role: 'group', 'aria-label': 'Warna stabilo', hidden: true });
    var el = h('div.rte-bar', { role: 'toolbar', 'aria-label': 'Format teks' });
    T.el = el;

    function mk(op, label, html, cls) {
      var b = h('button.rte-btn' + (cls ? '.' + cls : ''), { type: 'button', 'aria-label': label, title: label, 'data-op': op, 'aria-disabled': 'true' });
      b.innerHTML = html;                                            // html di sini konstanta kode ini, bukan data pengguna
      ['pointerdown', 'mousedown'].forEach(function (ev) { b.addEventListener(ev, function (e) { e.preventDefault(); }); });   // fokus & seleksi tetap di kolom
      b.addEventListener('click', function (e) { e.preventDefault(); if (b.getAttribute('aria-disabled') === 'true') return; act(op, b); });
      btns[op] = b; return b;
    }
    var hbtn = mk('h', 'Stabilo', ICON.h + '<span class="rte-hbar rte-hbar-0"></span>');
    hbtn.setAttribute('aria-pressed', 'false');
    var row = h('div.rte-row',
      mk('b', 'Tebal (Ctrl+B)', '<b>B</b>'), mk('i', 'Miring (Ctrl+I)', '<i>I</i>'), mk('u', 'Garis bawah (Ctrl+U)', '<u>U</u>'),
      h('span.rte-sep', { 'aria-hidden': 'true' }),
      hbtn, mk('palette', 'Pilih warna stabilo', ICON.caret, 'rte-narrow'),
      h('span.rte-sep', { 'aria-hidden': 'true' }),
      mk('clear', 'Hapus format', ICON.clear),
      h('span.rte-sep', { 'aria-hidden': 'true' }),
      mk('undo', 'Urungkan (Ctrl+Z)', ICON.undo), mk('redo', 'Ulangi (Ctrl+Y)', ICON.redo));
    ['b', 'i', 'u'].forEach(function (k) { btns[k].setAttribute('aria-pressed', 'false'); });
    btns.palette.setAttribute('aria-expanded', 'false');

    RT.COLORS.forEach(function (c, n) {
      var s = h('button.rte-sw.rte-sw-' + n, { type: 'button', 'aria-label': 'Stabilo ' + c.label, title: c.label, 'data-color': String(n) });
      ['pointerdown', 'mousedown'].forEach(function (ev) { s.addEventListener(ev, function (e) { e.preventDefault(); }); });
      s.addEventListener('click', function (e) { e.preventDefault(); if (!ed) return; setColor(n); ed.highlight(n); showPalette(false); refresh(); });
      colors.appendChild(s);
    });
    var none = h('button.rte-sw.rte-sw-none', { type: 'button', 'aria-label': 'Hapus stabilo', title: 'Hapus stabilo' }, '×');
    ['pointerdown', 'mousedown'].forEach(function (ev) { none.addEventListener(ev, function (e) { e.preventDefault(); }); });
    none.addEventListener('click', function (e) { e.preventDefault(); if (!ed) return; ed.unhighlight(); showPalette(false); refresh(); });
    colors.appendChild(none);
    el.appendChild(row); el.appendChild(colors);

    function setColor(n) {
      cur = n; var bar = hbtn.querySelector('.rte-hbar'); if (bar) bar.className = 'rte-hbar rte-hbar-' + n;
    }
    function showPalette(on) { colors.hidden = !on; btns.palette.setAttribute('aria-expanded', on ? 'true' : 'false'); }
    function act(op) {
      if (!ed) return;
      if (op === 'b') ed.flag(RT.B); else if (op === 'i') ed.flag(RT.I); else if (op === 'u') ed.flag(RT.U);
      else if (op === 'h') ed.highlight(cur);
      else if (op === 'palette') { showPalette(colors.hidden); return; }
      else if (op === 'clear') ed.clearFormat();
      else if (op === 'undo') ed.undo(); else if (op === 'redo') ed.redo();
      refresh();
    }
    function refresh() {
      var on = !!ed, s = on ? ed.stateNow() : { b: false, i: false, u: false, h: false };
      Object.keys(btns).forEach(function (k) {
        var dis = !on || (k === 'undo' && !ed.canUndo()) || (k === 'redo' && !ed.canRedo());
        btns[k].setAttribute('aria-disabled', dis ? 'true' : 'false');
      });
      btns.b.setAttribute('aria-pressed', s.b ? 'true' : 'false'); btns.i.setAttribute('aria-pressed', s.i ? 'true' : 'false');
      btns.u.setAttribute('aria-pressed', s.u ? 'true' : 'false'); btns.h.setAttribute('aria-pressed', s.h ? 'true' : 'false');
      el.classList.toggle('is-off', !on);
    }
    T.refresh = refresh;
    T.attach = function (e) { ed = e; T.ed = e; if (!e) showPalette(false); refresh(); };

    // di atas papan ketik: bila viewport visual menyusut tanpa mengubah layout (Chrome Android), geser bilah sebesar papan ketik
    var vv = root.visualViewport, seen = false;
    if (vv) {
      var track = function () {
        if (!el.isConnected) { if (seen) { vv.removeEventListener('resize', track); vv.removeEventListener('scroll', track); } return; }
        seen = true;
        var kb = Math.max(0, Math.round(root.innerHeight - vv.height - vv.offsetTop));
        el.style.setProperty('--rte-kb', kb + 'px');
      };
      vv.addEventListener('resize', track); vv.addEventListener('scroll', track);
    }
    refresh();
    return T;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RE;
})(window);
