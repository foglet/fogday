"""Inline the data into template.html and write ../index.html.

Traditional Chinese is generated here with OpenCC (s2tw: Taiwan standard characters, no vocabulary swaps):
  pip install opencc
Each record gets a "t" object holding only the fields whose traditional form differs.
The template's Simplified UI strings (between /*ZH*/ and /*ZHEND*/) are converted into the zht block.
"""
import json, pathlib, re
import opencc
import seal
seal.guard("zhcy/index.html")   # stop if the built page was edited by hand (seal.py)

cc = opencc.OpenCC("s2tw")
root = pathlib.Path(__file__).parent

def trad(rec, keys):
    t = {}
    for k in keys:
        v = rec.get(k)
        if v:
            tv = cc.convert(v)
            if tv != v:
                t[k] = tv
    if t:
        rec["t"] = t

data = json.loads((root / "data/chengyu.json").read_text(encoding="utf-8"))

# Pinyin fixes for the chengyu dataset (typos, and tone changes written into some entries): data/pinyin-fixes.json,
# characters -> corrected pinyin in dictionary tones (一 yī, 不 bù). The page then shows the spoken tones separately.
fixes = json.loads((root / "data/pinyin-fixes.json").read_text(encoding="utf-8"))
for r in data:
    if r["e"] in fixes:
        r["p"] = fixes[r["e"]]

# Tone sandhi: how a phrase is said when it differs from its dictionary tones. 3rd + 3rd -> 2nd + 3rd (a four-character
# chengyu is two words: inside each first, then across the middle); 一 yī -> yí before a 4th tone, yì before others;
# 不 bù -> bú before a 4th tone. 一 keeps yī where it is a number set against another (独一无二, 举一反三, 杀一儆百).
import unicodedata
MARK = {1: "̄", 2: "́", 3: "̌", 4: "̀"}
KEEP_YI = {"独一无二", "举一反三", "杀一儆百"}
def tone_of(s):
    d = unicodedata.normalize("NFD", s)
    return next((t for t, m in MARK.items() if m in d), 0)
def retone(s, t):
    d = unicodedata.normalize("NFD", s)
    for m in MARK.values():
        d = d.replace(m, "")
    base = unicodedata.normalize("NFC", d); low = base.lower(); i = None
    for v in "ae":
        if v in low:
            i = low.index(v); break
    if i is None and "ou" in low:
        i = low.index("o")
    if i is None:
        i = max(k for k, c in enumerate(low) if c in "iouü")
    return unicodedata.normalize("NFC", base[:i + 1] + MARK[t] + base[i + 1:])
def spoken(chars, p):
    syl = [s for s in re.split(r"[\s，,()（）]+", p) if s]
    ch = [c for c in chars if "㐀" <= c <= "鿿"]
    if len(ch) != len(syl):
        return None
    t = [tone_of(s) for s in syl]; o = list(t); n = len(t)
    pairs = [(0, 1), (2, 3), (1, 2)] if n == 4 else [(i, i + 1) for i in range(n - 1)]
    for i, j in pairs:   # 3-3: uses the tones as changed so far
        if o[i] == 3 and o[j] == 3:
            o[i] = 2
    if "".join(ch) not in KEEP_YI:
        for i in range(n - 1):
            if ch[i] == "一" and t[i] == 1 and t[i + 1]:
                o[i] = 2 if t[i + 1] == 4 else 4
    for i in range(n - 1):
        if ch[i] == "不" and t[i] == 4 and t[i + 1] == 4:
            o[i] = 2
    if o == t:
        return None
    return " ".join(retone(s, o[k]) if o[k] != t[k] else s for k, s in enumerate(syl))
sandhi = {}
for r in data:
    sp = spoken(r["e"], r["p"])
    if sp:
        sandhi[re.sub(r"[^㐀-鿿]", "", r["e"])] = sp
for x in json.loads((root / "data/stratagems.json").read_text(encoding="utf-8"))["items"]:
    sp = spoken(x[0], x[1])
    if sp:
        sandhi[re.sub(r"[^㐀-鿿]", "", x[0])] = sp
for r in data:
    trad(r, ["e", "zh", "o", "syn", "ant"])

s36 = json.loads((root / "data/stratagems.json").read_text(encoding="utf-8"))
s36["itemsT"] = [[cc.convert(x[0]), cc.convert(x[4])] for x in s36["items"]]
for c in s36["chapters"]:
    c["zht"] = cc.convert(c["zh"]); c["numt"] = cc.convert(c["num"])

# Recorded voices for the stratagems: every MP3 in assets/echo/s36/, grouped by its leading characters
# (made by zhcy/tone/_build/tts.py, Actions tab → Make tone audio, deck "stratagems", folder s36).
import unicodedata
audio36 = {}
for f in sorted((root.parents[1] / "assets/echo/s36").glob("*.mp3")):
    m = re.match(r"[\u3400-\u9fff]+", unicodedata.normalize("NFC", f.name))
    if m and f.stat().st_size >= 512:
        audio36.setdefault(m.group(0), []).append(f.name)
# Recorded voices for the chengyu: assets/echo/cy1, cy2, ... (deck "chengyu", folder "cy"); values are "cyN/<file>".
audiocy = {}
for d in sorted((root.parents[1] / "assets/echo").glob("cy[0-9]*"), key=lambda d: int(d.name[2:])):
    for f in sorted(d.glob("*.mp3")):
        m = re.match(r"[\u3400-\u9fff]+", unicodedata.normalize("NFC", f.name))
        if m and f.stat().st_size >= 512:
            audiocy.setdefault(m.group(0), []).append(d.name + "/" + f.name)

# Example sentences on a card (chengyu_ex.json, 2026-12-19: [{"w", "ex": [[zh, pinyin, en], …]}]). Voiced with the
# Tone Pairs sentences into assets/echo/px (two voices, a bookmark per character; tts.py psentences). Each line:
# [zh, traditional, pinyin, en, clips "px/<file>", timings per clip or null]. The 1,015 data is not touched.
cex = {}
EXF = root / "chengyu_ex.json"
if EXF.exists():
    PX = root.parents[1] / "assets/echo/px"
    pxclip = {}
    for f in sorted(PX.glob("*.mp3")):
        n = unicodedata.normalize("NFC", f.name)
        if f.stat().st_size >= 512:
            pxclip.setdefault(n.split(".")[0], []).append(n)
    tim = json.loads((PX / "_timing.json").read_text(encoding="utf-8")) if (PX / "_timing.json").exists() else {}
    for x in json.loads(EXF.read_text(encoding="utf-8")):
        for zh, py, en in x["ex"]:
            cl = pxclip.get(re.sub(r"[^\u3400-\u9fff]", "", zh), [])
            if not cl:
                print("chengyu sentence: no recording yet:", zh)
            cex.setdefault(x["w"], []).append([zh, cc.convert(zh), py, en, ["px/" + c for c in cl], [tim.get(c) for c in cl]])

# Related terms, a row under a card's meaning (zhcy/_build/related.py, both ways). Each: [simplified, traditional,
# link, kind ≈/≠/""]; link: "#词" or "#36-n" on this page, else "tone/#w=词" (a Tone Pairs card).
from related import graph
cyk = {re.sub(r"[^\u3400-\u9fff]", "", r["e"]) for r in data}
s36k = {x[0]: i + 1 for i, x in enumerate(s36["items"])}
tonek = set()
for p in (root.parent / "tone" / "_build").glob("*.json"):
    try:
        d = json.loads(p.read_text(encoding="utf-8"))
    except ValueError:
        continue
    if isinstance(d, list):
        tonek |= {w["w"] for w in d if isinstance(w, dict) and isinstance(w.get("w"), str)}
def rel_href(k):
    if k in cyk: return "#" + k
    if k in s36k: return f"#36-{s36k[k]}"
    if k in tonek: return "tone/#w=" + k
    raise SystemExit(f"related: {k} is not a chengyu, a stratagem or a Tone Pairs card")
rel = {a: [[b, cc.convert(b), rel_href(b), m] for b, m in bs] for a, bs in graph().items() if a in cyk or a in s36k}
# The single card also shows the dataset's 近义 (≈) and 反义 (≠) for a chengyu or stratagem, after the related terms,
# the same lists as the Meaning view. A term not on the site shows as plain text (link null).
_hz = lambda x: re.sub(r"[^\u3400-\u9fff]", "", x)
for r in data:
    a = _hz(r["e"])
    if a not in cyk and a not in s36k:
        continue
    for f, m in (("syn", "≈"), ("ant", "≠")):
        for b in [_hz(x) for x in (r.get(f) or "").split("、")]:
            if b and b != a and b not in [x[0] for x in rel.get(a, [])]:
                href = rel_href(b) if (b in cyk or b in s36k or b in tonek) else None
                rel.setdefault(a, []).append([b, cc.convert(b), href, m])

def js(o):
    return (json.dumps(o, ensure_ascii=False, separators=(",", ":"))
            .replace("</", "<\\/").replace("\u2014", "\\u2014").replace("\u2013", "\\u2013"))

html = (root / "template.html").read_text(encoding="utf-8")
m = re.search(r"/\*ZH\*/(.*?)/\*ZHEND\*/", html, re.S)
zht = cc.convert(m.group(1)).replace("zh: {", "zht: {", 1)
html = html.replace("/*ZHT*/", zht.strip() + ",")
html = html.replace("/*REL*/{}", js(rel)).replace("/*DATA*/[]", js(data)).replace("/*S36*/{}", js(s36)).replace("/*S36AUDIO*/{}", js(audio36)).replace("/*CYAUDIO*/{}", js(audiocy)).replace("/*SANDHI*/{}", js(sandhi)).replace("/*CEX*/{}", js(cex))
(root.parent / "index.html").write_text(seal.seal(html), encoding="utf-8")
print("wrote", root.parent / "index.html", len(html.encode()), "bytes,", len(data), "chengyu,",
      sum(map(len, audio36.values())), "stratagem clips for", len(audio36), "stratagems,", sum(map(len, audiocy.values())), "chengyu clips for", len(audiocy), "chengyu")
