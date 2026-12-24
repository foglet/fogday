/* Ear Training (2026-12-22): the middle of Tone Pairs when the ear is on; the header and bottom row stay. Hear two, three or
   four words and double tap any that share a tone pair. Built into the page by build.py, in a shadow root so its styles and the page's stay apart; colours and
   the character fonts come through from the page. Data: quiz/quiz.json, from quiz_proto.py. */
window.EAR = (() => {
'use strict';
const CSS = `
*,*::before,*::after{box-sizing:border-box}
:host{flex:1;display:flex;flex-direction:column;touch-action:pan-y}
:host([hidden]){display:none}
button{font:inherit;color:inherit;border:0;background:none;padding:0;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
/* The focus ring is for keyboards only: iPhone also draws it when the page itself moves the focus after a tap or swipe. */
:focus,:focus-visible{outline:none}#main[data-kb="1"] :focus-visible{outline:1px solid var(--line-strong);outline-offset:3px}
#main{flex:1;display:flex;flex-direction:column;width:100%;max-width:30rem;margin:0 auto;color:var(--ink);font:400 16px/1.45 var(--font)}
.stage{container-type:inline-size;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:space-evenly;gap:8px;padding-top:8px;text-align:center}
.hint{margin:auto;color:var(--ink-2)}
/* The circles are as far apart down as across (2026-12-23), circle to circle: rows step by --step, the distance from one column to the next.
   In the results the text under a circle and the marks over the next one sit inside that same gap. */
.opts{--step:calc(50cqi + 5px);--rg:10px;display:grid;grid-template-columns:1fr 1fr;gap:calc(var(--step) - 132px) 10px;justify-items:center;width:100%}
.opt{min-width:0;max-width:170px}
.n3 .opt:first-child{grid-column:1/-1}   /* three: one above two */
.ltr{display:grid;place-items:center;width:132px;height:132px;border-radius:50%;background:var(--surface-2);font:var(--qw,400) 46px/1.1 var(--qf,var(--cy));transition:background-color .15s,transform .3s cubic-bezier(0,0,.5,1)}
/* A press dips the circle (about 5px), quick in and soft out (2026-12-24); it never grows, which is the ring's sign for sound. */
.ltr:active{transform:scale(.96);transition-duration:.15s,.1s}
.ltr[aria-pressed="true"]{background:var(--accent);color:var(--on-primary)}
/* While a word sounds, the start screen's pulse (stBreathe) goes around its circle: a 1px green ring at 75%, 2px outside the circle at rest, that radiates
   5px out and returns in one breath, as long as the clip. --out: that 5px as a scale, for each circle size (132, 106, 90px). */
.ltr::before{content:"";position:absolute;inset:-3px;border:1px solid rgba(31,92,74,.75);border-radius:50%;opacity:0;pointer-events:none}
/* On a question the circle being played is green too, then goes back to red (marked) or beige; at once if a
   double tap has just changed it (.set). Not on the answer, where green means a match. */
.stage:not(.shown) .ltr.on:not(.set){background:var(--primary);color:var(--on-primary)}
/* Marked by a double tap while it sounds: the circle is red, so its ring is too (2026-12-24). */
.stage:not(.shown) .ltr.set[aria-pressed="true"]::before{border-color:color-mix(in srgb,var(--accent) 75%,transparent)}
.ltr.beat::before{opacity:1;animation:earBreathe var(--beat,1.2s) ease-in-out both}
@keyframes earBreathe{0%,100%{transform:none;opacity:.55}50%{transform:scale(var(--out,1.0725));opacity:1}}
.shown .opts{row-gap:var(--rg)}.shown .n4 .opt:nth-child(-n+2),.shown .n3 .opt:first-child{min-height:calc(var(--step) - var(--rg))}.shown .ltr{margin:0 auto}
/* The answer shows the hints that are on in the 調 menu; with none on, the circles keep their size. */
#main:not([data-bare="1"]) .shown .ltr{--out:1.0893;width:106px;height:106px;font-size:36px}
#main[data-py="0"] .py,#main[data-zy="0"] .zy,#main[data-df="0"] .rev small,#main[data-bare="1"] .rev{display:none}
/* Pinyin and zhuyin both on: a line more, so a little tighter and the circles a touch smaller, to keep the gaps equal. */
#main[data-py="1"][data-zy="1"] .shown .opts{--rg:5px}#main[data-py="1"][data-zy="1"] .rev{margin-top:7px}
#main[data-py="1"][data-zy="1"] .shown .ltr{--out:1.0943;width:100px;height:100px;font-size:34px}
@media (max-height:600px){#main:not([data-bare="1"]) .shown .ltr.ltr{--out:1.1042;width:90px;height:90px;font-size:31px}}
.m1 .ltr{background:var(--primary);color:var(--on-primary)}
.rev{margin-top:10px;color:var(--ink-2);font-size:14px;line-height:1.35}.rev>*{display:block}
.rev .py{color:var(--primary)}.rev .zy{font-size:12px}.rev .zy b{font-weight:400}.rev .zy b+b{margin-left:.5em}
/* The tone marks sit above the circle (2026-12-23, were inside it), one over each character, clear of the ring that pulses round it; the
   neutral tone has none. The circles' own green, the tone's colour with 彩, the 讀 colour while the word plays. */
.ltr{position:relative}.ltr svg{position:absolute;left:50%;bottom:calc(100% + 7px);width:2em;height:.5em;margin-left:-1em;color:var(--primary);fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round}
#main:not([data-tn="0"]) .shown .ltr{margin-top:calc(.5em + 9px)}#main:not([data-tc="1"]) .ltr.on svg{color:var(--hl)}#main[data-tn="0"] .ltr svg{display:none}
.rev small{font-size:13px;line-height:1.3}
/* 彩: each syllable, and its line, in its tone's colour. Else 讀: the word being played, in the highlight colour. */
#main:not([data-tc="1"]) .ltr.on+.rev .py{color:var(--hl)}
#main[data-tc="1"] :is(.rev,.ltr) [data-t="1"]{color:var(--tc1)}#main[data-tc="1"] :is(.rev,.ltr) [data-t="2"]{color:var(--tc2)}#main[data-tc="1"] :is(.rev,.ltr) [data-t="3"]{color:var(--tc3)}#main[data-tc="1"] :is(.rev,.ltr) [data-t="4"]{color:var(--tc4)}#main[data-tc="1"] :is(.rev,.ltr) [data-t="0"]{color:var(--tc5)}
.foot{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:8px;min-height:72px;padding-bottom:10px}
.askp{margin:0;color:var(--ink-2);font-size:14px;line-height:1.3;text-align:center}
.askp.no{color:var(--accent)}
.again{min-height:32px;padding:0 12px;color:var(--ink-2);font-size:14px}
/* None / Done: the circles' light fill, regular type, no border. */
.pill{height:36px;background:var(--surface-2);border-radius:999px;color:var(--ink-2);font-size:14px;line-height:1}
.pill{display:grid;grid-template-columns:1fr 1fr;width:176px}
.pill button{position:relative}.pill button::after{content:"";position:absolute;inset:-5px 0}   /* 44px to tap */
.pill button+button::before{content:"";position:absolute;left:0;top:9px;bottom:9px;border-left:1px solid var(--line-strong)}
.pill:not(.done) button:first-child,.pill.done button:last-child:not(:disabled){color:var(--accent)}
.pill button:disabled{color:color-mix(in srgb,var(--ink-2) 60%,var(--paper));cursor:default}
@media (hover:hover){.pill button:not(:disabled):hover,.again:hover{color:var(--ink)}}
/* The hand shows the swipe once a session, on the first answer: left for the next one, then right for the one before. After that the
   button stays for VoiceOver and the keyboard, unseen on phones; on a computer the hand stays, still. Gentleface hand-pointer. */
.hand{display:grid;place-items:center;width:120px;height:44px;color:var(--ink-2)}.hand svg{display:block;width:24px;height:24px;fill:currentColor;opacity:0}
.hand.once svg{opacity:1;animation:swB 4.8s ease-in-out infinite}
#main[data-kb="1"] .hand svg{opacity:1}@media (hover:hover) and (pointer:fine){.hand svg{opacity:1}}
@keyframes swB{0%{opacity:0;transform:translateX(26px)}10%{opacity:1;transform:translateX(26px)}30%{opacity:1;transform:translateX(-26px)}38%{opacity:0;transform:translateX(-26px)}50%{opacity:0;transform:translateX(-26px)}60%{opacity:1;transform:translateX(-26px)}80%{opacity:1;transform:translateX(26px)}88%,100%{opacity:0;transform:translateX(26px)}}
@media (prefers-reduced-motion:reduce){.ltr{transition:none}.ltr:active{transform:none}.ltr.beat::before{animation:none}.hand.once svg{animation:none}}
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
async function play(f, then, begin){   // begin(seconds): called as the sound starts; then: when the clip has played to its end
  hush(); unlock(); const t = token, c = ctx;
  const fail = () => { if(t === token){ dark(); tell(X.noClip, true); } };
  const rate = (() => { try{ return +localStorage.getItem('zh:rate') || 1; }catch(e){ return 1; } })();   // the footer's speed
  const viaPlayer = () => { player.onplaying = () => { if(t === token && begin) begin(player.duration / rate); }; player.onended = () => { if(t === token && then) then(); }; player.src = url(f); player.preservesPitch = true; player.defaultPlaybackRate = player.playbackRate = rate; const p = player.play(); if(p) p.catch(e => { if(e.name !== 'AbortError') fail(); }); };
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
  node.onended = () => { if(t === token && then) then(); }; node.start(); if(begin) begin(b.duration);
}
const dark = () => { const o = $('.ltr.on'); if(o) o.classList.remove('on', 'beat'); };
const drop = () => { hush(); dark(); if(ctx){ try{ ctx.close(); }catch(e){} ctx = null; } };
document.addEventListener('visibilitychange', () => { if(document.hidden) drop(); });
addEventListener('pagehide', drop);
addEventListener('pageshow', e => { if(e.persisted) primed = false; });
function tell(s, show){ $('#live').textContent = s; if(show){ const h = $('.hint, .askp'); if(h) h.textContent = s; } }
/* ---------- the twenty tone pairs; each tone drawn as its melody ---------- */
const HAND = '<svg viewBox="0 0 16 16" aria-hidden="true"><!-- hand-pointer, Gentleface (gentleface.com), MIT, (c) 2026 Alexander Kiselev --><path d="M13.649 10.84C13.395 11.482 13.024 12.047 12.536 12.536C12.047 13.024 11.482 13.395 10.84 13.649C10.249 13.883 9.636 14 9 14L6.5 14C6.362 14 6.244 13.951 6.146 13.854L2.146 9.854C2.049 9.756 2 9.638 2 9.5C2 9.182 2.059 8.875 2.176 8.58C2.303 8.259 2.488 7.976 2.732 7.732C2.976 7.488 3.259 7.303 3.58 7.176C3.875 7.059 4.182 7 4.5 7C4.638 7 4.756 7.049 4.854 7.146L5 7.293L5 2.5C5 2.309 5.035 2.125 5.105 1.948C5.182 1.755 5.293 1.586 5.439 1.439C5.586 1.293 5.755 1.182 5.948 1.105C6.125 1.035 6.309 1 6.5 1C6.691 1 6.875 1.035 7.052 1.105C7.245 1.182 7.414 1.293 7.561 1.439C7.707 1.586 7.818 1.755 7.895 1.948C7.965 2.125 8 2.309 8 2.5L8 4.086C8.161 4.029 8.328 4 8.5 4C8.691 4 8.875 4.035 9.052 4.105C9.245 4.182 9.414 4.293 9.561 4.439C9.707 4.586 9.818 4.755 9.895 4.948C9.915 5 9.933 5.052 9.947 5.106L9.948 5.105C10.125 5.035 10.309 5 10.5 5C10.691 5 10.875 5.035 11.052 5.105C11.245 5.182 11.414 5.293 11.561 5.439C11.707 5.586 11.818 5.755 11.895 5.948C11.915 6 11.933 6.052 11.947 6.106L11.948 6.105C12.125 6.035 12.309 6 12.5 6C12.691 6 12.875 6.035 13.052 6.105C13.245 6.182 13.414 6.293 13.561 6.439C13.707 6.586 13.818 6.755 13.895 6.948C13.965 7.125 14 7.309 14 7.5L14 9C14 9.636 13.883 10.249 13.649 10.84ZM9.856 7.856C9.759 7.952 9.641 8 9.5 8C9.359 8 9.241 7.952 9.144 7.856C9.048 7.759 9 7.641 9 7.5L9 5.5C9 5.362 8.951 5.244 8.854 5.146C8.756 5.049 8.638 5 8.5 5C8.362 5 8.244 5.049 8.146 5.146C8.049 5.244 8 5.362 8 5.5L8 7.5C8 7.641 7.952 7.759 7.856 7.856C7.759 7.952 7.641 8 7.5 8C7.359 8 7.241 7.952 7.144 7.856C7.048 7.759 7 7.641 7 7.5L7 2.5C7 2.362 6.951 2.244 6.854 2.146C6.756 2.049 6.638 2 6.5 2C6.362 2 6.244 2.049 6.146 2.146C6.049 2.244 6 2.362 6 2.5L6 8.5C6 8.638 5.951 8.756 5.854 8.854C5.754 8.953 5.636 9.003 5.5 9.003C5.364 9.003 5.246 8.953 5.146 8.854L4.305 8.012C4.183 8.028 4.064 8.059 3.948 8.105C3.755 8.182 3.586 8.293 3.439 8.439C3.293 8.586 3.182 8.755 3.105 8.948C3.059 9.064 3.028 9.183 3.012 9.305L6.707 13L9 13C9.509 13 9.999 12.906 10.472 12.719C10.986 12.516 11.438 12.219 11.828 11.828C12.219 11.438 12.516 10.986 12.719 10.472C12.906 9.999 13 9.509 13 9L13 7.5C13 7.362 12.951 7.244 12.854 7.146C12.756 7.049 12.638 7 12.5 7C12.362 7 12.244 7.049 12.146 7.146C12.049 7.244 12 7.362 12 7.5C12 7.641 11.952 7.759 11.856 7.856C11.759 7.952 11.641 8 11.5 8C11.359 8 11.241 7.952 11.144 7.856C11.048 7.759 11 7.641 11 7.5L11 6.5C11 6.362 10.951 6.244 10.854 6.146C10.756 6.049 10.638 6 10.5 6C10.362 6 10.244 6.049 10.146 6.146C10.049 6.244 10 6.362 10 6.5L10 7.5C10 7.641 9.952 7.759 9.856 7.856Z"/></svg>';
const LINE = {1: x => `<path d="M${x} 4h17"/>`, 2: x => `<path d="M${x} 13 ${x + 17} 4"/>`, 3: x => `<path d="M${x} 11Q${x + 7} 22 ${x + 17} 10"/>`,
  4: x => `<path d="M${x} 3 ${x + 17} 17"/>`, 0: () => ''};
const PAIRS = [1, 2, 3, 4].flatMap(a => [1, 2, 3, 4, 0].map(b => a + '-' + b));
/* ---------- text, in the page's six languages; the page says which (EAR.enter, EAR.lang). As on the cards, 简 and 繁 also switch
   the characters and keep the English meanings. ---------- */
let LANG = 'en';
const TXT = {
  en: {title: 'Ear Training', tap: 'Tap to listen', prompt: 'Tap to hear. Double tap any that match.',
    none: 'None', check: 'Done', retry: 'Try again', show: 'Show me',
    right: 'Right. ', noneIs: 'None match.', allAre: p => `All four are ${p}.`, are: (a, p) => `${a} are ${p}.`, and: ' and ', next: 'Next',
    noClip: 'That clip did not play. Tap to try again.', noLoad: 'The words did not load. Refresh to try again.'},
  fr: {title: 'Écoute', tap: 'Touche pour écouter', prompt: 'Touche pour écouter, deux fois si c’est pareil.',
    none: 'Aucun', check: 'Valider', retry: 'Réessaie', show: 'Montre-moi',
    right: 'Exact. ', noneIs: 'Tous différents.', allAre: p => `Les quatre sont ${p}.`, are: (a, p) => `${a} sont ${p}.`, and: ' et ', next: 'Suivant',
    noClip: 'Le son ne s’est pas lancé. Touche pour réessayer.', noLoad: 'Les mots ne se sont pas chargés. Actualise la page.'},
  es: {title: 'Oído', tap: 'Toca para escuchar', prompt: 'Toca para oír, dos veces si los tonos coinciden.',
    none: 'Ninguna', check: 'Listo', retry: 'Inténtalo otra vez', show: 'Muéstramelo',
    right: 'Correcto. ', noneIs: 'Ninguna coincide.', allAre: p => `Las cuatro son ${p}.`, are: (a, p) => `${a} son ${p}.`, and: ' y ', next: 'Siguiente',
    noClip: 'El audio no sonó. Toca para reintentar.', noLoad: 'Las palabras no se cargaron. Actualiza la página.'},
  de: {title: 'Hörtraining', tap: 'Tippen zum Anhören', prompt: 'Tippen: anhören. Doppelt tippen: gleiche Töne.',
    none: 'Keine', check: 'Fertig', retry: 'Versuch es noch einmal', show: 'Zeig es mir',
    right: 'Richtig. ', noneIs: 'Keine sind gleich.', allAre: p => `Alle vier sind ${p}.`, are: (a, p) => `${a} sind ${p}.`, and: ' und ', next: 'Weiter',
    noClip: 'Der Ton wurde nicht abgespielt. Tippe noch einmal.', noLoad: 'Die Wörter wurden nicht geladen. Lade die Seite neu.'},
  zh: {title: '听力训练', tap: '点一下开始听', prompt: '点一下听，双击选出声调相同的词',
    none: '没有', check: '完成', retry: '再试一次', show: '看答案',
    right: '对了。', noneIs: '都不相同。', allAre: p => `四个都是 ${p}。`, are: (a, p) => `${a} 是 ${p}。`, and: ' 和 ', next: '下一题',
    noClip: '没有播放成功，请再点一次。', noLoad: '词语没有加载成功，请刷新页面。'},
  zht: {title: '聽力訓練', tap: '點一下開始聽', prompt: '點一下聽，連點兩下選出聲調相同的詞',
    none: '沒有', check: '完成', retry: '再試一次', show: '看答案',
    right: '對了。', noneIs: '都不相同。', allAre: p => `四個都是 ${p}。`, are: (a, p) => `${a} 是 ${p}。`, and: ' 和 ', next: '下一題',
    noClip: '沒有播放成功，請再點一次。', noLoad: '詞語沒有載入成功，請重新整理頁面。'}};
let X = TXT[LANG], screen = null;   // screen: what the language button redraws
const form = w => LANG === 'zh' ? w.hs || w.w : LANG === 'zht' ? w.ht || w.w : w.w, mean = w => w[LANG] || w.en, hz = () => LANG === 'zht' ? 'zh-Hant' : 'zh-Hans', cjk = () => LANG[0] === 'z';
let round = [], at = 0, answered = false, seq = 0, replay = null, redress = null, revoice = null;
/* Two, three or four words, mixed (SIZES), always the same question: double tap any that match. None of them, some or all share a tone
   pair. Words that do not match each have another pair one
   syllable away, so the whole pattern has to be heard. Never two pairs that sound the same (2-3 and 3-3), never neutral against
   a full tone after the same first tone (too close to be fair), no shared syllables, and a different voice for each. */
const voiceOf = f => f.slice(0, -4).split(/[_.]/).pop();
/* 方, by the cards' rule: Standard Mandarin plays every voice but the dialects; Regional accents plays a word's dialect voices, or the
   standard ones where it has none. Here the standard voices follow the dialects, so there is always another voice to compare. */
const voices = w => w.a.filter(f => PAGE.acc() || !PAGE.regional(f)), first = w => { const r = PAGE.acc() ? w.a.filter(PAGE.regional) : []; return r.length ? r : voices(w); };
function fit(q){   // a question made under the other setting changes voices, still a different one for each word
  q.forEach((x, i) => { const ok = first(x[0]); if(!ok.includes(x[1])) x[1] = any(ok.filter(f => !q.some((y, j) => j !== i && voiceOf(y[1]) === voiceOf(f)))) || any(ok); });
}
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
    const fs = ws.map(w => any(first(w)));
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
/* The characters are in the page's font (the 字 menu). If that is a script font, or lacks a character of this question, the page
   names the one to use instead. The next question's characters are loaded ahead. */
let PAGE = {font: () => 'kai', zy: () => null, acc: () => false, regional: () => false};
const textOf = q => q.map(x => form(x[0])).join(''), weight = k => k === 'song' || k === 'hei' ? 500 : 400;
const fontOf = q => PAGE.font(textOf(q));
function loadFont(q){ const k = fontOf(q); try{ return document.fonts.load(`${weight(k)} 46px ${getComputedStyle(document.body).getPropertyValue('--' + k)}`, textOf(q)).catch(() => {}); }catch(e){ return Promise.resolve(); } }
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
/* Every question of this session, so a swipe right goes back as far as the first one, also after a refresh or when the phone reloads
   the tab. Gone when the tab is closed. */
const HIST = 'tone:ear';
const save = () => { try{ sessionStorage.setItem(HIST, JSON.stringify({at, q: round.map(q => ({w: q.map(([w, f]) => [w.w, f]), of: q.of, tries: q.tries || 0, done: q.done || null}))})); }catch(e){} };
function restore(){
  if(round.length) return;
  try{
    const h = JSON.parse(sessionStorage.getItem(HIST)), m = new Map(Object.values(by).flat().map(w => [w.w, w])); if(!h) return;
    const qs = h.q.map(x => Object.assign(x.w.map(([w, f]) => [m.get(w), f]), {of: x.of, tries: x.tries, done: x.done}));
    if(!qs.length || !qs[h.at] || qs.some(q => q.length < 2 || q.some(x => !x[0]))) return;   // a word has left the quiz: start afresh
    round = qs; at = h.at; Object.keys(log.r).forEach((p, i) => { due[p] = round.length + i * 2; });
  }catch(e){}
}
let heard = false;   // phones allow sound only after a touch: until then the first question waits, and any tap plays it
/* quiet: draw the same question again (a language change) without playing; shown: with its answer open. */
function ask(quiet, shown){
  more(); screen = () => ask(true); const q = round[at], st = el('section', 'stage'), row = el('div', 'opts'), cards = [];
  for(const k of [...bytes.keys()].slice(0, Math.max(0, bytes.size - 60))) bytes.delete(k);   // long sessions: keep only recent clips
  answered = false;
  const items = q, N = q.length;
  /* Each tap on a circle is the word in its next voice, before the answer and after it, through all its voices and round again. */
  let said, turn; const known = new Set();   // known: circles already heard
  revoice = () => { const was = q.map(x => x[1]); fit(q); q.forEach((x, i) => { if(x[1] !== was[i]) known.delete(i); }); turn = q.map(() => 0); said = q.map(([o, f]) => [f, ...shuffle(voices(o).filter(x => x !== f)).sort((a, b) => PAGE.regional(b) - PAGE.regional(a))]); };
  revoice();
  const clip = i => { known.add(i); return said[i][turn[i]]; }, ahead = i => { const l = said[i]; fetchClip(l[(turn[i] + 1) % l.length]); };
  const light = i => cards.forEach((c, j) => { c.firstChild.classList.toggle('on', j === i); c.firstChild.classList.remove('beat', 'set'); });
  const beat = i => d => { const b = cards[i].firstChild; b.style.setProperty('--beat', (d > 0 && d < 20 ? d : 1.2) + 's'); b.classList.remove('beat'); void b.offsetWidth; b.classList.add('beat'); };   // the pulse, from the moment the sound starts
  const one = i => { const n = ++seq; if(known.has(i)) turn[i] = (turn[i] + 1) % said[i].length; light(i); play(clip(i), () => { if(n === seq) light(-1); }, beat(i)); ahead(i); };
  const all = () => { heard = true; main.removeEventListener('click', first); if(!answered && !q.tries) prompt.textContent = X.prompt;
    const n = ++seq; let i = 0; const go = () => { if(n !== seq) return; if(i === items.length) return light(-1); light(i); ahead(i); play(clip(i++), () => setTimeout(go, 250), beat(i - 1)); }; go(); };
  const first = e => { if(!e.target.closest('button')) all(); };
  /* The circles, each with its characters. A tap plays one, in its next voice; a double tap marks it as matching, or takes the
     mark off, and shows that at once while the word plays on. The first tap of a visit only starts the sound. A click with no
     pointer (keyboard, some screen readers) has no double tap: it plays and marks. */
  const dress = () => { const k = fontOf(q); row.style.setProperty('--qf', `var(--${k})`); row.style.setProperty('--qw', weight(k)); };
  dress(); redress = dress;
  replay = all;
  const on = new Set(), prompt = el('p', 'askp', X.prompt), ft = el('div', 'foot'), tools = el('div', 'bar2');
  row.classList.add('n' + N); prompt.id = 'askp'; row.setAttribute('role', 'group'); row.setAttribute('aria-labelledby', 'askp');
  items.forEach(([o, f], i) => {
    fetchClip(f);
    const c = el('div', 'opt'), b = el('button', 'ltr', form(o)); b.lang = hz(); b.onclick = e => pick(i, e);
    c.append(b); cards.push(c); row.append(c);
  });
  /* The pill answers. Its red word follows the marks: None with nothing marked, Done with two or more. */
  const pill = el('div', 'pill'), none = el('button', '', X.none), ok = el('button', '', X.check); pill.append(none, ok);
  const set = () => { pill.classList.toggle('done', on.size > 0); ok.disabled = on.size < 2; cards.forEach((c, i) => c.firstChild.setAttribute('aria-pressed', on.has(i))); };
  let tapped = -1, tapAt = 0;
  const flip = i => { on.has(i) ? on.delete(i) : on.add(i); set(); };
  function pick(i, e){
    if(!heard) return all();
    if(answered) return one(i);
    if(!e.detail){ flip(i); return one(i); }
    if(tapped === i && e.timeStamp - tapAt < 350){ tapped = -1; flip(i); cards[i].firstChild.classList.add('set'); return; }
    tapped = i; tapAt = e.timeStamp; one(i);
  }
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
      c.animate([{opacity: 0, transform: 'scale(.7)'}, {opacity: 1, transform: 'none'}], {duration: 450, delay: i * 150, easing: 'cubic-bezier(0,0,.5,1)', fill: 'backwards'}); }));
  }
  if(round[at + 1]){ fetchClip(round[at + 1][0][1]); loadFont(round[at + 1]); }
  save();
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
      save(); prompt.textContent = X.retry; prompt.classList.add('no'); $('#live').textContent = ''; setTimeout(() => tell(X.retry), 50);
      if(q.tries === 2) offer();
      return;
    }
    answered = true; if(!q.tries && N > 2) heardRight(p || q.of);
    draw(give);
  }
  function draw(give){
    const [p, all] = match(), w = all.map(x => form(items[x][0])), names = w.slice(0, -1).join(cjk() ? '、' : ', ') + X.and + w[w.length - 1];
    q.done = {give}; save(); screen = () => ask(true, q.done);
    show((give ? '' : X.right) + (!p ? X.noneIs : all.length === 4 ? X.allAre(p) : X.are(names, p)), x => all.includes(x) ? 'm1' : 'rest');
  }
  function show(text, mark){
    tools.replaceChildren();
    items.forEach(([o], j) => {
      cards[j].firstChild.removeAttribute('aria-pressed');
      if(mark(j)) cards[j].classList.add(mark(j));
      const [x, y] = o.t, z = PAGE.zy(o.w), two = (c, a) => a ? a.map((v, i) => `<${c} data-t="${o.t[i]}">${v}</${c}>`).join('') : '';
      const [s1, s2] = o.s, gap = o.p.slice(s1.length, o.p.length - s2.length);   // what stands between the syllables: nothing, or the apostrophe of nǚ'ér
      const syl = o.p.toLowerCase() === (s1 + gap + s2).toLowerCase() && /^['’ -]?$/.test(gap) ? two('span', [o.p.slice(0, s1.length) + gap, o.p.slice(s1.length + gap.length)]) : o.p;
      const d = el('div', 'rev', `<span class="py">${syl}</span><span class="zy" lang="zh-Bopo">${two('b', z)}</span><small></small>`);
      cards[j].firstChild.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 72 18" aria-hidden="true"><g data-t="${x}">${LINE[x](9.5)}</g><g data-t="${y}">${LINE[y](45.5)}</g></svg>`);
      d.lastChild.textContent = mean(o); cards[j].append(d);
    });
    st.classList.add('shown');
    const nx = el('button', swiped ? 'hand' : 'hand once', HAND); nx.setAttribute('aria-label', X.next);   // no Next button: swipe; a tap on the hand works too (mouse, VoiceOver)
    nx.onclick = () => move(1);
    ft.replaceChildren(nx); nx.focus({preventScroll: true});
    tell(text + ' ' + items.map(([o]) => [form(o), MARKS.py && o.p, MARKS.df && mean(o)].filter(Boolean).join(', ')).join('. '));
  }
}
/* A swipe left, a tap on the hand or the right arrow key: the next question, once this one is answered. A swipe right or the left arrow key: back
   to the one before, with its answer open (its circles still play). */
let open = false, moving = false;
let swiped = false; try{ swiped = !!sessionStorage.getItem('tone:hand'); }catch(e){}   // the hand has done its job
function move(d){
  if(moving || !open || (d > 0 ? !answered : !at)) return;
  heard = true; seq++; hush(); unlock();
  if(!swiped){ swiped = true; try{ sessionStorage.setItem('tone:hand', '1'); }catch(e){} }
  const go = () => { moving = false; at += d; const q = round[at]; if(!open) return; q && q.done ? ask(true, q.done) : ask(); };
  if(calm()) return go();
  moving = true; const a = main.animate([{transform: 'none', opacity: 1}, {transform: `translateX(${-d * 56}px)`, opacity: 0}], {duration: 150, easing: 'ease-in'});
  a.onfinish = a.oncancel = () => { a.onfinish = a.oncancel = null; go(); };
}
let sx = null, sy = 0;
function swipes(host){
  addEventListener('keydown', e => { if(!e.metaKey && !e.ctrlKey && !e.altKey) main.dataset.kb = 1; }, true);
  ['pointerdown', 'touchstart'].forEach(t => addEventListener(t, () => { main.dataset.kb = 0; }, {capture: true, passive: true}));
  host.addEventListener('touchstart', e => { sx = e.touches.length === 1 ? e.touches[0].clientX : null; sy = e.touches[0].clientY; }, {passive: true});
  host.addEventListener('touchend', e => { if(sx === null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
    if(Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2){ if(e.cancelable) e.preventDefault(); move(dx < 0 ? 1 : -1); } }, {passive: false});
  document.addEventListener('keydown', e => { if(!open || e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input,textarea,.fpanel,#strip')) return;
    if(e.key === 'ArrowRight') move(1); else if(e.key === 'ArrowLeft') move(-1); });
}
let MARKS = {tn: 1, py: 1, zy: 1, df: 1};
let loading = null;
const load = () => loading || (loading = fetch('quiz/quiz.json').then(r => { if(!r.ok) throw 0; return r.json(); }).then(d => { for(const w of d) (by[key(w)] = by[key(w)] || []).push(w); })
  .catch(e => { loading = null; throw e; }));
return {
  title: l => TXT[l].title,
  setup(o){ PAGE = o; },   // font(text): the id of the font to write it in; zy(word): its zhuyin; acc(): regional accents on; regional(clip): a dialect voice
  font(){ if(open && redress) redress(); },   // the 字 menu changed it
  mount(host){ const root = host.attachShadow({mode: 'open'}); root.innerHTML = '<style>' + CSS + '</style><p class="vh" id="live" aria-live="polite"></p><div id="main"></div>';
    $ = q => root.querySelector(q); main = $('#main'); swipes(host); this.marks(MARKS); },
  marks(m){ MARKS = m; if(main) for(const k in m) main.dataset[k] = m[k] ? 1 : 0; if(main) main.dataset.bare = m.tn || m.py || m.zy || m.df ? 0 : 1; },   // the 調 menu: which hints the answer shows; tc: tone colours
  /* tapped: opened by a tap, so the sound may start at once; otherwise (a refresh) the first tap in the middle starts it. */
  enter(l, tapped){ open = true; LANG = l; X = TXT[l]; if(tapped){ heard = true; unlock(); }
    load().then(() => { if(!open) return; restore(); const q = round[at]; if(q && q.done) ask(true, q.done); else ask(); }, () => { if(open) main.replaceChildren(el('p', 'hint', X.noLoad)); }); },
  leave(){ open = false; seq++; hush(); },
  lang(l){ LANG = l; X = TXT[l]; if(open && screen) screen(); },
  accent(){ if(open && revoice){ seq++; hush(); $('.on') && $('.on').classList.remove('on', 'beat'); revoice(); save(); } },   // 方 changed: marks and answer stay
  again(){ if(open && replay && heard) replay(); }   // the speed button: the words at the new speed
};
})();
