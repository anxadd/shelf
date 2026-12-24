// Everything lives in this browser: books, files, marks, text, study log.
import { uid } from './util.js';
let db = null; const mem = {}; export let durable = true;
const STORES = ['books', 'files', 'marks', 'text', 'kv'];
export async function openStore() {
  try {
    db = await new Promise((ok, no) => {
      const r = indexedDB.open('carrel', 1);
      r.onupgradeneeded = () => STORES.forEach(s => r.result.createObjectStore(s));
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked'));
    });
    navigator.storage?.persist?.().catch(() => {});
  } catch { db = null; durable = false; STORES.forEach(s => mem[s] = new Map()); }
}
const run = (s, mode, f) => new Promise((ok, no) => {
  const t = db.transaction(s, mode), r = f(t.objectStore(s));
  if (mode === 'readonly') r.onsuccess = () => ok(r.result); else t.oncomplete = () => ok();
  t.onerror = () => no(t.error); t.onabort = () => no(t.error);
});
export const get = (s, k) => db ? run(s, 'readonly', o => o.get(k)) : Promise.resolve(mem[s].get(k));
export const all = s => db ? run(s, 'readonly', o => o.getAll()) : Promise.resolve([...mem[s].values()]);
export const put = (s, k, v) => db ? run(s, 'readwrite', o => o.put(v, k)) : Promise.resolve(void mem[s].set(k, v));
export const del = (s, k) => db ? run(s, 'readwrite', o => o.delete(k)) : Promise.resolve(void mem[s].delete(k));

// Live state
export const S = {
  books: [], log: {},
  set: { room: 'night', paper: 'paper', age: .6, layout: 'auto', sound: true, vol: .6, sort: 'recent', shelf: '', focus: 25, plain: false, view: 'book' },
};
export async function loadState() {
  await replay(); S.books = await all('books'); S.log = await get('kv', 'log') || {}; Object.assign(S.set, await get('kv', 'set') || {});
}
export const saveSet = () => put('kv', 'set', S.set);
export const saveLog = () => put('kv', 'log', S.log);
export const saveBook = b => put('books', b.id, b);
// Marks: one small record per book (tape, notes, flags) and one per written page, so a pen stroke saves only its own page.
const span = async id => db ? await new Promise((ok, no) => { const o = db.transaction('marks').objectStore('marks'), out = [], r = o.openCursor(IDBKeyRange.bound(id + '/', id + '/\uffff')); r.onsuccess = () => { const c = r.result; if (!c) return ok(out); out.push([c.key, c.value]); c.continue(); }; r.onerror = () => no(r.error); }) : [...mem.marks].filter(([k]) => k.startsWith(id + '/'));
export async function marksLite(id) { const m = await get('marks', id) || { v: 2, pages: {}, flags: [] }; for (const p of Object.values(m.pages)) p.s ||= []; return m; }
export async function marksOf(id) { const m = await marksLite(id); m.imgs = m.imgs || {}; if (m.v === 2) for (const [k, v] of await span(id)) { const n = k.slice(id.length + 1); if (n === 'i') m.imgs = v; else (m.pages[n] ||= { t: [], n: [] }).s = v; } for (const p of Object.values(m.pages)) { p.s ||= []; p.t ||= []; p.n ||= []; } return m; }
// What saving a book's marks writes: its main record (tape, notes, flags) and the ink of each changed page
function writes(id, m, dirty) {
  const whole = !dirty || m.v !== 2; m.v = 2; const main = { v: 2, flags: m.flags || [], pages: {} }, w = [];
  for (const [n, p] of Object.entries(m.pages)) if (p.t?.length || p.n?.length) main.pages[n] = { t: p.t, n: p.n };
  for (const n of whole ? [...Object.keys(m.pages), 'i'] : dirty) w.push([id + '/' + n, n === 'i' ? (Object.keys(m.imgs || {}).length ? m.imgs : null) : (m.pages[n]?.s?.length ? m.pages[n].s : null)]); return { whole, main, w };
}
// One transaction, asked for before anything is awaited: it lands whole or not at all
function commit(id, { whole, main, w }) {
  if (!db) { if (whole) for (const k of [...mem.marks.keys()]) if (k.startsWith(id + '/')) mem.marks.delete(k); mem.marks.set(id, main); for (const [k, v] of w) v ? mem.marks.set(k, v) : mem.marks.delete(k); return Promise.resolve(); }
  return new Promise((ok, no) => { const t = db.transaction('marks', 'readwrite'), o = t.objectStore('marks'); t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); try { if (whole) o.delete(IDBKeyRange.bound(id + '/', id + '/\uffff')); o.put(main, id); for (const [k, v] of w) v ? o.put(v, k) : o.delete(k); } catch (e) { try { t.abort(); } catch {} no(e); } });
}
export async function putMarks(id, m, dirty = null) { if (m.ocr) { await dropScan(id); for (const n in m.ocr) await putScan(id, n, m.ocr[n]); delete m.ocr; }   // dirty: a Set of page numbers, 'i' for pictures; null writes everything
  return commit(id, writes(id, m, dirty));
}
// A browser may drop a database write that starts while the page is closing, so the same write is also noted
// synchronously in localStorage, and done on the next start if it never landed
const JOURNAL = 'carrel-unsaved';
export function journal(id, m, dirty) { try { const tok = uid(); localStorage.setItem(JOURNAL, JSON.stringify({ tok, id, ...writes(id, m, m.v === 2 ? dirty : null) })); return tok; } catch { return null; } }
// Dropped once that write, or a later one covering the same pages, has landed
export function unjournal(tok, id, saved) { try { const j = JSON.parse(localStorage.getItem(JOURNAL) || 'null'); if (j && ((tok && j.tok === tok) || (id && j.id === id && j.w.every(([k]) => saved?.has(k))))) localStorage.removeItem(JOURNAL); } catch {} }
async function replay() { let j = null; try { j = JSON.parse(localStorage.getItem(JOURNAL) || 'null'); } catch {} if (!j?.id || !Array.isArray(j.w) || !j.main) return; try { if (await get('books', j.id)) await commit(j.id, j); unjournal(j.tok); } catch (e) { console.error(e); } }
export async function dropMarks(id) { for (const [k] of await span(id)) await del('marks', k); await del('marks', id); await dropScan(id); }
// Words read off scanned pages: one record per page, [word, x0, y0, x1, y1] in the PDF's own units
export const putScan = (id, n, w) => put('text', `${id}/${n}`, w); export const scanOf = (id, n) => get('text', `${id}/${n}`);
export const scanned = async id => (db ? await run('text', 'readonly', o => o.getAllKeys(IDBKeyRange.bound(id + '/', id + '/\uffff'))) : [...mem.text.keys()].filter(k => k.startsWith(id + '/'))).map(k => +k.slice(id.length + 1));
export const putScans = (id, o) => db ? new Promise((ok, no) => { const t = db.transaction('text', 'readwrite'), s = t.objectStore('text'); for (const n in o) s.put(o[n], `${id}/${n}`); t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); }) : Promise.all(Object.keys(o).map(n => putScan(id, n, o[n])));
export async function dropScan(id) { for (const n of await scanned(id)) await del('text', `${id}/${n}`); }
export async function allScan(id) { const o = {}; for (const n of await scanned(id)) o[n] = await scanOf(id, n); return o; }
export const shelves = () => [...new Set(S.books.map(b => b.shelf).filter(Boolean))].sort((a, b) => a.localeCompare(b));
export function shown() {
  const l = S.books.filter(b => !S.set.shelf || b.shelf === S.set.shelf), c = (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true });
  return l.sort({ recent: (a, b) => (b.opened || b.added) - (a.opened || a.added), title: c, author: (a, b) => (a.author || '~').localeCompare(b.author || '~') || c(a, b), exam: (a, b) => (a.exam || '9').localeCompare(b.exam || '9') || c(a, b) }[S.set.sort]);
}
