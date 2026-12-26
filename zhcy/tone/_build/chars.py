"""zhcy/tone/chars.json: character data for the Search modes other than 拼 (部 radical, 旁 phonetic, 频 frequency,
⿰ structure, 笔 strokes, ㄅ zhuyin). One entry per character used anywhere on Tone Pairs, the chengyu page or the
36 Stratagems, simplified and traditional. Search loads it the first time a mode other than 拼 is picked.

Sources (nothing is filled in by hand; a character a source lacks stays empty for that mode):
  Radical and residual strokes        Unicode Unihan kRSUnicode (npm unicode-han-radical-stroke)
  Total strokes                        Make Me a Hanzi stroke data (mainland counts for simplified: 之 3, 以 4);
                                       Unihan kTotalStrokes (之 4, 以 5) only where Make Me a Hanzi lacks the character
  Simplified radical forms (讠 for 言)  Unicode CJKRadicals.txt (unicode-org/unicodetools)
  Radical form as written (氵 for 水)   Make Me a Hanzi dictionary.txt `radical`, used only when Unihan agrees on
                                       the radical number
  Structure (⿰ ⿱ …)                   CHISE IDS via cjkvi-ids ids.txt (every Chinese (G/T or untagged) sequence,
                                       so a character can have more than one); Make Me a Hanzi decomposition
                                       when ids.txt has none
  Phonetic component                   Make Me a Hanzi etymology (pictophonetic characters only)
  Frequency                            SUBTLEX-CH (Cai & Brysbaert 2010) CHR and WF lists (simplified only; a
                                       traditional character or word is ranked by its simplified form: the one the site pairs it with, else Unihan's, and
                                       flagged so)
  Tile reading (pinyin under a tile)   Make Me a Hanzi `pinyin`, first reading
  Zhuyin syllables                     pypinyin's bopomofo converter (every Mandarin syllable it knows)

chars.json: {"r": {Kangxi number: [radical ideograph, its strokes, simplified form]}, "c": {character: [radical number,
residual strokes, total strokes, radical as written, [IDS…], phonetic, SUBTLEX-CH rank (0 = none), 1 if ranked by its
simplified form / that form if it is shared, pinyin]}, "w": {card: SUBTLEX-CH word rank}, "zy": {zhuyin: pinyin},
"h": hash of the card list}.

Usage: python3 zhcy/tone/_build/chars.py [--force]
build.py calls update() on every build: it does nothing unless a character or card is missing from chars.json, and
then downloads the sources (GitHub raw + npm, cached in /tmp/zhcy-chars-src) and rewrites the file. With no network
it prints a warning and the page keeps the old file (new characters just don't show in those modes yet).
"""
import hashlib, json, re, subprocess, sys, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent.parent
OUT = HERE.parent / "chars.json"
SRC = Path("/tmp/zhcy-chars-src")
DECK_FILES = ["words", "snacks", "seafood", "boba", "flip", "cities", "lotus", "colloquial", "glossary", "fifty", "health", "tea", "gaming", "films", "double", "opposites", "lion"]
URLS = {
    "dictionary.txt": "https://raw.githubusercontent.com/skishore/makemeahanzi/master/dictionary.txt",
    "ids.txt": "https://raw.githubusercontent.com/cjkvi/cjkvi-ids/master/ids.txt",
    "CJKRadicals.txt": "https://raw.githubusercontent.com/unicode-org/unicodetools/main/unicodetools/data/ucd/dev/CJKRadicals.txt",
    "SUBTLEX-CH-CHR.json": "https://raw.githubusercontent.com/leonsilicon/subtlex-ch-chr/main/SUBTLEX-CH-CHR.json",
    "SUBTLEX-CH-WF.json": "https://raw.githubusercontent.com/leonsilicon/subtlex-ch-wf/main/SUBTLEX-CH-WF.json",
}
NPM = ["unicode-han-radical-stroke@1.0.0", "unicode-simplified-traditional@1.0.0"]
IDC = set("⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺⿻")
HAN = re.compile(r"[㐀-鿿\U00020000-\U0003134f]")


SITE_S = {}   # traditional character -> the simplified characters the site pairs it with (線 -> 线)
SITE_T = set()   # every character the site writes in traditional text


def site():
    """Every character on the site, and every card / chengyu (for word frequency), from the deck files and cy.json."""
    chars, words = set(), {}
    pair = lambda a, b: len(a) == len(b) and [SITE_S.setdefault(t, set()).add(c) for c, t in zip(a, b) if c != t and HAN.match(c) and HAN.match(t)]
    for n in DECK_FILES:
        p = HERE / f"{n}.json"
        if not p.exists():
            continue
        for w in json.loads(p.read_text(encoding="utf-8")):
            for f in ("w", "hs", "ht"):
                chars.update(HAN.findall(w.get(f) or ""))
            words[w["w"]] = w.get("hs") or w["w"]
            pair(w.get("hs") or "", w.get("ht") or "")
            SITE_T.update(HAN.findall(w.get("ht") or ""))
    cy = HERE.parent / "cy.json"
    if cy.exists():
        j = json.loads(cy.read_text(encoding="utf-8"))
        for x in j["c"] + j["s"]:
            chars.update(HAN.findall(x[0] + x[1]))
            pair(x[0], x[1])
            SITE_T.update(HAN.findall(x[1]))
            k = "".join(HAN.findall(x[0]))
            words[k] = k
    return chars, words


def fetch():
    SRC.mkdir(parents=True, exist_ok=True)
    for f, u in URLS.items():
        if not (SRC / f).exists():
            urllib.request.urlretrieve(u, SRC / f)
    if not (SRC / "node_modules" / "unicode-simplified-traditional").exists():
        subprocess.run(["npm", "install", "--silent", "--no-save", "--prefix", str(SRC), *NPM], check=True)


def unihan(chars):
    """Unihan radical / residual / total strokes and simplified form per character, through the two npm packages."""
    js = """
import fs from 'fs'; import rs from 'unicode-han-radical-stroke'; import st from 'unicode-simplified-traditional';
const cs = JSON.parse(fs.readFileSync(0, 'utf8')); const out = {};
for (const c of cs){ const r = rs.getRadicalStroke(c.codePointAt(0));
  const sp = st.toSimplified(c);
  out[c] = [r ? r.radical : 0, r ? r.residualStrokes : 0, r ? r.totalStrokes : (rs.getTotalStrokes(c.codePointAt(0)) || 0), sp,
            [...sp].length === 1 ? st.getTraditionalVariants(sp.codePointAt(0)) || [] : []]; }
const rad = {}; for (let i = 1; i <= 214; i++){ const k = rs.getRadicalCharacter(i), e = k && rs.getEquivalentIdeograph(k.codePointAt(0));
  rad[i] = [e || k || '', e ? rs.getTotalStrokes(e.codePointAt(0)) || 0 : 0]; }
process.stdout.write(JSON.stringify({c: out, r: rad}));
"""
    p = SRC / "unihan.mjs"
    p.write_text(js, encoding="utf-8")
    r = subprocess.run(["node", str(p)], input=json.dumps(sorted(chars)), capture_output=True, text=True, check=True, cwd=SRC)
    return json.loads(r.stdout)


def zhuyin_table():
    from pypinyin.pinyin_dict import pinyin_dict
    from pypinyin.contrib.tone_convert import to_normal
    from pypinyin.style.bopomofo import BopomofoConverter
    bc, syl = BopomofoConverter(), set()
    for v in pinyin_dict.values():
        syl.update(v.split(","))
    out = {}
    for s in sorted(syl):
        n = to_normal(s).replace("ü", "v")
        if not re.fullmatch(r"[a-z]+", n) or n in ("m", "n", "ng", "hm", "hng", "ns", "ê"):
            continue
        z = bc.to_bopomofo(n).rstrip("˙")
        if z and re.fullmatch(r"[ㄅ-ㄯ]+", z):
            out.setdefault(z, n)   # first (alphabetical) spelling wins: lve before lue
    return out


def build(chars, words):
    fetch()
    U = unihan(chars)
    mm = {}
    for line in (SRC / "dictionary.txt").read_text(encoding="utf-8").splitlines():
        d = json.loads(line)
        mm[d["character"]] = d
    ids = {}
    for line in (SRC / "ids.txt").read_text(encoding="utf-8").splitlines():
        if line.startswith(("#", ";")) or "\t" not in line:
            continue
        f = line.split("\t")
        if len(f) < 3:
            continue
        seqs = []
        for s in f[2:]:
            m = re.match(r"^(.*?)(?:\[([A-Z]+)\])?$", s.strip())
            seq, tag = m.group(1), m.group(2)
            if tag and not set(tag) & set("GTH"):   # Chinese (mainland G, Taiwan T, Hong Kong H) or untagged only
                continue
            if seq and seq not in seqs:
                seqs.append(seq)
        ids[f[1]] = seqs
    simp_rad = {}   # Kangxi number -> simplified radical ideograph (CJKRadicals.txt, one apostrophe)
    for line in (SRC / "CJKRadicals.txt").read_text(encoding="utf-8").splitlines():
        m = re.match(r"^(\d+)'; [0-9A-F]*; ([0-9A-F]+)", line)
        if m:
            simp_rad[int(m.group(1))] = chr(int(m.group(2), 16))
    chr_rank = {d["Character"]: i + 1 for i, d in enumerate(json.loads((SRC / "SUBTLEX-CH-CHR.json").read_text(encoding="utf-8"))["data"])}
    wf_rank = {d["Word"]: i + 1 for i, d in enumerate(json.loads((SRC / "SUBTLEX-CH-WF.json").read_text(encoding="utf-8"))["data"])}
    rad_of = {c: U["c"][c][0] for c in U["c"]}

    C, diff, shared, gaps = {}, [], [], {k: [] for k in ("radical", "structure", "frequency", "strokes")}
    for c in sorted(chars):
        rad, res, tot, simp, tvs = U["c"][c]
        d = mm.get(c, {})
        form = ""
        if rad:
            # Make Me a Hanzi's radical as written (氵 忄 讠), only when Unihan files it under the same number.
            mr = d.get("radical") or ""
            if len(mr) == 1 and (_EXTRA.get(mr) == rad or mr == simp_rad.get(rad)):
                form = mr
        seqs = ids.get(c) or []
        if not seqs or all(not set(s) & IDC for s in seqs):
            md = d.get("decomposition") or ""
            if md and set(md) & IDC and "？" not in md:
                seqs = [md]
        ety = d.get("etymology") or {}
        ph = ety.get("phonetic") or "" if ety.get("type") == "pictophonetic" else ""
        if ph and not HAN.fullmatch(ph):
            ph = ""
        # SUBTLEX-CH is simplified text, so a traditional character takes its simplified form's rank (門 as 门),
        # flagged: the site's own simplified / traditional pairing first (線 -> 线; Unihan says 缐), else Unihan's.
        # When one simplified character stands for two traditional ones that both appear on the site (了 for 了 and
        # 瞭, 后 for 后 and 後), SUBTLEX-CH can't tell them apart: the traditional one gets no rank, and `via` names
        # the shared simplified form.
        ss = SITE_S.get(c, set())
        if len(ss) == 1:
            simp = next(iter(ss))
        if simp != c and len(simp) == 1 and chr_rank.get(simp):
            cands = (set(tvs) if simp == U["c"][c][3] else set()) | {t for t, v in SITE_S.items() if simp in v} | ({simp} if simp in SITE_T else set())
            if len(cands & SITE_T) > 1:
                rk, via = 0, simp
            else:
                rk, via = chr_rank[simp], 1
        else:
            rk, via = chr_rank.get(c, 0), 0
        # Total strokes: Make Me a Hanzi's stroke data (one entry per stroke of the glyph: mainland GB counts for
        # simplified characters, 之 3, 以 4, 成 6), else Unihan kTotalStrokes, which counts some characters the
        # Kangxi / Taiwan way (之 4, 以 5, 成 7). Residual strokes stay Unihan's (radical-index convention).
        if d.get("matches"):
            if len(d["matches"]) != tot:
                diff.append(c)
            tot = len(d["matches"])
        C[c] = [rad, res, tot, form, seqs, ph, rk, via, (d.get("pinyin") or [""])[0]]
        if not rad: gaps["radical"].append(c)
        if not seqs: gaps["structure"].append(c)
        if not rk and not via: gaps["frequency"].append(c)
        if isinstance(via, str): shared.append(c + "(" + via + ")")
        if not tot: gaps["strokes"].append(c)
    W = {}
    for k, s in words.items():
        r = wf_rank.get(s) or wf_rank.get(k)
        if r:
            W[k] = r
    R = {}
    for n, (ideo, strokes) in U["r"].items():
        R[n] = [ideo, strokes, simp_rad.get(int(n), "")]
    out = {"h": cards_hash(words), "_": "Character data for Search modes; see zhcy/tone/_build/chars.py for sources. Built from Unihan "
                "(Unicode License v3), CHISE IDS via cjkvi-ids (GPLv2), Make Me a Hanzi (LGPL / Arphic), SUBTLEX-CH "
                "(Cai & Brysbaert 2010).",
           "r": R, "c": C, "w": W, "zy": zhuyin_table()}
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"chars.json: {len(C)} characters, {len(W)}/{len(words)} cards with a SUBTLEX-CH word rank ({OUT.stat().st_size // 1024} KB)")
    if diff:
        print(f"  stroke count from Make Me a Hanzi where Unihan differs ({len(diff)}): {''.join(diff[:40])}{' …' if len(diff) > 40 else ''}")
    if shared:
        print(f"  no frequency rank, simplified form shared ({len(shared)}): {' '.join(shared)}")
    for k, v in gaps.items():
        if v:
            print(f"  no {k} data for {len(v)}: {''.join(v[:60])}{' …' if len(v) > 60 else ''}")


_EXTRA = {}   # Unihan radical number of each Make Me a Hanzi radical form


def cards_hash(words):
    return hashlib.sha1("\n".join(sorted(words)).encode()).hexdigest()[:12]


def update(force=False):
    chars, words = site()
    have = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"c": {}}
    missing = chars - set(have["c"])
    if not force and not missing and have.get("h") == cards_hash(words):
        return
    try:
        fetch()
        # Unihan radical numbers of Make Me a Hanzi's radical forms, for the "as written" check.
        mm_rads = set()
        for line in (SRC / "dictionary.txt").read_text(encoding="utf-8").splitlines():
            r = json.loads(line).get("radical")
            if r and len(r) == 1:
                mm_rads.add(r)
        _EXTRA.update({c: v[0] for c, v in unihan(mm_rads)["c"].items()})
        build(chars, words)
    except Exception as e:   # no network: keep the old file
        print(f"chars.json not refreshed ({len(missing)} new characters lack data): {e}", file=sys.stderr)


if __name__ == "__main__":
    update(force="--force" in sys.argv)
