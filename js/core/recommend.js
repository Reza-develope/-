/* =====================================================================
   js/core/recommend.js — REKOMENDASI PENGULANGAN: saran tombol Lagi / Sulit / Bagus / Mudah.

   Saat jawaban dibuka, SATU dari empat tombol diberi tanda "Disarankan" (hanya bila fitur dinyalakan di Pengaturan;
   bawaannya mati). Saran dihitung dari dua hal:

     1) TANGGA — jawaban terakhirmu untuk kartu (dan arah) itu. Tiap pertemuan naik satu tangga:
          Lagi → Sulit → … → Mudah
        Selama kartu masih tahap belajar (hitungan menit), dari Sulit boleh langsung naik ke Mudah. Setelah kartu masuk
        jadwal harian (Review) atau baru saja lupa (Belajar ulang), dari Sulit naik ke Bagus dulu, lalu Mudah.

     2) KEKUATAN INGATAN — riwayat jawaban + angka FSRS kartu (peluang ingat sekarang, stabilitas, kesulitan, jumlah lupa).
        Tangga ditahan bila ingatan belum kuat:
          • minim banget (Lagi berturut-turut / sering lupa) → saran terus "ulang": Lagi (Sulit bila baru berhasil menjawab)
          • lemah (peluang ingat rendah, lupa berulang, belum menguat walau sering diulang) → paling tinggi Sulit
          • berkembang (baru lupa, kartu sulit, bukti masih sedikit, Sulit terus) → paling tinggi Bagus
          • Mudah baru disarankan kalau buktinya cukup (minimal dua pertemuan; pada kartu Review juga stabil dan tepat waktu),
            dan tidak disarankan bila Mudah akan melompatkan jadwal lebih dari 6 bulan (Bagus sudah cukup untuk kartu sekuat itu)

   Ini HANYA saran. Modul ini tidak mengubah kartu, jadwal FSRS, riwayat, bintang, atau penyimpanan apa pun: ia hanya membaca
   catatan kartu dan riwayat yang sudah ada di memori. Tidak ada data baru yang disimpan, jadi tidak ada yang perlu dicadangkan.
   Tanpa DOM. Dites di tools/test-recommend.js.
   ===================================================================== */
(function (root) {
  'use strict';
  var FC = root.FC = root.FC || {};
  if (!FC.scheduler && typeof require === 'function') { require('./util.js'); require('./fsrs.js'); require('./scheduler.js'); }
  var ST = FC.scheduler.ST;

  var MAXH = 12;                                          // paling banyak jawaban terakhir yang dibaca per kartu
  var EASY_MAX_DAYS = 180;                                // Mudah tidak disarankan bila akan menjadwalkan kartu lebih jauh dari ini (hari)
  var NAMES = ['Lagi', 'Sulit', 'Bagus', 'Mudah'];        // indeks = nilai − 1 (sama dengan tombol di layar belajar)
  var clamp = function (x, a, b) { return Math.min(b, Math.max(a, x)); };

  /** Riwayat bisa berupa angka 1..4 atau baris log {g, st}. Hasil: [{g, st}] urut lama → baru; yang tidak sah dibuang. */
  function normHist(hist) {
    var out = [];
    (Array.isArray(hist) ? hist : []).forEach(function (x) {
      var obj = x !== null && typeof x === 'object', g = obj ? +x.g : +x;
      if (!(g >= 1 && g <= 4) || g !== Math.floor(g)) return;
      out.push({ g: g, st: obj && x.st != null && isFinite(+x.st) ? +x.st : -1 });
    });
    return out.slice(-MAXH);
  }
  function trailing(G, test) { var c = 0; for (var i = G.length - 1; i >= 0 && test(G[i]); i--) c++; return c; }

  // bila beberapa batas sama-sama menahan saran, alasan yang paling "serius" dipakai untuk penjelasan
  var PRIORITY = ['minim', 'lemah', 'buntu', 'sangatRendah', 'lapse', 'sering', 'rendah', 'sulit', 'matang', 'sulitTerus', 'pelan', 'sedikit', 'belum'];
  var rank = function (why) { return PRIORITY.indexOf(why); };

  function pack(grade, tier, why, base, last, n, phase, held) {
    return { grade: grade, tier: tier, why: why, base: base, last: last, n: n, phase: phase || null, held: !!held };
  }

  /**
   * Hitung saran. Murni: tidak mengubah masukan.
   * input: {
   *   rec   — catatan kartu dari penyimpanan ({st, s, d, reps, lapses, ...}) atau null bila kartu baru,
   *   hist  — jawaban terakhir kartu itu, lama → baru (angka 1..4 atau baris log {g, st}),
   *   R     — peluang ingat sekarang (0..1) atau null,
   *   dr    — target retensi pengguna (0.7..0.99; bawaan 0.9),
   *   easyIvl — (opsional) interval hari yang akan diberikan penjadwal bila dijawab Mudah; dipakai agar saran tidak melambungkan jadwal terlalu jauh
   * }
   * Hasil: {
   *   grade — 1..4 (Lagi..Mudah) atau null bila belum ada dasar untuk menyarankan,
   *   tier  — 'baru' | 'minim' | 'lemah' | 'berkembang' | 'kuat',
   *   why   — kode alasan (lihat TEXT), base — hasil tangga sebelum ditahan, last — jawaban terakhir, n — jumlah riwayat terbaca,
   *   phase — 'L' belajar · 'R' belajar ulang · 'V' review, held — true bila tangga ditahan oleh kekuatan ingatan
   * }
   */
  function suggest(input) {
    input = input || {};
    var rec = input.rec || null, H = normHist(input.hist), n = H.length;
    if (!rec) return pack(null, 'baru', 'baru', null, null, n);
    if (!n) return pack(null, 'baru', 'kosong', null, null, 0);

    var G = H.map(function (x) { return x.g; }), last = G[n - 1];
    var fails5 = G.slice(-5).filter(function (g) { return g === 1; }).length;
    var trailFail = trailing(G, function (g) { return g === 1; });
    var trailHard = trailing(G, function (g) { return g === 2; });
    var trailGood = trailing(G, function (g) { return g >= 3; });
    // "lupa sungguhan" = Lagi pada kartu yang sudah Review (bukan Lagi biasa saat masih belajar)
    var lapses5 = H.slice(-5).filter(function (x) { return x.g === 1 && x.st === ST.REVIEW; }).length;
    var lapseRecent = H.slice(-3).some(function (x) { return x.g === 1 && x.st === ST.REVIEW; });
    var reviewAns = H.filter(function (x) { return x.st === ST.REVIEW; }).length;                 // jawaban yang diberikan saat kartu sudah Review (bukan pengulangan menit-menitan)
    var lapses12 = H.filter(function (x) { return x.g === 1 && x.st === ST.REVIEW; }).length;     // lupa sungguhan dalam riwayat yang dibaca

    var st = +rec.st, phaseR = st === ST.RELEARN, phaseV = st === ST.REVIEW, phaseL = !phaseR && !phaseV;
    var s = +rec.s || 0, d = +rec.d || 0, reps = +rec.reps || 0, lapses = +rec.lapses || 0;
    var dr = clamp(+input.dr || 0.9, 0.7, 0.99);
    var R = input.R == null || !isFinite(+input.R) ? null : +input.R;
    var phase = phaseL ? 'L' : phaseR ? 'R' : 'V';

    /* ---- 1) tangga: satu langkah ke atas dari jawaban terakhir ---- */
    var base = last === 1 ? 2 : last === 2 ? (phaseL ? 4 : 3) : 4;

    /* ---- 2) kekuatan ingatan: batas atas saran ---- */
    var caps = [], add = function (v, why) { caps.push({ v: v, why: why }); };
    var minim = trailFail >= 3 || fails5 >= 4 || lapses5 >= 3;                                     // minim banget
    var lemah = !minim && (trailFail === 2 || fails5 === 3 || lapses5 === 2 || (lapses >= 4 && last <= 2));
    if (minim) add(last === 1 ? 1 : 2, 'minim');                                                   // terus mengulang
    if (lemah) add(2, 'lemah');
    if (phaseV && R != null) {                                                                     // peluang ingat sekarang jauh di bawah target (terlambat, atau jeda baru terlalu panjang untuk ingatannya)
      if (R < dr - 0.30) add(2, 'sangatRendah'); else if (R < dr - 0.12) add(3, 'rendah');
    }
    if (phaseV && reviewAns >= 5 && s < 1.5) add(2, 'buntu');                                      // sudah 5x diulang di jadwal harian tapi jedanya tak kunjung memanjang
    if (phaseR || lapseRecent) add(3, 'lapse');                                                    // baru lupa
    if (lapses >= 2 && lapses12 >= 1) add(3, 'sering');                                            // sering lupa, dan salah satunya masih baru
    if (d >= 8.5) add(3, 'sulit');                                                                 // kesulitan FSRS tinggi
    var easyIvl = input.easyIvl == null || !isFinite(+input.easyIvl) ? null : +input.easyIvl;
    if (easyIvl != null ? easyIvl > EASY_MAX_DAYS : (phaseV && s >= 90)) add(3, 'matang');         // sudah sangat kuat: Mudah hanya akan melambungkan jadwal terlalu jauh
    if (trailHard >= 2) add(3, 'sulitTerus');
    if (fails5 === 2) add(3, 'pelan');
    if (n < 2) add(3, 'sedikit');                                                                  // satu pertemuan belum cukup untuk Mudah
    if (!phaseL && !(trailGood >= 2 && s >= 3 && (R == null || R >= dr - 0.05))) add(3, 'belum');  // Review/Belajar ulang: Mudah butuh bukti stabil

    var pick = base;
    caps.forEach(function (c) { if (c.v < pick) pick = c.v; });
    var bind = null;
    if (pick < base) bind = caps.filter(function (c) { return c.v === pick; }).sort(function (a, b) { return rank(a.why) - rank(b.why); })[0].why;
    pick = Math.max(1, Math.min(4, pick));

    var why = bind || (pick === 4 ? (last === 4 ? 'kuatTahan' : last === 3 ? 'kuat' : 'loncat') : 'naik');
    var tier = minim ? 'minim' : (lemah || (bind && pick <= 2)) ? 'lemah' : (why === 'kuat' || why === 'kuatTahan') ? 'kuat' : 'berkembang';
    return pack(pick, tier, why, base, last, n, phase, !!bind);
  }

  /* ---------- teks penjelasan (satu baris pendek; kunci terjemahan = teks Indonesia ini) ---------- */
  var TEXT = {
    baru: 'Kartu baru: belum ada saran',
    kosong: 'Belum ada riwayat, belum ada saran',
    naik: 'Terakhir {a}, naik ke {b}',
    loncat: 'Ingatan naik, coba {b}',
    kuat: 'Ingatan kuat, saatnya {b}',
    kuatTahan: 'Ingatan kuat, pertahankan {b}',
    minim: 'Ingatan masih minim, ulang terus',
    lemah: 'Ingatan lemah, jangan buru-buru',
    buntu: 'Belum menguat, ulang dulu',
    sangatRendah: 'Peluang ingat sangat rendah',
    rendah: 'Peluang ingat agak rendah',
    lapse: 'Baru lupa, naik pelan-pelan',
    sering: 'Sering lupa, naik pelan-pelan',
    sulit: 'Kartu sulit, naik pelan-pelan',
    matang: 'Sudah sangat kuat, {b} cukup',
    sulitTerus: 'Masih terasa sulit, naik pelan',
    pelan: 'Baru pulih, naik pelan-pelan',
    sedikit: 'Baru sekali diulang, {b} dulu',
    belum: 'Belum cukup kuat untuk {c}'
  };
  function T(s) { return root.__t ? root.__t(s) : s; }
  /** Kalimat penjelasan untuk hasil suggest(), sudah diterjemahkan sesuai bahasa aplikasi. */
  function text(r) {
    var tpl = r && TEXT[r.why]; if (!tpl) return '';
    return T(tpl)
      .split('{a}').join(r.last ? T(NAMES[r.last - 1]) : '')
      .split('{b}').join(r.grade ? T(NAMES[r.grade - 1]) : '')
      .split('{c}').join(T(NAMES[3]));
  }

  /* ---------- adaptor ke aplikasi (hanya membaca) ---------- */
  var REC = {
    NAMES: NAMES, TEXT: TEXT, MAXH: MAXH,
    suggest: suggest, text: text,

    /** Fitur dinyalakan di Pengaturan? (bawaan: mati) */
    enabled: function () { return !!(FC.store && FC.store.get && FC.store.get('recommend')); },

    /** Pastikan riwayat jawaban sudah ada di memori (dipanggil saat sesi belajar dimulai). Tidak pernah gagal: bila gagal, saran dilewati. */
    prime: function () {
      if (!REC.enabled() || !FC.store.allLog) return Promise.resolve(false);
      return FC.store.allLog().then(function () { return true; }, function () { return false; });
    },

    /** Jawaban terakhir sebuah kartu+arah (kunci "<id>:<f|r>"), lama → baru. Kosong bila riwayat belum dimuat. */
    history: function (key) {
      var log = FC.store && FC.store.logIfLoaded ? FC.store.logIfLoaded() : null, out = [];
      if (!log) return out;
      for (var i = log.length - 1; i >= 0 && out.length < MAXH; i--) if (log[i] && log[i].k === key) out.push(log[i]);
      return out.reverse();
    },

    /**
     * Saran untuk kartu yang sedang tampil. item = butir antrean sesi ({key, ...}); sch = penjadwal sesi (untuk peluang ingat dan target retensi).
     * Mengembalikan null bila fitur mati; selain itu {grade, tier, why, text, ...} (grade null = belum ada saran).
     */
    forItem: function (item, sch, now) {
      if (!item || !REC.enabled()) return null;
      now = now || Date.now();
      var S = FC.store, rec = S.getCard(item.key);
      var R = rec && sch && sch.retrievability ? sch.retrievability(rec, now) : null;
      var dr = sch && sch.cfg && sch.cfg.dr ? sch.cfg.dr : S.get('dr');
      var easy = null;      // interval yang akan diberikan bila dijawab Mudah (hasil hitung murni penjadwal; tidak menyimpan apa pun)
      try { if (rec && sch && sch.outcomes) { var o = sch.outcomes(rec, now, item.key); easy = o && o[3] ? o[3].ivl : null; } } catch (e) { easy = null; }
      var out = suggest({ rec: rec, hist: REC.history(item.key), R: R, dr: dr, easyIvl: easy });
      out.text = text(out);
      return out;
    }
  };

  FC.recommend = REC;
  if (typeof module !== 'undefined' && module.exports) module.exports = REC;
})(typeof window !== 'undefined' ? window : globalThis);
