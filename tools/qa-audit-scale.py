#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Skala & performa: deck 3.000 kartu (batas maksimum) lengkap dengan format teks + info tambahan di setiap kartu.
Pakai: python3 tools/qa-audit-scale.py <folder-aplikasi> <folder-keluaran>
Ukur: waktu buka editor, pencarian, belajar, hapus massal + urungkan, ekspor .akdeck, cadangan; uji batas 3.000 kartu & 100 deck."""
import os, sys, json, tempfile, threading, functools, http.server, socketserver, shutil, time, zipfile, io
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(sys.argv[1]); OUT = os.path.abspath(sys.argv[2]); TMP = tempfile.mkdtemp(prefix='aksc-')
res = []; M = {}
def check(name, cond, info=''):
    res.append(bool(cond)); print(('  OK  ' if cond else '  GAGAL ') + name + ((' → ' + str(info)[:400]) if (info != '' and not cond) else ''), flush=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start(); URL = 'http://127.0.0.1:%d/index.html' % PORT
errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(os.path.join(TMP, 'profil'), viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, locale='id-ID', service_workers='block', accept_downloads=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.goto(URL); pg.wait_for_function('window.FC && FC.ready === true', timeout=30000); pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    t0 = time.time()
    r = pg.evaluate("""() => { const list = [];
        for (let i = 0; i < 3000; i++) list.push({ front: '語' + i + '日本語を勉強しています', back: 'ごいごいごい' + i, backSub: 'arti nomor ' + i + ' dengan teks yang cukup panjang untuk uji', example: '例文' + i + 'です。', exampleMeaning: 'contoh ' + i,
          fmt: { front: [[0, 2, 8, 0], [3, 6, 1, 0]], backSub: [[0, 4, 4, 0]] }, info: { mnemonic: 'mnemonik ' + i, syn: '同義' + i, tags: ['N5', 'tag' + (i % 20)] } });
        const t = performance.now(); const x = FC.userDecks.importDeck({ title: 'Skala 3000', cards: list }); return { id: x.id, added: x.added, total: FC.userDecks.cards(x.id).length, ms: Math.round(performance.now() - t) }; }""")
    check('1. tambah 3.000 kartu sekaligus (format + info di tiap kartu): semua masuk (%d ms)' % r['ms'], r['added'] == 3000 and r['total'] == 3000, r)
    d = r['id']; pg.evaluate("async () => { await FC.store.flush(); }")
    sz = pg.evaluate("d => ({ ud: JSON.stringify(FC.store.getKv('ud:' + d)).length, ux: JSON.stringify(FC.store.getKv('ux:' + d) || {}).length, uf: JSON.stringify(FC.store.getKv('uf:' + d) || {}).length })", d)
    M['ukuran_rekaman_byte'] = sz
    x = pg.evaluate("d => FC.userDecks.addCard(d, { front: '一', back: 'いち', backSub: 'satu' })", d)
    check('2. kartu ke-3.001 ditolak dengan pesan batas yang jelas', (not x['ok']) and '3.000' in x['error'], x)
    # buka editor
    t = time.time(); pg.evaluate("id => FC.myDecks.openEditor(id)", d); pg.wait_for_selector('.my-editor .my-row'); M['buka_editor_ms'] = int((time.time() - t) * 1000)
    rows = pg.locator('.my-editor .my-row').count(); M['baris_dom'] = rows
    check('3. editor 3.000 kartu terbuka (%d ms, %d baris di DOM — dirender bertahap/ber-halaman)' % (M['buka_editor_ms'], rows), M['buka_editor_ms'] < 6000, M)
    # pencarian
    inp = pg.locator('.my-editor .my-searchbar input[type=search]')
    t = time.time(); inp.fill('語1234'); pg.wait_for_function("() => document.querySelectorAll('.my-editor .my-row').length === 1 || /1 kartu|1 hasil/.test(document.body.innerText)", timeout=8000); M['cari_ms'] = int((time.time() - t) * 1000)
    check('4. pencarian di 3.000 kartu (%d ms) menemukan kartu tepat' % M['cari_ms'], pg.locator('.my-editor .my-row').count() >= 1 and M['cari_ms'] < 3000, M)
    inp.fill('#tag7'); pg.wait_for_timeout(900)
    cnt = pg.evaluate("d => FC.userDecks.cards(d).filter(c => c.info && c.info.tags && c.info.tags.includes('tag7')).length", d)
    check('4b. pencarian #tag di 3.000 kartu: hasil ada (%d kartu bertag7)' % cnt, cnt == 150 and pg.locator('.my-editor .my-row').count() > 0, cnt)
    inp.fill('')
    # belajar
    pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
    t = time.time(); pg.evaluate("id => FC.study.start({ type: 'deck', id })", d); pg.wait_for_selector('.study .face'); M['mulai_belajar_ms'] = int((time.time() - t) * 1000)
    check('5. mulai belajar dari deck 3.000 kartu (%d ms)' % M['mulai_belajar_ms'], M['mulai_belajar_ms'] < 5000)
    pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
    # hapus massal 3.000 + urungkan lewat API (jalur UI memakai fungsi yang sama)
    t = time.time(); rr = pg.evaluate("d => { const ids = FC.userDecks.cards(d).map(c => c._id); const x = FC.userDecks.removeCards(d, ids); const n = FC.userDecks.cards(d).length; const u = x.undo(); return { ok: x.ok, n, back: FC.userDecks.cards(d).length, u }; }", d); M['hapus_urungkan_ms'] = int((time.time() - t) * 1000)
    check('6. hapus massal 3.000 kartu lalu Urungkan: kembali 3.000 (%d ms)' % M['hapus_urungkan_ms'], rr['ok'] and rr['n'] == 0 and rr['back'] == 3000, rr)
    # ekspor paket
    t = time.time(); pk = pg.evaluate("async d => { const r = await FC.deckPack.build(d); return r.ok ? { ok: true, size: r.bytes.length, name: r.name } : r; }", d); M['ekspor_ms'] = int((time.time() - t) * 1000)
    check('7. ekspor .akdeck 3.000 kartu (%d ms, %d KB)' % (M['ekspor_ms'], (pk.get('size') or 0) // 1024), pk.get('ok') and M['ekspor_ms'] < 15000, pk)
    # cadangan
    t = time.time(); bk = pg.evaluate("async () => { const r = await FC.backup.create({}); return { size: r.size, verified: r.verified, decks: r.manifest.counts.decks, deckCards: r.manifest.counts.deckCards }; }"); M['cadangan_ms'] = int((time.time() - t) * 1000)
    check('8. cadangan .zip 3.000 kartu terverifikasi (%d ms, %d KB)' % (M['cadangan_ms'], bk['size'] // 1024), bk['verified'] and bk['deckCards'] == 3000 and M['cadangan_ms'] < 20000, bk)
    # tutup-buka ulang: data berat tetap utuh
    ctx.close()
    ctx = p.chromium.launch_persistent_context(os.path.join(TMP, 'profil'), viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, locale='id-ID', service_workers='block')
    pg = ctx.new_page(); t = time.time(); pg.goto(URL); pg.wait_for_function('window.FC && FC.ready === true', timeout=30000); M['boot_ms'] = int((time.time() - t) * 1000)
    c = pg.evaluate("d => { const a = FC.userDecks.cards(d); return { n: a.length, f: a.filter(x => x.fmt).length, i: a.filter(x => x.info).length }; }", d)
    check('9. buka ulang aplikasi (%d ms): 3.000 kartu, semuanya masih berformat & berinfo' % M['boot_ms'], c == {'n': 3000, 'f': 3000, 'i': 3000} and M['boot_ms'] < 8000, c)
    # batas 100 deck
    r = pg.evaluate("() => { let ok = 0, last = null; for (let i = 0; i < 105; i++) { const x = FC.userDecks.create({ title: 'D' + i }); if (x.ok) ok++; else { last = x.error; break; } } return { ok, last, total: FC.userDecks.list().length }; }")
    check('10. batas 100 deck: deck ke-101 ditolak dengan pesan jelas', r['total'] == 100 and r['last'] and 'Maksimal 100 deck' in r['last'], r)
    bad = [e for e in errs]
    check('11. tidak ada galat JS pada uji skala', not bad, bad[:3])
    print('UKURAN/WAKTU:', json.dumps(M, ensure_ascii=False))
    json.dump(M, open(os.path.join(OUT, 'skala.json'), 'w'), ensure_ascii=False, indent=1)
    ctx.close()
print('\nRINGKAS: %d/%d lulus, %d gagal' % (sum(res), len(res), len(res) - sum(res)))
shutil.rmtree(TMP, ignore_errors=True)
sys.exit(0 if all(res) else 1)
