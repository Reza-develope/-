/* =====================================================================
   data/buku/a1_15.js — Buku Bunpou Irodori A1 (入門) · Bab 15
   Format penanda & aturan: lihat kepala berkas a22_01.js. Contoh kalimat dibuat sendiri (bukan salinan buku pelajaran).
   Daftar pola mengikuti 内容一覧「文法ノート」resmi Irodori 入門 (Japan Foundation).
   ===================================================================== */
FC.defineBuku('a1', {
  n: 15,
  title: '電池[でんち]がほしいんですが…',
  arti: 'Saya mau baterai, tapi…',
  topic: '店[みせ]で',
  topicArti: 'Di toko',
  bisa: [
    'Menanyakan di mana bisa membeli barang yang kamu perlukan',
    'Mencari barang di panduan lantai toko dan menanyakan lantainya',
    'Memberi komentar sederhana tentang barang saat berbelanja bersama teman',
    'Memahami papan petunjuk di pusat perbelanjaan'
  ],
  pola: [
    {
      name: 'Nがほしいんですが',
      short: 'がほしいんですが',
      arti: 'saya mau (N), tapi…',
      inti: 'Menyampaikan **barang yang kamu inginkan** dengan sopan sambil minta bantuan atau petunjuk pada petugas toko.',
      rumus: [['N', '+', '=が', '+', '=ほしい', '+', '=んですが…']],
      rumusNote: 'ほしい = ingin memiliki (kata sifat-i) · んですが… = “begini…”, pembuka sebelum bertanya atau meminta',
      jelas: [
        '「電池[でんち]がほしいんですが、どこで買[か]えますか」 = “Saya mau baterai, di mana bisa membelinya?”. Setelah んですが biasanya ada pertanyaan.',
        'Boleh berhenti di 「…」: 「延長[えんちょう]コードがほしいんですが…」 = “Saya mau kabel ekstensi, tapi…”. Petugas akan paham dan menunjukkan tempatnya.',
        'Barang yang diinginkan ditandai **が**, sama seperti 「Nが好[す]きです」 (Bab 5).'
      ],
      contoh: [
        { jp: 'すみません、電池[でんち]{がほしいんですが}、どこで買[か]えますか。', id: 'Permisi, saya mau baterai, di mana bisa membelinya?' },
        { jp: 'A：いらっしゃいませ。\nB：延長[えんちょう]コード{がほしいんですが}…。', id: 'A: Selamat datang.\nB: Saya mau kabel ekstensi, tapi…' },
        { jp: 'A：傘[かさ]{がほしいんですが}…。\nB：傘[かさ]は、2階[にかい]にあります。', id: 'A: Saya mau payung, tapi…\nB: Payung ada di lantai 2.' }
      ],
      awas: [
        'Jangan pakai を: ×電池[でんち]をほしいんですが. Yang benar 「電池[でんち]**が**ほしいんですが」.',
        '**ほしい** untuk **benda**. Untuk perbuatan yang ingin dilakukan memakai V-たい (Bab 18), bukan ほしい.'
      ],
      kw: 'ingin mau butuh barang toko beli di mana hoshii ndesuga baterai'
    },
    {
      name: 'ナA-ですね／イA-いですね／ナA！／イA-い！',
      short: 'A-ですね／A！',
      arti: '(N) ~, ya! / (N) ~ sekali!',
      inti: 'Mengomentari **barang** secara singkat saat berbelanja: bentuk sopan memakai **ですね**, bentuk akrab berupa seruan.',
      rumus: [['（N）', '+', 'ナA／イA', '+', '=ですね'], ['（N）', '+', 'ナA／イA', '+', '=！']],
      rumusNote: 'Dengan teman dekat, kata sifat langsung diikuti ！ tanpa です',
      jelas: [
        '「このコート、おしゃれ{ですね}」 = “Mantel ini modis, ya”. Benda disebut dulu, lalu komentar.',
        '「このバッグ、かわいい{！}」 = “Tas ini imut!”. Dengan teman cukup kata sifat dan nada seru.',
        'Kata sifat yang berguna: おしゃれ, すてき, かわいい, かっこいい, おもしろい.',
        'Bedanya dengan Bab 14: di sini kata sifat adalah **komentar** yang berdiri sendiri, bukan penjelas kata benda (広[ひろ]い公園[こうえん]ですね).'
      ],
      contoh: [
        { jp: 'このコート、おしゃれ{ですね}。', id: 'Mantel ini modis, ya.' },
        { jp: 'この傘[かさ]、おもしろい{ですね}。', id: 'Payung ini menarik, ya.' },
        { jp: 'わあ、このバッグ、かわいい{！}', id: 'Wah, tas ini imut!' }
      ],
      awas: [
        'Kata sifat-na tidak ditambah い/な saat jadi komentar: ○おしゃれですね ×おしゃれなですね.',
        'Seruan tanpa です hanya untuk teman dekat. Kepada orang yang baru kenal, atasan, atau petugas toko, pakai **ですね**.'
      ],
      kw: 'komentar pendapat bagus keren lucu modis belanja teman ne seruan kawaii'
    }
  ]
});
