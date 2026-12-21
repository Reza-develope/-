/* =====================================================================
   js/ui/cardface.js — merakit isi sisi kartu (dipakai layar belajar, latihan bebas & daftar kartu).
   Arah f = Jepang → Indonesia (depan: kanji, jawaban: bacaan + arti). Arah r = Indonesia → Jepang (kebalikannya).
   Furigana mengikuti pengaturan global; kotak "Contoh penggunaan" menyorot kata yang sedang dipelajari.
   Mode pratinjau (opts.preview, dipakai FC.cardPreview di formulir kartu): kolom kosong diganti keterangan redup, contoh kalimat
   tetap tampil walau pengaturan "contoh" mati, dan kotak informasi tambahan boleh dibuka dari awal. Tanpa opts, hasilnya sama persis seperti dulu.
   Kartu buatan pengguna boleh punya format teks (kartu.fmt: tebal, miring, garis bawah, stabilo; lihat js/core/richtext.js). Kolom berformat digambar
   lewat FC.richText (HTML dibuat ulang dari rentang tervalidasi, bukan dari HTML tersimpan); kolom tanpa format memakai jalur lama persis seperti dulu.
   ===================================================================== */
(function (root) {
  'use strict';
  var FC = root.FC = root.FC || {};
  var U = FC.util, esc = U.esc;

  var TYPES = {
    noun: { label: 'Kata benda', pos: '名' }, verb: { label: 'Kata kerja', pos: '動' },
    'i-adj': { label: 'Kata sifat-i', pos: '形' }, 'na-adj': { label: 'Kata sifat-na', pos: '形動' },
    pronoun: { label: 'Kata ganti', pos: '代' }, adjective: { label: 'Kata sifat', pos: '形' }, kanji: { label: 'Kanji', pos: '漢' }
  };
  var F = {};

  F.badges = function (c) {
    var out = '';
    if (c.level) out += '<span class="tag tag-level">' + esc(c.level) + '</span>';
    var t = c.type && TYPES[c.type];
    if (t) out += '<span class="tag tag-type"><span class="pos jp">' + t.pos + '</span>' + t.label + '</span>';
    return out;
  };

  // sorot kata yang sedang dipelajari di kalimat contoh (furigana tetap utuh)
  F.processExample = function (html, front) {
    var m = front ? front.match(/^[一-鿿㐀-䶿々〆〤]+/) : null;
    var target = m ? m[0] : front;
    if (!target) return html;
    var re = new RegExp('<ruby>' + target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '<rt>.*?<\\/rt><\\/ruby>');
    var hit = html.match(re);
    if (hit) return html.replace(re, '<mark class="hl">' + hit[0] + '</mark>');
    if (html.indexOf(target) >= 0) return html.replace(target, '<mark class="hl">' + target + '</mark>');
    return html;
  };
  // Contoh kalimat boleh memuat penanda furigana (<ruby>…<rt>…</rt></ruby>) dan hanya itu. Tag lain dilucuti, supaya teks buatan
  // pengguna (atau cadangan/impor yang tidak tepercaya) tidak bisa menyuntikkan HTML. Isi deck bawaan tidak berubah.
  F.safeExample = function (s) {
    return String(s).split(/(<\/?(?:ruby|rt)>)/i).map(function (part, i) { return i % 2 ? part.toLowerCase() : esc(part); }).join('');
  };
  /** Rentang [mulai, akhir) kata yang sedang dipelajari di teks contoh (aturan sama dengan processExample), atau null. */
  F.autoRange = function (text, front) {
    var m = front ? String(front).match(/^[一-鿿㐀-䶿々〆〤]+/) : null, target = m ? m[0] : front;
    var i = target ? String(text).indexOf(target) : -1;
    return i >= 0 ? [i, i + target.length] : null;
  };
  /** HTML sebuah kolom kartu: berformat bila kartu.fmt punya rentang untuk kolom itu, selain itu teks biasa ter-escape (jalur lama). */
  F.richHtml = function (c, field, auto) {
    var t = c[field], sp = c.fmt && c.fmt[field], RT = FC.richText;
    if (!t) return '';
    return RT && Array.isArray(sp) && sp.length ? RT.html(t, sp, { auto: auto }) : esc(t);
  };
  F.exampleBox = function (c, force) {
    if (!c.example || (!force && !FC.store.get('showExample'))) return '';
    var RT = FC.richText, sp = c.fmt && c.fmt.example, body;
    // Contoh berformat: teks diperlakukan sebagai teks biasa (format dipasang per huruf) dan sorotan otomatis dihitung pada teks itu juga,
    // sehingga sorotan manual dan otomatis tidak saling bersarang (manual menang di huruf yang sama).
    if (RT && Array.isArray(sp) && sp.length) body = RT.html(c.example, sp, { auto: F.autoRange(c.example, c.front) });
    else body = F.processExample(F.safeExample(c.example), c.front);
    return '<div class="example"><div class="example-label">Contoh penggunaan</div><div class="example-jp jp">' + body +
      '</div>' + (c.exampleMeaning ? '<div class="example-id">' + F.richHtml(c, 'exampleMeaning') + '</div>' : '') + '</div>';
  };

  var UNSAFE = /[&<>"]/;
  /** HTML teks Jepang bila perlu dengan furigana (hanya bila pengaturan menyala & teks aman). */
  F.japanese = function (c) {
    var RT = FC.richText, sp = c.fmt && c.fmt.front;
    if (!(RT && Array.isArray(sp) && sp.length)) sp = null;
    if (FC.store.get('furigana') && !UNSAFE.test(c.front) && !UNSAFE.test(c.back)) {
      var html = FC.furigana.render(c.front, c.back), ruby = html.indexOf('<ruby') >= 0;
      return { html: sp ? RT.htmlRuby(c.front, html, sp) : html, ruby: ruby };
    }
    return { html: sp ? RT.html(c.front, sp) : esc(c.front), ruby: false };
  };
  /**
   * Gambar kartu (FC.media). Dimuat tak sinkron dari penyimpanan lokal; bila gambarnya hilang atau rusak, elemen disembunyikan
   * dan kartu tetap utuh. Diketuk untuk memperbesar (tombol, jadi tidak ikut membuka jawaban).
   */
  F.mediaEl = function (id, label) {
    var M = FC.media, h = U.h;
    if (!id || !M || !M.isId(id)) return null;
    var img = h('img', { alt: label, decoding: 'async', draggable: 'false' });
    var btn = h('button.face-media.loading', { type: 'button', 'aria-label': label + ', ketuk untuk memperbesar' }, img);
    var gone = function () { btn.hidden = true; };
    img.addEventListener('load', function () { btn.classList.remove('loading'); });
    img.addEventListener('error', gone);
    btn.addEventListener('click', function (e) { e.stopPropagation(); F.zoom(id, label); });
    // Kotak diberi perbandingan lebar:tinggi yang sudah tersimpan (sebelum gambar dimuat), jadi tinggi kartu tidak berubah saat gambar tiba.
    // Gambar lama tanpa ukuran tersimpan tetap dipakai seperti dulu.
    Promise.resolve(M.ready).then(function () {
      var i = M.info(id);
      if (i && i.w > 0 && i.h > 0) { btn.style.aspectRatio = i.w + ' / ' + i.h; btn.style.minHeight = '0'; }
    });
    M.url(id).then(function (u) { if (u) img.src = u; else gone(); }, gone);
    return btn;
  };
  /** Lembar untuk melihat gambar kartu lebih besar. */
  F.zoom = function (id, label) {
    var h = U.h, img = h('img', { alt: label, decoding: 'async' });
    FC.media.url(id).then(function (u) { if (u) img.src = u; });
    return FC.ui.sheet({ title: label, body: h('div.media-zoom', img), focus: false });
  };
  /**
   * Informasi tambahan kartu (catatan, mnemonic, sinonim, antonim, tag, keterangan). Data tidak dipercaya (bisa dari cadangan):
   * hanya teks dan larik teks yang dipakai, dan semuanya dipasang sebagai teks biasa (bukan HTML). Mengembalikan null bila kosong.
   */
  var INFO_ROWS = [['mnemonic', 'Mnemonic'], ['note', 'Catatan pribadi'], ['syn', 'Sinonim'], ['ant', 'Antonim'], ['remark', 'Keterangan']];
  F.infoOf = function (c) {
    var i = c && c.info; if (!i || typeof i !== 'object' || Array.isArray(i)) return null;
    var o = {}, n = 0;
    INFO_ROWS.forEach(function (r) { var v = i[r[0]]; if (typeof v === 'string' && v.trim()) { o[r[0]] = v; n++; } });
    var t = Array.isArray(i.tags) ? i.tags.filter(function (x) { return typeof x === 'string' && x.trim(); }) : [];
    if (t.length) { o.tags = t; n++; }
    return n ? o : null;
  };
  /** Bagian "Informasi tambahan" yang bisa dibuka/tutup (tertutup dulu, jadi jawaban utama tetap yang pertama terlihat). */
  F.infoBox = function (c, open) {
    var i = F.infoOf(c); if (!i) return null;
    var h = U.h, box = h('details.face-info'), sum = h('summary', 'Informasi tambahan');
    sum.addEventListener('click', function () { setTimeout(function () { try { sum.blur(); } catch (e) {} }, 0); });      // fokus tidak menahan pintasan Spasi/Enter untuk menilai kartu
    if (open) box.open = true;
    box.appendChild(sum);
    if (i.tags) box.appendChild(h('div.info-tags', i.tags.map(function (t) { return h('span.tag.tag-user', t); })));
    INFO_ROWS.forEach(function (r) {
      if (i[r[0]]) box.appendChild(h('div.info-row', h('div.info-label', r[1]), h('div.info-text' + (r[0] === 'syn' || r[0] === 'ant' ? '.jp' : ''), i[r[0]])));
    });
    return box;
  };
  /** kelas ukuran huruf menurut panjang teks */
  F.size = function (text) {
    var n = Array.from(String(text || '')).length;
    return n <= 2 ? 's1' : n <= 4 ? 's2' : n <= 8 ? 's3' : n <= 16 ? 's4' : 's5';
  };

  // keterangan redup untuk kolom yang belum diisi (hanya mode pratinjau)
  var ph = function (text) { return '<span class="face-ph">' + esc(text) + '</span>'; };
  /**
   * Bagian-bagian kartu untuk arah tertentu:
   * { q: {html, jp, ruby, size}, a: {html, jp, ruby, size}, aSub: {html, jp}, badges, example, spoken }
   * opts.preview: mode pratinjau formulir (lihat catatan di atas berkas).
   */
  F.parts = function (c, dir, opts) {
    var pv = !!(opts && opts.preview);
    var jp = F.japanese(c), plainReading = esc(c.back), meaning = F.richHtml(c, 'backSub');
    var out = { badges: F.badges(c), example: F.exampleBox(c, pv), spoken: c.back || c.front };
    if (dir === 'r') {
      out.q = { html: meaning, jp: false, ruby: false, size: F.size(c.backSub) };
      out.a = { html: jp.html, jp: true, ruby: jp.ruby, size: F.size(c.front) };
      out.aSub = { html: plainReading, jp: true };
    } else {
      out.q = { html: jp.html, jp: true, ruby: jp.ruby, size: F.size(c.front) };
      out.a = { html: plainReading, jp: true, ruby: false, size: F.size(c.back) };
      out.aSub = { html: meaning, jp: false };
    }
    if (pv) {          // kolom yang belum diisi: keterangan redup (bukan kartu kosong yang membingungkan)
      var fill = function (part, text, big) {
        if (part.html) return;
        part.html = ph(text); part.jp = false; part.ruby = false; part.empty = true; if (big) part.size = 's5';
      };
      var rd = dir === 'r';
      fill(out.q, rd ? 'Arti belum diisi' : 'Tulisan depan belum diisi', true);
      fill(out.a, rd ? 'Tulisan Jepang belum diisi' : 'Cara baca belum diisi', true);
      fill(out.aSub, rd ? 'Cara baca belum diisi' : 'Arti belum diisi', false);
    }
    return out;
  };

  /** Elemen sisi kartu: kelas .face dengan bagian pertanyaan & (bila `revealed`) jawaban. */
  F.build = function (c, dir, revealed, opts) {
    var p = F.parts(c, dir, opts), h = U.h;
    var q = h('div.face-q' + (p.q.jp ? '.jp' : '') + '.' + p.q.size + (p.q.ruby ? '.has-ruby' : ''), { html: p.q.html });
    var grid = Array.from(c.front || '').length <= 3 && dir !== 'r' && !p.q.empty;
    var root = h('div.face', h('div.face-top', h('div.badges', { html: p.badges })));
    if (revealed) root.classList.add('revealed');   // jawaban terbuka: CSS menyembunyikan soal besar (screens.css)
    var mq = F.mediaEl(c.imgF, 'Gambar sisi depan kartu'), mb = F.mediaEl(c.imgB, 'Gambar sisi belakang kartu');
    if (mq) { mq.classList.add('face-media-q'); root.appendChild(mq); }
    var qwrap = h('div.face-qwrap' + (grid ? '.grid' : ''), q);
    root.appendChild(qwrap);
    // Soal kecil ikut keterangan HANYA bila isinya belum ada di jawaban utama: kana (ドキドキ) tidak diulang, kanji (犬 → いぬ) tetap terlihat.
    var qRaw = dir === 'r' ? c.backSub : c.front, aRaw = dir === 'r' ? c.front : c.back;
    var qSmall = (!p.q.empty && qRaw && qRaw !== aRaw)
      ? h('div.face-qsmall' + (dir === 'r' ? '' : '.jp'), { html: dir === 'r' ? F.richHtml(c, 'backSub') : F.richHtml(c, 'front') }) : null;
    var ans = h('div.face-a', { hidden: !revealed },
      mb,   // saat jawaban terbuka: GAMBAR paling atas, lalu garis pemisah, lalu keterangan
      mb ? h('div.face-rule') : null,   // garis pemisah hanya bila ada gambar di atasnya
      qSmall,
      h('div.face-amain' + (p.a.jp ? '.jp' : '') + '.' + p.a.size + (p.a.ruby ? '.has-ruby' : ''), { html: p.a.html }),
      // arah Indonesia→Jepang, kartu kana: bacaan = tulisan yang sudah tampil di jawaban utama, jadi tidak diulang
      (p.aSub.html && !(dir === 'r' && c.front === c.back)) ? h('div.face-asub' + (p.aSub.jp ? '.jp' : ''), { html: p.aSub.html }) : null,
      p.example ? h('div', { html: p.example }) : null,
      F.infoBox(c, !!(opts && opts.infoOpen)));
    if (!mb) ans.classList.add('centered');   // tanpa gambar belakang: keterangan di tengah kartu, seperti soal sebelum dibuka
    root.appendChild(ans);
    root._ans = ans; root._parts = p;
    return root;
  };

  FC.face = F;
  if (typeof module !== 'undefined' && module.exports) module.exports = F;
})(typeof window !== 'undefined' ? window : globalThis);
