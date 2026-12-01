"""Make Tone Pairs audio with edge-tts (Microsoft neural voices) for every word in a deck.

Run from the repo root:  python3 zhcy/tone/_build/tts.py seafood zh3 "Xiaoxiao,Yunxi,HsiaoChen-TW"
  deck    a JSON file in zhcy/tone/_build/ (seafood, snacks, cities, words)
  folder  an audio folder under assets/echo/ that is in AUDIO_DIRS in build.py
  voices  comma-separated labels from VOICES below

Files are named <word>.<pinyin>_<stamp>_<Voice>.mp3, using the deck's own word (its key in CLIPS), so build.py
picks them up. Voices a word already has in that folder are skipped, so a rerun only fills gaps.
Normally run by .github/workflows/tone-audio.yml (Actions tab → Make tone audio → Run workflow).
"""
import asyncio, json, pathlib, sys, time, unicodedata
import edge_tts

ROOT = pathlib.Path(__file__).resolve().parents[3]
CAP = 1000  # keep each folder under GitHub's 1,000-file directory listing

# Label in the file name -> edge-tts voice. Mandarin only (the zh-HK voices speak Cantonese).
VOICES = {
    "Xiaoxiao": "zh-CN-XiaoxiaoNeural",
    "Xiaoyi": "zh-CN-XiaoyiNeural",
    "Yunjian": "zh-CN-YunjianNeural",
    "Yunxi": "zh-CN-YunxiNeural",
    "Yunxia": "zh-CN-YunxiaNeural",
    "Yunyang": "zh-CN-YunyangNeural",
    "Xiaobei": "zh-CN-liaoning-XiaobeiNeural",
    "Xiaoni": "zh-CN-shaanxi-XiaoniNeural",
    "HsiaoChen-TW": "zh-TW-HsiaoChenNeural",
    "HsiaoYu-TW": "zh-TW-HsiaoYuNeural",
    "YunJhe-TW": "zh-TW-YunJheNeural",
}


async def main(deck, folder, labels):
    bad = [l for l in labels if l not in VOICES]
    if bad:
        raise SystemExit(f"Unknown voice(s): {', '.join(bad)}. Choose from: {', '.join(VOICES)}")
    words = json.loads((ROOT / "zhcy/tone/_build" / f"{deck}.json").read_text(encoding="utf-8"))
    out = ROOT / "assets/echo" / folder
    out.mkdir(parents=True, exist_ok=True)

    existing = [unicodedata.normalize("NFC", p.name) for p in out.glob("*.mp3")]
    todo = [(w, l) for w in words for l in labels
            if not any(n.startswith(f"{w['w']}.") and n.endswith(f"_{l}.mp3") for n in existing)]
    if len(existing) + len(todo) > CAP:
        raise SystemExit(f"{folder} would hold {len(existing) + len(todo)} files (cap {CAP}). "
                         "Pick a new folder and add it to AUDIO_DIRS in build.py.")

    for w, l in todo:
        f = out / f"{w['w']}.{w['p']}_{time.strftime('%Y%m%d-%H%M%S')}_{l}.mp3"
        for attempt in range(3):
            try:
                await edge_tts.Communicate(w["w"], VOICES[l], rate="-10%").save(str(f))
                break
            except Exception as e:  # the service drops a request now and then
                print(f"retry {f.name}: {e}")
                await asyncio.sleep(2 + attempt * 3)
        else:
            f.unlink(missing_ok=True)
            raise SystemExit(f"failed: {f.name}")
        print("✓", f.name)
    print(f"{len(todo)} new files in assets/echo/{folder} ({len(existing) + len(todo)} total)")


if __name__ == "__main__":
    deck, folder, voices = sys.argv[1], sys.argv[2], sys.argv[3]
    asyncio.run(main(deck, folder, [v.strip() for v in voices.split(",") if v.strip()]))
