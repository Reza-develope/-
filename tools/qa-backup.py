#!/usr/bin/env python3
"""
tools/qa-backup.py — uji Backup & Restore di Chromium sungguhan (Playwright) dengan IndexedDB sungguhan, lewat tampilan Pengaturan:
buat data uji → cadangkan (unduh .zip) → periksa zip dengan alat luar (zipfile + PIL) → hapus data uji → pulihkan (Ganti) → verifikasi sama persis →
gabung ulang → berkas rusak → cadangan JSON lama → kegagalan penyimpanan di tengah pemulihan (transaksi dibatalkan, data utuh) → cadangan besar (150 gambar).
Memakai profil browser BARU yang kosong: tidak menyentuh data pengguna mana pun.
Pakai:  python3 tools/qa-backup.py [folder-screenshot]
Butuh: pip install playwright pillow numpy  &&  playwright install chromium
"""
import io, os, sys, threading, functools, http.server, socketserver, json, zipfile, time, random
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/qa-backup'
os.makedirs(OUT, exist_ok=True)
results = []
def check(name, cond, info=''):
    results.append((bool(cond), name, info))
    print(('  OK  ' if cond else '  GAGAL ') + name + ((' → ' + str(info)) if (info != '' and not cond) else ''))

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
Handler = functools.partial(Q, directory=ROOT)
srv = socketserver.TCPServer(('127.0.0.1', 0), Handler); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{PORT}/index.html'

rng = np.random.default_rng(3)
def jpeg(w, h, q=80):
    arr = rng.integers(0, 255, (h, w, 3), dtype=np.uint8)
    b = io.BytesIO(); Image.fromarray(arr).save(b, 'JPEG', quality=q); return b.getvalue()
def png(w, h):
    b = io.BytesIO(); Image.new('RGB', (w, h), (200, 30, 30)).save(b, 'PNG'); return b.getvalue()

SNAP = """async () => {
  const S = FC.store, M = FC.media, UD = FC.userDecks;
  const sha = async blob => { const d = await crypto.subtle.digest('SHA-1', await blob.arrayBuffer()); return Array.from(new Uint8Array(d)).map(x => x.toString(16).padStart(2, '0')).join(''); };
  const imgs = {}; for (const id of Array.from(M.referenced()).sort()) { const r = await M.get(id); imgs[id] = r ? (await sha(r.blob)) + ':' + r.type : null; }
  const decks = {}; UD.list().forEach(d => { decks[d.id] = UD.cards(d.id).map(c => Object.assign({}, c, { _id: c._id })); });
  const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
  const kv = Object.assign({}, S._kv); delete kv.lastBackup;
  return JSON.stringify(canon({ cards: Array.from(S.allCards().values()).sort((a, b) => a.k < b.k ? -1 : 1), log: await S.allLog(), marks: S.stars().sort((a, b) => a.cid < b.cid ? -1 : 1), kv, decks, imgs, settings: S.settings,
    bunpou: Object.keys(localStorage).filter(k => k.startsWith('bunpou:')).sort().map(k => [k, localStorage.getItem(k)]) }));
}"""

POP = """async (imgs) => {
  const S = FC.store, M = FC.media, UD = FC.userDecks, T0 = new Date(2026, 5, 1, 9).getTime();
  const toBlob = (b64, t) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: t }); };
  const ids = [];
  for (const im of imgs) ids.push(await M.put(toBlob(im.b64, im.type), { w: im.w, h: im.h }));
  const A = UD.create({ title: 'Kosakata kantor', sub: 'uji' }), B2 = UD.create({ title: 'Deck kedua' });
  const c1 = UD.addCard(A.id, { front: '会議', back: 'かいぎ', backSub: 'rapat', example: '会議に出ます', exampleMeaning: 'ikut rapat', type: 'noun', imgF: ids[0], imgB: ids[1], info: { note: 'catatan', mnemonic: 'kai-gi', tags: ['n3'] }, fmt: { front: [[0, 1, 1, 0]], backSub: [[0, 2, 9, 2]] } }).card;
  const c2 = UD.addCard(A.id, { front: '山', back: 'やま', backSub: 'gunung', imgF: ids[2] }).card;
  const c3 = UD.addCard(B2.id, { front: '火', back: 'ひ', backSub: 'api' }).card;
  let n = 0;
  for (const c of [c1, c2, c3]) for (const dir of ['f', 'r']) { n++; const k = c._id + ':' + dir;
    await S.commit({ k, id: c._id, dir, sh: null, dk: c._id.split('.')[0], created: T0, st: 2, step: 0, s: 2.5 + n, sf: 1 + n, d: 5 + n / 7, due: T0 + n * 864e5, lr: T0 + n * 1000, reps: n, lapses: n % 2 },
      { id: T0 + n * 1000, k, g: 3, st: 2, el: 1, iv: 4, s: 3 + n, sf: 1, d: 5, r: 0.9, ms: 900 }, { day: '2026-06-01', nw: n, rv: n, nb: 0, rb: 0 }); }
  S.setStar(c1._id, c1, A.id, true);
  await S.setKv('quizBest', { 'kuis-1': { score: 88, at: T0, n: 10 } });
  localStorage.setItem('bunpou:memo', '{"a":1}');
  S.patch({ newPerDay: 31, dr: 0.88, active: [A.id, B2.id] });
  await S.flush();
  return { A: A.id, B: B2.id, ids };
}"""

def fresh(p):
    b = p.chromium.launch()
    ctx = b.new_context(accept_downloads=True, viewport={'width': 412, 'height': 860}, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: check('tanpa galat JS: ' + str(e)[:120], False))
    pg.goto(URL); pg.wait_for_function('window.FC && FC.ready === true', timeout=20000)
    return b, ctx, pg

def open_settings(pg):
    pg.evaluate("location.hash = '#/settings'"); pg.wait_for_selector('text=Data dan cadangan'); time.sleep(0.3)
def click_btn(pg, text):
    pg.locator('.dialog[role="dialog"]').last.get_by_role('button', name=text, exact=True).click()

with sync_playwright() as p:
    b, ctx, pg = fresh(p)
    imgs = [{'b64': __import__('base64').b64encode(jpeg(320, 240)).decode(), 'type': 'image/jpeg', 'w': 320, 'h': 240},
            {'b64': __import__('base64').b64encode(png(80, 60)).decode(), 'type': 'image/png', 'w': 80, 'h': 60},
            {'b64': __import__('base64').b64encode(jpeg(200, 200, 60)).decode(), 'type': 'image/jpeg', 'w': 200, 'h': 200}]
    h = pg.evaluate(POP, imgs)
    pg.reload(); pg.wait_for_function('window.FC && FC.ready === true')
    before = pg.evaluate(SNAP)
    check('data uji bertahan setelah muat ulang (IndexedDB sungguhan)', json.loads(before)['cards'].__len__() == 6 and len(json.loads(before)['imgs']) == 3)

    # ---------- cadangkan lewat UI ----------
    open_settings(pg)
    pg.locator('.setting-row', has_text='Unduh cadangan').locator('button').click()
    pg.wait_for_selector('.dialog:has-text("Cadangan siap")', timeout=20000)
    txt = pg.locator('.dialog[role="dialog"]').last.inner_text()
    check('dialog cadangan menampilkan ukuran & isi', 'Ukuran berkas' in txt and '2 deck' in txt and '3 gambar' in txt and 'skor kuis' in txt and 'format teks' in txt, txt[:300])
    time.sleep(0.6); pg.screenshot(path=f'{OUT}/1-backup-dialog.png')
    with pg.expect_download() as dl:
        click_btn(pg, 'Unduh')
    path = os.path.join(OUT, 'cadangan.zip'); dl.value.save_as(path)
    check('nama berkas .zip', dl.value.suggested_filename.endswith('.zip') and 'cadangan' in dl.value.suggested_filename)
    z = zipfile.ZipFile(path)
    check('zip sah menurut Python (testzip)', z.testzip() is None)
    names = z.namelist(); man = json.loads(z.read('manifest.json'))
    check('isi zip: manifest, data, 3 gambar', 'manifest.json' in names and 'data.json' in names and len([n for n in names if n.startswith('media/')]) == 3, names)
    ok_img = True
    for n in names:
        if n.startswith('media/'):
            try: Image.open(io.BytesIO(z.read(n))).verify()
            except Exception: ok_img = False
    check('gambar di dalam zip adalah gambar sungguhan', ok_img)
    data = json.loads(z.read('data.json'))
    check('data.json: kartu, log, kv ud/ux/uf, kuis', len(data['cards']) == 6 and len(data['log']) == 6 and sum(k.startswith('ud:') for k in data['kv']) == 2 and any(k.startswith('ux:') for k in data['kv']) and any(k.startswith('uf:') for k in data['kv']) and 'quizBest' in data['kv'])
    check('terkompresi (data.json lebih kecil dari aslinya)', man['sizes']['dataCompressed'] < man['sizes']['data'])
    size_zip = os.path.getsize(path)
    check('toast/ status "terakhir dicadangkan" diperbarui', pg.evaluate("!!FC.store.getKv('lastBackup')"))

    # ---------- hapus data uji (di profil yang sama) ----------
    pg.evaluate("""async () => { const S = FC.store, M = FC.media, UD = FC.userDecks;
      for (const d of UD.list()) await UD.remove(d.id);
      await S.reset(false, null); Object.keys(localStorage).filter(k => k.startsWith('bunpou:')).forEach(k => localStorage.removeItem(k));
      for (const id of Array.from(M.referenced())) await M.remove(id); for (const id of await new Promise(r => { const q = indexedDB.open('akatsuki-media'); q.onsuccess = () => { const t = q.result.transaction('media').objectStore('media').getAllKeys(); t.onsuccess = () => r(t.result); }; })) await M.remove(id);
      await S.flush(); }""")
    pg.reload(); pg.wait_for_function('window.FC && FC.ready === true')
    empty = json.loads(pg.evaluate(SNAP))
    check('data uji terhapus bersih', not empty['cards'] and not empty['decks'] and not empty['imgs'] and not empty['marks'] and pg.evaluate("FC.media.stats().count") == 0)

    # ---------- pulihkan lewat UI (Ganti) ----------
    open_settings(pg)
    with pg.expect_file_chooser() as fc_:
        pg.locator('.setting-row', has_text='Pulihkan cadangan').locator('button').click()
    fc_.value.set_files(path)
    pg.wait_for_selector('.dialog:has-text("Pulihkan cadangan")', timeout=30000)
    txt = pg.locator('.dialog[role="dialog"]').last.inner_text()
    check('dialog pulihkan: nama, ukuran, isi, tanggal', '.zip' in txt and 'MB' in txt or 'KB' in txt, txt[:200])
    check('dialog pulihkan: daftar isi lengkap', '2 deck buatan sendiri' in txt and '3 gambar' in txt and 'informasi tambahan' in txt and 'format teks' in txt and 'skor kuis' in txt, txt)
    time.sleep(0.6); pg.screenshot(path=f'{OUT}/2-restore-dialog.png')
    click_btn(pg, 'Ganti')
    pg.wait_for_selector('.dialog:has-text("Ganti data di perangkat ini?")')
    ctxt = pg.locator('.dialog[role="dialog"]').last.inner_text()
    check('konfirmasi menimpa: rincian & peringatan', 'diganti' in ctxt.lower() and 'sekaligus' in ctxt, ctxt[:400])
    time.sleep(0.6); pg.screenshot(path=f'{OUT}/3-restore-confirm.png')
    click_btn(pg, 'Ganti sekarang')
    pg.wait_for_selector('.dialog:has-text("Pemulihan selesai")', timeout=30000)
    rtxt = pg.locator('.dialog[role="dialog"]').last.inner_text()
    check('hasil: semua cocok dengan cadangan', 'semua cocok' in rtxt, rtxt)
    time.sleep(0.6); pg.screenshot(path=f'{OUT}/4-restore-done.png')
    with pg.expect_navigation():
        click_btn(pg, 'Muat ulang')
    pg.wait_for_function('window.FC && FC.ready === true')
    after = pg.evaluate(SNAP)
    check('SETELAH muat ulang: keadaan identik byte demi byte dengan sebelum cadangan', after == before)
    for k in ['cards', 'log', 'marks', 'kv', 'decks', 'imgs', 'settings', 'bunpou']:
        check('  bagian sama: ' + k, json.loads(after)[k] == json.loads(before)[k])
    # gambar benar-benar tampil di kartu
    pg.evaluate("location.hash = '#/decks'"); time.sleep(0.3)
    okimg = pg.evaluate("""async () => { const r = await FC.media.get(FC.userDecks.list().flatMap(d => FC.userDecks.cards(d.id)).find(c => c.imgF).imgF); const u = URL.createObjectURL(r.blob);
       return await new Promise(res => { const i = new Image(); i.onload = () => res(i.naturalWidth > 0); i.onerror = () => res(false); i.src = u; }); }""")
    check('gambar hasil pemulihan bisa didekode & ditampilkan', okimg)

    # ---------- gabung ulang lewat UI: tidak ada duplikat ----------
    open_settings(pg)
    with pg.expect_file_chooser() as fc_:
        pg.locator('.setting-row', has_text='Pulihkan cadangan').locator('button').click()
    fc_.value.set_files(path)
    pg.wait_for_selector('.dialog:has-text("Pulihkan cadangan")', timeout=30000); click_btn(pg, 'Gabung')
    pg.wait_for_selector('.dialog:has-text("Gabungkan cadangan?")'); click_btn(pg, 'Gabungkan')
    pg.wait_for_selector('.dialog:has-text("Pemulihan selesai")', timeout=30000); click_btn(pg, 'Mengerti'); time.sleep(0.4)
    check('gabung ulang: tidak ada perubahan', pg.evaluate(SNAP) == before)

    # ---------- berkas rusak lewat UI ----------
    raw = open(path, 'rb').read()
    def try_file(name, content, expect):
        fp = os.path.join(OUT, name); open(fp, 'wb').write(content)
        open_settings(pg)
        with pg.expect_file_chooser() as f:
            pg.locator('.setting-row', has_text='Pulihkan cadangan').locator('button').click()
        f.value.set_files(fp)
        pg.wait_for_selector('.dialog[role="dialog"]', timeout=30000)
        t = pg.locator('.dialog[role="dialog"]').last.inner_text()
        check(f'rusak ({name}): pesan jelas "{expect}"', expect.lower() in t.lower() and 'tidak diubah' in t.lower(), t[:260])
        pg.screenshot(path=f'{OUT}/err-{name}.png')
        click_btn(pg, 'Mengerti'); time.sleep(0.3)
    try_file('terpotong.zip', raw[:len(raw) // 2], 'terpotong')
    flipped = bytearray(raw); i = raw.find(b'data.json') + 40; flipped[i] ^= 0xff
    try_file('diubah.zip', bytes(flipped), 'rusak')
    try_file('bukan.zip', b'ini sama sekali bukan cadangan', 'bukan cadangan')
    try_file('kosong.zip', b'', 'kosong')
    check('data tetap utuh setelah semua percobaan rusak', pg.evaluate(SNAP) == before)

    # ---------- cadangan JSON lama (format v2, tanpa features) ----------
    legacy = pg.evaluate("async () => { const o = JSON.parse(JSON.stringify(await FC.store.exportJSON())); delete o.schema; delete o.features; delete o.app; return JSON.stringify(o); }")
    lp = os.path.join(OUT, 'cadangan-lama.json'); open(lp, 'w').write(legacy)
    pg.evaluate("""async () => { for (const d of FC.userDecks.list()) await FC.userDecks.remove(d.id); await FC.store.reset(false, null); for (const id of Array.from(FC.media.referenced())) await FC.media.remove(id); }""")
    pg.reload(); pg.wait_for_function('window.FC && FC.ready === true')
    open_settings(pg)
    with pg.expect_file_chooser() as f:
        pg.locator('.setting-row', has_text='Pulihkan cadangan').locator('button').click()
    f.value.set_files(lp)
    pg.wait_for_selector('.dialog:has-text("Pulihkan cadangan")', timeout=30000)
    check('JSON lama: dikenali dengan catatan versi lama', 'Cadangan JSON' in pg.locator('.dialog[role="dialog"]').last.inner_text())
    click_btn(pg, 'Ganti'); pg.wait_for_selector('.dialog:has-text("Ganti data")'); click_btn(pg, 'Ganti sekarang')
    pg.wait_for_selector('.dialog:has-text("Pemulihan selesai")', timeout=30000)
    with pg.expect_navigation(): click_btn(pg, 'Muat ulang')
    pg.wait_for_function('window.FC && FC.ready === true')
    check('JSON lama dipulihkan identik (gambar ikut)', pg.evaluate(SNAP) == before)

    # ---------- kegagalan di tengah pemulihan: transaksi dibatalkan, data utuh ----------
    pg.evaluate("""async () => { await FC.userDecks.create({ title: 'Harus selamat' }); await FC.store.flush(); }""")
    survivor = pg.evaluate(SNAP)
    pg.evaluate("""() => { const orig = IDBObjectStore.prototype.put; let n = 0; window.__origPut = orig;
      IDBObjectStore.prototype.put = function (v) { if (this.name === 'log' && ++n >= 3) throw new DOMException('simulasi gagal tulis', 'DataError'); return orig.apply(this, arguments); }; }""")
    res = pg.evaluate("""async () => { const r = await FC.backup.inspect(new Blob([await (await fetch('""" + URL.replace('index.html', '') + """x')).blob()])); return 0; }""") if False else None
    err = pg.evaluate("""async (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const ins = await FC.backup.inspect(new Blob([u])); if (!ins.ok) return 'inspect gagal ' + ins.error.message;
      try { await FC.backup.restore(ins, 'replace'); return 'tidak gagal'; } catch (e) { return 'gagal: ' + e.message; } }""", __import__('base64').b64encode(raw).decode())
    pg.evaluate("() => { IDBObjectStore.prototype.put = window.__origPut; }")
    check('kegagalan simulasi: pemulihan melaporkan galat', err.startswith('gagal'), err)
    check('kegagalan simulasi: memori & layar tidak berubah', pg.evaluate(SNAP) == survivor)
    pg.reload(); pg.wait_for_function('window.FC && FC.ready === true')
    check('kegagalan simulasi: setelah muat ulang data di disk tetap utuh (transaksi dibatalkan)', pg.evaluate(SNAP) == survivor)

    # ---------- deck hanya di perangkat bertahan pada Ganti ----------
    pg.evaluate("""async () => { const UD = FC.userDecks, S = FC.store; const d = UD.list().find(x => x.title === 'Harus selamat'); const c = UD.addCard(d.id, { front: '空', back: 'そら', backSub: 'langit' }).card;
      await S.commit({ k: c._id + ':f', id: c._id, dir: 'f', sh: null, dk: d.id, created: 1, st: 2, step: 0, s: 7, sf: 7, d: 4, due: 9e12, lr: 5, reps: 3, lapses: 0 }, { id: 5, k: c._id + ':f', g: 3, st: 2, el: 1, iv: 4, s: 7, sf: 1, d: 5, r: 0.9, ms: 1 }, { day: '2026-06-01', nw: 0, rv: 1, nb: 0, rb: 0 }); await S.flush(); }""")
    r2 = pg.evaluate("""async (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const ins = await FC.backup.inspect(new Blob([u])); const res = await FC.backup.restore(ins, 'replace'); const d = FC.userDecks.list().find(x => x.title === 'Harus selamat');
      const c = FC.userDecks.cards(d.id)[0]; return { ok: res.check.ok, kept: !!d, card: !!FC.store.getCard(c._id + ':f') && FC.store.getCard(c._id + ':f').s === 7, total: FC.userDecks.totals().decks }; }""", __import__('base64').b64encode(raw).decode())
    check('Ganti: deck yang tidak ada di cadangan tetap ada beserta progresnya', r2['ok'] and r2['kept'] and r2['card'] and r2['total'] == 3, r2)
    b.close()

    # ---------- cadangan besar: 150 gambar ----------
    b, ctx, pg = fresh(p)
    big = [{'b64': __import__('base64').b64encode(jpeg(600, 450, 90)).decode(), 'type': 'image/jpeg', 'w': 600, 'h': 450} for _ in range(3)]
    pg.evaluate("""async (src) => { const M = FC.media, UD = FC.userDecks; const toBlob = (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: 'image/jpeg' }); };
      const d = UD.create({ title: 'Besar' }); let ids = [];
      for (let i = 0; i < 150; i++) { const u = toBlob(src[i % 3].b64); const bytes = new Uint8Array(await u.arrayBuffer()); bytes[bytes.length - 3] = i; ids.push(await M.put(new Blob([bytes], { type: 'image/jpeg' }), { w: 600, h: 450 }));
        UD.addCard(d.id, { front: '字' + i, back: 'じ', backSub: 'huruf ' + i, imgF: ids[i] }); }
      await FC.store.flush(); }""", big)
    t0 = time.time()
    meta = pg.evaluate("""async () => { const t = performance.now(); const r = await FC.backup.create({}); const ms = performance.now() - t; window.__big = r.blob; return { size: r.size, ms: Math.round(ms), media: r.manifest.counts.media, mbytes: r.manifest.sizes.media }; }""")
    check(f"cadangan besar: 150 gambar ({meta['mbytes']//1024} KB) → zip {meta['size']//1024} KB dalam {meta['ms']} ms", meta['media'] == 150 and meta['size'] < meta['mbytes'] * 1.05 + 200000, meta)
    ins = pg.evaluate("""async () => { const r = await FC.backup.inspect(window.__big); return { ok: r.ok, bad: r.ok && r.media.bad.length, n: r.ok && r.media.count }; }""")
    check('cadangan besar: lolos pemeriksaan penuh', ins['ok'] and ins['bad'] == 0 and ins['n'] == 150, ins)
    pg.evaluate("""async () => { for (const id of Array.from(FC.media.referenced())) await FC.media.remove(id); for (const d of FC.userDecks.list()) await FC.userDecks.remove(d.id); await FC.store.reset(false, null); }""")
    rr = pg.evaluate("""async () => { const t = performance.now(); const ins = await FC.backup.inspect(window.__big); const res = await FC.backup.restore(ins, 'replace'); return { ok: res.check.ok, media: res.rep.media, imgs: FC.media.stats().count, ms: Math.round(performance.now() - t), missing: res.rep.mediaMissing.length }; }""")
    check(f"cadangan besar: dipulihkan lengkap dalam {rr['ms']} ms", rr['ok'] and rr['media'] == 150 and rr['imgs'] == 150 and rr['missing'] == 0, rr)
    b.close()
srv.shutdown()
bad = [r for r in results if not r[0]]
print(f"\nQA Backup: {len(results) - len(bad)} lulus, {len(bad)} gagal")
sys.exit(1 if bad else 0)
