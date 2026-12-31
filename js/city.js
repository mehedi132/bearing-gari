'use strict';
/* city.js: Dhaka. Buildings face +z, like the village houses. */

const SHOP_SIGNS = [['ভাই ভাই স্টোর', '#c8104e', '#fff'], ['ঢাকা বিরিয়ানি হাউস', '#ffd21f', '#9c1024'], ['মায়ের দোয়া হোটেল', '#0b7468', '#fff3b0'], ['নিউ ফার্মেসি', '#f4f7f6', '#0c7a3c'], ['শাপলা টেইলার্স', '#4b2e83', '#ffe27a'], ['মোবাইল সার্ভিসিং', '#155fa8', '#fff'], ['বই বিতান', '#f3e3bd', '#7a2413'], ['পদ্মা মিষ্টান্ন ভাণ্ডার', '#d8372a', '#ffe27a'], ['চা ঘর', '#2f5d34', '#fff'], ['আলো ইলেকট্রনিক্স', '#10223f', '#6fe0ff'], ['সোনালী জুয়েলার্স', '#7a0f2b', '#ffd77a'], ['রিকশা গ্যারেজ', '#ef7d1a', '#2a1410']];

const GLASS = ['#24353b', '#5d7d86'];
function win(b, x, y, z, w, h, o = {}) {
  b.add(quad(w + .16, h + .16), o.frame || '#efe6d2', [x, y, z + .015]).add(quad(w, h), o.glass || GLASS, [x, y, z + .03]);
  if (o.arch) b.add(new THREE.CircleGeometry(w / 2 + .08, 12, 0, Math.PI), o.frame || '#efe6d2', [x, y + h / 2, z + .015]).add(new THREE.CircleGeometry(w / 2, 12, 0, Math.PI), '#2f6f5a', [x, y + h / 2, z + .03]);
  if (o.shut) for (const s of [-1, 1]) b.add(box(w * .5, h, .05), o.shut, [x + s * w * .74, y, z + .06], [0, s * -.5, 0]);
  if (o.sill) b.add(box(w + .3, .08, .24), o.frame || '#efe6d2', [x, y - h / 2 - .1, z + .1]);
}
function sideWins(b, W, y, z, w, h) { for (const s of [-1, 1]) b.add(quad(w, h), GLASS, [s * (W / 2 + .02), y, z], [0, s * Math.PI / 2, 0]); }
function balcony(b, x, y, z, w, slab, rail) {
  b.add(box(w, .12, 1), slab, [x, y, z + .5]).add(box(w, .06, .06), rail, [x, y + .95, z + .97]);
  const n = Math.round(w / .24); for (let i = 0; i <= n; i++) b.add(box(.03, .9, .03), rail, [x - w / 2 + .03 + i * (w - .06) / n, y + .5, z + .97]);
  for (const s of [-1, 1]) b.add(box(.04, .06, 1), rail, [x + s * (w / 2 - .02), y + .95, z + .5]);
}
function shopFront(b, x, z, w, i) {
  b.add(quad(w, 2.45), ['#2a211b', '#4a3a2c'], [x, 1.28, z + .02]);
  if (i % 4 === 1) { for (let k = 0; k < 9; k++) b.add(box(w, .1, .05), k % 2 ? '#8b9296' : '#a5acaf', [x, .3 + k * .26, z + .06]); return; } // shutter down
  const C1 = [['#e9862a', '#ffd21f', '#c8104e'], ['#3f8fd0', '#f4efe2', '#e8467e'], ['#7fae3a', '#d8321f', '#f0c75f']][i % 3];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 7; k++) b.add(box(w / 8, .22 + (k * 7 + r) % 3 * .06, .16), C1[(k + r) % 3], [x - w / 2 + (k + .9) * w / 7.8, .95 + r * .52, z + .1]);
  b.add(box(w * .8, .75, .5), ['#6d4a2a', '#a97843'], [x - w * .06, .4, z + .5]).add(box(w + .1, .05, 1.25), C1[2], [x, 2.62, z + .6], [.24, 0, 0]);
}
const tank = (b, x, y, z) => b.add(cyl(.7, .7, 1.3, 16), ['#1c1c1d', '#3d3d3f'], [x, y + .95, z]).add(sph(.7, 14, 8), '#333', [x, y + 1.6, z], [0, 0, 0], [1, .35, 1]).add(box(1.7, .3, 1.7), '#a79d8d', [x, y + .15, z]);

const CITYSCAPE = {
  oldhouse() { // Old Dhaka: arches, shutters, stained plaster, shops below
    const b = new Build(), W = 7.4, D = 8, F = 3.15, n = 4, H = F * n, z = D / 2, cream = '#f2e6cb';
    b.add(box(W, H, D), ['#b8936c', '#e6c79c'], [0, H / 2, 0]).add(box(W + .3, .28, D + .3), cream, [0, F - .1, 0]).add(box(W + .5, .35, D + .5), cream, [0, H, 0]);
    shopFront(b, -1.8, z, 3, 0); shopFront(b, 1.8, z, 3, 1);
    for (let f = 1; f < n; f++) { for (let i = -1; i < 2; i++) win(b, i * 2.35, f * F + 1.5, z, .95, 1.45, { arch: 1, shut: '#2f6f5a', frame: cream }); sideWins(b, W, f * F + 1.5, 0, 1, 1.4); sideWins(b, W, f * F + 1.5, 2.4, 1, 1.4); }
    balcony(b, 0, F * 2 + .06, z, W - .6, cream, '#3b2f28'); for (const x of [-3, -1, 1, 3]) b.rod([x, F * 2 + .1, z + .95], [x, F * 3 - .1, z + .95], .07, .06, cream).add(box(.2, .5, .7), cream, [x, F * 2 - .25, z + .35]);
    for (let i = 0; i < 9; i++) b.add(box(.22, .7, .22), cream, [-W / 2 + .1 + i * (W - .2) / 8, H + .5, z]); b.add(box(W + .1, .12, .3), cream, [0, H + .9, z]);
    for (const [x, y, w, h] of [[-3.2, 9, .7, 3], [1.2, 5.3, .5, 1.6], [3.1, 10.4, .6, 2.4]]) b.add(quad(w, h), '#a07c58', [x, y, z + .008]);
    tank(b, 1.6, H, -1.5); b.rod([-2.4, H, 1], [-2.4, H + 2.6, 1], .03, .02, '#666').rod([-2.9, H + 2.3, 1], [-1.9, H + 2.3, 1], .015, .015, '#666'); return b;
  },
  shops() { // two-storey market row
    const b = new Build(), W = 8, D = 7, z = D / 2; b.add(box(W, 6.4, D), ['#c9b79a', '#efe1c4'], [0, 3.2, 0]).add(box(W + .3, .3, D + .3), '#d9cbb0', [0, 6.5, 0]);
    for (let i = -1; i < 2; i++) { shopFront(b, i * 2.62, z, 2.4, i + 3); win(b, i * 2.62, 4.75, z, 1.7, 1.2, { frame: ['#c8104e', '#0b7468', '#155fa8'][i + 1] }); b.add(box(.7, .45, .4), '#e7e9e8', [i * 2.62 + .6, 3.75, z + .25]).add(cyl(.16, .16, .02, 12), '#777', [i * 2.62 + .6, 3.75, z + .46], [Math.PI / 2, 0, 0]); }
    b.add(box(3.6, 1.7, .12), '#8d9093', [0, 7.6, z - .4]).add(box(3.4, 1.5, .14), ['#ef7d1a', '#ffd21f'], [0, 7.6, z - .39]).add(box(2.2, .3, .16), '#fff', [0, 7.8, z - .39]).add(box(1.4, .2, .16), '#c8104e', [0, 7.3, z - .39]);
    tank(b, -2.4, 6.5, -1.5); return b;
  },
  flat() { // apartment block with grilled balconies
    const b = new Build(), W = 9.4, D = 9, F = 3, n = 7, H = F * n, z = D / 2;
    b.add(box(W, H - F, D), ['#cfc0ab', '#f3e8d6'], [0, F + (H - F) / 2, 0]).add(box(W - .4, F, D - 1.4), '#4c443c', [0, F / 2, -.5]).add(box(1.4, H + 1.4, .5), '#b65a3c', [0, H / 2 + .7, z + .02]);
    for (const x of [-4.3, -1.6, 1.6, 4.3]) b.add(box(.45, F, .45), '#d9cbb7', [x, F / 2, z - .3]);
    b.add(box(3, 2.1, .08), '#2d6b52', [2.9, 1.1, z - .2]); for (let i = 0; i < 9; i++) b.add(box(.05, 2.1, .1), '#8fc0a9', [1.6 + i * .33, 1.1, z - .18]);
    for (let f = 1; f < n; f++) { for (const s of [-1, 1]) { b.add(quad(2.5, 2.1), ['#33302d', '#5a5048'], [s * 2.75, f * F + 1.25, z + .02]); balcony(b, s * 2.75, f * F + .06, z, 2.7, '#e9dcc7', '#54453a'); if ((f * 3 + s) % 4 === 0) b.add(box(.8, .75, .02), ['#c8104e', '#2f8fd0', '#ffd21f'][f % 3], [s * 2.75 + .5, f * F + .75, z + 1.02]).add(box(.6, .6, .02), '#f4efe2', [s * 2.75 - .5, f * F + .8, z + 1.02]); if ((f + s) % 3 === 0) b.add(blob(.25, f), ['#2f5f22', '#76ad42'], [s * 2.75 + 1, f * F + .5, z + .6]); } sideWins(b, W, f * F + 1.6, -1.5, 1.4, 1.3); sideWins(b, W, f * F + 1.6, 2, 1.4, 1.3); if (f % 2) b.add(box(.45, .5, .8), '#e7e9e8', [W / 2 + .25, f * F + .7, .3]); }
    b.add(box(W + .2, .9, .15), '#e2d5c0', [0, H + .4, z]).add(blob(.7, 3), ['#2f5f22', '#76ad42'], [-3, H + .9, z - .8]).add(blob(.6, 5), ['#2f5f22', '#8dbb4a'], [-1.9, H + .8, z - .9]); tank(b, 2.6, H, -1); return b;
  },
  tower() { // Motijheel office block
    const b = new Build(), W = 12.5, D = 12, F = 3.1, n = 13, H = F * n, z = D / 2; b.add(box(W, H, D), ['#a7b3b6', '#dfe6e6'], [0, H / 2, 0]);
    for (let f = 1; f < n; f++) { b.add(quad(W - .8, 1.95), f % 5 ? ['#1f4a5c', '#6fb0c4'] : ['#28566a', '#9ad2de'], [0, f * F + 1.55, z + .03]); for (const s of [-1, 1]) b.add(quad(D - 1, 1.95), ['#1f4a5c', '#5f9fb4'], [s * (W / 2 + .03), f * F + 1.55, 0], [0, s * Math.PI / 2, 0]); }
    for (let i = 0; i < 8; i++) b.add(box(.22, H - F, .3), '#eef2f0', [-W / 2 + .5 + i * (W - 1) / 7, F + (H - F) / 2, z + .08]);
    b.add(box(W + .6, .5, D + .6), '#eef2f0', [0, H + .2, 0]).add(box(W - 3, 2.6, .1), ['#1a2c33', '#40606a'], [0, 1.4, z + .05]).add(box(5, .3, 2.6), '#eef2f0', [0, 3, z + 1.2]).add(box(6, 3, 5), '#c5cdcc', [0, H + 1.8, -1]).add(box(6.5, 1.6, .2), '#0b7468', [0, H + 1.4, z - .5]).add(box(4.6, .5, .24), '#fff', [0, H + 1.4, z - .5]);
    for (const x of [-2.4, 2.4]) b.rod([x, 0, z + 2.3], [x, 3, z + 2.3], .14, .14, '#c5cdcc', 10); return b.rod([2, H + 3, -1], [2, H + 9, -1], .09, .03, '#c8202c');
  },
  mosque() {
    const b = new Build(), W = 11, D = 9, z = D / 2, w = '#f6f3e8', g = '#1d7a55'; b.add(box(W, 5.6, D), ['#e3ddcb', w], [0, 2.8, 0]).add(box(W + .3, .35, D + .3), g, [0, 5.6, 0]).add(box(W + .1, .2, D + .1), g, [0, .4, 0]);
    for (let i = -2; i < 3; i++) { const k = i ? 1.3 : 1.7; b.add(quad(k + .3, 3), g, [i * 2.1, 1.9, z + .02]).add(new THREE.CircleGeometry(k / 2 + .15, 14, 0, Math.PI), g, [i * 2.1, 3.4, z + .02]).add(quad(k, 2.9), '#3b2a1e', [i * 2.1, 1.85, z + .04]).add(new THREE.CircleGeometry(k / 2, 14, 0, Math.PI), '#4b3627', [i * 2.1, 3.3, z + .04]); }
    b.add(cyl(2.3, 2.4, 1, 24), w, [0, 6.2, 0]).add(sph(2.4, 26, 16), ['#dfe9e2', '#ffffff'], [0, 7.1, 0], [0, 0, 0], [1, 1.08, 1]).rod([0, 9.4, 0], [0, 10.6, 0], .08, .03, '#e2b93b').add(tor(.24, .05, 6, 14, 4.4), '#e2b93b', [0, 10.8, 0], [0, 0, -.6]);
    for (const x of [-3.6, 3.6]) b.add(sph(1.1, 18, 12), ['#dfe9e2', '#fff'], [x, 6, .5]);
    for (const x of [-1, 1]) b.add(cyl(.5, .65, 11, 12), ['#e3ddcb', w], [x * (W / 2 - .2), 5.5, z - .2]).add(cyl(.85, .6, .4, 12), g, [x * (W / 2 - .2), 9, z - .2]).add(cyl(.42, .42, 1.6, 10), w, [x * (W / 2 - .2), 11.6, z - .2]).add(sph(.55, 14, 10), g, [x * (W / 2 - .2), 12.5, z - .2], [0, 0, 0], [1, 1.25, 1]).rod([x * (W / 2 - .2), 13, z - .2], [x * (W / 2 - .2), 14, z - .2], .05, .02, '#e2b93b'); return b;
  },
  site() { // building going up behind bamboo scaffolding
    const b = new Build(), W = 9, D = 7.5, F = 3, z = D / 2, n = 5; for (let f = 0; f <= n; f++) b.add(box(W, .28, D), '#aaa498', [0, f * F + .1, 0]);
    for (const x of [-4, 0, 4]) for (const k of [-1, 1]) b.add(box(.45, F * n + 1, .45), '#9b958a', [x, F * n / 2, k * 3.2]); for (const x of [-4, -3.7, 0, .3, 4, 3.7]) b.rod([x, F * n, 3.2], [x + .05, F * n + 1.7, 3.2], .02, .02, '#7b4a2f', 4);
    for (let i = 0; i < 8; i++) b.rod([-4.6 + i * 1.31, 0, z + .8], [-4.6 + i * 1.31 + (i % 2) * .1, F * n + 1.2, z + .8], .06, .05, i % 2 ? '#b79a4a' : '#a0853c', 5); for (let f = 0; f < 9; f++) b.rod([-4.8, 1.2 + f * 1.7, z + .84], [4.9, 1.25 + f * 1.7, z + .84], .045, .045, '#a8903f', 5);
    b.add(box(3.8, 4.4, .04), ['#1f7a55', '#3aa377'], [-2.5, 9, z + .92]).add(box(3.4, 3, .3), ['#a6452c', '#c0583b'], [2.2, 4.7, z - .4]).add(box(9.4, 2, .1), ['#8f989b', '#b9c0c1'], [0, 1, z + 1.3]); for (let i = 0; i < 16; i++) b.add(box(.12, 2, .12), '#a3abad', [-4.5 + i * .6, 1, z + 1.33]); return b;
  },
  viaduct() { const b = new Build().add(box(5, .4, 10.6), '#c9c5ba', [0, 9.4, 0]).add(cyl(2, 1.2, 10.6, 4), ['#9d998f', '#bdb9ae'], [0, 8.75, 0], [Math.PI / 2, Math.PI / 4, 0], [1, 1, .5]); for (const x of [-1, 1]) b.add(box(.2, .95, 10.6), '#d8d4c9', [x * 2.4, 9.95, 0]).add(box(.12, .14, 10.6), '#0b7468', [x * 2.45, 10.1, 0]); return b; },
  pillar() { const b = new Build().add(cyl(.72, .8, 7.6, 18), ['#a9a59b', '#cdc9be'], [0, 3.8, 0]).add(box(3.6, .8, 1.5), '#c3bfb4', [0, 7.9, 0]).add(cyl(.82, .82, .9, 18), '#ffd21f', [0, .9, 0]); for (let i = 0; i < 6; i++) b.add(box(.36, .9, .1), '#2a2623', [Math.cos(i / 6 * TAU) * .8, .9, Math.sin(i / 6 * TAU) * .8], [0, Math.PI / 2 - i / 6 * TAU, .4]); return b; },
  footbridge() {
    const b = new Build().add(box(17, .35, 2.3), '#8d9aa0', [0, 5.6, 0]).add(box(17.2, .16, 2.5), '#1f6fae', [0, 5.36, 0]); for (const z of [-1.1, 1.1]) { b.add(box(17, .08, .08), '#1f6fae', [0, 6.85, z]).add(box(17, .06, .06), '#1f6fae', [0, 6.3, z]); for (let i = 0; i < 18; i++) b.add(box(.06, 1.1, .06), '#1f6fae', [-8.4 + i * .99, 6.3, z]); }
    for (const [x, c] of [[-4, ['#c8104e', '#e8467e']], [0, ['#0b7468', '#19a08f']], [4, ['#ef7d1a', '#ffd21f']]]) b.add(box(3.4, .95, .06), c, [x, 6.3, 1.18]).add(box(2.2, .2, .08), '#fff', [x, 6.42, 1.18]).add(box(1.4, .13, .08), '#fff', [x, 6.12, 1.18]);
    for (const x of [-1, 1]) { b.rod([x * 6.3, 0, 0], [x * 6.3, 5.4, 0], .22, .22, '#8d9aa0', 12).add(box(1.4, .25, 9.6), '#98a4a9', [x * 7.7, 2.9, x * 5.4], [x * .6, 0, 0]); } return b;
  },
  lamp() { return new Build().rod([0, 0, 0], [0, 7, 0], .1, .06, '#5a6468', 10).rod([0, 6.9, 0], [0, 7.5, 1.9], .05, .04, '#5a6468').add(box(.28, .12, .7), '#e9ecea', [0, 7.52, 2.1]).add(cyl(.18, .2, .5, 10), '#5a6468', [0, .25, 0]); },
  krishna() { // krishnachura in flower
    const b = new Build().rod([0, -.2, 0], [.15, 2.7, 0], .26, .17, '#6b5a49').rod([.1, 2.2, 0], [1.6, 3.7, .4], .12, .06, '#6b5a49').rod([.1, 2.3, 0], [-1.5, 3.8, -.5], .12, .06, '#6b5a49');
    [[0, 4.5, 0, 1.6], [1.7, 4, .5, 1.25], [-1.7, 4.1, -.4, 1.3], [.4, 4, 1.4, 1.1], [-.3, 4.1, -1.5, 1.15], [.9, 4.9, -.6, 1], [-.9, 4.95, .7, 1]].forEach((p, i) => b.add(blob(p[3], i * 1.9), i % 3 === 2 ? ['#3d6b28', '#8dbb4a'] : ['#7d3a1c', '#f2502a'], p.slice(0, 3), [0, 0, 0], [1.1, .72, 1.1])); return b;
  },
  rickshawp() { const b = rickshawBody(new Build(), '#155fa8'); for (const p of RW) b.use(wheelBuild(.36), p); return b; },
  cngp() { const b = cngBody(new Build(), false); for (const p of CW) b.use(smallWheel(.22), p); return b; },
  fruitcart() {
    const b = new Build().add(box(1.9, .09, 1.1), '#91693f', [0, .82, 0]).add(box(1.94, .22, .05), '#0b7468', [0, .92, .56]).add(box(1.94, .06, .06), '#ffd21f', [0, 1.03, .57]); for (const x of [-.7, .7]) b.use(wheelBuild(.34), [x, .34, .45], [0, Math.PI / 2, 0]).use(wheelBuild(.34), [x, .34, -.45], [0, Math.PI / 2, 0]);
    [['#f0901e', -.62], ['#d8321f', 0], ['#a9c23c', .62]].forEach(([c, x]) => { for (let l = 0; l < 3; l++) for (let i = 0; i < 3 - l; i++) for (let k = 0; k < 4 - l; k++) b.add(sph(.085, 8, 6), c, [x + (i - (2 - l) / 2) * .17, .95 + l * .14, (k - (3 - l) / 2) * .17]); });
    b.rod([.85, .8, -.45], [.85, 2.5, -.45], .03, .03, '#8d9093'); const cs = ['#c8104e', '#ffd21f', '#0b7468', '#f4efe2'].map(C); return b.add(cone(1.5, .5, 16), (x, y, z) => cs[Math.floor((Math.atan2(z, x) / TAU + 1.03125) * 16) % 4], [.6, 2.6, -.2], [.08, 0, -.05]);
  },
  officeman() {
    const s = '#97633f', b = new Build(); for (const x of [-.09, .09]) b.rod([x, .06, 0], [x, .86, 0], .06, .085, '#33405a', 8).add(sph(.07, 8, 6), '#1d1816', [x, .05, .05], [0, 0, 0], [.8, .6, 1.6]);
    b.add(cap(.17, .32), '#dfeaf2', [0, 1.16, 0]).add(box(.3, .05, .24), '#2a2320', [0, .87, 0]).add(sph(.145, 14, 10), s, [0, 1.62, 0]).add(new THREE.SphereGeometry(.155, 14, 8, 0, TAU, 0, 1.6), '#1d1512', [0, 1.64, -.01], [-.35, 0, 0]).add(box(.06, .34, .02), '#c8104e', [0, 1.22, .165]);
    for (const x of [-1, 1]) b.rod([x * .19, 1.34, 0], [x * .28, .94, .04], .05, .042, '#dfeaf2').add(sph(.045, 8, 6), s, [x * .28, .9, .05]).add(sph(.018, 6, 6), '#111', [x * .05, 1.64, .135]); return b.add(box(.12, .3, .42), '#4a2f1f', [.32, .68, .05]);
  },
  curba: () => new Build().add(box(.24, .24, 1.96), '#efece2', [0, .06, 0]),
  curbb: () => new Build().add(box(.24, .24, 1.96), '#33312f', [0, .06, 0]),
  railing() { const b = new Build(); for (let i = 0; i < 5; i++) b.rod([-2 + i, 0, 0], [-2 + i, 1, 0], .04, .035, '#e9ecea', 6); for (const y of [.35, .68, 1]) b.rod([-2.02, y, 0], [2.02, y, 0], .03, .03, '#e9ecea', 6); return b; },
  shaplaf() { // the water-lily fountain of Motijheel
    const b = new Build().add(cyl(4.6, 4.8, .7, 32), '#d9cfb9', [0, .3, 0]).add(cyl(4.2, 4.2, .02, 32), '#4f9fb0', [0, .67, 0]).add(cyl(1.3, 1.7, .9, 20), '#cfc5ae', [0, .9, 0]);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 10; i++) { const a = (i + j * .5) / 10 * TAU, l = .95 - j * .3; b.add(sph(1, 10, 8), ['#ffd6e4', '#ffffff'], [Math.cos(a) * (1.5 - j * .42), 1.9 + j * .5, Math.sin(a) * (1.5 - j * .42)], [Math.sin(a) * l, 0, -Math.cos(a) * l], [.42, 1.25, .42]); }
    return b.add(sph(.6, 14, 10), '#ffd21f', [0, 2.3, 0]);
  }
};
const SIZE = { oldhouse: [7.4, 8], shops: [8, 7], flat: [9.4, 9], tower: [12.5, 12], mosque: [11, 9], site: [9.6, 7.5] };
const TINTS = { oldhouse: ['#ffffff', '#ffd9d0', '#dff0d8', '#d8e8f4', '#fff0c8'], shops: ['#ffffff', '#ffe6e0', '#e2f3ea', '#fff3cf'], flat: ['#ffffff', '#ffe3d6', '#e3eef6', '#eaf3dc', '#f6e6c8'], tower: ['#ffffff', '#e2f2ee', '#f4ead8'], rickshawp: ['#ffffff', '#fff0c0', '#d8f0ff'] };

const metroCar = nose => mesh('metro' + nose, () => {
  const b = new Build().add(box(2.7, 2.5, 13.6), ['#d5dadb', '#f7f9f8'], [0, 1.5, 0]).add(cyl(1.35, 1.35, 13.6, 18), '#e6eaea', [0, 2.65, 0], [Math.PI / 2, 0, 0], [1, 1, .35]);
  for (const s of [-1, 1]) { b.add(quad(13.4, .28), '#0c7a3c', [s * 1.36, .75, 0], [0, s * Math.PI / 2, 0]).add(quad(13.4, .14), '#d3222f', [s * 1.36, .5, 0], [0, s * Math.PI / 2, 0]); for (let i = 0; i < 6; i++) b.add(quad(1.4, .95), ['#1a282d', '#4c6a72'], [s * 1.36, 1.85, -5.2 + i * 2.1], [0, s * Math.PI / 2, 0]); }
  if (nose) b.add(sph(1.3, 18, 12), '#f7f9f8', [0, 1.45, -6.8], [0, 0, 0], [1.03, .96, .7]).add(sph(1.1, 16, 10), ['#16242a', '#3f5a62'], [0, 1.85, -7.05], [0, 0, 0], [1, .6, .7]).add(box(2.2, .2, .3), '#0c7a3c', [0, .7, -7.4]); return b;
}, MAT.solid, false);

/* ---------- painted city textures ---------- */
function asphaltTexture() { // tar patched many times, worn paint, dust along the edges, oil, manhole lids
  const W = 1024, H = 1024, big = tileNoise(6, 41), mid = tileNoise(22, 42), fine = tileNoise(110, 43), grit = tileNoise(340, 44);
  return canvasTex(W, H, ctx => {
    const im = ctx.createImageData(W, H), d = im.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const fx = x / W, fy = y / H, u = (fx - .5) * 10.4, au = Math.abs(u), a = big(fx, fy), b = mid(fx, fy), c = fine(fx, fy), g = (grit(fx, fy) - .5) * 40 + (c - .5) * 16;
      let v = 96 + a * 20 + b * 12 + 9 * Math.exp(-(((au - 1.9 + (b - .5) * .3) / .5) ** 2)), e = smooth(3.2, 4.9, au + (b - .5) * 1.4) * .75, w = 0;
      if (Math.abs(u) < .075 && fy % .25 < .14) w = .8 * smooth(.25, .5, c * .6 + b * .5); if (Math.abs(au - 4.45) < .05) w = .75 * smooth(.25, .5, c * .6 + b * .5);
      const i = (y * W + x) * 4; d[i] = lerp(lerp(v + 4, 186, e), 236, w) + g; d[i + 1] = lerp(lerp(v, 163, e), 232, w) + g; d[i + 2] = lerp(lerp(v - 5, 130, e), 214, w) + g * .95; d[i + 3] = au < 4.99 ? 255 : 0;
    }
    ctx.putImageData(im, 0, 0); const r = rng(51);
    for (let i = 0; i < 9; i++) { const x = 90 + r() * 760, y = 30 + r() * 800, w = 50 + r() * 130, h = 50 + r() * 130; ctx.fillStyle = r() < .6 ? 'rgba(52,50,48,.5)' : 'rgba(150,143,132,.35)'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = 'rgba(30,28,27,.55)'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h); }
    ctx.strokeStyle = 'rgba(38,35,32,.55)'; for (let i = 0; i < 30; i++) { let x = 60 + r() * 900, y = 70 + r() * 880, a = r() * TAU; ctx.lineWidth = 1 + r() * 1.8; ctx.beginPath(); ctx.moveTo(x, y); for (let j = 0; j < 7; j++) { a += (r() - .5) * 1.7; x += Math.cos(a) * 11; y += Math.sin(a) * 9; ctx.lineTo(x, y); } ctx.stroke(); }
    for (let i = 0; i < 9; i++) { const x = 120 + r() * 780, y = 60 + r() * 900, q = 14 + r() * 26, o = ctx.createRadialGradient(x, y, 0, x, y, q); o.addColorStop(0, 'rgba(24,22,24,.6)'); o.addColorStop(1, 'rgba(24,22,24,0)'); ctx.fillStyle = o; ctx.fillRect(x - q, y - q, q * 2, q * 2); }
    for (const [x, y] of [[330, 260], [700, 760]]) { ctx.fillStyle = '#5c5853'; ctx.beginPath(); ctx.arc(x, y, 40, 0, TAU); ctx.fill(); ctx.strokeStyle = '#3a3734'; ctx.lineWidth = 4; ctx.stroke(); ctx.lineWidth = 2; for (let k = -24; k <= 24; k += 12) { ctx.beginPath(); ctx.moveTo(x - 28, y + k); ctx.lineTo(x + 28, y + k); ctx.stroke(); } }
    for (let i = 0; i < 260; i++) { ctx.fillStyle = ['#cfc3ac', '#8f3f2a', '#d8d2c2', '#46423e'][i % 4]; const x = r() < .5 ? r() * 190 : W - r() * 190; ctx.fillRect(x, r() * H, 1 + r() * 3, 1 + r() * 3); }
  });
}
function paveTexture() {
  const a = tileNoise(8, 61), b = tileNoise(70, 62);
  return canvasTex(512, 512, (ctx, W, H) => { const im = ctx.createImageData(W, H); for (let i = 0; i < W * H; i++) { const x = i % W, y = i / W | 0, line = x % 32 < 2 || (y + (x / 32 | 0) % 2 * 16) % 32 < 2, v = (line ? 150 : 200) + a(x / W, y / H) * 34 + b(x / W, y / H) * 30; im.data.set([v, v, v, 255], i * 4); } ctx.putImageData(im, 0, 0); }, false);
}
function signTexture() {
  return canvasTex(512, 1536, (ctx, W) => SHOP_SIGNS.forEach(([t, bg, ink], i) => {
    const y = i * 128; ctx.fillStyle = bg; ctx.fillRect(0, y, W, 128); ctx.strokeStyle = ink; ctx.lineWidth = 6; ctx.strokeRect(9, y + 9, W - 18, 110); ctx.fillStyle = ink; ctx.textAlign = 'center'; let f = 66;
    do ctx.font = `800 ${f}px "Baloo Da 2","Nirmala UI",sans-serif`; while (ctx.measureText(t).width > W - 56 && (f -= 3) > 20); ctx.fillText(t, W / 2, y + 66 + f * .34);
  }));
}
function skylineTexture() {
  return canvasTex(2048, 1024, (ctx, W, H) => {
    const g = ctx.createLinearGradient(0, 0, 0, H * .52); g.addColorStop(0, '#5a9fcb'); g.addColorStop(.5, '#8fbdd4'); g.addColorStop(.82, '#cfdcd8'); g.addColorStop(1, '#ece6d6'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#ece6d6'; ctx.fillRect(0, H * .5, W, H);
    const r = rng(33); for (let i = 0; i < 18; i++) { const x0 = r() * W, y0 = H * (.2 + r() * .22); for (let j = 0; j < 12; j++) { const x = x0 + (r() - .5) * 240, y = y0 + (r() - .5) * 26, q = 20 + r() * 40, c = ctx.createRadialGradient(x, y, 0, x, y, q); c.addColorStop(0, 'rgba(255,255,255,.36)'); c.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = c; ctx.fillRect(x - q, y - q, q * 2, q * 2); } }
    for (const [col, lit, base, amp, seed] of [['#cfd0c8', '#d9d9cf', 0, 74, 5], ['#b4b8b2', '#c3c6bd', 6, 46, 9]]) {
      const q = rng(seed); for (let x = 0; x < W;) { const w = 12 + q() * 26, h = amp * (.3 + q() * q()) + 10, y = H * .5 + base - h; ctx.fillStyle = col; ctx.fillRect(x, y, w, h + 12); ctx.fillStyle = lit; for (let a = y + 5; a < H * .5; a += 7) ctx.fillRect(x + 3, a, w - 6, 2.4); ctx.fillStyle = col; if (q() < .3) ctx.fillRect(x + w / 2, y - 9, 1.6, 9); if (q() < .08) { ctx.beginPath(); ctx.arc(x + w / 2, y, w * .45, Math.PI, 0); ctx.fill(); } x += w + q() * 6; }
    }
  });
}
