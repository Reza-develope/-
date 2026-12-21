/* =====================================================================
   js/ui/deckio.js — IMPOR & EKSPOR DECK LANJUTAN: tampilan untuk paket deck (.akdeck). Aturan datanya ada di js/core/deckpack.js.
   • DIO.importMenu()         lembar "Impor deck": dari berkas di perangkat, atau tempel teks (alur lama)
   • DIO.pickFile()           pilih berkas dari penyimpanan perangkat lalu arahkan: paket → pratinjau; teks/CSV → alur impor teks lama
   • DIO.handleFile(file)     sama, untuk berkas yang sudah dipilih ({name, size, u8})
   • DIO.openPackage(file)    layar pratinjau: periksa berkas, tampilkan info deck, hitungan, peringatan duplikat/rusak, isi kartu, lalu konfirmasi
   • DIO.exportSection(id)    bagian "Paket lengkap (.akdeck)" untuk lembar Bagikan deck
   Format lama tidak diubah: impor teks/CSV tetap lewat MD.openBulk, ekspor teks tetap lewat MD.share.
   ===================================================================== */
(function (root) {
  'use strict';
  var FC = root.FC, U = FC.util, UI = FC.ui, UD = FC.userDecks, DP = FC.deckPack, RT = FC.richText, h = U.h, fmt = U.fmtNum;
  var DIO = FC.deckIO = {};
  var ACCEPT = '.akdeck,.zip,.txt,.csv,.tsv,.md,text/plain,text/csv,text/tab-separated-values,application/zip,application/octet-stream';
  var TYPE_LABEL = { noun: 'Kata benda', verb: 'Kata kerja', 'i-adj': 'Kata sifat-i', 'na-adj': 'Kata sifat-na', pronoun: 'Kata ganti', adjective: 'Kata sifat', kanji: 'Kanji' };
  var HINT = {
    truncated: 'Kemungkinan unduhannya belum selesai atau terpotong. Minta pengirim mengirim ulang, lalu pastikan berkasnya utuh sebelum dipilih.',
    crc: 'Isinya berubah saat dikirim. Minta pengirim mengirim ulang, kalau bisa lewat cara lain (mis. Drive atau berkas zip).',
    corrupt: 'Minta pengirim mengirim ulang berkasnya.',
    notzip: 'Kalau ini berkas teks atau CSV, pilih lewat "Tempel teks" atau berkas .txt/.csv. Kalau paket dari temanmu, minta ia mengekspor ulang sebagai paket .akdeck.',
    newer: 'Buka ulang aplikasi untuk mendapat versi terbaru. Kalau memakai APK, pasang APK yang terbaru.'
  };
  var seq = 0;

  function row(title, sub, onclick) {
    return h('button.row', { type: 'button', onclick: onclick },
      h('div.row-main', h('div.row-title', title), h('div.row-sub', sub)), h('div.row-end', UI.iconEl('chev', 'sm')));
  }
  var tagText = function (s) { return String(s || ''); };

  /* =====================================================================
     Memilih berkas & mengarahkan
     ===================================================================== */
  DIO.importMenu = function () {
    var sh = UI.sheet({ title: 'Impor deck', sub: 'Pilih sumber deck', focus: false, body: h('div.rows',
      row('Dari berkas di perangkat', 'Paket .akdeck (lengkap dengan gambar dan format), atau berkas .txt / .csv', function () { sh.close(); DIO.pickFile(); }),
      row('Tempel teks', 'Dari WhatsApp, catatan, Excel, atau Google Sheets', function () { sh.close(); FC.myDecks.openBulk({ create: true }); })) });
    return sh;
  };
  DIO.pickFile = function () { return UI.pickBinary(ACCEPT, DP.LIMITS.fileBytes).then(function (f) { return DIO.handleFile(f); }); };
  /** Berkas terpilih → paket (pratinjau) atau teks (alur impor teks lama). Jenisnya dilihat dari isi, bukan nama berkas. */
  DIO.handleFile = function (f) {
    if (!f) return null;
    if (f.tooBig) { UI.alert('Berkas terlalu besar', 'Ukurannya ' + DP.fmtSize(f.size) + '. Batas impor ' + DP.fmtSize(DP.LIMITS.fileBytes) + '.'); return null; }
    if (f.failed || !f.u8) { UI.alert('Berkas tidak terbaca', 'Coba pilih ulang berkasnya.'); return null; }
    if (!f.u8.length) { UI.alert('Berkas kosong', 'Berkas ' + f.name + ' tidak berisi apa pun.'); return null; }
    var kind = DP.kindOf(f.u8);
    if (kind === 'package') return DIO.openPackage(f);
    if (kind === 'text') {
      var text = new TextDecoder('utf-8').decode(f.u8);
      UI.toast('Berkas dibaca: ' + f.name);
      return FC.myDecks.openBulk({ create: true, text: text });
    }
    UI.alert('Berkas tidak dikenali', 'Pilih paket deck (.akdeck) atau berkas teks (.txt, .csv). Berkas ' + f.name + ' bukan keduanya.');
    return null;
  };

  /* =====================================================================
     Pratinjau paket + konfirmasi
     ===================================================================== */
  DIO.openPackage = function (file) {
    var MD = FC.myDecks, urls = [];
    var objUrl = function (im) { var u = URL.createObjectURL(new Blob([im.u8], { type: im.type })); urls.push(u); return u; };
    return UI.layer('full', function (L) {
      var inner = h('div.full-inner.my-inner.dio'), go = h('button.btn.btn-primary.btn-block', { type: 'button', disabled: true }, 'Impor deck');
      var bar = UI.fullBar({ title: 'Impor deck', sub: file.name, onBack: function () { L.close(); } });
      var foot = h('div.my-foot', h('div.my-foot-inner', go));
      L.el.classList.add('dio-layer'); L.el.appendChild(bar); L.el.appendChild(h('div.full-body', inner)); L.el.appendChild(foot);
      foot.hidden = true;

      function loading() {
        U.clear(inner);
        inner.appendChild(h('div.dio-loading', { role: 'status' }, h('div.spinner'), h('p', 'Memeriksa isi berkas…'), h('p.muted.small', DP.fmtSize(file.size))));
      }
      function failed(res) {
        U.clear(inner); foot.hidden = true;
        inner.appendChild(h('div.banner.err', { role: 'alert' }, UI.iconEl('info', 'sm'), h('div', h('b', 'Berkas ini tidak bisa diimpor'), h('p', res.error), HINT[res.code] ? h('p.muted.small', HINT[res.code]) : null)));
        inner.appendChild(h('p.muted.small', 'Tidak ada yang diubah di aplikasimu.'));
        inner.appendChild(h('div.sheet-actions',
          h('button.btn.btn-primary.btn-block', { type: 'button', onclick: function () {
            UI.pickBinary(ACCEPT, DP.LIMITS.fileBytes).then(function (f) { if (!f) return; L.close(); DIO.handleFile(f); });
          } }, UI.iconEl('upload', 'sm'), 'Pilih berkas lain'),
          h('button.btn.btn-block', { type: 'button', onclick: function () { L.close(); } }, __t('Tutup'))));
      }

      function ready(pkg) {
        var cnt = pkg.counts, similar = DP.findSimilar(pkg), busy = false, MDK = MD._field, TI = MD._textInput, LIM = UD.LIMITS;
        U.clear(inner); foot.hidden = false;
        var nameF = MDK('Nama deck', TI({ lang: 'id', placeholder: 'Nama deck', max: LIM.title, enter: 'next', spell: true }));
        var subF = MDK('Keterangan (opsional)', TI({ lang: 'id', placeholder: 'mis. Bab 5', max: LIM.sub, enter: 'done', spell: true }));
        var unique = DP.uniqueTitle(pkg.title);
        nameF.input.value = unique; subF.input.value = pkg.sub || '';
        var nameNote = h('p.pv-note', { role: 'status' });
        var norm = function (s) { return String(s || '').normalize('NFC').trim().toLowerCase(); };
        function checkName() {
          var v = norm(nameF.input.value), clash = UD.list().filter(function (d) { return norm(d.title) === v; })[0];
          nameNote.textContent = clash ? 'Sudah ada deck bernama "' + clash.title + '". Tetap boleh, tetapi ganti nama supaya tidak tertukar.' : (unique !== pkg.title && v === norm(unique) ? 'Nama aslinya "' + pkg.title + '" sudah dipakai, jadi diberi nomor. Ubah kalau mau.' : '');
          nameNote.hidden = !nameNote.textContent;
        }
        nameF.input.addEventListener('input', checkName); checkName();

        // ---- info deck
        var stat = function (n, label) { return h('div.dio-stat', h('b.num', n), h('span', label)); };
        var stats = h('div.dio-stats',
          stat(fmt(cnt.cards), 'kartu'),
          stat(fmt(cnt.images), 'gambar' + (cnt.images ? ' · ' + DP.fmtSize(cnt.imageBytes) : '')),
          stat(fmt(cnt.formatted), 'kartu berformat'),
          stat(fmt(cnt.withInfo), 'kartu berinformasi tambahan'),
          stat(fmt(cnt.withExample), 'kartu bercontoh kalimat'),
          stat(fmt(cnt.tags), 'tag'));
        var meta = [DP.fmtSize(pkg.size), pkg.exported ? 'dibuat ' + U.fmtDate(pkg.exported) : null, pkg.build ? 'versi aplikasi ' + pkg.build : null].filter(Boolean).join(' · ');

        // ---- peringatan
        var notes = [];
        if (UD.totals().decks >= LIM.decks) notes.push({ err: true, title: 'Jumlah deck sudah penuh', text: 'Batas ' + LIM.decks + ' deck. Hapus deck yang tidak dipakai dulu, lalu coba impor lagi.', block: true });
        if (FC.media && FC.media.stats().bytes + cnt.imageBytes > FC.media.LIMITS.totalBytes) notes.push({ err: true, title: 'Penyimpanan gambar tidak cukup', text: 'Gambar di paket ini ' + DP.fmtSize(cnt.imageBytes) + ', sedangkan jatah gambar di perangkat hampir penuh. Hapus gambar yang tidak dipakai dulu.', block: true });
        if (similar.length) {
          var lines = similar.slice(0, 3).map(function (s) {
            return s.sameName ? 'Sudah ada deck bernama "' + s.title + '"' + (s.same ? ' dan ' + fmt(s.same) + ' dari ' + fmt(s.total) + ' kartu ini sama.' : '.')
              : 'Deck "' + s.title + '" sudah berisi ' + fmt(s.same) + ' dari ' + fmt(s.total) + ' kartu ini (' + Math.round(s.pct * 100) + '%).';
          });
          notes.push({ err: false, title: 'Kemungkinan duplikat', text: lines.join(' ') + ' Mengimpor membuat deck BARU dan tidak mengubah deck yang ada, jadi kartunya bisa ganda.' });
        }
        pkg.warnings.forEach(function (w) { notes.push({ err: false, text: w.text }); });
        var noteEls = notes.map(function (n) { return h('div.banner' + (n.err ? '.err' : ''), { role: n.err ? 'alert' : null }, UI.iconEl('info', 'sm'), h('div', n.title ? h('b', n.title) : null, h('p', n.text))); });
        go.disabled = notes.some(function (n) { return n.block; });

        // ---- daftar kartu (dibuka satu per satu)
        var list = h('div.dio-list'), shown = 0, moreBtn = h('button.btn.btn-quiet.btn-block', { type: 'button', onclick: function () { more(20); } });
        function kv(label, val) { return val ? h('div.dio-kv', h('span.k', label), typeof val === 'string' ? h('span.v', val) : val) : null; }
        function body(c) {
          var inf = c.info || {}, f = c.fmt || {}, imgs = [];
          [['keyf', 'Gambar depan'], ['keyb', 'Gambar belakang']].forEach(function (p) {
            var im = c[p[0]] && pkg.images.get(c[p[0]]);
            if (im) imgs.push(h('figure.dio-fig', h('img', { src: objUrl(im), alt: p[1], decoding: 'async' }), h('figcaption', p[1])));
          });
          return [
            c.back && c.back !== c.front ? kv('Cara baca', h('span.v.jp', c.back)) : null,
            c.example ? kv('Contoh', h('span.v.jp', { html: RT.html(c.example, f.example) })) : null,
            c.exampleMeaning ? kv('Arti contoh', h('span.v', { html: RT.html(c.exampleMeaning, f.exampleMeaning) })) : null,
            c.type ? kv('Jenis kata', TYPE_LABEL[c.type] || c.type) : null,
            kv('Sinonim', inf.syn), kv('Antonim', inf.ant), kv('Mnemonic', inf.mnemonic), kv('Catatan', inf.note), kv('Keterangan', inf.remark),
            inf.tags && inf.tags.length ? kv('Tag', h('span.v', inf.tags.map(function (t) { return h('span.dio-chip', tagText(t)); }))) : null,
            imgs.length ? h('div.dio-figs', imgs) : null
          ];
        }
        function cardRow(c, i) {
          var f = c.fmt || {}, chips = [];
          if (c.keyf || c.keyb) chips.push(h('span.dio-chip', 'gambar'));
          if (c.fmt) chips.push(h('span.dio-chip', 'format'));
          if (c.info) chips.push(h('span.dio-chip', 'info'));
          var d = h('details.dio-card', h('summary',
            h('span.citem-no.num', String(i + 1)),
            h('span.dio-sum', h('span.dio-front.jp', { html: RT.html(c.front, f.front) }), h('span.dio-mean', { html: RT.html(c.backSub, f.backSub) })),
            h('span.dio-chips', chips)));
          var filled = false;
          d.addEventListener('toggle', function () { if (d.open && !filled) { filled = true; d.appendChild(h('div.dio-body', body(c))); } });
          return d;
        }
        function more(n) {
          var end = Math.min(pkg.cards.length, shown + n), frag = document.createDocumentFragment();
          for (var i = shown; i < end; i++) frag.appendChild(cardRow(pkg.cards[i], i));
          shown = end; list.appendChild(frag);
          moreBtn.hidden = shown >= pkg.cards.length;
          moreBtn.textContent = 'Tampilkan ' + fmt(Math.min(20, pkg.cards.length - shown)) + ' kartu lagi (' + fmt(pkg.cards.length - shown) + ' belum terlihat)';
        }
        more(8);

        inner.appendChild(h('div.dio-head', h('h2.dio-title.jp', pkg.title), pkg.sub ? h('p.dio-sub', pkg.sub) : null, h('p.muted.small', meta)));
        inner.appendChild(stats);
        noteEls.forEach(function (n) { inner.appendChild(n); });
        inner.appendChild(h('div.my-namebox', nameF.el, nameNote, subF.el));
        inner.appendChild(h('h3.dio-h', 'Isi deck'));
        inner.appendChild(h('p.muted.small', 'Ketuk kartu untuk melihat bacaan, contoh, gambar, mnemonic, catatan, dan tag.'));
        inner.appendChild(list); inner.appendChild(moreBtn);
        if (pkg.skipped.length) {
          inner.appendChild(h('div.pv-skip', h('div.pv-skip-title', fmt(pkg.skipped.length) + ' kartu tidak sah, dilewati'),
            pkg.skipped.slice(0, 5).map(function (s) { return h('div.pv-skip-row', h('span.num', 'Kartu ke-' + s.n + ': '), s.reason); }),
            pkg.skipped.length > 5 ? h('div.pv-skip-more', '…dan ' + fmt(pkg.skipped.length - 5) + ' lainnya') : null));
        }
        inner.appendChild(h('p.muted.small', 'Yang ikut hanya isi deck. Jadwal belajar, bintang, dan data pribadi pengirimnya tidak ikut.'));

        // ---- konfirmasi lalu simpan
        go.onclick = function () {
          if (busy) return;
          var name = UD.clean(nameF.input.value, LIM.title);
          if (!name) { nameF.error('Beri nama deck dulu.'); nameF.input.focus(); return; }
          var addN = cnt.cards, text = '"' + name + '" akan dibuat sebagai deck baru berisi ' + fmt(addN) + ' kartu' + (cnt.images ? ' dan ' + fmt(cnt.images) + ' gambar' : '') + '. Deck yang sudah ada tidak diubah.';
          if (similar.length) text += ' Perhatian: isinya mirip dengan deck "' + similar[0].title + '", jadi sebagian kartu bisa ganda.';
          UI.confirm({ title: 'Impor deck ini?', text: text, ok: 'Impor deck' }).then(function (yes) {
            if (!yes || busy) return;
            busy = true; go.disabled = true; go.textContent = 'Mengimpor…';
            DP.install(pkg, { title: name, sub: subF.input.value }).then(function (res) {
              busy = false;
              if (!res.ok) {
                go.disabled = false; go.textContent = 'Impor deck';
                if (res.field === 'title') { nameF.error(res.error); nameF.input.focus(); } else UI.alert('Impor gagal', res.error + ' Tidak ada yang tersimpan.');
                return;
              }
              MD.joinDaily(res.id);
              L.close();
              MD.openEditor(res.id);
              UI.toast('Deck diimpor: ' + fmt(res.added) + ' kartu' + (res.images ? ', ' + fmt(res.images) + ' gambar' : '') + (res.skipped ? ', ' + fmt(res.skipped) + ' dilewati' : ''), { ms: 5200 });
            });
          });
        };
      }

      loading();
      DP.parse(file.u8).then(function (res) { if (L.closed) return; if (res.ok) ready(res.pkg); else failed(res); });
    }, function () { urls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} }); urls = []; });
  };

  /* =====================================================================
     Ekspor: bagian "Paket lengkap" di lembar Bagikan deck
     ===================================================================== */
  DIO.exportSection = function (id) {
    var info = UD.get(id); if (!info) return null;
    var cards = UD.cards(id), nImg = UD.imageCount(id), nFmt = UD.formatCount(id), nInfo = UD.infoCount(id), M = FC.media;
    var imgBytes = 0, seen = {};
    cards.forEach(function (c) { [c.imgF, c.imgB].forEach(function (m) { if (m && !seen[m]) { seen[m] = 1; var i = M && M.info(m); if (i) imgBytes += i.size || 0; } }); });
    var cid = 'dio' + (++seq), withImg = h('input', { type: 'checkbox', id: cid, checked: true });
    var status = h('p.pv-note', { role: 'status', 'aria-live': 'polite' });
    var parts = [fmt(info.count) + ' kartu'];
    if (nImg) parts.push(fmt(nImg) + ' bergambar'); if (nFmt) parts.push(fmt(nFmt) + ' berformat'); if (nInfo) parts.push(fmt(nInfo) + ' berinformasi tambahan');
    var busy = false;
    var exportBtn = h('button.btn.btn-primary.btn-block', { type: 'button' }, UI.iconEl('download', 'sm'), 'Ekspor paket (.akdeck)');
    var canShare = typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
    var shareBtn = !canShare ? null : h('button.btn.btn-block', { type: 'button' }, UI.iconEl('share', 'sm'), 'Kirim paket lewat aplikasi lain');

    function build() {
      status.textContent = 'Menyiapkan paket…';
      return DP.build(id, { images: !nImg || withImg.checked }).then(function (res) { if (!res.ok) status.textContent = res.error; return res; });
    }
    function summary(res) {
      var r = res.report, t = res.name + ' · ' + DP.fmtSize(res.bytes.length) + ' · ' + fmt(r.cards) + ' kartu' + (r.images ? ', ' + fmt(r.images) + ' gambar' : '');
      if (r.missingImages) t += '. ' + fmt(r.missingImages) + ' gambar tidak ditemukan di penyimpanan dan dilewati';
      return t;
    }
    function run(fn) {
      if (busy) return; busy = true; exportBtn.disabled = true; if (shareBtn) shareBtn.disabled = true;
      var done = function () { busy = false; exportBtn.disabled = false; if (shareBtn) shareBtn.disabled = false; };
      build().then(function (res) { return res.ok ? fn(res) : null; }).then(done, function (e) { status.textContent = (e && e.message) || 'Paket gagal dibuat.'; done(); });
    }
    exportBtn.addEventListener('click', function () {
      run(function (res) {
        return UI.download(res.name, res.bytes, DP.MIME, { label: 'Paket deck', title: 'Paket deck siap' }).then(function (r) {
          if (r && (r.cancelled || r.failed)) { status.textContent = ''; return; }
          status.textContent = 'Paket dibuat: ' + summary(res) + '.';
          UI.toast('Paket diekspor');
        });
      });
    });
    if (shareBtn) shareBtn.addEventListener('click', function () {
      run(function (res) {
        var file = new File([res.bytes], res.name, { type: DP.MIME }), ok = false;
        try { ok = navigator.canShare({ files: [file] }); } catch (e) {}
        if (!ok) {
          status.textContent = 'Perangkat ini tidak bisa mengirim berkas .akdeck langsung, jadi paket diunduh. Kirim berkasnya dari folder Unduhan.';
          return UI.download(res.name, res.bytes, DP.MIME);
        }
        return navigator.share({ files: [file], title: info.title }).then(function () { status.textContent = 'Paket dikirim: ' + summary(res) + '.'; }, function (e) {
          status.textContent = e && e.name === 'AbortError' ? '' : 'Gagal membuka menu kirim. Coba tombol Ekspor.';
        });
      });
    });

    return h('div.dio-export',
      h('h3.dio-h', 'Paket lengkap (.akdeck)'),
      h('p.muted.small', 'Membawa semuanya: kartu, cara baca, arti, contoh, format teks dan stabilo, gambar, mnemonic, catatan, sinonim, antonim, dan tag. Temanmu cukup buka tab Deck, ketuk Impor deck, lalu pilih berkas ini. Jadwal belajarmu tidak ikut.'),
      h('p.dio-sum2', parts.join(' · ')),
      nImg ? h('label.dio-check', { for: cid }, withImg, h('span', 'Sertakan gambar' + (imgBytes ? ' (±' + DP.fmtSize(imgBytes) + ')' : ''))) : null,
      status,
      h('div.sheet-actions', exportBtn, shareBtn));
  };
})(typeof window !== 'undefined' ? window : globalThis);
