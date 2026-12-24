// Number wheels, the position ruler and the focus dial.
import { $, h, clamp, toast } from './util.js';
import { B, pm } from './reader.js';
import { S, saveSet } from './store.js';
import { sfx } from './audio.js';
let reels = [], total = 0;
export function wheels(n, of) {
  const w = $('#wheels'), k = String(of).length; if (of !== total || reels.length !== k) { total = of; reels = Array.from({ length: k }, () => h('b', {}, h('i', {}, '0\n1\n2\n3\n4\n5\n6\n7\n8\n9'))); w.replaceChildren(h('div', { className: 'reel' }, reels), h('span', {}, `/ ${of}`)); }
  String(n).padStart(k, '0').split('').forEach((d, i) => reels[i].firstChild.style.transform = `translateY(${-30 * d}px)`); w.setAttribute('aria-label', `Page ${n} of ${of}. Go to a page`);
}
let want = null;
export function initRuler(go) {
  const c = $('#ruler'), at = e => { const r = c.getBoundingClientRect(); return clamp(Math.round((e.clientX - r.left - 10) / (r.width - 20) * (B.pdf.numPages - 1)) + 1, 1, B.pdf.numPages); };
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); want = at(e); drawRuler(); wheels(want, B.pdf.numPages); });
  c.addEventListener('pointermove', e => { if (want == null) return; const n = at(e); if (n !== want) { want = n; sfx.tick(); wheels(n, B.pdf.numPages); drawRuler(); } });
  c.addEventListener('pointerup', () => { if (want == null) return; const n = want; want = null; go(n); drawRuler(); if (innerWidth <= 640) $('#seek').hidden = true; }); c.addEventListener('pointercancel', () => { want = null; drawRuler(); });
}
export function drawRuler() {
  const c = $('#ruler'); if (!B.pdf || !c.clientWidth) return; const D = devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight, N = B.pdf.numPages, g = c.getContext('2d'), st = getComputedStyle(document.documentElement), v = n => st.getPropertyValue(n).trim(); if (c.width !== Math.round(W * D)) { c.width = Math.round(W * D); c.height = Math.round(H * D); } g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H);
  const X = n => 10 + (N > 1 ? (n - 1) / (N - 1) : 0) * (W - 20), n = want ?? B.at, gap = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find(s => (W - 20) / (N / s) > 6) || 2000; g.lineWidth = 1; g.strokeStyle = v('--dim');
  for (let i = gap; i <= N; i += gap) { const k = i / gap % 5 === 0; g.globalAlpha = k ? .95 : .5; g.beginPath(); g.moveTo(X(i), H - 12); g.lineTo(X(i), H - (k ? 24 : 18)); g.stroke(); } g.globalAlpha = 1;
  const tape = [], ink = []; for (const [k, m] of Object.entries(B.marks.pages)) { if (m.t?.length) tape.push(+k); if (m.s?.length || m.n?.length) ink.push(+k); }
  g.fillStyle = v('--dim'); for (const k of ink) g.fillRect(X(k) - 1, H - 9, 2, 4); g.fillStyle = v('--hot'); for (const k of tape) g.fillRect(X(k) - 2, H - 9, 4, 4);
  for (const f of B.marks.flags) { g.beginPath(); const x = X(f); g.moveTo(x - 4, 5); g.lineTo(x + 4, 5); g.lineTo(x + 4, 15); g.lineTo(x, 11.500); g.lineTo(x - 4, 15); g.fill(); }
  g.fillStyle = v('--ink'); g.fillRect(X(n) - 1, 6, 2, H - 10); g.beginPath(); g.moveTo(X(n) - 6, H - 1); g.lineTo(X(n) + 6, H - 1); g.lineTo(X(n), H - 9); g.fill(); c.setAttribute('aria-valuemin', 1); c.setAttribute('aria-valuemax', N); c.setAttribute('aria-valuenow', n);
}
/* Focus timer: wind the dial like a kitchen timer */
const F = { end: 0, id: 0 };
export const focusing = () => F.end > Date.now();
export function stopFocus() { clearInterval(F.id); F.end = 0; $('#r-left').hidden = true; document.title = 'Carrel'; }
export function startFocus(m) { clearInterval(F.id); F.end = Date.now() + m * 60000; const f = () => { const s = Math.max(0, Math.round((F.end - Date.now()) / 1000)), t = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`, e = $('#r-left'); e.hidden = false; e.textContent = t; if (!s) { stopFocus(); sfx.bell(); S.set.sessions = (S.set.sessions || 0) + 1; saveSet(); toast(`${m} minutes done. Take a break.`); } F.draw?.(); }; F.id = setInterval(f, 1000); f(); }
export function dial() {
  let m = S.set.focus || 25, ang = null; const NS = 'http://www.w3.org/2000/svg', el = (t, a, k) => { const e = document.createElementNS(NS, t); for (const i in a) e.setAttribute(i, a[i]); if (k != null) e.textContent = k; return e; };
  const s = el('svg', { id: 'dial', viewBox: '0 0 250 250', role: 'slider', tabindex: 0, 'aria-label': 'Minutes', 'aria-valuemin': 5, 'aria-valuemax': 90 }), face = el('g', {}); s.append(el('circle', { cx: 125, cy: 125, r: 120, fill: 'var(--key2)', stroke: 'var(--line)' }), face);
  for (let i = 0; i < 90; i++) { const a = i * 4 * Math.PI / 180, k = i % 5 === 0, p = r => [125 + Math.sin(a) * r, 125 - Math.cos(a) * r]; const [x1, y1] = p(112), [x2, y2] = p(k ? 100 : 105); face.append(el('line', { x1, y1, x2, y2, 'stroke-width': k ? 2 : 1, stroke: k ? 'var(--ink)' : 'var(--dim)' })); if (i % 10 === 0) { const [x, y] = p(87); face.append(el('text', { x, y: y + 5, transform: `rotate(${i * 4} ${x} ${y})` }, i)); } }
  face.append(el('circle', { cx: 125, cy: 125, r: 66, fill: 'var(--key)', stroke: 'var(--line)' })); for (let i = 0; i < 40; i++) { const a = i * 9 * Math.PI / 180; face.append(el('line', { x1: 125 + Math.sin(a) * 66, y1: 125 - Math.cos(a) * 66, x2: 125 + Math.sin(a) * 60, y2: 125 - Math.cos(a) * 60, stroke: 'var(--line)', 'stroke-width': 3 })); }
  const num = el('text', { x: 125, y: 143, style: 'font:600 50px "Barlow Condensed"' }); s.append(el('path', { d: 'M117 2h16l-8 15z', fill: 'var(--hot)', stroke: 'none' }), num);
  const btn = h('button', { className: 'btn go', onclick: () => { if (focusing()) stopFocus(); else { S.set.focus = m; saveSet(); startFocus(m); sfx.thud(); } draw(); } });
  const draw = () => { const run = focusing(), v = run ? (F.end - Date.now()) / 60000 : m; face.setAttribute('transform', `rotate(${-v * 4} 125 125)`); num.textContent = Math.ceil(v); s.setAttribute('aria-valuenow', Math.ceil(v)); btn.textContent = run ? 'Stop' : `Start ${m} minutes`; }; F.draw = () => s.isConnected && draw();
  const A = e => { const r = s.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; }; let raw = m;
  s.addEventListener('pointerdown', e => { if (focusing()) return; s.setPointerCapture(e.pointerId); ang = A(e); raw = m; }); s.addEventListener('pointermove', e => { if (ang == null) return; const a = A(e); let d = a - ang; if (d > 180) d -= 360; if (d < -180) d += 360; ang = a; raw = clamp(raw - d / 4, 5, 89); const n = Math.round(raw); if (n !== m) { m = n; sfx.tick(); draw(); } }); s.addEventListener('pointerup', () => ang = null);
  s.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d && !focusing()) { e.stopPropagation(); m = clamp(m + d, 5, 89); sfx.tick(); draw(); } }); draw(); return [s, btn];
}
