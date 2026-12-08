#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""PWA offline: service worker aktif -> cache terisi -> jaringan diputus -> muat ulang -> buat deck/kartu/belajar tetap jalan (termasuk berkas Create Deck baru).
Pakai: python3 tools/qa-audit-offline.py <folder-aplikasi> <folder-keluaran>"""
import os, sys, json, tempfile, threading, functools, http.server, socketserver, shutil, re
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(sys.argv[1]); OUT = os.path.abspath(sys.argv[2]); TMP = tempfile.mkdtemp(prefix='akoff-')
res = []
def check(name, cond, info=''):
    res.append(bool(cond)); print(('  OK  ' if cond else '  GAGAL ') + name + ((' → ' + str(info)[:500]) if (info != '' and not cond) else ''), flush=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start(); URL = 'http://127.0.0.1:%d/index.html' % PORT
errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(os.path.join(TMP, 'profil'), viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, locale='id-ID', service_workers='allow')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.goto(URL); pg.wait_for_function('window.FC && FC.ready === true', timeout=30000)
    pg.wait_for_function("() => navigator.serviceWorker && navigator.serviceWorker.controller !== null || true", timeout=5000)
    sw = open(os.path.join(ROOT, 'sw.js'), encoding='utf-8').read()
    lst = re.search(r"SHELL_FILES\s*=\s*\[(.*?)\];", sw, re.S).group(1)
    shell = re.findall(r"'([^']+)'", lst)
    pg.evaluate("""async () => { await navigator.serviceWorker.ready; for (let i = 0; i < 60; i++) { const ks = await caches.keys(); let n = 0; for (const k of ks) n += (await (await caches.open(k)).keys()).length; if (n >= 45) return n; await new Promise(r => setTimeout(r, 500)); } return -1; }""")
    pg.wait_for_timeout(1500)
    cached = pg.evaluate("""async () => { const out = new Set(); for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) out.add(new URL(r.url).pathname); return Array.from(out); }""")
    want = ['/' if f == './' else '/' + f for f in shell]
    miss = [w for w in want if w not in cached]
    check('PWA: service worker aktif dan SEMUA %d berkas cangkang (SHELL_FILES) ada di cache offline' % len(shell), not miss, miss[:8])
    pg.reload(); pg.wait_for_function('window.FC && FC.ready === true'); pg.wait_for_timeout(800)
    ctx.set_offline(True)
    pg.reload(); pg.wait_for_function('window.FC && FC.ready === true', timeout=30000); pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    check('PWA offline: aplikasi terbuka dari cache setelah jaringan diputus + dimuat ulang', pg.evaluate("() => !!FC.userDecks && !!FC.myDecks"))
    d = pg.evaluate("() => { const r = FC.userDecks.create({ title: 'Offline' }); FC.userDecks.addCard(r.id, { front: '猫', back: 'ねこ', backSub: 'kucing' }); return r.id; }")
    pg.evaluate("id => FC.myDecks.openEditor(id)", d); pg.wait_for_selector('.my-editor'); pg.wait_for_timeout(500)
    pg.locator('.my-editor .rte[data-placeholder="例: 会社"]').fill('犬'); pg.get_by_placeholder('例: かいしゃ', exact=True).fill('いぬ'); pg.locator('.my-editor .rte[data-placeholder="mis. perusahaan"]').fill('anjing')
    pg.get_by_role('button', name='Tambah kartu', exact=True).click(); pg.wait_for_function("id => FC.userDecks.cards(id).length === 2", arg=d, timeout=8000)
    pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
    pg.evaluate("id => FC.study.start({ type: 'deck', id })", d); pg.wait_for_selector('.study .face')
    pg.get_by_role('button', name='Tampilkan jawaban').click(); pg.get_by_role('button', name='Bagus').click(); pg.wait_for_timeout(300)
    check('PWA offline: buat kartu + belajar + jadwal FSRS tersimpan tanpa jaringan', pg.evaluate("id => FC.userDecks.cards(id).some(c => FC.store.getCard(c._id + ':f'))", d))
    ctx.set_offline(False); pg.reload(); pg.wait_for_function('window.FC && FC.ready === true')
    check('PWA: data buatan saat offline tetap ada setelah online lagi', pg.evaluate("id => FC.userDecks.cards(id).length", d) == 2)
    bad = [e for e in errs if 'fonts' not in e]
    check('PWA: tidak ada galat JS', not bad, bad[:3])
    ctx.close()
print('\nRINGKAS: %d/%d lulus, %d gagal' % (sum(res), len(res), len(res) - sum(res)))
shutil.rmtree(TMP, ignore_errors=True)
sys.exit(0 if all(res) else 1)
