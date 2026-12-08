#!/usr/bin/env python3
"""tools/qa-search-manage.py — uji gabungan Cari & Filter x Kelola kartu (Pilih / Urutkan) di editor "Deck Saya".
Pakai:  python3 tools/qa-search-manage.py"""
import os, sys, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
res = []
def check(n, c, i=''):
    res.append(bool(c)); print(('  OK  ' if c else '  GAGAL ') + n + ((' -> ' + str(i)) if (i != '' and not c) else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT))
URL = 'http://127.0.0.1:%d/index.html' % srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
SEED = [dict(front='学校', back='がっこう', backSub='Sekolah', type='noun', info=dict(tags=['N5'])),
        dict(front='食べる', back='たべる', backSub='Makan', type='verb', info=dict(tags=['N5'])),
        dict(front='高い', back='たかい', backSub='Tinggi', type='i-adj', info=dict(tags=['N4'])),
        dict(front='犬', back='いぬ', backSub='Anjing', info=dict(note='hewan peliharaan')),
        dict(front='山', back='やま', backSub='Gunung', type='noun', info=dict(tags=['alam', 'N5']))]
def fronts(pg):
    return pg.evaluate("""() => { const cs = FC.userDecks.cards(window.__deck); return Array.from(document.querySelectorAll('.my-editor .my-row')).map(r => (cs.find(c => c._id === r.getAttribute('data-id'))||{}).front); }""")
def deck(pg): return pg.evaluate("() => FC.userDecks.cards(window.__deck).map(c => c.front)")
with sync_playwright() as p:
    br = p.chromium.launch(); ctx = br.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True, locale='id-ID')
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'Failed to load resource' not in m.text else None)
    pg.route('**/fonts.g*/**', lambda r: r.abort())
    pg.goto(URL); pg.wait_for_function('window.FC && FC.userDecks && FC.cardSearch && FC.cardManage && FC.myDecks', timeout=15000)
    pg.add_style_tag(content='#boot{display:none!important}'); pg.wait_for_timeout(500)
    pg.evaluate("""(seed) => { const r = FC.userDecks.create({ title: 'QA Gabung' }); seed.forEach(c => { const x = FC.userDecks.addCard(r.id, c); if (!x.ok) throw new Error(x.error); }); window.__deck = r.id; FC.store.set('active', [r.id]); FC.myDecks.openEditor(r.id); }""", SEED)
    pg.wait_for_selector('.my-editor .my-row'); pg.wait_for_timeout(400)
    S = '.my-editor .my-searchbar input[type=search]'
    check('1. daftar lengkap tampil (5 kartu)', len(fronts(pg)) == 5)
    # cari -> hasil terfilter, nomor tetap nomor di deck
    pg.fill(S, 'n5'); pg.wait_for_timeout(300)
    f = fronts(pg); check('2. cari "n5" -> 3 kartu (tag)', sorted(f) == sorted(['学校', '食べる', '山']), f)
    nums = pg.evaluate("() => Array.from(document.querySelectorAll('.my-editor .my-row .citem-no')).map(e => e.textContent)")
    check('3. nomor baris = nomor di deck (1,2,5)', nums == ['1', '2', '5'], nums)
    # mode Pilih di atas hasil cari
    pg.locator('.my-listbtns button', has_text='Pilih').first.tap(); pg.wait_for_timeout(300)
    check('4. mode Pilih aktif', pg.evaluate("() => document.querySelector('.my-editor').classList.contains('is-select')"))
    pg.locator('.fullbar.ctx .fullbar-actions button').tap(); pg.wait_for_timeout(200)
    t = pg.locator('.fullbar.ctx .t').inner_text(); check('5. Pilih semua hanya yang tampil (3 dipilih)', '3' in t, t)
    pg.locator('.fullbar.ctx .btn-icon').first.tap(); pg.wait_for_timeout(300)
    check('6. keluar mode Pilih', not pg.evaluate("() => document.querySelector('.my-editor').classList.contains('is-select')"))
    # filter aktif lalu Urutkan -> filter direset, cari/filter nonaktif
    pg.locator('.my-editor .flt-btn').tap(); pg.wait_for_selector('.flt .flt-opt'); pg.wait_for_timeout(300)
    pg.locator('.flt-opt[data-k="type:noun"]').tap(); pg.wait_for_timeout(150); pg.locator('.flt-foot .btn-primary').tap(); pg.wait_for_timeout(400)
    check('7. filter + cari aktif mempersempit', len(fronts(pg)) < 5, fronts(pg))
    pg.locator('.my-listbtns button', has_text='Urutkan').tap(); pg.wait_for_timeout(400)
    check('8. Urutkan: semua 5 kartu tampil (filter & cari direset)', len(fronts(pg)) == 5, fronts(pg))
    check('9. Urutkan: kolom cari & Filter nonaktif', pg.locator(S).is_disabled() or not pg.locator(S).is_visible())
    pg.locator('.my-row.is-order .my-mv[data-act="down"]').first.tap(); pg.wait_for_timeout(400)
    d = deck(pg); check('10. kartu pertama turun satu', d[1] == '学校' and d[0] == '食べる', d)
    pg.locator('.fullbar.ctx .btn-icon').first.tap(); pg.wait_for_timeout(400)
    check('11. kembali ke mode biasa, cari aktif lagi', pg.locator(S).is_enabled() and len(fronts(pg)) == 5)
    # duplikat dari hasil cari
    pg.fill(S, '犬'); pg.wait_for_timeout(300)
    pg.locator('.my-listbtns button', has_text='Pilih').first.tap(); pg.wait_for_timeout(300)
    pg.locator('.my-row.is-selectable').first.tap(); pg.wait_for_timeout(200)
    pg.locator('.my-foot [data-act="dup"], .cm-foot [data-act="dup"], button:has-text("Duplikat")').first.tap(); pg.wait_for_timeout(500)
    check('12. duplikat dari hasil cari: deck jadi 6 kartu', len(deck(pg)) == 6, deck(pg))
    check('13. tidak ada galat konsol', not errs, errs[:3])
    br.close()
ok = sum(res); print('\nGabungan Cari x Kelola: %d lulus, %d gagal' % (ok, len(res) - ok)); sys.exit(0 if ok == len(res) else 1)
