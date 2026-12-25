// Shelving PDFs, blank notebooks, exports and backup.
import { h, uid, toast, save, plural, day } from './util.js';
import { S, get, put, del, saveBook, saveSet, saveLog, allScan, putScans, marksOf, putMarks, dropMarks } from './store.js';
import { openPdf, draw, fit, bookText } from './pdf.js';
import { judge, CLOTH } from './covers.js';
let after = () => {}; export const onBooks = f => after = f;
const tidy = s => (s = s.replace(/\.pdf$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim(), s[0]?.toUpperCase() + s.slice(1));
const junk = /^(microsoft|untitled|slide ?\d*$|document\d*$|powerpoint|presentation\d*$|title$|.*\.(docx?|pptx?|pdf|indd|tex|dvi|qxd)$)/i;
export async function addPdf(blob, name, extra = {}) {
  const pdf = await openPdf(blob, extra.pw); try {
    const info = (await pdf.getMetadata().catch(() => null))?.info || {}, p = await pdf.getPage(1), v = p.getViewport({ scale: 1 }), w = 1280, hh = Math.round(w * v.height / v.width), c = h('canvas', { width: w, height: hh }); await draw(p, fit(p, w, hh), c);
    const j = judge(c), mt = (info.Title || '').trim(), b = { id: uid(), title: mt.length > 3 && !junk.test(mt) ? mt : (name && tidy(name)) || 'Untitled', author: (info.Author || '').trim().replace(/^(anonymous|unknown|user|admin|owner|windows user|hp|dell|lenovo|asus|acer)$/i, '').slice(0, 80), pages: pdf.numPages, aspect: v.width / v.height, name, size: blob.size, added: Date.now(), at: 1, far: 1, shelf: '', cover: j.cover, cloth: j.cloth, hd: 1, ...extra };
    b.thumb = await new Promise(r => c.toBlob(r, 'image/jpeg', .92)); await put('files', b.id, blob); await saveBook(b); S.books.push(b); return b;
  } finally { pdf.destroy(); }
}
export async function shelve(files, asShelf) {
  const l = [...files].filter(f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf'), plain = asShelf ? [] : [...files].filter(f => isText(f)); if (plain.length) { askType(plain); if (!l.length) return; } if (!l.length) { toast('No PDFs or text files in there'); return; } let ok = 0, dup = 0, same, bad = [], last; const locked = [];
  for (const [i, f] of l.entries()) {
    same = S.books.find(b => b.name === f.name && b.size === f.size) || same; if (S.books.some(b => b.name === f.name && b.size === f.size)) { dup++; continue; } toast(l.length > 1 ? `Shelving ${i + 1} of ${l.length}` : 'Shelving…');
    const parts = (f.webkitRelativePath || '').split('/'); try { last = await addPdf(f, f.name, { shelf: asShelf && parts.length > 1 ? parts.at(-2) : S.set.shelf }); ok++; } catch (e) { if (e?.name === 'PasswordException') { locked.push(f); continue; } bad.push(e?.name === 'QuotaExceededError' ? 'This device is out of space' : `${f.name} could not be read`); }
  }
  if (last) S.set.shelf && asShelf && (S.set.shelf = ''); after(last?.id, l.length === 1 && ok === 1); if (locked.length) { askKey(locked); if (!ok && !bad.length) return; } toast(bad[0] ? bad[0] + (bad.length > 1 ? `, and ${bad.length - 1} more` : '') : ok ? plural(ok, 'book') + ' shelved' : dup ? 'Already on the shelf' : 'Nothing to add'); index(); return last || same;
}
const isText = f => /\.(txt|text|md|markdown)$/i.test(f.name) || f.type === 'text/plain' || f.type === 'text/markdown'; let askType = () => {}; export const onText = f => askType = f;
// A set book goes on the shelf as a PDF, with every word's place kept so search and selecting are exact
export async function addSet(r, d) { const b = await addPdf(new Blob([r.bytes], { type: 'application/pdf' }), d.title + '.pdf', { title: d.title, author: d.author, cover: false, cloth: null, shelf: S.set.shelf, set: 1 }); await putScans(b.id, r.words); after(b.id); index(); return b; }
// Reads books for search, one at a time, and only while nothing is open
let askKey = () => {}; export const onLocked = f => askKey = f;
let idx = false; const quiet = () => new Promise(r => window.requestIdleCallback ? requestIdleCallback(r, { timeout: 4000 }) : setTimeout(r, 400));
export async function index() { if (idx) return; idx = true; for (const b of [...S.books]) { await quiet(); while (document.body.dataset.mode === 'reader' || document.hidden) await new Promise(r => setTimeout(r, 3000)); try { const old = b.cover && !b.hd; if (!old && await get('text', b.id)) continue; const blob = await get('files', b.id); if (!blob) continue; const p = await openPdf(blob, b.pw); await bookText(b.id, p); if (old) { const g = await p.getPage(1), v = g.getViewport({ scale: 1 }), c = h('canvas', { width: 1280, height: Math.round(1280 * v.height / v.width) }); await draw(g, fit(g, 1280, c.height), c); b.thumb = await new Promise(r => c.toBlob(r, 'image/jpeg', .92)); b.hd = 1; await saveBook(b); after(); } await p.destroy(); } catch {} } idx = false; }
// Kept in hand for a moment, so a removal can be taken back with everything it had
export async function removeBook(b) { const file = await get('files', b.id), marks = file && { ...await marksOf(b.id), ocr: await allScan(b.id) }; S.books = S.books.filter(x => x !== b); for (const s of ['books', 'files', 'text']) await del(s, b.id); await dropMarks(b.id); after(); if (!file) return toast('Removed');
  let back = false; toast(`Removed “${b.title.length > 30 ? b.title.slice(0, 29) + '…' : b.title}”`, 'Undo', async () => { if (back || S.books.some(x => x.id === b.id)) return; back = true; try { await put('files', b.id, file); await putMarks(b.id, marks); await saveBook(b); S.books.push(b); after(b.id); toast('Back on the shelf'); index(); } catch (e) { console.error(e); for (const t of ['books', 'files']) await del(t, b.id).catch(() => {}); toast(e?.name === 'QuotaExceededError' ? 'This device is out of space, so it could not come back' : 'It could not be brought back'); } }); }

const lib = () => window.PDFLib ? Promise.resolve(window.PDFLib) : new Promise((ok, no) => document.head.append(h('script', { src: new URL('../vendor/pdf-lib.min.js', import.meta.url).href, onload: () => ok(window.PDFLib), onerror: no })));
const RULE = { grid: 'Graph', lines: 'Ruled', dots: 'Dotted', blank: 'Plain' };
export async function notebook(title, kind, n = 60) {
  const L = await lib(), d = await L.PDFDocument.create(), W = 420, H = 594, c = L.rgb(.62, .66, .7); d.setTitle(title);
  for (let i = 0; i < n; i++) { const p = d.addPage([W, H]); if (kind === 'grid') { let s = ''; for (let x = 14; x <= W - 14; x += 14) s += `M${x} 14V${H - 14}`; for (let y = 14; y <= H - 13; y += 14) s += `M14 ${y}H${W - 14}`; p.drawSvgPath(s, { x: 0, y: H, borderColor: c, borderWidth: .35 }); } else if (kind === 'lines') { let s = ''; for (let y = 62; y < H - 20; y += 19) s += `M0 ${y}H${W}`; p.drawSvgPath(s, { x: 0, y: H, borderColor: c, borderWidth: .5 }); p.drawSvgPath(`M54 0V${H}`, { x: 0, y: H, borderColor: L.rgb(.85, .5, .42), borderWidth: .5 }); } else if (kind === 'dots') { let s = ''; for (let x = 21; x < W; x += 14) for (let y = 21; y < H; y += 14) s += `M${x - .5} ${y}h1`; p.drawSvgPath(s, { x: 0, y: H, borderColor: c, borderWidth: 1 }); } }
  return new Blob([await d.save()], { type: 'application/pdf' });
}
export async function addNotebook(title, kind, quiet) { const b = await addPdf(await notebook(title, kind), title + '.pdf', { cover: false, cloth: null, title, author: '', nb: 1, starter: quiet ? 1 : 0, shelf: S.set.shelf }); if (!quiet) after(b.id); return b; }
export { RULE };

/* The manual: made on first run, so the shelf starts with a real book */
export async function makeManual() {
  const L = await lib(), d = await L.PDFDocument.create(), F = await d.embedFont(L.StandardFonts.TimesRoman), G = await d.embedFont(L.StandardFonts.HelveticaBold), W = 400, H = 566, ink = L.rgb(.1, .09, .09), hot = L.rgb(.9, .37, .1); d.setTitle('How Carrel works'); const cover = d.addPage([W, H]); cover.drawText('How Carrel works', { x: 40, y: 480, size: 22, font: G });
  const P = [
    ['Turning pages', ['Take a page anywhere and carry it over, or tap its outer side. It has weight: let go early and it falls back. Catch one in the air, or send several over at once.', 'Tap the middle to hide every control. Tap again to bring them back.', 'Pinch, or tap twice in the middle, to zoom. Drag the ruler at the bottom to travel; a few sheets go over together, and a button offers the way back.']],
    ['Writing on it', ['The rack holds pens, a highlighter, an eraser, shapes, text boxes and your signature. Press a tool that is already in use to change its colour and width.', 'Hold the pen still at the end of a stroke and it straightens into a line, box or oval.', 'The arrow tool moves, resizes and recolours anything you have put on a page.', 'With a stylus, the pen writes while your fingers go on turning pages.']],
    ['Recall tape', ['Drag the tape over an answer and it is covered. Tap to peel it. It sticks itself back down when you leave the page.', 'Every strip also becomes a card. Recall, on the shelf, shows the ones that are due: say the answer, peel, and mark it known or missed.', 'Known cards come back after 1, 3, 7, 16 and 35 days. Missed ones come back today.', 'Try it here.  Ohm says V equals:', '        I x R']],
    ['Exam dates', ['Press Details on a book and give it an exam date. The shelf then shows the days left and the pages a day it takes to finish in time.', 'Arrange the library by exam to put the nearest one first.']],
    ['Words and notes', ['Hold a word, or use the select tool, to copy it, highlight it, tape it over or find it elsewhere in the book.', 'Library search looks inside every book on the shelf at once.', 'Export notes from Details: highlights, notes and tape come out as one Markdown file that pastes cleanly into Notion.']],
    ['Normal mode', ['Prefer it plain? The switch at the top turns the shelf into a list and the book into scrolling pages. The button at the top of the reader changes just the reader.', 'PDF tools join, split, trim and shrink files, and remove, turn or reorder their pages. Your marks move with their pages.']],
    ['Focus and the log', ['The timer winds like a kitchen timer: turn the dial, press start, and a bell rings at the end.', 'The log counts minutes actually spent reading. It stops when you do.']],
    ['Keeping it safe', ['Everything stays in this browser and nothing is uploaded. That also means clearing the browser clears the shelf.', 'Settings, then Backup, saves every book and mark into one file. Restore it on any device.']],
  ]; let tapeAt;
  P.forEach(([t, ps], i) => { const p = d.addPage([W, H]); p.drawText(t, { x: 44, y: H - 84, size: 25, font: G, color: ink }); p.drawRectangle({ x: 44, y: H - 100, width: 34, height: 4, color: hot }); let y = H - 136; for (const s of ps) { let l = ''; const out = []; for (const w of s.split(' ')) { if (F.widthOfTextAtSize(l + ' ' + w, 14) > W - 88) { out.push(l); l = w; } else l = l ? l + ' ' + w : w; } out.push(l); if (s.includes('I x R')) tapeAt = { n: i + 2, x: .1, y: (H - y - 14) / H, w: .15, h: .036 }; for (const o of out) { p.drawText(o, { x: 44, y, size: 14, font: F, color: ink }); y -= 20; } y -= 11; } p.drawText(String(i + 2), { x: W / 2 - 4, y: 32, size: 11, font: F, color: ink }); });
  const b = await addPdf(new Blob([await d.save()], { type: 'application/pdf' }), 'How Carrel works.pdf', { cover: false, cloth: CLOTH[0], title: 'How Carrel works', author: '', starter: 1, added: Date.now() + 1 });
  await putMarks(b.id, { imgs: {}, flags: [4], pages: { [tapeAt.n]: { s: [], n: [], t: [{ id: uid(), ...tapeAt, n: undefined, a: 'I x R', box: 0, due: day() }] } } }); return b;
}

/* Exports */
export async function notesMd(b) {
  const m = await marksOf(b.id), o = [`# ${b.title}`, b.author ? b.author + '\n' : '']; for (const n of Object.keys(m.pages).map(Number).sort((a, b) => a - b)) { const p = m.pages[n], l = []; for (const s of p.s) if (s.x) l.push(s.t === 'text' ? s.x + '\n' : '> ' + s.x + '\n'); for (const t of p.t) if (t.a) l.push('- [ ] Recall: ' + t.a); for (const t of p.n) l.push('- ' + t.text.replace(/\n/g, '\n  ')); if (l.length) o.push(`## Page ${n}\n`, ...l, ''); } return o.length > 2 ? o.join('\n') : '';
}
const MAGIC = 'CARREL1\n';
export async function backup() {
  toast('Packing the shelf…'); const parts = [], list = []; for (const b of S.books) { const f = await get('files', b.id); if (!f) continue; const { thumb, ...meta } = b; list.push({ meta, marks: { ...await marksOf(b.id), ocr: await allScan(b.id) }, size: f.size, tsize: thumb?.size || 0 }); parts.push(f); if (thumb) parts.push(thumb); }
  const head = new TextEncoder().encode(JSON.stringify({ v: 2, list, log: S.log, set: S.set })), len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, head.length); if (await save(`Carrel ${day()}.carrel`, new Blob([MAGIC, len, head, ...parts])) !== false) { S.set.backed = Date.now(); saveSet(); }
}
// Reads the whole index and checks that every byte it promises is there, before anything on the shelf is touched
class Bad extends Error {}
async function unpack(file) {
  if (await file.slice(0, 8).text() !== MAGIC) throw new Bad('That is not a Carrel backup'); const hurt = 'This backup is damaged or was cut off. Nothing was changed'; let H; const n = file.size >= 12 ? new DataView(await file.slice(8, 12).arrayBuffer()).getUint32(0) : 0;
  try { H = JSON.parse(await file.slice(12, 12 + n).text()); } catch { throw new Bad(hurt); } if ((H.v || 1) > 2) throw new Bad('This backup comes from a newer Carrel. Update this one first');
  const whole = x => Number.isSafeInteger(x) && x >= 0, seen = new Set(); if (!Array.isArray(H.list)) throw new Bad(hurt); let o = 12 + n;
  for (const x of H.list) { const m = x?.meta; if (!m || typeof m.id !== 'string' || !/^\w+$/.test(m.id) || seen.has(m.id) || typeof m.title !== 'string' || !(m.pages > 0) || !x.marks || typeof x.marks.pages !== 'object' || !whole(x.size) || !x.size || !whole(x.tsize || 0)) throw new Bad(hurt); seen.add(m.id); x.from = o; o += x.size + (x.tsize || 0); }
  if (o !== file.size) throw new Bad(hurt); for (const x of H.list) if (!(await file.slice(x.from, x.from + Math.min(1024, x.size)).text()).includes('%PDF')) throw new Bad(hurt); return H;
}
const wipe = async id => { for (const t of ['books', 'files', 'text']) await del(t, id); await dropMarks(id); };
export async function restore(file) {
  const put1 = []; try {
    const H = await unpack(file), add = H.list.filter(x => !S.books.some(b => b.id === x.meta.id)), need = add.reduce((s, x) => s + x.size, 0) * 1.1, e = await navigator.storage?.estimate?.().catch(() => null); if (e?.quota && e.quota - e.usage < need) throw new Bad('This device does not have room for that backup. Nothing was changed'); if (add.length) toast(`Restoring ${plural(add.length, 'book')}…`);
    // A book's own record goes in last, so one that is only half there is never on the shelf
    const got = []; for (const x of add) { put1.push(x.meta.id); const z = x.from + x.size, b = { ...x.meta, thumb: x.tsize ? new Blob([await file.slice(z, z + x.tsize).arrayBuffer()], { type: 'image/jpeg' }) : null }; await put('files', b.id, new Blob([await file.slice(x.from, z).arrayBuffer()], { type: 'application/pdf' })); await putMarks(b.id, { ...x.marks, ocr: x.marks.ocr || {} }); await saveBook(b); got.push(b); }
    const old = H.list.some(x => x.meta.starter) ? S.books.filter(b => b.starter && !b.opened && !H.list.some(x => x.meta.id === b.id)) : []; S.books = [...S.books.filter(b => !old.includes(b)), ...got]; put1.length = 0; for (const b of old) await wipe(b.id);
    for (const [d, v] of Object.entries(H.log || {})) if (/^\d{4}-\d\d-\d\d$/.test(d) && v?.s >= 0 && (!S.log[d] || S.log[d].s < v.s)) S.log[d] = v; await saveLog(); after(); toast(got.length ? plural(got.length, 'book') + ' restored' : 'Every book in it is already here'); index();
  } catch (e) { for (const id of put1) await wipe(id).catch(() => {}); if (!(e instanceof Bad)) console.error(e); toast(e instanceof Bad ? e.message : e?.name === 'QuotaExceededError' ? 'This device ran out of space. Nothing was changed' : 'The restore did not finish. Nothing was changed'); }
}
// A week with books on the shelf and no backup is worth one line, and only one a week
export const unsaved = () => { const own = S.books.filter(b => !b.starter); if (!own.length) return false; const from = S.set.backed || Math.min(...own.map(b => b.added)); return Date.now() - from > 7 * 864e5 && own.some(b => Math.max(b.opened || 0, b.added) > (S.set.backed || 0)); };
