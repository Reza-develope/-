/* =====================================================================
   data/buku/a1_18.js — Buku Bunpou Irodori A1 (入門) · Bab 18
   Format penanda & aturan: lihat kepala berkas a22_01.js. Contoh kalimat dibuat sendiri (bukan salinan buku pelajaran).
   Daftar pola mengikuti 内容一覧「文法ノート」resmi Irodori 入門 (Japan Foundation).
   ===================================================================== */
FC.defineBuku('a1', {
  n: 18,
  title: '温泉[おんせん]に入[はい]りたいです',
  arti: 'Saya ingin berendam di onsen',
  topic: '休[やす]みの日[ひ]に',
  topicArti: 'Di hari libur',
  bisa: [
    'Menanyakan dan menjawab apa yang ingin dilakukan di hari libur atau rencana liburan',
    'Menjawab pertanyaan tentang hal yang ingin kamu lakukan di Jepang',
    'Menulis kegiatan di hari libur secara singkat di media sosial',
    'Menceritakan secara sederhana apa yang kamu lakukan dan kesanmu saat bepergian'
  ],
  pola: [
    {
      name: 'V-たいです',
      short: 'V-たいです',
      arti: 'ingin ~',
      inti: 'Mengungkapkan **keinginan sendiri** untuk melakukan sesuatu: “Saya ingin ~”.',
      rumus: [['V（tanpa ます）', '+', '=たいです']],
      rumusNote: '食[た]べます → 食[た]べたいです · 行[い]きます → 行[い]きたいです · します → したいです',
      tabel: [{
        judul: 'Contoh perubahan',
        kepala: ['V-ます', 'V-たいです', 'Arti'],
        baris: [
          ['行[い]きます', '行[い]きたいです', 'ingin pergi'],
          ['食[た]べます', '食[た]べたいです', 'ingin makan'],
          ['見[み]ます', '見[み]たいです', 'ingin melihat'],
          ['買[か]います', '買[か]いたいです', 'ingin membeli'],
          ['入[はい]ります', '入[はい]りたいです', 'ingin masuk／berendam'],
          ['します', 'したいです', 'ingin melakukan']
        ]
      }],
      jelas: [
        'Cara membentuknya: buang **ます**, lalu tambahkan **たいです**. 買[か]います → 買[か]い{たいです}.',
        'Objek boleh ditandai **が** atau **を**: 「ラーメン{が}食[た]べたいです」 dan 「ラーメン{を}食[た]べたいです」 sama-sama benar. Partikel lain (に, で, へ) tidak berubah.',
        'Pertanyaannya: 「日本[にほん]で、何[なに]がしたいですか」 = “Di Jepang, kamu ingin melakukan apa?”.',
        'たいです berperilaku seperti イ-adjektif (Bab 17): negatif 「行[い]きたくないです」 (tidak ingin pergi), lampau 「行[い]きたかったです」 (dulu ingin pergi).'
      ],
      contoh: [
        { jp: '新[あたら]しいスマホが買[か]い{たいです}。', id: 'Saya ingin membeli smartphone baru.' },
        { jp: 'A：日本[にほん]で、何[なに]がし{たいですか}。\nB：富士山[ふじさん]に登[のぼ]り{たいです}。', id: 'A: Di Jepang, kamu ingin melakukan apa?\nB: Saya ingin mendaki Gunung Fuji.' },
        { jp: '今日[きょう]は、ラーメンが食[た]べ{たいです}。', id: 'Hari ini saya ingin makan ramen.' },
        { jp: '来週[らいしゅう]は、友[とも]だちと映画[えいが]を見[み]{たいです}。', id: 'Minggu depan saya ingin menonton film bersama teman.' },
        { jp: 'A：休[やす]みの日[ひ]に、何[なに]がし{たいですか}。\nB：うちでゆっくりし{たいです}。', id: 'A: Di hari libur, kamu ingin melakukan apa?\nB: Saya ingin bersantai di rumah.' }
      ],
      awas: [
        'Untuk **benda** pakai ほしい (Bab 15), untuk **perbuatan** pakai V-たい: ○スマホがほしいです, ○スマホを買[か]いたいです. Jangan: ×スマホをほしいです.',
        'Buang ます dulu: ×行[い]きますたいです → ○行[い]きたいです.',
        'Dalam kalimat pernyataan, V-たいです dipakai untuk keinginan **diri sendiri**. Untuk keinginan orang lain dipakai bentuk lain yang dipelajari nanti.'
      ],
      kw: 'ingin mau keinginan tai ingin melakukan ingin pergi ingin makan ingin membeli bentuk tai'
    },
    {
      name: 'どこかV-ます',
      short: 'どこか',
      arti: 'ke／di suatu tempat',
      inti: 'Menyebut **tempat yang belum ditentukan**: “ke suatu tempat”, “di suatu tempat”. Cocok untuk rencana yang masih samar.',
      rumus: [['=どこか', '+', 'V']],
      rumusNote: 'V = kata kerja gerak atau kegiatan (行[い]きます, 旅行[りょこう]します, 食[た]べます) · に／へ biasanya dihilangkan',
      tabel: [{
        judul: 'どこ・どこか・どこにも',
        kepala: ['Kata', 'Arti', 'Contoh'],
        baris: [
          ['どこ', 'di mana／ke mana', 'どこに行[い]きますか'],
          ['どこか', 'ke／di suatu tempat', 'どこか行[い]きたいです'],
          ['どこにも', 'ke mana pun (negatif)', 'どこにも行[い]きませんでした']
        ]
      }],
      jelas: [
        '「{どこか}旅行[りょこう]したいです」 = “Saya ingin bepergian ke suatu tempat”. Tempatnya belum ditentukan, jadi dipakai **どこか**, bukan nama tempat.',
        'Dengan kata kerja gerak, partikel **に／へ** biasanya dihilangkan: 「どこか行[い]きたいです」. Boleh juga 「どこかに行[い]きたいです」. Untuk tempat melakukan kegiatan pakai **で**: 「どこかで、お茶[ちゃ]を飲[の]みましょう」.',
        'Cocok untuk menanyakan rencana atau mengajak: 「週末[しゅうまつ]、{どこか}行[い]きませんか」 = “Akhir pekan, mau pergi ke suatu tempat?”.',
        'Pola yang sama berlaku untuk **何[なに]か** (“sesuatu”): 「何[なに]か食[た]べたいです」 = “Saya ingin makan sesuatu”.'
      ],
      contoh: [
        { jp: '休[やす]みの日[ひ]は、{どこか}行[い]きたいです。', id: 'Di hari libur, saya ingin pergi ke suatu tempat.' },
        { jp: '来週[らいしゅう]、{どこか}旅行[りょこう]したいです。', id: 'Minggu depan, saya ingin bepergian ke suatu tempat.' },
        { jp: 'A：日曜日[にちようび]、{どこか}行[い]きませんか。\nB：いいですね。海[うみ]に行[い]きましょう。', id: 'A: Hari Minggu, mau pergi ke suatu tempat?\nB: Boleh. Ayo ke pantai.' },
        { jp: 'A：きのう、{どこか}行[い]きましたか。\nB：いいえ、どこにも行[い]きませんでした。', id: 'A: Kemarin, kamu pergi ke suatu tempat?\nB: Tidak, saya tidak pergi ke mana pun.' },
        { jp: '{どこか}で、ご飯[はん]を食[た]べましょう。', id: 'Ayo makan di suatu tempat.' }
      ],
      awas: [
        'Jangan tertukar: **どこ** = “di mana／ke mana” (pertanyaan), **どこか** = “suatu tempat” (belum ditentukan).',
        '**どこか** untuk kalimat positif. Untuk kalimat negatif “tidak ke mana pun” pakai **どこにも** (Bab 17).'
      ],
      kw: 'suatu tempat somewhere dokoka entah di mana belum ditentukan tempat samar rencana nanika sesuatu'
    },
    {
      name: 'S1。あと、S2。',
      short: 'S1。あと、S2。',
      arti: 'dan juga ~ / selain itu ~',
      inti: 'Menambahkan **hal lain** setelah menyebut satu hal. **あと** mirip “dan juga…” dalam obrolan.',
      rumus: [['S1。', '+', '=あと、', '+', 'S2。']],
      rumusNote: 'S = kalimat · あと = menambah hal yang kamu ingat berikutnya, cocok untuk daftar keinginan atau rencana',
      jelas: [
        'Ucapkan satu kalimat, lalu mulai kalimat baru dengan **あと、**: 「京都[きょうと]に行[い]きたいです。{あと}、大阪[おおさか]にも行[い]きたいです」 = “Saya ingin pergi ke Kyoto. Lalu, saya juga ingin ke Osaka.”',
        'Dipakai saat menyebut beberapa keinginan atau hal, satu demi satu, dalam percakapan.',
        'Kalimat kedua sering memakai **も** (juga): 「{あと}、大阪[おおさか]にも行[い]きたいです」.',
        'あと terdengar santai, cocok untuk obrolan sehari-hari.'
      ],
      contoh: [
        { jp: 'ラーメンが食[た]べたいです。{あと}、ぎょうざも食[た]べたいです。', id: 'Saya ingin makan ramen. Selain itu, saya juga ingin makan gyoza.' },
        { jp: '京都[きょうと]に行[い]きたいです。{あと}、大阪[おおさか]にも行[い]きたいです。', id: 'Saya ingin pergi ke Kyoto. Dan juga ke Osaka.' },
        { jp: 'A：休[やす]みの日[ひ]に、何[なに]がしたいですか。\nB：海[うみ]に行[い]きたいです。{あと}、友[とも]だちと映画[えいが]を見[み]たいです。', id: 'A: Di hari libur, kamu ingin melakukan apa?\nB: Saya ingin pergi ke pantai. Lalu, saya ingin menonton film bersama teman.' },
        { jp: '新[あたら]しい靴[くつ]がほしいです。{あと}、かばんもほしいです。', id: 'Saya mau sepatu baru. Selain itu, saya juga mau tas.' },
        { jp: 'A：スーパーで何[なに]を買[か]いますか。\nB：牛乳[ぎゅうにゅう]を買[か]います。{あと}、パンも買[か]います。', id: 'A: Kamu beli apa di supermarket?\nB: Saya beli susu. Lalu, roti juga.' }
      ],
      awas: [
        '**あと、** (menambah) berbeda dengan **あとで** (“nanti／sesudahnya”): 「あとで、行[い]きます」 = “Nanti saya pergi”.',
        'あと menambah hal yang **sejenis**, tanpa urutan waktu. Untuk kejadian yang berurutan, pakai **それから** (pola berikutnya).'
      ],
      kw: 'dan juga selain itu tambahan ato lalu satu lagi menambah daftar keinginan'
    },
    {
      name: '【場所[ばしょ]】へ行[い]きます',
      short: 'へ行[い]きます',
      arti: 'pergi ke (tempat)',
      inti: 'Menyebut **tujuan** perjalanan dengan **へ**: “pergi ke ~”. Artinya sama dengan 「Nに行[い]きます」 (Bab 12), hanya partikelnya berbeda.',
      rumus: [['（Tempat）', '+', '=へ', '+', '=行[い]きます']],
      rumusNote: 'Tempat = 京都[きょうと], 東京[とうきょう], 海[うみ], 国[くに] · へ dibaca “e”',
      jelas: [
        '「来週[らいしゅう]、横浜[よこはま]{へ}行[い]きます」 = “Minggu depan saya pergi ke Yokohama”. **へ** menunjukkan arah atau tujuan.',
        '**へ** sebagai partikel dibaca **え** (bukan “he”). Tulisannya tetap へ.',
        'Dengan kata kerja **行[い]く・来[く]る・帰[かえ]る**, へ dan に boleh dipertukarkan: 「大阪[おおさか]{へ}行[い]きます」 = 「大阪[おおさか]に行[い]きます」.',
        'Bisa digabung dengan V-たい: 「京都[きょうと]{へ}行[い]きたいです」 = “Saya ingin pergi ke Kyoto”.'
      ],
      contoh: [
        { jp: 'ゴールデンウィークに、大阪[おおさか]{へ}行[い]きます。', id: 'Saat Golden Week, saya pergi ke Osaka.' },
        { jp: '来週[らいしゅう]、東京[とうきょう]{へ}行[い]きたいです。', id: 'Minggu depan, saya ingin pergi ke Tokyo.' },
        { jp: 'A：休[やす]みの日[ひ]に、どこ{へ}行[い]きますか。\nB：海[うみ]{へ}行[い]きます。', id: 'A: Di hari libur kamu pergi ke mana?\nB: Saya pergi ke pantai.' },
        { jp: '夏休[なつやす]みに、国[くに]{へ}帰[かえ]ります。', id: 'Saat libur musim panas, saya pulang ke negara saya.' },
        { jp: '今度[こんど]の日曜日[にちようび]、横浜[よこはま]{へ}行[い]きましょう。', id: 'Hari Minggu nanti, ayo pergi ke Yokohama.' }
      ],
      awas: [
        '**へ** dibaca **え**, bukan “he”. Menulisnya tetap へ.',
        'Pergi untuk melakukan sesuatu memakai **V-に行[い]きます**, bukan へ: ×映画[えいが]を見[み]へ行[い]きます → ○映画[えいが]を見[み]**に**行[い]きます (Bab 12).',
        'へ dipakai untuk kata kerja gerak (行[い]く, 来[く]る, 帰[かえ]る). Tempat melakukan kegiatan memakai **で** (Bab 8): ×公園[こうえん]へ本[ほん]を読[よ]みます.'
      ],
      kw: 'pergi ke tujuan arah e he partikel kyoto kota negara pulang ikimasu he'
    },
    {
      name: 'S1。それから、S2。',
      short: 'それから',
      arti: 'lalu / setelah itu ~',
      inti: 'Menyambung **kejadian yang berurutan** saat bercerita: “Pertama ~. Lalu ~.”',
      rumus: [['S1。', '+', '=それから、', '+', 'S2。']],
      rumusNote: 'それから = lalu, setelah itu (urutan waktu) · biasanya dipakai untuk kejadian yang sudah dilakukan atau rencana',
      jelas: [
        'Setelah satu kejadian, tulis **それから、** lalu kejadian berikutnya sesuai urutan waktu: 「友[とも]だちに会[あ]いました。{それから}、映画[えいが]を見[み]ました」 = “Saya bertemu teman. Lalu, saya menonton film.”',
        'Urutannya penting: kejadian yang terjadi lebih dulu disebut lebih dulu.',
        'Cocok untuk bercerita tentang hari libur di obrolan atau media sosial, baik lampau (～ました) maupun rencana (～ます).',
        'Dibanding **あと** (menambah hal sejenis tanpa urutan), **それから** menunjukkan **urutan waktu**.'
      ],
      contoh: [
        { jp: '昼[ひる]まで寝[ね]ました。{それから}、買[か]い物[もの]に行[い]きました。', id: 'Saya tidur sampai siang. Lalu, saya pergi belanja.' },
        { jp: '船[ふね]に乗[の]りました。{それから}、島[しま]で昼[ひる]ご飯[はん]を食[た]べました。', id: 'Saya naik kapal. Lalu, saya makan siang di pulau.' },
        { jp: 'A：きのう、何[なに]をしましたか。\nB：友[とも]だちに会[あ]いました。{それから}、映画[えいが]を見[み]ました。', id: 'A: Kemarin kamu melakukan apa?\nB: Saya bertemu teman. Lalu, saya menonton film.' },
        { jp: '朝[あさ]、公園[こうえん]を歩[ある]きました。{それから}、コーヒーを飲[の]みました。', id: 'Pagi hari, saya jalan-jalan di taman. Lalu, saya minum kopi.' },
        { jp: 'あしたは、7時[しちじ]に起[お]きます。{それから}、ジョギングをします。', id: 'Besok, saya bangun jam 7. Lalu, saya jogging.' }
      ],
      awas: [
        'それから hanya menyambung **urutan waktu**, bukan sebab-akibat. Untuk “jadi／karena itu” ada kata lain yang dipelajari nanti.',
        'Jangan tertukar dengan **それに** (pola berikutnya): それから = urutan waktu, それに = menambah kesan tentang hal yang sama.'
      ],
      kw: 'lalu setelah itu kemudian urutan waktu sorekara berikutnya cerita kegiatan'
    },
    {
      name: 'S1。それに、S2。／S1。でも、S2。',
      short: 'それに／でも',
      arti: 'lagi pula ~ / tetapi ~',
      inti: 'Menyambung **kesan**: **それに** menambah kesan yang searah, **でも** membalik arah kesan (“tetapi”).',
      rumus: [['S1。', '+', '=それに、', '+', 'S2。'], ['S1。', '+', '=でも、', '+', 'S2。']],
      rumusNote: 'それに = menumpuk kesan yang searah (bagus + bagus) · でも = kesan yang berlawanan (bagus ↔ kurang bagus)',
      tabel: [{
        judul: 'Penghubung kalimat di bab ini',
        kepala: ['Kata', 'Fungsi'],
        baris: [
          ['あと', 'menambah hal lain (keinginan, rencana)'],
          ['それから', 'urutan waktu: “lalu, setelah itu”'],
          ['それに', 'menumpuk kesan searah: “lagi pula”'],
          ['でも', 'membalik arah: “tetapi”']
        ]
      }],
      jelas: [
        '**それに**: menambah kesan yang sejalan dengan kalimat pertama. 「このホテルは、きれいでした。{それに}、安[やす]かったです」 = “Hotel ini bersih. Lagi pula, murah.”',
        '**でも**: kesan yang berlawanan. 「ホテルは、きれいでした。{でも}、ちょっとせまかったです」 = “Hotelnya bersih. Tetapi agak sempit.”',
        'Keduanya biasa dipakai untuk menyampaikan kesan, jadi kalimatnya sering berbentuk kata sifat lampau (Bab 17): ～かったです／～でした.'
      ],
      contoh: [
        { jp: 'このホテルは、きれいでした。{それに}、安[やす]かったです。', id: 'Hotel ini bersih. Lagi pula, harganya murah.' },
        { jp: '旅行[りょこう]は、楽[たの]しかったです。{それに}、料理[りょうり]もおいしかったです。', id: 'Perjalanannya menyenangkan. Lagi pula, makanannya juga enak.' },
        { jp: 'ホテルは、新[あたら]しかったです。{でも}、ちょっとせまかったです。', id: 'Hotelnya baru. Tetapi agak sempit.' },
        { jp: 'A：日本[にほん]のラーメンは、どうでしたか。\nB：おいしかったです。{でも}、ちょっと多[おお]かったです。', id: 'A: Bagaimana ramen Jepang?\nB: Enak. Tetapi porsinya agak kebanyakan.' },
        { jp: 'きのうは、天気[てんき]がよかったです。{でも}、どこにも行[い]きませんでした。', id: 'Kemarin cuacanya bagus. Tetapi saya tidak pergi ke mana pun.' },
        { jp: 'この店[みせ]は、安[やす]いです。{それに}、おいしいです。', id: 'Toko ini murah. Lagi pula, enak.' }
      ],
      awas: [
        'Jangan pakai それに untuk kesan yang berlawanan. 「おいしかったです。それに、高[たか]かったです」 terdengar janggal; pakai **でも**.',
        'Jangan tertukar dengan **それから** (pola sebelumnya): それに = menambah kesan, それから = urutan waktu.'
      ],
      kw: 'lagi pula selain itu tetapi tapi kesan sorenni demo kontras tambahan hotel makanan'
    }
  ]
});
