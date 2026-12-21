/* =====================================================================
   data/buku/a1_04.js — Buku Bunpou Irodori A1 (入門) · Bab 4
   Format penanda & aturan: lihat kepala berkas a22_01.js. Contoh kalimat dibuat sendiri (bukan salinan buku pelajaran).
   Daftar pola mengikuti 内容一覧「文法ノート」resmi Irodori 入門 (Japan Foundation).
   ===================================================================== */
FC.defineBuku('a1', {
  "n": 4,
  "title": "東京[とうきょう]に住[す]んでいます",
  "arti": "Saya tinggal di Tokyo",
  "topic": "私[わたし]のこと",
  "topicArti": "Tentang diriku",
  "bisa": [
    "Memperkenalkan anggota keluarga",
    "Menanyakan dan menjawab umur serta tempat tinggal",
    "Menyebut “milik / hubungan” dengan の"
  ],
  "pola": [
    {
      "name": "N1とN2",
      "short": "と",
      "arti": "N1 dan N2",
      "inti": "Menyambung **dua kata benda** dengan arti “dan”.",
      "rumus": [
        [
          "N1",
          "+",
          "=と",
          "+",
          "N2"
        ]
      ],
      "rumusNote": "Hanya untuk kata benda",
      "jelas": [
        "**と** = “dan”: 「夫[おっと]と子[こ]どもです」 = “suami dan anak”.",
        "Cocok untuk memperkenalkan beberapa anggota keluarga sekaligus."
      ],
      "contoh": [
        {
          "jp": "こちらは、母[はは]{と}妹[いもうと]です。",
          "id": "Ini ibu dan adik perempuan saya."
        },
        {
          "jp": "家族[かぞく]は、夫[おっと]{と}娘[むすめ]です。",
          "id": "Keluarga saya suami dan anak perempuan."
        },
        {
          "jp": "これは、父[ちち]{と}母[はは]です。",
          "id": "Ini ayah dan ibu saya."
        }
      ],
      "awas": [
        "と hanya menyambung **kata benda**. Menyambung kata kerja atau kalimat butuh bentuk lain di bab yang lebih tinggi."
      ],
      "kw": "dan menyambung keluarga"
    },
    {
      "name": "【疑問[ぎもん]表現[ひょうげん]】ですか？",
      "short": "何[なん]ですか？",
      "arti": "kata tanya + ですか",
      "inti": "**Kata tanya** (何[なん]、だれ、どこ…) + **ですか** untuk menanyakan hal tertentu.",
      "rumus": [
        [
          "（Kata tanya）",
          "+",
          "=ですか"
        ]
      ],
      "rumusNote": "何歳[なんさい] = umur berapa · だれ = siapa · どこ = di mana",
      "jelas": [
        "Kata tanya menggantikan bagian yang ingin diketahui: 「何歳[なんさい]ですか」 = “Umur berapa?”.",
        "Jawaban menggantikan kata tanya di posisi yang sama: 「25歳[にじゅうごさい]です」."
      ],
      "contoh": [
        {
          "jp": "A：何歳[なんさい]{ですか}。\nB：25歳[にじゅうごさい]です。",
          "id": "A: Umur berapa?\nB: 25 tahun."
        },
        {
          "jp": "A：こちらは、だれ{ですか}。\nB：私[わたし]の父[ちち]です。",
          "id": "A: Ini siapa?\nB: Ayah saya."
        },
        {
          "jp": "A：ご出身[しゅっしん]は、どこ{ですか}。\nB：フィリピンです。",
          "id": "A: Asalnya di mana?\nB: Filipina."
        }
      ],
      "awas": [
        "Untuk umur, 何[なん]歳[さい] dibaca **なんさい**, bukan ×なにさい."
      ],
      "kw": "apa siapa di mana umur tanya"
    },
    {
      "name": "【場所[ばしょ]】に住[す]んでいます",
      "short": "に住[す]んでいます",
      "arti": "tinggal di ~",
      "inti": "Untuk menyebut **tempat tinggal** sekarang.",
      "rumus": [
        [
          "（Tempat）",
          "+",
          "=に",
          "+",
          "=住[す]んでいます"
        ]
      ],
      "rumusNote": "に menandai tempat tinggal",
      "jelas": [
        "**に** menandai tempat, **住[す]んでいます** = “tinggal (sekarang)”: 「東京[とうきょう]に住[す]んでいます」.",
        "Bentuk ~ています dipelajari lengkap nanti; sementara hafalkan sebagai satu paket. Tanya: 「どこに住[す]んでいますか」."
      ],
      "contoh": [
        {
          "jp": "家族[かぞく]は、フィリピン{に住[す]んでいます}。",
          "id": "Keluarga saya tinggal di Filipina."
        },
        {
          "jp": "A：どこ{に住[す]んでいます}か。\nB：東京[とうきょう]{に住[す]んでいます}。",
          "id": "A: Tinggal di mana?\nB: Saya tinggal di Tokyo."
        },
        {
          "jp": "私[わたし]は、大阪[おおさか]{に住[す]んでいます}。",
          "id": "Saya tinggal di Osaka."
        }
      ],
      "awas": [
        "Pakai **に**, bukan で: ×「東京[とうきょう]で住[す]んでいます」. Bentuknya 住[す]んでいます, bukan 住[す]みます."
      ],
      "kw": "tinggal alamat kota rumah"
    },
    {
      "name": "N1のN2",
      "short": "の",
      "arti": "N2-nya N1",
      "inti": "**の** menyambung dua kata benda: kepunyaan, hubungan, atau keterangan.",
      "rumus": [
        [
          "N1",
          "+",
          "=の",
          "+",
          "N2"
        ]
      ],
      "rumusNote": "N1 = pemilik / penjelas · N2 = bendanya",
      "jelas": [
        "Urutan: **pemilik dulu, baru bendanya**, kebalikan bahasa Indonesia: 「私[わたし]の母[はは]」 = “ibu saya”.",
        "の juga memberi keterangan: 「ペットのジョン」 = “John, hewan peliharaanku”."
      ],
      "contoh": [
        {
          "jp": "こちらは、私[わたし]{の}母[はは]です。",
          "id": "Ini ibu saya."
        },
        {
          "jp": "ペット{の}ジョンです。",
          "id": "Ini John, hewan peliharaan saya."
        },
        {
          "jp": "これは、パクさん{の}家族[かぞく]です。",
          "id": "Ini keluarga Pak Park."
        }
      ],
      "awas": [
        "Jangan dibalik seperti bahasa Indonesia: ×「母[はは]の私[わたし]」."
      ],
      "kw": "milik punya kepunyaan -nya"
    }
  ]
});
