#!/usr/bin/env python3
"""Build the 欧体 font, zhcy/fonts/ouyang-stele-zhcy.woff2 (2027-01-02).

Every character comes from the first of these that has it:
1. data/ou_stele.json: Ouyang Xun's own characters, traced from the 九成宮醴泉銘 rubbing.
2. 九成宫欧楷 Regular (github.com/gradetwo/jiuchenggong): an Ouyang-style font made by reshaping AR PL UKai.
3. AR PL UKai CN (../fonts/ar-pl-ukai-cn-zhcy.woff2), for the few characters 2 lacks.
Only the site's characters are kept (cut_fonts.wanted). The result has its own name: 2 reserves its name.
Licenses: ../fonts/ouyang-stele-LICENSE.txt.

Run from the repo root: python3 zhcy/_build/ou_font.py /path/to/JiuchenggongOuyangKai_V8_Regular.ttf
"""
import json, re, sys
from pathlib import Path
from fontTools import subset
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.reverseContourPen import ReverseContourPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
import cut_fonts

HERE = Path(__file__).resolve().parent
FONTS = HERE.parent / "fonts"
OUT = FONTS / "ouyang-stele-zhcy.woff2"
NAME = "Zhcy Ou Stele"
GROW = 1.1     # 九成宫欧楷 is drawn small in its square; the other fonts on the site fill more of it
UKAI = 0.96    # AR PL UKai, scaled to sit beside it


def draw(path, pen):
    for op, args in re.findall(r"([MLCZ])([^MLCZ]*)", path):
        pts = [tuple(float(v) for v in p.split(",")) for p in args.split()]
        if op == "M": pen.moveTo(pts[0])
        elif op == "L": pen.lineTo(pts[0])
        elif op == "C": pen.curveTo(*pts)
        else: pen.closePath()


def main():
    ft = TTFont(sys.argv[1])
    want = cut_fonts.wanted()
    stele = json.loads((HERE / "data" / "ou_stele.json").read_text(encoding="utf-8"))["glyphs"]
    uk = TTFont(str(FONTS / "ar-pl-ukai-cn-zhcy.woff2"))
    jc, uc = ft.getBestCmap(), uk.getBestCmap()
    opt = subset.Options(); opt.layout_features = []; opt.notdef_outline = True; opt.hinting = False; opt.glyph_names = False
    opt.drop_tables += ["GSUB", "GPOS", "GDEF", "vhea", "vmtx", "VORG", "BASE"]
    sb = subset.Subsetter(opt); sb.populate(unicodes=[ord(c) for c in want if ord(c) in jc]); sb.subset(ft)
    em = ft["head"].unitsPerEm
    cm, gs, glyf, hmtx = ft.getBestCmap(), ft.getGlyphSet(), ft["glyf"], ft["hmtx"]
    top, bot = 0.88 * em, -0.12 * em
    cx, cy = em / 2, (top + bot) / 2
    new, count = {}, {"stele": 0, "jiuchenggong": 0, "ukai": 0}

    def scaled(glyphset, name, s, ux):   # s: scale to this em, about the centre of the square
        rec = DecomposingRecordingPen(glyphset); glyphset[name].draw(rec)
        pen = TTGlyphPen(None)
        rec.replay(TransformPen(pen, (s, 0, 0, s, cx - ux * s, cy - ux_y(ux) * s)))
        return pen.glyph()

    ux_y = lambda ux: ux * 2 * 0.38
    order = ft.getGlyphOrder()[:]
    for c in sorted(want):
        o = ord(c)
        if c in stele:
            tp = TTGlyphPen(None); k = em / 1000
            draw(stele[c][1], TransformPen(Cu2QuPen(tp, 0.8 * k, reverse_direction=False), (k, 0, 0, k, cx, cy)))
            g, src = tp.glyph(), "stele"
        elif o in cm:
            g, src = scaled(gs, cm[o], GROW, em / 2), "jiuchenggong"
        elif o in uc:
            ue = uk["head"].unitsPerEm
            g, src = scaled(uk.getGlyphSet(), uc[o], em / ue * UKAI, ue / 2), "ukai"
        else:
            continue
        new[o] = g; count[src] += 1
    for o, g in new.items():
        n = f"u{o:04X}"
        glyf[n] = g; hmtx[n] = (em, 0)
        if n not in order: order.append(n)
    ft.setGlyphOrder(order); glyf.glyphOrder = order
    for t in ft["cmap"].tables:
        if t.isUnicode():
            t.cmap = {o: f"u{o:04X}" for o in new}
    for n in new:
        g = glyf[f"u{n:04X}"]; g.recalcBounds(glyf)
        hmtx[f"u{n:04X}"] = (em, getattr(g, "xMin", 0))
    keep = subset.Options(); keep.layout_features = []; keep.notdef_outline = True; keep.glyph_names = False
    sb = subset.Subsetter(keep); sb.populate(unicodes=list(new)); sb.subset(ft)
    nt = ft["name"]; nt.names = []
    for i, v in {0: "See ouyang-stele-LICENSE.txt. 九成宮醴泉銘 rubbing: public domain. 九成宫欧楷: (c) 2026 Jiuchenggong Ouyang Kai Project Contributors. AR PL UKai: (c) Arphic Technology.",
                 1: NAME, 2: "Regular", 3: NAME + " 2027-01-02", 4: NAME, 5: "Version 1.000", 6: NAME.replace(" ", "")}.items():
        nt.setName(v, i, 3, 1, 0x409)
    ft["hhea"].ascent, ft["hhea"].descent, ft["hhea"].lineGap = round(top), round(bot), 0
    os2 = ft["OS/2"]; os2.sTypoAscender, os2.sTypoDescender, os2.sTypoLineGap = round(top), round(bot), 0
    os2.usWinAscent, os2.usWinDescent = round(top), round(-bot)
    ft.flavor = "woff2"; ft.save(str(OUT))
    lack = "".join(sorted(c for c in want if ord(c) not in new))
    line = f"{OUT.name}: {count}, {OUT.stat().st_size // 1024} KB; lacks {len(lack)}: {lack}"
    print(line)
    rp = FONTS / "cut_fonts_report.txt"
    if rp.exists():
        rows = [r for r in rp.read_text(encoding="utf-8").split("\n") if not r.startswith(OUT.name)]
        rp.write_text("\n".join(rows[:1] + [line] + rows[1:]), encoding="utf-8")


if __name__ == "__main__":
    main()
