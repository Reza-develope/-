#!/usr/bin/env python3
"""Ubah ukuran piksel di CSS menjadi calc(N * var(--u)) agar "Ukuran aplikasi" (Pengaturan > Tampilan) menskalakan seluruh tampilan.
--u = 1px x skala (--k, lihat css/tokens.css). Aman dijalankan berulang: nilai yang sudah diubah tidak berubah lagi.
Jalankan setelah menambah CSS baru:   python3 tools/scale-css.py            (semua css/*.css)   atau   python3 tools/scale-css.py css/baru.css
Dilewati: komentar, kondisi @media/@supports/@container, garis tipis (<= 1.5px), dan huruf 16px pada kolom isian (cegah zoom otomatis iOS)."""
import re, sys, glob, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
files = sys.argv[1:] or sorted(glob.glob(os.path.join(ROOT, 'css', '*.css')))
PX = re.compile(r'(@(?:media|supports|container)[^{]*)|(?<![\w.])(-?(?:\d+\.\d+|\d+|\.\d+))px\b')
VW = re.compile(r'(?<![\w.])(\d*\.?\d+)(d?vw|d?vh)\b(?! \* var\(--k\))')
SPAN = re.compile(r'(?:font-size|--gutter|--tabbar-h|width|height)\s*:\s*clamp\([^;{}]*\)')
HFS = ['html{font-size:clamp(15px,calc(12px + 1vw),17.5px);', 'html{font-size:calc(clamp(15px,calc(12px + 1vw),17.5px) * var(--k));']
INPUT16 = re.compile(r'(?:input|select|textarea)[^{}]*\{[^{}]*font-size\s*:\s*16px[^{}]*\}')
def px(m):
    if m.group(1): return m.group(1)
    n = m.group(2)
    return m.group(0) if abs(float(n)) <= 1.5 else 'calc(%s * var(--u))' % n
def conv(t):
    keep = {}
    def hold(m): k = '\x00%d\x00' % len(keep); keep[k] = m.group(0); return k
    for i, h in enumerate(HFS): t = t.replace(h, '\x00H%d\x00' % i)
    t = INPUT16.sub(hold, t)
    t = PX.sub(px, t)
    t = SPAN.sub(lambda m: VW.sub(lambda v: 'calc(%s%s * var(--k))' % (v.group(1), v.group(2)), m.group(0)), t)
    for k, v in keep.items(): t = t.replace(k, v)
    return t.replace('\x00H0\x00', HFS[1]).replace('\x00H1\x00', HFS[1])
for f in files:
    s = open(f, encoding='utf-8').read()
    parts = re.split(r'(/\*.*?\*/)', s, flags=re.S)
    out = ''.join(p if i % 2 else conv(p) for i, p in enumerate(parts))
    if out != s: open(f, 'w', encoding='utf-8').write(out)
    print('%-22s %5d ukuran berskala' % (os.path.basename(f), out.count('var(--u))')))
