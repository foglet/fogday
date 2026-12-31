#!/usr/bin/env python3
"""/zhcy/tone/easy/: a test of Ear Training that starts easy (2026-12-31). The live page is not touched.

Made from ear.js by the replacements below, so it stays the same game. Each must match exactly once; if ear.js changes under
one, the build stops here. Run: python3 zhcy/tone/_build/easy_proto.py

Four steps, no level menu. Up after four right on the first try in a row, down after two misses (kept in tone:easy:step):
  1  two words, both syllables' tones differ, one voice, tone lines showing
  2  three words, still far apart, one voice, lines after a miss
  3  three words, one syllable apart, mixed voices, lines after a miss
  4  Ear Training as it is on the live page
A miss on steps 1 to 3 replays the words in one voice, each with its line lit. Missed pairs come back as two words.
?step=1..4 opens at that step.
"""
import json, pathlib, sys
B = pathlib.Path(__file__).resolve().parent
js = (B / 'ear.js').read_text('utf-8')

def sub(old, new):
    global js
    n = js.count(old)
    if n != 1: sys.exit(f'easy_proto.py: found {n} times, wanted 1: {old[:90]!r}')
    js = js.replace(old, new)

# its own memory, and the live page's words
sub("const LOG = 'tone:quiz';", "const LOG = 'tone:easy';")
sub("const HIST = 'tone:ear';", "const HIST = 'tone:easy:hist';")
sub("fetch('quiz/quiz.json')", "fetch('../quiz/quiz.json')")

# the lines: their room is kept from the start, so nothing moves when they appear
sub(".rev small{font-size:13px;line-height:1.3}", """.rev small{font-size:13px;line-height:1.3}
.lines:not(.shown) .ltr{margin-top:calc(.5em + 9px)}.lines:not(.shown):not(.see) .ltr svg{visibility:hidden}
.lines:not(.shown) .ltr svg{stroke-width:2.6;transition:color .15s}""")

# the steps
sub("const SIZES = [2, 3, 3, 4, 4]; let sizes = [];", """const SIZES = [2, 3, 3, 4, 4]; let sizes = [];
const STEP = 'tone:easy:step'; let step = {at: 1, up: 0, down: 0};
try{ const s = JSON.parse(localStorage.getItem(STEP)); if(s && s.at >= 1 && s.at <= 4) step = {at: s.at | 0, up: s.up | 0, down: s.down | 0}; }catch(e){}
{ const m = /[?&]step=([1-4])/.exec(location.search); if(m){ step = {at: +m[1], up: 0, down: 0}; try{ sessionStorage.removeItem(HIST); }catch(e){} } }
const keepStep = () => { try{ localStorage.setItem(STEP, JSON.stringify(step)); }catch(e){} };
/* First tries only. A change of step drops the question made ahead, so the next one is already at the new step. */
function count(ok){
  const was = step.at;
  if(ok){ if(++step.up >= 4){ step.up = step.down = 0; if(step.at < 4) step.at++; } }
  else{ step.up = 0; if(++step.down >= 2){ step.down = 0; if(step.at > 1) step.at--; } }
  if(step.at !== was) round.length = at + 1;
  keepStep();
}
const far = (p, q) => p[0] !== q[0] && p[2] !== q[2];
/* Steps 1 and 2 leave out the neutral tone, and 3-3, which is said 2-3 and so does not sound like its line. */
const plain = p => p[2] !== '0' && p !== '3-3';
const shared = ws => ws.map(w => first(w).map(voiceOf)).reduce((a, b) => a.filter(v => b.includes(v)));
function easySet(p, n, size, foil, lv){   // as toneSet, by step; every word has a clip in the voice q.voice
  const ok = lv < 3 ? far : near;
  for(let i = 0; i < 3000; i++){
    const ks = Array(n).fill(p); if(foil && n < size && ok(p, foil) && (lv > 2 || plain(foil)) && !clash(p, foil)) ks.push(foil);
    for(const f of shuffle(PAIRS.filter(q => ok(p, q) && (lv > 2 || plain(q))))) if(ks.length < size && !ks.some(k => clash(k, f) || (lv < 3 && k !== p && !far(k, f)))) ks.push(f);
    if(ks.length < size) continue;
    const ws = ks.map(k => any(by[k]));
    if(ws.some((x, j) => ws.some((y, k) => k > j && (x === y || !apart(x, y))))) continue;
    const vs = shared(ws); if(!vs.length) continue;
    const voice = any(vs), fs = ws.map(w => any(first(w).filter(f => lv < 3 ? voiceOf(f) === voice : true)));
    if(lv > 2 && new Set(fs.map(voiceOf)).size < size) continue;
    return Object.assign(ws.map((w, j) => [w, fs[j]]), {voice});
  }
  return null;
}""")
sub("  let size = foil ? any([3, 3, 4]) : 0;", """  const lv = step.at;
  if(lv < 4 || foil){
    const size = foil || lv === 1 ? 2 : 3, n = any(MANY[size]), s = easySet(p, n, size, foil, lv) || easySet(p, 2, size, null, lv);
    if(s){ const q = shuffle(s); q.of = p; q.voice = s.voice; q.step = lv; return q; }
  }
  let size = foil ? any([3, 3, 4]) : 0;""")
sub("const q = shuffle(set); q.of = p; return q;", "const q = shuffle(set); q.of = p; q.step = 4; return q;")
sub("filter(p => (due[p] || 0) <= n && p !== prev)", "filter(p => (due[p] || 0) <= n && p !== prev && (step.at > 2 || plain(p)))")
sub("last = false; round.push(makeSet(bag.pop()));", "last = false; let p = bag.pop(); while(step.at < 3 && !plain(p)){ if(!bag.length) bag = shuffle(PAIRS); p = bag.pop(); } round.push(makeSet(p));")
sub("of: q.of, tries: q.tries || 0, done: q.done || null", "of: q.of, step: q.step, voice: q.voice, tries: q.tries || 0, done: q.done || null")
sub("{of: x.of, tries: x.tries, done: x.done}", "{of: x.of, step: x.step, voice: x.voice, tries: x.tries, done: x.done}")

# one voice while it is asked (steps 1 and 2), and on any of steps 1 to 3 after a miss; every voice once it is answered
sub("function fit(q){", "function fit(q){ if(q.step < 3 && !PAGE.acc()) return;")
sub("if(known.has(i)) turn[i] = (turn[i] + 1) % said[i].length;", "if(known.has(i) && !held()) turn[i] = (turn[i] + 1) % said[i].length;")
sub("  revoice();\n  const clip", """  revoice();
  const held = () => !answered && q.voice && (q.step < 3 || (q.step === 3 && q.tries > 0));
  const settle = () => { if(held()) said.forEach((l, i) => { const k = l.findIndex(f => voiceOf(f) === q.voice); if(k >= 0) turn[i] = k; }); };
  settle();
  const clip""")
sub("row.classList.add('n' + N);", "row.classList.add('n' + N); if(q.step < 4){ st.classList.add('lines'); if(q.step === 1 || q.tries) st.classList.add('see'); }")
LINES = """`<svg viewBox="0 0 72 18" aria-hidden="true"><g data-t="${x}">${LINE[x](9.5)}</g><g data-t="${y}">${LINE[y](45.5)}</g></svg>`"""
sub("    c.append(b); cards.push(c);", "    if(q.step < 4){ const [x, y] = o.t; b.insertAdjacentHTML('beforeend', " + LINES + "); }\n    c.append(b); cards.push(c);")
sub("cards[j].firstChild.insertAdjacentHTML('beforeend', " + LINES + ");", "if(!cards[j].querySelector('svg')) cards[j].firstChild.insertAdjacentHTML('beforeend', " + LINES + ");")

# answers: count the step; a miss shows the lines and plays the words again, one after another
sub("missed(aim, marked.find(x => x !== aim));", "missed(aim, marked.find(x => x !== aim)); count(false);")
sub("if(q.tries === 2) offer();\n      return;", """if(q.tries === 2) offer();
      if(q.step < 4){ st.classList.add('see'); prompt.textContent = X.lines; settle(); replay(); }
      return;""")
sub("setTimeout(() => tell(X.retry), 50);", "setTimeout(() => tell(q.step < 4 ? X.lines : X.retry), 50);")
sub("prompt.textContent = X.retry; prompt.classList.add('no'); if(q.tries > 1) offer();", "prompt.textContent = q.step < 4 ? X.lines : X.retry; prompt.classList.add('no'); if(q.tries > 1) offer();")
sub("answered = true; if(!q.tries && N > 2) heardRight(p || q.of);", "answered = true; if(!q.tries){ heardRight(p || q.of); count(true); }\n    more(); fetchClip(round[at + 1][0][1]); loadFont(round[at + 1]);")
sub("function draw(give){", "function draw(give){ st.classList.remove('see');")
for a, b in {
  "retry: 'Try again',": "Try again. Follow the lines as you listen.",
  "retry: 'Réessaie',": "Réessaie. Suis les lignes en écoutant.",
  "retry: 'Inténtalo otra vez',": "Inténtalo otra vez. Sigue las líneas al escuchar.",
  "retry: 'Versuch es noch einmal',": "Versuch es noch einmal. Folge beim Hören den Linien.",
  "retry: '再试一次',": "再试一次，边听边看声调线。",
  "retry: '再試一次',": "再試一次，邊聽邊看聲調線。"}.items():
    sub(a, a + f" lines: {json.dumps(b, ensure_ascii=False)},")

PAGE = """<!doctype html>
<html lang="en">
<head>
<!-- Test: Ear Training that starts easy (2026-12-31). Written by ../_build/easy_proto.py; do not edit here. Live page: /zhcy/tone/#ear -->
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#fbf8f1">
<title>Ear Training, easy start | fogday</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Rubik:wght@400;600&family=Noto+Serif+SC:wght@500&family=Noto+Serif+TC:wght@500&display=swap" rel="stylesheet">
<style>
:root{color-scheme:light;--paper:#fbf8f1;--surface-2:#f3efe4;--ink:#1d2421;--ink-2:#5f6b66;--line-strong:#c9c0aa;--primary:#1f5c4a;--on-primary:#fffdf7;--accent:#c41e3a;--hl:#895a00;
  --font:"Rubik","PingFang SC","Noto Sans SC",system-ui,-apple-system,"Segoe UI",sans-serif;
  --song:"Songti SC","STSong","Noto Serif SC","Noto Serif CJK SC","Source Han Serif SC","SimSun",serif;--cy:var(--song)}
html[lang="zh-Hant"]{--song:"Songti TC","Noto Serif TC","Noto Serif CJK TC","PMingLiU",serif}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--paper);color:var(--ink);font:400 16px/1.45 var(--font);display:flex;flex-direction:column;min-height:100vh;min-height:100svh;
  padding:env(safe-area-inset-top) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}
header{width:100%;max-width:30rem;margin:0 auto;padding:8px 0}
h1{margin:0;font-size:1.125rem;font-weight:600;line-height:1.1;letter-spacing:.06em;text-transform:uppercase}
h1 a{display:inline-flex;align-items:center;min-height:44px;color:inherit;text-decoration:none}
h1 a:focus-visible{outline:1px solid var(--line-strong);outline-offset:3px}
main{flex:1;display:flex;flex-direction:column}
</style>
</head>
<body>
<header><h1><a href="../" id="ttl">Ear Training</a></h1></header>
<main id="ear"></main>
<script>
__EAR__
</script>
<script>
(() => {
  const get = k => { try{ const v = localStorage.getItem(k); try{ return JSON.parse(v); }catch(e){ return v; } }catch(e){ return null; } };
  const L = ['en', 'fr', 'es', 'de', 'zh', 'zht'], l = [get('tone:lang'), get('lang')].find(x => L.includes(x)) || 'en';
  document.documentElement.lang = {zh: 'zh-Hans', zht: 'zh-Hant'}[l] || l;
  document.getElementById('ttl').textContent = EAR.title(l);
  const DIALECT = __REGIONAL__;
  EAR.setup({font: () => 'song', zy: () => null, acc: () => false, regional: f => DIALECT.test(f)});
  EAR.mount(document.getElementById('ear'));
  EAR.marks({tn: 1, py: 1, zy: 0, df: 1, tc: 0});
  EAR.enter(l, false);
})();
</script>
</body>
</html>
"""
import re
m = re.search(r'\bREGIONAL = (/.+?/[a-z]*)[,;]', (B / 'template.html').read_text('utf-8'))
if not m: sys.exit('easy_proto.py: REGIONAL not found in template.html')
out = B.parent / 'easy' / 'index.html'; out.parent.mkdir(exist_ok=True)
out.write_text(PAGE.replace('__EAR__', js).replace('__REGIONAL__', m[1]), 'utf-8')
print(out, len(out.read_bytes()), 'bytes; dialects', m[1])
