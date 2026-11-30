#!/usr/bin/env python3
"""Cut the Fusion Pixel 12px subsets for /zhcy and /zhcy/tone (the 像素 font).

Source: TakWolf/fusion-pixel-font release 2026.09.25, fusion-pixel-font-12px-proportional-otf (OFL 1.1).
  zh_hans build -> ../fonts/fusion-pixel-sc-zhcy.woff2   (simplified glyph shapes)
  zh_hant build -> ../fonts/fusion-pixel-tc-zhcy.woff2   (traditional glyph shapes)
Characters: every chengyu and stratagem (simplified and traditional), the Tone Pairs decks, and any CJK in the
two templates, plus whatever the Maoken subsets already hold, so the pixel font covers what the other fonts cover.

Run from the repo root after unzipping the release anywhere:
  pip install fonttools brotli opencc
  python3 zhcy/_build/pixel_font.py /path/to/unzipped/release
"""
import json, re, sys
from pathlib import Path
import opencc
from fontTools.ttLib import TTFont
from fontTools import subset

HERE = Path(__file__).resolve().parent
SRC = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
FONTS = HERE.parent / "fonts"
TONE = HERE.parent / "tone" / "_build"
CJK = re.compile(r"[㐀-鿿豈-﫿　-〿＀-￯]")


def cmap(f):
    return {chr(c) for c in TTFont(f).getBestCmap()}


def chars():
    conv = [opencc.OpenCC(c) for c in ("s2t", "s2tw", "t2s", "tw2s")]
    texts = []
    for r in json.loads((HERE / "data" / "chengyu.json").read_text(encoding="utf-8")):
        texts.append(r["e"])
    for it in json.loads((HERE / "data" / "stratagems.json").read_text(encoding="utf-8"))["items"]:
        texts.append(it[0])
    for d in ("words.json", "snacks.json", "cities.json", "yoyo.json"):
        p = TONE / d
        if p.exists():
            texts += [w["w"] for w in json.loads(p.read_text(encoding="utf-8")) if isinstance(w, dict) and "w" in w]
    texts += [(HERE / "template.html").read_text(encoding="utf-8"), (TONE / "template.html").read_text(encoding="utf-8")]
    out = set()
    for t in texts:
        for v in [t] + [c.convert(t) for c in conv]:
            out |= set(CJK.findall(v))
    out |= cmap(FONTS / "maoken-sans-zhcy.woff2") | cmap(FONTS / "maoken-sans-tc-zhcy.woff2")
    return out


def cut(src, dst, want):
    ft = TTFont(src)
    has = cmap(src)
    use = sorted(c for c in want if c in has)
    opt = subset.Options(); opt.flavor = "woff2"; opt.layout_features = ["*"]; opt.name_IDs = ["*"]; opt.notdef_outline = True
    sb = subset.Subsetter(opt); sb.populate(unicodes=[ord(c) for c in use]); sb.subset(ft)
    ft.flavor = "woff2"; ft.save(dst)
    lack = sorted(c for c in want if c not in has and "㐀" <= c <= "鿿")
    print(f"{dst.name}: {len(use)} glyphs, {dst.stat().st_size // 1024} KB; lacks {len(lack)}: {''.join(lack)}")


def main():
    want = chars()
    cut(SRC / "fusion-pixel-12px-proportional-zh_hans.otf", FONTS / "fusion-pixel-sc-zhcy.woff2", want)
    cut(SRC / "fusion-pixel-12px-proportional-zh_hant.otf", FONTS / "fusion-pixel-tc-zhcy.woff2", want)
    (FONTS / "fusion-pixel-OFL.txt").write_text((SRC / "OFL.txt").read_text(encoding="utf-8"), encoding="utf-8")


if __name__ == "__main__":
    main()
