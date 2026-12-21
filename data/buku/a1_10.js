/* =====================================================================
   data/buku/a1_10.js — Buku Bunpou Irodori A1 (入門) · Bab 10
   Format penanda & aturan: lihat kepala berkas a22_01.js. Contoh kalimat dibuat sendiri (bukan salinan buku pelajaran).
   Daftar pola mengikuti 内容一覧「文法ノート」resmi Irodori 入門 (Japan Foundation).
   ===================================================================== */
FC.defineBuku('a1', {
  "n": 10,
  "title": "ホチキス貸[か]してください",
  "arti": "Tolong pinjamkan stapler",
  "topic": "毎日[まいにち]の生活[せいかつ]",
  "topicArti": "Kehidupan sehari-hari",
  "bisa": [
    "Meminta tolong dengan kata kerja bentuk て",
    "Mengulang angka atau barang untuk memastikan tidak salah dengar",
    "Meminjam barang atau menanyakan apakah ada barang yang bisa dipinjam"
  ],
  "pola": [
    {
      "name": "V-てください／V-て／V-てくれる？",
      "short": "V-てください",
      "arti": "tolong ~ (sopan／santai／tanya santai)",
      "inti": "Meminta orang melakukan sesuatu dengan **bentuk て**; makin pendek, makin santai.",
      "rumus": [
        [
          "V-て",
          "+",
          "=ください"
        ],
        [
          "V-て"
        ],
        [
          "V-て",
          "+",
          "=くれる？"
        ]
      ],
      "rumusNote": "V-てください = sopan · V-て saja = santai · V-てくれる？ = santai, berbentuk pertanyaan",
      "tabel": [
        {
          "judul": "Cara membuat bentuk て",
          "kepala": [
            "Akhiran",
            "V-て",
            "Contoh"
          ],
          "baris": [
            [
              "Kel. 1：く",
              "いて",
              "書[か]く → 書[か]いて"
            ],
            [
              "Kel. 1：ぐ",
              "いで",
              "泳[およ]ぐ → 泳[およ]いで"
            ],
            [
              "Kel. 1：す",
              "して",
              "貸[か]す → 貸[か]して"
            ],
            [
              "Kel. 1：う",
              "って",
              "買[か]う → 買[か]って"
            ],
            [
              "Kel. 1：つ",
              "って",
              "待[ま]つ → 待[ま]って"
            ],
            [
              "Kel. 1：る",
              "って",
              "取[と]る → 取[と]って"
            ],
            [
              "Kel. 1：ぶ・む",
              "んで",
              "飲[の]む → 飲[の]んで"
            ],
            [
              "Kel. 2：る",
              "て",
              "食[た]べる → 食[た]べて"
            ],
            [
              "Kel. 3：来[く]る",
              "来[き]て",
              "来[く]る → 来[き]て"
            ],
            [
              "Kel. 3：する",
              "して",
              "する → して"
            ],
            [
              "Khusus：行[い]く",
              "行[い]って",
              "行[い]く → 行[い]って"
            ]
          ]
        }
      ],
      "jelas": [
        "「ちょっと待[ま]ってください」 = “Tolong tunggu sebentar”. Dengan **ください**, kalimat sopan: cocok untuk atasan atau orang yang belum akrab.",
        "Ke teman atau rekan dekat, cukup **V-て**: 「ドア、開[あ]けて」 = “Bukain pintunya”.",
        "**V-てくれる？** = “Bisa tolong ~?”. Santai tapi berbentuk pertanyaan, jadi lebih lembut daripada V-て saja: 「ちょっと、来[き]てくれる？」.",
        "Benda yang diminta ditandai **を**, tapi dalam lisan sering dihilangkan: 「これ、コピーしてください」.",
        "Bentuk て dibuat dari kata kerja menurut **kelompoknya** (lihat tabel)."
      ],
      "contoh": [
        {
          "jp": "すみません、ちょっと、これを持[も]っ{てください}。",
          "id": "Maaf, tolong pegang ini sebentar."
        },
        {
          "jp": "すみません、これ、コピーし{てください}。",
          "id": "Maaf, tolong fotokopi ini."
        },
        {
          "jp": "ここに、名前[なまえ]を書[か]い{てください}。",
          "id": "Tolong tulis nama di sini."
        },
        {
          "jp": "ドア、開[あ]け{て}。",
          "id": "Bukain pintunya."
        },
        {
          "jp": "ちょっと、来[き]{てくれる}？",
          "id": "Bisa datang sebentar?"
        }
      ],
      "awas": [
        "**V-て** saja terdengar seperti **perintah**. Ke atasan atau orang asing selalu pakai **V-てください**.",
        "行[い]く adalah pengecualian: 行[い]って, bukan ×行[い]いて.",
        "Jangan campur dengan 「N、ください」 (Bab 6) yang artinya “minta N”. Di sini yang berada di depan ください adalah **kata kerja bentuk て**."
      ],
      "kw": "tolong minta bentuk te kudasai kureru perintah"
    },
    {
      "name": "Nですね ＜確認[かくにん]＞",
      "short": "Nですね",
      "arti": "~ ya? (memastikan)",
      "inti": "Mengulang **angka atau barang** yang disebut lawan bicara supaya kamu yakin tidak salah dengar.",
      "rumus": [
        [
          "N",
          "+",
          "=です",
          "+",
          "=ね"
        ]
      ],
      "rumusNote": "Ucapkan dengan nada sedikit naik · ね = meminta konfirmasi",
      "tabel": [
        {
          "judul": "Kata bantu hitung yang sering dikonfirmasi",
          "kepala": [
            "Kata",
            "Arti",
            "Contoh"
          ],
          "baris": [
            [
              "～時[じ]",
              "jam",
              "3時[さんじ]"
            ],
            [
              "～分[ふん]",
              "menit (ふん／ぷん)",
              "5分[ごふん]"
            ],
            [
              "～半[はん]",
              "setengah",
              "2時半[にじはん]"
            ],
            [
              "～枚[まい]",
              "lembar (kertas, tiket)",
              "15枚[じゅうごまい]"
            ]
          ]
        }
      ],
      "jelas": [
        "Contoh: A meminta 「チケット、4枚[よんまい]お願[ねが]いします」, lalu B mengulang 「はい、4枚[よんまい]ですね」 = “Baik, 4 lembar ya”.",
        "Dipakai untuk hal yang gampang salah dengar: **angka, jam, jumlah, nama barang**.",
        "Kalau benar, lawan bicara menjawab 「はい、そうです」. Kalau salah, ia akan membetulkan: 「いいえ、5枚[ごまい]です」.",
        "Kalau tidak menangkap sama sekali, minta diulang dulu: 「もう一度[いちど]、お願[ねが]いします」 (Bab 2)."
      ],
      "contoh": [
        {
          "jp": "A：チケットを、4枚[よんまい]お願[ねが]いします。\nB：はい、4枚[よんまい]{ですね}。",
          "id": "A: Tolong tiketnya 4 lembar.\nB: Baik, 4 lembar ya."
        },
        {
          "jp": "A：明日[あした]、6時[ろくじ]に来[き]てください。\nB：6時[ろくじ]{ですね}。わかりました。",
          "id": "A: Besok tolong datang jam 6.\nB: Jam 6 ya. Mengerti."
        },
        {
          "jp": "A：会議[かいぎ]は、3時半[さんじはん]からです。\nB：3時半[さんじはん]{ですね}。",
          "id": "A: Rapatnya mulai jam 3.30.\nB: Jam 3.30 ya."
        },
        {
          "jp": "A：お茶[ちゃ]を、2つお願[ねが]いします。\nB：お茶[ちゃ]、2つ{ですね}。",
          "id": "A: Tolong teh dua.\nB: Teh dua ya."
        },
        {
          "jp": "A：部屋[へや]は、305です。\nB：305{ですね}。",
          "id": "A: Kamarnya nomor 305.\nB: 305 ya."
        }
      ],
      "awas": [
        "Tanpa **ね** (「4枚[よんまい]です」) kalimatnya hanya pernyataan biasa, bukan konfirmasi.",
        "「4枚[よんまい]ですか」 bernuansa bertanya balik (“Benarkah 4 lembar?”), sedangkan 「4枚[よんまい]ですね」 bernuansa mencocokkan: “4 lembar, ya.”"
      ],
      "kw": "konfirmasi memastikan ulang angka jam jumlah desu ne"
    },
    {
      "name": "N、貸[か]してください／N、借[か]りてもいいですか？／N、いいですか？／N、ありますか？",
      "short": "貸[か]して・借[か]りて",
      "arti": "meminjam barang ／ meminta izin memakai ~",
      "inti": "Empat cara **meminjam barang**: minta dipinjami, minta izin meminjam, minta izin memakai, atau bertanya apakah ada.",
      "rumus": [
        [
          "N",
          "+",
          "=貸[か]してください"
        ],
        [
          "N",
          "+",
          "=借[か]りてもいいですか？"
        ],
        [
          "N",
          "+",
          "=いいですか？"
        ],
        [
          "N",
          "+",
          "=ありますか？"
        ]
      ],
      "rumusNote": "N = barang yang ingin dipinjam · pilih sesuai situasi (lihat tabel)",
      "tabel": [
        {
          "judul": "Empat cara meminjam",
          "kepala": [
            "Kalimat",
            "Dipakai ketika"
          ],
          "baris": [
            [
              "貸[か]してください",
              "kamu meminta dipinjami barangnya"
            ],
            [
              "借[か]りてもいいですか？",
              "kamu meminta izin untuk meminjam"
            ],
            [
              "いいですか？",
              "barangnya ada di depan mata, kamu minta izin memakai／mengambil"
            ],
            [
              "ありますか？",
              "kamu bertanya apakah orang itu punya barangnya"
            ]
          ]
        }
      ],
      "jelas": [
        "**貸[か]す** = meminjamkan (sudut pandang pemberi), **借[か]りる** = meminjam (sudut pandang peminjam). Bacaannya sama (か), tapi arahnya berlawanan.",
        "「ボールペン、貸[か]してください」 = “Tolong pinjamkan bolpoin”. Sopan dan langsung ke tujuan.",
        "「借[か]りてもいいですか」 = “Bolehkah saya pinjam?”. Pola **V-てもいいですか** (bolehkah ~?), di sini dengan 借[か]りる → 借[か]りて.",
        "Kalau barangnya tepat di depanmu, cukup tunjuk: 「このいす、いいですか」 = “Kursi ini boleh (dipakai)?”.",
        "Belum tahu apakah orang itu punya? Tanya dulu 「ハサミ、ありますか」, lalu lanjutkan 「貸[か]してください」."
      ],
      "contoh": [
        {
          "jp": "すみません、ボールペン、{貸[か]してください}。",
          "id": "Maaf, tolong pinjamkan bolpoinnya."
        },
        {
          "jp": "すみません、このペン、{借[か]りてもいいですか}。",
          "id": "Maaf, boleh saya pinjam pulpen ini?"
        },
        {
          "jp": "この椅子[いす]、{いいですか}。",
          "id": "Kursi ini boleh (dipakai)?"
        },
        {
          "jp": "傘[かさ]、{ありますか}。",
          "id": "Ada payung?"
        },
        {
          "jp": "A：ハサミ、{ありますか}。\nB：はい、あります。\nA：ちょっと、{貸[か]してください}。",
          "id": "A: Ada gunting?\nB: Ya, ada.\nA: Tolong pinjamkan sebentar."
        }
      ],
      "awas": [
        "貸[か]す ≠ 借[か]りる: 「借[か]りてください」 berarti “silakan **kamu** pinjam” (kamu yang menawarkan), bukan “tolong pinjamkan”.",
        "「N、ありますか」 saja hanya bertanya ada atau tidak. Sambung dengan 「貸[か]してください」 supaya jelas kamu ingin meminjam."
      ],
      "kw": "pinjam meminjamkan boleh izin ada kashite karite pinjamkan"
    }
  ]
});
