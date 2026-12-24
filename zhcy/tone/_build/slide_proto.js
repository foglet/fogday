/* Sliding pill (prototype, 2026-12-24): one gesture for the whole bottom nav and its menus.
   Touch an icon and slide: a pill follows the finger, the icon under it thickens, a label names it; lift picks it.
   20, tone pairs, 字 and 調 have menus: slide up from the icon (or rest on it) and the menu opens under the same finger;
   slide on to an item and lift. Lift anywhere else and nothing is picked. Taps and double taps are untouched.
   The row has ten icons and shows five: push against its edge and it moves on; a quick flick turns to the other five.
   Nothing changes before the lift: these are tools and switches, not pages, so only the label previews. */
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
      if(b.id === 'lang') return LANG_NAME[LANG];
      if(b.id === 'yoyo') return owner === b ? deckName(DECK) : deckName(DECK) + ' → ' + deckName(NEXT_DECK[DECK] || 'yoyo');
      if(b.id === 'bfc') return pick6(VIEW === 'home' ? GRID : CARD);
      return pick6(NAMES[b.id] || [b.getAttribute('aria-label')]);
    }
    if(b.dataset.d) return b.closest('.dps') ? b.getAttribute('aria-label') : deckName(b.dataset.d);
    if(b.dataset.f) return FONT_NAMES[b.dataset.f];
    if(b.closest('#rlist')){
      if(!b.dataset.k) return rdBare(rdf) ? '全部 ✓' : '全部 ✕';
      const n = b.querySelector('.rn').textContent; if(b.dataset.k === 'hl') return n;
      return n + (b.getAttribute('aria-checked') === 'true' ? ' → ✕' : ' → ✓');   // what the lift will do
    }
    return b.textContent.trim() || b.getAttribute('aria-label');
  };
  const MENU = new Map([
    [$('#yoyo'), {el: $('#dpanel'), is: () => dpOpen, set: deckPanel}],
    [$('#rd'), {el: $('#rpanel'), is: () => rpOpen, set: readPanel}],
    [$('#fchev'), {el: $('#fpanel'), is: () => fpOpen, set: o => { tonePanel(false); fontPanel(o); }}],
    [$('#tnb'), {el: $('#tpanel'), is: () => tpOpen, set: o => { if(!(VIEW === 'find' && $('#fq').value.trim())) tonePanel(o); }}]]);
  const openOwner = () => { for(const [b, m] of MENU) if(m.is()) return b; return null; };

  let id = null, t0 = 0, sx = 0, sy = 0, px = 0, py = 0, slid = false, inMenu = false, fromMenu = false, cur = null, owner = null;
  let dwell = 0, dx0 = 0, dy0 = 0, eat = -1e9, raf = 0, then = 0, edgeT = 0, talk = false, rested = false, armT = 0;
  const p = {x: 0, y: 0, w: 62, h: 40, vx: 0, vy: 0, on: false};   // the one pill: it leaves the row and becomes the size of the menu item

  const usable = () => btns.filter(b => !b.disabled && b.offsetWidth);
  const nearest = x => usable().map(b => { const r = b.getBoundingClientRect(); return [Math.abs(r.left + r.width / 2 - x), b]; }).sort((a, b) => a[0] - b[0])[0][1];
  const say = on => { talk = on; bub.classList.toggle('on', !!(on && cur)); if(on && cur){ const s = label(cur); if(bub.textContent !== s) bub.textContent = s; } };
  const aim = b => { if(b === cur) return; const had = cur; cur = b; if(slid) say(true); if(had && b && slid) navigator.vibrate?.(8); };
  /* A menu opened by the finger is not live until it has finished opening: a short swipe up opens it and picks nothing. */
  const armed = () => performance.now() >= armT;
  const openMenu = b => { const m = MENU.get(b); if(!m) return false;
    if(!m.is()){ m.set(true); armT = performance.now() + 300; setTimeout(() => { if(id !== null && inMenu) place(); }, 310); } if(!m.is()) return false;
    owner = b; if(b.id === 'fchev') clearTimeout(fpIdle); say(talk); return true; };
  const closeMenu = () => { const b = openOwner(); if(b) MENU.get(b).set(false); owner = null; };
  const hover = () => {   // resting on an icon that has a menu opens it
    clearTimeout(dwell); dwell = setTimeout(() => { if(id === null || inMenu || !cur || edgeT) return; if(!slid){ slid = false; say(true); } if(MENU.has(cur) && !MENU.get(cur).is() && openMenu(cur)) rested = true; }, slid ? 420 : 360); };

  function place(){   // what is under the finger now
    const st = strip.getBoundingClientRect(), m = owner && MENU.get(owner);
    if(!inMenu && !fromMenu && py < st.top - 14 && cur && MENU.has(cur) && (owner === cur || openMenu(cur))) inMenu = true;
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
    if(n !== cur){ aim(n); hover(); }
    else if(Math.hypot(px - dx0, py - dy0) > 5){ dx0 = px; dy0 = py; hover(); }
    const max = strip.scrollWidth - strip.clientWidth, z = 26, R = px - (st.right - z), L = st.left + z - px;
    edgeT = R > 0 && strip.scrollLeft < max - 1 ? Math.min(1, R / z) : L > 0 && strip.scrollLeft > 1 ? -Math.min(1, L / z) : 0;
  }

  let soft = 0;   // the row's own position while it is pushed (scrollLeft rounds)
  function step(now){
    const dt = Math.min(.033, then ? (now - then) / 1000 : .016); then = now;
    if(id !== null && edgeT){ if(Math.abs(soft - strip.scrollLeft) > 2) soft = strip.scrollLeft; soft += Math.sign(edgeT) * (160 + 420 * Math.abs(edgeT)) * dt; strip.scrollLeft = soft; place(); }
    let tx = p.x, ty = p.y, tw = p.w, th = p.h;
    if(cur && p.on){ const r = cur.getBoundingClientRect(), st = strip.getBoundingClientRect(), inRow = cur.parentElement === row;
      tw = inRow ? 62 : r.width; th = inRow ? 40 : r.height; ty = inRow ? st.top + st.height / 2 : r.top + r.height / 2;
      tx = inRow && slid && id !== null && !owner ? Math.max(st.left + 25, Math.min(st.right - 25, px)) : r.left + r.width / 2; }
    if(calm()){ p.x = tx; p.y = ty; p.w = tw; p.h = th; p.vx = p.vy = 0; }
    else { for(let i = 0; i < 4; i++){ const h = dt / 4; p.vx += ((tx - p.x) * 620 - p.vx * 46) * h; p.x += p.vx * h; p.vy += ((ty - p.y) * 620 - p.vy * 46) * h; p.y += p.vy * h; }
      const k = 1 - Math.exp(-20 * dt); p.w += (tw - p.w) * k; p.h += (th - p.h) * k; }
    pill.classList.toggle('on', p.on && !!cur);
    pill.style.width = p.w.toFixed(1) + 'px'; pill.style.height = p.h.toFixed(1) + 'px';
    pill.style.transform = `translate(${(p.x - p.w / 2).toFixed(1)}px,${(p.y - p.h / 2).toFixed(1)}px)`;
    const bw = bub.offsetWidth, bx = Math.max(6, Math.min(innerWidth - bw - 6, p.x - bw / 2)), by = Math.max(6, p.y - p.h / 2 - 40);
    bub.style.transform = `translate(${bx.toFixed(1)}px,${by.toFixed(1)}px)`;
    const rowOn = p.on && cur && cur.parentElement === row;
    for(const b of btns){ const r = b.getBoundingClientRect(), n = rowOn ? Math.max(0, 1 - Math.abs(p.x - r.left - r.width / 2) / 46) : 0; b.style.setProperty('--f', (n * n * (3 - 2 * n)).toFixed(3)); }
    raf = p.on || id !== null ? requestAnimationFrame(step) : 0;
  }
  const go = () => { if(!raf){ then = 0; raf = requestAnimationFrame(step); } };

  addEventListener('pointerdown', e => {
    if(!e.isPrimary || e.button || id !== null) return;
    const b = e.target.closest?.('#row10>button, #dlist button, #rlist button, #tgrid button, #fgrid button'); if(!b || b.disabled) return;
    id = e.pointerId; t0 = performance.now(); sx = px = dx0 = e.clientX; sy = py = dy0 = e.clientY; slid = rested = false; talk = false; edgeT = 0; eat = -1e9; armT = 0; soft = strip.scrollLeft;
    fromMenu = inMenu = b.parentElement !== row; owner = openOwner(); cur = b;
    if(!fromMenu && owner !== b) owner = null;
    const r = b.getBoundingClientRect(); p.x = r.left + r.width / 2; p.y = r.top + r.height / 2; p.w = fromMenu ? r.width : 48; p.h = fromMenu ? r.height : 32; p.vx = p.vy = 0;   // it pops up under the finger
    p.on = true; H.classList.add('sliding'); go(); if(!fromMenu) hover();
  }, true);
  addEventListener('pointermove', e => {
    if(e.pointerId !== id) return; px = e.clientX; py = e.clientY;
    if(!slid){
      const up = !fromMenu && MENU.has(cur) && sy - py > 12, side = Math.abs(px - sx) > 7, any = fromMenu && Math.hypot(px - sx, py - sy) > 7;
      if(!up && !side && !any) return;
      slid = true; clearTimeout(dwell); say(true); if(up && !side) openMenu(cur); if(!fromMenu) hover();
    }
    if(owner && owner.id === 'fchev') clearTimeout(fpIdle);
    place();
  }, {passive: true});
  function done(ok){
    if(id === null) return; id = null; clearTimeout(dwell); edgeT = 0;
    const b = cur, max = strip.scrollWidth - strip.clientWidth, dx = px - sx, menu = inMenu, own = owner;
    const opened = !fromMenu && own && own === b && (rested || slid);                       // rested on it: the menu is open and stays open
    const flick = ok && slid && !fromMenu && !menu && !opened && performance.now() - t0 < 230 && Math.abs(dx) > 50 && (dx < 0 ? strip.scrollLeft < max - 2 : strip.scrollLeft > 2);
    say(false); p.on = false; cur = null; pill.classList.remove('on'); H.classList.remove('sliding');
    if(own && own.id === 'fchev' && fpOpen){ clearTimeout(fpIdle); fpIdle = setTimeout(() => fontPanel(false), 3000); }
    if(slid || opened) eat = performance.now();
    const hasty = menu && armT && performance.now() < armT + 120;                 // lifted before the item could be read: the menu just stays open
    if(slid && !flick && ok && b && !opened && !hasty) b.click();                          // the button's own handler does the work
    else if(slid && menu && !b && !fromMenu && !hasty) closeMenu();                           // let go away from the menu: nothing picked
    if(!menu && !fromMenu && slid){                                                // settle on whole icons
      const w = btns[0].offsetWidth, to = flick ? (dx < 0 ? max : 0) : Math.round(strip.scrollLeft / w) * w;
      if(Math.abs(to - strip.scrollLeft) > 1) strip.scrollTo({left: to, behavior: calm() ? 'auto' : 'smooth'});
    }
    slid = inMenu = fromMenu = false; owner = null; go();
  }
  addEventListener('pointerup', e => { if(e.pointerId === id){ px = e.clientX; py = e.clientY; if(slid) place(); done(true); } });
  addEventListener('pointercancel', e => { if(e.pointerId === id) done(false); });
  /* A lift the phone never reports (a call, an app switch) still ends the slide, and picks nothing. */
  for(const t of ['touchend', 'touchcancel']) addEventListener(t, e => { if(!e.touches.length && id !== null){ const mine = id; setTimeout(() => { if(id === mine) done(false); }, 60); } });
  addEventListener('blur', () => done(false)); document.addEventListener('visibilitychange', () => done(false));
  /* The browser's own click after a slide belongs to the icon it began on: drop it. */
  addEventListener('click', e => { if(e.isTrusted && e.detail && performance.now() - eat < 400 && e.target.closest?.('.actions')){ e.stopImmediatePropagation(); e.preventDefault(); } }, true);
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
