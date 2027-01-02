#!/usr/bin/env python3
"""Re-cut the self-hosted /zhcy font subsets (zhcy/fonts/*-zhcy.woff2) so they hold every character on the site.

Why: each subset holds only the characters the site had when it was cut. A new deck (e.g. Tone Pairs' 50) brings new
characters; a missing glyph falls back to the phone's system font, so one word shows in two fonts.

Characters wanted: every chengyu and stratagem, every Tone Pairs deck (all zhcy/tone/_build/*.json with "w"), the
CJK in both templates (simplified and traditional forms of all of these), plus whatever each subset already holds,
so a re-cut never loses a glyph. Each new file keeps the old file's name table (the Maoken subsets are renamed
MaokenZhcy: its license reserves its own name).

Run from the repo root:  python3 zhcy/_build/cut_fonts.py /path/to/sources
  sources: a folder searched recursively for the full fonts (any of .ttf .otf .ttc, unzipped):
    MaokenAssortedSans (SC) and MaokenAssortedSans TC, GenSenRounded2 TW L, LXGW WenKai Regular,
    Noto Sans CJK Black (NotoSansCJK-Black.ttc: its SC and TC faces), Fusion Pixel 12px proportional zh_hans and zh_hant.
  A font not found is left as it is and reported. Writes zhcy/fonts/cut_fonts_report.txt.
Normally run by .github/workflows/fonts.yml, which downloads the sources. Then rebuild both pages.
"""
import json, re, sys, time
from pathlib import Path
import opencc
import unicodedata
from fontTools.ttLib import TTFont, TTCollection
from fontTools import subset

ROOT = Path(__file__).resolve().parents[2]
FONTS = ROOT / "zhcy" / "fonts"
CJK = re.compile(r"[㐀-鿿豈-﫿]")
# Range ends like 鿿 (U+9FFF) and U+FAFF also turn up literally in page code (regexes such as HANC in the Tone Pairs
# template); an unassigned code point is in no font and is never shown, so it is not a wanted character (2026-12-10).
def _assigned(c):
    return unicodedata.category(c) != "Cn"
REPORT = []

# subset file -> how to recognise its source: (family name pattern, name pattern to avoid)
TARGETS = {
    "maoken-sans-zhcy.woff2": (r"maoken\s*assorted\s*sans|猫啃什锦黑", r"\bTC\b|-TC|繁"),
    "maoken-sans-tc-zhcy.woff2": (r"maoken\s*assorted\s*sans.*(\bTC\b|-TC)|猫啃什锦黑.*繁", None),
    "gensen-rounded-l-zhcy.woff2": (r"gensen\s*rounded\s*2\s*tw\s*l\b|gensenrounded2tw-l\b", None),
    "lxgw-wenkai-zhcy.woff2": (r"^lxgw\s*wenkai(\s*regular)?$|^lxgwwenkai-regular$", None),
    "noto-sans-black-sc-zhcy.woff2": (r"^noto sans cjk sc black$", None),
    "noto-sans-black-tc-zhcy.woff2": (r"^noto sans cjk tc black$", None),
    "fusion-pixel-sc-zhcy.woff2": (r"fusion pixel 12px prop(ortional)? zh[-_]hans", None),
    "fusion-pixel-tc-zhcy.woff2": (r"fusion pixel 12px prop(ortional)? zh[-_]hant", None),
}


def cmap(ft):
    return {chr(c) for c in ft.getBestCmap()}


def wanted():
    conv = [opencc.OpenCC(c) for c in ("s2t", "s2tw", "t2s", "tw2s")]
    cy = json.loads((ROOT / "zhcy/_build/data/chengyu.json").read_text(encoding="utf-8"))
    texts = [r["e"] for r in cy]
    # 近义 / 反义 terms: shown in the related row on the chengyu card and on Tone Pairs cards (2026-12-05)
    texts += [r.get(f) or "" for r in cy for f in ("syn", "ant")]
    texts += [i[0] for i in json.loads((ROOT / "zhcy/_build/data/stratagems.json").read_text(encoding="utf-8"))["items"]]
    for p in sorted((ROOT / "zhcy/tone/_build").glob("*.json")):
        try:
            d = json.loads(p.read_text(encoding="utf-8"))
        except ValueError:
            continue
        if isinstance(d, list):
            texts += [w["w"] for w in d if isinstance(w, dict) and isinstance(w.get("w"), str)]
            # related words on 50-deck cards are shown too
            texts += [c for w in d if isinstance(w, dict) for c in (w.get("cf") or []) if isinstance(c, str)]
            # measure words (量词, "cl") shown under the meaning (2026-12-06)
            texts += [c[0] for w in d if isinstance(w, dict) for c in (w.get("cl") or []) if c]
        elif isinstance(d, dict) and p.name == "related_auto.json":   # related terms found automatically
            texts += [t for ts in d.values() for t in ts]
    texts += [(ROOT / "zhcy/_build/template.html").read_text(encoding="utf-8"),
              (ROOT / "zhcy/tone/_build/template.html").read_text(encoding="utf-8")]
    out = set()
    for t in texts:
        for v in [t] + [c.convert(t) for c in conv]:
            out |= set(CJK.findall(v))
    return {c for c in out if _assigned(c)}


def candidates(src):
    """Every font in the sources: (label, path, index in a .ttc or None, TTFont)."""
    out = []
    for p in sorted(src.rglob("*")):
        if p.suffix.lower() not in (".ttf", ".otf", ".ttc"):
            continue
        try:
            fonts = TTCollection(str(p)).fonts if p.suffix.lower() == ".ttc" else [TTFont(str(p), lazy=True)]
        except Exception as e:
            REPORT.append(f"unreadable {p.name}: {e}")
            continue
        for i, ft in enumerate(fonts):
            n = ft["name"]
            names = [str(n.getDebugName(k) or "") for k in (1, 4, 6, 16)] + [p.stem]
            out.append((" | ".join(names), p, i if p.suffix.lower() == ".ttc" else None))
    return out


def find(cands, pat, avoid):
    hits = []
    for label, p, i in cands:
        parts = label.split(" | ")
        if any(re.search(pat, x, re.I) for x in parts) and not (avoid and any(re.search(avoid, x, re.I) for x in parts)):
            hits.append((label, p, i))
    # prefer non-bold regular weights, then shorter names
    hits.sort(key=lambda h: (bool(re.search(r"bold|heavy|medium|semi|black", h[0], re.I)), len(h[0])))
    return hits[0] if hits else None


def cut(name, hit, want):
    dst = FONTS / name
    old = TTFont(str(dst)) if dst.exists() else None   # None: a font added to TARGETS, cut for the first time
    keep = cmap(old) if old else set()
    label, p, i = hit
    ft = TTCollection(str(p)).fonts[i] if i is not None else TTFont(str(p))
    has = cmap(ft)
    use = sorted((want | keep) & has)
    opt = subset.Options(); opt.flavor = "woff2"; opt.layout_features = [] if name.startswith("noto-") else ["*"]; opt.name_IDs = ["*"]; opt.notdef_outline = True
    sb = subset.Subsetter(opt); sb.populate(unicodes=[ord(c) for c in use]); sb.subset(ft)
    if old:
        ft["name"] = old["name"]   # keep the subset's own names (MaokenZhcy etc.)
    ft.flavor = "woff2"
    ft.save(str(dst))
    lost = sorted(keep - has)
    lack = sorted(c for c in (want - has) if CJK.match(c))
    REPORT.append(f"{name}: from {p.name}{'' if i is None else f'#{i}'} ({label.split(' | ')[0]}); "
                  f"{len(keep)} -> {len(use)} glyphs, {dst.stat().st_size // 1024} KB; "
                  f"source lacks {len(lack)} wanted: {''.join(lack[:80])}" + (f"; LOST {len(lost)}: {''.join(lost)}" if lost else ""))


def bump_versions():
    """Cache-bust the font urls in the /zhcy template (Tone Pairs copies its style from there)."""
    t = ROOT / "zhcy/_build/template.html"
    s = t.read_text(encoding="utf-8")
    v = time.strftime("%Y%m%d%H%M")
    s2 = re.sub(r"url\(fonts/([\w.-]+-zhcy\.woff2)(\?v=\d+)?\)", lambda m: f"url(fonts/{m.group(1)}?v={v})", s)
    if s2 != s:
        t.write_text(s2, encoding="utf-8")
        REPORT.append(f"font urls in zhcy/_build/template.html now ?v={v}")


def main():
    src = Path(sys.argv[1] if len(sys.argv) > 1 else "fontsrc")
    want = wanted()
    cands = candidates(src)
    REPORT.append(f"{len(want)} characters wanted; {len(cands)} source fonts found under {src}")
    done = 0
    for name, (pat, avoid) in TARGETS.items():
        hit = find(cands, pat, avoid)
        if not hit:
            missing = sorted(c for c in want - (cmap(TTFont(str(FONTS / name))) if (FONTS / name).exists() else set()))
            REPORT.append(f"{name}: NO SOURCE FOUND, left as it is (lacks {len(missing)}: {''.join(missing[:80])})")
            continue
        cut(name, hit, want); done += 1
    if done:
        bump_versions()
    REPORT.append("all source fonts seen:\n  " + "\n  ".join(c[0] + "  <- " + c[1].name for c in cands))
    (FONTS / "cut_fonts_report.txt").write_text("\n".join(REPORT) + "\n", encoding="utf-8")
    print("\n".join(REPORT))


def check():
    """--check: how many wanted characters are in none of the subsets (a character the last cut never saw).
    Prints new=N for the workflow (GITHUB_OUTPUT); 0 means nothing to re-cut. Characters a source font lacks are
    still in the other subsets, so they don't count here."""
    want = wanted()
    have = set()
    for name in TARGETS:
        p = FONTS / name
        if p.exists():
            have |= cmap(TTFont(str(p)))
    new = sorted(c for c in want - have if CJK.match(c))
    print(f"new={len(new)}")
    print(f"{len(new)} new character(s): {''.join(new[:200])}", file=sys.stderr)


if __name__ == "__main__":
    check() if sys.argv[1:] == ["--check"] else main()
