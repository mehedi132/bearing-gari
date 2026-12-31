'use strict';
/* models.js: every object in the game is built here from simple shapes.
   Convention: models stand on y = 0 and face -z (the direction of travel). */

const TAU = Math.PI * 2;
const rad = d => d * Math.PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const C = hex => new THREE.Color(hex).convertSRGBToLinear();

function rng(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* ---------- materials ---------- */
const uT = { value: 0 };
const MAT = {
  solid: new THREE.MeshLambertMaterial({ vertexColors: true }),
  metal: new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x9aa4aa, shininess: 60 }),
  leaf: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  wet: new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xbfd6e0, shininess: 90, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
  flat: new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })
};
// Plants sway in the wind, taller parts more than low ones.
MAT.leaf.onBeforeCompile = sh => {
  sh.uniforms.uT = uT;
  sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
    float ph = instanceMatrix[3].x * .35 + instanceMatrix[3].z * .22;
    float am = .0022 * position.y * position.y + .05 * clamp(position.y, 0., 1.2);
    transformed.x += sin(uT * 1.7 + ph + position.y * .4) * am;
    transformed.z += cos(uT * 1.3 + ph) * am * .6;
  #endif`);
};

/* ---------- shape helpers ---------- */
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, n = 10) => new THREE.CylinderGeometry(rt, rb, h, n);
const sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
const cone = (r, h, n = 10) => new THREE.ConeGeometry(r, h, n);
const tor = (r, t, a = 8, b = 20, arc = TAU) => new THREE.TorusGeometry(r, t, a, b, arc);
const quad = (w, h) => new THREE.PlaneGeometry(w, h);
const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 5, 12);

function rawGeo(pos) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// Collects coloured parts and bakes them into one geometry, so a whole cow is one draw call.
class Build {
  constructor() { this.parts = []; }
  add(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scl = 1) {
    const s = Array.isArray(scl) ? scl : [scl, scl, scl];
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s));
    this.parts.push({ geo, color, m });
    return this;
  }
  rod(a, b, r1, r2, color, n = 7) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1));
    this.parts.push({ geo: cyl(r2, r1, len, n), color, m });
    return this;
  }
  use(other, pos = [0, 0, 0], rot = [0, 0, 0], scl = 1) {
    const w = new Build().add(null, null, pos, rot, scl).parts[0].m;
    for (const p of other.parts) this.parts.push({ geo: p.geo, color: p.color, m: w.clone().multiply(p.m) });
    return this;
  }
  geo() {
    const P = [], N = [], K = [];
    for (const { geo, color, m } of this.parts) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      const local = g.attributes.position.array.slice();
      let lo = 0, hi = 1, c1, c2;
      if (Array.isArray(color)) {
        g.computeBoundingBox(); lo = g.boundingBox.min.y; hi = g.boundingBox.max.y;
        c1 = C(color[0]); c2 = C(color[1]);
      } else if (typeof color !== 'function') c1 = C(color);
      g.applyMatrix4(m);
      const p = g.attributes.position.array, n = g.attributes.normal.array, k = new THREE.Color();
      for (let i = 0; i < p.length; i += 3) {
        P.push(p[i], p[i + 1], p[i + 2]); N.push(n[i], n[i + 1], n[i + 2]);
        if (c2) k.copy(c1).lerp(c2, (local[i + 1] - lo) / (hi - lo || 1));
        else if (c1) k.copy(c1);
        else k.copy(color(local[i], local[i + 1], local[i + 2]));
        K.push(k.r, k.g, k.b);
      }
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
    return out;
  }
}

const memo = {};
const once = (key, f) => memo[key] || (memo[key] = f());
function mesh(key, build, mat = MAT.solid, shadow = true) {
  const m = new THREE.Mesh(once(key, () => build().geo()), mat);
  m.castShadow = shadow; m.receiveShadow = shadow;
  return m;
}

/* ---------- leaves ---------- */
// Feathered palm frond growing along +x.
function frond(len, n, leaf, rise, droop) {
  const v = [], at = t => [len * t * (1 - .12 * t), rise * t - droop * t * t, 0];
  for (let i = 0; i < n; i++) {
    const t = .1 + .9 * i / n, a = at(t), b = at(t + .75 / n), w = leaf * Math.sin(Math.PI * (.2 + .72 * t));
    for (const z of [-1, 1]) v.push(...a, ...b, a[0] + w * .55, a[1] - w * .5, z * w * .85);
  }
  for (let i = 0; i < 6; i++) {
    const a = at(i / 6), b = at((i + 1) / 6), w = .045 * (1 - i / 7);
    v.push(a[0], a[1], -w, b[0], b[1], -w, b[0], b[1], w, a[0], a[1], -w, b[0], b[1], w, a[0], a[1], w);
  }
  return rawGeo(v);
}
// Broad folded leaf (banana) growing along +x.
function blade(len, width, rise, droop, n = 6) {
  const v = [], at = t => {
    const w = width * Math.pow(Math.sin(Math.PI * (.06 + .9 * t)), .6);
    return { x: len * t * (1 - .2 * t), y: rise * t - droop * t * t, w };
  };
  for (let i = 0; i < n; i++) {
    const a = at(i / n), b = at((i + 1) / n);
    for (const z of [-1, 1]) {
      v.push(a.x, a.y, 0, b.x, b.y, 0, b.x, b.y + b.w * .3, z * b.w);
      v.push(a.x, a.y, 0, b.x, b.y + b.w * .3, z * b.w, a.x, a.y + a.w * .3, z * a.w);
    }
  }
  return rawGeo(v);
}
// A lumpy ball of leaves.
function blob(r, seed) {
  const g = sph(r, 12, 9), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + .13 * Math.sin(x * 5 / r + seed) * Math.cos(z * 5 / r + seed * 2) + .07 * Math.sin(y * 8 / r + seed);
    p.setXYZ(i, x * k, y * k * .85, z * k);
  }
  g.computeVertexNormals();
  return g;
}
// A clump of upright thin blades covering a small patch of ground.
function tuft(n, spread, h, w, seed, lean = .3) {
  const r = rng(seed), v = [];
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * spread, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const f = r() * TAU, H = h * (.65 + r() * .5), dx = Math.cos(f) * w, dz = Math.sin(f) * w;
    const lx = (r() - .5) * 2 * lean * H, lz = (r() - .5) * 2 * lean * H;
    v.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + lx, H, z + lz);
  }
  return rawGeo(v);
}
function prism(w, h, d) { // gable end block, ridge along x
  const x = w / 2, z = d / 2, A = [-x, 0, z], B = [x, 0, z], D = [-x, 0, -z], E = [x, 0, -z], L = [-x, h, 0], R = [x, h, 0];
  return rawGeo([...A, ...B, ...R, ...A, ...R, ...L, ...E, ...D, ...L, ...E, ...L, ...R, ...D, ...A, ...L, ...B, ...E, ...R]);
}

/* ---------- plants and village things (used as instances) ---------- */
const SCENERY = {
  coconut() {
    const b = new Build(), top = [.9, 7.6, .2];
    const curve = new THREE.CatmullRomCurve3([[0, -.6, 0], [.05, 2, 0], [.35, 5, .1], top].map(p => new THREE.Vector3(...p)));
    b.add(new THREE.TubeGeometry(curve, 10, .15, 7), ['#7b6a55', '#a5937a']);
    b.add(cyl(.2, .34, .9, 8), '#6f5f4b', [0, -.1, 0]);
    for (let i = 0; i < 13; i++) {
      const up = i % 3;
      b.add(frond(3.1, 15, .8, [1.5, .7, .1][up], [2.2, 2.4, 2.2][up]), ['#3f6f25', '#7fae3a'], top, [0, i / 13 * TAU + up, 0]);
    }
    for (let i = 0; i < 5; i++) b.add(sph(.17, 8, 6), i % 2 ? '#7d8f2f' : '#a07a35', [top[0] + Math.cos(i * 1.26) * .26, top[1] - .22, top[2] + Math.sin(i * 1.26) * .26]);
    return b;
  },
  datepalm() {
    const b = new Build();
    for (let i = 0; i < 9; i++) b.add(cyl(.2, .15, .5, 7), i % 2 ? '#7a6248' : '#8f7657', [Math.sin(i * .5) * .06, i * .46 - .2, 0]);
    for (let i = 0; i < 16; i++) {
      const up = i % 4;
      b.add(frond(2, 13, .42, [1.7, 1, .4, -.2][up], [1.1, 1.3, 1.3, 1][up]), ['#4b6b3a', '#8aa35a'], [0, 3.9, 0], [0, i * 2.4, 0]);
    }
    b.add(cap(.09, .1), '#a5502c', [.28, 3.55, .1]); // clay sap pot
    return b;
  },
  banana() {
    const b = new Build();
    for (const [x, z, h, k] of [[0, 0, 2, 1], [.6, .35, 1.5, .8], [-.45, .5, 1.1, .65]]) {
      b.rod([x, -.4, z], [x, h, z], .13 * k, .08 * k, ['#8a9a4e', '#a9bd62']);
      for (let i = 0; i < 7; i++) b.add(blade(1.9 * k, .3 * k, 1.25 - (i % 3) * .3, 1.3), i % 2 ? ['#4f8f2c', '#8fcb45'] : ['#437f28', '#79b83b'], [x, h - .05, z], [0, i * .9 + x, 0]);
    }
    return b;
  },
  mango() {
    const b = new Build().rod([0, -.5, 0], [.1, 2.3, 0], .3, .2, '#5d4a37');
    b.rod([.1, 1.8, 0], [1.2, 3.1, .3], .13, .08, '#5d4a37').rod([.1, 2, 0], [-1, 3.2, -.4], .13, .08, '#5d4a37');
    [[0, 4.3, 0, 1.7], [1.4, 3.6, .4, 1.25], [-1.4, 3.7, -.3, 1.3], [.3, 3.5, 1.3, 1.2], [-.2, 3.6, -1.4, 1.25], [.8, 4.7, -.6, 1.1], [-.8, 4.8, .7, 1.15]]
      .forEach((p, i) => b.add(blob(p[3], i * 1.7), i % 2 ? ['#234f1f', '#5f9a35'] : ['#2a5a22', '#72ab3f'], [p[0], p[1], p[2]]));
    for (let i = 0; i < 9; i++) b.add(sph(.1, 7, 6), '#e6b32c', [Math.cos(i * 2.1) * 1.9, 2.9 + (i % 3) * .4, Math.sin(i * 2.1) * 1.8], [0, 0, 0], [1, 1.3, 1]);
    return b;
  },
  bamboo() {
    const b = new Build(), r = rng(9);
    for (let i = 0; i < 13; i++) {
      const a = r() * TAU, d = r() * .7, x = Math.cos(a) * d, z = Math.sin(a) * d, H = 5.5 + r() * 2.6, lx = Math.cos(a) * (1 + r() * 1.5), lz = Math.sin(a) * (1 + r() * 1.5);
      const c = i % 3 ? ['#6f8f34', '#a5bd55'] : ['#8f8a3c', '#c3b765'];
      b.rod([x, -.5, z], [x + lx * .25, H * .55, z + lz * .25], .055, .045, c, 6).rod([x + lx * .25, H * .55, z + lz * .25], [x + lx, H, z + lz], .045, .015, c, 5);
      for (let j = 0; j < 7; j++) {
        const t = .5 + .5 * j / 6, k = Math.pow(t, 2.4);
        b.add(frond(1.25, 6, .42, .35, .9), j % 2 ? ['#4c7a2a', '#8db94a'] : ['#3f6c25', '#77a63c'], [x + lx * k, H * t, z + lz * k], [0, r() * TAU, 0]);
      }
    }
    return b;
  },
  bush() {
    const b = new Build();
    [[0, .35, 0, .6], [.55, .25, .2, .42], [-.5, .28, .1, .45], [.1, .3, .5, .4]].forEach((p, i) => b.add(blob(p[3], i), ['#2f5f22', '#76ad42'], p.slice(0, 3)));
    for (let i = 0; i < 6; i++) b.add(sph(.05, 6, 5), i % 2 ? '#e8467e' : '#fff0f4', [Math.cos(i) * .5, .55 + (i % 2) * .12, Math.sin(i) * .45]);
    return b;
  },
  grass: () => new Build().add(tuft(26, .5, .34, .028, 3, .5), ['#5c7d2b', '#a9c653']),
  drygrass: () => new Build().add(tuft(20, .42, .26, .024, 5, .6), ['#8b8a42', '#d2c274']),
  paddy: () => new Build().add(tuft(46, 1.25, .62, .035, 7, .25), ['#4f8a24', '#b4d94c']),
  mustard() {
    const b = new Build().add(tuft(34, 1.25, .66, .03, 8, .22), ['#4d7d2c', '#9dbb3f']), r = rng(12);
    const v = [];
    for (let i = 0; i < 64; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 1.35, x = Math.cos(a) * d, z = Math.sin(a) * d, y = .56 + r() * .24, s = .11 + r() * .08, f = r() * TAU;
      const dx = Math.cos(f) * s, dz = Math.sin(f) * s;
      v.push(x - dx, y, z - dz, x + dx, y, z + dz, x, y + s * 1.5, z, x - dz, y + .03, z + dx, x + dz, y + .03, z - dx, x, y + s, z);
    }
    return b.add(rawGeo(v), ['#ffcf14', '#ffee4a']);
  },
  lily() { // shapla
    const b = new Build();
    for (const [x, z, r] of [[0, 0, .34], [.6, .3, .26], [-.5, .4, .3], [.2, -.6, .24]]) b.add(new THREE.CircleGeometry(r, 12, .3, 5.7), '#4c9a4a', [x, .02, z], [-Math.PI / 2, 0, x * 5]);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) b.add(cone(.05, .24, 4), j ? '#fff' : '#ffd0e2', [Math.cos(i / 9 * TAU) * (.1 - j * .05), .16, Math.sin(i / 9 * TAU) * (.1 - j * .05)], [Math.sin(i / 9 * TAU) * (.8 - j * .5), 0, -Math.cos(i / 9 * TAU) * (.8 - j * .5)]);
    return b.add(sph(.045, 6, 5), '#ffd21f', [0, .15, 0]);
  },
  haystack() {
    const b = new Build().add(cyl(1.25, 1.05, 1.5, 16), ['#b98c3a', '#d9b256'], [0, .7, 0]).add(sph(1.27, 16, 10), ['#c99c44', '#ecca72'], [0, 1.4, 0], [0, 0, 0], [1, 1.05, 1]);
    b.rod([0, 2, 0], [0, 3.1, 0], .05, .04, '#7b5b36').add(tuft(120, 1.35, .5, .02, 4, .8), ['#c29a48', '#f0d68a'], [0, -.05, 0]);
    return b;
  },
  tinhouse() {
    const b = new Build(), W = 5.4, D = 3.6;
    b.add(box(W + 1, .5, D + 1.5), ['#8b6844', '#b48d5f'], [0, .1, .2]);
    b.add(box(W, 2.1, D), ['#3f8f8a', '#62b3aa'], [0, 1.35, 0]);
    for (let i = 0; i < 19; i++) b.add(box(.07, 2.1, .05), '#358079', [-W / 2 + .1 + i * (W - .2) / 18, 1.35, D / 2 + .01]);
    b.add(prism(W, 1.25, D), '#4fa09a', [0, 2.38, 0]);
    const sl = Math.hypot(D / 2 + .75, 1.45), an = Math.atan2(1.45, D / 2 + .75);
    for (const s of [-1, 1]) {
      b.add(box(W + .9, .06, sl), s > 0 ? '#b9bdb8' : '#9a9e9b', [0, 3.05, s * (D / 4 + .36)], [s * an, 0, 0]);
      for (let i = 0; i < 17; i++) b.add(box(.1, .05, sl), i % 5 === 2 ? '#a9623a' : '#d2d5cf', [-(W + .8) / 2 + .1 + i * (W + .6) / 16, 3.09, s * (D / 4 + .36)], [s * an, 0, 0]);
    }
    b.add(box(1, 1.7, .08), '#7a3b22', [0, 1.15, D / 2 + .05]).add(box(.04, 1.6, .1), '#4e2413', [0, 1.15, D / 2 + .07]);
    for (const x of [-1.7, 1.7]) {
      b.add(box(.9, .8, .08), '#5b2d1a', [x, 1.5, D / 2 + .05]).add(box(.7, .6, .1), '#20312f', [x, 1.5, D / 2 + .06]);
      for (let i = -1; i < 2; i++) b.add(box(.03, .6, .12), '#c7a464', [x + i * .2, 1.5, D / 2 + .07]);
    }
    for (const x of [-2.6, -.9, .9, 2.6]) b.rod([x, .3, D / 2 + .8], [x, 2.35, D / 2 + .8], .05, .05, '#8a6a42');
    return b;
  },
  mudhouse() {
    const b = new Build(), W = 4.4, D = 3.2;
    b.add(box(W + .9, .55, D + 1.2), ['#8a6440', '#a97f55'], [0, .1, .1]).add(box(W, 1.8, D), ['#b98a5c', '#d8b183'], [0, 1.2, 0]);
    b.add(box(W + .02, .3, D + .02), '#8f4b35', [0, .5, 0]);
    const roof = cyl(1.4, 3.7, 1.9, 4);
    b.add(roof, ['#8d6b38', '#cfa75e'], [0, 2.85, 0], [0, Math.PI / 4, 0], [1, 1, .82]).add(roof, ['#6f5229', '#8d6b38'], [0, 2.72, 0], [0, Math.PI / 4, 0], [1.02, .9, .84]);
    b.rod([-1.05, 3.8, 0], [1.05, 3.8, 0], .16, .16, '#a9813f');
    b.add(box(.85, 1.4, .08), '#3f2a1b', [.4, 1, D / 2 + .03]).add(box(.6, .5, .08), '#3f2a1b', [-1.2, 1.35, D / 2 + .03]);
    for (let i = 0; i < 5; i++) b.add(cyl(.13, .13, .02, 10), '#fff2df', [-1.9 + i * .3, .75, D / 2 + .03], [Math.PI / 2, 0, 0]); // alpona dots
    return b;
  },
  stall() { // tong tea stall
    const b = new Build();
    for (const x of [-1.1, 1.1]) for (const z of [-.7, .7]) b.rod([x, -1, z], [x, 2.2, z], .05, .05, '#7d5d38');
    b.add(box(2.4, .1, 1.6), '#91693f', [0, .75, 0]).add(box(2.4, .7, .06), '#c8104e', [0, .4, .78]).add(box(2.4, .1, .07), '#ffd21f', [0, .72, .79]);
    b.add(box(2.8, .06, 2.2), '#a7aaa5', [0, 2.28, .1], [.14, 0, 0]);
    for (let i = 0; i < 9; i++) b.add(box(.08, .05, 2.2), '#cfd2cc', [-1.3 + i * .325, 2.32, .1], [.14, 0, 0]);
    b.add(box(2.3, 1.4, .05), '#3d7f56', [0, 1.5, -.75]);
    for (let i = 0; i < 6; i++) b.add(cyl(.09, .09, .26, 8), ['#e9862a', '#c8104e', '#ffd21f'][i % 3], [-.9 + i * .3, .94, .45]);
    b.add(sph(.18, 10, 8), '#8d9093', [.95, .98, .2]).rod([1.08, 1, .25], [1.25, 1.1, .35], .03, .02, '#8d9093');
    for (let i = 0; i < 7; i++) b.add(cap(.035, .1), '#f2c62d', [-.9 + (i % 4) * .05, 1.75 - i * .05, .7], [0, 0, .5]); // hanging bananas
    b.add(box(1.8, .07, .35), '#83603a', [0, .3, 1.7]).add(box(.08, 1.2, .3), '#6d4f2f', [-.8, -.3, 1.7]).add(box(.08, 1.2, .3), '#6d4f2f', [.8, -.3, 1.7]);
    return b;
  },
  tubewell() {
    const b = new Build().add(cyl(.9, .95, .16, 16), '#b7aea0', [0, .04, 0]).add(cyl(.07, .09, .9, 10), '#2f6f4a', [0, .5, 0]).add(cyl(.13, .11, .32, 10), '#2f6f4a', [0, 1, 0]);
    return b.rod([0, .85, .1], [0, .75, .42], .04, .035, '#2f6f4a').rod([0, 1.2, .05], [0, 1.3, -.75], .025, .025, '#25573b').rod([0, 1.3, -.75], [0, .8, -.95], .025, .025, '#25573b').add(cyl(.17, .13, .28, 12), '#d43d3a', [0, .25, .45]);
  },
  clothes() {
    const b = new Build().rod([-1.8, -.4, 0], [-1.8, 1.9, 0], .05, .04, '#8a7a3e').rod([1.8, -.4, 0], [1.8, 1.9, 0], .05, .04, '#8a7a3e').rod([-1.8, 1.8, 0], [1.8, 1.8, 0], .012, .012, '#eee');
    b.add(box(.95, 1.25, .03), ['#c8104e', '#e8487a'], [-1.1, 1.18, 0]).add(box(.95, .14, .04), '#ffd21f', [-1.1, .64, 0]);
    b.add(box(.75, .8, .03), '#f3f1e8', [-.05, 1.4, 0]);
    for (let i = 0; i < 6; i++) b.add(box(.13, .95, .035), i % 2 ? '#1f5f9a' : '#e7eef2', [.55 + i * .13, 1.32, 0]);
    return b;
  },
  fence() {
    const b = new Build();
    for (let i = 0; i < 13; i++) b.rod([-2 + i * .333, -.3, 0], [-2 + i * .333 + (i % 2 ? .04 : -.04), 1 + (i % 3) * .07, 0], .035, .03, i % 2 ? '#a48a4a' : '#8f783e', 5);
    return b.rod([-2.1, .35, .04], [2.1, .35, .04], .028, .028, '#77602f', 5).rod([-2.1, .8, .04], [2.1, .8, .04], .028, .028, '#77602f', 5);
  },
  pole() {
    const b = new Build().rod([0, -.8, 0], [0, 6.6, 0], .13, .09, ['#8f8b83', '#b6b2a8'], 8).add(box(1.5, .1, .1), '#6a665f', [0, 6.2, 0]);
    for (const x of [-.65, 0, .65]) b.add(cyl(.05, .06, .16, 8), '#7a3a26', [x, 6.33, 0]);
    return b;
  },
  boat() {
    const s = new THREE.Shape(); s.moveTo(-2.2, .55); s.quadraticCurveTo(0, -.35, 2.2, .55); s.quadraticCurveTo(0, .12, -2.2, .55);
    const hull = new THREE.ExtrudeGeometry(s, { depth: .8, bevelEnabled: false, curveSegments: 10 });
    const b = new Build().add(hull, ['#2b211b', '#5b4431'], [0, .05, -.4]);
    b.add(cyl(.52, .52, 1.3, 14, 1), '#b98f4c', [0, .3, 0], [0, 0, Math.PI / 2]).rod([1.3, .2, .1], [2.1, 2.2, .5], .03, .03, '#a48a4a');
    return b;
  },
  scarecrow() {
    const b = new Build().rod([0, -.3, 0], [0, 1.7, 0], .04, .04, '#83663c').rod([-.75, 1.25, 0], [.75, 1.25, 0], .035, .035, '#83663c');
    b.add(box(.9, .65, .12), '#e9e2cd', [0, 1.02, 0]).add(box(.9, .1, .13), '#c8104e', [0, .95, 0]).add(sph(.22, 12, 10), '#2a211d', [0, 1.72, 0]);
    for (const x of [-.08, .08]) b.add(sph(.04, 6, 6), '#fff', [x, 1.76, .19]);
    return b.add(box(.14, .03, .03), '#fff', [0, 1.62, .2]);
  },
  villager() { return person({ lungi: ['#2b5f9e', '#3f7fc0'], shirt: '#f4efe2', gamcha: true }); },
  villager2() { return person({ lungi: ['#12695e', '#1c8a7a'], shirt: '#1c8a7a', sari: true }); },
  cheerkid() {
    const b = new Build();
    for (const x of [-.08, .08]) b.rod([x, 0, 0], [x, .55, 0], .045, .06, '#a56e47').add(cyl(.075, .085, .22, 8), '#26406e', [x, .5, 0]);
    b.add(cap(.13, .22), '#ffb81f', [0, .8, 0]).add(sph(.16, 14, 10), '#a56e47', [0, 1.2, 0]).add(new THREE.SphereGeometry(.17, 14, 8, 0, TAU, 0, 1.75), '#17110f', [0, 1.22, -.01], [-.4, 0, 0]);
    b.rod([-.14, .95, 0], [-.36, 1.28, .05], .04, .035, '#a56e47').rod([-.36, 1.28, .05], [-.3, 1.6, .05], .035, .03, '#a56e47').rod([.14, .95, 0], [.36, 1.25, .05], .04, .035, '#a56e47').rod([.36, 1.25, .05], [.4, 1.58, .05], .035, .03, '#a56e47');
    for (const x of [-.055, .055]) b.add(sph(.024, 6, 6), '#111', [x, 1.21, .145]);
    return b.add(box(.09, .03, .02), '#fff', [0, 1.13, .15]);
  }
};

// A grown-up villager facing +z.
function person(o) {
  const b = new Build(), skin = '#97633f';
  if (o.sari) {
    b.add(cyl(.17, .3, 1, 14), o.lungi, [0, .5, 0]).add(cap(.17, .28), o.shirt, [0, 1.18, 0]).add(cyl(.31, .31, .07, 14), '#ffd21f', [0, .05, 0]);
    b.add(sph(.15, 14, 10), skin, [0, 1.62, .02]).add(new THREE.SphereGeometry(.18, 14, 10, 0, TAU, 0, 1.9), o.shirt, [0, 1.63, -.03], [-.35, 0, 0]);
    b.add(sph(.17, 12, 10), ['#8f3c20', '#c05c32'], [.33, 1.15, .02]).add(cyl(.09, .06, .08, 10), '#c05c32', [.33, 1.34, .02]).rod([.17, 1.35, 0], [.42, 1.05, .16], .045, .04, skin);
  } else {
    b.add(cyl(.18, .24, .85, 14), o.lungi, [0, .52, 0]);
    for (let i = 0; i < 4; i++) b.add(cyl(.187 + i * .012, .19 + i * .012, .025, 14), '#d6e4ee', [0, .85 - i * .2, 0]);
    b.add(cap(.17, .32), o.shirt, [0, 1.18, 0]).add(sph(.15, 14, 10), skin, [0, 1.62, 0]).add(new THREE.SphereGeometry(.16, 14, 8, 0, TAU, 0, 1.6), '#2a2320', [0, 1.64, -.01], [-.35, 0, 0]);
    if (o.gamcha) b.add(tor(.15, .045, 6, 16), '#d3222f', [0, 1.42, 0], [Math.PI / 2 - .2, 0, 0]).add(box(.09, .5, .03), '#d3222f', [.12, 1.18, .18]).add(box(.09, .06, .035), '#fff', [.12, 1.1, .185]);
    for (const x of [-1, 1]) b.rod([x * .19, 1.36, 0], [x * .27, .92, .05], .05, .042, skin).add(sph(.05, 8, 6), skin, [x * .27, .9, .05]);
  }
  for (const x of [-.09, .09]) b.add(sph(.07, 8, 6), skin, [x, .05, .08], [0, 0, 0], [.8, .6, 1.5]);
  for (const x of [-.05, .05]) b.add(sph(.02, 6, 6), '#111', [x, 1.64, .14]);
  return b;
}

/* ---------- the two kids ---------- */
function makeKid(o) {
  const skin = o.skin, root = new THREE.Group(), hips = new THREE.Group();
  root.add(hips);
  const put = (b, parent) => { const m = new THREE.Mesh(b.geo(), MAT.solid); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  put(new Build().add(cap(.092, .085), o.shorts, [0, .01, 0], [0, 0, Math.PI / 2]), hips);
  const torso = joint(hips, 0, .04, 0);
  const tb = new Build().add(cap(.112, .2), o.shirt, [0, .19, 0], [0, 0, 0], [1.12, 1, .82]).add(tor(.062, .017, 6, 14), o.trim, [0, .375, 0], [Math.PI / 2, 0, 0]);
  if (o.stripes) for (let i = 0; i < 3; i++) tb.add(cyl(.113, .113, .028, 16), o.trim, [0, .11 + i * .085, 0], [0, 0, 0], [1.14, 1, .84]);
  put(tb, torso);

  const head = joint(torso, 0, .53, 0), hb = new Build();
  hb.add(cyl(.05, .06, .1, 10), skin, [0, -.13, 0]); // the neck goes with the head, so both vanish in the driver's own view
  hb.add(sph(.142, 20, 14), skin, [0, 0, 0], [0, 0, 0], [1, 1.06, .98]);
  hb.add(new THREE.SphereGeometry(.153, 20, 12, 0, TAU, 0, 1.72), '#15100e', [0, .012, .008], [.5, 0, 0]);
  for (let i = 0; i < 7; i++) hb.add(cone(.036, .085, 6), '#15100e', [-.095 + i * .032, .118 - Math.abs(i - 3) * .008, -.098 + Math.abs(i - 3) * .012], [-2.35, 0, (i - 3) * .12]);
  for (const x of [-1, 1]) {
    hb.add(sph(.033, 8, 8), skin, [x * .14, -.01, .005], [0, 0, 0], [.6, 1, .9]);
    hb.add(sph(.0165, 12, 10), '#20130d', [x * .05, .008, -.1285], [0, 0, 0], [1, 1.2, .6]).add(sph(.0048, 6, 6), '#fff', [x * .05 + .005, .016, -.1385]);
    hb.add(tor(.026, .0042, 5, 10, 1.7), '#1a110d', [x * .05, .024, -.128], [0, 0, Math.PI / 2 - .85]);
    hb.add(sph(.022, 8, 6), o.cheek, [x * .078, -.035, -.108], [0, 0, 0], [1, .7, .5]);
  }
  hb.add(sph(.0155, 8, 6), o.cheek, [0, -.022, -.138], [0, 0, 0], [1.1, .85, 1]);
  hb.add(tor(.036, .0052, 5, 14, 2.2), '#7c3a2c', [0, -.034, -.1335], [.16, 0, -Math.PI / 2 - 1.1]);
  put(hb, head);

  const arm = x => {
    const sh = joint(torso, x * .142, .315, 0);
    put(new Build().add(cap(.034, .14), skin, [0, -.09, 0]).add(cyl(.05, .062, .115, 10), o.shirt, [0, -.045, 0]).add(sph(.052, 10, 8), o.shirt), sh);
    const el = joint(sh, 0, -.185, 0);
    put(new Build().add(cap(.03, .13), skin, [0, -.08, 0]).add(sph(.042, 18, 14), skin, [0, -.18, 0]).add(cap(.0135, .03), skin, [x * -.034, -.19, -.012], [.5, 0, x * .5]), el);
    return [sh, el];
  };
  const leg = x => {
    const hp = joint(hips, x * .072, 0, 0);
    put(new Build().add(cap(.05, .17), skin, [0, -.12, 0]).add(cyl(.068, .08, .18, 12), o.shorts, [0, -.075, 0]), hp);
    const kn = joint(hp, 0, -.24, 0);
    put(new Build().add(cap(.038, .18), skin, [0, -.115, 0]).add(sph(.045, 10, 8), skin, [0, -.25, -.035], [0, 0, 0], [.9, .65, 1.7]).add(box(.075, .018, .17), '#2a5fa0', [0, -.285, -.035]), kn);
    return [hp, kn];
  };
  return { root, hips, torso, head, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1), joint, put };
}

/* ---------- the bearing gari ---------- */
function bearingBuild() { // axle along x, radius .12
  const ring = (r0, r1, w) => new THREE.LatheGeometry([[r0, -w], [r1, -w], [r1 + .004, 0], [r1, w], [r0, w], [r0, -w]].map(p => new THREE.Vector2(...p)), 26);
  const b = new Build().add(ring(.088, .12, .034), '#8f979d', [0, 0, 0], [0, 0, Math.PI / 2]).add(ring(.03, .056, .034), '#7d858b', [0, 0, 0], [0, 0, Math.PI / 2]);
  b.add(cyl(.088, .088, .03, 20), '#33302e', [0, 0, 0], [0, 0, Math.PI / 2]);
  for (let i = 0; i < 9; i++) b.add(sph(.0165, 8, 6), '#f4f7f9', [0, Math.cos(i / 9 * TAU) * .072, Math.sin(i / 9 * TAU) * .072], [0, 0, 0], [2, 1, 1]);
  return b;
}
function makeGari() {
  const root = new THREE.Group(), wheels = [];
  const wheel = (parent, x, y, z) => { const m = mesh('bearing', bearingBuild, MAT.metal); m.position.set(x, y, z); parent.add(m); wheels.push(m); return m; };
  const d = new Build();
  ['#b98a55', '#a97843', '#c49763', '#b0804b', '#bd8f5b'].forEach((c, i) => d.add(box(.128, .032, .66 + (i % 2) * .05), c, [-.27 + i * .135, .2, .06 + (i % 2) * .02]));
  d.add(box(.86, .06, .075), '#8a5f35', [0, .155, .3]).add(box(.72, .05, .07), '#8a5f35', [0, .16, -.17]).add(box(.11, .055, .95), '#9a6d3f', [0, .165, -.27]);
  for (const x of [-.27, -.135, 0, .135, .27]) for (const z of [.3, -.17]) d.add(cyl(.011, .011, .012, 6), '#5a5e61', [x, .22, z]);
  d.rod([-.5, .125, .3], [.5, .125, .3], .026, .026, '#6d4a2a');
  const dm = new THREE.Mesh(d.geo(), MAT.solid); dm.castShadow = dm.receiveShadow = true; root.add(dm);

  const front = new THREE.Group(); front.position.set(0, 0, -.68); root.add(front);
  const f = new Build().rod([0, .1, 0], [0, .57, .3], .032, .028, '#94683b', 16).rod([-.27, .58, .3], [.27, .58, .3], .022, .022, '#a97843', 18);
  for (const x of [-1, 1]) f.rod([x * .12, .58, .3], [x * .27, .58, .3], .028, .028, '#2f8fd0', 20).add(box(.024, .16, .07), '#7a5430', [x * .06, .15, 0]);
  f.add(box(.17, .045, .1), '#7a5430', [0, .235, 0]).add(tor(.034, .009, 10, 24), '#f4f1e6', [0, .5, .255], [Math.PI / 2 + .57, 0, 0]).add(tor(.034, .009, 10, 24), '#c8104e', [0, .47, .236], [Math.PI / 2 + .57, 0, 0]);
  f.rod([-.08, .12, 0], [.08, .12, 0], .02, .02, '#5a5e61');
  const fm = new THREE.Mesh(f.geo(), MAT.solid); fm.castShadow = true; front.add(fm);
  wheel(front, 0, .12, 0); wheel(root, -.47, .12, .3); wheel(root, .47, .12, .3);
  return { root, front, wheels };
}

/* ---------- things on the road ---------- */
function quadruped(key, body, leg, spots) {
  const g = new THREE.Group(); g.add(mesh(key, body));
  g.userData.legs = spots.map(p => { const l = mesh(key + '-leg', leg); l.position.set(...p); g.add(l); return l; });
  return g;
}
const wheelBuild = r => {
  const b = new Build().add(tor(r, .035, 6, 24), '#1d1c1c', [0, 0, 0], [0, Math.PI / 2, 0]).add(tor(r - .045, .014, 5, 24), '#c4c9cc', [0, 0, 0], [0, Math.PI / 2, 0]);
  for (let i = 0; i < 8; i++) b.rod([0, 0, 0], [0, Math.cos(i / 8 * TAU) * r, Math.sin(i / 8 * TAU) * r], .008, .008, '#b6bbbe', 4);
  return b;
};
function wheelsAt(g, r, spots) {
  g.userData.wheels = spots.map(p => { const w = mesh('wheel' + r, () => wheelBuild(r)); w.position.set(...p); g.add(w); return w; });
  g.userData.r = r;
}
function rider(b, x, y, z) { // seated man facing -z
  const s = '#97633f';
  b.add(cap(.17, .3), '#f2eee1', [x, y + .38, z], [-.3, 0, 0]).add(sph(.15, 14, 10), s, [x, y + .87, z - .2]).add(new THREE.SphereGeometry(.16, 14, 8, 0, TAU, 0, 1.6), '#241d1a', [x, y + .89, z - .19], [.35, 0, 0]);
  b.add(tor(.13, .045, 6, 14), '#d3222f', [x, y + .66, z - .13], [Math.PI / 2 + .3, 0, 0]);
  for (const k of [-1, 1]) {
    b.rod([x + k * .17, y + .6, z - .1], [x + k * .26, y + .32, z - .45], .045, .04, s).rod([x + k * .1, y + .05, z], [x + k * .13, y + .02, z - .42], .1, .085, '#2b5f9e').rod([x + k * .13, y + .02, z - .42], [x + k * .13, y - .4, z - .36], .075, .045, k > 0 ? '#2b5f9e' : s);
    b.add(sph(.022, 6, 6), '#111', [x + k * .05, y + .88, z - .34]);
  }
  b.add(box(.09, .025, .02), '#241d1a', [x, y + .81, z - .345]);
}

const OBST = {
  dog: { w: .5, l: .34, h: .5, kind: 'crash', animal: 'dog', say: 'You woke the dog!', make: () => mesh('dog', () => {
    const c = '#c98b4a', b = new Build().add(cap(.15, .32), c, [0, .15, 0], [0, 0, Math.PI / 2], [1, 1, 1.15]).add(sph(.13, 12, 10), c, [-.38, .14, -.12]).add(cap(.055, .08), '#ddb078', [-.44, .1, -.25], [Math.PI / 2, 0, 0]).add(sph(.026, 6, 6), '#1b1411', [-.44, .12, -.33]);
    for (const x of [-.46, -.29]) b.add(cone(.05, .12, 6), '#8f5c2d', [x, .27, -.08]);
    b.rod([.32, .15, .05], [.42, .06, -.25], .035, .018, c).rod([-.15, .08, -.1], [-.3, .04, -.38], .04, .032, c).rod([.15, .08, -.1], [.05, .04, -.36], .045, .032, c);
    return b.add(cap(.1, .16), '#f0e2c8', [0, .1, -.08], [0, 0, Math.PI / 2]);
  }) },
  cow: { w: .95, l: .38, h: 1.4, kind: 'crash', animal: 'cow', say: 'Moo! Mind the cow!', make: v => quadruped('cow' + (v || 0), () => {
    const c = v ? '#a3663a' : '#efe8da', dk = v ? '#7d4a27' : '#cfc3ae', b = new Build();
    b.add(cap(.31, .82), [dk, c], [0, .92, .1], [Math.PI / 2, 0, 0], [.88, 1, 1.05]).add(sph(.21, 12, 10), c, [0, 1.24, -.32], [0, 0, 0], [.75, 1, 1.05]);
    b.rod([0, 1, -.5], [0, 1.22, -.88], .2, .14, c, 10).add(cap(.115, .2), c, [0, 1.2, -1.04], [1.15, 0, 0]).add(sph(.1, 10, 8), '#c9a192', [0, 1.11, -1.21], [0, 0, 0], [1, .8, .8]);
    for (const x of [-1, 1]) b.rod([x * .08, 1.32, -.92], [x * .2, 1.56, -.97], .03, .008, '#4d453d').add(sph(.09, 8, 6), dk, [x * .19, 1.27, -.88], [0, 0, x * .4], [1.3, .5, .6]).add(sph(.022, 6, 6), '#120d0a', [x * .1, 1.25, -1.05]);
    b.rod([0, 1.05, .68], [0, .5, .78], .025, .02, dk).add(sph(.06, 8, 6), '#30261f', [0, .45, .78], [0, 0, 0], [.8, 1.6, .8]).add(tor(.17, .018, 5, 16), '#c8104e', [0, 1.12, -.7], [.5, 0, 0]).add(sph(.045, 8, 6), '#ffd21f', [0, .95, -.82]);
    return b;
  }, () => new Build().rod([0, 0, 0], [0, -.66, 0], .085, .05, v ? '#8d5730' : '#ddd3c0', 8).add(cyl(.06, .07, .09, 8), '#2f2721', [0, -.68, 0]), [[-.16, .73, -.36], [.16, .73, -.36], [-.16, .73, .5], [.16, .73, .5]]) },
  goat: { w: .5, l: .26, h: .8, kind: 'crash', animal: 'goat', say: 'That goat was not moving!', make: () => quadruped('goat', () => { // Black Bengal goat
    const c = '#2a2523', b = new Build().add(cap(.16, .36), ['#171312', '#3c3532'], [0, .5, .04], [Math.PI / 2, 0, 0]).rod([0, .55, -.22], [0, .78, -.36], .09, .07, c, 8).add(cap(.065, .12), c, [0, .8, -.45], [1.1, 0, 0]);
    for (const x of [-1, 1]) b.rod([x * .035, .87, -.38], [x * .06, 1.02, -.3], .02, .006, '#a89a80').add(sph(.06, 8, 6), '#1b1716', [x * .1, .8, -.37], [0, 0, x * -.5], [1.4, .45, .6]).add(sph(.014, 6, 6), '#f3c33c', [x * .055, .83, -.46]);
    return b.add(cone(.035, .12, 6), '#4a423e', [0, .68, -.52], [Math.PI, 0, 0]).rod([0, .6, .3], [0, .7, .37], .035, .012, c).add(sph(.08, 8, 6), '#ece5da', [0, .42, -.12], [0, 0, 0], [1, .8, 1]);
  }, () => new Build().rod([0, 0, 0], [0, -.36, 0], .035, .022, '#1d1918', 6), [[-.09, .38, -.16], [.09, .38, -.16], [-.09, .38, .22], [.09, .38, .22]]) },
  ducks: { w: .95, l: .2, h: .45, kind: 'crash', animal: 'duck', say: 'Quack! Ducks crossing!', make: () => {
    const g = new THREE.Group(); g.userData.bob = [];
    for (let i = 0; i < 4; i++) {
      const m = mesh('duck' + (i ? 1 : 0), () => {
        const c = i ? '#f6f2e6' : '#8a6a45', b = new Build().add(sph(.15, 12, 10), c, [0, .2, .02], [0, 0, 0], [.85, .8, 1.35]).rod([0, .24, -.12], [0, .42, -.18], .055, .045, i ? c : '#2c6b4a', 8).add(sph(.07, 10, 8), i ? c : '#2c6b4a', [0, .45, -.19]);
        for (const x of [-1, 1]) b.add(box(.025, .1, .025), '#ea8a1f', [x * .05, .05, .02]).add(box(.07, .012, .09), '#ea8a1f', [x * .05, .008, 0]).add(sph(.011, 5, 5), '#111', [x * .055, .465, -.22]);
        return b.add(box(.055, .022, .1), '#f0a02a', [0, .44, -.28]).add(cone(.06, .13, 6), c, [0, .27, .22], [.9, 0, 0]);
      });
      m.position.z = -.68 + i * .46; if (i) m.scale.setScalar(.86); g.add(m); g.userData.bob.push(m);
    }
    return g;
  } },
  van: { w: .72, l: 1.3, h: 1.8, kind: 'crash', vehicle: true, say: 'Head-on with the van!', make: () => {
    const g = new THREE.Group();
    g.add(mesh('van', () => {
      const b = new Build().add(box(1.3, .07, 1.5), '#8a5f35', [0, .72, .55]);
      for (let i = 0; i < 6; i++) b.add(box(.19, .03, 1.52), i % 2 ? '#b98a55' : '#a97843', [-.54 + i * .216, .77, .55]);
      b.add(box(1.34, .1, .05), '#c8104e', [0, .73, -.2]).add(box(1.34, .1, .05), '#ffd21f', [0, .73, 1.31]).rod([0, .66, -.2], [0, .62, -.75], .03, .03, '#1c7a6e').rod([0, .62, -.75], [0, .95, -1.12], .03, .03, '#1c7a6e').rod([0, .36, -1.25], [0, 1.12, -1.1], .028, .028, '#d0d4d6').rod([-.28, 1.12, -1.05], [.28, 1.12, -1.05], .02, .02, '#d0d4d6').rod([0, .62, -.72], [0, .98, -.62], .025, .025, '#1c7a6e').add(box(.2, .06, .26), '#1d1c1c', [0, 1, -.6]);
      b.add(blob(.62, 2), ['#b98c3a', '#ecca72'], [0, 1.15, .6], [0, 0, 0], [1.05, .9, 1.2]).add(tuft(90, .72, .45, .02, 6, .9), ['#c29a48', '#f0d68a'], [0, 1.2, .6]).rod([-.6, .8, .6], [0, 1.72, .6], .015, .015, '#6b5128').rod([.6, .8, .6], [0, 1.72, .6], .015, .015, '#6b5128');
      rider(b, 0, 1.05, -.55); return b;
    }, MAT.leaf));
    wheelsAt(g, .36, [[0, .36, -1.25], [-.62, .36, .6], [.62, .36, .6]]);
    return g;
  } },
  cycle: { w: .36, l: .85, h: 1.7, kind: 'crash', vehicle: true, say: 'Bumped the bicycle!', make: () => {
    const g = new THREE.Group();
    g.add(mesh('cycle', () => {
      const f = '#17784f', b = new Build().rod([0, .36, .55], [0, .4, .05], .02, .02, f).rod([0, .4, .05], [0, .9, .2], .022, .022, f).rod([0, .36, .55], [0, .85, .18], .016, .016, f).rod([0, .85, .18], [0, .88, -.38], .022, .022, f).rod([0, .4, .05], [0, .8, -.4], .022, .022, f).rod([0, .36, -.55], [0, 1.02, -.36], .02, .02, '#d0d4d6').rod([-.25, 1.03, -.32], [.25, 1.03, -.32], .016, .016, '#d0d4d6').add(box(.15, .06, .24), '#1d1c1c', [0, .92, .22]);
      b.add(box(.3, .02, .4), '#8d9093', [0, .78, .55]);
      rider(b, 0, .95, .2); return b;
    }));
    wheelsAt(g, .34, [[0, .36, -.55], [0, .36, .55]]);
    return g;
  } },
  ramp: { w: .74, l: .85, h: .5, kind: 'ramp', make: () => mesh('ramp', () => {
    const b = new Build(), a = Math.atan2(.5, 1.7);
    for (let i = 0; i < 4; i++) b.add(box(.35, .05, 1.78), i % 2 ? '#c49763' : '#d6ab76', [-.54 + i * .36, .26, 0], [a, 0, 0]);
    for (const x of [-.6, .6]) b.add(box(.14, .44, .5), '#8a5f35', [x, .21, -.55]);
    for (let i = 0; i < 2; i++) b.add(box(.5, .015, .1), '#c8104e', [-.17, .3, .15 - i * .4], [a, .6, 0]).add(box(.5, .015, .1), '#c8104e', [.17, .3, .15 - i * .4], [a, -.6, 0]);
    return b;
  }) }
};

const mangoMesh = () => mesh('mango-pick', () => new Build().add(sph(.21, 16, 12), ['#ff9a1c', '#ffd83a'], [0, 0, 0], [0, 0, .25], [.92, 1.2, .85]).add(sph(.09, 8, 6), '#ff6a3c', [.1, .1, 0], [0, 0, 0], [1.1, 1.2, 1.7]).rod([0, .22, 0], [.02, .34, 0], .018, .012, '#5d4a2a').add(blade(.3, .07, .1, .16), '#4fa02f', [.02, .3, 0], [0, .5, 0]), MAT.leaf);
