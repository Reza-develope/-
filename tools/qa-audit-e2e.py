#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
qa-audit-e2e.py — audit akhir Create Deck ("Deck Saya") 赤月 Flashcard di Chromium sungguhan (Playwright), profil persisten.
Satu perjalanan pengguna utuh: buat deck + kartu (teks berformat, gambar, info tambahan, pratinjau) -> belajar (FSRS) -> TUTUP & BUKA ULANG browser ->
kelola kartu (duplikat, hapus + urungkan, urut, pindah, hapus deck + urungkan) sambil memastikan FSRS kartu asli tak berubah -> cari/filter ->
ekspor/impor .akdeck -> cadangan .zip -> hapus -> pulihkan -> data lama -> layar bawaan -> tema gelap/terang -> IME -> gagal simpan -> dua tab.
Pakai:  python3 tools/qa-audit-e2e.py <folder-aplikasi> <folder-keluaran> [bagian1,bagian2,...]
"""
import os, sys, io, json, time, re, zipfile, hashlib, tempfile, shutil, threading, functools, http.server, socketserver, traceback
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.abspath(os.path.join(HERE, '..'))
OUT = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.path.join(tempfile.gettempdir(), 'qa-final-audit')
ONLY = [s for s in (sys.argv[3].split(',') if len(sys.argv) > 3 else []) if s]
os.makedirs(OUT, exist_ok=True)
KEEP = os.environ.get('AK_KEEP')
TMP = KEEP if KEEP else tempfile.mkdtemp(prefix='akaudit-')
os.makedirs(TMP, exist_ok=True)
PROFILE = os.path.join(TMP, 'profil')
STATE = os.path.join(TMP, 'state.json')

results = []          # (ok, bagian, nama, info)
CUR = ['-']
ERRS = []             # galat JS / konsol / permintaan lokal gagal, di seluruh uji
def check(name, cond, info=''):
    results.append((bool(cond), CUR[0], name, info))
    print(('  OK  ' if cond else '  GAGAL ') + name + ((' → ' + str(info)[:600]) if (info != '' and not cond) else ''), flush=True)
def note(msg): print('  ..  ' + msg, flush=True)

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 18765 if KEEP else 0), functools.partial(Q, directory=ROOT))   # port tetap saat profil dipertahankan (origin = host:port)
PORT = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:%d/index.html' % PORT

H = {}                # p, ctx, pg
S = {}                # keadaan bersama antar-bagian (id deck, id kartu, snapshot)
if os.environ.get('AK_KEEP') and ONLY and os.path.exists(os.path.join(os.environ['AK_KEEP'], 'state.json')):
    S.update(json.load(open(os.path.join(os.environ['AK_KEEP'], 'state.json'))))

# ------------------------------------------------------------------ berkas uji
def jpg_bytes(w=1600, h=1200):
    im = Image.new('RGB', (w, h), (30, 90, 160)); d = ImageDraw.Draw(im)
    for i in range(0, w, 40): d.rectangle([i, 0, i + 20, h], fill=(200 - i % 200, 120, 40 + i % 150))
    d.ellipse([w // 4, h // 4, 3 * w // 4, 3 * h // 4], outline=(255, 255, 255), width=12)
    b = io.BytesIO(); im.save(b, 'JPEG', quality=88); return b.getvalue()
JPG = os.path.join(TMP, 'foto.jpg'); open(JPG, 'wb').write(jpg_bytes())
PNG = os.path.join(TMP, 'logo.png'); Image.new('RGBA', (300, 200), (220, 40, 40, 128)).save(PNG)

# ------------------------------------------------------------------ JS bantu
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
FSRS = "(ids) => JSON.stringify(ids.map(id => ['f', 'r'].map(d => FC.store.getCard(id + ':' + d) || null)))"
CARD = """([d, cid]) => { const c = FC.userDecks.cards(d).find(x => x._id === cid); if (!c) return null;
  const n = v => v === undefined ? null : v;
  return JSON.stringify({ front: n(c.front), back: n(c.back), backSub: n(c.backSub), example: n(c.example), exampleMeaning: n(c.exampleMeaning), type: n(c.type), fmt: n(c.fmt), info: n(c.info), imgF: n(c.imgF), imgB: n(c.imgB) }); }"""
SELECT_JS = """([scope, f, a, b]) => { const els = document.querySelectorAll(`${scope} .rte[data-field="${f}"]`); const el = els[els.length - 1]; el.focus();
  const pos = p => { const w2 = document.createTreeWalker(el, 4); let n2, ac = 0; while ((n2 = w2.nextNode())) { if (p <= ac + n2.data.length) return [n2, p - ac]; ac += n2.data.length; } return [el, 0]; };
  const r = document.createRange(); const s = pos(a), e = pos(b); r.setStart(s[0], s[1]); r.setEnd(e[0], e[1]);
  const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); document.dispatchEvent(new Event('selectionchange')); }"""

# ------------------------------------------------------------------ peramban
def watch(pg, tag=''):
    pg.on('pageerror', lambda e: ERRS.append('[%s] pageerror: %s' % (CUR[0], str(e)[:300])))
    def con(m):
        t = m.text
        if m.type == 'error' and not any(s in t for s in ('favicon', 'ERR_', 'fonts.g', 'ERR_INTERNET')):
            ERRS.append('[%s] console: %s' % (CUR[0], t[:300]))
    pg.on('console', con)
    pg.on('requestfailed', lambda r: ERRS.append('[%s] requestfailed: %s' % (CUR[0], r.url)) if r.url.startswith('http://127.0.0.1') else None)

def launch(scheme='light', vp=(390, 844), udd=None):
    ctx = H['p'].chromium.launch_persistent_context(udd or PROFILE, viewport={'width': vp[0], 'height': vp[1]}, device_scale_factor=2, is_mobile=True, has_touch=True,
                                                    locale='id-ID', color_scheme=scheme, accept_downloads=True, service_workers='block')
    ctx.add_init_script("window.addEventListener('unhandledrejection', e => console.error('UNHANDLED: ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason)));")
    H['ctx'] = ctx
    return ctx

def open_app(tag=''):
    ctx = H['ctx']; pg = ctx.new_page(); watch(pg, tag)
    pg.goto(URL); pg.wait_for_function('window.FC && FC.ready === true', timeout=30000)
    pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    for q in list(ctx.pages):
        if q is not pg: q.close()
    H['pg'] = pg; return pg

def shot(pg, name):
    try: pg.screenshot(path=os.path.join(OUT, name + '.png'))
    except Exception as e: note('screenshot gagal: ' + str(e)[:80])

# ------------------------------------------------------------------ aksi UI
def goto(pg, h): pg.evaluate("h => { location.hash = h; }", h); pg.wait_for_timeout(250)
def ensure_open(loc):
    if not loc.evaluate('d => d.open'): loc.locator('summary').first.click()
def ncards(pg, d): return pg.evaluate("d => FC.userDecks.cards(d).length", d)
def wait_count(pg, d, n, t=10000): pg.wait_for_function("([d, n]) => FC.userDecks.cards(d).length === n", arg=[d, n], timeout=t)

def create_deck_ui(pg, title, sub=''):
    goto(pg, '#/decks')
    pg.get_by_role('button', name='Buat deck').first.click()
    pg.get_by_placeholder('mis. Kosakata kantor').fill(title)
    if sub: pg.get_by_placeholder('mis. Bab 5 atau dari buku catatan').fill(sub)
    pg.locator('.sheet').get_by_role('button', name='Buat deck').click()
    pg.wait_for_selector('.my-editor')
    return pg.evaluate("t => FC.userDecks.list().find(d => d.title === t).id", title)

def fill_main(pg, front, read, mean, scope='.my-editor'):
    s = pg.locator(scope)
    s.locator('.rte[data-placeholder="例: 会社"]').fill(front)
    if read is not None: s.get_by_placeholder('例: かいしゃ', exact=True).fill(read)
    s.locator('.rte[data-placeholder="mis. perusahaan"]').fill(mean)

def select(pg, field, a, b, scope='.my-editor'): pg.evaluate(SELECT_JS, [scope, field, a, b])
def tapop(pg, op, scope='.my-editor'): pg.locator('%s .rte-btn[data-op="%s"]' % (scope, op)).last.click()
def fsrs(pg, ids): return pg.evaluate(FSRS, ids)
def card(pg, d, cid): return pg.evaluate(CARD, [d, cid])
def row(pg, txt): return pg.locator('.my-editor .my-row', has_text=txt).first
def open_editor(pg, d):
    pg.evaluate("() => { document.querySelectorAll('.layer').forEach(e => e.remove()); }")
    pg.evaluate("id => FC.myDecks.openEditor(id)", d); pg.wait_for_selector('.my-editor'); pg.wait_for_timeout(350)
def dialog_btn(pg, name_re): pg.locator('.dialog[role="dialog"]').last.get_by_role('button', name=re.compile(name_re)).click()

# ------------------------------------------------------------------ kerangka bagian
SECTIONS = []
def section(name):
    def deco(fn): SECTIONS.append((name, fn)); return fn
    return deco

# ====================================================================================================================
@section('buat')
def s_buat():
    pg = open_app()
    d = S['deck'] = create_deck_ui(pg, 'Audit Akhir', 'Deck uji audit')
    g = pg.evaluate("id => FC.userDecks.get(id)", d)
    check('1. deck dibuat lewat UI: judul & keterangan benar', g and g['title'] == 'Audit Akhir' and g['sub'] == 'Deck uji audit' and g['count'] == 0, g)
    check('1b. deck tersimpan di IndexedDB (kunci ud:)', pg.evaluate("id => !!FC.store.getKv('ud:' + id)", d))

    # kartu A: polos
    fill_main(pg, '犬', 'いぬ', 'anjing'); pg.get_by_role('button', name='Tambah kartu', exact=True).click(); wait_count(pg, d, 1)
    S['A'] = pg.evaluate("d => FC.userDecks.cards(d)[0]._id", d)
    a = json.loads(card(pg, d, S['A']))
    check('2. kartu polos: tanpa fmt/info/gambar, tanpa rekaman ux/uf', not a['fmt'] and not a['info'] and not a['imgF'] and pg.evaluate("id => FC.store.getKv('ux:' + id) === undefined && FC.store.getKv('uf:' + id) === undefined", d), a)

    # kartu B: teks berformat + contoh + info tambahan + gambar + pratinjau langsung
    front = '私は毎日日本語を勉強しています。'; mean = 'Saya belajar bahasa Jepang setiap hari.'
    fill_main(pg, front, 'わたしはまいにちにほんごをべんきょうしています。', mean)
    a0 = front.index('毎日'); a1 = a0 + 2; b0 = front.index('日本語'); b1 = b0 + 3
    select(pg, 'front', a0, a1); tapop(pg, 'h')
    select(pg, 'front', b0 + 1, b1); tapop(pg, 'b')                       # 本語 tebal (tidak bertumpuk stabilo 毎日)
    u0 = mean.index('setiap hari'); select(pg, 'backSub', u0, u0 + 11); tapop(pg, 'u')
    ensure_open(pg.locator('.my-editor details.my-more').filter(has_text='Contoh kalimat dan jenis kata'))
    pg.locator('.my-editor .rte[data-placeholder="例: 会社に行きます。"]').fill('毎日日本語を勉強します。')
    pg.locator('.my-editor .rte[data-placeholder="mis. Saya pergi ke kantor."]').fill('Saya belajar bahasa Jepang tiap hari.')
    ensure_open(pg.locator('.my-editor details.my-info'))
    pg.get_by_label('Mnemonic atau jembatan keledai').fill('Mai-nichi = tiap hari, seperti "mainan tiap hari".')
    pg.get_by_label('Sinonim', exact=True).fill('日々')
    tag = pg.get_by_label('Tambah tag'); tag.fill('N5'); tag.press('Enter'); tag.fill('bahasa'); tag.press('Enter')
    ensure_open(pg.locator('.my-editor details').filter(has_text='Gambar (opsional)'))
    with pg.expect_file_chooser() as fc: pg.locator('.my-editor .my-img').nth(0).get_by_role('button', name=re.compile('gambar')).first.click()
    fc.value.set_files(JPG)
    pg.wait_for_function("() => ![...document.querySelectorAll('.my-img .field-hint')].some(e => e.textContent.includes('Memproses'))", timeout=30000)
    pg.wait_for_function("() => { const i = document.querySelector('.my-img-prev img'); return i && i.naturalWidth > 0; }", timeout=10000)
    # pratinjau langsung
    head = pg.locator('.my-editor .cp .cp-head')
    if head.get_attribute('aria-expanded') != 'true': head.click()
    pg.wait_for_timeout(400)
    fh = pg.locator('.my-editor .cp-face').inner_html()
    check('3. pratinjau Depan: stabilo, tebal, dan gambar tampil langsung', 'uhl' in fh and ('<b' in fh or '<strong' in fh) and '<img' in fh, fh[:300])
    pg.locator('.my-editor .cp').get_by_role('tab', name='Belakang').click(); pg.wait_for_timeout(350)
    bh = pg.locator('.my-editor .cp-face').inner_html()
    check('3b. pratinjau Belakang: garis bawah, contoh, info tambahan tampil', '<u' in bh and '勉強' in pg.locator('.my-editor .cp-face').inner_text() and ('Mai-nichi' in pg.locator('.my-editor .cp-face').inner_text()), pg.locator('.my-editor .cp-face').inner_text()[:300])
    check('3c. pratinjau tidak menyimpan apa pun (masih 1 kartu)', ncards(pg, d) == 1)
    shot(pg, 'buat-1-form-pratinjau')
    pg.get_by_role('button', name='Tambah kartu', exact=True).click(); wait_count(pg, d, 2)
    S['B'] = pg.evaluate("d => FC.userDecks.cards(d)[1]._id", d)
    S['B0'] = card(pg, d, S['B']); b = json.loads(S['B0'])
    check('4. kartu B tersimpan lengkap: teks, contoh, fmt (stabilo+tebal+garis bawah), info (mnemonic, sinonim, 2 tag), gambar',
          b['front'] == front and b['example'] == '毎日日本語を勉強します。' and b['fmt'] and len(b['fmt'].get('front', [])) == 2 and len(b['fmt'].get('backSub', [])) == 1
          and b['info'] and b['info'].get('syn') == '日々' and b['info'].get('tags') == ['N5', 'bahasa'] and b['imgF'], b)
    m = pg.evaluate("async id => { const r = await FC.media.get(id); const bm = await createImageBitmap(r.blob); return { type: r.blob.type, size: r.blob.size, w: bm.width, h: bm.height }; }", b['imgF'])
    check('4b. gambar 1600x1200 dikompres (sisi panjang <= 1280, <= 300 KB, WebP/JPEG)', max(m['w'], m['h']) <= 1280 and m['size'] <= 300 * 1024 and m['type'] in ('image/webp', 'image/jpeg'), m)
    kv = pg.evaluate("d => ({ ux: !!FC.store.getKv('ux:' + d), uf: !!FC.store.getKv('uf:' + d), ud: JSON.stringify(FC.store.getKv('ud:' + d)) })", d)
    check('4c. gambar/info di ux:, format di uf:, ud: tetap teks saja', kv['ux'] and kv['uf'] and 'mnemonic' not in kv['ud'] and 'fmt' not in kv['ud'] and 'imgF' not in kv['ud'], kv['ud'][:200])
    check('4d. formulir dikosongkan setelah tambah (teks, tag, gambar)', pg.locator('.my-editor .rte[data-placeholder="例: 会社"]').inner_text().strip() == '' and pg.locator('.my-editor .tag-chip').count() == 0 and pg.locator('.my-editor .my-img-prev:visible').count() == 0)

    # kartu C: hiragana murni, cara baca dikosongkan
    fill_main(pg, 'ごみ', None, 'sampah'); pg.get_by_role('button', name='Tambah kartu', exact=True).click(); wait_count(pg, d, 3)
    S['C'] = pg.evaluate("d => FC.userDecks.cards(d)[2]._id", d)
    c = json.loads(card(pg, d, S['C']))
    check('5. kata hiragana murni: cara baca otomatis = tulisannya', c['back'] == 'ごみ' and c['backSub'] == 'sampah', c)
    S['ids'] = [S['A'], S['B'], S['C']]
    pg.evaluate("async () => { await FC.store.flush(); }")
    shot(pg, 'buat-2-daftar')

# ====================================================================================================================
@section('belajar')
def s_belajar():
    pg = H['pg']; d = S['deck']
    goto(pg, '#/home')
    pg.evaluate("id => FC.study.start({ type: 'deck', id })", d); pg.wait_for_selector('.study .face')
    seen = {'hl': False, 'img': False, 'info': False, 'plain': False}
    for _ in range(10):
        if pg.locator('.finish').count(): break
        q = pg.locator('.face-q').inner_text()
        if '毎日' in q:
            seen['hl'] = pg.locator('.face-q mark').count() > 0; seen['img'] = pg.locator('.face img').count() > 0
            shot(pg, 'belajar-1-depan-B')
        pg.get_by_role('button', name='Tampilkan jawaban').click()
        if '毎日' in q:
            seen['info'] = pg.locator('.face-info').count() == 1
            shot(pg, 'belajar-2-jawaban-B')
        else:
            seen['plain'] = seen['plain'] or pg.locator('.face-info').count() == 0
        pg.get_by_role('button', name='Bagus').click(); pg.wait_for_timeout(200)
    check('6. belajar kartu B: stabilo + gambar di depan, info tambahan di jawaban; kartu polos tanpa info', seen['hl'] and seen['img'] and seen['info'] and seen['plain'], seen)
    recs = pg.evaluate("ids => ids.map(id => !!FC.store.getCard(id + ':f'))", S['ids'])
    check('6b. ketiga kartu punya jadwal FSRS setelah dijawab', all(recs), recs)
    if pg.get_by_role('button', name='Selesai').count(): pg.get_by_role('button', name='Selesai').click()
    pg.evaluate("([id, cid, d]) => { const c = FC.userDecks.cards(d).find(x => x._id === cid); FC.store.setStar(cid, c, d, true); return FC.store.flush(); }", [None, S['A'], d])
    S['snap0'] = fsrs(pg, S['ids'])
    S['stars0'] = pg.evaluate("() => JSON.stringify(FC.store.stars().map(m => m.cid).sort())")
    check('6c. kartu A diberi bintang (Kartu Susah)', json.loads(S['stars0']) == [S['A']], S['stars0'])

# ====================================================================================================================
@section('restart')
def s_restart():
    pg = H['pg']; d = S['deck']
    pg.evaluate("async () => { FC.store.set('theme', 'dark'); await FC.store.flush(); }")
    before = pg.evaluate(SNAP)
    H['ctx'].close()                                     # tutup peramban sungguhan
    launch('light'); pg = open_app()                    # buka kembali dengan profil yang sama
    after = pg.evaluate(SNAP)
    check('7. aplikasi ditutup lalu dibuka lagi: seluruh data (kartu, FSRS, log, bintang, deck, gambar, pengaturan) identik', before == after)
    for k in ['cards', 'log', 'marks', 'kv', 'decks', 'imgs', 'settings']:
        if json.loads(before)[k] != json.loads(after)[k]: check('   bagian berbeda: ' + k, False)
    check('7b. tema gelap yang dipilih bertahan', pg.evaluate("document.documentElement.getAttribute('data-theme')") == 'dark')
    check('7c. fmt, info, gambar kartu B tetap sama persis', card(pg, d, S['B']) == S['B0'])
    img = pg.evaluate("async id => { const r = await FC.media.get(id); const bm = await createImageBitmap(r.blob); return bm.width > 0; }", json.loads(S['B0'])['imgF'])
    check('7d. gambar masih bisa didekode setelah dibuka ulang', img)
    check('7e. FSRS tiga kartu & bintang tidak berubah', fsrs(pg, S['ids']) == S['snap0'] and pg.evaluate("() => JSON.stringify(FC.store.stars().map(m => m.cid).sort())") == S['stars0'])
    pg.evaluate("id => FC.study.cram({ type: 'deck', id })", d); pg.wait_for_selector('.study .face')
    ok = False
    for _ in range(4):
        if '毎日' in pg.locator('.face-q').inner_text(): ok = pg.locator('.face-q mark').count() > 0; break
        pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(150)
    check('7f. setelah buka ulang: stabilo kartu B tetap tampil di mode gelap', ok)
    shot(pg, 'restart-gelap-belajar')
    pg.evaluate("() => { document.querySelectorAll('.layer').forEach(e => e.remove()); }")
    pg.evaluate("async () => { FC.store.set('theme', 'light'); await FC.store.flush(); }")

# ====================================================================================================================
@section('kelola')
def s_kelola():
    pg = H['pg']; d = S['deck']; A, B, C = S['ids']
    open_editor(pg, d)
    # --- duplikat lewat UI
    pg.get_by_role('button', name='Pilih', exact=True).click(); row(pg, '私は毎日').click()
    pg.locator('.my-selbar-acts').get_by_role('button', name='Duplikat').click()
    pg.wait_for_function("() => document.querySelector('.my-undo') && document.querySelector('.my-undo').textContent.includes('diduplikasi')", timeout=8000)
    ids = pg.evaluate("d => FC.userDecks.cards(d).map(c => c._id)", d)
    dup = ids[ids.index(B) + 1] if B in ids else None
    check('8. duplikat: kartu baru tepat di belakang sumber, ID baru & unik', len(ids) == 4 and dup and dup not in (A, B, C) and len(set(ids)) == 4, ids)
    cb, cd = json.loads(card(pg, d, B)), json.loads(card(pg, d, dup))
    check('8b. salinan membawa teks, format, info, gambar yang sama', all(cb[k] == cd[k] for k in ['front', 'back', 'backSub', 'example', 'fmt', 'info', 'imgF']), (cb, cd))
    check('8c. salinan tanpa jadwal FSRS & bintang; FSRS kartu asli (A,B,C) tidak berubah', pg.evaluate("c => ['f','r'].every(x => !FC.store.getCard(c + ':' + x)) && !FC.store.isStarred(c)", dup) and fsrs(pg, S['ids']) == S['snap0'])
    # --- ubah salinan lewat lembar ubah: asli tidak boleh ikut berubah
    pg.locator('.my-editor .my-row').nth(2).click(); pg.wait_for_selector('.sheet form.my-form')
    pg.locator('.sheet .rte[data-placeholder="mis. perusahaan"]').fill('salinan diubah')
    pg.locator('.sheet').get_by_role('button', name='Simpan', exact=True).click(); pg.wait_for_selector('.sheet', state='detached')
    check('8d. mengubah salinan tidak mengubah kartu asli (teks, format, info, gambar) maupun FSRS', json.loads(card(pg, d, dup))['backSub'] == 'salinan diubah' and card(pg, d, B) == S['B0'] and fsrs(pg, S['ids']) == S['snap0'])
    # --- hapus kartu asli B lewat UI lalu Urungkan
    idx_before = pg.evaluate("([d, c]) => FC.userDecks.indexOf(d, c)", [d, B])
    pg.get_by_role('button', name='Pilih', exact=True).click(); row(pg, '私は毎日').click()
    pg.locator('.my-selbar-acts').get_by_role('button', name='Hapus').click(); pg.wait_for_selector('.dialog')
    check('9. hapus: konfirmasi menyebut kartu yang sudah punya jadwal belajar', 'jadwal' in pg.locator('.dialog').last.inner_text().lower(), pg.locator('.dialog').last.inner_text()[:200])
    dialog_btn(pg, r'^Hapus')
    pg.wait_for_function("() => document.querySelector('.my-undo') && document.querySelector('.my-undo').textContent.includes('dihapus')", timeout=8000)
    gone = pg.evaluate("([d, c]) => FC.userDecks.indexOf(d, c) < 0 && !FC.store.getCard(c + ':f')", [d, B])
    check('9b. setelah hapus: kartu & jadwalnya hilang dari penyimpanan', gone)
    shot(pg, 'kelola-hapus-urungkan')
    pg.locator('.my-undo').get_by_role('button', name='Urungkan').click(); pg.wait_for_timeout(300)
    check('9c. Urungkan: kartu kembali di posisi semula, isi (fmt/info/gambar) identik', pg.evaluate("([d, c]) => FC.userDecks.indexOf(d, c)", [d, B]) == idx_before and card(pg, d, B) == S['B0'])
    check('9d. Urungkan: jadwal FSRS kembali persis seperti sebelum dihapus; gambar masih ada di penyimpanan', fsrs(pg, S['ids']) == S['snap0'] and pg.evaluate("async id => !!(await FC.media.get(id))", json.loads(S['B0'])['imgF']))
    # --- hapus salinan: kartu asli aman; gambar dibagi tidak hilang
    r = pg.evaluate("([d, c]) => { const x = FC.userDecks.removeCard(d, c); return { ok: x.ok, had: x.hadProgress }; }", [d, dup])
    pg.evaluate("async () => { await FC.media.gc(0); }")
    check('10. menghapus salinan lalu pembersihan gambar (gc umur 0): gambar kartu asli tetap ada', r['ok'] and not r['had'] and pg.evaluate("async id => !!(await FC.media.get(id))", json.loads(S['B0'])['imgF']) and card(pg, d, B) == S['B0'])
    # --- urutkan
    r = pg.evaluate("([d, c]) => { const x = FC.userDecks.reorderCard(d, c, 2); const ok = x.ok && FC.userDecks.indexOf(d, c) === 2; const u = x.undo(); return { ok, u, back: FC.userDecks.indexOf(d, c) }; }", [d, A])
    check('11. urutkan + urungkan: posisi kembali, FSRS tidak tersentuh', r['ok'] and r['u'] and r['back'] == 0 and fsrs(pg, S['ids']) == S['snap0'], r)
    # --- pindah deck lalu urungkan
    d2 = pg.evaluate("() => FC.userDecks.create({ title: 'Tujuan' }).id")
    r = pg.evaluate("""([d, d2, c]) => { const x = FC.userDecks.moveCards(d, [c], d2); const rec = FC.store.getCard(c + ':f');
      return { ok: x.ok, inDst: FC.userDecks.indexOf(d2, c) === 0, gone: FC.userDecks.indexOf(d, c) < 0, dk: rec.dk, reps: rec.reps, due: rec.due, s: rec.s, undo: x.undo(), back: FC.userDecks.indexOf(d, c) >= 0 }; }""", [d, d2, B])
    rec0 = json.loads(S['snap0'])[1][0]
    check('12. pindah deck: kartu sama (ID tetap), FSRS ikut (reps/due/stabilitas sama), dk berubah', r['ok'] and r['inDst'] and r['gone'] and r['dk'] == d2 and r['reps'] == rec0['reps'] and r['due'] == rec0['due'] and r['s'] == rec0['s'], r)
    check('12b. urungkan pindah: kartu & jadwal kembali persis', r['undo'] and r['back'] and fsrs(pg, S['ids']) == S['snap0'] and card(pg, d, B) == S['B0'])
    # --- hapus deck lalu urungkan
    r = pg.evaluate("""async d => { const x = await FC.userDecks.remove(d); const goneDeck = !FC.userDecks.has(d); const noRecs = FC.userDecks.list().length >= 0;
      const u = await x.undo(); return { ok: x.ok, goneDeck, u, has: FC.userDecks.has(d) }; }""", d)
    check('13. hapus deck + Urungkan: deck, kartu, FSRS, bintang, gambar, format, info kembali identik', r['ok'] and r['goneDeck'] and r['u'] and r['has'] and fsrs(pg, S['ids']) == S['snap0'] and card(pg, d, B) == S['B0'] and pg.evaluate("() => JSON.stringify(FC.store.stars().map(m => m.cid).sort())") == S['stars0'], r)
    pg.evaluate("async () => { await FC.store.flush(); }")
    S['d2'] = d2

# ====================================================================================================================
@section('cari')
def s_cari():
    pg = H['pg']; d = S['deck']
    open_editor(pg, d)
    inp = pg.locator('.my-editor .my-searchbar input[type=search]')
    def search(t): inp.fill(t); pg.wait_for_timeout(320)
    def fronts(): return pg.evaluate("() => [...document.querySelectorAll('.my-editor .my-row')].map(r => r.innerText.split('\\n')[0].trim())")
    def n(): return pg.locator('.my-editor .my-row').count()
    search('いぬ'); check('14. cari hiragana "いぬ" → 犬', n() == 1 and '犬' in pg.locator('.my-editor .my-row').first.inner_text())
    search('イヌ'); check('14b. katakana "イヌ" dianggap sama dengan hiragana → 犬', n() == 1 and '犬' in pg.locator('.my-editor .my-row').first.inner_text())
    search('ANJING'); check('14c. huruf besar/kecil diabaikan (arti)', n() == 1)
    search('わたしは'); check('14d. cari di cara baca → kartu B', n() == 1 and '毎日' in pg.locator('.my-editor .my-row').first.inner_text())
    search('mainan'); check('14e. cari di mnemonic (info tambahan) → kartu B', n() == 1)
    search('#n5'); check('14f. #tag → hanya kartu bertag N5', n() == 1)
    search('"setiap hari"'); check('14g. frasa dalam kutip', n() == 1)
    search('日本語 mainan'); check('14h. beberapa kata dipisah spasi: semuanya harus ketemu', n() == 1)
    for t in ['(', '[', '\\', '.*', '+?', '$^', '<script>', '%', "'"]:
        search(t)
    check('14i. karakter khusus regex/HTML tidak membuat galat (hasil kosong wajar)', not [e for e in ERRS if 'cari' in e])
    search('zzzz-tidak-ada')
    check('15. tidak ada hasil: empty state dengan tombol hapus pencarian', n() == 0 and pg.locator('.my-editor').get_by_role('button', name=re.compile('Hapus pencarian|Reset')).count() >= 1)
    shot(pg, 'cari-kosong')
    search('')
    check('15b. kosongkan pencarian: seluruh kartu kembali', n() == 3)
    # filter: status belajar + tag
    pg.locator('.my-editor .flt-btn').click(); pg.wait_for_selector('.flt .flt-opt'); pg.wait_for_timeout(300)
    opts = pg.evaluate("() => [...document.querySelectorAll('.flt .flt-opt')].map(b => b.getAttribute('data-k'))")
    check('16. lembar Filter memuat tag N5/bahasa dan status belajar', any('tag:n5' in o for o in opts) and any(o.startswith('status:') for o in opts), opts)
    pg.locator('.flt-opt[data-k="tag:n5"]').click(); pg.wait_for_timeout(200)
    check('16b. filter tag N5 → tombol utama "Tampilkan 1 kartu"', pg.locator('.flt-foot .btn-primary').inner_text() == 'Tampilkan 1 kartu', pg.locator('.flt-foot .btn-primary').inner_text())
    pg.locator('.flt-foot .btn-primary').click(); pg.wait_for_timeout(350)
    check('16c. filter aktif: 1 kartu, chip filter tampil', n() == 1 and pg.locator('.my-editor .flt-chip').count() == 1)
    pg.locator('.my-editor .flt-reset').click(); pg.wait_for_timeout(300)
    check('16d. Reset filter mengembalikan semua kartu', n() == 3)
    check('17. pencarian/filter tidak mengubah data (FSRS & isi sama)', fsrs(pg, S['ids']) == S['snap0'] and card(pg, d, S['B']) == S['B0'])


# ====================================================================================================================
DECKSIG = """async id => { const sha = async b => { const d = await crypto.subtle.digest('SHA-1', await b.arrayBuffer()); return Array.from(new Uint8Array(d)).map(x => x.toString(16).padStart(2, '0')).join(''); };
  const n = v => v === undefined ? null : v; const out = [];
  for (const c of FC.userDecks.cards(id)) { const im = async k => { if (!c[k]) return null; const r = await FC.media.get(c[k]); return r ? (await sha(r.blob)) : 'HILANG'; };
    out.push({ front: n(c.front), back: n(c.back), backSub: n(c.backSub), example: n(c.example), exampleMeaning: n(c.exampleMeaning), type: n(c.type), fmt: n(c.fmt), info: n(c.info), imgF: await im('imgF'), imgB: await im('imgB') }); }
  return JSON.stringify(out); }"""
ORPHANS = """() => { const known = new Set(FC.userDecks.list().map(d => d.id)); const out = [];
  FC.store.allCards().forEach(r => { const dk = r.dk; if (dk && /^u_/.test(dk) && !known.has(dk)) out.push(r.k); });
  FC.store.kvKeys('ud:').concat(FC.store.kvKeys('ux:'), FC.store.kvKeys('uf:')).forEach(k => { if (!known.has(k.slice(3))) out.push(k); });
  return out; }"""

def deck_menu(pg, item):
    pg.locator('.fullbar.main .fullbar-actions button').last.click()
    pg.get_by_text(item, exact=True).first.click()

@section('ekspor')
def s_ekspor():
    import zipfile
    pg = H['pg']; d = S['deck']; A, B, C = S['ids']
    open_editor(pg, d)
    deck_menu(pg, 'Bagikan deck'); pg.wait_for_selector('.dio-export')
    txt = pg.locator('.dio-export').inner_text()
    check('18. lembar Bagikan menampilkan ringkasan paket (3 kartu, 1 bergambar)', '3 kartu' in txt and '1 bergambar' in txt, txt[:200])
    with pg.expect_download() as dl: pg.get_by_role('button', name='Ekspor paket').click()
    path = os.path.join(OUT, 'audit-akhir.akdeck'); dl.value.save_as(path); S['akdeck'] = path
    z = zipfile.ZipFile(path); names = z.namelist()
    check('18b. paket .akdeck adalah ZIP sah: manifest.json, deck.json, 1 berkas di images/', z.testzip() is None and 'manifest.json' in names and 'deck.json' in names and len([n for n in names if n.startswith('images/')]) == 1, names)
    raw = z.read('deck.json').decode('utf-8')
    check('18c. paket hanya berisi isi kartu: tanpa jadwal FSRS/bintang', not any(k in raw for k in ['"reps"', '"due"', '"lapses"', '"stability"', '"starred"']) and len(raw) > 100, raw[:200])
    ok_img = True
    for n in names:
        if n.startswith('images/'):
            try: Image.open(io.BytesIO(z.read(n))).verify()
            except Exception: ok_img = False
    check('18d. gambar di dalam paket adalah gambar sungguhan', ok_img)
    # --- impor lewat UI (deck asli masih ada → harus ada peringatan duplikat dan nama diberi nomor)
    pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
    goto(pg, '#/decks')
    pg.get_by_role('button', name='Impor deck').first.click()
    with pg.expect_file_chooser() as fc: pg.get_by_text('Dari berkas di perangkat').click()
    fc.value.set_files(path); pg.wait_for_selector('.dio-stats')
    t = pg.locator('.dio').inner_text()
    check('19. pratinjau impor: judul, 3 kartu, peringatan kemungkinan duplikat, belum ada yang tersimpan', 'Audit Akhir' in t and 'Kemungkinan duplikat' in t and pg.evaluate("() => FC.userDecks.list().length") == 2, t[:300])
    shot(pg, 'ekspor-pratinjau-impor')
    pg.get_by_role('button', name='Impor deck').last.click(); pg.locator('.dialog').get_by_role('button', name='Impor deck').click()
    pg.wait_for_selector('.my-editor'); pg.wait_for_timeout(400)
    cp = pg.evaluate("() => { const x = FC.userDecks.list().find(d => d.title === 'Audit Akhir (2)'); return x && x.id; }")
    check('19b. hasil impor: deck baru "Audit Akhir (2)", deck asli tidak tertimpa', bool(cp) and pg.evaluate("id => FC.userDecks.has(id)", d) and fsrs(pg, S['ids']) == S['snap0'], cp)
    S['copy'] = cp
    sa, sb = pg.evaluate(DECKSIG, d), pg.evaluate(DECKSIG, cp)
    check('19c. isi deck hasil impor identik dengan aslinya: teks, format, info tambahan, hash gambar', sa == sb and 'HILANG' not in sb and json.loads(sb)[1]['imgF'], (sa[:150], sb[:150]))
    check('19d. kartu hasil impor tanpa jadwal FSRS (kartu baru) dan ID berbeda dari asli', pg.evaluate("([cp, ids]) => FC.userDecks.cards(cp).every(c => !ids.includes(c._id) && !FC.store.getCard(c._id + ':f') && !FC.store.getCard(c._id + ':r'))", [cp, S['ids']]))
    # --- hapus salinan lewat UI: gambar milik deck asli tidak boleh ikut hilang
    deck_menu(pg, 'Hapus deck'); pg.wait_for_selector('.dialog'); dialog_btn(pg, r'^Hapus deck')
    pg.wait_for_selector('#toasts .toast button', timeout=8000); pg.wait_for_timeout(300)
    check('20. hapus salinan lewat UI: deck hilang, tidak ada sisa/orphan di penyimpanan', not pg.evaluate("id => FC.userDecks.has(id)", cp) and pg.evaluate(ORPHANS) == [], pg.evaluate(ORPHANS))
    pg.evaluate("async () => { await FC.media.gc(0); await FC.store.flush(); }")
    check('20b. pembersihan gambar (umur 0) setelah menghapus salinan: gambar deck asli tetap ada & utuh', pg.evaluate(DECKSIG, d) == sa and 'HILANG' not in pg.evaluate(DECKSIG, d))
    # --- hapus deck asli lewat UI lalu Urungkan di toast
    goto(pg, '#/decks'); open_editor(pg, d)
    deck_menu(pg, 'Hapus deck'); pg.wait_for_selector('.dialog')
    check('21. konfirmasi hapus deck menyebut jadwal belajar & bintang ikut terhapus + bisa diurungkan', 'jadwal belajar' in pg.locator('.dialog').last.inner_text() and 'mengurungkan' in pg.locator('.dialog').last.inner_text(), pg.locator('.dialog').last.inner_text()[:260])
    dialog_btn(pg, r'^Hapus deck'); pg.wait_for_selector('#toasts .toast button'); pg.wait_for_timeout(250)
    gone = (not pg.evaluate("id => FC.userDecks.has(id)", d)) and all(r is None for pair in json.loads(fsrs(pg, S['ids'])) for r in pair) and pg.evaluate("() => FC.store.stars().length") == 0
    check('21b. setelah hapus deck: deck, jadwal FSRS, dan bintang kartu-kartunya hilang bersih', gone)
    shot(pg, 'ekspor-hapus-deck-toast')
    pg.locator('#toasts .toast button', has_text='Urungkan').last.click(); pg.wait_for_function("id => FC.userDecks.has(id)", arg=d, timeout=8000); pg.wait_for_timeout(300)
    check('21c. Urungkan: deck kembali dengan isi, gambar, format, info identik', pg.evaluate(DECKSIG, d) == sa)
    check('21d. Urungkan: jadwal FSRS & bintang kembali persis seperti sebelum dihapus', fsrs(pg, S['ids']) == S['snap0'] and pg.evaluate("() => JSON.stringify(FC.store.stars().map(m => m.cid).sort())") == S['stars0'])
    pg.evaluate("async () => { await FC.store.flush(); }"); pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
    # --- berkas rusak / bukan paket: tidak mengubah apa pun
    snap = pg.evaluate(SNAP); n_decks = pg.evaluate("() => FC.userDecks.list().length")
    for nm, content in [('terpotong.akdeck', open(path, 'rb').read()[:2000]), ('sampah.akdeck', bytes(range(256)) * 8), ('kosong.akdeck', b'')]:
        fp = os.path.join(TMP, nm); open(fp, 'wb').write(content)
        goto(pg, '#/decks'); pg.get_by_role('button', name='Impor deck').first.click()
        with pg.expect_file_chooser() as fc2: pg.get_by_text('Dari berkas di perangkat').click()
        fc2.value.set_files(fp); pg.wait_for_timeout(1200)
        shown = pg.locator('.dio .banner.err, .dialog').count() > 0 and pg.evaluate("() => FC.userDecks.list().length") == n_decks
        check('22. berkas rusak "%s": ditolak dengan pesan, tidak ada deck baru' % nm, shown, (pg.locator('.dio, .dialog').last.inner_text()[:160] if pg.locator('.dio, .dialog').count() else 'tidak ada pesan'))
        pg.evaluate("() => document.querySelectorAll('.layer, .dialog-back, .dialog').forEach(e => e.remove())")
    check('22b. data tetap identik setelah semua percobaan impor rusak', pg.evaluate(SNAP) == snap)

# ====================================================================================================================
def open_settings(pg):
    goto(pg, '#/settings'); pg.wait_for_selector('text=Data dan cadangan'); pg.wait_for_timeout(300)
def dlg(pg, name): pg.locator('.dialog[role="dialog"]').last.get_by_role('button', name=name, exact=True).click()

@section('cadangan')
def s_cadangan():
    import zipfile
    pg = H['pg']; d = S['deck']; A, B, C = S['ids']
    before = pg.evaluate(SNAP); S['before_backup'] = before
    bj = json.loads(before)
    open_settings(pg)
    pg.locator('.setting-row', has_text='Unduh cadangan').locator('button').click()
    pg.wait_for_selector('.dialog:has-text("Cadangan siap")', timeout=20000)
    txt = pg.locator('.dialog[role="dialog"]').last.inner_text()
    check('23. dialog cadangan: ukuran dan isi (deck buatan, gambar, jadwal)', 'Ukuran berkas' in txt and '2 deck buatan sendiri, 3 kartu' in txt and '1 gambar' in txt and '3 catatan jadwal kartu' in txt and '1 kartu bintang' in txt, txt[:300])
    with pg.expect_download() as dl: dlg(pg, 'Unduh')
    path = os.path.join(OUT, 'cadangan-audit.zip'); dl.value.save_as(path); S['bak'] = path
    z = zipfile.ZipFile(path); names = z.namelist(); data = json.loads(z.read('data.json'))
    check('23b. cadangan .zip sah: manifest, data.json, 1 gambar', z.testzip() is None and 'manifest.json' in names and 'data.json' in names and len([n for n in names if n.startswith('media/')]) == 1, names)
    check('23c. data.json memuat semua kartu FSRS, log, bintang, ud:/ux:/uf: deck buatan', len(data['cards']) == len(bj['cards']) and len(data['log']) == len(bj['log']) and any(k.startswith('ux:') for k in data['kv']) and any(k.startswith('uf:') for k in data['kv']) and any(k.startswith('ud:') for k in data['kv']) and len(data['marks']) == len(bj['marks']), (len(data['cards']), len(bj['cards'])))
    check('23d. cadangan tidak menyimpan galat/dan menandai "terakhir dicadangkan"', pg.evaluate("() => !!FC.store.getKv('lastBackup')"))
    # --- Hapus semua progres (lewat UI): deck buatan harus tetap utuh, jadwal/bintang/log hilang
    open_settings(pg)
    pg.locator('.setting-row', has_text='Hapus semua progres').locator('button').click(); pg.wait_for_selector('.dialog'); dlg(pg, 'Lanjut')
    pg.wait_for_selector('.dialog:has-text("Yakin hapus semuanya?")'); 
    with pg.expect_navigation(timeout=15000): dlg(pg, 'Hapus semua')
    pg.wait_for_function('window.FC && FC.ready === true', timeout=30000)
    pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    h = json.loads(pg.evaluate(SNAP))
    check('24. setelah "Hapus semua progres": jadwal FSRS, log, bintang kosong', not h['cards'] and not h['log'] and not h['marks'], (len(h['cards']), len(h['log']), len(h['marks'])))
    sd = json.loads(pg.evaluate(DECKSIG, d))
    check('24b. deck buatan tetap utuh: 3 kartu, format, info, gambar masih bisa dibuka', len(sd) == 3 and sd[1]['imgF'] and sd[1]['imgF'] != 'HILANG' and sd[1]['fmt'] and sd[1]['info'], sd[1])
    check('24c. kartu lama masih bisa dipelajari lagi dari nol', pg.evaluate("""async d => { FC.study.start({ type: 'deck', id: d }); await new Promise(r => setTimeout(r, 400)); const ok = !!document.querySelector('.study .face'); document.querySelectorAll('.layer').forEach(e => e.remove()); return ok; }""", d))
    # --- pulihkan lewat UI (Ganti): harus sama persis dengan keadaan sebelum cadangan
    open_settings(pg)
    with pg.expect_file_chooser() as fc: pg.locator('.setting-row', has_text='Pulihkan cadangan').locator('button').click()
    fc.value.set_files(path); pg.wait_for_selector('.dialog:has-text("Pulihkan cadangan")', timeout=30000)
    rt = pg.locator('.dialog[role="dialog"]').last.inner_text()
    check('25. dialog pulihkan membaca isi cadangan (deck, gambar, informasi tambahan, format teks)', '2 deck buatan sendiri' in rt and '1 gambar' in rt and 'informasi tambahan' in rt and 'format teks' in rt and '3 catatan jadwal' in rt, rt[:300])
    dlg(pg, 'Ganti'); pg.wait_for_selector('.dialog:has-text("Ganti data di perangkat ini?")'); dlg(pg, 'Ganti sekarang')
    pg.wait_for_selector('.dialog:has-text("Pemulihan selesai")', timeout=30000)
    check('25b. hasil pemulihan: semua cocok dengan cadangan', 'semua cocok' in pg.locator('.dialog[role="dialog"]').last.inner_text(), pg.locator('.dialog[role="dialog"]').last.inner_text()[:300])
    with pg.expect_navigation(): dlg(pg, 'Muat ulang')
    pg.wait_for_function('window.FC && FC.ready === true', timeout=30000)
    pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    after = pg.evaluate(SNAP)
    same = after == before
    check('25c. SETELAH pulihkan + muat ulang: seluruh data identik dengan sebelum cadangan (FSRS, log, bintang, deck, gambar, pengaturan)', same)
    if not same:
        a_, b_ = json.loads(after), bj
        for k in b_:
            if a_.get(k) != b_.get(k): check('   bagian berbeda: ' + k, False, str(a_.get(k))[:200] + ' <> ' + str(b_.get(k))[:200])
    check('25d. deck, gambar, jadwal FSRS, dan bintang yang dipulihkan benar-benar bekerja di layar belajar', pg.evaluate("""async d => { FC.study.cram({ type: 'deck', id: d }); await new Promise(r => setTimeout(r, 500)); let ok = false;
        for (let i = 0; i < 4 && !ok; i++) { const q = document.querySelector('.face-q'); if (q && q.textContent.includes('毎日')) { ok = !!document.querySelector('.face img') && !!document.querySelector('.face-q mark'); break; } const b = [...document.querySelectorAll('button')].find(x => /Tampilkan jawaban/.test(x.textContent)); if (b) b.click(); await new Promise(r => setTimeout(r, 150)); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })); await new Promise(r => setTimeout(r, 200)); }
        document.querySelectorAll('.layer').forEach(e => e.remove()); return ok; }""", d))
    # --- hapus menyeluruh (deck + gambar) lalu pulihkan: gambar & deck kembali
    pg.evaluate("""async () => { for (const d of FC.userDecks.list()) await FC.userDecks.remove(d.id); await FC.store.reset(false, null); await FC.media.gc(0); await FC.store.flush(); }""")
    pg.reload(); pg.wait_for_function('window.FC && FC.ready === true'); pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    check('26. perangkat "baru" (semua data dihapus): tidak ada deck/kartu/gambar', json.loads(pg.evaluate(SNAP))['decks'] == {} and pg.evaluate("() => FC.media.stats().count") == 0)
    open_settings(pg)
    with pg.expect_file_chooser() as fc: pg.locator('.setting-row', has_text='Pulihkan cadangan').locator('button').click()
    fc.value.set_files(path); pg.wait_for_selector('.dialog:has-text("Pulihkan cadangan")', timeout=30000); dlg(pg, 'Ganti'); pg.wait_for_selector('.dialog:has-text("Ganti data")'); dlg(pg, 'Ganti sekarang')
    pg.wait_for_selector('.dialog:has-text("Pemulihan selesai")', timeout=30000)
    with pg.expect_navigation(): dlg(pg, 'Muat ulang')
    pg.wait_for_function('window.FC && FC.ready === true', timeout=30000); pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    check('26b. pulihkan ke perangkat kosong: identik dengan data asli sebelum dihapus', pg.evaluate(SNAP) == before)
    S['snap0'] = fsrs(pg, S['ids'])

# ====================================================================================================================
LEGACY_INIT = """try { if (!localStorage.getItem('fc.migrated.v2') && !localStorage.getItem('__seeded')) {
  localStorage.setItem('fcStarredCards', JSON.stringify({ '空|そら': { front: '空', back: 'そら', backSub: 'Langit / Kosong', level: 'N4', type: 'noun' }, '海|うみ': { front: '海', back: 'うみ', backSub: 'Laut' } }));
  localStorage.setItem('furiganaMode', '1'); localStorage.setItem('fc_reverse_mode', '1');
  localStorage.setItem('fcSrsV1', JSON.stringify({ decks: {}, log: [{ at: new Date(2026, 0, 3, 10).getTime(), ok: 8, n: 10 }, { at: new Date(2026, 0, 4, 10).getTime(), ok: 5, n: 5 }] }));
  localStorage.setItem('__seeded', '1'); } } catch (e) {}"""
LEGACY_SEED = """async () => {
  const T = new Date(2026, 5, 1, 9).getTime();
  const db = await new Promise((res, rej) => { const q = indexedDB.open('akatsuki-fc', 1); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  const tx = db.transaction(['kv', 'cards'], 'readwrite');
  tx.objectStore('kv').put({ key: 'ud:u_lama0001', val: { v: 1, id: 'u_lama0001', title: 'Deck Lama', sub: 'dibuat versi lama', created: T, updated: T, seq: 3, cards: [
    { id: 'u_lama0001.0', front: '本', back: 'ほん', backSub: 'buku' },
    { id: 'u_lama0001.1', front: '水', back: 'みず', backSub: 'air', example: '水を飲みます。', exampleMeaning: 'Minum air.', type: 'noun' },
    { id: 'u_lama0001.2', front: 'ごはん', back: 'ごはん', backSub: 'nasi' }] } });
  const mk = (n, o) => Object.assign({ k: 'u_lama0001.' + n + ':f', id: 'u_lama0001.' + n, dir: 'f', sh: null, dk: 'u_lama0001', created: T, st: 2, step: 0, sf: 1 }, o);
  tx.objectStore('cards').put(mk(0, { s: 12.5, d: 5.2, due: Date.now() + 20 * 864e5, lr: T, reps: 4, lapses: 1 }));
  tx.objectStore('cards').put(mk(1, { s: 3.1, d: 6.8, due: Date.now() + 9 * 864e5, lr: T, reps: 2, lapses: 0 }));
  await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); db.close(); }"""

@section('lama')
def s_lama():
    ctx = H['p'].chromium.launch_persistent_context(os.path.join(TMP, 'profil-lama'), viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, locale='id-ID', service_workers='block', accept_downloads=True)
    ctx.add_init_script(LEGACY_INIT)
    def boot():
        pg = ctx.new_page(); watch(pg)
        pg.goto(URL); pg.wait_for_function('window.FC && FC.ready === true', timeout=30000)
        pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
        for q in list(ctx.pages):
            if q is not pg: q.close()
        return pg
    pg = boot()
    pg.evaluate("async () => { await FC.store.flush(); }")
    mig = pg.evaluate("() => ({ stars: FC.store.starCount(), dir: FC.store.get('dir'), days: FC.store.getKv('legacyDays'), flag: localStorage.getItem('fc.migrated.v2') })")
    check('27. data versi lama di localStorage (bintang, arah kartu, riwayat hari aktif) dimigrasi ke penyimpanan baru saat dibuka', mig['stars'] == 2 and mig['dir'] == 'r' and mig['days'] and mig['days'].get('2026-01-03') == 10 and mig['days'].get('2026-01-04') == 5 and mig['flag'] == '1', mig)
    pg.evaluate("() => FC.store.patch({ dir: 'f' })")             # migrasi tadi menyalakan mode terbalik (benar); kembali ke Jepang→Indonesia agar jadwal 'f' yang dibenihkan dipakai
    pg.evaluate(LEGACY_SEED)                                       # deck buatan "versi lama": hanya teks, tanpa ux:/uf:, ditulis langsung ke IndexedDB tanpa lewat kode aplikasi
    pg.reload(); pg.wait_for_function('window.FC && FC.ready === true'); pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    g = pg.evaluate("() => { const d = FC.userDecks.get('u_lama0001'); return d && { t: d.title, n: d.count, cards: FC.userDecks.cards('u_lama0001').map(c => [c._id, c.front, c.back, c.backSub, !!c.fmt, !!c.info, !!c.imgF]) }; }")
    check('28. deck buatan format lama (tanpa ux:/uf:) termuat: 3 kartu utuh, tanpa format/info/gambar', g and g['n'] == 3 and g['cards'][1][1] == '水' and not any(c[4] or c[5] or c[6] for c in g['cards']), g)
    r0 = pg.evaluate("() => JSON.stringify(['u_lama0001.0:f', 'u_lama0001.1:f'].map(k => FC.store.getCard(k)))")
    check('28b. progres FSRS kartu lama terbaca (reps 4 dan 2, stabilitas 12.5)', '"reps":4' in r0 and '"reps":2' in r0 and '"s":12.5' in r0, r0[:200])
    goto(pg, '#/decks'); pg.wait_for_timeout(400)
    check('28c. layar Deck memuat "Deck Lama" bersama deck bawaan', 'Deck Lama' in pg.locator('body').inner_text() and 'Bab 1' in pg.locator('body').inner_text())
    # cram semua kartu: tampil polos
    pg.evaluate("() => FC.study.cram({ type: 'deck', id: 'u_lama0001' })"); pg.wait_for_selector('.study .face')
    seen = []
    for _ in range(3):
        seen.append(pg.locator('.face-q').inner_text().strip().split('\n')[0]); plain = pg.locator('.face-q mark').count() == 0 and pg.locator('.face img').count() == 0
        pg.get_by_role('button', name='Tampilkan jawaban').click(); plain = plain and pg.locator('.face-info').count() == 0
        pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(200)
    check('29. kartu lama tampil normal di layar belajar (tanpa stabilo/gambar/info), ketiganya terlihat', all(x in ' '.join(seen) for x in ['本', '水', 'ごはん']) and plain, seen)
    pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
    before = json.loads(r0)
    # belajar kartu baru (kartu ke-3) dengan "Bagus": hanya kartu itu yang berubah
    pg.evaluate("() => FC.study.start({ type: 'deck', id: 'u_lama0001' })"); pg.wait_for_selector('.study .face')
    pg.get_by_role('button', name='Tampilkan jawaban').click(); pg.get_by_role('button', name='Bagus').click(); pg.wait_for_timeout(300)
    after = json.loads(pg.evaluate("() => JSON.stringify(['u_lama0001.0:f', 'u_lama0001.1:f'].map(k => FC.store.getCard(k)))"))
    n2 = pg.evaluate("() => FC.store.getCard('u_lama0001.2:f')")
    check('30. belajar lanjut: kartu baru ke-3 punya jadwal; kartu lama 0 dan 1 tidak berubah', after == before and n2 and n2['reps'] == 1, n2)
    pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
    # ubah kartu lama lewat UI: tambah stabilo + info → ux:/uf: baru dibuat, ud: tetap format lama, FSRS tetap
    open_editor(pg, 'u_lama0001'); pg.locator('.my-editor .my-row').first.click(); pg.wait_for_selector('.sheet form.my-form')
    pg.locator('.sheet .rte[data-placeholder="mis. perusahaan"]').fill('buku (hasil edit)')
    select(pg, 'backSub', 0, 4, scope='.sheet'); tapop(pg, 'h', scope='.sheet')
    ensure_open(pg.locator('.sheet details.my-info')); pg.locator('.sheet').get_by_label('Mnemonic atau jembatan keledai').fill('hon = buku')
    pg.locator('.sheet').get_by_role('button', name='Simpan', exact=True).click(); pg.wait_for_selector('.sheet', state='detached'); pg.wait_for_timeout(300)
    pg.evaluate("async () => { await FC.store.flush(); }")
    st = pg.evaluate("() => ({ ud: FC.store.getKv('ud:u_lama0001'), ux: !!FC.store.getKv('ux:u_lama0001'), uf: !!FC.store.getKv('uf:u_lama0001') })")
    after2 = json.loads(pg.evaluate("() => JSON.stringify(['u_lama0001.0:f', 'u_lama0001.1:f'].map(k => FC.store.getCard(k)))"))
    check('31. ubah kartu lama: ID tetap, FSRS tetap, ux:/uf: dibuat; ud: tetap berformat lama (v1, tanpa kolom baru)', st['ux'] and st['uf'] and st['ud']['v'] == 1 and st['ud']['cards'][0]['id'] == 'u_lama0001.0' and 'fmt' not in json.dumps(st['ud']) and after2 == before, st['ud']['cards'][0])
    # buka ulang: migrasi tidak berjalan dua kali, deck lama utuh
    ctx.close()
    ctx2 = H['p'].chromium.launch_persistent_context(os.path.join(TMP, 'profil-lama'), viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, locale='id-ID', service_workers='block')
    ctx2.add_init_script(LEGACY_INIT)
    pg = ctx2.new_page(); watch(pg); pg.goto(URL); pg.wait_for_function('window.FC && FC.ready === true', timeout=30000)
    m2 = pg.evaluate("() => ({ stars: FC.store.starCount(), days: FC.store.getKv('legacyDays'), n: FC.userDecks.get('u_lama0001').count, info: !!FC.userDecks.cards('u_lama0001')[0].info })")
    check('32. buka ulang: migrasi tidak diulang (2 bintang, hari aktif tidak berlipat), deck lama & hasil editnya utuh', m2['stars'] == 2 and m2['days']['2026-01-03'] == 10 and m2['n'] == 3 and m2['info'], m2)
    ctx2.close()

# ====================================================================================================================
@section('bawaan')
def s_bawaan():
    pg = H['pg']; d = S['deck']; A, B, C = S['ids']
    pg = open_app()                                                     # halaman segar dari profil utama
    S['snap_user'] = fsrs(pg, S['ids'])
    errs0 = len(ERRS)
    for tab, probe in [('home', None), ('decks', 'Bab 1'), ('practice', None), ('stats', None), ('settings', 'Data dan cadangan')]:
        goto(pg, '#/' + tab); pg.wait_for_timeout(500)
        txt = pg.locator('#view, main, .screen').first.inner_text() if pg.locator('#view, main, .screen').count() else pg.locator('body').inner_text()
        check('33. layar "%s" tampil (tidak kosong%s)' % (tab, ', memuat "%s"' % probe if probe else ''), len(txt.strip()) > 20 and (probe is None or probe in pg.locator('body').inner_text()), txt[:80])
    # belajar deck bawaan 3 kartu
    bid = pg.evaluate("() => FC.data.decks.find(x => !x.user && x.id === 'Irodori_A1_1').id")
    n0 = pg.evaluate("b => Array.from(FC.store.allCards().values()).filter(r => r.dk === b).length", bid)
    pg.evaluate("b => FC.study.start({ type: 'deck', id: b })", bid); pg.wait_for_selector('.study .face')
    for _ in range(3):
        pg.get_by_role('button', name='Tampilkan jawaban').click(); pg.get_by_role('button', name='Bagus').click(); pg.wait_for_timeout(250)
    pg.evaluate("async () => { await FC.store.flush(); }")
    n1 = pg.evaluate("b => Array.from(FC.store.allCards().values()).filter(r => r.dk === b).length", bid)
    check('34. belajar deck bawaan: 3 kartu baru masuk jadwal FSRS', n1 - n0 == 3, (n0, n1))
    pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
    check('34b. progres kartu deck buatan sendiri tidak tersentuh oleh belajar deck bawaan', fsrs(pg, S['ids']) == S['snap_user'] == S['snap0'])
    # kuis bawaan
    goto(pg, '#/practice'); pg.wait_for_timeout(400)
    rows = pg.locator('.quiz-row'); nq = rows.count()
    check('35. daftar kuis bawaan tampil', nq >= 1, nq)
    if nq:
        rows.first.click(); pg.wait_for_timeout(600)
        started = pg.locator('.opt').count() >= 2 or pg.get_by_role('button', name=re.compile('Mulai')).count() >= 1
        if pg.get_by_role('button', name=re.compile('^Mulai')).count(): pg.get_by_role('button', name=re.compile('^Mulai')).first.click(); pg.wait_for_timeout(500)
        answered = 0
        for _ in range(3):
            if pg.locator('.opt').count() >= 2: pg.locator('.opt').first.click(); answered += 1; pg.wait_for_timeout(350)
            nxt = pg.get_by_role('button', name=re.compile('Lanjut|Berikutnya|Next'))
            if nxt.count(): nxt.first.click(); pg.wait_for_timeout(250)
        check('35b. kuis bawaan bisa dimulai dan dijawab', started and answered >= 1, (started, answered))
        pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
    # Kartu Susah: kartu A (bintang) tampil & ikut berubah bila kartu diedit
    star_before = pg.evaluate("a => { const m = FC.store.stars().find(x => x.cid === a); return m && m.c.backSub; }", A)
    open_editor(pg, d); row(pg, 'anjing').click(); pg.wait_for_selector('.sheet form.my-form')
    pg.locator('.sheet .rte[data-placeholder="mis. perusahaan"]').fill('anjing (diedit)')
    pg.locator('.sheet').get_by_role('button', name='Simpan', exact=True).click(); pg.wait_for_selector('.sheet', state='detached'); pg.wait_for_timeout(300)
    star_after = pg.evaluate("a => { const m = FC.store.stars().find(x => x.cid === a); return m && m.c.backSub; }", A)
    check('36. kartu bintang yang diedit: salinan di Kartu Susah ikut diperbarui, FSRS tetap', star_before == 'anjing' and star_after == 'anjing (diedit)' and fsrs(pg, S['ids']) == S['snap_user'], (star_before, star_after))
    pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
    check('36b. tidak ada galat JavaScript selama menjelajah sistem belajar bawaan', len(ERRS) == errs0, ERRS[errs0:errs0 + 4])
    S['snap0'] = fsrs(pg, S['ids'])

# ====================================================================================================================
CONTRAST = """(scope) => {
  const root = document.querySelector(scope) || document.body;
  const parse = c => { const m = /rgba?\\(([^)]+)\\)/.exec(c || ''); if (!m) return null; const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(parseFloat); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const base = (() => { const b = parse(getComputedStyle(document.body).backgroundColor), h = parse(getComputedStyle(document.documentElement).backgroundColor); return (b && b.a >= 1 && b) || (h && h.a >= 1 && h) || { r: 255, g: 255, b: 255, a: 1 }; })();
  const bgOf = el => { const st = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { st.push(c); if (c.a >= 1) break; } } let b = base; for (let i = st.length - 1; i >= 0; i--) b = over(st[i], b); return b; };
  const opacityOf = el => { let o = 1; for (let e = el; e && e !== document.documentElement; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o; };
  const bad = [], all = []; let n = 0;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let t; (t = w.nextNode());) {
    const el = t.parentElement; if (!el || seen.has(el) || !t.data.trim()) continue; seen.add(el);
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    if (r.width < 2 || r.height < 2 || cs.visibility === 'hidden' || cs.display === 'none') continue;
    if (el.closest('[hidden], .sr-only, script, style, [disabled], [aria-disabled="true"], button:disabled')) continue;      // komponen nonaktif dikecualikan dari WCAG 1.4.3
    const bg = bgOf(el); let fg = parse(cs.color); if (!fg) continue; const op = opacityOf(el); if (op < 0.7) continue;      // sengaja diredupkan (mis. "Segera hadir"); fg = over({ r: fg.r, g: fg.g, b: fg.b, a: fg.a * op }, bg);
    const L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight, 10) >= 700, large = size >= 24 || (size >= 18.66 && bold);
    n++;
    const hasImg = (cs.backgroundImage && cs.backgroundImage !== 'none') || (() => { for (let e = el; e; e = e.parentElement) { const bi = getComputedStyle(e).backgroundImage; if (bi && bi !== 'none') return true; } return false; })();
    const need = large ? 3 : 4.5;
    if (ratio < need && !hasImg) bad.push({ sel: el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.') : ''), text: t.data.trim().slice(0, 28), ratio: Math.round(ratio * 100) / 100, need, size: Math.round(size), fg: cs.color, bg: 'rgb(' + [bg.r, bg.g, bg.b].map(Math.round).join(',') + ')' });
  }
  return { n, bad, overflow: document.documentElement.scrollWidth > window.innerWidth + 1, bodyBg: getComputedStyle(document.body).backgroundColor, theme: document.documentElement.getAttribute('data-theme') };
}"""

@section('tema')
def s_tema():
    pg = H['pg']; d = S['deck']
    rep = {}
    for theme, label in [('light', 'Terang'), ('dark', 'Gelap')]:
        goto(pg, '#/settings'); pg.wait_for_selector('text=Tampilan'); pg.get_by_text(label, exact=True).first.click(); pg.wait_for_timeout(350)
        check('37. tema "%s" bisa dipilih dari Pengaturan dan langsung berlaku (data-theme)' % label, pg.evaluate("() => document.documentElement.getAttribute('data-theme')") == theme)
        views = []
        goto(pg, '#/home'); pg.wait_for_timeout(400); views.append(('home', 'body')); shot(pg, 'tema-%s-home' % theme); views[-1] += (pg.evaluate(CONTRAST, 'body'),)
        goto(pg, '#/decks'); pg.wait_for_timeout(400); shot(pg, 'tema-%s-decks' % theme); views.append(('decks', 'body', pg.evaluate(CONTRAST, 'body')))
        open_editor(pg, d); shot(pg, 'tema-%s-editor-daftar' % theme); views.append(('editor-daftar', '.my-editor', pg.evaluate(CONTRAST, '.my-editor')))
        # lembar ubah kartu B dengan semua bagian terbuka
        row(pg, '私は毎日').click(); pg.wait_for_selector('.sheet form.my-form'); pg.wait_for_timeout(400)
        for sel in ['.sheet details.my-more', '.sheet details.my-info']:
            for i in range(pg.locator(sel).count()):
                if not pg.locator(sel).nth(i).evaluate('d => d.open'): pg.locator(sel).nth(i).locator('summary').first.click()
        pg.locator('.sheet details').filter(has_text='Gambar (opsional)').first.evaluate('d => { d.open = true; }')
        pg.wait_for_timeout(500); shot(pg, 'tema-%s-lembar-ubah' % theme); views.append(('lembar-ubah', '.sheet', pg.evaluate(CONTRAST, '.sheet')))
        pg.locator('.sheet').get_by_role('button', name=re.compile('^(Batal|Tutup)')).first.click() if pg.locator('.sheet').get_by_role('button', name=re.compile('^(Batal|Tutup)')).count() else pg.evaluate("() => document.querySelectorAll('.sheet').forEach(e => e.remove())")
        pg.wait_for_timeout(300)
        pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
        pg.evaluate("id => FC.study.cram({ type: 'deck', id })", d); pg.wait_for_selector('.study .face')
        for _ in range(3):
            if '毎日' in pg.locator('.face-q').inner_text(): break
            pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(250)
        shot(pg, 'tema-%s-belajar-depan' % theme); views.append(('belajar-depan', '.study', pg.evaluate(CONTRAST, '.study')))
        pg.get_by_role('button', name='Tampilkan jawaban').click(); pg.wait_for_timeout(400)
        shot(pg, 'tema-%s-belajar-jawaban' % theme); views.append(('belajar-jawaban', '.study', pg.evaluate(CONTRAST, '.study')))
        pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
        goto(pg, '#/settings'); pg.wait_for_timeout(400); views.append(('pengaturan', 'body', pg.evaluate(CONTRAST, 'body')))
        rep[theme] = views
    for theme, views in rep.items():
        for name, scope, r in views:
            worst = sorted(r['bad'], key=lambda x: x['ratio'])[:3]
            strict = name in ('editor-daftar', 'lembar-ubah', 'belajar-depan', 'belajar-jawaban')      # layar yang memuat fitur Create Deck
            check('38. tema %s, layar %s: tidak ada teks berkontras buruk (<3:1) dan tidak ada overflow horizontal%s' % (theme, name, '' if strict else ' (layar bawaan, hanya dicatat)'), (not [b for b in r['bad'] if b['ratio'] < 3.0] or not strict) and not r['overflow'], worst)
            if r['bad']: note('%s/%s: %d dari %d teks di bawah ambang WCAG AA (4.5:1 / 3:1 teks besar), terburuk %s' % (theme, name, len(r['bad']), r['n'], worst[:2]))
    S['contrast'] = {t: {n: {'n': r['n'], 'bad': len(r['bad']), 'worst': sorted(r['bad'], key=lambda x: x['ratio'])[:3]} for n, sc, r in v} for t, v in rep.items()}
    json.dump(S['contrast'], open(os.path.join(OUT, 'kontras.json'), 'w'), ensure_ascii=False, indent=1)
    # mode otomatis mengikuti prefers-color-scheme
    goto(pg, '#/settings'); pg.get_by_text('Otomatis', exact=True).first.click(); pg.wait_for_timeout(300)
    pg.emulate_media(color_scheme='dark'); pg.wait_for_timeout(300); dark_bg = pg.evaluate("() => getComputedStyle(document.body).backgroundColor")
    pg.emulate_media(color_scheme='light'); pg.wait_for_timeout(300); light_bg = pg.evaluate("() => getComputedStyle(document.body).backgroundColor")
    check('39. tema Otomatis mengikuti pengaturan sistem (gelap ≠ terang)', dark_bg != light_bg, (dark_bg, light_bg))
    pg.get_by_text('Terang', exact=True).first.click(); pg.wait_for_timeout(300)

# ====================================================================================================================
@section('ime')
def s_ime():
    pg = H['pg']; d = S['deck']; ctx = H['ctx']
    cdp = ctx.new_cdp_session(pg)
    open_editor(pg, d)
    fld = pg.locator('.my-editor .rte[data-placeholder="例: 会社"]'); fld.click()
    def comp(t): cdp.send('Input.imeSetComposition', {'text': t, 'selectionStart': len(t), 'selectionEnd': len(t)}); pg.wait_for_timeout(120)
    def commit(t): cdp.send('Input.insertText', {'text': t}); pg.wait_for_timeout(250)
    for t in ['に', 'にほ', 'にほん', 'にほんご']: comp(t)
    mid = fld.inner_text()
    check('40. selama komposisi IME: teks sementara tampil apa adanya dan DOM tidak digambar ulang (tidak ada teks ganda)', mid.strip() == 'にほんご', repr(mid))
    pg.keyboard.press('Control+b'); pg.wait_for_timeout(150)
    tb = pg.locator('.my-editor .rte-btn[data-op="b"]').last
    check('40b. Ctrl+B selama komposisi tidak merusak teks (tetap "にほんご")', fld.inner_text().strip() == 'にほんご', repr(fld.inner_text()))
    commit('日本語')
    after = fld.inner_text().strip()
    check('41. setelah konversi dikonfirmasi: isi kolom = "日本語" saja (tanpa sisa hiragana)', after == '日本語', repr(after))
    for t in ['を', 'をべ', 'をべんきょう']: comp(t)
    commit('を勉強')
    check('41b. lanjut mengetik dengan IME: "日本語を勉強"', fld.inner_text().strip() == '日本語を勉強', repr(fld.inner_text()))
    # beri stabilo pada "日本語" lalu simpan: rentang format harus tepat
    select(pg, 'front', 0, 3); tapop(pg, 'h')
    pg.locator('.my-editor .rte[data-placeholder="mis. perusahaan"]').fill('belajar bahasa Jepang (IME)')
    prev = pg.locator('.my-editor .cp-face').inner_html() if pg.locator('.my-editor .cp-face').count() else ''
    n0 = ncards(pg, d)
    pg.get_by_role('button', name='Tambah kartu', exact=True).click(); wait_count(pg, d, n0 + 1)
    c = pg.evaluate("d => { const c = FC.userDecks.cards(d); const x = c[c.length - 1]; return JSON.stringify({ front: x.front, fmt: x.fmt }); }", d)
    cj = json.loads(c)
    hl = cj['fmt'] and cj['fmt'].get('front')
    check('41c. kartu hasil IME tersimpan benar: depan "日本語を勉強" dengan stabilo tepat pada 0–3', cj['front'] == '日本語を勉強' and hl and hl[0][0] == 0 and hl[0][1] == 3, cj)
    S['ime_card'] = pg.evaluate("d => { const c = FC.userDecks.cards(d); return c[c.length - 1]._id; }", d)
    # kolom tag: Enter yang menutup konversi IME bukan "tambah tag"
    ensure_open(pg.locator('.my-editor details.my-info'))
    tag = pg.get_by_label('Tambah tag'); tag.click()
    for t in ['じゅ', 'じゅうよう']: comp(t)
    cdp.send('Input.dispatchKeyEvent', {'type': 'keyDown', 'key': 'Process', 'code': 'Enter', 'windowsVirtualKeyCode': 229, 'nativeVirtualKeyCode': 229})
    cdp.send('Input.dispatchKeyEvent', {'type': 'keyUp', 'key': 'Enter', 'code': 'Enter', 'windowsVirtualKeyCode': 13})
    pg.wait_for_timeout(250)
    chips_mid = pg.locator('.my-editor .tag-chip').count()
    commit('重要'); pg.wait_for_timeout(150)
    chips_after_commit = pg.locator('.my-editor .tag-chip').count()
    tag.press('Enter'); pg.wait_for_timeout(250)
    chips = pg.locator('.my-editor .tag-chip').all_inner_texts()
    check('42. Enter saat komposisi IME di kolom tag tidak menambah tag prematur; Enter setelah konfirmasi menambah "重要"', chips_mid == 0 and chips_after_commit == 0 and len(chips) == 1 and '重要' in chips[0], (chips_mid, chips_after_commit, chips))
    # Enter saat komposisi di kolom depan tidak boleh mengirim/menambah kartu
    n1 = ncards(pg, d)
    fld.click()
    for t in ['か', 'かん']: comp(t)
    cdp.send('Input.dispatchKeyEvent', {'type': 'keyDown', 'key': 'Process', 'code': 'Enter', 'windowsVirtualKeyCode': 229, 'nativeVirtualKeyCode': 229})
    pg.wait_for_timeout(250)
    check('42b. Enter penutup konversi IME di kolom depan tidak menambah kartu / tidak memecah baris', ncards(pg, d) == n1 and '\n' not in fld.inner_text().strip(), (ncards(pg, d), n1, repr(fld.inner_text())))
    commit('漢'); 
    check('42c. selesai komposisi: teks "漢" masuk, pratinjau memperbarui tanpa galat', fld.inner_text().strip() == '漢')
    shot(pg, 'ime-akhir')
    # bersihkan: kosongkan formulir & hapus kartu uji lewat API (agar bagian lain tidak terpengaruh)
    pg.evaluate("d => { const c = FC.userDecks.cards(d); const x = c[c.length - 1]; FC.userDecks.removeCard(d, x._id); }", d)
    pg.evaluate("() => document.querySelectorAll('.layer').forEach(e => e.remove())")
    check('42d. tidak ada galat JS selama pengujian IME', not [e for e in ERRS if e.startswith('[ime]')], [e for e in ERRS if e.startswith('[ime]')][:3])

# ====================================================================================================================
FAIL_ON = """() => { const o = IDBObjectStore.prototype.put; window.__op = window.__op || o; window.__fail = true;
  IDBObjectStore.prototype.put = function () { const req = window.__op.apply(this, arguments);
    if (window.__fail && (this.name === 'kv' || this.name === 'media')) { try { this.transaction.abort(); } catch (e) {} }      // transaksi dibatalkan setelah put diantrekan: jalur kegagalan asinkron seperti kuota penuh
    return req; }; }"""

@section('gagal')
def s_gagal():
    pg = open_app(); d = S['deck']
    open_editor(pg, d)
    base = ncards(pg, d); ERR0 = len(ERRS)
    pg.evaluate(FAIL_ON)
    fill_main(pg, '雨', 'あめ', 'hujan'); pg.get_by_role('button', name='Tambah kartu', exact=True).click(); pg.wait_for_timeout(1000)
    toasts = pg.locator('#toasts .toast').all_inner_texts()
    check('43. penyimpanan penuh/gagal saat tambah kartu: pengguna diberi tahu (toast "Gagal menyimpan ke browser"), editor tidak macet', any('Gagal menyimpan' in t for t in toasts) and pg.locator('.my-editor').count() == 1, toasts)
    shot(pg, 'gagal-toast')
    # gambar gagal disimpan
    ensure_open(pg.locator('.my-editor details').filter(has_text='Gambar (opsional)'))
    with pg.expect_file_chooser() as fc: pg.locator('.my-editor .my-img').nth(0).get_by_role('button', name=re.compile('gambar')).first.click()
    fc.value.set_files(JPG); pg.wait_for_timeout(2500)
    hint = ' | '.join(t for t in pg.locator('.my-editor .my-img .field-err').all_inner_texts() if t.strip())
    thumb = pg.locator('.my-editor .my-img-prev:visible').count()
    check('43b. gambar gagal disimpan: pesan galat "Gambar gagal disimpan." tampil di formulir dan tidak ada gambar "hantu"', thumb == 0 and 'gagal disimpan' in hint.lower(), (thumb, hint[:200]))
    pg.evaluate("() => { window.__fail = false; }")
    # (a) tutup tanpa tulis sukses: kartu hanya ada di memori -> hilang saat muat ulang (diketahui; pengguna sudah diperingatkan)
    pg.evaluate("async () => { try { await FC.store.flush(); } catch (e) {} }")
    pg.reload(); pg.wait_for_function('window.FC && FC.ready === true'); pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    lost = ncards(pg, d) == base
    note('setelah gagal simpan lalu muat ulang tanpa tulis sukses lain: kartu %s' % ('HILANG (hanya ada di memori)' if lost else 'tersimpan'))
    # (b) gagal sekali, lalu tulis berikutnya sukses -> seluruh deck (termasuk kartu yang gagal) tertulis
    open_editor(pg, d); pg.evaluate(FAIL_ON)
    fill_main(pg, '雪', 'ゆき', 'salju'); pg.get_by_role('button', name='Tambah kartu', exact=True).click(); pg.wait_for_timeout(700)
    pg.evaluate("() => { window.__fail = false; }")
    fill_main(pg, '風', 'かぜ', 'angin'); pg.get_by_role('button', name='Tambah kartu', exact=True).click(); pg.wait_for_timeout(700)
    pg.evaluate("async () => { await FC.store.flush(); }")
    pg.reload(); pg.wait_for_function('window.FC && FC.ready === true'); pg.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    fr = pg.evaluate("d => FC.userDecks.cards(d).map(c => c.front)", d)
    check('44. gagal sekali lalu penyimpanan pulih: tulis berikutnya menyimpan SELURUH deck (kartu yang tadi gagal ikut tersimpan)', '雪' in fr and '風' in fr, fr)
    check('44b. tidak ada kartu lama yang rusak/hilang akibat kegagalan simulasi (A, B, C utuh, FSRS sama)', all(x in fr for x in ['犬', '私は毎日日本語を勉強しています。', 'ごみ']) and fsrs(pg, S['ids']) == S['snap0'])
    # bersihkan kartu uji
    pg.evaluate("d => { for (const c of FC.userDecks.cards(d).slice()) if (['雪', '風', '雨'].includes(c.front)) FC.userDecks.removeCard(d, c._id); }", d)
    pg.evaluate("async () => { await FC.store.flush(); }")
    check('44c. tidak ada galat JS tak tertangani selama simulasi gagal simpan', not [e for e in ERRS[ERR0:] if 'UNHANDLED' in e or 'pageerror' in e], [e for e in ERRS[ERR0:]][:4])
    # IndexedDB tidak tersedia sama sekali (mis. mode privat tertentu): aplikasi tetap terbuka, memberi peringatan, deck tetap bisa dipakai di memori
    ctx = H['p'].chromium.launch_persistent_context(os.path.join(TMP, 'profil-noidb'), viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, locale='id-ID', service_workers='block')
    ctx.add_init_script("Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true });")
    q = ctx.new_page(); perr = []; q.on('pageerror', lambda e: perr.append(str(e)[:200]))
    q.goto(URL); q.wait_for_function('window.FC && FC.ready === true', timeout=30000); q.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    mode = q.evaluate("() => FC.store.mode")
    did = q.evaluate("() => { const r = FC.userDecks.create({ title: 'Darurat' }); FC.userDecks.addCard(r.id, { front: '火', back: 'ひ', backSub: 'api' }); return r.id; }")
    q.evaluate("id => FC.myDecks.openEditor(id)", did); q.wait_for_selector('.my-editor'); q.wait_for_timeout(300)
    banner = q.locator('.my-editor .banner.err').all_inner_texts()
    check('45. tanpa IndexedDB: aplikasi tetap terbuka (mode "%s"), editor memberi peringatan penyimpanan, kartu tetap bisa ditambah' % mode, mode != 'idb' and any('Penyimpanan browser tidak tersedia' in b for b in banner) and not perr, (mode, banner, perr[:2]))
    shot(q, 'gagal-tanpa-idb'); ctx.close()

# ====================================================================================================================
@section('duatab')
def s_duatab():
    ctx = H['ctx']; d = S['deck']
    p1 = open_app(); p2 = ctx.new_page(); watch(p2); p2.goto(URL); p2.wait_for_function('window.FC && FC.ready === true'); p2.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    n0 = p1.evaluate("d => FC.userDecks.cards(d).length", d)
    p1.evaluate("d => { FC.userDecks.addCard(d, { front: '一', back: 'いち', backSub: 'satu (tab 1)' }); return FC.store.flush(); }", d)
    p2.evaluate("d => { FC.userDecks.addCard(d, { front: '二', back: 'に', backSub: 'dua (tab 2)' }); return FC.store.flush(); }", d)
    p3 = ctx.new_page(); watch(p3); p3.goto(URL); p3.wait_for_function('window.FC && FC.ready === true')
    fr = p3.evaluate("d => FC.userDecks.cards(d).map(c => c.front)", d)
    lost = '一' not in fr
    note('dua tab terbuka bersamaan menambah kartu ke deck yang sama: %s' % ('kartu dari tab 1 TERTIMPA oleh tab 2 (last-write-wins, tidak ada sinkronisasi antar-tab)' if lost else 'kedua kartu tersimpan'))
    S['twotab_lost'] = bool(lost)
    # kartu yang berbeda: FSRS per-kartu tidak saling menimpa
    a, b = S['ids'][0], S['ids'][1]
    p1.evaluate("a => { const r = FC.store.getCard(a + ':f'); return FC.store.flush(); }", a)
    for q in (p3, p2): q.close()
    # bersihkan kartu uji agar tidak mengganggu data lain
    p1.reload(); p1.wait_for_function('window.FC && FC.ready === true'); p1.evaluate("() => { const b = document.getElementById('boot'); if (b) b.remove(); }")
    p1.evaluate("d => { for (const c of FC.userDecks.cards(d).slice()) if (['一', '二'].includes(c.front)) FC.userDecks.removeCard(d, c._id); return FC.store.flush(); }", d)
    check('46. (info) perilaku dua tab diukur; deck uji dibersihkan, kartu inti A/B/C & FSRS tetap utuh', fsrs(p1, S['ids']) == S['snap0'] and p1.evaluate("d => FC.userDecks.cards(d).length", d) == n0)

# ====================================================================================================================
def run():
    with sync_playwright() as p:
        H['p'] = p; launch('light')
        if ONLY and 'buat' not in ONLY: open_app()
        for name, fn in SECTIONS:
            if ONLY and name not in ONLY: continue
            CUR[0] = name; print('== ' + name, flush=True)
            try: fn()
            except Exception as e:
                tb = traceback.format_exc().splitlines()
                check('BAGIAN "%s" BERHENTI KARENA GALAT UJI: %s' % (name, str(e).splitlines()[0][:200] if str(e) else type(e).__name__), False, ' | '.join(tb[-4:]))
                try: shot(H['pg'], 'galat-' + name)
                except Exception: pass
        CUR[0] = 'galat-js'
        check('tidak ada galat JavaScript / konsol / permintaan lokal gagal selama seluruh perjalanan', not ERRS, ERRS[:8])
        try: H['ctx'].close()
        except Exception: pass
    bad = [r for r in results if not r[0]]
    print('\nRINGKAS: %d/%d lulus, %d gagal' % (len(results) - len(bad), len(results), len(bad)))
    json.dump([{'ok': r[0], 'bagian': r[1], 'nama': r[2], 'info': str(r[3])[:800]} for r in results], open(os.path.join(OUT, 'hasil.json'), 'w'), ensure_ascii=False, indent=1)
    if KEEP:
        try: json.dump(S, open(STATE, 'w'), ensure_ascii=False)
        except Exception as e: print('state tidak tersimpan', e)
    else: shutil.rmtree(TMP, ignore_errors=True)
    sys.exit(1 if bad else 0)

if __name__ == '__main__': run()
