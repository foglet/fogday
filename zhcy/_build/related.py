"""Related terms across the site (/zhcy chengyu, the 36 Stratagems, Tone Pairs), shown on a card as (A, B, …).

The source is the `cf` list on Tone Pairs deck entries (zhcy/tone/_build/*.json, e.g. fifty.json): a list of related
terms, each a chengyu, a stratagem or a Tone Pairs card. Relations go both ways: when A lists B, B's card shows A too,
wherever B lives. Both builds (zhcy/_build/build.py and zhcy/tone/_build/build.py) use graph() so the pages agree.
Terms are keyed by their simplified characters.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TONE = ROOT / "zhcy" / "tone" / "_build"


def graph():
    """term -> related terms, own list first (in its order), then the terms that list it (deck order)."""
    rel = {}
    add = lambda a, b: a != b and b not in rel.setdefault(a, []) and rel[a].append(b)
    lists = []
    for p in sorted(TONE.glob("*.json")):
        try:
            d = json.loads(p.read_text(encoding="utf-8"))
        except ValueError:
            continue
        if isinstance(d, list):
            for w in d:
                if isinstance(w, dict) and isinstance(w.get("cf"), list):
                    lists.append((w["w"], [c for c in w["cf"] if isinstance(c, str)]))
    for a, cf in lists:      # own lists first
        for b in cf:
            add(a, b)
    for a, cf in lists:      # then the links back
        for b in cf:
            add(b, a)
    return rel
