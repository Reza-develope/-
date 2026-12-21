/* =====================================================================
   data/buku/a1_03.js — Buku Bunpou Irodori A1 (入門) · Bab 3
   Format penanda & aturan: lihat kepala berkas a22_01.js. Contoh kalimat dibuat sendiri (bukan salinan buku pelajaran).
   Daftar pola mengikuti 内容一覧「文法ノート」resmi Irodori 入門 (Japan Foundation).
   ===================================================================== */
FC.defineBuku('a1', {
  "n": 3,
  "title": "よろしくお願[ねが]いします",
  "arti": "Mohon bantuannya (salam kenal)",
  "topic": "私[わたし]のこと",
  "topicArti": "Tentang diriku",
  "bisa": [
    "Memperkenalkan nama dan asal negaramu",
    "Menanyakan nama dan asal orang lain",
    "Menyangkal dengan sopan: “bukan ~”"
  ],
  "pola": [
    {
      "name": "N1はN2です",
      "short": "はです",
      "arti": "N1 adalah N2",
      "inti": "Untuk menyebut nama atau identitas: **A adalah B**.",
      "rumus": [
        [
          "N1",
          "+",
          "=は",
          "+",
          "N2",
          "+",
          "=です"
        ]
      ],
      "rumusNote": "は dibaca “wa” · です = penutup sopan",
      "jelas": [
        "**は** (dibaca **wa**) menandai topik, **です** menutup kalimat dengan sopan: 「私[わたし]はヤミンです」.",
        "Saat perkenalan, 「私[わたし]は」 sering dihilangkan: 「マルシアです」 sudah cukup."
      ],
      "contoh": [
        {
          "jp": "はじめまして。マルシア{です}。よろしくお願[ねが]いします。",
          "id": "Salam kenal. Saya Marcia. Mohon bantuannya."
        },
        {
          "jp": "私[わたし]{は}ヤミン{です}。",
          "id": "Saya Yamin."
        },
        {
          "jp": "こちらは、トンさん{です}。",
          "id": "Ini Pak Tong."
        }
      ],
      "awas": [
        "Jangan pakai さん untuk dirimu sendiri: ×「私[わたし]はトンさんです」. さん hanya untuk orang lain."
      ],
      "kw": "saya adalah perkenalan nama identitas"
    },
    {
      "name": "【場所[ばしょ]】から来[き]ました",
      "short": "から来[き]ました",
      "arti": "datang dari ~",
      "inti": "Untuk menyebut **asal** negara atau kotamu.",
      "rumus": [
        [
          "（Tempat）",
          "+",
          "=から",
          "+",
          "=来[き]ました"
        ]
      ],
      "rumusNote": "Tempat = negara / kota",
      "jelas": [
        "**から** = “dari”, 来[き]ました = “datang”: 「インドネシアから来[き]ました」 = “Saya datang dari Indonesia”.",
        "Bertanya: 「どこから来[き]ましたか」."
      ],
      "contoh": [
        {
          "jp": "ブラジル{から来[き]ました}。",
          "id": "Saya datang dari Brasil."
        },
        {
          "jp": "A：どこ{から来[き]ました}か。\nB：インドネシア{から来[き]ました}。",
          "id": "A: Anda datang dari mana?\nB: Saya datang dari Indonesia."
        },
        {
          "jp": "ベトナムの、ハノイ{から来[き]ました}。",
          "id": "Saya datang dari Hanoi, Vietnam."
        }
      ],
      "awas": [
        "来[き]ました selalu bentuk lampau untuk menyatakan asal. Jangan pakai 来[き]ます (itu artinya “akan datang”)."
      ],
      "kw": "asal dari negara kota"
    },
    {
      "name": "Nは？",
      "short": "Nは？",
      "arti": "Kalau ~?",
      "inti": "Cara singkat **bertanya** atau **membalas** tanpa mengulang kalimat.",
      "rumus": [
        [
          "N",
          "+",
          "=は",
          "+",
          "=？"
        ]
      ],
      "rumusNote": "Nada naik di akhir",
      "jelas": [
        "**Nは？** = “Kalau ~?”: setelah 「私[わたし]はパクです」, tanyakan balik 「トンさんは？」.",
        "Dua pertanyaan baku: **お名前[なまえ]は？** (namanya?) dan **ご出身[しゅっしん]は？** (asalnya?)."
      ],
      "contoh": [
        {
          "jp": "A：お名前[なまえ]{は}？\nB：ケマラです。",
          "id": "A: Namanya siapa?\nB: Kemala."
        },
        {
          "jp": "私[わたし]はパクです。トンさん{は}？",
          "id": "Saya Park. Kalau Anda, Pak Tong?"
        },
        {
          "jp": "A：ご出身[しゅっしん]{は}？\nB：タイです。",
          "id": "A: Asalnya dari mana?\nB: Thailand."
        }
      ],
      "awas": [
        "Jawabannya cukup isinya: 「ケマラです」. Jangan ikut mengulang 「お名前[なまえ]は」."
      ],
      "kw": "kalau bagaimana dengan nama asal tanya"
    },
    {
      "name": "Sか？",
      "short": "か",
      "arti": "kalimat tanya ~kah?",
      "inti": "Tambahkan **か** di akhir kalimat untuk membuat **pertanyaan** ya/tidak.",
      "rumus": [
        [
          "S",
          "+",
          "=か",
          "+",
          "=？"
        ]
      ],
      "rumusNote": "S = kalimat です / ます",
      "jelas": [
        "「パクです」→「パクですか」. Nada **naik** di akhir.",
        "Jawab dengan **はい** (ya) atau **いいえ** (tidak), lalu ulangi isinya."
      ],
      "contoh": [
        {
          "jp": "みなさんは、友[とも]だちです{か}。",
          "id": "Apakah kalian berteman?"
        },
        {
          "jp": "A：パクさんです{か}。\nB：はい、パクです。",
          "id": "A: Apakah Anda Pak Park?\nB: Ya, saya Park."
        },
        {
          "jp": "A：ベトナムから来[き]ました{か}。\nB：はい、そうです。",
          "id": "A: Anda datang dari Vietnam?\nB: Ya, benar."
        }
      ],
      "awas": [
        "Tanpa か dan tanpa nada naik, kalimat menjadi pernyataan, bukan pertanyaan."
      ],
      "kw": "tanya ya tidak apakah"
    },
    {
      "name": "Nも",
      "short": "も",
      "arti": "juga",
      "inti": "Ganti **は** dengan **も** untuk bilang “**juga**”.",
      "rumus": [
        [
          "N",
          "+",
          "=も",
          "+",
          "~",
          "+",
          "=です"
        ]
      ],
      "rumusNote": "も menggantikan は / が / を",
      "jelas": [
        "Dipakai kalau hal yang sama berlaku pada orang atau hal kedua: 「パクさんはタイから来[き]ました。トンさんも、タイから来[き]ました」.",
        "Dua も berurutan = “kedua-duanya”: 「パクさんも、トンさんも、友[とも]だちです」."
      ],
      "contoh": [
        {
          "jp": "ケマラさん{も}、ベトナムからですか。",
          "id": "Apakah Kemala juga dari Vietnam?"
        },
        {
          "jp": "A：私[わたし]はタイから来[き]ました。\nB：私[わたし]{も}、タイから来[き]ました。",
          "id": "A: Saya datang dari Thailand.\nB: Saya juga datang dari Thailand."
        },
        {
          "jp": "パクさん{も}、トンさん{も}、友[とも]だちです。",
          "id": "Pak Park dan Pak Tong juga teman."
        }
      ],
      "awas": [
        "も **menggantikan** は, bukan menempel di belakangnya: ×「私[わたし]はも」."
      ],
      "kw": "juga pula sama"
    },
    {
      "name": "Nじゃないです",
      "short": "じゃないです",
      "arti": "bukan ~",
      "inti": "Bentuk **negatif** です: “**bukan** ~”.",
      "rumus": [
        [
          "N",
          "+",
          "=じゃないです"
        ]
      ],
      "rumusNote": "Lebih formal: ではありません",
      "jelas": [
        "**N＋じゃないです** = “bukan N”: 「ベトナムじゃないです」.",
        "Biasanya setelah **いいえ**, lalu sebut yang benar: 「いいえ、ベトナムじゃないです。タイです」."
      ],
      "contoh": [
        {
          "jp": "A：ベトナムから来[き]ましたか。\nB：いいえ、ベトナム{じゃないです}。",
          "id": "A: Anda datang dari Vietnam?\nB: Bukan, saya bukan dari Vietnam."
        },
        {
          "jp": "私[わたし]は、マルシア{じゃないです}。ヤミンです。",
          "id": "Saya bukan Marcia. Saya Yamin."
        },
        {
          "jp": "パクさん{じゃないです}。トンさんです。",
          "id": "Bukan Pak Park. Ini Pak Tong."
        }
      ],
      "awas": [
        "じゃないです hanya menempel pada **kata benda**. Kata kerja dan kata sifat punya bentuk negatif sendiri (Bab 5 dan 7)."
      ],
      "kw": "bukan negatif benda tidak"
    }
  ]
});
