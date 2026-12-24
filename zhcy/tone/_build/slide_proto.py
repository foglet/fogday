#!/usr/bin/env python3
"""Prototype: Tone Pairs with a sliding pill on the bottom nav and its menus (zhcy/tone/slide/, 2026-12-24).

slide_proto.js and slide_proto.css go into a copy of the built page. The nav hides itself on a scroll down, as on the
live page. Run after build.py:  python3 zhcy/tone/_build/slide_proto.py
"""
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
TONE = HERE.parent
s = (TONE / "index.html").read_text(encoding="utf-8")


def swap(old, new):
    global s
    assert s.count(old) == 1, (s.count(old), old)
    s = s.replace(old, new)


# One folder deeper: relative addresses climb one more level.
s = s.replace('"../#', '"../../#').replace("url(../fonts/", "url(../../fonts/").replace("url(fonts/", "url(../fonts/")
s = re.sub(r"fetch\('(?=[a-z]+[./])", "fetch('../", s)
# The pill owns a sideways drag on the row: the old footer swipe and the rubber band stand down.
swap("    row = e.target.closest('.actions');\n", "    row = null;   // slide prototype\n")
swap("  if(calm() || Math.abs(dx) <= Math.abs(dy)) return;\n  const max = STRIP.scrollWidth", "  return;   // slide prototype\n  const max = STRIP.scrollWidth")
swap("let v0 = null; try{ v0 = sessionStorage.getItem('tone:view')", (HERE / "slide_proto.js").read_text(encoding="utf-8") + "let v0 = null; try{ v0 = sessionStorage.getItem('tone:view')")
# The double tap on 20 opens the pill's own tray; with a mouse, the tall two-column list as before (deckTray).
swap("tapT = 0; deckPanel(!dpOpen); return; }", "tapT = 0; deckTray(); return; }")
swap("y.setAttribute('aria-controls', 'dpanel');", "y.setAttribute('aria-controls', 'dtray');")
# The readings menu ends at 義: no 全部 row (a double tap on 調 still turns everything off or on).
swap("$('#rlist').lastChild.setAttribute('role', 'menuitem'); $('#rlist').lastChild.setAttribute('aria-label', 'Reset: all off, or all on');", "$('#rlist').lastChild.remove();")
# A page that scrolls by itself (the robot, a word brought into view) must not take the nav away mid-slide.
swap("if(y < 40 || panel()){", "if(y < 40 || panel() || /\\b(sliding|tray)\\b/.test(document.documentElement.className)){")
# The grid's and the card's own pinch stand aside while Safari has the page zoomed.
swap("const live = () => VIEW === 'home' || VIEW === 'books';", "const live = () => (VIEW === 'home' || VIEW === 'books') && !pageZoomed();")
swap("n.textContent = msg; clearTimeout(noteTimer);", "n.textContent = msg; placeNote(n); clearTimeout(noteTimer);")
# A preview never scrolls the page (window.HELD): see hold() in slide_proto.js.
swap("function keepInView(li, center){\n", "function keepInView(li, center){\n  if(window.HELD) return;\n")
swap("function list(keep){ ", "function list(keep){ if(window.KEEP) keep = true; ")
# At the very end of the page the menus come back by themselves.
swap("if(acc > 12) bars(true); else if(acc < -8) bars(false);", "const end = y + innerHeight >= document.documentElement.scrollHeight - 4; if(end || acc < -8) bars(false); else if(acc > 12) bars(true);")
# While the page follows the pill (window.PVON) it changes at once: no twinkling in, no audio fetched ahead.
swap("function sprinkle(els, spread){\n  if(calm()) return;", "function sprinkle(els, spread){\n  if(calm() || window.PVON) return;")
swap("  const tw = true; twinkleIn = false;", "  if(window.PVON){ twinkleIn = false; return; }\n  const tw = true; twinkleIn = false;")
swap("  if(queued) return; queued = true;\n  const todo", "  if(queued || window.PVON) return; queued = true;\n  const L = W, todo")
# The audio preloader keeps to the deck it began with (on the live page a quick deck switch stops it with an error).
swap("const w = W[todo.shift()];", "const w = L[todo.shift()];")
i = s.index("</style>", s.index(".rlist>.rall"))
s = s[:i] + (HERE / "slide_proto.css").read_text(encoding="utf-8") + s[i:]
swap('<meta name="theme-color"', '<meta name="robots" content="noindex">\n<!-- Prototype: sliding pill on the bottom nav (2026-12-24). Live page: /zhcy/tone/ -->\n<meta name="theme-color"')
(TONE / "slide").mkdir(exist_ok=True)
(TONE / "slide" / "index.html").write_text(s, encoding="utf-8")
print("slide/index.html", len(s))
