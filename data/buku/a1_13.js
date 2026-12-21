/* =====================================================================
   data/buku/a1_13.js — Buku Bunpou Irodori A1 (入門) · Bab 13
   Format penanda & aturan: lihat kepala berkas a22_01.js. Contoh kalimat dibuat sendiri (bukan salinan buku pelajaran).
   Daftar pola mengikuti 内容一覧「文法ノート」resmi Irodori 入門 (Japan Foundation).
   ===================================================================== */
FC.defineBuku('a1', {
  n: 13,
  title: 'このバスは空港[くうこう]に行[い]きますか？',
  arti: 'Apakah bus ini pergi ke bandara?',
  topic: '街[まち]を歩[ある]く',
  topicArti: 'Berjalan di kota',
  bisa: [
    'Menanyakan apakah kereta atau bus menuju tempat tujuanmu, lalu memahami jawabannya',
    'Menanyakan tempat kamu berada sekarang',
    'Menyebutkan alat transportasi dan lama perjalanan dari rumah ke tempat kerja',
    'Menanyakan cara menuju suatu tempat dan memahami jawabannya'
  ],
  pola: [
    {
      name: 'この【乗[の]り物[もの]】は【場所[ばしょ]】に行[い]きますか？',
      short: 'この～は～に行[い]きますか',
      arti: 'apakah (kendaraan) ini pergi ke (tempat)?',
      inti: 'Memastikan apakah **kendaraan ini menuju tempat tujuanmu**. Ditanyakan sebelum naik supaya tidak salah bus atau kereta.',
      rumus: [['=この', '+', '（Kendaraan）', '+', '=は', '+', '（Tempat）', '+', '=に', '+', '=行[い]きますか？']],
      rumusNote: 'Kendaraan = バス, 電車[でんしゃ], 地下鉄[ちかてつ], 船[ふね] · Tempat = 空港[くうこう], 駅[えき], 市役所[しやくしょ]',
      jelas: [
        '「このバスは、空港[くうこう]{に}行[い]きますか」 = “Apakah bus ini pergi ke bandara?”. Tujuan ditandai **に**.',
        'Jawabannya 「はい、行[い]きます」 (ya) atau 「いいえ、行[い]きません」 (tidak).',
        'Di stasiun atau terminal, tanyakan juga jalurnya: 「何番線[なんばんせん]ですか」 = “Jalur berapa?”.'
      ],
      contoh: [
        { jp: 'すみません、このバスは、空港[くうこう]{に行[い]きますか}。', id: 'Permisi, apakah bus ini pergi ke bandara?' },
        { jp: 'A：この電車[でんしゃ]は、新[しん]みなと駅[えき]{に行[い]きますか}。\nB：いいえ、行[い]きません。', id: 'A: Apakah kereta ini pergi ke Stasiun Shin-Minato?\nB: Tidak, tidak pergi ke sana.' },
        { jp: 'A：この地下鉄[ちかてつ]は、市役所[しやくしょ]{に行[い]きますか}。\nB：はい、行[い]きます。', id: 'A: Apakah kereta bawah tanah ini pergi ke balai kota?\nB: Ya, pergi ke sana.' }
      ],
      awas: [
        'Tujuan ditandai **に** (atau へ), bukan で: ×空港[くうこう]で行[い]きますか. Yang benar 「空港[くうこう]に行[い]きますか」.',
        'は pada 「バスは」 dibaca “wa”, bukan “ha”.'
      ],
      kw: 'bus kereta tujuan pergi ke apakah naik jalur ikimasu ka'
    },
    {
      name: 'ここは【場所[ばしょ]】ですか？',
      short: 'ここは～ですか',
      arti: 'apakah ini (tempat)? / ini di mana?',
      inti: 'Menanyakan atau memastikan **tempat kamu berada sekarang**, misalnya saat pengumuman nama stasiun kurang jelas.',
      rumus: [['=ここは', '+', '（Tempat）', '+', '=ですか？'], ['=ここは', '+', '=どこ', '+', '=ですか？']],
      rumusNote: 'どこ = di mana (kata tanya tempat)',
      jelas: [
        '「ここは、どこですか」 = “Ini di mana?”. Kata tanyanya **どこ**.',
        'Kalau sudah punya dugaan, sebut nama tempatnya: 「ここは、新[しん]みなと駅[えき]ですか」 = “Apakah ini Stasiun Shin-Minato?”. Jawab 「はい、そうです」 atau 「いいえ、違[ちが]います」.',
        'Awali dengan 「すみません」 saat bertanya kepada orang yang tidak kamu kenal.'
      ],
      contoh: [
        { jp: 'すみません、{ここは、どこですか}。', id: 'Permisi, ini di mana?' },
        { jp: 'A：すみません、{ここは、新[しん]みなと駅[えき]ですか}。\nB：はい、そうです。', id: 'A: Permisi, apakah ini Stasiun Shin-Minato?\nB: Ya, benar.' },
        { jp: 'A：{ここは、市役所[しやくしょ]ですか}。\nB：いいえ、違[ちが]います。', id: 'A: Apakah ini balai kota?\nB: Bukan.' }
      ],
      awas: [
        'は pada 「ここは」 dibaca “wa”, bukan “ha”.',
        'Pertanyaan 「ここは～ですか」 dijawab 「はい、そうです」 (ya, benar), bukan 「はい、です」.'
      ],
      kw: 'ini di mana tempat sekarang posisi doko koko stasiun'
    },
    {
      name: '【乗[の]り物[もの]】で来[き]ます',
      short: 'で来[き]ます',
      arti: 'datang/pergi dengan (kendaraan)',
      inti: 'Menyebut **alat transportasi** yang dipakai untuk datang atau pergi, dengan で.',
      rumus: [['（Kendaraan）', '+', '=で', '+', '=来[き]ます／行[い]きます']],
      rumusNote: 'Kendaraan = バイク, バス, 電車[でんしゃ], 車[くるま], 自転車[じてんしゃ]',
      jelas: [
        '「バイク{で}来[き]ます」 = “Datang naik motor”. **で** menunjukkan alat atau cara.',
        'Menanyakan: 「何[なに]で来[き]ますか」 = “Datang naik apa?”.',
        'Bisa juga dengan 行[い]きます: 「バスで行[い]きます」 = “Pergi naik bus”.'
      ],
      contoh: [
        { jp: '私[わたし]は、バイク{で}来[き]ます。', id: 'Saya datang naik motor.' },
        { jp: 'A：会社[かいしゃ]まで、何[なに]{で}行[い]きますか。\nB：電車[でんしゃ]{で}行[い]きます。', id: 'A: Ke kantor naik apa?\nB: Naik kereta.' },
        { jp: '友[とも]だちは、車[くるま]{で}来[き]ます。', id: 'Teman saya datang naik mobil.' }
      ],
      awas: [
        'Berjalan kaki tidak memakai で, tetapi 「歩[ある]いて来[き]ます」.',
        'Jangan memakai に untuk alat: ×バスに来[き]ます. Yang benar 「バス**で**来[き]ます」 (bandingkan 「バス**に**乗[の]ります」 = naik bus).'
      ],
      kw: 'naik transportasi bus kereta motor mobil sepeda dengan de kimasu'
    },
    {
      name: '【時間[じかん]／期間[きかん]】かかります',
      short: '～かかります',
      arti: 'memakan waktu (sekian)',
      inti: 'Menyebut **lama waktu** yang dibutuhkan untuk perjalanan atau pekerjaan.',
      rumus: [['（Lama waktu）', '+', '=かかります']],
      rumusNote: 'Lama waktu = 1時間[いちじかん], 5分[ごふん], 1時間半[いちじかんはん] · ぐらい = sekitar',
      jelas: [
        '「1時間半[いちじかんはん]かかります」 = “Memakan waktu satu setengah jam”. Tidak ada partikel di antara lama waktu dan かかります.',
        'Menanyakan lamanya: 「どのぐらいかかりますか」 = “Kira-kira berapa lama?”. **ぐらい** = “sekitar”.',
        'Satuan: ～時間[じかん] (jam), ～分[ふん] (menit). 半[はん] = setengah.'
      ],
      contoh: [
        { jp: '家[うち]から会社[かいしゃ]まで、1時間半[いちじかんはん]{かかります}。', id: 'Dari rumah ke kantor memakan waktu satu setengah jam.' },
        { jp: 'A：駅[えき]まで、どのぐらい{かかります}か。\nB：5分[ごふん]ぐらい{かかります}。', id: 'A: Ke stasiun kira-kira berapa lama?\nB: Sekitar 5 menit.' },
        { jp: '電車[でんしゃ]で、1時間[いちじかん]ぐらい{かかります}。', id: 'Naik kereta, sekitar 1 jam.' }
      ],
      awas: [
        'Jangan menyisipkan に: ×1時間[いちじかん]にかかります. Cukup 「1時間[いちじかん]かかります」.',
        'Bedakan 〜時[じ] (pukul) dan 〜時間[じかん] (durasi): 3時[さんじ] = pukul 3, 3時間[さんじかん] = 3 jam.'
      ],
      kw: 'lama waktu berapa jam menit perjalanan sekitar kakarimasu dono gurai'
    },
    {
      name: '【場所[ばしょ]】で【乗[の]り物[もの]】に乗[の]ります／を降[お]ります',
      short: 'に乗[の]ります／を降[お]ります',
      arti: 'naik (kendaraan) di (tempat) / turun dari (kendaraan) di (tempat)',
      inti: 'Menyebut **tempat naik dan turun**: tempatnya **で**, kendaraan yang dinaiki **に**, kendaraan yang ditinggalkan **を**.',
      rumus: [['（Tempat）', '+', '=で', '+', '（Kendaraan）', '+', '=に', '+', '=乗[の]ります'], ['（Tempat）', '+', '=で', '+', '（Kendaraan）', '+', '=を', '+', '=降[お]ります']],
      rumusNote: 'Naik: に乗[の]ります · Turun: を降[お]ります',
      jelas: [
        '「バスセンターで、バス{を}降[お]ります」 = “Turun dari bus di terminal bus”.',
        '「ここから、12番[じゅうにばん]のバス{に}乗[の]ります」 = “Dari sini, naik bus nomor 12”.',
        'Tempat naik dan turun memakai **で** karena itu tempat terjadinya tindakan (Bab 8).'
      ],
      contoh: [
        { jp: 'ここから、12番[じゅうにばん]のバス{に乗[の]ります}。', id: 'Dari sini, naik bus nomor 12.' },
        { jp: 'バスセンターで、バス{を降[お]ります}。', id: 'Turun dari bus di terminal bus.' },
        { jp: 'A：どこで、電車[でんしゃ]{を降[お]ります}か。\nB：新[しん]みなと駅[えき]で、{降[お]ります}。', id: 'A: Turun dari kereta di mana?\nB: Turun di Stasiun Shin-Minato.' }
      ],
      awas: [
        'Naik memakai **に**: ×バスを乗[の]ります. Turun memakai **を**: ×バスに降[お]ります. Jangan terbalik.',
        'Tempat naik dan turun memakai **で**, bukan に: ×バスセンターにバスを降[お]ります.'
      ],
      kw: 'naik turun bus kereta halte stasiun noru oriru terminal'
    },
    {
      name: '【場所[ばしょ]】から【場所[ばしょ]】まで',
      short: 'から～まで',
      arti: 'dari (tempat) sampai (tempat)',
      inti: 'Menyebut **titik awal** dan **titik akhir** perjalanan.',
      rumus: [['（Tempat 1）', '+', '=から', '+', '（Tempat 2）', '+', '=まで']],
      rumusNote: 'Pola yang sama dipakai untuk waktu: 12時[じゅうにじ]から1時[いちじ]まで (Bab 9)',
      jelas: [
        '「ここから新[しん]みなと駅[えき]まで、電車[でんしゃ]に乗[の]ります」 = “Dari sini sampai Stasiun Shin-Minato, naik kereta”.',
        'Bisa digabung dengan lama waktu: 「家[うち]から会社[かいしゃ]まで、1時間[いちじかん]かかります」.',
        'Boleh dipakai sendiri-sendiri: 「ここから」 (dari sini), 「駅[えき]まで」 (sampai stasiun).'
      ],
      contoh: [
        { jp: 'ここ{から}新[しん]みなと駅[えき]{まで}、電車[でんしゃ]に乗[の]ります。', id: 'Dari sini sampai Stasiun Shin-Minato, saya naik kereta.' },
        { jp: '家[うち]{から}会社[かいしゃ]{まで}、バスで1時間[いちじかん]かかります。', id: 'Dari rumah sampai kantor, naik bus memakan waktu 1 jam.' },
        { jp: 'A：どこ{から}どこ{まで}、乗[の]りますか。\nB：駅[えき]{から}市役所[しやくしょ]{まで}、乗[の]ります。', id: 'A: Naik dari mana sampai mana?\nB: Naik dari stasiun sampai balai kota.' }
      ],
      awas: [
        '**から** = awal, **まで** = akhir: 「家[うち]から会社[かいしゃ]まで」 = dari rumah sampai kantor. Kalau dibalik, artinya dari kantor sampai rumah.',
        '**まで** hanya menandai titik akhir rute. Kalau hanya menyebut tujuan, pakai **に**: 「会社[かいしゃ]に行[い]きます」.'
      ],
      kw: 'dari sampai awal akhir rute perjalanan kara made stasiun'
    }
  ]
});
