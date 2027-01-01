"""Make Tone Pairs audio for every word in a deck, in many Mandarin voices.

Run from the repo root:  python3 zhcy/tone/_build/tts.py seafood zh3 "Xiaoxiao,Xiaorui,HsiaoChen-TW"
  deck    a JSON file in zhcy/tone/_build/ (seafood, snacks, cities, words, lotus), or "stratagems" for the
          Thirty-Six Stratagems in zhcy/_build/data/stratagems.json (audio goes to assets/echo/s36/)
  folder  an audio folder under assets/echo/ that is in AUDIO_DIRS in build.py
  voices  comma-separated voice labels (see voice_id below)
  only    optional: comma-separated words, to do just those words of the deck

Two engines, same Microsoft neural voices:
  - Azure Speech, when AZURE_SPEECH_KEY and AZURE_SPEECH_REGION are set (repo secrets in the workflow). Every
    Azure zh-CN / zh-TW voice works: Xiaorui, Xiaohan, Xiaozhen, Xiaomeng, Xiaoqiu, Xiaoyou, Yunze, ... The free
    F0 tier allows 0.5M characters a month (a 44-word deck in 15 voices is about 1,300) but few requests a minute,
    so the script paces itself and retries on 429.
  - edge-tts otherwise: free and keyless, but only 11 Mandarin voices (EDGE below).

Files are named <word>.<pinyin>_<stamp>_<Voice>.mp3, using the deck's own word (its key in CLIPS), so build.py
picks them up. Voices a word already has in that folder are skipped, so a rerun only fills gaps.
Normally run by .github/workflows/tone-audio.yml (Actions tab → Make tone audio → Run workflow).
"""
import asyncio, json, os, pathlib, re, sys, time, unicodedata, urllib.error, urllib.request
from xml.sax.saxutils import escape

ROOT = pathlib.Path(__file__).resolve().parents[3]
CAP = 1000  # keep each folder under GitHub's 1,000-file directory listing
RATE, PITCH = "+0%", "+0Hz"   # 1.0x speed, pitch 0

# Voices edge-tts has (label -> full name). Mandarin only; the zh-HK voices speak Cantonese.
EDGE = {
    "Xiaoxiao": "zh-CN-XiaoxiaoNeural", "Xiaoyi": "zh-CN-XiaoyiNeural", "Yunjian": "zh-CN-YunjianNeural",
    "Yunxi": "zh-CN-YunxiNeural", "Yunxia": "zh-CN-YunxiaNeural", "Yunyang": "zh-CN-YunyangNeural",
    "Xiaobei": "zh-CN-liaoning-XiaobeiNeural", "Xiaoni": "zh-CN-shaanxi-XiaoniNeural",
    "HsiaoChen-TW": "zh-TW-HsiaoChenNeural", "HsiaoYu-TW": "zh-TW-HsiaoYuNeural", "YunJhe-TW": "zh-TW-YunJheNeural",
}
# Labels whose Azure name isn't simply zh-CN-<label>Neural (regional voices, as Ondoku labels them).
SPECIAL = {
    "Xiaobei": "zh-CN-liaoning-XiaobeiNeural", "Xiaoni": "zh-CN-shaanxi-XiaoniNeural",
    "Yunxiang": "zh-CN-shandong-YunxiangNeural", "Yunxiang-shandong": "zh-CN-shandong-YunxiangNeural",
    "Yunxi-sichuan": "zh-CN-sichuan-YunxiNeural", "Yundeng": "zh-CN-henan-YundengNeural",
}


def voice_id(label):
    """Xiaorui -> zh-CN-XiaoruiNeural, HsiaoChen-TW -> zh-TW-HsiaoChenNeural, plus the regional names above."""
    if label in SPECIAL:
        return SPECIAL[label]
    if label.endswith("-TW"):
        return f"zh-TW-{label[:-3]}Neural"
    return f"zh-CN-{label}Neural"


def short_p(w, l):
    """The pinyin part of a file name, cut short when the whole name would pass 240 bytes (Linux allows 255): a whole
    绕口令 twister (39 characters) made an OSError (2026-12-16). The build finds clips by the word before the dot."""
    room = 240 - len(f"{w['w']}._20000101-000000_{l}.mp3".encode("utf-8"))
    p = w["p"]
    while p and len(p.encode("utf-8")) > room:
        p = p[:-1]
    return p


def per_char(text, ph, label):
    """Split text into escaped pieces, one per character; a character with a hint in ph (a list, one entry per Han
    character: "bu 5", "huan 2" or None) is wrapped in its own sapi phoneme. zh-CN voices only: Taiwan voices get the
    plain text (their 不 is usually full-toned anyway)."""
    out, i = [], 0
    for ch in text:
        if re.match(r"[\u3400-\u9fff]", ch):
            h = ph[i] if i < len(ph) else None
            i += 1
            if h and not label.endswith("-TW"):
                out.append(f"<phoneme alphabet='sapi' ph='{escape(h)}'>{escape(ch)}</phoneme>")
                continue
        out.append(escape(ch))
    return out


def bad_key(region):
    """Azure answered 401: stop the whole run at once, with the real reason (::error:: shows it on the run's page)."""
    print("::error title=Azure rejected the key (401)::Update AZURE_SPEECH_KEY and AZURE_SPEECH_REGION in the repo's "
          "Actions secrets from Azure > your Speech resource > Keys and Endpoint, and check the subscription is Active.", flush=True)
    raise SystemExit(f"Azure rejected the key for region '{region}' (HTTP 401). The voice names are not the problem.")


def azure_say(text, label, path, key, region, ph=None, trad=None):
    """ph: a reading for a one-character card that has two ("huan 2" for 还, not hái), as Azure's sapi pinyin;
    zh-CN voices only. trad: the traditional form when the usual conversion is wrong (干 dry is 乾, not 幹)."""
    if label.endswith("-TW"):   # Taiwan voices read traditional characters more naturally
        try:
            import opencc
            text = trad or opencc.OpenCC("s2t").convert(text)
        except ImportError:
            pass
    vid = voice_id(label)
    say = escape(text)
    if isinstance(ph, list):   # one hint per character (None = no hint): 不 bu 5 in 好不好, 还 huan 2 (2026-12-12)
        say = "".join(per_char(text, ph, label))
    elif ph and not label.endswith("-TW"):
        say = f"<phoneme alphabet='sapi' ph='{escape(ph)}'>{say}</phoneme>"
    ssml = (f"<speak version='1.0' xml:lang='{vid[:5]}'><voice name='{vid}'>"
            f"<prosody rate='{RATE}' pitch='{PITCH}'>{say}</prosody></voice></speak>")
    req = urllib.request.Request(
        f"https://{region}.tts.speech.microsoft.com/cognitiveservices/v1", data=ssml.encode("utf-8"),
        headers={"Ocp-Apim-Subscription-Key": key, "Content-Type": "application/ssml+xml",
                 "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3", "User-Agent": "fogday-tone"})
    for attempt in range(8):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            if len(data) < 512:
                raise SystemExit(f"{vid}: empty audio for {text}")
            path.write_bytes(data)
            return
        except urllib.error.HTTPError as e:
            if e.code == 401:
                bad_key(region)
            if e.code == 429 or e.code >= 500:  # throttled (F0 tier) or a hiccup: wait and retry
                wait = int(e.headers.get("Retry-After") or 0) or 5 * (attempt + 1)
                print(f"  {e.code}, waiting {wait}s")
                time.sleep(wait)
                continue
            raise SystemExit(f"{vid}: HTTP {e.code} {e.read()[:200]!r} (is the voice name right?)")
    raise SystemExit(f"{vid}: gave up on {text}")


MARKS = ROOT / "zhcy/tone/_build/lion_timing.json"


def lion_poem(cards):
    """The whole poem as one text (title, then every line, in order), for the Lion reader's continuous recording, and a
    short hash of it for the file name, so an edit to lion.json makes a new recording. Same in build.py."""
    import hashlib
    t = "".join(s if re.search(r"[。，！？；]$", s) else s + "。" for s in ((x.get("say") or x["w"]) for x in cards))
    return t, hashlib.sha1(t.encode("utf-8")).hexdigest()[:8]


def sdk():
    """The Azure Speech SDK, installed on first use (the deck workflows don't list it)."""
    try:
        import azure.cognitiveservices.speech as m
    except ImportError:
        import subprocess
        subprocess.run([sys.executable, "-m", "pip", "install", "-q", "azure-cognitiveservices-speech"], check=True)
        import azure.cognitiveservices.speech as m
    return m


def fill_marks(got, n):
    """Fill missing bookmark times (index -> seconds) by straight-line interpolation between the nearest known marks;
    at either end, step on by the average gap between known marks."""
    k = sorted(got); step = (got[k[-1]] - got[k[0]]) / max(1, k[-1] - k[0])
    out = dict(got)
    for i in range(n):
        if i in out:
            continue
        lo = max((j for j in k if j < i), default=None); hi = min((j for j in k if j > i), default=None)
        if lo is not None and hi is not None:
            out[i] = got[lo] + (got[hi] - got[lo]) * (i - lo) / (hi - lo)
        elif lo is not None:
            out[i] = got[lo] + step * (i - lo)
        else:
            out[i] = max(0.0, got[hi] - step * (hi - i))
    return out


def marks_from(ref, ref_len, got, length):
    """Every character's start in a clip that lost bookmarks, estimated from the same voice's reading without hints:
    ref = all its starts (a list), ref_len and length = the two clips' seconds, got = the clip's own marks (index ->
    seconds), which are kept as they are; the characters between them are placed in proportion."""
    known = [(ref[i], got[i]) for i in sorted(got)]
    pts = [(0.0, 0.0)] + [p for p in known if p[0] > 0] + [(ref_len, length)]
    out = {}
    for i, t in enumerate(ref):
        if i in got:
            out[i] = got[i]; continue
        for (a, x), (b, y) in zip(pts, pts[1:]):
            if a <= t <= b:
                out[i] = x + (y - x) * (t - a) / ((b - a) or 1); break
        else:
            out[i] = length
    return out


def azure_say_marks(text, label, path, key, region, ph=None, trad=None):
    """Like azure_say (same voice, speed, pitch, Taiwan text and reading hint), but through the Speech SDK with an SSML
    bookmark before every character, so a page can light each character as it is spoken. Returns each character's
    start in seconds (the bookmark's audio offset). The default for every Azure recording since 2026-12-10."""
    sdk_ = sdk()
    if label.endswith("-TW"):   # Taiwan voices read traditional characters more naturally
        try:
            import opencc
            text = trad or opencc.OpenCC("s2t").convert(text)
        except ImportError:
            pass
    vid = voice_id(label)
    say, n = "", 0
    if isinstance(ph, list):   # a hint per character: a bookmark before each, then the character (wrapped if hinted)
        for piece in per_char(text, ph, label):
            if re.search(r"[\u3400-\u9fff]", piece):
                say += f"<bookmark mark='{n}'/>"; n += 1
            say += piece
    elif ph and not label.endswith("-TW"):   # a one-character card with two readings: the hint wraps it
        n = len(re.findall(r"[\u3400-\u9fff]", text))
        say = "".join(f"<bookmark mark='{i}'/>" for i in range(n)) + f"<phoneme alphabet='sapi' ph='{escape(ph)}'>{escape(text)}</phoneme>"
    else:
        for ch in text:
            if re.match(r"[\u3400-\u9fff]", ch):
                say += f"<bookmark mark='{n}'/>"; n += 1
            say += escape(ch)
    wrap = lambda body: (f"<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='{vid[:5]}'><voice name='{vid}'>"
                         f"<prosody rate='{RATE}' pitch='{PITCH}'>{body}</prosody></voice></speak>")
    cfg = sdk_.SpeechConfig(subscription=key, region=region)
    cfg.set_speech_synthesis_output_format(sdk_.SpeechSynthesisOutputFormat.Audio24Khz48KBitRateMonoMp3)

    def speak(ssml):
        syn = sdk_.SpeechSynthesizer(speech_config=cfg, audio_config=None)   # None: keep the audio, play nothing
        got = {}
        syn.bookmark_reached.connect(lambda e: got.__setitem__(int(e.text), e.audio_offset / 1e7))
        return syn.speak_ssml_async(ssml).get(), got

    for attempt in range(6):
        r, got = speak(wrap(say))
        if r.reason == sdk_.ResultReason.SynthesizingAudioCompleted and len(r.audio_data) >= 512:
            if len(got) != n:
                # Azure sometimes drops a bookmark next to a phoneme hint (不 bu 5, 一 yi 5: 你会不会游泳 gave 5 of 6,
                # 2026-12-13). Up to two missing marks are filled from their neighbours; more is still an error.
                if (len(got) < 2 or n - len(got) > 2) and isinstance(ph, list) and any(ph):
                    # Hints on most characters (扛不住: kang 2, bu 5, zhu 4) lose nearly every bookmark (2027-01-01).
                    # The hinted audio is kept; the missing starts come from a second reading without hints.
                    plain, k = "", 0
                    for ch in text:
                        if re.match(r"[\u3400-\u9fff]", ch):
                            plain += f"<bookmark mark='{k}'/>"; k += 1
                        plain += escape(ch)
                    r2, ref = speak(wrap(plain))
                    if r2.reason == sdk_.ResultReason.SynthesizingAudioCompleted and len(ref) == n:
                        secs = lambda a: len(a) * 8 / 48000   # 48 kbit/s constant
                        print(f"  {vid}: {len(got)} of {n} bookmarks for {text}; the rest from a reading without hints")
                        got = marks_from([ref[i] for i in range(n)], secs(r2.audio_data), got, secs(r.audio_data))
                        path.write_bytes(r.audio_data)
                        return [round(got[i], 3) for i in range(n)]
                if n < 2 or len(got) < 2 or n - len(got) > 2:
                    raise RuntimeError(f"{vid}: {len(got)} of {n} bookmarks for {text}")
                print(f"  {vid}: {len(got)} of {n} bookmarks for {text}; filling {n - len(got)}")
                got = fill_marks(got, n)
            path.write_bytes(r.audio_data)
            return [round(got[i], 3) for i in range(n)]
        d = r.cancellation_details if r.reason == sdk_.ResultReason.Canceled else None
        msg = f"{r.reason} {d.reason if d else ''} {d.error_details if d else ''}"
        if "(401)" in msg:
            bad_key(region)
        print(f"  {vid}: {msg}, retrying"); time.sleep(5 * (attempt + 1))
    raise RuntimeError(f"{vid}: gave up on {text}: {msg}")


def timing_put(folder, name, value):
    """Keep a clip's character timings in its folder's _timing.json ({file name: [seconds, …]}, "_error": the last
    failure), next to the clips, so `git add assets/echo/<folder>` in every workflow picks it up."""
    f = folder / "_timing.json"
    d = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    d[name] = value
    f.write_text(json.dumps(dict(sorted(d.items())), ensure_ascii=False, indent=0) + "\n", encoding="utf-8")


def say_timed(text, label, path, key, region, ph=None, trad=None, name=None):
    """Every Azure recording: the SDK with bookmarks, timings kept in the folder's _timing.json under name (default the
    file's own name). If the SDK fails, the plain request makes the clip (no timings) and the error is kept."""
    try:
        timing_put(path.parent, name or path.name, azure_say_marks(text, label, path, key, region, ph, trad))
    except Exception as e:
        print(f"  timings failed ({type(e).__name__}: {e}); plain request")
        timing_put(path.parent, "_error", f"{name or path.name}: {type(e).__name__}: {e}"[:500])
        azure_say(text, label, path, key, region, ph, trad)


async def edge_say(text, label, path):
    import edge_tts
    for attempt in range(3):
        try:
            await edge_tts.Communicate(text, EDGE[label], rate=RATE, pitch=PITCH).save(str(path))
            return
        except Exception as e:  # the service drops a request now and then
            print(f"  retry: {e}")
            await asyncio.sleep(2 + attempt * 3)
    path.unlink(missing_ok=True)
    raise SystemExit(f"failed: {path.name}")


# One time budget for the whole run (several decks share it), so the commit step always gets its turn.
STOP = time.time() + float(os.environ.get("TTS_MINUTES", "1e9")) * 60


async def main(deck, folder, labels, only=()):
    key, region = os.environ.get("AZURE_SPEECH_KEY"), os.environ.get("AZURE_SPEECH_REGION")
    print("Engine:", f"Azure ({region})" if key and region else "edge-tts")
    if not (key and region):
        bad = [l for l in labels if l not in EDGE]
        if bad:
            raise SystemExit(f"edge-tts has no {', '.join(bad)}. Add the Azure secrets for more voices, "
                             f"or choose from: {', '.join(EDGE)}")

    if deck == "stratagems":
        items = json.loads((ROOT / "zhcy/_build/data/stratagems.json").read_text(encoding="utf-8"))["items"]
        # 8 is two clauses: say it with a pause, name the file without spaces or the comma.
        words = [{"w": x[0], "p": re.sub(r"[\s,，]", "", x[1]),
                  "say": "明修栈道，暗渡陈仓" if x[0] == "明修栈道暗渡陈仓" else x[0]} for x in items]
    elif deck == "chengyu":
        # The 1,015 chengyu of fogday.com/zhcy. Folder "cy" fills cy1, cy2, ... up to the cap each.
        items = json.loads((ROOT / "zhcy/_build/data/chengyu.json").read_text(encoding="utf-8"))
        # Two have a bracketed second half, "鹬蚌相争 (渔翁得利)": file it under the characters only, say it with a pause.
        words = [{"w": re.sub(r"[^\u3400-\u9fff]", "", x["e"]), "p": re.sub(r"[\s,，()（）]", "", x["p"]),
                  "say": re.sub(r"\s*[(（]\s*", "，", x["e"]).rstrip(")） ")} for x in items]
    elif deck == "sentences":
        # The 反义 Opposites deck's example sentences (opposites_ex.json): files are keyed by the sentence's characters
        # (no punctuation) and spoken with it; build.py plays them under the card. "ex" stands in for the long pinyin.
        words, seen = [], set()
        for x in json.loads((ROOT / "zhcy/tone/_build/opposites_ex.json").read_text(encoding="utf-8")):
            for zh in (e[0] for e in x["ex"]):
                k = re.sub(r"[^\u3400-\u9fff]", "", zh)
                if k not in seen:
                    seen.add(k); words.append({"w": k, "p": "ex", "say": zh})
    elif deck == "psentences":
        # The 格式 Frames deck's example sentences (frames_ex.json; the deck was 句式 Patterns until 2026-12-18), keyed like "sentences" and played from
        # assets/echo/px. The card's per-character hints (frames.json "ph": 不 bu 5, 一 yi 5, 还 huan 2) are laid
        # over the card's span inside the sentence, so 还不还 stays huán and 不 stays light there too (2026-12-12).
        # notw (2026-12-29): a card whose reading differs in Taiwan (筑 zhú) skips the Taiwan voices, its sentences too.
        cards = [x for d in ("fifty", "lotus", "colloquial") for x in json.loads((ROOT / f"zhcy/tone/_build/{d}.json").read_text(encoding="utf-8"))]
        notw = {x["w"] for x in cards if x.get("notw")}
        ph = {x["w"]: x["ph"] for x in cards if isinstance(x.get("ph"), list)}
        ph |= {x["w"]: x.get("ph") for d in ("gaming", "films", "frames") for x in json.loads((ROOT / f"zhcy/tone/_build/{d}.json").read_text(encoding="utf-8"))}
        words, seen = [], set()
        # 口语 example sentences (colloquial_ex.json, 2026-12-13) go the same way, into px.
        exl = json.loads((ROOT / "zhcy/tone/_build/frames_ex.json").read_text(encoding="utf-8"))
        for cx in (ROOT / "zhcy/tone/_build/colloquial_ex.json", ROOT / "zhcy/tone/_build/glossary_ex.json", ROOT / "zhcy/tone/_build/fifty_ex.json", ROOT / "zhcy/tone/_build/double_ex.json", ROOT / "zhcy/tone/_build/cities_ex.json", ROOT / "zhcy/tone/_build/tea_ex.json", ROOT / "zhcy/tone/_build/gaming_ex.json", ROOT / "zhcy/tone/_build/films_ex.json", ROOT / "zhcy/tone/_build/snacks_ex.json", ROOT / "zhcy/tone/_build/lotus_ex.json", ROOT / "zhcy/_build/chengyu_ex.json"):   # 口语, 词汇, 成语, the chengyu page (2026-12-19)
            if cx.exists():
                exl += json.loads(cx.read_text(encoding="utf-8"))
        for x in exl:
            for zh in (e[0] for e in x["ex"]):
                k = re.sub(r"[^\u3400-\u9fff]", "", zh)
                if k in seen:
                    continue
                seen.add(k)
                e = {"w": k, "p": "ex", "say": zh}
                if x["w"] in notw: e["notw"] = 1
                i = k.find(x["w"])
                if ph.get(x["w"]) and i >= 0:
                    e["ph"] = [None] * i + ph[x["w"]] + [None] * (len(k) - i - len(x["w"]))
                words.append(e)
    elif deck == "tonepairs":   # every Tone Pairs deck at once (use with "only" to top up words across decks).
        # Not lion: its lines keep exactly two voices, Xiaoxiao and Yunxi (lion.yml).
        words, seen = [], set()
        for d in ("words", "snacks", "seafood", "boba", "flip", "cities", "lotus", "colloquial", "glossary", "fifty", "health", "tea", "gaming", "films", "double", "opposites", "frames", "patterns"):
            for x in json.loads((ROOT / "zhcy/tone/_build" / f"{d}.json").read_text(encoding="utf-8")):
                if isinstance(x, dict) and x["w"] not in seen:
                    seen.add(x["w"]); words.append(x)
    else:
        words = json.loads((ROOT / "zhcy/tone/_build" / f"{deck}.json").read_text(encoding="utf-8"))
    auto = folder == "cy"
    out = ROOT / "assets/echo" / (folder + "1" if auto else folder)
    out.mkdir(parents=True, exist_ok=True)
    if only:
        missing = [o for o in only if o not in {w["w"] for w in words}]
        if missing:
            raise SystemExit(f"Not in {deck}: {', '.join(missing)}")
        words = [w for w in words if w["w"] in only]
    words = [w for w in words if "nan" not in (w.get("tags") or [])]   # Taiwanese (Hokkien): Azure has no voice for it (taigi_audio.py)
    existing = [unicodedata.normalize("NFC", p.name) for p in out.glob("*.mp3")]
    # Skip a voice the word already has in any audio folder (names end _<Voice>.mp3, Ondoku's included).
    # The chengyu look only in their own cy* folders (the page plays from there).
    have = [unicodedata.normalize("NFC", p.name) for p in (ROOT / "assets/echo").glob("cy*/*.mp3" if auto else "*/*.mp3")]
    # (word, voice) from either name style: word.pinyin_<time>_Voice.mp3 or word.pinyin.Voice.mp3
    haveset = {(n.split(".")[0].split("_")[0], re.split(r"[._]", n[:-4])[-1]) for n in have}
    if auto:
        todo = [(w, l) for w in words for l in labels if (w["w"], l) not in haveset]
    else:
        todo = [(w, l) for w in words for l in labels
                if not any(n.startswith(w["w"]) and n[len(w["w"])] in ".,_- " and n[:-4].endswith((f"_{l}", f".{l}", f"_{l.removesuffix('-TW')}", f".{l.removesuffix('-TW')}")) for n in have)]
    todo = [(w, l) for w, l in todo if not (w.get("notw") and l.endswith("-TW"))]
    if not auto and os.environ.get("TTS_FILL") and len(existing) + len(todo) > CAP:
        # Fill this folder to its cap and leave the rest for the next folder (the workflow runs zh19, then zh26).
        print(f"{folder}: room for {max(0, CAP - len(existing))} of {len(todo)} clips; the rest go to the next folder")
        todo = todo[:max(0, CAP - len(existing))]
    if not auto and len(existing) + len(todo) > CAP:
        raise SystemExit(f"{folder} would hold {len(existing) + len(todo)} files (cap {CAP}). "
                         "Pick a new folder and add it to AUDIO_DIRS in build.py.")

    stop = STOP   # leave time to commit
    done, counts = 0, {}
    # Lion: per-character timings (lion_timing.json, "zh25/<file>": [seconds]); a voice the SDK can't do falls back
    # to the plain request with no timings, and the error is kept in the file under "_error".
    marks = json.loads(MARKS.read_text(encoding="utf-8")) if deck == "lion" and MARKS.exists() else {}
    for w, l in todo:
        if time.time() > stop:
            print(f"Time budget used: stopping after {done}; run again to finish the rest.")
            break
        if auto:
            n = 1
            while counts.setdefault(n, len(list((ROOT / "assets/echo" / f"cy{n}").glob("*.mp3")))) >= CAP:
                n += 1
            out = ROOT / "assets/echo" / f"cy{n}"; out.mkdir(parents=True, exist_ok=True)
            counts[n] += 1
        # The chengyu page's files: word.pinyin.Voice.mp3. Tone Pairs keeps word.pinyin_<time>_Voice.mp3 (its build expects it).
        f = out / (f"{w['w']}.{w['p']}.{l}.mp3" if deck in ("stratagems", "chengyu")
                   else f"{w['w']}.{short_p(w, l)}_{time.strftime('%Y%m%d-%H%M%S')}_{l}.mp3")
        if key and region and deck == "lion":
            try:
                marks[f"{f.parent.name}/{f.name}"] = azure_say_marks(w.get("say", w["w"]), l, f, key, region)
            except Exception as e:
                marks["_error"] = f"{type(e).__name__}: {e}"[:500]; print("  marks failed:", marks["_error"])
                azure_say(w.get("say", w["w"]), l, f, key, region, w.get("ph"), w.get("trad"))
            MARKS.write_text(json.dumps(dict(sorted(marks.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
            time.sleep(1)
        elif key and region:
            say_timed(w.get("say", w["w"]), l, f, key, region, w.get("ph"), w.get("trad"))
            time.sleep(1)  # be gentle with the free tier
        else:
            await edge_say(w.get("say", w["w"]), l, f)
        print("✓", f.name)
        done += 1
    # Lion: the whole poem in one clip per voice (assets/echo/lionpoem/poem_<hash>_<Voice>.mp3), every character timed,
    # so the reader plays straight through and can stop and start at any character.
    if deck == "lion" and key and region:
        text, hx = lion_poem(json.loads((ROOT / "zhcy/tone/_build/lion.json").read_text(encoding="utf-8")))
        pdir = ROOT / "assets/echo/lionpoem"; pdir.mkdir(parents=True, exist_ok=True)
        for l in labels:
            f = pdir / f"poem_{hx}_{l}.mp3"
            if f.exists() or time.time() > stop:
                continue
            try:
                marks[f"lionpoem/{f.name}"] = azure_say_marks(text, l, f, key, region)
                print("✓", f.name)
            except Exception as e:
                marks["_error"] = f"poem {type(e).__name__}: {e}"[:500]; print("  poem failed:", marks["_error"])
            MARKS.write_text(json.dumps(dict(sorted(marks.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{done} new files in assets/echo/{folder}*" if auto else f"{done} new files in assets/echo/{folder} ({len(existing) + done} total)")


async def remake():
    """Re-speak the clips listed in remake.txt (paths under assets/echo) at the current RATE/PITCH, same file names.
    Lines are dropped from the list as they finish, so a rerun picks up where the last one stopped."""
    key, region = os.environ.get("AZURE_SPEECH_KEY"), os.environ.get("AZURE_SPEECH_REGION")
    lst = ROOT / "zhcy/tone/_build/remake.txt"
    todo = [l for l in lst.read_text(encoding="utf-8").split("\n") if l.strip()]
    s36 = {x[0]: ("明修栈道，暗渡陈仓" if x[0] == "明修栈道暗渡陈仓" else x[0])
           for x in json.loads((ROOT / "zhcy/_build/data/stratagems.json").read_text(encoding="utf-8"))["items"]}
    # The cards' pronunciation hints ("ph"), so a remade clip keeps them (SSML for every clip from 2026-12-12 on).
    hints = {}
    for d in (ROOT / "zhcy/tone/_build").glob("*.json"):
        try:
            for x in json.loads(d.read_text(encoding="utf-8")):
                if isinstance(x, dict) and x.get("ph") and "w" in x:
                    hints.setdefault(x["w"], x["ph"])
        except (ValueError, TypeError, AttributeError):
            pass
    stop = STOP
    left = list(todo)
    try:
        for rel in todo:
            if time.time() > stop:
                print("Time budget used; run again to finish."); break
            path = ROOT / rel
            name = unicodedata.normalize("NFC", path.name)
            word = re.match(r"[\u3400-\u9fff]+", name).group(0)
            label = re.split(r"[._]", name[:-4])[-1]
            text = s36.get(word, word) if rel.startswith("assets/echo/s36/") else word
            tmp = path.with_suffix(".new")
            if key and region:
                say_timed(text, label, tmp, key, region, hints.get(text), name=path.name); time.sleep(1)
            else:
                await edge_say(text, label, tmp)
            tmp.replace(path)
            left.remove(rel)
            print("✓", rel)
    finally:
        lst.write_text("".join(l + "\n" for l in left), encoding="utf-8")
        print(f"{len(todo) - len(left)} remade, {len(left)} left")


# Your own downloads (Ondoku etc.) live in these folders. The pass below re-speaks each one whose voice Azure has,
# at RATE, and replaces the file (same name) only if the old clip is clearly slower, i.e. was made at about 0.9x.
OWN = ["zh", "zh2", "zh3", "zh8"]
AZURE_CN = set("Xiaoxiao Yunxi Xiaorui Xiaoyou Xiaobei Xiaoni Xiaoqiu Xiaoyi Yunjian Xiaozhen Yunze Xiaohan Yunxia "
               "Xiaomeng Yunyang Yunxiang Yundeng Yunye Xiaoyan Xiaoxuan Xiaoshuang Yunhao Xiaomo Yunfeng Xiaochen "
               "Yunxi-sichuan Yunxiang-shandong".split())
SLOW = 1.06   # old/new speech length above this = made slower than 1.0x


def own_label(label):
    """Ondoku-style label -> a label voice_id understands, or None (Google cmn-*, Polly Zhiyu, styles, unknown)."""
    b = re.sub(r"-\d+$", "", label)
    b = {"Yunxi-std": "Yunxi", "HsiaoChen-tw-": "HsiaoChen-TW", "HsiaoYu-tw-": "HsiaoYu-TW"}.get(b, b)
    if b in ("HsiaoChen", "HsiaoYu", "YunJhe"):
        b += "-TW"
    return b if b in AZURE_CN or b in ("HsiaoChen-TW", "HsiaoYu-TW", "YunJhe-TW") else None


def speech_seconds(path):
    """Length with every silence cut out (start, gaps, end), so leading/trailing padding doesn't count."""
    import subprocess
    raw = subprocess.run(["ffmpeg", "-v", "quiet", "-i", str(path), "-af",
                          "silenceremove=start_periods=1:start_threshold=-40dB:stop_periods=-1:stop_threshold=-40dB",
                          "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True).stdout
    return len(raw) / 32000


def own_speed():
    key, region = os.environ.get("AZURE_SPEECH_KEY"), os.environ.get("AZURE_SPEECH_REGION")
    if not (key and region):
        print("Own-clip speed check needs Azure; skipped."); return
    stop = STOP
    n = rep = skip = 0
    for d in OWN:
        for path in sorted((ROOT / "assets/echo" / d).glob("*.mp3")):
            if time.time() > stop:
                print("Time budget used; run again to finish."); break
            name = unicodedata.normalize("NFC", path.name)
            w = re.match(r"[\u3400-\u9fff]+", name)
            lab = own_label(re.split(r"[._]", name[:-4])[-1])
            if not w or not lab:
                skip += 1; continue
            tmp = path.with_suffix(".new")
            try:
                azure_say(w.group(0), lab, tmp, key, region); time.sleep(1)
            except SystemExit as e:
                print("  skip", name, e); tmp.unlink(missing_ok=True); skip += 1; continue
            old, new = speech_seconds(path), speech_seconds(tmp)
            n += 1
            r = old / new if new > 0 else 0
            # Never replace: plain Yunxi (may really be Sichuanese) or your Xiaorui / Xiaohan / Xiaoqiu clips
            # (the sultry speakers, tagged -mmm only at first; a plain remake would lose that voice).
            keep = re.sub(r"-\d+$", "", re.split(r"[._]", name[:-4])[-1]).split("-")[0] in ("Yunxi", "Xiaorui", "Xiaohan", "Xiaoqiu")  # any variant: Yunxi-std, Yunxi-sichuan …
            if SLOW < r <= 1.25 and not keep:
                tmp.replace(path); rep += 1
                print(f"replaced {d}/{name}  {old:.2f}s -> {new:.2f}s ({old / new:.2f})")
            else:
                tmp.unlink()
                if r > SLOW:
                    print(f"CHECK    {d}/{name}  {old:.2f}s vs {new:.2f}s ({r:.2f}) slower, not replaced (protected voice or too different)")
                    continue
                print(f"kept     {d}/{name}  {old:.2f}s vs {new:.2f}s ({old / new:.2f})")
    print(f"Own clips: {n} checked, {rep} replaced at 1.0x, {skip} skipped (voice not on Azure or unclear label)")


if __name__ == "__main__":
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2] / "_build"))
    import seal; seal.guard()   # a hand-edited page would stop the rebuild after this: stop before recording any voices
    if sys.argv[1] == "remake":
        asyncio.run(remake())
        own_speed()
        sys.exit(0)
    if sys.argv[1] == "speedcheck":   # only the own-clip 1.0x check (needs ffmpeg)
        own_speed()
        sys.exit(0)
    deck, folder, voices = sys.argv[1], sys.argv[2], sys.argv[3]
    only = [o.strip() for o in (sys.argv[4] if len(sys.argv) > 4 else "").split(",") if o.strip()]
    if deck == "all":   # new voices everywhere: Tone Pairs (zh6), the 36 (s36), the chengyu (cy*). Folder is ignored.
        vs = [v.strip() for v in voices.split(",") if v.strip()]
        for d, f in (("tonepairs", "zh6"), ("stratagems", "s36"), ("chengyu", "cy")):
            asyncio.run(main(d, f, vs))
        sys.exit(0)
    asyncio.run(main(deck, folder, [v.strip() for v in voices.split(",") if v.strip()], only))
