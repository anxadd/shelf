// Page pictures: PDF drawing, paper tint, words and links. Both views take their pages from here.
import { h, icon } from './util.js';
import { S } from './store.js';
import { B, pm, inset } from './doc.js';
import { draw, fit, words, links, STALE } from './pdf.js';
import { stroke } from './ink.js';
import { paperHex } from './room.js';
// Always the screen's own sharpness. ROOM is how far a page can be zoomed before it has to be drawn again, and LIM the largest picture every browser will hold.
export const DPR = () => Math.min(devicePixelRatio || 1, 4), touch = matchMedia('(pointer:coarse)').matches, ROOM = touch ? 1.5 : 2, LIM = 16e6, CAP = touch ? 9e6 : LIM; export const night = () => S.set.paper === 'night';
export const PAPER = { paper: '#f2ecdf', white: '#ffffff', night: '#121110' };
export function tint(c) { const g = c.getContext('2d'), { width: w, height: hh } = c, f = (o, s) => { g.globalCompositeOperation = o; g.fillStyle = s; g.fillRect(0, 0, w, hh); }; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); if (night()) { f('difference', '#fff'); f('multiply', '#e6dccb'); f('lighter', '#121110'); } else f('multiply', paperHex()); g.restore(); }
// Where the open book sits on screen: k is pixels per unit, a page is 20 units tall
export function frame(A, N = 200) { const W = innerWidth, H = innerHeight, ph = W <= 640, one = S.set.layout === 'one' || (S.set.layout === 'auto' && (W < H * 1.05 || A > 1.25)), top = ph ? 60 : 18, bot = ph ? 74 : 22, PW = 20 * A, e = Math.min(1.25, (.42 + N / 2 * .017) * .5) + .5; return { k: Math.min((W - (ph ? 10 : 40)) / (one ? PW + 1.1 : (PW + e) * 2) * (ph ? 1 : .955), (H - top - bot) / 20.7), ox: 0, oy: (top - bot) / 2, tilt: ph ? .14 : .3, one }; }
export const crisp = (r, SW, A) => Math.min(1, 8192 / (r[2] * SW), 8192 / (r[3] * SW / A), Math.sqrt(LIM / (r[2] * r[3] * SW * SW / A)));
export const pages = new Map(); export const free = c => { if (c) c.width = c.height = 0; };
export function page(n) { let p = pages.get(n); if (!p) pages.set(n, p = { n, W: 0, want: 0, off: new Set() }); return p; }
export function drop(n) { const p = pages.get(n); if (!p) return; for (const k of ['base', 'hl', 'ink', 'sharp', 'sbase']) free(p[k]); p.tex?.dispose(); p.dt?.dispose(); p.el?.remove(); p.gone = true; pages.delete(n); }
export function dropAll() { for (const n of [...pages.keys()]) drop(n); }
// Draws page n so its leaf is W pixels wide. Resolves true when there is a new picture.
export async function paint(p, W, alive = () => true) {
  const A = B.A; W = Math.round(Math.min(W, Math.sqrt(CAP * A), 4096, 4096 * A)); if (p.want >= W * .97 && p.want <= W * 1.7) return false; p.want = W; const g = B.gen, H = Math.round(W / A), ok = () => g === B.gen && !p.gone && p.want === W && alive();
  try { const pg = await B.pdf.getPage(p.n); if (!ok()) throw STALE; const v = pg.getViewport({ scale: 1 }); if (!B.sizes[p.n]) { B.sizes[p.n] = { w: v.width, h: v.height }; if (Math.abs(v.width - B.pt.w) > .6 || Math.abs(v.height - B.pt.h) > .6) B.onsize?.(p.n); }
    const c = h('canvas', { width: W, height: H }); await draw(pg, fit(pg, W, H), c, ok); if (!ok()) throw STALE; tint(c); free(p.base); p.base = c; p.W = W; if (!p.words) Promise.all([words(pg, A, B.book?.id), links(pg, A)]).then(([w, l]) => { p.words = w; p.links = l; p.onwords?.(); }).catch(() => { p.words = []; p.links = []; }); return true;
  } catch (e) { if (p.want === W) p.want = p.W; if (e !== STALE && g === B.gen && e?.name !== 'RenderingCancelledException') console.warn('page', p.n, e); return false; }
}
// A close-up of part of the page: r is [x, y, w, h] in leaf fractions, S the full leaf width it is drawn at
export async function closeup(p, r, SW, alive) { const pg = await B.pdf.getPage(p.n), SH = SW / B.A, c = h('canvas', { width: Math.max(1, Math.round(r[2] * SW)), height: Math.max(1, Math.round(r[3] * SH)) }); await draw(pg, fit(pg, SW, SH, r[0] * SW, r[1] * SH), c, alive); tint(c); return c; }
// Lays every mark over a picture of the page (or of part of it)
export function compose(g, p, W, ox = 0, oy = 0, o = {}) {
  const m = pm(p.n), H = W / B.A, dk = night(); g.save(); g.setTransform(1, 0, 0, 1, -ox, -oy); g.globalCompositeOperation = dk ? 'screen' : 'multiply'; for (const s of m.s) if (s.t === 'mark') stroke(g, s, W, H, dk); g.globalCompositeOperation = 'source-over'; for (const s of m.s) if (s.t !== 'mark') stroke(g, s, W, H, dk);
  if (o.tapes) { g.fillStyle = '#ea6620'; for (const t of m.t) if (!p.off.has(t.id)) g.fillRect(t.x * W, t.y * H, t.w * W, t.h * H); }
  if (o.pins) for (const t of m.n) { const x = t.x * W, y = t.y * H, r = .021 * W; g.fillStyle = '#f2661b'; g.beginPath(); g.roundRect ? g.roundRect(x - r, y - r, r * 2, r * 2, [r, r, r, r * .2]) : g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#1a0d05'; g.lineWidth = r * .13; g.beginPath(); for (const [i, l] of [[-.34, .5], [0, .5], [.34, .1]]) { g.moveTo(x - r * .5, y + i * r); g.lineTo(x + r * l, y + i * r); } g.stroke(); } g.restore();
}
