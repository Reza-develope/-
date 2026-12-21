#!/usr/bin/env python3
"""
tools/qa-cardsearch.py — uji Cari & Filter kartu di editor "Deck Saya" pada Chromium sungguhan (Playwright, emulasi HP 390px dan 360px):
tiap kriteria pencarian lewat layar (tulisan, cara baca, arti, contoh, catatan/mnemonic, tag), filter jenis kata / tag / status, kombinasi,
lencana & chip filter aktif, Reset Filter, jumlah hasil, empty state, kartu lama, pemuatan bertahap pada 3000 kartu, kecepatan mengetik,
indeks TIDAK dibangun ulang saat mengetik, pencarian tidak menulis apa pun ke penyimpanan, tata letak HP, mode gelap.
Pakai:  python3 tools/qa-cardsearch.py [folder-screenshot]     Butuh: pip install playwright && playwright install chromium
"""
import os, sys, threading, functools, http.server, socketserver, json
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/qa-cardsearch'
os.makedirs(OUT, exist_ok=True)
results = []
def check(name, cond, info=''):
    results.append(bool(cond))
    print(('  OK  ' if cond else '  GAGAL ') + name + ((' → ' + str(info)) if (info != '' and not cond) else ''))

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{PORT}/index.html'

SEED = [
  dict(front='勉強', back='べんきょう', backSub='Belajar', type='noun', example='毎日日本語を勉強します。', exampleMeaning='Saya belajar bahasa Jepang setiap hari.', info=dict(note='Sering dipakai dengan する', mnemonic='ben-kyo = bengkok karena belajar', syn='学習', ant='遊ぶ', remark='Bentuk formal', tags=['N5', 'pendidikan'])),
  dict(front='学校', back='がっこう', backSub='Sekolah', type='noun', example='学校に行きます。', exampleMeaning='Saya pergi ke sekolah.', info=dict(note='tempat menuntut ilmu', tags=['N5', 'pendidikan'])),
  dict(front='食べる', back='たべる', backSub='Makan', type='verb', info=dict(mnemonic='tabe = tabel penuh makanan', tags=['N5', 'makanan'])),
  dict(front='高い', back='たかい', backSub='Tinggi; mahal', type='i-adj', info=dict(ant='低い', tags=['N5'])),
  dict(front='静か', back='しずか', backSub='Tenang', type='na-adj', info=dict(tags=['N4'])),
  dict(front='ごみ', back='ごみ', backSub='Sampah'),
  dict(front='カメラ', back='カメラ', backSub='Kamera', type='noun', info=dict(tags=['kata serapan', 'n5'])),
  dict(front='私', back='わたし', backSub='Saya', type='pronoun'),
  dict(front='犬', back='いぬ', backSub='Anjing', info=dict(note='hewan peliharaan')),
  dict(front='山', back='やま', backSub='Gunung', type='kanji', info=dict(note='bentuk tiga puncak', tags=['alam', 'N5'])),
]

def rows(page):
    """Tulisan depan semua baris yang tampil di daftar kartu editor (urutan layar)."""
    return page.evaluate("""() => { const UD = FC.userDecks; const id = window.__deck; const cs = UD.cards(id);
      return Array.from(document.querySelectorAll('.my-editor .my-row')).map(r => (cs.find(c => c._id === r.getAttribute('data-id')) || {}).front); }""")
def count_text(page): return page.locator('.my-editor .result-count').inner_text()
def search(page, text):
    inp = page.locator('.my-editor .my-searchbar input[type=search]'); inp.fill(text); page.wait_for_timeout(260)
def open_filter(page):
    page.locator('.my-editor .flt-btn').tap(); page.wait_for_selector('.flt .flt-opt'); page.wait_for_timeout(350)
def close_filter(page):
    page.locator('.flt-foot .btn-primary').tap(); page.wait_for_timeout(400)
def opt(page, key): page.locator(f'.flt-opt[data-k="{key}"]').tap(); page.wait_for_timeout(120)
def pressed(page, key): return page.locator(f'.flt-opt[data-k="{key}"]').get_attribute('aria-pressed') == 'true'
def reset_all(page):
    if page.locator('.flt').count(): close_filter(page)
    page.evaluate("() => { const b = document.querySelector('.my-editor .flt-reset'); if (b) b.click(); }")
    search(page, '')
    page.wait_for_timeout(100)

with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 780}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='id-ID',
                         user_agent='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36')
    page = ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'Failed to load resource' not in m.text else None)
    page.route('**/fonts.g*/**', lambda r: r.abort())
    page.goto(URL); page.wait_for_function('window.FC && FC.userDecks && FC.ui && FC.cardSearch && FC.myDecks', timeout=15000)
    page.add_style_tag(content='#boot{display:none!important}')
    page.wait_for_timeout(500)

    # ---- deck contoh lewat API aplikasi, lalu editor dibuka seperti tombol "Edit deck" ----
    did = page.evaluate("""(seed) => { const r = FC.userDecks.create({ title: 'QA Cari' }); seed.forEach(c => { const x = FC.userDecks.addCard(r.id, c); if (!x.ok) throw new Error(c.front + x.error); });
      window.__deck = r.id; FC.store.set('active', [r.id]); return r.id; }""", SEED)
    # jadwal: satu kartu dikuasai, dua dipelajari (lewat sesi sungguhan)
    page.evaluate("""async () => { const id = window.__deck; const s = await FC.session.build({ scope: { type: 'deck', id }, now: Date.now() });
      const ids = []; for (let i = 0; i < 3; i++) { const it = s.next(Date.now()); if (!it) break; s.answer(3, Date.now()); ids.push(it.cid); }
      const m = FC.store.getCard(ids[2] + ':f'); m.st = FC.scheduler.ST.REVIEW; m.ivl = 40; window.__mature = ids[2]; }""")
    page.evaluate("id => FC.myDecks.openEditor(id)", did)
    page.wait_for_selector('.my-editor .my-row')
    page.wait_for_timeout(400)

    check('kolom cari + tombol Filter tampil berdampingan di atas daftar', page.locator('.my-editor .my-searchbar input[type=search]').is_visible() and page.locator('.my-editor .flt-btn').is_visible())
    sb = page.locator('.my-editor .my-searchbar').bounding_box(); fb = page.locator('.my-editor .flt-btn').bounding_box(); ib = page.locator('.my-editor .my-searchbar input').bounding_box()
    check('Filter sebaris dengan kolom cari, tinggi sama (≥44px untuk jari)', abs(fb['y'] - ib['y']) < 3 and fb['height'] >= 44 and fb['x'] > ib['x'] + ib['width'] - 2, (fb, ib))
    check('awalnya: 10 kartu, penghitung "10 kartu, ketuk untuk mengubah", tanpa lencana / chip', count_text(page).startswith('10 kartu') and page.locator('.flt-badge').is_hidden() and page.locator('.flt-active').is_hidden())
    check('awalnya semua kartu tampil berurutan', rows(page) == [c['front'] for c in SEED], rows(page))
    page.screenshot(path=f'{OUT}/1-editor.png')

    # spy: tidak boleh ada penulisan ke penyimpanan selama mencari/memfilter; hitung pembangunan indeks
    page.evaluate("""() => { window.__writes = 0; window.__index = 0; const S = FC.store;
      ['setKv', 'delKv', 'putCard', 'deleteCards', 'setStar', 'set', 'reset'].forEach(n => { const o = S[n]; S[n] = function () { window.__writes++; return o.apply(this, arguments); }; });
      const oi = FC.cardSearch.index; FC.cardSearch.index = function () { window.__index++; return oi.apply(this, arguments); };
      window.__snap = () => JSON.stringify({ kv: S._kv, cards: Array.from(S.allCards().values()), ids: FC.userDecks.cards(window.__deck).map(c => [c._id, c.front, c.back, c.backSub, c.type || '', c.info || null]) });
      window.__before = window.__snap(); }""")

    # ---- 1-3. pencarian tanpa filter: tulisan, cara baca, arti (kolom bebas) ----
    search(page, '勉強'); check('1. tulisan utama: "勉強" → 勉強', rows(page) == ['勉強'] and count_text(page) == '1 dari 10 kartu cocok', (rows(page), count_text(page)))
    search(page, 'べんきょう'); check('2. cara baca: "べんきょう" → 勉強', rows(page) == ['勉強'], rows(page))
    search(page, 'ベンキョウ'); check('2. cara baca katakana "ベンキョウ" tetap ketemu', rows(page) == ['勉強'], rows(page))
    search(page, 'MAHAL'); check('3. arti: "MAHAL" (besar/kecil sama) → 高い', rows(page) == ['高い'], rows(page))
    # ---- 4. contoh kalimat ----
    search(page, '行きます'); check('4. contoh kalimat: "行きます" → 学校', rows(page) == ['学校'], rows(page))
    check('4. baris menunjukkan cocok di mana (Contoh kalimat) dengan kata disorot', page.locator('.my-row .citem-hit').count() == 1 and 'Contoh kalimat' in page.locator('.my-row .citem-hit').inner_text() and page.locator('.my-row mark.flt-hit').inner_text() == '行きます')
    vis = page.evaluate("() => { const r = document.querySelector('.my-editor .my-row').getBoundingClientRect(), s = document.querySelector('.my-editor .my-searchbar').getBoundingClientRect(), b = document.querySelector('.my-editor .full-body').getBoundingClientRect(); return [r.top, r.bottom, s.top - b.top, innerHeight]; }")
    check('setelah mengetik, kolom cari menempel di atas dan hasil langsung kelihatan di layar (tanpa menggulir manual)', abs(vis[2]) <= 2 and vis[0] > 0 and vis[1] < vis[3], vis)
    page.screenshot(path=f'{OUT}/2-hasil-contoh.png')
    search(page, 'setiap hari'); check('4. arti contoh: "setiap hari" → 勉強', rows(page) == ['勉強'], rows(page))
    # ---- 5. catatan & mnemonic ----
    search(page, 'bengkok'); check('5. mnemonic: "bengkok" → 勉強 (+ cuplikan Catatan & mnemonic)', rows(page) == ['勉強'] and 'Catatan & mnemonic' in page.locator('.my-row .citem-hit').inner_text())
    search(page, 'peliharaan'); check('5. catatan: "peliharaan" → 犬', rows(page) == ['犬'], rows(page))
    # ---- 6. tag ----
    search(page, '#makanan'); check('6. tag: "#makanan" → 食べる', rows(page) == ['食べる'], rows(page))
    check('6. cuplikan menyebut Tag', 'Tag' in page.locator('.my-row .citem-hit').inner_text())
    search(page, '#n5'); check('6. tag: "#n5" (N5 = n5) → 6 kartu', rows(page) == ['勉強', '学校', '食べる', '高い', 'カメラ', '山'], rows(page))
    search(page, 'pendidikan'); check('6. tag lewat kata biasa: "pendidikan" → 勉強, 学校', rows(page) == ['勉強', '学校'], rows(page))
    # ---- kata ganda & frasa ----
    search(page, 'belajar sekolah'); check('beberapa kata = semua harus ketemu → kosong', rows(page) == [])
    search(page, '"pergi ke sekolah"'); check('frasa dalam kutip → 学校', rows(page) == ['学校'], rows(page))
    search(page, ''); check('mengosongkan kolom cari → semua kartu kembali', len(rows(page)) == 10 and count_text(page).startswith('10 kartu'))

    # ---- lembar Filter ----
    open_filter(page)
    page.screenshot(path=f'{OUT}/3-filter-sheet.png')
    check('lembar Filter: bagian Cari di / Jenis kata / Tag / Status belajar', [page.locator('.flt-h').nth(i).inner_text() for i in range(page.locator('.flt-h').count())] == ['Cari di', 'Jenis kata', 'Tag (kategori)', 'Status belajar'], [page.locator('.flt-h').nth(i).inner_text() for i in range(page.locator('.flt-h').count())])
    check('jenis kata hanya yang ada di deck (+ "Tidak diisi") dengan jumlahnya', page.locator('.flt-opt[data-k="type:noun"]').inner_text().replace('\n', ' ') == 'Kata benda 3' and page.locator('.flt-opt[data-k="type:-"]').count() == 1 and page.locator('.flt-opt[data-k="type:i-adj"]').count() == 1)
    check('status: Baru 7 / Dipelajari 2 / Dikuasai 1', [page.locator(f'.flt-opt[data-k="status:{k}"] .flt-n').inner_text() for k in ('new', 'learn', 'mature')] == ['7', '2', '1'], [page.locator(f'.flt-opt[data-k="status:{k}"] .flt-n').inner_text() for k in ('new', 'learn', 'mature')])
    check('"Semua" kolom aktif secara bawaan', pressed(page, 'scope:all'))
    check('tombol Reset Filter nonaktif saat belum ada filter', page.locator('.flt-foot .btn-quiet').is_disabled())
    check('tombol utama menunjukkan jumlah hasil', page.locator('.flt-foot .btn-primary').inner_text() == 'Tampilkan 10 kartu')

    # 7. jenis kata
    opt(page, 'type:noun')
    check('7. filter jenis kata "Kata benda" → 勉強, 学校, カメラ (daftar di belakang lembar ikut berubah)', rows(page) == ['勉強', '学校', 'カメラ'], rows(page))
    check('tombol utama ikut: "Tampilkan 3 kartu"; lencana di tombol Filter = 1', page.locator('.flt-foot .btn-primary').inner_text() == 'Tampilkan 3 kartu' and page.locator('.my-editor .flt-badge').inner_text() == '1')
    check('Reset Filter sekarang aktif', page.locator('.flt-foot .btn-quiet').is_enabled())
    opt(page, 'type:verb'); check('7. dua jenis = salah satu (benda atau kerja)', rows(page) == ['勉強', '学校', '食べる', 'カメラ'], rows(page))
    opt(page, 'type:verb'); opt(page, 'type:noun'); opt(page, 'type:-')
    check('7. jenis kata "Tidak diisi" → kartu lama tanpa jenis (ごみ, 犬)', rows(page) == ['ごみ', '犬'], rows(page))
    opt(page, 'type:-')
    # 8. tag
    opt(page, 'tag:alam'); check('8. kategori (tag) "alam" → 山', rows(page) == ['山'], rows(page))
    opt(page, 'tag:n4'); check('8. dua tag = salah satu → 静か, 山', rows(page) == ['静か', '山'], rows(page))
    check('pemilih "Salah satu / Semua tag" muncul bila ≥2 tag dipilih', page.locator('.flt-seg').is_visible())
    opt(page, 'tag:alam'); opt(page, 'tag:n4')
    opt(page, 'tag:n5'); opt(page, 'tag:pendidikan'); page.locator('.flt-seg button', has_text='Semua tag').tap(); page.wait_for_timeout(150)
    check('8. tag mode "Semua tag" (N5 dan pendidikan) → 勉強, 学校', rows(page) == ['勉強', '学校'], rows(page))
    page.locator('.flt-seg button', has_text='Salah satu tag').tap(); page.wait_for_timeout(150)
    check('8. kembali ke "Salah satu tag" → 7 kartu (N5 ∪ pendidikan)', len(rows(page)) == 6, rows(page))
    page.screenshot(path=f'{OUT}/4-filter-aktif.png')
    opt(page, 'tag:n5'); opt(page, 'tag:pendidikan')
    # status
    opt(page, 'status:mature'); check('8. tingkat belajar "Dikuasai" → 1 kartu', len(rows(page)) == 1, rows(page))
    opt(page, 'status:mature'); opt(page, 'status:learn'); check('8. "Dipelajari" → 2 kartu', len(rows(page)) == 2, rows(page))
    opt(page, 'status:new'); check('8. Dipelajari + Baru = 9 kartu', len(rows(page)) == 9, rows(page))
    opt(page, 'status:learn'); opt(page, 'status:new')
    # kolom pencarian
    opt(page, 'scope:mean'); check('"Cari di" Arti: lencana 1, "Semua" tidak lagi aktif', pressed(page, 'scope:mean') and not pressed(page, 'scope:all') and page.locator('.my-editor .flt-badge').inner_text() == '1')
    opt(page, 'scope:all'); check('"Semua" menghapus pembatasan kolom', not pressed(page, 'scope:mean') and pressed(page, 'scope:all'))
    close_filter(page)

    # ---- kolom pencarian dibatasi: tiap kolom dicoba lewat layar ----
    def scoped(scope_key, q, expect, label):
        open_filter(page); opt(page, 'scope:' + scope_key); close_filter(page); search(page, q)
        got = rows(page); check(label, got == expect, got); search(page, ''); open_filter(page); opt(page, 'scope:all'); close_filter(page)
    scoped('front', '勉強', ['勉強'], 'Cari di "Tulisan utama": 勉強 ketemu')
    scoped('front', 'べんきょう', [], 'Cari di "Tulisan utama": cara baca TIDAK ketemu')
    scoped('read', 'べんきょう', ['勉強'], 'Cari di "Cara baca": べんきょう ketemu')
    scoped('mean', 'sekolah', ['学校'], 'Cari di "Arti": sekolah → 学校 (contoh kalimat tidak ikut)')
    scoped('example', '行きます', ['学校'], 'Cari di "Contoh kalimat": 行きます')
    scoped('example', 'sekolah', ['学校'], 'Cari di "Contoh kalimat": arti contoh "sekolah" → 学校 saja')
    scoped('note', 'tabel', ['食べる'], 'Cari di "Catatan & mnemonic": tabel → 食べる')
    scoped('tag', 'serapan', ['カメラ'], 'Cari di "Tag": serapan → カメラ')
    scoped('tag', 'belajar', [], 'Cari di "Tag": kata yang hanya ada di Arti TIDAK ketemu')

    # ---- kombinasi: kolom + kata + jenis + tag + status ----
    open_filter(page); opt(page, 'type:noun'); opt(page, 'tag:n5'); opt(page, 'status:new'); close_filter(page); search(page, 'a')
    exp = page.evaluate("""() => { const cs = FC.userDecks.cards(window.__deck); const st = FC.cardSearch.statusFn();
      return cs.filter(c => c.type === 'noun' && (c.info && c.info.tags || []).some(t => t.toLowerCase() === 'n5') && st(c) === 'new' && JSON.stringify([c.front, c.back, c.backSub, c.example, c.exampleMeaning, c.info]).toLowerCase().includes('a')).map(c => c.front); }""")
    check('kombinasi (kata + jenis + tag + status) sama dengan perhitungan manual', rows(page) == exp and len(exp) > 0, (rows(page), exp))
    check('lencana = 3 kelompok filter; chip filter aktif tampil (Kata benda, #N5, Status: Baru) + Reset filter', page.locator('.my-editor .flt-badge').inner_text() == '3' and [page.locator('.flt-chip .flt-chip-t').nth(i).inner_text() for i in range(page.locator('.flt-chip').count())] == ['Kata benda', '#N5', 'Status: Baru'] and page.locator('.flt-reset').is_visible(), [page.locator('.flt-chip .flt-chip-t').nth(i).inner_text() for i in range(page.locator('.flt-chip').count())])
    check('penghitung: "N dari 10 kartu cocok"', count_text(page) == f'{len(exp)} dari 10 kartu cocok', count_text(page))
    page.screenshot(path=f'{OUT}/5-chips-aktif.png')
    page.locator('.flt-chip', has_text='Kata benda').locator('.tag-x').tap(); page.wait_for_timeout(150)
    check('chip × menghapus satu filter saja (jenis kata) — filter lain & kata cari tetap', page.locator('.flt-chip').count() == 2 and page.locator('.my-editor .flt-badge').inner_text() == '2' and page.locator('.my-editor input[type=search]').input_value() == 'a')
    page.locator('.flt-reset').tap(); page.wait_for_timeout(150)
    check('Reset filter (di chip): semua filter hilang, kata cari "a" TETAP', page.locator('.flt-active').is_hidden() and page.locator('.my-editor .flt-badge').is_hidden() and page.locator('.my-editor input[type=search]').input_value() == 'a' and len(rows(page)) > 0)
    search(page, '')

    # ---- empty state ----
    search(page, 'zzzzqqq')
    check('empty state: judul, penjelasan dengan kata cari, penghitung "0 dari 10"', page.locator('.my-noresult h3').inner_text() == 'Tidak ada kartu yang cocok' and 'zzzzqqq' in page.locator('.my-noresult p').first.inner_text() and count_text(page) == '0 dari 10 kartu cocok', (count_text(page)))
    check('empty state: hanya "Hapus pencarian" (belum ada filter)', page.locator('.my-noresult-actions .btn').count() == 1 and page.locator('.my-noresult-actions .btn').inner_text() == 'Hapus pencarian')
    page.screenshot(path=f'{OUT}/6-empty.png')
    open_filter(page); opt(page, 'type:verb'); close_filter(page)
    check('empty state dengan kata + filter: dua tombol (Reset filter, Hapus pencarian)', page.locator('.my-noresult-actions .btn').count() == 2)
    page.locator('.my-noresult-actions .btn', has_text='Reset filter').tap(); page.wait_for_timeout(150)
    check('empty state → Reset filter: filter hilang, kata cari tetap (masih kosong hasilnya)', page.locator('.my-editor .flt-badge').is_hidden() and page.locator('.my-noresult').count() == 1)
    page.locator('.my-noresult-actions .btn', has_text='Hapus pencarian').tap(); page.wait_for_timeout(150)
    check('empty state → Hapus pencarian: semua kartu kembali', len(rows(page)) == 10 and page.locator('.my-noresult').count() == 0 and page.locator('.my-editor input[type=search]').input_value() == '')
    open_filter(page); opt(page, 'type:noun'); opt(page, 'tag:alam'); close_filter(page)
    check('empty state hanya karena filter (tanpa kata): pesan khusus filter', rows(page) == [] and 'filter' in page.locator('.my-noresult p').first.inner_text())
    open_filter(page); page.locator('.flt-foot .btn-quiet').tap(); page.wait_for_timeout(150)
    check('Reset Filter di lembar: semua pilihan kosong, daftar penuh lagi, lencana hilang', len(rows(page)) == 10 and page.locator('.flt-opt[aria-pressed="true"]').count() == 1 and pressed(page, 'scope:all') and page.locator('.flt-foot .btn-quiet').is_disabled() and page.locator('.my-editor .flt-badge').is_hidden())
    close_filter(page)

    # ---- PENCARIAN TIDAK MENGUBAH APA PUN, indeks tidak dibangun ulang saat mengetik ----
    check('selama semua pencarian/filter di atas: 0 penulisan ke penyimpanan', page.evaluate('window.__writes') == 0, page.evaluate('window.__writes'))
    check('isi kartu, id, info, jadwal FSRS, dan seluruh isi penyimpanan persis sama seperti sebelum mencari', page.evaluate('window.__snap() === window.__before'))
    check('indeks pencarian TIDAK dibangun ulang saat mengetik/memfilter (0 kali)', page.evaluate('window.__index') == 0, page.evaluate('window.__index'))
    check('tidak ada galat JavaScript', not errs, errs)

    # ---- mengubah kartu saat filter aktif: indeks dibangun ulang 1x, filter tetap, hasil mutakhir ----
    open_filter(page); opt(page, 'tag:alam'); close_filter(page)
    page.locator('.my-row').first.tap(); page.wait_for_selector('.sheet form.my-form', timeout=4000); page.wait_for_timeout(300)
    page.evaluate("""() => { const d = document.querySelector('.sheet details.my-info'); d.open = true; const ta = d.querySelectorAll('textarea'); ta[0].value = 'catatan baru xylophone'; ta[0].dispatchEvent(new Event('input', { bubbles: true })); }""")
    page.locator('.sheet button[type=submit]').last.tap(); page.wait_for_timeout(700)
    check('ubah kartu saat filter aktif: filter tetap, indeks dibangun ulang tepat 1×', page.locator('.my-editor .flt-badge').inner_text() == '1' and page.evaluate('window.__index') == 1, page.evaluate('window.__index'))
    reset_all(page)
    search(page, 'xylophone'); check('catatan yang baru diubah langsung bisa dicari', rows(page) == ['山'], rows(page))
    check('ID kartu tidak berubah setelah diubah', page.evaluate("FC.userDecks.cards(window.__deck).find(c => c.front === '山')._id") == page.evaluate("FC.userDecks.cards(window.__deck)[9]._id"))
    search(page, '')
    # furigana: gambar ulang tidak mereset pencarian
    search(page, '#n5'); n_before = rows(page); page.evaluate("FC.bus.emit('furigana')"); page.wait_for_timeout(150)
    check('gambar ulang (furigana) tidak mereset pencarian & filter, tanpa membangun ulang indeks', rows(page) == n_before and page.evaluate('window.__index') == 1)
    search(page, '')

    # ---- layar kecil 360px: tata letak ----
    page.set_viewport_size({'width': 360, 'height': 640}); page.wait_for_timeout(300)
    search(page, 'a'); open_filter(page); opt(page, 'type:noun'); opt(page, 'tag:n5'); opt(page, 'tag:pendidikan')
    page.screenshot(path=f'{OUT}/7-filter-360.png')
    sh = page.locator('.sheet').bounding_box(); fo = page.locator('.flt-foot .btn-primary').bounding_box(); body = page.locator('.flt-body').evaluate('e => [e.scrollWidth, e.clientWidth]')
    check('360px: tombol "Tampilkan" selalu kelihatan di dalam layar', fo['y'] + fo['height'] <= 640 and fo['y'] >= 0, fo)
    check('360px: lembar tidak melebihi tinggi layar & isi tidak meluber ke samping', sh['y'] >= 0 and sh['y'] + sh['height'] <= 641 and body[0] <= body[1] + 1, (sh, body))
    check('360px: semua chip ≥ 40px tingginya (mudah diketuk)', all(page.locator('.flt-opt').nth(i).bounding_box()['height'] >= 39.5 for i in range(page.locator('.flt-opt').count())))
    close_filter(page)
    check('360px: halaman tidak bergeser ke samping (tanpa gulir horizontal)', page.evaluate('document.documentElement.scrollWidth <= window.innerWidth') and page.evaluate("(() => { const b = document.querySelector('.my-editor .full-body'); return b.scrollWidth <= b.clientWidth + 1; })()"))
    page.screenshot(path=f'{OUT}/8-editor-360.png')
    reset_all(page); search(page, '')
    page.set_viewport_size({'width': 390, 'height': 780})

    # ---- mode gelap ----
    page.evaluate("document.documentElement.setAttribute('data-theme', 'dark')"); page.wait_for_timeout(200)
    open_filter(page); opt(page, 'type:noun'); opt(page, 'status:new')
    page.screenshot(path=f'{OUT}/9-filter-gelap.png')
    badge_ok = page.evaluate("""() => { const f = n => getComputedStyle(document.querySelector(n)); const b = f('.my-editor .flt-badge'); return [b.backgroundColor, b.color]; }""")
    check('mode gelap: lencana punya warna latar dan teks berbeda (terbaca)', badge_ok[0] != badge_ok[1], badge_ok)
    close_filter(page); reset_all(page)
    page.evaluate("document.documentElement.setAttribute('data-theme', 'light')")

    # ---- deck 3000 kartu: pemuatan bertahap + kecepatan ----
    # deck 3000 kartu ber-info lewat jalur pemulihan cadangan (kunci ud:/ux: lalu UD.load), sama seperti memulihkan berkas cadangan
    big = page.evaluate("""async () => { const id = 'u_qabig0001', types = ['noun', 'verb', 'i-adj', 'na-adj', 'pronoun', 'adjective', 'kanji', ''];
      const cards = [], ux = {};
      for (let i = 0; i < 3000; i++) {
        const cid = id + '.' + (i + 1).toString(36);
        const c = { id: cid, front: '語' + i + '彙', back: 'ご' + i, backSub: 'arti kata nomor ' + i, example: '例文' + i + 'です。', exampleMeaning: 'contoh nomor ' + i };
        if (types[i % 8]) c.type = types[i % 8];
        cards.push(c);
        if (i % 3) ux[cid] = { x: { note: 'catatan nomor ' + i, mnemonic: 'keledai ' + i, tags: ['N' + (i % 5 + 1), 'bab' + (i % 40), 'tema' + (i % 7)] } };
      }
      await FC.store.setKv('ud:' + id, { v: 1, id, title: 'QA Besar', sub: '', created: Date.now(), updated: Date.now(), seq: 3001, cards });
      await FC.store.setKv('ux:' + id, { v: 1, id, cards: ux });
      FC.userDecks.load(); return { id, added: FC.userDecks.cards(id).length, withInfo: FC.userDecks.infoCount(id) }; }""")
    check('deck besar dimuat: 3000 kartu, 2000 di antaranya ber-info/tag', big['added'] == 3000 and big['withInfo'] == 2000, big)
    page.evaluate("""() => { FC.ui.closeAllLayers(); }"""); page.wait_for_timeout(300)
    page.evaluate("id => { window.__deck = id; FC.myDecks.openEditor(id); }", big['id']); page.wait_for_selector('.my-editor .my-row'); page.wait_for_timeout(500)
    check('3000 kartu: hanya 40 baris digambar awalnya (pemuatan bertahap dipertahankan)', page.locator('.my-editor .my-row').count() == 40 and count_text(page).replace('.', '').replace(',', '').startswith('3000 kartu'), (page.locator('.my-editor .my-row').count(), count_text(page)))
    page.evaluate("""() => { window.__index = 0; const oi = FC.cardSearch.index; FC.cardSearch.index = function () { window.__index++; return oi.apply(this, arguments); }; }""")
    # ukur: dari input sampai DOM berubah
    def timed(q):
        return page.evaluate("""(q) => new Promise(resolve => { const inp = document.querySelector('.my-editor .my-searchbar input[type=search]'); const c = document.querySelector('.my-editor .result-count');
          const t0 = performance.now(); const mo = new MutationObserver(() => { mo.disconnect(); resolve([performance.now() - t0, document.querySelectorAll('.my-editor .my-row').length, c.textContent]); });
          mo.observe(c, { childList: true, characterData: true, subtree: true }); inp.value = q; inp.dispatchEvent(new Event('input', { bubbles: true })); }); """, q)
    for q in ['n', 'no', 'nom', 'nomor', 'nomor 2']:
        timed(q)
    exp_phrase = sum(1 for i in range(3000) if str(i).startswith('29'))      # "nomor 29" sebagai frasa: 29, 290-299, 2900-2999
    t, nrows, txt = timed('"nomor 29"')
    check(f'3000 kartu: mengetik → hasil muncul < 400 ms (termasuk jeda debounce 120 ms); frasa "nomor 29" = {exp_phrase} hasil', t < 400 and txt.startswith(f'{exp_phrase} dari'), (round(t), txt))
    t2, n2, txt2 = timed('nomor 29')
    check('3000 kartu: dua kata tanpa kutip = AND (lebih banyak dari frasa) dan tetap cepat', t2 < 400 and int(txt2.split(' dari')[0]) > exp_phrase, (round(t2), txt2))
    t, nrows, txt = timed('nomor')
    check('3000 kartu: pencarian luas "nomor" → ribuan cocok tetapi baris yang digambar tetap 40', nrows == 40 and 'dari' in txt, (nrows, txt))
    page.locator('.my-editor .full-body').evaluate('e => e.scrollTo(0, e.scrollHeight)'); page.wait_for_timeout(500)
    check('pemuatan bertahap jalan pada hasil pencarian: gulir ke bawah → baris bertambah', page.locator('.my-editor .my-row').count() > 40, page.locator('.my-editor .my-row').count())
    check('3000 kartu: indeks tidak dibangun ulang selama mengetik/menggulir (0 kali)', page.evaluate('window.__index') == 0, page.evaluate('window.__index'))
    open_filter(page); page.screenshot(path=f'{OUT}/10-filter-besar.png')
    opt(page, 'type:noun'); opt(page, 'tag:n3')
    exp_big = page.evaluate("""() => { const st = FC.cardSearch.newState(); st.q = 'nomor'; st.types = ['noun']; st.tags = ['n3']; const i = FC.cardSearch.index(FC.userDecks.cards(window.__deck)); return FC.cardSearch.run(i, st, null).length; }""")
    check('3000 kartu: kata + jenis + tag memberi jumlah sama dengan penghitungan terpisah (' + str(exp_big) + ')', count_text(page).startswith(f'{exp_big} dari'), count_text(page))
    check('3000 kartu: daftar tag >20 → tombol "Tampilkan semua tag"; tag terpilih selalu terlihat', page.locator('.flt-more').count() == 1 and pressed(page, 'tag:n3'))
    page.locator('.flt-more').tap(); page.wait_for_timeout(200)
    check('"Tampilkan semua tag" memuat seluruh tag (5 N + 40 bab + 7 tema = 52)', page.locator('.flt-opt[data-k^="tag:"]').count() == 52, page.locator('.flt-opt[data-k^="tag:"]').count())
    close_filter(page)
    check('tidak ada galat JavaScript di seluruh uji', not errs, errs)

    br.close()

ok = sum(results); print(f'\nCari & Filter (Chromium): {ok} lulus, {len(results) - ok} gagal  — tangkapan layar di {OUT}')
sys.exit(0 if ok == len(results) else 1)
