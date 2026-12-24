// Sounds: a handful of CC0 clips (SFX Kit by Wyzowl), never played the same way twice.
import { S } from './store.js';
let ac, out, woke = false, loading = null; const buf = {}, NAMES = ['page', 'slide', 'touch', 'close', 'tape', 'card', 'tap', 'switch', 'bell'];
function start() { woke = true; if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); const c = ac.createDynamicsCompressor(); c.threshold.value = -18; c.ratio.value = 3; out.connect(c).connect(ac.destination); loading = Promise.all(NAMES.map(async n => { try { buf[n] = await ac.decodeAudioData(await (await fetch(new URL(`../sound/${n}.mp3`, import.meta.url))).arrayBuffer()); } catch (e) { console.warn('sound', n, e); } })); } if (ac.state === 'suspended') ac.resume().catch(() => {}); }
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => (S.set.sound || ac) && start(), { capture: true });
const last = {}; function play(n, vol = 1, { rate = 1, vary = .07, pan = 0, gap = 45, low = 0, at = 0 } = {}) {
  if (!S.set.sound || !woke || !buf[n]) return; const t = performance.now(); if (t - (last[n] || 0) < gap) return; last[n] = t; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[n]; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary); g.gain.value = vol * (.86 + Math.random() * .28); out.gain.value = (S.set.vol ?? .6) * 2.2; let x = s; if (low) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = low * (.85 + Math.random() * .3); x = x.connect(f); } if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; x = x.connect(p); } x.connect(g).connect(out); s.start(ac.currentTime + at);
}
let run = 0, runT = 0;
export const sfx = {
  lift(d = 1) { play('touch', .5, { rate: 1.1, pan: d * .25, low: 5200 }); },
  page(d = 1) { const t = performance.now(); run = t - runT < 260 ? run + 1 : 0; runT = t; play('page', run ? .55 / Math.sqrt(run) : .95, { rate: run ? 1.18 : 1, vary: .1, pan: d * .22, low: 7200, gap: 55 }); },
  land(d = 1) { play('touch', .3, { rate: .82, pan: -d * .3, low: 2600, gap: 90 }); },
  flap() { play('card', .055, { rate: 1.25, vary: .2, gap: 34, low: 3200 }); },
  shelf() { play('slide', .5, { rate: .92, low: 3800 }); },
  open() { play('slide', .55, { rate: .7, low: 3000 }); play('touch', .4, { rate: .7, low: 2200, at: .42 }); },
  close() { play('close', 1, { rate: .9, vary: .05 }); },
  tape() { play('tape', .7); }, key() { play('tap', .16, { vary: .1 }); }, tick() { play('tap', .1, { rate: 1.6, vary: .12, gap: 28 }); }, thud() { play('switch', .3, { rate: .8 }); }, bell() { play('bell', 1.3, { vary: 0 }); },
};
