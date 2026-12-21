/* =====================================================================
   data/buku/a1_16.js — Buku Bunpou Irodori A1 (入門) · Bab 16
   Format penanda & aturan: lihat kepala berkas a22_01.js. Contoh kalimat dibuat sendiri (bukan salinan buku pelajaran).
   Daftar pola mengikuti 内容一覧「文法ノート」resmi Irodori 入門 (Japan Foundation).
   ===================================================================== */
FC.defineBuku('a1', {
  n: 16,
  title: 'これ、いくらですか？',
  arti: 'Ini harganya berapa?',
  topic: '店[みせ]で',
  topicArti: 'Di toko',
  bisa: [
    'Memahami harga barang yang disebutkan',
    'Menanyakan harga kepada petugas toko dan memahami jawabannya',
    'Menyebutkan jumlah atau takaran barang yang dibutuhkan saat berbelanja',
    'Menjawab pertanyaan kasir minimarket, misalnya dihangatkan atau pakai kantong'
  ],
  pola: [
    {
      name: '【これ／それ／あれ】(は）いくらですか？',
      short: 'これはいくらですか',
      arti: 'ini / itu / itu (jauh) harganya berapa?',
      inti: 'Menanyakan **harga** barang dengan kata tunjuk **これ・それ・あれ**.',
      rumus: [['これ／それ／あれ', '+', '=（は）', '+', '=いくらですか？']],
      rumusNote: 'これ = dekat pembicara · それ = dekat lawan bicara · あれ = jauh dari keduanya',
      jelas: [
        '「これ、いくらですか」 = “Ini berapa harganya?”. Dalam percakapan, **は** sering dihilangkan.',
        'Harga disebut dengan ～円[えん]です: 「500円[ごひゃくえん]です」 = “500 yen”.',
        'Pilih kata tunjuk sesuai jarak: benda dekat kamu **これ**, dekat penjual **それ**, jauh dari kalian berdua **あれ**.'
      ],
      contoh: [
        { jp: 'すみません、{これ、いくらですか}。', id: 'Permisi, ini berapa harganya?' },
        { jp: 'A：{それはいくらですか}。\nB：500円[ごひゃくえん]です。', id: 'A: Itu berapa harganya?\nB: 500 yen.' },
        { jp: 'A：{あれ、いくらですか}。\nB：あれは、1200円[せんにひゃくえん]です。', id: 'A: Itu (di sana) berapa harganya?\nB: Itu 1200 yen.' }
      ],
      awas: [
        'いくら = “berapa harganya”. Jumlah benda memakai いくつ, umur memakai 何歳[なんさい] (Bab 4). Jangan tertukar.',
        'Tidak perlu partikel lain: ×これをいくらですか. Cukup 「これ、いくらですか」 atau 「これは、いくらですか」.'
      ],
      kw: 'harga berapa ini itu kasir yen ikura kore sore are toko'
    },
    {
      name: '【この／その／あの】N',
      short: 'この／その／あの N',
      arti: 'N ini / N itu / N itu (jauh)',
      inti: 'Menunjuk **benda tertentu** sambil menyebut namanya. **この・その・あの** selalu diikuti kata benda.',
      rumus: [['この／その／あの', '+', 'N', '+', '=（は）', '+', '=いくらですか？']],
      rumusNote: 'この = N dekat pembicara · その = N dekat lawan bicara · あの = N jauh dari keduanya',
      jelas: [
        '「{その}カレンダー、いくらですか」 = “Kalender itu berapa harganya?”. Karena ada nama benda, pakai **その**, bukan それ.',
        'Bandingkan: 「**これ**、いくらですか」 (tanpa nama benda) dan 「**この**Tシャツ、いくらですか」 (nama bendanya disebut).',
        'Kata tanyanya **どの** = “yang mana”: 「どのTシャツですか」.'
      ],
      contoh: [
        { jp: '{その}カレンダー、いくらですか。', id: 'Kalender itu berapa harganya?' },
        { jp: '{あの}Tシャツ、いくらですか。', id: 'Kaos itu (di sana) berapa harganya?' },
        { jp: 'A：{この}傘[かさ]は、いくらですか。\nB：800円[はっぴゃくえん]です。', id: 'A: Payung ini berapa harganya?\nB: 800 yen.' }
      ],
      awas: [
        'Jangan pakai これ／それ／あれ langsung di depan kata benda: ×これカレンダー. Yang benar 「**この**カレンダー」.',
        'この／その／あの **tidak bisa berdiri sendiri**. Tanpa kata benda, pakai これ／それ／あれ.'
      ],
      kw: 'ini itu kata tunjuk sebelum kata benda kono sono ano kore harga kalender'
    },
    {
      name: '【数量[すうりょう]】ずつ',
      short: '～ずつ',
      arti: 'masing-masing (sekian)',
      inti: 'Menyebut **jumlah yang sama untuk tiap jenis** barang: “masing-masing ~”.',
      rumus: [['（Jumlah）', '+', '=ずつ']],
      rumusNote: 'Jumlah = 1つ, 2つ, 2個[にこ], 3枚[さんまい] · Dipakai saat menyebut dua jenis barang atau lebih',
      jelas: [
        '「チョコレートケーキとチーズケーキ、2個[にこ]{ずつ}お願[ねが]いします」 = “Kue cokelat dan kue keju, masing-masing 2 buah, tolong”.',
        '**ずつ** diletakkan tepat setelah jumlah, sebelum 「お願[ねが]いします」 atau 「ください」.',
        'Totalnya dihitung per jenis: 2個[にこ]ずつ untuk 2 jenis = 4 buah.'
      ],
      contoh: [
        { jp: 'チョコレートケーキとチーズケーキ、2個[にこ]{ずつ}お願[ねが]いします。', id: 'Kue cokelat dan kue keju, masing-masing 2 buah, tolong.' },
        { jp: 'おにぎりとサンドイッチを、1つ{ずつ}ください。', id: 'Onigiri dan sandwich, masing-masing satu, ya.' },
        { jp: 'A：コーヒーと紅茶[こうちゃ]、2つ{ずつ}お願[ねが]いします。\nB：はい、2つ{ずつ}ですね。', id: 'A: Kopi dan teh, masing-masing 2, tolong.\nB: Baik, masing-masing 2, ya.' }
      ],
      awas: [
        'ずつ bermakna jika ada **dua jenis atau lebih**: 「A と B、2個[にこ]ずつ」. Untuk satu jenis saja, cukup sebut jumlahnya: 「2個[にこ]ください」.'
      ],
      kw: 'masing-masing jumlah sama tiap jenis zutsu pesan beli kue'
    }
  ]
});
