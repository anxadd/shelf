// The open document: its file, page sizes, marks, undo and saving.
import { clamp, day, toast } from './util.js';
import { S, get, putMarks, marksOf, saveBook, saveLog } from './store.js';
import { openPdf } from './pdf.js';
import { useImages } from './ink.js';
export const B = { book: null, pdf: null, marks: null, at: 1, tool: 'hand', gen: 0, sizes: [], A: .707, N: 0 };
export const undo = [], redo = []; let dirty = new Set(), timer = 0, hook = () => {}; export const onMarks = f => hook = f;
export async function openDoc(b) {
  const blob = await get('files', b.id); if (!blob) throw new Error('missing'); const pdf = await openPdf(blob, b.pw), marks = await marksOf(b.id), v = (await pdf.getPage(Math.min(pdf.numPages, 2))).getViewport({ scale: 1 }); b.leaf ||= v.width / v.height;
  Object.assign(B, { book: b, pdf, marks, N: pdf.numPages, at: clamp(b.at || 1, 1, pdf.numPages), A: b.leaf, from: null, sizes: [], pt: { w: v.width, h: v.height } }); B.gen++; undo.length = redo.length = 0; dirty.clear(); useImages(marks.imgs);
}
export async function closeDoc() { await flushMarks(); B.gen++; const p = B.pdf; B.pdf = B.book = null; p?.destroy(); }
export const sizeOf = n => B.sizes[n] || B.pt;
// Where the real page sits inside its leaf, as fractions
export function inset(n) { const s = sizeOf(n), a = s.w / s.h; return a >= B.A ? { x: 0, w: 1, h: B.A / a, y: (1 - B.A / a) / 2 } : { y: 0, h: 1, w: a / B.A, x: (1 - a / B.A) / 2 }; }
const NONE = { s: [], t: [], n: [] }; export const pm = n => B.marks.pages[n] || NONE;
export function set(n, m) { B.marks.pages[n] = m; dirty.add(n); keep(); hook(n); }
export function change(n, fn) { const a = pm(n), z = { s: [...a.s], t: [...a.t], n: [...a.n] }; fn(z); record(n, a, z); }
export function record(n, a, z) { if (a.s.length === z.s.length && a.t.length === z.t.length && a.n.length === z.n.length && a.s.every((x, i) => x === z.s[i]) && a.t.every((x, i) => x === z.t[i]) && a.n.every((x, i) => x === z.n[i])) return; undo.push([n, a, z]); if (undo.length > 300) undo.shift(); redo.length = 0; set(n, z); }
export function step(back) { const u = (back ? undo : redo).pop(); if (!u) return 0; (back ? redo : undo).push(u); set(u[0], back ? u[1] : u[2]); return u[0]; }
export function addImage(d) { for (const k in B.marks.imgs) if (B.marks.imgs[k] === d) return k; const k = 'p' + Date.now().toString(36); B.marks.imgs[k] = d; dirty.add('i'); keep(); return k; }
export function keep() { clearTimeout(timer); timer = setTimeout(flushMarks, 900); }
export async function flushMarks() { clearTimeout(timer); if (!B.book || !timer) return; timer = 0; const d = dirty; dirty = new Set(); try { await putMarks(B.book.id, B.marks, d); } catch (e) { console.error(e); d.forEach(x => dirty.add(x)); toast('Could not save. This device may be out of space.'); } }
addEventListener('visibilitychange', () => { if (document.hidden && B.book) { flushMarks(); saveBook(B.book); saveLog(); } });
// Time spent, counted only while there is a sign of life
let alive = 0; for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll']) addEventListener(e, () => alive = performance.now(), { passive: true, capture: true });
export const today = () => S.log[day()] ||= { s: 0, p: 0, b: {} };
setInterval(() => { if (!B.book || document.hidden || performance.now() - alive > 120000) return; const L = today(); L.s += 5; L.b[B.book.id] = (L.b[B.book.id] || 0) + 5; B.book.time = (B.book.time || 0) + 5; if (L.s % 15 === 0) { saveLog(); saveBook(B.book); } }, 5000);

// The screen stays on while a book is open and someone is there, and may sleep ten minutes after they stop
let lock = null, asking = false; async function awake() { const want = B.book && !document.hidden && performance.now() - alive < 6e5; if (!want) { lock?.release().catch(() => {}); lock = null; return; } if (lock || asking || !navigator.wakeLock) return; asking = true; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } catch { } asking = false; }
setInterval(awake, 4000);
