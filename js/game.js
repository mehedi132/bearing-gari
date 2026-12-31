'use strict';
/* game.js: rules, controls, camera and screens. Tunable numbers sit in RULES. */

const RULES = {
  startSpeed: 9.5, topSpeed: 17.5, topSpeedAt: 1700, // m/s, and the distance where top speed is reached
  later: 2.4,                                      // extra m/s for every further 1000 m
  pushExtra: 4.5, brakeTo: .42,                    // hold Push / hold Brake
  breathDrain: 2.8, breathDrainLate: 4.3, pushDrain: 7, mangoBreath: 5,
  gapStart: 21, gapEnd: 13.5,                      // metres between obstacle rows
  lanes: [-3, -1.5, 0, 1.5, 3], bearings: 3, safeTime: 2.2
};
const ROADS = { // what each place puts in your way
  village: { best: 'gari-best', edge: 4.7, small: ['bricks', 'bricks', 'pots', 'dog', 'puddle', 'puddle', 'goat', 'baskets'], wide: ['log', 'barricade'] },
  dhaka: { best: 'gari-best-city', edge: 4.45, small: ['bricks', 'bricks', 'drums', 'drums', 'manhole', 'manhole', 'cones', 'cartons', 'baskets', 'puddle', 'dog', 'sand'], wide: ['barrier', 'barrier', 'pipe'] }
};

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, .1, 900);
const world = makeWorld(scene);
Loose.init(scene); const spray = makeSpray(scene), tracks = makeTracks(scene);
if (matchMedia('(pointer: coarse)').matches) world.sun.shadow.mapSize.set(1024, 1024);
let ratio = Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.75 : 2);

/* ---------- gari and kids ---------- */
const rig = new THREE.Group(); rig.scale.setScalar(1.28); scene.add(rig);
const gari = makeGari(); rig.add(gari.root);
const me = makeKid({ shirt: '#b3175c', trim: '#f2d9b8', stripes: true, shorts: '#23386b', skin: '#b07a50', cheek: '#b9764f' });
const pal = makeKid({ shirt: '#f0701a', trim: '#fff1d0', shorts: '#4d5560', skin: '#a06a43', cheek: '#aa6844' });
gari.root.add(me.root); rig.add(pal.root);
me.root.position.set(0, .3, .06);
// a gamcha round the friend's neck
pal.put(new Build().add(tor(.085, .032, 6, 16), '#d3222f', [0, .385, 0], [Math.PI / 2, 0, 0]), pal.torso);
const tail = pal.joint(pal.torso, .05, .39, .08);
pal.put(new Build().add(box(.085, .015, .36), '#d3222f', [0, 0, .18]).add(box(.088, .017, .03), '#fff', [0, 0, .3]).add(box(.088, .017, .03), '#fff', [0, 0, .24]), tail);

/* ---------- dust and splashes ---------- */
const dust = (() => {
  const N = 460, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), dat = new Float32Array(N * 2), v = [], g = new THREE.BufferGeometry(); let k = 0;
  for (let i = 0; i < N; i++) v.push({ x: 0, y: 0, z: 0, life: 0, max: 1, size: 1, a: 1, grav: 0 });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('col', new THREE.BufferAttribute(col, 3)); g.setAttribute('dat', new THREE.BufferAttribute(dat, 2));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { h: { value: 700 } },
    vertexShader: 'attribute vec3 col;attribute vec2 dat;varying vec3 c;varying float a;uniform float h;void main(){c=col;a=dat.y;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=dat.x*h/max(.4,-p.z);}',
    fragmentShader: 'varying vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c,a*smoothstep(1.,.15,d));}'
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 3; scene.add(pts);
  return {
    mat,
    puff(x, y, z, o) {
      const i = k; k = (k + 1) % N; const c = new THREE.Color(o.color || '#d9b98c'), s = o.spread || .5, p = v[i];
      pos.set([x, y, z], i * 3); col.set([c.r, c.g, c.b], i * 3);
      Object.assign(p, { x: (Math.random() - .5) * s, y: (o.up || .5) * (.5 + Math.random()), z: (Math.random() - .5) * s, life: o.life || .9, max: o.life || .9, size: (o.size || .5) * (.7 + Math.random() * .6), a: o.alpha || .4, grav: o.grav || 0, grow: o.grow ?? 1.6 });
    },
    tick(dt) {
      for (let i = 0; i < N; i++) {
        const p = v[i]; if (p.life <= 0) { dat[i * 2 + 1] = 0; continue; }
        p.life -= dt; p.y -= p.grav * dt; pos[i * 3] += p.x * dt; pos[i * 3 + 1] += p.y * dt; pos[i * 3 + 2] += p.z * dt;
        const t = 1 - Math.max(0, p.life) / p.max; dat[i * 2] = p.size * (1 + p.grow * t); dat[i * 2 + 1] = p.a * (1 - t) * Math.min(1, t * 8 + .3);
      }
      for (const a of ['position', 'col', 'dat']) g.attributes[a].needsUpdate = true;
    }
  };
})();

/* ---------- state ---------- */
let mode = 'title', P, obs = [], picks = [], place = 'village', rowS, lane, nextFix, region, camMix = 0, clock = 0, shake = 0, rowCount = 0;
const best = { village: 0, dhaka: 0 };
try { for (const k in best) best[k] = +localStorage.getItem(ROADS[k].best) || 0; if (localStorage.getItem('gari-place') === 'dhaka') place = 'dhaka'; } catch (e) { /* storage may be blocked */ }
const keys = { left: 0, right: 0, push: 0, brake: 0 }; let drag = null;

function fresh(from = {}) {
  for (const o of obs) lift(o); for (const o of picks) scene.remove(o.mesh);
  obs = []; picks = []; Loose.clear(); spray.clear(); tracks.clear(); gari.wheels.forEach(w => w.visible = true);
  P = { s: 0, u: 0, vu: 0, v: 0, y: 0, vy: 0, air: false, breath: 100, lives: RULES.bearings, mango: 0, close: 0, streak: 0, streakT: 0, inv: 0, spin: 0, spinV: 0, stop: 0, tired: false, run: 0, lag: 0, slow: 0, tilt: 0, steer: 0, pushing: 0, braking: 0, halt: null, jolt: 0, bullet: 0, drag: 1, wade: 0, wet: [0, 0, 0], grit: null, ...from };
  rowS = P.s + 46; lane = 2; nextFix = P.s + 420; region = regionIndex(P.s); rowCount = 0;
  drawLives();
}

/* ---------- laying out the road ---------- */
const pick = a => a[Math.random() * a.length | 0], chance = p => Math.random() < p;
const lift = o => { scene.remove(o.mesh); if (o.field) o.field.dispose(); };
function drop(type, s, u, extra = {}) {
  const d = OBST[type], field = d.kind === 'field' ? new Field(type, s, u, (extra.w || d.w) * 2, (extra.l || d.l) * 2) : null, m = field ? field.mesh : d.make(extra.look); scene.add(m);
  const o = { type, d, s, u, w: extra.w || d.w, l: extra.l || d.l, h: d.h, vs: 0, vu: 0, ry: 0, y: 0, mesh: m, field, t: 0, wait: 0, done: false, hit: false, ...extra };
  obs.push(o); poseOb(o, 0); return o;
}
function mango(s, u, y = .5) { const m = mangoMesh(); m.scale.setScalar(1.15); scene.add(m); picks.push({ kind: 'mango', s, u, y, mesh: m, r: Math.random() * 6 }); }
function bearing(s, u) { const m = mesh('bearing', bearingBuild, MAT.metal); m.scale.setScalar(3.6); scene.add(m); picks.push({ kind: 'bearing', s, u, y: .65, mesh: m, r: 0 }); }

function layRow() {
  const L = RULES.lanes, hard = clamp(rowS / RULES.topSpeedAt, 0, 1), s = rowS, was = lane, road = ROADS[place], city = place === 'dhaka';
  const far = Math.max(0, rowS - RULES.topSpeedAt) / 1000, gap = lerp(RULES.gapStart, RULES.gapEnd, hard) * (1 - Math.min(.2, far * .1)); let extra = 0;
  const beside = (a, b, at) => { lane = pick([a, b]); if (rowCount > 7) drop(pick(road.small), s + at, L[lane === a ? b : a]); }; // the open side of the road is not quite open
  lane = clamp(lane + pick([-2, -1, -1, 0, 1, 1, 2]), 0, 4); rowCount++;
  const roll = Math.random(), n = rowCount;

  if (n > 4 && roll < .15) { // someone or something crosses: pass in front or behind
    const from = pick([-1, 1]);
    if (city) for (let i = 0, k = chance(.45) ? 2 : 1; i < k; i++) drop('walker', s + 5 + i * 1.1, from * (4.6 + i * .5), { vu: -from * 1.35, ry: from * Math.PI / 2, wait: 42, look: (n + i) % 2, crossing: true }), i || beside(lane, clamp(lane + (lane > 2 ? -2 : 2), 0, 4), -1);
    else { const type = pick(['cow', 'cow', 'goat', 'ducks']), sp = type === 'cow' ? .95 : type === 'goat' ? 1.5 : 1.15; drop(type, s + 6, from * (type === 'cow' ? 3.6 : 4.4), { vu: -from * sp, ry: from * Math.PI / 2, wait: 44, look: +chance(.5), crossing: true, w: type === 'cow' ? 1.05 : type === 'ducks' ? .95 : .5, l: type === 'cow' ? .42 : .28 }); }
    extra = 11;
  } else if (n > 5 && roll < (city ? .3 : .28)) { // something comes towards you; in Dhaka it keeps to its own side
    const type = pick(city ? ['rickshaw', 'cng', 'cng', 'bus', 'cycle'] : ['van', 'cycle']), side = city ? 1 : pick([-1, 1]);
    drop(type, s + 24, side * { van: 1.7, cycle: 1.3, rickshaw: 1.7, cng: 1.6, bus: 2 }[type], { vs: { van: -2.6, cycle: -4, rickshaw: -3, cng: -6, bus: -6 }[type], ry: Math.PI, wait: 62, bell: true, look: +chance(.5) });
    side > 0 ? beside(0, 1, 7) : beside(4, 3, 7); extra = city ? 13 : 17;
  } else if (city && n > 6 && roll < .41) { // slower traffic ahead of you, on the left
    const type = pick(['rickshaw', 'rickshaw', 'cng', 'bus']);
    drop(type, s + 2, { rickshaw: -1.6, cng: -1.7, bus: -2.1 }[type], { vs: { rickshaw: 3.2, cng: 5, bus: 4.6 }[type], wait: 38, bell: true, look: +chance(.5) }); beside(4, 3, 5); extra = 15; if (chance(.6)) drop(pick(road.small), s + 15, L[lane]), lane = lane === 4 ? 3 : 4;
  } else if (n > 3 && roll < (city ? .47 : .38)) { // plank ramp over a trunk or a pipe, mangoes in the air
    const u = L[lane]; drop('ramp', s, u); drop(city ? 'pipe' : 'log', s + 4.4, clamp(u, -2.6, 2.6));
    for (let i = 0; i < 4; i++) mango(s + 2 + i * 1.9, u, 1.15 + Math.sin((i + .7) / 4 * Math.PI) * .75);
    extra = 8;
  } else if (n > 4 && roll < (city ? .54 : .44)) { // water across the road, with a dry strip on one side
    const side = pick([-1, 1]); drop('flood', s + 5, side * 1.35, { w: 3.05 }); lane = side > 0 ? 0 : 4; if (hard > .3 && chance(.5)) drop(pick(['puddle', 'bricks']), s + 14, L[lane]); extra = 10;
  } else if (city && n > 3 && roll < .6) { drop('bump', s, 0); const i = pick([0, 1, 2, 3, 4].filter(i => i !== lane)); drop(pick(road.small), s + 8, L[i]); if (hard > .4) drop(pick(road.small), s + 8, L[(i + (lane === (i + 2) % 5 ? 3 : 2)) % 5]); extra = 4; }
  else if (!city && n > 2 && roll < .5) { drop('grain', s + 2, L[lane] > 0 ? -2.4 : 2.4); if (L[lane] === 0) lane = chance(.5) ? 1 : 3; if (chance(.5 + hard / 2)) drop(pick(['bricks', 'pots']), s, 0); extra = 2; }
  else {
    let free = [0, 1, 2, 3, 4].filter(i => i !== lane), left = n < 3 ? 1 : 2 + (Math.random() * 1.4 + hard * 1.8 | 0);
    if (n > 2 && chance(.42)) { // a two-lane blocker first
      const i = pick([0, 1, 2, 3].filter(i => i !== lane && i + 1 !== lane));
      drop(pick(road.wide), s, (L[i] + L[i + 1]) / 2 + (i + 2 === lane ? -.2 : i - 1 === lane ? .2 : 0)); free = free.filter(x => x !== i && x !== i + 1); left -= 2;
    }
    if (left > 0 && was !== lane && free.includes(was) && chance(.8)) { drop(pick(road.small), s, L[was]); free = free.filter(x => x !== was); left--; }
    while (left-- > 0 && free.length) { const i = pick(free); free = free.filter(x => x !== i); const t = pick(road.small); drop(t, s + (Math.random() - .5) * 1.6, L[i], { ry: t === 'goat' || t === 'dog' ? Math.random() * .8 - .4 + (t === 'goat' ? Math.PI / 2 : 0) : 0 }); }
  }
  if (chance(.74)) { // mangoes mark a safe way to the next gap
    const n = 4 + (Math.random() * 2 | 0), a = s - gap + 6, b = s - 2;
    for (let i = 0; i < n; i++) { const t = i / (n - 1); if (a > P.s + 12) mango(lerp(a, b, t), lerp(L[was], L[lane], smooth(.1, .75, t))); }
  }
  if (s > nextFix) { bearing(s + 1, L[lane]); nextFix = s + 520 + Math.random() * 200; }
  rowS += gap + extra;
}

function poseOb(o, dt) {
  if (o.field || o.gone) return;
  const g = o.mesh, on = Math.abs(o.u) < 4.6, k = o.rock ? Math.sin(o.t * 15) * Math.exp(-3.4 * o.t) * o.rock : 0;
  if (o.turn !== undefined) o.ry += Math.atan2(Math.sin(o.turn - o.ry), Math.cos(o.turn - o.ry)) * (1 - Math.exp(-9 * dt));
  g.position.set(roadX(o.s) + o.u, (on ? roadY(o.s) : groundY(o.s, o.u)) + o.y, -o.s);
  g.rotation.set(k * .07, roadYaw(o.s) + o.ry, k * .05);
  const w = g.userData, moving = o.vu || o.vs ? o.awake : false, pace = o.fled ? 17 : o.type === 'goat' ? 11 : o.type === 'walker' ? 7.5 : 5.5;
  if (w.legs) w.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(clock * pace + (i % 3 ? Math.PI : 0)) * (o.fled ? .75 : .45) : 0; });
  if (w.bob) w.bob.forEach((d, i) => {
    if (o.scatter) { const q = o.scatter[i], t = o.t; d.position.set(q[0] * t, Math.abs(Math.sin(t * 7 + i)) * .5 * Math.exp(-t * .5), q[2] + q[1] * t); d.rotation.set(-.2, q[3], Math.sin(t * 30 + i) * .3); return; }
    d.position.y = moving ? Math.abs(Math.sin(clock * 9 + i)) * .05 : 0; d.rotation.z = moving ? Math.sin(clock * 9 + i) * .13 : 0;
  });
  if (w.wheels) w.wheels.forEach(x => { x.rotation.x -= Math.abs(o.vs) * (o.awake ? dt : 0) / w.r; });
}

/* ---------- hits, pick-ups, endings ---------- */
let toastT;
function toast(text, small = '', cls = '') {
  const t = $('toast'); t.className = ''; t.textContent = text; if (small) { const e = document.createElement('small'); e.textContent = small; t.append(e); }
  void t.offsetWidth; t.className = 'on ' + cls; clearTimeout(toastT); toastT = setTimeout(() => t.className = '', 1950);
}
/* The gari as the physics sees it: a wedge with one wheel in front and two behind. */
const cart = {}, SPOTS = [[.87, 0], [-.38, -.6], [-.38, .6]], NOSE = 1.02;
function cartNow() {
  const a = roadYaw(P.s) + P.spin; return Object.assign(cart, { s: P.s, x: roadX(P.s) + P.u, y: roadY(P.s) + P.y, z: -P.s, fx: -Math.sin(a), fz: -Math.cos(a), rx: Math.cos(a), rz: -Math.sin(a), vx: roadSlope(P.s) * P.v + P.vu, vz: -P.v, v: P.v, air: P.air, bump: 0 });
}
const LOST = () => [{ k: 'lostwheel', mat: MAT.metal, b: () => new Build().use(bearingBuild(), [0, 0, 0], [0, 0, 0], 1.3), pts: rodPts('x', .044, .155, .155, 12), pr: .06, m: 1.2, e: .45, mu: .5, p: [0, .2, 0] }];
const drops = (n, x, y, z, up = 3, spread = 3.4) => { for (let i = 0; i < n; i++) dust.puff(x + (Math.random() - .5) * .7, y + .08, z + (Math.random() - .5) * .5, { color: i % 3 ? '#cfdedd' : '#94a8a6', size: .09, up, spread, grav: 9, life: .75, alpha: .85, grow: .1 }); };

/* Loose things break up and fly first; the gari then grinds to a halt among them. */
function hitThing(o, f) {
  const d = o.d, c = cartNow(), v0 = Math.max(0, P.v), rel = v0 + Math.max(0, -o.vs), dir = o.u > P.u ? 1 : -1, off = clamp(Math.abs(o.u - P.u) / (o.w + .3), 0, 1), nose = f > .5;
  const hurt = d.kind === 'crash' && P.inv <= 0, nx = c.x + c.fx * NOSE, nz = c.z + c.fz * NOSE; o.hit = true; o.t = 0;
  if (d.pieces) {
    o.mesh.updateMatrixWorld(true); const part = o.mesh.userData.loose;
    Loose.spill(d.pieces(), o.mesh.matrixWorld, { x: nx, y: c.y + .2, z: nz, s: o.s, fx: c.fx, fz: c.fz, rx: c.rx, rz: c.rz, v: Math.max(3, rel), power: d.power ?? 1 });
    if (part) part.visible = false; else if (!d.fixed) { scene.remove(o.mesh); o.gone = true; }
  }
  if (d.wetHit) drops(34, nx, c.y + .2, nz, 3.4, 4);
  Sound.smash(d.sound || (d.solid ? 'thud' : 'soft'), rel);
  if (d.animal) Sound.animal(d.animal); if (d.vehicle) Sound.horn(d.vehicle);

  /* living things jump out of the way, heavy things rock and then make room */
  if (d.flee) flee(o, dir);
  if (d.solid) { o.rock = clamp(rel / 14, .4, 1); o.away = dir; o.vs = o.vu = 0; o.awake = true; o.gap = o.s - P.s; }

  if (d.solid && nose) { P.v = -clamp(rel * .13, .8, 2.2); P.halt = null; P.stop = .95; }
  else if (d.kind === 'light' || P.inv > 0) slowTo(v0 * (d.keep || .7), 1);
  else if (!nose) { slowTo(v0 * .4, 1.2); P.vu = -dir * 3; }
  else slowTo(0, d.stop || .8);
  P.jolt = Math.min(1, .25 + (hurt ? rel / 16 : .15)); P.streak = 0; P.spinV = dir * (hurt ? .8 + off * 2.2 : off * .6);
  if (!hurt) { if (d.kind === 'light' && P.inv <= 0) { P.breath -= d.cost; toast(d.say); } shake = Math.max(shake, .35); return; }

  if (nose) P.vu = -dir * off * 1.8;
  P.lives--; P.inv = RULES.safeTime; shake = 1; P.bullet = d.pieces && !d.solid ? .8 : .4; Sound.crash(); drawLives();
  toast(d.say, P.lives > 0 ? (P.lives === 1 ? 'Last bearing left' : P.lives + ' bearings left') : '');
  puffs(12, .6);
  const w = P.lives <= 0 ? gari.wheels[1] : gari.wheels[0]; w.updateWorldMatrix(true, false); // a bearing snaps off and rolls away
  Loose.spill(LOST(), new THREE.Matrix4().setPosition(w.getWorldPosition(tv).add(new THREE.Vector3(c.rx * -dir * .3, .12, c.rz * -dir * .3))), { x: nx - c.fx * .5, y: c.y, z: nz - c.fz * .5, s: P.s + 2, fx: c.fx - c.rx * dir * .5, fz: c.fz - c.rz * dir * .5, rx: c.rx * .2, rz: c.rz * .2, v: Math.max(5, rel), power: .8 });
  if (P.lives <= 0) { w.visible = false; finish('broken'); }
}
const slowTo = (to, dist) => { P.halt = { to, rate: Math.max(6, (P.v * P.v - to * to) / (2 * dist)) }; };
function flee(o, dir) {
  const run = o.d.flee; o.fled = true; o.awake = true; o.vu = dir * run; o.vs = run * .35;
  if (o.type === 'dog') { scene.remove(o.mesh); o.mesh = dogRun(); scene.add(o.mesh); }
  if (o.type === 'ducks') { o.vu = o.vs = 0; o.scatter = o.mesh.userData.bob.map((d, i) => { const a = i * 1.7 + Math.random(), v = 1.6 + Math.random(); return [Math.cos(a) * v, Math.sin(a) * v, d.position.z, Math.atan2(-Math.cos(a), -Math.sin(a))]; }); }
  else o.turn = Math.atan2(-o.vu, o.vs);
}

/* Water parts around each wheel, sand and grain get ploughed. */
function wade(o, dt) {
  const F = o.field, d = o.d, ds = o.s - P.s, soil = !F.F.water, v = Math.abs(P.v);
  if (Math.abs(ds) < o.l + 1.6 && !P.air) {
    const c = cartNow(), W = SPOTS.map(([f, r]) => ({ u: P.u + r, s: P.s + f, r: soil ? .07 : .1 })); let wet = 0;
    W.forEach((w, i) => {
      const deep = F.at(w.u, w.s); if (deep < .008) return; wet += i ? .7 : 1;
      const x = c.x + c.fx * SPOTS[i][0] + c.rx * SPOTS[i][1], z = c.z + c.fz * SPOTS[i][0] + c.rz * SPOTS[i][1];
      if (soil) { if (v > 1 && chance(dt * 40)) dust.puff(x, c.y + .08, z, { color: d.dust, size: .1, up: 1.8, spread: 2, grav: 6, life: .6, alpha: .9, grow: .2 }); P.grit = d.dust; P.wet[i] = -1; return; }
      P.wet[i] = 1; if (v < 1.5) return;
      const k = (.45 + v * .056) * clamp(deep / .05, .35, 1) * (i ? .85 : 1);
      for (const q of [-1, 1]) spray.emit(i * 2 + (q > 0 ? 1 : 0), x + c.rx * q * .05, c.y, z + c.rz * q * .05, c.rx * q, c.rz * q, c.fx, c.fz, k * (i && q * SPOTS[i][1] < 0 ? .55 : 1));
      if (chance(dt * v * 5)) drops(3, x, c.y, z, 1.8 + v * .18, 1.4 + v * .2);
    });
    if (soil) W.push({ u: P.u, s: P.s + .2, r: .5, floor: .2 });
    F.press(W, v, dt);
    if (wet && mode === 'play') {
      P.drag = Math.min(P.drag, lerp(1, d.drag, Math.min(1, wet / 1.7))); if (!soil) P.wade = Math.max(P.wade, Math.min(1, v / 12));
      if (!o.hit && wet > .9) { o.hit = true; P.breath -= d.cost; toast(d.say); if (!soil) { Sound.splash(); drops(16, c.x + c.fx, c.y, c.z + c.fz, 2.6, 3.4); } }
    }
  }
  F.step(dt);
}
function finish(why) {
  mode = 'ending'; P.why = why; P.endT = why === 'broken' ? 1.5 : .8; Sound.quiet(); Sound.over();
}
function showOver() {
  mode = 'over'; const d = Math.floor(P.s), score = d + P.mango * 5 + P.close * 25, isNew = score > best[place];
  if (isNew) { best[place] = score; try { localStorage.setItem(ROADS[place].best, score); } catch (e) { /* fine */ } }
  $('why').textContent = P.why === 'broken' ? 'The last bearing broke' : 'Your friend ran out of breath';
  $('whysub').textContent = P.why === 'broken' ? 'Time to look for new bearings at the garage.' : 'More mangoes next time, and push less on open road.';
  $('oD').textContent = d; $('oF').textContent = P.mango; $('oC').textContent = P.close; $('oS').textContent = score; $('oB').textContent = best[place]; $('oBn').textContent = place === 'dhaka' ? 'Best in Dhaka' : 'Best in the village'; $('oN').hidden = !isNew;
  showScreen('over'); $('again').focus({ preventScroll: true });
}

/* ---------- one step of play ---------- */
function step(dt) {
  const R = RULES, hard = clamp(P.s / R.topSpeedAt, 0, 1), playing = mode === 'play';
  P.inv = Math.max(0, P.inv - dt); P.stop = Math.max(0, P.stop - dt); P.jolt *= Math.exp(-4.5 * dt); const drag1 = P.drag; P.drag = 1; P.wade = 0;

  /* speed: the friend's running keeps the gari going */
  const push = playing && keys.push && P.breath > 0 && !keys.brake, brake = playing && keys.brake;
  let want = lerp(R.startSpeed, R.topSpeed, Math.sqrt(hard)) + Math.max(0, P.s - R.topSpeedAt) / 1000 * R.later + (push ? R.pushExtra : 0);
  if (brake) want *= R.brakeTo; want *= drag1; if (Math.abs(P.u) > ROAD_HALF - .2) want *= .7;
  if (P.tired || P.stop > 0 || !playing) want = 0;
  const rate = P.tired ? 2.3 : !playing ? 7 : want > P.v ? 5.5 : brake ? 13 : drag1 < 1 ? 8 + (1 - drag1) * 30 : 5;
  if (P.halt) { P.v -= P.halt.rate * dt; if (P.v <= P.halt.to) { P.v = P.halt.to; if (!P.halt.to) P.stop = Math.max(P.stop, .55); P.halt = null; } }
  else if (!P.air || !playing) P.v += clamp(want - P.v, -rate * dt, rate * dt);
  P.s += P.v * dt;
  P.pushing = lerp(P.pushing, push ? 1 : 0, 1 - Math.exp(-8 * dt)); P.braking = lerp(P.braking, brake ? 1 : 0, 1 - Math.exp(-10 * dt));

  /* breath */
  if (playing && P.stop <= 0) {
    P.breath = clamp(P.breath - dt * (lerp(R.breathDrain, R.breathDrainLate, hard) + Math.max(0, P.s - R.topSpeedAt) / 1000 * .5 + (push ? R.pushDrain : 0)), 0, 100);
    if (!P.tired && P.breath <= 0) { P.tired = true; toast('Out of breath!', 'Grab a mango before the gari stops'); }
    if (P.tired && P.breath > 3) { P.tired = false; toast('Second wind!'); }
    if (P.tired && P.v < .25) finish('breath');
  }

  /* steering, with the gari drifting outwards on bends */
  let dir = keys.right - keys.left; if (drag) dir = clamp((drag.u - P.u) * 2.4, -1, 1);
  if (!playing) dir = 0;
  const grip = clamp(P.v / 4, 0, 1) * (P.air ? .35 : 1);
  P.vu += (dir * (4.4 + P.v * .14) * grip - P.vu) * (1 - Math.exp(-(P.air ? 2 : 9) * dt));
  P.steer = lerp(P.steer, dir, 1 - Math.exp(-12 * dt));
  P.u += (P.vu - roadBend(P.s) * P.v * P.v * .42 * (drag ? .3 : 1)) * dt; P.u = clamp(P.u, -ROADS[place].edge, ROADS[place].edge);

  /* jumping */
  if (P.air) { P.vy -= 14 * dt; P.y += P.vy * dt; if (P.y <= 0) { P.y = 0; P.air = false; if (P.vy < -2.5) { Sound.land(); shake = Math.max(shake, .35); puffs(9, .5); } P.vy = 0; } }

  /* the road ahead */
  if (playing) while (rowS < P.s + 190) layRow();
  for (let i = obs.length - 1; i >= 0; i--) {
    const o = obs[i], d = o.d, ds = o.s - P.s; o.t += dt;
    if (ds < -14) { lift(o); obs.splice(i, 1); continue; }
    if (o.field) { if (Math.abs(ds) < o.l + 14) wade(o, dt); continue; }
    if (!o.awake && (!o.wait || ds < o.wait)) { o.awake = true; if (o.crossing && !o.hit && d.animal) Sound.animal(d.animal); }
    if (o.bell && o.awake && ds < 30) { o.bell = false; Sound.horn(d.vehicle); }
    if (d.solid && o.hit) { // hit a cow, van or bus: it waits a moment, then makes room
      const side = Math.abs(o.u - P.u);
      if (o.t > .4) { const go = side < o.w + .8 && Math.abs(o.u) < 7; o.vu = go ? o.away * 1.9 : 0; if (d.animal) { if (go) o.turn = -o.away * Math.PI / 2; } }
      if (ds > 0 && side < o.w + .42 && P.s > o.s - o.gap && o.gap > o.l + .5) { P.s = o.s - o.gap; P.v = Math.min(P.v, 0); }
      else if (side < o.w + .46 && Math.abs(ds) < o.l + .4) P.u = clamp(o.u - o.away * (o.w + .46), -ROADS[place].edge, ROADS[place].edge);
    } else if (d.vehicle && o.vs && o.awake) for (const q of obs) if (q !== o && !q.gone && !q.field && q.d.kind !== 'bump' && Math.abs(q.u - o.u) < q.w + o.w) { const gap = (q.s - o.s) * Math.sign(o.vs); if (gap > 0 && gap < q.l + o.l + 2.2) o.vs *= Math.exp(-6 * dt); } // traffic stops behind whatever blocks it
    if (o.awake && !o.gone) { o.s += o.vs * dt; o.u += o.vu * dt; if (Math.abs(o.u) > 7.5) o.vu = o.vs = 0; if (o.fled && o.type === 'goat') o.y = o.vu ? Math.abs(Math.sin(o.t * 9)) * .3 : 0; }
    poseOb(o, dt);
    if (!playing || mode !== 'play') continue;
    const side = Math.abs(o.u - P.u);
    if (d.kind === 'ramp') { const t = (P.s - (o.s - o.l)) / (o.l * 2); if (side < o.w + .1 && t > 0 && !o.hit) { if (t < 1) { if (!P.air) P.y = t * .5; } else { o.hit = true; P.y = .5; P.vy = 4.9; P.v = Math.max(P.v, 7.5); P.air = true; Sound.jump(); } } else if (!P.air && !o.hit && t > 0 && t < 1) P.y = 0; continue; }
    if (d.kind === 'bump') { if (!o.hit && ds < .9 && !P.air) { o.hit = true; const fast = P.v > 9; if (P.v > 4.5) { P.vy = Math.min(3.4, P.v * .2); P.y = .02; P.air = true; shake = Math.max(shake, .4); Sound.land(); } if (fast) { P.breath -= 5; P.v *= .82; P.jolt = .6; toast('Speed breaker!', 'Brake before the stripes'); } } continue; }
    if (o.hit) continue;
    const f = ds - o.l, reachF = NOSE + (d.flee ? .55 : .02);
    if (f < reachF && ds > -o.l - .4 && side < o.w + lerp(.46, .1, clamp(f, 0, 1)) && P.y < o.h * .7) hitThing(o, f);
    else if (!o.done && ds < -o.l - .4) { o.done = true; if (P.inv <= 0 && side < o.w + .82 && P.y < .3) { P.close++; P.breath = Math.min(100, P.breath + 2); Sound.close(); toast('Close shave! +25'); } }
  }
  Loose.step(dt, cartNow()); if (cart.bump > .3 && P.v > 3 && !P.air) { P.v *= 1 - cart.bump * .05; }
  if (!P.air && P.v > .5) SPOTS.forEach(([f, r], i) => { // wet, dusty or faint wheel marks
    const w = P.wet[i], city = place === 'dhaka', x = cart.x + cart.fx * f + cart.rx * r, z = cart.z + cart.fz * f + cart.rz * r; P.wet[i] = w > 0 ? Math.max(0, w - P.v * dt / 11) : Math.min(0, w + P.v * dt / 11);
    tracks.mark(i, x, z, w > 0 ? (city ? '#1f1e1e' : '#4a3520') : w < 0 ? P.grit || '#dcbc80' : '#6b5238', Math.max(Math.abs(w) * .6, city ? 0 : .16));
  }); else for (let i = 0; i < 3; i++) tracks.mark(i, 0, 0, '#000', 0);
  for (let i = picks.length - 1; i >= 0; i--) {
    const o = picks[i], ds = o.s - P.s; if (ds < -9) { scene.remove(o.mesh); picks.splice(i, 1); continue; }
    o.mesh.position.set(roadX(o.s) + o.u, roadY(o.s) + o.y + Math.sin(clock * 3 + o.r) * .06, -o.s); o.mesh.rotation.y = clock * 2.4 + o.r;
    if (playing && P.stop <= 0 && Math.abs(ds) < .95 && Math.abs(o.u - P.u) < .92 && Math.abs(o.y - .5 - P.y) < .95) {
      scene.remove(o.mesh); picks.splice(i, 1); const x = o.mesh.position;
      if (o.kind === 'mango') { P.mango++; P.streak = P.streakT > 0 ? P.streak + 1 : 0; P.streakT = 1.1; P.breath = Math.min(100, P.breath + RULES.mangoBreath); Sound.mango(P.streak); for (let j = 0; j < 6; j++) dust.puff(x.x, x.y, x.z, { color: '#ffd83a', size: .16, up: 1.6, spread: 3, life: .4, alpha: 1, grow: 0 }); }
      else { Sound.fix(); if (P.lives < RULES.bearings) { P.lives++; drawLives(); toast('Spare bearing fitted!'); } else { P.mango += 5; P.breath = 100; toast('Spare bearing!', 'Swapped for 5 mangoes'); } }
    }
  }
  P.streakT -= dt;
  if (playing && regionIndex(P.s) !== region) { region = regionIndex(P.s); const a = regionOf(P.s); toast(a.bn, a.en, 'area'); }

  /* dust */
  if (!P.air && P.v > 1.5 && chance(dt * P.v * (2.4 + P.braking * 5))) puffs(1, .34 + P.v * .012);
}
function puffs(n, size) { const s = P.s - .6; for (let i = 0; i < n; i++) dust.puff(roadX(s) + P.u + (Math.random() - .5) * 1.1, roadY(s) + .08, -s, { size, up: .55, spread: .9, life: 1, alpha: place === 'dhaka' ? .16 : .34 }); }

/* ---------- posing the kids ---------- */
// Bend one arm so its hand lands on a point given in the gari's own space (two-bone reach, elbow down).
const tv = new THREE.Vector3(), tm = new THREE.Matrix4();
function reach(kid, arm, x, y, z) {
  kid.root.updateMatrix(); kid.hips.updateMatrix(); kid.torso.updateMatrix();
  tm.copy(kid.root.matrix).multiply(kid.hips.matrix).multiply(kid.torso.matrix).invert(); tv.set(x, y, z).applyMatrix4(tm).sub(arm[0].position);
  const a = .185, b = .19, d = clamp(Math.hypot(tv.y, tv.z), .12, a + b - .004), dir = Math.atan2(-tv.z, -tv.y);
  arm[0].rotation.set(dir - Math.acos((a * a + d * d - b * b) / (2 * a * d)), 0, clamp(tv.x / d, -.5, .5) * .9);
  arm[1].rotation.set(Math.PI - Math.acos((a * a + b * b - d * d) / (2 * a * b)), 0, 0);
}
function pose(dt) {
  const v = P ? P.v : 0, idle = mode === 'title', run = clamp(v / 5, 0, 1), before = Math.sin(P.run);
  P.run += dt * (2.5 + v * 1.05) * (v > .3 ? 1 : 0); if (before * Math.sin(P.run) < 0 && mode === 'play' && !P.air) Sound.step();
  P.spin += P.spinV * dt; P.spinV *= Math.exp(-3.2 * dt); if (Math.abs(P.spinV) < 2 && mode !== 'ending') P.spin += (Math.round(P.spin / TAU) * TAU - P.spin) * (1 - Math.exp(-6 * dt));
  const rattle = v > .5 && !P.air && !eyesBig() ? Math.sin(clock * 62) * .003 * run : 0, bank = P.steer;
  rig.position.set(roadX(P.s) + P.u, roadY(P.s) + P.y + rattle, -P.s);
  rig.rotation.set(P.air ? clamp(P.vy * .045, -.2, .22) : 0, roadYaw(P.s) - P.vu * .05 + P.spin, -P.vu * .012);
  P.tilt = lerp(P.tilt, mode === 'ending' || mode === 'over' ? (P.why === 'broken' ? 1 : 0) : 0, 1 - Math.exp(-5 * dt)); gari.root.rotation.z = P.tilt * .24; gari.root.position.y = P.tilt * -.02;
  gari.front.rotation.y = -bank * .42; gari.wheels.forEach(w => { w.rotation.x -= v * dt / .15; });
  rig.visible = !(P.inv > 0 && P.stop <= 0 && !P.halt && mode === 'play') || calm || Math.sin(P.inv * 26) > -.35;

  /* driver: feet forward, hands on the bar, leaning into the turn */
  const b = Math.sin(clock * 15) * .006 * run; me.hips.position.y = .02 + b;
  me.torso.rotation.set(-.2 + Math.sin(clock * 2) * .012 - P.pushing * .1 - P.jolt * .42, 0, -bank * .17); me.head.rotation.set(.04 + b * 2 - P.jolt * .3, idle ? Math.sin(clock * .7) * .16 : -bank * .3, bank * .09);
for (const [arm, x] of [[me.armL, -1], [me.armR, 1]]) reach(me, arm, x * .2 * Math.cos(bank * .42) - .3 * bank * .42, .6, -.38 + x * .2 * bank * .42);
  const B = P.braking, sx = .3 + B * .5;
  me.legL[0].rotation.set(lerp(1.95, 1.25, B), 0, -sx); me.legL[1].rotation.set(lerp(-1.35, -.5, B), 0, 0); me.legR[0].rotation.set(lerp(1.95, 1.25, B), 0, sx); me.legR[1].rotation.set(lerp(-1.35, -.5, B), 0, 0);
  if (B > .5 && v > 2 && chance(dt * 30)) puffs(1, .5);

  /* friend: runs bent forward with both hands on the driver's back */
  P.lag = lerp(P.lag, P.tired || mode === 'ending' && P.why === 'breath' ? 1 : P.stop > 0 ? .5 : 0, 1 - Math.exp(-(P.tired ? 1.2 : 5) * dt));
  const lean = lerp(-.74, -.95, P.pushing) * lerp(.55, 1, run), ph = P.run, amp = run * lerp(.75, 1.05, P.pushing), rest = P.lag;
  pal.root.position.set(lerp(.1, .2, run), 0, lerp(.6, .86, run) + P.pushing * .06 + rest * .8 - P.jolt * .1); pal.hips.position.y = .53 - .06 * run + Math.abs(Math.sin(ph)) * .055 * run - P.pushing * .02;
  const heave = rest * Math.sin(clock * 9) * .05;
  pal.torso.rotation.set(lerp(lean, -.75, rest) + heave, Math.sin(ph) * .07 * run, 0); pal.head.rotation.set(lerp(.3, .1, rest) - lean * .35, idle ? -.35 + Math.sin(clock * .9 + 1) * .12 : 0, 0);
  for (const [arm, leg, k] of [[pal.armL, pal.legL, 0], [pal.armR, pal.legR, Math.PI]]) {
    const q = Math.sin(ph + k), x = k ? -1 : 1;
    leg[0].rotation.set(q * amp + .22 * run + (1 - run) * (k ? .28 : -.2), 0, 0); leg[1].rotation.set(-(.25 + Math.max(0, Math.cos(ph + k)) * 1.35) * run - (1 - run) * .18, 0, 0);
    if (rest < .5) reach(pal, arm, -x * .1, .3 + .32, .19); // hands on the driver's back
    else { arm[0].rotation.set(.95, 0, x * .02); arm[1].rotation.set(-.25, 0, 0); } // hands on knees, panting
  }
  tail.rotation.set(1.75 - run * 1.05 - P.pushing * .15 + Math.sin(clock * 13) * .14 * run, Math.sin(clock * 9) * .2 * run, 0);
}

/* ---------- camera ---------- */
const cA = new THREE.Vector3(), cB = new THREE.Vector3(), lA = new THREE.Vector3(), lB = new THREE.Vector3();
let camU = 0, camY = 0, camV = 0, camL = 0; // eased side, height, speed and run-on
function view(dt) {
  const asp = eyesBig() ? 1.6 : innerWidth / innerHeight, tall = asp < 1;
  camU = lerp(camU, P.u, 1 - Math.exp(-7 * dt)); camY = lerp(camY, P.y, 1 - Math.exp(-6 * dt));
  camV = lerp(camV, P.v, 1 - Math.exp(-5 * dt)); camL = clamp((camL + (camV - P.v) * dt) * Math.exp(-4 * dt), -1, 1.3); // when the gari stops dead, the camera glides on a little
  /* title: low, in front of the kids */
  const t = calm ? 0 : Math.sin(clock * .25) * .3;
  if (tall) { const far = clamp(1 / asp, 1, 2.1); cA.set(rig.position.x + 2.5 + t * .5, 1.5, rig.position.z - 2.6 - far * 1.5); lA.set(rig.position.x + .12, .5 - (far - 1) * .56, rig.position.z + .35); }
  else { cA.set(rig.position.x + 2.5 + t, 1.12, rig.position.z - 3.5); lA.set(rig.position.x + clamp(asp - .7, 0, 1.05) * 1.2, .88, rig.position.z + .35 + clamp(asp - .7, 0, 1.05) * .75); }
  /* play: behind and above */
  const back = tall ? 6.7 : 5.7, cs = P.s + camL, sc = cs - back, k = camV / 16;
  cB.set(roadX(sc) + camU * .84 - .75, roadY(cs) + (tall ? 4.25 : 3.75) + camY * .5, -sc); const sl = cs + 8.5; lB.set(roadX(sl) + camU * .5, roadY(sl) + (tall ? .1 : .55) + camY * .3, -sl);
  camMix = clamp(camMix + dt / 1.5 * (mode === 'title' ? -1 : 1), 0, 1); const m = smooth(0, 1, camMix);
  camera.position.lerpVectors(cA, cB, m); if (m > 0 && m < 1) { const a = Math.sin(m * Math.PI); camera.position.x += a * (place === 'dhaka' ? 2.6 : 4.6); camera.position.y += a * 1.2; } // swing round the side
  lA.lerp(lB, m); camera.up.set(0, 1, 0);
  shake = Math.max(0, shake - dt * 2.2);
  if (!calm) { const j = shake * shake * .05; camera.position.x += Math.sin(clock * 31) * j; camera.position.y += Math.sin(clock * 39 + 1) * j; }
  camera.lookAt(lA);
  const wide = 2 * Math.atan(Math.tan(rad(25)) / asp) * 180 / Math.PI, play = clamp(Math.max(56, wide), 50, 78) + (calm ? 0 : k * 5 + P.pushing * 4), f = lerp(tall ? 46 : 42, play, m);
  camera.fov = f; lookOut();
}
/* ---------- the driver's eyes ---------- */
// Two live pictures: a big one and a small window. `eyesMain` says which camera gets the big one.
const eyes = new THREE.PerspectiveCamera(70, 1.6, .04, 900), eyeTo = new THREE.Vector3();
const headMesh = me.head.children[0], chestMesh = me.torso.children.find(c => c.isMesh), GHOST = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
let eyesMain = false, peek = null;
try { eyesMain = localStorage.getItem('gari-view') === 'driver'; } catch (e) { /* storage may be blocked */ }
const eyesBig = () => eyesMain && mode !== 'title' && camMix >= 1;
function lookOut() {
  eyes.position.set(0, 1.18, .05).applyEuler(rig.rotation); eyes.position.x += roadX(P.s) + P.u; eyes.position.y += roadY(P.s) + P.y; eyes.position.z -= P.s; // level, whatever the wheels do
  const s = P.s + 9; eyeTo.set(roadX(s) + P.u * .8 + P.steer * .7, roadY(s) + P.y * .6 - 1.05, -s);
  eyes.lookAt(eyeTo); eyes.rotateY(calm ? 0 : clamp(P.spin * .5, -.3, .3)); eyes.rotateZ(-P.steer * .045 + P.tilt * .16);
  if (!calm) eyes.position.y += Math.sin(clock * 39) * shake * shake * .02;
}
function pass(cam, x, y, w, h) {
  const mine = cam === eyes; cam.aspect = w / h;
  if (mine) cam.fov = clamp(2 * Math.atan(Math.tan(rad(33)) / cam.aspect) * 180 / Math.PI, 66, 84) + (calm ? 0 : camV * .3 + P.pushing * 3);
  cam.updateProjectionMatrix(); headMesh.material = chestMesh.material = mine ? GHOST : MAT.solid; // never look at the inside of your own head, or down your own collar
  dust.mat.uniforms.h.value = h * ratio * .9; renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(scene, cam);
}
function draw() {
  const big = eyesBig(); renderer.setScissorTest(false); pass(big ? eyes : camera, 0, 0, innerWidth, innerHeight);
  if (mode === 'title' || !peek) return;
  const thin = grade > 1 ? ['grass', 'drygrass', 'paddy', 'mustard'].map(k => world.kinds[k]).filter(m => m.visible) : [];
  thin.forEach(m => m.visible = false); renderer.shadowMap.autoUpdate = false; renderer.setScissorTest(true); // shadows are already drawn for this frame
  pass(big ? camera : eyes, peek.x, peek.y, peek.w, peek.h);
  renderer.setScissorTest(false); renderer.shadowMap.autoUpdate = true; thin.forEach(m => m.visible = true);
}
function placePeek() { // the window's frame is an HTML button; the picture is drawn on the canvas behind it
  const b = $('peek'), r = b.getBoundingClientRect(), e = b.clientLeft;
  peek = r.width ? { x: r.left + e, y: innerHeight - r.bottom + e, w: r.width - e * 2, h: r.height - e * 2 } : null;
}
function namePeek() { $('peekname').textContent = eyesMain ? 'From behind' : "Driver's eyes"; $('peek').setAttribute('aria-label', eyesMain ? 'Switch to the view from behind' : "Switch to the driver's eyes"); }
function swapView() {
  if (mode === 'title') return;
  eyesMain = !eyesMain; camMix = 1; namePeek(); try { localStorage.setItem('gari-view', eyesMain ? 'driver' : 'behind'); } catch (e) { /* fine */ }
}
function resize() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); placePeek(); }
addEventListener('resize', resize);

/* ---------- screens ---------- */
const bearingIcon = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#dfe4e7"/><circle cx="20" cy="20" r="13.5" fill="#4a4543"/>' + Array.from({ length: 8 }, (_, i) => `<circle cx="${20 + Math.cos(i * Math.PI / 4) * 10.6}" cy="${20 + Math.sin(i * Math.PI / 4) * 10.6}" r="3" fill="#fff"/>`).join('') + '<circle cx="20" cy="20" r="7" fill="#c3c9cd"/><circle cx="20" cy="20" r="3.6" fill="#8a5f35"/></svg>';
$('lives').innerHTML = bearingIcon.repeat(RULES.bearings);
function drawLives() { [...$('lives').children].forEach((e, i) => e.classList.toggle('gone', i >= P.lives)); $('lives').setAttribute('aria-label', P.lives + ' bearings left'); }
function drawSound() {
  const wave = Sound.on ? '<path d="M16 8.5a5 5 0 0 1 0 7M18.8 5.8a9 9 0 0 1 0 12.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>' : '<path d="M16.5 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>';
  $('snd').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/>' + wave + '</svg>'; $('snd').setAttribute('aria-label', Sound.on ? 'Turn sound off' : 'Turn sound on');
}
function showScreen(name) {
  $('title').hidden = name !== 'title'; $('hud').hidden = name === 'title'; $('pads').hidden = name !== 'play'; $('paused').hidden = name !== 'paused'; $('over').hidden = name !== 'over';
  placePeek(); if (name === 'title') showPlaces();
}
function showPlaces() {
  for (const k in best) { $('go-' + k).setAttribute('aria-pressed', k === place); $('best-' + k).textContent = best[k] ? 'Best ' + best[k] : 'Not ridden yet'; }
  canvas.setAttribute('aria-label', place === 'dhaka' ? 'Bearing gari rolling down a Dhaka street' : 'Bearing gari rolling down a village road');
}
function choose(k) { // the picture behind the buttons changes to the place you pick
  if (k === place) return; place = k; try { localStorage.setItem('gari-place', k); } catch (e) { /* fine */ }
  world.setPlace(k); fresh(); for (let i = 0; i < 12; i++) world.update(0, 4, 5, 1); showPlaces();
}
let shown = {};
function hud() {
  const m = Math.floor(P.s), w = Math.ceil(P.breath), low = P.breath < 28;
  if (shown.m !== m) $('m').textContent = shown.m = m; if (shown.f !== P.mango) $('f').textContent = shown.f = P.mango;
  if (shown.w !== w) { shown.w = w; $('bar').style.width = w + '%'; }
  const word = P.tired ? 'Exhausted' : low ? 'Needs a mango' : ''; if (shown.word !== word) { $('bw').textContent = shown.word = word; $('breath').classList.toggle('low', low); }
}
function clearKeys() { keys.left = keys.right = keys.push = keys.brake = 0; drag = null; $('push').classList.remove('down'); $('brake').classList.remove('down'); }
function play(from) { Sound.start(); clearKeys(); fresh(from); shown = {}; mode = 'play'; showScreen('play'); canvas.focus({ preventScroll: true }); if (!from) toast('Hold on tight!'); }
function pause() { if (mode !== 'play') return; mode = 'paused'; clearKeys(); Sound.quiet(); showScreen('paused'); $('resume').focus({ preventScroll: true }); }
function resume() { if (mode !== 'paused') return; Sound.start(); mode = 'play'; showScreen('play'); canvas.focus({ preventScroll: true }); }
function toTitle() { fresh(); mode = 'title'; showScreen('title'); $('play').focus({ preventScroll: true }); }

$('play').onclick = () => play(); $('go-village').onclick = () => choose('village'); $('go-dhaka').onclick = () => choose('dhaka'); $('elsewhere').onclick = toTitle; $('again').onclick = () => { camMix = 1; play(); }; $('pz').onclick = pause; $('resume').onclick = resume; $('quit').onclick = toTitle;
$('peek').onclick = () => { swapView(); if (mode === 'play') canvas.focus({ preventScroll: true }); };
$('snd').onclick = () => { Sound.start(); Sound.toggle(); drawSound(); if (mode === 'play') canvas.focus({ preventScroll: true }); };
const KEY = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'push', KeyW: 'push', Space: 'push', ArrowDown: 'brake', KeyS: 'brake' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (mode === 'play' && KEY[e.code]) { keys[KEY[e.code]] = 1; e.preventDefault(); }
  else if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'paused') resume(); }
  else if (e.code === 'KeyM') $('snd').click();
  else if (e.code === 'KeyV' && !e.repeat) swapView();
});
addEventListener('keyup', e => { if (KEY[e.code]) keys[KEY[e.code]] = 0; });
for (const id of ['push', 'brake']) {
  const b = $(id), set = v => e => { e.preventDefault(); keys[id] = v; b.classList.toggle('down', !!v); };
  b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); set(1)(e); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, set(0)); b.addEventListener('contextmenu', e => e.preventDefault());
}
canvas.addEventListener('pointerdown', e => { if (mode !== 'play' || drag) return; canvas.setPointerCapture(e.pointerId); drag = { id: e.pointerId, x: e.clientX, u0: P.u, u: P.u }; });
canvas.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) { const want = drag.u0 + (e.clientX - drag.x) / Math.min(innerWidth, 620) * 12; drag.u = clamp(want, -4.1, 4.1); if (want !== drag.u) { drag.x = e.clientX; drag.u0 = drag.u; } } });
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, e => { if (drag && e.pointerId === drag.id) drag = null; });
addEventListener('blur', pause); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

/* ---------- main loop ---------- */
let last = 0, slowT = 0, grade = 0;
function tick(dt) {
  if (mode !== 'paused') {
    if (P.bullet > 0) { const real = dt; if (!calm) dt *= lerp(1, .32, smooth(0, .3, P.bullet)); P.bullet -= real; } // slow motion while things scatter
    clock += dt; uT.value = clock;
    if (mode !== 'title') step(dt);
    if (mode === 'ending' && (P.endT -= dt) <= 0) showOver();
    pose(dt); dust.tick(dt); spray.tick(dt); world.runTrain(dt, P.s);
    if (mode === 'play') Sound.rolling(P.v, P.air ? .15 : 1, Math.abs(P.u) > ROAD_HALF - .2 || P.drag < 1 ? 1 : .3, P.wade);
    if (mode === 'play' || mode === 'over') Sound.flute(place === 'dhaka');
    if (mode !== 'title') hud();
  }
  const front = camMix < 1; world.update(P.s, front ? 4 : 1, 5, 1); view(mode === 'paused' ? 0 : dt); world.light(P.s, camera.position, rig.position);
}
function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.min(.25, (now - last) / 1000 || 0); last = now;
  let left = Math.min(raw, .1); while (left > 0) { const d = Math.min(left, 1 / 50); tick(d); left -= d; }
  draw();
  /* if the device struggles, draw fewer pixels, then drop shadows */
  if (mode === 'play' && !document.hidden && P.s > 40) { slowT = raw > .2 ? slowT : raw > 1 / 36 ? slowT + raw : Math.max(0, slowT - raw * 1.5); if (slowT > 2.5 && grade < 3) { grade++; slowT = 0; if (grade < 3) { ratio = Math.max(.8, ratio * .72); resize(); } else world.sun.castShadow = false; } }
}

function boot(saved) {
  if (saved && ROADS[saved.place]) place = saved.place;
  world.setPlace(place); fresh(); for (let i = 0; i < 12; i++) world.update(0, 4, 5, 1);
  drawSound(); namePeek(); resize();
  /* draw one of everything once, so nothing stutters when it first appears */
  const fields = Object.keys(FIELD).map(k => new Field(k, 8, 0, 2, 2)), all = [...Object.values(OBST).filter(d => d.make).map(d => d.make(0)), OBST.cow.make(1), OBST.bus.make(1), OBST.walker.make(1), dogRun(), mangoMesh(), mesh('bearing', bearingBuild, MAT.metal)];
  for (const d of Object.values(OBST)) if (d.pieces) Loose.warm(d.pieces()); Loose.warm(LOST()); Loose.spill(OBST.bricks.pieces(), new THREE.Matrix4().setPosition(0, 0, -9), { x: 0, y: 0, z: -9, s: 9, fx: 0, fz: -1, rx: 1, rz: 0, v: 1 });
  spray.emit(0, 0, 0, -6, 1, 0, 0, -1, 1); all.forEach((m, i) => { m.position.set(i % 6 - 3, 0, -4 - i); scene.add(m); }); fields.forEach(f => scene.add(f.mesh));
  tick(.001); draw(); all.forEach(m => scene.remove(m)); fields.forEach(f => { scene.remove(f.mesh); f.dispose(); });
  if (saved && saved.s > 1) { camMix = 1; play(saved); pause(); } else toTitle();
  $('wait').remove(); requestAnimationFrame(frame);
  const ahead = () => { if (mode !== 'title') setTimeout(ahead, 1500); else if (world.prepare()) setTimeout(ahead, 90); }; setTimeout(ahead, 900); // get the other place ready
}
const hot = window.claude && window.claude.hot; // keep a run alive if the page is updated while someone plays
if (hot && hot.snapshot) hot.snapshot(() => mode === 'play' || mode === 'paused' ? { place, s: P.s, breath: P.breath, lives: P.lives, mango: P.mango, close: P.close } : {});
document.fonts.load('700 44px "Baloo Da 2"', '২মি').catch(() => {}).then(() => { if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data); });
