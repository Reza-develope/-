/* =====================================================================
   js/ui/mydecks.js — "Deck Saya": bikin deck sendiri langsung dari web, tanpa coding.
   • MD.section(LS)        bagian "Deck Saya" di tab Deck (daftar deck + tombol Buat deck / Impor dari teks)
   • MD.create({deck?})    lembar "Deck baru" (atau "Ubah nama deck") → deck baru langsung dibuka di editor
   • MD.openEditor(id)     layar penuh: form tambah kartu, daftar kartu (ketuk untuk ubah/hapus), cari, tempel banyak, menu deck
   • MD.editCard(...)      lembar ubah kartu (dipakai juga dari layar belajar)
   • Cari & Filter: kolom cari + tombol Filter di atas daftar kartu editor. Mencari di tulisan, cara baca, arti, contoh, catatan/mnemonic, dan tag; filter
     jenis kata, tag, dan status belajar bisa digabung (lembar "Filter kartu"), ada Reset Filter, jumlah hasil, dan empty state. Logikanya ada di
     js/core/cardsearch.js (hanya membaca: tidak mengubah kartu, id, atau jadwal FSRS); berkas ini hanya tampilan. Daftar tetap dimuat bertahap.
   • Kelola kartu: tombol Pilih / Urutkan di atas daftar kartu (atau tekan lama sebuah kartu). Mode Pilih: pilih banyak kartu lalu Duplikat, Pindahkan ke deck lain,
     atau Hapus (selalu dengan konfirmasi; Urungkan menetap di bilah bawah). Mode Urutkan: seret gagang, tombol naik/turun, atau ketuk nomor. Alat tampilannya ada di
     js/ui/cardmanage.js, aturan datanya di js/core/userdecks.js (duplicateCards, removeCards, moveCards, reorderCard).
   • Gambar kartu: slot "Gambar sisi depan/belakang" di formulir kartu (pilih, pratinjau, ganti, hapus). Gambar dikompres lalu
     disimpan oleh FC.media saat dipilih; kartu hanya menyimpan id-nya.
   • Format teks: kolom depan, arti, contoh kalimat, dan arti contoh di formulir kartu adalah penyunting teks berformat (FC.richEdit: tebal, miring,
     garis bawah, stabilo berwarna, hapus format, urungkan/ulangi) dengan satu bilah alat per formulir. Teks tetap teks biasa; rentang format
     dikirim ke FC.userDecks sebagai `fmt` bersama isian lain dan disimpan terpisah (lihat js/core/richtext.js). Pratinjau kartu ikut menampilkan format.
   • Informasi tambahan: bagian "Informasi tambahan (opsional)" di formulir kartu (tertutup secara bawaan): catatan pribadi, mnemonic,
     sinonim, antonim, tag (chip yang bisa ditambah/dihapus), keterangan. Semua boleh kosong; aturan datanya di userdecks.js.
   • Pratinjau kartu: panel "Pratinjau kartu" di atas formulir kartu (cardpreview.js) menampilkan sisi Depan/Belakang secara langsung
     selagi mengetik. Memakai FC.face.build (renderer kartu asli) dan hanya membaca isian; tidak ada yang tersimpan sebelum Simpan.
   • MD.openBulk(opts)     tempel banyak kartu / impor deck dari teks atau berkas, dengan pratinjau sebelum disimpan
   • MD.share(id)          bagikan deck: paket lengkap .akdeck (js/ui/deckio.js) atau teks (format lama: salin, unduh .txt, kirim)
   • MD.remove(id)         hapus deck (dengan tombol Urungkan)
   • MD.openParts(id)      bagi kartu deck jadi part DI DALAM deck itu (tampil di lembar deck sebagai daftar "Bagian", seperti Bab deck bawaan), atau satukan lagi
   Semua aturan data (batas, pembersihan teks, penyimpanan, jadwal belajar) ada di js/core/userdecks.js; berkas ini hanya tampilan.
   ===================================================================== */
(function (root) {
  'use strict';
  var FC = root.FC, U = FC.util, UI = FC.ui, D = FC.data, UD = FC.userDecks, CS = FC.cardSearch, h = U.h;
  var MD = FC.myDecks = {};
  var LIM = UD.LIMITS, fmt = U.fmtNum;
  var TYPE_LABEL = { noun: 'Kata benda', verb: 'Kata kerja', 'i-adj': 'Kata sifat-i', 'na-adj': 'Kata sifat-na', pronoun: 'Kata ganti', adjective: 'Kata sifat', kanji: 'Kanji' };
  var SAMPLE = '会社 | かいしゃ | perusahaan\n学校 | がっこう | sekolah\n食べる | たべる | makan\nごみ | ごみ | sampah';
  var composing = function (e) { return e.isComposing || e.keyCode === 229; };      // Enter yang menutup konversi IME bukan "kirim"
  var seq = 0;

  /* ---------- kabar ke layar lain (Deck, Beranda, Statistik menggambar ulang lewat 'progress') ---------- */
  var notifyTimer = 0;
  UD.onChange(function (ev) {
    clearTimeout(notifyTimer);
    notifyTimer = setTimeout(function () { FC.bus.emit('userdecks', ev); FC.bus.emit('progress'); }, 200);
  });

  /* ---------- alat kecil ---------- */
  function joinDaily(id) {
    var cur = (FC.store.get('active') || []).filter(function (x) { return x !== id; });
    cur.push(id); FC.store.set('active', cur);
  }
  function legacyCopy(ta) {
    try { ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length); return !!document.execCommand('copy'); } catch (e) { return false; }
  }
  /** Salin teks ke papan klip. Promise<boolean>; `ta` (textarea berisi teks yang sama) dipakai bila API modern tidak tersedia. */
  function copyText(text, ta) {
    if (navigator.clipboard && navigator.clipboard.writeText && root.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(ta); });
    }
    return Promise.resolve(legacyCopy(ta));
  }
  function menuRow(title, sub, onclick, danger) {
    return h('button.row', { type: 'button', onclick: onclick },
      h('div.row-main', h('div.row-title' + (danger ? '.err' : ''), title), h('div.row-sub', sub)), h('div.row-end', UI.iconEl('chev', 'sm')));
  }
  function memoryBanner() {
    if (FC.store.mode !== 'memory' && !(FC.media && FC.media.mode === 'memory')) return null;
    return h('div.banner.err', UI.iconEl('info', 'sm'), h('span', 'Penyimpanan browser tidak tersedia, jadi deck ini hanya bertahan sampai halaman ditutup. Gunakan Bagikan deck untuk menyimpan teksnya.'));
  }

  /* ---------- kolom isian ---------- */
  function field(label, input, hint) {
    var id = 'myf' + (++seq), err = h('div.field-err', { id: id + '-e', role: 'alert' });
    var rich = input.getAttribute('data-rte') === '1';          // penyunting teks berformat: <div contenteditable> tidak bisa dilabeli dengan for=
    input.id = id;
    input.setAttribute('aria-describedby', id + '-e' + (hint ? ' ' + id + '-h' : ''));
    var lab = rich ? h('label', { id: id + '-l', onclick: function () { input.focus(); } }, label) : h('label', { for: id }, label);
    if (rich) input.setAttribute('aria-labelledby', id + '-l');
    var api = {
      input: input,
      el: h('div.field', lab, input, hint ? h('div.field-hint', { id: id + '-h' }, hint) : null, err),
      error: function (msg) { err.textContent = msg || ''; if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
    };
    input.addEventListener('input', function () { api.error(''); });
    return api;
  }
  function textInput(o) {
    var attrs = { type: 'text', lang: o.lang, placeholder: o.placeholder, maxlength: String(o.max), autocomplete: 'off', autocapitalize: 'off', enterkeyhint: o.enter || 'next' };
    if (!o.spell) attrs.spellcheck = 'false';
    return h('input.input' + (o.jp ? '.jp' : ''), attrs);
  }

  MD._field = field; MD._textInput = textInput; MD.joinDaily = joinDaily;      // dipakai js/ui/deckio.js (impor paket deck)

  /** Kolom teks berformat (FC.richEdit.editor) dengan atribut yang sama seperti textInput. */
  function richInput(o, bar) {
    return FC.richEdit.editor({ field: o.field, jp: o.jp, lang: o.lang, placeholder: o.placeholder, max: o.max, enter: o.enter || 'next', spell: o.spell, bar: bar });
  }

  function textArea(o) {
    var attrs = { rows: String(o.rows || 2), lang: o.lang, placeholder: o.placeholder, maxlength: String(o.max), autocomplete: 'off', autocapitalize: 'off' };
    if (!o.spell) attrs.spellcheck = 'false';
    return h('textarea.textarea' + (o.jp ? '.jp' : ''), attrs);
  }

  /**
   * Isian tag: ketik lalu tekan Enter atau koma untuk menambah (tag yang masih diketik ikut tersimpan saat kartu disimpan; sengaja tidak
   * diproses saat kolom kehilangan fokus, karena chip baru menggeser tombol Simpan tepat saat diketuk), ketuk × untuk menghapus,
   * Backspace di kolom kosong menghapus tag terakhir. Pembersihan dan batasnya mengikuti userdecks.js (UD.cleanTags, LIMITS.tags).
   */
  function tagEditor(onChange) {
    var api = { tags: [] }, input = h('input.tag-input', { type: 'text', lang: 'id', placeholder: 'mis. N5, pendidikan', maxlength: String(LIM.tag + 8), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': 'Tambah tag' });
    var chips = h('span.tag-chips'), box = h('div.tag-box', chips, input), note = h('div.field-hint', { role: 'status' });
    api.el = h('div.field', h('label', 'Tag'), box, note);
    var full = function () { return api.tags.length >= LIM.tags; };
    function draw() {
      U.clear(chips);
      api.tags.forEach(function (t, i) {
        chips.appendChild(h('span.tag-chip', h('span.tag-chip-t', t),
          h('button.tag-x', { type: 'button', 'aria-label': 'Hapus tag ' + t, onclick: function () { api.tags.splice(i, 1); draw(); input.focus(); } }, '×')));
      });
      input.disabled = full();
      note.textContent = full() ? 'Maksimal ' + LIM.tags + ' tag.' : 'Pisahkan dengan Enter atau koma.';
      if (onChange) onChange();
    }
    /** Ketikan saat ini → tag baru (bisa beberapa bila ada koma). */
    function commit() {
      var typed = input.value; input.value = '';
      if (!typed.trim()) return;
      api.tags = UD.cleanTags(api.tags.concat(typed.split(/[,，、;；]/)));
      draw();
    }
    input.addEventListener('keydown', function (e) {
      if (composing(e)) return;
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); commit(); }
      else if (e.key === 'Backspace' && !input.value && api.tags.length) { api.tags.pop(); draw(); }
    });
    input.addEventListener('input', function (e) { if (!composing(e) && /[,，、;；]$/.test(input.value)) commit(); });
    api.get = function () { commit(); return api.tags.slice(); };
    /** Seperti get(), tetapi tidak mengubah apa pun (untuk pratinjau): tag yang sudah jadi + yang masih diketik. */
    api.peek = function () { return UD.cleanTags(api.tags.concat(input.value.split(/[,，、;；]/))); };
    api.set = function (list) { api.tags = UD.cleanTags(list || []); input.value = ''; draw(); };
    draw();
    return api;
  }

  /**
   * Slot gambar satu sisi kartu: pilih dari galeri/penyimpanan, pratinjau, ganti, hapus.
   * Gambar langsung dikompres dan disimpan ke FC.media saat dipilih. `made` = id yang dibuat di formulir ini dan belum tersimpan
   * di kartu: dibuang segera bila diganti/dihapus/dibatalkan. Id yang sudah tersimpan di kartu tidak pernah dihapus dari sini
   * (pembersihan dilakukan FC.media.gc setelah aplikasi dimulai ulang), jadi membatalkan perubahan tidak merusak kartu.
   */
  function imageSlot(label, hint, made, onChange) {
    var api = { id: null, busy: false }, M = FC.media;
    var img = h('img', { alt: label, decoding: 'async' });
    var prev = h('div.my-img-prev', { hidden: true }, img);
    var note = h('div.field-hint', { role: 'status' }, hint);
    var err = h('div.field-err', { role: 'alert' });
    var pick = h('button.btn.btn-sm', { type: 'button', onclick: choose });
    var del = h('button.btn.btn-sm.btn-quiet.btn-danger-quiet', { type: 'button', hidden: true, onclick: remove }, UI.iconEl('trash', 'sm'), 'Hapus');
    api.el = h('div.my-img', h('div.my-img-title', label), note, prev, h('div.my-img-actions', pick, del), err);
    function label2(t) { U.clear(pick); pick.appendChild(UI.iconEl('image', 'sm')); pick.appendChild(document.createTextNode(t)); }
    function draw() {
      var has = !!api.id, mine = api.id;
      if (onChange) onChange();
      prev.hidden = !has; del.hidden = !has; label2(has ? 'Ganti gambar' : 'Tambah gambar');
      if (!has) { img.removeAttribute('src'); return; }
      M.url(mine).then(function (u) {
        if (api.id !== mine) return;
        if (u) img.src = u; else { prev.hidden = true; err.textContent = 'Gambar tidak ditemukan di perangkat ini. Hapus lalu pilih ulang.'; }
      });
    }
    function setBusy(on) {
      api.busy = on; pick.disabled = on; del.disabled = on;
      note.textContent = on ? 'Memproses gambar…' : hint;
    }
    function drop(id) { if (id && made.has(id)) { made.delete(id); M.remove(id); } }
    function choose() {
      if (api.busy || !M) return;
      UI.pickImage().then(function (file) {
        if (!file) return;
        err.textContent = ''; setBusy(true);
        return M.process(file).then(function (r) {
          if (!r.ok) { err.textContent = r.error; return; }
          return M.put(r.blob, r).then(function (id) { drop(api.id); api.id = id; made.add(id); draw(); });
        }).catch(function (e) { err.textContent = (e && e.message) || 'Gambar gagal diproses.'; }).then(function () { setBusy(false); });
      });
    }
    function remove() { if (api.busy) return; err.textContent = ''; drop(api.id); api.id = null; draw(); }
    api.get = function () { return api.id; };
    api.set = function (id) { api.id = id || null; err.textContent = ''; draw(); };
    draw();
    return api;
  }

  /**
   * Formulir kartu (dipakai di editor dan di lembar ubah kartu). Enter pindah ke kolom berikutnya, dan di kolom terakhir
   * mengirim formulir. Mengembalikan { el (elemen <form>), values(), set(kartu), clear(), focus(), showError(hasil) }.
   */
  function cardForm(o) {
    o = o || {};
    var F = {}, bar = FC.richEdit.toolbar();                    // satu bilah format untuk seluruh formulir; bekerja pada kolom yang sedang difokus
    var RICH = ['front', 'backSub', 'example', 'exampleMeaning'];
    F.front = field('Tulisan Jepang (depan kartu)', richInput({ field: 'front', jp: true, lang: 'ja', placeholder: '例: 会社', max: LIM.front }, bar), 'Pilih sebagian tulisan lalu ketuk tombol format di bawah.');
    F.back = field('Cara baca (hiragana)', textInput({ jp: true, lang: 'ja', placeholder: '例: かいしゃ', max: LIM.back }), 'Boleh dikosongkan kalau tulisan depan sudah hiragana atau katakana.');
    F.backSub = field('Arti (bahasa Indonesia)', richInput({ field: 'backSub', lang: 'id', placeholder: 'mis. perusahaan', max: LIM.backSub, enter: 'done', spell: true }, bar));
    F.example = field(__t('Contoh kalimat'), richInput({ field: 'example', jp: true, lang: 'ja', placeholder: '例: 会社に行きます。', max: LIM.example }, bar));
    F.exampleMeaning = field('Arti contoh kalimat', richInput({ field: 'exampleMeaning', lang: 'id', placeholder: 'mis. Saya pergi ke kantor.', max: LIM.exampleMeaning, enter: 'done', spell: true }, bar));
    var sel = h('select.input.select.full', h('option', { value: '' }, 'Tidak diisi'));
    UD.TYPES.forEach(function (t) { sel.appendChild(h('option', { value: t }, TYPE_LABEL[t] || t)); });
    F.type = field('Jenis kata', sel);
    var more = h('details.my-more', h('summary', 'Contoh kalimat dan jenis kata (opsional)'), F.example.el, F.exampleMeaning.el, F.type.el);
    F.note = field('Catatan pribadi', textArea({ lang: 'id', placeholder: 'mis. Sering tertukar dengan kata lain', max: LIM.note, spell: true }));
    F.mnemonic = field('Mnemonic atau jembatan keledai', textArea({ lang: 'id', placeholder: 'mis. Cara mengingat kata ini', max: LIM.mnemonic, spell: true }));
    F.syn = field('Sinonim', textInput({ jp: true, lang: 'ja', placeholder: '例: 学習', max: LIM.syn, enter: 'next' }));
    F.ant = field('Antonim', textInput({ jp: true, lang: 'ja', placeholder: 'mis. 遊ぶ', max: LIM.ant, enter: 'next' }));
    F.remark = field('Keterangan tambahan', textArea({ lang: 'id', placeholder: 'mis. Dipakai dalam situasi formal', max: LIM.remark, spell: true }));
    var preview = null, notify = function () { if (preview) preview.update(); };      // pratinjau dibuat setelah semua kolom ada
    var tagsEd = tagEditor(notify);
    var infoBox = h('details.my-more.my-info', h('summary', 'Informasi tambahan (opsional)'), F.note.el, F.mnemonic.el, F.syn.el, F.ant.el, tagsEd.el, F.remark.el);
    var made = new Set();
    var slotF = imageSlot('Gambar sisi depan', 'Tampil bersama soal, sebelum jawaban dibuka.', made, notify);
    var slotB = imageSlot('Gambar sisi belakang', 'Tampil setelah jawaban dibuka.', made, notify);
    var pics = h('details.my-more.my-pics', h('summary', 'Gambar (opsional)'), slotF.el, slotB.el);
    preview = FC.cardPreview.create({ get: function () { return api.draft(); }, saveLabel: o.saveLabel });
    var form = h('form.my-form', { novalidate: true, autocomplete: 'off' }, preview.el, F.front.el, F.back.el, F.backSub.el, pics, more, infoBox, bar.el);
    var submit = function () {
      if (slotF.busy || slotB.busy) { UI.toast('Tunggu sampai gambar selesai diproses.'); return; }
      if (o.onSubmit) o.onSubmit();
    };
    form.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
    form.addEventListener('input', notify); form.addEventListener('change', notify);      // pratinjau mengikuti setiap ketikan/pilihan
    form.addEventListener('compositionend', notify);                                      // IME: teks jadi masuk model penyunting dulu (handler kolom), lalu pratinjau menggambar ulang
    [[F.front, F.back, F.backSub], [F.example, F.exampleMeaning], [F.syn, F.ant]].forEach(function (chain) {
      chain.forEach(function (f, i) {
        var next = function () { if (chain[i + 1]) chain[i + 1].input.focus(); else submit(); };
        f.input.addEventListener('keydown', function (e) {
          if (e.key !== 'Enter' || composing(e) || e.altKey || e.ctrlKey || e.metaKey) return;
          e.preventDefault();
          next();
        });
        f.input.rteEnter = next;                                  // penyunting teks berformat: Enter dari papan ketik HP (beforeinput) memakai jalur yang sama
      });
    });
    var api = { el: form };
    api.values = function (peek) {
      var fmt = {}, v = {};
      RICH.forEach(function (k) { var r = F[k].input.rteGet(); v[k] = r.text; if (r.spans.length) fmt[k] = r.spans; });
      return { front: v.front, back: F.back.input.value, backSub: v.backSub, example: v.example, exampleMeaning: v.exampleMeaning, fmt: fmt, type: sel.value, imgF: slotF.get(), imgB: slotB.get(), info: infoValues(peek === true) };
    };
    /** Isian saat ini untuk pratinjau: sama dengan values(), tetapi tidak mengubah formulir (tag yang masih diketik tidak "dijadikan chip"). */
    api.draft = function () { return api.values(true); };
    /** Isian informasi tambahan (semua boleh kosong; pembersihan akhir dilakukan userdecks.js). */
    function infoValues(peek) {
      return { note: F.note.input.value, mnemonic: F.mnemonic.input.value, syn: F.syn.input.value, ant: F.ant.input.value, tags: peek ? tagsEd.peek() : tagsEd.get(), remark: F.remark.input.value };
    }
    api.set = function (c) {
      var fm = c.fmt || {};
      F.front.input.rteSet(c.front || '', fm.front); F.back.input.value = c.back || ''; F.backSub.input.rteSet(c.backSub || '', fm.backSub);
      F.example.input.rteSet(c.example || '', fm.example); F.exampleMeaning.input.rteSet(c.exampleMeaning || '', fm.exampleMeaning); sel.value = c.type || '';
      more.open = !!(c.example || c.exampleMeaning || c.type);
      made.clear(); slotF.set(c.imgF); slotB.set(c.imgB); pics.open = !!(c.imgF || c.imgB);
      var i = c.info && typeof c.info === 'object' ? c.info : {};
      F.note.input.value = i.note || ''; F.mnemonic.input.value = i.mnemonic || ''; F.syn.input.value = i.syn || ''; F.ant.input.value = i.ant || ''; F.remark.input.value = i.remark || '';
      tagsEd.set(i.tags); infoBox.open = !!c.info;
      notify();
    };
    api.clear = function () { api.set({}); more.open = false; pics.open = false; infoBox.open = false; Object.keys(F).forEach(function (k) { F[k].error(''); }); };
    /** Kartu tersimpan: gambar baru dari formulir ini sekarang dipakai kartu, jangan dibuang. */
    api.saved = function () { made.clear(); };
    /** Formulir ditutup tanpa menyimpan: buang gambar baru yang belum dipakai kartu mana pun. */
    api.discard = function () { made.forEach(function (id) { FC.media.remove(id); }); made.clear(); preview.destroy(); };
    api.busy = function () { return slotF.busy || slotB.busy; };
    api.preview = preview;
    api.focus = function () { F.front.input.focus(); };
    api.showError = function (res) {
      var f = res.duplicate ? F.front : (F[res.field] || F.front);
      f.error(res.error); f.input.focus();
    };
    return api;
  }

  /** Gambar kecil di daftar kartu (versi thumbnail bila ada). */
  function thumb(c) {
    var id = c.imgF || c.imgB;
    if (!id || !FC.media) return null;
    var im = h('img.my-thumb', { alt: '', decoding: 'async', loading: 'lazy' });
    FC.media.url(id, true).then(function (u) { if (u) im.src = u; else im.hidden = true; }, function () { im.hidden = true; });
    return im;
  }

  /* =====================================================================
     Bagian "Deck Saya" di tab Deck
     ===================================================================== */
  /** Tombol "Impor deck": lembar pilihan (berkas atau teks) bila fitur paket tersedia, kalau tidak langsung alur teks lama. */
  function importDeck() { if (FC.deckIO) FC.deckIO.importMenu(); else MD.openBulk({ create: true }); }
  MD.section = function (LS) {
    var g = D.groupById.get(D.USER_GROUP), mine = D.topDecks(D.USER_GROUP);
    var head = h('div.group-head' + (mine.length ? '.has-actions' : ''), h('h2.group-title', g.title), g.sub ? h('span.group-sub.jp', g.sub) : null);
    if (mine.length) head.appendChild(h('div.group-actions', h('button.btn.btn-sm.btn-primary', { type: 'button', onclick: function () { MD.create(); } }, UI.iconEl('plus', 'sm'), 'Buat deck')));
    var sec = h('section.group.group-mine', head);
    if (!mine.length) {
      sec.appendChild(h('div.mine-empty',
        h('h3', 'Bikin deck sendiri'),
        h('p', 'Tulis kosakatamu sendiri, atau tempel daftar dari catatan, Excel, atau temanmu. Tanpa coding, dan langsung dipelajari dengan jadwal ulang pintar seperti deck lainnya.'),
        h('div.mine-btns',
          h('button.btn.btn-primary', { type: 'button', onclick: function () { MD.create(); } }, UI.iconEl('plus', 'sm'), 'Buat deck'),
          h('button.btn', { type: 'button', onclick: importDeck }, UI.iconEl('upload', 'sm'), 'Impor deck'))));
    } else {
      sec.appendChild(h('div.rows', mine.map(function (d) { return FC.decksUI.row(d, LS); })));
      sec.appendChild(h('div.mine-tail', h('button.btn.btn-quiet.btn-sm', { type: 'button', onclick: importDeck }, UI.iconEl('upload', 'sm'), 'Impor deck')));
    }
    return sec;
  };

  /* ---------- lembar deck: baris tambahan untuk deck buatan sendiri ---------- */
  /** Baris "Edit deck" (di bawah tombol belajar). go(fn) = membuka layar penuh lalu menutup lembar di bawahnya. */
  MD.editRow = function (id, go, L) {
    var pi = UD.partsInfo(id), total = (UD.get(id) || {}).count || 0, refresh = function () { if (L && L.refresh) L.refresh(); };
    return h('div.rows.tight',
      menuRow('Edit deck', 'Tambah, ubah, atau hapus kartu', go(function () { MD.openEditor(id); })),
      total >= 2 ? menuRow(pi.count ? 'Atur part' : 'Bagi jadi part', pi.count ? fmt(pi.count) + ' part · ubah jumlahnya atau satukan lagi' : 'Pecah kartu jadi beberapa part di dalam deck ini', function () { MD.openParts(id, refresh); }) : null);
  };
  /** Deck masih kosong: ajak menambah kartu. */
  MD.emptyState = function (id, go) {
    return h('div.my-empty',
      h('h3', 'Deck ini masih kosong'),
      h('p', 'Tambahkan kartu pertamamu satu per satu, atau tempel banyak kartu sekaligus dari catatan atau Excel.'),
      h('div.sheet-actions',
        h('button.btn.btn-primary.btn-block', { type: 'button', onclick: go(function () { MD.openEditor(id, { fresh: true }); }) }, UI.iconEl('plus', 'sm'), 'Tambah kartu'),
        h('button.btn.btn-block', { type: 'button', onclick: go(function () { MD.openBulk({ deck: id }); }) }, UI.iconEl('paste', 'sm'), 'Tempel banyak kartu')));
  };
  /** Bagikan & Hapus di dasar lembar deck. */
  MD.footer = function (id, L) {
    return h('div.my-foot-actions',
      h('button.btn.btn-quiet.btn-block', { type: 'button', onclick: function () { MD.share(id); } }, UI.iconEl('share', 'sm'), 'Bagikan deck'),
      h('button.btn.btn-quiet.btn-danger-quiet.btn-block', { type: 'button', onclick: function () { MD.remove(id, function () { L.close(); }); } }, UI.iconEl('trash', 'sm'), 'Hapus deck'));
  };

  /* =====================================================================
     Deck baru / ubah nama
     ===================================================================== */
  MD.create = function (o) {
    o = o || {};
    var cur = o.deck ? UD.get(o.deck) : null;
    if (o.deck && !cur) return null;
    var name = textInput({ lang: 'id', placeholder: 'mis. Kosakata kantor', max: LIM.title, enter: 'next', spell: true });
    var sub = textInput({ lang: 'id', placeholder: 'mis. Bab 5 atau dari buku catatan', max: LIM.sub, enter: 'done', spell: true });
    if (cur) { name.value = cur.title; sub.value = cur.sub || ''; }
    var nameF = field('Nama deck', name), subF = field('Keterangan (opsional)', sub);
    var layer;
    function submit() {
      if (cur) {
        var r = UD.rename(cur.id, { title: name.value, sub: sub.value });
        if (!r.ok) { nameF.error(r.error); name.focus(); return; }
        layer.close(); UI.toast('Nama deck diperbarui'); return;
      }
      var res = UD.create({ title: name.value, sub: sub.value });
      if (!res.ok) { nameF.error(res.error); name.focus(); return; }
      joinDaily(res.id);
      MD.openEditor(res.id, { fresh: true });          // layar penuh dibuka dulu, baru lembar ini ditutup (satu entri riwayat saja)
      layer.close();
    }
    var form = h('form', { novalidate: true, autocomplete: 'off' }, nameF.el, subF.el,
      h('div.sheet-actions', h('button.btn.btn-primary.btn-block', { type: 'submit' }, cur ? 'Simpan' : 'Buat deck'),
        cur ? null : h('p.hint.center', 'Deck baru otomatis ikut sesi harian. Bisa dimatikan kapan saja.')));
    form.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
    [name, sub].forEach(function (inp, i) {
      inp.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' || composing(e)) return;
        e.preventDefault(); if (i === 0) sub.focus(); else submit();
      });
    });
    layer = UI.sheet({ title: cur ? 'Ubah nama deck' : 'Deck baru', sub: cur ? null : 'Isi kartunya di langkah berikutnya.', body: form, focus: false });
    setTimeout(function () { name.focus({ preventScroll: true }); }, 120);
    return layer;
  };

  /* =====================================================================
     Editor deck
     ===================================================================== */
  MD.openEditor = function (id, o) {
    o = o || {};
    if (!UD.has(id)) return null;
    var CM = FC.cardManage;
    var PAGE = 40, TAG_MAX = 20, V = { shown: 0, items: [], idx: null, dirty: true, hasQ: false, f: CS.newState(),
      all: [], filtered: [], rows: new Map(), mode: 'view', sel: new Set(), fresh: new Set(), need: 0, focus: null, scrollTo: null, noClick: 0, dead: false },
      last = null, io = null, rafId = 0, cleanup = null, flt = null, modeL = null, sorter = null, freshTimer = 0;
    return UI.layer('full', function (L) {
      L.el.classList.add('my-editor');
      var info = function () { return UD.get(id) || { title: '', count: 0 }; };
      var barSub = function () { var n = info().count; return n ? fmt(n) + ' kartu' : 'Belum ada kartu'; };
      var form = cardForm({ onSubmit: add, saveLabel: 'Tambah kartu' });
      var status = h('div.my-status', { role: 'status', 'aria-live': 'polite' });
      var count = h('p.muted.small.result-count', { role: 'status', 'aria-live': 'polite' });
      var list = h('div.citems.my-cards');
      var sentinel = h('div.sentinel', { hidden: true }, h('button.btn.btn-quiet', { type: 'button', onclick: function () { more(); } }, __t('Tampilkan lebih banyak')));
      var search = h('input.input', { type: 'search', placeholder: 'Cari kata, arti, tag…', 'aria-label': 'Cari kartu di deck ini', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'search' });
      var filterBadge = h('span.flt-badge', { hidden: true, 'aria-hidden': 'true' });
      var filterBtn = h('button.btn.flt-btn', { type: 'button', 'aria-haspopup': 'dialog', onclick: function () { openFilter(); } }, UI.iconEl('sliders', 'sm'), h('span', 'Filter'), filterBadge);
      var searchBar = h('div.my-searchbar.my-search', h('div.search', UI.iconEl('search'), search), filterBtn);
      var chipsRow = h('div.flt-active', { hidden: true });

      form.el.appendChild(h('div.sheet-actions', h('button.btn.btn-primary.btn-block', { type: 'submit' }, UI.iconEl('plus', 'sm'), 'Tambah kartu')));
      var panel = h('section.my-add', h('h2.my-h', 'Tambah kartu'), status, form.el, h('p.field-hint.my-autosave', 'Perubahan tersimpan otomatis di browser ini.'));

      var active = (FC.store.get('active') || []).indexOf(id) >= 0;
      var daily = FC.decksUI.switchRow(__t('Ikut sesi harian'), 'Kartu baru dan review deck ini muncul di Beranda.', active, function (on) {
        var cur = (FC.store.get('active') || []).filter(function (x) { return x !== id; });
        if (on) cur.push(id);
        FC.store.set('active', cur); UI.toast(on ? __t('Masuk ke sesi harian') : 'Dikeluarkan dari sesi harian');
      });
      var tools = h('div.my-tools',
        h('button.btn', { type: 'button', onclick: function () { MD.openBulk({ deck: id }); } }, UI.iconEl('paste', 'sm'), 'Tempel banyak'),
        h('button.btn', { type: 'button', onclick: studyNow }, UI.iconEl('book', 'sm'), __t('Belajar')));

      var menuBtn = h('button.btn.btn-icon', { type: 'button', 'aria-label': 'Menu deck', onclick: menu }, UI.iconEl('more'));
      var bar = UI.fullBar({ title: info().title, sub: barSub(), onBack: function () { L.close(); }, actions: [UI.furiButton(), menuBtn] });
      bar.classList.add('main');

      /* --- kelola kartu: bilah atas saat mode Pilih/Urutkan, tombol pembuka di atas daftar, bilah bawah --- */
      var allBtn = h('button.btn.btn-sm.btn-quiet', { type: 'button', onclick: toggleAll }, 'Pilih semua');
      var ctx = UI.fullBar({ title: '', sub: '', onBack: function () { exit(); }, backIcon: 'close', backLabel: 'Batal memilih', actions: [allBtn] }); if (!ctx.querySelector('.fullbar-title .s')) ctx.querySelector('.fullbar-title').appendChild(h('div.s'));
      ctx.classList.add('ctx');
      var ctxT = ctx.querySelector('.fullbar-title .t'), ctxS = ctx.querySelector('.fullbar-title .s'), ctxBack = ctx.querySelector('.btn-icon');
      ctxT.setAttribute('aria-live', 'polite');
      var btnPick = h('button.btn.btn-sm.btn-quiet', { type: 'button', title: 'Pilih beberapa kartu sekaligus', onclick: function () { enter('select'); } }, UI.iconEl('check', 'sm'), 'Pilih');
      var btnSort = h('button.btn.btn-sm.btn-quiet', { type: 'button', title: 'Ubah urutan kartu', onclick: function () { enter('order'); } }, UI.iconEl('sort', 'sm'), 'Urutkan');
      var listBtns = h('div.my-listbtns', btnPick, btnSort);
      var listBar = h('div.my-listbar', count, listBtns);
      var hint = h('p.field-hint.my-hint');
      var foot = CM.footer({ dup: doDup, move: doMove, del: doDel });

      var inner = h('div.full-inner.my-inner', memoryBanner(), panel, tools, daily, searchBar, chipsRow, listBar, hint, list, sentinel);
      var body = h('div.full-body', inner);
      L.el.appendChild(bar); L.el.appendChild(ctx); L.el.appendChild(body); L.el.appendChild(foot.el);

      /* --- aksi --- */
      function add() {
        var res = UD.addCard(id, form.values());
        if (!res.ok) { form.showError(res); return; }
        form.clear(); form.focus();
        last = res.card; drawStatus();
      }
      function drawStatus() {
        U.clear(status);
        if (!last) return;
        var c = last;
        status.appendChild(UI.iconEl('check', 'sm'));
        status.appendChild(h('span.my-status-text', 'Ditambahkan: ', h('b.jp', c.front), ' · ' + c.backSub));
        status.appendChild(h('button.btn-link', { type: 'button', onclick: function () { UD.removeCard(id, c._id); last = null; drawStatus(); form.focus(); } }, 'Urungkan'));
      }
      function studyNow() {
        if (!UD.cards(id).length) { UI.toast('Tambahkan kartu dulu.'); form.focus(); return; }
        var below = UI.layers(); FC.study.start({ type: 'deck', id: id }); below.forEach(function (x) { x.close(); });
      }
      function menu() {
        var sh = UI.sheet({ title: 'Menu deck', sub: info().title, focus: false, body: h('div.rows',
          menuRow('Ubah nama dan keterangan', 'Nama yang tampil di daftar deck', function () { sh.close(); MD.create({ deck: id }); }),
          menuRow('Bagikan deck', 'Paket lengkap dengan gambar (.akdeck), atau teks biasa', function () { sh.close(); MD.share(id); }),
          menuRow('Hapus deck', 'Kartu dan jadwal belajarnya ikut terhapus', function () { sh.close(); MD.remove(id, function () { L.close(); }); }, true)) });
      }

      /* --- mode: Pilih / Urutkan --- */
      var hasProgress = function (cid) { return ['f', 'r'].some(function (d) { return !!FC.store.getCard(cid + ':' + d); }); };
      var selIds = function () { return V.all.filter(function (c) { return V.sel.has(c._id); }).map(function (c) { return c._id; }); };      // urutan deck
      var keepPlace = function (fn) { var a = list.getBoundingClientRect().top; fn(); body.scrollTop += list.getBoundingClientRect().top - a; };      // daftar tetap di tempat walau panel di atasnya disembunyikan
      function enter(mode, seed) {
        if (V.mode !== 'view' || V.dead) return;
        var n = UD.cards(id).length;
        if (!n) return;
        if (mode === 'order' && n < 2) { UI.toast('Perlu minimal dua kartu untuk diurutkan.'); return; }
        keepPlace(function () {
          V.mode = mode; V.sel.clear(); if (seed) V.sel.add(seed);
          if (mode === 'order' && !CS.isEmpty(V.f)) { CS.resetFilters(V.f); V.f.q = ''; search.value = ''; if (flt) flt.close(); }   // urutan hanya diatur pada daftar lengkap
          L.el.classList.add('is-' + mode);
          modeL = CM.modeLayer(function () { modeL = null; leave(); });
          renderList(V.shown);
        });
        drawCtx(); drawFoot();
      }
      function exit() { if (modeL) modeL.close(); else leave(); }
      function leave() {            // dipanggil sekali oleh lapisan mode: tombol Selesai, tombol Kembali, atau Esc
        if (V.dead || V.mode === 'view') return;
        keepPlace(function () {
          V.mode = 'view'; V.sel.clear();
          L.el.classList.remove('is-select', 'is-order');
          foot.hideActions(); renderList(V.shown);
        });
      }
      function drawCtx() {
        if (V.mode === 'select') {
          var n = V.sel.size, vis = V.filtered.filter(function (c) { return V.sel.has(c._id); }).length, hidden = n - vis, all = !!V.filtered.length && vis === V.filtered.length;
          ctxT.textContent = n ? fmt(n) + ' kartu dipilih' : 'Pilih kartu';
          ctxS.textContent = !n ? 'Ketuk kartu untuk memilih' : hidden > 0 ? fmt(hidden) + ' di antaranya tersembunyi oleh pencarian' : 'dari ' + fmt(V.all.length) + ' kartu';
          allBtn.hidden = false; allBtn.textContent = all ? 'Lepas semua' : 'Pilih semua';
          ctxBack.setAttribute('aria-label', 'Batal memilih'); U.clear(ctxBack); ctxBack.appendChild(UI.iconEl('close'));
        } else if (V.mode === 'order') {
          ctxT.textContent = 'Atur urutan'; ctxS.textContent = fmt(V.all.length) + ' kartu';
          allBtn.hidden = true;
          ctxBack.setAttribute('aria-label', 'Selesai mengurutkan'); U.clear(ctxBack); ctxBack.appendChild(UI.iconEl('check'));
        }
      }
      function drawFoot() { if (V.mode === 'select') foot.showActions(V.sel.size, UD.moveTargets(id).length > 0 || UD.partsInfo(id).count > 0); }
      function setSel(cid, on) {
        if (on) V.sel.add(cid); else V.sel.delete(cid);
        var el = V.rows.get(cid); if (el) { el.classList.toggle('is-sel', on); el.setAttribute('aria-checked', on ? 'true' : 'false'); }
      }
      function toggleAll() {
        var all = !!V.filtered.length && V.filtered.every(function (c) { return V.sel.has(c._id); });
        V.filtered.forEach(function (c) { setSel(c._id, !all); });
        drawCtx(); drawFoot();
      }
      function toggle(cid) {
        if (Date.now() < V.noClick) return;            // ketukan susulan setelah tekan lama jangan langsung melepas pilihan awal
        setSel(cid, !V.sel.has(cid)); drawCtx(); drawFoot(); U.vibrate(6);
      }
      /** Tekan lama pada baris (mode biasa) masuk ke mode Pilih dengan kartu itu sudah terpilih. */
      function longPress(el, cid) {
        var t = 0, x0 = 0, y0 = 0, stop = function () { if (t) { clearTimeout(t); t = 0; } };
        el.addEventListener('pointerdown', function (e) {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          stop(); x0 = e.clientX; y0 = e.clientY;
          t = setTimeout(function () { t = 0; V.noClick = Date.now() + 500; U.vibrate(14); enter('select', cid); }, 480);
        });
        el.addEventListener('pointermove', function (e) { if (t && (Math.abs(e.clientX - x0) > 8 || Math.abs(e.clientY - y0) > 8)) stop(); });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { el.addEventListener(ev, stop); });
        el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      }

      /* --- aksi massal (bilah bawah) --- */
      var plural = function (n) { return fmt(n) + ' kartu'; };
      function doDup() {
        var ids = selIds(); if (!ids.length) return;
        var r = UD.duplicateCards(id, ids);
        if (!r.ok) { UI.toast(r.error, { ms: 5200 }); return; }
        var made = r.cards.map(function (c) { return c._id; });
        V.fresh = new Set(made); V.scrollTo = made[0]; V.need = UD.indexOf(id, made[0]) + 1;
        exit();
        foot.showUndo(plural(r.cards.length) + ' diduplikasi (kartu baru, tanpa jadwal belajar).', function () {
          UI.toast(r.undo() ? 'Salinan dibuang.' : 'Salinan sudah dipelajari, jadi tidak bisa dibatalkan. Hapus manual bila perlu.', { ms: 4200 });
        });
      }
      function doDel() {
        var ids = selIds(); if (!ids.length) return;
        var all = ids.length === V.all.length, studied = ids.filter(hasProgress).length, vis = V.filtered.filter(function (c) { return V.sel.has(c._id); }).length;
        var text = 'Kartu dihapus dari deck "' + info().title + '"' + (studied ? ', beserta jadwal belajar ' + plural(studied) + ' yang sudah dipelajari' : '') + ' dan bintangnya.' +
          (ids.length > vis ? ' Termasuk ' + plural(ids.length - vis) + ' yang sedang tersembunyi oleh pencarian.' : '') +
          ' Gambar yang dipakai kartu lain tidak ikut terhapus. Kamu bisa mengurungkannya lewat tombol Urungkan selama editor deck ini masih terbuka.';
        UI.confirm({ title: all ? 'Hapus semua ' + plural(ids.length) + ' di deck ini?' : 'Hapus ' + plural(ids.length) + '?', text: text, ok: 'Hapus ' + plural(ids.length), danger: true }).then(function (yes) {
          if (!yes || V.dead) return;
          var r = UD.removeCards(id, ids);
          if (!r.ok) { UI.toast(r.error || 'Kartu tidak bisa dihapus.'); return; }
          exit();
          foot.showUndo(plural(r.count) + ' dihapus.', function () { UI.toast(r.undo() ? plural(r.count) + ' dikembalikan.' : 'Kartu tidak bisa dikembalikan.', { ms: 3600 }); });
        });
      }
      function doMove() {
        var ids = selIds(); if (!ids.length) return;
        var targets = UD.moveTargets(id), pi = UD.partsInfo(id);
        if (!targets.length && !pi.count) { UI.toast('Belum ada deck lain. Buat deck baru dulu.'); return; }
        var inDeck = pi.list.map(function (p) { return { id: '@p' + p.n, title: 'Part ' + p.rank, sub: 'bagian di deck ini', count: p.count, room: LIM.cards }; });
        CM.pickDeck({ title: 'Pindahkan ' + plural(ids.length) + ' ke…', sub: 'Jadwal belajar, bintang, dan gambar ikut pindah.', targets: inDeck.concat(targets), need: ids.length }).then(function (to) {
          if (!to || V.dead) return;
          if (to.charAt(0) === '@') {                                                    // ke part lain di deck yang sama
            var pn = +to.slice(2), rp = UD.moveToPart(id, ids, pn), rank = (pi.list.filter(function (p) { return p.n === pn; })[0] || {}).rank;
            if (!rp.ok) { UI.toast(rp.error || 'Kartu tidak bisa dipindahkan.', { ms: 5200 }); return; }
            exit();
            foot.showUndo(plural(rp.count) + ' dipindah ke Part ' + rank + '.', function () { UI.toast(rp.undo() ? plural(rp.count) + ' dikembalikan.' : 'Tidak bisa dikembalikan.', { ms: 3600 }); });
            return;
          }
          var r = UD.moveCards(id, ids, to);
          if (!r.ok) { UI.toast(r.error || 'Kartu tidak bisa dipindahkan.', { ms: 5200 }); return; }
          var name = (UD.get(to) || {}).title || 'deck lain';
          exit();
          foot.showUndo(plural(r.count) + ' dipindah ke "' + name + '".', function () { UI.toast(r.undo() ? plural(r.count) + ' dikembalikan.' : 'Tidak bisa dikembalikan.', { ms: 3600 }); });
        });
      }
      /** Dipakai lembar ubah kartu (satu kartu dihapus dari sana): Urungkan ikut menetap di bilah bawah. */
      function onDeleted(r) { foot.showUndo('1 kartu dihapus.', function () { UI.toast(r.undo() ? 'Kartu dikembalikan.' : 'Kartu tidak bisa dikembalikan.', { ms: 3600 }); }); }

      /* --- urutan --- */
      function step(c, idx, delta, act) {
        var r = UD.reorderCard(id, c._id, idx + delta);
        if (!r.ok) { UI.toast(r.error); return; }
        V.focus = { id: c._id, act: act };
      }
      function jump(c, idx) {
        CM.askPosition({ from: idx + 1, total: V.all.length }).then(function (n) {
          if (!n || V.dead) return;
          var r = UD.reorderCard(id, c._id, n - 1);
          if (!r.ok) { UI.toast(r.error); return; }
          if (!r.moved) { UI.toast('Kartu itu sudah di nomor ' + n + '.'); return; }
          V.need = n; V.fresh = new Set([c._id]); V.scrollTo = c._id;
        });
      }

      /* --- daftar kartu --- */
      function thumbCol(c) { return h('div.citem-end', thumb(c), UI.iconEl('pencil', 'sm')); }
      function row(it) {
        var c = it.c, idx = it.n, jp = FC.face.japanese(c), cid = c._id, mode = V.mode;      // idx = nomor kartu di deck (bukan di hasil cari)
        var hits = V.hasQ ? CS.explain(it, V.f) : [];                      // kolom tersembunyi (contoh, catatan, tag…) tempat kata ketemu
        var label = c.front + (c.backSub ? ', ' + c.backSub : '') + (c.imgF || c.imgB ? ', bergambar' : '');
        var main = h('div.citem-main',
          h('div.citem-front.jp' + (jp.ruby ? '.has-ruby' : ''), { html: jp.html }),
          c.back && c.back !== c.front ? h('div.citem-read.jp', c.back) : null,
          c.backSub ? h('div.citem-mean', c.backSub) : null,
          hits.map(function (x) { return h('div.citem-hit', h('span.citem-hit-k', x.label + ': '), x.pre, x.hit ? h('mark.flt-hit', x.hit) : null, x.post); }));
        var el;
        if (mode === 'select') {
          var on = V.sel.has(cid);
          el = h('div.citem.my-row.is-selectable' + (on ? '.is-sel' : ''), { role: 'checkbox', tabindex: '0', 'aria-checked': on ? 'true' : 'false', 'aria-label': label, 'data-id': cid,
              onclick: function () { toggle(cid); }, onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(cid); } } },
            h('span.my-check', { 'aria-hidden': 'true' }, UI.iconEl('check', 'sm')), main, h('div.citem-end', thumb(c)));
        } else if (mode === 'order') {
          var total = V.all.length, flag = idx + 1;
          el = h('div.citem.my-row.is-order', { 'data-id': cid },
            h('span.my-grip', { 'aria-hidden': 'true', title: 'Seret untuk memindahkan' }, UI.iconEl('grip')),
            h('button.my-pos', { type: 'button', 'aria-label': 'Nomor ' + flag + ' dari ' + total + '. Ketuk untuk pindah ke nomor lain: ' + label, onclick: function () { jump(c, idx); } }, String(flag)),
            main,
            h('div.my-mv-col',
              h('button.btn.btn-icon.my-mv', { type: 'button', 'data-act': 'up', 'aria-label': 'Naikkan: ' + label, disabled: idx === 0, onclick: function () { step(c, idx, -1, 'up'); } }, UI.iconEl('up', 'sm')),
              h('button.btn.btn-icon.my-mv', { type: 'button', 'data-act': 'down', 'aria-label': 'Turunkan: ' + label, disabled: idx >= total - 1, onclick: function () { step(c, idx, 1, 'down'); } }, UI.iconEl('down', 'sm'))));
        } else {
          var open = function () { if (Date.now() < V.noClick) return; MD.editCard(id, cid, { allowDelete: true, onDeleted: onDeleted }); };
          el = h('div.citem.my-row', { role: 'button', tabindex: '0', 'data-id': cid, 'aria-label': 'Ubah kartu: ' + label, onclick: open,
              onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } } },
            h('span.citem-no.num', { 'aria-hidden': 'true' }, String(idx + 1)), main, thumbCol(c));
          longPress(el, cid);
        }
        if (V.fresh.has(cid)) el.classList.add('is-new');
        V.rows.set(cid, el);
        return el;
      }
      function more(upto) {
        var end = Math.min(V.items.length, upto || V.shown + PAGE), frag = document.createDocumentFragment();
        for (var i = V.shown; i < end; i++) frag.appendChild(row(V.items[i]));
        list.appendChild(frag); V.shown = end; sentinel.hidden = V.shown >= V.items.length;
      }

      /* --- pencarian & filter (logika di FC.cardSearch; di sini hanya tampilan) --- */
      var typeName = function (t) { return t === CS.NO_TYPE ? 'Jenis kata kosong' : (TYPE_LABEL[t] || t); };
      var tagName = function (k) { var e = V.idx && V.idx.tags.get(k); return e ? e.label : k; };
      var scopeNames = function (f) { return CS.SCOPES.filter(function (x) { return f.scopes.indexOf(x.id) >= 0; }).map(function (x) { return x.label; }).join(', '); };
      function toSearch() {                                         // setelah mengubah pencarian/filter: pastikan kolom cari dan hasilnya kelihatan
        var d = searchBar.getBoundingClientRect().top - body.getBoundingClientRect().top;
        if (Math.abs(d) > 1) body.scrollTop += d;                  // kolom cari menempel di atas, hasilnya langsung tepat di bawahnya
      }
      function apply(jump) { renderList(); if (flt) flt.draw(); if (jump) toSearch(); }
      function resetFilters() { CS.resetFilters(V.f); apply(true); }
      function clearQuery() { search.value = ''; V.f.q = ''; apply(true); }
      function drawActive() {
        var f = V.f, n = CS.activeCount(f);
        filterBadge.hidden = !n; filterBadge.textContent = String(n);
        filterBtn.classList.toggle('on', n > 0);
        filterBtn.setAttribute('aria-label', n ? 'Filter, ' + n + ' kelompok aktif' : 'Filter');
        U.clear(chipsRow); chipsRow.hidden = !n;
        if (!n) return;
        var chip = function (text, what, off) {
          return h('span.flt-chip', h('span.flt-chip-t', text), h('button.tag-x', { type: 'button', 'aria-label': 'Hapus filter ' + what, onclick: function () { off(); apply(true); } }, '×'));
        };
        if (f.scopes.length) chipsRow.appendChild(chip('Cari di: ' + scopeNames(f), 'kolom pencarian', function () { f.scopes = []; }));
        f.types.forEach(function (t) { chipsRow.appendChild(chip(typeName(t), typeName(t), function () { f.types = f.types.filter(function (x) { return x !== t; }); })); });
        f.tags.forEach(function (k) { chipsRow.appendChild(chip('#' + tagName(k), 'tag ' + tagName(k), function () { f.tags = f.tags.filter(function (x) { return x !== k; }); })); });
        if (f.tags.length > 1 && f.tagMode === 'all') chipsRow.appendChild(h('span.flt-note', 'harus punya semua tag'));
        f.status.forEach(function (st) {
          var nm = CS.STATUS.filter(function (x) { return x.id === st; })[0].label;
          chipsRow.appendChild(chip('Status: ' + nm, 'status ' + nm, function () { f.status = f.status.filter(function (x) { return x !== st; }); }));
        });
        chipsRow.appendChild(h('button.btn-link.flt-reset', { type: 'button', onclick: resetFilters }, 'Reset filter'));
      }
      function noResult() {
        var f = V.f, q = f.q.trim(), nf = CS.activeCount(f);
        var msg = V.hasQ ? 'Tidak ada kartu untuk \u201c' + q + '\u201d' + (nf ? ' dengan filter yang dipilih.' : '.') : 'Tidak ada kartu yang cocok dengan filter yang dipilih.';
        return h('div.empty.my-noresult', h('h3', 'Tidak ada kartu yang cocok'), h('p', msg), h('p.small', 'Coba kata lain, periksa ejaan, atau kurangi filter.'),
          h('div.my-noresult-actions',
            nf ? h('button.btn.btn-sm', { type: 'button', onclick: resetFilters }, 'Reset filter') : null,
            V.hasQ ? h('button.btn.btn-sm', { type: 'button', onclick: clearQuery }, 'Hapus pencarian') : null));
      }
      function drawHints(n) {
        listBar.hidden = !n; hint.hidden = !n;
        listBtns.hidden = V.mode !== 'view'; btnSort.hidden = n < 2;
        hint.textContent = V.mode === 'select' ? 'Ketuk kartu untuk memilih atau melepas pilihan.'
          : V.mode === 'order' ? 'Seret gagang ⠿ atau pakai tombol ▲ ▼. Ketuk nomor untuk pindah ke nomor tertentu.'
          : 'Ketuk kartu untuk mengubah. Tekan lama untuk memilih beberapa kartu.';
      }
      function renderList(keep) {
        var cards = UD.cards(id), top = body.scrollTop, f = V.f;
        if (V.dirty || !V.idx) { V.idx = CS.index(cards); V.dirty = false; CS.prune(f, V.idx); }          // indeks dibangun ulang HANYA saat isi deck berubah, bukan setiap ketikan
        V.hasQ = CS.hasQuery(f);
        V.items = CS.run(V.idx, f, f.status.length ? CS.statusFn() : null);
        V.all = cards; V.filtered = V.items.map(function (it) { return it.c; });                           // yang tampil (untuk pilih semua, dsb.)
        var alive = new Set(cards.map(function (c) { return c._id; }));
        V.sel.forEach(function (x) { if (!alive.has(x)) V.sel.delete(x); });                 // kartu yang hilang (dihapus/dipindah dari tempat lain) tidak tetap "terpilih"
        U.clear(list); V.rows.clear(); V.shown = 0; more(Math.max(PAGE, keep || 0, V.need || 0));
        drawActive();
        var total = cards.length, filtered = !CS.isEmpty(f);
        count.textContent = !total ? '' : !filtered ? fmt(total) + ' kartu' : fmt(V.items.length) + ' dari ' + fmt(total) + ' kartu cocok';
        filterBtn.disabled = !total || V.mode === 'order'; search.disabled = V.mode === 'order';           // mengurutkan hanya masuk akal pada daftar lengkap
        list.classList.toggle('found', filtered);                        // ruang di bawah hasil yang sedikit, supaya kolom cari bisa digulir ke atas layar
        drawHints(total);
        if (!total) list.appendChild(h('div.empty', h('h3', 'Belum ada kartu'), h('p', 'Isi formulir di atas untuk menambah kartu pertama, atau tempel banyak kartu sekaligus.')));
        else if (!V.items.length) list.appendChild(noResult());
        body.scrollTop = top;
        if (V.mode !== 'view') { if (!cards.length || (V.mode === 'order' && cards.length < 2)) exit(); else { drawCtx(); drawFoot(); } }
        settle();
      }
      /** Sesudah daftar digambar: fokus kembali ke tombol yang baru dipakai, gulung ke kartu yang baru dipindah/disalin, dan sorot sebentar. */
      function settle() {
        if (V.focus) {
          var fr = V.rows.get(V.focus.id), fb = fr && (fr.querySelector('[data-act="' + V.focus.act + '"]:not([disabled])') || fr.querySelector('.my-mv:not([disabled])'));
          if (fb) { fb.focus({ preventScroll: true }); try { fb.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
          V.focus = null;
        }
        if (V.scrollTo) {
          var tr = V.rows.get(V.scrollTo); if (tr) { try { tr.scrollIntoView({ block: 'center' }); } catch (e) {} }
          V.scrollTo = null; V.need = 0;
        }
        if (V.fresh.size) { clearTimeout(freshTimer); freshTimer = setTimeout(function () { V.fresh.clear(); V.rows.forEach(function (el) { el.classList.remove('is-new'); }); }, 2600); }
      }

      /* --- lembar "Filter kartu" --- */
      function openFilter() {
        if (flt || !V.idx) return;
        var f = V.f, showAllTags = false, sh = null, lastFocus = null;
        var bodyEl = h('div.flt-body'), foot = h('div.flt-foot'), wrap = h('div.flt', bodyEl, foot);
        var tog = function (arr, v) { var i = arr.indexOf(v); if (i < 0) arr.push(v); else arr.splice(i, 1); };
        function opt(key, label, on, count, fn) {
          return h('button.chip.flt-opt', { type: 'button', 'data-k': key, 'aria-pressed': on ? 'true' : 'false', onclick: function () { lastFocus = key; fn(); apply(true); } }, label, count != null ? h('span.flt-n', fmt(count)) : null);
        }
        function sec(title, hint, kids) {
          return h('section.flt-sec', h('h3.flt-h', title), hint ? h('p.flt-hint', hint) : null, kids ? h('div.flt-opts', kids) : null);
        }
        function draw() {
          var idx = V.idx, keepTop = bodyEl.scrollTop, kids = [];
          U.clear(bodyEl); U.clear(foot);
          // 1. kolom yang dicari
          kids.push(sec('Cari di', 'Tanpa pilihan, semua kolom dicari. Kata yang dipisah spasi harus ketemu semuanya. Ketik #n5 untuk mencari tag, atau pakai tanda kutip untuk frasa.',
            [opt('scope:all', __t('Semua'), !f.scopes.length, null, function () { f.scopes = []; })].concat(CS.SCOPES.map(function (x) {
              return opt('scope:' + x.id, x.label, f.scopes.indexOf(x.id) >= 0, null, function () { tog(f.scopes, x.id); });
            }))));
          // 2. jenis kata
          var types = UD.TYPES.filter(function (t) { return idx.types.has(t); });
          if (!types.length) kids.push(sec('Jenis kata', 'Belum ada kartu dengan jenis kata di deck ini. Isi \u201cJenis kata\u201d saat menambah atau mengubah kartu.'));
          else kids.push(sec('Jenis kata', null, types.map(function (t) {
            return opt('type:' + t, TYPE_LABEL[t] || t, f.types.indexOf(t) >= 0, idx.types.get(t), function () { tog(f.types, t); });
          }).concat(idx.noType ? [opt('type:' + CS.NO_TYPE, 'Tidak diisi', f.types.indexOf(CS.NO_TYPE) >= 0, idx.noType, function () { tog(f.types, CS.NO_TYPE); })] : [])));
          // 3. tag (kategori buatan sendiri)
          var tl = Array.from(idx.tags.entries()).sort(function (a, b) { return b[1].n - a[1].n || a[1].label.localeCompare(b[1].label); });
          if (!tl.length) kids.push(sec('Tag', 'Belum ada tag di deck ini. Tambahkan tag di \u201cInformasi tambahan\u201d pada formulir kartu.'));
          else {
            var shown = showAllTags ? tl : tl.filter(function (e, i) { return i < TAG_MAX || f.tags.indexOf(e[0]) >= 0; });
            var tagKids = shown.map(function (e) { return opt('tag:' + e[0], '#' + e[1].label, f.tags.indexOf(e[0]) >= 0, e[1].n, function () { tog(f.tags, e[0]); }); });
            if (tl.length > TAG_MAX) tagKids.push(h('button.btn-link.flt-more', { type: 'button', onclick: function () { showAllTags = !showAllTags; draw(); } }, showAllTags ? 'Tampilkan lebih sedikit' : 'Tampilkan semua tag (' + fmt(tl.length) + ')'));
            var tsec = sec('Tag (kategori)', null, tagKids);
            if (f.tags.length > 1) {
              var mode = function (v, label) { return h('button', { type: 'button', role: 'tab', 'aria-selected': f.tagMode === v ? 'true' : 'false', onclick: function () { f.tagMode = v; apply(true); } }, label); };
              tsec.insertBefore(h('div.seg.seg-sm.flt-seg', { role: 'tablist', 'aria-label': 'Cara menggabungkan tag' }, mode('any', 'Salah satu tag'), mode('all', 'Semua tag')), tsec.querySelector('.flt-opts'));
            }
            kids.push(tsec);
          }
          // 4. tingkat belajar
          var sc = CS.statusCounts(idx, CS.statusFn());
          kids.push(sec('Status belajar', 'Menurut jadwal belajar untuk arah kartu yang sedang dipakai. Hanya dibaca; jadwal tidak berubah.', CS.STATUS.map(function (x) {
            return opt('status:' + x.id, x.label, f.status.indexOf(x.id) >= 0, sc[x.id], function () { tog(f.status, x.id); });
          })));
          kids.forEach(function (k) { bodyEl.appendChild(k); });
          bodyEl.scrollTop = keepTop;
          var n = V.items.length;
          foot.appendChild(h('button.btn.btn-quiet', { type: 'button', disabled: !CS.activeCount(f), onclick: resetFilters }, 'Reset filter'));
          foot.appendChild(h('button.btn.btn-primary', { type: 'button', onclick: function () { sh.close(); } }, n ? 'Tampilkan ' + fmt(n) + ' kartu' : 'Tidak ada kartu cocok'));
          if (lastFocus) { var el = bodyEl.querySelector('[data-k="' + lastFocus + '"]'); if (el) el.focus({ preventScroll: true }); }
        }
        flt = { draw: draw, close: function () { if (sh) sh.close(); } };
        sh = UI.sheet({ title: 'Filter kartu', sub: info().title, body: wrap, focus: false }, function () { flt = null; });
        draw();
      }

      function refresh() {
        if (!UD.has(id)) return;
        var t = bar.querySelector('.fullbar-title .t'), s = bar.querySelector('.fullbar-title .s');
        if (t) t.textContent = info().title; if (s) s.textContent = barSub();
        if (last && UD.cards(id).indexOf(last) < 0) { last = null; drawStatus(); }
        V.dirty = true;                                                  // isi deck berubah: indeks pencarian dibangun ulang sekali
        renderList(V.shown);
        if (flt) flt.draw();
      }

      search.addEventListener('input', U.debounce(function () { V.f.q = search.value; renderList(); if (!CS.isEmpty(V.f)) toSearch(); }, 120));
      if ('IntersectionObserver' in root) {
        io = new IntersectionObserver(function (es) { if (es[0].isIntersecting && V.shown < V.items.length) more(); }, { root: body, rootMargin: '500px 0px' });
        io.observe(sentinel);
      }
      sorter = CM.sortable({ list: list, scroller: body, rowSel: '.my-row', gripSel: '.my-grip', onDrop: function (rowEl, to) {
        var r = UD.reorderCard(id, rowEl.getAttribute('data-id'), to);
        if (!r.ok) { UI.toast(r.error); refresh(); }
      } });
      var offChange = UD.onChange(function (ev) {
        if (!L.el.isConnected) return;
        if (ev.type === 'remove' && ev.id === id) { L.close(); return; }
        if (ev.type !== 'load' && ev.id !== id) return;
        if (!rafId) rafId = requestAnimationFrame(function () { rafId = 0; refresh(); });          // rapatkan banyak perubahan beruntun jadi satu gambar ulang
      });
      var offFuri = FC.bus.on('furigana', function () { if (!L.el.isConnected) return offFuri(); renderList(V.shown); });
      cleanup = function () {
        V.dead = true; offChange(); offFuri(); if (flt) flt.close(); form.discard(); if (io) io.disconnect(); if (rafId) cancelAnimationFrame(rafId); clearTimeout(freshTimer);
        if (sorter) sorter.destroy();
        if (modeL) { var m = modeL; modeL = null; m.close(); }
      };

      renderList();
      if (o.fresh) setTimeout(function () { form.focus(); }, 160);
    }, function () { if (cleanup) cleanup(); });
  };

  /* =====================================================================
     Ubah / hapus satu kartu
     ===================================================================== */
  MD.editCard = function (deckId, cardId, o) {
    o = o || {};
    var card = UD.cards(deckId).filter(function (c) { return c._id === cardId; })[0], dk = UD.get(deckId);
    if (!card || !dk) { UI.toast('Kartu tidak ditemukan.'); return null; }
    var layer, form = cardForm({ onSubmit: save, saveLabel: 'Simpan' });
    form.set(card);
    var studied = ['f', 'r'].some(function (d) { return !!FC.store.getCard(cardId + ':' + d); });
    function save() {
      var res = UD.updateCard(deckId, cardId, form.values());
      if (!res.ok) { form.showError(res); return; }
      form.saved(); layer.close(); UI.toast('Perubahan disimpan');
      if (o.onSaved) o.onSaved(res.card);
    }
    function del() {
      var go = function () {
        var r = UD.removeCard(deckId, cardId);
        if (!r.ok) return;
        layer.close();
        if (o.onDeleted) o.onDeleted(r);                       // editor deck: Urungkan menetap di bilah bawah
        else UI.toast('Kartu dihapus', { ms: 7000, action: { label: 'Urungkan', onclick: function () { r.undo(); } } });
      };
      if (!studied) return go();                               // belum punya jadwal belajar: Urungkan sudah cukup; yang sudah punya, tanya dulu karena jadwalnya ikut terhapus
      UI.confirm({ title: 'Hapus kartu ini?', text: 'Kartu ini sudah punya jadwal belajar. Jadwal dan bintangnya ikut terhapus. Kamu masih bisa mengurungkannya sesudahnya.', ok: 'Hapus kartu', danger: true }).then(function (yes) { if (yes) go(); });
    }
    var actions = h('div.sheet-actions',
      h('button.btn.btn-primary.btn-block', { type: 'submit' }, 'Simpan'),
      studied ? h('p.hint.center', 'Kartu ini sudah punya jadwal belajar. Mengubah tulisannya tidak mengulang jadwal.') : null,
      o.allowDelete ? h('button.btn.btn-quiet.btn-danger-quiet.btn-block', { type: 'button', onclick: del }, UI.iconEl('trash', 'sm'), 'Hapus kartu') : null);
    form.el.appendChild(actions);
    layer = UI.sheet({ title: __t('Ubah kartu'), sub: dk.title, body: form.el, focus: false }, function () { form.discard(); });
    return layer;
  };

  /* =====================================================================
     Bagi jadi part: bagian di dalam satu deck (tampil di lembar deck sebagai daftar "Bagian")
     ===================================================================== */
  MD.openParts = function (id, onDone) {
    var deck = UD.get(id); if (!deck) return null;
    if (deck.count < 2) { UI.toast('Deck perlu minimal 2 kartu untuk dibagi jadi part.', { ms: 4200 }); return null; }
    var cur = UD.partsInfo(id), maxN = Math.min(PARTS_MAX, deck.count), n = U.clamp(cur.count || 3, 2, maxN), sid = 'myp' + (++seq), sh = null;
    var inp = h('input.input.step-input.num', { id: sid + '-n', type: 'number', inputmode: 'numeric', min: '1', max: String(maxN), step: '1', value: String(n), 'aria-describedby': sid + '-h' });
    var hint = h('div.field-hint', { id: sid + '-h', 'aria-live': 'polite' });
    var go = h('button.btn.btn-primary.btn-block', { type: 'button', onclick: apply }, '');
    inp.addEventListener('change', function () { set(inp.value); });
    var stepRow = h('div.field', h('label', { for: sid + '-n' }, 'Jumlah part'),
      h('div.stepper', h('button.btn.btn-icon.step-btn', { type: 'button', 'aria-label': 'Kurangi jumlah part', onclick: function () { set(n - 1); } }, '−'), inp,
        h('button.btn.btn-icon.step-btn', { type: 'button', 'aria-label': 'Tambah jumlah part', onclick: function () { set(n + 1); } }, '+')), hint);
    var body = h('div.my-form',
      h('p.my-lead', 'Kartu dibagi rata sesuai urutannya jadi beberapa part di dalam deck ini, seperti Bab pada deck bawaan. Deck tetap satu dan jadwal belajar tidak berubah.'),
      cur.count ? h('p.pv-note', 'Sekarang: ' + partsNote(cur.list.map(function (p) { return p.count; })) + '. Membagi ulang mengatur isi tiap part dari awal menurut urutan kartu.') : null,
      stepRow, h('div.sheet-actions', go),
      h('p.pv-note', 'Kartu baru masuk ke part terakhir. Untuk memindahkan kartu antar part: Edit deck, Pilih, lalu Pindah.'));
    function set(v) { v = Math.round(+v); if (isNaN(v)) v = n; n = U.clamp(v, 1, maxN); inp.value = String(n); draw(); }
    function draw() {
      var sizes = n > 1 ? UD.partSizes(deck.count, n) : [];
      hint.textContent = n > 1 ? partsNote(sizes) : (cur.count ? 'Semua part disatukan lagi: deck ini jadi satu daftar kartu biasa.' : 'Satu deck tanpa part, seperti biasa.');
      go.textContent = n > 1 ? (cur.count ? 'Bagi ulang jadi ' + n + ' part' : 'Bagi jadi ' + n + ' part') : 'Satukan lagi tanpa part';
      go.disabled = n === 1 && !cur.count;
    }
    function apply() {
      var r = UD.splitDeck(id, n);
      if (!r.ok) { UI.toast(r.error || 'Part belum bisa dibuat.', { ms: 5200 }); return; }
      sh.close();
      UI.toast(r.parts > 1 ? 'Deck dibagi jadi ' + r.parts + ' part' : 'Part disatukan lagi jadi satu deck', { ms: 7000, action: { label: 'Urungkan', onclick: function () {
        var ok = r.undo(); UI.toast(ok ? 'Dikembalikan.' : 'Tidak bisa dikembalikan.', { ms: 3200 }); if (onDone) onDone();
      } } });
      if (onDone) onDone();
    }
    sh = UI.sheet({ title: cur.count ? 'Atur part' : 'Bagi jadi part', sub: deck.title, body: body, focus: false });
    draw();
    return sh;
  };

  /* =====================================================================
     Tempel banyak kartu / impor dari teks atau berkas
     ===================================================================== */
  var DELIM = { tab: 'Tab (dari Excel atau Google Sheets)', pipe: 'garis tegak |', ',': 'koma (CSV)', ';': 'titik koma (CSV)' };
  var PARTS_MAX = LIM.parts || 20;                                       // "Bagi jadi part": jumlah part maksimal dalam satu deck
  /** "Part 1–3: 31 kartu · Part 4–10: 30 kartu" dari ukuran tiap part (ukuran yang sama dan berurutan digabung). */
  function partsNote(sizes) {
    var out = [], i = 0;
    while (i < sizes.length) {
      var j = i; while (j + 1 < sizes.length && sizes[j + 1] === sizes[i]) j++;
      out.push((i === j ? 'Part ' + (i + 1) : 'Part ' + (i + 1) + '–' + (j + 1)) + ': ' + fmt(sizes[i]) + ' kartu');
      i = j + 1;
    }
    return out.join(' · ');
  }
  MD.openBulk = function (o) {
    o = o || {};
    var deck = o.deck ? UD.get(o.deck) : null;
    if (o.deck && !deck) return null;
    return UI.layer('full', function (L) {
      var parsed = null, nameTouched = false, partsN = 1, partIn = null, partHint = null;
      var id = 'myb' + (++seq);
      var ta = h('textarea.textarea.jp', { rows: '9', placeholder: SAMPLE, 'aria-label': 'Daftar kartu untuk ditempel', 'aria-describedby': id + '-help', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off' });
      var pv = h('div.my-pv', { 'aria-live': 'polite' });
      var go = h('button.btn.btn-primary.btn-block', { type: 'button', disabled: true, onclick: submit }, '');
      var nameF = null, subF = null, nameBox = null;
      var canSplit = !deck || deck.count === 0, partRow = null;      // bagi jadi part: deck baru, atau deck yang masih kosong (kartunya dibagi jadi part di dalam deck itu)
      if (canSplit) {
        partIn = h('input.input.step-input.num', { id: id + '-parts', type: 'number', inputmode: 'numeric', min: '1', max: String(PARTS_MAX), step: '1', value: '1', 'aria-describedby': id + '-parts-h' });
        partHint = h('div.field-hint', { id: id + '-parts-h' }, 'Satu deck, seperti biasa. Naikkan untuk membagi kartu ke beberapa part.');
        partIn.addEventListener('change', function () { setParts(partIn.value); });
        partRow = h('div.field', h('label', { for: id + '-parts' }, 'Bagi jadi part'),
          h('div.stepper', h('button.btn.btn-icon.step-btn', { type: 'button', 'aria-label': 'Kurangi jumlah part', onclick: function () { setParts(partsN - 1); } }, '−'), partIn,
            h('button.btn.btn-icon.step-btn', { type: 'button', 'aria-label': 'Tambah jumlah part', onclick: function () { setParts(partsN + 1); } }, '+')),
          partHint);
      }
      if (!deck) {
        nameF = field('Nama deck', textInput({ lang: 'id', placeholder: 'mis. Kosakata kantor', max: LIM.title, enter: 'next', spell: true }));
        subF = field('Keterangan (opsional)', textInput({ lang: 'id', placeholder: 'mis. Bab 5', max: LIM.sub, enter: 'done', spell: true }));
        [nameF, subF].forEach(function (f) { f.input.addEventListener('input', function () { nameTouched = true; }); });
        nameBox = h('div.my-namebox', nameF.el, subF.el, partRow);
      }
      var sample = h('details.my-more.my-sample', h('summary', 'Lihat contoh format'),
        h('pre.my-pre.jp', SAMPLE),
        h('ul.my-notes',
          h('li', 'Cara baca boleh dikosongkan. Kalau hanya dua bagian, dibaca tulisan Jepang | arti.'),
          h('li', 'Baris yang diawali # diabaikan. Tabel Markdown dan CSV juga bisa dibaca.')),
        h('button.btn.btn-sm', { type: 'button', onclick: function () { ta.value = SAMPLE; analyze(); ta.focus(); } }, 'Pakai contoh ini'));
      var fileBtn = h('button.btn.btn-sm', { type: 'button', onclick: pickFile }, UI.iconEl('upload', 'sm'), 'Pilih berkas .txt atau .csv');

      var inner = h('div.full-inner.my-inner', nameBox, deck ? partRow : null,
        h('p.my-lead', { id: id + '-help' }, 'Tulis atau tempel satu kartu per baris, dipisah tanda |  →  tulisan Jepang | cara baca | arti. Dari Excel atau Google Sheets? Blok sel-selnya, salin, lalu tempel di sini.'),
        sample, h('div.field', h('label', { for: id + '-ta' }, __t('Daftar kartu')), ta), h('div.my-bulk-tools', fileBtn), pv);
      ta.id = id + '-ta';
      var bar = UI.fullBar({ title: deck ? 'Tempel banyak kartu' : 'Impor deck dari teks', sub: deck ? deck.title : 'Deck baru', onBack: function () { L.close(); } });
      var body = h('div.full-body', inner), foot = h('div.my-foot', h('div.my-foot-inner', go));
      L.el.classList.add('my-bulk'); L.el.appendChild(bar); L.el.appendChild(body); L.el.appendChild(foot);

      function setGo(n, p) {
        var where = p > 1 ? ' dalam ' + p + ' part' : '';
        go.disabled = n < 1;
        go.textContent = n < 1 ? (deck ? 'Tambahkan kartu' : 'Buat deck') : (deck ? 'Tambahkan ' + fmt(n) + ' kartu' : 'Buat deck dengan ' + fmt(n) + ' kartu') + where;
      }
      function setParts(v) {
        v = Math.round(+v); if (isNaN(v)) v = partsN;
        partsN = U.clamp(v, 1, PARTS_MAX);
        partIn.value = String(partsN);
        partHint.textContent = partsN > 1 ? 'Kartu dibagi rata sesuai urutannya jadi part di dalam satu deck, seperti Bab pada deck bawaan.' : 'Satu deck, seperti biasa. Naikkan untuk membagi kartu ke beberapa part.';
        analyze();
      }
      function analyze() {
        var text = ta.value;
        U.clear(pv); parsed = null;
        if (!text.trim()) { setGo(0); return; }
        var r = UD.parseText(text), cn = UD.countNew(deck ? deck.id : null, r.cards);
        var plan = canSplit && partsN > 1 && cn.fresh ? UD.partPlan(r.cards, partsN) : null;      // bagi jadi part (deck baru atau deck kosong, dan ada kartu yang sah)
        var total = plan ? plan.cards.length : cn.fresh, room = LIM.decks - UD.totals().decks;
        var tooMany = !!plan && !deck && room < 1, tooBig = !!plan && plan.cards.length > LIM.cards;
        parsed = r;
        if (!deck && !nameTouched) { if (r.title) nameF.input.value = r.title; if (r.sub) subF.input.value = r.sub; }
        setGo((tooMany || tooBig) ? 0 : total, plan ? plan.parts : 1);
        var lines = text.replace(/\r\n?/g, '\n').split('\n');
        if (!r.cards.length) {
          pv.appendChild(h('div.banner', UI.iconEl('info', 'sm'), h('span', 'Belum ada baris yang bisa dibaca. Tiap baris perlu minimal dua bagian yang dipisah tanda |, misalnya: 犬 | いぬ | anjing')));
        } else {
          pv.appendChild(h('div.pv-head', h('b.num', fmt(total)), ' kartu ' + (plan ? 'dibagi jadi ' + plan.parts + ' part' : 'siap ' + (deck ? 'ditambahkan' : 'dibuat')) + (r.delimiter && DELIM[r.delimiter] ? ' · pemisah: ' + DELIM[r.delimiter] : '')));
          var notes = [];
          if (plan && plan.parts < partsN) notes.push('Kartunya hanya ' + fmt(total) + ', jadi dibuat ' + plan.parts + ' part');
          if (plan) notes.push(partsNote(plan.sizes));
          if (cn.dup) notes.push(fmt(cn.dup) + (plan ? ' kembar' : ' sudah ada di deck ini') + ', dilewati');
          if (cn.over && !plan) notes.push(fmt(cn.over) + ' melebihi batas ' + fmt(LIM.cards) + ' kartu per deck, dilewati');
          if (tooMany) pv.appendChild(h('div.banner.err', UI.iconEl('info', 'sm'), h('span', 'Jumlah deck sudah penuh (maksimal ' + fmt(LIM.decks) + '). Hapus deck yang tidak dipakai dulu.')));
          if (tooBig) pv.appendChild(h('div.banner.err', UI.iconEl('info', 'sm'), h('span', 'Satu deck maksimal ' + fmt(LIM.cards) + ' kartu.')));
          if (r.truncated && !cn.over) notes.push('teks terlalu panjang, hanya sebagian yang dibaca');
          if (notes.length) pv.appendChild(h('p.pv-note', notes.join('. ') + '.'));
          var show = cn.cards.slice(0, 6);                                    // hanya kartu yang benar-benar akan masuk (yang kembar tidak ditampilkan)
          if (show.length) pv.appendChild(h('div.pv-table', { role: 'table', 'aria-label': 'Contoh kartu yang akan ditambahkan' },
            show.map(function (c) { return h('div.pv-row', { role: 'row' }, h('span.jp', { role: 'cell' }, c.front), h('span.jp', { role: 'cell' }, c.back || ''), h('span', { role: 'cell' }, c.backSub)); })));
          if (total > show.length) pv.appendChild(h('p.pv-more', '…dan ' + fmt(total - show.length) + ' kartu lainnya'));
        }
        var bad = r.skipped.filter(function (s) { return !/^sama persis|^melebihi batas/.test(s.reason); }), same = r.skipped.length - bad.length;
        if (same) pv.appendChild(h('p.pv-note', fmt(same) + ' baris kembar atau melebihi batas dilewati.'));
        if (bad.length) {
          pv.appendChild(h('div.pv-skip', h('div.pv-skip-title', fmt(bad.length) + ' baris tidak terbaca'),
            bad.slice(0, 5).map(function (s) {
              var raw = (lines[s.line - 1] || '').trim(); if (raw.length > 60) raw = raw.slice(0, 60) + '…';
              return h('div.pv-skip-row', h('span.num', 'Baris ' + s.line + ': '), s.reason, raw ? h('div.pv-skip-raw.jp', raw) : null);
            }), bad.length > 5 ? h('div.pv-skip-more', '…dan ' + fmt(bad.length - 5) + ' baris lainnya') : null));
        }
      }
      function pickFile() {
        if (!FC.deckIO || !FC.deckPack) {                                    // tanpa fitur paket deck: alur lama apa adanya
          UI.pickFile('.txt,.csv,.tsv,.md,text/plain,text/csv,text/tab-separated-values').then(function (f) {
            if (!f) return;
            ta.value = f.text; analyze();
            UI.toast('Berkas dibaca: ' + f.name);
          });
          return;
        }
        UI.pickBinary('.txt,.csv,.tsv,.md,.akdeck,.zip,text/plain,text/csv,text/tab-separated-values,application/zip,application/octet-stream', FC.deckPack.LIMITS.fileBytes).then(function (f) {
          if (!f) return;
          var kind = f.u8 && f.u8.length ? FC.deckPack.kindOf(f.u8) : '';
          if (kind === 'package') { L.close(); FC.deckIO.openPackage(f); return; }     // ternyata paket deck: buka pratinjau paket
          if (kind !== 'text') { FC.deckIO.handleFile(f); return; }                    // terlalu besar, kosong, tak terbaca, atau bukan teks: beri tahu
          ta.value = new TextDecoder('utf-8').decode(f.u8); analyze();
          UI.toast('Berkas dibaca: ' + f.name);
        });
      }
      function submit() {
        if (!parsed || !parsed.cards.length) return;
        var res;
        if (canSplit && partsN > 1) {                                                      // bagi jadi part: satu deck, kartunya dibagi ke beberapa part di dalamnya
          var plan = UD.partPlan(parsed.cards, partsN);
          if (plan.parts > 1) {
            res = deck ? UD.createParts({ title: deck.title, sub: deck.sub, cards: parsed.cards, parts: partsN, into: deck.id }) : UD.createParts({ title: nameF.input.value, sub: subF.input.value, cards: parsed.cards, parts: partsN });
            if (!res.ok) { UI.toast(res.error || 'Part belum bisa dibuat.', { ms: 5200 }); if (!deck && /nama/.test(res.error || '')) { nameF.error(res.error); nameF.input.focus(); } return; }
            if (!deck) joinDaily(res.id);
            L.close();
            UI.toast((deck ? fmt(res.added) + ' kartu ditambahkan' : 'Deck dibuat dengan ' + fmt(res.added) + ' kartu') + ', dibagi jadi ' + res.parts + ' part' + (res.skipped ? ', ' + fmt(res.skipped) + ' dilewati' : ''), { ms: 4600 });
            return;
          }
        }
        if (deck) {
          res = UD.addCards(deck.id, parsed.cards);
          if (!res.ok) { UI.toast(res.error || 'Gagal menambahkan kartu.'); return; }
          L.close();
          UI.toast(res.added ? fmt(res.added) + ' kartu ditambahkan' + (res.skipped ? ', ' + fmt(res.skipped) + ' dilewati' : '') : 'Tidak ada kartu baru: semuanya sudah ada di deck ini', { ms: 4600 });
          return;
        }
        res = UD.create({ title: nameF.input.value, sub: subF.input.value, cards: parsed.cards });
        if (!res.ok) { nameF.error(res.error); try { nameF.input.scrollIntoView({ block: 'center' }); } catch (e) {} nameF.input.focus(); return; }
        joinDaily(res.id);
        MD.openEditor(res.id);
        L.close();
        UI.toast('Deck dibuat dengan ' + fmt(res.added) + ' kartu' + (res.skipped ? ', ' + fmt(res.skipped) + ' dilewati' : ''), { ms: 4600 });
      }

      ta.addEventListener('input', U.debounce(analyze, 220));
      setGo(0);
      if (typeof o.text === 'string' && o.text) { ta.value = o.text; analyze(); }      // berkas teks yang dipilih dari Impor deck
      setTimeout(function () { (nameF ? nameF.input : ta).focus({ preventScroll: true }); }, 140);
    });
  };

  /* =====================================================================
     Bagikan deck sebagai teks
     ===================================================================== */
  MD.share = function (id) {
    var info = UD.get(id); if (!info) return null;
    var text = UD.toText(id), ta = h('textarea.textarea.jp', { rows: '8', readonly: true, 'aria-label': 'Isi deck sebagai teks', spellcheck: 'false' });
    ta.value = text;
    var copyBtn = h('button.btn.btn-primary.btn-block', { type: 'button', onclick: function () {
      copyText(text, ta).then(function (ok) { UI.toast(ok ? 'Teks disalin' : 'Tidak bisa menyalin otomatis. Teksnya sudah terpilih: tekan lama lalu pilih Salin.', { ms: ok ? 3000 : 6000 }); });
    } }, UI.iconEl('copy', 'sm'), 'Salin teks');
    var dl = h('button.btn.btn-block', { type: 'button', onclick: function () {
      UI.download(UD.fileName(id), String.fromCharCode(0xfeff) + text, 'text/plain;charset=utf-8'); UI.toast('Berkas diunduh');
    } }, UI.iconEl('download', 'sm'), 'Unduh berkas .txt');
    var canShare = typeof navigator.share === 'function';
    var send = !canShare ? null : h('button.btn.btn-block', { type: 'button', onclick: function () {
      navigator.share({ title: info.title, text: text }).catch(function () { /* dibatalkan */ });
    } }, UI.iconEl('share', 'sm'), 'Kirim lewat aplikasi lain');
    var pack = FC.deckIO ? FC.deckIO.exportSection(id) : null;               // paket lengkap (.akdeck): js/ui/deckio.js
    var lost = [UD.infoCount(id) ? 'informasi tambahan (catatan, mnemonic, tag, dll.)' : '', UD.formatCount(id) ? 'format teks (tebal, miring, garis bawah, stabilo)' : '', UD.imageCount(id) ? 'gambar' : ''].filter(Boolean);
    var textPart = h('div.my-share-text',
      h('p.muted.small', 'Salin teks ini dan kirim lewat WhatsApp atau simpan di catatan. Temanmu cukup buka tab Deck, ketuk Impor deck, pilih Tempel teks, lalu tempel.'),
      lost.length ? h('p.muted.small', 'Teks hanya memuat tulisan, cara baca, arti, contoh, dan jenis kata. ' + (pack ? 'Yang tidak ikut: ' + lost.join(', ') + '. Untuk membawanya, pakai paket lengkap (.akdeck) di atas.' : 'Yang tidak ikut: ' + lost.join(', ') + '. Untuk memindahkannya, pakai Unduh cadangan di Pengaturan.')) : null,
      ta, h('div.sheet-actions', copyBtn, dl, send));
    return UI.sheet({ title: 'Bagikan deck', sub: info.title + ' · ' + fmt(info.count) + ' kartu', focus: false, body: h('div.my-share',
      pack,
      pack ? h('details.my-more', h('summary', 'Bagikan sebagai teks saja (format lama)'), textPart) : textPart) });
  };

  /* =====================================================================
     Hapus deck (dengan Urungkan)
     ===================================================================== */
  MD.remove = function (id, onDone) {
    var d = UD.get(id); if (!d) return null;
    return UI.confirm({
      title: 'Hapus deck "' + d.title + '"?',
      text: d.count ? fmt(d.count) + ' kartu beserta jadwal belajar dan bintangnya dihapus dari perangkat ini. Kamu masih bisa mengurungkan beberapa detik setelah ini.' : 'Deck kosong ini akan dihapus.',
      ok: 'Hapus deck', danger: true
    }).then(function (yes) {
      if (!yes) return false;
      return UD.remove(id).then(function (r) {
        if (!r.ok) { UI.toast(r.error || 'Deck tidak bisa dihapus.'); return false; }
        if (onDone) onDone();
        UI.toast('Deck dihapus', { ms: 9000, action: { label: 'Urungkan', onclick: function () {
          r.undo().then(function (ok) { UI.toast(ok ? 'Deck dikembalikan' : 'Deck tidak bisa dikembalikan'); });
        } } });
        return true;
      });
    });
  };
})(window);
