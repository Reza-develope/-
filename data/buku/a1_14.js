/* =====================================================================
   data/buku/a1_14.js — Buku Bunpou Irodori A1 (入門) · Bab 14
   Format penanda & aturan: lihat kepala berkas a22_01.js. Contoh kalimat dibuat sendiri (bukan salinan buku pelajaran).
   Daftar pola mengikuti 内容一覧「文法ノート」resmi Irodori 入門 (Japan Foundation).
   ===================================================================== */
FC.defineBuku('a1', {
  n: 14,
  title: '大[おお]きな建物[たてもの]ですね',
  arti: 'Gedung yang besar, ya',
  topic: '街[まち]を歩[ある]く',
  topicArti: 'Berjalan di kota',
  bisa: [
    'Menanyakan lokasi toilet, ATM, dan tempat lain saat bepergian',
    'Memberi tahu posisimu lewat telepon',
    'Menyampaikan kesan saat dipandu keliling kota',
    'Memahami papan toko tentang jam buka dan hari libur'
  ],
  pola: [
    {
      name: '【場所[ばしょ]】にN（は）ありますか？',
      short: 'にNはありますか',
      arti: 'di (tempat) ada (N)?',
      inti: 'Menanyakan **apakah ada** suatu tempat atau benda di sekitar. Ini bentuk tanya dari 「～に～があります」 (Bab 7).',
      rumus: [['（Tempat）', '+', '=に', '+', 'N', '+', '=（は）', '+', '=ありますか？']],
      rumusNote: 'Tempat = この近[ちか]く, 駅[えき]の中[なか] · N = コンビニ, トイレ, ATM, 銀行[ぎんこう]',
      jelas: [
        '「この近[ちか]くに、コンビニ{は}ありますか」 = “Apakah di dekat sini ada minimarket?”. **は** menjadikan N sebagai topik yang ditanyakan.',
        'Jawab: 「はい、あります」 atau 「いいえ、ありません」. Kalau ada, sebut lokasinya: 「あそこにあります」.',
        'Benda dan tempat memakai **あります**; orang dan hewan memakai **います** (Bab 8).'
      ],
      contoh: [
        { jp: 'すみません、この近[ちか]くに、コンビニ{はありますか}。', id: 'Permisi, apakah di dekat sini ada minimarket?' },
        { jp: 'A：駅[えき]の中[なか]に、トイレ{はありますか}。\nB：はい、あります。', id: 'A: Apakah di dalam stasiun ada toilet?\nB: Ya, ada.' },
        { jp: 'A：この近[ちか]くに、ATM{はありますか}。\nB：すみません、よくわかりません。', id: 'A: Apakah di dekat sini ada ATM?\nB: Maaf, saya kurang tahu.' }
      ],
      awas: [
        'Menanyakan benda atau tempat memakai **あります**, bukan います: ×コンビニはいますか.',
        'Tempat keberadaan ditandai **に**, bukan で: ×この近[ちか]くでコンビニはありますか.'
      ],
      kw: 'ada di dekat sini apakah konbini toilet atm bank arimasu ka'
    },
    {
      name: 'Nの【位置[いち]】にいます',
      short: 'の位置[いち]にいます',
      arti: 'ada di (posisi) N',
      inti: 'Memberi tahu **posisimu** (atau posisi seseorang) dengan titik acuan, misalnya “di depan gerbang tiket”.',
      rumus: [['N', '+', '=の', '+', '（Posisi）', '+', '=に', '+', '=います']],
      rumusNote: 'Posisi = 前[まえ], 後[うし]ろ, 横[よこ], 上[うえ], 下[した], 中[なか]',
      jelas: [
        '「今[いま]、改札[かいさつ]の前[まえ]{に}います」 = “Sekarang saya ada di depan gerbang tiket”. Berguna untuk memberi tahu posisi lewat telepon.',
        'Urutannya: **titik acuan + の + posisi**. Titik acuan disebut dulu.',
        'Untuk benda memakai あります: 「本[ほん]は、テーブルの上[うえ]にあります」.'
      ],
      contoh: [
        { jp: '今[いま]、改札[かいさつ]の前[まえ]{にいます}。', id: 'Sekarang saya ada di depan gerbang tiket.' },
        { jp: 'A：今[いま]、どこにいますか。\nB：駅[えき]の横[よこ]{にいます}。', id: 'A: Sekarang kamu di mana?\nB: Saya ada di samping stasiun.' },
        { jp: '山田[やまだ]さんは、あの建物[たてもの]の後[うし]ろ{にいます}。', id: 'Yamada ada di belakang gedung itu.' }
      ],
      awas: [
        'Urutan tidak boleh dibalik: 「改札[かいさつ]の前[まえ]」 (di depan gerbang tiket) ≠ ×前[まえ]の改札[かいさつ] (gerbang tiket yang di depan).',
        'Orang memakai **います**; benda memakai **あります**. Untuk dirimu sendiri: ×改札[かいさつ]の前[まえ]にあります.'
      ],
      kw: 'posisi di depan belakang samping atas bawah gerbang tiket telepon imasu'
    },
    {
      name: 'ナA-な Nですね／イA-い Nですね',
      short: 'A-な／A-い Nですね',
      arti: 'N yang (sifat), ya!',
      inti: 'Menyampaikan **kesan** tentang tempat atau benda dengan kata sifat di depan kata benda, diakhiri **ね** untuk mengajak lawan bicara setuju.',
      rumus: [['ナA', '+', '=な', '+', 'N', '+', '=ですね'], ['イA', '+', '=い', '+', 'N', '+', '=ですね']],
      rumusNote: 'ナA = kata sifat-na (にぎやか, きれい, 静[しず]か) · イA = kata sifat-i (広[ひろ]い, 大[おお]きい, 高[たか]い)',
      jelas: [
        '「にぎやか{な}通[とお]りですね」 = “Jalan yang ramai, ya”. Kata sifat-na + **な** + kata benda.',
        '「広[ひろ]い公園[こうえん]ですね」 = “Taman yang luas, ya”. Kata sifat-i langsung di depan kata benda, tanpa tambahan.',
        '**大[おお]きな** dan **小[ちい]さな** adalah bentuk khusus dengan な: 「大[おお]きな建物[たてもの]ですね」 (judul bab ini).'
      ],
      contoh: [
        { jp: 'にぎやか{な}通[とお]り{ですね}。', id: 'Jalan yang ramai, ya.' },
        { jp: '{広[ひろ]い公園[こうえん]ですね}。', id: 'Taman yang luas, ya.' },
        { jp: 'A：{大[おお]きな建物[たてもの]ですね}。\nB：ええ、市役所[しやくしょ]です。', id: 'A: Gedung yang besar, ya.\nB: Iya, itu balai kota.' }
      ],
      awas: [
        'Kata sifat-na **wajib** memakai な: ×にぎやか通[とお]りですね. Kata sifat-i **tidak** memakai な: ×広[ひろ]いな公園[こうえん]ですね.',
        'きれい berakhiran い, tetapi termasuk kata sifat-na: 「きれい**な**花[はな]ですね」.'
      ],
      kw: 'kata sifat na i sebelum kata benda kesan komentar ya ne ramai luas besar'
    }
  ]
});
