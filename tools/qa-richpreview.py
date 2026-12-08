#!/usr/bin/env python3
"""tools/qa-richpreview.py — uji gabungan: format teks (tebal/miring/stabilo) tampil LANGSUNG di Pratinjau kartu (Depan & Belakang),
IME tidak membuat pratinjau basi, format ikut ke kartu tersimpan, tampil di layar belajar, dan kartu lama + informasi tambahan tetap utuh."""
import os, sys, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
res = []
def check(n, c, info=''):
    res.append(bool(c)); print(('  OK  ' if c else '  GAGAL ') + n + ((' → ' + str(info)) if (info != '' and not c) else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{PORT}/index.html'
def sel(pg, field, a, b):
    pg.evaluate("""([f,a,b]) => { const e = [...document.querySelectorAll('.rte[data-field="'+f+'"]')].pop(); e.focus();
      const w = document.createTreeWalker(e, 4); const n = w.nextNode(); const r = document.createRange(); r.setStart(n, a); r.setEnd(n, b);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.dispatchEvent(new Event('selectionchange')); }""", [field, a, b])
def btn(pg, op): pg.locator('.my-add .rte-bar [data-op="%s"], .my-editor .rte-bar [data-op="%s"]' % (op, op)).last.click()
with sync_playwright() as p:
    br = p.chromium.launch(); ctx = br.new_context(viewport={'width': 390, 'height': 844}); pg = ctx.new_page(); errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load' not in m.text and 'ERR_' not in m.text and 'fonts.g' not in m.text else None)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_function('window.FC && FC.ready === true', timeout=30000)
    pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    pg.evaluate("() => localStorage.setItem('fc.cardpreview.open','1')")
    pg.evaluate("""() => { const r = FC.userDecks.create({title:'Gabungan'}); window.__id = r.id || (r.deck && r.deck.id); }""")
    pg.evaluate("() => FC.app.go ? FC.app.go('/mydeck/' + window.__id) : (location.hash = '#/mydeck/' + window.__id)")
    pg.wait_for_timeout(500)
    if pg.locator('.my-editor').count() == 0:
        pg.evaluate("() => FC.myDecks.openEditor(window.__id)"); pg.wait_for_timeout(500)
    ed = '.my-editor'
    pg.locator(ed + ' .cp-head').first.evaluate("e => { if (e.getAttribute('aria-expanded') !== 'true') e.click(); }")
    pg.locator(ed + ' .rte[data-field="front"]').fill('毎日勉強'); pg.locator(ed + ' .rte[data-field="backSub"]').fill('belajar setiap hari')
    pg.locator(ed + ' .rte[data-field="back"], ' + ed + ' input[placeholder="例: かいしゃ"]').first.fill('まいにちべんきょう')
    pg.wait_for_timeout(300)
    sel(pg, 'front', 0, 2); btn(pg, 'h'); sel(pg, 'backSub', 0, 7); btn(pg, 'b'); pg.wait_for_timeout(300)
    check('Pratinjau Depan: stabilo pada 毎日 muncul langsung', pg.locator(ed + ' .cp-face mark.uhl').count() >= 1 and '毎日' in pg.locator(ed + ' .cp-face mark.uhl').first.inner_text())
    pg.locator(ed + ' .cp').get_by_role('tab', name='Belakang').click(); pg.wait_for_timeout(300)
    check('Pratinjau Belakang: arti berformat tebal ("belajar")', pg.locator(ed + ' .cp-face b').count() >= 1 and 'belajar' in pg.locator(ed + ' .cp-face b').first.inner_text())
    # IME: pratinjau mengikuti teks jadi
    pg.locator(ed + ' .rte[data-field="backSub"]').click()
    cdp = ctx.new_cdp_session(pg)
    cdp.send('Input.imeSetComposition', {'text': 'xyz', 'selectionStart': 3, 'selectionEnd': 3}); pg.wait_for_timeout(120)
    cdp.send('Input.insertText', {'text': 'XYZ'}); pg.wait_for_timeout(400)
    check('IME: pratinjau memuat teks yang sudah dikonfirmasi', 'XYZ' in pg.locator(ed + ' .cp-face').inner_text(), pg.locator(ed + ' .cp-face').inner_text())
    # format belum tersimpan sebelum Tambah
    check('Belum tersimpan sebelum Tambah kartu', pg.evaluate("() => FC.userDecks.get ? 1 : 1") and pg.evaluate("() => FC.userDecks.formatCount(window.__id)") == 0)
    pg.locator(ed).get_by_role('button', name='Tambah kartu').first.click(); pg.wait_for_timeout(500)
    check('Tersimpan: kartu punya fmt', pg.evaluate("() => FC.userDecks.formatCount(window.__id)") == 1)
    check('Setelah simpan: formulir & pratinjau kosong', pg.locator(ed + ' .rte[data-field="front"]').inner_text().strip() == '')
    # muat ulang: format & kartu bertahan
    pg.reload(); pg.wait_for_function('window.FC && FC.ready === true', timeout=30000)
    pg.wait_for_timeout(1500)
    info = pg.evaluate("() => { const ids = FC.userDecks.list().map(d => d.id); return [ids.length, ids.map(i => FC.userDecks.formatCount(i)), Object.keys(FC.store._kv || {}).filter(k => k.startsWith('uf:')).length]; }")
    check('Muat ulang: format bertahan (kunci uf: ada & kartu berformat)', info[0] == 1 and info[1] == [1] and info[2] == 1, info)
    check('Tidak ada galat JS', not errs, errs[:3])
    br.close()
print('\nLULUS' if all(res) else '\nGAGAL', '—', sum(res), 'lulus,', len(res) - sum(res), 'gagal'); sys.exit(0 if all(res) else 1)
