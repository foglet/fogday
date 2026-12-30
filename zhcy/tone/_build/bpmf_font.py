#!/usr/bin/env python3
"""Cut ../fonts/bpmf-zihi-kai-tone.woff2 from Bpmf Zihi Kai Std (OFL, google/fonts ofl/bpmfzihikaistd).

Only the traditional forms of the Tone Pairs words (the font has no simplified forms). The font draws zhuyin beside
each character; this cut maps every character to its plain glyph (the font's ss10 set), because the page sets the zhuyin
itself from each word's own zhuyin (words.json "z"), as a small column at the right like Taiwanese signage.

  pip install fonttools brotli opencc
  python3 zhcy/tone/_build/bpmf_font.py /path/to/BpmfZihiKaiStd-Regular.ttf   then build.py
  (or the npm copy: npm i @fontsource/bpmf-zihi-kai-std@5.3.2, then pass
   node_modules/@fontsource/bpmf-zihi-kai-std/files/bpmf-zihi-kai-std-chinese-traditional-400-normal.woff2)
"""
import json, sys
from pathlib import Path
import opencc
from fontTools.ttLib import TTFont
from fontTools import subset

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "fonts" / "bpmf-zihi-kai-tone.woff2"


def main():
    """Two files: the decks' characters, and (bpmf-zihi-kai-lib.woff2) those only the Library's chengyu use; the page gives
    the second a unicode-range, so it loads only when a Library card needs it."""
    s2t = opencc.OpenCC("s2tw")
    chars = set()
    for d in ("words.json", "snacks.json", "seafood.json", "boba.json", "flip.json", "cities.json", "lotus.json", "colloquial.json", "glossary.json", "fifty.json", "health.json", "tea.json", "gaming.json", "films.json", "double.json", "opposites.json", "lion.json", "twister.json", "frames.json", "patterns.json", "s36.json"):
        for w in json.loads((HERE / d).read_text(encoding="utf-8")):
            chars |= set(s2t.convert(w["w"]))
    lib = set()
    for r in json.loads((HERE.parent.parent / "_build" / "data" / "chengyu.json").read_text(encoding="utf-8")):
        lib |= {c for c in s2t.convert(r["e"]) if "\u3400" <= c <= "\u9fff"}
    cut(chars, OUT, strict=False)   # 蟪 (2026-12-30) is not in the font: Kaiti stands in, and the build goes on
    cut(lib - chars, OUT.with_name("bpmf-zihi-kai-lib.woff2"), strict=False)


def cut(chars, out, strict=True):
    ft = TTFont(Path(sys.argv[1]))
    cm = ft.getBestCmap()
    lack = sorted(c for c in chars if ord(c) not in cm)
    if lack and strict:
        raise SystemExit("Zihi Kai lacks: " + "".join(lack))
    if lack:
        print("Characters Zihi Kai lacks (shown in Kaiti):", "".join(lack)); chars = chars - set(lack)
    g = ft["GSUB"].table
    plain = {}
    for fr in g.FeatureList.FeatureRecord:
        if fr.FeatureTag == "ss10":
            for i in fr.Feature.LookupListIndex:
                for st in g.LookupList.Lookup[i].SubTable:
                    plain.update(getattr(st, "mapping", None) or st.ExtSubTable.mapping)
    if not plain:   # the npm @fontsource/bpmf-zihi-kai-std woff2 has no ss10 feature, but keeps the plain glyphs as <name>.ss00
        names = set(ft.getGlyphOrder())
        plain = {g: g + ".ss00" for g in names if g + ".ss00" in names}
    if not plain:   # 6.0.0 (2026-12-25) dropped the plain glyphs: its cut would draw zhuyin under the page's own
        if len(sys.argv) > 2:
            raise SystemExit("this Zihi Kai file has no plain glyphs; use npm @fontsource/bpmf-zihi-kai-std@5.3.2")
        import subprocess, tempfile
        d = tempfile.mkdtemp()
        subprocess.run(["npm", "i", "-s", "--prefix", d, "@fontsource/bpmf-zihi-kai-std@5.3.2"], check=True)
        sys.argv[1:] = [d + "/node_modules/@fontsource/bpmf-zihi-kai-std/files/bpmf-zihi-kai-std-chinese-traditional-400-normal.woff2", "pinned"]
        return cut(chars, out, strict)
    for t in ft["cmap"].tables:
        if t.isUnicode() and hasattr(t, "cmap"):
            for u in [ord(c) for c in chars if ord(c) in t.cmap]:
                t.cmap[u] = plain.get(t.cmap[u], t.cmap[u])
    ft["cmap"].tables = [t for t in ft["cmap"].tables if t.format != 14]
    opt = subset.Options()
    opt.flavor = "woff2"; opt.layout_features = []
    opt.name_IDs = ["*"]; opt.notdef_outline = True; opt.drop_tables += ["vhea", "vmtx"]
    sb = subset.Subsetter(opt); sb.populate(unicodes=[ord(c) for c in chars]); sb.subset(ft)
    # The plain glyphs keep the 1.5em advance that held the zhuyin; trim them to 1em so the page's column sits close.
    upm = ft["head"].unitsPerEm
    for gn, (adv, lsb) in list(ft["hmtx"].metrics.items()):
        if adv > upm:
            ft["hmtx"].metrics[gn] = (upm, lsb)
    ft["hhea"].advanceWidthMax = upm
    ft.flavor = "woff2"; ft.save(out)
    print(f"{len(chars)} characters, {len(ft.getGlyphOrder())} glyphs, {out.stat().st_size // 1024} KB -> {out.name}")


if __name__ == "__main__":
    main()
