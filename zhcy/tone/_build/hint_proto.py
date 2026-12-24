#!/usr/bin/env python3
"""Prototype: a hint, outside the pill, that the bottom nav has more icons (zhcy/tone/hint/, 2026-12-24).

A thin, faint arrow in the margin beside the bar: › at the start, ‹ at the far end, both in between. The five icons keep
their places (the tone glyph stays at the far right). A tap turns to the other five icons.
Made from the built page, so run after build.py:  python3 zhcy/tone/_build/hint_proto.py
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

# A tap beside the bar sends the row home; a tap on an arrow must not.
swap("!ev.target.closest('#strip,#fpanel,#rpanel')) stripHome();", "!ev.target.closest('#strip,#fpanel,#rpanel,.more')) stripHome();")

CSS = """<style>
/* Hint: the row has more icons on this side (outside the bar, no disc, no shadow). */
.actions>.more{position:absolute;z-index:3;bottom:calc(env(safe-area-inset-bottom) + 10px);display:grid;place-items:center;width:26px;height:44px;min-width:0;margin:0!important;padding:0!important;border:0;background:none!important;
  color:var(--ink-2)!important;opacity:.6;pointer-events:auto;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:opacity 250ms ease}
html.steady .actions>.more{bottom:10px}   /* level with the bar, as in pill.css */
.actions>.more.r{right:-4px}.actions>.more.l{left:-4px}
.actions>.more svg{width:8px;height:14px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.actions>.more.off{opacity:0;pointer-events:none}
.actions>.more:focus{outline:none}.actions>.more:focus-visible{opacity:1}
@media (prefers-reduced-motion:reduce){.actions>.more{transition:none}}
</style>
</head>"""
JS = """
<script>/* Hint arrows (prototype) */
(() => {
  const bar = document.querySelector('.actions'), strip = document.querySelector('#strip'), calm = matchMedia('(prefers-reduced-motion:reduce)');
  const make = (c, d, t) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'more off ' + c; b.setAttribute('aria-label', t);
    b.innerHTML = '<svg viewBox="0 0 8 14" aria-hidden="true"><path d="' + d + '"/></svg>'; bar.append(b); return b; };
  const l = make('l', 'M6.5 1.5 1.5 7l5 5.5', 'Back to the first icons'), r = make('r', 'M1.5 1.5 6.5 7l-5 5.5', 'More icons');
  const far = () => strip.scrollWidth - strip.clientWidth;
  function paint(){
    const x = strip.scrollLeft, m = far();
    for(const [b, on] of [[l, m > 2 && x > 2], [r, m > 2 && x < m - 2]]){ b.classList.toggle('off', !on); b.tabIndex = on ? 0 : -1; b.setAttribute('aria-hidden', String(!on)); }
  }
  const go = x => strip.scrollTo({left: x, behavior: calm.matches ? 'auto' : 'smooth'});
  l.addEventListener('click', () => go(0)); r.addEventListener('click', () => go(far()));
  strip.addEventListener('scroll', paint, {passive: true}); addEventListener('resize', paint); new ResizeObserver(paint).observe(strip); paint();
})();
</script>
</body>"""
swap("</head>", CSS)
swap("</body>", JS.lstrip("\n"))

swap('<meta name="theme-color"', '<meta name="robots" content="noindex">\n<!-- Prototype: arrows beside the bottom nav (2026-12-24). Live page: /zhcy/tone/ -->\n<meta name="theme-color"')
(TONE / "hint").mkdir(exist_ok=True)
(TONE / "hint" / "index.html").write_text(s, encoding="utf-8")
print("hint/index.html", len(s))
