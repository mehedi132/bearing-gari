'use strict';
/* world.js: the road, the fields and the village. Everything is addressed by
   s (metres along the road) and u (metres right of the road's middle). */

const CHUNK = 40, ROAD_HALF = 4.1, REGION = 320;
const PLACES = {
 village: { city: false, name: 'Village', regions: [
  { id: 'village', bn: 'পাড়া', en: 'Through the village' },
  { id: 'paddy', bn: 'ধানখেত', en: 'Paddy fields' },
  { id: 'pond', pond: true, bn: 'পুকুরপাড়', en: 'Along the pond' },
  { id: 'bamboo', bn: 'বাঁশবাগান', en: 'Bamboo grove' },
  { id: 'mustard', bn: 'সরিষাখেত', en: 'Mustard fields' }
 ] },
 dhaka: { city: true, name: 'Dhaka city', regions: [
  { id: 'old', bn: 'পুরান ঢাকা', en: 'Old Dhaka' },
  { id: 'metro', bn: 'মেট্রোরেলের পাশে', en: 'Beside the metro rail' },
  { id: 'office', bn: 'মতিঝিল', en: 'Motijheel' },
  { id: 'lake', pond: true, bn: 'হাতিরঝিল', en: 'Hatirjheel' },
  { id: 'green', bn: 'ধানমন্ডি', en: 'Dhanmondi' }
 ] }
};
let PLACE = PLACES.village;
const regionIndex = s => Math.max(0, Math.floor(s / REGION));
const regionOf = s => PLACE.regions[regionIndex(s) % PLACE.regions.length], regionAt = s => regionOf(s).id;

/* road shape */
const roadX = s => 14 * Math.sin(s / 70) + 6 * Math.sin(s / 33 + 1) - 6 * Math.sin(1);
const roadSlope = s => .2 * Math.cos(s / 70) + 6 / 33 * Math.cos(s / 33 + 1);
const roadBend = s => -14 / 4900 * Math.sin(s / 70) - 6 / 1089 * Math.sin(s / 33 + 1);
const roadY = s => .2 * Math.sin(s / 17) + .1 * Math.sin(s / 7.3);
const roadYaw = s => -Math.atan(roadSlope(s));
function pondAt(s) {
  const i = regionIndex(s); if (!regionOf(s).pond || s < 0) return 0;
  const k = s - i * REGION; return smooth(4, 26, k) * (1 - smooth(REGION - 26, REGION - 4, k));
}
function groundY(s, u) {
  const a = Math.abs(u);
  if (PLACE.city) { // flat streets with a kerb; only the lake drops away
    const p = pondAt(s), y = roadY(s) + (a > 4.95 ? .16 : 0); if (!p || a < 8.7) return y;
    return lerp(y, -.95, smooth(8.7, 11, a) * p) - 1.5 * p * smooth(10.5, 13, a) * (1 - smooth(46, 52, a));
  }
  let y = lerp(roadY(s), -.95, smooth(4.9, 8.5, a));
  if (a > 10) y -= 1.5 * pondAt(s) * smooth(10, 13, a) * (1 - smooth(42, 48, a));
  return y;
}

/* ---------- painted textures ---------- */
function tileNoise(cells, seed) {
  const r = rng(seed), g = new Float32Array(cells * cells).map(() => r());
  return (x, y) => { // x, y in 0..1, repeats
    x = (x % 1 + 1) % 1 * cells; y = (y % 1 + 1) % 1 * cells;
    const i = x | 0, j = y | 0, fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), i1 = (i + 1) % cells, j1 = (j + 1) % cells;
    return lerp(lerp(g[j * cells + i], g[j * cells + i1], u), lerp(g[j1 * cells + i], g[j1 * cells + i1], u), v);
  };
}
function canvasTex(w, h, paint, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.encoding = THREE.sRGBEncoding; return t;
}
// Raw earth: pale wheel ruts, a worn grassy middle, ragged edges, pebbles and hoof marks.
function roadTexture() {
  const W = 1024, H = 1024, big = tileNoise(5, 1), mid = tileNoise(18, 2), fine = tileNoise(90, 3), grit = tileNoise(330, 4);
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  return canvasTex(W, H, ctx => {
    const im = ctx.createImageData(W, H), d = im.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const fx = x / W, fy = y / H, u = (fx - .5) * 10.4, au = Math.abs(u), n1 = big(fx, fy), n2 = mid(fx, fy), n3 = fine(fx, fy), n4 = grit(fx, fy);
      let c = mix([176, 134, 88], [214, 175, 124], n1 * .5 + n2 * .5);
      const wob = (n2 - .5) * .35, rut = Math.exp(-(((au - 1.45 + wob) / .42) ** 2)), lip = Math.exp(-(((au - 2.05 + wob) / .16) ** 2)) + Math.exp(-(((au - .86 + wob) / .14) ** 2));
      c = mix(c, [231, 199, 152], rut * .75); c = mix(c, [146, 106, 66], lip * .38 * (.5 + n3));
      const mg = smooth(.5, .78, n2 * .55 + n3 * .3 + .42 * Math.exp(-((u / .55) ** 2)) - .12); // grass in the middle
      c = mix(c, [142, 146, 74], mg * .75 * Math.exp(-((u / .7) ** 2)));
      const eg = smooth(3.4, 4.9, au + (n2 - .5) * 1.5 + (n3 - .5) * .7);
      c = mix(c, [131, 142, 66], eg * .8);
      const g = (n4 - .5) * 34 + (n3 - .5) * 22, i = (y * W + x) * 4;
      d[i] = c[0] + g; d[i + 1] = c[1] + g * .95; d[i + 2] = c[2] + g * .85;
      d[i + 3] = 255 * (1 - smooth(4.35, 4.95, au + (n2 - .5) * .9 + (n3 - .5) * .5));
    }
    ctx.putImageData(im, 0, 0);
    const r = rng(8);
    for (let i = 0; i < 620; i++) { // pebbles
      const x = r() * W, y = 12 + r() * (H - 24), k = 1 + r() * r() * 5;
      ctx.fillStyle = 'rgba(80,54,30,.45)'; ctx.beginPath(); ctx.ellipse(x + 1.5, y + 1.5, k, k * .75, r(), 0, TAU); ctx.fill();
      ctx.fillStyle = r() < .3 ? '#b5583a' : r() < .5 ? '#e6cfa6' : '#a58058'; ctx.beginPath(); ctx.ellipse(x, y, k, k * .75, r(), 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(96,64,34,.32)';
    for (let i = 0; i < 34; i++) { // dry cracks
      let x = 160 + r() * 700, y = 60 + r() * 900, a = r() * TAU; ctx.lineWidth = 1 + r() * 1.4; ctx.beginPath(); ctx.moveTo(x, y);
      for (let j = 0; j < 6; j++) { a += (r() - .5) * 1.5; x += Math.cos(a) * 12; y += Math.sin(a) * 9; ctx.lineTo(x, y); } ctx.stroke();
    }
    for (let i = 0; i < 26; i++) { // hoof marks
      const x = 380 + r() * 270, y = 30 + r() * 960; ctx.fillStyle = 'rgba(110,74,40,.3)';
      for (const k of [-4, 4]) { ctx.beginPath(); ctx.ellipse(x + k, y, 3.2, 8, k * .04, 0, TAU); ctx.fill(); }
    }
  });
}
function skyTexture() {
  return canvasTex(2048, 1024, (ctx, W, H) => {
    const g = ctx.createLinearGradient(0, 0, 0, H * .52);
    g.addColorStop(0, '#2f86c9'); g.addColorStop(.5, '#58ace0'); g.addColorStop(.82, '#a9d8ea'); g.addColorStop(1, '#ecefdf');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#ecefdf'; ctx.fillRect(0, H * .5, W, H);
    const r = rng(21);
    for (let i = 0; i < 26; i++) { // clouds
      const cx0 = r() * W, cy = H * (.24 + r() * .2), k = .5 + r() * 1.1;
      for (let j = 0; j < 16; j++) {
        const x = cx0 + (r() - .5) * 230 * k, y = cy + (r() - .6) * 34 * k, q = (22 + r() * 38) * k * (1 - Math.abs(x - cx0) / (170 * k));
        if (q < 4) continue;
        for (const X of [x, x - W, x + W]) { const c = ctx.createRadialGradient(X, y - q * .2, 0, X, y, q); c.addColorStop(0, 'rgba(255,255,255,.55)'); c.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = c; ctx.fillRect(X - q, y - q, q * 2, q * 2); }
      }
    }
    for (const [col, base, amp, seed] of [['#c3d6c2', 0, 24, 5], ['#a3bf9c', 5, 17, 9]]) { // far tree line
      const q = rng(seed); ctx.fillStyle = col; const y0 = H * .5 + base;
      for (let x = -40; x < W + 40; x += 9) { const h = amp * (.45 + .55 * Math.sin(x * TAU / W * 7 + seed) ** 2) * (.7 + q() * .5); ctx.beginPath(); ctx.ellipse(x, y0, 13, h, 0, 0, TAU); ctx.fill(); }
      for (let i = 0; i < 46; i++) {
        const x = q() * W, h = amp * (1.5 + q() * .9); ctx.fillRect(x, y0 - h, 1.8, h);
        ctx.lineWidth = 2; ctx.strokeStyle = col;
        for (let a = 0; a < 8; a++) { ctx.beginPath(); ctx.moveTo(x, y0 - h); ctx.quadraticCurveTo(x + Math.cos(a / 8 * TAU) * 8, y0 - h - 6, x + Math.cos(a / 8 * TAU) * 14, y0 - h + 2 + Math.sin(a / 8 * TAU) * 5); ctx.stroke(); }
      }
    }
  });
}

/* ---------- world ---------- */
function makeWorld(scene) {
  const roadTex = roadTexture(); roadTex.wrapT = THREE.RepeatWrapping; roadTex.anisotropy = 8;
  const gritTex = canvasTex(256, 256, (ctx, W, H) => {
    const a = tileNoise(9, 31), b = tileNoise(60, 32), im = ctx.createImageData(W, H);
    for (let i = 0; i < W * H; i++) { const x = (i % W) / W, y = (i / W | 0) / H, v = 190 + a(x, y) * 40 + b(x, y) * 40; im.data.set([v, v, v, 255], i * 4); }
    ctx.putImageData(im, 0, 0);
  }, false);
  gritTex.wrapS = gritTex.wrapT = THREE.RepeatWrapping; gritTex.anisotropy = 4;
  const landMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: gritTex });
  const roadMat = new THREE.MeshLambertMaterial({ map: roadTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const waterMat = new THREE.MeshPhongMaterial({ color: C('#4f8f80'), specular: 0xd8f0ee, shininess: 60, transparent: true, opacity: .9 });
  const wireMat = new THREE.LineBasicMaterial({ color: C('#4a4a46') });

  /* instanced scenery: name: [material, most copies, casts shadow] */
  const kinds = {}, signMat = new THREE.MeshLambertMaterial();
  signMat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
    vUv.y = (vUv.y + floor(mod(abs(instanceMatrix[3].x * 7.31 + instanceMatrix[3].z * 3.17), ${SHOP_SIGNS.length}.))) / ${SHOP_SIGNS.length}.;`); }; // each sign picks its own shop name
  const spec = { coconut: ['leaf', 90, 1], datepalm: ['leaf', 60, 1], banana: ['leaf', 90, 1], mango: ['solid', 80, 1], bamboo: ['leaf', 90, 1], bush: ['solid', 160, 1], grass: ['leaf', 1300, 0], drygrass: ['leaf', 900, 0], paddy: ['leaf', 3400, 0], mustard: ['leaf', 3400, 0], lily: ['leaf', 420, 0], haystack: ['leaf', 40, 1], tinhouse: ['solid', 40, 1], mudhouse: ['solid', 40, 1], stall: ['solid', 20, 1], tubewell: ['solid', 20, 1], clothes: ['solid', 30, 1], fence: ['solid', 90, 1], pole: ['solid', 20, 1], boat: ['solid', 20, 1], scarecrow: ['solid', 20, 1], villager: ['solid', 40, 1], villager2: ['solid', 40, 1], cheerkid: ['solid', 50, 1] };
  const citySpec = { oldhouse: ['solid', 40], shops: ['solid', 40], flat: ['solid', 40], tower: ['solid', 60], mosque: ['solid', 14], site: ['solid', 14], viaduct: ['solid', 40], pillar: ['solid', 24, 1], footbridge: ['solid', 8, 1], lamp: ['solid', 40, 1], krishna: ['solid', 50, 1], rickshawp: ['both', 40, 1], cngp: ['both', 30, 1], fruitcart: ['both', 24, 1], officeman: ['solid', 50, 1], curba: ['solid', 180], curbb: ['solid', 180], railing: ['solid', 180], shaplaf: ['solid', 3, 1], sign: ['sign', 160] };
  const tinted = {}; // tinted copies need a material of their own
  function makeKind(k) {
    const city = citySpec[k], [mat, n, sh] = city || spec[k], m = new THREE.InstancedMesh(k === 'sign' ? new THREE.PlaneGeometry(2.6, .65) : (city ? CITYSCAPE : SCENERY)[k]().geo(), mat === 'sign' ? signMat : TINTS[k] ? tinted[mat] || (tinted[mat] = MAT[mat].clone()) : MAT[mat], n);
    m.count = 0; m.frustumCulled = false; m.castShadow = !!sh; m.receiveShadow = true; m.userData.max = n;
    if (TINTS[k]) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
    kinds[k] = m; scene.add(m);
  }
  Object.keys(spec).forEach(makeKind);

  /* The city is built in small steps while the title screen waits, or at once if it is chosen early. */
  const tex = { road: roadTex, land: gritTex }, repeat = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const jobs = [() => tex.asphalt = repeat(asphaltTexture()), () => tex.pave = repeat(paveTexture()), () => { signMat.map = signTexture(); signMat.map.anisotropy = 8; signMat.needsUpdate = true; }, () => tex.skyline = skylineTexture(), ...Object.keys(citySpec).map(k => () => makeKind(k)), () => { for (let i = 0; i < 4; i++) { const c = metroCar(i === 0 ? 1 : 0); c.visible = false; c.frustumCulled = false; scene.add(c); train.push(c); } }];
  const train = []; let trainS = null, trainWait = 3;
  const prepare = all => { do { const j = jobs.shift(); if (j) j(); } while (all && jobs.length); return jobs.length; };

  const colsOf = half => [...half.map(x => -x).reverse(), 0, ...half], villageCols = colsOf([4.9, 6, 7.2, 8.5, 10, 13, 20, 30, 42, 48, 70, 110]), cityCols = colsOf([4.94, 4.96, 6.8, 8.6, 9.6, 11, 13, 20, 32, 46, 52, 75, 130]);
  const rows = 20, step = CHUNK / rows, chunks = new Map();
  const shade = { verge: C('#8ba447'), slope: C('#6f9138'), village: C('#b99a62'), paddy: C('#7fae38'), pond: C('#6c7a45'), bamboo: C('#7f7c42'), mustard: C('#c9b935'), far: C('#86a650'), old: C('#b7a389'), metro: C('#b3aa9c'), office: C('#bdb6a9'), lake: C('#8aa15a'), green: C('#93a35c'), walk: C('#c9ab90'), cityfar: C('#b5ab98') };
  const speck = tileNoise(16, 77);

  function strip(us, i0, y, uv) {
    const pos = [], tex = [], idx = [], n = us.length;
    for (let r = 0; r <= rows; r++) {
      const s = i0 * CHUNK + r * step;
      us.forEach((u, c) => { pos.push(roadX(s) + u, y(s, u), -s); tex.push(...uv(s, u)); if (r && c) { const a = (r - 1) * n + c - 1; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  function buildChunk(i) {
    const ch = { i, objs: [], items: {}, tints: {} }, r = rng(i * 7919 + 17), s0 = i * CHUNK, id = regionAt(s0 + 1);
    const add = (geo, mat, shadow) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = shadow; scene.add(m); ch.objs.push(m); return m; };

    /* land */
    const city = PLACE.city, cols = city ? cityCols : villageCols;
    const land = strip(cols, i, (s, u) => groundY(s, u) - (Math.abs(u) < 5 ? .03 : 0), (s, u) => [u / 9, s / 9]);
    const k = [], col = new THREE.Color();
    for (let q = 0; q <= rows; q++) for (const u of cols) {
      const s = s0 + q * step, a = Math.abs(u), here = shade[regionAt(clamp(s, s0 + .01, s0 + CHUNK - .01))], prev = shade[regionAt(s - 14)];
      if (city) col.copy(shade.walk).lerp(here, smooth(7.5, 8.7, a)).lerp(shade.cityfar, smooth(52, 80, a));
      else col.copy(shade.verge).lerp(shade.slope, smooth(5, 7.2, a)).lerp(prev === here ? here : prev.clone().lerp(here, smooth(0, 14, s - Math.floor(s / REGION) * REGION)), smooth(8, 11, a)).lerp(shade.far, smooth(44, 80, a) * .8);
      col.multiplyScalar(.82 + .36 * speck(u / 90 + .5, s / 160)); k.push(col.r, col.g, col.b);
    }
    land.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); add(land, landMat, true);
    add(strip([-5.2, -3.5, -1.7, 0, 1.7, 3.5, 5.2], i, (s, u) => groundY(s, u) + .012, (s, u) => [u / 10.4 + .5, s / 10.4]), roadMat, true).renderOrder = 1;
    if (regionOf(s0 + 1).pond) for (const side of [-1, 1]) add(strip(side < 0 ? [-50, -30, -9] : [9, 30, 50], i, () => -1.12, (s, u) => [u, s]), waterMat, false);

    /* scenery */
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
    const put = (kind, s, u, ry = r() * TAU, k1 = 1, y = null) => {
      if (TINTS[kind]) { const c = C(TINTS[kind][r() * TINTS[kind].length | 0]); (ch.tints[kind] || (ch.tints[kind] = [])).push(c.r, c.g, c.b); }
      v1.set(roadX(s) + u, y === null ? groundY(s, u) : y, -s); q4.setFromEuler(e.set(0, ry, 0)); v2.set(k1, k1 * (.92 + r() * .16), k1);
      (ch.items[kind] || (ch.items[kind] = [])).push(...m4.compose(v1, q4, v2).elements);
    };
    const S = () => s0 + r() * CHUNK, face = (s, side) => side < 0 ? Math.PI / 2 + roadYaw(s) : -Math.PI / 2 + roadYaw(s);

    if (city) cityScenery(id, s0, r, put, S, face);
    else for (const side of [-1, 1]) {
      for (let n = 0; n < 34; n++) put('grass', S(), side * (4.5 + r() * r() * 4.6), undefined, .75 + r() * .8);
      for (let n = 0; n < 16; n++) put('drygrass', S(), side * (3.9 + r() * 1.6), undefined, .6 + r() * .7);
      for (let n = 0; n < 2; n++) put('drygrass', S(), (r() - .5) * .7, undefined, .45 + r() * .3);
      for (let n = 0; n < 3; n++) put('bush', S(), side * (6.2 + r() * 2), undefined, .6 + r() * .6);
      for (let n = 0; n < 3; n++) put(r() < .5 ? 'mango' : 'coconut', S(), side * (46 + r() * 22), undefined, 1.1 + r() * .6);

      if (id === 'village') {
        for (let n = 0; n < 3; n++) {
          const s = s0 + 6 + n * 13.3 + r() * 2, u = side * (13.5 + r() * 3);
          if (r() < .86) put(r() < .55 ? 'tinhouse' : 'mudhouse', s, u, face(s, side) + (r() - .5) * .3, 1 + r() * .15);
          put(r() < .5 ? 'banana' : 'coconut', s + 5.6, side * (9.2 + r() * 2.4), undefined, .9 + r() * .3);
          put(r() < .6 ? 'mango' : 'coconut', s + r() * 6, side * (21 + r() * 9), undefined, 1 + r() * .5);
        }
        if (r() < .6) put('haystack', S(), side * (9.8 + r() * 1.5), undefined, .85 + r() * .3);
        if (r() < .4) put('tubewell', S(), side * 9.4, face(s0, side));
        if (r() < .55) { const s = S(); put('clothes', s, side * 10, face(s, side)); }
        if (r() < .4) { const s = s0 + 12 + r() * 14; put('stall', s, side * 7.3, face(s, side), 1, groundY(s, side * 6.4) + .1); }
        for (let n = 0; n < 3; n++) { const s = S(); put('fence', s, side * 8.7, face(s, side)); }
        for (let n = 0; n < 3; n++) if (r() < .55) { const s = S(), u = side * (5.6 + r() * .9); put(r() < .62 ? 'cheerkid' : r() < .5 ? 'villager' : 'villager2', s, u, face(s, side)); }
      } else if (id === 'paddy' || id === 'mustard') {
        for (let n = 0; n < 185; n++) put(id, S(), side * (9.6 + Math.pow(r(), 1.35) * 27), undefined, .95 + r() * .4);
        for (let n = 0; n < 2; n++) if (r() < .75) put(r() < .55 ? 'datepalm' : 'coconut', S(), side * (6.8 + r() * 1.5), undefined, .85 + r() * .35);
        if (r() < .3) put('scarecrow', S(), side * (12 + r() * 6), face(s0, side), 1.1);
        if (r() < .3) { const s = S(); put('villager', s, side * (11 + r() * 8), face(s, side)); }
        if (r() < .25) put('haystack', S(), side * (17 + r() * 8));
        for (let n = 0; n < 3; n++) put(r() < .5 ? 'mango' : 'banana', S(), side * (37 + r() * 7), undefined, 1.2 + r() * .5);
      } else if (id === 'pond') {
        for (let n = 0; n < 24; n++) { const s = S(), u = side * (13.5 + r() * r() * 24); if (pondAt(s) > .9) put('lily', s, u, undefined, .9 + r() * .8, -1.11); }
        for (let n = 0; n < 3; n++) if (r() < .8) put(r() < .6 ? 'coconut' : r() < .5 ? 'datepalm' : 'banana', S(), side * (6.6 + r() * 1.8), undefined, .85 + r() * .4);
        const s = S(); if (r() < .5 && pondAt(s) > .95) put('boat', s, side * (15 + r() * 7), r() * TAU, 1.1, -1.2);
        if (r() < .3) { const t = S(); put('villager2', t, side * 8.2, face(t, side)); }
      } else {
        for (let n = 0; n < 6; n++) put('bamboo', S(), side * (7.2 + r() * 3), undefined, .85 + r() * .4);
        for (let n = 0; n < 5; n++) put(r() < .6 ? 'bamboo' : 'mango', S(), side * (12 + r() * 14), undefined, .9 + r() * .5);
        for (let n = 0; n < 5; n++) put('bush', S(), side * (8 + r() * 12), undefined, .8 + r() * .9);
        for (let n = 0; n < 2; n++) put('banana', S(), side * (9 + r() * 6), undefined, .8 + r() * .4);
      }
    }
    /* electricity poles and sagging wires on the right */
    const pu = 7.4; if (id !== 'lake') put('pole', s0, pu, roadYaw(s0));
    const pts = [];
    if (!city || id !== 'lake') for (const off of city && id === 'old' ? [-.65, -.5, -.2, 0, .2, .45, .65] : [-.65, 0, .65]) for (let n = 0; n < 10; n++) for (const t of [n / 10, (n + 1) / 10]) {
      const a = s0, b = s0 + CHUNK, y = lerp(groundY(a, pu), groundY(b, pu), t) + 6.4 - (2.4 + (city ? off * 4 : 0)) * t * (1 - t);
      pts.push(lerp(roadX(a), roadX(b), t) + pu + off, y, -lerp(a, b, t));
    }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const wires = new THREE.LineSegments(wg, wireMat); scene.add(wires); ch.objs.push(wires);
    /* distance stone every 200 m */
    if (i > 0 && i % 5 === 0) { const st = milestone(s0); st.position.set(roadX(s0) - 5, groundY(s0, -5), -s0); st.rotation.y = roadYaw(s0) + .25; scene.add(st); ch.objs.push(st); }
    return ch;
  }

  /* ---------- a Dhaka street ---------- */
  const STREET = { old: ['oldhouse', 'oldhouse', 'oldhouse', 'shops', 'oldhouse', 'mosque'], metro: ['flat', 'shops', 'tower', 'flat', 'site', 'shops'], office: ['tower', 'tower', 'tower', 'flat', 'site', 'shops'], green: ['flat', 'flat', 'flat', 'shops', 'mosque'] };
  function cityScenery(id, s0, r, put, S, face) {
    const end = s0 + CHUNK;
    for (const side of [-1, 1]) {
      const metro = id === 'metro' && side > 0, front = metro ? 14.2 : id === 'green' ? 11.5 : 8.5;
      for (let n = 0; n < 20; n++) put(n % 2 ? 'curba' : 'curbb', s0 + 1 + n * 2, side * 5.02, roadYaw(s0 + 1 + n * 2), 1, roadY(s0 + 1 + n * 2));
      if (id === 'lake') {
        for (let n = 0; n < 10; n++) { const s = s0 + 2 + n * 4; put('railing', s, side * 8.3, face(s, side)); }
        for (let n = 0; n < 3; n++) put('tower', s0 + 7 + n * 13, side * (66 + r() * 34), face(s0, side), .8 + r() * .5, -.9);
        for (let n = 0; n < 2; n++) put(r() < .5 ? 'krishna' : 'mango', S(), side * (56 + r() * 4), undefined, 1.2);
        for (let n = 0; n < 3; n++) put(r() < .5 ? 'krishna' : 'coconut', S(), side * (9.3 + r()), undefined, .8 + r() * .2); for (let n = 0; n < 16; n++) put('grass', S(), side * (8.8 + r() * 2.2));
        for (let n = 0; n < 6; n++) { const s = S(); if (pondAt(s) > .9) put('lily', s, side * (13.5 + r() * 12), undefined, 1, -1.11); } const s = S(); if (r() < .45 && pondAt(s) > .95) put('boat', s, side * (17 + r() * 10), r() * TAU, 1.3, -1.2);
      } else for (let s = s0, tries = 0; end - s > 7.4 && tries < 30; tries++) { // a wall of buildings
        const t = STREET[id][r() * STREET[id].length | 0], [w, d] = SIZE[t]; if (w > end - s || t === 'mosque' && r() < .5) continue; const c = s + w / 2, u = side * (front + d / 2);
        put(t, c, u, face(c, side), 1, groundY(c, side * front));
        const names = t === 'shops' ? [-2.62, 0, 2.62] : t === 'oldhouse' ? [-1.8, 1.8] : []; for (const o of names) put('sign', c + o, side * (front - .42), face(c, side), 1, groundY(c, side * front) + 3.05); s += w + (r() < .25 ? 1.6 : .15);
      }
      for (let n = 0; n < 2; n++) { const s = s0 + 9 + n * 20; put('lamp', s, side * 5.5, face(s, side)); }
      if (metro) { for (let n = 0; n < 4; n++) put('viaduct', s0 + 5 + n * 10, 10.2, roadYaw(s0 + 5 + n * 10), 1, 0); for (let n = 0; n < 2; n++) put('pillar', s0 + 10 + n * 20, 10.2, roadYaw(s0 + 10 + n * 20)); }
      if (id === 'green') { for (let n = 0; n < 4; n++) put(r() < .6 ? 'krishna' : 'mango', s0 + 3 + n * 10 + r() * 4, side * (7.6 + r()), undefined, .82 + r() * .25); for (let n = 0; n < 5; n++) put('bush', S(), side * (9 + r() * 2), undefined, .6 + r() * .5); for (let n = 0; n < 14; n++) put('grass', S(), side * (8.6 + r() * 2.6)); }
      else if (id !== 'lake' && r() < .5) put('mango', S(), side * 7.4, undefined, .7);
      /* the life of the footpath */
      const busy = { old: 1, metro: .8, office: .75, lake: .35, green: .5 }[id], stuff = ['rickshawp', 'rickshawp', 'cngp', 'fruitcart', 'stall'];
      for (let n = 0; n < 3; n++) if (id !== 'lake' && r() < busy * .75) { const s = s0 + 5 + n * 12 + r() * 6, t = stuff[r() * stuff.length | 0]; put(t, s, side * (t === 'stall' ? 7.4 : 6.3), t === 'stall' || t === 'fruitcart' ? face(s, side) : roadYaw(s) + (r() - .5) * .3 + (r() < .5 ? Math.PI : 0), t === 'stall' ? .9 : 1); }
      for (let n = 0; n < 7; n++) if (r() < busy) { const s = S(); put(['officeman', 'villager', 'villager2', 'cheerkid', 'officeman'][r() * 5 | 0], s, side * (5.5 + r() * 2.2), face(s, side) + (r() < .4 ? (r() - .5) * 3 : 0)); }
    }
    if ((id === 'metro' || id === 'office') && (s0 / CHUNK) % 3 === 1) put('footbridge', s0 + 21, 0, roadYaw(s0 + 21), 1, roadY(s0 + 21));
    if (id === 'office' && s0 % REGION === 160) put('shaplaf', s0 + 32, -13.5, 0, .9);
  }
  function runTrain(dt, s) {
    const show = PLACE.city && train.length && (regionAt(s) === 'metro' || regionAt(s + 150) === 'metro');
    if (!show) { train.forEach(c => c.visible = false); trainS = null; return; }
    if (trainS === null) { trainWait -= dt; if (trainWait < 0) { trainS = s + 190; trainWait = 5; } return; }
    trainS -= 17 * dt; if (trainS < s - 80) { trainS = null; train.forEach(c => c.visible = false); return; }
    train.forEach((c, i) => { const q = trainS + i * 14.2; c.visible = regionAt(q) === 'metro'; c.position.set(roadX(q) + 10.2, 9.62, -q); c.rotation.y = roadYaw(q) + Math.PI; });
  }

  function milestone(m) {
    const tex = canvasTex(128, 160, (ctx, W, H) => {
      ctx.fillStyle = '#fbf7ea'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#ffd21f'; ctx.fillRect(0, 0, W, 50);
      ctx.fillStyle = '#2a1410'; ctx.textAlign = 'center'; ctx.font = '700 44px "Baloo Da 2","Nirmala UI",sans-serif'; ctx.fillText(m.toLocaleString('bn-BD', { useGrouping: false }), W / 2, 104, 118); ctx.font = '600 26px "Baloo Da 2","Nirmala UI",sans-serif'; ctx.fillText('মিটার', W / 2, 140);
    });
    const white = new THREE.MeshLambertMaterial({ color: C('#f1ecdd') }), g = new THREE.Mesh(box(.62, .95, .2), [white, white, white, white, new THREE.MeshLambertMaterial({ map: tex }), white]);
    g.geometry.translate(0, .42, 0); g.castShadow = true; g.userData.tex = tex;
    return g;
  }

  function refresh() {
    for (const m of Object.values(kinds)) m.count = 0;
    for (const ch of chunks.values()) for (const [k, arr] of Object.entries(ch.items)) {
      const m = kinds[k], room = Math.min(arr.length / 16, m.userData.max - m.count);
      if (room <= 0) continue;
      m.instanceMatrix.array.set(room * 16 === arr.length ? arr : arr.slice(0, room * 16), m.count * 16); if (ch.tints[k]) m.instanceColor.array.set(ch.tints[k].slice(0, room * 3), m.count * 3); m.count += room;
    }
    for (const m of Object.values(kinds)) { m.instanceMatrix.needsUpdate = true; m.visible = m.count > 0; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  const scrap = ch => ch.objs.forEach(o => { scene.remove(o); o.geometry.dispose(); if (o.userData.tex) { o.userData.tex.dispose(); o.material.forEach(m => m.dispose()); } });
  function clear() { for (const ch of chunks.values()) scrap(ch); chunks.clear(); refresh(); }
  // Keep chunks from i0 to i1 alive; build at most `budget` new ones per call.
  function update(s, back, ahead, budget = 1) {
    const c = Math.floor(s / CHUNK); let dirty = false;
    for (const [i, ch] of chunks) if (i < c - back || i > c + ahead) {
      scrap(ch); chunks.delete(i); dirty = true;
    }
    for (let d = 0; d <= Math.max(back, ahead) && budget > 0; d++) for (const i of d ? [c + d, c - d] : [c]) {
      if (budget <= 0 || i < c - back || i > c + ahead || chunks.has(i)) continue;
      chunks.set(i, buildChunk(i)); budget--; dirty = true;
    }
    if (dirty) refresh();
  }

  /* sky and light */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 40, 24), new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -1; scene.add(sky);
  scene.fog = new THREE.Fog(0xffffff, 55, 225);
  const hemi = new THREE.HemisphereLight(C('#dcefff'), C('#a88a55'), .72), sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 46, bottom: -26, near: 1, far: 120 }); sun.shadow.camera.updateProjectionMatrix();
  scene.add(hemi, sun, sun.target);
  const horizon = C('#ecefdf'), skyVillage = sky.material.map, times = [ // morning, golden afternoon, dusk
    { sun: C('#fff0d2'), k: .98, h: .74, tint: C('#ffffff') },
    { sun: C('#ffd38f'), k: 1.2, h: .74, tint: C('#fff0cf') },
    { sun: C('#ffa877'), k: 1.08, h: .68, tint: C('#ffcfae') }
  ];
  function light(s, camPos, focus) {
    const t = (Math.max(0, s) / 850) % 3, a = times[t | 0], b = times[((t | 0) + 1) % 3], f = smooth(.45, 1, t % 1);
    sun.color.copy(a.sun).lerp(b.sun, f); sun.intensity = lerp(a.k, b.k, f); hemi.intensity = lerp(a.h, b.h, f);
    sky.material.color.copy(a.tint).lerp(b.tint, f); scene.fog.color.copy(horizon).multiply(sky.material.color);
    sky.position.copy(camPos); sky.position.y = camPos.y * .4;
    const px = 68 / sun.shadow.mapSize.x, py = 72 / sun.shadow.mapSize.y, a1 = focus.dot(sunX), b1 = focus.dot(sunY); // whole shadow pixels only, or every edge crawls
    sun.target.position.copy(focus).addScaledVector(sunX, Math.round(a1 / px) * px - a1).addScaledVector(sunY, Math.round(b1 / py) * py - b1); sun.position.copy(sun.target.position).add(v0);
  }
  const v0 = new THREE.Vector3(24, 30, -9), sunX = new THREE.Vector3(0, 1, 0).cross(v0).normalize(), sunY = v0.clone().cross(sunX).normalize();
  function setPlace(key) {
    if (PLACES[key].city) prepare(true); PLACE = PLACES[key]; const c = PLACE.city;
    roadMat.map = c ? tex.asphalt : tex.road; landMat.map = c ? tex.pave : tex.land; sky.material.map = c ? tex.skyline : skyVillage; horizon.copy(C(c ? '#ece6d6' : '#ecefdf'));
    hemi.color.copy(C(c ? '#e4ecf4' : '#dcefff')); hemi.groundColor.copy(C(c ? '#a99a86' : '#a88a55')); waterMat.color.copy(C(c ? '#4d8a93' : '#4f8f80')); trainS = null; train.forEach(m => m.visible = false);
    const env = c ? tex.skyline : skyVillage; let e = env.userData.env; if (!e) { e = env.userData.env = env.clone(); e.mapping = THREE.EquirectangularReflectionMapping; e.needsUpdate = true; }
    fieldMat.water.envMap = e; fieldMat.water.needsUpdate = true; clear();
  }
  return { update, light, sun, kinds, prepare, setPlace, runTrain };
}
