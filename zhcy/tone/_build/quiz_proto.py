#!/usr/bin/env python3
"""Words and clips for the blind tone quiz prototype (zhcy/tone/quiz/): writes quiz/quiz.json.

A quiz needs clips whose pitch matches their tone label, so every candidate is measured (Praat pitch, 10 points across
the word) and compared with the same word's typical contour (median of the closest four of six women's voices, whose
pitch tracks cleanly). A clip that strays more than its limit is left out, e.g. Xiaozhen's 东西, read dōngxī.
This is a measurement, not a listening test. Each word gets up to six clips, four women and two men, so four words can play in four voices,
plus the Taiwanese and dialect ones that keep its tones (see more()).

Run by hand after a build:  pip install praat-parselmouth numpy;  python3 zhcy/tone/_build/quiz_proto.py
`quiz_proto.py tw` redoes only the Taiwanese and dialect clips of the words already in quiz.json.
"""
import json, re, subprocess, sys, tempfile, unicodedata
from pathlib import Path
import numpy as np, parselmouth

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
T = (HERE.parent / "index.html").read_text(encoding="utf-8")
KEY = "const CLIPS_ALL = "
CLIPS = json.JSONDecoder().raw_decode(T[T.index(KEY) + len(KEY):])[0]
WOMEN = ["Xiaochen", "Xiaozhen", "Xiaoyan", "Xiaoyi", "Xiaomeng", "Xiaoxiao"]   # in order of preference
MEN = ["Yunhao", "Yunyang", "Yunfeng"]
TW = ["HsiaoChen-TW", "HsiaoYu-TW", "YunJhe-TW"]   # YunJhe is a man
# Dialect voices (REGIONAL in template.html): the page plays them only with 方 on Regional accents.
REGIONAL = ["Xiaoni", "Xiaobei", "Yunxiang", "Yunxiang-shandong", "Yundeng", "Yunxi-sichuan"]
MAN = {*MEN, "YunJhe-TW", *REGIONAL[2:]}
LIMIT_W, LIMIT_M = .42, .36
# Bonus cards, and words whose usual recordings do not show their tones clearly: 什么 (rises like a question),
# 喜欢 (second syllable as high as a first tone), 妈妈 (barely falls), 高兴 (its fourth tone does not fall).
SKIP = {"自摸", "我不在乎", "什么", "喜欢", "妈妈", "高兴"}
# The 20: the Yoyo chart, with 北京 (3-1), 朋友 (2-0) and 星期 (1-1) for 喜欢, 什么 and 今天 (whose
# two first tones fall away).
SWAP = {"喜欢": "北京", "什么": "朋友", "今天": "星期"}
MARK = {"\u0304": 1, "\u0301": 2, "\u030c": 3, "\u0300": 4}


def tone(s):
    return next((MARK[c] for c in unicodedata.normalize("NFD", s) if c in MARK), 0)


def voice(f):
    s = f[:-4]
    m = re.search(r"_\d{8}-\d{6}_(.+)$", s)
    if m: return m[1]
    p = s.split("/")[-1].split(".")
    return p[2] if len(p) > 2 else ""


def contour(f, man):   # 10 points, semitones; None if too little voicing to judge
    p = ROOT / "assets/echo" / (f if "/" in f else "zh/" + f)
    with tempfile.NamedTemporaryFile(suffix=".wav") as t:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(p), "-ac", "1", "-ar", "16000", t.name], check=True)
        hz = parselmouth.Sound(t.name).to_pitch_ac(0.01, 70 if man else 110, voicing_threshold=.5, octave_jump_cost=.9,
                                                   pitch_ceiling=350 if man else 520).selected_array["frequency"]
    hz = hz[hz > 0]
    return np.array([np.median(a) for a in np.array_split(12 * np.log2(hz / 100), 10)]) if len(hz) >= 12 else None


def far(a, b, w=2):   # distance between two contour shapes, allowing small timing differences
    a, b = ((x - x.mean()) / (x.std() + 1) for x in (a, b))
    n = len(a); D = np.full((n + 1, n + 1), 9e9); D[0, 0] = 0
    for i in range(n):
        for j in range(max(0, i - w), min(n, i + w + 1)):
            D[i + 1, j + 1] = abs(a[i] - b[j]) + min(D[i, j], D[i, j + 1], D[i + 1, j])
    return D[n, n] / n


# Every two-character word recorded on the site (Hokkien aside), first deck first.
DECKS = ["words", "snacks", "seafood", "boba", "flip", "cities", "lotus", "colloquial", "glossary", "health", "tea", "gaming", "films", "double", "opposites", "patterns", "frames"]
words, main = {}, set()
for d in DECKS:
    for w in json.loads((HERE / f"{d}.json").read_text(encoding="utf-8")):
        if isinstance(w, dict) and re.fullmatch(r"[\u3400-\u9fff]{2}", w["w"]) and w.get("p") and len(w["s"]) == 2 and w["w"] in CLIPS and "nan" not in (w.get("tags") or []) and w["w"] not in SKIP:
            if d == "words": main.add(w["w"])
            words.setdefault(w["w"], w)
twenty = [SWAP.get(w, w) for w in json.loads((HERE / "yoyo.json").read_text(encoding="utf-8"))]
pair = {k: tuple(map(tone, w["s"])) for k, w in words.items()}
heard = lambda t: (2, 3) if t == (3, 3) else t   # 3-3 is said 2-3


def measure(a):
    k, v, f = a
    return k, v, f, contour(f, v in MAN)


def typical(got):   # a word's usual contour; None with too few voices to say
    ladies = [v for v in WOMEN if v in got]
    if len(ladies) < 4: return None
    mid = lambda v: np.median([far(got[v][1], got[u][1]) for u in ladies if u != v])
    return np.median([got[v][1] - got[v][1].mean() for v in sorted(ladies, key=mid)[:4]], axis=0)


def shapes(ks):   # the typical contour of each tone pair
    return {t: np.median([usual[k] for k in ks if pair[k] == t], axis=0) for t in {pair[k] for k in ks}}


def clear(k):   # does the word sound like its own tone pair? At most one other pair may fit better.
    d = {t: far(usual[k], m) for t, m in M.items()}
    own = min(x for t, x in d.items() if heard(t) == heard(pair[k]))
    return own <= .3 and sum(x < own for t, x in d.items() if heard(t) != heard(pair[k])) <= 1


def measured(ks, voices):   # word -> voice -> (clip, contour)
    from concurrent.futures import ProcessPoolExecutor
    jobs = [(k, v, [f for f in CLIPS[k] if voice(f) == v][-1]) for k in ks for v in voices if any(voice(f) == v for f in CLIPS[k])]
    got = {k: {} for k in ks}
    with ProcessPoolExecutor() as ex:
        for k, v, f, c in ex.map(measure, jobs, chunksize=20):
            if c is not None: got[k][v] = (f, c)
    return got


def more(out, got, usual):
    """Add each word's Taiwanese and dialect clips. Dialects change the tones, and Taiwan often gives the second syllable a full tone where the mainland has a neutral
    one (its 暖和 falls at the end), so a clip must be close to the word's usual contour AND to its tone pair's: at most one other pair may fit better."""
    M = {t: np.median([usual[w["w"]] for w in out if tuple(w["t"]) == t], axis=0) for t in {tuple(w["t"]) for w in out}}
    for w in out:
        t = tuple(w["t"]); w["a"] = [f for f in w["a"] if voice(f) not in TW + REGIONAL]
        for v in TW + REGIONAL:
            if v not in got[w["w"]]: continue
            f, c = got[w["w"]][v]; d = {x: far(c, m) for x, m in M.items()}; own = min(y for x, y in d.items() if heard(x) == heard(t))
            if far(c, usual[w["w"]]) <= (LIMIT_M if v in MAN else LIMIT_W) and sum(y < own for x, y in d.items() if heard(x) != heard(t)) <= 1:
                w["a"].append(f if "/" in f else "zh/" + f)


def text(w):   # a quiz word's meanings (first sense) and character forms, from its deck and the built page
    d = words[w["w"]]; i = T.index('{"w":%s,' % json.dumps(w["w"], ensure_ascii=False)); b = json.JSONDecoder().raw_decode(T[i:])[0]
    for l in ("en", "fr", "es", "de"):
        w[l] = re.split(r"\s?; | — |\s\(", d[l])[0][:60].strip()
    for l in ("hs", "ht"):
        if b.get(l) and b[l] != w["w"]: w[l] = b[l]
    return w


if __name__ == "__main__" and sys.argv[1:] == ["text"]:   # refresh only the words' text, no measuring
    f = HERE.parent / "quiz/quiz.json"
    f.write_text(json.dumps([text(w) for w in json.loads(f.read_text(encoding="utf-8"))], ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
elif __name__ == "__main__" and sys.argv[1:] == ["tw"]:
    f = HERE.parent / "quiz/quiz.json"; out = json.loads(f.read_text(encoding="utf-8"))
    got = measured([w["w"] for w in out], WOMEN + TW + REGIONAL)
    more(out, got, {k: typical(g) for k, g in got.items()})
    f.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(sum(voice(a) in TW for w in out for a in w["a"]), "Taiwanese clips on", sum(any(voice(a) in TW for a in w["a"]) for w in out), "of", len(out), "words;", sum(voice(a) in REGIONAL for w in out for a in w["a"]), "dialect clips on", sum(any(voice(a) in REGIONAL for a in w["a"]) for w in out))
elif __name__ == "__main__":
    got = measured(list(words), WOMEN + MEN + TW + REGIONAL)
    usual = {k: c for k in words if (c := typical(got[k])) is not None}
    M = shapes([k for k in usual if k in main])
    for _ in range(3): M = shapes([k for k in usual if clear(k)])
    out, left = [], []
    for k in usual:
        if not clear(k) and k not in twenty: left.append(k); continue   # the 20 were checked one by one
        good = [v for v in got[k] if far(got[k][v][1], usual[k]) <= (LIMIT_M if v in MEN else LIMIT_W)]
        pick = [v for v in good if v in WOMEN][:4] + [v for v in good if v in MEN][:2]
        if len(pick) < 2: left.append(k); continue
        w = words[k]
        out.append({"w": k, "p": w["p"], "s": w["s"], "t": list(pair[k]), **({"y": 1} if k in twenty else {}), "a": [got[k][v][0] if "/" in got[k][v][0] else "zh/" + got[k][v][0] for v in pick]})
    more(out, got, usual)
    pairs = sorted(tuple(w["t"]) for w in out if w.get("y"))
    assert len(set(pairs)) == len(pairs) == 20, pairs
    (HERE.parent / "quiz/quiz.json").write_text(json.dumps([text(w) for w in out], ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    n = {p: sum(tuple(w["t"]) == p for w in out) for p in pairs}
    print(len(out), "words,", sum(len(w["a"]) for w in out), "clips; per pair", min(n.values()), "to", max(n.values()))
    print("left out:", " ".join(left))
