// What you see before opening a book: the 3D room, or a plain list. The room's code is only fetched if it is wanted.
import { $, h, icon, clamp } from './util.js';
import { S, shown } from './store.js';
import { drawCover } from './covers.js';
let room = null, booting = null, pick = () => {}, open = () => {}, details = () => {}, list = [], cur = null, io = null, pending = null;
const plain = () => S.set.plain || !room;
export function setup(o) { pick = o.pick; open = o.open; details = o.details; }
export async function start() {
  document.body.toggleAttribute('data-plain', S.set.plain); $('#list').hidden = !S.set.plain; if (S.set.plain) { room?.setOn(false); return true; }
  if (!room) { booting ||= import('./shelf.js').then(m => { m.initShelf($('#room'), (b, i, n) => { cur = b; pick(b, i, n); }, open); room = m; }); try { await booting; } catch (e) { console.error(e); booting = null; S.set.plain = true; start(); return false; } } room.setOn(true); return true;
}
export const current = () => plain() ? cur : room.current();
export function refresh(id) { list = shown(); if (plain()) { cur = list.find(b => b.id === id) || cur && list.find(b => b.id === cur.id) || list[0]; if (S.set.plain) draw(); pick(cur); } else room.refresh(id || cur?.id); }
export function choose(i, quiet) { if (plain()) { cur = shown()[clamp(i, 0, shown().length - 1)]; pick(cur); } else room.choose(i, quiet); }
export function step(d) { if (!plain()) room.step(d); }
export const setRoom = () => room?.setRoom(), setOn = v => { if (!S.set.plain) room?.setOn(v); }, openAnim = b => plain() ? Promise.resolve() : room.openAnim(b), resetOpen = () => room?.resetOpen(), wake = () => room?.wake();
export function coverOf(b, w = 200) { const a = b.aspect || .707; if ((b.cover || (!b.nb && !b.starter && b.cover !== false)) && b.thumb) { const u = URL.createObjectURL(b.thumb), i = h('img', { alt: '', width: Math.round(w), height: Math.round(w / a) }); i.onload = () => URL.revokeObjectURL(u); i.src = u; return i; } return drawCover({ ...b, cover: false }, w, Math.round(w / a)); }
function draw() {
  const box = $('#list'), top = box.scrollTop; io?.disconnect();
  io = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { io.unobserve(e.target); const b = list.find(b => b.id === e.target.dataset.id); if (!b) continue; const s = e.target.querySelector('.cv'); s.replaceChildren(coverOf(b, 300)); } }, { root: box, rootMargin: '300px' });
  const vols = list.map(b => { const e = h('div', { className: 'vol' }, h('button', { onclick: () => { cur = b; open(); } }, h('div', { className: 'cv' }), h('div', { className: 't' }, b.title), h('small', {}, (b.at || 1) > 1 ? `Page ${b.at} of ${b.pages}` : `${b.pages} pages`), h('div', { className: 'bar' }, h('i', { style: `width:${(b.pages > 1 ? ((b.at || 1) - 1) / (b.pages - 1) : 0) * 100}%` }))), h('button', { className: 'more', 'aria-label': `Details of ${b.title}`, html: icon('<circle cx="12" cy="5.500" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="18.500" r="1"/>'), onclick: () => { cur = b; details(b); } })); e.dataset.id = b.id; return e; });
  box.replaceChildren(h('header', {}, h('h1', {}, 'Library'), h('p', {}, list.length === 1 ? '1 book' : `${list.length} books`)), h('div', {}, vols)); box.scrollTop = top; vols.forEach(v => io.observe(v));
}
