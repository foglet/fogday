#!/usr/bin/env python3
"""Taiwanese (Hokkien) recordings for Tone Pairs cards tagged #nan (e.g. 歹势 | pháinn-sè | ... #tw #nan).

Azure has no Hokkien voice, so these cards play the human recording from the Ministry of Education's
Dictionary of Frequently-Used Taiwan Taigi (教育部臺灣台語常用詞辭典, sutian.moe.edu.tw), licensed CC BY-ND 3.0 TW:
the file is copied unchanged and credited on the Tone Pairs Info page.

For each #nan card in colloquial.json / glossary.json with no clip in assets/echo/nan/, it looks the word up in the
dictionary's open data (kautian.ods: its id, matching the card's Tâi-lô when there are several readings), downloads
https://sutian.moe.edu.tw/media/senn/mp3/imtong/subak/<folder>/<id>.mp3 and saves it as
assets/echo/nan/<word>.<tâi-lô>.MOE.mp3. Problems go to assets/echo/nan/taigi_audio.log (logs need sign-in on Actions).
Run from the repo root (the 口语 workflow does, before building)."""
import json, re, sys, unicodedata, urllib.request, zipfile, io
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
HERE = ROOT / "zhcy/tone/_build"
OUT = ROOT / "assets/echo/nan"
ODS = "https://sutian.moe.edu.tw/media/senn/ods/kautian.ods"
MP3 = "https://sutian.moe.edu.tw/media/senn/mp3/imtong/subak/{f}/{id}.mp3"
UA = {"User-Agent": "fogday.com Tone Pairs (github.com/foglet/fogday)"}
NS = {"table": "urn:oasis:names:tc:opendocument:xmlns:table:1.0",
      "text": "urn:oasis:names:tc:opendocument:xmlns:text:1.0"}
T = "{%s}" % NS["table"]
log = []


def get(url, timeout=120):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.read()


def sheets(data):
    """Yield (sheet name, rows) from an .ods, rows as lists of cell text (repeated cells expanded, capped)."""
    z = zipfile.ZipFile(io.BytesIO(data))
    with z.open("content.xml") as f:
        name, rows = None, []
        for ev, el in ET.iterparse(f, events=("start", "end")):
            if ev == "start" and el.tag == T + "table":
                name, rows = el.get(T + "name"), []
            elif ev == "end" and el.tag == T + "table-row":
                row = []
                for c in el:
                    if c.tag not in (T + "table-cell", T + "covered-table-cell"):
                        continue
                    txt = "".join(c.itertext()).strip()
                    row += [txt] * min(int(c.get(T + "number-columns-repeated", "1")), 64)
                while row and not row[-1]:
                    row.pop()
                if row:
                    rows.append(row)
                el.clear()
            elif ev == "end" and el.tag == T + "table":
                yield name, rows


def norm(t):
    return unicodedata.normalize("NFC", (t or "").strip().lower())


def main():
    cards = []
    for d in ("colloquial", "glossary"):
        f = HERE / f"{d}.json"
        if f.exists():
            cards += [w for w in json.loads(f.read_text(encoding="utf-8")) if "nan" in (w.get("tags") or [])]
    OUT.mkdir(parents=True, exist_ok=True)
    have = {unicodedata.normalize("NFC", p.name).split(".")[0] for p in OUT.glob("*.mp3")}
    try:
        from opencc import OpenCC
        trad = OpenCC("s2twp").convert
    except Exception:
        trad = lambda x: x
    todo = [w for w in cards if w["w"] not in have and trad(w["w"]) not in have]
    if not todo:
        print("taigi: every #nan card has a recording")
        return
    print("taigi: looking up", " ".join(w["w"] for w in todo))
    index = {}   # 漢字 -> [(id, tâi-lô)]
    for name, rows in sheets(get(ODS, 300)):
        if not rows:
            continue
        if name != "詞目":   # the headword sheet; the others (例句, 又唸作 …) reuse the same column names
            continue
        head = rows[0]
        hz = next((i for i, h in enumerate(head) if h == "漢字"), None)
        rid = next((i for i, h in enumerate(head) if h in ("詞目id", "詞目ID", "id", "ID")), None)
        lo = next((i for i, h in enumerate(head) if "羅馬字" in h and "音檔" not in h), None)
        af = next((i for i, h in enumerate(head) if "音檔" in h), None)   # 羅馬字音檔檔名: the recording's file name
        if hz is None or rid is None:
            continue
        log.append(f"sheet {name}: columns {head[:8]}")
        for r in rows[1:]:
            if len(r) > max(hz, rid):
                index.setdefault(r[hz], []).append((r[rid], r[lo] if lo is not None and lo < len(r) else "",
                                                    r[af] if af is not None and af < len(r) else ""))
    if not index:
        log.append("no sheet with 漢字 and 詞目id columns found")
    for w in todo:
        tw = trad(w["w"])
        hits = index.get(tw) or index.get(w["w"]) or []
        hit = next((h for h in hits if norm(h[1]) == norm(w["p"])), hits[0] if hits else None)
        if not hit:
            log.append(f"{w['w']}: not in the dictionary")
            continue
        log.append(f"{w['w']}: entry {hit}")
        sid = re.sub(r"\D", "", hit[0])
        names = [re.sub(r"\.mp3$", "", n.strip()) for n in re.split(r"[,、;；\s]+", hit[2]) if n.strip()]
        names = [x for n in names for x in (n, n.split("(")[0])] + [sid]   # "1093(1)": the file is subak/1/1093.mp3
        tries = []
        for n in dict.fromkeys(x for x in names if x):
            num = re.sub(r"\D", "", n.split("(")[0]) or "0"
            tries += [MP3.format(f=f, id=n) for f in dict.fromkeys([str(int(num) // 1000), "0"])]
        data = None
        for url in dict.fromkeys(tries):
            try:
                data = get(url)
                if len(data) > 512:
                    break
            except Exception as e:
                log.append(f"{w['w']}: {url}: {e}")
                data = None
        if not data or len(data) <= 512:
            continue
        dest = OUT / f"{w['w']}.{w['p']}.MOE.mp3"
        dest.write_bytes(data)
        print(f"taigi: {w['w']} {hit[1]} (id {sid}) -> {dest.relative_to(ROOT)} ({len(data)} bytes)")
    if log:
        (OUT / "taigi_audio.log").write_text("\n".join(log) + "\n", encoding="utf-8")
        print("\n".join(log))


if __name__ == "__main__":
    try:
        main()
    except Exception as e:   # never stop the 口语 rebuild over this
        OUT.mkdir(parents=True, exist_ok=True)
        (OUT / "taigi_audio.log").write_text(f"failed: {e!r}\n" + "\n".join(log) + "\n", encoding="utf-8")
        print("taigi: failed:", e, file=sys.stderr)
