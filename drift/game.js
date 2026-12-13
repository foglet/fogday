'use strict';

const byId = (id) => document.getElementById(id);
const canvas = byId('arena');
const ctx = canvas.getContext('2d');
const fieldCanvas = document.createElement('canvas');
const fieldCtx = fieldCanvas.getContext('2d');
const tau = Math.PI * 2;
const random = (min, max) => min + Math.random() * (max - min);
const wrap = (n, span) => ((n % span) + span) % span;
const keys = new Set();
let pilotTouch, tapShot, pauseTouch, resumeTouch;
let touchFlight = matchMedia('(pointer: coarse)').matches;
const touchDriftSpeed = 100;
const repeatTouchDelay = .25;
const pressed = (...codes) => codes.some(code => keys.has(code));

function aimAtTouch(touch) {
  if (!touch) return;
  const dx = touch.x-ship.x, dy = touch.y-ship.y;
  if (Math.hypot(dx,dy) > 12) ship.angle = Math.atan2(dy,dx);
}

function clearTouches() {
  pilotTouch = tapShot = pauseTouch = resumeTouch = undefined;
}
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function shortestEdges(vertices) {
  const pairs = [];
  let edgeLength = Infinity;
  vertices.forEach((a, i) => vertices.slice(i + 1).forEach((b, offset) => {
    const length = Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
    edgeLength = Math.min(edgeLength, length);
    pairs.push({ i, j: i + offset + 1, length });
  }));
  return pairs.filter(pair => Math.abs(pair.length - edgeLength) < 1e-7)
    .map(({ i, j }) => [i, j]);
}

function hullFaces(vertices, edges) {
  const neighbors = vertices.map(() => []);
  edges.forEach(([a, b]) => { neighbors[a].push(b); neighbors[b].push(a); });
  const faces = new Map();
  const epsilon = 1e-7;
  for (const [i, adjacent] of neighbors.entries()) {
    const [x, y, z] = vertices[i];
    adjacent.forEach((j, index) => {
      const [ax, ay, az] = vertices[j].map((v, axis) => v-vertices[i][axis]);
      for (const k of adjacent.slice(index+1)) {
        const [bx, by, bz] = vertices[k].map((v, axis) => v-vertices[i][axis]);
        const nx = ay*bz-az*by, ny = az*bx-ax*bz, nz = ax*by-ay*bx;
        const distances = vertices.map(([vx, vy, vz]) => nx*(vx-x)+ny*(vy-y)+nz*(vz-z));
        if (distances.some(d => d > epsilon) && distances.some(d => d < -epsilon)) continue;
        const corners = [...distances.keys()].filter(v => Math.abs(distances[v]) <= epsilon);
        const key = corners.join(',');
        if (!faces.has(key)) {
          const boundary = edges.flatMap(([a,b], edge) =>
            corners.includes(a) && corners.includes(b) ? [edge] : []);
          const ordered = [corners[0]];
          while (ordered.length < corners.length) {
            ordered.push(neighbors[ordered.at(-1)].find(v => corners.includes(v) && !ordered.includes(v)));
          }
          const [first, second, third] = ordered.map(index => vertices[index]);
          const [ux, uy, uz] = second.map((v, axis) => v-first[axis]);
          const [vx, vy, vz] = third.map((v, axis) => v-first[axis]);
          const outward = first[0]*(uy*vz-uz*vy) + first[1]*(uz*vx-ux*vz) + first[2]*(ux*vy-uy*vx);
          faces.set(key, { corners: outward < 0 ? ordered.reverse() : ordered, boundary });
        }
      }
    });
  }
  return [...faces.values()];
}

function polyhedron(name, color, raw, armored = false) {
  const radius = Math.hypot(...raw[0]);
  const edges = shortestEdges(raw);
  const vertices = raw.map(p => p.map(v => v / radius));
  const points = name.startsWith('Truncated ') ? -300n : name.startsWith('Snub ') ? 200n : -100n;
  const scoreMarker = points === -300n ? '−300' : points === 200n ? '+200' : '';
  const faces = hullFaces(vertices, edges);
  const edgeFaces = edges.map(() => []);
  for (const face of faces) for (const edge of face.boundary) edgeFaces[edge].push(face);
  return { name, color, edges, vertices, points, scoreMarker, armored, faces, edgeFaces };
}

function cyclic(a, b, c) {
  return [[a, b, c], [c, a, b], [b, c, a]];
}

const signs = [-1, 1];
const phi = (1 + Math.sqrt(5)) / 2;
const tribonacci = 1.839286755214161;

function signedCyclic(a, b, c) {
  return signs.flatMap(x => signs.flatMap(y => (c === 0 ? [1] : signs)
    .flatMap(z => cyclic(x*a, y*b, z*c))));
}

function truncate(vertices, fraction) {
  return shortestEdges(vertices).flatMap(([i, j]) => {
    const a = vertices[i], b = vertices[j];
    const nearA = a.map((v, axis) => v + fraction*(b[axis]-v));
    if (fraction === .5) return [nearA];
    return [nearA, b.map((v, axis) => v + fraction*(a[axis]-v))];
  });
}

function snubDodecahedronVertices() {
  // Orbit under a fivefold and a threefold rotation of the icosahedron.
  const xi = .9431512592438817; // Real root of x³ + 2x² = φ².
  const vertices = [[phi**2*(1-xi), -(phi**3) + phi*xi + 2*phi*xi**2, xi]];
  for (const [x, y, z] of vertices) {
    const next = [
      [(x/phi-y*phi+z)/2, (x*phi+y+z/phi)/2, (-x+y/phi+z*phi)/2],
      [z, x, y],
    ];
    for (const p of next) {
      if (!vertices.some(q => Math.hypot(p[0]-q[0], p[1]-q[1], p[2]-q[2]) < 1e-7)) {
        vertices.push(p);
      }
    }
  }
  return vertices;
}

const cuboctahedron = signs.flatMap(a => signs.flatMap(b => cyclic(a, b, 0)));
const truncatedOctahedron = signs.flatMap(a => signs.flatMap(b =>
  [...cyclic(a, 2 * b, 0), ...cyclic(2 * b, a, 0)]));
const rhombicuboctahedron = signs.flatMap(a => signs.flatMap(b => signs.flatMap(c =>
  cyclic(a * (1 + Math.SQRT2), b, c))));
const tetrahedron = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
const cube = signs.flatMap(x => signs.flatMap(y => signs.map(z => [x, y, z])));
const icosahedron = signedCyclic(1, phi, 0);
const dodecahedron = [...cube, ...signedCyclic(1/phi, phi, 0)];
const truncatedCuboctahedron = cube.flatMap(([x, y, z]) => [
  ...cyclic(x, y*(1+Math.SQRT2), z*(1+2*Math.SQRT2)),
  ...cyclic(y*(1+Math.SQRT2), x, z*(1+2*Math.SQRT2)),
]);
const snubCube = cube.flatMap(([x, y, z]) => x*y*z === -1
  ? cyclic(x, y/tribonacci, z*tribonacci)
  : cyclic(y/tribonacci, x, z*tribonacci));
const rhombicosidodecahedron = [
  ...signedCyclic(1, 1, phi**3),
  ...signedCyclic(phi**2, phi, 2*phi),
  ...signedCyclic(phi**2, 2+phi, 0),
];
const truncatedIcosidodecahedron = [
  ...signedCyclic(1/phi, 1/phi, 3+phi),
  ...signedCyclic(1/phi, phi**2, 3*phi-1),
  ...signedCyclic(2*phi-1, 2, 2+phi),
  ...signedCyclic(2/phi, phi, 1+2*phi),
  ...signedCyclic(phi, 3, 2*phi),
];
const solids = [
  polyhedron('Cuboctahedron', '#8be8ff', cuboctahedron),
  polyhedron('Truncated octahedron', '#b398ff', truncatedOctahedron, true),
  polyhedron('Rhombicuboctahedron', '#7ef5d2', rhombicuboctahedron),
  polyhedron('Truncated tetrahedron', '#f9a9ee', truncate(tetrahedron, 1/3)),
  polyhedron('Truncated cube', '#ffcc91', truncate(cube, 1/(2+Math.SQRT2))),
  polyhedron('Icosidodecahedron', '#a6ed91', truncate(icosahedron, .5)),
  polyhedron('Truncated cuboctahedron', '#9caeff', truncatedCuboctahedron, true),
  polyhedron('Snub cube', '#ffc0a8', snubCube, true),
  polyhedron('Truncated icosahedron', '#f5e897', truncate(icosahedron, 1/3)),
  polyhedron('Truncated dodecahedron', '#d5acf9', truncate(dodecahedron, 1/(2+phi))),
  polyhedron('Rhombicosidodecahedron', '#80dfbe', rhombicosidodecahedron, true),
  polyhedron('Truncated icosidodecahedron', '#9dcfff', truncatedIcosidodecahedron, true),
  polyhedron('Snub dodecahedron', '#f998ba', snubDodecahedronVertices(), true),
];

const asteroids = [
  [[.9,.07],[.52,.68],[-.1,.91],[-.72,.56],[-.95,-.08],[-.49,-.69],[.15,-.89],[.72,-.54]],
  [[.96,.19],[.44,.77],[-.46,.85],[-.84,.27],[-.79,-.46],[-.26,-.82],[.57,-.64]],
  [[.88,-.09],[.71,.48],[.09,.9],[-.67,.72],[-.91,.12],[-.73,-.59],[.01,-.85],[.67,-.69]],
].map(shape => {
  const radius = Math.max(...shape.map(([x,y]) => Math.hypot(x,y)));
  const vertices = shape.map(([x,y]) => [x/radius,y/radius,0]);
  const corners = [...vertices.keys()];
  const edges = corners.map(i => [i,(i+1)%corners.length]);
  const face = { corners, boundary: [...edges.keys()] };
  return { asteroid: true, color: '#aebccc', points: -20n, vertices, edges, faces: [face], edgeFaces: edges.map(() => [face]) };
});

// Real cosine Zernike modes, written in Cartesian coordinates on the unit disk.
const modes = [
  { label: 'Z₂²', name: 'Astigmatism', value: (x, y) => x*x - y*y },
  { label: 'Z₃¹', name: 'Coma', value: (x, y) => (3*(x*x + y*y) - 2)*x },
  { label: 'Z₃³', name: 'Trefoil', value: (x, y) => x*x*x - 3*x*y*y },
  { label: 'Z₄⁰', name: 'Spherical', value: (x, y) => {
    const r2 = x*x + y*y;
    return 6*r2*r2 - 6*r2 + 1;
  } },
];

let width, height, unit, dpr, stars, displayRocks, ship;
let rocks = [], shots = [], particles = [], scoreTargets = [], meteors = [];
let state = 'ready', wave = 1, score = 0n, lives = 3, mode = modes[0];
let best = null, nextWave = 0, last = 0, nextSolid = 0;
const showerLeadTime = 2, showerDuration = 5;
const sandColors = ['#d8e3dd', '#aabbbc', '#b9c59c', '#c99b83', '#8c9ba8'];
const navigationRepairTime = 4;
let untilShower = 20, untilMeteor = 0, showerDirection = 1, showerStatus = '';
const greenTarget = { symbol: '+', color: '#9dff81', first: 7, interval: 16, kind: 0 };
const redTarget = { symbol: '−', color: '#ff777f', first: 12, interval: 11, kind: 2 };
const targetTypes = [greenTarget, redTarget];
const redSplits = [[greenTarget, redTarget], [greenTarget, greenTarget], [redTarget, redTarget]];
const targetTimers = new Map();
const drainDuration = 8;
let draining = false, drainTime = 0;
const recordKey = 'zernike-drift-finished-lowest';
try {
  const stored = localStorage.getItem(recordKey);
  if (stored != null) best = BigInt(stored);
} catch {}
updateHud();

function formatScore(points) {
  const sign = points < 0n ? '−' : '';
  const digits = String(points < 0n ? -points : points);
  if (digits.length <= 9) return sign + digits.padStart(6, '0');
  return sign + digits[0] + '.' + digits.slice(1,4) + 'e' + (digits.length-1);
}

function updateDrainDisplay() {
  byId('score-alert').hidden = !draining;
  byId('score').classList.toggle('penalty', draining);
  byId('drain-seconds').textContent = Math.ceil(drainDuration-drainTime) + 's';
}

function updateHud() {
  byId('score').textContent = formatScore(score);
  byId('score').title = score.toLocaleString();
  byId('best').textContent = best === null ? '—' : formatScore(best);
  byId('best').title = best === null ? 'Finish a run to set a record' : best.toLocaleString();
  byId('wave').textContent = String(wave).padStart(2, '0');
  byId('lives').textContent = lives;
  byId('readout').textContent = 'Field · ' + mode.label;
  byId('index').textContent = mode.name.toUpperCase();
}

function makeRock(x, y, tier, model) {
  const angle = random(0, tau);
  const speed = (random(19, 37) + (2-tier)*16 + Math.min(wave*3, 45)) * unit;
  const originalRadius = [14, 27, 49][tier]*unit;
  return { x, y, tier, model, r: originalRadius, originalRadius,
    regrowDelay: 0, lostFaces: new Set(),
    vx: Math.cos(angle)*speed, vy: Math.sin(angle)*speed,
    ax: random(0, tau), ay: random(0, tau), az: random(0, tau), spin: random(.24, .65) };
}

function fieldRadius() {
  return Math.hypot(width,height)/2;
}

function paintField() {
  fieldCanvas.width = Math.round(width*dpr);
  fieldCanvas.height = Math.round(height*dpr);
  fieldCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  fieldCtx.clearRect(0, 0, width, height);
  const radius = fieldRadius();
  const cx = width/2, cy = height/2;
  fieldCtx.strokeStyle = '#8eb0eb2b';
  fieldCtx.lineWidth = 1;
  fieldCtx.beginPath();
  fieldCtx.arc(cx, cy, radius, 0, tau);
  fieldCtx.stroke();
  const cell = radius/36;

  // Marching squares traces sampled level sets of the same field used in flight.
  for (const level of [-.65, -.4, -.2, 0, .2, .4, .65]) {
    fieldCtx.strokeStyle = level === 0 ? '#829cff42' : '#829cff25';
    fieldCtx.beginPath();
    for (let iy = -36; iy < 36; iy++) {
      for (let ix = -36; ix < 36; ix++) {
        const points = [[ix, iy], [ix+1, iy], [ix+1, iy+1], [ix, iy+1]];
        const values = points.map(([x,y]) => mode.value(x/36,y/36));
        const crossings = [];
        for (let i = 0; i < 4; i++) {
          const j = (i+1)%4;
          if ((values[i] < level) === (values[j] < level)) continue;
          const t = (level-values[i])/(values[j]-values[i]);
          crossings.push(points[i].map((v, k) => v + t*(points[j][k]-v)));
        }
        for (let i = 0; i < crossings.length; i += 2) {
          const [a,b] = crossings.slice(i,i+2);
          if (Math.hypot(...a) > 36 || Math.hypot(...b) > 36) continue;
          fieldCtx.moveTo(cx+a[0]*cell, cy+a[1]*cell);
          fieldCtx.lineTo(cx+b[0]*cell, cy+b[1]*cell);
        }
      }
    }
    fieldCtx.stroke();
  }
}

function resize() {
  const oldWidth = width, oldHeight = height, oldUnit = unit;
  const rect = canvas.getBoundingClientRect();
  width = Math.max(1, rect.width);
  height = Math.max(1, rect.height);
  unit = Math.max(.55, Math.min(1.35, Math.min(width, height)/560));
  dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width*dpr);
  canvas.height = Math.round(height*dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (oldWidth) for (const body of [...rocks, ...scoreTargets, ...meteors, ...shots, ...particles, ...(ship ? [ship] : [])]) {
    body.x *= width/oldWidth;
    body.y *= height/oldHeight;
    body.vx *= unit/oldUnit;
    body.vy *= unit/oldUnit;
    if (body.r) {
      body.r *= unit/oldUnit;
      body.originalRadius *= unit/oldUnit;
    }
  }
  stars = Array.from({ length: Math.round(width*height/2400) }, () =>
    [random(0,width), random(0,height), random(.45,1.4), random(.15,.56)]);
  displayRocks = [[.15,.24,2],[.79,.21,2],[.87,.69,2],[.16,.76,2],[.35,.16,1],
    [.64,.81,1],[.09,.5,1],[.92,.39,0],[.45,.87,0],[.62,.13,0],[.76,.43,1],
    [.27,.88,1],[.93,.51,1]]
    .map(([x,y,tier], i) => makeRock(x*width,y*height,tier,solids[i]));
  paintField();
}

function resetShip() {
  ship = { x: width/2, y: height/2, vx: 0, vy: touchFlight ? -touchDriftSpeed*unit : 0,
    angle: -Math.PI/2, immune: 2.2, cooldown: 0,
    navigationDamage: 0, tumbleRate: 0, weaponDamage: 0, contacts: new Set() };
  updateShipStatus();
}

function updateShipStatus() {
  const alert = byId('ship-alert');
  const navigationDown = ship.navigationDamage > 0;
  const weaponDown = ship.weaponDamage > 0;
  alert.hidden = !navigationDown && !weaponDown;
  if (!alert.hidden) {
    const system = navigationDown && weaponDown ? 'Navigation and weapons' : navigationDown ? 'Navigation' : 'Weapons';
    alert.textContent = system + (navigationDown ? ' offline · Tumbling' : ' offline · Repairing');
  }
}

function spawnWave() {
  nextWave = 0;
  mode = modes[(wave-1)%modes.length];
  const count = Math.min(wave+3, 12);
  const offset = random(0, tau);
  for (let i = 0; i < count; i++) {
    const a = offset + i*tau/count;
    const x = width/2 + Math.cos(a)*width*.43;
    const y = height/2 + Math.sin(a)*height*.42;
    const rock = makeRock(x,y,2,solids[nextSolid]);
    nextSolid = (nextSolid + 1) % solids.length;
    if (i === 0) {
      const heading = a + Math.PI + random(-.8,.8);
      const speed = random(165,190)*unit;
      rock.fast = true;
      rock.spin = random(2.2,3.1);
      rock.vx = Math.cos(heading)*speed;
      rock.vy = Math.sin(heading)*speed;
    }
    // Give each new target time to move away before it can damage a nearby ship.
    rock.grace = 1.1;
    rocks.push(rock);
  }
  const asteroidCount = wave >= 4 ? 2 : 1;
  for (let i = 0; i < asteroidCount; i++) {
    const angle = offset + Math.PI/count + i*Math.PI;
    const model = asteroids[Math.floor(Math.random()*asteroids.length)];
    const asteroid = makeRock(
      width/2 + Math.cos(angle)*width*.43,
      height/2 + Math.sin(angle)*height*.42,
      2,model);
    asteroid.grace = 1.1;
    rocks.push(asteroid);
  }
  updateHud();
  paintField();
}

function showOverlay(kind) {
  byId('overlay').hidden = kind === 'play';
  byId('pause').disabled = kind === 'ready' || kind === 'over';
  byId('pause').textContent = kind === 'paused' ? 'Resume' : 'Pause';
  if (kind !== 'paused' && kind !== 'over') return;
  byId('status').textContent = kind === 'paused' ? 'Flight suspended' : 'Flight ended';
  byId('title').textContent = kind === 'paused' ? 'Paused' : 'Game over';
  byId('instructions').textContent = kind === 'paused' ? 'Resume when you’re ready.' :
    'Score ' + score.toLocaleString() + ' · Wave ' + wave;
  byId('start').textContent = kind === 'paused' ? 'Resume flight' : 'Play again';
}

function begin() {
  clearTouches();
  if (state !== 'paused') {
    score = 0n; lives = 3; wave = 1; nextSolid = 0;
    rocks = []; shots = []; particles = []; scoreTargets = []; meteors = [];
    untilShower = 20;
    updateShowerStatus('');
    draining = false;
    drainTime = 0;
    for (const type of targetTypes) targetTimers.set(type,type.first);
    updateDrainDisplay();
    resetShip();
    spawnWave();
  }
  state = 'play';
  showOverlay(state);
}

function pause() {
  if (state === 'paused') begin();
  else if (state === 'play') {
    state = 'paused';
    keys.clear();
    clearTouches();
    showOverlay(state);
  }
}

function move(body, dt) {
  body.x = wrap(body.x + body.vx*dt, width);
  body.y = wrap(body.y + body.vy*dt, height);
}

function distance(a,b) {
  const dx = wrap(a.x-b.x+width/2,width)-width/2;
  const dy = wrap(a.y-b.y+height/2,height)-height/2;
  return Math.hypot(dx,dy);
}

function drift(rock, dt) {
  const radius = fieldRadius();
  const x = (rock.x-width/2)/radius, y = (rock.y-height/2)/radius;
  const radiusSquared = x*x+y*y;
  if (radiusSquared < 1) {
    const epsilon = .002;
    const dx = (mode.value(x+epsilon,y)-mode.value(x-epsilon,y))/(2*epsilon);
    const dy = (mode.value(x,y+epsilon)-mode.value(x,y-epsilon))/(2*epsilon);
    const strength = (1-radiusSquared)*36*unit*dt;
    rock.vx -= dy*strength;
    rock.vy += dx*strength;
  }
  const limit = (rock.fast ? 290 : 145)*unit;
  const speed = Math.hypot(rock.vx,rock.vy);
  const desired = Math.min(limit, speed + (rock.fast ? 38*unit*dt : 0));
  if (speed > 0 && desired !== speed) {
    rock.vx *= desired/speed;
    rock.vy *= desired/speed;
  }
  rock.ax += rock.spin*dt;
  rock.ay += rock.spin*.7*dt;
  rock.az += rock.spin*.29*dt;
  move(rock,dt);
}

function burst(x,y,color,count) {
  for (let i = 0; i < count; i++) {
    const a = random(0,tau), v = random(20,175)*unit;
    particles.push({ x,y,color,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:random(.16,.68) });
  }
}

function setScore(points) {
  score = points;
  updateHud();
}

function saveFinishedScore() {
  if (best === null || score < best) {
    best = score;
    try { localStorage.setItem(recordKey, String(best)); } catch {}
  }
  updateHud();
}

function destroyRock(rock) {
  const { model } = rock;
  burst(rock.x,rock.y,model.color,model.armored ? 25 : 14);
  setScore(score + model.points);
  if (rock.tier === 0 || model.armored) return;
  const angle = random(0,tau);
  for (const sign of signs) {
    const child = makeRock(
      wrap(rock.x + sign*Math.cos(angle)*rock.r*.43,width),
      wrap(rock.y + sign*Math.sin(angle)*rock.r*.43,height),
      rock.tier-1,model);
    child.vx = rock.vx*.65 + sign*Math.cos(angle)*75*unit;
    child.vy = rock.vy*.65 + sign*Math.sin(angle)*75*unit;
    rocks.push(child);
  }
}

function faceEntry(points, corners, x, y, dx, dy) {
  let area = 0;
  let enter = 0, exit = 1;
  for (let i = 0; i < corners.length; i++) {
    const [ax,ay] = points[corners[i]], [bx,by] = points[corners[(i+1)%corners.length]];
    area += ax*by-ay*bx;
    const ex = bx-ax, ey = by-ay;
    const start = ex*(y-ay)-ey*(x-ax);
    const delta = ex*dy-ey*dx;
    if (delta > 0) enter = Math.max(enter,-start/delta);
    else if (delta < 0) exit = Math.min(exit,-start/delta);
    else if (start < 0) return Infinity;
    if (enter > exit) return Infinity;
  }
  return area > 1e-6 ? enter : Infinity;
}

function firstFaceHit(x, y, dx, dy) {
  let hit, earliest = Infinity;
  for (const [index,rock] of rocks.entries()) {
    const px = wrap(x-rock.x+width/2,width)-width/2;
    const py = wrap(y-rock.y+height/2,height)-height/2;
    if (Math.hypot(px,py) > rock.r*1.24 + Math.hypot(dx,dy)) continue;
    const points = projectRock(rock,0,0);
    for (const face of rock.model.faces) {
      if (rock.lostFaces.has(face)) continue;
      const entry = faceEntry(points,face.corners,px,py,dx,dy);
      if (entry < earliest) {
        earliest = entry;
        hit = { index, rock, face, x: wrap(x+dx*entry,width), y: wrap(y+dy*entry,height) };
      }
    }
  }
  return hit;
}

function damageRock({ index, rock, face, x, y }) {
  const { model } = rock;
  rock.lostFaces.add(face);
  if (rock.lostFaces.size === model.faces.length) {
    rocks.splice(index,1);
    destroyRock(rock);
    return;
  }
  if (model.armored) {
    if (rock.lostFaces.size >= 3) rock.r = Math.max(rock.originalRadius*.54, rock.r*.9);
    rock.regrowDelay = 4;
  }
  burst(x,y,model.color,8);
}

function regrowRock(rock, dt) {
  if (!rock.lostFaces.size || !rock.model.armored) return;
  const growTime = Math.max(0, dt-rock.regrowDelay);
  rock.regrowDelay = Math.max(0, rock.regrowDelay-dt);
  const limit = rock.originalRadius*.8;
  if (growTime > 0 && rock.r < limit) {
    rock.r = Math.min(limit, rock.r + rock.originalRadius*.16*growTime);
  }
}

function stepScoreTargets(dt) {
  if (draining) {
    const previousSecond = Math.floor(drainTime);
    drainTime = Math.min(drainDuration,drainTime+dt);
    const elapsed = Math.floor(drainTime)-previousSecond;
    if (elapsed) {
      setScore(score-30n*BigInt(elapsed));
      if (drainTime === drainDuration) draining = false;
      updateDrainDisplay();
    }
  }
  for (const type of targetTypes) {
    if (scoreTargets.some(target => target.type === type)) continue;
    const remaining = targetTimers.get(type)-dt;
    targetTimers.set(type,remaining);
    if (remaining > 0) continue;
    const angle = random(0,tau);
    const target = makeRock(
      wrap(ship.x+Math.cos(angle)*width*.36,width),
      wrap(ship.y+Math.sin(angle)*height*.36,height),
      1,solids[type.kind]);
    target.vx *= .6;
    target.vy *= .6;
    target.type = type;
    target.age = 0;
    target.flashes = type === redTarget && Math.random() < .5;
    scoreTargets.push(target);
  }
  for (const target of scoreTargets) {
    target.age += dt;
    drift(target,dt);
  }
}

function splitRedTarget(target) {
  const pair = redSplits[Math.floor(Math.random()*redSplits.length)];
  const angle = random(0,tau);
  const dx = Math.cos(angle), dy = Math.sin(angle);
  pair.forEach((type,index) => {
    const direction = signs[index];
    const child = makeRock(
      wrap(target.x+direction*dx*target.r*.65,width),
      wrap(target.y+direction*dy*target.r*.65,height),
      0,solids[type.kind]);
    child.vx = target.vx + direction*dx*65*unit;
    child.vy = target.vy + direction*dy*65*unit;
    child.type = type;
    child.age = 0;
    child.isFragment = true;
    scoreTargets.push(child);
  });
}

function hitScoreTarget(index) {
  const [target] = scoreTargets.splice(index,1);
  const { type } = target;
  targetTimers.set(type,type === redTarget && !draining ? 6 : type.interval);
  burst(target.x,target.y,type.color,18);
  if (type === greenTarget) {
    setScore(score+250n);
  } else {
    draining = !draining;
    drainTime = 0;
    updateDrainDisplay();
    if (!target.isFragment && scoreTargets.length < 2 && Math.random() < .45) {
      splitRedTarget(target);
    }
  }
}

function updateShowerStatus(status) {
  if (status === showerStatus) return;
  showerStatus = status;
  const alert = byId('meteor-alert');
  alert.hidden = !status;
  if (status) alert.textContent = status;
}

function stepMeteors(dt) {
  untilShower -= dt;
  if (untilShower <= -showerDuration) untilShower = random(22,30);
  if (untilShower > 0) {
    if (untilShower <= showerLeadTime && !showerStatus) {
      showerDirection = Math.random() < .5 ? -1 : 1;
      untilMeteor = 0;
      updateShowerStatus('Meteor shower incoming');
    } else if (untilShower > showerLeadTime) {
      updateShowerStatus(meteors.length ? 'Meteor shower' : '');
    }
  } else {
    updateShowerStatus('Meteor shower');
    untilMeteor -= dt;
    if (untilMeteor <= 0) {
      const x = random(-width*.3,width);
      const meteor = makeRock(showerDirection > 0 ? x : width-x,-35*unit,0,solids[3]);
      meteor.vx = showerDirection*random(100,160)*unit;
      meteor.vy = random(205,290)*unit;
      meteor.grains = Array.from({ length: 38 }, () => {
        const angle = random(0,tau);
        const radius = Math.sqrt(Math.random());
        const size = .035 + Math.random()**2*.17;
        const color = sandColors[Math.floor(random(0,sandColors.length))];
        return { angle, radius, size, color };
      });
      meteor.dust = Array.from({ length: 26 }, () => {
        const lag = random(.03,.32);
        const spread = random(-1,1)*(1.25-lag*2);
        return { lag, spread, size: random(.025,.085), color: sandColors[1] };
      });
      meteors.push(meteor);
      untilMeteor = random(.38,.6);
    }
  }
  for (const meteor of meteors) {
    meteor.x += meteor.vx*dt;
    meteor.y += meteor.vy*dt;
    meteor.ax += 1.4*dt;
    meteor.ay += 1.1*dt;
  }
  meteors = meteors.filter(meteor => meteor.y < height + 70*unit &&
    (showerDirection > 0 ? meteor.x < width + 70*unit : meteor.x > -70*unit));
}

function checkShipImpact() {
  const contacts = new Set();
  let impact;
  for (const hazard of [...rocks, ...meteors]) {
    if (hazard.grace > 0) continue;
    const meteor = meteors.includes(hazard);
    const dx = meteor ? hazard.x-ship.x : wrap(hazard.x-ship.x+width/2,width)-width/2;
    const dy = meteor ? hazard.y-ship.y : wrap(hazard.y-ship.y+height/2,height)-height/2;
    const separation = Math.hypot(dx,dy);
    if (separation >= hazard.r*.8+8*unit) continue;
    contacts.add(hazard);
    if (ship.immune > 0 || ship.contacts.has(hazard)) continue;
    const heavy = meteor || (hazard.fast && Math.hypot(hazard.vx-ship.vx,hazard.vy-ship.vy) > 185*unit);
    if (!impact || heavy) impact = { dx, dy, separation, heavy };
  }
  ship.contacts = contacts;
  if (!impact) return;

  if (impact.heavy || ship.navigationDamage > 0 || ship.weaponDamage > 0) {
    burst(ship.x,ship.y,'#eafcff',27);
    lives--;
    setScore(score+300n);
    if (lives === 0) {
      state = 'over';
      saveFinishedScore();
      draining = false;
      updateDrainDisplay();
      updateShowerStatus('');
      byId('ship-alert').hidden = true;
      showOverlay(state);
      return;
    }
    resetShip();
    return;
  }

  const forwardX = Math.cos(ship.angle), forwardY = Math.sin(ship.angle);
  const alignment = impact.separation > 0 ?
    (impact.dx*forwardX + impact.dy*forwardY)/impact.separation : 0;
  if (alignment < .45) {
    ship.navigationDamage = navigationRepairTime;
    ship.tumbleRate = random(1.6,4.4)*(Math.random() < .5 ? -1 : 1);
  }
  if (alignment > -.45) ship.weaponDamage = 4;
  ship.immune = .9;
  if (impact.separation > 0) {
    ship.vx -= impact.dx/impact.separation*95*unit;
    ship.vy -= impact.dy/impact.separation*95*unit;
  }
  burst(ship.x,ship.y,'#ffd39b',15);
  updateShipStatus();
}

function step(dt) {
  stepScoreTargets(dt);
  stepMeteors(dt);
  const navigationBefore = ship.navigationDamage;
  const weaponWasDown = ship.weaponDamage > 0;
  const tumbleTime = Math.min(navigationBefore,dt);
  const controlTime = dt-tumbleTime;
  ship.navigationDamage = Math.max(0,ship.navigationDamage-dt);
  ship.weaponDamage = Math.max(0,ship.weaponDamage-dt);
  if (tumbleTime > 0) {
    const fraction = (navigationBefore + ship.navigationDamage)/(2*navigationRepairTime);
    ship.angle += ship.tumbleRate*(.55+.45*fraction)*tumbleTime;
    if (ship.navigationDamage === 0) ship.tumbleRate = 0;
  }
  if ((navigationBefore > 0 && ship.navigationDamage === 0) || (weaponWasDown && ship.weaponDamage === 0)) {
    updateShipStatus();
  }
  const left = pressed('ArrowLeft','KeyA'), right = pressed('ArrowRight','KeyD');
  if (pilotTouch) pilotTouch.held += dt;
  const touchAim = pilotTouch ?? tapShot;
  if (controlTime > 0) aimAtTouch(touchAim);
  ship.angle += (Number(right)-Number(left))*4.1*controlTime;
  const x = Math.cos(ship.angle), y = Math.sin(ship.angle);
  if (touchFlight) {
    if (controlTime > 0 && (touchAim || left || right)) {
      const heading = Math.atan2(ship.vy,ship.vx);
      const turn = wrap(ship.angle-heading+Math.PI,tau)-Math.PI;
      const angle = heading + Math.sign(turn)*Math.min(Math.abs(turn),8*controlTime);
      ship.vx = Math.cos(angle)*touchDriftSpeed*unit;
      ship.vy = Math.sin(angle)*touchDriftSpeed*unit;
    }
  } else {
    if (controlTime > 0 && pressed('ArrowUp','KeyW')) {
      ship.vx += x*300*unit*controlTime;
      ship.vy += y*300*unit*controlTime;
    }
    const drag = Math.exp(-.78*dt);
    ship.vx *= drag;
    ship.vy *= drag;
  }
  move(ship,dt);
  ship.cooldown -= dt;
  ship.immune -= dt;
  if (ship.weaponDamage) tapShot = undefined;
  const heldFire = !pauseTouch && (pilotTouch?.held ?? 0) >= repeatTouchDelay;
  if (!ship.weaponDamage && (pressed('Space') || tapShot || heldFire) && ship.cooldown <= 0) {
    tapShot = undefined;
    shots.push({ x: wrap(ship.x+x*17*unit,width), y: wrap(ship.y+y*17*unit,height),
      vx: ship.vx+x*500*unit, vy: ship.vy+y*500*unit, life:.85 });
    ship.cooldown = .15;
  }
  for (const rock of rocks) {
    drift(rock,dt);
    regrowRock(rock,dt);
    if (rock.grace > 0) rock.grace -= dt;
  }
  for (const shot of shots) {
    const x = shot.x, y = shot.y;
    move(shot,dt);
    shot.life -= dt;
    if (shot.life <= 0) continue;
    const target = scoreTargets.findIndex(body => distance(shot,body) < body.r*.79);
    if (target >= 0) {
      shot.life = 0;
      hitScoreTarget(target);
      continue;
    }
    const hit = firstFaceHit(x,y,shot.vx*dt,shot.vy*dt);
    if (!hit) continue;
    shot.life = 0;
    damageRock(hit);
  }
  shots = shots.filter(shot => shot.life > 0);
  for (const p of particles) {
    move(p,dt);
    p.life -= dt;
  }
  particles = particles.filter(p => p.life > 0);
  checkShipImpact();
  if (state === 'over') return;
  if (rocks.length === 0) {
    nextWave += dt;
    if (nextWave > 1.1) {
      wave++;
      spawnWave();
    }
  }
}

function projectRock(rock,x,y) {
  const { model } = rock;
  const ca = Math.cos(rock.ax), sa = Math.sin(rock.ax);
  if (model.asteroid) return model.vertices.map(([vx,vy]) =>
    [x+(vx*ca-vy*sa)*rock.r,y+(vx*sa+vy*ca)*rock.r,0]);
  const cb = Math.cos(rock.ay), sb = Math.sin(rock.ay);
  const cc = Math.cos(rock.az), sc = Math.sin(rock.az);
  return model.vertices.map(([vx,vy,vz]) => {
    const ry = vy*ca-vz*sa, rz = vy*sa+vz*ca;
    const rx = vx*cb+rz*sb, z = rz*cb-vx*sb;
    const scale = rock.r/(1-z*.18);
    return [x+(rx*cc-ry*sc)*scale, y+(rx*sc+ry*cc)*scale, z];
  });
}

function outline(rock,x,y,color = targetColor(rock) ?? rock.model.color) {
  const { model } = rock;
  const points = projectRock(rock,x,y);
  for (const front of [false,true]) {
    const damaged = rock.lostFaces.size > 0;
    for (const openEdge of damaged ? [false,true] : [false]) {
      ctx.beginPath();
      for (const [edge,[i,j]] of model.edges.entries()) {
        const a = points[i], b = points[j];
        if ((a[2]+b[2] >= 0) !== front) continue;
        if (damaged) {
          const intact = model.edgeFaces[edge].filter(face => !rock.lostFaces.has(face)).length;
          if (intact === 0 || (intact === 1) !== openEdge) continue;
        }
        ctx.moveTo(a[0],a[1]);
        ctx.lineTo(b[0],b[1]);
      }
      ctx.strokeStyle = color;
      ctx.globalAlpha = (front ? .98 : .29) * (openEdge ? .42 : 1);
      ctx.lineWidth = front ? 1.65 : 1;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function targetColor(rock) {
  const flashingGreen = rock.flashes && !reducedMotion && rock.age%2.4 >= 2.1;
  return flashingGreen ? greenTarget.color : rock.type?.color;
}

function drawRock(rock) {
  const margin = rock.r*1.24;
  const xs = [rock.x], ys = [rock.y];
  if (rock.x < margin) xs.push(rock.x+width);
  if (rock.x > width-margin) xs.push(rock.x-width);
  if (rock.y < margin) ys.push(rock.y+height);
  if (rock.y > height-margin) ys.push(rock.y-height);
  for (const x of xs) for (const y of ys) {
    if (rock.fast) drawTrail(rock,x,y,rock.model.color,.16);
    outline(rock,x,y);
    const marker = rock.type?.symbol ?? (state === 'ready' ? '' : rock.model.scoreMarker);
    if (marker) {
      ctx.font = 'bold 18px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#0c1627';
      ctx.strokeText(marker,x,y);
      ctx.fillStyle = targetColor(rock) ?? rock.model.color;
      ctx.fillText(marker,x,y);
    }
  }
}

function drawTrail(body,x,y,color,duration) {
  const trail = ctx.createLinearGradient(x,y,x-body.vx*duration,y-body.vy*duration);
  trail.addColorStop(0,color+'b0');
  trail.addColorStop(1,color+'00');
  ctx.strokeStyle = trail;
  ctx.lineWidth = 2*unit;
  ctx.beginPath();
  ctx.moveTo(x,y);
  ctx.lineTo(x-body.vx*duration,y-body.vy*duration);
  ctx.stroke();
}

function drawSandCloud(meteor) {
  const { x, y, r, vx, vy, grains, dust } = meteor;
  const speed = Math.hypot(vx,vy);
  const alongX = vx/speed, alongY = vy/speed;
  const acrossX = -alongY, acrossY = alongX;
  ctx.save();
  for (const { lag, spread, size, color } of dust) {
    ctx.fillStyle = color;
    ctx.globalAlpha = .48*(1-lag/.34);
    ctx.beginPath();
    ctx.arc(x-vx*lag+acrossX*spread*r,y-vy*lag+acrossY*spread*r,size*r,0,tau);
    ctx.fill();
  }

  for (const { angle, radius, size, color } of grains) {
    const phase = angle+meteor.ax*.28;
    const distance = radius*r;
    const forward = Math.cos(phase)*distance*1.15;
    const side = Math.sin(phase)*distance*.92;
    const px = x+alongX*forward+acrossX*side;
    const py = y+alongY*forward+acrossY*side;
    ctx.fillStyle = color;
    ctx.globalAlpha = (.48+size*2)*(1-radius*.28);
    ctx.beginPath();
    ctx.ellipse(px,py,size*r,size*r*.69,phase,0,tau);
    ctx.fill();
  }
  ctx.restore();
}

function drawShip(time) {
  ctx.save();
  ctx.translate(ship.x,ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(unit,unit);
  ctx.strokeStyle = ship.navigationDamage || ship.weaponDamage ? '#ffd39b' : '#ecfffd';
  ctx.lineWidth = 1.8;
  if (ship.immune > 0 && !reducedMotion) ctx.globalAlpha = .67+.33*Math.sin(time*.015);
  ctx.beginPath();
  ctx.moveTo(16,0);
  ctx.lineTo(-10,9);
  ctx.lineTo(-5,0);
  ctx.lineTo(-10,-9);
  ctx.closePath();
  ctx.stroke();
  if (state === 'play' && !touchFlight && !ship.navigationDamage && pressed('ArrowUp','KeyW')) {
    ctx.strokeStyle = '#78f5d8';
    ctx.beginPath();
    ctx.moveTo(-10,-4);
    ctx.lineTo(-20-Math.sin(time*.032)*4,0);
    ctx.lineTo(-10,4);
    ctx.stroke();
  }
  ctx.restore();
}

function draw(time) {
  ctx.clearRect(0,0,width,height);
  const background = ctx.createRadialGradient(width/2,height/2,10,width/2,height/2,Math.hypot(width,height)*.57);
  background.addColorStop(0,'#172942');
  background.addColorStop(1,'#0c1627');
  ctx.fillStyle = background;
  ctx.fillRect(0,0,width,height);
  ctx.fillStyle = '#bcdaff';
  for (const [x,y,size,alpha] of stars) {
    ctx.globalAlpha = alpha;
    ctx.fillRect(x,y,size,size);
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(fieldCanvas,0,0,width,height);
  for (const rock of state === 'ready' ? displayRocks : rocks) drawRock(rock);
  for (const target of scoreTargets) drawRock(target);
  for (const meteor of meteors) drawSandCloud(meteor);
  if (ship && state !== 'over') drawShip(time);
  for (const shot of shots) {
    ctx.fillStyle = '#d5fffa';
    ctx.beginPath();
    ctx.arc(shot.x,shot.y,2.4*unit,0,tau);
    ctx.fill();
  }
  for (const p of particles) {
    ctx.strokeStyle = p.color;
    ctx.globalAlpha = Math.min(1,p.life*3);
    ctx.beginPath();
    ctx.moveTo(p.x,p.y);
    ctx.lineTo(p.x-p.vx*.03,p.y-p.vy*.03);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function frame(time) {
  const dt = Math.min(.04,(time-(last || time))/1000);
  last = time;
  if (state === 'play') {
    step(dt/2);
    if (state === 'play') step(dt/2);
  }
  if (state === 'ready' && !reducedMotion) for (const rock of displayRocks) {
    const vx = rock.vx, vy = rock.vy;
    drift(rock,dt*.21);
    rock.vx = vx;
    rock.vy = vy;
  }
  draw(time);
  requestAnimationFrame(frame);
}

byId('start').addEventListener('click',begin);
byId('pause').addEventListener('click',pause);
const playKeys = ['ArrowLeft','ArrowRight','ArrowUp','KeyA','KeyD','KeyW','Space'];
addEventListener('keydown',event => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.code === 'KeyP' || event.code === 'Escape') {
    if (!event.repeat) pause();
    return;
  }
  if (!playKeys.includes(event.code)) return;
  if (event.code === 'Space' && event.target instanceof HTMLButtonElement &&
      (state !== 'play' || event.target === byId('pause'))) return;
  event.preventDefault();
  if (state === 'play') keys.add(event.code);
});
addEventListener('keyup',event => keys.delete(event.code));
const stage = byId('stage');
function touchPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX-rect.left, y: event.clientY-rect.top };
}

stage.addEventListener('pointerdown',event => {
  if (event.pointerType !== 'touch' || event.target?.closest?.('button')) return;
  const { x, y } = touchPoint(event);
  const touch = { id: event.pointerId, x, y, startX: x, startY: y, held: 0, started: event.timeStamp };
  if (state === 'paused' && !resumeTouch) {
    resumeTouch = touch;
  } else if (state === 'play' && pilotTouch && !pauseTouch) {
    pauseTouch = touch;
    tapShot = undefined;
  } else if (state === 'play' && !pilotTouch && !pauseTouch) {
    if (!touchFlight) {
      touchFlight = true;
      ship.vx = Math.cos(ship.angle)*touchDriftSpeed*unit;
      ship.vy = Math.sin(ship.angle)*touchDriftSpeed*unit;
    }
    pilotTouch = touch;
  } else return;
  stage.setPointerCapture(event.pointerId);
});
stage.addEventListener('pointermove',event => {
  const touch = [pilotTouch,pauseTouch,resumeTouch].find(t => t?.id === event.pointerId);
  if (!touch) return;
  const { x, y } = touchPoint(event);
  touch.x = x;
  touch.y = y;
  if (Math.hypot(x-touch.startX,y-touch.startY) >= 8) touch.dragged = true;
});
function endTouch(event) {
  const touch = [pilotTouch,pauseTouch,resumeTouch].find(t => t?.id === event.pointerId);
  if (!touch) return;
  const point = touchPoint(event);
  const tapped = event.type === 'pointerup' && !touch.dragged &&
    Math.hypot(point.x-touch.startX,point.y-touch.startY) < 8 &&
    event.timeStamp-touch.started < repeatTouchDelay*1000;
  if (touch === pauseTouch) {
    pauseTouch = undefined;
    if (tapped && state === 'play') pause();
  } else if (touch === resumeTouch) {
    resumeTouch = undefined;
    if (tapped && state === 'paused') begin();
  } else {
    pilotTouch = undefined;
    if (tapped && !pauseTouch && !ship.weaponDamage) tapShot = point;
  }
}
for (const type of ['pointerup','pointercancel','lostpointercapture']) stage.addEventListener(type,endTouch);
stage.addEventListener('contextmenu',event => {
  if (state === 'play' && pilotTouch) event.preventDefault();
});
addEventListener('blur',() => { if (state === 'play') pause(); });
resize();
new ResizeObserver(resize).observe(canvas);
requestAnimationFrame(frame);
