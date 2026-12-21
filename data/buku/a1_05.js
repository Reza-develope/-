/* =====================================================================
   data/buku/a1_05.js — Buku Bunpou Irodori A1 (入門) · Bab 5
   Format penanda & aturan: lihat kepala berkas a22_01.js. Contoh kalimat dibuat sendiri (bukan salinan buku pelajaran).
   Daftar pola mengikuti 内容一覧「文法ノート」resmi Irodori 入門 (Japan Foundation).
   ===================================================================== */
FC.defineBuku('a1', {
  "n": 5,
  "title": "うどんが好[す]きです",
  "arti": "Saya suka udon",
  "topic": "好[す]きな食[た]べ物[もの]",
  "topicArti": "Makanan kesukaan",
  "bisa": [
    "Menyatakan suka dan tidak suka",
    "Menolak makanan dengan halus",
    "Bercerita tentang kebiasaan makan"
  ],
  "pola": [
    {
      "name": "Nが好[す]きです／Nは好[す]きじゃないです",
      "short": "好[す]きです",
      "arti": "suka ~ / tidak suka ~",
      "inti": "Menyatakan **suka** atau **tidak suka**.",
      "rumus": [
        [
          "N",
          "+",
          "=が",
          "+",
          "=好[す]きです"
        ],
        [
          "N",
          "+",
          "=は",
          "+",
          "=好[す]きじゃないです"
        ]
      ],
      "rumusNote": "好[す]き = kata sifat-na; yang disukai ditandai が",
      "jelas": [
        "Yang disukai ditandai **が**: 「うどんが好[す]きです」 = “Saya suka udon”.",
        "Negatif: **好[す]きじゃないです**, biasanya dengan topik **は**. Tanya: 「魚[さかな]、好[す]きですか」."
      ],
      "contoh": [
        {
          "jp": "肉[にく]と野菜[やさい]{が好[す]きです}。",
          "id": "Saya suka daging dan sayur."
        },
        {
          "jp": "魚[さかな]は、{好[す]きじゃないです}。",
          "id": "Saya tidak suka ikan."
        },
        {
          "jp": "A：納豆[なっとう]、好[す]きですか。\nB：いいえ、{好[す]きじゃないです}。",
          "id": "A: Suka natto?\nB: Tidak, tidak suka."
        }
      ],
      "awas": [
        "Yang disukai ditandai **が**, bukan を: ×「うどんを好[す]きです」."
      ],
      "kw": "suka tidak suka makanan"
    },
    {
      "name": "Nはちょっと…",
      "short": "ちょっと…",
      "arti": "agak sulit (menolak halus)",
      "inti": "Cara **menolak halus** tanpa bilang “tidak”.",
      "rumus": [
        [
          "N",
          "+",
          "=は",
          "+",
          "=ちょっと…"
        ]
      ],
      "rumusNote": "Kalimat sengaja dibiarkan menggantung",
      "jelas": [
        "Orang Jepang jarang menolak langsung. Kalimat **sengaja tidak diselesaikan**; lawan bicara paham: “agak sulit bagi saya”.",
        "Cocok untuk menolak makanan, ajakan, atau permintaan dengan sopan."
      ],
      "contoh": [
        {
          "jp": "A：わさび、どうぞ。\nB：わさびは、{ちょっと…}。",
          "id": "A: Silakan wasabi-nya.\nB: Wasabi... agak sulit bagi saya."
        },
        {
          "jp": "お酒[さけ]は、{ちょっと…}。",
          "id": "Minuman keras... agak sulit bagi saya."
        },
        {
          "jp": "A：納豆[なっとう]、食[た]べますか。\nB：納豆[なっとう]は、{ちょっと…}。",
          "id": "A: Mau makan natto?\nB: Natto... agak sulit bagi saya."
        }
      ],
      "awas": [
        "ちょっと… di akhir biasanya sudah berarti **tidak**. Jangan dipaksa lagi."
      ],
      "kw": "menolak halus tidak enak segan"
    },
    {
      "name": "V-ますか？／V-る？",
      "short": "V-ますか",
      "arti": "apakah ~? (sopan / santai)",
      "inti": "Menanyakan kegiatan: bentuk **ます** (sopan), bentuk **kamus** (santai).",
      "rumus": [
        [
          "V-ます",
          "+",
          "=か"
        ],
        [
          "V（bentuk kamus）",
          "+",
          "=？"
        ]
      ],
      "rumusNote": "Bentuk kamus untuk teman akrab",
      "tabel": [
        {
          "judul": "Bentuk ます dan kamus",
          "kepala": [
            "Arti",
            "ます",
            "Kamus"
          ],
          "baris": [
            [
              "makan",
              "食[た]べます",
              "食[た]べる"
            ],
            [
              "minum",
              "飲[の]みます",
              "飲[の]む"
            ],
            [
              "melihat",
              "見[み]ます",
              "見[み]る"
            ]
          ]
        }
      ],
      "jelas": [
        "**V-ます** = bentuk sopan; tambah **か** jadi pertanyaan: 「お茶[ちゃ]、飲[の]みますか」.",
        "Ke teman dekat pakai **bentuk kamus** dengan nada naik: 「何[なに]、飲[の]む？」."
      ],
      "contoh": [
        {
          "jp": "お茶[ちゃ]、{飲[の]みますか}。",
          "id": "Mau minum teh?"
        },
        {
          "jp": "A：朝[あさ]ご飯[はん]、{食[た]べますか}。\nB：はい、食[た]べます。",
          "id": "A: Apakah kamu sarapan?\nB: Ya, saya sarapan."
        },
        {
          "jp": "何[なに]、{飲[の]む}？",
          "id": "Minum apa? (santai)"
        }
      ],
      "awas": [
        "Jangan pakai bentuk kamus ke orang yang baru dikenal atau atasan; terdengar kasar."
      ],
      "kw": "tanya kegiatan sopan santai kamus"
    },
    {
      "name": "NをV-ます",
      "short": "をV-ます",
      "arti": "melakukan ~ (objek)",
      "inti": "Partikel **を** menandai **objek** kata kerja.",
      "rumus": [
        [
          "N",
          "+",
          "=を",
          "+",
          "V-ます"
        ]
      ],
      "rumusNote": "を dibaca “o”",
      "jelas": [
        "**を** (dibaca **o**) menunjuk benda yang dikenai tindakan: 「シリアルを食[た]べます」.",
        "Di percakapan を sering **dihilangkan**, tapi di tulisan tetap dipakai."
      ],
      "contoh": [
        {
          "jp": "パン{を}食[た]べます。",
          "id": "Saya makan roti."
        },
        {
          "jp": "コーヒー{を}飲[の]みます。",
          "id": "Saya minum kopi."
        },
        {
          "jp": "テレビ{を}見[み]ます。",
          "id": "Saya menonton TV."
        }
      ],
      "awas": [
        "Kata kerja selalu di **akhir** kalimat: ×「食[た]べます パンを」."
      ],
      "kw": "objek makan minum partikel wo"
    },
    {
      "name": "V-ません／V-ないです",
      "short": "V-ません",
      "arti": "tidak ~ (kata kerja)",
      "inti": "Bentuk **negatif** kata kerja: ません (sopan) atau ないです (lisan).",
      "rumus": [
        [
          "V-ます → V-",
          "+",
          "=ません"
        ],
        [
          "V（bentuk nai）",
          "+",
          "=ないです"
        ]
      ],
      "rumusNote": "Keduanya sopan; ないです lebih lisan",
      "tabel": [
        {
          "judul": "Positif dan negatif",
          "kepala": [
            "Arti",
            "ます",
            "ません",
            "ないです"
          ],
          "baris": [
            [
              "makan",
              "食[た]べます",
              "食[た]べません",
              "食[た]べないです"
            ],
            [
              "minum",
              "飲[の]みます",
              "飲[の]みません",
              "飲[の]まないです"
            ],
            [
              "melihat",
              "見[み]ます",
              "見[み]ません",
              "見[み]ないです"
            ]
          ]
        }
      ],
      "jelas": [
        "**ます → ません**: 「朝[あさ]ご飯[はん]は、食[た]べません」 = “Saya tidak sarapan”.",
        "Versi lisan **ないです**: 食[た]べないです、飲[の]まないです、見[み]ないです."
      ],
      "contoh": [
        {
          "jp": "朝[あさ]ご飯[はん]は、食[た]べ{ません}。",
          "id": "Saya tidak sarapan."
        },
        {
          "jp": "A：私[わたし]は、コーヒーを飲[の]み{ません}。\nB：私[わたし]も、飲[の]ま{ないです}。",
          "id": "A: Saya tidak minum kopi.\nB: Saya juga tidak minum."
        },
        {
          "jp": "お酒[さけ]は、飲[の]み{ません}。",
          "id": "Saya tidak minum alkohol."
        }
      ],
      "awas": [
        "Kata benda → じゃないです (Bab 3), kata kerja → ません/ないです. Jangan tertukar: ×「食[た]べじゃないです」."
      ],
      "kw": "tidak negatif kata kerja"
    },
    {
      "name": "【いつも／よく】V-ます／あまりV-ません",
      "short": "頻度[ひんど]",
      "arti": "frekuensi (selalu, sering, jarang)",
      "inti": "Keterangan **frekuensi** ditaruh sebelum kata kerja.",
      "rumus": [
        [
          "=いつも／=よく",
          "+",
          "V-ます"
        ],
        [
          "=あまり",
          "+",
          "V-ません"
        ]
      ],
      "rumusNote": "Taruh tepat sebelum kata kerja",
      "tabel": [
        {
          "judul": "Skala frekuensi",
          "kepala": [
            "Kata",
            "Arti",
            "Dipakai dengan"
          ],
          "baris": [
            [
              "いつも",
              "selalu",
              "positif"
            ],
            [
              "よく",
              "sering",
              "positif"
            ],
            [
              "あまり",
              "jarang",
              "negatif"
            ]
          ]
        }
      ],
      "jelas": [
        "「パンをよく食[た]べます」 = “sering makan roti”; lebih sering lagi: **いつも**.",
        "**あまり** harus berpasangan dengan **negatif**: 「あまり食[た]べません」 = “jarang makan”."
      ],
      "contoh": [
        {
          "jp": "パンと卵[たまご]を、{よく}食[た]べます。",
          "id": "Saya sering makan roti dan telur."
        },
        {
          "jp": "朝[あさ]ご飯[はん]は、{あまり}食[た]べません。",
          "id": "Saya jarang sarapan."
        },
        {
          "jp": "{いつも}、コーヒーを飲[の]みます。",
          "id": "Saya selalu minum kopi."
        }
      ],
      "awas": [
        "あまり + positif itu salah: ×「あまり食[た]べます」. Harus あまり食[た]べません."
      ],
      "kw": "selalu sering jarang frekuensi"
    }
  ]
});
