#!/usr/bin/env python3
"""The Tone Quiz's same-sound sets (quiz_pairs.txt: two-syllable words, and single syllables in all four tones): real words only, no made-up tones (2026-12-22).

  python3 zhcy/tone/_build/quiz_pairs.py record   Azure (AZURE_SPEECH_KEY, AZURE_SPEECH_REGION): every word in VOICES, plain
                                                  text, into assets/echo/quiz/<letters>-<tones>.<Voice>.mp3; skips what exists
  python3 zhcy/tone/_build/quiz_pairs.py          writes quiz/pairs.json from the list and the clips there. A set plays
                                                  only in voices that have all its words, so the voice never gives it away.
"""
import json, os, re, sys, time, unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / "assets/echo/quiz"
VOICES = ["Xiaoxiao", "Xiaochen", "Yunhao"]
# Single syllables: the voices whose four tones measured clearly apart on the site's 88 one-character words. (Xiaochen's
# second and third tones come out alike there, and Yunhao's and Yunjian's fall whatever the tone.)
SINGLE = ["Xiaoxiao", "Xiaoyi", "Xiaoyan", "Yunfeng"]
voices = lambda x: SINGLE if len(x["w"]) == 1 else VOICES
# Yunhao's measured pitch does not separate the words clearly in these sets (2026-12-22).
UNCLEAR = {"Yunhao": {"dajia", "huoche", "shouji", "shuijiao", "zhidao"}}
MARK = {"\u0304": 1, "\u0301": 2, "\u030c": 3, "\u0300": 4}


def parse(s):
    w, p, en = s.strip().split(" ", 2)
    n = unicodedata.normalize("NFD", p.lower())
    t = [MARK[c] for c in n if c in MARK]
    assert len(w) == len(t) in (1, 2), s
    return {"w": w, "p": p, "t": t, "en": en, "k": re.sub(r"[^a-z]", "", n) + "-" + "".join(map(str, t))}


pairs = [[parse(x) for x in l.split("|")] for l in (HERE / "quiz_pairs.txt").read_text(encoding="utf-8").splitlines() if l.strip() and l[0] != "#"]
for pr in pairs:
    sound = ["2-3" if x["t"] in ([2, 3], [3, 3]) else x["k"].split("-")[1] for x in pr]
    assert len({x["k"].split("-")[0] for x in pr}) == 1 and len(set(sound)) == len(pr) > 1, pr
clip = lambda x, v: OUT / f"{x['k']}.{v}.mp3"

if sys.argv[1:] == ["record"]:
    sys.path.insert(0, str(HERE))
    import tts
    OUT.mkdir(parents=True, exist_ok=True)
    for x in (x for pr in pairs for x in pr):
        for v in voices(x):
            if not clip(x, v).exists():
                tts.azure_say(x["w"], v, clip(x, v), os.environ["AZURE_SPEECH_KEY"], os.environ["AZURE_SPEECH_REGION"])
                time.sleep(.3)
else:
    out = []
    for pr in pairs:
        vs = [v for v in voices(pr[0]) if pr[0]["k"].split("-")[0] not in UNCLEAR.get(v, ()) and all(clip(x, v).exists() for x in pr)]
        assert len(vs) >= 2, pr   # A is in another voice than B and C
        out.append({"v": vs, "o": pr})
        print(*(x["w"] for x in pr), vs)
    (HERE.parent / "quiz/pairs.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
