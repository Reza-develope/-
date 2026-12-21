/* =====================================================================
   data/buku/a1_09.js — Buku Bunpou Irodori A1 (入門) · Bab 9
   Format penanda & aturan: lihat kepala berkas a22_01.js. Contoh kalimat dibuat sendiri (bukan salinan buku pelajaran).
   Daftar pola mengikuti 内容一覧「文法ノート」resmi Irodori 入門 (Japan Foundation).
   ===================================================================== */
FC.defineBuku('a1', {
  "n": 9,
  "title": "12時[じゅうにじ]から1時[いちじ]まで昼休[ひるやす]みです",
  "arti": "Istirahat siang dari jam 12 sampai jam 1",
  "topic": "毎日[まいにち]の生活[せいかつ]",
  "topicArti": "Kehidupan sehari-hari",
  "bisa": [
    "Menyebut jam kamu melakukan kegiatan sehari-hari",
    "Menyebut rentang waktu “dari ~ sampai ~”",
    "Menyatakan hari atau jam yang cocok untukmu saat membuat janji"
  ],
  "pola": [
    {
      "name": "【時間[じかん]】に V-ます／【時間[じかん]】ごろ V-ます",
      "short": "に／ごろ",
      "arti": "melakukan ~ pada jam ~ ／ sekitar jam ~",
      "inti": "**に** menandai **jam yang tepat**, sedangkan **ごろ** berarti **“sekitar”**.",
      "rumus": [
        [
          "（Jam）",
          "+",
          "=に",
          "+",
          "V-ます"
        ],
        [
          "（Jam）",
          "+",
          "=ごろ",
          "+",
          "V-ます"
        ]
      ],
      "rumusNote": "に = jam tepat · ごろ = sekitar (di bab ini dipakai tanpa に)",
      "tabel": [
        {
          "judul": "Jam yang sering salah baca",
          "kepala": [
            "Jam",
            "Bacaan",
            "Catatan"
          ],
          "baris": [
            [
              "4時[よじ]",
              "よじ",
              "bukan ×よんじ"
            ],
            [
              "7時[しちじ]",
              "しちじ",
              "bukan ×ななじ"
            ],
            [
              "9時[くじ]",
              "くじ",
              "bukan ×きゅうじ"
            ],
            [
              "6時半[ろくじはん]",
              "ろくじはん",
              "半[はん] = setengah (menit ke-30)"
            ],
            [
              "何時[なんじ]",
              "なんじ",
              "jam berapa"
            ]
          ]
        }
      ],
      "jelas": [
        "「7時[しちじ]に起[お]きます」 = “Saya bangun jam 7”. Jam yang tepat → **に**.",
        "「12時[じゅうにじ]ごろ寝[ね]ます」 = “Saya tidur sekitar jam 12”. Untuk “sekitar”, pakai **ごろ** langsung setelah jam.",
        "Tanya: 「何時[なんじ]に起[お]きますか」 = “Bangun jam berapa?”.",
        "**に** hanya dipakai untuk waktu berupa angka (jam, tanggal, hari). Kata seperti 今日[きょう], 毎日[まいにち], 今[いま] **tanpa に**."
      ],
      "contoh": [
        {
          "jp": "毎朝[まいあさ]、6時[ろくじ]{に}起[お]きます。",
          "id": "Setiap pagi saya bangun jam 6."
        },
        {
          "jp": "夜[よる]、10時[じゅうじ]{ごろ}寝[ね]ます。",
          "id": "Malam hari saya tidur sekitar jam 10."
        },
        {
          "jp": "8時[はちじ]{に}、会社[かいしゃ]に行[い]きます。",
          "id": "Jam 8 saya pergi ke kantor."
        },
        {
          "jp": "A：何時[なんじ]{に}、昼[ひる]ご飯[はん]を食[た]べますか。\nB：12時半[じゅうにじはん]{ごろ}食[た]べます。",
          "id": "A: Jam berapa kamu makan siang?\nB: Saya makan sekitar jam 12.30."
        },
        {
          "jp": "日曜日[にちようび]は、9時[くじ]{ごろ}起[お]きます。",
          "id": "Hari Minggu saya bangun sekitar jam 9."
        }
      ],
      "awas": [
        "Tiga jam yang paling sering salah baca: 4時[よじ], 7時[しちじ], 9時[くじ].",
        "Kata waktu seperti 今日[きょう], 毎日[まいにち], 今[いま] **tidak** diberi に: ×今日[きょう]に行[い]きます → 「今日[きょう]行[い]きます」.",
        "Di bab ini ごろ dipakai langsung tanpa に. (Dalam percakapan, 「ごろに」 juga sering terdengar.)"
      ],
      "kw": "jam waktu pukul sekitar bangun tidur kapan ni goro"
    },
    {
      "name": "【時間[じかん]】から【時間[じかん]】まで",
      "short": "から～まで",
      "arti": "dari (waktu) sampai (waktu)",
      "inti": "Menyebut **rentang waktu**: awalnya dengan **から**, akhirnya dengan **まで**.",
      "rumus": [
        [
          "（Waktu 1）",
          "+",
          "=から",
          "+",
          "（Waktu 2）",
          "+",
          "=まで"
        ]
      ],
      "rumusNote": "から = mulai dari · まで = sampai · bisa jam, hari, atau tanggal",
      "tabel": [
        {
          "judul": "Hari dalam seminggu",
          "kepala": [
            "Hari",
            "Bacaan",
            "Arti"
          ],
          "baris": [
            [
              "月曜日[げつようび]",
              "げつようび",
              "Senin"
            ],
            [
              "火曜日[かようび]",
              "かようび",
              "Selasa"
            ],
            [
              "水曜日[すいようび]",
              "すいようび",
              "Rabu"
            ],
            [
              "木曜日[もくようび]",
              "もくようび",
              "Kamis"
            ],
            [
              "金曜日[きんようび]",
              "きんようび",
              "Jumat"
            ],
            [
              "土曜日[どようび]",
              "どようび",
              "Sabtu"
            ],
            [
              "日曜日[にちようび]",
              "にちようび",
              "Minggu"
            ],
            [
              "何曜日[なんようび]",
              "なんようび",
              "hari apa"
            ]
          ]
        }
      ],
      "jelas": [
        "「9時[くじ]から5時[ごじ]まで、仕事[しごと]です」 = “Kerja dari jam 9 sampai jam 5”. Kalimat ditutup です atau kata kerja.",
        "Tidak hanya jam: 「月曜日[げつようび]から金曜日[きんようび]まで」 = “dari Senin sampai Jumat”.",
        "Boleh dipakai sendiri-sendiri: 「9時[くじ]から」 (mulai jam 9), 「5時[ごじ]まで」 (sampai jam 5). Nanti pola ini juga dipakai untuk tempat (「ここから駅[えき]まで」, Bab 13).",
        "Tanya: 「何時[なんじ]から何時[なんじ]までですか」 = “Dari jam berapa sampai jam berapa?”."
      ],
      "contoh": [
        {
          "jp": "1時[いちじ]{から}2時[にじ]{まで}、会議[かいぎ]です。",
          "id": "Rapat dari jam 1 sampai jam 2."
        },
        {
          "jp": "9時[くじ]{から}5時[ごじ]{まで}、仕事[しごと]です。",
          "id": "Saya kerja dari jam 9 sampai jam 5."
        },
        {
          "jp": "月曜日[げつようび]{から}金曜日[きんようび]{まで}、日本語[にほんご]のクラスです。",
          "id": "Ada kelas bahasa Jepang dari Senin sampai Jumat."
        },
        {
          "jp": "A：昼休[ひるやす]みは、何時[なんじ]{から}何時[なんじ]{まで}ですか。\nB：11時半[じゅういちじはん]{から}12時半[じゅうにじはん]{まで}です。",
          "id": "A: Istirahat siang dari jam berapa sampai jam berapa?\nB: Dari jam 11.30 sampai jam 12.30."
        },
        {
          "jp": "店[みせ]は、夜[よる]10時[じゅうじ]{まで}です。",
          "id": "Tokonya (buka) sampai jam 10 malam."
        }
      ],
      "awas": [
        "Jangan terbalik: **から** = awal, **まで** = akhir. 「5時[ごじ]から9時[くじ]まで」 = jam 5 sampai jam 9.",
        "Setelah jam tidak perlu に: ×9時[くじ]にから → cukup 「9時[くじ]から」."
      ],
      "kw": "dari sampai rentang waktu jam hari senin jumat kara made"
    },
    {
      "name": "【日時[にちじ]】がいいです",
      "short": "がいいです",
      "arti": "(hari／jam) ~ lebih cocok",
      "inti": "Menyatakan **hari atau jam yang cocok** untukmu saat menentukan janji.",
      "rumus": [
        [
          "（Hari／Jam）",
          "+",
          "=が",
          "+",
          "=いいです"
        ]
      ],
      "rumusNote": "いいです = baik, cocok · boleh ditambah 私[わたし]は ~ di depannya",
      "jelas": [
        "「私[わたし]は、金曜日[きんようび]がいいです」 = “Bagi saya hari Jumat cocok”. Dipakai untuk memilih di antara beberapa pilihan.",
        "Menanyakan pilihan lawan bicara: 「何曜日[なんようび]がいいですか」, 「何時[なんじ]がいいですか」, atau 「いつがいいですか」 (kapan enaknya?).",
        "Kalau harinya tidak cocok, tolak dengan halus (Bab 5): 「その日[ひ]は、ちょっと…」, lalu usulkan hari lain.",
        "**が** menandai pilihanmu, mirip 「Nが好[す]きです」 (Bab 5)."
      ],
      "contoh": [
        {
          "jp": "私[わたし]は、金曜日[きんようび]{がいいです}。",
          "id": "Bagi saya hari Jumat cocok."
        },
        {
          "jp": "A：何曜日[なんようび]がいいですか。\nB：水曜日[すいようび]{がいいです}。",
          "id": "A: Hari apa yang cocok?\nB: Hari Rabu cocok."
        },
        {
          "jp": "A：何時[なんじ]がいいですか。\nB：6時[ろくじ]{がいいです}。",
          "id": "A: Jam berapa yang cocok?\nB: Jam 6 cocok."
        },
        {
          "jp": "私[わたし]は、朝[あさ]{がいいです}。",
          "id": "Bagi saya pagi hari lebih cocok."
        },
        {
          "jp": "A：土曜日[どようび]は、どうですか。\nB：土曜日[どようび]は、ちょっと…。日曜日[にちようび]{がいいです}。",
          "id": "A: Bagaimana kalau Sabtu?\nB: Sabtu agak sulit… Hari Minggu lebih cocok."
        }
      ],
      "awas": [
        "Gunakan **が** untuk menyebut pilihan: 「金曜日[きんようび]がいいです」. Dengan は (「金曜日[きんようび]はいいです」) nuansanya menjadi “kalau Jumat sih boleh”.",
        "「いいです」 saja bisa berarti “tidak usah, terima kasih”. Sebutkan harinya supaya jelas bahwa kamu menyetujui."
      ],
      "kw": "pilih hari cocok enak kapan janji ga ii"
    }
  ]
});
