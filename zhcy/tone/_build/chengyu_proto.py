#!/usr/bin/env python3
"""Data for the two-list Chengyu prototype (zhcy/tone/chengyu/): picks.json and library.json.

Picks 精选 = the 成语 deck (fifty.json, plus the chengyu other decks lend it), including those also in the dataset.
Library 成语库 = the 1,015-chengyu dataset, unchanged (Davey 2026, CC BY-NC 4.0). The two files are never merged: a pick
that is also in the dataset gets a copy of its dataset fields, so its card opens in full without loading the library.
Read from the built pages, so run after both builds:  python3 zhcy/tone/_build/chengyu_proto.py
"""
import json, re, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "zhcy" / "tone" / "chengyu"
Z = (ROOT / "zhcy/index.html").read_text(encoding="utf-8")
T = (ROOT / "zhcy/tone/index.html").read_text(encoding="utf-8")


def grab(s, key):
    return json.JSONDecoder().raw_decode(s[s.index(key) + len(key):])[0]


data, cyaudio, rel = grab(Z, "const D = "), grab(Z, "const AUDIOCY = "), grab(Z, "const REL = ")
sandhi, cex, oex = grab(Z, "const SANDHI = "), grab(Z, "const CEX = "), grab(T, "const OEX = ")
clips, fifty = grab(T, "const CLIPS_ALL = "), grab(T, "fifty: ")
plain = lambda s: re.sub(r"[^a-z]", "", "".join(c for c in unicodedata.normalize("NFD", s.lower().replace("ü", "v")) if not unicodedata.combining(c)))
path = lambda f: f if "/" in f else "zh/" + f


def terms(s, t):   # "甲、乙" -> [[甲, traditional], ...]
    a = [x.strip() for x in re.split("[、，,；;]", s) if x.strip()]
    b = [x.strip() for x in re.split("[、，,；;]", t or s) if x.strip()]
    return [[x, y, ""] for x, y in zip(a, b if len(b) == len(a) else a)]


def examples(w):   # sentences with their recordings: [simplified, traditional, pinyin, English, [clips]]
    w = re.sub(r"[^\u3400-\u9fff]", "", w)
    return [[*x[:4], [f if "/" in f else "ox/" + f for f in x[4]]] for x in (oex.get(w) or cex.get(w) or [])]


def library(r):
    t = r.get("t") or {}
    o = {"w": r["e"], "p": r["p"], "en": r["en"], "lib": 1, "a": [path(f) for f in cyaudio.get(r["e"]) or cyaudio.get(re.sub(r"[\s()]", "", r["e"])) or cyaudio.get(re.sub(r"\s*\(.*", "", r["e"]), [])]}
    if t.get("e"): o["ht"] = t["e"]
    for k in ("syn", "ant"):
        if r.get(k): o["x" + k] = terms(r[k], t.get(k))
    if r.get("s"): o["s"] = {"褒": "pos", "贬": "neg", "中": "neu"}[r["s"]]
    if sandhi.get(r["e"]): o["say"] = sandhi[r["e"]]
    if examples(r["e"]): o["ex"] = examples(r["e"])
    for k in ("zh", "o"):
        if r.get(k):
            o["x" + k] = [r[k], t[k]] if t.get(k) and t[k] != r[k] else [r[k]]
    if r["e"] == "五十步笑百步": o["tp"] = [2, 1, 1, 2]   # 五十·步·笑·百步: not three pairs
    if r.get("en2"): o["en2"] = r["en2"]
    if rel.get(r["e"]): o["rel"] = [[x[0], x[1], x[3]] for x in rel[r["e"]]]
    return o


lib = sorted((library(r) for r in data), key=lambda o: [plain(x) for x in o["p"].split()])
by = {o["w"]: o for o in lib}
want = list(fifty) + [json.JSONDecoder().raw_decode(T[T.index('{"w":"%s"' % w):])[0] for w in ("三十而立", "知足常乐", "留有余地")
                      if '{"w":"%s"' % w in T and w not in {x["w"] for x in fifty}]
picks = []
for x in want:
    o = dict(by.get(x["w"], {}))
    o.update({"w": x["w"], "p": " ".join(x["s"]), "en": x["en"]})
    for k in ("fr", "es", "de"):
        if x.get(k): o[k] = x[k]
    if x.get("ht") and x["ht"] != x["w"]: o["ht"] = x["ht"]
    o["a"] = list(dict.fromkeys([path(f) for f in clips.get(x["w"], [])] + o.get("a", [])))
    if x.get("sandhi"): o["say"] = x["sandhi"][1]
    if examples(x["w"]): o["ex"] = examples(x["w"])
    r = x.get("cf") or []
    if r and not o.get("rel"): o["rel"] = [[y[0], y[1], y[3]] for y in r]
    picks.append(o)
here = set(by) | {o["w"] for o in picks}
for o in {id(o): o for o in picks + lib}.values():   # a related term that has a card in either list gets a 1: it can be tapped
    for k in ("rel", "xsyn", "xant"):
        if o.get(k): o[k] = [x[:3] + [1] if x[0] in here else x[:3] for x in o[k]]
OUT.mkdir(exist_ok=True)
for n, d in (("picks", picks), ("library", lib)):
    (OUT / f"{n}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
print(len(picks), "picks,", sum(1 for o in picks if o.get("lib")), "of them also in the library of", len(lib))
print("no audio:", [o["w"] for o in picks + lib if not o["a"]][:10], "| no related:", sum(1 for o in picks if not o.get("rel")))
