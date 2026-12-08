#!/usr/bin/env python3
"""
tools/qa-cardinfo.py — uji "Informasi tambahan kartu" di Chromium sungguhan (Playwright): formulir ringkas, bagian yang bisa
dibuka/ditutup, tag (tambah/hapus), simpan, edit, bertahan setelah dimuat ulang (IndexedDB), tampil saat belajar,
kartu lama/tanpa info tetap normal, FSRS & ID tidak berubah, dan tidak ada galat konsol.
Pakai:  python3 tools/qa-cardinfo.py [folder-screenshot]
Butuh: pip install playwright  &&  playwright install chromium
"""
import os, sys, threading, functools, http.server, socketserver, json
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/qa-cardinfo'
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

def open_app(ctx):
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text and 'ERR_' not in m.text and 'fonts.g' not in m.text else None)
    pg.goto(URL); pg.wait_for_function('window.FC && FC.ready === true', timeout=30000)
    pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    return pg, errs

def main_fields(pg, front, read, mean):
    pg.locator('.rte[data-placeholder="例: 会社"]').fill(front)
    pg.get_by_placeholder('例: かいしゃ', exact=True).fill(read)
    pg.locator('.rte[data-placeholder="mis. perusahaan"]').fill(mean)

with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, color_scheme='light', service_workers='allow')
    pg, errs = open_app(ctx)

    print('== 1. formulir: ringkas, informasi tambahan tertutup')
    pg.evaluate("location.hash = '#/decks'")
    pg.get_by_role('button', name='Buat deck').first.click()
    pg.get_by_placeholder('mis. Kosakata kantor').fill('Info tambahan'); pg.locator('.sheet').get_by_role('button', name='Buat deck').click()
    pg.wait_for_selector('.my-editor')
    info = pg.locator('details.my-info')
    check('bagian "Informasi tambahan (opsional)" ada', info.count() == 1 and 'Informasi tambahan' in info.locator('summary').inner_text())
    check('tertutup secara bawaan: kolom tambahan tidak terlihat', not pg.get_by_label('Catatan pribadi').is_visible() and not pg.get_by_label('Sinonim').is_visible())
    check('kolom utama tetap terlihat lebih dulu', pg.locator('.rte[data-placeholder="例: 会社"]').is_visible() and pg.locator('.rte[data-placeholder="mis. perusahaan"]').is_visible())
    pg.screenshot(path=os.path.join(OUT, '1-formulir-tertutup.png'))
    info.locator('summary').click()
    check('dibuka: 6 kolom terlihat (catatan, mnemonic, sinonim, antonim, tag, keterangan)',
          all(pg.get_by_label(n, exact=True).is_visible() for n in ['Catatan pribadi', 'Mnemonic atau jembatan keledai', 'Sinonim', 'Antonim', 'Keterangan tambahan']) and pg.get_by_label('Tambah tag').is_visible())
    pg.screenshot(path=os.path.join(OUT, '2-formulir-terbuka.png'))
    info.locator('summary').click()
    check('bisa ditutup lagi', not pg.get_by_label('Sinonim').is_visible())

    print('== 2. kartu TANPA informasi tambahan tetap bisa dibuat (tidak ada kolom wajib)')
    main_fields(pg, '犬', 'いぬ', 'anjing')
    pg.get_by_role('button', name='Tambah kartu').click()
    pg.wait_for_selector('.my-status')
    check('kartu polos ditambahkan tanpa isi info', 'anjing' in pg.locator('.my-status').inner_text())
    r = pg.evaluate("() => { const id = FC.userDecks.list()[0].id; const c = FC.userDecks.cards(id)[0]; return { id, info: c.info === undefined, ux: FC.store.getKv('ux:' + id) === undefined }; }")
    check('tidak ada properti info & tidak ada rekaman ux', r['info'] and r['ux'], r)
    DECK = r['id']

    print('== 3. kartu dengan informasi tambahan (contoh 勉強) + tag mudah ditambah/dihapus')
    main_fields(pg, '勉強', 'べんきょう', 'Belajar.')
    info.locator('summary').click()
    pg.get_by_label('Mnemonic atau jembatan keledai').fill('Mengingat kata ini sebagai aktivitas untuk memperoleh ilmu.')
    pg.get_by_label('Sinonim', exact=True).fill('学習')
    tag = pg.get_by_label('Tambah tag')
    tag.fill('N5'); tag.press('Enter')
    tag.fill('pendidikan,')                      # koma langsung menambah
    tag.fill('kata benda'); tag.press('Enter')
    tag.fill('salah'); tag.press('Enter')
    check('4 tag tampil sebagai chip', pg.locator('.tag-chip').count() == 4, pg.locator('.tag-chip').count())
    pg.get_by_role('button', name='Hapus tag salah').click()
    check('menghapus tag dengan satu ketukan', pg.locator('.tag-chip').count() == 3 and 'salah' not in pg.locator('.tag-chips').inner_text())
    tag.fill('N5'); tag.press('Enter')
    check('tag kembar (N5) tidak ditambahkan lagi', pg.locator('.tag-chip').count() == 3)
    tag.press('Backspace')
    check('Backspace di kolom kosong menghapus tag terakhir', pg.locator('.tag-chip').count() == 2)
    tag.fill('kata benda'); tag.press('Enter')
    tag.fill('tertinggal')                       # belum di-Enter: harus ikut tersimpan saat Tambah kartu
    pg.screenshot(path=os.path.join(OUT, '3-tag.png'))
    pg.get_by_role('button', name='Tambah kartu').click()
    pg.wait_for_function("() => document.querySelector('.my-status') && document.querySelector('.my-status').textContent.includes('勉強')")
    check('formulir dikosongkan & bagian info ditutup lagi', pg.locator('.tag-chip').count() == 0 and not pg.get_by_label('Sinonim').is_visible() and pg.get_by_label('Mnemonic atau jembatan keledai').input_value() == '')
    saved = pg.evaluate("(id) => { const c = FC.userDecks.cards(id).find(x => x.front === '勉強'); return { cid: c._id, info: c.info, ux: FC.store.getKv('ux:' + id), ud: JSON.stringify(FC.store.getKv('ud:' + id)) }; }", DECK)
    check('info tersimpan lengkap (tag termasuk yang belum di-Enter)', saved['info'] == {'mnemonic': 'Mengingat kata ini sebagai aktivitas untuk memperoleh ilmu.', 'syn': '学習', 'tags': ['N5', 'pendidikan', 'kata benda', 'tertinggal']}, saved['info'])
    check('disimpan di ux:, rekaman ud: tidak berubah bentuk', saved['cid'] in saved['ux']['cards'] and 'mnemonic' not in saved['ud'], saved['ud'][:160])
    CID = saved['cid']

    print('== 4. edit: buka kartu, isi terbaca, ubah, simpan')
    pg.locator('.my-row', has_text='勉強').click()
    pg.wait_for_selector('.sheet form.my-form')
    check('lembar ubah: bagian info otomatis terbuka karena ada isinya', pg.locator('.sheet details.my-info').evaluate('d => d.open'))
    check('isi terbaca kembali di formulir', pg.locator('.sheet').get_by_label('Sinonim', exact=True).input_value() == '学習' and pg.locator('.sheet .tag-chip').count() == 4)
    pg.screenshot(path=os.path.join(OUT, '4-edit.png'))
    pg.locator('.sheet').get_by_label('Catatan pribadi').fill('Jangan tertukar dengan 勉強する.')
    pg.locator('.sheet').get_by_label('Antonim').fill('遊び')
    pg.locator('.sheet').get_by_role('button', name='Hapus tag tertinggal').click()
    pg.locator('.sheet').get_by_role('button', name='Simpan', exact=True).click()
    pg.wait_for_selector('.sheet', state='detached')
    after = pg.evaluate("(a) => { const c = FC.userDecks.cards(a[0]).find(x => x._id === a[1]); return c.info; }", [DECK, CID])
    check('hasil edit tersimpan (catatan, antonim, tag dikurangi)', after == {'note': 'Jangan tertukar dengan 勉強する.', 'mnemonic': 'Mengingat kata ini sebagai aktivitas untuk memperoleh ilmu.', 'syn': '学習', 'ant': '遊び', 'tags': ['N5', 'pendidikan', 'kata benda']}, after)

    print('== 5. kartu lama (tanpa info) bisa diedit tanpa merusak, lalu diberi info')
    pg.locator('.my-row', has_text='犬').click(); pg.wait_for_selector('.sheet form.my-form')
    check('kartu polos: bagian info tertutup & kosong', not pg.locator('.sheet details.my-info').evaluate('d => d.open') and pg.locator('.sheet .tag-chip').count() == 0)
    pg.locator('.sheet').get_by_role('button', name='Simpan', exact=True).click(); pg.wait_for_selector('.sheet', state='detached')
    r = pg.evaluate("(id) => FC.userDecks.cards(id).find(x => x.front === '犬').info === undefined", DECK)
    check('menyimpan kartu polos tanpa mengisi info tidak membuat info kosong', r)

    print('== 6. bertahan setelah muat ulang (IndexedDB)')
    pg.wait_for_timeout(600)
    pg.close()
    pg, errs2 = open_app(ctx); errs += errs2
    re_ = pg.evaluate("(a) => { const c = FC.userDecks.cards(a[0]).find(x => x._id === a[1]); return { info: c.info, n: FC.userDecks.cards(a[0]).length, plain: FC.userDecks.cards(a[0]).find(x => x.front === '犬').info === undefined }; }", [DECK, CID])
    check('setelah muat ulang: info kartu sama persis', re_['info'] == after and re_['n'] == 2 and re_['plain'], re_)

    print('== 7. belajar: info tersedia saat dibutuhkan, tidak mengganggu')
    pg.evaluate("(id) => FC.study.start({ type: 'deck', id })", DECK)
    pg.wait_for_selector('.study .face')
    def card_on_screen(): return pg.locator('.face-q').inner_text()
    seen_info = False; seen_plain = False
    for _ in range(2):
        txt = card_on_screen()
        pg.get_by_role('button', name='Tampilkan jawaban').click()
        if '勉強' in txt or pg.locator('.face-info').count():
            seen_info = True
            fi = pg.locator('.face-info')
            check('"Informasi tambahan" ada di sisi jawaban, tertutup dulu', fi.count() == 1 and not fi.evaluate('d => d.open') and not pg.locator('.info-text').first.is_visible())
            check('jawaban utama tetap terlihat', pg.locator('.face-amain').is_visible())
            pg.screenshot(path=os.path.join(OUT, '5-belajar-tertutup.png'))
            fi.locator('summary').click()
            body = pg.locator('.face-info').inner_text()
            check('dibuka: tag, mnemonic, catatan, sinonim, antonim tampil', all(s in body for s in ['N5', 'kata benda', 'Mnemonic', 'memperoleh ilmu', 'Catatan pribadi', '勉強する', '学習', '遊び']), body)
            check('membuka info tidak menilai kartu & jawaban tetap terbuka', pg.locator('.grades').is_visible() and pg.locator('.face-a').is_visible())
            pg.screenshot(path=os.path.join(OUT, '6-belajar-terbuka.png'))
            pg.locator('.face-info summary').click()
            check('bisa ditutup lagi', not pg.locator('.face-info').evaluate('d => d.open'))
        else:
            seen_plain = True
            check('kartu tanpa info: tidak ada bagian Informasi tambahan, tidak error', pg.locator('.face-info').count() == 0)
        pg.get_by_role('button', name='Bagus').click()
        if pg.locator('.finish').count(): break
        pg.wait_for_timeout(150)
    check('kedua jenis kartu (dengan dan tanpa info) dijumpai', seen_info and seen_plain)
    fs = pg.evaluate("(cid) => { const r = FC.store.getCard(cid + ':f'); return r ? { st: r.st, reps: r.reps, s: r.s, d: r.d } : null; }", CID)
    check('jawaban tercatat di FSRS (progres tetap jalan)', fs and fs['reps'] >= 1, fs)
    pg.get_by_role('button', name='Selesai').click() if pg.get_by_role('button', name='Selesai').count() else None

    print('== 8. edit info setelah dipelajari: ID & progres FSRS tidak berubah')
    before = pg.evaluate("(a) => JSON.stringify({ r: FC.store.getCard(a[1] + ':f'), ids: FC.userDecks.cards(a[0]).map(c => c._id) })", [DECK, CID])
    pg.evaluate("(a) => { const c = FC.userDecks.cards(a[0]).find(x => x._id === a[1]); return FC.userDecks.updateCard(a[0], a[1], { front: c.front, back: c.back, backSub: c.backSub, type: c.type, info: { note: 'diubah lagi' } }); }", [DECK, CID])
    after2 = pg.evaluate("(a) => JSON.stringify({ r: FC.store.getCard(a[1] + ':f'), ids: FC.userDecks.cards(a[0]).map(c => c._id) })", [DECK, CID])
    check('ID kartu dan rekaman FSRS persis sama', before == after2)

    print('== 9. Kartu Susah (bintang): salinan membawa info')
    pg.evaluate("(a) => { const c = FC.userDecks.cards(a[0]).find(x => x._id === a[1]); FC.store.setStar(a[1], c, a[0], true); }", [DECK, CID])
    check('salinan bintang berisi info', pg.evaluate("(cid) => FC.store.stars().find(m => m.cid === cid).c.info.note", CID) == 'diubah lagi')

    print('== 10. keamanan: isi aneh/HTML tampil sebagai teks')
    pg.evaluate("""(a) => { const c = FC.userDecks.cards(a[0]).find(x => x._id === a[1]); return FC.userDecks.updateCard(a[0], a[1], { front: c.front, back: c.back, backSub: c.backSub, type: c.type, info: { note: '<img src=x onerror="window.__xss=1">', tags: ['<b>tebal</b>'] } }); }""", [DECK, CID])
    pg.evaluate("(id) => FC.study.cram({ type: 'deck', id })", DECK)
    pg.wait_for_selector('.study .face')
    for _ in range(3):
        if '勉強' in pg.locator('.face-q').inner_text(): break
        pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(100)
    pg.get_by_role('button', name='Tampilkan jawaban').click()
    pg.locator('.face-info summary').click()
    check('HTML di catatan/tag tidak dijalankan (tampil sebagai teks)', pg.evaluate('() => !window.__xss') and pg.locator('.face-info img').count() == 0 and '<img' in pg.locator('.face-info').inner_text() and '<b>tebal</b>' in pg.locator('.face-info').inner_text())
    check('latihan bebas: mengetuk ringkasan tidak menutup jawaban', pg.locator('.face-a').is_visible())
    pg.screenshot(path=os.path.join(OUT, '7-latihan-bebas.png'))

    check('tidak ada galat konsol / pageerror', not errs, errs[:3])
    br.close()

bad = [r for r in results if not r[0]]
print('\n%d/%d lulus' % (len(results) - len(bad), len(results)))
sys.exit(1 if bad else 0)
