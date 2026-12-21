/* =====================================================================
   data/buku/a1_11.js — Buku Bunpou Irodori A1 (入門) · Bab 11
   Format penanda & aturan: lihat kepala berkas a22_01.js. Contoh kalimat dibuat sendiri (bukan salinan buku pelajaran).
   Daftar pola mengikuti 内容一覧「文法ノート」resmi Irodori 入門 (Japan Foundation).
   ===================================================================== */
FC.defineBuku('a1', {
  "n": 11,
  "title": "どんなマンガが好[す]きですか？",
  "arti": "Kamu suka manga seperti apa?",
  "topic": "私[わたし]の好[す]きなこと",
  "topicArti": "Hal-hal yang kusuka",
  "bisa": [
    "Menanyakan dan menjawab hobi",
    "Menanyakan jenis yang disukai, dan mengatakan “tidak terlalu suka”",
    "Menyebut seberapa sering kamu melakukan sesuatu, bersama siapa, dan di mana"
  ],
  "pola": [
    {
      "name": "Nは何[なん]ですか？",
      "short": "何[なん]ですか",
      "arti": "~ itu apa?",
      "inti": "Menanyakan **apa** sesuatu itu: hobi, makanan kesukaan, pekerjaan, dan sebagainya.",
      "rumus": [
        [
          "N",
          "+",
          "=は",
          "+",
          "=何[なん]",
          "+",
          "=ですか？"
        ]
      ],
      "rumusNote": "Dibaca 何[なん] di depan です · dibaca 何[なに] di depan を／が",
      "jelas": [
        "「趣味[しゅみ]は、何[なん]ですか」 = “Hobimu apa?”. Jawab: 「趣味[しゅみ]は、サッカーです」 atau langsung 「サッカーです」.",
        "Bisa dipakai untuk banyak hal: 「好[す]きな食[た]べ物[もの]は、何[なん]ですか」, 「好[す]きな色[いろ]は、何[なん]ですか」.",
        "**何[なん]** = “apa”. Dibaca **なん** sebelum です, dan **なに** sebelum を／が (「何[なに]を食[た]べますか」)."
      ],
      "contoh": [
        {
          "jp": "あなたの趣味[しゅみ]は、{何[なん]ですか}。",
          "id": "Hobimu apa?"
        },
        {
          "jp": "A：好[す]きな食[た]べ物[もの]は、{何[なん]ですか}。\nB：カレーです。",
          "id": "A: Makanan kesukaanmu apa?\nB: Kari."
        },
        {
          "jp": "A：好[す]きな色[いろ]は、{何[なん]ですか}。\nB：青[あお]です。",
          "id": "A: Warna kesukaanmu apa?\nB: Biru."
        },
        {
          "jp": "A：山田[やまだ]さんの趣味[しゅみ]は、{何[なん]ですか}。\nB：サッカーです。",
          "id": "A: Hobi Yamada-san apa?\nB: Sepak bola."
        }
      ],
      "awas": [
        "「何[なん]ですか」 bukan pertanyaan ya-tidak. Jangan dijawab 「はい／いいえ」; sebutkan isinya (「サッカーです」).",
        "Sebelum です, 何[なん] dibaca **なん**, bukan ×なにです."
      ],
      "kw": "apa hobi pertanyaan nan desu ka"
    },
    {
      "name": "どんな N",
      "short": "どんなN",
      "arti": "N yang seperti apa?",
      "inti": "Menanyakan **jenis** sesuatu: “~ yang seperti apa?”.",
      "rumus": [
        [
          "=どんな",
          "+",
          "N"
        ]
      ],
      "rumusNote": "N = olahraga, manga, musik, makanan, dan sebagainya · sering diikuti 「が好[す]きですか」",
      "jelas": [
        "「どんな料理[りょうり]が好[す]きですか」 = “Kamu suka masakan seperti apa?”. **どんな** meminta **jenis** dalam golongan N.",
        "Jawab dengan menyebut jenisnya: 「カレーが好[す]きです」.",
        "どんな langsung di depan kata benda, **tanpa の**: 「どんな人[ひと]ですか」 = “Orangnya seperti apa?”.",
        "Bedakan: **何[なん]** = “apa” (menunjuk satu benda), **どんな＋N** = “jenis N yang bagaimana”."
      ],
      "contoh": [
        {
          "jp": "{どんな}音楽[おんがく]が好[す]きですか。",
          "id": "Kamu suka musik seperti apa?"
        },
        {
          "jp": "{どんな}本[ほん]を読[よ]みますか。",
          "id": "Kamu membaca buku seperti apa?"
        },
        {
          "jp": "A：{どんな}食[た]べ物[もの]が好[す]きですか。\nB：甘[あま]いものが好[す]きです。",
          "id": "A: Kamu suka makanan seperti apa?\nB: Saya suka yang manis."
        },
        {
          "jp": "A：{どんな}映画[えいが]を見[み]ますか。\nB：コメディーをよく見[み]ます。",
          "id": "A: Kamu menonton film seperti apa?\nB: Saya sering menonton komedi."
        },
        {
          "jp": "A：山田[やまだ]さんは、{どんな}人[ひと]ですか。\nB：やさしい人[ひと]です。",
          "id": "A: Yamada-san orangnya seperti apa?\nB: Orangnya baik."
        }
      ],
      "awas": [
        "Jangan menyisipkan の: ×どんなのスポーツ. Langsung 「どんな＋N」.",
        "どんな menanyakan jenis, jadi tidak dijawab dengan 「はい／いいえ」; sebutkan jenis atau contohnya."
      ],
      "kw": "seperti apa jenis macam donna"
    },
    {
      "name": "あまり ナA-じゃないです／イA-くないです ＜程度[ていど]＞",
      "short": "あまり～ない",
      "arti": "tidak terlalu ~",
      "inti": "Melunakkan kalimat negatif: **tidak terlalu ~**.",
      "rumus": [
        [
          "=あまり",
          "+",
          "ナA",
          "+",
          "=じゃないです"
        ],
        [
          "=あまり",
          "+",
          "イA（tanpa い）",
          "+",
          "=くないです"
        ]
      ],
      "rumusNote": "ナ-adjektif → じゃないです · イ-adjektif → い diganti くないです",
      "tabel": [
        {
          "judul": "Bentuk negatif + あまり",
          "kepala": [
            "Tipe",
            "Positif",
            "Negatif"
          ],
          "baris": [
            [
              "ナ",
              "好[す]きです",
              "好[す]きじゃないです"
            ],
            [
              "ナ",
              "きれいです",
              "きれいじゃないです"
            ],
            [
              "イ",
              "高[たか]いです",
              "高[たか]くないです"
            ],
            [
              "イ",
              "おいしいです",
              "おいしくないです"
            ],
            [
              "イ",
              "いいです",
              "よくないです"
            ]
          ]
        }
      ],
      "jelas": [
        "「ゲームは、あまり好[す]きじゃないです」 = “Saya tidak terlalu suka game”. **あまり** hanya dipakai dengan **bentuk negatif**.",
        "Bentuk negatifnya sama dengan Bab 7: ナ-adjektif → **じゃないです**, イ-adjektif → **くないです**. Tinggal menambahkan あまり di depannya.",
        "Lebih lembut daripada 「好[す]きじゃないです」 (tidak suka). Cocok untuk mengatakan tidak suka tanpa menyinggung.",
        "**いい** berubah menjadi **よくない**: 「あまりよくないです」."
      ],
      "contoh": [
        {
          "jp": "ゲームは、{あまり}好[す]き{じゃないです}。",
          "id": "Saya tidak terlalu suka game."
        },
        {
          "jp": "このラーメンは、{あまり}おいし{くないです}。",
          "id": "Ramen ini tidak terlalu enak."
        },
        {
          "jp": "この部屋[へや]は、{あまり}広[ひろ]{くないです}。",
          "id": "Kamar ini tidak terlalu luas."
        },
        {
          "jp": "この町[まち]は、{あまり}にぎやか{じゃないです}。",
          "id": "Kota ini tidak terlalu ramai."
        },
        {
          "jp": "A：この店[みせ]は、高[たか]いですか。\nB：いいえ、{あまり}高[たか]{くないです}。",
          "id": "A: Toko ini mahal?\nB: Tidak, tidak terlalu mahal."
        }
      ],
      "awas": [
        "あまり tidak bisa dipakai dengan kalimat positif: ×あまり好[す]きです. Selalu diikuti bentuk negatif.",
        "いい → **よく**ない, bukan ×いくない."
      ],
      "kw": "tidak terlalu kurang begitu amari negatif kata sifat"
    },
    {
      "name": "【いつも／たいてい／よく／ときどき】V-ます／【あまり／ぜんぜん】V-ません ＜頻度[ひんど]＞",
      "short": "たいてい・ぜんぜん",
      "arti": "frekuensi (selalu … tidak pernah)",
      "inti": "Menyatakan **seberapa sering** kamu melakukan sesuatu; kata keterangannya ditaruh **sebelum kata kerja**.",
      "rumus": [
        [
          "=いつも／たいてい／よく／ときどき",
          "+",
          "V-ます"
        ],
        [
          "=あまり／ぜんぜん",
          "+",
          "V-ません"
        ]
      ],
      "rumusNote": "Makin ke kiri makin sering · ぜんぜん = sama sekali tidak",
      "tabel": [
        {
          "judul": "Seberapa sering?",
          "kepala": [
            "Kata",
            "Arti (perkiraan)"
          ],
          "baris": [
            [
              "いつも",
              "selalu (100%)"
            ],
            [
              "たいてい",
              "biasanya (±80%)"
            ],
            [
              "よく",
              "sering (±70%)"
            ],
            [
              "ときどき",
              "kadang-kadang (±30%)"
            ],
            [
              "あまり～ません",
              "jarang (±10%)"
            ],
            [
              "ぜんぜん～ません",
              "tidak pernah／sama sekali tidak (0%)"
            ]
          ]
        }
      ],
      "jelas": [
        "「日曜日[にちようび]は、たいてい、家[いえ]にいます」 = “Hari Minggu biasanya saya di rumah”.",
        "Letaknya **sebelum kata kerja**: 「よく見[み]ます」, 「ときどき行[い]きます」.",
        "**あまり** dan **ぜんぜん** harus diikuti **bentuk negatif** (V-ません／V-ないです).",
        "Tanya: 「よくスポーツをしますか」 → 「はい、ときどきします」 atau 「いいえ、ぜんぜんしません」."
      ],
      "contoh": [
        {
          "jp": "日曜日[にちようび]は、{たいてい}、家[いえ]にいます。",
          "id": "Hari Minggu biasanya saya di rumah."
        },
        {
          "jp": "{いつも}、7時[しちじ]に起[お]きます。",
          "id": "Saya selalu bangun jam 7."
        },
        {
          "jp": "友[とも]だちと、{ときどき}、映画[えいが]を見[み]ます。",
          "id": "Kadang-kadang saya menonton film dengan teman."
        },
        {
          "jp": "マンガは、{あまり}読[よ]み{ません}。",
          "id": "Saya jarang membaca manga."
        },
        {
          "jp": "料理[りょうり]は、{ぜんぜん}し{ません}。",
          "id": "Saya sama sekali tidak memasak."
        }
      ],
      "awas": [
        "あまり／ぜんぜん + kalimat positif itu salah: ×ぜんぜん食[た]べます. Harus 「ぜんぜん食[た]べません」.",
        "**あまり** = jarang, **ぜんぜん** = tidak pernah. 「あまり行[い]きません」 = jarang pergi; 「ぜんぜん行[い]きません」 = sama sekali tidak pergi."
      ],
      "kw": "sering jarang selalu kadang tidak pernah frekuensi yoku itsumo tokidoki"
    },
    {
      "name": "【人[ひと]】と【場所[ばしょ]】で V-ます",
      "short": "と～で",
      "arti": "melakukan ~ bersama (orang) di (tempat)",
      "inti": "Menyebut **dengan siapa** dan **di mana** kamu melakukan sesuatu.",
      "rumus": [
        [
          "（Orang）",
          "+",
          "=と",
          "+",
          "（Tempat）",
          "+",
          "=で",
          "+",
          "V-ます"
        ]
      ],
      "rumusNote": "と = bersama · で = di (tempat kegiatan, Bab 8)",
      "jelas": [
        "「友[とも]だちと公園[こうえん]でサッカーをします」 = “Saya bermain sepak bola bersama teman di taman”. Orang → **と**, tempat → **で**.",
        "Partikel **と** di sini berarti “**bersama**”, berbeda dari **と** pada 「N1とN2」 (= “dan”, Bab 4).",
        "Urutan orang dan tempat boleh ditukar; yang penting partikelnya tidak tertukar.",
        "Sendirian? Pakai 「一人[ひとり]で」: 「一人[ひとり]で映画[えいが]を見[み]ます」.",
        "Tanya: 「だれと」 (dengan siapa), 「どこで」 (di mana)."
      ],
      "contoh": [
        {
          "jp": "友[とも]だち{と}、公園[こうえん]{で}サッカーをします。",
          "id": "Saya bermain sepak bola dengan teman di taman."
        },
        {
          "jp": "家族[かぞく]{と}、うち{で}ご飯[はん]を食[た]べます。",
          "id": "Saya makan bersama keluarga di rumah."
        },
        {
          "jp": "会社[かいしゃ]の人[ひと]{と}、食堂[しょくどう]{で}、昼[ひる]ご飯[はん]を食[た]べます。",
          "id": "Saya makan siang bersama orang kantor di kantin."
        },
        {
          "jp": "A：だれ{と}、どこ{で}、テニスをしますか。\nB：友[とも]だち{と}、公園[こうえん]{で}します。",
          "id": "A: Main tenis dengan siapa, di mana?\nB: Dengan teman, di taman."
        }
      ],
      "awas": [
        "Jangan tertukar: **と** ikut orang, **で** ikut tempat. ×公園[こうえん]と友[とも]だちでします.",
        "Tempat kegiatan tidak memakai に: ×公園[こうえん]にテニスをします (lihat Bab 8)."
      ],
      "kw": "bersama dengan teman di tempat kegiatan to de dengan siapa"
    }
  ]
});
