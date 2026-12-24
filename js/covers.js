// Cover and spine artwork. A PDF with a real cover keeps it; anything else gets a cloth binding
// stamped with a small machine drawn from the title.
import { hash, rng, mix, luma } from './util.js';
export const CLOTH = ['#d9531e', '#2453a6', '#2f7355', '#96263a', '#e6d8bb', '#2b2d33', '#e3a72b', '#127a7a', '#6d43a0', '#c96f4e', '#5c1a1b', '#14274a', '#46582c', '#86a593', '#5a3420', '#6d9db8', '#8a8d91'];
export const clothOf = b => b.cloth || CLOTH[hash(b.title) % 10];
const foil = c => luma(c) > .52 ? '#1e1a16' : '#eee2c6';
const LATIN = /^[\u0000-\u024f\u2010-\u203a\s]*$/;
const FACES = [{ f: '600 $px "Libre Caslon Condensed"', k: 1.08 }, { f: '600 $px Barlow', k: .86 }, { f: '600 $px "Barlow Condensed"', k: 1.04 }];
export const faceOf = b => LATIN.test(b.title) ? FACES[hash(b.title + 'f') % 3] : { f: '600 $px Barlow, "Noto Sans Bengali", system-ui, sans-serif', k: .82 };
const font = (f, px) => f.f.replace('$', Math.round(px * f.k));

// Cover art: flat shapes in three tones of the cloth, a different arrangement for every title
const tones = c => { const l = luma(c); return l > .6 ? [mix(c, '#7a4a1c', .28), mix(c, '#2a1608', .72), mix(c, '#ffffff', .5)] : [mix(c, '#ffffff', .2), mix(c, '#000000', .3), mix(c, '#fff1d6', .72)]; };
const ART = [
  (c, W, H, [a, b, d], r) => { const R = W * .62, x = W * (.3 + r() * .5), y = H * .86; for (const [k, q] of [[1, a], [.72, b], [.46, a], [.22, d]]) { c.fillStyle = q; c.beginPath(); c.arc(x, y, R * k, 0, 7); c.fill(); } },
  (c, W, H, [a, b, d], r) => { const n = 3, z = W / n, y0 = H - z * 2; for (let i = 0; i < n * 2; i++) { const x = (i % n) * z, y = y0 + (i / n | 0) * z, q = r() * 4 | 0; c.fillStyle = [a, b, a, d][r() * 4 | 0]; c.beginPath(); c.moveTo(x + (q % 3 ? z : 0), y + (q > 1 ? z : 0)); c.arc(x + (q % 3 ? z : 0), y + (q > 1 ? z : 0), z, [0, 1.5708, 3.1416, 4.7124][q], [1.5708, 3.1416, 4.7124, 6.2832][q]); c.fill(); } },
  (c, W, H, [a, b, d], r) => { const n = 6, f = r() * 6; for (let i = 0; i < n; i++) { c.fillStyle = i === n - 2 ? d : i % 2 ? a : b; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 6) c.lineTo(x, H * (.5 + i * .085) + Math.sin(x / W * 4.4 + f + i * .55) * H * .045); c.lineTo(W, H); c.fill(); } },
  (c, W, H, [a, b, d], r) => { const w = W / 7, k = 1 + (r() * 5 | 0); for (let i = 0; i < 7; i++) { const h = H * (.18 + .4 * Math.abs(Math.sin(i * .9 + r() * .8))); c.fillStyle = i === k ? d : i % 2 ? a : b; c.beginPath(); c.moveTo(i * w, H); c.lineTo(i * w, H - h + w / 2); c.arc(i * w + w / 2, H - h + w / 2, w / 2, Math.PI, 0); c.lineTo(i * w + w, H); c.fill(); } },
  (c, W, H, [a, b, d], r) => { c.fillStyle = a; c.beginPath(); c.moveTo(0, H); c.lineTo(0, H * .72); c.lineTo(W, H * .42); c.lineTo(W, H); c.fill(); c.fillStyle = b; c.beginPath(); c.moveTo(0, H); c.lineTo(0, H * .92); c.lineTo(W, H * .62); c.lineTo(W, H); c.fill(); c.fillStyle = d; c.beginPath(); c.arc(W * (.24 + r() * .2), H * .6, W * .12, 0, 7); c.fill(); },
];
const pickArt = b => hash(b.title + 'art') % ART.length;
export function wrap(c, text, w) { const l = ['']; for (const word of text.split(/\s+/)) { const t = (l.at(-1) + ' ' + word).trim(); if (c.measureText(t).width <= w || !l.at(-1)) l[l.length - 1] = t; else l.push(word); } return l; }

export function drawCover(b, W, H, img) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  if (img) { c.drawImage(img, 0, 0, W, H); return cv; }
  const col = clothOf(b), ink = foil(col), f = faceOf(b); c.fillStyle = col; c.fillRect(0, 0, W, H);
  const wide = W > H * 1.100, m = W * .085; c.save(); if (wide) { c.beginPath(); c.rect(W * .56, 0, W * .44, H); c.clip(); c.translate(W * .56, 0); ART[pickArt(b)](c, W * .44, H, tones(col), rng(hash(b.title))); } else ART[pickArt(b)](c, W, H, tones(col), rng(hash(b.title))); c.restore(); let px = Math.min(W * .19, H * .16), l;
  do { c.font = font(f, px); l = wrap(c, b.title, W * (wide ? .44 : .82)); px *= .93; } while ((l.length > 4 || (!wide && l.length * px > H * .27) || l.some(x => c.measureText(x).width > W * (wide ? .46 : .84))) && px > 14);
  c.fillStyle = ink; c.textBaseline = 'top'; l.forEach((t, i) => c.fillText(t, m, m + i * px * 1.080));
  if (b.author) { c.font = `500 ${W * .05 | 0}px Barlow, sans-serif`; c.textBaseline = 'top'; c.globalAlpha = .82; c.fillText(b.author, m, m + l.length * px * 1.080 + W * .03, W * .82); c.globalAlpha = 1; }
  return cv;
}
export function drawSpine(b, T, H) {   // T across the spine, H along it
  const cv = document.createElement('canvas'); cv.width = T; cv.height = H; const c = cv.getContext('2d'), col = clothOf(b), ink = foil(col), f = faceOf(b);
  c.fillStyle = col; c.fillRect(0, 0, T, H);
  const [ta, , td] = tones(col); c.fillStyle = ta; c.fillRect(0, H * .9, T, H * .1); c.fillStyle = td; c.beginPath(); c.arc(T / 2, H * .95, Math.min(T * .2, H / 64), 0, 7); c.fill(); c.fillStyle = ink;
  c.save(); c.translate(T / 2, H * .055); c.rotate(Math.PI / 2); c.textBaseline = 'middle'; const room = H * .81; let px = Math.min(T * .6, H * .09);
  c.font = font(f, px); let t = b.title; while (c.measureText(t).width > room && px > Math.min(T * .34, H * .039)) { px *= .95; c.font = font(f, px); }
  if (c.measureText(t).width > room) { while (t.length > 3 && c.measureText(t + '…').width > room) t = t.slice(0, -1); t = t.trim() + '…'; }
  c.fillText(t, 0, H / 512); c.restore();
  return cv;
}
// Looks at page one: is it a cover, and what colour is it?
export function judge(cv) {
  const s = document.createElement('canvas'); s.width = s.height = 24; const c = s.getContext('2d', { willReadFrequently: true }); c.drawImage(cv, 0, 0, 24, 24); const d = c.getImageData(0, 0, 24, 24).data;
  let light = 0, rim = 0, n = 0; const bins = {};
  for (let i = 0; i < 576; i++) {
    const [r, g, b] = d.subarray(i * 4), l = (r * .3 + g * .59 + b * .11) / 255, x = i % 24, y = i / 24 | 0; if (l > .9) light++;
    if (x < 2 || y < 2 || x > 21 || y > 21) { rim += l; n++; }
    const k = (r >> 5) + '.' + (g >> 5) + '.' + (b >> 5), q = bins[k] ||= [0, 0, 0, 0, 0], sat = Math.max(r, g, b) - Math.min(r, g, b); q[0]++; q[1] += r; q[2] += g; q[3] += b; q[4] += 1 + sat / 60 - (l > .9 ? .9 : 0);
  }
  const t = Object.values(bins).sort((a, b) => b[4] - a[4])[0], hex = '#' + [1, 2, 3].map(i => Math.round(t[i] / t[0]).toString(16).padStart(2, '0')).join('');
  const cover = rim / n < .86 && light < 400; return { cover, cloth: cover ? (luma(hex) > .85 ? mix(hex, '#8a8172', .25) : hex) : null };
}
