// Everything that can be put on a page, stored in fractions of the page so it fits any size or zoom.
// Drawing happens in a space 1000 units wide; finished shapes are cached, so redrawing a full page is cheap.
import { getStroke } from '../vendor/perfect-freehand.mjs';
import { clamp } from './util.js';
export const K = 1000;
export const INKS = ['#1b1a1c', '#1f3f8f', '#b3261e', '#1f6b43', '#d9541e', '#6a3d9a'];
export const MARKS = ['#ffd84a', '#ff9ec4', '#9be28a', '#8fd3ff', '#ffb066'];
const night = { '#1b1a1c': '#efe8d8', '#1f3f8f': '#8fb2ff', '#b3261e': '#ff8a7d', '#1f6b43': '#7fd6a1', '#d9541e': '#ff9a5c', '#6a3d9a': '#c9a4f0' };
export const inkCol = (c, n) => n ? night[c] || c : c;
export const FONT = '"Liberation Sans", Arial, Helvetica, "Noto Sans Bengali", sans-serif';
const cache = new WeakMap();

// The outline of a pen stroke: one closed curve with the pressure in its width
export function outline(s, A) {
  const p = s.p, pts = []; for (let i = 0; i < p.length; i += 3) pts.push([p[i] * K, p[i + 1] * K / A, p[i + 2]]);
  const ball = s.k === 'ball' || s.t === 'pencil'; return getStroke(pts, { size: Math.max(.7, s.w * K), thinning: ball ? .12 : .62, smoothing: .6, streamline: s.live ? .3 : .3, simulatePressure: !!s.m && !ball, last: !s.live, start: { cap: true }, end: { cap: true } });
}
function pathOf(o) { const d = new Path2D(), n = o.length; if (!n) return d; if (n < 3) { d.arc(o[0][0], o[0][1], 1, 0, 7); return d; } d.moveTo((o[n - 1][0] + o[0][0]) / 2, (o[n - 1][1] + o[0][1]) / 2); for (let i = 0; i < n; i++) { const a = o[i], b = o[(i + 1) % n]; d.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } d.closePath(); return d; }
function lineOf(s, A) { const d = new Path2D(), p = s.p; d.moveTo(p[0] * K, p[1] * K / A); if (p.length < 6) { d.lineTo(p[0] * K + .1, p[1] * K / A); return d; } let x = p[0] * K, y = p[1] * K / A; for (let i = 3; i < p.length; i += 3) { const a = p[i] * K, b = p[i + 1] * K / A; d.quadraticCurveTo(x, y, (x + a) / 2, (y + b) / 2); x = a; y = b; } d.lineTo(x, y); return d; }
const shaped = (s, A) => { if (s.live) return s.t === 'mark' ? lineOf(s, A) : pathOf(outline(s, A)); const c = cache.get(s); if (c && Math.abs(c.A - A) < .004) return c.d; const d = s.t === 'mark' ? lineOf(s, A) : pathOf(outline(s, A)); cache.set(s, { A, d }); return d; };
const grain = {}; function graphite(g, c) { if (!grain[c]) { const t = document.createElement('canvas'); t.width = t.height = 160; const q = t.getContext('2d'); q.fillStyle = c; let k = 77; const r = () => ((k = k * 16807 % 2147483647) / 2147483647); for (let y = 0; y < 160; y++) for (let x = 0; x < 160; x++) { q.globalAlpha = .34 + .6 * r() ** .7; q.fillRect(x, y, 1, 1); } grain[c] = t; } const p = g.createPattern(grain[c], 'repeat'); p.setTransform(new DOMMatrix().scale(.62)); return p; }

const pics = new Map(); let onpic = () => {}; export const onPicture = f => onpic = f;
export function picture(d) { let i = pics.get(d); if (!i) { i = new Image(); i.onload = () => onpic(); i.src = d; pics.set(d, i); } return i; }
let book = {}; export const useImages = m => book = m || {};
export const LINE = 1.24, mctx = document.createElement('canvas').getContext('2d');
export function lines(s) { const w = s.b * K, fs = s.f * K, out = []; mctx.font = `100px ${FONT}`; const W = t => mctx.measureText(t).width * fs / 100; for (const para of s.x.split('\n')) { let l = ''; for (const word of para.split(/(?<=\s)/)) { if (l && W((l + word).trimEnd()) > w) { out.push(l.trimEnd()); l = word; } else l += word; while (W(l.trimEnd()) > w && l.length > 1) { let k = l.length - 1; while (k > 1 && W(l.slice(0, k)) > w) k--; out.push(l.slice(0, k)); l = l.slice(k); } } out.push(l.trimEnd()); } return out; }
export function arrow(s, A) { const [x0, y0, x1, y1] = [s.a[0] * K, s.a[1] * K / A, s.a[2] * K, s.a[3] * K / A], a = Math.atan2(y1 - y0, x1 - x0), l = Math.min(Math.hypot(x1 - x0, y1 - y0) * .5, 9 + s.w * K * 3.4); return [[x1 - Math.cos(a - .46) * l, y1 - Math.sin(a - .46) * l], [x1, y1], [x1 - Math.cos(a + .46) * l, y1 - Math.sin(a + .46) * l]]; }

export function stroke(g, s, W, H, dark) {
  const A = W / H; g.save(); g.scale(W / K, W / K); g.lineCap = g.lineJoin = 'round';
  if (s.t === 'mark') {
    g.globalAlpha = dark ? .34 : .62; g.fillStyle = g.strokeStyle = s.c;
    if (s.r) { g.beginPath(); for (const r of s.r) g.roundRect ? g.roundRect(r[0] * K, r[1] * K / A, r[2] * K, r[3] * K / A, 2) : g.rect(r[0] * K, r[1] * K / A, r[2] * K, r[3] * K / A); g.fill(); } else { g.lineCap = 'butt'; g.lineWidth = s.w * K; g.stroke(shaped(s, A)); }
  } else if (s.t === 'under' || s.t === 'strike') {
    g.strokeStyle = inkCol(s.c, dark); for (const r of s.r) { const h = r[3] * K / A, y = r[1] * K / A + h * (s.t === 'under' ? .94 : .56); g.lineWidth = Math.max(1, h * .07); g.beginPath(); g.moveTo(r[0] * K, y); g.lineTo((r[0] + r[2]) * K, y); g.stroke(); }
  } else if (s.a) {
    const [x0, y0, x1, y1] = [s.a[0] * K, s.a[1] * K / A, s.a[2] * K, s.a[3] * K / A]; g.strokeStyle = g.fillStyle = inkCol(s.c, dark); g.lineWidth = s.w * K; g.beginPath();
    if (s.t === 'rect') { g.lineJoin = 'miter'; g.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); } else if (s.t === 'oval') g.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, 7); else { g.moveTo(x0, y0); g.lineTo(x1, y1); }
    if (s.fill && (s.t === 'rect' || s.t === 'oval')) { g.globalAlpha = .16; g.fill(); g.globalAlpha = 1; } g.stroke(); if (s.t === 'arrow') { g.beginPath(); arrow(s, A).forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
  } else if (s.t === 'text') {
    const fs = s.f * K; g.fillStyle = inkCol(s.c, dark); g.font = `${fs}px ${FONT}`; g.textBaseline = 'alphabetic'; lines(s).forEach((l, i) => g.fillText(l, s.q[0] * K, s.q[1] * K / A + fs * (.93 + i * LINE)));
  } else if (s.t === 'img') { const d = book[s.d], i = d && picture(d); if (i?.complete && i.naturalWidth) g.drawImage(i, s.q[0] * K, s.q[1] * K / A, s.b * K, s.b * K * s.e); }
  else { const c = inkCol(s.c, dark); g.fillStyle = s.t === 'pencil' ? graphite(g, c) : c; g.fill(shaped(s, A)); }
  g.restore();
}
// Bounds as [x0, y0, x1, y1] in page fractions
export function bounds(s, A) {
  if (s.r) return [Math.min(...s.r.map(r => r[0])), Math.min(...s.r.map(r => r[1])), Math.max(...s.r.map(r => r[0] + r[2])), Math.max(...s.r.map(r => r[1] + r[3]))];
  if (s.a) { const m = s.w / 2; return [Math.min(s.a[0], s.a[2]) - m, Math.min(s.a[1], s.a[3]) - m * A, Math.max(s.a[0], s.a[2]) + m, Math.max(s.a[1], s.a[3]) + m * A]; }
  if (s.t === 'text') { const l = lines(s); mctx.font = `100px ${FONT}`; const w = Math.max(.02, ...l.map(t => mctx.measureText(t).width * s.f / 100)); return [s.q[0], s.q[1], s.q[0] + w, s.q[1] + l.length * LINE * s.f * A]; }
  if (s.t === 'img') return [s.q[0], s.q[1], s.q[0] + s.b, s.q[1] + s.b * s.e * A];
  let a = 9, b = 9, c = -9, d = -9; for (let i = 0; i < s.p.length; i += 3) { a = Math.min(a, s.p[i]); c = Math.max(c, s.p[i]); b = Math.min(b, s.p[i + 1]); d = Math.max(d, s.p[i + 1]); } const m = s.w / 2; return [a - m, b - m * A, c + m, d + m * A];
}
// A copy of s moved so that (ox, oy) lands on (nx, ny), grown by k. Objects are never changed in place: undo relies on it.
export function moved(s, ox, oy, nx, ny, k = 1) {
  const X = x => nx + (x - ox) * k, Y = y => ny + (y - oy) * k, o = { ...s }; if (s.r) o.r = s.r.map(r => [X(r[0]), Y(r[1]), r[2] * k, r[3] * k]); if (s.a) o.a = [X(s.a[0]), Y(s.a[1]), X(s.a[2]), Y(s.a[3])]; if (s.q) o.q = [X(s.q[0]), Y(s.q[1])]; if (s.b) o.b = s.b * k; if (s.f) o.f = s.f * k; if (s.w) o.w = s.w * k; if (s.p) { o.p = s.p.slice(); for (let i = 0; i < o.p.length; i += 3) { o.p[i] = X(o.p[i]); o.p[i + 1] = Y(o.p[i + 1]); } } return o;
}
const seg = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(ax + dx * t - x, ay + dy * t - y); };
export function touches(s, x, y, A, r = .012) {
  const b = bounds(s, A); if (x < b[0] - r || x > b[2] + r || y < b[1] - r * A || y > b[3] + r * A) return false; if (s.r) return s.r.some(q => x > q[0] && x < q[0] + q[2] && y > q[1] && y < q[1] + q[3]); if (s.q) return true; const v = y / A;
  if (s.a) { const [x0, y0, x1, y1] = [s.a[0], s.a[1] / A, s.a[2], s.a[3] / A], R = r + s.w / 2; if (s.t === 'rect') return s.fill || Math.min(seg(x, v, x0, y0, x1, y0), seg(x, v, x1, y0, x1, y1), seg(x, v, x1, y1, x0, y1), seg(x, v, x0, y1, x0, y0)) < R; if (s.t === 'oval') { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, a = Math.abs(x1 - x0) / 2 || .001, c = Math.abs(y1 - y0) / 2 || .001, q = Math.hypot((x - cx) / a, (v - cy) / c); return s.fill ? q < 1.05 : Math.abs(q - 1) * Math.min(a, c) < R; } return seg(x, v, x0, y0, x1, y1) < R; }
  const p = s.p, R = r + s.w / 2; if (p.length === 3) return Math.hypot(p[0] - x, p[1] / A - v) < R; for (let i = 3; i < p.length; i += 3) if (seg(x, v, p[i - 3], p[i - 2] / A, p[i], p[i + 1] / A) < R) return true; return false;
}
// The rubbed-out version of a stroke: what is left either side of the eraser, or null if it missed
export function rub(s, x, y, A, r) {
  if (!touches(s, x, y, A, r)) return null; if (!s.p) return []; const v = y / A, R = r + s.w * .3, out = []; let cur = [];
  // long gaps between points are filled in first, so the cut lands where the eraser is
  const p = []; for (let i = 0; i < s.p.length; i += 3) { if (i) { const [a, b, c] = p.slice(-3), d = Math.hypot(s.p[i] - a, (s.p[i + 1] - b) / A), n = Math.min(60, Math.floor(d / (r * .5))); for (let j = 1; j <= n; j++) { const t = j / (n + 1); p.push(a + (s.p[i] - a) * t, b + (s.p[i + 1] - b) * t, c + (s.p[i + 2] - c) * t); } } p.push(s.p[i], s.p[i + 1], s.p[i + 2]); }
  for (let i = 0; i < p.length; i += 3) if (Math.hypot(p[i] - x, p[i + 1] / A - v) < R) { if (cur.length > 3) out.push(cur); cur = []; } else cur.push(p[i], p[i + 1], p[i + 2]); if (cur.length > 3) out.push(cur); return out.map(p => ({ ...s, p }));
}
// Held still at the end of a stroke: turn it into the clean shape it was meant to be
export function tidyShape(s, A) {
  const p = s.p, n = p.length / 3; if (n < 4) return null; const X = i => p[i * 3], Y = i => p[i * 3 + 1] / A, b = bounds({ ...s, w: 0 }, A), w = b[2] - b[0], h = (b[3] - b[1]) / A, big = Math.hypot(w, h); if (big < .02) return null; const base = { c: s.c, w: s.w };
  if (Math.hypot(X(0) - X(n - 1), Y(0) - Y(n - 1)) > big * .28) return { ...base, t: 'line', a: [p[0], p[1], p[p.length - 3], p[p.length - 2]] };
  const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2 / A; let eo = 0, er = 0; for (let i = 0; i < n; i++) { const u = (X(i) - cx) / (w / 2 || 1), v = (Y(i) - cy) / (h / 2 || 1); eo += Math.abs(Math.hypot(u, v) - 1); er += Math.abs(Math.max(Math.abs(u), Math.abs(v)) - 1); } return { ...base, t: eo < er ? 'oval' : 'rect', a: b };
}
