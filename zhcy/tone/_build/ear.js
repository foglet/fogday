/* Ear Training (2026-12-22): the middle of Tone Pairs when the ear is on; the header and bottom row stay. Hear two, three or
   four words and tap any that share a tone pair. Built into the page by build.py, in a shadow root so its styles and the page's stay apart; colours and
   the character fonts come through from the page. Data: quiz/quiz.json, from quiz_proto.py. */
window.EAR = (() => {
'use strict';
const CSS = `
*,*::before,*::after{box-sizing:border-box}
:host{flex:1;display:flex;flex-direction:column}
:host([hidden]){display:none}
button{font:inherit;color:inherit;border:0;background:none;padding:0;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
:focus{outline:none}:focus-visible{outline:1px solid var(--line-strong);outline-offset:3px}
#main{flex:1;display:flex;flex-direction:column;width:100%;max-width:30rem;margin:0 auto;color:var(--ink);font:400 16px/1.45 var(--font)}
.stage{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:space-evenly;gap:8px;padding-top:8px;text-align:center}
.hint{margin:auto;color:var(--ink-2)}
.opts{display:grid;grid-template-columns:1fr 1fr;gap:20px 10px;justify-items:center;width:100%}
.opt{min-width:0;max-width:170px}
.n3 .opt:first-child{grid-column:1/-1}   /* three: one above two */
.ltr{display:grid;place-items:center;width:132px;height:132px;border-radius:50%;background:var(--surface-2);font:var(--qw,400) 46px/1.1 var(--qf,var(--cy));transition:background-color .15s,transform .2s}
.ltr[aria-pressed="true"]{background:var(--accent);color:var(--on-primary)}
.ltr.on{transform:scale(1.08)}
.shown .opts{gap:8px 10px}.shown .ltr{width:100px;height:100px;margin:0 auto;font-size:36px}
.m1 .ltr{background:var(--primary);color:var(--on-primary)}
.rev{margin-top:4px}.rev>*{display:block;margin:0 auto;font-style:normal}
.rev span{color:var(--primary);font-size:18px}
.rev svg{display:inline-block;vertical-align:middle;width:52px;height:23px;margin:0 6px 0 0;fill:none;stroke:var(--ink-2);stroke-width:2;stroke-linecap:round}.rev circle{fill:var(--ink-2);stroke:none}
.rev i{display:inline;color:var(--ink-2);font-variant-numeric:tabular-nums}.rev small{color:var(--ink-2);font-size:14px;line-height:1.3}
.m1 .rev svg{stroke:var(--primary)}.m1 .rev i{color:var(--primary)}.m1 .rev circle{fill:var(--primary)}
.foot{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:8px;min-height:72px;padding-bottom:10px}
.askp{margin:0;color:var(--ink-2);font-size:14px;line-height:1.3;text-align:center}
.askp.no{color:var(--accent)}
.again{min-height:32px;padding:0 12px;color:var(--ink-2);font-size:14px}
/* None / Done and Next: the circles' light fill, regular type, no border. */
.pill,.go{height:36px;background:var(--surface-2);border-radius:999px;color:var(--ink-2);font-size:14px;line-height:1}
.pill{display:grid;grid-template-columns:1fr 1fr;width:176px}
.pill button{position:relative}.pill button::after,.go::after{content:"";position:absolute;inset:-5px 0}   /* 44px to tap */
.pill button+button::before{content:"";position:absolute;left:0;top:9px;bottom:9px;border-left:1px solid var(--line-strong)}
.pill:not(.done) button:first-child,.pill.done button:last-child:not(:disabled){color:var(--accent)}
.pill button:disabled{color:color-mix(in srgb,var(--ink-2) 60%,var(--paper));cursor:default}
.go{position:relative;min-width:88px;padding:0 20px}
@media (hover:hover){.go:hover,.pill button:not(:disabled):hover,.again:hover{color:var(--ink)}}
@media (prefers-reduced-motion:reduce){.ltr{transition:none}}
.vh{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
`;
const BASE = '/assets/echo/'; let $ = () => null, main = null;
const el = (tag, cls, html) => { const e = document.createElement(tag); if(cls) e.className = cls; if(html != null) e.innerHTML = html; return e; };
const shuffle = a => { a = a.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const any = a => a[Math.random() * a.length | 0];
const key = w => w.t.join('-');
/* A third tone before a third tone is said as a second, so 3-3 and 2-3 sound the same and never appear together. */
const same = (a, b) => a === b || (a === '2-3' && b === '3-3') || (a === '3-3' && b === '2-3');
/* ---------- tone pairs to repeat, kept on this device: r = pair -> {left: times still to hear it right, foil: the pair it was
   confused with} ---------- */
const LOG = 'tone:quiz';
let log = {};
try{ const l = JSON.parse(localStorage.getItem(LOG)); if(l && typeof l === 'object') log = l; }catch(e){}
if(!log.r){   // earlier visits kept counts of mix-ups in t: start from the three most frequent
  log.r = {}; Object.entries(log.t || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([k]) => { const [a, b] = k.split('>'); log.r[a] = {left: 2, foil: b}; });
}
log = {r: log.r};
const keep = () => { try{ localStorage.setItem(LOG, JSON.stringify(log)); }catch(e){} };
/* ---------- audio: the Tone Pairs way (see its template). Web Audio, so iPhone shows no media player; made inside a
   tap; dropped when the page is hidden; an <audio> player as the fallback. Every play here comes from a tap. ---------- */
const AC = window.AudioContext || window.webkitAudioContext;
const SILENT = 'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
let ctx = null, node = null, player = null, primed = false, token = 0;
const bytes = new Map();
const url = f => BASE + f.split('/').map(encodeURIComponent).join('/');
function fetchClip(f){
  if(!bytes.has(f)) bytes.set(f, fetch(url(f)).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null).then(a => { if(!a) bytes.delete(f); return a; }));
  return bytes.get(f);
}
function unlock(){
  try{ if(navigator.audioSession) navigator.audioSession.type = 'playback'; }catch(e){}
  if(!player) player = new Audio();
  if(!primed){ primed = true; player.src = SILENT; const p = player.play(); if(p) p.catch(() => { primed = false; }); }
  if(!AC) return;
  if(!ctx || ctx.state === 'closed'){ try{ ctx = new AC(); const n = ctx.createBufferSource(); n.buffer = ctx.createBuffer(1, 1, 22050); n.connect(ctx.destination); n.start(0); }catch(e){ ctx = null; } }
  if(ctx && ctx.state !== 'running'){ try{ const p = ctx.resume(); if(p) p.catch(() => {}); }catch(e){} }
}
function hush(){ token++; try{ if(node) node.stop(); }catch(e){} node = null; if(player && !player.src.startsWith('data:')) player.pause(); }
async function play(f, then){   // then: called when the clip has played to its end
  hush(); unlock(); const t = token, c = ctx;
  const fail = () => { if(t === token) tell(X.noClip, true); };
  const rate = (() => { try{ return +localStorage.getItem('zh:rate') || 1; }catch(e){ return 1; } })();   // the footer's speed
  const viaPlayer = () => { player.onended = () => { if(t === token && then) then(); }; player.src = url(f); player.preservesPitch = true; player.defaultPlaybackRate = player.playbackRate = rate; const p = player.play(); if(p) p.catch(e => { if(e.name !== 'AbortError') fail(); }); };
  if(rate !== 1) return viaPlayer();   // Web Audio would change the pitch with the speed
  const a = await fetchClip(f); if(t !== token) return;
  if(!a) return fail();
  let b = null;
  if(c) b = await new Promise(ok => { try{ const r = c.decodeAudioData(a.slice(0), ok, () => ok(null)); if(r && r.catch) r.catch(() => {}); }catch(e){ ok(null); } });
  if(t !== token) return;
  if(b && c.state !== 'running') await Promise.race([c.resume().catch(() => {}), new Promise(r => setTimeout(r, 400))]);
  if(t !== token) return;
  if(!b || c.state !== 'running') return viaPlayer();
  node = c.createBufferSource(); node.buffer = b; node.connect(c.destination);
  node.onended = () => { if(t === token && then) then(); }; node.start();
}
const drop = () => { hush(); if(ctx){ try{ ctx.close(); }catch(e){} ctx = null; } };
document.addEventListener('visibilitychange', () => { if(document.hidden) drop(); });
addEventListener('pagehide', drop);
addEventListener('pageshow', e => { if(e.persisted) primed = false; });
function tell(s, show){ $('#live').textContent = s; if(show){ const h = $('.hint, .askp'); if(h) h.textContent = s; } }
/* ---------- the twenty tone pairs; each tone drawn as its melody ---------- */
const LINE = {1: x => `<path d="M${x} 4h17"/>`, 2: x => `<path d="M${x} 13 ${x + 17} 4"/>`, 3: x => `<path d="M${x} 11Q${x + 7} 22 ${x + 17} 10"/>`,
  4: x => `<path d="M${x} 3 ${x + 17} 17"/>`, 0: x => `<circle cx="${x + 5}" cy="11" r="2.6"/>`};
const PAIRS = [1, 2, 3, 4].flatMap(a => [1, 2, 3, 4, 0].map(b => a + '-' + b));
/* ---------- text, in the page's six languages; the page says which (EAR.enter, EAR.lang). As on the cards, 简 and 繁 also switch
   the characters and keep the English meanings. ---------- */
let LANG = 'en';
const TXT = {
  en: {title: 'Ear Training', tap: 'Tap to listen', prompt: 'Tap any that match',
    none: 'None', check: 'Done', retry: 'Try again', show: 'Show me',
    right: 'Right. ', noneIs: 'None match.', allAre: p => `All four are ${p}.`, are: (a, p) => `${a} are ${p}.`, and: ' and ', next: 'Next',
    noClip: 'That clip did not play. Tap to try again.', noLoad: 'The words did not load. Refresh to try again.'},
  fr: {title: 'Écoute', tap: 'Touche pour écouter', prompt: 'Touche ceux qui ont les mêmes tons',
    none: 'Aucun', check: 'Valider', retry: 'Réessaie', show: 'Montre-moi',
    right: 'Exact. ', noneIs: 'Tous différents.', allAre: p => `Les quatre sont ${p}.`, are: (a, p) => `${a} sont ${p}.`, and: ' et ', next: 'Suivant',
    noClip: 'Le son ne s’est pas lancé. Touche pour réessayer.', noLoad: 'Les mots ne se sont pas chargés. Actualise la page.'},
  es: {title: 'Oído', tap: 'Toca para escuchar', prompt: 'Toca las que tienen los mismos tonos',
    none: 'Ninguna', check: 'Listo', retry: 'Inténtalo otra vez', show: 'Muéstramelo',
    right: 'Correcto. ', noneIs: 'Ninguna coincide.', allAre: p => `Las cuatro son ${p}.`, are: (a, p) => `${a} son ${p}.`, and: ' y ', next: 'Siguiente',
    noClip: 'El audio no sonó. Toca para reintentar.', noLoad: 'Las palabras no se cargaron. Actualiza la página.'},
  de: {title: 'Hörtraining', tap: 'Tippen zum Anhören', prompt: 'Tippe auf alle mit denselben Tönen',
    none: 'Keine', check: 'Fertig', retry: 'Versuch es noch einmal', show: 'Zeig es mir',
    right: 'Richtig. ', noneIs: 'Keine sind gleich.', allAre: p => `Alle vier sind ${p}.`, are: (a, p) => `${a} sind ${p}.`, and: ' und ', next: 'Weiter',
    noClip: 'Der Ton wurde nicht abgespielt. Tippe noch einmal.', noLoad: 'Die Wörter wurden nicht geladen. Lade die Seite neu.'},
  zh: {title: '听力训练', tap: '点一下开始听', prompt: '点选声调相同的词',
    none: '没有', check: '完成', retry: '再试一次', show: '看答案',
    right: '对了。', noneIs: '都不相同。', allAre: p => `四个都是 ${p}。`, are: (a, p) => `${a} 是 ${p}。`, and: ' 和 ', next: '下一题',
    noClip: '没有播放成功，请再点一次。', noLoad: '词语没有加载成功，请刷新页面。'},
  zht: {title: '聽力訓練', tap: '點一下開始聽', prompt: '點選聲調相同的詞',
    none: '沒有', check: '完成', retry: '再試一次', show: '看答案',
    right: '對了。', noneIs: '都不相同。', allAre: p => `四個都是 ${p}。`, are: (a, p) => `${a} 是 ${p}。`, and: ' 和 ', next: '下一題',
    noClip: '沒有播放成功，請再點一次。', noLoad: '詞語沒有載入成功，請重新整理頁面。'}};
let X = TXT[LANG], screen = null;   // screen: what the language button redraws
const form = w => LANG === 'zh' ? w.hs || w.w : LANG === 'zht' ? w.ht || w.w : w.w, mean = w => w[LANG] || w.en, hz = () => LANG === 'zht' ? 'zh-Hant' : 'zh-Hans', cjk = () => LANG[0] === 'z';
let round = [], at = 0, answered = false, seq = 0, replay = null, redress = null;
/* Two, three or four words, mixed (SIZES), always the same question: tap any that match. None of them, some or all share a tone
   pair. Words that do not match each have another pair one
   syllable away, so the whole pattern has to be heard. Never two pairs that sound the same (2-3 and 3-3), never neutral against
   a full tone after the same first tone (too close to be fair), no shared syllables, and a different voice for each. */
const voiceOf = f => f.slice(0, -4).split(/[_.]/).pop();
const bare = w => w.s.map(x => x.normalize('NFD').replace(/[\u0304\u0301\u030c\u0300]/g, '').toLowerCase());
const clash = (p, q) => same(p, q) || (p[0] === q[0] && (p[2] === '0') !== (q[2] === '0'));
const near = (p, q) => { const [a, b] = p.split('-'), [c, d] = q.split('-'); return !same(p, q) && (a === c) !== (b === d) && !(a === c && (b === '0' || d === '0')); };
const by = {};   // tone pair -> its words
const apart = (x, y) => !bare(x).some(z => bare(y).includes(z));
function toneSet(p, n, size, foil){   // [[word, clip] x size], p first: n words of p (n = 1: none match), the rest each of a different pair (foil first); else null
  for(let i = 0; i < 6000; i++){
    const ks = Array(n).fill(p); if(foil && n < size && !clash(p, foil)) ks.push(foil);
    for(const f of shuffle(PAIRS.filter(q => near(p, q)))) if(ks.length < size && !ks.some(k => clash(k, f))) ks.push(f);
    if(ks.length < size) continue;
    const ws = ks.map(k => any(by[k]));
    if(ws.some((x, j) => ws.some((y, k) => k > j && (x === y || !apart(x, y))))) continue;
    const fs = ws.map(w => any(w.a));
    if(new Set(fs.map(voiceOf)).size === size) return ws.map((w, j) => [w, fs[j]]);
  }
  return null;
}
const SIZES = [2, 3, 3, 4, 4]; let sizes = [];
/* How many words share the pair (1: none match). Two words: even odds. Three: none, each of the three pairs, and all equally often. */
const MANY = {2: [1, 2], 3: [1, 2, 2, 2, 3], 4: [1, 1, 2, 2, 2, 2, 3, 3, 3, 4]};
function makeSet(p, foil){   // foil: a missed pair coming back; never as two words, where a guess is right half the time
  let size = foil ? any([3, 3, 4]) : 0;
  if(!size){ if(!sizes.length) sizes = shuffle(SIZES); size = sizes.pop(); }
  const n = foil && size === 4 ? any([1, 2, 2, 2, 3, 3]) : any(MANY[size]);
  const set = toneSet(p, n, size, foil) || toneSet(p, 2, size) || toneSet(p, 1, size);
  const q = shuffle(set); q.of = p; return q;
}
/* No end and no score. Questions are made as you go, one for each of the twenty tone pairs in random order, then again. A pair
   missed on the first try comes back three questions later with new words and the pair it was confused with, then again, until it
   has been heard right twice. Never two repeats in a row, so the others keep coming too. */
let bag = [], last = false;
const due = {};   // pair -> the question it may come back at
Object.keys(log.r).forEach((p, i) => { due[p] = 1 + i * 2; });
function more(){
  while(round.length < at + 2){
    const n = round.length, prev = n && round[n - 1].of, back = last ? null : Object.keys(log.r).filter(p => (due[p] || 0) <= n && p !== prev).sort((a, b) => (due[a] || 0) - (due[b] || 0))[0];
    if(back){ due[back] = n + 6; last = true; round.push(makeSet(back, log.r[back].foil || pickFoil(back))); continue; }
    if(!bag.length) bag = shuffle(PAIRS);
    last = false; round.push(makeSet(bag.pop()));
  }
}
const pickFoil = p => any(PAIRS.filter(x => near(p, x)));
function missed(p, foil){ log.r[p] = {left: 2, foil: foil || (log.r[p] || {}).foil}; due[p] = at + 3; keep(); }
function heardRight(p){ const x = log.r[p]; if(!x) return; if(--x.left > 0) due[p] = at + 5; else{ delete log.r[p]; delete due[p]; } keep(); }
/* Each question is written in one of the page's non-cursive fonts, picked at random among those that can draw all its words; a pick in
   the 字 menu rewrites the question on screen. The next question's font is loaded ahead. */
let PAGE = {fonts: ['kai'], draws: () => true};
const textOf = q => q.map(x => form(x[0])).join(''), weight = k => k === 'song' || k === 'hei' ? 500 : 400;
function fontOf(q){ const t = textOf(q); if(!q.font || !PAGE.draws(q.font, t)) q.font = any(PAGE.fonts.filter(k => PAGE.draws(k, t) && k !== lastFont)) || 'kai'; return q.font; }
let lastFont = '';
function loadFont(q){ const k = fontOf(q); lastFont = k; try{ return document.fonts.load(`${weight(k)} 46px ${getComputedStyle(document.body).getPropertyValue('--' + k)}`, textOf(q)).catch(() => {}); }catch(e){ return Promise.resolve(); } }
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
let heard = false;   // phones allow sound only after a touch: until then the first question waits, and any tap plays it
/* quiet: draw the same question again (a language change) without playing; shown: with its answer open. */
function ask(quiet, shown){
  more(); screen = () => ask(true); const q = round[at], st = el('section', 'stage'), row = el('div', 'opts'), cards = [];
  for(const k of [...bytes.keys()].slice(0, Math.max(0, bytes.size - 60))) bytes.delete(k);   // long sessions: keep only recent clips
  answered = false;
  const items = q, N = q.length;
  const light = i => cards.forEach((c, j) => c.firstChild.classList.toggle('on', j === i));
  const one = i => { const n = ++seq; light(i); play(items[i][1], () => { if(n === seq) light(-1); }); };
  const all = () => { heard = true; main.removeEventListener('click', first); if(!answered && !q.tries) prompt.textContent = X.prompt;
    const n = ++seq; let i = 0; const go = () => { if(n !== seq) return; if(i === items.length) return light(-1); light(i); play(items[i++][1], () => setTimeout(go, 250)); }; go(); };
  const first = e => { if(!e.target.closest('button')) all(); };
  /* The circles, each with its characters. A tap plays one and marks it as matching; another tap plays it and takes the mark
     off. The first tap of a visit only starts the sound. */
  const dress = () => { const k = fontOf(q); row.style.setProperty('--qf', `var(--${k})`); row.style.setProperty('--qw', weight(k)); };
  dress(); redress = k => { if(PAGE.draws(k, textOf(q))) q.font = k; dress(); };
  replay = all;
  const on = new Set(), prompt = el('p', 'askp', X.prompt), ft = el('div', 'foot'), tools = el('div', 'bar2');
  row.classList.add('n' + N); prompt.id = 'askp'; row.setAttribute('role', 'group'); row.setAttribute('aria-labelledby', 'askp');
  items.forEach(([o, f], i) => {
    fetchClip(f);
    const c = el('div', 'opt'), b = el('button', 'ltr', form(o)); b.lang = hz(); b.onclick = () => pick(i);
    c.append(b); cards.push(c); row.append(c);
  });
  /* The pill answers. Its red word follows the marks: None with nothing marked, Done with two or more. */
  const pill = el('div', 'pill'), none = el('button', '', X.none), ok = el('button', '', X.check); pill.append(none, ok);
  const set = () => { pill.classList.toggle('done', on.size > 0); ok.disabled = on.size < 2; cards.forEach((c, i) => c.firstChild.setAttribute('aria-pressed', on.has(i))); };
  function pick(i){ if(!heard) return all(); if(!answered){ on.has(i) ? on.delete(i) : on.add(i); set(); } one(i); }
  none.onclick = () => { if(!heard) return all(); on.clear(); set(); answer([]); };
  ok.onclick = () => answer([...on].sort());
  q.tries = q.tries || 0; set();
  st.append(row, tools); ft.append(prompt, pill); main.replaceChildren(st, ft);
  if(q.tries && !shown){ prompt.textContent = X.retry; prompt.classList.add('no'); if(q.tries > 1) offer(); }
  if(shown){ answered = true; draw(shown.give); }
  else if(!heard){ prompt.textContent = X.tap; main.addEventListener('click', first); }
  else if(quiet){ seq++; hush(); }
  else{ cards[0].firstChild.focus({preventScroll: true}); all(); }
  /* A new question eases in, one circle after the other, once its font is there (or after half a second). */
  const ready = loadFont(q);
  if(!quiet && !calm()){
    cards.forEach(c => { c.style.opacity = 0; });
    Promise.race([ready, new Promise(ok => setTimeout(ok, 500))]).then(() => cards.forEach((c, i) => { c.style.opacity = '';
      c.animate([{opacity: 0, transform: 'scale(.7)'}, {opacity: 1, transform: 'none'}], {duration: 450, delay: i * 150, easing: 'ease-in', fill: 'backwards'}); }));
  }
  if(round[at + 1]){ fetchClip(round[at + 1][0][1]); loadFont(round[at + 1]); }
  function offer(){ const b = el('button', 'again', X.show); b.onclick = () => answer([], true); tools.append(b); }
  function match(){   // [the shared tone pair or undefined, the places that have it]
    const t = items.map(x => key(x[0])), p = t.find((x, i) => t.indexOf(x) !== i); return [p, p ? t.map((_, i) => i).filter(x => t[x] === p) : [], t];
  }
  function answer(on, give){   // a wrong answer shows nothing: "Try again". Only first tries count toward the pairs to repeat; after two misses, "Show me".
    if(answered) return;
    const [p, all, t] = match();
    if(on.join() !== all.join() && !give){
      if(!q.tries++){   // the pair to repeat: the one that matched, or with no match one of those marked
        const marked = [...new Set(on.map(x => t[x]))]; const aim = p || marked[0] || q.of; missed(aim, marked.find(x => x !== aim));
      }
      prompt.textContent = X.retry; prompt.classList.add('no'); $('#live').textContent = ''; setTimeout(() => tell(X.retry), 50);
      if(q.tries === 2) offer();
      return;
    }
    answered = true; if(!q.tries && N > 2) heardRight(p || q.of);
    draw(give);
  }
  function draw(give){
    const [p, all] = match(), w = all.map(x => form(items[x][0])), names = w.slice(0, -1).join(cjk() ? '、' : ', ') + X.and + w[w.length - 1];
    screen = () => ask(true, {give});
    show((give ? '' : X.right) + (!p ? X.noneIs : all.length === 4 ? X.allAre(p) : X.are(names, p)), x => all.includes(x) ? 'm1' : 'rest');
  }
  function show(text, mark){
    tools.replaceChildren();
    items.forEach(([o], j) => {
      cards[j].firstChild.removeAttribute('aria-pressed');
      if(mark(j)) cards[j].classList.add(mark(j));
      const [x, y] = o.t, d = el('div', 'rev', `<span>${o.p}</span><svg viewBox="0 0 46 20" aria-hidden="true">${LINE[x](3)}${LINE[y](26)}</svg><i>${x}-${y}</i><small></small>`);
      d.lastChild.textContent = mean(o); cards[j].append(d);
    });
    st.classList.add('shown');
    const nx = el('button', 'go', X.next);
    nx.onclick = () => { heard = true; seq++; at++; ask(); };
    ft.replaceChildren(nx); nx.focus({preventScroll: true});
    tell(text + ' ' + items.map(([o]) => form(o) + ', ' + o.p + ', ' + mean(o)).join('. '));
  }
}
let loading = null;
const load = () => loading || (loading = fetch('quiz/quiz.json').then(r => { if(!r.ok) throw 0; return r.json(); }).then(d => { for(const w of d) (by[key(w)] = by[key(w)] || []).push(w); })
  .catch(e => { loading = null; throw e; }));
let open = false;
return {
  title: l => TXT[l].title,
  setup(o){ PAGE = o; },   // fonts: the ids to pick from; draws(id, text): whether that font has every character
  font(k){ if(open && redress) redress(k); },   // picked in the 字 menu
  mount(host){ const root = host.attachShadow({mode: 'open'}); root.innerHTML = '<style>' + CSS + '</style><p class="vh" id="live" aria-live="polite"></p><div id="main"></div>';
    $ = q => root.querySelector(q); main = $('#main'); },
  /* tapped: opened by a tap, so the sound may start at once; otherwise (a refresh) the first tap in the middle starts it. */
  enter(l, tapped){ open = true; LANG = l; X = TXT[l]; if(tapped){ heard = true; unlock(); }
    load().then(() => { if(!open) return; if(answered && screen) screen(); else ask(); }, () => { if(open) main.replaceChildren(el('p', 'hint', X.noLoad)); }); },
  leave(){ open = false; seq++; hush(); },
  lang(l){ LANG = l; X = TXT[l]; if(open && screen) screen(); },
  again(){ if(open && replay && heard) replay(); }   // the speed button: the words at the new speed
};
})();
