'use strict';
/* obstacles.js: everything on the road that can break, spill, splash or drive.
   A breakable obstacle is a list of pieces: k = kind, b = its shape, p/r = where it sits,
   pts or ball = contact shape, m = weight in kg, e = bounce, mu = grip, air = drag.
   Obstacle fields: stop = metres it takes to halt the gari, solid = does not give way,
   kind 'crash' costs a bearing, 'light' only costs speed and breath. */

MAT.both = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

const whole = (key, list) => mesh(key, () => { const b = new Build(); for (const p of list()) b.use(p.b(), p.p, p.r || [0, 0, 0]); return b; }, MAT.both);
const breakable = (key, list, o) => { OBST[key] = { kind: 'crash', ...o, pieces: list, make: o.make || (() => whole(key, list)) }; };
const one = (geo, color) => () => new Build().add(geo, color);

/* bricks */
const BRICK = boxPts(.125, .055, .15), BRICKS = ['#b8472c', '#a63c25', '#c9583a', '#9c3a27'];
const brick = (c, p, a) => ({ k: 'brick' + c, b: one(box(.25, .11, .3), BRICKS[c]), pts: BRICK, pr: .057, m: 2.6, e: .12, mu: .75, p, r: [0, a, 0] });
breakable('bricks', () => {
  const r = rng(3), L = [];
  for (let y = 0; y < 5; y++) for (let i = 0; i < 5 - y; i++) for (let k = 0; k < 3; k++) L.push(brick((i + y * 2 + k) % 4, [(i - (4 - y) / 2) * .265 + (r() - .5) * .03, .058 + y * .118, (k - 1) * .315], (r() - .5) * .16));
  L.push(brick(0, [.74, .058, .5], .8), brick(2, [-.72, .058, -.45], -.5)); return L;
}, { w: .68, l: .5, h: .75, stop: 1.15, sound: 'brick', say: 'Straight into the bricks!' });

/* clay pots, full of water */
const POT = [[0, 0], [.13, .01], [.25, .13], [.27, .25], [.2, .38], [.1, .44], [.1, .49], [.16, .53], [.13, .53], [.07, .46]], POTS = [[-.3, .05, 1, '#b4552f'], [.29, .1, .95, '#9f4525'], [0, -.24, 1.12, '#c5683c']];
breakable('pots', () => {
  const L = [];
  POTS.forEach(([x, z, k, c], j) => [[POT.slice(1, 3), 6], [POT.slice(2, 5), 7], [POT.slice(4, 8), 5]].forEach(([band, n], q) => {
    const D = TAU / n, rm = band.reduce((a, p) => a + p[0], 0) / band.length * k, ym = (band[0][1] + band[band.length - 1][1]) / 2 * k, hh = Math.abs(band[band.length - 1][1] - band[0][1]) / 2 * k;
    for (let i = 0; i < n; i++) L.push({ k: 'shard' + j + q, mat: MAT.both, b: () => new Build().add(new THREE.LatheGeometry(band.map(p => new THREE.Vector2(...p)), 3, -D / 2, D), [c, '#d98654'], [0, -ym, -rm], [0, 0, 0], k), pts: boxPts(rm * Math.sin(D / 2), hh, .016), pr: .035, m: .22, e: .28, mu: .5, p: [x + Math.sin(i * D) * rm, ym, z + Math.cos(i * D) * rm], r: [0, i * D, 0] });
  }));
  return L;
}, { w: .6, l: .42, h: .7, kind: 'light', keep: .62, cost: 9, sound: 'pot', wetHit: true, power: .8, say: 'There go the water pots!', make: () => mesh('pots', () => { const b = new Build(), g = new THREE.LatheGeometry(POT.map(p => new THREE.Vector2(...p)), 20); for (const [x, z, k, c] of POTS) b.add(g, [c, '#d98654'], [x, 0, z], [0, 0, 0], k).add(cyl(.262, .262, .018, 20), '#f4e0c2', [x, .27 * k, z], [0, 0, 0], k).add(cyl(.17 * k, .17 * k, .01, 16), '#6fa3ad', [x, .4 * k, z]); return b; }) });

/* banana trunk */
breakable('log', () => {
  const L = [{ k: 'trunk', b: () => { const b = new Build(); for (let i = 0; i < 9; i++) b.rod([-1.4 + i * .05, .02, .05], [1.1 + (i % 3) * .15, 0, -.05], .222 - i * .004, .19 - (i % 4) * .004, ['#b9bd7c', '#98a45a', '#c9c78e'][i % 3], 5 + i % 4); return b.rod([-1.45, 0, .05], [1.45, -.01, -.05], .215, .185, '#a9b06a', 14).add(cyl(.18, .18, .03, 14), '#ece7c0', [1.45, -.01, -.05], [0, 0, Math.PI / 2]).add(cyl(.21, .21, .03, 14), '#ece7c0', [-1.45, 0, .05], [0, 0, Math.PI / 2]); }, pts: rodPts('x', 1.45, .215, .19, 12), pr: .2, long: [-1.25, -.65, 0, .65, 1.25], m: 38, e: .08, mu: .7, p: [0, .216, 0] }];
  for (let i = 0; i < 4; i++) L.push({ k: 'bananaleaf', mat: MAT.both, b: () => new Build().add(blade(.9, .16, .3, .5), ['#5f8f33', '#a3b84a'], [-.42, -.04, 0]), pts: boxPts(.4, .02, .13), pr: .04, m: .15, air: 1.8, mu: .5, p: [1.62 + (i % 2) * .1, .24, -.05 + (i - 1.5) * .12], r: [0, i * .8 - 1.2, 0] });
  return L;
}, { w: 1.4, l: .26, h: .42, stop: .7, power: .3, sound: 'wood', wide: true, say: 'That was a banana trunk!' });

/* bamboo barrier */
breakable('barricade', () => {
  const L = [], leg = (x, s, c) => ({ k: 'bleg' + c, b: one(cyl(.035, .04, 1.14, 8), ['#a8903f', '#97803a'][c]), pts: rodPts('y', .57, .04, .035, 6), pr: .05, m: 1.4, e: .3, mu: .45, p: [x, .54, s * .075], r: [s * -.405, 0, 0] });
  for (const x of [-1.1, 1.1]) L.push(leg(x, 1, 0), leg(x, -1, 1));
  for (let k = 0; k < 2; k++) L.push({ k: 'brail', b: () => { const b = new Build(); for (let i = 0; i < 6; i++) b.rod([-1.4 + i * .467, 0, 0], [-.935 + i * .467, 0, 0], .05, .05, i % 2 ? '#c8202c' : '#f4efdf', 10); return b; }, pts: rodPts('x', 1.4, .05, .05, 6), pr: .055, long: [-1.1, -.55, 0, .55, 1.1], m: 3, e: .3, mu: .45, p: [0, .47 + k * .42, 0] });
  L.push({ k: 'bflag', mat: MAT.both, b: () => new Build().add(box(.36, .26, .012), '#c8202c', [0, .04, 0]).rod([-.18, -.24, 0], [-.18, .22, 0], .013, .013, '#97803a'), pts: boxPts(.18, .2, .01), pr: .06, m: .2, air: 1.4, p: [0, 1.1, 0], r: [0, 0, .1] });
  return L;
}, { w: 1.35, l: .3, h: .95, stop: 1.5, power: .75, sound: 'wood', wide: true, say: 'The bamboo barrier flew apart!' });

/* baskets of vegetables */
const VEG = [['tomato', '#d8321f'], ['orange', '#f0901e'], ['lime', '#8dbb3a'], ['potato', '#bb9160']];
const veg = (t, x, y, z, r = .058) => ({ k: 'veg' + VEG[t][0], b: () => new Build().add(sph(r, 10, 8), VEG[t][1]).add(sph(.014, 5, 4), '#4d7a2a', [0, r, 0]), ball: r, m: .16, e: .38, mu: .4, p: [x, y, z] });
const jhuri = (x, z) => ({ k: 'jhuri', mat: MAT.both, b: () => new Build().add(new THREE.CylinderGeometry(.31, .22, .26, 16, 1, true), ['#9b7434', '#cfa659']).add(cyl(.215, .215, .02, 14), '#9b7434', [0, -.12, 0]).add(tor(.31, .02, 5, 18), '#b98d43', [0, .13, 0], [Math.PI / 2, 0, 0]), pts: rodPts('y', .13, .22, .31, 8), pr: .14, m: 1.1, e: .25, p: [x, .135, z] });
breakable('baskets', () => {
  const L = [];
  [[-.36, .06, 0, 2], [.36, -.08, 1, 3]].forEach(([x, z, a, b]) => {
    L.push(jhuri(x, z)); for (let i = 0; i < 17; i++) { const ring = i < 9 ? .2 : i < 15 ? .11 : 0, n = i < 9 ? 9 : 6, y = i < 9 ? .27 : i < 15 ? .345 : .42 + (i - 15) * .07; L.push(veg(i % 5 === 4 ? b : a, x + Math.cos(i / n * TAU) * ring, y, z + Math.sin(i / n * TAU) * ring)); }
  });
  return L;
}, { w: .66, l: .32, h: .6, kind: 'light', keep: .6, cost: 9, power: .8, sound: 'soft', say: 'Vegetables everywhere!' });

/* ---------- city building-site and shop things ---------- */
breakable('cones', () => [[-.52, .1], [0, -.12], [.52, .1]].map(([x, z]) => ({ k: 'cone', b: () => new Build().add(box(.34, .035, .34), '#d9480f', [0, -.25, 0]).add(cyl(.03, .135, .5, 14), ['#e8500f', '#ff7a2a']).add(cyl(.078, .1, .1, 14), '#fff', [0, .02, 0]).add(cyl(.045, .062, .07, 14), '#fff', [0, .16, 0]), pts: [...boxPts(.17, .012, .17).map(p => [p[0], p[1] - .25, p[2]]), [0, .26, 0], [.05, .2, 0], [-.05, .2, 0]], pr: .13, m: 1.3, e: .45, mu: .55, p: [x, .264, z] })), { w: .72, l: .28, h: .5, kind: 'light', keep: .74, cost: 6, power: .95, sound: 'soft', say: 'Cones flying!' });
breakable('cartons', () => {
  const L = [], c = ['#b98a55', '#c99b66', '#a97b49'], add = (i, x, y, z, a) => L.push({ k: 'carton' + i, b: () => new Build().add(box(.38, .34, .38), c[i]).add(box(.386, .345, .06), '#e6d3ae').add(quad(.16, .1), '#8a2f22', [.08, -.06, .192]), pts: boxPts(.19, .17, .19), pr: .165, m: 1.5, e: .22, mu: .6, air: .15, p: [x, y, z], r: [0, a, 0] });
  add(0, -.42, .172, .05, .1); add(1, 0, .172, -.05, -.08); add(2, .43, .172, .04, .2); add(1, -.2, .515, 0, .25); add(0, .22, .515, .02, -.12); add(2, .02, .86, 0, .4); return L;
}, { w: .62, l: .26, h: 1, kind: 'light', keep: .66, cost: 7, power: .9, sound: 'soft', say: 'Boxes everywhere!' });
breakable('drums', () => [[-.42, .1, 0], [.2, .14, 1], [-.08, -.4, 0]].map(([x, z, c]) => ({ k: 'drum' + c, b: () => { const b = new Build().add(cyl(.26, .26, .8, 20), c ? ['#1d5fa8', '#3b86d6'] : ['#1f6fb8', '#4a9be0']); for (const y of [-.38, -.13, .13, .38]) b.add(tor(.262, .014, 5, 20), '#2a6fb5', [0, y, 0], [Math.PI / 2, 0, 0]); return b.add(cyl(.04, .04, .03, 8), '#eee', [.13, .41, 0]); }, pts: rodPts('y', .4, .26, .26, 12), pr: .25, m: 8, e: .35, mu: .45, p: [x, .404, z] })), { w: .62, l: .5, h: .8, stop: 1.3, power: .7, sound: 'drum', say: 'Into the water drums!' });
breakable('barrier', () => {
  const L = [{ k: 'cboard', b: () => { const b = new Build().add(box(2.7, .34, .05), '#f6f3ea'); for (let i = 0; i < 8; i++) b.add(box(.16, .345, .054), '#d3222f', [-1.18 + i * .337, 0, 0], [0, 0, 0]); return b; }, pts: boxPts(1.35, .17, .025), pr: .12, long: [-1.1, -.55, 0, .55, 1.1], m: 7, e: .25, mu: .5, p: [0, .84, 0] }, { k: 'cboard2', b: () => new Build().add(box(2.7, .2, .05), '#ffd21f').add(box(1.2, .07, .054), '#2a1410'), pts: boxPts(1.35, .1, .025), pr: .09, long: [-1.1, -.55, 0, .55, 1.1], m: 5, e: .25, mu: .5, p: [0, .46, 0] }];
  for (const x of [-1.1, 1.1]) for (const s of [-1, 1]) L.push({ k: 'cleg', b: one(box(.06, 1.08, .05), '#8d9093'), pts: boxPts(.03, .54, .025), pr: .05, m: 1.8, e: .3, mu: .5, p: [x, .52, s * .17], r: [s * -.3, 0, 0] });
  for (const x of [-1.15, 1.15]) L.push({ k: 'clamp', b: () => new Build().add(sph(.075, 10, 8), '#ff9a1c'), ball: .075, m: .3, e: .5, p: [x, 1.09, 0] });
  return L;
}, { w: 1.35, l: .28, h: .95, stop: 1.4, power: .75, sound: 'wood', wide: true, say: 'Road works ahead!' });
breakable('pipe', () => [{ k: 'cpipe', b: () => { const b = new Build().add(cyl(.25, .25, 2.8, 20), '#a9a49a', [0, 0, 0], [0, 0, Math.PI / 2]); for (const x of [-1, 1]) b.add(cyl(.19, .19, .02, 16), '#3a3733', [x * 1.4, 0, 0], [0, 0, Math.PI / 2]).add(cyl(.285, .285, .2, 20), '#b8b3a8', [x * 1.28, 0, 0], [0, 0, Math.PI / 2]); return b; }, pts: rodPts('x', 1.4, .275, .275, 14), pr: .24, long: [-1.2, -.6, 0, .6, 1.2], m: 150, e: .05, mu: .8, p: [0, .28, 0] }], { w: 1.4, l: .3, h: .5, stop: .4, power: .1, sound: 'thud', wide: true, say: 'That water pipe is heavy!' });

breakable('manhole', () => [
  { k: 'mstick', b: () => new Build().rod([0, -.6, 0], [0, .6, 0], .024, .02, '#a8903f', 6).add(box(.3, .2, .012), '#d3222f', [.16, .46, 0]), pts: rodPts('y', .6, .024, .02, 5), pr: .05, m: .8, e: .3, p: [.1, .6, .15], r: [.06, .4, .1] },
  { k: 'mcover', b: () => new Build().add(cyl(.46, .46, .06, 22), '#55534f').add(cyl(.36, .36, .065, 22), '#66635e'), pts: rodPts('y', .03, .46, .46, 10), pr: .05, m: 22, e: .1, mu: .8, p: [.95, .045, .3] }
], { w: .56, l: .42, h: .3, stop: .5, power: .35, sound: 'thud', say: 'Open manhole!', make: () => { const g = new THREE.Group(); g.add(mesh('mhole', () => new Build().add(new THREE.CircleGeometry(.66, 24), '#8d8880', [0, .012, 0], [-Math.PI / 2, 0, 0]).add(new THREE.CircleGeometry(.5, 24), '#0d0c0b', [0, .02, 0], [-Math.PI / 2, 0, 0]), MAT.flat, false)); g.userData.loose = whole('manhole', OBST.manhole.pieces); g.add(g.userData.loose); return g; } });

/* ---------- small light bits that fly out of things ---------- */
const STRAW = () => { const r = rng(7), L = []; for (let i = 0; i < 70; i++) L.push({ k: 'straw' + i % 2, b: one(box(.012, .012, .32), ['#d9b04e', '#f0d68a'][i % 2]), pts: [[0, 0, -.16], [0, 0, .16]], pr: .01, m: .02, air: 2.6, mu: .8, p: [(r() - .5) * 1.1, 1 + r() * .75, .1 + r() * 1.1], r: [r() * 3, r() * 3, 0] }); return L; };
const FEATHERS = () => { const r = rng(5), L = []; for (let i = 0; i < 26; i++) L.push({ k: 'feather', mat: MAT.both, b: one(new THREE.PlaneGeometry(.035, .1), '#fffdf4'), pts: [[0, -.05, 0], [0, .05, 0]], pr: .01, m: .01, air: 5, p: [(r() - .5) * .5, .2 + r() * .4, (r() - .5) * 1.6], r: [r() * 3, r() * 3, r() * 3] }); return L; };
const SHOPPING = () => [{ k: 'bag', b: () => new Build().add(box(.26, .3, .16), ['#2f7f63', '#4fa583']).add(tor(.07, .01, 5, 12), '#2f7f63', [0, .17, 0]), pts: boxPts(.13, .15, .08), pr: .1, m: .6, air: .4, p: [.3, .62, -.15] }, ...Array.from({ length: 7 }, (_, i) => veg(1, .3 + Math.cos(i) * .06, .7 + (i % 3) * .07, -.15 + Math.sin(i) * .06))];
const CARRIER = () => [{ ...jhuri(0, .56), p: [0, .93, .56] }, ...Array.from({ length: 12 }, (_, i) => veg(i % 3 ? 0 : 2, Math.cos(i / 6 * TAU) * (i < 7 ? .17 : .07), i < 7 ? 1.06 : 1.13, .56 + Math.sin(i / 6 * TAU) * (i < 7 ? .17 : .07)))];

Object.assign(OBST.cow, { solid: 1 }); Object.assign(OBST.van, { solid: 1, pieces: STRAW, fixed: true, power: .5, stop: .3 }); Object.assign(OBST.cycle, { solid: 1, pieces: CARRIER, power: .35, stop: .4 });
Object.assign(OBST.dog, { flee: 5.2, stop: .8 }); Object.assign(OBST.goat, { flee: 4, stop: .8 }); Object.assign(OBST.ducks, { flee: 3, stop: 1, pieces: FEATHERS, fixed: true, power: .5 });
{ // the cyclist's basket is a loose part, so it can fall off
  const make = OBST.cycle.make; OBST.cycle.make = () => { const g = make(); g.userData.loose = whole('carrier', CARRIER); g.add(g.userData.loose); return g; };
}
const dogRun = () => quadruped('dogrun', () => {
  const c = '#c98b4a', b = new Build().add(cap(.13, .34), c, [0, .46, .02], [Math.PI / 2, 0, 0]).rod([0, .5, -.24], [0, .66, -.36], .08, .07, c, 8).add(sph(.11, 12, 10), c, [0, .7, -.42]).add(cap(.045, .07), '#ddb078', [0, .67, -.54], [Math.PI / 2, 0, 0]).add(sph(.024, 6, 6), '#1b1411', [0, .69, -.61]);
  for (const x of [-1, 1]) b.add(cone(.045, .11, 6), '#8f5c2d', [x * .07, .82, -.4]).add(sph(.014, 6, 6), '#1b1411', [x * .05, .73, -.51]);
  return b.rod([0, .52, .28], [0, .74, .42], .035, .015, c);
}, () => new Build().rod([0, 0, 0], [0, -.38, 0], .04, .025, '#b97c3f', 6), [[-.08, .4, -.18], [.08, .4, -.18], [-.08, .4, .22], [.08, .4, .22]]);

/* ---------- soft ground ---------- */
const soft = (key, w, l, o) => { OBST[key] = { kind: 'field', w, l, h: .2, ...o }; };
soft('puddle', .95, .85, { drag: .72, cost: 4, wet: true, say: 'Splash!' });
soft('flood', 3.9, 4.6, { drag: .6, cost: 5, wet: true, say: 'Road under water!' });
soft('grain', 1.25, 1.55, { drag: .55, cost: 4, dust: '#efc75e', say: 'Paddy drying on the road slows you down' });
soft('sand', 1.05, 1, { drag: .3, cost: 8, dust: '#dcbc80', say: 'Deep in the building sand!' });

/* ---------- speed breaker ---------- */
OBST.bump = { w: 5, l: .36, h: .1, kind: 'bump', make: () => mesh('bump', () => { const b = new Build(); for (let i = 0; i < 16; i++) b.add(new THREE.CylinderGeometry(.42, .42, .614, 10, 1, false, 0, Math.PI), i % 2 ? '#f4c81e' : '#f3f0e6', [-4.6 + i * .613, -.01, 0], [0, 0, Math.PI / 2], [.3, 1, 1]); return b; }, MAT.both, false) };

/* ---------- Dhaka traffic ---------- */
function rickshawBody(b, seat = '#c8104e') {
  const f = '#1c7a6e', c = '#d0d4d6';
  b.rod([0, .6, -.1], [0, .58, -.85], .028, .028, f, 8).rod([0, .58, -.85], [0, 1, -1.18], .028, .028, f, 8).rod([0, .36, -1.32], [0, 1.16, -1.14], .026, .026, c, 8).rod([-.28, 1.17, -1.08], [.28, 1.17, -1.08], .018, .018, c, 8).rod([0, .58, -.62], [0, 1, -.58], .024, .024, f).add(box(.2, .07, .28), '#1d1c1c', [0, 1.02, -.56]).rod([-.6, .36, .55], [.6, .36, .55], .03, .03, '#55585a');
  b.add(box(.98, .06, 1), '#7b5230', [0, .5, .42]).add(box(1.02, .34, .5), seat, [0, .72, .72]).add(box(.94, .12, .52), '#ffd21f', [0, .94, .7]).add(box(1, .5, .08), seat, [0, 1.18, .96], [.12, 0, 0]);
  for (const x of [-1, 1]) b.add(box(.05, .4, .62), '#ffd21f', [x * .5, .98, .68]).add(box(.055, .26, .44), '#12856f', [x * .503, .99, .68]).add(cyl(.09, .09, .06, 12), '#e8467e', [x * .505, .99, .68], [0, 0, Math.PI / 2]).add(new THREE.CylinderGeometry(.44, .44, .07, 16, 1, true, 0, Math.PI), '#d8372a', [x * .62, .37, .55], [0, 0, Math.PI / 2]);
  b.add(new THREE.CylinderGeometry(.62, .62, 1.04, 18, 1, true, .02, 2.15), ['#b80f45', '#ee3f79'], [0, 1.2, .5], [0, 0, Math.PI / 2]); // folding hood
  for (let i = 0; i < 4; i++) { const a = .05 + i * .7; for (const x of [-1, 1]) b.rod([x * .53, 1.2, .5], [x * .53, 1.2 + Math.sin(a) * .63, .5 + Math.cos(a) * .63], .012, .012, '#ffd21f', 5); b.rod([-.53, 1.2 + Math.sin(a) * .63, .5 + Math.cos(a) * .63], [.53, 1.2 + Math.sin(a) * .63, .5 + Math.cos(a) * .63], .016, .016, i % 2 ? '#ffd21f' : '#2f8fd0', 5); }
  b.add(box(1, .44, .03), '#ffd21f', [0, .66, 1.02]).add(box(.9, .34, .035), '#12856f', [0, .66, 1.025]); // painted back plate
  for (const [x, y, k, q] of [[0, .66, .11, '#ffd21f'], [0, .66, .06, '#e8467e'], [-.28, .66, .08, '#e8467e'], [.28, .66, .08, '#e8467e'], [-.28, .66, .035, '#ffd21f'], [.28, .66, .035, '#ffd21f']]) b.add(cyl(k, k, .03 + (.12 - k) * .2, 12), q, [x, y, 1.035], [Math.PI / 2, 0, 0]);
  return b;
}
const RW = [[0, .36, -1.32], [-.6, .36, .55], [.6, .36, .55]];
OBST.rickshaw = { w: .66, l: 1.25, h: 1.9, kind: 'crash', vehicle: 'bell', solid: 1, pieces: SHOPPING, power: .4, stop: .3, say: 'Rickshaw! Look out!', make: () => {
  const g = new THREE.Group();
  g.add(mesh('rickshaw', () => { const b = rickshawBody(new Build()); rider(b, 0, 1.02, -.52); // passenger
    b.add(cap(.16, .28), '#5a3f8f', [0, 1.28, .62]).add(sph(.14, 14, 10), '#a56e47', [0, 1.66, .56]).add(new THREE.SphereGeometry(.15, 14, 8, 0, TAU, 0, 1.6), '#17110f', [0, 1.68, .58], [.35, 0, 0]).rod([-.09, 1.03, .5], [-.1, 1, .14], .08, .07, '#2c2a4a').rod([.09, 1.03, .5], [.1, 1, .14], .08, .07, '#2c2a4a').rod([-.1, 1, .14], [-.1, .58, .1], .06, .045, '#2c2a4a').rod([.1, 1, .14], [.1, .58, .1], .06, .045, '#2c2a4a'); return b; }, MAT.both));
  g.userData.loose = whole('shopping', SHOPPING); g.add(g.userData.loose); wheelsAt(g, .36, RW); return g;
} };
const smallWheel = r => new Build().add(cyl(r, r, .13, 16), '#1d1c1c', [0, 0, 0], [0, 0, Math.PI / 2]).add(cyl(r * .5, r * .5, .14, 12), '#b6bbbe', [0, 0, 0], [0, 0, Math.PI / 2]).add(box(.15, r * .8, .05), '#8d9093');
function rollers(g, r, spots) { g.userData.wheels = spots.map(p => { const w = mesh('roll' + r, () => smallWheel(r)); w.position.set(...p); g.add(w); return w; }); g.userData.r = r; }
function cngBody(b, driver) {
  const G = '#137a43', D = '#0c5a30', L = '#1f9a58';
  b.add(box(1.22, .58, 1.55), [D, G], [0, .62, .35]).add(cyl(.34, .5, .66, 16), [D, L], [0, .68, -.82], [0, 0, 0], [1.12, 1, .82]).add(box(1.02, .12, .5), D, [0, .36, -.62]);
  b.add(sph(1, 20, 10), [G, L], [0, 1.6, .16], [0, 0, 0], [.66, .17, 1.08]).add(box(1.24, .07, 1.86), G, [0, 1.58, .16]);
  b.add(box(.98, .52, .03), ['#2c4348', '#7fa3aa'], [0, 1.27, -.72], [-.24, 0, 0]).add(box(1.04, .05, .05), G, [0, 1.02, -.8]).add(box(1.1, .42, .04), ['#26383c', '#5b7a80'], [0, 1.24, 1.13]).add(box(1.22, .3, .05), G, [0, 1.02, 1.12]);
  for (const x of [-1, 1]) {
    b.rod([x * .52, 1, -.8], [x * .56, 1.58, -.62], .035, .035, G).rod([x * .6, .9, 1.1], [x * .6, 1.58, 1.08], .04, .04, G).rod([x * .6, .9, -.12], [x * .6, 1.58, -.12], .03, .03, G);
    for (let i = 0; i < 7; i++) b.rod([x * .61, .9, .02 + i * .155], [x * .61, 1.56, .02 + i * .155], .011, .011, '#c4c9cc', 4);
    b.rod([x * .61, 1.22, -.1], [x * .61, 1.22, 1.08], .013, .013, '#c4c9cc', 4).add(box(.02, .1, 1.5), '#ffd21f', [x * .615, .74, .36]).add(sph(.05, 8, 6), '#ff9a1c', [x * .4, .82, -1.12]).add(box(.1, .12, .04), '#c8202c', [x * .52, .72, 1.14]);
    b.rod([x * .5, 1.25, -.8], [x * .68, 1.28, -.86], .012, .012, '#333', 4).add(box(.1, .13, .02), '#9fb3b8', [x * .7, 1.28, -.86]);
  }
  b.add(cyl(.1, .1, .06, 14), '#fff6d8', [0, .82, -1.23], [Math.PI / 2, 0, 0]).add(tor(.105, .018, 6, 16), '#c4c9cc', [0, .82, -1.25]).add(box(.5, .15, .02), '#f3f0e6', [0, .5, -1.14]).add(box(.5, .15, .02), '#f3f0e6', [0, .52, 1.145]);
  if (driver) { b.add(cap(.17, .28), '#5e7fa8', [0, 1, -.22]).add(sph(.14, 14, 10), '#97633f', [0, 1.38, -.26]).add(new THREE.SphereGeometry(.15, 14, 8, 0, TAU, 0, 1.6), '#17110f', [0, 1.4, -.25], [.35, 0, 0]); for (const x of [-1, 1]) b.rod([x * .17, 1.12, -.25], [x * .24, .98, -.6], .045, .04, '#97633f'); }
  return b;
}
const CW = [[0, .22, -.92], [-.55, .22, .78], [.55, .22, .78]];
OBST.cng = { w: .7, l: 1.2, h: 1.8, kind: 'crash', vehicle: 'horn', solid: 1, say: 'CNG! Too close!', make: () => { const g = new THREE.Group(); g.add(mesh('cng', () => cngBody(new Build(), true), MAT.both)); rollers(g, .22, CW); return g; } };
OBST.bus = { w: 1.12, l: 3.3, h: 2.8, kind: 'crash', vehicle: 'bus', solid: 1, say: 'Never argue with a Dhaka bus!', make: v => {
  const g = new THREE.Group();
  g.add(mesh('bus' + (v ? 1 : 0), () => {
    const A = v ? '#1f6fae' : '#c2352b', B = '#f1ead6', b = new Build(), glass = ['#223238', '#5f7f88'];
    b.add(box(2.1, 1.15, 6.4), [A, A], [0, 1, 0]).add(box(2.1, .95, 6.4), B, [0, 2.03, 0]).add(box(2.14, .1, 6.44), A, [0, 1.55, 0]).add(box(2, .14, 6.2), '#ddd5bf', [0, 2.57, 0]).add(box(2.16, .16, .12), '#55585a', [0, .5, -3.22]).add(box(2.16, .16, .12), '#55585a', [0, .5, 3.22]);
    for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) b.add(quad(.8, .62), glass, [s * 1.056, 2.05, -2.35 + i * .95], [0, s * Math.PI / 2, 0]); for (const [z, y, w, h] of [[-1.2, .9, 1.3, .07], [.6, 1.15, .9, .05], [2, .8, .7, .1]]) b.add(quad(w, h), '#8d8478', [s * 1.056, y, z], [0, s * Math.PI / 2, s * .1]); }
    b.add(quad(1.8, .85), glass, [0, 2, -3.206], [0, Math.PI, 0]).add(quad(1.5, .24), '#ffd21f', [0, 2.5, -3.21], [0, Math.PI, 0]).add(quad(1.1, .1), '#2a1410', [0, 2.5, -3.215], [0, Math.PI, 0]).add(quad(1.6, .6), glass, [0, 2.05, 3.206]).add(quad(.9, .3), '#f3f0e6', [0, 1.25, -3.206], [0, Math.PI, 0]);
    for (const x of [-1, 1]) b.add(cyl(.13, .13, .06, 14), '#fff6d8', [x * .78, .95, -3.22], [Math.PI / 2, 0, 0]).add(box(.2, .3, .04), '#c8202c', [x * .88, .95, 3.21]).rod([x * 1.02, 1.9, -3.1], [x * 1.3, 2, -3.4], .02, .02, '#333').add(box(.16, .3, .04), '#333', [x * 1.32, 1.9, -3.42]).add(box(.03, .1, 1.1), '#2a2623', [x * 1.05, .55, -2.05]).add(box(.03, .1, 1.1), '#2a2623', [x * 1.05, .55, 1.95]);
    return b;
  }, MAT.both));
  rollers(g, .43, [[-.98, .43, -2.05], [.98, .43, -2.05], [-.98, .43, 1.95], [.98, .43, 1.95]]); return g;
} };
/* people crossing: they jump back, drop the shopping and shout */
OBST.walker = { w: .42, l: .26, h: 1.6, kind: 'crash', flee: 2.6, person: 1, pieces: SHOPPING, power: .4, stop: .7, say: 'Careful, people are crossing!', make: v => {
  const skin = '#a56e47', shirt = v ? '#d6457a' : '#e9eef2', legs = v ? '#f3d9a4' : '#3b4658', g = quadruped('walker' + (v ? 1 : 0), () => {
    const b = new Build().add(cap(.16, .34), shirt, [0, 1.18, 0]).add(cyl(.05, .06, .1, 8), skin, [0, 1.46, 0]).add(sph(.14, 14, 10), skin, [0, 1.62, 0]);
    if (v) b.add(cyl(.17, .26, .55, 14), shirt, [0, .86, 0]).add(new THREE.SphereGeometry(.165, 14, 10, 0, TAU, 0, 1.9), '#f3d9a4', [0, 1.63, .03], [.35, 0, 0]).add(box(.34, .5, .03), '#f3d9a4', [0, 1.22, .17]);
    else b.add(new THREE.SphereGeometry(.15, 14, 8, 0, TAU, 0, 1.6), '#17110f', [0, 1.64, .01], [.35, 0, 0]).add(box(.3, .05, .24), '#2a2320', [0, .87, 0]);
    for (const x of [-1, 1]) b.rod([x * .18, 1.36, 0], [x * .27, 1.06, -.03], .05, .042, shirt).rod([x * .27, 1.06, -.03], [x * .29, .82, -.14], .04, .034, skin).add(sph(.017, 6, 6), '#111', [x * .05, 1.64, -.132]);
    return b;
  }, () => new Build().rod([0, 0, 0], [0, -.76, 0], .085, .06, legs, 8).add(sph(.07, 8, 6), '#2a2320', [0, -.78, -.05], [0, 0, 0], [.8, .55, 1.6]), [[-.09, .84, 0], [.09, .84, 0]]);
  g.userData.loose = whole('shopping', SHOPPING); g.add(g.userData.loose); return g;
} };
