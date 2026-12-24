// Reads the words off scanned pages, on this device. The engine is only loaded the first time it is needed.
import { h, $, toast, plural, icon } from './util.js';
import { S, get, saveSet, putScan, scanned } from './store.js';
import { openPdf, words, bare, bookText, retext } from './pdf.js';
import { B } from './doc.js';
import { pages } from './pages.js';
const at = p => new URL('../vendor/ocr/' + p, import.meta.url).href, cores = navigator.hardwareConcurrency || 2, HANDS = cores >= 8 && !matchMedia('(pointer:coarse)').matches ? 2 : 1;
export const LANGS = [['eng', 'English'], ['ben', 'Bangla'], ['eng+ben', 'Both']];
// `run` is a new object for every start, so a scan that was stopped can never mistake a later one for itself
// It also ends if the book is removed or its pages are changed meanwhile, since the words would land on the wrong ones
export const job = { id: null, run: null, done: 0, total: 0 }; let hook = () => {}; export const onScan = f => hook = f;
async function engine(lang) { const T = (await import('../vendor/ocr/tesseract.esm.min.js')).default, w = await T.createWorker(lang.split('+'), 1, { workerPath: at('worker.min.js'), corePath: at('tesseract-core-simd-lstm.wasm.js'), langPath: at('').replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none' }); await w.setParameters({ tessedit_pageseg_mode: '3', thresholding_method: '2', preserve_interword_spaces: '0', user_defined_dpi: '300' }); return w; }
// Which pages have no words of their own. Null when this is not a scan at all.
export async function survey(b, pdf) {
  if (!b || b.nb) return null; const own = pdf ? null : await openPdf(await get('files', b.id), b.pw), d = pdf || own; try { const t = await bookText(b.id, d); if (!t) return null; const have = new Set(await scanned(b.id)), x = await get('text', b.id), low = x.bare || t.flatMap((p, i) => bare(p) ? [i + 1] : []), left = low.filter(n => !have.has(n)); if (!low.length) return null;
    if (b.scan == null) { b.scan = 0; for (const n of [low[0], low[low.length >> 1], low.at(-1)]) { const p = await d.getPage(n), o = await p.getOperatorList(); if (o.fnArray.some(f => f >= 82 && f <= 88)) { b.scan = 1; break; } } } return b.scan ? { low, left } : null; } finally { own?.destroy(); }
}
async function look(pdf, n, w) {
  const p = await pdf.getPage(n), v1 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: Math.min(4.2, 2600 / Math.max(v1.width, v1.height)) }), c = h('canvas', { width: Math.round(v.width), height: Math.round(v.height) }), g = c.getContext('2d', { alpha: false }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); await p.render({ canvasContext: g, canvas: c, viewport: v }).promise; p.cleanup();
  const { data } = await w.recognize(c, {}, { blocks: true, text: false }), out = []; c.width = c.height = 0;
  for (const k of data.blocks || []) for (const q of k.paragraphs) for (const l of q.lines) { const ws = l.words.filter(x => x.text.trim() && x.confidence > (/[\p{L}\p{N}]/u.test(x.text) ? 35 : 65)); if (!ws.length) continue; const tall = Math.max(...ws.map(x => x.bbox.y1 - x.bbox.y0)), flat = l.bbox.y1 - l.bbox.y0 < tall * 1.5; for (const x of ws) { const a = v.convertToPdfPoint(x.bbox.x0, flat ? l.bbox.y0 : x.bbox.y0), z = v.convertToPdfPoint(x.bbox.x1, flat ? l.bbox.y1 : x.bbox.y1); out.push([x.text.trim().normalize('NFC'), ...[...a, ...z].map(f => Math.round(f * 10) / 10)]); } } return out;
}
export function stopScan() { job.id = job.run = null; S.set.scanning = null; saveSet(); chip(); hook(); }
export async function startScan(b, lang, again = false) {
  if (job.id) { toast('Already reading a book. Let that finish first'); return; } S.set.ocr = lang; S.set.scanning = { id: b.id, lang }; saveSet(); const me = job.run = {}, rev = b.rev ||= '0', on = () => job.run === me && S.books.includes(b) && b.rev === rev; job.id = b.id; Object.assign(job, { done: 0, total: 0, title: b.title, n: 0 }); chip(); hook(); let pdf, hands = [], bad = 0, wrote = 0, full = false;
  try {
    pdf = await openPdf(await get('files', b.id), b.pw); const s = await survey(b, pdf), list = s ? (again ? s.low : s.left) : [], from = B.book?.id === b.id ? B.at : b.at || 1, todo = [...list.filter(n => n >= from), ...list.filter(n => n < from)]; if (!on()) return; job.total = todo.length; chip(); let tail = Promise.resolve();
    if (todo.length) await WebAssembly.instantiate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])).catch(() => { throw new Error('blocked'); });
    if (todo.length) hands = await Promise.all(Array.from({ length: Math.min(HANDS, todo.length) }, () => engine(lang)));
    await Promise.all(hands.map(async w => { while (todo.length && on()) { const n = todo.shift(); try { const r = await look(pdf, n, w); if (!on()) return; await putScan(b.id, n, r); tail = tail.then(() => retext(b.id, n, r)); await tail; wrote += r.length; await fresh(b.id, n); } catch (e) { if (!on()) return; console.warn('scan', n, e); if (e?.name === 'QuotaExceededError') { full = true; todo.length = 0; } bad++; } if (!on()) return; job.done++; job.n = n; chip(); hook(); while (document.hidden && matchMedia('(pointer:coarse)').matches && on()) await new Promise(r => setTimeout(r, 1500)); } }));
    if (on()) { if (full) toast('This device is out of space, so the reading stopped'); else if (!(wrote && $('#panel').dataset.kind === 'read' && !$('#panel').hidden)) toast(!list.length ? 'Every page here already has its words' : bad === list.length ? 'The pages could not be read here' : !wrote ? 'No printed words were found in this scan' : `Read ${plural(list.length - bad, 'page')}. Search and select work now`); stopScan(); }
  } catch (e) { console.error(e); if (on()) { stopScan(); toast(e.message === 'blocked' ? 'Reading scans is blocked on this page. It works at the GitHub address' : navigator.onLine ? 'The reading engine could not start here' : 'Go online once so Carrel can fetch the reading engine'); } } finally { hands.forEach(w => w.terminate()); pdf?.destroy(); if (job.run === me) stopScan(); }
}
// Hands the new words to a page that is already on screen
async function fresh(id, n) { const p = B.book?.id === id && pages.get(n); if (!p || !p.base) return; const A = B.A, g = B.gen, w = await words(await B.pdf.getPage(n), A, id); if (g === B.gen && !p.gone) { p.words = w; p.onwords?.(); } }
function chip() { const c = $('#scan'); c.hidden = !job.id; if (!job.id) return; const k = job.total ? job.done / job.total : 0; c.style.setProperty('--k', k * 360 + 'deg'); c.lastElementChild.textContent = job.total ? `Reading ${Math.min(job.done + 1, job.total)} of ${job.total}` : 'Getting ready to read'; c.setAttribute('aria-label', c.textContent + ', show'); }
// Picks up where it stopped if the app was closed half way
export function resumeScan() { const q = S.set.scanning, b = q && S.books.find(x => x.id === q.id); if (b) startScan(b, q.lang); else if (q) { S.set.scanning = null; saveSet(); } }
