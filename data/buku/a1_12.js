/* =====================================================================
   data/buku/a1_12.js — Buku Bunpou Irodori A1 (入門) · Bab 12
   Format penanda & aturan: lihat kepala berkas a22_01.js. Contoh kalimat dibuat sendiri (bukan salinan buku pelajaran).
   Daftar pola mengikuti 内容一覧「文法ノート」resmi Irodori 入門 (Japan Foundation).
   ===================================================================== */
FC.defineBuku('a1', {
  "n": 12,
  "title": "いっしょに飲[の]みに行[い]きませんか？",
  "arti": "Mau pergi minum bersama?",
  "topic": "私[わたし]の好[す]きなこと",
  "topicArti": "Hal-hal yang kusuka",
  "bisa": [
    "Memberi tahu dan menanyakan acara: kapan dan di mana",
    "Mengajak orang dan menanggapi ajakan",
    "Mengatakan pergi ke suatu tempat atau acara untuk melakukan sesuatu"
  ],
  "pola": [
    {
      "name": "【日時[にちじ]】に【場所[ばしょ]】で【イベント】があります",
      "short": "で～があります",
      "arti": "pada (waktu) di (tempat) ada (acara)",
      "inti": "Memberi tahu **acara** yang diadakan: kapan, di mana, dan acara apa.",
      "rumus": [
        [
          "（Waktu）",
          "+",
          "=に",
          "+",
          "（Tempat）",
          "+",
          "=で",
          "+",
          "（Acara）",
          "+",
          "=が",
          "+",
          "=あります"
        ]
      ],
      "rumusNote": "Acara = お祭[まつ]り, パーティー, コンサート, 会議[かいぎ], dan sebagainya",
      "tabel": [
        {
          "judul": "Tanggal yang sering salah baca",
          "kepala": [
            "Tanggal",
            "Bacaan",
            "Tanggal",
            "Bacaan"
          ],
          "baris": [
            [
              "1日[ついたち]",
              "ついたち",
              "6日[むいか]",
              "むいか"
            ],
            [
              "2日[ふつか]",
              "ふつか",
              "7日[なのか]",
              "なのか"
            ],
            [
              "3日[みっか]",
              "みっか",
              "8日[ようか]",
              "ようか"
            ],
            [
              "4日[よっか]",
              "よっか",
              "9日[ここのか]",
              "ここのか"
            ],
            [
              "5日[いつか]",
              "いつか",
              "10日[とおか]",
              "とおか"
            ],
            [
              "14日[じゅうよっか]",
              "じゅうよっか",
              "20日[はつか]",
              "はつか"
            ],
            [
              "24日[にじゅうよっか]",
              "にじゅうよっか",
              "何日[なんにち]",
              "なんにち"
            ]
          ]
        },
        {
          "judul": "Bulan: tiga yang sering salah",
          "kepala": [
            "Bulan",
            "Bacaan",
            "Catatan"
          ],
          "baris": [
            [
              "4月[しがつ]",
              "しがつ",
              "bukan ×よんがつ"
            ],
            [
              "7月[しちがつ]",
              "しちがつ",
              "bukan ×なながつ"
            ],
            [
              "9月[くがつ]",
              "くがつ",
              "bukan ×きゅうがつ"
            ]
          ]
        }
      ],
      "jelas": [
        "「日曜日[にちようび]に、公園[こうえん]でお祭[まつ]りがあります」 = “Hari Minggu ada festival di taman”.",
        "Untuk **acara** yang diadakan di suatu tempat, tempatnya diberi **で**. Untuk benda yang sekadar “ada” di tempat itu, tempatnya **に** (Bab 7): 「公園[こうえん]にベンチがあります」.",
        "Waktu memakai **に** bila berupa hari, tanggal, atau jam (「5月[ごがつ]3日[みっか]に」). Kata seperti 今日[きょう], 明日[あした], 来週[らいしゅう] tanpa に.",
        "Sering ditambah **ね** ketika menyebut info yang sama-sama diketahui: 「来週[らいしゅう]、夏祭[なつまつ]りがありますね」 = “Minggu depan ada festival musim panas ya”.",
        "Tanggal: **～月[がつ]** (bulan) + **～日[にち]** (hari), misalnya 5月[ごがつ]3日[みっか]. Tanggal 1–10, 14, 20, dan 24 punya bacaan khusus (lihat tabel)."
      ],
      "contoh": [
        {
          "jp": "日曜日[にちようび]{に}、公園[こうえん]{で}、お祭[まつ]り{があります}。",
          "id": "Hari Minggu ada festival di taman."
        },
        {
          "jp": "土曜日[どようび]{に}、会社[かいしゃ]{で}、パーティー{があります}。",
          "id": "Hari Sabtu ada pesta di kantor."
        },
        {
          "jp": "来週[らいしゅう]、駅[えき]の前[まえ]{で}、コンサート{があります}ね。",
          "id": "Minggu depan ada konser di depan stasiun ya."
        },
        {
          "jp": "10月[じゅうがつ]10日[とおか]{に}、学校[がっこう]{で}、バザー{があります}。",
          "id": "Pada tanggal 10 Oktober ada bazar di sekolah."
        }
      ],
      "awas": [
        "Tempat acara = **で**, bukan に: ×公園[こうえん]にお祭[まつ]りがあります (kurang tepat).",
        "Acara bukan makhluk hidup, jadi selalu **あります**, bukan います."
      ],
      "kw": "acara festival ada diadakan tanggal bulan tempat kapan matsuri"
    },
    {
      "name": "Nに行[い]きます",
      "short": "に行[い]きます",
      "arti": "pergi ke ~",
      "inti": "Menyatakan **tujuan pergi**, berupa tempat atau acara, dengan **に**.",
      "rumus": [
        [
          "（Tempat／Acara）",
          "+",
          "=に",
          "+",
          "=行[い]きます"
        ]
      ],
      "rumusNote": "に = tujuan · untuk tempat, に boleh diganti へ (dibaca “e”), akan dibahas di bab selanjutnya",
      "jelas": [
        "「明日[あした]のパーティーに行[い]きます」 = “Besok saya pergi ke pesta”. Tujuan bisa **acara** (パーティー, お祭[まつ]り, コンサート) atau **tempat** (駅[えき], 会社[かいしゃ]).",
        "Tanya: 「どこに行[い]きますか」 (pergi ke mana?), 「いつ行[い]きますか」 (kapan pergi?).",
        "Pola yang sama berlaku untuk **来[き]ます** (datang ke): 「会社[かいしゃ]に来[き]ます」.",
        "Jangan campur dengan pola 5: 「**N**に行[い]きます」 = pergi ke N; 「**V**に行[い]きます」 = pergi untuk melakukan V."
      ],
      "contoh": [
        {
          "jp": "明日[あした]のパーティー{に行[い]きます}。",
          "id": "Besok saya pergi ke pesta."
        },
        {
          "jp": "日曜日[にちようび]、お祭[まつ]り{に行[い]きます}。",
          "id": "Hari Minggu saya pergi ke festival."
        },
        {
          "jp": "A：どこ{に行[い]きます}か。\nB：駅[えき]{に行[い]きます}。",
          "id": "A: Pergi ke mana?\nB: Pergi ke stasiun."
        },
        {
          "jp": "来週[らいしゅう]、コンサート{に行[い]きます}。",
          "id": "Minggu depan saya pergi ke konser."
        }
      ],
      "awas": [
        "Tujuan pakai **に**, bukan で: ×駅[えき]で行[い]きます. (で = tempat kegiatan atau kendaraan.)",
        "Jangan tertukar dengan 「に行[い]きます」 milik kata kerja (pola 5): 「パーティーに行[い]きます」 vs 「食[た]べに行[い]きます」."
      ],
      "kw": "pergi ke tujuan acara tempat ni ikimasu"
    },
    {
      "name": "V-ませんか？",
      "short": "V-ませんか",
      "arti": "maukah ~? (ajakan sopan)",
      "inti": "Mengajak orang dengan **sopan**: “Maukah kamu ~?”.",
      "rumus": [
        [
          "V-ません",
          "+",
          "=か？"
        ]
      ],
      "rumusNote": "Pertanyaan negatif terdengar lebih halus daripada V-ますか",
      "jelas": [
        "「いっしょに行[い]きませんか」 = “Mau pergi bersama?”. Secara harfiah “tidakkah kamu pergi?”, sehingga lawan bicara mudah menolak tanpa canggung.",
        "Biasanya ditemani **いっしょに** (bersama) dan kata waktu: 「今度[こんど]の日曜日[にちようび]、いっしょに映画[えいが]を見[み]ませんか」.",
        "Menerima: 「いいですね」, 「ぜひ」, atau 「はい、行[い]きます」. Menolak halus: 「すみません、ちょっと…」 (Bab 5) + alasan.",
        "Bandingkan: **V-ますか** = menanyakan fakta (“apakah kamu pergi?”), **V-ませんか** = mengajak."
      ],
      "contoh": [
        {
          "jp": "いっしょに、昼[ひる]ご飯[はん]を食[た]べ{ませんか}。",
          "id": "Mau makan siang bersama?"
        },
        {
          "jp": "今度[こんど]の日曜日[にちようび]、いっしょに映画[えいが]を見[み]{ませんか}。",
          "id": "Hari Minggu nanti, mau nonton film bersama?"
        },
        {
          "jp": "A：いっしょに、お茶[ちゃ]を飲[の]み{ませんか}。\nB：いいですね。ぜひ。",
          "id": "A: Mau minum teh bersama?\nB: Boleh. Tentu saja."
        },
        {
          "jp": "A：土曜日[どようび]、いっしょにテニスをし{ませんか}。\nB：すみません、土曜日[どようび]は、ちょっと…。",
          "id": "A: Hari Sabtu, mau main tenis bersama?\nB: Maaf, hari Sabtu agak sulit…"
        }
      ],
      "awas": [
        "Menerima ajakan bukan 「はい、行[い]きません」 (itu = “tidak pergi”). Terima dengan 「はい、行[い]きます」 atau 「いいですね」.",
        "ませんか untuk **mengajak**. Untuk meminta orang melakukan sesuatu pakai V-てください (Bab 10)."
      ],
      "kw": "ajak ajakan mau bersama ikut imasen ka"
    },
    {
      "name": "V-ましょう",
      "short": "V-ましょう",
      "arti": "ayo ~ ／ mari ~",
      "inti": "Mengajak dengan lebih tegas, atau menyetujui ajakan: **“Ayo ~!”**",
      "rumus": [
        [
          "V（tanpa ます）",
          "+",
          "=ましょう"
        ]
      ],
      "rumusNote": "行[い]きます → 行[い]きましょう · 食[た]べます → 食[た]べましょう · します → しましょう",
      "jelas": [
        "「いっしょに行[い]きましょう」 = “Ayo pergi bersama”. Dua fungsi: (1) **mengajak**, (2) **menyetujui ajakan**: 「いいですね。行[い]きましょう」.",
        "**V-ませんか** memberi ruang untuk menolak (lebih halus); **V-ましょう** lebih pasti, seperti sudah sepakat.",
        "Sering dipakai untuk menetapkan rencana: 「じゃあ、7時[しちじ]に会[あ]いましょう」 = “Kalau begitu, ayo bertemu jam 7”.",
        "Cara membentuknya: buang **ます**, tambahkan **ましょう**."
      ],
      "contoh": [
        {
          "jp": "いっしょに、行[い]き{ましょう}。",
          "id": "Ayo pergi bersama."
        },
        {
          "jp": "A：いっしょに、ご飯[はん]を食[た]べませんか。\nB：いいですね。食[た]べ{ましょう}。",
          "id": "A: Mau makan bersama?\nB: Boleh. Ayo makan."
        },
        {
          "jp": "じゃあ、7時[しちじ]に、駅[えき]で会[あ]い{ましょう}。",
          "id": "Kalau begitu, ayo bertemu jam 7 di stasiun."
        },
        {
          "jp": "また来週[らいしゅう]、会[あ]い{ましょう}。",
          "id": "Sampai ketemu lagi minggu depan."
        },
        {
          "jp": "もう12時[じゅうにじ]です。昼[ひる]ご飯[はん]に{しましょう}。",
          "id": "Sudah jam 12. Ayo makan siang."
        }
      ],
      "awas": [
        "Bentuknya ます → **ましょう**, bukan ×ますしょう.",
        "Ditambah か (「行[い]きましょうか」) artinya berubah menjadi tawaran atau usul (“Bagaimana kalau kita pergi?”), bukan lagi “Ayo!”."
      ],
      "kw": "ayo mari ajakan setuju mashou"
    },
    {
      "name": "V-に行[い]きます",
      "short": "V-に行[い]きます",
      "arti": "pergi untuk ~",
      "inti": "Menyatakan **tujuan** pergi: pergi (ke suatu tempat) **untuk melakukan** sesuatu.",
      "rumus": [
        [
          "V（tanpa ます）",
          "+",
          "=に",
          "+",
          "=行[い]きます"
        ]
      ],
      "rumusNote": "食[た]べます → 食[た]べ + に行[い]きます",
      "tabel": [
        {
          "judul": "Membentuk V-に行[い]きます",
          "kepala": [
            "V-ます",
            "Buang ます",
            "V-に行[い]きます"
          ],
          "baris": [
            [
              "食[た]べます",
              "食[た]べ",
              "食[た]べに行[い]きます"
            ],
            [
              "飲[の]みます",
              "飲[の]み",
              "飲[の]みに行[い]きます"
            ],
            [
              "買[か]います",
              "買[か]い",
              "買[か]いに行[い]きます"
            ],
            [
              "見[み]ます",
              "見[み]",
              "見[み]に行[い]きます"
            ],
            [
              "します",
              "し",
              "しに行[い]きます"
            ]
          ]
        }
      ],
      "jelas": [
        "「ラーメンを食[た]べに行[い]きます」 = “Saya pergi makan ramen”. Objeknya tetap ditandai **を**.",
        "Cara membentuk: ambil **bentuk ます**, buang **ます**, lalu tambahkan **に行[い]きます**.",
        "Kata benda kegiatan boleh langsung + に (pola 2): 「買[か]い物[もの]に行[い]きます」, 「散歩[さんぽ]に行[い]きます」.",
        "Bisa digabung dengan ajakan: 「いっしょに飲[の]みに行[い]きませんか」 (judul bab ini) atau 「飲[の]みに行[い]きましょう」.",
        "Kalau tempat tujuan juga disebut: 「新宿[しんじゅく]に、飲[の]みに行[い]きます」 (に dua kali tidak masalah)."
      ],
      "contoh": [
        {
          "jp": "居酒屋[いざかや]に、お酒[さけ]を飲[の]み{に行[い]きます}。",
          "id": "Saya pergi ke izakaya untuk minum."
        },
        {
          "jp": "ラーメンを食[た]べ{に行[い]きます}。",
          "id": "Saya pergi makan ramen."
        },
        {
          "jp": "日曜日[にちようび]に、友[とも]だちと映画[えいが]を見[み]{に行[い]きます}。",
          "id": "Hari Minggu saya pergi menonton film dengan teman."
        },
        {
          "jp": "A：何[なに]をし{に行[い]きます}か。\nB：本[ほん]を買[か]い{に行[い]きます}。",
          "id": "A: Pergi untuk apa?\nB: Pergi untuk membeli buku."
        },
        {
          "jp": "いっしょに、お茶[ちゃ]を飲[の]み{に行[い]きませんか}。",
          "id": "Mau pergi minum teh bersama?"
        }
      ],
      "awas": [
        "Jangan pakai bentuk kamus atau て: ×食[た]べるに行[い]きます, ×食[た]べてに行[い]きます. Yang benar **buang ます**: 食[た]べ**に**行[い]きます.",
        "Objek tetap **を**: 「ラーメン**を**食[た]べに行[い]きます」, bukan ×ラーメンに食[た]べに行[い]きます."
      ],
      "kw": "pergi untuk tujuan makan beli nonton ni ikimasu"
    }
  ]
});
