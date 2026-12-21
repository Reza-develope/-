#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Uji keamanan impor: paket .akdeck dan cadangan .zip berisi payload HTML/skrip di SEMUA kolom teks.
Tidak boleh ada skrip/penangan acara yang jalan, tidak boleh ada elemen berbahaya terbentuk dari data pengguna, dan aplikasi tidak boleh macet.
Pakai: python3 -I tools/qa-audit-security.py <folder-aplikasi> <folder-keluaran> <paket.akdeck-contoh> <cadangan.zip-contoh>"""
import os, sys, io, json, zipfile, tempfile, threading, functools, http.server, socketserver, shutil, re
from playwright.sync_api import sync_playwright
ROOT, OUT, AKDECK, BAK = [os.path.abspath(a) for a in sys.argv[1:5]]
TMP = tempfile.mkdtemp(prefix='aksec-')
res = []; ERRS = []
def check(name, cond, info=''):
    res.append(bool(cond)); print(('  OK  ' if cond else '  GAGAL ') + name + ((' → ' + str(info)[:500]) if (info != '' and not cond) else ''), flush=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start(); URL = 'http://127.0.0.1:%d/index.html' % PORT

P1 = '<img src=x onerror=window.__xss=(window.__xss||0)+1>'
P2 = '"><svg onload=window.__xss=(window.__xss||0)+1>'
P3 = "'><script>window.__xss=(window.__xss||0)+1</script>"
P4 = '<a href="javascript:window.__xss=1" onclick="window.__xss=1">x</a>'
def mk(base): return base[:0] + P1

# ---- paket jahat
z = zipfile.ZipFile(AKDECK); deck = json.loads(z.read('deck.json')); man = json.loads(z.read('manifest.json'))
deck['deck']['title'] = P1; deck['deck']['sub'] = P2
for i, c in enumerate(deck['cards']):
    c['front'] = P1 + c['front']; c['back'] = P2; c['backSub'] = P3 + P4; c['example'] = P1; c['exampleMeaning'] = P2; c['type'] = P1
    c['info'] = {'note': P1, 'mnemonic': P2, 'syn': P3, 'ant': P4, 'remark': P1, 'tags': [P1, P2, '<b>x</b>']}
    c['fmt'] = {'front': [[0, 3, 8, 0], ['x', 1e9, '<b>', P1], [-5, 2, 99, 77], [2, 1, 1, 0]], 'backSub': 'bukan-array', 'example': [[0, 2, 1, 0]]}
    if i == 0: c['img'] = {'f': '../../etc/passwd', 'b': P1}
bad_pack = os.path.join(TMP, 'jahat.akdeck')
with zipfile.ZipFile(bad_pack, 'w', zipfile.ZIP_DEFLATED) as o:
    o.writestr('manifest.json', json.dumps(man)); o.writestr('deck.json', json.dumps(deck, ensure_ascii=False))
    for n in z.namelist():
        if n.startswith('images/'): o.writestr(n, z.read(n))
# ---- cadangan jahat (kv ud:/ux:/uf: berisi payload)
b = zipfile.ZipFile(BAK); data = json.loads(b.read('data.json'))
for k, v in list(data['kv'].items()):
    if k.startswith('ud:'):
        v['title'] = P1; v['sub'] = P2
        for c in v.get('cards', []): c['front'] = P1; c['backSub'] = P3; c['back'] = P2; c['type'] = P1
    if k.startswith('ux:'):
        for cid, x in v.items():
            if isinstance(x, dict):
                x.update({'note': P1, 'mnemonic': P2, 'tags': [P1, P2]})
                if 'x' in x and isinstance(x['x'], dict): x['x'].update({'note': P1, 'mnemonic': P2, 'syn': P3, 'tags': [P1]})
    if k.startswith('uf:'):
        for cid, f in v.items():
            if isinstance(f, dict):
                for fk in list(f.keys()): f[fk] = [[0, 2, 8, 0], ['<x>', 99999999, 1, P1]]
for m in data['marks']:
    c = m.get('c') or {}
    for fk in ('front', 'back', 'backSub'): c[fk] = P1
    m['c'] = c
bad_bak = os.path.join(TMP, 'cadangan-jahat.zip')
with zipfile.ZipFile(bad_bak, 'w', zipfile.ZIP_DEFLATED) as o:
    for n in b.namelist(): o.writestr(n, json.dumps(data, ensure_ascii=False) if n == 'data.json' else b.read(n))

INIT = "window.__xss = 0; window.addEventListener('unhandledrejection', e => console.error('UNHANDLED: ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason)));"
def scan(pg, label):
    r = pg.evaluate("""() => ({ xss: window.__xss | 0,
        handlers: document.querySelectorAll('[onerror],[onload],[onclick*="__xss"],[onmouseover],[onfocus]').length,
        imgx: document.querySelectorAll('img[src="x"], svg[onload], script:not([src])').length - Array.from(document.querySelectorAll('script:not([src])')).filter(s => !/__xss/.test(s.textContent)).length,
        jsHref: Array.from(document.querySelectorAll('a[href^="javascript:"]')).length })""")
    ok = r['xss'] == 0 and r['handlers'] == 0 and r['imgx'] == 0 and r['jsHref'] == 0
    check('S. %s: tidak ada skrip/penangan/elemen berbahaya dari data impor' % label, ok, r)
    return ok

with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(os.path.join(TMP, 'profil'), viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, locale='id-ID', service_workers='block', accept_downloads=True)
    ctx.add_init_script(INIT)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: ERRS.append('pageerror: ' + str(e)[:200]))
    pg.on('console', lambda m: ERRS.append('console: ' + m.text[:200]) if m.type == 'error' and 'ERR_' not in m.text and 'favicon' not in m.text and 'fonts.g' not in m.text else None)
    pg.goto(URL); pg.wait_for_function('window.FC && FC.ready === true'); pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    def goto(h): pg.evaluate("h => { location.hash = h; }", h); pg.wait_for_timeout(350)
    def oe(d):
        pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
        pg.evaluate("id => FC.myDecks.openEditor(id)", d); pg.wait_for_selector('.my-editor'); pg.wait_for_timeout(450)
    # --- impor lewat UI
    goto('#/decks'); pg.get_by_role('button', name='Impor deck').first.click()
    with pg.expect_file_chooser() as fc: pg.get_by_text('Dari berkas di perangkat').click()
    fc.value.set_files(bad_pack); pg.wait_for_timeout(1500)
    shown = pg.locator('.dio-stats').count() > 0
    scan(pg, 'pratinjau impor' + ('' if shown else ' (paket ditolak)'))
    if shown:
        pg.screenshot(path=os.path.join(OUT, 'keamanan-pratinjau.png'))
        pg.get_by_role('button', name='Impor deck').last.click(); pg.locator('.dialog').get_by_role('button', name='Impor deck').click(); pg.wait_for_timeout(1200)
        scan(pg, 'editor setelah impor')
        d = pg.evaluate("() => FC.userDecks.list().map(d => d.id)")
        check('S1. paket jahat tetap diimpor sebagai TEKS biasa (deck terbentuk)', len(d) == 1, d)
        if d:
            d = d[0]
            cards = pg.evaluate("d => FC.userDecks.cards(d).map(c => ({ front: c.front, type: c.type || null, imgF: c.imgF || null, fmt: c.fmt || null, info: c.info || null }))", d)
            check('S1b. kolom "jenis kata" tidak valid dibuang/dinormalisasi (bukan payload)', all((c['type'] in (None, '') or '<' not in str(c['type'])) for c in cards), [c['type'] for c in cards])
            check('S1c. referensi gambar tak valid ("../../etc/passwd", payload) ditolak', all(c['imgF'] is None or re.match(r'^[A-Za-z0-9_]+$', str(c['imgF'])) for c in cards), [c['imgF'] for c in cards])
            check('S1d. rentang format tak valid dibuang (hanya angka sah yang tersisa)', all(not c['fmt'] or all(isinstance(x, int) for rng in (c['fmt'].get('front') or []) for x in rng) for c in cards), [c['fmt'] for c in cards][:1])
            # semua tampilan
            oe(d); scan(pg, 'daftar kartu editor')
            pg.locator('.my-editor .my-row').first.click(); pg.wait_for_selector('.sheet form.my-form'); pg.wait_for_timeout(600); scan(pg, 'lembar ubah kartu (formulir + pratinjau)')
            pg.screenshot(path=os.path.join(OUT, 'keamanan-lembar-ubah.png'))
            pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
            oe(d)
            inp = pg.locator('.my-editor .my-searchbar input[type=search]'); inp.fill('<img'); pg.wait_for_timeout(400); scan(pg, 'hasil pencarian "<img"')
            inp.fill('onerror'); pg.wait_for_timeout(400); scan(pg, 'hasil pencarian "onerror"'); inp.fill('')
            pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
            pg.evaluate("id => FC.study.cram({ type: 'deck', id })", d); pg.wait_for_selector('.study .face'); pg.wait_for_timeout(300)
            for i in range(3):
                scan(pg, 'layar belajar kartu %d (depan)' % (i + 1)); pg.get_by_role('button', name='Tampilkan jawaban').click(); pg.wait_for_timeout(300); scan(pg, 'layar belajar kartu %d (jawaban + info tambahan)' % (i + 1)); pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(250)
            pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
            goto('#/decks'); scan(pg, 'layar Deck (judul/keterangan deck)'); goto('#/home'); scan(pg, 'layar Beranda'); goto('#/stats'); scan(pg, 'layar Statistik')
            # ekspor ulang: paket hasil ekspor harus berisi teks mentah (tidak ter-HTML), bisa diimpor lagi
            oe(d)
            pg.locator('.fullbar.main .fullbar-actions button').last.click(); pg.get_by_text('Bagikan deck', exact=True).first.click(); pg.wait_for_selector('.dio-export')
            with pg.expect_download() as dl: pg.get_by_role('button', name='Ekspor paket').click()
            rp = os.path.join(TMP, 'ulang.akdeck'); dl.value.save_as(rp)
            rz = zipfile.ZipFile(rp); rj = json.loads(rz.read('deck.json'))
            check('S2. ekspor ulang: ZIP sah dan JSON valid (payload tersimpan sebagai string, tidak merusak format)', rz.testzip() is None and rj['cards'], list(rj.keys()))
            pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
    # --- cadangan jahat
    goto('#/settings'); pg.wait_for_selector('text=Data dan cadangan'); pg.wait_for_timeout(300)
    with pg.expect_file_chooser() as fc: pg.locator('.setting-row', has_text='Pulihkan cadangan').locator('button').click()
    fc.value.set_files(bad_bak); pg.wait_for_timeout(2500)
    dlg = pg.locator('.dialog[role="dialog"]'); txt = dlg.last.inner_text() if dlg.count() else ''
    scan(pg, 'dialog pulihkan cadangan jahat')
    if 'Pulihkan cadangan' in txt:
        dlg.last.get_by_role('button', name='Ganti', exact=True).click(); pg.wait_for_selector('.dialog:has-text("Ganti data")'); dlg.last.get_by_role('button', name='Ganti sekarang').click()
        pg.wait_for_timeout(5000)
        alltxt = ' || '.join(pg.locator('.dialog[role="dialog"]').all_inner_texts())
        print('  ..  dialog setelah "Ganti sekarang":', alltxt[:700].replace('\n', ' / '))
        pg.screenshot(path=os.path.join(OUT, 'keamanan-pulihkan.png'))
        check('S3. cadangan yang dirusak: pemulihan selesai dengan CATATAN verifikasi (bukan macet/diam-diam), "format teks" tak valid terdeteksi', 'Pemeriksaan hasil menemukan masalah' in alltxt or 'Pemulihan selesai' in alltxt, alltxt[:300])
        pg.wait_for_selector('.dialog button:has-text("Muat ulang")', timeout=30000)
        with pg.expect_navigation(): dlg.last.get_by_role('button', name='Muat ulang').click()
        pg.wait_for_function('window.FC && FC.ready === true'); pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
        scan(pg, 'beranda setelah pulihkan cadangan jahat')
        ids = pg.evaluate("() => FC.userDecks.list().map(d => d.id)")
        for d in ids:
            oe(d); scan(pg, 'editor deck %s (cadangan jahat)' % d)
            if pg.locator('.my-editor .my-row').count():
                pg.locator('.my-editor .my-row').first.click(); pg.wait_for_selector('.sheet form.my-form'); pg.wait_for_timeout(500); scan(pg, 'lembar ubah (cadangan jahat)')
            pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
            pg.evaluate("id => FC.study.cram({ type: 'deck', id })", d)
            try: pg.wait_for_selector('.study .face', timeout=3000)
            except Exception: continue
            pg.wait_for_timeout(300); scan(pg, 'belajar (cadangan jahat)'); pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
        # bintang (Kartu Susah) memuat salinan kartu dari cadangan
        goto('#/home'); pg.evaluate("() => { if (FC.study && FC.study.start) FC.study.start({ type: 'stars' }); }"); pg.wait_for_timeout(900); scan(pg, 'Kartu Susah (bintang dari cadangan jahat)')
    else:
        check('S3. cadangan jahat ditolak dengan pesan (bukan macet)', len(txt) > 0, txt[:200])
    check('S9. tidak ada galat JS tak tertangani selama uji keamanan impor', not [e for e in ERRS if 'UNHANDLED' in e or 'pageerror' in e], ERRS[:5])
    ctx.close()
print('\nRINGKAS: %d/%d lulus, %d gagal' % (sum(res), len(res), len(res) - sum(res)))
shutil.rmtree(TMP, ignore_errors=True)
sys.exit(0 if all(res) else 1)
