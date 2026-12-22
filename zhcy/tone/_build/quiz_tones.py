#!/usr/bin/env python3
"""Records words in all twenty tone pairs (wen 4 ti 2, wen 3 ti 4, ...) for the blind quiz's right/wrong comparison.
Same Azure voices and settings as tts.py; the tones go in as sapi pinyin (5 = neutral). Mostly not real words.

  python3 zhcy/tone/_build/quiz_tones.py OUTDIR VOICES [word|split] CHARS:SYLLABLES ...     問題:wen,ti
Files: OUTDIR/<Voice>/<syllables>-<pair>.mp3, e.g. Xiaochen/wenti-42.mp3 (ASCII, neutral = 0). Existing files are kept.
"word" gives both tones in one hint, "split" one hint per character.
"""
import os, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import tts

out, voices, how, items = Path(sys.argv[1]), sys.argv[2].split(","), sys.argv[3], sys.argv[4:]
key, region = os.environ["AZURE_SPEECH_KEY"], os.environ["AZURE_SPEECH_REGION"]
for v in voices:
    (out / v).mkdir(parents=True, exist_ok=True)
    for it in items:
        w, s = it.split(":"); a, b = s.split(",")
        for x in (1, 2, 3, 4):
            for y in (1, 2, 3, 4, 0):
                f = out / v / f"{a}{b}-{x}{y}.mp3"
                if f.exists(): continue
                hint = [f"{a} {x}", f"{b} {y or 5}"]
                tts.azure_say(w, v, f, key, region, " ".join(hint) if how == "word" else hint)
                time.sleep(.3)
    print(v, how, len(list((out / v).glob("*.mp3"))))
