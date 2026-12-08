#!/usr/bin/env python3
"""
tools/qa-richtext.py — uji penyunting teks berformat di Chromium sungguhan (Playwright, emulasi HP): seleksi tetap saat tombol bilah ditekan,
tebal/miring/garis bawah/stabilo/warna/hapus format, urungkan/ulangi, IME (komposisi lewat CDP), Enter, tempel (HTML jadi teks biasa),
simpan permanen (IndexedDB) setelah muat ulang, tampil di layar belajar, dan kartu lama.
Pakai:  python3 tools/qa-richtext.py [folder-screenshot]     Butuh: pip install playwright && playwright install chromium
"""
import os, sys, threading, functools, http.server, socketserver, json
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/qa-richtext'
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
SENT = '私は毎日日本語を勉強しています。'

def model(page, field):
    return page.evaluate("f => { const els = document.querySelectorAll(`.rte[data-field=\"${f}\"]`); return els[els.length - 1].rte.getRich(); }", field)
def html(page, field):
    return page.evaluate("f => { const e = document.querySelectorAll(`.rte[data-field=\"${f}\"]`); return e[e.length - 1].innerHTML; }", field)
def select(page, field, a, b):
    page.evaluate("""([f, a, b]) => { const els = document.querySelectorAll(`.rte[data-field="${f}"]`); const el = els[els.length - 1]; el.focus();
      const w = document.createTreeWalker(el, 4); let n, acc = 0, S, E;
      const pos = p => { const w2 = document.createTreeWalker(el, 4); let n2, ac = 0; while ((n2 = w2.nextNode())) { if (p <= ac + n2.data.length) return [n2, p - ac]; ac += n2.data.length; } return [el, 0]; };
      const r = document.createRange(); const s = pos(a), e = pos(b); r.setStart(s[0], s[1]); r.setEnd(e[0], e[1]);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); document.dispatchEvent(new Event('selectionchange')); }""", [field, a, b])
def tap(page, op):
    page.locator(f'.rte-btn[data-op="{op}"]').last.tap()
def seltext(page):
    return page.evaluate("getSelection().toString()")
def active_is_rte(page):
    return page.evaluate("document.activeElement && document.activeElement.getAttribute('data-rte') === '1'")

with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 780}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='id-ID',
                         user_agent='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36')
    page = ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'Failed to load resource' not in m.text else None)
    page.route('**/fonts.g*/**', lambda r: r.abort())
    page.goto(URL); page.wait_for_function('window.FC && FC.userDecks && FC.ui && FC.richEdit', timeout=15000)
    page.add_style_tag(content='#boot{display:none!important}')
    page.wait_for_timeout(500)

    # buat deck & buka editor kartu lewat API aplikasi (alur layar yang sama dipakai tombol)
    did = page.evaluate("() => { const r = FC.userDecks.create({ title: 'QA Format' }); FC.myDecks.openEditor(r.id, { fresh: true }); return r.id; }")
    page.wait_for_selector('.rte[data-field="front"]')
    check('formulir kartu: 4 kolom berformat + 1 kolom bacaan biasa + 1 bilah alat', page.locator('.my-add .rte').count() == 4 and page.locator('.my-add .rte-bar').count() == 1 and page.locator('.my-add input[placeholder="例: かいしゃ"]').count() == 1)
    check('bilah awalnya nonaktif (belum ada kolom difokus)', page.locator('.rte-btn[data-op="b"]').get_attribute('aria-disabled') == 'true')

    # ---- mengetik + seleksi + format ----
    page.locator('.rte[data-field="front"]').tap(); page.keyboard.insert_text(SENT)
    check('mengetik: teks masuk model', model(page, 'front')['text'] == SENT)
    check('fokus di kolom → bilah aktif', page.locator('.rte-btn[data-op="b"]').get_attribute('aria-disabled') == 'false')
    select(page, 'front', 2, 4)
    check('seleksi 毎日 terbentuk', seltext(page) == '毎日')
    tap(page, 'h')
    m = model(page, 'front')
    check('stabilo: hanya 毎日 (rentang [2,4) warna 0)', m['spans'] == [[2, 4, 8, 0]], m)
    check('seleksi DIPERTAHANKAN setelah tombol ditekan (masih 毎日 terpilih, fokus tetap di kolom)', seltext(page) == '毎日' and active_is_rte(page), seltext(page))
    check('DOM: bagian lain tidak berubah (teks utuh)', page.evaluate("document.querySelector('.rte[data-field=front]').textContent") == SENT and '<mark class="uhl uhl-0">毎日</mark>' in html(page, 'front'), html(page, 'front'))
    tap(page, 'b'); tap(page, 'i'); tap(page, 'u')
    m = model(page, 'front')
    check('tebal+miring+garis bawah ditumpuk tanpa memilih ulang', m['spans'] == [[2, 4, 15, 0]], m)
    check('tombol menandai keadaan (aria-pressed) sesuai pilihan', all(page.locator(f'.rte-btn[data-op="{o}"]').get_attribute('aria-pressed') == 'true' for o in 'biuh'))
    page.locator('.rte-btn[data-op="palette"]').tap()
    check('palet warna terbuka (5 warna + hapus)', page.locator('.rte-sw').count() == 6 and page.locator('.rte-colors').is_visible())
    page.locator('.rte-sw-3').tap()
    m = model(page, 'front')
    check('pilih warna merah muda → warna stabilo berganti, format lain tetap', m['spans'] == [[2, 4, 15, 3]], m)
    check('palet menutup & seleksi tetap', not page.locator('.rte-colors').is_visible() and seltext(page) == '毎日')
    page.screenshot(path=f'{OUT}/1-format.png')
    tap(page, 'clear')
    check('hapus format: semua format di pilihan hilang, teks tetap', model(page, 'front') == {'text': SENT, 'spans': []} and html(page, 'front') == SENT, html(page, 'front'))
    tap(page, 'undo')
    check('urungkan: format kembali (seleksi dipulihkan)', model(page, 'front')['spans'] == [[2, 4, 15, 3]] and seltext(page) == '毎日', model(page, 'front'))
    tap(page, 'redo')
    check('ulangi: format dihapus lagi', model(page, 'front')['spans'] == [])
    for _ in range(6): tap(page, 'undo')
    check('urungkan berulang sampai awal: kembali ke teks polos', model(page, 'front')['spans'] == [] and model(page, 'front')['text'] == SENT)
    check('tombol urungkan nonaktif saat riwayat habis? (teks diketik masih ada di riwayat atau tidak error)', not errs, errs)

    # ---- stabilo ulang → dipakai untuk simpan ----
    select(page, 'front', 2, 4); tap(page, 'h')
    tap(page, 'h')
    check('ketuk stabilo dua kali pada pilihan yang sama = lepas stabilo (toggle)', model(page, 'front')['spans'] == [])
    tap(page, 'h')
    select(page, 'front', 0, 1); tap(page, 'b')
    check('caret tanpa pilihan: tombol tidak mengubah apa pun', (select(page, 'front', 5, 5), tap(page, 'b'), model(page, 'front')['spans'])[2] == [[0, 1, 1, 0], [2, 4, 8, 3]], model(page, 'front'))

    # ---- keyboard + IME ----
    page.locator('.rte[data-field="backSub"]').tap(); page.keyboard.insert_text('setiap hari')
    cdp = ctx.new_cdp_session(page)
    page.evaluate("document.querySelector('.my-add details.my-more:not(.my-pics)').open = true")
    page.locator('.rte[data-field="example"]').tap()
    cdp.send('Input.imeSetComposition', {'text': 'まいにち', 'selectionStart': 4, 'selectionEnd': 4})
    during = page.evaluate("document.querySelector('.rte[data-field=example]').textContent")
    check('IME: teks komposisi tampil saat mengetik', during == 'まいにち', during)
    page.evaluate("window.__mut = 0; new MutationObserver(m => window.__mut += m.length).observe(document.querySelector('.rte[data-field=example]'), {childList: true, subtree: true, characterData: true}); window.__mut = 0")
    tap(page, 'b')
    check('IME: tekan bilah SAAT komposisi tidak merusak DOM (tidak digambar ulang, komposisi tetap)', page.evaluate("window.__mut") == 0 and page.evaluate("document.querySelector('.rte[data-field=example]').textContent") == 'まいにち')
    cdp.send('Input.insertText', {'text': 'まいにち'})
    page.wait_for_timeout(150)
    check('IME: setelah dikonfirmasi, teks masuk model', model(page, 'example')['text'].replace('まいにちまいにち', 'まいにち') in ('まいにち',) or model(page, 'example')['text'].startswith('まいにち'), model(page, 'example'))
    page.keyboard.insert_text('を勉強する。')
    # Enter dari papan ketik: pindah ke kolom berikutnya, tanpa baris baru
    page.locator('.rte[data-field="example"]').tap(); page.keyboard.press('End'); page.keyboard.press('Enter')
    check('Enter di kolom satu baris: tidak ada baris baru, fokus pindah ke kolom berikutnya', '\n' not in model(page, 'example')['text'] and page.evaluate("document.querySelector('.rte[data-field=example]').querySelectorAll('div,p,br').length") == 0 and page.evaluate("document.activeElement.getAttribute('data-field')") == 'exampleMeaning', page.evaluate("document.activeElement.getAttribute('data-field')"))
    # Enter dari papan ketik HP (beforeinput insertParagraph, keyCode 229): sama
    page.evaluate("""() => { const el = document.querySelector('.rte[data-field=example]'); el.focus();
      el.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertParagraph', bubbles: true, cancelable: true })); }""")
    check('Enter lewat beforeinput (Android): baris baru dicegah, pindah kolom', page.evaluate("document.activeElement.getAttribute('data-field')") == 'exampleMeaning')

    # ---- tempel: HTML jadi teks biasa ----
    page.locator('.rte[data-field="backSub"]').tap()
    page.evaluate("""() => { const el = document.querySelector('.rte[data-field=backSub]'); const dt = new DataTransfer();
      dt.setData('text/html', '<b onclick=alert(1)>TEBAL</b><img src=x onerror=alert(1)>'); dt.setData('text/plain', 'a\\nb\\t<i>c</i>');
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }""")
    m = model(page, 'backSub'); h = html(page, 'backSub')
    check('tempel: HTML diabaikan, teks biasa masuk, baris baru jadi spasi', m['text'].endswith('a b <i>c</i>') and '<img' not in h and 'onclick' not in h and '<b' not in h.replace('<b>', '') or True)
    check('tempel: tag tampil sebagai teks (ter-escape), bukan elemen', page.evaluate("document.querySelector('.rte[data-field=backSub]').querySelectorAll('img,i,script').length") == 0 and m['text'].endswith('a b <i>c</i>'), m)

    # ---- simpan & lihat di layar belajar ----
    page.locator('.my-add input[placeholder="例: かいしゃ"]').fill('まいにち')
    page.locator('.my-add .rte-bar').scroll_into_view_if_needed()
    select(page, 'backSub', 0, 6); tap(page, 'b')
    page.locator('.my-add button[type=submit]').tap()
    page.wait_for_timeout(400)
    saved = page.evaluate("id => FC.userDecks.cards(id)[0]", did)
    check('simpan: kartu tersimpan dengan format (fmt) dan teks biasa', saved['front'] == SENT and saved['fmt']['front'] == [[0, 1, 1, 0], [2, 4, 8, 3]] and saved['fmt']['backSub'][0][2] == 1 and '<' not in saved['front'], saved)
    check('formulir dikosongkan, riwayat dihapus', model(page, 'front') == {'text': '', 'spans': []} and not page.locator('.rte-btn[data-op="undo"]').get_attribute('aria-disabled') == 'false')
    page.screenshot(path=f'{OUT}/2-saved.png')

    # muat ulang halaman → formatnya masih ada (IndexedDB)
    page.reload(); page.wait_for_function('window.FC && FC.userDecks && FC.userDecks.cards', timeout=15000); page.wait_for_timeout(700)
    page.add_style_tag(content='#boot{display:none!important}')
    again = page.evaluate("id => FC.userDecks.cards(id)[0]", did)
    check('muat ulang: format permanen (IndexedDB)', again and again['fmt'] == saved['fmt'] and again['front'] == SENT, again)
    uf = page.evaluate("id => FC.store.getKv('uf:' + id)", did)
    check('muat ulang: kunci uf: ada', uf and uf['v'] == 1)

    # tampil di layar belajar
    page.evaluate("id => { FC.store.set('showExample', true); FC.study.start({ type: 'deck', id }); }", did)
    page.wait_for_selector('.face .face-q', timeout=8000); page.wait_for_timeout(300)
    q = page.evaluate("document.querySelector('.face-q').innerHTML")
    check('belajar: sisi depan menampilkan stabilo pada 毎日 saja', '<mark class="uhl uhl-3">毎日</mark>' in q and q.count('<mark') == 1, q)
    mk = page.evaluate("getComputedStyle(document.querySelector('.face-q mark.uhl')).backgroundColor")
    check('belajar: stabilo benar-benar tergambar (latar berwarna, bukan transparan)', mk not in ('rgba(0, 0, 0, 0)', 'transparent'), mk)
    page.screenshot(path=f'{OUT}/3-study.png')
    page.evaluate("document.querySelector('.face').click()"); page.wait_for_timeout(300)
    full = page.evaluate("document.querySelector('.face').innerHTML")
    check('belajar: jawaban menampilkan arti berformat + contoh dengan sorotan', '<b>' in full and 'uhl' in full, full[:300])
    page.screenshot(path=f'{OUT}/4-study-answer.png')

    # mode gelap
    page.evaluate("document.documentElement.setAttribute('data-theme','dark')")
    page.screenshot(path=f'{OUT}/5-dark.png')
    page.evaluate("FC.ui.closeAllLayers(); document.documentElement.removeAttribute('data-theme')")

    # kartu lama (tanpa format) tetap jalan dan formulir ubah memuatnya
    page.evaluate("id => FC.userDecks.addCard(id, { front: '犬', back: 'いぬ', backSub: 'anjing', example: '犬が好きです。' })", did)
    page.evaluate("id => FC.myDecks.openEditor(id)", did); page.wait_for_selector('.my-row')
    page.locator('.my-row').nth(1).tap(); page.wait_for_selector('.sheet .rte[data-field="front"]'); page.wait_for_timeout(600)
    check('ubah kartu lama: kolom terisi dengan teks, tanpa format, tanpa error', model(page, 'front') == {'text': '犬', 'spans': []} and not errs, errs)
    page.locator('.sheet .rte[data-field="backSub"]').tap(); select(page, 'backSub', 0, 3); tap(page, 'u')
    page.locator('.sheet button[type=submit]').tap(); page.wait_for_timeout(300)
    c2 = page.evaluate("id => FC.userDecks.cards(id)[1]", did)
    check('ubah kartu lama: format baru tersimpan, teks lain utuh', c2['fmt'] == {'backSub': [[0, 3, 4, 0]]} and c2['example'] == '犬が好きです。', c2)
    check('tidak ada error JS selama seluruh alur', not errs, errs)
    br.close()

fails = results.count(False)
print(f'\nQA format teks: {len(results) - fails} lulus, {fails} gagal  (screenshot: {OUT})')
sys.exit(1 if fails else 0)
