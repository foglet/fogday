#!/usr/bin/env python3
"""Cut ../fonts/bpmf-zihi-kai-tone.woff2 from Bpmf Zihi Kai Std (OFL, google/fonts ofl/bpmfzihikaistd).

Only the traditional forms of the Tone Pairs words (the font has no simplified forms). Keeps the ss01-ss05 sets,
which pick a character's other readings (see bpmf.json).

  pip install fonttools brotli opencc
  python3 zhcy/tone/_build/bpmf_font.py /path/to/BpmfZihiKaiStd-Regular.ttf   then build.py
"""
import json, sys
from pathlib import Path
import opencc
from fontTools.ttLib import TTFont
from fontTools import subset

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "fonts" / "bpmf-zihi-kai-tone.woff2"


def main():
    src = Path(sys.argv[1])
    s2t = opencc.OpenCC("s2tw")
    chars = set()
    for d in ("words.json", "snacks.json", "cities.json"):
        for w in json.loads((HERE / d).read_text(encoding="utf-8")):
            chars |= set(s2t.convert(w["w"]))
    ft = TTFont(src)
    cm = ft.getBestCmap()
    lack = sorted(c for c in chars if ord(c) not in cm)
    if lack:
        raise SystemExit("Zihi Kai lacks: " + "".join(lack))
    opt = subset.Options()
    opt.flavor = "woff2"; opt.layout_features = ["ss01", "ss02", "ss03", "ss04", "ss05"]
    opt.name_IDs = ["*"]; opt.notdef_outline = True; opt.drop_tables += ["vhea", "vmtx"]
    sb = subset.Subsetter(opt); sb.populate(unicodes=[ord(c) for c in chars]); sb.subset(ft)
    ft.flavor = "woff2"; ft.save(OUT)
    print(f"{len(chars)} characters, {len(ft.getGlyphOrder())} glyphs, {OUT.stat().st_size // 1024} KB -> {OUT.name}")


if __name__ == "__main__":
    main()
