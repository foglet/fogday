#!/usr/bin/env python3
"""Words and clips for the blind tone quiz prototype (zhcy/tone/quiz/): writes quiz/quiz.json.

A quiz needs clips whose pitch matches their tone label, so every candidate is measured (Praat pitch, 10 points across
the word) and compared with the same word's typical contour (median of the closest four of six women's voices, whose
pitch tracks cleanly). A clip that strays more than its limit is left out, e.g. Xiaozhen's 东西, read dōngxī.
This is a measurement, not a listening test. Each word gets up to three clips: two women, one man.

Run by hand after a build:  pip install praat-parselmouth numpy;  python3 zhcy/tone/_build/quiz_proto.py
"""
import json, re, subprocess, tempfile, unicodedata
from pathlib import Path
import numpy as np, parselmouth

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
T = (HERE.parent / "index.html").read_text(encoding="utf-8")
KEY = "const CLIPS_ALL = "
CLIPS = json.JSONDecoder().raw_decode(T[T.index(KEY) + len(KEY):])[0]
WOMEN = ["Xiaochen", "Xiaozhen", "Xiaoyan", "Xiaoyi", "Xiaomeng", "Xiaoxiao"]   # in order of preference
MEN = ["Yunhao", "Yunyang", "Yunfeng"]
LIMIT_W, LIMIT_M = .42, .36
# Bonus cards, and words whose usual recordings do not show their tones clearly: 什么 (rises like a question),
# 喜欢 (second syllable as high as a first tone), 妈妈 (barely falls), 高兴 (its fourth tone does not fall).
SKIP = {"自摸", "我不在乎", "什么", "喜欢", "妈妈", "高兴"}
# The 20: the Yoyo chart, with 北京 (3-1) and 朋友 (2-0) for 喜欢 and 什么.
SWAP = {"喜欢": "北京", "什么": "朋友"}
# Trial (2026-12-22): words recorded in all twenty tone pairs (quiz_tones.py, Xiaoxiao, "split") in assets/echo/quiz/, so
# a miss plays the same syllables both ways. Pairs whose clip measured wrong are simply absent there: neutral after a
# second or third tone came out nearly as a full tone. "real" = tone pairs that are another real word.
TONES = {"問題": ("wenti", {"2-3": ["文体", "literary style; arts and sports"]}),
         "北京": ("beijing", {"4-3": ["背景", "background"], "4-0": ["背静", "quiet, secluded"]})}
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


words = {w["w"]: w for w in json.loads((HERE / "words.json").read_text(encoding="utf-8")) if w["w"] not in SKIP}
twenty = [SWAP.get(w, w) for w in json.loads((HERE / "yoyo.json").read_text(encoding="utf-8"))]
out, left = [], []
for k, w in words.items():
    got = {}
    for v in WOMEN + MEN:
        fs = [f for f in CLIPS[k] if voice(f) == v]
        c = contour(fs[-1], v in MEN) if fs else None
        if c is not None: got[v] = (fs[-1], c)
    ladies = [v for v in WOMEN if v in got]
    mid = lambda v: np.median([far(got[v][1], got[u][1]) for u in ladies if u != v])
    typical = np.median([got[v][1] - got[v][1].mean() for v in sorted(ladies, key=mid)[:4]], axis=0)
    good = [v for v in got if far(got[v][1], typical) <= (LIMIT_M if v in MEN else LIMIT_W)]
    left += [f"{k} {v}" for v in got if v not in good and v in WOMEN[:2] + MEN[:1]]
    pick = [v for v in good if v in WOMEN][:2] + [v for v in good if v in MEN][:1]
    out.append({"w": k, "p": w["p"], "s": w["s"], "t": [tone(s) for s in w["s"]], "en": re.split(r"; | — ", w["en"])[0],
                **({"y": 1} if k in twenty else {}), "a": [got[v][0] if "/" in got[v][0] else "zh/" + got[v][0] for v in pick]})
for w in out:
    if w["w"] in TONES:
        k, real = TONES[w["w"]]
        have = {f.stem.split("-")[1] for f in (ROOT / "assets/echo/quiz").glob(k + "-*.mp3")}
        w["tp"] = {"k": k, "have": sorted(f"{x[0]}-{x[1]}" for x in have), "real": real}
pairs = sorted(tuple(w["t"]) for w in out if w.get("y"))
assert len(set(pairs)) == len(pairs) == 20, pairs
assert all(len(w["t"]) == 2 and len(w["a"]) >= 2 for w in out), [w["w"] for w in out if len(w["a"]) < 2]
(HERE.parent / "quiz/quiz.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(out), "words,", sum(len(w["a"]) for w in out), "clips; no man's voice:", [w["w"] for w in out if len(w["a"]) < 3])
print("left out:", ", ".join(left))
