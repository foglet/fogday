/* Sliding pill (2026-12-24): one gesture for the whole bottom nav and its menus.
   Touch an icon and slide: a pill follows the finger, the icon under it thickens, a label names it; lift picks it.
   20, tone pairs, 字 and 調 have menus: slide up from the icon (or rest on it) and the menu opens under the same finger;
   slide on to an item and lift. Lift anywhere else and nothing is picked. Taps and double taps are untouched.
   The row has ten icons and shows five: push against its edge and it moves on; a quick flick turns to the other five.
   The page follows the pill: the deck, card, tone pair, font, reading or language under the finger shows at once, and
   goes back exactly as it was when the finger moves on. Nothing is saved, and no sound plays, before the lift.
   A slide up from 20, or a double tap on it, opens a tray of named deck icons, so the page stays in view. With a
   mouse the double tap opens the tall two-column list (#dpanel) instead. */
(() => {
  const strip = $('#strip'), row = $('#row10'), btns = [...row.querySelectorAll('button')], H = document.documentElement;
  const mk = c => { const n = document.createElement('i'); n.className = c; n.setAttribute('aria-hidden', 'true'); document.body.append(n); return n; };
  const pill = mk('sl-pill'), bub = mk('sl-bub');
  const pick6 = a => a[['en', 'fr', 'es', 'de', 'zh', 'zht'].indexOf(LANG)] || a[0];
  const NAMES = {robot: ['Robot', 'Robot', 'Robot', 'Roboter', '机器人', '機器人'], tnb: ['Tone pairs', 'Paires de tons', 'Pares de tonos', 'Tonpaare', '声调组合', '聲調組合'],
    fchev: ['Fonts', 'Polices', 'Fuentes', 'Schriften', '字体', '字體'], acc: ['Accents', 'Accents', 'Acentos', 'Akzente', '口音', '口音'],
    rd: ['Readings', 'Lectures', 'Lecturas', 'Lesungen', '注音选项', '注音選項'], vrt: ['Vertical', 'Vertical', 'Vertical', 'Vertikal', '直排', '直排'],
    spd: ['Speed', 'Vitesse', 'Velocidad', 'Tempo', '速度', '速度']};
  const CARD = ['Single word', 'Un mot', 'Una palabra', 'Ein Wort', '单词', '單詞'], GRID = ['Grid', 'Grille', 'Cuadrícula', 'Raster', '全部词', '全部詞'];
  const deckName = d => { const L = DECK_MENU[d === 'lib' ? 'fifty' : d] || DECK_MENU.yoyo; return L[LANG] || L.en; };
  const label = b => {
    if(b.closest('#row10')){
      if(b.id === 'lang') return LANG_NAME[LANG] + ' → ' + LANG_NAME[LANGS[(LANGS.indexOf(LANG) + 1) % LANGS.length]];
      if(b.id === 'yoyo') return owner === b ? deckName(DECK) : deckName(DECK) + ' → ' + deckName(nextDeck());
      if(b.id === 'bfc') return pick6(VIEW === 'home' ? GRID : CARD);
      return pick6(NAMES[b.id] || [b.getAttribute('aria-label')]);
    }
    if(b.id === 'ftw') return deckName('tw');
    if(b.dataset.d) return b.closest('.dps') ? b.getAttribute('aria-label') : deckLabel(b.dataset.d);
    if(b.dataset.f) return FONT_NAMES[b.dataset.f];
    if(b.closest('#rlist')){
      const n = b.querySelector('.rn').textContent; if(b.dataset.k === 'hl') return n;
      return n + (b.getAttribute('aria-checked') === 'true' ? ' → ✕' : ' → ✓');   // what the lift will do
    }
    return b.textContent.trim() || b.getAttribute('aria-label');
  };
  /* The tray: every deck's icon over its name, four across (eight on a wide screen), just above the bottom row. */
  const tray = document.createElement('div'); let trayOn = false; tray.className = 'sl-tray'; tray.id = 'dtray'; tray.hidden = true; tray.setAttribute('role', 'group'); tray.setAttribute('aria-label', 'Decks'); $('#trow').append(tray);
  function trayPanel(open){
    if(open === trayOn || (open && $('#trow').hidden)) return; trayOn = open; H.classList.toggle('tray', open); $('#yoyo').setAttribute('aria-expanded', String(open));
    if(open){ fontPanel(false); tonePanel(false); readPanel(false); deckPanel(false); robotStop();
      tray.replaceChildren(...DECK_ORDER.flatMap(d => d === 'fifty' ? ['fifty', 'lib'] : [d]).filter(d => d === 'lib' || (DECKS[d] && DECKS[d].length)).map(d => {
        const b = document.createElement('button'), ic = $('#yoyo .dk-' + d); b.type = 'button'; b.dataset.d = d; b.setAttribute('aria-label', deckLabel(d)); b.setAttribute('aria-pressed', String(d === DECK));
        if(d === 'lib') b.textContent = LIBN; else if(d === 'sandhi') b.innerHTML = SAND_DOLLAR; else if(d === 'all') b.innerHTML = ARROW_CW;
        else if(ic){ const c = ic.cloneNode(true); c.removeAttribute('class'); if(c.tagName === 'svg') c.setAttribute('class', 'ph'); b.append(c); }
        const m = document.createElement('span'), n = document.createElement('span'); m.className = 'tm'; m.append(...b.childNodes); n.className = 'tn2'; n.lang = isZh() ? LT() : LANG;
        n.textContent = d === 'lib' ? deckLabel(d).replace(' ' + LIBN, '') : deckName(d).replace(/ \/ .*/, ''); b.append(m, n);   // Dim Sum / Snacks: the first name; the label has it all
        return b; })); }
    tray.hidden = !open;
  }
  tray.addEventListener('click', e => { const b = e.target.closest('button'); if(b) takeDeck(b.dataset.d); });
  document.addEventListener('click', e => { if(trayOn && !e.target.closest('.sl-tray,#yoyo')) trayPanel(false); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape' && trayOn){ trayPanel(false); $('#yoyo').focus(); } });
  $('#yoyo').addEventListener('click', () => trayPanel(false));
  const DESK = matchMedia('(hover:hover) and (pointer:fine)');   // a computer: the main pointer is a mouse or trackpad
  window.deckTray = () => { if(DESK.matches && !trayOn){ $('#yoyo').setAttribute('aria-controls', 'dpanel'); deckPanel(!dpOpen); } else { $('#yoyo').setAttribute('aria-controls', 'dtray'); trayPanel(!trayOn); } };   // the double tap on 20
  const deckLabel = d => d === 'lib' ? (isZh() ? (LANG === 'zht' ? '成語庫' : '成语库') : 'Library') + ' ' + LIBN : deckName(d);
  const nextDeck = () => { let d = NEXT_DECK[DECK] || 'yoyo'; while(!(DECKS[d] && DECKS[d].length)) d = NEXT_DECK[d] || 'yoyo'; return d; };

  /* ---- The live page. shot: the page as it was; want: what the pill asks for; shown: what is on now. ---- */
  let shot = null, shown = '', want = '', wantT = 0, part = false;
  const quiet = f => { window.PVON = true; try{ f(); } finally { cardIn = false; for(const v of ['#vHome', '#vBooks']) $(v).classList.remove('in'); window.PVON = false; } };
  const snap = () => ({deck: DECK, w: W, words: [...W], cur, tone: TONE, view: VIEW, lang: LANG, vert: VERT, rdf, tc: tcOn, hl: HL, font: document.body.dataset.font, y: scrollY,
    kids: [...$('#list').childNodes], cls: $('#list').className, field: {...FIELD, queue: [...FIELD.queue]}, nav: navOrder, lit, looks: [...$('#list').children].map(e => [e, e.className, e.style.cssText]), feat: featLi, fkey: featKey});
  /* While a preview is up the page itself does not scroll or change height: the view is lifted into a frame between the
     header and the bottom row, and a spacer holds its place. Otherwise a short deck or the card would leave nothing to
     scroll, and Safari would bring its toolbar back under the finger. */
  const spacer = document.createElement('div'); spacer.className = 'sl-hold'; spacer.setAttribute('aria-hidden', 'true');
  const box = () => $(VIEW === 'home' ? '#vHome' : '#vBooks');
  function hold(){
    if(window.HELD) return; const v = box(), r = v.getBoundingClientRect(), c = getComputedStyle(v), hd = document.querySelector('header.top'), top = hd.offsetParent ? Math.max(0, hd.getBoundingClientRect().bottom) : 0;
    spacer.style.height = r.height + (parseFloat(c.marginTop) || 0) + (parseFloat(c.marginBottom) || 0) + 'px'; v.before(spacer);
    for(const [k, n] of [['--ht', top], ['--hl', r.left], ['--hw', r.width], ['--hh', Math.max(120, $('.actions').getBoundingClientRect().top - top)], ['--hb', innerHeight - top]]) H.style.setProperty(k, n + 'px');
    H.classList.add('hold'); window.HELD = true;
  }
  function release(){ if(!window.HELD) return; window.HELD = false; H.classList.remove('hold'); spacer.remove(); $('#vHome').scrollTop = $('#vBooks').scrollTop = 0; }
  const centre = li => { const v = $('#vBooks'); if(li && window.HELD){ const a = li.getBoundingClientRect(), b = v.getBoundingClientRect(); v.scrollTop += a.top + a.height / 2 - b.top - b.height / 2; } };
  const sameWords = f => { window.KEEP = true; try{ f(); } finally { window.KEEP = false; } };   // a new language, the same words in the same places (20 is not dealt again)
  const tint = () => { document.body.dataset.tc = String(tcOn); document.body.dataset.hl = HL; };
  const reads = () => { rdBody(); bpmf = !!rdf.zy; if(VIEW === 'home') render(0); paintTile(lit); };
  const setFont = f => { document.body.dataset.font = f; document.querySelectorAll('.tp-word,.tp-tile .hz').forEach(el => fontFor(el, el.textContent.replace(/[^\u3400-\u9fff]/g, ''))); };
  function back(){   // everything as it was: the same tiles, the same place on the page
    const S = shot, moved = /^(deck|view|tone|lang)/.test(shown); clearTimeout(wantT); want = shown = ''; if(!S) return; shot = null; part = false;
    quiet(() => {
      if(TONE !== S.tone) setTone(S.tone);
      const deck = DECK !== S.deck; DECK = S.deck; W = S.w; W.splice(0, W.length, ...S.words); cur = S.cur; if(deck) paintDeck();
      rdf = S.rdf; tcOn = S.tc; HL = S.hl; tint(); rdBody(); bpmf = !!rdf.zy;
      if(document.body.dataset.font !== S.font) setFont(S.font);
      if(VERT !== S.vert){ VERT = S.vert; paintVert(); }
      if(LANG !== S.lang){ LANG = S.lang; sameWords(applyLang); }
      if(VIEW !== S.view) view(S.view); else if(VIEW === 'home') render(0);
      W.splice(0, W.length, ...S.words); cur = S.cur;   // again: drawing the 20 grid deals itself fresh words
      if(moved){ const g = $('#list'); g.className = S.cls; g.replaceChildren(...S.kids); Object.assign(FIELD, S.field); navOrder = S.nav;
        S.looks.forEach(([e, c, k]) => { e.className = c; e.style.cssText = k; }); featLi = S.feat; featKey = S.fkey; if(featLi) paintTile(featLi);   // the 2 x 2 tile too
        g.querySelectorAll('.tp-tile').forEach(t => { t.style.opacity = ''; }); }
      release();
      lit = S.lit; if(VIEW === 'books') paintTile(lit); scrollTo(0, S.y);
    });
  }
  /* Very long decks (中, the Library): the first screens only while sliding, in the grid's own order. */
  const heads = {}, plain = w => (w.p || '').normalize('NFD').toLowerCase().replace(/u\u0308/g, 'v').replace(/[^a-z]/g, '');
  const head = d => heads[d] ||= DECKS[d].map(w => [plain(w), w]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0).slice(0, 48).map(x => x[1]);
  function deckOn(d){
    if(TONE) setTone(''); part = DECKS[d].length > 200; DECK = d; W = part ? head(d) : DECKS[d]; cur = part ? 0 : loadCur(); paintDeck();
    if(VIEW !== 'books') view('books'); else list(); if(window.HELD) $('#vBooks').scrollTop = 0; else scrollTo(0, 0);
  }
  const ASK = {   // what each kind of item shows
    deck: d => deckOn(d),
    view: () => { view(VIEW === 'home' ? 'books' : 'home'); if(VIEW === 'books') centre(lit); },
    lang: () => { LANG = LANGS[(LANGS.indexOf(LANG) + 1) % LANGS.length]; sameWords(applyLang); },
    vert: () => { VERT = !VERT; paintVert(); render(0); },
    tone: t => { setTone(t); if(VIEW === 'books') list(); else view('books'); if(t) centre(lit && lit.dataset.m === '1' ? lit : $('#list').querySelector('li[data-m="1"]')); },
    font: f => setFont(f),
    read: k => {
      if(k === 'tc'){ tcOn = tcOn ? 0 : 1; if(!tcOn) HL = 'a'; tint(); return; }
      if(k === 'hl'){ if(tcOn) tcOn = 0; else HL = HL === 'r' ? 'a' : 'r'; tint(); return; }
      const v = rdf[k] ? 0 : 1, o = {tn: 'mk', mk: 'tn'}[k]; rdf = k ? {...rdf, [k]: v, ...(v && o ? {[o]: 0} : {})} : rdBare(rdf) ? {...RD_ALL} : {...RD_NONE}; reads(); }
  };
  function asks(b){   // the page an item stands for, as 'kind:value'; '' for none
    if(!b || (VIEW !== 'home' && VIEW !== 'books')) return '';
    if(b.parentElement === row){ if(robo) return '';
      if(b.id === 'bfc') return 'view:'; if(b.id === 'lang') return 'lang:'; if(b.id === 'vrt') return 'vert:';
      if(b.id === 'yoyo' && !trayOn) return 'deck:' + nextDeck(); return ''; }
    if(b.closest('.sl-tray')) return 'deck:' + b.dataset.d;
    if(b.classList.contains('tnum')) return '';   // marks or numbers: changes the menu, not the page
    if(b.closest('#tgrid')) return 'tone:' + (b.dataset.t || ''); if(b.closest('#fgrid')) return 'font:' + b.dataset.f;
    if(b.closest('#rlist')) return 'read:' + (b.dataset.k || ''); return '';
  }
  function show(k){
    if(k === shown) return; const w = want; back(); want = w; if(!k) return;
    const i = k.indexOf(':'), kind = k.slice(0, i), v = k.slice(i + 1);
    if(kind === 'deck' && v === 'lib' && !LIB.ready){ if(page.load !== k){ page.load = k; LIB.load().then(() => { page.load = ''; }, () => { page.load = ''; if(want === k) want = shown; }); } return; }   // the page stays faded until it is here
    robotStop(); shot = snap(); shown = k; if(/^(deck|view|tone)$/.test(kind)) hold(); quiet(() => ASK[kind](v));
  }
  /* asks() reads the page as it was, not the preview. */
  const askOf = b => { const live = shot && {DECK, VIEW}; if(live){ DECK = shot.deck; VIEW = shot.view; } const k = asks(b); if(live){ DECK = live.DECK; VIEW = live.VIEW; } return k; };
  /* The page moves with the pill, as in the Claude app: leaving an icon it fades and drifts up to 60px the other way, is
     swapped at the halfway point, unseen, and fades in from the other side. Changes to the same page (a font, a reading, a
     tone pair, a language) only dip. A fast sweep swaps nothing until the finger slows. */
  const whole = k => /^(deck|view)/.test(k), page = {r: 1, o: 1, x: 0, y: 0, low: 0, since: 0, load: ''};
  function follow(b){ if(owner === FQ){ quick(b); return; } const k = askOf(b); if(k === want) return; want = k; page.since = performance.now(); page.low = whole(k) || whole(shown) ? 0 : .3; }
  function pageStep(now, dt){
    const held = id !== null && slid;
    if(want !== shown && held){
      if(calm() || (Math.min(page.r, page.o) < .06 && now - page.since > 30 && Math.abs(speed()) < .7)) show(want);
    }
    page.r = Math.max(0, Math.min(1, page.r + (want === shown ? dt / .2 : -dt / .09)));
    let o = 1, x = 0, y = 0;
    if(held && at && at.isConnected){
      const c = at.getBoundingClientRect(), inRow = at.parentElement === row, dx = (inRow ? px : p.sx) - c.left - c.width / 2, dy = p.sy - c.top - c.height / 2;
      if(inRow){   // tied to the finger itself: both sides of the halfway point meet at nothing
        const u = usable(), nb = u[u.indexOf(at) + (dx > 0 ? 1 : -1)], k = nb ? askOf(nb) : want;
        if(k !== want && (whole(k) || whole(want))){ const t = Math.min(1, Math.abs(dx) / (c.width / 2)), e = Math.pow(t, 1.8); o = 1 - e; x = -60 * e * Math.sign(dx); }
      } else if(at.closest('.sl-tray')){
        if(want !== shown){ const k = 1 - Math.exp(-22 * dt); x = page.x + (.35 * dx - page.x) * k; y = page.y + (.35 * dy - page.y) * k; }   // the old page leaves one way,
        else { o = 1 - Math.min(1, Math.hypot(dx / c.width, dy / c.height)); x = -.6 * dx; y = -.6 * dy; }                                      // the new one arrives from the other
      }
      page.o = o; page.x = x; page.y = y;
    } else { const k = 1 - Math.exp(-14 * dt); page.o += (1 - page.o) * k; page.x -= page.x * k; page.y -= page.y * k; }
    const e = page.r * page.r * (3 - 2 * page.r), v = page.o * (page.low + (1 - page.low) * e), still = page.r === 1 && page.o > .995 && Math.abs(page.x) + Math.abs(page.y) < .3 && want === shown;
    H.classList.toggle('pv', !still && !calm());
    if(!still){ H.style.setProperty('--po', v.toFixed(3)); H.style.setProperty('--px', Math.max(-60, Math.min(60, page.x)).toFixed(1) + 'px'); H.style.setProperty('--pyy', Math.max(-30, Math.min(30, page.y)).toFixed(1) + 'px'); }
    return still;
  }
  function takeDeck(d){   // the deck already on the page becomes the real one
    if(d === 'lib' && !LIB.ready){   // the tray waits, the name dimmed, and says so if it cannot load
      back(); trayPanel(true); openLib(tray.querySelector('[data-d="lib"] .tn2')).then(() => { if(DECK === 'lib') trayPanel(false); }); return; }
    robotStop(); stopAll(); const k = 'deck:' + d; if(shown !== k){ page.low = 0; page.r = 0; show(k); } clearTimeout(wantT); go();
    quiet(() => { trayPanel(false); release(); if(part){ W = DECKS[d]; cur = loadCur(); list(); } scrollTo(0, 0); });
    shot = null; shown = want = ''; part = false; store.set('tone:deck', d); queued = false;
    try{ history.replaceState(null, '', d === 'yoyo' ? location.pathname + location.search : '#' + d); }catch(e){}
    prefetchAll();
  }
  function take(b){   // the lift
    if(owner === FQ){ keep(b); return; }
    const k = shown || want, press = () => b.id === 'lang' ? sameWords(() => b.click()) : b.click();
    if(b.id === 'yoyo'){ takeDeck(k.startsWith('deck:') ? k.slice(5) : nextDeck()); b.classList.add('hot'); setTimeout(() => b.classList.remove('hot'), 250); return; }
    if(b.closest('.sl-tray')){ takeDeck(b.dataset.d); return; }
    if(shown){ back(); quiet(press); if(VIEW === 'books') prefetchAll(); else prefetchAround(); }   // put back, then the button's own handler: no frame in between
    else { back(); press(); }
  }

  /* Search's quick buttons, laid out as the tray, slide the same way (2026-12-30): the list below (characters, pinyin, meaning)
     is the one under the finger at once; lift picks it, let go outside and the list is as it was. With a mouse, resting on an
     icon shows its list and leaving puts the old one back. quick(b): b's list; quick(null): back. */
  const FQ = $('#fqk'); let was = null, qAt = null;
  function quick(b){
    if(b === qAt) return; qAt = b;
    if(!b){ const S = was; was = null; if(!S) return; FDK = S.d; FTW = S.tw; paintFilters(); if(S.fav) $('#ffav').click(); else runFind(); scrollTo(0, S.y); }
    else { was ||= {d: FDK, tw: FTW, fav: FAV, y: scrollY}; if(FAV) favOff(); FTW = b.id === 'ftw'; FDK = b.dataset.d || null; paintFilters(); window.QPV = true; try{ runFind(); } finally { window.QPV = false; } }   // the first screens only while sliding
    if(!calm()) $('#fList').animate([{opacity: .25}, {opacity: 1}], {duration: 180, easing: 'ease-out'});
  }
  const keep = b => { quick(b); was = qAt = null; PRE = false; runFind(); };   // picked
  FQ.addEventListener('pointerover', e => { if(e.pointerType !== 'mouse' || id !== null || e.buttons || VIEW !== 'find') return; const b = e.target.closest('button'); if(b) quick(b); });
  FQ.addEventListener('pointerleave', e => { if(e.pointerType === 'mouse' && id === null) quick(null); });
  FQ.addEventListener('click', () => { if(qAt) quick(null); }, true);   // a click is still the button's own: on, or off again

  const MENU = new Map([
    [FQ, {el: FQ, is: () => false, set: () => {}}],
    [$('#yoyo'), {el: tray, arm: 130, is: () => trayOn, set: trayPanel}],
    [$('#dlist'), {el: $('#dpanel'), is: () => dpOpen, set: deckPanel}],
    [$('#rd'), {el: $('#rpanel'), is: () => rpOpen, set: readPanel}],
    [$('#fchev'), {el: $('#fpanel'), is: () => fpOpen, set: o => { tonePanel(false); fontPanel(o); }}],
    [$('#tnb'), {el: $('#tpanel'), is: () => tpOpen, set: o => { if(!(VIEW === 'find' && $('#fq').value.trim())) tonePanel(o); }}]]);
  const openOwner = () => { for(const [b, m] of MENU) if(m.is()) return b; return null; };

  let id = null, t0 = 0, sx = 0, sy = 0, px = 0, py = 0, slid = false, inMenu = false, fromMenu = false, at = null, owner = null;
  let dwell = 0, dx0 = 0, dy0 = 0, eat = -1e9, raf = 0, then = 0, edgeT = 0, talk = false, rested = false, armT = 0, offT = 0;
  const p = {x: 0, y: 0, w: 62, h: 40, vx: 0, vy: 0, vw: 0, vh: 0, sx: 0, sy: 0, rest: null, on: false};   // the one pill: it leaves the row and becomes the size of the menu item

  const usable = () => btns.filter(b => !b.disabled && b.offsetWidth);
  const nearest = x => usable().map(b => { const r = b.getBoundingClientRect(); return [Math.abs(r.left + r.width / 2 - x), b]; }).sort((a, b) => a[0] - b[0])[0][1];
  const say = on => { talk = on; bub.classList.toggle('on', !!(on && at)); if(on && at){ if(!cap) cap = label(at); if(bub.textContent !== cap) bub.textContent = cap; } };
  let cap = '';   // the label is read once, before the page changes under it
  const aim = b => { if(b === at) return; const had = at; at = b; cap = ''; if(slid){ if(shot && b){ const D = DECK, V = VIEW, L = LANG; DECK = shot.deck; VIEW = shot.view; LANG = shot.lang; cap = label(b); DECK = D; VIEW = V; LANG = L; } say(true); follow(b); } if(had && b && slid) navigator.vibrate?.(8); };
  /* A menu opened by the finger is not live until it has finished opening: a short swipe up opens it and picks nothing. */
  const armed = () => performance.now() >= armT;
  const openMenu = b => { const m = MENU.get(b); if(!m) return false;
    if(!m.is()){ m.set(true); armT = performance.now() + (m.arm || 300); setTimeout(() => { if(id !== null && inMenu) place(); }, (m.arm || 300) + 10); } if(!m.is()) return false;
    owner = b; if(b.id === 'fchev') clearTimeout(fpIdle); if(at === b){ cap = ''; follow(null); } say(talk); return true; };
  const closeMenu = () => { const b = openOwner(); if(b) MENU.get(b).set(false); owner = null; };
  const hover = () => {   // resting on an icon that has a menu opens it
    clearTimeout(dwell); dwell = setTimeout(() => { if(id === null || inMenu || !at || edgeT) return; if(!slid){ slid = false; say(true); } if(MENU.has(at) && !MENU.get(at).is() && openMenu(at)) rested = true; }, slid ? 420 : 360); };

  function place(){   // what is under the finger now
    const st = strip.getBoundingClientRect(), m = owner && MENU.get(owner);
    if(!inMenu && !fromMenu && py < st.top - 14 && at && MENU.has(at) && (owner === at || openMenu(at))){ inMenu = true; py -= off; off = 0; }   // in a menu the finger itself points
    if(inMenu && !fromMenu && py > st.top - 2) inMenu = false;
    if(inMenu){
      clearTimeout(dwell); edgeT = 0; if(!armed()) return;
      const pr = MENU.get(owner).el.getBoundingClientRect();
      if(py < pr.top - 40 || px < pr.left - 60 || px > pr.right + 60 || py > pr.bottom + 60){ aim(null); say(true); return; }
      const x = Math.max(pr.left + 12, Math.min(pr.right - 12, px)), y = Math.max(pr.top + 9, Math.min(pr.bottom - 9, py));
      const hit = [...MENU.get(owner).el.querySelectorAll('button:not(:disabled)')].map(b => { const r = b.getBoundingClientRect();
        return [Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)), b]; }).sort((a, b) => a[0] - b[0])[0];
      if(hit && hit[0] < 24) aim(hit[1]);
      return;
    }
    if(sy - py > 110 && !m){ aim(null); say(true); return; }   // well above the row: cancel
    const n = nearest(px);
    if(owner && n !== owner) closeMenu();
    if(n !== at){ aim(n); hover(); }
    else if(Math.hypot(px - dx0, py - dy0) > 5){ dx0 = px; dy0 = py; hover(); }
    const max = strip.scrollWidth - strip.clientWidth, z = 26, R = px - (st.right - z), L = st.left + z - px;
    edgeT = R > 0 && strip.scrollLeft < max - 1 ? Math.min(1, R / z) : L > 0 && strip.scrollLeft > 1 ? -Math.min(1, L / z) : 0;
  }

  let soft = 0;   // the row's own position while it is pushed (scrollLeft rounds)
  function step(now){
    const dt = Math.min(.033, then ? (now - then) / 1000 : .016); then = now;
    if(id !== null && edgeT){ if(Math.abs(soft - strip.scrollLeft) > 2) soft = strip.scrollLeft; soft += Math.sign(edgeT) * (160 + 420 * Math.abs(edgeT)) * dt; strip.scrollLeft = soft; place(); }
    let tx = p.x, ty = p.y, tw = p.w, th = p.h;
    if(at && p.on){ const r = at.getBoundingClientRect(), st = strip.getBoundingClientRect(), inRow = at.parentElement === row;
      tw = inRow ? 62 : r.width; th = inRow ? 40 : r.height; ty = inRow ? st.top + st.height / 2 : r.top + r.height / 2;
      tx = inRow && slid && id !== null && !owner ? Math.max(st.left + 25, Math.min(st.right - 25, px)) : r.left + r.width / 2; }
    if(!(at && p.on) && p.rest && p.rest.isConnected){ const r = p.rest.getBoundingClientRect(); tx = r.left + r.width / 2; ty = r.top + r.height / 2; }   // let go: it settles on the icon as it fades
    if(calm()){ p.sx = tx; p.sy = ty; p.vw = p.vh = 0; p.x = tx; p.y = ty; p.w = tw; p.h = th; p.vx = p.vy = 0; }
    else {   // a soft spring: eases in, runs about a tenth past and settles; the size springs too
      const K = 430, C = 24; for(let i = 0; i < 4; i++){ const h = dt / 4;
        p.vx += ((tx - p.x) * K - p.vx * C) * h; p.x += p.vx * h; p.vy += ((ty - p.y) * K - p.vy * C) * h; p.y += p.vy * h;
        p.vw += ((tw - p.w) * K - p.vw * C) * h; p.w += p.vw * h; p.vh += ((th - p.h) * K - p.vh * C) * h; p.h += p.vh * h; }
      const k = 1 - Math.exp(-15 * dt); p.sx += (tx - p.sx) * k; p.sy += (ty - p.sy) * k; }   // the page follows this one: no bounce in its fade
    const go2 = calm() ? 0 : Math.min(1, Math.abs(p.vx) / 1100), W = p.w * (1 + .16 * go2), Hh = p.h * (1 - .09 * go2);   // it stretches with speed
    pill.classList.toggle('on', p.on && !!at || !!p.rest);
    pill.style.width = W.toFixed(1) + 'px'; pill.style.height = Hh.toFixed(1) + 'px';
    pill.style.transform = `translate(${(p.x - W / 2).toFixed(1)}px,${(p.y - Hh / 2).toFixed(1)}px)`;
    const bw = bub.offsetWidth, bx = Math.max(6, Math.min(innerWidth - bw - 6, p.x - bw / 2)), by = Math.max(6, p.y - p.h / 2 - 40);
    bub.style.transform = `translate(${bx.toFixed(1)}px,${by.toFixed(1)}px)`;
    const rowOn = p.on && at && at.parentElement === row;
    for(const b of btns){ const r = b.getBoundingClientRect(), n = rowOn ? Math.max(0, 1 - Math.abs(p.x - r.left - r.width / 2) / 46) : 0; b.style.setProperty('--f', (n * n * (3 - 2 * n)).toFixed(3)); }
    const still = pageStep(now, dt);
    raf = p.on || id !== null || !still || p.rest ? requestAnimationFrame(step) : 0;
  }
  const go = () => { if(!raf){ then = 0; raf = requestAnimationFrame(step); } };

  /* Full screen on an iPhone: Safari keeps touches on the row itself, so the slide may begin in the 64px above it. A sideways
     drag there takes the row's nearest icon, and the pill runs along the row under the finger; a tap or an up-and-down
     scroll there still belongs to the words. */
  let band = null, off = 0;
  const bandDown = e => { const st = strip.getBoundingClientRect(); band = H.classList.contains('tucked') && !document.body.classList.contains('bars-off') && !openOwner() && !e.target.closest?.('.actions,header.top')
    && e.clientY < st.top + 4 && e.clientY > st.top - 64 ? {id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp} : null; };
  const bandMove = e => {
    if(!band || id !== null || e.pointerId !== band.id) return; const dx = e.clientX - band.x, dy = e.clientY - band.y;
    if(Math.hypot(dx, dy) < 9) return; if(Math.abs(dx) < 1.3 * Math.abs(dy)){ band = null; return; }
    const b = nearest(band.x), c = b.getBoundingClientRect(); off = c.top + c.height / 2 - band.y;
    id = band.id; t0 = band.t; sx = dx0 = band.x; px = e.clientX; sy = dy0 = py = band.y + off; slid = rested = false; talk = false; edgeT = 0; eat = -1e9; armT = 0; trail = [[band.t, band.x]]; soft = strip.scrollLeft;
    fromMenu = inMenu = false; owner = null; at = b; cap = ''; clearTimeout(offT); p.x = c.left + c.width / 2; p.y = c.top + c.height / 2; p.w = 48; p.h = 32; p.vx = p.vy = p.vw = p.vh = 0; p.sx = p.x; p.sy = p.y; p.rest = null;
    p.on = true; H.classList.add('sliding'); go();
  };
  const mine = () => band && id !== null && id === band.id;
  addEventListener('touchmove', e => { if(mine()){ if(e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); } }, {passive: false, capture: true});   // not a scroll, not a card swipe
  addEventListener('touchend', e => { if(band && band.done){ e.stopImmediatePropagation(); band = null; } }, true);
  addEventListener('pointermove', bandMove, {passive: true});
  addEventListener('pointerdown', e => {
    if(!e.isPrimary || e.button || id !== null) return; off = 0; bandDown(e);
    const b = e.target.closest?.('#row10>button, #dlist button, .sl-tray button, #rlist button, #tgrid button, #fgrid button, #fqk button'); if(!b || b.disabled) return;
    id = e.pointerId; t0 = e.timeStamp; sx = px = dx0 = e.clientX; sy = py = dy0 = e.clientY; slid = rested = false; talk = false; edgeT = 0; eat = -1e9; armT = 0; trail = []; soft = strip.scrollLeft;
    fromMenu = inMenu = b.parentElement !== row; owner = FQ.contains(b) ? FQ : openOwner(); at = b; cap = ''; clearTimeout(offT);
    if(!fromMenu && owner !== b) owner = null;
    const r = b.getBoundingClientRect(); p.x = r.left + r.width / 2; p.y = r.top + r.height / 2; p.w = fromMenu ? r.width : 48; p.h = fromMenu ? r.height : 32; p.vx = p.vy = p.vw = p.vh = 0; p.sx = p.x; p.sy = p.y; p.rest = null;   // it pops up under the finger
    p.on = true; H.classList.add('sliding'); go(); if(!fromMenu) hover();
  }, true);
  addEventListener('pointermove', e => {
    if(e.pointerId !== id) return; px = e.clientX; py = e.clientY + off; trail.push([e.timeStamp, px]); if(trail.length > 12) trail.shift();
    if(!slid){
      const up = !fromMenu && MENU.has(at) && sy - py > 12, side = Math.abs(px - sx) > 7, any = fromMenu && Math.hypot(px - sx, py - sy) > 7;
      if(!up && !side && !any) return;
      slid = true; clearTimeout(dwell); say(true); if(!up || side) follow(at); if(up && !side) openMenu(at); if(!fromMenu) hover();
    }
    if(owner && owner.id === 'fchev') clearTimeout(fpIdle);
    place();
  }, {passive: true});
  /* A flick is a finger still moving fast as it lifts (px per ms over the last 70 ms); one that slows down onto an icon picks it. */
  let trail = [];
  const speed = (now = performance.now()) => { const l = trail[trail.length - 1]; if(!l || now - l[0] > 60) return 0;   // timed by the touches themselves, so a busy page cannot make a quick finger look slow
    const q = trail.filter(a => l[0] - a[0] < 90); return q.length < 2 ? 0 : (l[1] - q[0][1]) / Math.max(8, l[0] - q[0][0]); };
  function done(ok, when){
    if(id === null) return; id = null; clearTimeout(dwell); edgeT = 0;
    const b = at, max = strip.scrollWidth - strip.clientWidth, dx = px - sx, menu = inMenu, own = owner;
    const opened = !fromMenu && own && own === b && (rested || slid);                       // rested on it: the menu is open and stays open
    const flick = ok && slid && !fromMenu && !menu && !opened && (when || performance.now()) - t0 < 450 && Math.abs(dx) > 45 && Math.abs(speed(when)) > .4 && speed(when) * dx > 0 && (dx < 0 ? strip.scrollLeft < max - 2 : strip.scrollLeft > 2);
    say(false); p.on = false; at = null; if(slid && ok && b && !menu && !flick && !opened){ p.rest = b; setTimeout(() => { if(p.rest === b) p.rest = null; }, 300); } else pill.classList.remove('on'); offT = setTimeout(() => H.classList.remove('sliding'), 160);
    if(own && own.id === 'fchev' && fpOpen){ clearTimeout(fpIdle); fpIdle = setTimeout(() => fontPanel(false), 3000); }
    if(slid || opened) eat = performance.now();
    const hasty = menu && armT && performance.now() < armT + 120;                 // lifted before the item could be read: the menu just stays open
    if(slid && !flick && ok && b && !opened && !hasty) take(b);                          // the button's own handler does the work
    else if(slid && !fromMenu && !hasty && (menu && !b || !ok)) closeMenu();                           // let go away from the menu: nothing picked
    if(was && own === FQ && !(slid && ok && b)) quick(null);
    if(shot || want){ back(); page.r = 0; }                                                      // not taken: the page as it was
    settle(flick ? (dx < 0 ? max : 0) : undefined);
    slid = inMenu = fromMenu = false; owner = null; go();
  }
  /* The row always comes to rest on whole icons, so the middle one of the five is on the page's centre line: after every
     lift (one inside a menu too), and once more when anything else has moved it (a slide cut short, a new screen width).
     Positions come from the strip's exact width: a button's own is rounded, up to 1.5px off by the fifth icon. */
  let settleT = 0;
  function settle(to, now){
    clearTimeout(settleT); if(id !== null) return; const w = strip.getBoundingClientRect().width / 5; if(!w) return;
    if(to === undefined) to = Math.round(Math.round(strip.scrollLeft / w) * w);
    const n = Math.round(to / w); btns.forEach((b, i) => { b.dataset.s = ((i - n) % 5 + 5) % 5; });   // each slot has its own nudge, over Safari's icons (pill.css)
    if(Math.abs(to - strip.scrollLeft) >= 1) strip.scrollTo({left: to, behavior: now || calm() ? 'auto' : 'smooth'});
  }
  strip.addEventListener('scroll', () => { clearTimeout(settleT); settleT = setTimeout(settle, 180); }, {passive: true});
  { let w0 = 0; new ResizeObserver(() => { const w = strip.clientWidth; if(!w || w === w0) return;   // same icons in view at the new width
      const n = w0 ? Math.round(strip.scrollLeft / (w0 / 5)) : 0; w0 = w; settle(Math.round(n * strip.getBoundingClientRect().width / 5), true); }).observe(strip); }
  addEventListener('pointerup', e => { if(e.pointerId === id){ if(mine()) band.done = true; px = e.clientX; py = e.clientY + off; if(slid) place(); done(true, e.timeStamp); } });
  addEventListener('pointercancel', e => { if(e.pointerId === id) done(false); });
  /* A lift the phone never reports (a call, an app switch) still ends the slide, and picks nothing. */
  for(const t of ['touchend', 'touchcancel']) addEventListener(t, e => { if(!e.touches.length && id !== null){ const mine = id; setTimeout(() => { if(id === mine) done(false); }, 60); } });
  addEventListener('blur', () => done(false)); document.addEventListener('visibilitychange', () => done(false));
  /* The browser's own click after a slide belongs to the icon it began on: drop it. */
  addEventListener('click', e => { if(e.isTrusted && e.detail && performance.now() - eat < 400 && e.target.closest?.('.actions,#fqk')){ e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  strip.addEventListener('contextmenu', e => e.preventDefault());

  /* The deck list fits the screen whole, so a slide never has to scroll it: rows of 32 to 52px. Too little room
     (a phone on its side): it scrolls as before. */
  new MutationObserver(() => {
    const L = $('#dlist'); if(!dpOpen) return;
    const n = [...L.children].filter(x => !x.classList.contains('dcy')).length - 3, rows = 2 + Math.floor(n / 2) + 1;
    const h = Math.floor((parseFloat(getComputedStyle(H).getPropertyValue('--dmax')) - 18) / rows);
    L.classList.toggle('fit', h >= 32); L.style.setProperty('--dr', Math.min(52, h) + 'px');
  }).observe($('#dpanel'), {attributes: true, attributeFilter: ['class']});
})();
/* Safari's own page zoom (2026-12-24): off everywhere (touch-action on html), not only over the grid and the card; it
   pushed half the bottom row off the screen. If the page is zoomed all the same, it is eased back to size, and until
   then a pinch belongs to the browser, so there is always a way out. */
var pageZoomed = () => !!window.visualViewport && visualViewport.scale > 1.02;
(() => {
  const vv = window.visualViewport, m = document.querySelector('meta[name="viewport"]'), base = m.content; if(!vv) return;
  let t = 0, down = false;
  const check = () => { document.documentElement.classList.toggle('zoomed', pageZoomed()); clearTimeout(t);
    if(pageZoomed() && !down) t = setTimeout(() => { m.content = base + ',minimum-scale=1,maximum-scale=1'; setTimeout(() => { m.content = base; }, 350); }, 250); };
  vv.addEventListener('resize', check); addEventListener('pageshow', check);
  document.addEventListener('touchstart', () => { down = true; }, {passive: true, capture: true});
  for(const n of ['touchend', 'touchcancel']) document.addEventListener(n, e => { if(!e.touches.length){ down = false; check(); } }, {passive: true, capture: true});
})();
/* A message from an icon's tap sits over that icon, kept 6px inside the screen; any other sits in the middle. */
var noteBtn = null;
$('#row10').addEventListener('click', e => { noteBtn = e.target.closest('button'); setTimeout(() => { noteBtn = null; }, 0); }, true);
function placeNote(n){
  n.style.removeProperty('--nx'); if(!n.textContent || !noteBtn) return;
  const a = $('.actions').getBoundingClientRect(), b = noteBtn.getBoundingClientRect(), w = n.offsetWidth / 2 + 6, x = Math.max(w, Math.min(innerWidth - w, b.left + b.width / 2));
  n.style.setProperty('--nx', (x - a.left).toFixed(1) + 'px');
}
/* Full screen on an iPhone: with its toolbar tucked away Safari keeps touches at the bottom of the screen for itself (the
   first one only brings the toolbar back), and no page can show, hide or switch that off. So the row
   floats above that strip (html.steady), and while the toolbar is away (html.tucked) a slide may also begin just above it (bandDown). The window is then taller than 100svh, its height with the toolbar showing. */
const IOS_TAB = CSS.supports('-webkit-touch-callout', 'none') && !matchMedia('(display-mode:standalone)').matches;
function tucked(){
  if(!IOS_TAB || pageZoomed()) return false;
  let d = $('#svh'); if(!d){ d = document.createElement('div'); d.id = 'svh'; d.setAttribute('aria-hidden', 'true'); document.body.append(d); }
  return d.offsetHeight > 0 && innerHeight - d.offsetHeight > 30;
}
(() => {
  const H = document.documentElement;
  H.classList.toggle('steady', IOS_TAB);   // the bar keeps one place on the screen: pill.css
  if(IOS_TAB) new ResizeObserver(() => { const a = $('.actions'); if(a.offsetHeight) H.style.setProperty('--ah', a.offsetHeight + 'px'); }).observe($('.actions'));
  const set = () => { if(/\b(sliding|hold)\b/.test(H.className)){ setTimeout(set, 250); return; } H.classList.toggle('tucked', tucked()); };   // never moves under a finger
  addEventListener('resize', set); if(window.visualViewport) visualViewport.addEventListener('resize', set); set();
})();
