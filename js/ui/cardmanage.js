/* =====================================================================
   js/ui/cardmanage.js — KELOLA KARTU: perangkat tampilan untuk daftar kartu di editor "Deck Saya" (dipakai js/ui/mydecks.js).
   Berkas ini tidak menyimpan apa pun; semua perubahan data dilakukan FC.userDecks (duplicateCards, removeCards, moveCards, reorderCard).
   • CM.sortable(opts)   seret-dan-lepas urutan kartu lewat gagang ≡ (Pointer Events: jari, stilus, dan mouse; ikut menggulung otomatis di tepi layar)
   • CM.modeLayer(opts)  "lapisan semu" tanpa tampilan untuk mode Pilih/Urutkan, supaya tombol Kembali Android keluar dari mode dulu (bukan menutup editor)
   • CM.footer()         bilah bawah: aksi untuk kartu terpilih (Duplikat, Pindahkan, Hapus) dan baris "Urungkan" yang menetap sampai ditutup
   • CM.pickDeck(opts)   lembar pilih deck tujuan pemindahan
   • CM.askPosition(opts) dialog "Pindah ke nomor…" untuk deck besar
   ===================================================================== */
(function (root) {
  'use strict';
  var FC = root.FC, U = FC.util, UI = FC.ui, h = U.h;
  var CM = FC.cardManage = {};

  /* =====================================================================
     Seret-dan-lepas
     ===================================================================== */
  /**
   * Pasang seret-dan-lepas pada daftar. Kartu diseret lewat gagang (`gripSel`) saja, sehingga menggulung daftar dengan jari tetap normal.
   * opts: { list, scroller, rowSel, gripSel, onDrop(rowEl, toIndex) } — toIndex = posisi baru di antara baris yang sedang tergambar.
   * Saat dilepas, baris langsung dipindahkan di DOM (tanpa kedipan), lalu onDrop dipanggil sekali. Mengembalikan { destroy() }.
   */
  CM.sortable = function (o) {
    var list = o.list, sc = o.scroller, drag = null;
    var rowsOf = function () { return Array.prototype.slice.call(list.querySelectorAll(o.rowSel)); };

    function target(d) {                                   // posisi baru dihitung dari titik tengah baris yang diseret terhadap titik tengah baris lain
      var rows = rowsOf(), me = rows.indexOf(d.row), mid = d.row.offsetTop + d.row.offsetHeight / 2 + d.dy(), t = 0;
      rows.forEach(function (r, i) { if (i !== me && r.offsetTop + r.offsetHeight / 2 < mid) t++; });
      return { rows: rows, me: me, to: t };
    }
    function paint(d) {
      var tg = target(d), h0 = d.row.offsetHeight;
      d.row.style.transform = 'translateY(' + d.dy() + 'px)';
      tg.rows.forEach(function (r, i) {
        if (i === tg.me) return;
        var s = 0;
        if (tg.me < tg.to && i > tg.me && i <= tg.to) s = -h0;       // diseret ke bawah: baris yang dilewati naik
        else if (tg.me > tg.to && i >= tg.to && i < tg.me) s = h0;   // diseret ke atas: baris yang dilewati turun
        r.style.transform = s ? 'translateY(' + s + 'px)' : '';
      });
      d.to = tg.to; d.me = tg.me;
    }
    function edge(d) {                                      // gulung otomatis bila jari dekat tepi atas/bawah daerah gulir
      var r = sc.getBoundingClientRect(), zone = 64, v = 0;
      if (d.y < r.top + zone) v = -Math.ceil((r.top + zone - d.y) / 5);
      else if (d.y > r.bottom - zone) v = Math.ceil((d.y - (r.bottom - zone)) / 5);
      v = Math.max(-22, Math.min(22, v));
      if (v) { var before = sc.scrollTop; sc.scrollTop += v; if (sc.scrollTop !== before) paint(d); }
      d.raf = requestAnimationFrame(function () { edge(d); });
    }
    function clean(d) {
      cancelAnimationFrame(d.raf);
      d.grip.removeEventListener('pointermove', d.onMove); d.grip.removeEventListener('pointerup', d.onUp); d.grip.removeEventListener('pointercancel', d.onCancel);
      try { d.grip.releasePointerCapture(d.pid); } catch (e) {}
      rowsOf().forEach(function (r) { r.style.transform = ''; r.classList.remove('is-dragging'); });
      list.classList.remove('is-sorting'); drag = null;
    }
    function down(e) {
      if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
      var grip = e.target.closest && e.target.closest(o.gripSel); if (!grip || !list.contains(grip)) return;
      var row = grip.closest(o.rowSel); if (!row) return;
      e.preventDefault();
      var d = drag = { row: row, grip: grip, pid: e.pointerId, y: e.clientY, y0: e.clientY, s0: sc.scrollTop, to: 0, me: 0, raf: 0 };
      d.dy = function () { return (d.y - d.y0) + (sc.scrollTop - d.s0); };
      d.onMove = function (ev) { if (ev.pointerId !== d.pid) return; ev.preventDefault(); d.y = ev.clientY; paint(d); };
      d.onUp = function (ev) {
        if (ev.pointerId !== d.pid) return;
        d.y = ev.clientY; paint(d);
        var rows = rowsOf(), me = rows.indexOf(row), to = d.to;
        clean(d);
        if (to !== me && me >= 0) {
          var ref = rows.filter(function (r) { return r !== row; })[to] || null;      // sisipkan sebelum baris yang kini menempati posisi `to`
          list.insertBefore(row, ref);
          o.onDrop(row, to);
        }
      };
      d.onCancel = function (ev) { if (ev.pointerId === d.pid) clean(d); };
      try { grip.setPointerCapture(e.pointerId); } catch (err) {}
      grip.addEventListener('pointermove', d.onMove); grip.addEventListener('pointerup', d.onUp); grip.addEventListener('pointercancel', d.onCancel);
      row.classList.add('is-dragging'); list.classList.add('is-sorting');
      U.vibrate(8);
      paint(d); edge(d);
    }
    list.addEventListener('pointerdown', down);
    return { destroy: function () { list.removeEventListener('pointerdown', down); if (drag) clean(drag); } };
  };

  /* =====================================================================
     Lapisan semu untuk mode (Pilih / Urutkan)
     ===================================================================== */
  /**
   * Daftarkan mode ke tumpukan lapisan (FC.ui.layer) tanpa menggambar apa pun: tombol Kembali (Android/browser) dan Esc menutup
   * mode ini lebih dulu, baru kemudian editor. onClose dipanggil sekali, apa pun penyebab penutupannya (tombol, Kembali, atau close()).
   */
  CM.modeLayer = function (onClose) {
    return UI.layer('sheet', function (L) {
      L.el.classList.add('layer-mode');
      var bd = L.el.querySelector('.backdrop'); if (bd) bd.remove();           // tidak menutupi layar dan tidak menangkap ketukan
    }, onClose);
  };

  /* =====================================================================
     Bilah bawah: aksi kartu terpilih + Urungkan
     ===================================================================== */
  /**
   * Bilah bawah editor. Dua bagian yang bisa tampil bersamaan: baris Urungkan (menetap sampai ditutup, diganti oleh aksi berikutnya,
   * atau editor ditutup) dan baris aksi kartu terpilih. handlers: { dup, move, del }.
   */
  CM.footer = function (handlers) {
    var api = {}, undoFn = null;
    var utext = h('span.my-undo-text');
    var ubtn = h('button.btn-link', { type: 'button', onclick: function () { var f = undoFn; if (f) f(); } }, 'Urungkan');
    var uclose = h('button.my-undo-x', { type: 'button', 'aria-label': 'Tutup pesan', onclick: function () { api.hideUndo(); } }, UI.iconEl('close', 'sm'));
    var undo = h('div.my-undo', { role: 'status', 'aria-live': 'polite', hidden: true }, utext, ubtn, uclose);

    var bDup = h('button.btn.btn-sm', { type: 'button', onclick: function () { handlers.dup(); } }, UI.iconEl('copy', 'sm'), h('span', 'Duplikat'));
    var bMove = h('button.btn.btn-sm', { type: 'button', onclick: function () { handlers.move(); } }, UI.iconEl('move', 'sm'), h('span', 'Pindah'));
    var bDel = h('button.btn.btn-sm.btn-danger', { type: 'button', onclick: function () { handlers.del(); } }, UI.iconEl('trash', 'sm'), h('span', 'Hapus'));
    var acts = h('div.my-selbar-acts', { hidden: true, role: 'toolbar', 'aria-label': 'Aksi untuk kartu terpilih' }, bDup, bMove, bDel);
    var el = h('div.my-selbar', { hidden: true }, undo, acts);
    api.el = el;
    var sync = function () { el.hidden = undo.hidden && acts.hidden; };

    /** Tampilkan/ubah baris aksi. n = jumlah kartu terpilih; canMove = ada deck lain sebagai tujuan. */
    api.showActions = function (n, canMove) {
      acts.hidden = false; bMove.hidden = !canMove;
      [bDup, bMove, bDel].forEach(function (b) { b.disabled = n < 1; });
      acts.classList.toggle('two', !canMove); sync();
    };
    api.hideActions = function () { acts.hidden = true; sync(); };
    api.showUndo = function (text, fn) {
      undoFn = function () { undoFn = null; api.hideUndo(); fn(); };
      utext.textContent = text; undo.hidden = false; sync();
    };
    api.hideUndo = function () { undoFn = null; undo.hidden = true; utext.textContent = ''; sync(); };
    api.hasUndo = function () { return !undo.hidden; };
    return api;
  };

  /* =====================================================================
     Pilih deck tujuan
     ===================================================================== */
  /**
   * Lembar pilih deck. opts: { title, sub, targets:[{id,title,sub,count,room}], need }. Promise<id deck | null>.
   * Deck yang tidak muat `need` kartu ditampilkan nonaktif beserta alasannya.
   */
  CM.pickDeck = function (o) {
    return new Promise(function (resolve) {
      var done = false, finish = function (v) { if (!done) { done = true; resolve(v); } }, sh = null;
      var rows = o.targets.map(function (t) {
        var fits = t.room >= o.need;
        var sub = U.fmtNum(t.count) + ' kartu' + (t.sub ? ' · ' + t.sub : '') + (fits ? '' : ' · tidak muat (sisa ruang ' + U.fmtNum(t.room) + ')');
        return h('button.row', { type: 'button', disabled: !fits, 'data-deck': t.id, onclick: function () { finish(t.id); sh.close(); } },
          h('div.row-main', h('div.row-title', t.title), h('div.row-sub', sub)), h('div.row-end', UI.iconEl('chev', 'sm')));
      });
      sh = UI.sheet({ title: o.title, sub: o.sub, focus: false, body: h('div.rows.my-pick', rows) }, function () { finish(null); });
    });
  };

  /* =====================================================================
     Pindah ke nomor…
     ===================================================================== */
  /** Dialog angka 1…total. Promise<nomor (1-based) | null>. */
  CM.askPosition = function (o) {
    var picked = null;
    return UI.dialog({
      title: 'Pindah ke nomor berapa?', text: 'Kartu ' + o.from + ' dari ' + U.fmtNum(o.total) + '. Isi 1 sampai ' + U.fmtNum(o.total) + '.', cancelValue: null,
      input: { type: 'number', placeholder: '1 – ' + o.total, label: 'Nomor tujuan' },
      actions: [
        { label: __t('Batal'), value: null },
        { label: 'Pindahkan', value: true, primary: true, onclick: function (ctx) {
          var raw = String(ctx.input.value || '').trim(), n = Math.floor(+raw);
          if (!raw || !isFinite(n) || n < 1 || n > o.total) { ctx.error.textContent = 'Isi angka antara 1 dan ' + U.fmtNum(o.total) + '.'; ctx.shake(); return false; }
          picked = n; return true;
        } }
      ]
    }).then(function (v) { return v === true ? picked : null; });
  };
})(window);
