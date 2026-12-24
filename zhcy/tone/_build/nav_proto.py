#!/usr/bin/env python3
"""Prototype: Tone Pairs with a bottom nav that stays (zhcy/tone/nav/, 2026-12-24).

The live page slides both menus away on a scroll down. Here only the header does; the bottom nav stays, as on
kaifuchinese.com: Safari's own toolbar slides away and the nav drops into its place, then rises when Safari's returns.
Made from the built page, so run after build.py:  python3 zhcy/tone/_build/nav_proto.py
"""
import re
from pathlib import Path

TONE = Path(__file__).resolve().parents[1]
s = (TONE / "index.html").read_text(encoding="utf-8")


def swap(old, new, n=1):
    global s
    assert s.count(old) == n, (s.count(old), old)
    s = s.replace(old, new)


# One folder deeper: relative addresses climb one more level.
s = s.replace('"../#', '"../../#').replace("url(../fonts/", "url(../../fonts/").replace("url(fonts/", "url(../fonts/")
s = re.sub(r"fetch\('(?=[a-z]+[./])", "fetch('../", s)

# The nav never hides; the header still does.
swap("body.bars-off .actions{transform:translateY(calc(100% + 2px))}\n", "")
swap("body.bars-gone header.top,body.bars-gone .actions{display:none}", "body.bars-gone header.top{display:none}")
swap("const sp = [[hd, spacer(hd, 'beforebegin')], [ft, spacer(ft, 'afterend')]];", "const sp = [[hd, spacer(hd, 'beforebegin')]];   // nav prototype: the bottom nav stays")

swap('<meta name="theme-color"', '<meta name="robots" content="noindex">\n<!-- Prototype: the bottom nav stays while Safari\'s toolbar hides (2026-12-24). Live page: /zhcy/tone/ -->\n<meta name="theme-color"')
(TONE / "nav").mkdir(exist_ok=True)
(TONE / "nav" / "index.html").write_text(s, encoding="utf-8")
print("nav/index.html", len(s))
