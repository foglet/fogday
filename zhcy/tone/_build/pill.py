#!/usr/bin/env python3
"""The sliding pill on Tone Pairs' bottom nav and its menus (2026-12-24, tried out first at zhcy/tone/slide/).

build.py hands the finished page to apply(), which puts pill.js and pill.css in and changes the few lines of the page the
pill takes over. Each of those lines must be found exactly once, or the build stops: if you edit one of them in
template.html, change it here too.
"""
from pathlib import Path

HERE = Path(__file__).resolve().parent


def apply(s):
    def swap(old, new):
        nonlocal s
        if s.count(old) != 1:
            raise SystemExit(f"pill.py: cannot find exactly one: {old[:70]!r}")
        s = s.replace(old, new)

    # The pill owns a sideways drag on the row: the old footer swipe and the rubber band stand down.
    swap("    row = e.target.closest('.actions');\n", "    row = null;   // the pill has it (pill.js)\n")
    swap("  if(calm() || Math.abs(dx) <= Math.abs(dy)) return;\n  const max = STRIP.scrollWidth", "  return;   // the pill has it (pill.js)\n  const max = STRIP.scrollWidth")
    swap("let v0 = null; try{ v0 = sessionStorage.getItem('tone:view')", (HERE / "pill.js").read_text(encoding="utf-8") + "let v0 = null; try{ v0 = sessionStorage.getItem('tone:view')")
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
    # A preview never scrolls the page (window.HELD): see hold() in pill.js.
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
    s = s[:i] + (HERE / "pill.css").read_text(encoding="utf-8") + s[i:]
    return s
