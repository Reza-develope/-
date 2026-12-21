/* =====================================================================
   js/ui/settings.js — tab Pengaturan: tampilan, sesi harian, rekomendasi pengulangan, penjadwal FSRS-7, suara, data & cadangan, hapus progres, tentang.
   Setiap perubahan langsung tersimpan (FC.store.set) dan tidak perlu tombol "Simpan".
   ===================================================================== */
(function (root) {
  'use strict';
  var FC = root.FC, U = FC.util, UI = FC.ui, D = FC.data, h = U.h, S = FC.store;

  function T(s) { return FC.i18n ? FC.i18n.t(s) : s; }
  function langSeg() {   // tiga bendera saja, tanpa teks (nama hanya untuk pembaca layar)
    var el = seg(T('Bahasa aplikasi'), 'lang', FC.i18n.langs.map(function (l) { return { v: l.id, t: l.flag, a: l.name }; }));
    el.classList.add('seg-flags'); return el;
  }

  /* ---------- kontrol ---------- */
  function row(label, hint, control, stack) {
    return h('div.setting-row' + (stack ? '.is-block' : ''), h('div.setting-text', h('div.setting-label', label), hint ? h('div.setting-hint', hint) : null), control);
  }
  function toggle(label, hint, key, after) {
    var inp = h('input', { type: 'checkbox', role: 'switch', 'aria-label': label }); inp.checked = !!S.get(key);
    inp.addEventListener('change', function () { S.set(key, inp.checked); if (after) after(inp.checked); });
    var el = h('label.setting-row', h('div.setting-text', h('div.setting-label', label), hint ? h('div.setting-hint', hint) : null), h('span.switch', inp, h('i')));
    el._input = inp; return el;
  }
  function seg(label, key, options, after) {
    var el = h('div.seg', { role: 'radiogroup', 'aria-label': label });
    options.forEach(function (o) {
      var b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(S.get(key) === o.v) }, o.t);
      if (o.a) { b.setAttribute('aria-label', o.a); b.title = o.a; }
      b.addEventListener('click', function () { U.$$('button', el).forEach(function (x) { x.setAttribute('aria-checked', 'false'); }); b.setAttribute('aria-checked', 'true'); S.set(key, o.v); if (after) after(o.v); });
      el.appendChild(b);
    });
    return el;
  }
  function stepper(label, key, min, max, step) {
    var input = h('input.input.step-input.num', { type: 'number', inputmode: 'numeric', min: min, max: max, step: step, value: S.get(key), 'aria-label': label });
    var set = function (v) { v = Math.round(+v); if (isNaN(v)) v = S.get(key); v = U.clamp(v, min, max); input.value = v; S.set(key, v); };
    input.addEventListener('change', function () { set(input.value); });
    return h('div.stepper',
      h('button.btn.btn-icon.step-btn', { type: 'button', 'aria-label': 'Kurangi ' + label, onclick: function () { set(+input.value - step); } }, '−'), input,
      h('button.btn.btn-icon.step-btn', { type: 'button', 'aria-label': 'Tambah ' + label, onclick: function () { set(+input.value + step); } }, '+'));
  }
  function slider(label, key, o) {
    var cur = Math.round(S.get(key) * o.mul);
    var out = h('output.slider-out.num', o.fmt(cur));
    var inp = h('input.range', { type: 'range', min: o.min, max: o.max, step: o.step, value: cur, 'aria-label': label });
    var fill = function () { inp.style.setProperty('--fill', ((inp.value - o.min) / (o.max - o.min) * 100) + '%'); };
    inp.addEventListener('input', function () { out.textContent = o.fmt(+inp.value); fill(); });
    inp.addEventListener('change', function () { S.set(key, +inp.value / o.mul); });
    fill();
    return h('div.slider', inp, out);
  }
  function stepsInput(label, key, hint) {
    var inp = h('input.input.steps-input.num', { type: 'text', inputmode: 'decimal', value: S.get(key), 'aria-label': label, placeholder: 'mis. 1 10' });
    inp.addEventListener('change', function () {
      var parts = String(inp.value).split(/[\s,;]+/).filter(Boolean), nums = parts.map(Number);
      if (!parts.length || nums.some(function (n) { return !(n > 0) || n > 1440; }) || nums.length > 6) { UI.toast('Isi dengan angka menit dipisah spasi, misalnya 1 10.', { ms: 4500 }); inp.value = S.get(key); return; }
      var v = nums.join(' '); inp.value = v; S.set(key, v);
    });
    return inp;
  }
  function group(title, sub, children) {
    return h('section.set-group', h('h2.section-title', title), sub ? h('p.set-sub', sub) : null, h('div.set-rows', children));
  }
  var fmtBytes = function (n) { return n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : n < 1073741824 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : (n / 1073741824).toFixed(1).replace('.', ',') + ' GB'; };

  var APP = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());   // jalan sebagai APK
  /* ---------- cadangan ---------- */
  var stamp = function () { var d = new Date(); return d.getFullYear() + '-' + U.pad2(d.getMonth() + 1) + '-' + U.pad2(d.getDate()); };
  var B = function () { return FC.backup; };
  var when = function (t) { try { return t ? new Date(t).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : 'tidak tercatat'; } catch (e) { return t ? new Date(t).toISOString() : 'tidak tercatat'; } };
  var plural = function (n, w) { return U.fmtNum(n) + ' ' + w; };
  /** Daftar isi cadangan (ringkasan dari B.summarize) sebagai butir-butir. */
  function contentLines(sum, media, mf) {
    var L = [];
    if (sum.decks && sum.decks.length) {
      var names = sum.decks.slice(0, 5).map(function (d) { return d.title + ' (' + d.cards + ')'; }).join(', ') + (sum.decks.length > 5 ? ', dan ' + (sum.decks.length - 5) + ' lainnya' : '');
      L.push(plural(sum.decks.length, 'deck buatan sendiri') + ', ' + plural(sum.deckCards, 'kartu') + ': ' + names);
    } else L.push('Tidak ada deck buatan sendiri');
    L.push(plural(sum.cards, 'catatan jadwal kartu (FSRS)') + ', ' + plural(sum.log, 'riwayat jawaban') + ', ' + plural(sum.marks, 'kartu bintang'));
    L.push(media.count ? plural(media.count, 'gambar') + ' (' + B().fmtBytes(media.bytes) + ')' : 'Tanpa gambar');
    if (sum.cardsWithInfo) L.push(plural(sum.cardsWithInfo, 'kartu') + ' dengan informasi tambahan');
    if (sum.cardsWithFormat) L.push(plural(sum.cardsWithFormat, 'kartu') + ' dengan format teks (tebal, miring, stabilo)');
    if (sum.quizBest) L.push(plural(sum.quizBest, 'skor kuis terbaik'));
    if (sum.bunpou) L.push('Progres Buku Bunpou');
    return L;
  }
  var listEl = function (items, cls) { return h('ul.bk-list' + (cls ? '.' + cls : ''), items.map(function (t) { return h('li', t); })); };

  function exportBackup() {
    var pr = UI.progress('Membuat cadangan', 'Menyiapkan…');
    var mem = FC.store.mode === 'memory';
    B().create({ onProgress: function (f, t) { pr.set(f, t); } }).then(function (r) {
      pr.close();
      var sum = r.summary, lines = contentLines(sum, { count: r.manifest.counts.media, bytes: r.manifest.sizes.media });
      var note = 'Berisi: ' + lines.join('; ') + '.' + (r.warnings.length ? ' Catatan: ' + r.warnings.join(' ') : '');
      var save = function () {
        return UI.download(r.name, r.blob, 'application/zip', { note: note }).then(function (res) {
          if (res && res.oldApk) return fallbackJson();
          if (res && (res.failed || res.cancelled || res.shared)) { if (res.shared) { FC.store.setKv('lastBackup', Date.now()); FC.app.refresh(); } return; }
          FC.store.setKv('lastBackup', Date.now()); if (!res) UI.toast('Cadangan diunduh (' + B().fmtBytes(r.size) + '). Simpan berkasnya di tempat aman.', { ms: 5200 });
          FC.app.refresh();
        });
      };
      if (APP) return save();      // APK: dialog Simpan/Bagikan sudah memuat ukuran dan isi
      return UI.dialog({ title: 'Cadangan siap', cancelValue: false, text: 'Ukuran berkas ' + B().fmtBytes(r.size) + ' (sudah diperiksa ulang dan bisa dipulihkan).', body: listEl(lines.concat(r.warnings)), actions: [{ label: __t('Batal'), value: false }, { label: __t('Unduh'), value: true, primary: true }] }).then(function (go) { if (go) return save(); });
    }).catch(function (e) { pr.close(); UI.alert('Cadangan gagal dibuat', ((e && e.message) || 'Coba lagi.') + (mem ? '' : ' Data di perangkat tidak berubah.')); });
  }
  /** APK lama yang belum bisa menyimpan berkas biner: tawarkan format JSON lama (tetap bisa dipulihkan oleh versi ini). */
  function fallbackJson() {
    return UI.dialog({ title: 'APK belum mendukung cadangan zip', text: 'Bangun ulang APK dari zip terbaru untuk memakai cadangan terkompresi. Sementara itu cadangan bisa disimpan dalam format JSON lama (lebih besar, tetapi tetap lengkap termasuk gambar).', cancelValue: false, actions: [{ label: __t('Batal'), value: false }, { label: 'Simpan JSON', value: true, primary: true }] }).then(function (go) {
      if (!go) return;
      return FC.store.exportJSON().then(function (obj) {
        return UI.download('flashcard-akatsuki-cadangan-' + stamp() + '.json', JSON.stringify(obj)).then(function (r) {
          if (r && (r.failed || r.cancelled || r.shared)) return;
          FC.store.setKv('lastBackup', Date.now()); FC.app.refresh();
        });
      });
    }).catch(function (e) { UI.alert('Cadangan gagal dibuat', (e && e.message) || ''); });
  }

  var ACCEPT = '.zip,.json,application/zip,application/x-zip-compressed,application/json,application/octet-stream';
  function importBackup() {
    UI.pickBlob(ACCEPT).then(function (f) {
      if (!f) return;
      var pr = UI.progress('Memeriksa berkas', f.name || '');
      B().inspect(f, { onProgress: function (fr, t) { pr.set(fr, t); } }).then(function (r) {
        pr.close();
        if (!r.ok) { UI.alert('Berkas tidak bisa dipulihkan', r.error.message + ' Data di perangkat ini tidak diubah.'); return; }
        chooseMode(r);
      }, function (e) { pr.close(); UI.alert('Berkas tidak bisa dibaca', (e && e.message) || 'Coba lagi.'); });
    });
  }
  function chooseMode(r) {
    var kind = r.kind === 'zip' ? 'Paket cadangan (.zip)' : r.kind === 'json' ? 'Cadangan JSON' : 'Cadangan SRS versi lama';
    var head = [(r.name || 'berkas') + ' · ' + B().fmtBytes(r.size), kind + (r.app ? ' · versi aplikasi ' + r.app : ''), 'Dibuat: ' + when(r.createdAt)].filter(function (x, i) { return i < 2 || r.createdAt; });
    var legacy = r.kind === 'legacy';
    var body = h('div', listEl(head, 'bk-head'), legacy ? null : h('p.bk-sub', 'Isi cadangan'), legacy ? null : listEl(contentLines(r.summary, r.media)), r.warnings.length ? listEl(r.warnings, 'bk-warn') : null,
      legacy ? h('p', 'Riwayat harinya akan dihitung di Statistik; jadwal kartu dimulai dari awal dengan FSRS.') : h('p.bk-sub', '"Gabung" menambahkan ke data sekarang (yang lebih baru menang, tidak ada yang dihapus). "Ganti" menimpa progres di perangkat ini dengan isi cadangan; deck buatan sendiri yang tidak ada di cadangan tetap dipertahankan beserta jadwalnya.'));
    UI.dialog({ title: __t('Pulihkan cadangan'), body: body, cancelValue: false, actions: legacy ? [{ label: __t('Batal'), value: false }, { label: __t('Impor'), value: 'merge', primary: true }] : [
      { label: __t('Batal'), value: false }, { label: __t('Ganti'), value: 'replace', danger: true }, { label: __t('Gabung'), value: 'merge', primary: true }] }).then(function (mode) {
      if (!mode) return;
      B().plan(r, mode).then(function (plan) { confirmRestore(r, mode, plan); }, function (e) { UI.alert('Pemulihan dibatalkan', (e && e.message) || ''); });
    });
  }
  function confirmRestore(r, mode, plan) {
    if (plan.blocked) { UI.alert('Tidak bisa dipulihkan', plan.problems.join(' ') + ' Data di perangkat ini tidak diubah.'); return; }
    var L = [], pv = plan.preview, replace = mode === 'replace';
    if (!plan.legacy) {
      var nd = pv.decks.filter(function (d) { return d.state === 'baru'; }).length, up = pv.decks.filter(function (d) { return d.state === 'diganti' || d.state === 'diperbarui'; }).length, keepNew = pv.decks.filter(function (d) { return d.state === 'dipertahankan'; }).length;
      L.push(plural(pv.cards.added, 'kartu belajar baru') + (pv.cards.updated ? ', ' + plural(pv.cards.updated, 'diperbarui (lebih baru di cadangan)') : '') + (pv.cards.kept ? ', ' + plural(pv.cards.kept, 'dibiarkan (di perangkat sama atau lebih baru)') : ''));
      L.push(plural(pv.log.added, 'riwayat jawaban') + ' ditambahkan, ' + plural(pv.marks.added, 'bintang') + ' ditambahkan');
      if (pv.decks.length) L.push('Deck dari cadangan: ' + [nd && nd + ' baru', up && up + (replace ? ' diganti' : ' diperbarui'), keepNew && keepNew + ' dilewati (di perangkat lebih baru)'].filter(Boolean).join(', '));
      if (plan.media.inBackup) L.push(plural(plan.media.toAdd, 'gambar') + ' ditambahkan (' + B().fmtBytes(plan.media.addBytes) + ')' + (plan.media.existing ? ', ' + plan.media.existing + ' sudah ada' : ''));
      if (replace) {
        L.push('Akan HILANG dari perangkat ini: ' + plural(pv.cards.dropped, 'catatan jadwal kartu') + ', ' + plural(pv.log.dropped, 'riwayat') + ', ' + plural(pv.marks.dropped, 'bintang') + ' yang tidak ada di cadangan' + (pv.settings ? ', dan pengaturan diganti pengaturan cadangan' : ''));
        if (pv.keepDecks.length) L.push('Tetap utuh: ' + plural(pv.keepDecks.length, 'deck hanya di perangkat ini') + ' (' + pv.keepDecks.slice(0, 4).map(function (d) { return d.title; }).join(', ') + (pv.keepDecks.length > 4 ? ', ...' : '') + ') beserta jadwal dan gambarnya');
      } else if (pv.keepDecks.length) L.push('Tidak disentuh: ' + plural(pv.keepDecks.length, 'deck hanya di perangkat ini'));
    }
    var body = h('div', plan.legacy ? null : listEl(L), plan.warnings.length ? listEl(plan.warnings, 'bk-warn') : null,
      h('p.bk-sub', replace ? 'Penggantian dilakukan sekaligus: bila gagal di tengah jalan, data sekarang tidak berubah. Tidak bisa dibatalkan setelah selesai. Disarankan mengunduh cadangan dulu.' : 'Penggabungan dilakukan sekaligus: bila gagal di tengah jalan, data sekarang tidak berubah.'));
    UI.dialog({ title: replace ? 'Ganti data di perangkat ini?' : 'Gabungkan cadangan?', body: body, cancelValue: false, actions: [{ label: __t('Batal'), value: false }, { label: replace ? 'Ganti sekarang' : 'Gabungkan', value: true, primary: true, danger: replace }] }).then(function (go) {
      if (!go) return;
      var pr = UI.progress(replace ? 'Mengganti data' : 'Menggabungkan data', 'Menyiapkan…');
      B().restore(r, mode, { onProgress: function (f, t) { pr.set(f, t); } }).then(function (res) { pr.close(); done(r, mode, res); }, function (e) {
        pr.close(); UI.alert('Pemulihan gagal', ((e && e.message) || 'Berkas tidak bisa dipakai.') + ' Kartu, jadwal, dan deck di perangkat ini tidak diubah.');
      });
    });
  }
  function done(r, mode, res) {
    var rep = res.rep, chk = res.check, L = [];
    if (rep.legacy) L.push('Cadangan lama dibaca.');
    else {
      L.push(plural(rep.cards, 'kartu belajar') + ', ' + plural(rep.log, 'riwayat') + ', ' + plural(rep.marks, 'bintang') + (rep.decks ? ', ' + plural(rep.decks, 'deck') : '') + (rep.media ? ', ' + plural(rep.media, 'gambar') : '') + (rep.quiz ? ', skor kuis' : '') + ' dipulihkan.');
      L.push(chk.ok ? 'Pemeriksaan hasil: semua cocok dengan cadangan (kartu, deck, gambar, info tambahan, format teks).' : 'Pemeriksaan hasil menemukan masalah:');
      if (!chk.ok) chk.problems.forEach(function (p) { L.push(p); });
      if (rep.rejected) L.push(plural(rep.rejected, 'catatan rusak') + ' dilewati.');
    }
    var reload = mode === 'replace';
    UI.dialog({ title: chk.ok ? 'Pemulihan selesai' : 'Dipulihkan, ada catatan', body: listEl(L, chk.ok ? '' : 'bk-warn'), actions: [{ label: reload ? 'Muat ulang' : __t('Mengerti'), value: true, primary: true }] }).then(function () {
      if (reload) location.reload();
      else { try { FC.userDecks.load(); } catch (e) { console.error(e); } FC.bus.emit('progress'); FC.bus.emit('stars'); FC.app.refresh(); }
    });
  }
  function exportCsv() { S.exportCSV().then(function (csv) { UI.download('riwayat-review-' + stamp() + '.csv', '﻿' + csv, 'text/csv;charset=utf-8'); }); }
  function wipe() {
    var mineN = FC.userDecks.totals().decks;
    UI.confirm({ title: __t('Hapus semua progres?'), text: 'Jadwal semua kartu, riwayat review, kartu bintang, skor kuis, dan progres bunpou dihapus dari perangkat ini. Pengaturan kembali ke bawaan. Tidak bisa dibatalkan.' + (mineN ? ' Deck buatanmu (' + mineN + ' deck) tetap ada, hanya jadwal belajarnya yang dihapus.' : ''), ok: __t('Lanjut'), danger: true }).then(function (ok) {
      if (!ok) return;
      UI.confirm({ title: 'Yakin hapus semuanya?', text: 'Unduh cadangan dulu bila kamu mungkin butuh data ini lagi.', ok: 'Hapus semua', cancel: __t('Batal'), danger: true }).then(function (ok2) {
        if (!ok2) return;
        try { Object.keys(localStorage).filter(function (k) { return k.indexOf('bunpou:') === 0; }).forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {}
        S.reset(false, FC.userDecks.KEYS).then(function () { UI.toast('Semua progres dihapus.'); setTimeout(function () { location.reload(); }, 700); });
      });
    });
  }

  /* ---------- layar ---------- */
  function render(el) {
    U.clear(el);
    el.appendChild(h('div.screen-head', h('div', h('h1.screen-title', T('Pengaturan')), h('p.screen-sub', T('Perubahan langsung tersimpan.')))));

    el.appendChild(group(T('Tampilan'), null, [
      row(T('Tema'), null, seg(T('Tema'), 'theme', [{ v: 'auto', t: T('Otomatis') }, { v: 'light', t: T('Terang') }, { v: 'dark', t: T('Gelap') }]), true),
      row(T('Ukuran aplikasi'), T('Mengubah ukuran tampilan, huruf, dan gambar sekaligus. Besar = ukuran asli; Sedang dan Kecil lebih ringkas sehingga lebih banyak muat di layar.'), seg(T('Ukuran aplikasi'), 'uiSize', [{ v: 's', t: T('Kecil') }, { v: 'm', t: T('Sedang') }, { v: 'l', t: T('Besar') }]), true),
      row(T('Bahasa aplikasi'), T('Hanya mengubah bahasa menu dan tombol. Kartu, kosakata, dan isi latihan tidak ikut berubah.'), langSeg(), true),
      toggle('Furigana', 'Tampilkan cara baca di atas kanji pada kartu. Bisa juga diubah dari tombol di bilah atas.', 'furigana'),
      toggle(__t('Contoh kalimat'), 'Tampilkan kotak contoh penggunaan setelah jawaban dibuka.', 'showExample'),
      row(__t('Arah kartu'), __t('Jadwal tiap arah dicatat terpisah.'), seg(__t('Arah kartu'), 'dir', [{ v: 'f', t: __t('Jepang ke Indonesia') }, { v: 'r', t: __t('Indonesia ke Jepang') }]), true)
    ]));

    el.appendChild(group(__t('Sesi harian'), __t('Batas ini berlaku untuk semua deck sekaligus.'), [
      row(__t('Kartu baru per hari'), null, stepper('kartu baru per hari', 'newPerDay', 0, 500, 5)),
      row(__t('Review maksimal per hari'), null, stepper('review maksimal per hari', 'revPerDay', 0, 2000, 25)),
      row(__t('Urutan kartu baru'), null, seg(__t('Urutan kartu baru'), 'newOrder', [{ v: 'urut', t: __t('Berurutan') }, { v: 'acak', t: __t('Acak') }]), true),
      row(__t('Campuran kartu'), null, seg(__t('Campuran kartu'), 'mix', [{ v: 'campur', t: __t('Campur') }, { v: 'setelah', t: __t('Review dulu') }, { v: 'sebelum', t: __t('Baru dulu') }]), true),
      row(__t('Urutan review'), 'Paling lupa dulu = peluang ingat terendah tampil lebih awal.', seg(__t('Urutan review'), 'revOrder', [{ v: 'retensi', t: 'Paling lupa dulu' }, { v: 'tempo', t: 'Paling lama menunggu' }]), true)
    ]));

    /* rekomendasi pengulangan: mati bawaan; hanya saran di layar belajar (js/core/recommend.js), jadwal FSRS tidak disentuh */
    el.appendChild(group(T('Rekomendasi pengulangan'), T('Saran tombol Lagi, Sulit, Bagus, atau Mudah saat jawaban dibuka.'), [
      toggle(T('Aktifkan rekomendasi'), T('Satu tombol diberi tanda "Disarankan" beserta alasannya. Saran naik satu tangga tiap kartu muncul (Lagi, Sulit, lalu Mudah) dan tertahan di bawah bila ingatan kartu masih lemah atau minim. Hanya saran: kamu tetap bebas memilih, dan jadwal FSRS tidak berubah.'), 'recommend')
    ]));

    el.appendChild(group(__t('Penjadwal FSRS-7'), 'Mengatur kapan kartu muncul lagi. Bawaannya sudah seimbang untuk kebanyakan orang.', [
      row(__t('Target retensi'), 'Peluang ingat yang dituju saat kartu muncul. Makin tinggi, makin sering mengulang.', slider(__t('Target retensi'), 'dr', { min: 70, max: 97, step: 1, mul: 100, fmt: function (v) { return v + '%'; } }), true),
      row('Langkah belajar (menit)', 'Untuk kartu baru, dipisah spasi.', stepsInput(__t('Langkah belajar'), 'learnSteps')),
      row('Langkah belajar ulang (menit)', 'Untuk kartu yang terlupa saat review.', stepsInput(__t('Langkah belajar ulang'), 'relearnSteps')),
      toggle('Lompatan awal dari FSRS', 'Kartu baru yang dijawab Bagus bisa langsung dijadwalkan beberapa hari ke depan tanpa menunggu langkah belajar.', 'override'),
      toggle('Geser interval sedikit', 'Menghindari kartu yang sama selalu muncul bersamaan.', 'fuzz'),
      row('Batas kartu bandel', 'Kartu yang terlupa sebanyak ini otomatis diberi bintang.', stepper('batas kartu bandel', 'leech', 2, 30, 1)),
      row(__t('Pergantian hari'), 'Jam saat hari belajar baru dimulai.', (function () {
        var sel = h('select.input.select', { 'aria-label': __t('Pergantian hari') });
        for (var i = 0; i < 8; i++) sel.appendChild(h('option', { value: String(i), selected: S.get('rollover') === i }, U.pad2(i) + '.00'));
        sel.addEventListener('change', function () { S.set('rollover', +sel.value); }); return sel;
      })())
    ]));

    var ttsHint = FC.tts.supported ? (FC.tts.hasJa === false ? 'Suara bahasa Jepang belum terpasang di perangkat ini.' : 'Memakai suara bawaan perangkat, tanpa internet.') : 'Browser ini belum mendukung suara.';
    el.appendChild(group(__t('Suara dan getar'), null, [
      toggle(__t('Ucapkan kartu otomatis'), ttsHint, 'tts'),
      row(__t('Kecepatan suara'), null, slider(__t('Kecepatan suara'), 'ttsRate', { min: 60, max: 130, step: 5, mul: 100, fmt: function (v) { return (v / 100).toFixed(2).replace('.', ',') + 'x'; } }), true),
      toggle(__t('Getar'), 'Getaran singkat saat menjawab (di HP).', 'haptics')
    ]));

    /* data & cadangan */
    var status = h('div.storage-line', h('span', 'Memeriksa penyimpanan…'));
    var dataRows = [
      row(__t('Penyimpanan'), null, status, true),
      row(APP ? __t('Cadangkan data') : __t('Unduh cadangan'), S.getKv('lastBackup') ? 'Terakhir: ' + U.fmtAgo(S.getKv('lastBackup')) + '. Satu berkas .zip berisi progres, deck buatanmu, gambar, info tambahan, dan format teks.' : 'Belum pernah. Satu berkas .zip terkompresi berisi progres, deck buatanmu, gambar, info tambahan, dan format teks. ' + (APP ? 'Kamu bisa pilih sendiri lokasi simpannya. ' : '') + 'Disarankan sebelum ganti HP atau menghapus data ' + (APP ? 'aplikasi' : 'browser') + '.', h('button.btn.btn-sm', { type: 'button', onclick: exportBackup }, UI.iconEl('download', 'sm'), APP ? 'Cadangkan' : __t('Unduh'))),
      row(__t('Pulihkan cadangan'), (APP ? 'Pilih berkas cadangan (.zip, atau .json lama) dari penyimpananmu.' : 'Dari berkas .zip (atau .json lama) hasil unduhan.') + ' Diperiksa dulu sebelum menimpa data.', h('button.btn.btn-sm', { type: 'button', onclick: importBackup }, UI.iconEl('upload', 'sm'), 'Pilih berkas')),
      FC.userDecks.totals().decks ? row(__t('Deck buatanmu'), U.fmtNum(FC.userDecks.totals().decks) + ' deck, ' + U.fmtNum(FC.userDecks.totals().cards) + ' kartu' + (FC.media && FC.media.stats().count ? ', ' + U.fmtNum(FC.media.stats().count) + ' gambar (' + fmtBytes(FC.media.stats().bytes) + ')' : '') + '. Ikut tersimpan di cadangan.', h('button.btn.btn-sm', { type: 'button', onclick: function () { FC.app.go('decks'); } }, 'Buka')) : null,
      row(__t('Ekspor riwayat review'), __t('Berkas CSV untuk dibuka di spreadsheet.'), h('button.btn.btn-sm', { type: 'button', onclick: exportCsv }, UI.iconEl('download', 'sm'), 'CSV'))
    ];
    var offBtn = h('button.btn.btn-sm', { type: 'button' }, __t('Unduh semua deck'));
    offBtn.addEventListener('click', function () {
      offBtn.disabled = true; offBtn.textContent = 'Mengunduh 0%';
      D.loadAll(function (d, t) { offBtn.textContent = 'Mengunduh ' + Math.round(d / t * 100) + '%'; }).then(function () { offBtn.textContent = 'Siap offline'; UI.toast('Semua deck sudah diunduh.'); },
        function (e) { offBtn.disabled = false; offBtn.textContent = __t('Coba lagi'); UI.toast((e && e.message) || 'Pengunduhan gagal.'); });
    });
    if (D.allLoaded()) { offBtn.textContent = 'Sudah diunduh'; offBtn.disabled = true; }
    dataRows.push(row(__t('Pakai tanpa internet'), 'Isi deck diunduh saat dibuka. Unduh semuanya sekarang agar bisa dipakai offline.', offBtn));
    el.appendChild(group(__t('Data dan cadangan'), APP ? 'Progres belajar dan deck buatanmu disimpan di perangkat ini. Cadangkan secara berkala.' : 'Progres belajar dan deck buatanmu disimpan di browser ini. Unduh cadangan secara berkala.', dataRows));
    refreshStatus(status);

    el.appendChild(group(__t('Zona bahaya'), null, [row(__t('Hapus semua progres'), 'Menghapus jadwal belajar, riwayat, dan bintang di perangkat ini. Deck buatanmu tetap ada.', h('button.btn.btn-sm.btn-danger', { type: 'button', onclick: wipe }, UI.iconEl('trash', 'sm'), 'Hapus'))]));

    var nDecks = D.decks.filter(function (d) { return d.shard && !d.user; }).length;
    el.appendChild(h('section.set-group.about', h('h2.section-title', __t('Tentang')),
      h('details.fsrs-note', h('summary', __t('Cara kerja jadwal belajar')),
        h('p', 'Setiap kartu punya tiga angka yang diperbarui tiap kali dijawab: stabilitas (berapa lama ingatan bertahan), kesulitan, dan peluang ingat saat ini. FSRS-7 memakai dua jejak ingatan, cepat dan lambat, sehingga jeda antar pengulangan lebih akurat dibanding aturan tetap.'),
        h('p', 'Kartu baru dimulai dengan langkah belajar singkat, lalu masuk ke jadwal harian. Menjawab Lagi mengembalikan kartu ke langkah belajar ulang; Sulit, Bagus, dan Mudah memperpanjang jeda dengan kelipatan berbeda. Target retensi menentukan kapan kartu dimunculkan lagi.'),
        h('p', 'Kartu yang sama di beberapa deck dihitung satu kartu dengan satu progres. Tiap arah (Jepang ke Indonesia dan sebaliknya) punya jadwal sendiri.')),
      h('details.fsrs-note', h('summary', T('Cara kerja rekomendasi pengulangan')),
        h('p', 'Saat jawaban dibuka, satu tombol diberi tanda "Disarankan". Sarannya naik satu tangga tiap kali kartu itu muncul: setelah Lagi disarankan Sulit, lalu naik ke Mudah. Kartu yang sudah masuk jadwal harian (Review) naik lewat Bagus dulu.'),
        h('p', 'Sistem juga membaca kekuatan ingatan kartu: riwayat jawaban, peluang ingat sekarang, stabilitas, kesulitan, dan jumlah lupa. Kalau ingatan masih lemah, saran tertahan di Sulit atau Bagus. Kalau minim banget (Lagi berkali-kali atau sering lupa), saran terus Lagi supaya kartu diulang sampai ingatannya terbentuk.'),
        h('p', 'Mudah baru disarankan setelah kartu dijawab minimal dua kali, dan untuk kartu Review juga harus stabil dan tepat waktu. Saran tidak mengubah jadwal FSRS: yang menentukan jadwal tetap tombol yang kamu pilih.')),
      h('p.about-line', 'Belajar Bahasa Jepang kelas 赤月. ' + U.fmtNum(nDecks) + ' deck dasar, ' + D.quizList.length + ' kuis. Versi ' + (FC.BUILD || 'dev') + '.')));
  }

  function refreshStatus(box) {
    var done = function (txt, warn) { if (!box.isConnected) return; U.clear(box); box.appendChild(h('span' + (warn ? '.warn' : ''), txt)); };
    var p = (navigator.storage && navigator.storage.persisted) ? navigator.storage.persisted().catch(function () { return false; }) : Promise.resolve(false);
    Promise.all([p, S.estimate()]).then(function (res) {
      S.persisted = !!res[0]; var est = res[1];
      if (!box.isConnected) return;
      U.clear(box);
      if (S.mode === 'memory') { box.appendChild(h('p.warn', 'Penyimpanan browser tidak tersedia. Progres hanya tersimpan sementara; unduh cadangan sebelum menutup halaman.')); return; }
      if (APP) { box.appendChild(h('p', est ? 'Terpakai ' + fmtBytes(est.usage || 0) + ' di perangkat ini.' : 'Tersimpan di perangkat ini.')); return; }
      box.appendChild(h('p', 'Tersimpan di browser ini (IndexedDB)' + (est ? ', terpakai ' + fmtBytes(est.usage || 0) : '') + '.'));
      box.appendChild(h('p.muted.small', S.persisted ? 'Penyimpanan dilindungi: browser tidak menghapusnya saat ruang menipis.' : 'Browser boleh menghapusnya bila ruang menipis. Minta perlindungan agar lebih aman.'));
      if (!S.persisted) box.appendChild(h('button.btn.btn-sm', { type: 'button', onclick: function () { S.requestPersist().then(function (ok) { UI.toast(ok ? 'Penyimpanan dilindungi.' : 'Browser belum mengizinkan. Coba lagi setelah beberapa kali memakai aplikasi, atau pasang aplikasi ke layar utama.', { ms: 5600 }); refreshStatus(box); }); } }, 'Lindungi penyimpanan'));
    }).catch(function () { done('Status penyimpanan tidak bisa dibaca.', true); });
  }

  FC.app.register('settings', { render: render, show: function (el) { render(el); } });
})(window);
