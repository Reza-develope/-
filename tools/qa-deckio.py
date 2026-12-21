#!/usr/bin/env python3
"""tools/qa-deckio.py — uji impor/ekspor deck lanjutan (.akdeck) di Chromium sungguhan (Playwright).
Pakai: python3 tools/qa-deckio.py [folder-screenshot]. Butuh: playwright + chromium."""
import os, sys, threading, functools, http.server, socketserver, json, struct, zlib, tempfile
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/qa-deckio'; os.makedirs(OUT, exist_ok=True)
res = []
def check(n, c, i=''):
    res.append(bool(c)); print(('  OK   ' if c else '  GAGAL ') + n + ((' → ' + str(i)) if (i != '' and not c) else ''))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT))
URL = 'http://127.0.0.1:%d/index.html' % srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start()
def png(w, h, rgb):
    def ch(t, d): c = struct.pack('>I', len(d)) + t + d; return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    raw = b''.join(b'\x00' + bytes(rgb) * w for _ in range(h))
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw)) + ch(b'IEND', b'')
def open_app(ctx):
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text and 'ERR_' not in m.text and 'fonts.g' not in m.text else None)
    pg.goto(URL); pg.wait_for_function('window.FC && FC.ready === true', timeout=30000)
    pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    return pg, errs
tmp = tempfile.mkdtemp()
with sync_playwright() as p:
    br = p.chromium.launch()
    ctxA = br.new_context(viewport={'width': 390, 'height': 844}, accept_downloads=True)
    pg, errs = open_app(ctxA)
    print('== A. bangun deck uji lewat API aplikasi (kartu biasa, berformat, bergambar)')
    pg.evaluate("location.hash = '#/decks'")
    # gambar sungguhan lewat media.process (kompresi canvas) dari berkas PNG
    open(os.path.join(tmp, 'a.png'), 'wb').write(png(64, 48, (200, 40, 40)))
    r = pg.evaluate("""async (b64) => {
      const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const pr = await FC.media.process(new File([bin], 'a.png', {type:'image/png'}));
      if (!pr.ok) return {err: pr.error};
      const mid = await FC.media.put(pr.blob, pr);
      const d = FC.userDecks.create({title:'Deck Uji', sub:'dari QA'}).id;
      FC.userDecks.addCard(d, {front:'会社', back:'かいしゃ', backSub:'perusahaan'});
      FC.userDecks.addCard(d, {front:'毎日食べる', back:'まいにちたべる', backSub:'makan tiap hari', example:'毎日ごはんを食べます。', exampleMeaning:'Saya makan nasi.', fmt:{front:[[0,2,9,1]], backSub:[[0,5,2,0]]}, info:{note:'cat', mnemonic:'mnem', syn:'s', ant:'a', tags:['N5','kerja'], remark:'ket'}});
      FC.userDecks.addCard(d, {front:'桜', back:'さくら', backSub:'sakura', imgF: mid});
      return {id:d, mid:mid, size: pr.size};
    }""", __import__('base64').b64encode(png(64, 48, (200, 40, 40))).decode())
    check('deck uji dibuat (gambar dikompres canvas)', 'id' in r, r)
    deck = r['id']
    print('== B. ekspor lewat UI')
    pg.evaluate("(id) => FC.myDecks.openEditor(id)", deck); pg.wait_for_selector('.my-editor')
    pg.locator('.fullbar.main .fullbar-actions button').last.click()
    pg.get_by_text('Bagikan deck', exact=True).first.click()
    pg.wait_for_selector('.dio-export')
    check('lembar Bagikan menampilkan Paket lengkap + ringkasan', 'Paket lengkap' in pg.locator('.dio-export').inner_text() and '3 kartu' in pg.locator('.dio-export').inner_text() and '1 bergambar' in pg.locator('.dio-export').inner_text())
    check('opsi sertakan gambar tampil', pg.get_by_label('Sertakan gambar', exact=False).count() == 1)
    check('ekspor teks lama tetap ada', pg.locator('.my-share > details.my-more summary').inner_text().startswith('Bagikan sebagai teks'))
    pg.screenshot(path=os.path.join(OUT, 'b-bagikan.png'))
    with pg.expect_download() as dl: pg.get_by_role('button', name='Ekspor paket').click()
    d = dl.value; path = os.path.join(tmp, d.suggested_filename); d.save_as(path)
    check('unduhan bernama Deck-Uji.akdeck', d.suggested_filename == 'Deck-Uji.akdeck', d.suggested_filename)
    import zipfile
    z = zipfile.ZipFile(path); check('paket adalah ZIP sah dengan gambar', z.testzip() is None and any(n.startswith('images/') for n in z.namelist()), z.namelist())
    pg.wait_for_function("document.querySelector('.dio-export .pv-note').textContent.includes('Paket dibuat')")
    # tanpa gambar
    pg.get_by_label('Sertakan gambar', exact=False).uncheck()
    with pg.expect_download() as dl2: pg.get_by_role('button', name='Ekspor paket').click()
    p2 = os.path.join(tmp, 'tanpa.akdeck'); dl2.value.save_as(p2)
    check('ekspor tanpa gambar tidak memuat images/', not any(n.startswith('images/') for n in zipfile.ZipFile(p2).namelist()))
    print('== C. impor di perangkat lain (konteks browser baru, hanya berkas)')
    ctxB = br.new_context(viewport={'width': 390, 'height': 844}); pb, errsB = open_app(ctxB)
    pb.evaluate("location.hash = '#/decks'")
    pb.get_by_role('button', name='Impor deck').first.click()
    pb.get_by_text('Dari berkas di perangkat').click() if False else None
    check('lembar Impor deck menawarkan berkas dan tempel teks', 'Dari berkas di perangkat' in pb.locator('.sheet').inner_text() and 'Tempel teks' in pb.locator('.sheet').inner_text())
    with pb.expect_file_chooser() as fc: pb.get_by_text('Dari berkas di perangkat').click()
    fc.value.set_files(path)
    pb.wait_for_selector('.dio-stats')
    t = pb.locator('.dio').inner_text()
    check('pratinjau: judul, 3 kartu, 1 gambar, 1 berformat, 1 berinformasi', 'Deck Uji' in t and '3\nkartu' in t and '1\ngambar' in t and '1\nkartu berformat' in t and '1\nkartu berinformasi' in t, t[:300])
    pb.screenshot(path=os.path.join(OUT, 'c-pratinjau.png'))
    pb.locator('details.dio-card').nth(1).locator('summary').click(); pb.wait_for_selector('details.dio-card[open] .dio-body')
    check('buka kartu: mnemonic, sinonim, tag, contoh terlihat', all(x in pb.locator('details.dio-card').nth(1).inner_text() for x in ['mnem', 'Sinonim', 'N5', 'ごはん']))
    check('format terlihat di pratinjau (<b>/<mark>)', pb.locator('details.dio-card').nth(1).locator('mark.uhl, b').count() >= 1)
    pb.locator('details.dio-card').nth(2).locator('summary').click()
    pb.wait_for_selector('.dio-fig img')
    ok = pb.evaluate("() => { const i = document.querySelector('.dio-fig img'); return i.complete && i.naturalWidth > 0; }")
    check('gambar dari paket tampil di pratinjau', ok)
    check('belum ada deck dibuat sebelum konfirmasi', pb.evaluate("FC.userDecks.list().length") == 0)
    pb.get_by_role('button', name='Impor deck').last.click()
    pb.wait_for_selector('.dialog'); pb.screenshot(path=os.path.join(OUT, 'c-konfirmasi.png'))
    pb.locator('.dialog').get_by_role('button', name='Batal').click()
    check('batal di konfirmasi: tetap tidak ada deck', pb.evaluate("FC.userDecks.list().length") == 0)
    pb.get_by_role('button', name='Impor deck').last.click(); pb.locator('.dialog').get_by_role('button', name='Impor deck').click()
    pb.wait_for_selector('.my-editor')
    out = pb.evaluate("""async () => { const u = FC.userDecks, l = u.list(); const id = l[0].id; const cs = u.cards(id);
      const im = cs[2].imgF ? await FC.media.bytes(cs[2].imgF) : null;
      return {n:l.length, title:l[0].title, cards:cs.length, fmt: !!cs[1].fmt, info: cs[1].info, img: im ? im.u8.length : 0, type: im && im.type}; }""")
    check('deck terimpor: 3 kartu, format, info, gambar utuh', out['n'] == 1 and out['title'] == 'Deck Uji' and out['cards'] == 3 and out['fmt'] and out['info']['tags'] == ['N5', 'kerja'] and out['img'] > 0, out)
    check('tanpa galat konsol (A & B)', not errs and not errsB, errs + errsB)
    print('== D. impor ulang: peringatan duplikat, tidak menimpa')
    pb.evaluate("document.querySelectorAll('.layer').forEach(e=>e.remove())")
    pb.evaluate("location.hash = '#/decks'")
    pb.get_by_role('button', name='Impor deck').first.click()
    with pb.expect_file_chooser() as fc2: pb.get_by_text('Dari berkas di perangkat').click()
    fc2.value.set_files(path); pb.wait_for_selector('.dio-stats')
    t = pb.locator('.dio').inner_text()
    check('peringatan duplikat muncul, nama diberi nomor', 'Kemungkinan duplikat' in t and 'Deck Uji (2)' in pb.locator('.dio input.input').first.input_value(), t[:400])
    pb.screenshot(path=os.path.join(OUT, 'd-duplikat.png'))
    pb.get_by_role('button', name='Impor deck').last.click(); pb.locator('.dialog').get_by_role('button', name='Impor deck').click()
    pb.wait_for_selector('.my-editor')
    check('hasil: dua deck, deck lama utuh', pb.evaluate("FC.userDecks.list().map(d=>d.title+':'+d.count).sort().join('|')") == 'Deck Uji (2):3|Deck Uji:3')
    print('== E. berkas rusak lewat UI')
    pb.evaluate("document.querySelectorAll('.layer').forEach(e=>e.remove()); location.hash='#/decks'")
    bad = os.path.join(tmp, 'rusak.akdeck'); data = open(path, 'rb').read(); open(bad, 'wb').write(data[:len(data)//2])
    pb.get_by_role('button', name='Impor deck').first.click()
    with pb.expect_file_chooser() as fc3: pb.get_by_text('Dari berkas di perangkat').click()
    fc3.value.set_files(bad); pb.wait_for_selector('.banner.err')
    check('berkas terpotong: pesan jelas, tidak ada yang diubah, tombol impor tersembunyi', 'tidak bisa diimpor' in pb.locator('.dio').inner_text() and pb.locator('.my-foot').is_hidden() and pb.evaluate("FC.userDecks.list().length") == 2)
    pb.screenshot(path=os.path.join(OUT, 'e-rusak.png'))
    pb.locator('.dio').get_by_role('button', name='Tutup').click()
    junk = os.path.join(tmp, 'sampah.akdeck'); open(junk, 'wb').write(bytes(range(256)) * 20)
    pb.get_by_role('button', name='Impor deck').first.click()
    with pb.expect_file_chooser() as fc4: pb.get_by_text('Dari berkas di perangkat').click()
    fc4.value.set_files(junk); pb.wait_for_selector('.dialog')
    check('berkas biner acak: dialog "tidak dikenali"', 'tidak dikenali' in pb.locator('.dialog').inner_text().lower())
    pb.locator('.dialog button').first.click()
    print('== F. impor teks/CSV lama tetap jalan (lewat Impor deck dan lewat Tempel teks)')
    csv = os.path.join(tmp, 'kosakata.csv'); open(csv, 'w', encoding='utf-8').write('Kanji;Hiragana;Arti\n犬;いぬ;anjing\n猫;ねこ;kucing\n')
    pb.get_by_role('button', name='Impor deck').first.click()
    with pb.expect_file_chooser() as fc5: pb.get_by_text('Dari berkas di perangkat').click()
    fc5.value.set_files(csv); pb.wait_for_selector('.my-bulk')
    pb.wait_for_function("document.querySelector('.my-pv') && document.querySelector('.my-pv').innerText.includes('2')")
    check('CSV diarahkan ke alur teks lama dengan pratinjau 2 kartu', '2' in pb.locator('.my-pv .pv-head').inner_text() and 'CSV' in pb.locator('.my-pv .pv-head').inner_text())
    pb.get_by_placeholder('mis. Kosakata kantor').fill('Dari CSV'); pb.locator('.my-foot button').click(); pb.wait_for_selector('.my-editor')
    check('deck CSV dibuat', pb.evaluate("FC.userDecks.list().some(d=>d.title==='Dari CSV'&&d.count===2)"))
    pb.evaluate("document.querySelectorAll('.layer').forEach(e=>e.remove()); location.hash='#/decks'")
    pb.get_by_role('button', name='Impor deck').first.click(); pb.get_by_text('Tempel teks').click()
    pb.locator('textarea').first.fill('# Deck: Tempel\n会社 | かいしゃ | perusahaan\n学校 | がっこう | sekolah'); pb.wait_for_function("document.querySelector('.my-pv').innerText.includes('2')")
    pb.locator('.my-foot button').click(); pb.wait_for_selector('.my-editor')
    check('tempel teks lama: deck "Tempel" 2 kartu', pb.evaluate("FC.userDecks.list().some(d=>d.title==='Tempel'&&d.count===2)"))
    # paket dipilih dari tombol berkas di layar Tempel teks → dialihkan
    pb.evaluate("document.querySelectorAll('.layer').forEach(e=>e.remove()); location.hash='#/decks'")
    pb.get_by_role('button', name='Impor deck').first.click(); pb.get_by_text('Tempel teks').click()
    with pb.expect_file_chooser() as fc6: pb.get_by_role('button', name='Pilih berkas').click()
    fc6.value.set_files(path); pb.wait_for_selector('.dio-stats')
    check('paket yang dipilih dari layar Tempel teks dialihkan ke pratinjau paket', pb.locator('.dio-title').inner_text() == 'Deck Uji')
    ex = pb.evaluate("FC.userDecks.list().length"); 
    check('ekspor teks lama (UD.toText) tetap bisa ditempel kembali', pb.evaluate("(()=>{const id=FC.userDecks.list()[0].id; return FC.userDecks.parseText(FC.userDecks.toText(id)).cards.length>0})()"))
    print('== G. tampilan sempit & gelap')
    pb.set_viewport_size({'width': 320, 'height': 640}); pb.screenshot(path=os.path.join(OUT, 'g-320.png'))
    ovf = pb.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
    check('tidak ada gulir horizontal di 320px', not ovf)
    br.close()
print('\n%s: %d/%d' % ('LOLOS' if all(res) else 'GAGAL', sum(res), len(res))); sys.exit(0 if all(res) else 1)
