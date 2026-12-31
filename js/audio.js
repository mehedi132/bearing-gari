'use strict';
/* audio.js: all sound is synthesised, no files. The star is the harsh
   steel-on-dirt rattle that a bearing gari makes. */

const Sound = (() => {
  let ac, master, wash, roll, rollBand, ring, ringBand, clack, noiseBuf, on = true, nextNote = 0, phrase = [], beat = 0;
  try { on = localStorage.getItem('gari-sound') !== 'off'; } catch (e) { /* storage may be blocked */ }

  function start() {
    if (ac) { ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); master = ac.createGain(); master.gain.value = on ? .8 : 0; master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => {
      const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
      const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q;
      const g = ac.createGain(); g.gain.value = 0; n.connect(b); b.connect(g); n.start(); return [b, g];
    };
    clack = ac.createOscillator(); clack.type = 'square'; clack.frequency.value = 8;
    const depth = ac.createGain(); depth.gain.value = .35; const trem = ac.createGain(); trem.gain.value = .65; clack.connect(depth); depth.connect(trem.gain); clack.start();
    [rollBand, roll] = loop('bandpass', 420, .8); [ringBand, ring] = loop('bandpass', 2600, 9);
    [, wash] = loop('bandpass', 1500, .5); wash.connect(master);
    roll.connect(trem); ring.connect(trem); trem.connect(master);
    nextNote = ac.currentTime + .6;
  }
  const env = (g, t, peak, a, d) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
  function tone(type, f0, f1, peak, a, d, delay = 0, cut = 0) {
    if (!ac) return; const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, peak, a, d);
    if (cut) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; o.connect(l); l.connect(g); } else o.connect(g);
    g.connect(master); o.start(t); o.stop(t + a + d + .05);
  }
  function hiss(f, q, peak, d, delay = 0, type = 'bandpass') {
    if (!ac) return; const t = ac.currentTime + delay, n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = noiseBuf; b.type = type; b.frequency.value = f; b.Q.value = q; env(g, t, peak, .005, d); n.connect(b); b.connect(g); g.connect(master); n.start(t, Math.random()); n.stop(t + d + .1);
  }

  // A slow made-up village flute line on a five-note scale.
  const scale = [0, 2, 4, 7, 9, 12, 14, 16];
  // Dhaka gets a quicker plucked tune, with rickshaw bells and horns somewhere down the street.
  function pluck() {
    if (!phrase.length) { let k = 1 + (Math.random() * 4 | 0); const n = 8 + (Math.random() * 3 | 0) * 2; for (let i = 0; i < n; i++) { k = clamp(k + [-2, -1, 1, 1, 2, -1][Math.random() * 6 | 0], 0, 7); phrase.push([scale[k], [.17, .17, .34][Math.random() * 3 | 0]]); } phrase[n - 1] = [scale[[0, 3, 5][beat++ % 3]], .68]; nextNote = Math.max(nextNote, ac.currentTime) + .5; const q = Math.random(); if (q < .3) bell(.28); else if (q < .5) tone('square', 410, 405, .03, .02, .3, .5, 1100); }
    const [st, len] = phrase.shift(), d = Math.max(0, nextNote - ac.currentTime), f = 294 * 2 ** (st / 12); tone('triangle', f, f * .998, .1, .004, .32, d); tone('sawtooth', f * 2, f * 1.996, .022, .003, .14, d, 2600); nextNote += len;
  }
  const bell = (k = 1) => { for (let i = 0; i < 6; i++) { tone('sine', 2350, 2340, .09 * k, .002, .13, i * .075); tone('sine', 3560, 3550, .05 * k, .002, .1, i * .075); } };
  const R = (a, b) => a + Math.random() * (b - a);
  function flute(city) {
    if (!ac || ac.currentTime < nextNote - .1) return; if (city) return pluck();
    if (!phrase.length) {
      let k = 2 + (Math.random() * 4 | 0); const n = 5 + (Math.random() * 4 | 0);
      for (let i = 0; i < n; i++) { k = clamp(k + [-2, -1, -1, 1, 1, 2][Math.random() * 6 | 0], 0, 7); phrase.push([scale[k], [.3, .3, .6, .9][Math.random() * 4 | 0]]); }
      phrase[n - 1] = [scale[[0, 3, 5][beat++ % 3]], 1.5]; nextNote = Math.max(nextNote, ac.currentTime) + 1.1;
    }
    const [st, len] = phrase.shift(), t = nextNote, f = 392 * 2 ** (st / 12), o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), v = ac.createOscillator(), vg = ac.createGain();
    o.type = 'sine'; o2.type = 'triangle'; o.frequency.setValueAtTime(f * .985, t); o.frequency.linearRampToValueAtTime(f, t + .07); o2.frequency.value = f;
    v.frequency.value = 5.2; vg.gain.value = f * .007; v.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
    const g2 = ac.createGain(); g2.gain.value = .22; o.connect(g); o2.connect(g2); g2.connect(g);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.075, t + .08); g.gain.setValueAtTime(.065, t + len * .7); g.gain.linearRampToValueAtTime(.0001, t + len * 1.05); g.connect(master);
    for (const x of [o, o2, v]) { x.start(t); x.stop(t + len * 1.1); } nextNote = t + len;
  }

  return {
    start, flute,
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('gari-sound', on ? 'on' : 'off'); } catch (e) { /* fine */ } if (master) master.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .03); return on; },
    rolling(v, ground, rough, water = 0) { // v in m/s
      if (!ac) return; const t = ac.currentTime, k = clamp(v / 16, 0, 1.3) * ground;
      roll.gain.setTargetAtTime(k * (.3 + rough * .25), t, .05); ring.gain.setTargetAtTime(k * k * .16, t, .05);
      wash.gain.setTargetAtTime(water * .42, t, water ? .03 : .16);
      rollBand.frequency.setTargetAtTime(260 + v * 34, t, .08); ringBand.frequency.setTargetAtTime(1900 + v * 90, t, .08); clack.frequency.setTargetAtTime(3 + v * 1.5, t, .08);
    },
    step() { hiss(190, 1.2, .16, .06); },
    mango(n) { const f = 620 * 2 ** ([0, 2, 4, 7, 9, 12][Math.min(n, 5)] / 12); tone('triangle', f, f * 1.01, .2, .005, .12); tone('triangle', f * 1.5, f * 1.5, .14, .005, .16, .06); },
    fix() { [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, .2, .005, .2, i * .08)); },
    close() { hiss(1500, 1, .22, .16); tone('sine', 880, 1320, .1, .01, .14); },
    splash() { hiss(900, .6, .5, .3); hiss(300, .7, .4, .22, .03); },
    crash() { hiss(500, .5, .9, .32); tone('square', 150, 45, .3, .004, .25, 0, 500); [1870, 2440, 3120].forEach((f, i) => tone('sine', f, f * .97, .12, .003, .5, .04 + i * .07)); },
    jump() { tone('sine', 260, 620, .18, .01, .22); }, land() { hiss(260, .8, .5, .12); },
    horn(kind) { if (kind === 'horn') for (const d of [0, .2]) { tone('square', 520, 515, .1, .008, .13, d, 1800); tone('square', 655, 650, .08, .008, .13, d, 1800); } else if (kind === 'bus') { for (const f of [233, 294, 349]) tone('sawtooth', f, f * .99, .13, .03, .7, 0, 1200); } else bell(); },
    smash(kind, v) { // many small knocks, one after another, like the real thing
      const k = clamp(v / 12, .4, 1.2), n = { brick: 16, pot: 14, wood: 9, soft: 7, drum: 5, thud: 1 }[kind] || 4;
      for (let i = 0; i < n; i++) {
        const t = i < 3 ? i * .02 : R(.04, .75), a = k * (1 - t * .9);
        if (kind === 'brick') { hiss(R(900, 2600), 4, .5 * a, R(.03, .07), t); tone('square', R(240, 520), 160, .07 * a, .002, .04, t, 1500); }
        else if (kind === 'pot') { tone('sine', R(1500, 3600), R(1300, 1500), .1 * a, .001, R(.05, .14), t); hiss(R(2600, 5200), 3, .28 * a, .05, t); }
        else if (kind === 'wood') { const f = R(190, 480); tone('triangle', f, f * .9, .34 * a, .002, .09, t); hiss(f * 3, 3, .16 * a, .03, t); }
        else if (kind === 'drum') { const f = R(95, 150); tone('sine', f, f * .8, .5 * a, .003, .3, t); hiss(480, 2, .25 * a, .08, t); }
        else if (kind === 'thud') { tone('sine', 105, 48, .7 * k, .003, .26); hiss(240, .8, .55 * k, .14); }
        else hiss(R(260, 700), 1.4, .34 * a, R(.05, .1), t);
      }
    },
    over() { [392, 330, 294, 220].forEach((f, i) => tone('triangle', f, f * .98, .22, .02, .32, i * .2)); },
    animal(a) {
      if (a === 'cow') tone('sawtooth', 170, 105, .4, .12, .75, 0, 620);
      else if (a === 'goat') for (let i = 0; i < 5; i++) tone('sawtooth', 430 - i * 12, 400 - i * 12, .2, .015, .07, i * .085, 1700);
      else if (a === 'duck') for (let i = 0; i < 3; i++) tone('sawtooth', 390, 260, .22, .01, .1, i * .16, 1500);
      else if (a === 'dog') for (let i = 0; i < 2; i++) tone('sawtooth', 420, 170, .3, .008, .12, i * .2, 1300);
    },
    quiet() { if (ac) { wash.gain.setTargetAtTime(0, ac.currentTime, .05); roll.gain.setTargetAtTime(0, ac.currentTime, .05); ring.gain.setTargetAtTime(0, ac.currentTime, .05); } }
  };
})();
