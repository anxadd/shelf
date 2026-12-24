// Recall: every strip of tape is a card, spaced out as you get it right.
import { $, h, icon, day, addDays, plural } from './util.js';
import { S, get, marksLite, putMarks, marksOf } from './store.js';
import { openPdf, draw, fit } from './pdf.js';
import { stroke, useImages } from './ink.js';
import { sfx } from './audio.js';
const GAP = [0, 1, 3, 7, 16, 35];
export async function dueCards() { const t = day(), out = []; for (const b of S.books) { const m = await marksLite(b.id); for (const [n, p] of Object.entries(m.pages)) for (const c of p.t || []) if (c.due <= t) out.push({ b, n: +n, c }); } return out; }
let shut = null; export const shutRecall = () => shut?.();
export async function recall(openAt, done) {
  const box = $('#recall'); let q = (await dueCards()).sort((a, b) => a.c.due.localeCompare(b.c.due) || a.b.id.localeCompare(b.b.id) || a.n - b.n), known = 0, seen = 0, pdf = null, pid = null, key = null; const total = q.length; box.hidden = false;
  const close = () => { box.hidden = true; pdf?.destroy(); removeEventListener('keydown', keys, true); done(); }, keys = e => { e.stopPropagation(); if (e.key === 'Escape') close(); else if (key) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); key('flip'); } if (e.key === '1') key(0); if (e.key === '2') key(1); } }; addEventListener('keydown', keys, true); shut = close;
  const head = t => h('header', {}, h('div', {}, t), h('button', { 'aria-label': 'Close recall', html: icon('<path d="M6 6l12 12M18 6L6 18"/>'), onclick: close }));
  const end = () => { key = null; box.replaceChildren(head(''), h('div', { id: 'card' }, h('div', { className: 'done' }, h('b', {}, total ? `${known} of ${total}` : 'Nothing due'), h('p', {}, total ? (known === total ? 'All known. They come back when you are about to forget them.' : 'known first time. The missed ones went round again.') : 'Open a book, take the tape from the rack and cover an answer. It turns up here.'))), h('div', { className: 'btns' }, h('button', { className: 'btn go', onclick: close }, 'Back to the shelf'))); };
  const next = async () => {
    const k = q.shift(); if (!k) return end(); if (pid !== k.b.id) { pdf?.destroy(); try { pdf = await openPdf(await get('files', k.b.id), k.b.pw); pid = k.b.id; } catch { return next(); } }
    const m = await marksOf(k.b.id); useImages(m.imgs); const p2 = await pdf.getPage(Math.min(2, pdf.numPages)), v = p2.getViewport({ scale: 1 }), asp = k.b.leaf || v.width / v.height, c = k.c, W = Math.min(innerWidth - 32, 760), Hm = innerHeight - 240, D = Math.min(devicePixelRatio, 2.5);
    // a window on the page: enough around the strip to know the question
    const phone = innerWidth < 640, fw = Math.min(1, Math.max(phone ? .8 : 1, c.w + .1)), pw = W / fw, ph = pw / asp, H = Math.min(Hm, ph, 430), x0 = Math.max(0, Math.min(1 - fw, c.x + c.w / 2 - fw / 2)), y0 = Math.max(0, Math.min(1 - H / ph, c.y + c.h / 2 - H / ph * .62));
    const full = h('canvas', { width: Math.round(pw * D), height: Math.round(ph * D) }), pg = await pdf.getPage(k.n); await draw(pg, fit(pg, full.width, full.height), full); if (box.hidden) return; const g = full.getContext('2d'); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f2ecdf'; g.fillRect(0, 0, full.width, full.height); for (const s of m.pages[k.n].s) { g.globalCompositeOperation = s.t === 'mark' ? 'multiply' : 'source-over'; stroke(g, s, full.width, full.height); }
    const cv = h('canvas', { width: W * D, height: H * D, style: `width:${W}px;height:${H}px` }); cv.getContext('2d').drawImage(full, -x0 * full.width, -y0 * full.height); const place = t => `left:${(t.x - x0) * pw}px;top:${(t.y - y0) * ph}px;width:${t.w * pw}px;height:${t.h * ph}px`;
    const strips = m.pages[k.n].t.map(t => h('div', { className: 'tape', style: place(t) + (t.id === c.id ? '' : ';filter:saturate(.35) brightness(.8)') })), mine = strips[m.pages[k.n].t.findIndex(t => t.id === c.id)], fig = h('figure', {}, cv, strips), foot = h('div', { className: 'btns' }); let open = false;
    const flip = () => { if (open) return; open = true; mine.classList.add('off'); sfx.tape(); foot.replaceChildren(h('button', { className: 'btn', onclick: () => grade(0) }, 'Missed it'), h('button', { className: 'btn go', onclick: () => grade(1) }, 'Knew it')); };
    const grade = async ok => { if (!open) return; key = null; const mm = await marksOf(k.b.id), t = mm.pages[k.n]?.t.find(t => t.id === c.id); if (t) { if (ok) { if (!k.again) { t.box = Math.min(5, (t.box || 0) + 1); known++; } else t.box = 1; t.due = addDays(day(), GAP[t.box]); } else { t.box = 0; t.due = day(); q.splice(Math.min(3, q.length), 0, { ...k, again: true }); } await putMarks(k.b.id, mm, new Set()); } if (!k.again) seen++; next(); };
    fig.onclick = flip; foot.append(h('button', { className: 'btn go', onclick: flip }, 'Peel the tape'), h('button', { className: 'btn', onclick: () => { close(); openAt(k.b.id, k.n); } }, 'See the page')); key = a => a === 'flip' ? flip() : grade(a);
    box.replaceChildren(head(`${k.b.title}, page ${k.n}. ${plural(q.length + 1, 'card')} left`), h('div', { id: 'card' }, fig), foot);
  }; next();
}
