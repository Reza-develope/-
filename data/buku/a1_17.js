/* =====================================================================
   data/buku/a1_17.js — Buku Bunpou Irodori A1 (入門) · Bab 17
   Format penanda & aturan: lihat kepala berkas a22_01.js. Contoh kalimat dibuat sendiri (bukan salinan buku pelajaran).
   Daftar pola mengikuti 内容一覧「文法ノート」resmi Irodori 入門 (Japan Foundation).
   ===================================================================== */
FC.defineBuku('a1', {
  n: 17,
  title: '映画[えいが]を見[み]に行[い]きました',
  arti: 'Saya pergi menonton film',
  topic: '休[やす]みの日[ひ]に',
  topicArti: 'Di hari libur',
  bisa: [
    'Menjawab pertanyaan tentang apa yang kamu lakukan di akhir pekan atau hari libur',
    'Menceritakan kegiatan di hari libur beserta kesanmu, misalnya “menyenangkan” atau “biasa saja”',
    'Membaca tulisan singkat di media sosial dan memahami apa yang dilakukan seseorang lewat fotonya',
    'Membaca daftar tarif fasilitas dan memahami berapa yang harus dibayar',
    'Mengirim pesan singkat berisi kesan kepada orang yang tadi pergi bersamamu'
  ],
  pola: [
    {
      name: 'V-ました／V-ませんでした',
      short: 'ました／ませんでした',
      arti: 'melakukan ~ / tidak melakukan ~ (lampau)',
      inti: 'Menceritakan **kejadian yang sudah lewat**: **V-ました** untuk yang dilakukan, **V-ませんでした** untuk yang tidak dilakukan.',
      rumus: [['V（tanpa ます）', '+', '=ました'], ['V（tanpa ます）', '+', '=ませんでした']],
      rumusNote: 'Bentuk lampau sopan: ます → ました · ません → ませんでした',
      tabel: [
        {
          judul: 'Waktu dan positif／negatif',
          kepala: ['Waktu', 'Positif', 'Negatif'],
          baris: [
            ['Sekarang／akan', 'V-ます', 'V-ません'],
            ['Lampau', 'V-ました', 'V-ませんでした']
          ]
        },
        {
          judul: 'Contoh perubahan',
          kepala: ['V-ます', 'V-ました', 'V-ませんでした'],
          baris: [
            ['行[い]きます', '行[い]きました', '行[い]きませんでした'],
            ['食[た]べます', '食[た]べました', '食[た]べませんでした'],
            ['見[み]ます', '見[み]ました', '見[み]ませんでした'],
            ['来[き]ます', '来[き]ました', '来[き]ませんでした'],
            ['します', 'しました', 'しませんでした']
          ]
        }
      ],
      jelas: [
        'Cara membentuknya: ganti **ます** menjadi **ました**, dan **ません** menjadi **ませんでした**. Berlaku untuk semua kata kerja, termasuk 「します → しました」 dan 「来[き]ます → 来[き]ました」.',
        '「日曜日[にちようび]に、友[とも]だちと映画[えいが]を見[み]{ました}」 = “Hari Minggu, saya menonton film bersama teman”. Partikel を, に, で tetap sama seperti pada V-ます.',
        'Pertanyaannya 「週末[しゅうまつ]は、何[なに]をしましたか」 = “Akhir pekan kemarin, kamu melakukan apa?”. Jawaban ya／tidak: 「はい、見[み]ました」 / 「いいえ、見[み]ませんでした」.',
        'Sering ditemani kata waktu lampau: きのう (kemarin), おととい (kemarin lusa), 先週[せんしゅう] (minggu lalu), 先月[せんげつ] (bulan lalu).'
      ],
      contoh: [
        { jp: 'きのう、スーパーで野菜[やさい]を買[か]い{ました}。', id: 'Kemarin saya membeli sayuran di supermarket.' },
        { jp: 'A：日曜日[にちようび]は、何[なに]をし{ましたか}。\nB：友[とも]だちと、映画[えいが]を見[み]{ました}。', id: 'A: Hari Minggu, kamu melakukan apa?\nB: Saya menonton film bersama teman.' },
        { jp: '先週[せんしゅう]、大阪[おおさか]に行[い]き{ました}。', id: 'Minggu lalu saya pergi ke Osaka.' },
        { jp: 'けさは、朝[あさ]ご飯[はん]を食[た]べ{ませんでした}。', id: 'Pagi ini saya tidak sarapan.' },
        { jp: 'A：きのう、日本語[にほんご]を勉強[べんきょう]し{ましたか}。\nB：いいえ、し{ませんでした}。', id: 'A: Kemarin kamu belajar bahasa Jepang?\nB: Tidak, saya tidak belajar.' }
      ],
      awas: [
        'Negatif lampau bukan ×行[い]きませんした atau ×行[い]きますでした. Yang benar 「行[い]き**ませんでした**」.',
        'Jawaban “tidak” untuk 「～ましたか」 adalah 「いいえ、～**ませんでした**」, bukan 「いいえ、～ません」 (itu untuk sekarang／akan datang).',
        'Kata kerja gabungan seperti 勉強[べんきょう]します: lampaunya 勉強[べんきょう]**しました**. Jangan menghilangkan し: ×勉強[べんきょう]ました.'
      ],
      kw: 'lampau kemarin sudah mashita masen deshita akhir pekan kegiatan tidak melakukan past tense'
    },
    {
      name: '何[なに]もV-ませんでした／どこにもV-ませんでした',
      short: '何[なに]も／どこにも',
      arti: 'tidak melakukan apa pun / tidak pergi ke mana pun',
      inti: 'Menegaskan bahwa **tidak ada sama sekali**: tidak melakukan apa pun (**何[なに]も**) atau tidak pergi ke mana pun (**どこにも**).',
      rumus: [['=何[なに]も', '+', 'V（tanpa ます）', '+', '=ませんでした'], ['=どこにも', '+', 'V（tanpa ます）', '+', '=ませんでした']],
      rumusNote: '何[なに]も = “apa pun” · どこにも = “ke mana pun” · selalu dipasangkan dengan bentuk negatif',
      tabel: [{
        judul: 'Pertanyaan dan jawaban “tidak ada”',
        kepala: ['Pertanyaan', 'Jawaban'],
        baris: [
          ['何[なに]をしましたか', '何[なに]もしませんでした'],
          ['どこに行[い]きましたか', 'どこにも行[い]きませんでした']
        ]
      }],
      jelas: [
        '**何[なに]も** = “apa pun”, **どこにも** = “ke mana pun”. Keduanya **harus** diikuti bentuk negatif: 「何[なに]もしませんでした」 = “Saya tidak melakukan apa pun”.',
        'Biasanya dipakai untuk menjawab 「何[なに]をしましたか」 atau 「どこに行[い]きましたか」 ketika jawabannya “tidak ada sama sekali”.',
        '**も** menggantikan を pada 何[なに]: 「何[なに]**を**しました」 → 「何[なに]**も**しませんでした」. Pada どこ, partikel **に** tetap ada: 「どこ**に**も行[い]きませんでした」.',
        'Lawannya adalah **どこか** (“ke suatu tempat”, Bab 18): 「どこか行[い]きましたか」 → 「いいえ、どこにも行[い]きませんでした」.'
      ],
      contoh: [
        { jp: 'A：きのうの夜[よる]、何[なに]をしましたか。\nB：{何[なに]もしませんでした}。', id: 'A: Semalam kamu melakukan apa?\nB: Saya tidak melakukan apa-apa.' },
        { jp: 'A：日曜日[にちようび]、どこに行[い]きましたか。\nB：{どこにも行[い]きませんでした}。', id: 'A: Hari Minggu, kamu pergi ke mana?\nB: Saya tidak pergi ke mana pun.' },
        { jp: 'きのうは、{何[なに]も食[た]べませんでした}。', id: 'Kemarin saya tidak makan apa pun.' },
        { jp: '先週[せんしゅう]の休[やす]みは、{どこにも行[い]きませんでした}。', id: 'Pada libur minggu lalu, saya tidak pergi ke mana pun.' },
        { jp: '日曜日[にちようび]は、雨[あめ]でした。{どこにも行[い]きませんでした}。', id: 'Hari Minggu hujan. Saya tidak pergi ke mana pun.' }
      ],
      awas: [
        '何[なに]も／どこにも **wajib** bersama bentuk negatif. ×何[なに]もしました (salah), ○何[なに]もしませんでした.',
        'Buang を saat memakai 何[なに]も: ×何[なに]をもしませんでした. Cukup 「何[なに]もしませんでした」.'
      ],
      kw: 'tidak apa pun tidak ke mana pun nani mo doko ni mo negatif tidak melakukan apa-apa tidak ke mana-mana'
    },
    {
      name: 'ナA-でした／イA-かったです',
      short: 'A-でした／かったです',
      arti: 'kata sifat (lampau)',
      inti: 'Menceritakan **kesan** tentang sesuatu yang sudah lewat. **ナ-adjektif → でした**, **イ-adjektif → かったです**.',
      rumus: [['ナA', '+', '=でした'], ['イA（い → ）', '+', '=かったです']],
      rumusNote: '静[しず]かです → 静[しず]かでした · 楽[たの]しいです → 楽[たの]しかったです',
      tabel: [{
        judul: 'Kata sifat: sekarang → lampau',
        kepala: ['Jenis', 'Sekarang', 'Lampau'],
        baris: [
          ['ナ', '静[しず]かです', '静[しず]かでした'],
          ['ナ', 'にぎやかです', 'にぎやかでした'],
          ['イ', '楽[たの]しいです', '楽[たの]しかったです'],
          ['イ', '広[ひろ]いです', '広[ひろ]かったです'],
          ['イ（khusus）', 'いいです', 'よかったです']
        ]
      }],
      jelas: [
        '**ナ-adjektif**: ganti です dengan **でした**. 「公園[こうえん]は、静[しず]か{でした}」 = “Tamannya sepi”.',
        '**イ-adjektif**: buang **い**, lalu tambah **かったです**. 楽[たの]しい → 楽[たの]し{かったです}.',
        '**いい** tidak beraturan: いいです → {よかったです}.',
        'Dipakai untuk menyampaikan kesan: 「映画[えいが]は、おもしろ{かったです}」 = “Filmnya seru”. Sering muncul sebagai jawaban 「どうでしたか」 (“Bagaimana tadi?”).'
      ],
      contoh: [
        { jp: '日本[にほん]の旅行[りょこう]は、とても楽[たの]し{かったです}。', id: 'Perjalanan ke Jepang sangat menyenangkan.' },
        { jp: 'A：映画[えいが]は、どうでしたか。\nB：おもしろ{かったです}。', id: 'A: Bagaimana filmnya?\nB: Seru.' },
        { jp: '町[まち]は、とてもにぎやか{でした}。', id: 'Kotanya sangat ramai.' },
        { jp: 'きのうは、天気[てんき]が{よかったです}。', id: 'Kemarin cuacanya bagus.' },
        { jp: 'きのうのレストランは、まあまあ{でした}。', id: 'Restoran kemarin biasa saja.' }
      ],
      awas: [
        '**いい** → **よかったです**, bukan ×いかったです.',
        'Jangan dicampur: ×楽[たの]しいでした (イ-adjektif) dan ×静[しず]かかったです (ナ-adjektif). Yang benar 「楽[たの]しかったです」 dan 「静[しず]かでした」.',
        '**きれい** berakhiran い tetapi termasuk ナ-adjektif: きれい**でした** (bukan ×きれかったです).'
      ],
      kw: 'kata sifat lampau kesan bagus seru menyenangkan ramai deshita katta desu yokatta tadi bagaimana'
    },
    {
      name: 'Nでした',
      short: 'Nでした',
      arti: 'adalah ~ (lampau)',
      inti: 'Bentuk lampau dari 「Nです」 (Bab 3): menyatakan bahwa sesuatu **adalah N** pada waktu yang sudah lewat, misalnya cuaca, hari, atau harga.',
      rumus: [['N', '+', '=でした']],
      rumusNote: 'Nです → Nでした · 雨[あめ]です → 雨[あめ]でした',
      jelas: [
        '「きのうは、雨[あめ]{でした}」 = “Kemarin hujan”. Untuk cuaca, hari, tanggal, atau harga yang sudah lewat, ganti です menjadi **でした**.',
        'Kata benda boleh diberi penjelas kata sifat (Bab 14): 「いい天気[てんき]{でした}」 = “Cuacanya bagus”.',
        'Kata waktu lampau sering menyertai: きのう (kemarin), おととい (kemarin lusa), 先週[せんしゅう] (minggu lalu).'
      ],
      contoh: [
        { jp: 'きのうは、雨[あめ]{でした}。', id: 'Kemarin hujan.' },
        { jp: 'A：先週[せんしゅう]の日曜日[にちようび]は、どうでしたか。\nB：いい天気[てんき]{でした}。', id: 'A: Bagaimana hari Minggu minggu lalu?\nB: Cuacanya bagus.' },
        { jp: 'おとといは、友[とも]だちの誕生日[たんじょうび]{でした}。', id: 'Kemarin lusa adalah hari ulang tahun temanku.' },
        { jp: 'この靴[くつ]は、セールで3000円[さんぜんえん]{でした}。', id: 'Sepatu ini harganya 3000 yen waktu diskon.' },
        { jp: 'A：きのうは、何曜日[なんようび]{でしたか}。\nB：金曜日[きんようび]{でした}。', id: 'A: Kemarin hari apa?\nB: Hari Jumat.' }
      ],
      awas: [
        'Jangan pakai です untuk hal yang sudah lewat: ×きのうは雨[あめ]です. Pakai 「雨[あめ]**でした**」.',
        'Kata benda tidak memakai ました: ×きのうは雨[あめ]ました. Pasangan lampaunya hanya **でした**.'
      ],
      kw: 'kata benda lampau adalah cuaca hari tanggal harga deshita kemarin hujan ulang tahun'
    },
    {
      name: 'Nじゃなかったです／ナA-じゃなかったです／イA-くなかったです',
      short: 'じゃなかった／くなかった',
      arti: 'bukan ~ / tidak ~ (lampau)',
      inti: 'Bentuk **negatif lampau** untuk kata benda dan kata sifat: “bukan ~ tadi” atau “tidak ~ tadi”.',
      rumus: [['N', '+', '=じゃなかったです'], ['ナA', '+', '=じゃなかったです'], ['イA（い → ）', '+', '=くなかったです']],
      rumusNote: 'Dari negatif sekarang: じゃないです → じゃなかったです · くないです → くなかったです',
      tabel: [{
        judul: 'Negatif: sekarang → lampau',
        kepala: ['Jenis', 'Sekarang', 'Lampau'],
        baris: [
          ['N', '雨[あめ]じゃないです', '雨[あめ]じゃなかったです'],
          ['ナ', '大変[たいへん]じゃないです', '大変[たいへん]じゃなかったです'],
          ['イ', '多[おお]くないです', '多[おお]くなかったです'],
          ['イ（khusus）', 'よくないです', 'よくなかったです']
        ]
      }],
      jelas: [
        'Ganti **ない** menjadi **なかった**: じゃ**ない**です → じゃ**なかった**です, く**ない**です → く**なかった**です.',
        'Sering dipakai untuk meluruskan harapan atau kesan: 「レストランに行[い]きました。でも、あまり安[やす]{くなかったです}」 = “Saya pergi ke restoran. Tapi tidak begitu murah.”',
        'Dengan **あまり** (Bab 11) artinya “tidak terlalu ~”: 「あまり多[おお]{くなかったです}」 = “Tidak terlalu banyak”.'
      ],
      contoh: [
        { jp: 'きのうは、あまり寒[さむ]{くなかったです}。', id: 'Kemarin tidak terlalu dingin.' },
        { jp: 'その映画[えいが]は、あまりおもしろ{くなかったです}。', id: 'Film itu tidak terlalu seru.' },
        { jp: 'テストは、あまり大変[たいへん]{じゃなかったです}。', id: 'Tesnya tidak terlalu berat.' },
        { jp: 'A：旅行[りょこう]は、楽[たの]しかったですか。\nB：いいえ、あまり楽[たの]し{くなかったです}。', id: 'A: Perjalanannya menyenangkan?\nB: Tidak, kurang menyenangkan.' },
        { jp: 'A：先週[せんしゅう]のパーティーは、土曜日[どようび]でしたか。\nB：いいえ、土曜日[どようび]{じゃなかったです}。日曜日[にちようび]でした。', id: 'A: Pesta minggu lalu hari Sabtu, ya?\nB: Bukan, bukan hari Sabtu. Hari Minggu.' }
      ],
      awas: [
        'Jangan memakai bentuk sekarang untuk cerita lampau: ×あまり多[おお]くないでした. Yang benar 「あまり多[おお]**くなかったです**」.',
        '**いい** → **よくなかったです**, bukan ×いくなかったです.',
        'Kata benda dan ナ-adjektif memakai **じゃなかったです**, bukan くなかったです: ×大変[たいへん]くなかったです.'
      ],
      kw: 'negatif lampau bukan tidak kemarin janakatta desu kunakatta desu tidak terlalu'
    }
  ]
});
