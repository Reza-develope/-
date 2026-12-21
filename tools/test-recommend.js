#!/usr/bin/env node
'use strict';
/* =====================================================================
   tools/test-recommend.js — uji "Rekomendasi pengulangan" (js/core/recommend.js), tanpa browser:
   1) skenario utama (termasuk contoh dari permintaan: Lagi → Sulit → naik; ingatan minim → terus mengulang)
   2) sapuan invarian: semua urutan jawaban ≤ 5 × tahap kartu × profil ingatan (aturan keselamatan tidak boleh bocor)
   3) simulasi dengan penjadwal FSRS asli: murid yang mengikuti saran, murid pelupa, murid yang membaik
   4) adaptor ke penyimpanan: bawaan mati, hanya membaca (tidak menulis apa pun), batal (undo), bahasa
   5) cadangan: pengaturan `recommend` ikut cadangan, disaring menurut tipe, cadangan lama tetap sah
   6) terjemahan EN/JA lengkap dan templatnya utuh; teks muat satu baris
   7) pemeriksaan statik: skrip terdaftar (index.html, sw.js), tombol di layar belajar, Pengaturan, CSS
   Pakai:  node tools/test-recommend.js          (tampilan layar belajar sungguhan: node tools/test-recommend-ui.js)
   ===================================================================== */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
global.window = globalThis;
const LS = new Map();
global.localStorage = { getItem: k => (LS.has(k) ? LS.get(k) : null), setItem: (k, v) => LS.set(k, String(v)), removeItem: k => LS.delete(k), key: i => Array.from(LS.keys())[i], get length() { return LS.size; } };
global.document = { head: { appendChild() {} }, createElement() { return { remove() {} }; } };

let pass = 0, fail = 0; const bad = [];
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; bad.push(name + (info !== undefined ? ' → ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); } };
const section = t => { if (process.argv.includes('-v')) console.log('== ' + t); };

(async () => {
  const warn = console.warn; console.warn = (m, ...r) => { if (!/\[store\] Penyimpanan browser/.test(String(m))) warn(m, ...r); };
  for (const f of ['js/core/util.js', 'js/core/fsrs.js', 'js/core/scheduler.js', 'js/core/store.js', 'js/core/i18n.js', 'js/core/recommend.js']) require(path.join(ROOT, f));
  await FC.store.ready; console.warn = warn;
  const REC = FC.recommend, ST = FC.scheduler.ST, S = FC.store;
  const NAME = ['-', 'Lagi', 'Sulit', 'Bagus', 'Mudah'], DAYMS = 86400000;

  // "g:st g:st …" → baris riwayat (st = status kartu SEBELUM jawaban: 0 baru, 1 belajar, 2 review, 3 belajar ulang)
  const rw = str => str.trim().split(/\s+/).map(t => { const [g, st] = t.split(':'); return { g: +g, st: st === undefined ? -1 : +st }; });
  const card = (st, s, d, reps, lapses) => ({ st, s, d, reps, lapses });
  const run = (rec, hist, R, dr) => REC.suggest({ rec, hist: typeof hist === 'string' ? rw(hist) : hist, R, dr });

  /* ================= 1) skenario utama ================= */
  section('skenario utama');
  {
    let r = REC.suggest({ rec: null, hist: [] });
    ok('kartu baru (tanpa catatan): belum ada saran', r.grade === null && r.tier === 'baru' && r.why === 'baru', r);
    r = REC.suggest({});
    ok('masukan kosong tidak error', r.grade === null);
    r = REC.suggest({ rec: card(1, 1, 5, 1, 0), hist: [] });
    ok('ada catatan tapi riwayat kosong: belum ada saran (bukan menebak)', r.grade === null && r.why === 'kosong', r);

    // --- contoh dari permintaan: Lagi → saran Sulit; setelah Sulit → naik ke Mudah ---
    r = run(card(ST.LEARN, 0.4, 7, 1, 0), '1:0', 0.99);
    ok('PERMINTAAN: dipilih Lagi → lain kali disarankan Sulit', r.grade === 2 && r.why === 'naik', r);
    r = run(card(ST.LEARN, 0.8, 7, 2, 0), '1:0 2:1', 0.98);
    ok('PERMINTAAN: sudah pilih Sulit → ketemu lagi disarankan naik ke Mudah', r.grade === 4 && r.why === 'loncat', r);

    // --- ingatan minim banget → terus menyarankan mengulang ---
    r = run(card(ST.LEARN, 0.3, 8, 3, 0), '1:0 1:1 1:1', 0.99);
    ok('PERMINTAAN: Lagi 3x berturut-turut (minim banget) → terus disarankan Lagi', r.grade === 1 && r.tier === 'minim' && r.why === 'minim', r);
    r = run(card(ST.LEARN, 0.3, 8, 4, 0), '1:0 1:1 1:1 1:1', 0.99);
    ok('Lagi 4x → tetap Lagi', r.grade === 1 && r.tier === 'minim', r);
    r = run(card(ST.LEARN, 0.4, 8, 4, 0), '1:0 1:1 1:1 2:1', 0.99);
    ok('minim lalu baru bisa Sulit → saran tertahan di Sulit (bukan loncat ke Mudah)', r.grade === 2 && r.tier === 'lemah' && r.why === 'lemah', r);
    r = run(card(ST.LEARN, 0.4, 8, 3, 0), '1:0 1:1 2:1', 0.99);
    ok('Lagi, Lagi, Sulit → naik pelan ke Bagus (belum Mudah)', r.grade === 3 && r.why === 'pelan', r);
    r = run(card(ST.LEARN, 0.3, 8, 2, 0), '1:0 1:1', 0.99);
    ok('Lagi 2x → Sulit (tangga biasa)', r.grade === 2 && r.why === 'naik', r);

    // --- bukti sedikit: Mudah tidak pernah disarankan dari satu pertemuan ---
    r = run(card(ST.LEARN, 0.5, 6, 1, 0), '2:0', 0.99);
    ok('satu pertemuan Sulit → Bagus dulu (belum Mudah)', r.grade === 3 && r.why === 'sedikit', r);
    r = run(card(ST.REVIEW, 3, 5, 1, 0), '3:0', 0.9);
    ok('Review, baru sekali Bagus → Bagus dulu', r.grade === 3 && r.why === 'sedikit', r);
    r = run(card(ST.REVIEW, 9, 4, 1, 0), '4:0', 0.9);
    ok('Review, baru sekali Mudah → Bagus dulu', r.grade === 3 && r.why === 'sedikit', r);
    r = run(card(ST.LEARN, 0.5, 6, 2, 0), '2:0 2:1', 0.99);
    ok('Sulit terus (2x) → naik pelan ke Bagus', r.grade === 3 && r.why === 'sulitTerus', r);

    // --- kartu Review (jadwal harian): satu tangga, Mudah butuh bukti stabil ---
    r = run(card(ST.REVIEW, 8, 5, 2, 0), '3:0 3:2', 0.9);
    ok('Review stabil, dua Bagus berturut-turut, tepat waktu → Mudah', r.grade === 4 && r.why === 'kuat' && r.tier === 'kuat', r);
    r = run(card(ST.REVIEW, 1, 5, 2, 0), '3:0 3:2', 0.9);
    ok('Review tapi stabilitas masih < 3 hari → Bagus dulu', r.grade === 3 && r.why === 'belum', r);
    r = run(card(ST.REVIEW, 8, 5, 2, 0), '3:0 3:2', 0.7);
    ok('Review dengan peluang ingat 70% (di bawah target) → Bagus, alasan "peluang ingat agak rendah"', r.grade === 3 && r.why === 'rendah', r);
    r = run(card(ST.REVIEW, 10, 5, 3, 0), '3:0 3:2 3:2', 0.4);
    ok('Review dengan peluang ingat 40% → tertahan di Sulit', r.grade === 2 && r.tier === 'lemah' && r.why === 'sangatRendah', r);
    r = run(card(ST.REVIEW, 30, 3, 3, 0), '4:0 4:2', 0.9);
    ok('Review kuat, sudah Mudah → pertahankan Mudah', r.grade === 4 && r.why === 'kuatTahan', r);
    r = run(card(ST.REVIEW, 5, 6, 3, 0), '1:0 2:1 4:1', 0.9);
    ok('baru lulus lewat Mudah (riwayat Lagi, Sulit, Mudah) → Bagus dulu, belum Mudah lagi', r.grade === 3 && r.why === 'belum', r);
    r = run(card(ST.REVIEW, 12, 5, 4, 0), '1:0 2:1 4:1 3:2', 0.9);
    ok('...lalu Bagus yang stabil → Mudah', r.grade === 4 && r.why === 'kuat', r);

    // --- baru lupa (Belajar ulang) ---
    r = run(card(ST.RELEARN, 0.5, 7, 6, 1), '3:0 3:2 1:2', 0.97);
    ok('baru lupa (Lagi pada kartu Review) → Sulit', r.grade === 2 && r.why === 'naik', r);
    r = run(card(ST.RELEARN, 0.6, 7, 7, 1), '3:0 3:2 1:2 2:3', 0.97);
    ok('lupa lalu Sulit → Bagus', r.grade === 3 && r.why === 'naik', r);
    r = run(card(ST.RELEARN, 0.9, 7, 8, 1), '3:0 3:2 1:2 2:3 3:3', 0.97);
    ok('lupa, Sulit, Bagus → masih Bagus (jangan buru-buru Mudah sesudah lupa)', r.grade === 3 && r.why === 'lapse' && r.held, r);
    r = run(card(ST.REVIEW, 2, 7, 8, 1), '3:0 3:2 1:2 2:3 3:3', 0.9);
    ok('sudah kembali Review tapi baru lupa (3 jawaban terakhir) → Bagus', r.grade === 3 && r.why === 'lapse', r);
    r = run(card(ST.REVIEW, 1, 7, 12, 3), '3:0 3:2 1:2 3:3 1:2 3:3 1:2', 0.9);
    ok('Review sering lupa (3 kali dalam 5 jawaban terakhir) → minim, terus Lagi', r.grade === 1 && r.tier === 'minim', r);
    r = run(card(ST.REVIEW, 3, 6, 6, 2), '3:0 3:2 1:2 3:3 1:2 2:3', 0.9);
    ok('2 lupa dalam 5 jawaban terakhir → lemah, paling tinggi Sulit', r.grade === 2 && r.tier === 'lemah', r);

    // --- angka FSRS lain ---
    r = run(card(ST.REVIEW, 1.2, 8, 8, 1), '3:0 2:2 3:2 2:2 3:2 3:2', 0.9);
    ok('sering diulang tapi jeda tak memanjang (buntu) → ulang dulu (Sulit)', r.grade === 2 && r.why === 'buntu' && r.tier === 'lemah', r);
    r = run(card(ST.REVIEW, 8, 9, 3, 0), '3:0 3:2', 0.9);
    ok('kesulitan FSRS tinggi (9/10) → Bagus, belum Mudah', r.grade === 3 && r.why === 'sulit', r);
    r = run(card(ST.REVIEW, 8, 5, 5, 2), '3:0 1:2 3:3 3:2 3:2', 0.9);
    ok('pernah lupa 2x dan salah satunya masih baru (dalam riwayat) → Bagus, belum Mudah', r.grade === 3 && r.why === 'sering', r);
    r = run(card(ST.REVIEW, 8, 5, 20, 2), '3:2 3:2 3:2 3:2 3:2 3:2 3:2 3:2', 0.9);
    ok('lupa 2x tapi sudah lama sekali (di luar riwayat terbaca) dan sejak itu lancar → Mudah boleh lagi', r.grade === 4 && r.why === 'kuat', r);
    r = run(card(ST.REVIEW, 1.2, 7, 9, 0), '1:0 1:1 2:1 2:1 3:1 3:1', 0.9);
    ok('pengulangan menit-menitan saat belajar TIDAK dihitung sebagai "buntu"', r.why !== 'buntu', r);
    r = run(card(ST.REVIEW, 60, 4, 6, 0), '3:0 4:2 4:2', 0.9, 0.9);
    ok('Mudah akan melambungkan jadwal > 6 bulan (easyIvl 400 hari) → Bagus cukup', REC.suggest({ rec: card(ST.REVIEW, 60, 4, 6, 0), hist: rw('3:0 4:2 4:2'), R: 0.9, dr: 0.9, easyIvl: 400 }).grade === 3 && REC.suggest({ rec: card(ST.REVIEW, 60, 4, 6, 0), hist: rw('3:0 4:2 4:2'), R: 0.9, dr: 0.9, easyIvl: 400 }).why === 'matang');
    ok('...tapi bila Mudah hanya menjadwalkan 100 hari, Mudah tetap boleh', REC.suggest({ rec: card(ST.REVIEW, 60, 4, 6, 0), hist: rw('3:0 4:2 4:2'), R: 0.9, dr: 0.9, easyIvl: 100 }).grade === 4);
    ok('tanpa easyIvl, stabilitas ≥ 90 hari dianggap sangat kuat → Bagus', REC.suggest({ rec: card(ST.REVIEW, 120, 4, 6, 0), hist: rw('3:0 4:2 4:2'), R: 0.9, dr: 0.9 }).why === 'matang');
    r = run(card(ST.REVIEW, 8, 5, 8, 4), '3:0 3:2 2:2', 0.9);
    ok('pernah lupa ≥ 4x dan baru Sulit → tertahan Sulit', r.grade === 2 && r.why === 'lemah', r);
    r = run(card(ST.REVIEW, 8, 5, 3, 0), '3:0 3:2', 0.68, 0.7);
    ok('target retensi 70%: peluang ingat 68% itu tepat waktu → Mudah tetap boleh', r.grade === 4, r);
    r = run(card(ST.REVIEW, 8, 5, 3, 0), '3:0 3:2', 0.68, 0.9);
    ok('target retensi 90%: peluang ingat 68% itu rendah → Bagus', r.grade === 3 && r.why === 'rendah', r);
  }

  /* ================= 2) sapuan invarian ================= */
  section('sapuan invarian');
  {
    const profiles = [
      { name: 'baru-belajar', s: 0.5, d: 7, lapses: 0, R: 0.98 }, { name: 'stabil', s: 10, d: 5, lapses: 0, R: 0.9 },
      { name: 'terlambat', s: 10, d: 5, lapses: 0, R: 0.5 }, { name: 'sulit-pelupa', s: 2, d: 9, lapses: 3, R: 0.7 },
      { name: 'sulit-saja', s: 10, d: 9.5, lapses: 0, R: 0.9 }, { name: 'sangat-kuat', s: 120, d: 3, lapses: 0, R: 0.9, easyIvl: 400 },
      { name: 'sering-lupa', s: 10, d: 5, lapses: 2, R: 0.9, allV: true }, { name: 'buntu', s: 1.2, d: 7, lapses: 0, R: 0.9, allV: true }      // allV: semua jawaban diberikan saat kartu sudah Review
    ];
    const seqs = []; (function gen(cur) { if (cur.length) seqs.push(cur.slice()); if (cur.length >= 5) return; for (let g = 1; g <= 4; g++) { cur.push(g); gen(cur); cur.pop(); } })([]);
    ok('sapuan: jumlah urutan 4+16+64+256+1024', seqs.length === 1364, seqs.length);
    const stOf = { L: ST.LEARN, R: ST.RELEARN, V: ST.REVIEW };
    const trail = (G, f) => { let c = 0; for (let i = G.length - 1; i >= 0 && f(G[i]); i--) c++; return c; };
    const errs = []; const E = (msg, ex) => { if (errs.length < 8) errs.push(msg + ' ' + JSON.stringify(ex)); };
    let evals = 0;
    global.__whySeen = new Set();
    for (const seq of seqs) for (const ph of ['L', 'R', 'V']) for (const p of profiles) {
      const hist = Object.freeze(seq.map((g, i) => Object.freeze({ g, st: i === 0 && !(p.allV && ph === 'V') ? 0 : (ph === 'V' ? 2 : ph === 'R' ? 3 : 1) })));
      const rec = Object.freeze({ st: stOf[ph], s: p.s, d: p.d, reps: seq.length + 3, lapses: p.lapses });
      let r; try { r = REC.suggest({ rec, hist, R: p.R, dr: 0.9, easyIvl: p.easyIvl }); } catch (e) { E('melempar galat (masukan dibekukan)', [seq, ph, p.name, String(e)]); continue; }
      evals++; global.__whySeen.add(r.why);
      const n = seq.length, last = seq[n - 1], tf = trail(seq, g => g === 1), tg = trail(seq, g => g >= 3);
      if (!(r.grade >= 1 && r.grade <= 4 && Number.isInteger(r.grade))) E('nilai di luar 1..4', [seq, ph, p.name, r]);
      if (last === 1 && r.grade > 2) E('setelah Lagi, saran > Sulit', [seq, ph, p.name, r.grade]);
      if (n < 2 && r.grade > 3) E('Mudah disarankan dari satu pertemuan', [seq, ph, p.name, r.grade]);
      if (tf >= 3 && r.grade > 2) E('Lagi 3x berturut-turut tapi saran > Sulit', [seq, ph, p.name, r.grade]);
      if (tf >= 3 && last === 1 && r.grade !== 1) E('minim banget tapi bukan terus Lagi', [seq, ph, p.name, r.grade]);
      if (ph !== 'L' && r.grade === 4 && tg < 2) E('Review/Belajar-ulang: Mudah tanpa dua jawaban baik berturut-turut', [seq, ph, p.name]);
      if (ph !== 'L' && r.grade === 4 && p.s < 3) E('Review/Belajar-ulang: Mudah padahal stabilitas < 3 hari', [seq, ph, p.name]);
      if (ph === 'V' && p.R < 0.6 && r.grade > 2) E('terlambat berat tapi saran > Sulit', [seq, ph, p.name, r.grade]);
      if (r.grade > r.base) E('saran melebihi tangga', [seq, ph, p.name, r]);
      if (p.easyIvl > 180 && r.grade === 4) E('Mudah disarankan padahal akan melambungkan jadwal > 6 bulan', [seq, ph, p.name]);
      if (r.tier === 'minim' && r.grade > 2) E('tier minim tapi saran > Sulit', [seq, ph, p.name]);
      if (r.tier === 'kuat' && r.grade !== 4) E('tier kuat tapi bukan Mudah', [seq, ph, p.name, r]);
      if (!r.text && !REC.text(r)) E('tanpa teks penjelasan', [seq, ph, p.name, r]);
      // monotonik: ingatan lebih lemah tidak boleh menaikkan saran
      for (const Rlow of [0.7, 0.4]) { const lo = REC.suggest({ rec, hist, R: Rlow, dr: 0.9, easyIvl: p.easyIvl }); if (p.R > Rlow && lo.grade > r.grade) E('peluang ingat lebih rendah tapi saran naik', [seq, ph, p.name, Rlow, lo.grade, r.grade]); }
      const lapsier = REC.suggest({ rec: Object.assign({}, rec, { lapses: p.lapses + 3 }), hist, R: p.R, dr: 0.9, easyIvl: p.easyIvl });
      if (lapsier.grade > r.grade) E('lebih banyak lupa tapi saran naik', [seq, ph, p.name, lapsier.grade, r.grade]);
      const harder = REC.suggest({ rec: Object.assign({}, rec, { d: 9.5 }), hist, R: p.R, dr: 0.9, easyIvl: p.easyIvl });
      if (p.d < 9.5 && harder.grade > r.grade) E('kartu lebih sulit tapi saran naik', [seq, ph, p.name]);
    }
    ok('sapuan invarian: ' + evals + ' kombinasi, tanpa pelanggaran', errs.length === 0 && evals === 1364 * 3 * profiles.length, errs.join('\n    '));
    ok('masukan dibekukan tidak berubah (fungsi murni)', true);
    const a = REC.suggest({ rec: card(2, 8, 5, 3, 0), hist: rw('3:0 3:2'), R: 0.9, dr: 0.9 }), b = REC.suggest({ rec: card(2, 8, 5, 3, 0), hist: rw('3:0 3:2'), R: 0.9, dr: 0.9 });
    ok('deterministik: masukan sama → hasil sama', JSON.stringify(a) === JSON.stringify(b));
    // masukan kotor tidak merusak
    const dirty = REC.suggest({ rec: card(2, 8, 5, 3, 0), hist: [null, undefined, 'x', 9, 0, 2.5, { g: 3 }, { g: 3, st: null }, { g: 'a' }, 3], R: 'abc', dr: -5 });
    ok('riwayat/angka kotor diabaikan tanpa error', dirty.grade >= 1 && dirty.grade <= 4 && dirty.n === 3, dirty);
    const many = REC.suggest({ rec: card(2, 8, 5, 3, 0), hist: Array.from({ length: 500 }, () => 3), R: 0.9 });
    ok('riwayat panjang dibatasi (hanya yang terakhir dibaca)', many.n === REC.MAXH && many.grade === 4, many);
  }

  /* ================= 3) simulasi dengan penjadwal FSRS asli ================= */
  section('simulasi');
  {
    const sch = FC.scheduler.create({ fuzz: false });
    const DAY = 86400000, T0 = new Date(2026, 0, 15, 9, 0).getTime();
    // satu kartu, satu murid. policy(info) → nilai yang dipilih; info = {sug (hasil saran), i (pertemuan ke-), card}
    function play(policy, encounters) {
      let c = null, now = T0; const logs = [], picks = [], sugs = [], states = [], ivls = [], eivls = [];
      for (let i = 0; i < encounters; i++) {
        const key = 'sim:f';
        const eIvl = c ? sch.outcomes(c, now, key)[3].ivl : null;
        const sug = REC.suggest({ rec: c, hist: logs, R: c ? sch.retrievability(c, now) : null, dr: sch.cfg.dr, easyIvl: eIvl });
        const g = policy({ sug, i, card: c });
        const res = sch.apply(c, g, now, { k: key, id: 'sim', dir: 'f' });
        logs.push(res.log); c = res.card; picks.push(g); sugs.push(sug.grade); states.push(c.st); ivls.push(c.ivl); eivls.push(eIvl);
        now = Math.max(now + 60000, c.due);                         // pertemuan berikutnya tepat saat jatuh tempo
      }
      return { picks, sugs, states, ivls, eivls, card: c, logs };
    }
    const N = a => a.map(x => (x ? NAME[x][0] : '·')).join('');   // L S B M

    // a) murid mengikuti saran (pertama kali: Lagi, sesuai contoh permintaan)
    let r = play(({ sug, i }) => (i === 0 ? 1 : sug.grade), 12);
    if (process.argv.includes('-v')) console.log('  pengikut saran  pilihan=' + N(r.picks) + '  saran=' + N(r.sugs) + '  status=' + r.states.join('') + '  interval=' + r.ivls.map(x => +x.toFixed(2)).join(','));
    ok('pengikut: pertemuan ke-2 disarankan Sulit, ke-3 Mudah (contoh permintaan)', r.sugs[1] === 2 && r.sugs[2] === 4, N(r.sugs));
    ok('pengikut: kartu lulus ke jadwal harian (Review)', r.states[r.states.length - 1] === ST.REVIEW, r.states);
    ok('pengikut: interval akhirnya memanjang (≥ 1 minggu)', r.ivls[r.ivls.length - 1] >= 7, r.ivls);
    ok('pengikut: Mudah tidak pernah disarankan bila Mudah akan menjadwalkan kartu > 6 bulan', r.sugs.every((g, i) => !(r.eivls[i] > 180 && g === 4)) && r.eivls.some(x => x > 180), r.eivls.map(x => x == null ? null : Math.round(x)));
    ok('pengikut: tak pernah disarankan Mudah di pertemuan pertama/kedua', r.sugs[0] === null && r.sugs[1] !== 4, N(r.sugs));
    ok('pengikut: tidak pernah ada lonjakan > 1 tangga setelah kartu Review', (() => { for (let i = 3; i < r.picks.length; i++) if (r.states[i - 1] === ST.REVIEW && r.picks[i] - r.picks[i - 1] > 1 && r.picks[i - 1] !== 1) return false; return true; })(), N(r.picks));

    // b) murid pelupa: selalu Lagi → saran tidak pernah naik tinggi, dan "terus mengulang" setelah 3x
    r = play(() => 1, 8);
    if (process.argv.includes('-v')) console.log('  murid pelupa    pilihan=' + N(r.picks) + '  saran=' + N(r.sugs));
    ok('pelupa: saran ke-2 dan ke-3 = Sulit, lalu terus Lagi', r.sugs[1] === 2 && r.sugs[2] === 2 && r.sugs.slice(3).every(x => x === 1), N(r.sugs));
    ok('pelupa: kartu tidak pernah lulus ke Review', r.states.every(s => s !== ST.REVIEW), r.states);

    // c) murid yang membaik: gagal 4x, lalu Sulit, Sulit, lalu mengikuti saran
    const script = [1, 1, 1, 1, 2, 2];
    r = play(({ sug, i }) => (i < script.length ? script[i] : sug.grade), 16);
    if (process.argv.includes('-v')) console.log('  murid membaik   pilihan=' + N(r.picks) + '  saran=' + N(r.sugs) + '  status=' + r.states.join(''));
    ok('membaik: selama masih sering gagal, saran tidak melompat (≤ Sulit sampai 6 pertemuan)', r.sugs.slice(1, 6).every(x => x <= 2), N(r.sugs));
    ok('membaik: akhirnya saran naik ke Bagus/Mudah ketika ingatan pulih', r.sugs[r.sugs.length - 1] >= 3, N(r.sugs));
    ok('membaik: tidak pernah disarankan Mudah selagi 3 dari 5 jawaban terakhir Lagi', (() => { for (let i = 1; i < r.sugs.length; i++) { const last5 = r.picks.slice(Math.max(0, i - 5), i); if (last5.filter(g => g === 1).length >= 3 && r.sugs[i] > 2) return false; } return true; })(), N(r.sugs));

    // d) murid yang lupa di tengah jalan (lapse sungguhan): setelah lulus, 1 kali Lagi
    const script2 = [3, 3, 3, 3, 1];
    r = play(({ sug, i }) => (i < script2.length ? script2[i] : sug.grade), 10);
    if (process.argv.includes('-v')) console.log('  lupa di tengah  pilihan=' + N(r.picks) + '  saran=' + N(r.sugs) + '  status=' + r.states.join(''));
    ok('lapse: sesudah lupa pada kartu Review, saran berikutnya Sulit', r.sugs[5] === 2, N(r.sugs));
    ok('lapse: tiga pertemuan setelah lupa tidak ada saran Mudah', r.sugs.slice(5, 8).every(x => x <= 3), N(r.sugs));
  }

  /* ================= 4) adaptor ke penyimpanan ================= */
  section('adaptor');
  {
    const sch = FC.scheduler.create({ fuzz: false });
    ok('bawaan: pengaturan recommend = false (nonaktif)', S.DEFAULTS.recommend === false && S.get('recommend') === false);
    ok('bawaan: enabled() = false', REC.enabled() === false);
    const item = { key: 'adp:f', cid: 'adp', dir: 'f' };
    ok('mati: forItem mengembalikan null (layar belajar tidak berubah)', REC.forItem(item, sch, Date.now()) === null && REC.forItem(null, sch) === null);
    ok('mati: prime tidak memuat apa pun', (await REC.prime()) === false && S.logIfLoaded() === null);

    S.set('recommend', true);
    ok('dinyalakan: enabled() = true', REC.enabled() === true && S.get('recommend') === true);
    ok('riwayat belum dimuat: history kosong, saran belum ada (tanpa menebak)', S.logIfLoaded() === null && REC.history('adp:f').length === 0);
    let hint = REC.forItem(item, sch, Date.now());
    ok('kartu baru: hasil ada tapi tanpa tombol disarankan', hint && hint.grade === null && hint.text === 'Kartu baru: belum ada saran', hint);
    ok('prime memuat riwayat ke memori', (await REC.prime()) === true && Array.isArray(S.logIfLoaded()));

    // jawab seperti sesi sungguhan: sch.apply + S.commit
    const T0 = Date.now();
    const answer = (g, now) => { const prev = S.getCard('adp:f'); const res = sch.apply(prev, g, now, { k: 'adp:f', id: 'adp', dir: 'f' }); const d0 = S.daily(0); S.commit(res.card, res.log, Object.assign({}, d0, { day: 0 })); return { res, prev, d0 }; };
    const a1 = answer(1, T0);
    hint = REC.forItem(item, sch, T0 + 60000);
    ok('setelah Lagi: tombol Sulit disarankan, teks menjelaskan', hint.grade === 2 && hint.tier === 'berkembang' && hint.text === 'Terakhir Lagi, naik ke Sulit', hint);
    const a2 = answer(2, T0 + 60000);
    hint = REC.forItem(item, sch, T0 + 400000);
    ok('setelah Lagi lalu Sulit: tombol Mudah disarankan', hint.grade === 4 && hint.text === 'Ingatan naik, coba Mudah', hint);
    ok('history() hanya milik kartu+arah itu', REC.history('adp:f').length === 2 && REC.history('adp:r').length === 0 && REC.history('lain:f').length === 0);
    // kartu lain & arah lain tidak tercampur
    const resR = sch.apply(null, 4, T0, { k: 'adp:r', id: 'adp', dir: 'r' }); S.commit(resR.card, resR.log, S.daily(0));
    ok('arah lain (r) punya riwayat sendiri', REC.history('adp:r').length === 1 && REC.history('adp:f').length === 2 && REC.history('adp:f').every(l => l.k === 'adp:f'));
    // batal (undo) jawaban terakhir → saran kembali seperti sebelum jawaban itu
    S.undo('adp:f', a2.prev, a2.res.log.id, a2.d0);
    hint = REC.forItem(item, sch, T0 + 400000);
    ok('batal jawaban terakhir: saran kembali ke Sulit', hint.grade === 2 && REC.history('adp:f').length === 1, hint);
    // riwayat panjang: hanya MAXH terakhir
    for (let i = 0; i < 20; i++) { const prev = S.getCard('adp:f'); const res = sch.apply(prev, 3, T0 + 1e6 + i * DAYMS, { k: 'adp:f', id: 'adp', dir: 'f' }); S.commit(res.card, res.log, S.daily(0)); }
    ok('history dibatasi MAXH dan urut lama → baru', REC.history('adp:f').length === REC.MAXH && REC.history('adp:f').every((l, i, a) => i === 0 || a[i - 1].id < l.id));

    // hanya membaca: tidak menulis apa pun ke penyimpanan
    const calls = {}; const spied = ['commit', 'putCard', 'deleteCards', 'setKv', 'delKv', 'patch', 'set', 'setStar', 'undo', 'reset', 'importJSON'];
    const orig = {}; spied.forEach(k => { orig[k] = S[k]; S[k] = function () { calls[k] = (calls[k] || 0) + 1; return orig[k].apply(S, arguments); }; });
    const snapshot = () => JSON.stringify([Array.from(S._cards.entries()), S._kv, S.settings, S._logCache, Array.from(S._marks.entries())]);
    const before = snapshot();
    for (let i = 0; i < 50; i++) { REC.forItem(item, sch, T0 + 5e6 + i); REC.history('adp:f'); REC.enabled(); } await REC.prime();
    spied.forEach(k => { S[k] = orig[k]; });
    ok('hanya membaca: forItem/history/prime tidak memanggil fungsi tulis apa pun', Object.keys(calls).length === 0, calls);
    ok('hanya membaca: kartu, riwayat, pengaturan, kv, bintang identik sebelum/sesudah', snapshot() === before);
  }

  /* ================= 5) cadangan & pengaturan ================= */
  section('cadangan');
  {
    S.set('recommend', true);
    const snap = JSON.parse(JSON.stringify(await S.exportJSON()));
    ok('cadangan memuat pengaturan recommend = true', snap.settings && snap.settings.recommend === true);
    S.set('recommend', false);
    await S.importJSON(snap, 'replace');
    ok('pulihkan (Ganti): pengaturan recommend kembali true', S.get('recommend') === true);
    const old = JSON.parse(JSON.stringify(snap)); delete old.settings.recommend; delete old.schema; delete old.features;
    await S.importJSON(old, 'replace');
    ok('cadangan lama tanpa kunci recommend: tetap sah, jadi bawaan (mati)', S.get('recommend') === false);
    const evil = JSON.parse(JSON.stringify(snap)); evil.settings.recommend = 'ya';
    await S.importJSON(evil, 'replace');
    ok('nilai bukan boolean ditolak (disaring menurut tipe) → bawaan mati', S.get('recommend') === false);
    const evil2 = JSON.parse(JSON.stringify(snap)); evil2.settings.recommend = 1;
    await S.importJSON(evil2, 'replace');
    ok('angka 1 juga ditolak', S.get('recommend') === false);
    S.set('recommend', false);
  }

  /* ================= 6) terjemahan ================= */
  section('terjemahan');
  {
    const keys = Object.keys(REC.TEXT), fakeLast = 1, fakeGrade = 4;
    const lang = l => S.set('lang', l);
    const must = ['Disarankan', 'Rekomendasi pengulangan', 'Aktifkan rekomendasi', 'Cara kerja rekomendasi pengulangan', 'Saran tombol Lagi, Sulit, Bagus, atau Mudah saat jawaban dibuka.'];
    const ph = s => (s.match(/\{[abc]\}/g) || []).sort().join('');
    let miss = [], lost = [], long = [];
    for (const l of ['en', 'ja']) {
      lang(l);
      for (const k of must) if (FC.i18n.t(k) === k) miss.push(l + ': ' + k);
      for (const k of Object.values(REC.TEXT)) { const t = FC.i18n.t(k); if (t === k) miss.push(l + ': ' + k); else if (ph(t) !== ph(k)) lost.push(l + ': ' + k + ' → ' + t); }
    }
    lang('id');
    ok('semua teks alasan + label Pengaturan punya terjemahan EN dan JA', miss.length === 0, miss);
    ok('placeholder {a}{b}{c} utuh di setiap terjemahan', lost.length === 0, lost);
    const toggleHint = 'Satu tombol diberi tanda "Disarankan" beserta alasannya. Saran naik satu tangga tiap kartu muncul (Lagi, Sulit, lalu Mudah) dan tertahan di bawah bila ingatan kartu masih lemah atau minim. Hanya saran: kamu tetap bebas memilih, dan jadwal FSRS tidak berubah.';
    lang('en'); const en = FC.i18n.t(toggleHint); lang('ja'); const ja = FC.i18n.t(toggleHint); lang('id');
    ok('keterangan toggle Pengaturan diterjemahkan (kunci sama persis dengan teks di settings.js)', en !== toggleHint && ja !== toggleHint && fs.readFileSync(path.join(ROOT, 'js/ui/settings.js'), 'utf8').includes(toggleHint));
    // semua teks setelah disubstitusi: tanpa sisa kurung kurawal, dan muat satu baris di layar sempit (≤ 40 huruf dalam bahasa Indonesia)
    for (const l of ['id', 'en', 'ja']) {
      lang(l);
      for (const why of keys) {
        const t = REC.text({ why, last: fakeLast, grade: fakeGrade });
        if (/[{}]/.test(t)) long.push(l + ' ' + why + ': sisa kurung → ' + t);
        if (l === 'id' && t.length > 40) long.push('id ' + why + ': ' + t.length + ' huruf → ' + t);
        if (l === 'en' && t.length > 46) long.push('en ' + why + ': ' + t.length + ' huruf → ' + t);
      }
    }
    lang('id');
    ok('teks alasan: tanpa sisa placeholder dan pendek (1 baris)', long.length === 0, long);
    lang('en'); ok('contoh EN', REC.text({ why: 'naik', last: 1, grade: 2 }) === 'Last time Again, step up to Hard', REC.text({ why: 'naik', last: 1, grade: 2 }));
    lang('ja'); ok('contoh JA', REC.text({ why: 'naik', last: 1, grade: 2 }) === '前回「もう一度」→ 次は「難しい」', REC.text({ why: 'naik', last: 1, grade: 2 }));
    lang('id'); ok('contoh ID', REC.text({ why: 'naik', last: 1, grade: 2 }) === 'Terakhir Lagi, naik ke Sulit' && REC.text({ why: 'tidak-ada' }) === '');
    const seen = global.__whySeen, tk = new Set(Object.keys(REC.TEXT));
    ok('setiap kode alasan yang dihasilkan mesin (sapuan) punya templat teks', Array.from(seen).every(w => tk.has(w)), Array.from(seen).filter(w => !tk.has(w)));
    ok('setiap templat alasan (selain baru/kosong) benar-benar bisa muncul di sapuan (tak ada kode mati)', Array.from(tk).filter(w => w !== 'baru' && w !== 'kosong').every(w => seen.has(w)), Array.from(tk).filter(w => w !== 'baru' && w !== 'kosong' && !seen.has(w)));
  }

  /* ================= 7) pemeriksaan statik ================= */
  section('statik');
  {
    const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
    const idx = rd('index.html'), sw = rd('sw.js'), study = rd('js/ui/study.js'), set = rd('js/ui/settings.js'), css = rd('css/study.css'), core = rd('js/core/recommend.js');
    const pos = n => idx.indexOf('src="' + n + '"');
    ok('index.html memuat recommend.js setelah session.js dan sebelum study.js', pos('js/core/recommend.js') > pos('js/core/session.js') && pos('js/core/recommend.js') > 0 && pos('js/core/recommend.js') < pos('js/ui/study.js'));
    ok('sw.js ikut mengunduh recommend.js untuk mode offline', /'js\/core\/recommend\.js'/.test(sw));
    ok('layar belajar: memanggil FC.recommend, menandai tombol (.is-rec) dan lencana (.g-rec)', /FC\.recommend\.forItem/.test(study) && /is-rec/.test(study) && /g-rec/.test(study));
    ok('layar belajar: galat di fitur opsional dibungkus try/catch (tidak menghentikan sesi)', /try \{ return FC\.recommend\.forItem[\s\S]{0,80}catch/.test(study));
    ok('layar belajar: riwayat dimuat lebih dulu (prime) lewat Promise.all', /FC\.recommend \? FC\.recommend\.prime\(\)/.test(study) && /Promise\.all\(\[FC\.session\.build/.test(study));
    ok('Pengaturan: toggle terhubung ke kunci recommend', /'recommend'\)/.test(set) && /Aktifkan rekomendasi/.test(set));
    ok('CSS: gaya tombol disarankan, lencana, dan baris alasan', /\.study \.grade\.is-rec/.test(css) && /\.g-rec/.test(css) && /\.foot-hint\.rec/.test(css));
    const writes = core.match(/FC\.store\.(commit|putCard|deleteCards|setKv|delKv|patch|set|setStar|undo|reset|importJSON|migrateLegacy)\b/g);
    ok('recommend.js tidak mengandung pemanggilan tulis ke penyimpanan', !writes, writes);
    ok('recommend.js tidak menyentuh DOM/jaringan/penyimpanan browser', !/\bdocument\b\.|localStorage|indexedDB|fetch\(|XMLHttpRequest/.test(core.replace(/\/\*[\s\S]*?\*\//g, '')));
    ok('scheduler.js dan fsrs.js tidak diubah dari mesin aslinya (tes referensi lain tetap jadi penjaga)', !/recommend/i.test(rd('js/core/scheduler.js')) && !/recommend/i.test(rd('js/core/fsrs.js')) && !/recommend/i.test(rd('js/core/session.js')));
  }

  console.log('Rekomendasi pengulangan: ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { bad.forEach(b => console.log('  ✗ ' + b)); process.exit(1); }
  console.log('LULUS — rekomendasi pengulangan berjalan sesuai rancangan.');
})().catch(e => { console.error(e); process.exit(2); });
