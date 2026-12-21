/* =====================================================================
   data/buku/a1_07.js — Buku Bunpou Irodori A1 (入門) · Bab 7
   Format penanda & aturan: lihat kepala berkas a22_01.js. Contoh kalimat dibuat sendiri (bukan salinan buku pelajaran).
   Daftar pola mengikuti 内容一覧「文法ノート」resmi Irodori 入門 (Japan Foundation).
   ===================================================================== */
FC.defineBuku('a1', {
  "n": 7,
  "title": "部屋[へや]が４つあります",
  "arti": "Ada empat kamar",
  "topic": "家[いえ]と職場[しょくば]",
  "topicArti": "Rumah dan tempat kerja",
  "bisa": [
    "Menjelaskan ruangan di rumah",
    "Menyebut benda yang ada atau tidak ada",
    "Mendeskripsikan rumah dengan kata sifat"
  ],
  "pola": [
    {
      "name": "ここは【場所[ばしょ]】です",
      "short": "ここは～です",
      "arti": "ini adalah (tempat) ~",
      "inti": "Menjelaskan **nama ruangan atau tempat** saat memandu.",
      "rumus": [
        [
          "=ここ",
          "+",
          "=は",
          "+",
          "（Tempat）",
          "+",
          "=です"
        ]
      ],
      "rumusNote": "ここ = di sini · そこ = di situ · あそこ = di sana",
      "tabel": [
        {
          "judul": "ここ・そこ・あそこ",
          "kepala": [
            "Kata",
            "Arti"
          ],
          "baris": [
            [
              "ここ",
              "di sini (dekat pembicara)"
            ],
            [
              "そこ",
              "di situ (dekat lawan bicara)"
            ],
            [
              "あそこ",
              "di sana (jauh dari keduanya)"
            ]
          ]
        }
      ],
      "jelas": [
        "「ここは玄関[げんかん]です」 = “Ini pintu masuk (genkan)”.",
        "Tanya: 「ここは、どこですか」."
      ],
      "contoh": [
        {
          "jp": "{ここは}、台所[だいどころ]です。",
          "id": "Ini dapur."
        },
        {
          "jp": "{ここは}、玄関[げんかん]です。",
          "id": "Ini genkan (pintu masuk)."
        },
        {
          "jp": "A：{ここは}、どこですか。\nB：お風呂[ふろ]です。",
          "id": "A: Ini di mana?\nB: Ini kamar mandi."
        }
      ],
      "awas": [
        "ここ = **tempat**, bukan benda. Untuk benda pakai これ (Bab 16)."
      ],
      "kw": "ini di sini tempat ruangan"
    },
    {
      "name": "【場所[ばしょ]】にNがあります",
      "short": "があります",
      "arti": "di ~ ada ~",
      "inti": "Menyatakan **keberadaan benda** di suatu tempat.",
      "rumus": [
        [
          "（Tempat）",
          "+",
          "=に",
          "+",
          "N",
          "+",
          "=が",
          "+",
          "=あります"
        ],
        [
          "（Tempat）",
          "+",
          "=に",
          "+",
          "N",
          "+",
          "=が",
          "+",
          "（Jumlah）",
          "+",
          "=あります"
        ]
      ],
      "rumusNote": "に = tempat · が = benda yang ada",
      "jelas": [
        "「ここに階段[かいだん]があります」 = “Di sini ada tangga”. Tempat → **に**, benda → **が**.",
        "Jumlah ditaruh **sebelum あります**: 「1階[いっかい]に部屋[へや]が4つあります」."
      ],
      "contoh": [
        {
          "jp": "ここ{に}、階段[かいだん]{が}あります。",
          "id": "Di sini ada tangga."
        },
        {
          "jp": "1階[いっかい]{に}、部屋[へや]{が}4つあります。",
          "id": "Di lantai 1 ada 4 kamar."
        },
        {
          "jp": "部屋[へや]{に}、ベッド{が}あります。",
          "id": "Di kamar ada tempat tidur."
        }
      ],
      "awas": [
        "あります hanya untuk benda mati; orang dan hewan pakai います (Bab 8). Tempat ditandai に, bukan で."
      ],
      "kw": "ada keberadaan tempat benda"
    },
    {
      "name": "（Nは）ありません／ないです",
      "short": "ありません",
      "arti": "tidak ada ~",
      "inti": "Bentuk **negatif** あります: “tidak ada”.",
      "rumus": [
        [
          "N",
          "+",
          "=は",
          "+",
          "=ありません"
        ],
        [
          "N",
          "+",
          "=は",
          "+",
          "=ないです"
        ]
      ],
      "rumusNote": "ありません = sopan · ないです = lisan",
      "jelas": [
        "**あります → ありません** (bukan ×あらません). Lisan: **ないです**.",
        "Benda yang tidak ada biasanya jadi topik **は**: 「トースターはありません」."
      ],
      "contoh": [
        {
          "jp": "トースターは、{ありません}。",
          "id": "Tidak ada pemanggang roti."
        },
        {
          "jp": "ベッドは、{ないです}。",
          "id": "Tidak ada tempat tidur."
        },
        {
          "jp": "A：電子[でんし]レンジはありますか。\nB：いいえ、{ありません}。",
          "id": "A: Ada microwave?\nB: Tidak, tidak ada."
        }
      ],
      "awas": [
        "ありません tidak beraturan, bukan ×あらません; hafalkan."
      ],
      "kw": "tidak ada negatif"
    },
    {
      "name": "ナA-です／イA-いです",
      "short": "形容詞[けいようし]",
      "arti": "kata sifat (sopan)",
      "inti": "Dua jenis kata sifat: **ナ** dan **イ**; keduanya ditutup です.",
      "rumus": [
        [
          "ナA",
          "+",
          "=です"
        ],
        [
          "イA（akhiran い）",
          "+",
          "=です"
        ]
      ],
      "rumusNote": "Kata sifat-i berakhiran い",
      "tabel": [
        {
          "judul": "Dua jenis kata sifat",
          "kepala": [
            "Jenis",
            "Contoh",
            "Kalimat"
          ],
          "baris": [
            [
              "ナ",
              "静[しず]か (sepi)",
              "静[しず]かです"
            ],
            [
              "イ",
              "広[ひろ]い (luas)",
              "広[ひろ]いです"
            ],
            [
              "イ",
              "新[あたら]しい (baru)",
              "新[あたら]しいです"
            ]
          ]
        }
      ],
      "jelas": [
        "**ナ-adjektif**: langsung + です: 「家[いえ]は静[しず]かです」.",
        "**イ-adjektif**: berakhiran **い**, jangan dihilangkan: 「ちょっとせまいです」."
      ],
      "contoh": [
        {
          "jp": "この家[いえ]は、静[しず]か{です}。",
          "id": "Rumah ini sepi."
        },
        {
          "jp": "部屋[へや]は、広[ひろ]い{です}。",
          "id": "Kamarnya luas."
        },
        {
          "jp": "アパートは、ちょっとせまい{です}。",
          "id": "Apartemennya agak sempit."
        }
      ],
      "awas": [
        "**きれい** berakhiran い tapi termasuk ナ-adjektif: 「きれいです」, negatif 「きれいじゃないです」."
      ],
      "kw": "kata sifat na i luas sempit"
    },
    {
      "name": "ナA-じゃないです／イA-くないです",
      "short": "くない",
      "arti": "tidak ~ (kata sifat)",
      "inti": "Negatif kata sifat: **ナ → じゃないです**, **イ → くないです**.",
      "rumus": [
        [
          "ナA",
          "+",
          "=じゃないです"
        ],
        [
          "イA（い → ）",
          "+",
          "=くないです"
        ]
      ],
      "rumusNote": "広[ひろ]い → 広[ひろ]くないです",
      "tabel": [
        {
          "judul": "Bentuk negatif",
          "kepala": [
            "Jenis",
            "Positif",
            "Negatif"
          ],
          "baris": [
            [
              "ナ",
              "静[しず]かです",
              "静[しず]かじゃないです"
            ],
            [
              "イ",
              "広[ひろ]いです",
              "広[ひろ]くないです"
            ],
            [
              "イ",
              "新[あたら]しいです",
              "新[あたら]しくないです"
            ]
          ]
        }
      ],
      "jelas": [
        "**ナ-adjektif** seperti kata benda: tambah **じゃないです**.",
        "**イ-adjektif**: ganti **い → くない**, lalu です. Sering dengan **あまり**: 「あまり広[ひろ]くないです」."
      ],
      "contoh": [
        {
          "jp": "アパートは、あまり静[しず]か{じゃないです}。",
          "id": "Apartemennya tidak begitu sepi."
        },
        {
          "jp": "寮[りょう]は、広[ひろ]{くないです}。",
          "id": "Asramanya tidak luas."
        },
        {
          "jp": "この部屋[へや]は、あまり新[あたら]し{くないです}。",
          "id": "Kamar ini tidak begitu baru."
        }
      ],
      "awas": [
        "**いい** tidak beraturan: いい → **よ**くないです (bukan ×いくないです)."
      ],
      "kw": "tidak negatif kata sifat"
    }
  ]
});
