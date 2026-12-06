"""Make the pronunciation clips for fogday.com/chao (copied from vases/_build/tts.py): every name in words.json, in six Mandarin voices.

Run from the repo root:  python3 zh/chao/_build/tts.py
Normally run by .github/workflows/chao.yml whenever words.json or this file changes.

Uses the same Azure Speech secrets as Tone Pairs (AZURE_SPEECH_KEY, AZURE_SPEECH_REGION).
Files: zh/chao/audio/<id>.<Voice>.mp3 (ASCII names, so URLs stay simple). Existing files are skipped.
Writes zh/chao/audio/index.json: {id: [voices that have a clip]}, which the page reads to show its buttons.
An entry's "ph" pins a reading for a character the voices might misread (转心瓶 is zhuàn, "turn", not zhuǎn);
it is sent as an SSML phoneme to the zh-CN voices only (the zh-TW voices read the traditional form as written).
"""
import json, os, pathlib, sys, time, urllib.error, urllib.request
from xml.sax.saxutils import escape

ROOT = pathlib.Path(__file__).resolve().parents[3]
OUT = ROOT / "zh/chao/audio"
VOICES = ["Xiaoxiao", "Yunxi", "Xiaochen", "Yunjian", "HsiaoChen-TW", "YunJhe-TW"]


def vid(label):
    return f"zh-TW-{label[:-3]}Neural" if label.endswith("-TW") else f"zh-CN-{label}Neural"


def ssml(item, label):
    v = vid(label)
    text = item["w"]
    if label.endswith("-TW"):
        import opencc
        body = escape(opencc.OpenCC("s2t").convert(text))
    else:
        ph = item.get("ph", {})
        body = "".join(f"<phoneme alphabet='sapi' ph='{ph[c]}'>{escape(c)}</phoneme>" if c in ph else escape(c) for c in text)
    return (f"<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='{v[:5]}'>"
            f"<voice name='{v}'><prosody rate='-10%'>{body}</prosody></voice></speak>")


def say(item, label, path, key, region):
    req = urllib.request.Request(
        f"https://{region}.tts.speech.microsoft.com/cognitiveservices/v1", data=ssml(item, label).encode("utf-8"),
        headers={"Ocp-Apim-Subscription-Key": key, "Content-Type": "application/ssml+xml",
                 "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3", "User-Agent": "fogday-chao"})
    for attempt in range(8):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            if len(data) < 512:
                raise SystemExit(f"{label}: empty audio for {item['w']}")
            path.write_bytes(data)
            return
        except urllib.error.HTTPError as e:
            if e.code == 429 or e.code >= 500:
                wait = int(e.headers.get("Retry-After") or 0) or 5 * (attempt + 1)
                print(f"  {e.code}, waiting {wait}s"); time.sleep(wait); continue
            raise SystemExit(f"{label} {item['w']}: HTTP {e.code} {e.read()[:200]!r}")
    raise SystemExit(f"{label}: gave up on {item['w']}")


def main():
    key, region = os.environ.get("AZURE_SPEECH_KEY"), os.environ.get("AZURE_SPEECH_REGION")
    words = json.loads((ROOT / "zh/chao/_build/words.json").read_text(encoding="utf-8"))
    OUT.mkdir(parents=True, exist_ok=True)
    made = 0
    if key and region:
        for it in words:
            for l in VOICES:
                f = OUT / f"{it['id']}.{l}.mp3"
                if f.exists():
                    continue
                say(it, l, f, key, region); made += 1
                print("✓", f.name); time.sleep(1)
    else:
        print("No Azure secrets: only rewriting index.json")
    index = {it["id"]: [l for l in VOICES if (OUT / f"{it['id']}.{l}.mp3").exists()] for it in words}
    (OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{made} new clips; {sum(map(len, index.values()))} of {len(words) * len(VOICES)} present")


if __name__ == "__main__":
    main()
