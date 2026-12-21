/* =====================================================================
   data/buku/a1_06.js — Buku Bunpou Irodori A1 (入門) · Bab 6
   Format penanda & aturan: lihat kepala berkas a22_01.js. Contoh kalimat dibuat sendiri (bukan salinan buku pelajaran).
   Daftar pola mengikuti 内容一覧「文法ノート」resmi Irodori 入門 (Japan Foundation).
   ===================================================================== */
FC.defineBuku('a1', {
  "n": 6,
  "title": "チーズバーガーください",
  "arti": "Tolong cheeseburger-nya",
  "topic": "好[す]きな食[た]べ物[もの]",
  "topicArti": "Makanan kesukaan",
  "bisa": [
    "Memesan makanan dan minuman",
    "Memilih menu",
    "Memesan dengan jumlah dan menanyakan ketersediaan"
  ],
  "pola": [
    {
      "name": "N、お願[ねが]いします／N、ください",
      "short": "ください",
      "arti": "tolong ~ / minta ~",
      "inti": "Memesan atau meminta sesuatu dengan sopan.",
      "rumus": [
        [
          "N",
          "+",
          "=、お願[ねが]いします"
        ],
        [
          "N",
          "+",
          "=、ください"
        ]
      ],
      "rumusNote": "Partikel を boleh dihilangkan",
      "jelas": [
        "**N、ください** = “Minta N”: 「これ、ください」.",
        "**お願[ねが]いします** lebih lembut dan netral; cocok saat memesan di restoran."
      ],
      "contoh": [
        {
          "jp": "ホットコーヒー、{お願[ねが]いします}。",
          "id": "Tolong kopi panas."
        },
        {
          "jp": "これ、{ください}。",
          "id": "Minta yang ini."
        },
        {
          "jp": "A：ご注文[ちゅうもん]は？\nB：チーズバーガー、{お願[ねが]いします}。",
          "id": "A: Pesanannya?\nB: Tolong cheeseburger."
        }
      ],
      "awas": [
        "Bendanya selalu **di depan**: ×「ください、これ」."
      ],
      "kw": "minta pesan tolong ordering"
    },
    {
      "name": "Nにします",
      "short": "にします",
      "arti": "aku pilih ~",
      "inti": "Menyatakan **keputusan memilih** dari beberapa pilihan.",
      "rumus": [
        [
          "N",
          "+",
          "=にします"
        ]
      ],
      "rumusNote": "Dipakai saat ada banyak menu",
      "jelas": [
        "**にします** = “aku pilih ~”: 「私[わたし]は、うどんにします」.",
        "Tanya pilihan: 「何[なに]にしますか」."
      ],
      "contoh": [
        {
          "jp": "私[わたし]は、カレー{にします}。",
          "id": "Saya pilih kari."
        },
        {
          "jp": "A：何[なに]{にします}か。\nB：うどん{にします}。",
          "id": "A: Mau pilih apa?\nB: Saya pilih udon."
        },
        {
          "jp": "飲[の]み物[もの]は、お茶[ちゃ]{にします}。",
          "id": "Untuk minuman, saya pilih teh."
        }
      ],
      "awas": [
        "Hanya untuk **memilih** dari beberapa pilihan; untuk “makan N” biasa pakai Nを食[た]べます."
      ],
      "kw": "pilih memilih menu keputusan"
    },
    {
      "name": "N、【数[かず]】お願[ねが]いします／ください",
      "short": "数[かず]ください",
      "arti": "minta ~ sejumlah",
      "inti": "Memesan **dengan jumlah**: sebut benda, lalu jumlahnya.",
      "rumus": [
        [
          "N",
          "+",
          "（Jumlah）",
          "+",
          "=お願[ねが]いします／=ください"
        ]
      ],
      "rumusNote": "Jumlah benda umum: 〜つ",
      "tabel": [
        {
          "judul": "Hitungan 〜つ",
          "kepala": [
            "Jumlah",
            "Bacaan"
          ],
          "baris": [
            [
              "1つ",
              "ひとつ"
            ],
            [
              "2つ",
              "ふたつ"
            ],
            [
              "3つ",
              "みっつ"
            ],
            [
              "4つ",
              "よっつ"
            ],
            [
              "5つ",
              "いつつ"
            ]
          ]
        }
      ],
      "jelas": [
        "Urutan: **benda → jumlah → ください**, tanpa partikel: 「枝豆[えだまめ]、2つ、ください」.",
        "Beberapa benda disambung **と**: 「生[なま]ビール3つと、ウーロン茶[ちゃ]1つ、お願[ねが]いします」."
      ],
      "contoh": [
        {
          "jp": "枝豆[えだまめ]、2つ、{ください}。",
          "id": "Minta edamame dua porsi."
        },
        {
          "jp": "ビール3つと、ウーロン茶[ちゃ]1つ、{お願[ねが]いします}。",
          "id": "Tolong bir tiga dan teh oolong satu."
        },
        {
          "jp": "コーヒー、1つ、{お願[ねが]いします}。",
          "id": "Tolong satu kopi."
        }
      ],
      "awas": [
        "Jumlah ditaruh **setelah benda**, tanpa partikel: ×「3つビール、ください」."
      ],
      "kw": "jumlah pesan hitungan tsu"
    },
    {
      "name": "N（は）ありますか？",
      "short": "ありますか",
      "arti": "apakah ada ~?",
      "inti": "Menanyakan apakah suatu benda **ada / tersedia**.",
      "rumus": [
        [
          "N",
          "+",
          "（=は）",
          "+",
          "=ありますか"
        ]
      ],
      "rumusNote": "Jawab: はい、あります / いいえ、ありません",
      "jelas": [
        "「マヨネーズ、ありますか」 = “Ada mayones?”. Dipakai di toko dan restoran.",
        "Jawab: **はい、あります** (ada) atau **すみません、ありません** (tidak ada)."
      ],
      "contoh": [
        {
          "jp": "マヨネーズ、{ありますか}。",
          "id": "Ada mayones?"
        },
        {
          "jp": "A：お茶[ちゃ]、{ありますか}。\nB：はい、{あります}。",
          "id": "A: Ada teh?\nB: Ya, ada."
        },
        {
          "jp": "お箸[はし]は、{ありますか}。",
          "id": "Apakah ada sumpit?"
        }
      ],
      "awas": [
        "あります hanya untuk **benda mati**. Untuk orang dan hewan pakai います (Bab 8)."
      ],
      "kw": "ada tersedia toko tanya"
    }
  ]
});
