#!/usr/bin/env python3
"""
tools/qa-media.py — uji gambar kartu di Chromium sungguhan (Playwright): alur lewat tampilan, kompresi canvas, IndexedDB,
bertahan setelah dimuat ulang, mode offline, pulihkan cadangan di perangkat baru, dan kasus berkas yang salah.
Pakai:  python3 tools/qa-media.py [folder-screenshot]
Butuh: pip install playwright pillow numpy  &&  playwright install chromium
"""
import io, os, sys, threading, functools, http.server, socketserver, json, random
from playwright.sync_api import sync_playwright, expect
from PIL import Image, ExifTags
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/qa-media'
os.makedirs(OUT, exist_ok=True)
TMP = os.path.join(OUT, 'fixtures'); os.makedirs(TMP, exist_ok=True)

results = []
def check(name, cond, info=''):
    results.append((bool(cond), name, info))
    print(('  OK  ' if cond else '  GAGAL ') + name + ((' → ' + str(info)) if (info != '' and not cond) else ''))

# ---------- berkas uji ----------
rng = np.random.default_rng(7)
def photo(w, h):
    base = np.linspace(0, 255, w, dtype=np.uint8)[None, :, None].repeat(h, 0).repeat(3, 2)
    noise = rng.integers(0, 90, (h, w, 3), dtype=np.uint8)
    return Image.fromarray(np.clip(base.astype(int) + noise, 0, 255).astype(np.uint8))
def fx(name): return os.path.join(TMP, name)

im = photo(4032, 3024)
exif = Image.Exif(); exif[0x013B] = 'SECRET-MARKER-ARTIST'; exif[0x010F] = 'SECRET-MARKER-MAKE'
im.save(fx('foto.jpg'), quality=95, exif=exif)
rot = photo(600, 300); ex2 = Image.Exif(); ex2[0x0112] = 6; rot.save(fx('rotasi.jpg'), quality=90, exif=ex2)       # EXIF: putar 90°
alpha = Image.new('RGBA', (500, 500), (0, 0, 0, 0)); alpha.paste((220, 30, 30, 255), (100, 100, 400, 400)); alpha.save(fx('transparan.png'))
Image.new('RGB', (64, 64), (30, 120, 220)).save(fx('kecil.gif'))
open(fx('palsu.jpg'), 'w').write('ini bukan gambar, hanya teks')
open(fx('svg-berkedok.png'), 'w').write('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script></svg>')
with open(fx('besar.jpg'), 'wb') as f: f.write(b'\xff\xd8\xff\xe0' + os.urandom(21 * 1024 * 1024))

# ---------- server lokal ----------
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

def blob_info(pg, mid):
    return pg.evaluate("""async (id) => {
      const r = await FC.media.get(id); if (!r) return null;
      const bm = await createImageBitmap(r.blob);
      const buf = new Uint8Array(await r.blob.arrayBuffer());
      let s = ''; for (let i = 0; i < buf.length; i++) s += String.fromCharCode(buf[i]);
      return { size: r.blob.size, type: r.blob.type, w: bm.width, h: bm.height, hasThumb: !!r.thumb, thumbSize: r.thumb ? r.thumb.size : 0,
               leaks: /SECRET-MARKER|Exif|GPS/.test(s) };
    }""", mid)

def pick(pg, slot_index, path):
    with pg.expect_file_chooser() as fc:
        pg.locator('.my-img').nth(slot_index).get_by_role('button', name=__import__('re').compile('gambar')).first.click()
    fc.value.set_files(path)

def wait_idle(pg):
    pg.wait_for_function("() => ![...document.querySelectorAll('.my-img .field-hint')].some(e => e.textContent.includes('Memproses'))", timeout=30000)

with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, color_scheme='light', service_workers='allow')
    pg, errs = open_app(ctx)
    print('== 1. membuat deck dan kartu bergambar lewat tampilan')
    pg.evaluate("location.hash = '#/decks'")
    pg.get_by_role('button', name='Buat deck').first.click()
    pg.get_by_placeholder('mis. Kosakata kantor').fill('Hewan bergambar'); pg.locator('.sheet').get_by_role('button', name='Buat deck').click()
    pg.wait_for_selector('.my-editor')
    # kolom tulisan depan & arti kini penyunting teks berformat (contenteditable .rte, bukan <input>); cara baca tetap <input>
    pg.locator('.rte[data-field="front"]').click(); pg.keyboard.insert_text('犬')
    pg.get_by_placeholder('例: かいしゃ', exact=True).fill('いぬ')
    pg.locator('.rte[data-field="backSub"]').click(); pg.keyboard.insert_text('anjing')
    pg.locator('summary', has_text='Gambar (opsional)').click()
    check('slot gambar depan & belakang tampil', pg.locator('.my-img').count() == 2)
    pick(pg, 0, fx('foto.jpg')); wait_idle(pg)
    check('pratinjau muncul setelah memilih gambar depan', pg.locator('.my-img').nth(0).locator('.my-img-prev img').is_visible())
    check('tombol berubah jadi "Ganti gambar" + "Hapus"', pg.locator('.my-img').nth(0).get_by_role('button', name='Ganti gambar').is_visible() and pg.locator('.my-img').nth(0).get_by_role('button', name='Hapus').is_visible())
    pg.wait_for_function("() => document.querySelector('.my-img-prev img') && document.querySelector('.my-img-prev img').naturalWidth > 0")
    pg.screenshot(path=os.path.join(OUT, '1-editor-pratinjau.png'))
    pick(pg, 1, fx('transparan.png')); wait_idle(pg)
    ids = pg.evaluate("() => { const f = document.querySelector('.my-form'); return null; }")
    pg.get_by_role('button', name='Tambah kartu').click()
    pg.wait_for_selector('.my-status')
    check('kartu ditambahkan', 'anjing' in pg.locator('.my-status').inner_text())
    check('formulir dikosongkan setelah tambah (gambar ikut dibersihkan)', pg.locator('.my-img-prev:visible').count() == 0)
    pg.wait_for_selector('.my-row .my-thumb')
    pg.wait_for_function("() => { const t = document.querySelector('.my-row .my-thumb'); return t && t.naturalWidth > 0; }")
    check('daftar kartu menampilkan thumbnail', True)

    refs = pg.evaluate("() => { const id = FC.userDecks.list()[0].id; const c = FC.userDecks.cards(id)[0]; return { deck: id, f: c.imgF, b: c.imgB, ud: JSON.stringify(FC.store.getKv('ud:' + id)), ux: FC.store.getKv('ux:' + id) }; }")
    check('kartu memegang id media, bukan data gambar', refs['f'] and refs['b'] and 'm_' not in refs['ud'] and len(refs['ud']) < 600, refs['ud'][:200])
    check('referensi tersimpan di kunci ux terpisah', refs['ux'] and refs['ux']['cards'])
    fi = blob_info(pg, refs['f']); bi = blob_info(pg, refs['b'])
    print('    foto 4032x3024 →', fi)
    check('foto besar dikompres: sisi terpanjang <= 1280', fi and max(fi['w'], fi['h']) <= 1280, fi)
    check('foto dikompres: ukuran <= 300 KB (dari ~%d KB)' % (os.path.getsize(fx('foto.jpg')) // 1024), fi and fi['size'] <= 300 * 1024, fi)
    check('format keluaran WebP/JPEG', fi and fi['type'] in ('image/webp', 'image/jpeg'), fi)
    check('metadata EXIF/GPS terbuang dari hasil', fi and not fi['leaks'])
    check('thumbnail dibuat & kecil', fi and fi['hasThumb'] and fi['thumbSize'] < 30 * 1024, fi)
    check('PNG transparan diproses', bi and bi['w'] == 500)
    stats = pg.evaluate("() => FC.media.stats()")
    check('statistik media: 2 gambar', stats['count'] == 2, stats)
    idb = pg.evaluate("""() => new Promise(res => { const r = indexedDB.open('akatsuki-media'); r.onsuccess = () => { const db = r.result; const g = db.transaction('media').objectStore('media').count(); g.onsuccess = () => res({ ver: db.version, n: g.result }); }; })""")
    check('IndexedDB "akatsuki-media" berisi 2 gambar', idb['n'] == 2, idb)
    ver = pg.evaluate("""() => new Promise(res => { const r = indexedDB.open('akatsuki-fc'); r.onsuccess = () => res(r.result.version); })""")
    check('database progres "akatsuki-fc" tetap versi 1', ver == 1, ver)

    print('== 2. belajar: gambar tampil depan & belakang')
    pg.get_by_role('button', name='Belajar', exact=True).click()
    pg.wait_for_selector('.study .face')
    pg.wait_for_function("() => { const i = document.querySelector('.face > .face-media-q img'); return i && i.naturalWidth > 0; }")
    check('gambar sisi depan tampil sebelum jawaban dibuka', True)
    check('gambar belakang belum terlihat sebelum jawaban dibuka', not pg.locator('.face-a .face-media img').is_visible())
    box = pg.locator('.face-media-q img').bounding_box()
    check('gambar depan muat di layar HP (lebar <= 358 px, tinggi <= 40vh)', box['width'] <= 358 and box['height'] <= 844 * 0.4 + 1, box)
    pg.screenshot(path=os.path.join(OUT, '2-belajar-depan.png'))
    pg.get_by_role('button', name='Tampilkan jawaban').click()
    pg.wait_for_function("() => { const i = document.querySelector('.face-a .face-media img'); return i && i.naturalWidth > 0; }")
    check('gambar belakang tampil setelah jawaban dibuka', True)
    pg.screenshot(path=os.path.join(OUT, '3-belajar-belakang.png'))
    pg.locator('.face-a .face-media').click()
    pg.wait_for_selector('.media-zoom img')
    pg.wait_for_function("() => document.querySelector('.media-zoom img').naturalWidth > 0")
    check('ketuk gambar → lembar perbesar tampil (kartu tidak ikut berubah)', True)
    pg.screenshot(path=os.path.join(OUT, '4-zoom.png'))
    pg.get_by_role('button', name='Tutup', exact=True).last.click()
    pg.get_by_role('button', name='Bagus').click()          # jawab (FSRS tetap bekerja dengan kartu bergambar)
    pg.wait_for_selector('.finish')
    rec = pg.evaluate("() => Array.from(FC.store.allCards().values())[0]")
    check('jawaban FSRS tercatat untuk kartu bergambar', rec and rec['k'].startswith('u_') and rec['reps'] >= 1, rec)
    pg.get_by_role('button', name='Selesai').click()

    print('== 3. bertahan setelah ditutup, dan offline')
    pg.evaluate("navigator.serviceWorker.ready.then(() => 1)")
    pg.wait_for_timeout(800)
    pg.close()
    ctx.set_offline(True)
    pg, errs2 = open_app(ctx)
    check('aplikasi terbuka saat offline', True)
    still = pg.evaluate("() => { const id = FC.userDecks.list()[0].id; const c = FC.userDecks.cards(id)[0]; return { f: c.imgF, b: c.imgB, has: FC.media.has(c.imgF) && FC.media.has(c.imgB) }; }")
    check('setelah buka ulang + offline: referensi & gambar masih ada', still['f'] == refs['f'] and still['b'] == refs['b'] and still['has'], still)
    pg.evaluate("() => FC.study.start({ type: 'deck', id: FC.userDecks.list()[0].id })") if False else None
    pg.evaluate("location.hash = '#/decks'")
    pg.get_by_role('button', name=__import__('re').compile('Hewan bergambar')).first.click()
    pg.get_by_role('button', name='Latihan bebas').click()
    pg.wait_for_function("() => { const i = document.querySelector('.face > .face-media-q img'); return i && i.naturalWidth > 0; }", timeout=15000)
    check('offline: gambar tampil di kartu (latihan bebas)', True)
    ctx.set_offline(False)

    print('== 4. ganti dan hapus gambar')
    pg.get_by_role('button', name='Tutup sesi').click() if pg.get_by_role('button', name='Tutup sesi').count() else pg.keyboard.press('Escape')
    pg.evaluate("() => { FC.ui.closeAllLayers(); }")
    id_deck = pg.evaluate("() => FC.userDecks.list()[0].id")
    cid = pg.evaluate("(d) => FC.userDecks.cards(d)[0]._id", id_deck)
    pg.evaluate("([d, c]) => FC.myDecks.editCard(d, c, { allowDelete: true })", [id_deck, cid])
    pg.wait_for_selector('.sheet .my-form')
    check('ubah kartu: gambar yang ada tampil di slot (lembar terbuka otomatis)', pg.locator('.sheet .my-img-prev img').first.is_visible() and pg.locator('.sheet details.my-pics[open]').count() == 1)
    pick(pg, 0, fx('rotasi.jpg')); wait_idle(pg)
    new_f = pg.evaluate("() => { const els = document.querySelectorAll('.my-img-prev img'); return els.length; }")
    pg.locator('.my-img').nth(1).get_by_role('button', name='Hapus').click()
    pg.screenshot(path=os.path.join(OUT, '5-ubah-kartu.png'))
    pg.get_by_role('button', name='Simpan').click()
    pg.wait_for_selector('.sheet', state='detached')
    after = pg.evaluate("([d, c]) => { const x = FC.userDecks.cards(d).find(k => k._id === c); return { f: x.imgF, b: x.imgB, ux: FC.store.getKv('ux:' + d) }; }", [id_deck, cid])
    check('ganti gambar depan: id berubah; hapus gambar belakang: kosong', after['f'] and after['f'] != refs['f'] and after['b'] is None, after)
    bi2 = blob_info(pg, after['f'])
    check('EXIF orientasi dihormati (600x300 diputar → potret)', bi2 and bi2['h'] > bi2['w'], bi2)
    check('gambar lama (belum dibersihkan) masih ada untuk jaga-jaga', pg.evaluate("(a) => FC.media.has(a)", refs['f']))
    check('jadwal FSRS kartu tidak berubah oleh ganti gambar', pg.evaluate("(c) => !!FC.store.getCard(c + ':f') && FC.store.getCard(c + ':f').reps >= 1", cid))
    removed = pg.evaluate("() => FC.media.gc(0)")
    check('pembersihan membuang gambar yatim (lama depan + belakang), menyisakan yang dipakai', removed == 2 and pg.evaluate("(a) => FC.media.has(a)", after['f']) and pg.evaluate("() => FC.media.stats().count") == 1, removed)

    print('== 5. berkas yang salah ditolak dengan pesan jelas')
    pg.evaluate("([d, c]) => FC.myDecks.editCard(d, c, { allowDelete: true })", [id_deck, cid])
    pg.wait_for_selector('.sheet .my-form')
    for fname, pat in [('palsu.jpg', 'bukan gambar'), ('svg-berkedok.png', 'bukan gambar'), ('besar.jpg', 'terlalu besar')]:
        pick(pg, 1, fx(fname)); pg.wait_for_timeout(500); wait_idle(pg)
        msg = pg.locator('.my-img').nth(1).locator('.field-err').inner_text()
        check('tolak %s' % fname, pat in msg, msg)
    check('berkas salah tidak menambah gambar ke penyimpanan', pg.evaluate("() => FC.media.stats().count") == 1)
    pick(pg, 1, fx('kecil.gif')); wait_idle(pg)
    check('GIF diterima', pg.locator('.my-img').nth(1).locator('.my-img-prev img').is_visible())
    cnt = pg.evaluate("() => FC.media.stats().count")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    pg.evaluate("() => FC.ui.closeAllLayers()"); pg.wait_for_timeout(400)
    check('batal tanpa simpan: gambar baru dibuang, kartu tidak berubah', pg.evaluate("() => FC.media.stats().count") == cnt - 1 and pg.evaluate("([d, c]) => FC.userDecks.cards(d).find(k => k._id === c).imgB", [id_deck, cid]) is None)

    print('== 6. cadangan lalu pulihkan di perangkat baru')
    backup = pg.evaluate("async () => JSON.stringify(await FC.store.exportJSON())")
    bj = json.loads(backup)
    check('cadangan memuat gambar (base64) + referensi', len(bj.get('media', [])) == 1 and any(k.startswith('ux:') for k in bj['kv']), [k for k in bj['kv']])
    print('    ukuran berkas cadangan: %d KB' % (len(backup) // 1024))
    ctx2 = br.new_context(viewport={'width': 390, 'height': 844}, color_scheme='dark')
    pg2, errs3 = open_app(ctx2)
    check('perangkat baru: belum ada gambar', pg2.evaluate("() => FC.media.stats().count") == 0)
    rep = pg2.evaluate("async (t) => { const r = await FC.store.importJSON(JSON.parse(t), 'replace'); FC.userDecks.load(); return r; }", backup)
    check('pulihkan: gambar & deck kembali', rep['media'] == 1 and rep['decks'] == 1, rep)
    pg2.evaluate("location.hash = '#/decks'")
    pg2.get_by_role('button', name=__import__('re').compile('Hewan bergambar')).first.click()
    pg2.get_by_role('button', name='Latihan bebas').click()          # kartu sudah dijawab sebelum cadangan, jadi tidak jatuh tempo hari ini
    pg2.wait_for_function("() => { const i = document.querySelector('.face > .face-media-q img'); return i && i.naturalWidth > 0; }", timeout=15000)
    check('setelah pulihkan: gambar tampil di kartu (mode gelap)', True)
    pg2.screenshot(path=os.path.join(OUT, '6-pulih-gelap.png'))
    ctx2.close()

    print('== 7. kartu tanpa gambar tidak berubah & tanpa galat konsol')
    pg.evaluate("() => FC.ui.closeAllLayers()")
    r = pg.evaluate("() => { const f = FC.face.build({ front: '猫', back: 'ねこ', backSub: 'kucing' }, 'f', false); return { media: f.querySelectorAll('.face-media').length }; }")
    check('kartu bawaan/tanpa gambar: tidak ada elemen gambar', r['media'] == 0)
    r = pg.evaluate("() => { const f = FC.face.build({ front: '猫', back: 'ねこ', backSub: 'kucing', imgF: 'm_hilang12345' }, 'f', true); return new Promise(res => setTimeout(() => res({ hidden: f.querySelector('.face-media').hidden, text: f.textContent.includes('kucing') }), 400)); }")
    check('gambar hilang dari penyimpanan: disembunyikan, kartu tetap utuh', r['hidden'] and r['text'], r)
    allerrs = errs + errs2 + errs3
    check('tidak ada galat JavaScript di konsol', not allerrs, allerrs[:3])
    br.close()
srv.shutdown()
bad = [r for r in results if not r[0]]
print('\nQA gambar kartu: %d lulus, %d gagal  (tangkapan layar: %s)' % (len(results) - len(bad), len(bad), OUT))
sys.exit(1 if bad else 0)
