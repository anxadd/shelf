// PDF loading, drawing and text.
import * as lib from '../vendor/pdf.min.mjs';
import { get, put, scanOf, scanned } from './store.js';
const at = p => new URL(p, import.meta.url).href;
lib.GlobalWorkerOptions.workerSrc = at('../vendor/pdf.worker.min.mjs');
const OPT = { standardFontDataUrl: at('../vendor/standard_fonts/'), wasmUrl: at('../vendor/wasm/'), isEvalSupported: false };
// The file is read in slices as pages need them, so a huge PDF opens as fast as a small one.
class Slices extends lib.PDFDataRangeTransport { constructor(b) { super(b.size, null); this.b = b; } requestDataRange(a, z) { this.b.slice(a, z).arrayBuffer().then(c => this.onDataRange(a, new Uint8Array(c))).catch(() => {}); } }
export async function openPdf(blob, password) {
  const o = { ...OPT, password }; if (blob.size > 3e6) Object.assign(o, { range: new Slices(blob), rangeChunkSize: 262144, disableAutoFetch: true, disableStream: true }); else o.data = new Uint8Array(await blob.arrayBuffer());
  return await lib.getDocument(o).promise;
}
// One drawing at a time; the newest request goes first, and a page that has scrolled away is skipped.
const q = []; let busy = false; export const STALE = new Error('stale');
export function draw(page, viewport, canvas, alive) { return new Promise((ok, no) => { q.push({ page, viewport, canvas, ok, no, alive }); pump(); }); }
async function pump() {
  if (busy) return; const j = q.pop(); if (!j) return; if (j.alive && !j.alive()) { j.no(STALE); return pump(); } busy = true;
  try { const c = j.canvas.getContext('2d', { alpha: false }); c.fillStyle = '#fff'; c.fillRect(0, 0, j.canvas.width, j.canvas.height); const t = j.page.render({ canvasContext: c, canvas: j.canvas, viewport: j.viewport }); if (j.alive) { const f = t.onContinue; t.onContinue = go => { if (!j.alive()) t.cancel(); else f ? f(go) : go(); }; } await t.promise; j.ok(); } catch (e) { j.no(j.alive && !j.alive() ? STALE : e); }
  busy = false; pump();
}
// Fits a PDF page inside a leaf of the given pixel size, centred. ox, oy slide the picture for close-ups.
export function fit(page, w, hh, ox = 0, oy = 0) {
  const v = page.getViewport({ scale: 1 }), s = Math.min(w / v.width, hh / v.height);
  return page.getViewport({ scale: s, offsetX: (w - v.width * s) / 2 - ox, offsetY: (hh - v.height * s) / 2 - oy });
}
export async function links(page, aspect, pdf) {
  const v = fit(page, 1000, 1000 / aspect), out = []; for (const a of await page.getAnnotations().catch(() => [])) { if (a.subtype !== 'Link' || !(a.url || a.dest)) continue; const [x0, y0] = v.convertToViewportPoint(a.rect[0], a.rect[1]), [x1, y1] = v.convertToViewportPoint(a.rect[2], a.rect[3]); out.push({ x: Math.min(x0, x1) / 1000, y: Math.min(y0, y1) / 1000 * aspect, w: Math.abs(x1 - x0) / 1000, h: Math.abs(y1 - y0) / 1000 * aspect, url: a.url, dest: a.dest }); } return out;
}
export async function destPage(pdf, d) { const dst = typeof d === 'string' ? await pdf.getDestination(d) : d; if (!dst) return null; return typeof dst[0] === 'object' ? await pdf.getPageIndex(dst[0]) + 1 : dst[0] + 1; }
const meas = document.createElement('canvas').getContext('2d');
// Words with their boxes, in fractions of the leaf (aspect = width / height).
export async function words(page, aspect, id) {
  const W = 1000, H = W / aspect, v = fit(page, W, H), tc = await page.getTextContent(), out = [];
  for (const it of tc.items) {
    if (!it.str?.trim()) continue;
    const m = lib.Util.transform(v.transform, it.transform), fs = Math.hypot(m[2], m[3]); if (Math.abs(m[1]) > Math.abs(m[0]) * .2) continue;
    const w = it.width * v.scale; meas.font = '20px serif'; const full = meas.measureText(it.str).width || 1;
    for (const r of it.str.matchAll(/\S+/g)) {
      const a = meas.measureText(it.str.slice(0, r.index)).width / full, b = meas.measureText(it.str.slice(0, r.index + r[0].length)).width / full;
      out.push({ t: r[0], x: (m[4] + a * w) / W, y: (m[5] - fs * .82) / H, w: (b - a) * w / W, h: fs * 1.080 / H });
    }
  }
  if (id) { const s = await scanOf(id, page.pageNumber); if (s?.length) return s.map(([t, a, b, c, d, j, half]) => { const [x0, y0] = v.convertToViewportPoint(a, b), [x1, y1] = v.convertToViewportPoint(c, d); return { t, x: Math.min(x0, x1) / W, y: Math.min(y0, y1) / H, w: Math.abs(x1 - x0) / W, h: Math.abs(y1 - y0) / H, j, half }; }); }
  return out;
}
// Scanning apps stamp a line of their own on each page, so a page needs more than that to count as having text
export const textOf = w => w.map((x, i) => !x[6] ? x[0] : x[6] === 1 ? x[5] : w[i - 1]?.[6] === 1 || !i ? '' : x[0]).filter(Boolean).join(' ');
export const bare = t => t.replace(/\s+/g, '').length < 40;
let line = Promise.resolve(); export const retext = (id, n, w) => line = line.then(async () => { const t = await get('text', id); if (!t) return; t.pages[n - 1] = textOf(w); await put('text', id, t); }).catch(() => {});
export async function bookText(id, pdf, alive = () => true) {
  let t = await get('text', id); if (t) return t.pages; const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) { if (!alive()) return null; const p = await pdf.getPage(i), c = await p.getTextContent(); pages.push(c.items.map(x => x.str + (x.hasEOL ? ' ' : '')).join('').replace(/\s+/g, ' ')); if (i % 12 === 0) { p.cleanup(); await new Promise(r => setTimeout(r, 4)); } }
  const low = pages.flatMap((p, i) => bare(p) ? [i + 1] : []), have = await scanned(id); for (const n of have) if (n <= pages.length) pages[n - 1] = textOf(await scanOf(id, n) || []) || pages[n - 1];
  await put('text', id, { id, pages, bare: low }); return pages;
}
export async function outline(pdf) {
  const o = await pdf.getOutline().catch(() => null) || [], out = [];
  const walk = async (l, d) => { for (const i of l) { let n = null; try { if (i.dest) n = await destPage(pdf, i.dest); } catch {} if (n) out.push({ t: i.title, n, d }); if (d < 2) await walk(i.items || [], d + 1); } };
  await walk(o, 0); return out;
}
