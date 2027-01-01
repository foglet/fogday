"""Re-record example-sentence clips that have no character timings (retime.yml, 2026-12-13).

  python3 retime.py stash    move every untimed sentence clip in assets/echo/ox and px to /tmp/retime, so tts.py
                             sees those (sentence, voice) pairs as missing and records them again, with SSML bookmarks
  python3 retime.py settle   for each stashed clip: if a new clip of the same sentence and voice was made, the old one
                             is dropped (git keeps it in history); if not (time ran out, a failed voice), it goes back
  python3 retime.py todo     after stash: one line per folder, "deck<TAB>folder<TAB>voices<TAB>words", for tts.py

Rule (2026-12-13): Azure clips may be replaced by new timed ones; old ones are removed only after the new one exists.
Never touches Ondoku clips or own uploads (these folders hold only Azure sentence clips).
"""
import json, os, shutil, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ECHO, TMP, FOLDERS = ROOT / "assets/echo", Path("/tmp/retime"), tuple(os.environ.get("RETIME_DIRS", "ox,px").split(","))
WORD = [w.strip() for w in os.environ.get("RETIME_WORD", "").split(",") if w.strip()] or [""]   # only clips whose text contains one of these (retime boxes)
nfc = lambda s: unicodedata.normalize("NFC", s)
key = lambda n: (n.split(".")[0], n[:-4].rsplit("_", 1)[-1])   # (sentence characters, voice)


def timed(d):
    f = ECHO / d / "_timing.json"
    if not f.exists():
        return set()
    return {nfc(k) for k, v in json.loads(f.read_text(encoding="utf-8")).items() if isinstance(v, list)}


def stash():
    n = 0
    for d in FOLDERS:
        t, out = timed(d), TMP / d
        out.mkdir(parents=True, exist_ok=True)
        for p in sorted((ECHO / d).glob("*.mp3")):
            if nfc(p.name) not in t and any(w in key(nfc(p.name))[0] for w in WORD):
                shutil.move(str(p), out / p.name); n += 1
    print(f"stashed {n} untimed clips")


def settle():
    dropped = back = 0
    for d in FOLDERS:
        new = {key(nfc(p.name)) for p in (ECHO / d).glob("*.mp3")}
        for p in sorted((TMP / d).glob("*.mp3")):
            if key(nfc(p.name)) in new:
                p.unlink(); dropped += 1
            else:
                shutil.move(str(p), ECHO / d / p.name); back += 1
    print(f"replaced {dropped}, kept {back} (no new clip yet)")


def todo():
    for d in FOLDERS:
        ks = [key(nfc(p.name)) for p in sorted((TMP / d).glob("*.mp3"))]
        if ks:
            deck = "sentences" if d == "ox" else "psentences" if d.startswith("px") else "tonepairs"
            print(deck, d, ",".join(sorted({v for _, v in ks})), ",".join(sorted({w for w, _ in ks})), sep="\t")


if __name__ == "__main__":
    {"stash": stash, "settle": settle, "todo": todo}[sys.argv[1]]()
