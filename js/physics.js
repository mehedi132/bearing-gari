'use strict';
/* physics.js: what happens when the gari meets the world.
   Loose  - rigid pieces (bricks, shards, poles, vegetables) that tumble, bounce, roll and settle
   Field  - soft ground: water that parts and flows back, sand and grain that get ploughed
   Spray  - the two sheets of water thrown up beside each wheel
   Tracks - wet or dusty lines the wheels leave behind */

/* contact points of a shape, in its own space */
const boxPts = (x, y, z) => { const p = []; for (const a of [-x, x]) for (const b of [-y, y]) for (const c of [-z, z]) p.push([a, b, c]); return p; };
const rodPts = (axis, h, r1, r2 = r1, n = 8) => { // axis 'x' or 'y'; r1 at the minus end
  const p = [];
  for (let i = 0; i < n; i++) { const c = Math.cos(i / n * TAU), s = Math.sin(i / n * TAU); p.push(axis === 'x' ? [-h, r1 * c, r1 * s] : [r1 * c, -h, r1 * s], axis === 'x' ? [h, r2 * c, r2 * s] : [r2 * c, h, r2 * s]); }
  return p;
};
const roadGround = (x, z) => groundY(-z, x - roadX(-z));

const Loose = (() => {
  const sets = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler(), G = 9.8;
  let host = null;
  const rnd = (a = 1) => (Math.random() - .5) * 2 * a;

  /* Push body b at offset r along n so that it no longer moves into something travelling at (cx,cy,cz). */
  function push(b, rx, ry, rz, nx, ny, nz, e, cx, cy, cz) {
    const vx = b.vx + b.wy * rz - b.wz * ry - cx, vy = b.vy + b.wz * rx - b.wx * rz - cy, vz = b.vz + b.wx * ry - b.wy * rx - cz;
    const vn = vx * nx + vy * ny + vz * nz; if (vn >= 0) return 0;
    const tx = ry * nz - rz * ny, ty = rz * nx - rx * nz, tz = rx * ny - ry * nx, j = -(1 + e) * vn / (b.im + b.ii * (tx * tx + ty * ty + tz * tz));
    b.vx += nx * j * b.im; b.vy += ny * j * b.im; b.vz += nz * j * b.im; b.wx += tx * j * b.ii; b.wy += ty * j * b.ii; b.wz += tz * j * b.ii;
    return j;
  }
  function touchGround(b, rx, ry, rz, pen) {
    const vy = b.vy + b.wz * rx - b.wx * rz;
    if (vy < 0) {
      const j = push(b, rx, ry, rz, 0, 1, 0, vy < -.9 ? b.e : 0, 0, 0, 0);
      const vx = b.vx + b.wy * rz - b.wz * ry, vz = b.vz + b.wx * ry - b.wy * rx, vt = Math.hypot(vx, vz);
      if (vt > 1e-4) {
        const jt = Math.min(b.mu * j, vt / (b.im + b.ii * (rx * rx + ry * ry + rz * rz))), X = -vx / vt * jt, Z = -vz / vt * jt;
        b.vx += X * b.im; b.vz += Z * b.im; b.wx += ry * Z * b.ii; b.wy += (rz * X - rx * Z) * b.ii; b.wz -= ry * X * b.ii;
      }
    }
    if (pen > .003) b.y += (pen - .003) * .3;
  }

  /* Turn a list of pieces into moving bodies. `hit` describes the blow: where, which way, how fast. */
  function spill(pieces, base, hit) {
    const groups = {}, set = { bodies: [], meshes: [], z: -hit.s, quiet: 0 };
    for (const p of pieces) (groups[p.k] || (groups[p.k] = [])).push(p);
    for (const [k, list] of Object.entries(groups)) {
      const f = list[0], im = new THREE.InstancedMesh(once('piece:' + k, () => f.b().geo()), f.mat || MAT.solid, list.length);
      im.castShadow = im.receiveShadow = true; im.frustumCulled = false; host.add(im); set.meshes.push(im);
      list.forEach((p, i) => {
        M.compose(V.set(...p.p), Q.setFromEuler(E.set(...(p.r || [0, 0, 0]))), S.set(1, 1, 1)).premultiply(base).decompose(V, Q, S);
        const r2 = p.ball ? p.ball * p.ball * .4 : f.pts.reduce((a, q) => a + q[0] ** 2 + q[1] ** 2 + q[2] ** 2, 0) / f.pts.length * .3;
        const b = { mesh: im, i, x: V.x, y: V.y, z: V.z, qx: Q.x, qy: Q.y, qz: Q.z, qw: Q.w, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, ball: p.ball || 0, pts: f.pts, pr: p.ball || p.pr || .05, long: p.long || null, im: 1 / p.m, ii: 1 / (p.m * r2), e: p.e ?? .2, mu: p.mu ?? .6, air: p.air || 0, calm: 0, asleep: false, y0: V.y };
        // the blow runs through the heap and fades with distance from the point of contact
        const dx = b.x - hit.x, dz = b.z - hit.z, lr = dx * hit.rx + dz * hit.rz, g = Math.exp(-Math.hypot(dx, dz) * (hit.fade ?? 1)) * hit.v * (hit.power ?? 1) * (.55 + Math.random() * .75);
        const side = (clamp(lr * 2.2, -1, 1) + rnd(.45)) * .5, up = .14 + Math.random() * .24 + (V.y - hit.y) * .12;
        b.vx = (hit.fx * .55 + hit.rx * side) * g; b.vz = (hit.fz * .55 + hit.rz * side) * g; b.vy = up * g;
        const sp = g * .9 / Math.max(.12, Math.sqrt(r2) * 3); b.wx = rnd(sp); b.wy = rnd(sp); b.wz = rnd(sp);
        set.bodies.push(b);
      });
    }
    sets.push(set); write(set); return set;
  }

  function write(set) {
    for (const b of set.bodies) { if (b.asleep && b.done) continue; b.mesh.setMatrixAt(b.i, M.compose(V.set(b.x, b.y, b.z), Q.set(b.qx, b.qy, b.qz, b.qw), S.set(1, 1, 1))); b.done = b.asleep; }
    for (const m of set.meshes) m.instanceMatrix.needsUpdate = true;
  }

  /* The gari is a wedge: one wheel at the nose, wide at the back. Low pieces pass under the deck unless a wheel meets them. */
  function meetCart(b, c) {
    const dx = b.x - c.x, dz = b.z - c.z; if (dx * dx + dz * dz > 9 || b.y - c.y > 1 || c.air) return;
    for (const L of b.long || [null]) {
      let rx = 0, ry = 0, rz = 0;
      if (L) { V.set(L, 0, 0).applyQuaternion(Q.set(b.qx, b.qy, b.qz, b.qw)); rx = V.x; ry = V.y; rz = V.z; }
      const px = dx + rx, pz = dz + rz, f = px * c.fx + pz * c.fz, r = px * c.rx + pz * c.rz, p = b.pr, top = b.y + ry + p - c.y;
      if (top > .19 && top < .95) {
        const t = clamp(f / 1.02, 0, 1), w = lerp(.62, .12, t) + p;
        if (f < 1.04 + p && f > -.55 && Math.abs(r) < w) {
          const sd = Math.abs(r) < .02 ? (Math.random() < .5 ? -1 : 1) : Math.sign(r), nr = .82 * sd, nf = .52, nu = .24;
          if (push(b, rx, ry, rz, c.rx * nr + c.fx * nf, nu, c.rz * nr + c.fz * nf, .15, c.vx, 0, c.vz) > 0) { b.asleep = false; b.calm = 0; }
          const o = Math.min(.05, w - Math.abs(r)) * sd * .6; b.x += c.rx * o; b.z += c.rz * o; b.asleep = b.done = false; continue;
        }
      }
      for (const [wf, wr] of [[.87, 0], [-.38, -.6], [-.38, .6]]) {
        const a = f - wf, l = r - wr;
        if (Math.abs(a) < .15 + p && Math.abs(l) < .06 + p && Math.abs(c.v) > .2) {
          const sd = l < 0 ? -1 : 1; b.asleep = b.done = false; b.calm = 0;
          push(b, rx, ry, rz, c.rx * sd * .85 + c.fx * .4, .3, c.rz * sd * .85 + c.fz * .4, .1, c.vx * .8, 0, c.vz * .8);
          const o = (.06 + p - Math.abs(l)) * sd * .5; b.x += c.rx * o; b.z += c.rz * o; c.bump = Math.max(c.bump || 0, Math.min(1, .12 / b.im));
        }
      }
    }
  }

  function step(dt, cart) {
    for (let k = sets.length - 1; k >= 0; k--) {
      const set = sets[k], B = set.bodies;
      if (cart.z - set.z < -16) { for (const m of set.meshes) { host.remove(m); m.dispose(); } sets.splice(k, 1); continue; }
      let live = false; const near = Math.abs(cart.z - set.z) < 9;
      const n = Math.max(1, Math.ceil(dt / .009)), h = dt / n, cx = cart.x, cz = cart.z;
      for (let q = 0; q < n; q++) {
        const lag = dt - h * (q + 1); cart.x = cx - cart.vx * lag; cart.z = cz - cart.vz * lag;
        for (let i = 0; i < B.length; i++) {
          const b = B[i]; if (near) meetCart(b, cart); if (b.asleep) continue; live = true;
          b.vy -= G * h; if (b.air) { const d = 1 - Math.min(.5, b.air * h); b.vx *= d; b.vy *= d; b.vz *= d; b.wx *= d; b.wy *= d; b.wz *= d; }
          b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
          const { qx, qy, qz, qw, wx, wy, wz } = b, H = h * .5;
          b.qx += H * (wx * qw + wy * qz - wz * qy); b.qy += H * (wy * qw + wz * qx - wx * qz); b.qz += H * (wz * qw + wx * qy - wy * qx); b.qw -= H * (wx * qx + wy * qy + wz * qz);
          const l = 1 / Math.hypot(b.qx, b.qy, b.qz, b.qw); b.qx *= l; b.qy *= l; b.qz *= l; b.qw *= l;
          const g = roadGround(b.x, b.z) + .012;
          if (b.ball) { if (b.y - b.ball < g) { touchGround(b, 0, -b.ball, 0, g - b.y + b.ball); const f = 1 - .5 * h; b.vx *= f; b.vz *= f; b.wx *= f; b.wy *= f; b.wz *= f; } }
          else if (b.y < g + 1.6) {
            const x = b.qx, y = b.qy, z = b.qz, w = b.qw;
            const m0 = 1 - 2 * (y * y + z * z), m1 = 2 * (x * y - w * z), m2 = 2 * (x * z + w * y), m3 = 2 * (x * y + w * z), m4 = 1 - 2 * (x * x + z * z), m5 = 2 * (y * z - w * x), m6 = 2 * (x * z - w * y), m7 = 2 * (y * z + w * x), m8 = 1 - 2 * (x * x + y * y);
            let on = 0;
            for (const p of b.pts) { const ry = m3 * p[0] + m4 * p[1] + m5 * p[2], pen = g - b.y - ry; if (pen > 0) { on++; touchGround(b, m0 * p[0] + m1 * p[1] + m2 * p[2], ry, m6 * p[0] + m7 * p[1] + m8 * p[2], pen); } }
            if (on) { const f = 1 - 1.6 * h; b.wx *= f; b.wy *= f; b.wz *= f; }
          }
        }
        if (live && B.length < 90) for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { // pieces knock into each other
          const a = B[i], b = B[j]; if (a.asleep && b.asleep || a.air || b.air) continue;
          const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, R = a.pr + b.pr, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= R * R || d2 < 1e-8) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz, im = a.im + b.im, o = (R - d) * .4 / im;
          a.x -= nx * o * a.im; a.y -= ny * o * a.im; a.z -= nz * o * a.im; b.x += nx * o * b.im; b.y += ny * o * b.im; b.z += nz * o * b.im;
          if (vn < 0) { const J = -1.25 * vn / im; a.vx -= nx * J * a.im; a.vy -= ny * J * a.im; a.vz -= nz * J * a.im; b.vx += nx * J * b.im; b.vy += ny * J * b.im; b.vz += nz * J * b.im; if (vn < -.4) { a.asleep = b.asleep = a.done = b.done = false; a.calm = b.calm = 0; } }
        }
      }
      cart.x = cx; cart.z = cz;
      for (const b of B) if (!b.asleep) {
        if (!Number.isFinite(b.x + b.y + b.z + b.qx)) { b.asleep = true; b.x = b.z = 0; b.y = -50; b.qx = b.qy = b.qz = 0; b.qw = 1; continue; }
        const e = b.vx * b.vx + b.vy * b.vy + b.vz * b.vz + (b.wx * b.wx + b.wy * b.wy + b.wz * b.wz) * .02;
        b.calm = e < .035 ? b.calm + dt : 0; if (b.calm > .35) { b.asleep = true; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; }
      }
      if (live) write(set);
    }
  }
  return {
    spill, step, sets, init(scene) { host = scene; }, warm(pieces) { for (const p of pieces) once('piece:' + p.k, () => p.b().geo()); },
    clear() { for (const s of sets) for (const m of s.meshes) { host.remove(m); m.dispose(); } sets.length = 0; }
  };
})();

/* ---------- soft ground ---------- */
const FIELD = { // what each kind is made of
  puddle: { water: 1, deep: .07, cell: .062, low: '#6b5539', top: '#6f6a55', bed: '#3f2d1b' },
  flood: { water: 1, deep: .1, cell: .105, low: '#75674c', top: '#5f6355', bed: '#40362a' },
  sand: { cell: .085, low: '#a98a56', top: '#e2c58c', slope: .62 },
  grain: { cell: .085, low: '#b8852f', top: '#f0c75f', slope: .5 }
};
const fieldMat = {
  water: new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, depthWrite: false, specular: 0xffffff, shininess: 140, reflectivity: .5, combine: THREE.MixOperation, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }),
  bed: new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
  soil: new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
};
// Look straight down and you see the muddy bed; look along the surface and you see the sky.
fieldMat.water.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <envmap_fragment>', 'specularStrength *= .1 + 1.5 * pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 3.2);\n#include <envmap_fragment>'); };
class Field {
  constructor(kind, s, u, W, L) {
    const F = this.F = FIELD[kind], nx = this.nx = Math.round(W / F.cell) + 1, nz = this.nz = Math.round(L / (F.cell * (kind === 'flood' ? 1.3 : 1))) + 1, N = nx * nz;
    Object.assign(this, { kind, s, u, W, L, dx: W / (nx - 1), dz: L / (nz - 1), h: new Float32Array(N), v: new Float32Array(N), m: new Float32Array(N), live: 0 });
    const seed = s * 1.7, pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 4), idx = [], bed = F.water ? new Float32Array(N * 4) : null, bc = F.bed && C(F.bed);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = (i / (nx - 1) - .5) * 2, z = (j / (nz - 1) - .5) * 2, a = Math.atan2(z, x), S = s + z * L / 2;
      const r = Math.hypot(x, z) * (1 + .1 * Math.sin(a * 3 + seed) + .06 * Math.sin(a * 5 + seed * 2) + .03 * Math.sin(a * 11 + seed));
      const flat = Math.max(Math.abs(z) + .05 * Math.sin(x * 7 + seed) + .04 * Math.sin(x * 17), Math.abs(x) * .98);
      if (F.water) { this.m[k] = kind === 'flood' ? smooth(1, .72, flat) : smooth(.98, .55, r); if (!i || !j || i === nx - 1 || j === nz - 1) this.m[k] = 0; const o = kind === 'flood' ? smooth(1, .85, flat) * .75 : smooth(1.12, .86, r) * .95; bed.set([bc.r, bc.g, bc.b, i && j && i < nx - 1 && j < nz - 1 ? o : 0], k * 4); }
      else if (kind === 'sand') this.h[k] = .58 * Math.max(0, 1 - r * 1.04) * (1 + .1 * Math.sin(x * 9 + seed) * Math.cos(z * 8));
      else this.h[k] = (.03 + .022 * Math.abs(Math.sin(x * 15))) * smooth(1, .88, Math.max(Math.abs(x), Math.abs(z)) + .03 * Math.sin(a * 9 + seed));
      pos[k * 3] = roadX(S) - roadX(s) + x * W / 2; pos[k * 3 + 2] = -z * L / 2; nor[k * 3 + 1] = 1;
      if (i && j) { const q = k - nx; idx.push(q - 1, q, k - 1, q, k, k - 1); }
    }
    this.y0 = Float32Array.from({ length: nz }, (_, j) => roadY(s + (j / (nz - 1) - .5) * L) - roadY(s) + .012);
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setIndex(idx);
    this.mesh = new THREE.Group(); this.mesh.position.set(roadX(s) + u, roadY(s), -s);
    if (bed) {
      const p = pos.slice(); for (let k = 0; k < N; k++) p[k * 3 + 1] = this.y0[k / nx | 0];
      const bg = this.bedGeo = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(p, 3)); bg.setAttribute('normal', new THREE.BufferAttribute(nor.slice(), 3)); bg.setAttribute('color', new THREE.BufferAttribute(bed, 4)); bg.setIndex(idx);
      const bm = new THREE.Mesh(bg, fieldMat.bed); bm.receiveShadow = true; bm.renderOrder = 2; this.mesh.add(bm);
    }
    const m = new THREE.Mesh(g, F.water ? fieldMat.water : fieldMat.soil); m.receiveShadow = true; m.renderOrder = 2.5; this.mesh.add(m);
    this.cl = C(F.low); this.ct = C(F.top); this.draw();
  }
  at(u, s) { // water depth or heap height at a place on the road
    const i = Math.round((u - this.u) / this.dx + (this.nx - 1) / 2), j = Math.round((s - this.s) / this.dz + (this.nz - 1) / 2);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return 0; const k = j * this.nx + i; return this.F.water ? this.F.deep * this.m[k] : this.h[k];
  }
  /* wheels: [{u, s, r}] with r the half width of the lane each one clears */
  press(wheels, speed, dt) {
    const { nx, nz, dx, dz, h, v, m, F } = this, sp = Math.min(speed, 16);
    for (const w of wheels) {
      const cu = (w.u - this.u) / dx + (nx - 1) / 2, cs = (w.s - this.s) / dz + (nz - 1) / 2, R = Math.max(w.r, dx * .8), A = Math.max(.2, dz * 1.1), far = R + (F.water ? .3 : .2);
      const i0 = Math.max(0, Math.floor(cu - far / dx)), i1 = Math.min(nx - 1, Math.ceil(cu + far / dx)), j0 = Math.max(0, Math.floor(cs - .42 / dz)), j1 = Math.min(nz - 1, Math.ceil(cs + .36 / dz));
      if (i0 > i1 || j0 > j1) continue; this.live = 4; let vol = 0; const rim = [];
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * nx + i, a = Math.abs(i - cu) * dx, b = (j - cs) * dz;
        if (F.water) { // part the water down to the bed and pile it up on both sides
          if (m[k] <= 0) continue;
          if (a < R && Math.abs(b) < A) { h[k] = Math.min(h[k], -F.deep * m[k]); v[k] = 0; }
          else if (a < far && b > -.42 && b < .3) h[k] = Math.max(h[k], Math.min(.2, .016 * sp) * (1 - (a - R) / (far - R)) * Math.min(1, m[k] * 2));
        } else if (a < R && Math.abs(b) < A) { const cut = Math.max(0, h[k] - (w.floor || .003)); h[k] -= cut; vol += cut; }
        else if (a >= R && a < far && b > -.12) rim.push(k);
      }
      if (vol && rim.length) for (const k of rim) h[k] += vol * .82 / rim.length;
    }
  }
  step(dt) {
    if (this.live <= 0) return; this.live -= dt; const { nx, nz, dx, dz, h, v, m, F } = this;
    if (F.water) {
      const c = 1.5, n = Math.max(1, Math.ceil(dt * Math.sqrt(c * (1 / dx / dx + 1 / dz / dz)) * 1.15)), q = dt / n, ax = c / dx / dx, az = c / dz / dz, damp = 1 - 1.7 * q;
      for (let r = 0; r < n; r++) {
        for (let j = 1; j < nz - 1; j++) for (let k = j * nx + 1, e = k + nx - 2; k < e; k++) if (m[k] > 0) v[k] = (v[k] + ((h[k - 1] + h[k + 1] - 2 * h[k]) * ax + (h[k - nx] + h[k + nx] - 2 * h[k]) * az) * q) * damp;
        for (let k = 0; k < h.length; k++) if (m[k] > 0) h[k] = clamp(h[k] + v[k] * q, -F.deep * m[k], .24);
      }
    } else for (let r = 0; r < 3; r++) for (let j = 1; j < nz - 1; j++) for (let k = j * nx + 1, e = k + nx - 2; k < e; k++) for (const [o, l] of [[1, dx], [nx, dz]]) { // slide down to the angle of rest
      const d = h[k] - h[k + o], x = Math.abs(d) - F.slope * l; if (x > 0) { const t = x * .3 * Math.sign(d); h[k] -= t; h[k + o] += t; }
    }
    this.draw();
  }
  draw() {
    const { nx, nz, dx, dz, h, v, m, F, cl, ct, y0 } = this, p = this.geo.attributes.position.array, n = this.geo.attributes.normal.array, c = this.geo.attributes.color.array;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, d = F.water ? F.deep * m[k] + h[k] : h[k]; p[k * 3 + 1] = y0[j] + Math.max(0, d);
      const l = h[i ? k - 1 : k], r = h[i < nx - 1 ? k + 1 : k], a = h[j ? k - nx : k], b = h[j < nz - 1 ? k + nx : k], gx = (l - r) / (2 * dx), gz = (b - a) / (2 * dz), q = 1 / Math.sqrt(gx * gx + gz * gz + 1);
      n[k * 3] = gx * q; n[k * 3 + 1] = q; n[k * 3 + 2] = gz * q;
      let t, w = 0; if (F.water) { t = clamp(d / F.deep, 0, 1); w = clamp((h[k] - .03) * 8 + (Math.abs(v[k]) - .5) * .5, 0, .9); } else t = clamp(.35 + d * (this.kind === 'sand' ? 1.3 : 12), 0, 1) * (.86 + .14 * Math.sin(i * 12.9 + j * 78.2));
      c[k * 4] = lerp(lerp(cl.r, ct.r, t), 1, w); c[k * 4 + 1] = lerp(lerp(cl.g, ct.g, t), 1, w); c[k * 4 + 2] = lerp(lerp(cl.b, ct.b, t), 1, w); c[k * 4 + 3] = F.water ? smooth(0, .035, d) * .88 : smooth(.001, .012, d);
    }
    for (const a of ['position', 'normal', 'color']) this.geo.attributes[a].needsUpdate = true;
  }
  dispose() { this.geo.dispose(); if (this.bedGeo) this.bedGeo.dispose(); }
}

/* ---------- sheets of water ---------- */
function makeSpray(scene) {
  const LINES = 6, COLS = 44, ROWS = 7, LIFE = .8, N = LINES * COLS * ROWS, pos = new Float32Array(N * 3), col = new Float32Array(N * 4), idx = [], g = new THREE.BufferGeometry(), lines = Array.from({ length: LINES }, () => []);
  for (let l = 0; l < LINES; l++) for (let c = 1; c < COLS; c++) for (let r = 1; r < ROWS; r++) { const a = (l * COLS + c) * ROWS + r, b = a - ROWS; idx.push(a, a - 1, b, b, a - 1, b - 1); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; scene.add(m);
  const tint = C('#eef6f6');
  return {
    emit(l, x, y, z, ox, oz, fx, fz, k) { const L = lines[l]; L.unshift({ x, y, z, ox, oz, fx, fz, k: k * (.82 + Math.random() * .36), t: 0, cut: !L[0] || L[0].t > .07 }); if (L.length > COLS) L.pop(); },
    clear() { lines.forEach(l => l.length = 0); m.visible = false; },
    tick(dt) {
      let any = false;
      lines.forEach((L, l) => {
        while (L.length && L[L.length - 1].t > LIFE) L.pop();
        for (let c = 0; c < COLS; c++) {
          const q = L[c]; if (q) { q.t += dt; any = true; } const gone = !q || q.cut || c === L.length - 1;
          for (let r = 0; r < ROWS; r++) {
            const i = (l * COLS + c) * ROWS + r;
            if (!q) { const p = i - ROWS; if (c) pos.copyWithin(i * 3, p * 3, p * 3 + 3); else pos.fill(0, i * 3, i * 3 + 3); col[i * 4 + 3] = 0; continue; }
            const t = q.t, out = (.35 + .62 * r) * q.k * t * (1 - .35 * t), up = (.55 + .62 * r) * q.k * t - 4.6 * t * t, f = 1.1 * q.k * t;
            pos[i * 3] = q.x + q.ox * (.05 + out) + q.fx * f; pos[i * 3 + 1] = q.y + Math.max(.015, .03 + up); pos[i * 3 + 2] = q.z + q.oz * (.05 + out) + q.fz * f;
            col[i * 4] = tint.r; col[i * 4 + 1] = tint.g; col[i * 4 + 2] = tint.b; col[i * 4 + 3] = gone ? 0 : (.9 - .5 * Math.abs(Math.sin(c * 2.7 + r * 1.9 + l))) * (1 - t / LIFE) * (1 - (r / ROWS) ** 2 * .75) * (up > -.02 ? 1 : .2);
          }
        }
      });
      m.visible = any; if (any) { g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; }
    }
  };
}

/* ---------- wheel tracks ---------- */
function makeTracks(scene) {
  const N = 420, pos = new Float32Array(N * 12), col = new Float32Array(N * 16), idx = [], g = new THREE.BufferGeometry(); let k = 0; const last = [null, null, null], c = new THREE.Color();
  for (let i = 0; i < N; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.frustumCulled = false; m.renderOrder = 1.5; scene.add(m);
  return {
    mark(w, x, z, hex, alpha) {
      const p = last[w]; if (alpha < .02) { last[w] = null; return; }
      if (!p) { last[w] = { x, z, a: 0 }; return; } if ((x - p.x) ** 2 + (z - p.z) ** 2 < .03) return;
      const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz), nx = -dz / l * .045, nz = dx / l * .045, y = roadGround(x, z) + .018, y0 = roadGround(p.x, p.z) + .018;
      pos.set([p.x - nx, y0, p.z - nz, p.x + nx, y0, p.z + nz, x - nx, y, z - nz, x + nx, y, z + nz], k * 12); c.copy(C(hex)); for (let i = 0; i < 4; i++) col.set([c.r, c.g, c.b, i < 2 ? p.a : alpha], (k * 4 + i) * 4);
      last[w] = { x, z, a: alpha }; k = (k + 1) % N; g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    },
    clear() { col.fill(0); last.fill(null); g.attributes.color.needsUpdate = true; }
  };
}
