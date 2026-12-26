"""Fonts for pixelflakes' Russian and Chinese. Run again after changing any Chinese text in ../index.html.

  python3 fonts.py PixelifySans[wght].ttf SC_DIR TC_DIR

Pixelify Sans: github.com/google/fonts, ofl/pixelifysans. It has no Cyrillic O or Pe, its Ka wears a stray accent,
and its Z reads as a backwards S. "Snow Fix" mends all four: O and Ka are its Latin twins, Pe is built from Ge, Z is drawn on the same grid.
SC_DIR, TC_DIR: the files/ folders of npm @fontsource/fusion-pixel-12px-proportional-sc and -tc. Both fonts are OFL.
"""
import sys, re, glob, pathlib
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools import subset
here = pathlib.Path(__file__).parent; out = here.parent/'fonts'
px, sc, tc = sys.argv[1:4]
def cut(f, chars, name):
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = []; o.name_IDs = [0, 13, 14]; o.hinting = False
    s = subset.Subsetter(o); s.populate(text=chars); s.subset(f)
    missing = [c for c in chars if ord(c) not in f.getBestCmap()]
    assert not missing, missing
    f.flavor = 'woff2'; f.save(out/name); print(name, (out/name).stat().st_size)
for w in (400, 600):
    f = instantiateVariableFont(TTFont(px), {'wght': w}); cm = f.getBestCmap(); gs = f.getGlyphSet()
    r = DecomposingRecordingPen(gs); gs[cm[0x413]].draw(r); p = [a[0] for _, a in r.value if a]
    x0, x1 = min(a[0] for a in p), sorted({a[0] for a in p})[1]; bot, top = min(a[1] for a in p), max(a[1] for a in p); bar = sorted({a[1] for a in p})[1]
    wide = gs['O'].width; right = wide - (gs['O'].width - max(q[0] for q in f['glyf']['O'].getCoordinates(f['glyf'])[0])); stem = x1 - x0
    pen = TTGlyphPen(None); pts = [(x0,bot),(x0,top),(right,top),(right,bot),(right-stem,bot),(right-stem,bar),(x1,bar),(x1,bot)]
    pen.moveTo(tuple(map(round, pts[0]))); [pen.lineTo(tuple(map(round, q))) for q in pts[1:]]; pen.closePath()
    f['glyf']['H'] = pen.glyph(); f['hmtx']['H'] = (wide, round(x0))   # Pe takes the slot of H, which this file does not need
    sx, sy, sh = (right-x0-stem)/4, (top-bot-(top-bar))/6, top-bar   # five by seven pixels, each a stem wide
    pen = TTGlyphPen(None)
    for a, b, y in [(0,4,6),(4,4,5),(3,3,4),(2,2,3),(1,1,2),(0,0,1),(0,4,0)]:
        l, m, u, v = (round(q) for q in (x0+a*sx, x0+b*sx+stem, bot+y*sy, bot+y*sy+sh))
        pen.moveTo((l,u)); pen.lineTo((l,v)); pen.lineTo((m,v)); pen.lineTo((m,u)); pen.closePath()
    f['glyf']['Z'] = pen.glyph(); f['hmtx']['Z'] = (wide, round(x0))
    for t in f['cmap'].tables:
        if t.isUnicode(): t.cmap[0x41A] = 'K'; t.cmap[0x41E] = 'O'; t.cmap[0x41F] = 'H'
    cut(f, 'Z\u041a\u041e\u041f', f'snow-fix-{w}.woff2')
# The heart: seven by seven pixels on the same grid as the type, in color (COLR), so the text box and the GIF both draw it red
from fontTools.fontBuilder import FontBuilder
from fontTools.colorLib.builder import buildCOLR, buildCPAL
def poly(pts, u=91, x=45, y=-6):
    pen = TTGlyphPen(None); q = [(x+a*u, y+b*u) for a, b in pts]; pen.moveTo(q[0]); [pen.lineTo(c) for c in q[1:]]; pen.closePath(); return pen.glyph()
body = [(1,7),(3,7),(3,6),(4,6),(4,7),(6,7),(6,6),(7,6),(7,3),(6,3),(6,2),(5,2),(5,1),(4,1),(4,0),(3,0),(3,1),(2,1),(2,2),(1,2),(1,3),(0,3),(0,6),(1,6)]
fb = FontBuilder(1000, isTTF=True); names = ['.notdef', 'heart', 'body', 'shine']; fb.setupGlyphOrder(names); fb.setupCharacterMap({0x2764: 'heart'})
fb.setupGlyf({'.notdef': TTGlyphPen(None).glyph(), 'heart': poly(body), 'body': poly(body), 'shine': poly([(1,5),(1,6),(2,6),(2,5)])})
fb.setupHorizontalMetrics({n: (727, 45) for n in names}); fb.setupHorizontalHeader(ascent=950, descent=-250); fb.setupOS2(sTypoAscender=950, sTypoDescender=-250, usWinAscent=950, usWinDescent=250)
fb.setupNameTable({'familyName': 'Snow Heart', 'styleName': 'Regular'}); fb.setupPost()
fb.font['COLR'] = buildCOLR({'heart': [('body', 0), ('shine', 1)]}, version=0); fb.font['CPAL'] = buildCPAL([[(1, .18, .24, 1), (1, .8, .82, 1)]])
fb.font.flavor = 'woff2'; fb.save(out/'snow-heart.woff2'); print('snow-heart.woff2', (out/'snow-heart.woff2').stat().st_size)
html = (here.parent/'index.html').read_text()
for tag, d in (('zh-Hans', sc), ('zh-Hant', tc)):
    row = re.search(r"html:'%s'.*?\n\}" % tag, html, re.S).group(0)
    chars = ''.join(sorted({c for c in row if re.match(r'[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]', c)}))
    for p in sorted(glob.glob(d+'/*-400-normal.woff2')):
        f = TTFont(p)
        if all(ord(c) in f.getBestCmap() for c in chars): cut(f, chars, f'snow-{tag.lower()}.woff2'); break
    else: sys.exit('no single file has '+chars)
