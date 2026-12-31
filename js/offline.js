/* Playing with no internet, and putting the game on the phone or computer like an app.
   The saving itself is done by sw.js. */
{
  const framed = window.top !== window, app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && !/[?&]offline\b/.test(location.search); // while editing the game, always show the newest files (add ?offline to try it)
  const show = (id, on) => { $(id).hidden = !on; };

  if (!framed && !local && /^https?:$/.test(location.protocol) && 'serviceWorker' in navigator) (async () => {
    const sw = navigator.serviceWorker, first = !sw.controller; await sw.register('sw.js');
    const worker = (await sw.ready).active, line = new MessageChannel();
    line.port1.onmessage = e => { show('saved', e.data.saved && !e.data.isNew && !app); if (e.data.isNew && !first) { show('newer', true); show('install', false); } };
    worker.postMessage(first ? 'saved' : 'check', [line.port2]);
    if (app && navigator.storage && navigator.storage.persist) navigator.storage.persist(); // ask the device not to clear it when space runs low
  })().catch(() => { /* private windows and old browsers: the game still plays online */ });
  $('newer').onclick = () => location.reload();

  /* Android and computers: the browser tells us when it can install the game */
  let ask = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; show('install', $('newer').hidden); });
  addEventListener('appinstalled', () => { ask = null; show('install', false); });
  /* iPhone and iPad have no such question, so show where the button is */
  const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (apple && !app && !framed) show('install', true);
  $('install').onclick = async () => {
    if (!ask) { show('how', true); $('howok').focus(); return; }
    const a = ask; ask = null; show('install', false); a.prompt(); await a.userChoice;
  };
  $('howok').onclick = () => { show('how', false); $('install').focus(); };
  addEventListener('keydown', e => { if (e.code === 'Escape' && !$('how').hidden) $('howok').click(); });
}
