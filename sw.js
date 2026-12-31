/* Keeps a full copy of the game on the device, so it plays with no internet.
   Every file the game loads must be in FILES. There is no version number to bump:
   each time the game opens with internet, it compares its copy with the website. */
const FILES = ['index.html', 'manifest.webmanifest', 'lib/three.min.js',
  'js/models.js', 'js/city.js', 'js/world.js', 'js/physics.js', 'js/obstacles.js', 'js/audio.js', 'js/game.js', 'js/offline.js',
  'fonts/baloo-da-2-bengali.woff2', 'fonts/baloo-da-2-latin.woff2', 'fonts/galada-bengali.woff2', 'fonts/galada-latin.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'];
const NAME = 'bearing-gari-', DONE = 'copy-is-complete', HOME = self.registration.scope; // other games on this address have their own copies, so only touch ours
const url = f => HOME + f;
const ours = async () => (await caches.keys()).filter(k => k.startsWith(NAME)).sort().reverse();

/* the newest copy that was saved to the end */
async function copy() {
  for (const k of await ours()) { const c = await caches.open(k); if (await c.match(url(DONE))) return c; }
}
const same = (a, b) => { if (a.byteLength !== b.byteLength) return false; const x = new Uint8Array(a), y = new Uint8Array(b); return x.every((v, i) => v === y[i]); };

/* Fetch every file first, then save them together: never half an old game and half a new one.
   Says true if the website had something new. */
async function save() {
  const all = await Promise.allSettled(FILES.map(async f => {
    const r = await fetch(url(f), { cache: 'no-cache' }), bytes = await r.arrayBuffer(); // always read to the end: a half-read file blocks the next check
    if (!r.ok) throw new Error(f + ': ' + r.status);
    return { f, bytes, type: r.headers.get('content-type') || '' };
  }));
  const bad = all.find(x => x.reason); if (bad) throw bad.reason;
  const got = all.map(x => x.value);
  const old = await copy();
  if (old) {
    const kept = await Promise.all(got.map(async g => { const o = await old.match(url(g.f)); return !!o && same(await o.arrayBuffer(), g.bytes); }));
    if (kept.every(Boolean)) return false;
  }
  const name = NAME + Date.now(), next = await caches.open(name);
  for (const g of got) await next.put(url(g.f), new Response(g.bytes, { headers: { 'content-type': g.type } }));
  await next.put(url(DONE), new Response('yes'));
  for (const k of await ours()) if (k < name) await caches.delete(k);
  return true;
}

self.addEventListener('install', e => e.waitUntil(save().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const at = e.request.url.split(/[?#]/)[0]; if (e.request.method !== 'GET' || !at.startsWith(HOME)) return;
  const f = at.slice(HOME.length) || 'index.html'; if (!FILES.includes(f)) return;
  e.respondWith(copy().then(c => c && c.match(url(f))).then(r => r || fetch(e.request)));
});
/* the page asks: is the game saved here, and (with 'check') is there a newer one? */
self.addEventListener('message', e => e.waitUntil((async () => {
  const tell = async isNew => e.ports[0].postMessage({ saved: !!await copy(), isNew });
  await tell(false); if (e.data !== 'check') return;
  try { await tell(await save()); } catch (err) { /* no internet: the saved copy is fine */ }
})()));
