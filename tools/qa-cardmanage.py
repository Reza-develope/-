#!/usr/bin/env python3
"""
tools/qa-cardmanage.py — uji "Kelola kartu" di Chromium sungguhan (Playwright), viewport & sentuhan ala Android:
mode Pilih (tekan lama, ketuk, pilih semua, indikator), duplikat, hapus massal dengan konfirmasi + Urungkan, pindah deck,
mode Urutkan (tombol naik/turun, ketuk nomor, seret gagang dengan mouse dan dengan sentuhan), tombol Kembali keluar dari mode dulu,
data bertahan setelah muat ulang, dan tidak ada galat konsol.
Pakai:  python3 tools/qa-cardmanage.py [folder-screenshot]
"""
import os, sys, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/qa-cardmanage'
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
URL = 'http://127.0.0.1:%d/index.html' % srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()

def open_app(ctx):
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text and 'ERR_' not in m.text and 'fonts.g' not in m.text else None)
    pg.goto(URL); pg.wait_for_function('window.FC && FC.ready === true', timeout=30000)
    pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    return pg, errs

SETUP = """() => {
  const UD = FC.userDecks, mk = (t, n) => { const d = UD.create({ title: t }); for (let i = 1; i <= n; i++) UD.addCard(d.id, { front: t[0] + i, back: t[0] + i, backSub: 'arti ' + t[0] + i }); return d.id; };
  window.__A = mk('Alfa', 8); window.__B = mk('Beta', 2);
  FC.myDecks.openEditor(window.__A); return [window.__A, window.__B];
}"""
fronts = "() => FC.userDecks.cards(window.__A).map(c => c.front).join(',')"
frontsB = "() => FC.userDecks.cards(window.__B).map(c => c.front).join(',')"
def rows(pg): return pg.locator('.my-editor .my-row')
def row(pg, f): return pg.locator('.my-editor .my-row', has_text=f).first
def settle(pg): pg.wait_for_timeout(260)

with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg, errs = open_app(ctx)
    A, B = pg.evaluate(SETUP); settle(pg)

    print('== 1. tampilan biasa: tombol Pilih/Urutkan, tanpa tombol berlebih di baris')
    check('ada tombol Pilih dan Urutkan', pg.get_by_role('button', name='Pilih', exact=True).is_visible() and pg.get_by_role('button', name='Urutkan').is_visible())
    check('baris biasa tanpa tombol naik/turun/centang', pg.locator('.my-mv, .my-check, .my-grip').count() == 0)
    check('bilah bawah tersembunyi', pg.locator('.my-selbar').is_hidden())
    pg.screenshot(path=OUT + '/1-biasa.png')

    print('== 2. mode Pilih lewat tekan lama (sentuh)')
    row(pg, 'A3').scroll_into_view_if_needed(); settle(pg)
    box = row(pg, 'A3').bounding_box()
    cx, cy = box['x'] + 150, box['y'] + box['height'] / 2
    cdp = ctx.new_cdp_session(pg)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': cx, 'y': cy}]})
    pg.wait_for_timeout(700)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    settle(pg)
    check('tekan lama masuk mode Pilih, A3 terpilih, dialog edit tidak terbuka', pg.locator('.my-editor.is-select').count() == 1 and pg.locator('.my-row.is-sel').count() == 1 and 'A3' in pg.locator('.my-row.is-sel').inner_text() and pg.locator('.sheet').count() == 0)
    check('indikator: "1 kartu dipilih"', '1 kartu dipilih' in pg.locator('.fullbar.ctx').inner_text())
    check('panel tambah kartu disembunyikan, bilah aksi tampil (Duplikat, Pindahkan, Hapus)', pg.locator('.my-add').is_hidden() and all(pg.locator('.my-selbar-acts').get_by_role('button', name=n).is_visible() for n in ['Duplikat', 'Pindah', 'Hapus']))
    row(pg, 'A5').click(); row(pg, 'A6').click()
    check('ketuk menambah pilihan → 3 kartu dipilih', '3 kartu dipilih' in pg.locator('.fullbar.ctx').inner_text())
    row(pg, 'A6').click(); check('ketuk lagi melepas → 2 dipilih', '2 kartu dipilih' in pg.locator('.fullbar.ctx').inner_text())
    pg.get_by_role('button', name='Pilih semua').click()
    check('Pilih semua → 8 dipilih, tombol jadi Lepas semua', '8 kartu dipilih' in pg.locator('.fullbar.ctx').inner_text() and pg.get_by_role('button', name='Lepas semua').is_visible())
    pg.get_by_role('button', name='Lepas semua').click()
    check('Lepas semua → bilah aksi nonaktif', pg.locator('.my-selbar-acts button:disabled').count() == 3 and 'Pilih kartu' in pg.locator('.fullbar.ctx').inner_text())
    pg.screenshot(path=OUT + '/2-pilih.png')
    pg.go_back(); settle(pg)
    check('tombol Kembali keluar dari mode Pilih dulu (editor tetap terbuka)', pg.locator('.my-editor.is-select').count() == 0 and pg.locator('.my-editor').count() == 1 and pg.locator('.my-selbar').is_hidden())

    print('== 3. duplikat')
    pg.get_by_role('button', name='Pilih', exact=True).click(); settle(pg)
    row(pg, 'A2').click(); row(pg, 'A4').click()
    pg.locator('.my-selbar-acts').get_by_role('button', name='Duplikat').click(); settle(pg)
    check('urutan: tiap salinan tepat di belakang sumber', pg.evaluate(fronts) == 'A1,A2,A2,A3,A4,A4,A5,A6,A7,A8', pg.evaluate(fronts))
    check('mode Pilih selesai, bilah Urungkan tampil dengan pesan', pg.locator('.my-editor.is-select').count() == 0 and '2 kartu diduplikasi' in pg.locator('.my-undo').inner_text())
    check('ID salinan baru dan unik', pg.evaluate("() => { const ids = FC.userDecks.cards(window.__A).map(c => c._id); return new Set(ids).size === ids.length && ids.length === 10; }"))
    check('salinan disorot sebentar', pg.locator('.my-row.is-new').count() == 2)
    pg.screenshot(path=OUT + '/3-duplikat.png')
    pg.locator('.my-undo').get_by_role('button', name='Urungkan').click(); settle(pg)
    check('Urungkan duplikat: kembali 8 kartu', pg.evaluate(fronts) == 'A1,A2,A3,A4,A5,A6,A7,A8' and pg.locator('.my-undo').is_hidden())

    print('== 4. hapus massal: konfirmasi + Urungkan')
    pg.evaluate("() => { const U = FC.userDecks.cards(window.__A); FC.store.putCard({ k: U[1]._id + ':f', id: U[1]._id, dir: 'f', sh: window.__A, dk: window.__A, st: 2, due: Date.now(), ivl: 4, created: Date.now() }); FC.store.setStar(U[2]._id, U[2], window.__A, true); }")
    pg.get_by_role('button', name='Pilih', exact=True).click(); settle(pg)
    for f in ['A2', 'A3', 'A7']: row(pg, f).click()
    pg.locator('.my-selbar-acts').get_by_role('button', name='Hapus').click(); settle(pg)
    dlg = pg.locator('.dialog')
    check('muncul konfirmasi, menyebut jumlah dan jadwal belajar', dlg.is_visible() and '3 kartu' in dlg.inner_text() and '1 kartu yang sudah dipelajari' in dlg.inner_text(), dlg.inner_text() if dlg.count() else '')
    check('belum ada yang terhapus sebelum dikonfirmasi', pg.evaluate(fronts) == 'A1,A2,A3,A4,A5,A6,A7,A8')
    dlg.get_by_role('button', name='Batal').click(); settle(pg)
    check('Batal: tidak ada yang terhapus, mode Pilih masih aktif dengan 3 terpilih', pg.evaluate(fronts).count(',') == 7 and '3 kartu dipilih' in pg.locator('.fullbar.ctx').inner_text())
    pg.locator('.my-selbar-acts').get_by_role('button', name='Hapus').click(); settle(pg)
    pg.locator('.dialog').get_by_role('button', name='Hapus 3 kartu').click(); settle(pg)
    check('terhapus 3, sisa urutan benar', pg.evaluate(fronts) == 'A1,A4,A5,A6,A8', pg.evaluate(fronts))
    check('bilah Urungkan menetap: "3 kartu dihapus"', '3 kartu dihapus' in pg.locator('.my-undo').inner_text() and pg.locator('.my-editor.is-select').count() == 0)
    pg.wait_for_timeout(8500)
    check('Urungkan tidak hilang sendiri setelah beberapa detik', pg.locator('.my-undo').is_visible())
    pg.locator('.my-undo').get_by_role('button', name='Urungkan').click(); settle(pg)
    check('Urungkan: urutan semula + jadwal + bintang kembali', pg.evaluate(fronts) == 'A1,A2,A3,A4,A5,A6,A7,A8' and pg.evaluate("() => { const U = FC.userDecks.cards(window.__A); return !!FC.store.getCard(U[1]._id + ':f') && FC.store.isStarred(U[2]._id); }"))

    print('== 5. pindah ke deck lain')
    pg.get_by_role('button', name='Pilih', exact=True).click(); settle(pg)
    row(pg, 'A1').click(); row(pg, 'A8').click()
    pg.locator('.my-selbar-acts').get_by_role('button', name='Pindah', exact=True).click(); settle(pg)
    check('lembar pilih deck menampilkan Beta', pg.locator('.my-pick').get_by_text('Beta').is_visible())
    pg.screenshot(path=OUT + '/5-pindah.png')
    pg.locator('.my-pick .row', has_text='Beta').click(); settle(pg)
    check('A1 dan A8 pindah ke Beta (ID tetap), Alfa tinggal 6', pg.evaluate(fronts) == 'A2,A3,A4,A5,A6,A7' and pg.evaluate(frontsB) == 'B1,B2,A1,A8')
    check('pesan Urungkan: "2 kartu dipindah ke Beta"', '2 kartu dipindah ke "Beta"' in pg.locator('.my-undo').inner_text())
    pg.locator('.my-undo').get_by_role('button', name='Urungkan').click(); settle(pg)
    check('Urungkan pindah: kembali ke posisi semula', pg.evaluate(fronts) == 'A1,A2,A3,A4,A5,A6,A7,A8' and pg.evaluate(frontsB) == 'B1,B2')

    print('== 6. mode Urutkan: tombol naik/turun')
    pg.get_by_role('button', name='Urutkan').click(); settle(pg)
    check('mode Urutkan: gagang, nomor, dan tombol ▲▼ tampil; pencarian & panel tambah tersembunyi', pg.locator('.my-grip').count() == 8 and pg.locator('.my-pos').count() == 8 and pg.locator('.my-mv').count() == 16 and pg.locator('.my-search').is_hidden() and pg.locator('.my-add').is_hidden())
    check('baris pertama: tombol naik nonaktif; terakhir: turun nonaktif', row(pg, 'A1').locator('[data-act=up]').is_disabled() and row(pg, 'A8').locator('[data-act=down]').is_disabled())
    pg.screenshot(path=OUT + '/6-urut.png')
    row(pg, 'A1').locator('[data-act=down]').click(); settle(pg)
    check('turunkan A1 → A2,A1,A3…', pg.evaluate(fronts) == 'A2,A1,A3,A4,A5,A6,A7,A8')
    check('fokus tetap di tombol turun A1 (bisa ditekan berulang)', pg.evaluate("() => document.activeElement && document.activeElement.getAttribute('data-act') + ':' + document.activeElement.closest('.my-row').innerText.includes('A1')") == 'down:true')
    pg.keyboard.press('Enter'); settle(pg)
    check('Enter pada tombol terfokus menurunkan lagi', pg.evaluate(fronts) == 'A2,A3,A1,A4,A5,A6,A7,A8', pg.evaluate(fronts))
    row(pg, 'A8').locator('[data-act=up]').click(); settle(pg)
    check('naikkan A8', pg.evaluate(fronts) == 'A2,A3,A1,A4,A5,A6,A8,A7')

    print('== 7. ketuk nomor → pindah ke nomor')
    row(pg, 'A7').locator('.my-pos').click(); settle(pg)
    pg.locator('.dialog input').fill('99'); pg.locator('.dialog').get_by_role('button', name='Pindahkan').click(); settle(pg)
    check('nomor di luar batas ditolak dengan pesan, dialog tetap terbuka', pg.locator('.dialog').count() == 1 and 'antara 1 dan 8' in pg.locator('.dialog .err').inner_text())
    pg.locator('.dialog input').fill('1'); pg.locator('.dialog').get_by_role('button', name='Pindahkan').click(); settle(pg)
    check('A7 pindah ke nomor 1', pg.evaluate(fronts) == 'A7,A2,A3,A1,A4,A5,A6,A8', pg.evaluate(fronts))

    print('== 8. seret gagang (mouse)')
    g = row(pg, 'A7').locator('.my-grip').bounding_box(); t = row(pg, 'A4').bounding_box()
    pg.mouse.move(g['x'] + 20, g['y'] + 20); pg.mouse.down()
    pg.mouse.move(g['x'] + 20, g['y'] + 120, steps=6); pg.mouse.move(g['x'] + 20, t['y'] + t['height'] / 2 + 10, steps=8)
    check('saat diseret: baris diangkat (is-dragging) dan daftar sedang mengurut', pg.locator('.my-row.is-dragging').count() == 1 and pg.locator('.is-sorting').count() == 1)
    pg.screenshot(path=OUT + '/8-seret.png')
    pg.mouse.up(); settle(pg)
    check('A7 diseret ke bawah A4 → urutan tersimpan', pg.evaluate(fronts) == 'A2,A3,A1,A4,A7,A5,A6,A8', pg.evaluate(fronts))
    check('nomor dan tombol disegarkan sesuai urutan baru', row(pg, 'A7').locator('.my-pos').inner_text() == '5' and row(pg, 'A2').locator('[data-act=up]').is_disabled())

    print('== 9. seret dengan sentuhan (Android)')
    row(pg, 'A8').scroll_into_view_if_needed(); settle(pg)
    g = row(pg, 'A8').locator('.my-grip').bounding_box(); t = row(pg, 'A5').bounding_box()
    x = g['x'] + 20; y0 = g['y'] + g['height'] / 2; y1 = t['y'] + 8
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y0}]})
    for i in range(1, 11):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y0 + i * (y1 - y0) / 10}]}); pg.wait_for_timeout(20)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); settle(pg)
    check('seret dengan jari: A8 naik ke atas A5', pg.evaluate(fronts) == 'A2,A3,A1,A4,A7,A8,A5,A6', pg.evaluate(fronts))
    pg.get_by_role('button', name='Selesai mengurutkan').click(); settle(pg)
    check('Selesai: kembali ke tampilan biasa, urutan tetap', pg.locator('.my-editor.is-order').count() == 0 and pg.locator('.my-mv').count() == 0 and pg.evaluate(fronts) == 'A2,A3,A1,A4,A7,A8,A5,A6')

    print('== 10. hapus satu kartu dari lembar ubah')
    row(pg, 'A5').click(); settle(pg)
    pg.get_by_role('button', name='Hapus kartu').click(); settle(pg)
    check('kartu belum dipelajari: langsung terhapus dengan Urungkan menetap', 'A5' not in pg.evaluate(fronts) and '1 kartu dihapus' in pg.locator('.my-undo').inner_text())
    pg.locator('.my-undo').get_by_role('button', name='Urungkan').click(); settle(pg)
    check('Urungkan satu kartu: kembali di posisi semula', pg.evaluate(fronts) == 'A2,A3,A1,A4,A7,A8,A5,A6')
    row(pg, 'A2').click(); settle(pg)   # A2 punya jadwal belajar
    pg.get_by_role('button', name='Hapus kartu').click(); settle(pg)
    check('kartu yang sudah dipelajari: ada konfirmasi dulu', pg.locator('.dialog').is_visible() and 'Hapus kartu ini?' in pg.locator('.dialog').inner_text() and 'A2' in pg.evaluate(fronts))
    pg.locator('.dialog').get_by_role('button', name='Batal').click(); settle(pg)
    pg.keyboard.press('Escape'); settle(pg)

    print('== 11. bertahan setelah muat ulang')
    pg.wait_for_timeout(600)
    pg.reload(); pg.wait_for_function('window.FC && FC.ready === true', timeout=30000); pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    order = pg.evaluate("() => { const d = FC.userDecks.list().map(x => x.id); const a = d.find(i => FC.userDecks.get(i).title === 'Alfa'); return FC.userDecks.cards(a).map(c => c.front).join(','); }")
    check('urutan Alfa tersimpan permanen', order == 'A2,A3,A1,A4,A7,A8,A5,A6', order)

    print('== 12. galat konsol')
    check('tidak ada galat konsol/halaman', not errs, errs[:3])
    br.close()

bad = [r for r in results if not r[0]]
print('\nKelola kartu (browser): %d lulus, %d gagal' % (len(results) - len(bad), len(bad)))
sys.exit(1 if bad else 0)
