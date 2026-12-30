#!/usr/bin/env python3
"""Build zhcy/tone/index.html (Tone Pairs).

The header, footer row and stylesheet are taken from zhcy/_build/template.html at build
time, so the tone page keeps the /zhcy look. The words come from words.json (from /zh20), the 點心 deck from snacks.json, the seafood deck (海鲜) from
seafood.json, the cities deck from cities.json, and the Yoyo 20 deck (yoyo.json) is a list of words.json words in Yoyo Chinese's chart order.
Audio: every MP3 in assets/echo/zh/, zh2/ and zh3/ is grouped by its leading word and inlined as a map.

Run from the repo root: python3 zhcy/tone/_build/build.py   (needs: pip install opencc pypinyin)
"""
import hashlib, json, re, sys, unicodedata
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "_build"))
import seal
import opencc
from pypinyin import load_single_dict
load_single_dict({ord("欸"): "ēi,ǎi,āi"})   # 欸 as said in Taiwan (很扯欸 hěn chě ēi); pypinyin's default reads āi

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent.parent
ZHCY = ROOT / "zhcy" / "_build" / "template.html"
# Audio folders under assets/echo/. GitHub caps a folder at 1000 files, so recordings are split across folders.
# zh22, zh23, zh24: the 反义 Opposites deck (opposites.json); its example sentences are in assets/echo/ox (not a word folder)
PX_DIRS = ["px", "px2", "px3", "px4"]   # example-sentence folders (not cards), filled in order
AUDIO_DIRS = ["zh", "zh2", "zh3", "zh4", "zh5", "zh6", "zh8", "zh9", "zh10", "zh11", "zh12", "zh13", "zh14", "zh15", "zh16", "zh17", "zh18", "zh19", "zh20", "zh21", "zh22", "zh23", "zh24", "zh25", "zh26", "zh27", "zh28", "zh29", "zh30", "zh31", "zh32", "zh33", "zh34", "zh35", "zh36", "zh37", "zh38", "zh39", "zh40", "zh41", "zh42", "zh43", "zh44", "zh45", "zh46", "zh47", "xx1", "q", "glossary", "nan"]   # zh42: the 點心 deck's newer words (snacks.json, 2026-12-28)   # zh41: the 电影 Films deck (films.json)   # zh40: the 游戏 Gaming deck (gaming.json)   # zh39: the 句式 Patterns deck (patterns.json, six voices)   # zh38: the 绕口令 deck (twister.json, six voices)   # zh37: 口语 overflow once zh34 fills (2026-12-15)   # zh35, zh36: 词汇 overflow once zh11 fills (2026-12-13)   # zh34: 口语 overflow once zh26 fills (2026-12-13)   # zh26: 口语 overflow once zh19 fills   # zh20, zh21: the 叠词 deck (double.json)   # zh19: 口语 voices once zh18 filled (558)   # zh18: 口语 voices once zh13 filled (969)   # zh17: boba voices once zh15 filled (931)   # zh15: boba voices once zh14 filled (589)   # zh14: Azure voices for the boba deck   # zh13: 口语 voices once zh9 filled (959)   # zh12: Azure voices for the 50 deck   # zh10: the flip deck (⇄)   # zh9: Azure voices for the 口语 deck   # q: the 口语 deck's own uploads   # nan: Taiwanese (Hokkien) recordings, from the MOE Taigi dictionary (taigi_audio.py)   # zh11: Azure voices for the 词汇 glossary deck   # glossary: its own uploads
AUDIO = ROOT / "assets" / "echo"
OUT = HERE.parent / "index.html"

# File names: the word (its leading Chinese characters), then optional pinyin, an optional time stamp and the voice.
# Separators vary (. , - _ space, or none), and so does the stamp: 20261125-091010, 20261129 104627, or just 161122.
#   飞机,fēijī-ondoku3_20261125-091010_cmn-CN-A.mp3   冰水.bīngshuǐ.161122_cmn-CN-A.mp3   冰水.bīngshuǐ161113_Xiaoyou.mp3
#   东莞 Dōngguǎn.20261129-104908_cmn-TW-A.mp3   上班,shàngbān.mp3   再見.zàijiàn.ondoku3_20261125-183659_HsiaoYu.tw.mp3
PAT = re.compile(
    r"^(?P<word>[\u3400-\u9fff\uf900-\ufaff]+)[\s.,_\-]*"
    r"(?P<py>[^\W\d_][^\s.,_\-\d]*?)?"
    r"(?:[\s.,_\-]*(?:[a-z]?ondoku3_)?(?:\d{8}[\s\-_]?\d{6}|\d{6}))?"
    r"(?:[\s.,_\-]+(?P<voice>[A-Za-z].*?))?\.mp3$",
    re.IGNORECASE,
)


GAME = ("M176,112H152a8,8,0,0,1,0-16h24a8,8,0,0,1,0,16ZM104,96H96V88a8,8,0,0,0-16,0v8H72a8,8,0,0,0,0,16h8v8a8,8,0,0,0,16,0v-8h8a8,8,0,0,0,0-16Z"
        "M241.48,200.65a36,36,0,0,1-54.94,4.81c-.12-.12-.24-.24-.35-.37L146.48,160h-37L69.81,205.09l-.35.37A36.08,36.08,0,0,1,44,216,36,36,0,0,1,8.56,173.75a.68.68,0,0,1,0-.14L24.93,89.52A59.88,59.88,0,0,1,83.89,40H172a60.08,60.08,0,0,1,59,49.25c0,.06,0,.12,0,.18l16.37,84.17a.68.68,0,0,1,0,.14A35.74,35.74,0,0,1,241.48,200.65Z"
        "M172,144a44,44,0,0,0,0-88H83.89A43.9,43.9,0,0,0,40.68,92.37l0,.13L24.3,176.59A20,20,0,0,0,58,194.3l41.92-47.59a8,8,0,0,1,6-2.71Zm59.7,32.59-8.74-45A60,60,0,0,1,172,160h-4.2L198,194.31a20.09,20.09,0,0,0,17.46,5.39,20,20,0,0,0,16.23-23.11Z")


BOWL = ("M224,112H32a8,8,0,0,0-8,8,104.35,104.35,0,0,0,56,92.28V216a16,16,0,0,0,16,16h64a16,16,0,0,0,16-16v-3.72A104.35,104.35,0,0,0,232,120,8,8,0,0,0,224,112Zm-59.34,88a8,8,0,0,0-4.66,7.27V216H96v-8.71A8,8,0,0,0,91.34,200a88.29,88.29,0,0,1-51-72H215.63A88.29,88.29,0,0,1,164.66,200ZM81.77,55c5.35-6.66,6.67-11.16,6.12-13.14-.42-1.49-2.41-2.26-2.43-2.26A8,8,0,0,1,88,24a8.11,8.11,0,0,1,2.38.36c1,.31,9.91,3.33,12.79,12.76,2.46,8.07-.55,17.45-8.94,27.89-5.35,6.66-6.67,11.16-6.12,13.14.42,1.49,2.37,2.24,2.39,2.25A8,8,0,0,1,88,96a8.11,8.11,0,0,1-2.38-.36c-1-.31-9.91-3.33-12.79-12.76C70.37,74.81,73.38,65.43,81.77,55Zm40,0c5.35-6.66,6.67-11.16,6.12-13.14-.42-1.49-2.41-2.26-2.43-2.26A8,8,0,0,1,128,24a8.11,8.11,0,0,1,2.38.36c1,.31,9.91,3.33,12.79,12.76,2.46,8.07-.55,17.45-8.94,27.89-5.35,6.66-6.67,11.16-6.12,13.14.42,1.49,2.37,2.24,2.39,2.25A8,8,0,0,1,128,96a8.11,8.11,0,0,1-2.38-.36c-1-.31-9.91-3.33-12.79-12.76C110.37,74.81,113.38,65.43,121.77,55Zm40,0c5.35-6.66,6.67-11.16,6.12-13.14-.42-1.49-2.41-2.26-2.43-2.26A8,8,0,0,1,168,24a8.11,8.11,0,0,1,2.38.36c1,.31,9.91,3.33,12.79,12.76,2.46,8.07-.55,17.45-8.94,27.89-5.35,6.66-6.67,11.16-6.12,13.14.42,1.49,2.37,2.24,2.39,2.25A8,8,0,0,1,168,96a8.11,8.11,0,0,1-2.38-.36c-1-.31-9.91-3.33-12.79-12.76C150.37,74.81,153.38,65.43,161.77,55Z")


# The boba deck's mark: Fogfish's boba cup, assets/svg/boba.svg. Only its outline (the black, cls-2 paths) is drawn, in
# the button's colour; the white fill paths are left out. Edit that file and rebuild to change the mark.
_BOBA_SVG = (ROOT / "assets" / "svg" / "boba.svg").read_text(encoding="utf-8")
BOBA_VB = re.search(r'viewBox="([^"]+)"', _BOBA_SVG).group(1)
BOBA = " ".join(m.group(1) for m in re.finditer(r'<path d="([^"]+)" class="cls-2"\s*/>', _BOBA_SVG))
# The cities deck's mark: the Temple of Heaven, assets/svg/templeHeaven.svg. Its black (cls-2) path is the outline with the
# white areas cut out; drawn alone in the button's colour, with a 4-unit stroke so the thin lines hold up at 24px.
_TEMPLE_SVG = (ROOT / "assets" / "svg" / "templeHeaven.svg").read_text(encoding="utf-8")
_tvb = [float(x) for x in re.search(r'viewBox="([^"]+)"', _TEMPLE_SVG).group(1).split()]
TEMPLE_VB = f"{_tvb[0] - 4:g} {_tvb[1] - 4:g} {_tvb[2] + 8:g} {_tvb[3] + 8:g}"   # room for the stroke
TEMPLE = " ".join(re.findall(r'<path d="([^"]+)" class="cls-2"', _TEMPLE_SVG))
if not TEMPLE:
    raise SystemExit("assets/svg/templeHeaven.svg: no cls-2 path found")
_TW_SVG = (ROOT / "assets" / "svg" / "twBear.svg").read_text(encoding="utf-8")
TW_VB = re.search(r'viewBox="([^"]+)"', _TW_SVG).group(1)   # the Taiwan deck's mark: the sitting Formosan black bear, assets/svg/twBear.svg
TW_BEAR = " ".join(re.findall(r' d="([^"]+)"', _TW_SVG))   # all its (black) paths as one, in the button's colour
if not TW_BEAR:
    raise SystemExit("assets/svg/twBear.svg: no paths found")
if not BOBA:
    raise SystemExit("assets/svg/boba.svg: no outline (class cls-2) paths found")

# Phosphor shrimp (regular): the seafood deck (海鲜).
SHRIMP = "M136,116a12,12,0,1,1,12,12A12,12,0,0,1,136,116Zm87.8-30.62A80.09,80.09,0,0,1,144,160H112a12,12,0,0,0,0,24h56a8,8,0,0,1,0,16H120v16h32a8,8,0,0,1,0,16H96A80,80,0,0,1,96,72H212a12,12,0,0,0,0-24H128a24,24,0,0,1-24-24,8,8,0,0,1,16,0,8,8,0,0,0,8,8h84a28,28,0,0,1,11.8,53.38Zm-173,111.91,33.22-23.73c0-.51,0-1,0-1.56a28,28,0,0,1,1-7.48L33,140.87a63.74,63.74,0,0,0,17.84,56.42Zm39-8.2L64.12,207.46A63.6,63.6,0,0,0,96,216h8V198.83A28.13,28.13,0,0,1,89.84,189.09ZM104,145.17V88H96a64.07,64.07,0,0,0-58.22,37.48l55.87,25.39A28,28,0,0,1,104,145.17ZM207.5,88H120v56h24A64.09,64.09,0,0,0,207.5,88Z"


# Phosphor swap (regular): the flip deck (flip.json), words whose two characters swap to make another word (蜜蜂 ⇄ 蜂蜜).
SWAP = "M224,48V152a16,16,0,0,1-16,16H99.31l10.35,10.34a8,8,0,0,1-11.32,11.32l-24-24a8,8,0,0,1,0-11.32l24-24a8,8,0,0,1,11.32,11.32L99.31,152H208V48H96v8a8,8,0,0,1-16,0V48A16,16,0,0,1,96,32H208A16,16,0,0,1,224,48ZM168,192a8,8,0,0,0-8,8v8H48V104H156.69l-10.35,10.34a8,8,0,0,0,11.32,11.32l24-24a8,8,0,0,0,0-11.32l-24-24a8,8,0,0,0-11.32,11.32L156.69,88H48a16,16,0,0,0-16,16V208a16,16,0,0,0,16,16H160a16,16,0,0,0,16-16v-8A8,8,0,0,0,168,192Z"


# Phosphor flower-lotus (regular): the lotus deck (lotus.json), welcoming Daoist, Buddhist and Confucian words.
LOTUS = "M245.83,121.63a15.53,15.53,0,0,0-9.52-7.33,73.51,73.51,0,0,0-22.17-2.22c4-19.85,1-35.55-2.06-44.86a16.15,16.15,0,0,0-18.79-10.88,85.53,85.53,0,0,0-28.55,12.12,94.58,94.58,0,0,0-27.11-33.25,16.05,16.05,0,0,0-19.26,0A94.48,94.48,0,0,0,91.26,68.46,85.53,85.53,0,0,0,62.71,56.34,16.15,16.15,0,0,0,43.92,67.22c-3,9.31-6,25-2.06,44.86a73.51,73.51,0,0,0-22.17,2.22,15.53,15.53,0,0,0-9.52,7.33,16,16,0,0,0-1.6,12.27c3.39,12.57,13.8,36.48,45.33,55.32S113.13,208,128.05,208s42.67,0,74-18.78c31.53-18.84,41.94-42.75,45.33-55.32A16,16,0,0,0,245.83,121.63ZM59.14,72.14a.2.2,0,0,1,.23-.15A70.43,70.43,0,0,1,85.18,83.66,118.65,118.65,0,0,0,80,119.17c0,18.74,3.77,34,9.11,46.28A123.59,123.59,0,0,1,69.57,140C51.55,108.62,55.3,84,59.14,72.14Zm3,103.35C35.47,159.57,26.82,140.05,24,129.7a59.82,59.82,0,0,1,22.5-1.17,129.08,129.08,0,0,0,9.15,19.41,142.28,142.28,0,0,0,34,39.56A114.92,114.92,0,0,1,62.1,175.49ZM128,190.4c-9.33-6.94-32-28.23-32-71.23C96,76.7,118.38,55.24,128,48c9.62,7.26,32,28.72,32,71.19C160,162.17,137.33,183.46,128,190.4ZM170.82,83.66A70.43,70.43,0,0,1,196.63,72a.2.2,0,0,1,.23.15C200.7,84,204.45,108.62,186.43,140a123.32,123.32,0,0,1-19.54,25.48c5.34-12.26,9.11-27.54,9.11-46.28A118.65,118.65,0,0,0,170.82,83.66ZM232,129.72c-2.77,10.25-11.4,29.81-38.09,45.77a114.92,114.92,0,0,1-27.55,12,142.28,142.28,0,0,0,34-39.56,129.08,129.08,0,0,0,9.15-19.41A59.69,59.69,0,0,1,232,129.71Z"


# Phosphor notebook (regular): the glossary deck (glossary.json).
NOTEBOOK = "M184,112a8,8,0,0,1-8,8H112a8,8,0,0,1,0-16h64A8,8,0,0,1,184,112Zm-8,24H112a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16Zm48-88V208a16,16,0,0,1-16,16H48a16,16,0,0,1-16-16V48A16,16,0,0,1,48,32H208A16,16,0,0,1,224,48ZM48,208H72V48H48Zm160,0V48H88V208H208Z"

# Phosphor sparkle (regular): the colloquial deck (colloquial.json), everyday spoken phrases.
# Phosphor meteor (regular): New, the 100 most recently added cards (added.json), last in the deck menu.
METEOR = "M96,120a40,40,0,1,0,40,40A40,40,0,0,0,96,120Zm0,64a24,24,0,1,1,24-24A24,24,0,0,1,96,184Zm125.66-61.66a8,8,0,0,1,0,11.32l-48,48a8,8,0,0,1-11.32-11.32l48-48A8,8,0,0,1,221.66,122.34ZM160,136a8,8,0,0,1-5.66-13.66l24-24a8,8,0,0,1,11.32,11.32l-24,24A8,8,0,0,1,160,136Zm69.66-66.34-16,16a8,8,0,0,1-11.32-11.32l16-16a8,8,0,0,1,11.32,11.32ZM122.34,90.34l72-72a8,8,0,1,1,11.32,11.32l-72,72a8,8,0,0,1-11.32-11.32ZM146.91,199.6a8,8,0,0,1,0,11.31A72,72,0,1,1,45.09,109.09l82.74-82.75a8,8,0,1,1,11.32,11.32L56.4,120.4a56,56,0,0,0,79.2,79.2A8,8,0,0,1,146.91,199.6Z"
# Phosphor waves (regular): the health deck (health.json), 保养 and acupressure points.
WAVES = "M222.16,177.25a8,8,0,0,1-1,11.25c-17.36,14.39-32.86,19.5-47,19.5-18.58,0-34.82-8.82-49.93-17-25.35-13.76-47.24-25.64-79.07.74a8,8,0,1,1-10.22-12.31c40.17-33.28,70.32-16.92,96.93-2.48,25.35,13.75,47.24,25.63,79.07-.74A8,8,0,0,1,222.16,177.25Zm-11.27-57c-31.83,26.38-53.72,14.5-79.07.74-26.61-14.43-56.76-30.79-96.93,2.49a8,8,0,0,0,10.22,12.31c31.83-26.38,53.72-14.5,79.07-.74,15.11,8.19,31.35,17,49.93,17,14.14,0,29.64-5.11,47-19.5a8,8,0,1,0-10.22-12.31ZM45.11,79.8c31.83-26.37,53.72-14.49,79.07-.74,15.11,8.2,31.35,17,49.93,17,14.14,0,29.64-5.12,47-19.5a8,8,0,1,0-10.22-12.31c-31.83,26.38-53.72,14.5-79.07.74C105.21,50.58,75.06,34.22,34.89,67.5A8,8,0,1,0,45.11,79.8Z"
# Joystick, Gentleface (gentleface.com, line-round), MIT, (c) 2026 Alexander Kiselev: the 游戏 Gaming deck (gaming.json, 2026-12-26).
JOYSTICK = "M12.5 10C12.641 10 12.759 10.048 12.856 10.144C12.952 10.241 13 10.359 13 10.5L13 13.5C13 13.641 12.952 13.759 12.856 13.856C12.759 13.952 12.641 14 12.5 14L2.5 14C2.359 14 2.241 13.952 2.144 13.856C2.048 13.759 2 13.641 2 13.5L2 10.5C2 10.359 2.048 10.241 2.144 10.144C2.241 10.048 2.359 10 2.5 10L3 10L3 8.5C3 8.359 3.048 8.241 3.144 8.144C3.241 8.048 3.359 8 3.5 8L5.5 8C5.641 8 5.759 8.048 5.856 8.144C5.952 8.241 6 8.359 6 8.5L6 10L7 10L7 5.95C6.857 5.921 6.717 5.879 6.58 5.824C6.259 5.697 5.976 5.512 5.732 5.268C5.488 5.024 5.303 4.741 5.176 4.42C5.059 4.125 5 3.818 5 3.5C5 3.182 5.059 2.875 5.176 2.58C5.303 2.259 5.488 1.976 5.732 1.732C5.976 1.488 6.259 1.303 6.58 1.176C6.875 1.059 7.182 1 7.5 1C7.818 1 8.125 1.059 8.42 1.176C8.741 1.303 9.024 1.488 9.268 1.732C9.512 1.976 9.697 2.259 9.824 2.58C9.941 2.875 10 3.182 10 3.5C10 3.818 9.941 4.125 9.824 4.42C9.697 4.741 9.512 5.024 9.268 5.268C9.024 5.512 8.741 5.697 8.42 5.824C8.283 5.879 8.142 5.921 8 5.95L8 10L12.5 10ZM6.439 4.561C6.586 4.707 6.755 4.818 6.948 4.895C7.125 4.965 7.309 5 7.5 5C7.691 5 7.875 4.965 8.052 4.895C8.245 4.818 8.414 4.707 8.561 4.561C8.707 4.414 8.818 4.245 8.895 4.052C8.965 3.875 9 3.691 9 3.5C9 3.309 8.965 3.125 8.895 2.948C8.818 2.755 8.707 2.586 8.561 2.439C8.414 2.293 8.245 2.182 8.052 2.105C7.875 2.035 7.691 2 7.5 2C7.309 2 7.125 2.035 6.948 2.105C6.755 2.182 6.586 2.293 6.439 2.439C6.293 2.586 6.182 2.755 6.105 2.948C6.035 3.125 6 3.309 6 3.5C6 3.691 6.035 3.875 6.105 4.052C6.182 4.245 6.293 4.414 6.439 4.561ZM4 9L4 10L5 10L5 9L4 9ZM12 11L3 11L3 13L12 13L12 11Z"
# Owl, Gentleface (gentleface.com/icons/owl, line-round), MIT, (c) 2026 Alexander Kiselev: the TC Lai deck (cards tagged tclai, 2026-12-30).
OWL = "M5.644 3.021C6.17 3.172 6.69 3.415 7.203 3.748C7.451 3.91 7.717 4.108 8 4.342C8.283 4.108 8.549 3.91 8.797 3.748C9.31 3.415 9.832 3.172 10.362 3.019C10.868 2.868 11.348 2.633 11.804 2.315C12.188 2.047 12.636 1.657 13.146 1.146C13.246 1.047 13.364 0.997 13.5 0.997C13.636 0.997 13.754 1.047 13.854 1.146C13.898 1.191 13.933 1.242 13.958 1.3C14.653 2.887 15 4.621 15 6.5C15 7.567 14.826 8.565 14.477 9.495C14.136 10.403 13.649 11.197 13.014 11.875C12.379 12.554 11.637 13.076 10.786 13.441C9.918 13.814 8.989 14 8 14C7.011 14 6.082 13.814 5.214 13.441C4.363 13.076 3.621 12.554 2.986 11.875C2.351 11.197 1.864 10.403 1.523 9.495C1.174 8.565 1 7.567 1 6.5C1 4.621 1.347 2.887 2.042 1.3C2.097 1.173 2.189 1.085 2.318 1.034C2.446 0.984 2.574 0.987 2.7 1.042C2.758 1.067 2.809 1.102 2.854 1.146C3.364 1.657 3.812 2.047 4.196 2.315C4.652 2.633 5.134 2.868 5.644 3.021ZM2.459 9.144C2.753 9.928 3.172 10.611 3.716 11.192C4.256 11.769 4.886 12.212 5.608 12.522C6.35 12.841 7.148 13 8 13C8.852 13 9.65 12.841 10.392 12.522C11.114 12.212 11.744 11.769 12.284 11.192C12.828 10.611 13.247 9.928 13.541 9.144C13.847 8.327 14 7.446 14 6.5C14 5.024 13.77 3.649 13.31 2.374C12.973 2.682 12.661 2.936 12.376 3.135C11.833 3.514 11.254 3.796 10.638 3.981C10.204 4.105 9.772 4.307 9.343 4.587C9.04 4.783 8.703 5.046 8.331 5.375C8.235 5.46 8.125 5.502 8 5.502C7.875 5.502 7.765 5.46 7.669 5.375C7.297 5.046 6.96 4.783 6.657 4.587C6.228 4.307 5.794 4.105 5.356 3.979C4.744 3.795 4.167 3.514 3.624 3.135C3.339 2.936 3.027 2.682 2.69 2.374C2.23 3.649 2 5.024 2 6.5C2 7.446 2.153 8.327 2.459 9.144ZM7.268 9.268C7.024 9.512 6.741 9.697 6.42 9.824C6.125 9.941 5.818 10 5.5 10C5.182 10 4.875 9.941 4.58 9.824C4.259 9.697 3.976 9.512 3.732 9.268C3.488 9.024 3.303 8.741 3.176 8.42C3.059 8.125 3 7.818 3 7.5C3 7.182 3.059 6.875 3.176 6.58C3.303 6.259 3.488 5.976 3.732 5.732C3.976 5.488 4.259 5.303 4.58 5.176C4.875 5.059 5.182 5 5.5 5C5.818 5 6.125 5.059 6.42 5.176C6.741 5.303 7.024 5.488 7.268 5.732C7.512 5.976 7.697 6.259 7.824 6.58C7.941 6.875 8 7.182 8 7.5C8 7.182 8.059 6.875 8.176 6.58C8.303 6.259 8.488 5.976 8.732 5.732C8.976 5.488 9.259 5.303 9.58 5.176C9.875 5.059 10.182 5 10.5 5C10.818 5 11.125 5.059 11.42 5.176C11.741 5.303 12.024 5.488 12.268 5.732C12.512 5.976 12.697 6.259 12.824 6.58C12.941 6.875 13 7.182 13 7.5C13 7.818 12.941 8.125 12.824 8.42C12.697 8.741 12.512 9.024 12.268 9.268C12.024 9.512 11.741 9.697 11.42 9.824C11.125 9.941 10.818 10 10.5 10C10.182 10 9.875 9.941 9.58 9.824C9.259 9.697 8.976 9.512 8.732 9.268C8.488 9.024 8.303 8.741 8.176 8.42C8.059 8.125 8 7.818 8 7.5C8 7.818 7.941 8.125 7.824 8.42C7.697 8.741 7.512 9.024 7.268 9.268ZM4.439 8.561C4.586 8.707 4.755 8.818 4.948 8.895C5.125 8.965 5.309 9 5.5 9C5.691 9 5.875 8.965 6.052 8.895C6.245 8.818 6.414 8.707 6.561 8.561C6.707 8.414 6.818 8.245 6.895 8.052C6.965 7.875 7 7.691 7 7.5C7 7.309 6.965 7.125 6.895 6.948C6.818 6.755 6.707 6.586 6.561 6.439C6.414 6.293 6.245 6.182 6.052 6.105C5.875 6.035 5.691 6 5.5 6C5.309 6 5.125 6.035 4.948 6.105C4.755 6.182 4.586 6.293 4.439 6.439C4.293 6.586 4.182 6.755 4.105 6.948C4.035 7.125 4 7.309 4 7.5C4 7.691 4.035 7.875 4.105 8.052C4.182 8.245 4.293 8.414 4.439 8.561ZM9.105 8.052C9.182 8.245 9.293 8.414 9.439 8.561C9.586 8.707 9.755 8.818 9.948 8.895C10.125 8.965 10.309 9 10.5 9C10.691 9 10.875 8.965 11.052 8.895C11.245 8.818 11.414 8.707 11.561 8.561C11.707 8.414 11.818 8.245 11.895 8.052C11.965 7.875 12 7.691 12 7.5C12 7.309 11.965 7.125 11.895 6.948C11.818 6.755 11.707 6.586 11.561 6.439C11.414 6.293 11.245 6.182 11.052 6.105C10.875 6.035 10.691 6 10.5 6C10.309 6 10.125 6.035 9.948 6.105C9.755 6.182 9.586 6.293 9.439 6.439C9.293 6.586 9.182 6.755 9.105 6.948C9.035 7.125 9 7.309 9 7.5C9 7.691 9.035 7.875 9.105 8.052ZM4.97 6.97C5.116 6.823 5.293 6.75 5.5 6.75C5.707 6.75 5.884 6.823 6.03 6.97C6.177 7.116 6.25 7.293 6.25 7.5L6.25 7.502C6.249 7.708 6.176 7.884 6.03 8.03C6.03 8.031 6.029 8.031 6.029 8.032C5.883 8.177 5.706 8.25 5.5 8.25C5.293 8.25 5.116 8.177 4.97 8.03C4.823 7.884 4.75 7.707 4.75 7.5C4.75 7.293 4.823 7.116 4.97 6.97ZM9.97 6.97C10.116 6.823 10.293 6.75 10.5 6.75C10.707 6.75 10.884 6.823 11.03 6.97C11.177 7.116 11.25 7.293 11.25 7.5C11.25 7.707 11.177 7.884 11.03 8.03C10.884 8.177 10.707 8.25 10.5 8.25C10.293 8.25 10.116 8.177 9.97 8.03C9.823 7.884 9.75 7.707 9.75 7.5C9.75 7.293 9.823 7.116 9.97 6.97ZM8 12C7.813 11.658 7.677 11.343 7.586 11.054C7.58 11.04 7.574 11.025 7.57 11.01C7.464 10.666 7.42 10.347 7.437 10.053L7.438 10.05L7.438 10.047C7.452 9.806 7.508 9.597 7.605 9.419C7.612 9.406 7.621 9.392 7.629 9.379C7.725 9.218 7.852 9.092 8 9C8.148 9.092 8.275 9.218 8.371 9.379C8.379 9.392 8.388 9.406 8.395 9.419C8.492 9.597 8.548 9.806 8.562 10.047L8.563 10.05L8.563 10.053C8.58 10.347 8.536 10.666 8.43 11.01C8.426 11.025 8.42 11.04 8.414 11.054C8.323 11.343 8.187 11.658 8 12Z"
# Director chair, Gentleface (gentleface.com/icons/director-chair, line-round), MIT, (c) 2026 Alexander Kiselev: the 电影 Films deck (films.json, 2026-12-26).
DIRECTOR = "M10.856 1.144C10.952 1.241 11 1.359 11 1.5L11 6L12.5 6C12.641 6 12.759 6.048 12.856 6.144C12.952 6.241 13 6.359 13 6.5C13 6.641 12.952 6.759 12.856 6.856C12.759 6.952 12.641 7 12.5 7L11 7L11 8.5C11 8.638 10.951 8.756 10.854 8.854L8.207 11.5L10.854 14.146C10.953 14.246 11.003 14.364 11.003 14.5C11.003 14.636 10.953 14.754 10.854 14.854C10.754 14.953 10.636 15.003 10.5 15.003C10.364 15.003 10.246 14.953 10.146 14.854L7.5 12.207L4.854 14.854C4.756 14.951 4.638 15 4.5 15C4.362 15 4.244 14.951 4.146 14.854C4.047 14.754 3.997 14.636 3.997 14.5C3.997 14.364 4.047 14.246 4.146 14.146L6.793 11.5L4.146 8.854C4.049 8.756 4 8.638 4 8.5L4 7L2.5 7C2.359 7 2.241 6.952 2.144 6.856C2.048 6.759 2 6.641 2 6.5C2 6.359 2.048 6.241 2.144 6.144C2.241 6.048 2.359 6 2.5 6L4 6L4 1.5C4 1.359 4.048 1.241 4.144 1.144C4.241 1.048 4.359 1 4.5 1L10.5 1C10.641 1 10.759 1.048 10.856 1.144ZM10 2L5 2L5 4L10 4L10 2ZM5 6L10 6L10 5L5 5L5 6ZM10 8L10 7L5 7L5 8L10 8ZM7.5 10.793L9.293 9L5.707 9L7.5 10.793Z"
# Phosphor leaf (regular): the 茶 Tea deck (tea.json), teas by name (鸭屎香 …).
LEAF = "M223.45,40.07a8,8,0,0,0-7.52-7.52C139.8,28.08,78.82,51,52.82,94a87.09,87.09,0,0,0-12.76,49c.57,15.92,5.21,32,13.79,47.85l-19.51,19.5a8,8,0,0,0,11.32,11.32l19.5-19.51C81,210.73,97.09,215.37,113,215.94q1.67.06,3.33.06A86.93,86.93,0,0,0,162,203.18C205,177.18,227.93,116.21,223.45,40.07ZM153.75,189.5c-22.75,13.78-49.68,14-76.71.77l88.63-88.62a8,8,0,0,0-11.32-11.32L65.73,179c-13.19-27-13-54,.77-76.71,22.09-36.47,74.6-56.44,141.31-54.06C210.2,114.89,190.22,167.41,153.75,189.5Z"
# Phosphor list (regular, the hamburger): the 格式 Frames deck (frames.json; was 句式 Patterns until 2026-12-18), A不A, A没A, A一A, ABA.
LIST = "M224,128a8,8,0,0,1-8,8H40a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128ZM40,72H216a8,8,0,0,0,0-16H40a8,8,0,0,0,0,16ZM216,184H40a8,8,0,0,0,0,16H216a8,8,0,0,0,0-16Z"
# Phosphor puzzle-piece (regular): the 句式 Patterns deck (patterns.json, 2026-12-18), everyday sentence patterns, one sentence each.
PUZZLE = "M220.27,158.54a8,8,0,0,0-7.7-.46,20,20,0,1,1,0-36.16A8,8,0,0,0,224,114.69V72a16,16,0,0,0-16-16H171.78a35.36,35.36,0,0,0,.22-4,36.11,36.11,0,0,0-11.36-26.24,36,36,0,0,0-60.55,23.62,36.56,36.56,0,0,0,.14,6.62H64A16,16,0,0,0,48,72v32.22a35.36,35.36,0,0,0-4-.22,36.12,36.12,0,0,0-26.24,11.36,35.7,35.7,0,0,0-9.69,27,36.08,36.08,0,0,0,33.31,33.6,35.68,35.68,0,0,0,6.62-.14V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V165.31A8,8,0,0,0,220.27,158.54ZM208,208H64V165.31a8,8,0,0,0-11.43-7.23,20,20,0,1,1,0-36.16A8,8,0,0,0,64,114.69V72h46.69a8,8,0,0,0,7.23-11.43,20,20,0,1,1,36.16,0A8,8,0,0,0,161.31,72H208v32.23a35.68,35.68,0,0,0-6.62-.14A36,36,0,0,0,204,176a35.36,35.36,0,0,0,4-.22Z"
# Phosphor paw-print (regular): the Lion deck (lion.json), 施氏食狮史 line by line, in the poem's order.
PAW = "M212,80a28,28,0,1,0,28,28A28,28,0,0,0,212,80Zm0,40a12,12,0,1,1,12-12A12,12,0,0,1,212,120ZM72,108a28,28,0,1,0-28,28A28,28,0,0,0,72,108ZM44,120a12,12,0,1,1,12-12A12,12,0,0,1,44,120ZM92,88A28,28,0,1,0,64,60,28,28,0,0,0,92,88Zm0-40A12,12,0,1,1,80,60,12,12,0,0,1,92,48Zm72,40a28,28,0,1,0-28-28A28,28,0,0,0,164,88Zm0-40a12,12,0,1,1-12,12A12,12,0,0,1,164,48Zm23.12,100.86a35.3,35.3,0,0,1-16.87-21.14,44,44,0,0,0-84.5,0A35.25,35.25,0,0,1,69,148.82,40,40,0,0,0,88,224a39.48,39.48,0,0,0,15.52-3.13,64.09,64.09,0,0,1,48.87,0,40,40,0,0,0,34.73-72ZM168,208a24,24,0,0,1-9.45-1.93,80.14,80.14,0,0,0-61.19,0,24,24,0,0,1-20.71-43.26,51.22,51.22,0,0,0,24.46-30.67,28,28,0,0,1,53.78,0,51.27,51.27,0,0,0,24.53,30.71A24,24,0,0,1,168,208Z"
# Phosphor tornado (regular): the 绕口令 Tongue Twisters deck (twister.json), line by line.
TORNADO = "M232,40a8,8,0,0,1-8,8H56a8,8,0,0,1,0-16H224A8,8,0,0,1,232,40ZM184,72a8,8,0,0,0-8-8H32a8,8,0,0,0,0,16H176A8,8,0,0,0,184,72Zm-16,32a8,8,0,0,0-8-8H56a8,8,0,0,0,0,16H160A8,8,0,0,0,168,104Zm16,32a8,8,0,0,0-8-8H88a8,8,0,0,0,0,16h88A8,8,0,0,0,184,136Zm0,24H120a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16Zm-24,32H128a8,8,0,0,0,0,16h32a8,8,0,0,0,0-16Zm-32,32H112a8,8,0,0,0,0,16h16a8,8,0,0,0,0-16Z"
# Phosphor yin-yang (regular): the 反义 Opposites deck (opposites.json), pairs of opposite words.
YINYANG = "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24ZM40,128a88.1,88.1,0,0,1,88-88,40,40,0,0,1,0,80A56,56,0,0,0,77.39,200,88,88,0,0,1,40,128Zm88,88a40,40,0,0,1,0-80,56,56,0,0,0,50.61-79.95A88,88,0,0,1,128,216Zm12-40a12,12,0,1,1-12-12A12,12,0,0,1,140,176ZM116,80a12,12,0,1,1,12,12A12,12,0,0,1,116,80Z"
# Phosphor smiley-x-eyes (regular): the 叠词 deck (double.json), doubled and echo words (AA, AAB, AABB, 乒乓).
SMILEY_X = "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm61.66-93.66a8,8,0,0,1-11.32,11.32L168,123.31l-10.34,10.35a8,8,0,0,1-11.32-11.32L156.69,112l-10.35-10.34a8,8,0,0,1,11.32-11.32L168,100.69l10.34-10.35a8,8,0,0,1,11.32,11.32L179.31,112Zm-80-20.68L99.31,112l10.35,10.34a8,8,0,0,1-11.32,11.32L88,123.31,77.66,133.66a8,8,0,0,1-11.32-11.32L76.69,112,66.34,101.66A8,8,0,0,1,77.66,90.34L88,100.69,98.34,90.34a8,8,0,0,1,11.32,11.32ZM140,180a12,12,0,1,1-12-12A12,12,0,0,1,140,180Z"
SPARKLE = "M197.58,129.06,146,110l-19-51.62a15.92,15.92,0,0,0-29.88,0L78,110l-51.62,19a15.92,15.92,0,0,0,0,29.88L78,178l19,51.62a15.92,15.92,0,0,0,29.88,0L146,178l51.62-19a15.92,15.92,0,0,0,0-29.88ZM137,164.22a8,8,0,0,0-4.74,4.74L112,223.85,91.78,169A8,8,0,0,0,87,164.22L32.15,144,87,123.78A8,8,0,0,0,91.78,119L112,64.15,132.22,119a8,8,0,0,0,4.74,4.74L191.85,144ZM144,40a8,8,0,0,1,8-8h16V16a8,8,0,0,1,16,0V32h16a8,8,0,0,1,0,16H184V64a8,8,0,0,1-16,0V48H152A8,8,0,0,1,144,40ZM248,88a8,8,0,0,1-8,8h-8v8a8,8,0,0,1-16,0V96h-8a8,8,0,0,1,0-16h8V72a8,8,0,0,1,16,0v8h8A8,8,0,0,1,248,88Z"


ROBOT = ("M200,48H136V16a8,8,0,0,0-16,0V48H56A32,32,0,0,0,24,80V192a32,32,0,0,0,32,32H200a32,32,0,0,0,32-32V80A32,32,0,0,0,200,48Zm16,144a16,16,0,0,1-16,16H56a16,16,0,0,1-16-16V80A16,16,0,0,1,56,64H200a16,16,0,0,1,16,16Zm-52-56H92a28,28,0,0,0,0,56h72a28,28,0,0,0,0-56Zm-24,16v24H116V152ZM80,164a12,12,0,0,1,12-12h8v24H92A12,12,0,0,1,80,164Zm84,12h-8V152h8a12,12,0,0,1,0,24ZM72,108a12,12,0,1,1,12,12A12,12,0,0,1,72,108Zm88,0a12,12,0,1,1,12,12A12,12,0,0,1,160,108Z")


def need(s, a):
    if s.count(a) != 1:
        raise SystemExit(f"zhcy template changed, cannot find exactly one: {a[:70]!r}")


def sub(s, a, b):
    need(s, a)
    return s.replace(a, b)


INFO_BTN = ""
def zhcy_parts():
    z = ZHCY.read_text(encoding="utf-8")
    style = z[z.index("<style>") + 7 : z.index("</style>")]
    style = style.replace("url(fonts/", "url(../fonts/")
    header = z[z.index('<header class="top"') : z.index("</header>") + 9]
    a0 = z.index('<div class="actions">')
    actions = z[a0 : z.index("</div>", z.index('id="star"')) + 6]

    # Header: the /zhcy header, unchanged. Its links lead back to the chengyu page (see template.html).
    # Header: the /zhcy header with the title Tone Pairs (as 36 mode shows Stratagems). The title refreshes Tone Pairs.
    header = sub(header, '<a class="seal-a" href="./" aria-label="Chengyu of the day, home" data-ta="home">',
                 '<a class="seal-a" href="./" aria-label="Tone Pairs, refresh">')
    # Page picker and swipe script know which page they are on; menu links point back up to /zhcy.
    header = sub(header, '<header class="top" data-pg="cy">', '<header class="top" data-pg="tone">')
    # Bottom-row swipe: Tone Pairs' snap row takes the swipe first. window.rowSwipe(dx) is true when the row scrolls
    # (any swipe left, or right when not at the start); otherwise a swipe right goes back to the chengyu page as before.
    header = sub(header, "if(axis !== 'x' || reduce.matches) return;",
                 "if(axis !== 'x' || reduce.matches || (window.rowSwipe && window.rowSwipe(dx))) return;")
    header = sub(header, "url = axis === 'x' && Math.abs(dx) > 50 ? dest(dx) : null;",
                 "url = axis === 'x' && Math.abs(dx) > 50 ? (window.rowSwipe && window.rowSwipe(dx) ? null : dest(dx)) : null;")
    # No bottom-row swipe off Tone Pairs: a swipe past either end of the row stays here.
    header = sub(header, "const dest = () => PG === 'tone' ? backUrl() : TONE;",
                 "const dest = () => PG === 'tone' ? null : TONE;   // Tone Pairs: no swipe back to Chengyu or 36")
    # (2026-12-22) No title menu here: the title is plain text, and 36 and Chengyu are decks in the 20 menu. The seal leads
    # back to the grid. /zhcy keeps its menu. Its markup and its half of the shared header script are cut out.
    def cut(h, a, b, new=""):   # from a up to (not including) b
        i = h.find(a); j = h.find(b, i + 1)
        if i < 0 or j < 0:
            raise SystemExit("zhcy template changed, cannot find the title menu: " + a[:60])
        return h[:i] + new + h[j:]
    header = cut(header, '<button class="pick" id="pick"', '<span class="ttl">', '<div class="pick" id="pick">\n        ')
    header = cut(header, '<svg class="ph caret"', '\n      <div class="pmenu"', '</div>')
    header = cut(header, '\n      <div class="pmenu"', '\n    </div>\n    <nav')
    header = cut(header, "  const btn = top.querySelector('#pick'), menu =", "  const reduce = matchMedia(")
    header = cut(header, "  function openMenu(last){", "  // Leaving for the other group")
    header = cut(header, "  menu.addEventListener('click', e => {", "  // Bottom row swipe.")
    header = sub(header, "if(!row || e.touches.length !== 1 || !menu.hidden){", "if(!row || e.touches.length !== 1){")
    if re.search(r"\bmenu\b|pmenu|\bbtn\b", re.sub(r"/\*.*?\*/|//[^\n]*", "", header[header.index("<script>"):], flags=re.S)):
        raise SystemExit("zhcy template changed, the title menu is still used in the header script")
    header = sub(header, '<b data-t="brand">Chengyu</b> <small lang="zh-Hans" class="sub" id="sub">每日成语</small>',
                 '<b>Tone Pairs</b> <small lang="zh-Hans" class="sub" id="sub">声调组合</small>')
    # Books icon (Phosphor books, as on fogday.com/cn-dr), left of the detective: here it opens Search across every deck.
    m = re.search(r'<button class="ibtn tab" id="bBooks"[^>]*>', header)
    if not m:
        raise SystemExit("zhcy template changed, cannot find the books button")
    header = header.replace(m.group(0),
        '<button class="ibtn tab" id="bFind" type="button" data-view="find" aria-controls="vFind" aria-label="Search" title="Search">')

    # (2026-12-21) Search shows the magnifying glass (Phosphor, regular), not the books; the Projects bento is gone.
    i = header.index('id="bFind"'); s0 = header.index("<svg", i); s1 = header.index("</svg>", s0) + 6
    header = header[:s0] + '<svg class="ph" viewBox="0 0 256 256" aria-hidden="true"><path d="M229.66,218.34l-50.07-50.06a88.11,88.11,0,1,0-11.31,11.31l50.06,50.07a8,8,0,0,0,11.32-11.32ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z"/></svg>' + header[s1:]
    # (2026-12-22) Ear Training (ear.js, a view of this page): the Phosphor ear, top right, just left of Search.
    i = header.index('<button class="ibtn tab" id="bFind"')
    header = header[:i] + '<button class="ibtn tab" id="bEar" type="button" data-view="ear" aria-controls="vEar" aria-label="Ear training" title="Ear training"><svg class="ph" viewBox="0 0 16 16" aria-hidden="true"><!-- waveform, Gentleface (gentleface.com), MIT, (c) 2026 Alexander Kiselev --><path d="M2.115 5.923C2.24 5.623 2.442 5.388 2.719 5.219C2.997 5.05 3.298 4.979 3.622 5.005C3.946 5.031 4.231 5.151 4.478 5.363C4.724 5.575 4.885 5.839 4.96 6.155L6.013 10.615C6.041 10.732 6.103 10.827 6.199 10.899C6.295 10.972 6.403 11.005 6.523 10.999C6.643 10.994 6.748 10.951 6.837 10.87C6.926 10.789 6.978 10.688 6.995 10.569L8.015 3.292C8.065 2.929 8.228 2.625 8.501 2.381C8.775 2.137 9.095 2.01 9.462 2.001C9.828 1.991 10.154 2.101 10.44 2.331C10.726 2.561 10.904 2.856 10.973 3.216L12.009 8.595C12.03 8.703 12.081 8.794 12.162 8.869C12.244 8.943 12.339 8.986 12.449 8.997C12.559 9.009 12.661 8.986 12.756 8.93C12.851 8.873 12.919 8.794 12.962 8.692L13.538 7.308C13.578 7.214 13.639 7.139 13.722 7.083C13.805 7.028 13.898 7 14 7L14.5 7C14.641 7 14.759 7.048 14.856 7.144C14.952 7.241 15 7.359 15 7.5C15 7.641 14.952 7.759 14.856 7.856C14.759 7.952 14.641 8 14.5 8L14.333 8L13.885 9.077C13.757 9.382 13.552 9.62 13.267 9.789C12.983 9.958 12.676 10.026 12.347 9.992C12.018 9.958 11.731 9.83 11.487 9.606C11.243 9.383 11.09 9.109 11.027 8.784L9.991 3.405C9.968 3.285 9.909 3.187 9.813 3.11C9.718 3.034 9.609 2.997 9.487 3C9.365 3.003 9.258 3.046 9.167 3.127C9.076 3.208 9.022 3.31 9.005 3.431L7.985 10.708C7.935 11.065 7.777 11.366 7.51 11.609C7.244 11.852 6.93 11.982 6.57 11.998C6.209 12.015 5.885 11.915 5.597 11.698C5.309 11.48 5.123 11.196 5.04 10.845L3.987 6.385C3.962 6.28 3.908 6.192 3.826 6.121C3.744 6.05 3.649 6.01 3.541 6.002C3.433 5.993 3.332 6.017 3.24 6.073C3.147 6.129 3.08 6.208 3.038 6.308L2.462 7.692C2.422 7.786 2.361 7.861 2.278 7.917C2.195 7.972 2.102 8 2 8L1.5 8C1.359 8 1.241 7.952 1.144 7.856C1.048 7.759 1 7.641 1 7.5C1 7.359 1.048 7.241 1.144 7.144C1.241 7.048 1.359 7 1.5 7L1.667 7L2.115 5.923Z"/></svg></button>\n      ' + header[i:]
    # (2026-12-21) About shows the Phosphor info icon, not the detective.
    i = header.index('id="bInfo"'); s0 = header.index("<svg", i); s1 = header.index("</svg>", s0) + 6
    header = header[:s0] + '<svg class="ph" viewBox="0 0 256 256" aria-hidden="true"><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm16-40a8,8,0,0,1-8,8,16,16,0,0,1-16-16V128a8,8,0,0,1,0-16,16,16,0,0,1,16,16v40A8,8,0,0,1,144,176ZM112,84a12,12,0,1,1,12,12A12,12,0,0,1,112,84Z"/></svg>' + header[s1:]
    # (2026-12-21) Info leaves the header: it sits at the top right of the Search screen, across from the SEARCH heading.
    m = re.search(r'\s*<button[^>]*id="bInfo".*?</button>', header, re.S)
    if not m:
        raise SystemExit("zhcy template changed, cannot find the info button")
    global INFO_BTN; INFO_BTN = m.group(0).strip(); header = header.replace(m.group(0), "", 1)
    m = re.search(r'\n\s*<a class="ibtn bento".*?</a>', header, re.S)
    if not m:
        raise SystemExit("zhcy template changed, cannot find the Projects bento")
    header = header.replace(m.group(0), "", 1)
    # Footer row: the 36 slot holds 20, the Yoyo 20 deck switch (Yoyo Chinese chart words); 發財 is the current page.
    # Footer row: the 36 slot holds the deck button. Taps cycle 中 (every word, the default) → Yoyo 20 → 點心 (bowl) → 海鲜 (shrimp) → cities
    # (Temple of Heaven) → 中; it shows the current deck's mark.
    # (2026-12-02) Layout: language · 拼注音 · 單 · deck · 聲 in the bottom row; the robot sits in the top row, left of speed.
    DECK_BTN = ('<button class="n36 nfc yoyo" id="yoyo" data-d="yoyo" type="button" aria-pressed="false" aria-label="Yoyo 20">'
                  '<span class="dk-yoyo">20</span><span class="dk-s36">36</span><span class="dk-fifty" aria-hidden="true"><svg viewBox="0 0 64 64" width="24" height="24" fill="currentColor"><rect x="6" y="6" width="52" height="52" rx="3" fill="none" stroke="currentColor" stroke-width="3"/><text x="32" y="28" text-anchor="middle" font-size="23">成</text><text x="32" y="51" text-anchor="middle" font-size="23">語</text></svg></span><svg class="ph dk-lotus" viewBox="0 0 256 256" aria-hidden="true"><path d="' + LOTUS + '"/></svg><svg class="ph dk-colloq" viewBox="0 0 256 256" aria-hidden="true"><path d="' + SPARKLE + '"/></svg><svg class="ph dk-glossary" viewBox="0 0 256 256" aria-hidden="true"><path d="' + NOTEBOOK + '"/></svg>'
                  '<svg class="ph dk-dimsum" viewBox="0 0 256 256" aria-hidden="true"><path d="' + BOWL + '"/></svg>'
                  '<svg class="ph dk-new" viewBox="0 0 256 256" aria-hidden="true"><path d="' + METEOR + '"/></svg>'
                  '<svg class="ph dk-health" viewBox="0 0 256 256" aria-hidden="true"><path d="' + WAVES + '"/></svg>'
                  '<svg class="ph dk-tea" viewBox="0 0 256 256" aria-hidden="true"><path d="' + LEAF + '"/></svg>'
                  '<svg class="ph dk-gaming" viewBox="0 0 16 16" aria-hidden="true"><path d="' + JOYSTICK + '"/></svg>'
                  '<svg class="ph dk-films" viewBox="0 0 16 16" aria-hidden="true"><path d="' + DIRECTOR + '"/></svg>'
                  '<svg class="ph dk-tclai" viewBox="0 0 16 16" aria-hidden="true"><path d="' + OWL + '"/></svg>'
                  '<svg class="ph dk-double" viewBox="0 0 256 256" aria-hidden="true"><path d="' + SMILEY_X + '"/></svg>'
                  '<svg class="ph dk-opposites" viewBox="0 0 256 256" aria-hidden="true"><path d="' + YINYANG + '"/></svg>'
                  '<svg class="ph dk-lion" viewBox="0 0 256 256" aria-hidden="true"><path d="' + PAW + '"/></svg>'
                  '<svg class="ph dk-twister" viewBox="0 0 256 256" aria-hidden="true"><path d="' + TORNADO + '"/></svg>'
                  '<svg class="ph dk-frames" viewBox="0 0 256 256" aria-hidden="true"><path d="' + LIST + '"/></svg>'
                  '<svg class="ph dk-patterns" viewBox="0 0 256 256" aria-hidden="true"><path d="' + PUZZLE + '"/></svg>'
                  '<svg class="ph dk-seafood" viewBox="0 0 256 256" aria-hidden="true"><path d="' + SHRIMP + '"/></svg>'
                  '<svg class="ph dk-boba" viewBox="' + BOBA_VB + '" aria-hidden="true"><path d="' + BOBA + '"/></svg>'
                  '<svg class="ph dk-tw" viewBox="' + TW_VB + '" aria-hidden="true"><path d="' + TW_BEAR + '"/></svg>'
                  '<svg class="ph dk-flip" viewBox="0 0 256 256" aria-hidden="true"><path d="' + SWAP + '"/></svg>'
                  '<svg class="ph dk-cities" viewBox="' + TEMPLE_VB + '" aria-hidden="true"><path fill-rule="evenodd" style="stroke:currentColor;stroke-width:4;stroke-linejoin:round" d="' + TEMPLE + '"/></svg></button>')
    # The 36 slot holds the readings menu button (2026-12-10): 調 alone; it opens #rpanel (調 拼 注音 義, any mix).
    actions = sub(actions, '<button class="n36" id="b36" type="button" aria-label="Thirty-Six Stratagems" data-ta="b36">36</button>',
        '<button class="n36 rd" id="rd" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="rpanel" aria-label="Readings" lang="zh-Hant">調</button>')
    # The language button (Phosphor translate, far left) stays as on /zhcy; Tone Pairs cycles EN, FR, ES, 简, 繁.
    if not re.search(r'<button class="ibtn lang" id="lang".*?</button>', actions, re.S):
        raise SystemExit("zhcy template changed, cannot find the language button")
    # 發財 slot toggles: 單 (opens the single word; the page opens on the grid) or the game controller (back to the grid).
    actions = sub(actions, '<a class="n36 nfc" id="bfc" href="tone/" lang="zh-Hant" aria-label="Tone practice" data-ta="bfc">發財</a>',
                  '<button class="n36 nfc dan" id="bfc" type="button" aria-controls="vHome" aria-label="Single word" lang="zh-Hant">單</button>')
    # The top row (play over the deck bowl, font chevron over the game controller, auto-play speaker over the empty
    # star slot) comes across as is; the Tone Pairs script wires it up.
    if 'id="trow"' not in actions:
        raise SystemExit("zhcy template changed, cannot find the top row (play, fonts, auto-play)")
    # Tone Pairs drops play (tapping the word does the same) and the auto-play speaker (swipes always play).
    # The font chevron keeps its own grid column, so nothing moves.
    # (The chengyu page has since dropped both too, so they may already be gone.)
    for bid in ("play", "auto"):
        m = re.search(r'\n\s*<button class="[^"]*" id="' + bid + r'".*?</button>', actions, re.S)
        if m:
            actions = actions.replace(m.group(0), "", 1)
    # The tone menu (聲) opens a panel like the font panel, in the same top row.
    actions = sub(actions, '<div class="fpanel" id="fpanel" inert>',
                  '<div class="fpanel tpanel" id="tpanel" inert><div class="fpin"><div class="tgrid" id="tgrid" role="group" aria-label="Tone pair"></div></div></div>\n'
                  '        <div class="fpanel dpanel" id="dpanel" inert><div class="fpin"><div class="dlist" id="dlist" role="group" aria-label="Decks"></div></div></div>\n'
                  '        <div class="fpanel rpanel" id="rpanel" inert><div class="fpin"><div class="rlist" id="rlist" role="menu" aria-label="Readings"></div></div></div>\n'
                  '        <div class="fpanel" id="fpanel" inert>')
    # 直 (vertical characters) sits in the top row, over 拼注音, next to 方 (accents).
    m = re.search(r'<button class="ibtn acc" id="acc".*?</button>', actions, re.S)
    if not m:
        raise SystemExit("zhcy template changed, cannot find the accent button")
    actions = actions.replace(m.group(0), m.group(0) +
        '\n        <button class="ibtn vrt" id="vrt" type="button" aria-pressed="false" aria-label="Vertical characters" hidden><span lang="zh-Hant">直</span></button>')
    # Copy's slot (fourth) holds the deck button.
    m = re.search(r'<button class="ibtn copy" id="copy".*?</button>', actions, re.S)
    if not m:
        raise SystemExit("zhcy template changed, cannot find the copy button")
    actions = actions.replace(m.group(0), DECK_BTN)
    # The robot (Phosphor): top row, over the deck button, left of speed. It plays every tone pair in random order.
    m = re.search(r'<button class="ibtn spd" id="spd".*?</button>', actions, re.S)
    if not m:
        raise SystemExit("zhcy template changed, cannot find the speed button")
    actions = actions.replace(m.group(0), m.group(0) +
        '\n        <button class="ibtn robot" id="robot" type="button" aria-pressed="false" aria-label="Play all tone pairs">'
        '<svg class="ph" viewBox="0 0 256 256" aria-hidden="true"><path d="' + ROBOT + '"/></svg></button>')
    # Tone pairs cannot be starred; the star's slot holds the tone menu button 聲 (shows the chosen pair).
    # Visible row: language, 拼注音, 單 or game controller, deck (中 / 20 / lotus / …), 聲.
    m = re.search(r'<button class="ibtn star" id="star".*?</button>', actions, re.S)
    if not m:
        raise SystemExit("zhcy template changed, cannot find the star button")
    actions = actions.replace(m.group(0),
        '<button class="n36 tnb" id="tnb" type="button" aria-expanded="false" aria-controls="tpanel" aria-label="Tone pairs: all"><svg class="tn4" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 6H9.5M15 8L21 3.5M2.5 16L6 20.5L9.5 16M15 16L21 20.5"/></svg></button>')
    # (2026-12-02) Snap row: one strip of ten, five on screen. It scrolls with the finger and settles on the nearest
    # icon. Main controls first (language, robot, 單, deck, 聲), then the settings, most used first (字 fonts in red,
    # 方 accents, 拼注音, 直 vertical, speed). A swipe right goes back to the chengyu page only with the row at its start.
    def take(bid):
        m = re.search(r'\s*<button class="[^"]*" id="' + bid + r'".*?</button>', box[0], re.S)
        if not m:
            raise SystemExit("cannot find footer button " + bid)
        box[0] = box[0].replace(m.group(0), "", 1)
        return m.group(0).strip()
    box = [actions]
    order = ("lang", "robot", "bfc", "yoyo", "tnb", "fchev", "acc", "rd", "vrt", "spd")
    btn = {k: take(k) for k in order}
    actions = box[0]
    btn["robot"] = btn["robot"].replace('class="ibtn robot"', 'class="ibtn copy robot"')
    btn["acc"] = btn["acc"].replace(' hidden>', '>')
    btn["vrt"] = btn["vrt"].replace(' hidden>', '>')
    btn["fchev"] = re.sub(r'<svg.*?</svg>', '<span lang="zh-Hant">字</span>', btn["fchev"], flags=re.S)
    strip = ('<div class="strip" id="strip"><div class="row10" id="row10">\n          '
             + "\n          ".join(btn[k] for k in order) + '\n      </div></div>')
    actions = sub(actions, '<hr class="rule">',
                  '<div class="rule audio-rule" role="separator"></div>\n      ' + strip)
    return style, header, actions




def clips():
    out = {}
    skipped = []
    for d in AUDIO_DIRS:
        for f in sorted((AUDIO / d).glob("*.mp3")):
            m = PAT.match(unicodedata.normalize("NFC", f.name))
            # A broken upload (e.g. a 1-byte file) cannot play; leave it out so its turn is never silent.
            if not m or f.stat().st_size < 512:
                skipped.append(f"{d}/{f.name}")
                continue
            # zh/ names stay bare (saved "heard" progress keys on them); other folders carry a prefix.
            out.setdefault(m.group("word").strip(), []).append(f.name if d == "zh" else f"{d}/{f.name}")
    return out, skipped


LOTUS_DIR = "zh8"
TONE_MARK = {"\u0304": 1, "\u0301": 2, "\u030c": 3, "\u0300": 4}
BPMF_MARK = {1: "", 2: "ˊ", 3: "ˇ", 4: "ˋ"}


def lotus_scan():
    """The lotus deck is whatever is recorded in assets/echo/zh8/: one card per word there, in lotus.json order, new
    words last. A card already in lotus.json keeps its entry (pinyin, zhuyin, meanings). A new word gets one made from
    its file name (pinyin and tones as recorded, zhuyin from pypinyin with those tones) and empty meanings to fill in.
    Words no longer in zh8 drop out. lotus.json is rewritten, so fonts.py and bpmf_font.py see the same words."""
    from pypinyin import pinyin, Style
    path = HERE / "lotus.json"
    old = {w["w"]: w for w in json.loads(path.read_text(encoding="utf-8"))} if path.exists() else {}
    found = {}
    for f in sorted((AUDIO / LOTUS_DIR).glob("*.mp3")):
        m = PAT.match(unicodedata.normalize("NFC", f.name))
        if m and m.group("word") not in found:
            found[m.group("word")] = unicodedata.normalize("NFC", m.group("py") or "")
    out, new, bad = [], [], []
    for k in [k for k in old if k in found] + [k for k in found if k not in old]:
        if k in old:
            out.append(old[k]); continue
        py = found[k]
        bare = [x[0] for x in pinyin(k, style=Style.NORMAL)]
        flat = "".join(c for c in unicodedata.normalize("NFD", py) if c.isalpha() and ord(c) < 128).lower()
        if not py or flat != "".join(bare):
            bad.append(f"{k} ({py or 'no pinyin in file name'})"); continue
        nfd, syl, i = unicodedata.normalize("NFD", py.replace("'", "")), [], 0
        for b in bare:   # cut the recorded pinyin into syllables, keeping its tone marks
            j, n = i, 0
            while n < len(b):
                if nfd[j].isalpha() and ord(nfd[j]) < 128: n += 1
                j += 1
            while j < len(nfd) and not (nfd[j].isalpha() and ord(nfd[j]) < 128): j += 1
            syl.append(unicodedata.normalize("NFC", nfd[i:j])); i = j
        tones = [next((t for c, t in TONE_MARK.items() if c in unicodedata.normalize("NFD", x)), 0) for x in syl]
        bp = [x[0].strip("ˊˇˋ˙") for x in pinyin(k, style=Style.BOPOMOFO)]
        z = ["˙" + b if t == 0 else b + BPMF_MARK[t] for b, t in zip(bp, tones)]
        out.append({"w": k, "p": py, "z": z, "s": syl, "en": "", "zh": k, "de": "", "es": "", "fr": ""})
        new.append(k)
    path.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    gone = [k for k in old if k not in found]
    if new:
        print("lotus: new from zh8 (add meanings in lotus.json, then run fonts.py and bpmf_font.py):", " ".join(new))
    if gone:
        print("lotus: no longer in zh8, dropped:", " ".join(gone))
    if bad:
        print("lotus: skipped, file-name pinyin does not match the word:", *bad)
    return out


PY_CHARS = re.compile(r"^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü' ]+$", re.I)


def num_tones(py):
    """zai4 lai2 → zài lái: numbered tones (1-5, v or u: for ü) become tone marks; marked pinyin passes through."""
    def one(m):
        syl, t = m.group(1).replace("v", "ü").replace("u:", "ü"), int(m.group(2))
        if t in (0, 5):
            return syl
        low = syl.lower()
        i = low.find("a") if "a" in low else low.find("e") if "e" in low else low.find("ou") if "ou" in low else \
            max(j for j, c in enumerate(low) if c in "iouü")
        return unicodedata.normalize("NFC", syl[:i + 1] + "\u0304\u0301\u030c\u0300"[t - 1] + syl[i + 1:])
    return re.sub(r"([a-zü:]+)([0-5])", one, py, flags=re.I)


def colloq_line(k, rest):
    """Pinyin and meaning from what follows the phrase, however the line is written: "| pinyin | meaning", a tab or two
    spaces, single spaces ("méi bìyào No need"), "(nà jiù hǎo) | meaning", numbered tones ("zai4 lai2"), or no pinyin.
    The third value is True when the line should be rewritten with tone marks (numbered, toneless or missing pinyin)."""
    from pypinyin import pinyin, Style
    bare = [x[0] for x in pinyin(k, style=Style.NORMAL)]
    bare_r = [("r" if ch == "儿" and i else b) for i, (ch, b) in enumerate(zip(k, bare))]   # erhua mid-phrase: 今儿 jīn r
    rest = rest.strip().lstrip("？！。，、?!.,|/ ")
    parts = re.split(r"\s*\|\s*|\t+|\s{2,}|\s+[—–]\s+", rest, maxsplit=1)
    cands = [(parts[0], parts[1] if len(parts) > 1 else "")]
    toks = rest.split()
    cands += [(" ".join(toks[:n]), " ".join(toks[n:])) for n in range(len(toks), 0, -1)]
    for raw, mean in cands:
        py = num_tones(raw.strip().strip("()（）").rstrip("?!.。？！"))
        if PY_CHARS.match(py) and (colloq_split(py, bare) or colloq_split(py, bare_r) or (k.endswith("儿") and py.lower().rstrip().endswith("r"))):
            toned = any(c in TONE_MARK for c in unicodedata.normalize("NFD", py))
            return (py if toned else ""), mean.strip(" |"), (not toned or re.search(r"[a-z][0-5]", raw, re.I) is not None)   # toneless ("Ni xi huan wo ma"): pypinyin's tones
    return "", rest.strip(" |"), True


def colloq_split(py, bare):
    """Cut written pinyin into the phrase's syllables (spacing free: "kěyǐ", "kě yǐ" and "Kě Yǐ" all work), keeping its
    tone marks; None when it doesn't spell the phrase."""
    nfd = unicodedata.normalize("NFD", py.replace("'", "").replace(" ", "").lower())
    bare = [b.replace("v", "u") for b in bare]   # pypinyin writes ü as v (虑 lv); the written lǜ is u + marks
    if "".join(c for c in nfd if c.isalpha() and ord(c) < 128) != "".join(bare):
        return None
    out, i = [], 0
    for b in bare:
        j, n = i, 0
        while n < len(b):
            if nfd[j].isalpha() and ord(nfd[j]) < 128: n += 1
            j += 1
        while j < len(nfd) and not (nfd[j].isalpha() and ord(nfd[j]) < 128): j += 1
        out.append(unicodedata.normalize("NFC", nfd[i:j])); i = j
    return out


def colloq_entry(k, py):
    """A 口语 card for phrase k: pinyin from py (space-separated syllables) when it spells the phrase, erhua's bare r
    allowed (没事儿 méi shì r), else pypinyin's; zhuyin with the same tones; meanings empty (Claude fills them)."""
    from pypinyin import pinyin, Style
    bare = [x[0] for x in pinyin(k, style=Style.NORMAL)]
    if k.endswith("儿") and len(k) > 1 and (py or "").replace(" ", "").lower().endswith("r") and not (py or "").replace(" ", "").lower().endswith("er"):
        bare[-1] = "r"   # erhua written as a bare r (没事儿 méi shìr)
    syl = colloq_split(py or "", bare)
    if not syl:
        syl = [x[0] for x in pinyin(k, style=Style.TONE)]
    tones = [next((t for c, t in TONE_MARK.items() if c in unicodedata.normalize("NFD", x)), 0) for x in syl]
    bp = [x[0].strip("ˊˇˋ˙") for x in pinyin(k, style=Style.BOPOMOFO)]
    z = ["˙" + b if t == 0 else b + BPMF_MARK[t] for b, t in zip(bp, tones)]
    return {"w": k, "p": "".join(syl), "z": z, "s": syl, "en": "", "zh": k, "de": "", "es": "", "fr": ""}


def nan_entry(k, tl, w=None):
    """A Taiwanese (Hokkien) card: tl is its Tâi-lô (pháinn-sè), shown where pinyin goes. Syllables split on "-";
    no zhuyin (Mandarin zhuyin would be wrong) and no tone-pair label (the page skips cards tagged nan)."""
    tl = unicodedata.normalize("NFC", tl.strip())
    syl = [x for x in re.split(r"-+|\s+", tl) if x]
    n = len(_hz(k))
    if len(syl) != n:
        raise SystemExit(f"{k}: Tâi-lô '{tl}' has {len(syl)} syllables for {n} characters")
    base = {"w": k, "zh": k, "en": "", "de": "", "es": "", "fr": ""}
    base.update({x: y for x, y in (w or {}).items() if x in ("en", "de", "es", "fr", "cf", "tags")})
    base.update(p=tl, g=tl, s=syl, z=[""] * n)
    return base


def colloq_scan(name="colloquial", up="q", label="口语"):
    """The 口语 deck. colloquial.txt is the list (one phrase per line: phrase | pinyin | meaning, the separators may
    also be a tab or two spaces; pinyin and meaning optional). It sets the deck's phrases and order:
      - a new line makes a card (pinyin as written when it spells the phrase, else pypinyin's; zhuyin; the meaning as
        English, other languages empty until Claude "gather"s, the page falling back to English meanwhile);
      - an edited pinyin or meaning updates the card (an edited meaning clears de/es/fr, so no stale translation shows);
      - a deleted line drops the card.
    Then any phrase uploaded to assets/echo/q/ that the list lacks is added to both, from the file name's pinyin.
    colloquial.json keeps the full cards (zhuyin, sandhi notes, translations).
    The glossary deck works the same way: colloq_scan("glossary", "glossary", "词汇") reads glossary.txt and assets/echo/glossary/."""
    path, txt = HERE / f"{name}.json", HERE / f"{name}.txt"
    if not path.exists():
        path.write_text("[]\n", encoding="utf-8")
    old = {w["w"]: w for w in json.loads(path.read_text(encoding="utf-8"))}
    deck, lines = [], []
    if txt.exists():
        src = txt.read_text(encoding="utf-8").splitlines(); fixed = 0
        for at, raw in enumerate(src):
            line = unicodedata.normalize("NFC", raw.strip())
            if not line or line.startswith("#"):
                continue
            # Tags: #word at the end of the line (#tw: a term used specifically in Taiwan).
            tags = re.findall(r"\s#([A-Za-z]+)\b", line)
            line = re.sub(r"\s#[A-Za-z]+\b", "", line).strip()
            m = re.match(r"([\u3400-\u9fff]+)\s*(?:\|\s*)?(.*)$", line)
            k = m.group(1) if m else ""
            if not k or any(w["w"] == k for w in deck):
                continue
            rest = re.sub(r"^/[\u3400-\u9fff]+", "", m.group(2).strip())   # 说得对/說得對: the traditional form comes by itself
            if "nan" in [t.lower() for t in tags]:   # Taiwanese (Hokkien): the reading is Tâi-lô, not pinyin; no tone pair, no zhuyin
                parts = [x.strip() for x in re.split(r"\s*\|\s*", rest, maxsplit=1)] + [""]
                w = dict(old.get(k, {})); w.update(nan_entry(k, parts[0], w))
                mean = parts[1]
                if mean and mean != w.get("en"):
                    w.update(en=mean, de="", es="", fr="")
                w["tags"] = sorted(set(t.lower() for t in tags))
                deck.append(w); lines.append(k)
                continue
            py, mean, fix = colloq_line(k, rest)
            mean = mean.replace("\\n", "\n")   # a typed \\n in the list is a line break on the card
            w = dict(old[k]) if k in old else colloq_entry(k, py)
            if k in old and py:
                fresh = colloq_entry(k, py)
                if fresh["p"] != w["p"] and fresh["p"].lower() == unicodedata.normalize("NFC", py.replace(" ", "").replace("'", "")).lower():
                    w.update(p=fresh["p"], s=fresh["s"], z=fresh["z"])   # the pinyin was edited
            if mean and mean != w["en"]:
                w.update(en=mean, de="", es="", fr="")
            if tags: w["tags"] = sorted(set(t.lower() for t in tags))
            else: w.pop("tags", None)
            deck.append(w)
            lines.append(k)
            if fix:   # tone marks were missing (or numbered): the file gets the marked pinyin
                src[at] = f"{k} | {' '.join(w['s'])}" + (f" | {mean}" if mean else "").replace("\n", "\\n") + "".join(f" #{t}" for t in tags)
                fixed += 1
        if fixed:
            txt.write_text("\n".join(src) + "\n", encoding="utf-8")
            print(f"{label}: tone marks added in {name}.txt on {fixed} line(s)")
    else:
        deck = list(old.values())
    have = {w["w"] for w in deck}
    added = []
    for f in sorted((AUDIO / up).glob("*.mp3")):
        n = unicodedata.normalize("NFC", f.name)
        m = re.match(r"[\u3400-\u9fff]+", n)
        if not m or m.group(0) in have:
            continue
        parts = n.split(".")
        py = parts[1] if len(parts) > 2 and PY_CHARS.match(parts[1]) else ""
        deck.append(colloq_entry(m.group(0), py)); have.add(m.group(0)); added.append(m.group(0))
    if added and txt.exists():
        t = txt.read_text(encoding="utf-8")
        txt.write_text(t.rstrip("\n") + "\n" + "".join(f"{w['w']} | {' '.join(w['s'])} | \n" for w in deck if w["w"] in added), encoding="utf-8")
    path.write_text(json.dumps(deck, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    new = [w["w"] for w in deck if w["w"] not in old]
    gone = [k for k in old if k not in have]
    if new:
        print(f"{label}: new (meanings to fill: tell Claude \"gather\"):", " ".join(new))
    if gone:
        print(f"{label}: no longer in {name}.txt, dropped:", " ".join(gone))
    return deck


def _hz(t):
    return [c for c in t if "\u4e00" <= c <= "\u9fff"]

def _join(syls):
    """Join syllables into one written word: an a/o/e syllable inside a word takes an apostrophe (duì'a)."""
    out = syls[0]
    for x in syls[1:]:
        out += ("'" if x[:1].lower() in "aāáǎàoōóǒòeēéěè" else "") + x
    return out

def pinyin_words():
    """pinyin_words.txt: phrase -> its characters grouped into words."""
    f = HERE / "pinyin_words.txt"
    out = {}
    if f.exists():
        for line in f.read_text(encoding="utf-8").splitlines():
            if line.strip() and not line.lstrip().startswith("#"):
                parts = [_hz(x) for x in line.split()]
                out["".join("".join(x) for x in parts)] = [len(x) for x in parts]
    return out

_JB = None
def tone_units(hz, split):
    """Tone-pair units of a 3- or 5+-character phrase (2026-12-09): its words (pinyin_words.txt, else jieba), each word
    of 3+ characters cut into a pair and a single (or 2+2), 一 plus a one-character measure word joined (一杯).
    The page shows each pair as 3-1 and each single as its tone, so a phrase reads as its tone pairs."""
    global _JB
    if _JB is None:
        import jieba; jieba.setLogLevel(60); jieba.initialize(); _JB = jieba
    t = "".join(hz)
    def fine(c):
        n, x = len(c), "".join(c)
        if n <= 2: return [n]
        if n == 4: return [2, 2]
        if n == 3:
            if x[0] == x[1]: return [2, 1]
            if x[1] == x[2]: return [1, 2]
            F = _JB.dt.FREQ; a, b = F.get(x[:2], 0), F.get(x[1:], 0)
            return ([2, 1] if a >= b else [1, 2]) if (a or b) else [3]
        out = []
        for w in _JB.cut(x, HMM=False): out += fine(list(w)) if len(w) > 2 else [len(w)]
        return out
    groups = split[t] if t in split and sum(split[t]) == len(hz) else [len(w) for w in _JB.cut(t, HMM=False)]
    out, i = [], 0
    for g in groups: out += fine(hz[i:i + g]); i += g
    res, i, k = [], 0, 0
    while k < len(out):
        if out[k] == 1 and hz[i] == "一" and k + 1 < len(out) and out[k + 1] == 1: res.append(2); i += 2; k += 2
        else: res.append(out[k]); i += out[k]; k += 1
    return res

def grouped(deck, split, ungrouped):
    """Copies of the deck's entries with g: the pinyin written as textbooks write it.
    Two characters = a tone pair, always joined. Longer phrases follow pinyin_words.txt."""
    res = []
    for w in deck:
        w = dict(w); hz = _hz(w["w"]); s = w.get("s") or []
        if "nan" in (w.get("tags") or []):
            w["g"] = w["p"]   # Tâi-lô as written (pháinn-sè)
        elif s and len(s) == len(hz):
            if len(hz) <= 2:
                w["g"] = _join(s)
            elif "".join(hz) in split and sum(split["".join(hz)]) == len(hz):
                i, words = 0, []
                for n in split["".join(hz)]:
                    words.append(_join(s[i:i + n])); i += n
                w["g"] = " ".join(words)
            else:
                w["g"] = " ".join(s); ungrouped.add(w["w"])
            if len(hz) == 3 or len(hz) >= 5:
                w["tp"] = tone_units(hz, split)
        res.append(w)
    return res

def cy_index():
    """zhcy/tone/cy.json: the chengyu and 36 Stratagems for Search (books icon), taken from the built /zhcy page.
    Loaded the first time Search opens. c: [simplified, traditional, pinyin, English]; s: the same plus the stratagem number.
    Rebuild Tone Pairs after the chengyu page changes."""
    z = (ROOT / "zhcy" / "index.html").read_text(encoding="utf-8")
    grab = lambda name: json.loads(re.search(r"\nconst " + name + r" = (.*?);\n", z).group(1))
    d, s = grab("D"), grab("S36")
    out = {"c": [[r["e"], (r.get("t") or {}).get("e", r["e"]), r["p"], r.get("en", "")] for r in d],
           "s": [[x[0], t[0], x[1], x[2]] for x, t in zip(s["items"], s["itemsT"])]}
    p = HERE.parent / "cy.json"
    p.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(out['c'])} chengyu + {len(out['s'])} stratagems -> {p.relative_to(ROOT)} ({p.stat().st_size // 1024} KB)")


def main():
    seal.guard("zhcy/tone/index.html")   # stop if the built page was edited by hand (seal.py)
    style, header, actions = zhcy_parts()
    words = json.loads((HERE / "words.json").read_text(encoding="utf-8"))
    snacks = json.loads((HERE / "snacks.json").read_text(encoding="utf-8"))   # the 點心 deck
    seafood = json.loads((HERE / "seafood.json").read_text(encoding="utf-8"))   # the 海鲜 deck
    boba = json.loads((HERE / "boba.json").read_text(encoding="utf-8"))   # the boba deck (boba cup, assets/svg/boba.svg): ordering bubble tea
    cities = json.loads((HERE / "cities.json").read_text(encoding="utf-8"))
    # The flip deck (swap icon): pairs in order, each word then its flip (蜜蜂, 蜂蜜, 牛奶, 奶牛, ...).
    flip = json.loads((HERE / "flip.json").read_text(encoding="utf-8"))
    flips = {}
    for a, b in zip(flip[::2], flip[1::2]):
        if a["w"][::-1] != b["w"]:
            raise SystemExit(f"flip.json: {b['w']} is not {a['w']} reversed (keep each pair together, in order)")
        flips[a["w"]], flips[b["w"]] = b["w"], a["w"]
    # The 50 deck: 50 chengyu from a Mandarin Corner video, in its order. cf: related words, shown as [Cf. …] under
    # the meaning. Each must be a card on this page (taps go there) or a chengyu / stratagem on the chengyu page (links there).
    fifty = json.loads((HERE / "fifty.json").read_text(encoding="utf-8"))
    # 精选 (Picks) is every chengyu added by hand, those also among the 1,015 included (2026-12-21); the 1,015 are the Library
    # (lib, below) and are never changed here.
    z = (ROOT / "zhcy" / "index.html").read_text(encoding="utf-8")
    health = json.loads((HERE / "health.json").read_text(encoding="utf-8"))   # health (waves): 保养, acupressure points
    tea = json.loads((HERE / "tea.json").read_text(encoding="utf-8"))   # 茶 Tea (leaf): teas by name
    gaming = json.loads((HERE / "gaming.json").read_text(encoding="utf-8"))   # 游戏 Gaming (joystick)
    films = json.loads((HERE / "films.json").read_text(encoding="utf-8"))   # 电影 Films (director chair): lines from films and dramas
    double = json.loads((HERE / "double.json").read_text(encoding="utf-8"))   # 叠词 (copy): doubled words, AA / AAB / AABB
    # 反义 Opposites (yin-yang): pairs of opposite words, in pair order; each card's cf names its opposite (≠). The example
    # sentences, a plain one and a poetic one per pair, are in opposites_ex.json (OEX below), voiced in assets/echo/ox.
    opposites = json.loads((HERE / "opposites.json").read_text(encoding="utf-8"))
    # Lion (paw print): 施氏食狮史, Zhao Yuanren's poem, one card per line in the poem's order (never shuffled). say: the line
    # with its punctuation, so the voices pause; voiced in two voices only (lion.yml, assets/echo/zh25).
    lion = json.loads((HERE / "lion.json").read_text(encoding="utf-8"))
    # 绕口令 Tongue Twisters (tornado): one card per line, each twister's lines in order (never shuffled), like Lion;
    # say: the line with its punctuation; six voices (twister.yml, assets/echo/zh38).
    twister = json.loads((HERE / "twister.json").read_text(encoding="utf-8"))
    frames = json.loads((HERE / "frames.json").read_text(encoding="utf-8"))   # 格式 Frames (list icon): A不A, A没A, A一A, ABA
    patterns = json.loads((HERE / "patterns.json").read_text(encoding="utf-8"))   # 句式 Patterns (puzzle piece): everyday sentence patterns, never in New
    # 三十六计 (36): the Thirty-Six Stratagems, in order, never in New. s36.json has the words; the chapters and explanations
    # (S36INFO on the page) come from zhcy/_build/data. A stratagem that is already a card (借刀杀人 in 成语) uses that entry.
    s36 = json.loads((HERE / "s36.json").read_text(encoding="utf-8"))
    s36 = [next((dict(x) for x in fifty if x["w"] == w["w"]), w) for w in s36]
    lotus = lotus_scan()   # welcoming words (Daoist, Buddhist, Confucian): whatever is recorded in assets/echo/zh8/
    colloq = colloq_scan()   # everyday spoken phrases (sparkle): colloquial.json + new uploads in assets/echo/q/
    glossary = colloq_scan("glossary", "glossary", "词汇")   # glossary (notebook): glossary.json + uploads in assets/echo/glossary/
    yoyo = json.loads((HERE / "yoyo.json").read_text(encoding="utf-8"))   # words.json words, chart order
    # A word may sit in more than one deck (北京 is in Tone Pairs and cities); heard marks and voice turns key on the
    # word, so they are shared. Its entries must then agree, and Yoyo 20 words must come from Tone Pairs.
    # A 口语 phrase that is already a word in another deck (真的 is in Tone Pairs) uses that deck's entry, so the two agree.
    known = {w["w"]: w for d in (words, snacks, seafood, boba, flip, cities, lotus, fifty, health, tea, gaming, films, double, opposites, lion, twister, frames, patterns, s36) for w in d}
    # (A #tw tag on a list line is kept: tags belong to the word wherever it is.)
    tagged = {w["w"]: w["tags"] for w in colloq + glossary if w.get("tags")}
    colloq = [{k: v for k, v in known[w["w"]].items() if k != "last"} if w["w"] in known else w for w in colloq]
    known.update({w["w"]: w for w in colloq})
    glossary = [{k: v for k, v in known[w["w"]].items() if k != "last"} if w["w"] in known else w for w in glossary]
    for d in (words, snacks, seafood, boba, flip, cities, lotus, fifty, health, tea, gaming, films, double, opposites, lion, twister, frames, patterns, s36, colloq, glossary):
        for w in d:
            if w["w"] in tagged:
                w["tags"] = sorted(set(w.get("tags", [])) | set(tagged[w["w"]]))
    seen, entry = {}, {}
    for name, deck in (("tone", words), ("dimsum", snacks), ("seafood", seafood), ("boba", boba), ("flip", flip), ("cities", cities), ("lotus", lotus), ("colloq", colloq), ("glossary", glossary), ("fifty", fifty), ("health", health), ("tea", tea), ("gaming", gaming), ("films", films), ("double", double), ("opposites", opposites), ("lion", lion), ("twister", twister), ("frames", frames), ("patterns", patterns), ("s36", s36)):
        for w in deck:
            k = w["w"]
            # last and cat (the boba search section) are per-deck fields, not part of the word
            if k in entry and {**entry[k], "last": None, "cat": None} != {**w, "last": None, "cat": None}:
                raise SystemExit(f"{k} is in {seen[k]} and {name} with different entries")
            seen.setdefault(k, name)
            entry.setdefault(k, dict(w))
    # New (meteor): the 100 most recently added cards, newest first. added.json keeps when each card first appeared
    # (UTC; seeded 2026-12-05 from git history, then stamped by each build). Cards gone from every deck drop out.
    # Same time: the later one in its deck file is the newer.
    import datetime
    ADDED = HERE / "added.json"
    added = json.loads(ADDED.read_text(encoding="utf-8")) if ADDED.exists() else {}
    now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    fresh = {k: added.get(k, now) for k in entry}
    if fresh != added:
        ADDED.write_text(json.dumps(dict(sorted(fresh.items(), key=lambda kv: kv[1])), ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
    pos = {k: i for i, k in enumerate(entry)}
    # Lion (the poem's lines) is never in New.
    order = sorted((k for k in entry if seen.get(k) not in ("lion", "twister", "patterns", "s36")), key=lambda k: (fresh[k], pos[k]), reverse=True)
    newest = order[:100]   # every card newest first (AGE: the 口语 and 词汇 search chips list their deck in this order)
    lost = [y for y in yoyo if seen.get(y) != "tone"]
    if lost:
        raise SystemExit("yoyo.json words must be words.json words: " + " ".join(lost))
    s2t, t2s = opencc.OpenCC("s2tw"), opencc.OpenCC("tw2s")
    # 成语库 (the Library): the 1,015-chengyu dataset (Davey 2026, CC BY-NC 4.0), unchanged, as cards. It is not inlined: the
    # page fetches zhcy/tone/library.json the first time it is needed. Never in New, 中 (All) or the counts.
    from pypinyin.style import convert as _zy
    from pypinyin import Style
    zy = lambda s: _zy(s, Style.BOPOMOFO, True)
    HZC = lambda x: re.sub(r"[^\u3400-\u9fff]", "", x)
    zgrab = lambda name: json.JSONDecoder().raw_decode(z[z.index(f"const {name} = ") + len(f"const {name} = "):])[0]
    zD, zSAY, zAU = zgrab("D"), zgrab("SANDHI"), zgrab("AUDIOCY")
    lib = []
    for r in zD:
        s = re.sub(r"[(),，]", " ", r["p"]).split()
        w = {"w": HZC(r["e"]), "p": "".join(s), "z": [zy(x) for x in s], "s": s, "en": r["en"], "zh": HZC(r["e"]), "trad": HZC((r.get("t") or {}).get("e") or r["e"])}
        if len(s) != len(w["w"]):
            raise SystemExit(f"library: {r['e']} has {len(s)} syllables")
        if zSAY.get(r["e"]): w["sandhi"] = [" ".join(zy(x) for x in zSAY[r["e"]].split()), zSAY[r["e"]]]
        lib.append(w)
    for w in words + snacks + seafood + boba + flip + cities + lotus + colloq + glossary + fifty + health + tea + gaming + films + double + opposites + lion + twister + frames + patterns + s36 + lib:
        w["hs"], w["ht"] = t2s.convert(w["w"]), w.get("trad") or s2t.convert(w["w"])
        w["zht"] = w.get("trad") or s2t.convert(w["zh"])   # trad: where the usual conversion is wrong (干 dry is 乾, not 幹)
        if w.get("pat"):   # 句式 Patterns: the sentence pattern, in traditional for the 繁 page ({V} slots stay as they are)
            w["pat"]["ht"] = s2t.convert(w["pat"]["f"])
        if w.get("cl"):   # measure words (量词): [[simplified, pinyin], …] in the deck file → [simplified, traditional, pinyin]
            w["cl"] = [[c[0], s2t.convert(c[0]), c[-1]] for c in w["cl"]]
    # Related terms, a row under the card's meaning: the site-wide graph (zhcy/_build/related.py), both ways, so a
    # card listed in another's cf links back. Each: [simplified, traditional, link, kind ≈/≠/""]; link "" = a card here, else the
    # chengyu page (../#词 or ../#36-n for a stratagem).
    import sys
    sys.path.insert(0, str(ROOT / "zhcy" / "_build"))
    from related import graph, notes
    rel, rnote = graph(), notes()
    z = (ROOT / "zhcy" / "index.html").read_text(encoding="utf-8")
    cyw = {re.sub(r"[^\u3400-\u9fff]", "", r["e"]) for r in json.loads(re.search(r"\nconst D = (.*?);\n", z).group(1))}
    s36n = {x[0]: i + 1 for i, x in enumerate(json.loads(re.search(r"\nconst S36 = (.*?);\n", z).group(1))["items"])}
    here = {w["w"] for d in (words, snacks, seafood, boba, flip, cities, lotus, colloq, glossary, fifty, health, tea, gaming, films, double, opposites, lion, twister, frames, patterns, s36) for w in d}
    HZ = lambda x: re.sub(r"[^\u3400-\u9fff]", "", x)
    CYDS = {HZ(r["e"]): r for r in json.loads((ROOT / "zhcy" / "_build" / "data" / "chengyu.json").read_text(encoding="utf-8"))}
    S36EN = {x[0]: x[2] for x in json.loads((ROOT / "zhcy" / "_build" / "data" / "stratagems.json").read_text(encoding="utf-8"))["items"]}
    def gloss(k):
        if k in here: return ""
        return S36EN.get(k) or (CYDS.get(k) or {}).get("en") or ""
    # A Lotus card waiting for its voices (in lotus_ex.json, not yet in the deck): links to it are held back until then,
    # so the other decks' builds go on (2026-12-30).
    wait = {x["w"] for x in json.loads((HERE / "lotus_ex.json").read_text(encoding="utf-8"))} - here - set(s36n) - cyw
    if wait: print("lotus: waiting for voices, links held back:", " ".join(sorted(wait)))
    def target(k, on):
        if k in here: return ""
        if k in s36n: return f"../#36-{s36n[k]}"
        if k in cyw: return "../#" + k
        raise SystemExit(f"related: {k} (with {on}) is not a card, a chengyu or a stratagem on the site")
    for w in words + snacks + seafood + boba + flip + cities + lotus + colloq + glossary + fifty + health + tea + gaming + films + double + opposites + lion + twister + frames + patterns + s36 + lib:
        # Each: [simplified, traditional, link, kind, note, gloss]. note: the hand-written note on this card's cf
        # ("more decisive"), else "". gloss: for a term that isn't a card here, its English meaning (chengyu dataset
        # or stratagem), else "" -- a card's own meaning is looked up on the page, in the page's language.
        w["cf"] = [[k, s2t.convert(k), target(k, w["w"]), m, rnote.get((w["w"], k), ""), gloss(k)] for k, m in rel.get(w["w"], []) if k not in wait]
        # Then every 近义 (≈) and 反义 (≠) the chengyu dataset gives for the card's word, as on the chengyu page's card.
        # A term not on the site shows as plain text (link None).
        for f, m in (("syn", "≈"), ("ant", "≠")):
            for k in [HZ(x) for x in (CYDS.get(w["w"], {}).get(f) or "").split("、")]:
                if k and k != w["w"] and k not in [x[0] for x in w["cf"]]:
                    w["cf"].append([k, s2t.convert(k), target(k, w["w"]) if (k in here or k in s36n or k in cyw) else None, m, "", gloss(k)])
        if not w["cf"]:
            del w["cf"]
    cl, skipped = clips()
    # A card also gets recordings filed under its other script (学校 files on the 學校 card),
    # unless that other form is a card of its own (银行 and 銀行 stay separate).
    cards = {w["w"] for w in words + snacks + seafood + boba + flip + cities + lotus + colloq + glossary + fifty + health + tea + gaming + films + double + opposites + lion + twister + frames + patterns + s36}
    # 50-deck words also play their chengyu-page voices (assets/echo/cy*, and s36 for 借刀杀人).
    fw = {w["w"] for w in fifty + s36}   # and the 36 Stratagems, theirs
    for d in sorted(p.name for p in AUDIO.glob("cy*")) + ["s36"]:
        for f in sorted((AUDIO / d).glob("*.mp3")):
            m = PAT.match(unicodedata.normalize("NFC", f.name))
            if m and m.group("word").strip() in fw and f.stat().st_size >= 512:
                cl.setdefault(m.group("word").strip(), []).append(f"{d}/{f.name}")
    clip, dupes = {}, 0
    for w in words + snacks + seafood + boba + flip + cities + lotus + colloq + glossary + fifty + health + tea + gaming + films + double + opposites + lion + twister + frames + patterns + s36:
        k = w["w"]
        v = list(cl.get(k, []))
        for o in {w["hs"], w["ht"]} - {k}:
            if o not in cards:
                v += cl.get(o, [])
        # Drop byte-identical recordings (zh2/ repeats some zh/ uploads); the first, zh/, copy stays.
        seen, uniq = set(), []
        for f in v:
            h = hashlib.md5((AUDIO / (f if "/" in f else "zh/" + f)).read_bytes()).hexdigest()
            if h not in seen:
                seen.add(h)
                uniq.append(f)
        dupes += len(v) - len(uniq)
        if "tw" in (w.get("tags") or []):   # a term used in Taiwan: the Taiwanese voices come first
            uniq.sort(key=lambda f: not re.search(r"tw", f.rsplit("/", 1)[-1], re.I))
        clip[k] = uniq
    missing = [w for w, v in clip.items() if not v]
    # The stratagems' card details: number, chapter, explanations, and what the chengyu dataset adds (origin, second English).
    S36D, s36info = json.loads((ROOT / "zhcy" / "_build" / "data" / "stratagems.json").read_text(encoding="utf-8")), {}
    for i, x in enumerate(S36D["items"]):
        c, d = S36D["chapters"][i // 6], CYDS.get(x[0]) or {}
        s36info[x[0]] = {"n": i + 1, "c": [c["num"], c["zh"], s2t.convert(c["zh"]), c["en"]], "x": x[3], "zx": [x[4], s2t.convert(x[4])]}
        if d.get("en"): s36info[x[0]]["en"] = "; ".join(dict.fromkeys(v for v in (d["en"], d.get("en2")) if v))
        if d.get("zh"): s36info[x[0]]["zh"] = [d["zh"], s2t.convert(d["zh"])]
        if d.get("o"): s36info[x[0]]["o"] = [d["o"], s2t.convert(d["o"])]
    # Opposites example sentences: word -> [[simplified, traditional, pinyin, English, [clips in ox/]], …], two lines a pair
    # (plain, then poetic). Clips are keyed by the sentence's characters; a line with none falls back to device speech.
    exclip = {}
    for f in sorted((AUDIO / "ox").glob("*.mp3")):
        n = unicodedata.normalize("NFC", f.name)
        if f.stat().st_size >= 512:
            exclip.setdefault(n.split(".")[0], []).append(n)
    oex, nox = {}, []
    for x in json.loads((HERE / "opposites_ex.json").read_text(encoding="utf-8")):
        for zh, py, en in x["ex"]:
            k = HZ(zh)
            if k not in exclip: nox.append(k)
            for wd in (x["a"], x["b"]):
                oex.setdefault(wd, []).append([zh, s2t.convert(zh), py, en, exclip.get(k, [])])
    # 格式 Frames: example sentences where a card's meaning needs context (frames_ex.json), two voices each
    # (Xiaoxiao, Yunxi) in assets/echo/px; clips carry "px/" so the page plays them from there, not ox.
    # Six voices a sentence since 2026-12-19 (Xiaoxiao, Xiaorui, Xiaochen, Yunxi, Yunze, HsiaoChen-TW, like Opposites):
    # px fills to 1,000 files, then px2, px3, px4 (PX_DIRS); each clip carries its folder ("px2/…").
    pxclip = {}
    for d in PX_DIRS:
        for f in sorted((AUDIO / d).glob("*.mp3")) if (AUDIO / d).exists() else []:
            n = unicodedata.normalize("NFC", f.name)
            if f.stat().st_size >= 512:
                pxclip.setdefault(n.split(".")[0], []).append(d + "/" + n)
    # Each sentence clip's character timings (SSML bookmarks, px/_timing.json, ox/_timing.json): the line's sixth item,
    # one list per clip (None if untimed), so the spoken character lights up in the sentence as it plays.
    xmarks = {}
    for d in ("ox", *PX_DIRS):
        tf = AUDIO / d / "_timing.json"
        if tf.exists():
            for n, v in json.loads(tf.read_text(encoding="utf-8")).items():
                if not n.startswith("_") and isinstance(v, list):
                    xmarks[(d + "/" if d != "ox" else "") + unicodedata.normalize("NFC", n)] = v
    # 口语 example sentences (colloquial_ex.json, 2026-12-13): same format, voices and folder (px) as Frames.
    # 成语 (fifty_ex.json, 2026-12-18) and 词汇 too.
    exfiles = [HERE / "frames_ex.json"] + [HERE / f for f in ("colloquial_ex.json", "glossary_ex.json", "fifty_ex.json", "double_ex.json", "cities_ex.json", "tea_ex.json", "gaming_ex.json", "films_ex.json", "snacks_ex.json", "lotus_ex.json") if (HERE / f).exists()]
    for x in [y for f in exfiles for y in json.loads(f.read_text(encoding="utf-8"))]:
        for zh, py, en in x["ex"]:
            k = HZ(zh)
            if k not in pxclip: nox.append(k)
            oex.setdefault(x["w"], []).append([zh, s2t.convert(zh), py, en, pxclip.get(k, [])])
    for lines in oex.values():
        for line in lines:
            tm = [xmarks.get(c) for c in line[4]]
            if any(tm): line.append(tm)

    # Lion: when each character starts in each clip (lion_timing.json, written by tts.py from Azure bookmarks), for
    # the clips the page actually plays; the page lights each character as it is spoken.
    MK = HERE / "lion_timing.json"
    played = {f for v in clip.values() for f in v}
    allmarks = json.loads(MK.read_text(encoding="utf-8")) if MK.exists() else {}
    # Every card folder's timings too (assets/echo/<folder>/_timing.json, tts.py's SSML bookmarks, 2026-12-10 on),
    # for every word, one character or more (2026-12-12: "all characters light up"; was 3+ only).
    for d in AUDIO_DIRS:
        tf = AUDIO / d / "_timing.json"
        if tf.exists():
            for name, v in json.loads(tf.read_text(encoding="utf-8")).items():
                if not name.startswith("_") and isinstance(v, list) and len(v) >= 1:
                    allmarks.setdefault(name if d == "zh" else f"{d}/{name}", v)
    marks = {k: v for k, v in allmarks.items() if k in played}
    # The Lion reader: the whole poem, one clip per voice (assets/echo/lionpoem, not a card folder), for the current text only.
    ptext = "".join(s if re.search(r"[。，！？；]$", s) else s + "。" for s in ((x.get("say") or x["w"]) for x in lion))
    phash = hashlib.sha1(ptext.encode("utf-8")).hexdigest()[:8]
    pfiles = sorted(f"lionpoem/{p.name}" for p in (AUDIO / "lionpoem").glob(f"poem_{phash}_*.mp3")) if (AUDIO / "lionpoem").exists() else []
    poem = {"src": [f for f in pfiles if len(allmarks.get(f, [])) == len(HZ(ptext))], "m": {f: allmarks[f] for f in pfiles if f in allmarks}}
    tpl = (HERE / "template.html").read_text(encoding="utf-8").replace("/*EAR*/", (HERE / "ear.js").read_text(encoding="utf-8"), 1)
    split, ungrouped = pinyin_words(), set()
    G = lambda d: grouped(d, split, ungrouped)
    # What the dataset adds under a card's meaning (stRow): m Chinese explanation, e English (when it says more), o origin,
    # s 褒 + / 贬 - / 中 0. CYINFO is inlined for the cards of other decks that are also in the dataset; the rest is in library.json.
    def cyinfo(w):
        d, i = CYDS.get(w["w"]), {}
        if not d: return i
        if d.get("zh"): i["m"] = [d["zh"], s2t.convert(d["zh"])]
        e = [v for v in dict.fromkeys([d.get("en"), d.get("en2")]) if v and v != w["en"]]
        if e: i["e"] = "; ".join(e)
        if d.get("o"): i["o"] = [d["o"], s2t.convert(d["o"])]
        if d.get("s"): i["s"] = {"褒": "+", "贬": "-", "中": "0"}[d["s"]]
        return i
    cyi = {w["w"]: cyinfo(w) for w in entry.values() if w["w"] in CYDS and w["w"] not in s36info}
    slim = lambda w: {k: v for k, v in w.items() if k not in ("trad", "zh") and not (k == "hs" and v == w["w"]) and not (k in ("ht", "zht") and v == w["w"])}
    libj = json.dumps({"w": [slim(w) for w in grouped(lib, split, set())], "i": {w["w"]: cyinfo(w) for w in lib if w["w"] not in cyi and w["w"] not in s36info},
                       "c": {HZC(k): v for k, v in zAU.items() if HZC(k) not in clip}}, ensure_ascii=False, separators=(",", ":"))
    (HERE.parent / "library.json").write_text(libj + "\n", encoding="utf-8")
    libv = hashlib.md5(libj.encode()).hexdigest()[:8]
    from fontTools.ttLib import TTFont
    bl = sorted(TTFont(HERE.parent / "fonts" / "bpmf-zihi-kai-lib.woff2").getBestCmap())
    html = (tpl.replace("/*ZHCY_STYLE*/", style)
               .replace("<!--ZHCY_HEADER-->", header)
               .replace('<h2 class="ph2" id="fH">Search</h2>', '<div class="fhd"><h2 class="ph2" id="fH">Search</h2>' + INFO_BTN + '</div>')
               .replace("<!--ZHCY_ACTIONS-->", actions)
               .replace("<!--GAME_ICON-->", '<svg class="ph tp-icon" viewBox="0 0 256 256" role="img" aria-label="(game controller icon)"><path d="' + GAME + '"/></svg>')
               .replace("/*WORDS*/[]", json.dumps(G(words), ensure_ascii=False, separators=(",", ":")))
               .replace("/*SNACKS*/[]", json.dumps(G(snacks), ensure_ascii=False, separators=(",", ":")))
               .replace("/*SEAFOOD*/[]", json.dumps(G(seafood), ensure_ascii=False, separators=(",", ":")))
               .replace("/*BOBA*/[]", json.dumps(G(boba), ensure_ascii=False, separators=(",", ":")))
               .replace("/*FLIP*/[]", json.dumps(G(flip), ensure_ascii=False, separators=(",", ":")))
               .replace("/*FLIPS*/{}", json.dumps(flips, ensure_ascii=False, separators=(",", ":")))
               .replace("/*CITIES*/[]", json.dumps(G(cities), ensure_ascii=False, separators=(",", ":")))
               .replace("/*LOTUS*/[]", json.dumps(G(lotus), ensure_ascii=False, separators=(",", ":")))
               .replace("/*COLLOQ*/[]", json.dumps(G(colloq), ensure_ascii=False, separators=(",", ":")))
               .replace("/*HEALTH*/[]", json.dumps(G(health), ensure_ascii=False, separators=(",", ":")))
               .replace("/*TEA*/[]", json.dumps(G(tea), ensure_ascii=False, separators=(",", ":")))
               .replace("/*GAMING*/[]", json.dumps(G(gaming), ensure_ascii=False, separators=(",", ":")))
               .replace("/*FILMS*/[]", json.dumps(G(films), ensure_ascii=False, separators=(",", ":")))
               .replace("/*DOUBLE*/[]", json.dumps(G(double), ensure_ascii=False, separators=(",", ":")))
               .replace("/*OPPOSITES*/[]", json.dumps(G(opposites), ensure_ascii=False, separators=(",", ":")))
               .replace("/*POEM*/{}", json.dumps(poem, ensure_ascii=False, separators=(",", ":")))
               .replace("/*MARKS*/{}", json.dumps(marks, ensure_ascii=False, separators=(",", ":")))
               .replace("/*LION*/[]", json.dumps(G(lion), ensure_ascii=False, separators=(",", ":")))
               .replace("/*TWISTER*/[]", json.dumps(G(twister), ensure_ascii=False, separators=(",", ":")))
               .replace("/*FRAMES*/[]", json.dumps(G(frames), ensure_ascii=False, separators=(",", ":")))
               .replace("/*PATTERNS*/[]", json.dumps(G(patterns), ensure_ascii=False, separators=(",", ":")))
               .replace("/*S36*/[]", json.dumps(G(s36), ensure_ascii=False, separators=(",", ":")))
               .replace("/*S36INFO*/{}", json.dumps(s36info, ensure_ascii=False, separators=(",", ":")))
               .replace("/*OEX*/{}", json.dumps(oex, ensure_ascii=False, separators=(",", ":")))
               .replace("/*FIFTY*/[]", json.dumps(G(fifty), ensure_ascii=False, separators=(",", ":")))
               .replace("/*CYINFO*/{}", json.dumps(cyi, ensure_ascii=False, separators=(",", ":")))
               .replace("/*LIBN*/0", str(len(lib))).replace("/*LIBV*/", libv)
               .replace("U+BBBB", ",".join(f"U+{c:04X}" for c in bl))
               .replace("/*GLOSSARY*/[]", json.dumps(G(glossary), ensure_ascii=False, separators=(",", ":")))
               .replace("/*NEW*/[]", json.dumps(newest, ensure_ascii=False, separators=(",", ":"))) \
               .replace("/*AGE*/[]", json.dumps(order, ensure_ascii=False, separators=(",", ":")))
               .replace("/*YOYO*/[]", json.dumps(yoyo, ensure_ascii=False, separators=(",", ":")))
               .replace("/*CLIPS*/{}", json.dumps(clip, ensure_ascii=False, separators=(",", ":")))
               .replace("/*GAPS*/{}", json.dumps({k: v for k, v in json.loads((HERE / "font_gaps.json").read_text(encoding="utf-8")).items()
                                                  if not k.startswith("_")}, ensure_ascii=False)))
    import pill   # the sliding pill on the bottom row and its menus (pill.js, pill.css)
    html = pill.apply(html)
    OUT.write_text(seal.seal(html), encoding="utf-8")
    cy_index()
    import chars   # chars.json (Search modes 部 旁 频 ⿰ 笔 ㄅ): refreshed only when a character or card is new
    chars.update()
    print(f"{len(words)} words + {len(snacks)} snacks + {len(seafood)} seafood + {len(boba)} boba + {len(flip)} flip + {len(cities)} cities + {len(lotus)} lotus + {len(colloq)} colloquial + {len(glossary)} glossary + {len(fifty)} fifty + {len(health)} health + {len(tea)} tea + {len(gaming)} gaming + {len(films)} films + {len(double)} double + {len(opposites)} opposites + {len(lion)} lion + {len(twister)} twister + {len(frames)} frames + {len(patterns)} patterns ({len(marks)} timed, reader {len(poem['src'])} voices) (+ Yoyo {len(yoyo)}), {sum(map(len, clip.values()))} clips ({dupes} identical copies left out) -> {OUT.relative_to(ROOT)}")
    if ungrouped:
        print("pinyin not grouped into words (add a line to pinyin_words.txt):", " ".join(sorted(ungrouped)))
    if missing:
        print("no recording (falls back to speech):", " ".join(missing))
    if nox:
        print(f"opposites: {len(nox)} example sentences have no recording yet (fall back to speech)")
    if skipped:
        print("skipped (name not recognised):", *skipped, sep="\n  ")


if __name__ == "__main__":
    main()
