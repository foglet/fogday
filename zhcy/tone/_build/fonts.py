#!/usr/bin/env python3
"""Refresh the tone page's font data after words.json, snacks.json, seafood.json or cities.json gains characters.

1. font_gaps.json: the characters each web font lacks (a word with any of them shows whole in Kaiti).
2. ../fonts/lxgw-wenkai-tone.woff2: LXGW WenKai glyphs the /zhcy Kaiti subset lacks, plus the
   unicode-range of its @font-face in template.html.

Needs the npm packages (any folder): npm i lxgw-wenkai-webfont @fontsource/liu-jian-mao-cao@5.3.0 @fontsource/zhi-mang-xing@5.3.0
  @fontsource/ma-shan-zheng@5.3.1
and pip install fonttools brotli opencc.
Run from the repo root: python3 zhcy/tone/_build/fonts.py /path/to/node_modules [/path/to/LXGWWenKai-Regular.ttf]
  then build.py. The .ttf is only needed when the webfont pieces lack a character (the script says which).
"""
import glob, json, re, sys
from pathlib import Path
import opencc
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.merge import Merger

HERE = Path(__file__).resolve().parent
NM = Path(sys.argv[1] if len(sys.argv) > 1 else "node_modules")
ZHCY_FONTS = HERE.parent.parent / "fonts"
OUT = HERE.parent / "fonts" / "lxgw-wenkai-tone.woff2"
DECKS = ["words.json", "snacks.json", "seafood.json", "boba.json", "flip.json", "cities.json", "lotus.json", "colloquial.json", "glossary.json", "fifty.json", "health.json", "tea.json", "gaming.json", "films.json", "double.json", "opposites.json", "lion.json", "twister.json", "frames.json", "patterns.json", "s36.json"]


def page_chars():
    s2t, t2s = opencc.OpenCC("s2tw"), opencc.OpenCC("tw2s")
    out = set()
    for d in DECKS:
        for w in json.loads((HERE / d).read_text(encoding="utf-8")):
            # the word, and its related terms (shown in the card's font under the meaning)
            for t in [w["w"]] + [c.lstrip("≈≠") for c in (w.get("cf") or []) if isinstance(c, str)] + [c[0] for c in (w.get("cl") or []) if c] + [re.sub(r"\{[A-Za-z]+\}", "", (w.get("pat") or {}).get("f", ""))]:
                for v in (t, s2t.convert(t), t2s.convert(t)):
                    out |= set(v)
    for r in json.loads((HERE.parent.parent / "_build" / "data" / "chengyu.json").read_text(encoding="utf-8")):   # the Library's chengyu
        for v in (r["e"], s2t.convert(r["e"])):
            out |= {c for c in v if "\u3400" <= c <= "\u9fff"}
    auto = HERE / "related_auto.json"   # related terms found automatically
    if auto.exists():
        for ts in json.loads(auto.read_text(encoding="utf-8")).values():
            for t in ts:
                t = t.lstrip("≈≠")
                for v in (t, s2t.convert(t), t2s.convert(t)):
                    out |= set(v)
    return out


def cmap(files):
    s = set()
    for f in files:
        s |= {chr(c) for c in TTFont(f).getBestCmap()}
    return s


def main():
    chars = page_chars()
    cov = {
        "cao": cmap(glob.glob(str(NM / "@fontsource/liu-jian-mao-cao/files/*-400-normal.woff2"))),
        "xing": cmap(glob.glob(str(NM / "@fontsource/zhi-mang-xing/files/*-400-normal.woff2"))),
        "ou": cmap([ZHCY_FONTS / "ouyang-stele-zhcy.woff2"]),
        "msz": cmap(glob.glob(str(NM / "@fontsource/ma-shan-zheng/files/*-400-normal.woff2"))),
        # GenSen and Maoken subsets (zhcy/fonts) are cut to include the tone characters, so these should stay empty.
        "yuan": cmap([ZHCY_FONTS / "gensen-rounded-l-zhcy.woff2"]),
        "mao": cmap([ZHCY_FONTS / "maoken-sans-zhcy.woff2", ZHCY_FONTS / "maoken-sans-tc-zhcy.woff2"]),
        "nb": cmap([ZHCY_FONTS / "noto-sans-black-sc-zhcy.woff2", ZHCY_FONTS / "noto-sans-black-tc-zhcy.woff2"]),
        "px": cmap([ZHCY_FONTS / "fusion-pixel-sc-zhcy.woff2", ZHCY_FONTS / "fusion-pixel-tc-zhcy.woff2"]),
    }
    if not all(cov[k] for k in ("cao", "xing", "msz")):
        raise SystemExit(f"font packages not found under {NM}")
    gp = HERE / "font_gaps.json"
    gaps = json.loads(gp.read_text(encoding="utf-8"))
    gaps.pop("kl", None)   # font removed 2027-01-02
    for k, c in cov.items():
        gaps[k] = "".join(sorted(x for x in chars if x not in c))
    gp.write_text(json.dumps(gaps, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    # Kaiti: glyphs the /zhcy subset lacks, cut from the LXGW WenKai webfont pieces and merged into one file.
    need = sorted(x for x in chars if x not in cmap([ZHCY_FONTS / "lxgw-wenkai-zhcy.woff2"]))
    parts, left = [], set(need)
    # The webfont pieces lack a few rare traditional characters (蟶 鱒); the full LXGWWenKai-Regular.ttf
    # (github.com/lxgw/LxgwWenKai releases), given as a second argument, fills those.
    for f in sorted(glob.glob(str(NM / "lxgw-wenkai-webfont/files/lxgwwenkai-regular-subset-*.woff2"))) + sys.argv[2:3]:
        has = sorted(left & cmap([f]))
        if not has:
            continue
        ft = TTFont(f)
        opt = subset.Options(); opt.flavor = None; opt.layout_features = []; opt.name_IDs = ["*"]; opt.notdef_outline = True
        sb = subset.Subsetter(opt); sb.populate(unicodes=[ord(c) for c in has]); sb.subset(ft)
        p = Path(f"/tmp/tone-part-{len(parts)}.ttf"); ft.save(p); parts.append(str(p))
        left -= set(has)
    if left:
        raise SystemExit("LXGW WenKai lacks: " + "".join(sorted(left)))
    if not need:   # the /zhcy WenKai subset (re-cut by cut_fonts.py) already has every page character
        print(f"{len(chars)} page characters; Kaiti fill not needed, {OUT.name} left as it is")
        for k in cov:
            print(f"  {k} lacks {len(gaps[k])}")
        return
    m = Merger().merge(parts) if len(parts) > 1 else TTFont(parts[0])
    m.flavor = "woff2"; m.save(OUT)
    got = cmap([OUT])
    assert set(need) <= got, "merged font is missing glyphs"

    tp = HERE / "template.html"
    t = tp.read_text(encoding="utf-8")
    rng = ",".join(f"U+{ord(c):04X}" for c in need)
    t, n = re.subn(r'(src:url\(fonts/lxgw-wenkai-tone\.woff2(?:\?v=\d+)?\)[^}]*unicode-range:)[^}]*}', lambda mm: mm.group(1) + rng + "}", t)
    if n != 1:
        raise SystemExit("cannot find the tone @font-face in template.html")
    tp.write_text(t, encoding="utf-8")
    print(f"{len(chars)} page characters; Kaiti fill {len(need)} glyphs, {OUT.stat().st_size // 1024} KB -> {OUT.name}")
    for k in cov:
        print(f"  {k} lacks {len(gaps[k])}")


if __name__ == "__main__":
    main()
