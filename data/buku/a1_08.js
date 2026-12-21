/* =====================================================================
   data/buku/a1_08.js — Buku Bunpou Irodori A1 (入門) · Bab 8
   Format penanda & aturan: lihat kepala berkas a22_01.js. Contoh kalimat dibuat sendiri (bukan salinan buku pelajaran).
   Daftar pola mengikuti 内容一覧「文法ノート」resmi Irodori 入門 (Japan Foundation).
   ===================================================================== */
FC.defineBuku('a1', {
  "n": 8,
  "title": "山田[やまだ]さんはどこにいますか？",
  "arti": "Yamada-san ada di mana?",
  "topic": "家[いえ]と職場[しょくば]",
  "topicArti": "Rumah dan tempat kerja",
  "bisa": [
    "Menyebut tempat kamu melakukan suatu kegiatan",
    "Menanyakan dan menjawab di mana seseorang berada",
    "Menyebut letak benda, termasuk “di atas”, “di bawah”, dan “di dalam”"
  ],
  "pola": [
    {
      "name": "【場所[ばしょ]】で V-ます",
      "short": "で V-ます",
      "arti": "melakukan ~ di (tempat)",
      "inti": "Partikel **で** menandai **tempat berlangsungnya suatu kegiatan**.",
      "rumus": [
        [
          "（Tempat）",
          "+",
          "=で",
          "+",
          "V-ます"
        ]
      ],
      "rumusNote": "で = di (tempat kegiatan) · V-ます = kata kerja bentuk sopan",
      "tabel": [
        {
          "judul": "に dan で: jangan tertukar",
          "kepala": [
            "Kata",
            "Dipakai untuk",
            "Contoh"
          ],
          "baris": [
            [
              "に",
              "tempat berada",
              "食堂[しょくどう]にいます"
            ],
            [
              "で",
              "tempat kegiatan",
              "食堂[しょくどう]で食[た]べます"
            ]
          ]
        }
      ],
      "jelas": [
        "「ここで待[ま]ちます」 = “Saya menunggu di sini”. Tempatnya diberi **で**, lalu kata kerjanya.",
        "Pola ini menjawab pertanyaan **「どこで」** (di mana melakukan ~): 「どこで昼[ひる]ご飯[はん]を食[た]べますか」 → 「食堂[しょくどう]で食[た]べます」.",
        "**で** menunjuk tempat **kegiatan**, sedangkan **に** menunjuk tempat **keberadaan** (あります／います). Lihat tabel di atas.",
        "Kata kerjanya bebas, asal bisa dilakukan di tempat itu: 食[た]べます, 買[か]います, 休[やす]みます, 打[う]ち合[あ]わせをします, dan sebagainya."
      ],
      "contoh": [
        {
          "jp": "ここ{で}、待[ま]ちます。",
          "id": "Saya menunggu di sini."
        },
        {
          "jp": "食堂[しょくどう]{で}、昼[ひる]ご飯[はん]を食[た]べます。",
          "id": "Saya makan siang di kantin."
        },
        {
          "jp": "会議室[かいぎしつ]{で}、打[う]ち合[あ]わせをします。",
          "id": "Kami rapat di ruang rapat."
        },
        {
          "jp": "スーパー{で}、野菜[やさい]を買[か]います。",
          "id": "Saya membeli sayur di supermarket."
        },
        {
          "jp": "A：どこ{で}、休[やす]みますか。\nB：休憩室[きゅうけいしつ]{で}、休[やす]みます。",
          "id": "A: Di mana kamu istirahat?\nB: Saya istirahat di ruang istirahat."
        }
      ],
      "awas": [
        "Untuk kegiatan, jangan pakai に: ×食堂[しょくどう]に食[た]べます. Yang benar 「食堂[しょくどう]**で**食[た]べます」.",
        "で juga dipakai untuk kendaraan atau alat (「バスで来[き]ます」, Bab 13). Di bab ini cukup ingat: **で = tempat kegiatan**."
      ],
      "kw": "tempat di melakukan kegiatan partikel de dimana"
    },
    {
      "name": "【人[ひと]】は【場所[ばしょ]】にいます",
      "short": "にいます",
      "arti": "(orang) ada di (tempat)",
      "inti": "Menyatakan **di mana seseorang berada**. **います** dipakai untuk orang dan hewan.",
      "rumus": [
        [
          "（Orang）",
          "+",
          "=は",
          "+",
          "（Tempat）",
          "+",
          "=に",
          "+",
          "=います"
        ]
      ],
      "rumusNote": "は = topik (orang yang dicari) · に = tempat orang itu berada",
      "tabel": [
        {
          "judul": "あります dan います",
          "kepala": [
            "Kata kerja",
            "Dipakai untuk",
            "Contoh"
          ],
          "baris": [
            [
              "あります",
              "benda mati",
              "ペンがあります"
            ],
            [
              "います",
              "orang dan hewan",
              "ケンさんがいます"
            ]
          ]
        }
      ],
      "jelas": [
        "「ミンさんは、事務所[じむしょ]にいます」 = “Min-san ada di kantor”. Orangnya jadi topik (**は**), tempatnya diberi **に**.",
        "Tanya: 「山田[やまだ]さんは、どこにいますか」 = “Yamada-san ada di mana?”. Jawabannya cukup menyebut tempat: 「食堂[しょくどう]にいます」.",
        "Kalau topiknya belum dikenal dan kamu hanya mau bilang “di sana **ada** orang”, pakai が: 「食堂[しょくどう]に田中[たなか]さんがいます」.",
        "Hewan juga pakai います: 「猫[ねこ]は、部屋[へや]にいます」."
      ],
      "contoh": [
        {
          "jp": "ミンさんは、事務所[じむしょ]{にいます}。",
          "id": "Min-san ada di kantor."
        },
        {
          "jp": "部長[ぶちょう]は、会議室[かいぎしつ]{にいます}。",
          "id": "Kepala bagian ada di ruang rapat."
        },
        {
          "jp": "A：田中[たなか]さんは、どこ{にいます}か。\nB：食堂[しょくどう]{にいます}。",
          "id": "A: Tanaka-san ada di mana?\nB: Dia ada di kantin."
        },
        {
          "jp": "猫[ねこ]は、部屋[へや]{にいます}。",
          "id": "Kucingnya ada di kamar."
        },
        {
          "jp": "ケンさんは、今[いま]、トイレ{にいます}。",
          "id": "Ken sekarang ada di toilet."
        }
      ],
      "awas": [
        "Orang dan hewan **tidak** pakai あります: ×田中[たなか]さんは食堂[しょくどう]にあります. Yang benar: **います**.",
        "Tempat keberadaan ditandai **に**, bukan で: ×食堂[しょくどう]でいます."
      ],
      "kw": "orang ada di mana hewan imasu keberadaan"
    },
    {
      "name": "（【人[ひと]】は）いません／いないです",
      "short": "いません",
      "arti": "(orang) tidak ada",
      "inti": "Bentuk negatif います: **orang atau hewan tidak ada** di tempat itu.",
      "rumus": [
        [
          "（Orang）",
          "+",
          "=は",
          "+",
          "=いません"
        ],
        [
          "（Orang）",
          "+",
          "=は",
          "+",
          "=いないです"
        ]
      ],
      "rumusNote": "いません = sopan · いないです = lisan (seperti ありません／ないです di Bab 7)",
      "jelas": [
        "**います → いません**. Bentuk lisan yang lebih santai: **いないです**.",
        "Sering dipakai saat mencari seseorang yang ternyata tidak ada: 「田中[たなか]さんは、いませんね」 = “Tanaka-san tidak ada ya”. **ね** = memastikan atau menyadari sesuatu.",
        "Kalau tempatnya disebut, tetap pakai **に**: 「鈴木[すずき]さんは、事務所[じむしょ]にいません」 = “Suzuki-san tidak ada di kantor”."
      ],
      "contoh": [
        {
          "jp": "田中[たなか]さんは、{いません}。",
          "id": "Tanaka-san tidak ada."
        },
        {
          "jp": "ケンさんは、今[いま]、{いないです}。",
          "id": "Ken sedang tidak ada."
        },
        {
          "jp": "鈴木[すずき]さんは、事務所[じむしょ]に{いません}。",
          "id": "Suzuki-san tidak ada di kantor."
        },
        {
          "jp": "A：リンさんは、いますか。\nB：いいえ、{いません}。",
          "id": "A: Apakah Lin ada?\nB: Tidak, dia tidak ada."
        },
        {
          "jp": "部長[ぶちょう]は、今日[きょう]、{いません}ね。",
          "id": "Kepala bagian hari ini tidak ada ya."
        }
      ],
      "awas": [
        "Orang → **いません**, benda → ありません: ×田中[たなか]さんはありません.",
        "Jawaban “tidak ada” untuk orang: 「いいえ、いません」, bukan ×「いいえ、ありません」."
      ],
      "kw": "orang tidak ada negatif imasen"
    },
    {
      "name": "【もの】は【ここ／そこ／あそこ】にあります",
      "short": "にあります",
      "arti": "(benda) ada di sini／situ／sana",
      "inti": "Menjawab **di mana letak suatu benda**, memakai ここ・そこ・あそこ.",
      "rumus": [
        [
          "（Benda）",
          "+",
          "=は",
          "+",
          "ここ／そこ／あそこ",
          "+",
          "=に",
          "+",
          "=あります"
        ]
      ],
      "rumusNote": "ここ = dekat pembicara · そこ = dekat lawan bicara · あそこ = jauh dari keduanya",
      "jelas": [
        "「ペンは、そこにあります」 = “Pulpennya ada di situ”. Bendanya sudah diketahui, jadi jadi topik (**は**); yang diberi tahu hanya **letaknya**.",
        "Tanya: 「コピー機[き]は、どこにありますか」 → jawab 「あそこにあります」.",
        "Pilih ここ／そこ／あそこ menurut **jarak** dari pembicara dan lawan bicara. Kalau mau lebih spesifik, ganti dengan nama tempat: 「ロッカーは、2階[にかい]にあります」.",
        "Bandingkan dengan Bab 7: 「ここに階段[かいだん]**が**あります」 memperkenalkan benda baru (が). Di sini bendanya sudah dikenal → **は**."
      ],
      "contoh": [
        {
          "jp": "ペンは、ここ{にあります}。",
          "id": "Pulpennya ada di sini."
        },
        {
          "jp": "A：コピー機[き]は、どこ{にあります}か。\nB：あそこ{にあります}。",
          "id": "A: Mesin fotokopi ada di mana?\nB: Ada di sana."
        },
        {
          "jp": "かぎは、そこ{にあります}。",
          "id": "Kuncinya ada di situ."
        },
        {
          "jp": "ごみ箱[ばこ]は、あそこ{にあります}よ。",
          "id": "Tempat sampahnya ada di sana, lho."
        },
        {
          "jp": "ロッカーは、2階[にかい]{にあります}。",
          "id": "Lokernya ada di lantai 2."
        }
      ],
      "awas": [
        "Letak benda ditandai **に**, bukan で: ×ここであります.",
        "Orang → います: ×田中[たなか]さんは、あそこにあります."
      ],
      "kw": "letak benda di mana sini situ sana arimasu"
    },
    {
      "name": "Nの【位置[いち]】にあります",
      "short": "Nの位置[いち]",
      "arti": "(benda) ada di atas／bawah／dalam ~",
      "inti": "Menyebut letak benda **relatif terhadap benda lain**: di atas, di bawah, di dalam.",
      "rumus": [
        [
          "N",
          "+",
          "=の",
          "+",
          "（Posisi）",
          "+",
          "=に",
          "+",
          "=あります"
        ]
      ],
      "rumusNote": "Posisi = 上[うえ] atas · 下[した] bawah · 中[なか] dalam, dan seterusnya",
      "tabel": [
        {
          "judul": "Kata posisi",
          "kepala": [
            "Kata",
            "Arti",
            "Contoh"
          ],
          "baris": [
            [
              "上[うえ]",
              "atas",
              "机[つくえ]の上[うえ]"
            ],
            [
              "下[した]",
              "bawah",
              "机[つくえ]の下[した]"
            ],
            [
              "中[なか]",
              "dalam",
              "かばんの中[なか]"
            ],
            [
              "前[まえ]",
              "depan",
              "ドアの前[まえ]"
            ],
            [
              "後[うし]ろ",
              "belakang",
              "ドアの後[うし]ろ"
            ],
            [
              "横[よこ]",
              "samping",
              "ドアの横[よこ]"
            ]
          ]
        }
      ],
      "jelas": [
        "「かぎは、かばんの中[なか]にあります」 = “Kuncinya ada di dalam tas”. Urutannya: **benda acuan + の + posisi + に**.",
        "Urutannya terbalik dari bahasa Indonesia: “di atas meja” → 「机[つくえ]**の上[うえ]**」.",
        "Tiga kata utama di bab ini: **上[うえ]・下[した]・中[なか]**. Kata posisi lain (前[まえ], 後[うし]ろ, 横[よこ]) memakai pola yang sama.",
        "Menanyakan letak: 「ハサミは、どこにありますか」 → 「箱[はこ]の中[なか]にあります」."
      ],
      "contoh": [
        {
          "jp": "かぎは、かばんの{中[なか]に}あります。",
          "id": "Kuncinya ada di dalam tas."
        },
        {
          "jp": "本[ほん]は、机[つくえ]の{上[うえ]に}あります。",
          "id": "Bukunya ada di atas meja."
        },
        {
          "jp": "ごみ箱[ばこ]は、机[つくえ]の{下[した]に}あります。",
          "id": "Tempat sampahnya ada di bawah meja."
        },
        {
          "jp": "書類[しょるい]は、ファイルの{中[なか]に}あります。",
          "id": "Dokumennya ada di dalam map."
        },
        {
          "jp": "傘[かさ]は、ドアの{横[よこ]に}あります。",
          "id": "Payungnya ada di samping pintu."
        }
      ],
      "awas": [
        "Jangan lupa **の**: ×机[つくえ]上[うえ]にあります → 「机[つくえ]**の**上[うえ]にあります」.",
        "Kalau yang ditempatkan adalah orang atau hewan, ganti あります dengan **います**: 「ケンさんは、ドアの前[まえ]にいます」."
      ],
      "kw": "posisi atas bawah dalam depan belakang samping letak"
    }
  ]
});
