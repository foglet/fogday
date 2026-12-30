"""Related terms across the site (/zhcy chengyu, the 36 Stratagems, Tone Pairs), shown in a row under a card's meaning.

Two sources, merged:
  1. Hand-picked: the `cf` list on Tone Pairs deck entries (zhcy/tone/_build/*.json, e.g. fifty.json).
  2. Automatic: zhcy/tone/_build/related_auto.json. Every Tone Pairs card without a hand-picked `cf` (a new word,
     phrase or saying, from any deck, list or upload) is scanned once against everything on the site and its
     matches are saved there. The file is never overwritten for a term already in it, so edits stick: change a
     term's list by hand, set it to [] for no links, or delete the term to have it scanned again on the next build.
Each term may start with ≈ (similar meaning) or ≠ (opposite); no mark = related. A hand-picked term may end with a
short note in brackets, shown after it on the card: "≈我决定了 (more decisive)". Notes belong to the card that lists
the term; the link back carries no note (it reads the other way). Relations go both ways: when A lists
B, B's card shows A too (same mark), wherever B lives. Both builds (zhcy/_build/build.py, zhcy/tone/_build/build.py)
call graph(), so the pages agree. Terms are keyed by their simplified characters.

The automatic scan, best first, up to 3 terms:
  - the chengyu dataset's synonyms (≈) and antonyms (≠), either direction (lists repeated word for word on several
    entries are skipped as copy errors);
  - one term containing the other (自然 / 顺其自然), at least two characters;
  - a shared two-character word (不由自主 / 独立自主 share 自主), if that word is rare on the site (in at most 6 terms).
"""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TONE = ROOT / "zhcy" / "tone" / "_build"
DATA = ROOT / "zhcy" / "_build" / "data"
AUTO = TONE / "related_auto.json"
HZ = re.compile(r"[^㐀-鿿]")
MAX, RARE = 3, 6


def _split(s):
    return [HZ.sub("", x) for x in re.split(r"[、，,；;\s]+", s or "") if HZ.sub("", x)]


def _decks():
    """(term, cf list or None) for every Tone Pairs card, in deck file order."""
    out = []
    for p in sorted(TONE.glob("*.json")):
        if p.name in ("related_auto.json", "font_gaps.json", "yoyo.json") or p.name.endswith("_ex.json"):   # _ex.json: sentences, not cards (a lotus word not yet recorded stopped every build, 2026-12-30)
            continue
        try:
            d = json.loads(p.read_text(encoding="utf-8"))
        except ValueError:
            continue
        if isinstance(d, list):
            for w in d:
                if isinstance(w, dict) and isinstance(w.get("w"), str):
                    cf = w.get("cf")
                    out.append((w["w"], [c for c in cf if isinstance(c, str) and c] if isinstance(cf, list) else None))
    return out


def _scan(cards):
    """Fill related_auto.json for cards with no hand-picked cf that aren't in it yet. Returns the file's contents."""
    auto = json.loads(AUTO.read_text(encoding="utf-8")) if AUTO.exists() else {}
    hand = {w for w, cf in cards if cf is not None}   # a word in two decks counts as hand-picked if either entry is
    todo = list(dict.fromkeys(w for w, cf in cards if w not in hand and w not in auto))
    if not todo:
        return auto
    cy = json.loads((DATA / "chengyu.json").read_text(encoding="utf-8"))
    s36 = [x[0] for x in json.loads((DATA / "stratagems.json").read_text(encoding="utf-8"))["items"]]
    terms = list(dict.fromkeys([HZ.sub("", r["e"]) for r in cy] + s36 + [w for w, _ in cards]))
    # The dataset has some lists copied onto the wrong entry (不亦乐乎's antonyms are 不遗余力's): a synonym or
    # antonym list found word for word on two or more entries is not trusted.
    seen = {}
    for r in cy:
        for f in ("syn", "ant"):
            if r.get(f):
                seen[r[f]] = seen.get(r[f], 0) + 1
    syn, ant = {}, {}
    for r in cy:
        e = HZ.sub("", r["e"])
        for f, rel in (("syn", syn), ("ant", ant)):
            if r.get(f) and seen[r[f]] == 1:
                for x in _split(r[f]):
                    rel.setdefault(e, set()).add(x); rel.setdefault(x, set()).add(e)
    bi = lambda t: {t[i:i + 2] for i in range(len(t) - 1)}
    freq = {}
    for t in terms:
        for b in bi(t):
            freq[b] = freq.get(b, 0) + 1
    for w in todo:
        found = []   # (score, order, term, mark)
        for k, t in enumerate(terms):
            if t == w or len(t) < 2:
                continue
            if t in syn.get(w, ()):
                found.append((4, k, t, "≈")); continue
            if t in ant.get(w, ()):
                found.append((4, k, t, "≠")); continue
            if len(w) >= 2 and (w in t or t in w):
                found.append((3, k, t, "")); continue
            if any(freq.get(b, 0) <= RARE for b in bi(w) & bi(t)):
                found.append((2, k, t, ""))
        found.sort(key=lambda x: (-x[0], x[1]))
        auto[w] = [m + t for _, _, t, m in found[:MAX]]
    AUTO.write_text(json.dumps(dict(sorted(auto.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"related: scanned {len(todo)} new card(s) -> {AUTO.relative_to(ROOT)}")
    return auto


def _term(c):
    """"≈我决定了 (more decisive)" -> ("我决定了", "≈", "more decisive")."""
    m = c[0] if c[0] in "≈≠" else ""
    t = c[len(m):].strip()
    note = ""
    if t.endswith(")") and " (" in t:
        t, note = t.split(" (", 1)
        note = note[:-1].strip()
    return t.strip(), m, note


def notes():
    """(card, related term) -> the note written on the card's own cf list."""
    out = {}
    for w, cf in _decks():
        for c in cf or []:
            t, _, n = _term(c)
            if n:
                out.setdefault((w, t), n)
    return out


def graph():
    """term -> [(related term, kind)], kind "≈", "≠" or ""; own list first (in its order), then the terms that list it."""
    cards = _decks()
    auto = _scan(cards)
    rel = {}

    def add(a, b, k):
        if a != b and b not in [x for x, _ in rel.setdefault(a, [])]:
            rel[a].append((b, k))

    hand = {}
    for w, cf in cards:
        if cf is not None:
            hand.setdefault(w, cf)
    lists, seen = [], set()
    for w, cf in cards:
        if w in seen:
            continue
        seen.add(w)
        src = hand[w] if w in hand else auto.get(w, [])
        lists.append((w, [_term(c)[:2] for c in src if c]))
    for a, cf in lists:      # own lists first
        for b, k in cf:
            add(a, b, k)
    for a, cf in lists:      # then the links back, same kind
        for b, k in cf:
            add(b, a, k)
    return rel
