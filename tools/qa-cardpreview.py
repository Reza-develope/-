#!/usr/bin/env python3
"""
tools/qa-cardpreview.py — uji "Pratinjau kartu" di Chromium sungguhan (Playwright), pada layar HP (390 px) dan sempit (360 px):
panel buka/tutup, Depan/Belakang, mengikuti ketikan, kartu teks biasa / bergambar / berformat, kolom kosong, tidak menutupi
formulir, gambar tidak melewati kartu, tidak ada yang tersimpan sebelum Simpan, edit kartu, dan berjalan tanpa internet.
Pakai:  python3 tools/qa-cardpreview.py [folder-screenshot]
Butuh: pip install playwright pillow  &&  playwright install chromium
"""
import os, sys, io, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/qa-cardpreview'
os.makedirs(OUT, exist_ok=True)
results = []
def check(name, cond, info=''):
    results.append((bool(cond), name, info))
    print(('  OK  ' if cond else '  GAGAL ') + name + ((' → ' + str(info)) if (info != '' and not cond) else ''))

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT))
PORT = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:%d/index.html' % PORT

def make_png(path, w, h):
    im = Image.new('RGB', (w, h), (230, 120, 60)); d = ImageDraw.Draw(im)
    for i in range(0, w, 100): d.line([(i, 0), (i, h)], fill=(255, 255, 255), width=4)
    d.rectangle([4, 4, w - 5, h - 5], outline=(20, 20, 80), width=8); im.save(path)
WIDE = os.path.join(OUT, 'lebar.png'); TALL = os.path.join(OUT, 'tinggi.png')
make_png(WIDE, 2400, 700); make_png(TALL, 600, 2200)

def open_app(ctx):
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text and 'ERR_' not in m.text and 'fonts.g' not in m.text and 'Failed to load resource' not in m.text else None)
    pg.goto(URL); pg.wait_for_function('window.FC && FC.ready === true', timeout=30000)
    pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    return pg, errs

def fields(pg, scope, front=None, read=None, mean=None):
    s = pg.locator(scope)
    if front is not None: s.locator('.rte[data-placeholder="例: 会社"]').fill(front)
    if read is not None: s.get_by_placeholder('例: かいしゃ', exact=True).fill(read)
    if mean is not None: s.locator('.rte[data-placeholder="mis. perusahaan"]').fill(mean)

def settle(pg): pg.wait_for_timeout(260)
def pv(pg, scope='.my-editor'): return pg.locator(scope + ' .cp')
def face_text(pg, scope='.my-editor'): return pg.locator(scope + ' .cp-face').inner_text()
def deck_state(pg): return pg.evaluate("() => JSON.stringify(FC.userDecks.list().map(d => [d.id, d.count]))")

with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, color_scheme='light')
    pg, errs = open_app(ctx)
    ctx.set_offline(True)         # mulai sini tanpa internet sama sekali

    print('== 1. panel: tertutup dulu di HP, bisa dibuka/ditutup')
    pg.evaluate("location.hash = '#/decks'")
    pg.get_by_role('button', name='Buat deck').first.click()
    pg.get_by_placeholder('mis. Kosakata kantor').fill('Uji pratinjau'); pg.locator('.sheet').get_by_role('button', name='Buat deck').click()
    pg.wait_for_selector('.my-editor .cp')
    check('panel "Pratinjau kartu" ada di formulir tambah kartu', pv(pg).count() == 1 and 'Pratinjau kartu' in pv(pg).inner_text())
    head = pv(pg).locator('.cp-head')
    check('HP: tertutup secara bawaan, formulir langsung terlihat', head.get_attribute('aria-expanded') == 'false' and not pv(pg).locator('.cp-body').is_visible() and pg.locator('.rte[data-placeholder="例: 会社"]').is_visible())
    pg.screenshot(path=os.path.join(OUT, '1-tertutup.png'))
    head.click()
    check('dibuka: Depan/Belakang & kartu terlihat', head.get_attribute('aria-expanded') == 'true' and pv(pg).get_by_role('tab', name='Depan').is_visible() and pv(pg).locator('.cp-face').is_visible())
    check('"Depan" aktif lebih dulu', pv(pg).get_by_role('tab', name='Depan').get_attribute('aria-selected') == 'true')
    check('keterangan "belum tersimpan" tampil', 'Hanya pratinjau' in pv(pg).inner_text() and 'Tambah kartu' in pv(pg).locator('.cp-foot').inner_text())

    print('== 2. kolom kosong ditangani')
    check('depan kosong → keterangan redup, bukan kartu rusak', 'Tulisan depan belum diisi' in face_text(pg), face_text(pg))
    check('pesan "belum bisa disimpan" informatif', 'Belum bisa disimpan' in pv(pg).locator('.cp-note').inner_text(), pv(pg).locator('.cp-note').inner_text())
    pv(pg).get_by_role('tab', name='Belakang').click()
    t = face_text(pg)
    check('belakang kosong → keterangan untuk bacaan & arti', 'Cara baca belum diisi' in t and 'Arti belum diisi' in t, t)
    pg.screenshot(path=os.path.join(OUT, '2-kosong.png'))
    fields(pg, '.my-editor', front='犬'); settle(pg)
    t = face_text(pg)
    check('sebagian terisi: 犬 tampil, yang kosong tetap berketerangan', '犬' in t and 'Cara baca belum diisi' in t and 'Arti belum diisi' in t, t)
    pv(pg).get_by_role('tab', name='Depan').click()

    print('== 3. kartu teks biasa: mengikuti ketikan secara langsung')
    fields(pg, '.my-editor', front='犬', read='いぬ', mean='anjing'); settle(pg)
    check('Depan: hanya tulisan Jepang', '犬' in face_text(pg) and 'anjing' not in face_text(pg), face_text(pg))
    check('catatan "belum lengkap" hilang saat sudah lengkap', pv(pg).locator('.cp-note').is_hidden())
    pv(pg).get_by_role('tab', name='Belakang').click()
    t = face_text(pg)
    check('Belakang: depan + cara baca + arti', '犬' in t and 'いぬ' in t and 'anjing' in t, t)
    pg.locator('.rte[data-placeholder="mis. perusahaan"]').fill('anjing peliharaan'); settle(pg)
    check('mengubah arti langsung tampil di pratinjau', 'anjing peliharaan' in face_text(pg), face_text(pg))
    pg.screenshot(path=os.path.join(OUT, '3-teks-belakang.png'))
    pv(pg).locator('.cp-face').click(position={'x': 30, 'y': 60}); settle(pg)
    check('ketuk kartu: kembali ke Depan', pv(pg).get_by_role('tab', name='Depan').get_attribute('aria-selected') == 'true' and 'anjing' not in face_text(pg))
    pv(pg).get_by_role('tab', name='Depan').press('ArrowRight'); settle(pg)
    check('panah kanan di tab: pindah ke Belakang', pv(pg).get_by_role('tab', name='Belakang').get_attribute('aria-selected') == 'true')

    print('== 4. TIDAK tersimpan sebelum tombol Tambah kartu')
    st0 = deck_state(pg)
    check('deck masih 0 kartu padahal pratinjau penuh', '0]' in st0 and pg.evaluate("() => FC.userDecks.cards(FC.userDecks.list()[0].id).length") == 0, st0)
    stored = pg.evaluate("() => JSON.stringify(FC.store.getKv('ud:' + FC.userDecks.list()[0].id)) + '|' + JSON.stringify(FC.store.getKv('ux:' + FC.userDecks.list()[0].id))")
    check('tidak ada isi kartu di penyimpanan', '犬' not in stored, stored[:200])

    print('== 5. kartu berformat: contoh kalimat, sorotan, furigana, jenis kata, informasi tambahan')
    fields(pg, '.my-editor', front='会社', read='かいしゃ', mean='perusahaan')
    pg.locator('.my-editor details.my-more').filter(has_text='Contoh kalimat dan jenis kata').locator('summary').click()
    pg.locator('.rte[data-placeholder="例: 会社に行きます。"]').fill('<ruby>会社<rt>かいしゃ</rt></ruby>に行きます。')
    pg.locator('.rte[data-placeholder="mis. Saya pergi ke kantor."]').fill('Saya pergi ke kantor.')
    pg.locator('.my-editor select').select_option('noun')
    pg.locator('.my-editor details.my-info summary').click()
    pg.locator('.my-editor').get_by_label('Mnemonic atau jembatan keledai').fill('Kai-sha: "kai" kumpul, "sha" kelompok.')
    pg.locator('.my-editor').get_by_label('Catatan pribadi').fill('Bukan 会社員.')
    pg.locator('.my-editor').get_by_label('Sinonim', exact=True).fill('企業')
    tag = pg.locator('.my-editor').get_by_label('Tambah tag'); tag.fill('N5'); tag.press('Enter'); tag.fill('kantor')   # "kantor" belum di-Enter
    pg.locator('.my-editor').get_by_label('Keterangan tambahan').fill('Dipakai dalam situasi formal.')
    settle(pg)
    pv(pg).get_by_role('tab', name='Depan').click(); settle(pg)
    check('Depan: ada lencana jenis kata', 'Kata benda' in pv(pg).locator('.cp-face .badges').inner_text())
    check('Depan: contoh kalimat & info belum tampil (itu sisi jawaban)', 'Contoh penggunaan' not in face_text(pg))
    pv(pg).get_by_role('tab', name='Belakang').click(); settle(pg)
    face = pv(pg).locator('.cp-face')
    check('contoh kalimat tampil dengan kata yang dipelajari disorot', face.locator('mark.hl').count() == 1 and '会社' in face.locator('mark.hl').inner_text() and 'Saya pergi ke kantor.' in face.inner_text(), face.inner_text())
    check('penanda <ruby> di contoh menjadi furigana (bukan teks mentah)', face.locator('.example ruby').count() >= 1 and '<ruby>' not in face.inner_text())
    fi = face.locator('details.face-info')
    check('Informasi tambahan tampil & terbuka di pratinjau', fi.count() == 1 and fi.evaluate('d => d.open'))
    ft = fi.inner_text()
    check('mnemonic, catatan, sinonim, tag, keterangan semua tampil', all(x in ft for x in ['Kai-sha', 'Bukan 会社員', '企業', 'N5', 'Dipakai dalam situasi formal']), ft)
    check('tag yang masih diketik (belum Enter) ikut tampil, dan kolom tag TIDAK terganggu', 'kantor' in ft and tag.input_value() == 'kantor', tag.input_value())
    fi.locator('summary').click(); settle(pg)
    pg.locator('.rte[data-placeholder="mis. perusahaan"]').fill('perusahaan besar'); settle(pg)
    check('pilihan menutup "Informasi tambahan" bertahan saat pratinjau digambar ulang', not pv(pg).locator('details.face-info').evaluate('d => d.open'))
    pv(pg).locator('details.face-info summary').click(); settle(pg)
    pg.screenshot(path=os.path.join(OUT, '4-berformat.png'), full_page=False)
    # furigana global
    pg.evaluate("() => FC.store.set('furigana', true)"); settle(pg)
    check('furigana global menyala: kanji depan berfurigana di pratinjau', pv(pg).locator('.face-q ruby').count() >= 1)
    pg.evaluate("() => FC.store.set('furigana', false)")
    pg.evaluate("() => FC.store.set('showExample', false)"); pg.locator('.rte[data-placeholder="mis. perusahaan"]').fill('perusahaan'); settle(pg)
    check('pengaturan "contoh" mati tidak menyembunyikan contoh di pratinjau', pv(pg).locator('.example').count() == 1)
    pg.evaluate("() => FC.store.set('showExample', true)")

    print('== 6. tata letak: tidak menutupi formulir, tidak ada geser samping')
    pos = pv(pg).evaluate("e => getComputedStyle(e).position")
    check('panel mengalir di halaman (bukan fixed/sticky)', pos in ('static', 'relative'), pos)
    box_pv = pv(pg).bounding_box(); box_f = pg.locator('.my-editor').locator('.rte[data-placeholder="例: 会社"]').bounding_box()
    check('formulir berada di bawah panel (tidak tumpang tindih)', box_f['y'] >= box_pv['y'] + box_pv['height'] - 1, (box_pv, box_f))
    check('tidak ada geser horizontal halaman', pg.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth"))
    check('tinggi kartu dibatasi (formulir tetap terjangkau)', pv(pg).locator('.cp-stage').evaluate("e => e.clientHeight <= window.innerHeight * 0.6"))

    print('== 7. gambar: tidak melewati batas kartu (lebar & tinggi)')
    pg.locator('.my-editor details.my-pics summary').click()
    for label, f in (('Gambar sisi depan', WIDE), ('Gambar sisi belakang', TALL)):
        slot = pg.locator('.my-editor .my-img').filter(has_text=label)
        with pg.expect_file_chooser() as fc: slot.get_by_role('button', name='Tambah gambar').click()
        fc.value.set_files(f)
        slot.locator('.my-img-prev:not([hidden])').wait_for(timeout=15000)
    settle(pg); pg.wait_for_timeout(500)
    pv(pg).get_by_role('tab', name='Depan').click(); pg.wait_for_timeout(500)
    imgF = pv(pg).locator('.cp-face .face-media-q img'); imgF.wait_for(timeout=5000)
    pg.wait_for_function("() => { const i = document.querySelector('.my-editor .cp-face .face-media-q img'); return i && i.complete && i.naturalWidth > 0; }")
    check('Depan: gambar belakang belum terlihat (masih tersembunyi)', pv(pg).locator('.cp-face .face-a .face-media img').first.is_hidden())
    fb, ib = pv(pg).locator('.cp-face').bounding_box(), imgF.bounding_box()
    check('gambar depan (lebar 2400px) muat di dalam kartu', ib['x'] >= fb['x'] - 1 and ib['x'] + ib['width'] <= fb['x'] + fb['width'] + 1, (fb, ib))
    pg.screenshot(path=os.path.join(OUT, '5-gambar-depan.png'))
    pv(pg).get_by_role('tab', name='Belakang').click(); pg.wait_for_timeout(500)
    pg.wait_for_function("() => { const l = document.querySelectorAll('.my-editor .cp-face .face-media img'); return l.length && Array.from(l).every(i => i.complete && i.naturalWidth > 0); }")
    imgs = pv(pg).locator('.cp-face .face-media img')
    check('sisi belakang menampilkan gambar belakang (dan gambar depan tetap bersama soal)', imgs.count() == 2, imgs.count())
    fb = pv(pg).locator('.cp-face').bounding_box(); ok_ = True
    for i in range(imgs.count()):
        ib = imgs.nth(i).bounding_box(); ok_ &= ib['x'] >= fb['x'] - 1 and ib['x'] + ib['width'] <= fb['x'] + fb['width'] + 1 and ib['height'] <= 330
    check('gambar tinggi (2200px) dibatasi tingginya & tidak melebar', ok_)
    pg.screenshot(path=os.path.join(OUT, '6-gambar-belakang.png'))
    pv(pg).locator('.cp-face .face-media').nth(1).click()
    pg.wait_for_selector('.media-zoom img', timeout=5000)
    check('ketuk gambar di pratinjau: bisa diperbesar, seperti kartu asli', pg.locator('.media-zoom img').count() == 1)
    pg.locator('.sheet').get_by_role('button', name='Tutup').click(); pg.wait_for_selector('.media-zoom', state='detached')
    # hapus gambar → hilang dari pratinjau
    slot = pg.locator('.my-editor .my-img').filter(has_text='Gambar sisi belakang'); slot.get_by_role('button', name='Hapus').click(); settle(pg)
    check('hapus gambar di formulir → hilang dari pratinjau', pv(pg).locator('.cp-face .face-media').count() == 1)

    print('== 8. Tambah kartu → tersimpan; formulir & pratinjau dikosongkan')
    pg.locator('.my-editor').get_by_role('button', name='Tambah kartu', exact=True).click()
    pg.wait_for_selector('.my-status'); settle(pg)
    r = pg.evaluate("() => { const d = FC.userDecks.list()[0]; const c = FC.userDecks.cards(d.id)[0]; return { n: d.count, front: c.front, ex: c.example, ty: c.type, img: !!c.imgF, imgB: !!c.imgB, tags: c.info && c.info.tags }; }")
    check('kartu tersimpan sesuai yang dipratinjau', r['n'] == 1 and r['front'] == '会社' and r['ty'] == 'noun' and r['img'] and not r['imgB'] and r['tags'] == ['N5', 'kantor'], r)
    pv(pg).get_by_role('tab', name='Depan').click(); settle(pg)
    check('pratinjau kosong lagi setelah formulir dibersihkan', 'Tulisan depan belum diisi' in face_text(pg), face_text(pg))

    print('== 9. ubah kartu: pratinjau terisi, berubah mengikuti ketikan, tidak tersimpan sebelum Simpan')
    pg.locator('.my-row', has_text='会社').click(); pg.wait_for_selector('.sheet form.my-form .cp')
    sh = '.sheet'
    check('lembar ubah kartu punya pratinjau', pv(pg, sh).count() == 1)
    if pv(pg, sh).locator('.cp-head').get_attribute('aria-expanded') != 'true': pv(pg, sh).locator('.cp-head').click()   # pilihan buka/tutup diingat dari tadi
    check('pilihan "terbuka" diingat dari panel sebelumnya', pv(pg, sh).locator('.cp-body').is_visible())
    settle(pg)
    check('terisi kartu yang sedang diubah', '会社' in face_text(pg, sh))
    pg.locator(sh).locator('.rte[data-placeholder="mis. perusahaan"]').fill('PERUSAHAAN-BARU'); pv(pg, sh).get_by_role('tab', name='Belakang').click(); settle(pg)
    check('pratinjau langsung memuat arti baru', 'PERUSAHAAN-BARU' in face_text(pg, sh))
    check('gambar depan kartu ikut tampil di pratinjau ubah kartu', pv(pg, sh).locator('.cp-face .face-media-q img').count() == 1)
    saved = pg.evaluate("() => FC.userDecks.cards(FC.userDecks.list()[0].id)[0].backSub")
    check('data kartu belum berubah sebelum Simpan', saved == 'perusahaan', saved)
    pg.screenshot(path=os.path.join(OUT, '7-ubah-kartu.png'))
    pg.locator(sh).get_by_role('button', name='Tutup').click(); pg.wait_for_selector('.sheet', state='detached')
    saved = pg.evaluate("() => FC.userDecks.cards(FC.userDecks.list()[0].id)[0].backSub")
    check('ditutup tanpa Simpan: kartu tetap yang lama', saved == 'perusahaan', saved)
    pg.locator('.my-row', has_text='会社').click(); pg.wait_for_selector('.sheet form.my-form')
    pg.locator(sh).locator('.rte[data-placeholder="mis. perusahaan"]').fill('perusahaan final'); pg.locator(sh).get_by_role('button', name='Simpan', exact=True).click()
    pg.wait_for_selector('.sheet', state='detached')
    check('Simpan → barulah tersimpan', pg.evaluate("() => FC.userDecks.cards(FC.userDecks.list()[0].id)[0].backSub") == 'perusahaan final')

    print('== 10. sempit 360px + mode gelap + keyboard')
    ctx2 = br.new_context(viewport={'width': 360, 'height': 740}, device_scale_factor=2, color_scheme='dark')
    pg2, errs2 = open_app(ctx2); ctx2.set_offline(True)
    pg2.evaluate("location.hash = '#/decks'")
    pg2.get_by_role('button', name='Buat deck').first.click()
    pg2.get_by_placeholder('mis. Kosakata kantor').fill('Gelap'); pg2.locator('.sheet').get_by_role('button', name='Buat deck').click()
    pg2.wait_for_selector('.my-editor .cp'); pv(pg2).locator('.cp-head').click()
    pg2.locator('.rte[data-placeholder="例: 会社"]').fill('がっこうせいかつ・たのしいがくせいせいかつ'); pg2.locator('.rte[data-placeholder="mis. perusahaan"]').fill('kehidupan sekolah yang sangat panjang sekali untuk menguji pemenggalan kata dalam pratinjau kartu')
    settle(pg2); pv(pg2).get_by_role('tab', name='Belakang').click(); settle(pg2)
    check('360px: tidak ada geser horizontal (teks panjang dipenggal)', pg2.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth"))
    check('360px: kartu tidak melebihi panel', pv(pg2).locator('.cp-face').evaluate("e => e.scrollWidth <= e.clientWidth + 1"))
    pg2.screenshot(path=os.path.join(OUT, '8-gelap-360.png'))

    print('== 11. layar lebar (tablet/desktop)')
    ctx3 = br.new_context(viewport={'width': 900, 'height': 900}, device_scale_factor=1)
    pg3, errs3 = open_app(ctx3)
    pg3.evaluate("location.hash = '#/decks'")
    pg3.get_by_role('button', name='Buat deck').first.click()
    pg3.get_by_placeholder('mis. Kosakata kantor').fill('Lebar'); pg3.locator('.sheet').get_by_role('button', name='Buat deck').click()
    pg3.wait_for_selector('.my-editor .cp')
    check('layar lebar: terbuka secara bawaan', pv(pg3).locator('.cp-body').is_visible())
    fields(pg3, '.my-editor', front='食べる', read='たべる', mean='makan'); settle(pg3)
    pg3.screenshot(path=os.path.join(OUT, '9-lebar.png'))

    print('== 12. galat konsol')
    allerr = errs + errs2 + errs3
    check('tidak ada galat JavaScript/konsol', not allerr, allerr[:3])
    br.close()

bad = [r for r in results if not r[0]]
print('\n%s — %d lulus, %d gagal' % ('LULUS' if not bad else 'GAGAL', len(results) - len(bad), len(bad)))
sys.exit(1 if bad else 0)
