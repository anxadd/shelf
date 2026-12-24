import { $, $$, h, toast, plural } from './util.js';
import { S, openStore, loadState, saveBook, saveSet, saveLog, durable } from './store.js';
import { setup, start, refresh, choose, step, current, setRoom, setOn, openAnim, resetOpen, wake } from './home.js';
import { B, prepare, show, shut, turn, go, goBack, initReader, setTool, layout, flag, undoIt, zoomKey, setHits, clearSel, theme, warm, wantsFlow, isFlow, switchView, scrollKey, seek, lampDoes, askScan, holding } from './reader.js';
import { escape as benchEscape, depth as benchDepth } from './bench.js';
import { onBooks, onLocked, onText, shelve, unsaved, backup, restore, makeManual, addNotebook, index } from './books.js';
import * as P from './panels.js';
import { recall, dueCards, shutRecall } from './recall.js';
import { sfx } from './audio.js';
import { LIGHTS, lightKey, stock } from './room.js';
import { initNav } from './nav.js';
import { onSlow, setFx } from './fx.js';
import { job, survey, resumeScan } from './scan.js';
import { tintOf, paintTint } from './tint.js';
import { shown } from './store.js';

let opening = false;
const viewIcon = () => { const f = wantsFlow(); $('#r-view').innerHTML = f ? '<svg viewBox="0 0 24 24"><path d="M12 6c-2-1.500-5-2-8-1.500V18c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V4.500c-3-.5-6 0-8 1.500zM12 6v13.500"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M5 3h14v7.500H5zM5 13.500h14V21H5z"/></svg>'; };
async function flip() { const f = wantsFlow(); if (f) S.set.plain = false; await switchView(f ? 'book' : 'scroll'); viewIcon(); modes(); if (f) start().then(() => { setOn(false); }); }
const modes = () => { const p = S.set.plain; $('#mode').innerHTML = p ? '<svg viewBox="0 0 24 24"><path d="M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v4H4zM14 15h6v4h-6z"/></svg>'; $('#mode').title = p ? 'Back to the 3D shelf' : 'Normal mode, no 3D'; };
async function setMode(p) { if (p === S.set.plain) return; S.set.plain = p; S.set.view = p ? 'scroll' : 'book'; saveSet(); const id = current()?.id; if (B.book) { await switchView(S.set.view); viewIcon(); } await start(); if (B.book) setOn(false); modes(); refresh(id); }
let shownId = null, booted = false;
// The title, sized by how long it is, arriving a line at a time
function heading(text) { const t = $('#p-title'), n = [...text].length, longest = Math.max(...text.split(/\s+/).map(w => [...w].length)); t.style.setProperty('--n', longest > 13 || n > 58 ? 4 : n > 34 ? 3 : n > 16 ? 2 : 1); t.replaceChildren(h('span', {}, text)); const s = t.firstChild, words = text.split(/\s+/); s.replaceChildren(...words.flatMap((w, i) => [h('i', {}, w), i < words.length - 1 ? ' ' : ''])); const l = []; let y = null; for (const e of s.children) { if (y === null || Math.abs(e.offsetTop - y) > 6) { l.push([]); y = e.offsetTop; } l.at(-1).push(e.textContent); } t.replaceChildren(...l.map((ws, i) => h('span', { className: 'ln', style: `--i:${i}` }, h('span', {}, ws.join(' '))))); }
function plate(b, i = 0, n = 0) {
  const mine = S.books.some(x => !x.starter), empty = !b, welcome = !mine && !S.set.toured && (!b || b.starter), H = $('#hero'); H.classList.toggle('welcome', welcome); const tint = tintOf(b); paintTint(tint); $('meta[name=theme-color]').content = getComputedStyle(document.body).backgroundColor;
  const e = b && P.examLine(b), on = b && (b.at || 1) > 1, title = welcome ? 'Bring in your first book' : empty ? 'Nothing on this shelf' : b.title, line = welcome ? 'Add a PDF and it stands here as a real one: paper you can turn, write on and tape over.' : empty ? 'Add a PDF, or pick another shelf in the library.' : [on ? `Page ${b.at} of ${b.pages}` : plural(b.pages, 'page'), b.author].filter(Boolean).join(', '), cta = welcome || empty ? 'Add PDFs' : on ? 'Continue' : 'Open';
  if (shownId !== title || !booted) { const same = !booted && window.__boot?.title === title; shownId = title; heading(title); H.classList.remove('swap'); if (!same) { void H.offsetWidth; H.classList.add('swap'); } } booted = true;
  $('#p-line').replaceChildren(h('span', {}, line), e && !welcome ? h('b', {}, e) : ''); $('#p-open').textContent = cta; $('#p-open').onclick = welcome || empty ? () => $('#file').click() : () => open(); const d = $('#p-details'); d.hidden = empty && !welcome; d.textContent = welcome ? 'Look around' : 'Details'; d.onclick = welcome ? () => { S.set.toured = 1; saveSet(); plate(current(), i, n); } : () => P.detailsPanel(current()); $('#p-track').hidden = !b || welcome || !on; $('#p-track i').style.width = b ? (b.pages > 1 ? ((b.at || 1) - 1) / (b.pages - 1) * 100 : 0) + '%' : 0; $('#p-nav').hidden = n < 2 || welcome; $('#p-count').textContent = n ? `${i + 1} / ${n}` : '';
  document.body.classList.add('ready'); try { localStorage.setItem('carrel-boot', JSON.stringify({ title, line, cta, tint, exam: welcome ? '' : e || '', pct: $('#p-track').hidden ? 0 : parseFloat($('#p-track i').style.width), count: $('#p-nav').hidden ? '' : $('#p-count').textContent, plain: S.set.plain, n: $('#p-title').style.getPropertyValue('--n') })); } catch {}
}
async function due() { const n = (await dueCards()).length, d = $('#due'); d.hidden = !n; d.textContent = n > 99 ? '99+' : n; }
function room() { document.documentElement.dataset.room = S.set.room; setRoom(); paintTint(tintOf(current())); theme(); }
async function open(at) {
  const b = current(); if (!b || opening || B.book) return; opening = true; P.closePanel(); document.body.dataset.at = 'book';
  document.body.classList.add('going'); try { if (at) b.at = at; const ready = prepare(b); ready.catch(() => {}); await openAnim(false); await ready; $('#r-title').textContent = b.title; document.body.dataset.mode = 'reader'; $('#reader').dataset.paper = S.set.paper; viewIcon(); const up = show(true); setTimeout(() => setOn(false), 320); await up; if (!isFlow()) setTimeout(() => B.book && hint('turn', innerWidth > 640 ? 'Take a page by its corner and carry it over' : 'Drag a page across to turn it'), 900); } catch (e) { console.error(e); document.body.dataset.at = 'shelf'; toast(e.message === 'missing' ? 'The file for this book is gone from this browser' : 'This PDF could not be opened'); setOn(true); await openAnim(true); resetOpen(); }
  opening = false; document.body.classList.remove('going'); if (B.book) offer(B.book);
}
// Said once per book, a little after it opens
function offer(b) { if (b.asked || b.nb || b.starter) return; setTimeout(async () => { if (B.book !== b || job.id) return; const s = await survey(b, B.pdf).catch(() => null); if (B.book !== b || b.asked) return; if (s?.left.length > s?.low.length / 2) { b.asked = 1; saveBook(b); toast('This is a scan. Read it so you can search and select?', 'Read it', () => P.scanPanel(b)); } }, 5000); }
async function close() {
  if (!B.book || opening) return; opening = true; document.body.dataset.at = 'shelf'; const b = B.book; b.at = B.at; b.opened = Date.now(); saveBook(b); saveLog(); P.closePanel(); document.body.classList.add('going'); setOn(true); refresh(b.id); const flat = isFlow(); if (!flat) openAnim(false); await shut(); document.body.dataset.mode = 'shelf'; if (!flat) await openAnim(true); resetOpen(); wake(); opening = false; document.body.classList.remove('going'); due();
}
// Asked to leave while the book is still opening: it finishes, then turns round
async function leave() { document.body.dataset.at = 'shelf'; while (opening) await new Promise(r => setTimeout(r, 60)); if (B.book) close(); }
const select = id => { let i = shown().findIndex(b => b.id === id); if (i < 0) { S.set.shelf = ''; saveSet(); refresh(id); } else choose(i, true); };
async function openAt(id, n, q, pages) { if (B.book?.id === id) { go(n); } else { if (B.book) await close(); select(id); await new Promise(r => setTimeout(r, 420)); await open(n); } if (q && B.book) { const k = q.toLowerCase(), hit = pages.flatMap((p, i) => p.toLowerCase().includes(k) ? [i + 1] : []); setHits(q, hit, Math.max(0, hit.indexOf(n))); } }
Object.assign(P.app, { select, openAt, room, light: theme, mode: setMode, home: () => { viewIcon(); modes(); start().then(() => { if (B.book) setOn(false); }); }, leave: async () => { if (B.book) await close(); }, done: id => { refresh(id); due(); index(); }, changed: b => { if (B.book) { $('#r-title').textContent = b.title; theme(); } refresh(b.id); } });

const KEYS = { find: () => P.libraryPanel(), tools: () => P.toolsPanel(), add: P.addPanel, library: () => P.libraryPanel(), log: P.logPanel, room: () => P.roomPanel(), recall: () => { P.closePanel(); recall(openAt, due); } };
$$('[data-k]').forEach(b => b.onclick = () => { if (!$('#panel').hidden && P.closePanel() && b === KEYS.on) { KEYS.on = null; return; } KEYS.on = b; KEYS[b.dataset.k](); }); P.dragShut();
$('#p-prev').onclick = () => step(-1); $('#p-next').onclick = () => step(1); $('#brand').onclick = () => P.libraryPanel(); $('#panel-x').onclick = () => P.closePanel(); $('#panel-back').onclick = () => P.backPanel();
$('#r-back').onclick = leave; $('#r-view').onclick = flip; $('#mode').onclick = () => setMode(!S.set.plain); $('#r-find').onclick = () => P.findPanel(); $('#r-contents').onclick = P.contentsPanel; $('#r-look').onclick = P.lookPanel; $('#r-mark').onclick = flag; $('#r-focus').onclick = P.focusPanel; $('#r-return').onclick = goBack; $('#f-prev').onclick = () => turn(-1); $('#f-next').onclick = () => turn(1); $('#wheels').onclick = () => seek(); $('#seek-n').onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') seek(false); if (e.key === 'Enter') { const n = parseInt(e.target.value, 10); seek(false); if (n) go(n); } }; lampDoes(() => { const l = Object.keys(LIGHTS); S.set.room = l[(l.indexOf(lightKey()) + 1) % l.length]; saveSet(); sfx.thud(); room(); });
for (const q of ['#stage', '#scroll', '#list']) $(q).addEventListener('pointerdown', () => P.closePanel()); $('#room').addEventListener('pointerdown', () => P.closePanel());
$('#file').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) { P.closePanel(); shelve(f); } }; $('#folder').onchange = e => { const f = [...e.target.files]; e.target.value = ''; P.closePanel(); shelve(f, true); }; $('#restore').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) restore(f); };
let over = 0; addEventListener('dragover', e => { if (![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); $('#drop').hidden = false; clearTimeout(over); over = setTimeout(() => $('#drop').hidden = true, 250); }); addEventListener('drop', async e => { e.preventDefault(); $('#drop').hidden = true; const f = [...e.dataTransfer.files]; if (B.book) await close(); shelve(f); });

addEventListener('keydown', e => {
  const t = e.target, typing = /INPUT|TEXTAREA|SELECT/.test(t.tagName) && t.type !== 'checkbox' && t.type !== 'range', k = e.key; if (k === 'Escape') { if (P.backPanel() || benchEscape()) return; for (const q of ['#inkopts', '#box', '#seek']) if (!$(q).hidden) { $(q).hidden = true; return; } if (B.book && holding()) return setTool('glass'); if (B.book && B.tool !== 'hand') return setTool('hand'); if (!$('#pick').hidden) return clearSel(); if (!$('#found').hidden) return setHits(''); if (B.book) leave(); return; } if (typing || !$('#recall').hidden || !$('#bench').hidden) return;
  const c = k.toLowerCase(); if (e.metaKey || e.ctrlKey) { if (c === 'z' && B.book) { e.preventDefault(); undoIt(!e.shiftKey); } if (c === 'p' && !window.claude) { e.preventDefault(); P.print(B.book || current()); } if (c === 'f') { e.preventDefault(); B.book ? P.findPanel() : P.libraryPanel(); } return; } if (e.altKey) return;
  if (k === '/') { e.preventDefault(); return B.book ? P.findPanel() : P.libraryPanel(); }
  if (k === '?') return P.roomPanel(true);
  if (!B.book) { const m = { ArrowLeft: () => step(-1), ArrowRight: () => step(1), Home: () => choose(0), End: () => choose(1e9), Enter: () => /BUTTON/.test(t.tagName) || open() }[k]; if (m && $('#panel').hidden) m(); return; }
  const T = { v: 'hand', s: 'words', p: 'pen', n: 'pencil', h: 'mark', t: 'tape', k: 'note', e: 'erase', m: 'glass', o: 'shape', x: 'text', i: 'sign', a: 'pick' }; if (T[c]) return setTool(T[c]);
  const far = innerHeight * .85, m = { ArrowDown: () => scrollKey(90), ArrowUp: () => scrollKey(-90), Delete: () => { const b = [...$$('#pick button')].find(b => b.textContent === 'Delete'); b?.click(); }, Backspace: () => m.Delete(), w: flip, ArrowRight: () => turn(1), PageDown: () => scrollKey(far) || turn(1), ' ': () => /BUTTON/.test(t.tagName) || scrollKey(e.shiftKey ? -far : far) || turn(e.shiftKey ? -1 : 1), ArrowLeft: () => turn(-1), PageUp: () => scrollKey(-far) || turn(-1), Home: () => go(1), End: () => go(1e9), b: flag, c: P.contentsPanel, g: () => { e.preventDefault(); seek(true); }, f: P.focusPanel, z: () => undoIt(!e.shiftKey), r: goBack, '+': () => zoomKey(1), '=': () => zoomKey(1), '-': () => zoomKey(-1), 0: () => zoomKey(0) }[k.length === 1 ? c : k]; m?.();
});

// Names on hover, with the key that does the same
let tipT = 0; const tip = $('#tip'); for (const b of $$('button[title]')) { b.dataset.tip = b.title; b.removeAttribute('title'); }
addEventListener('pointerover', e => { const b = e.pointerType === 'mouse' && e.target.closest?.('[data-tip],button[title]'); clearTimeout(tipT); tip.hidden = true; if (!b) return; if (b.title) { b.dataset.tip = b.title; b.removeAttribute('title'); } tipT = setTimeout(() => { if (!b.isConnected) return; const m = b.dataset.tip.match(/^(.*?)(?: \(([^)]+)\))?$/); tip.replaceChildren(m[1], m[2] ? h('kbd', {}, m[2]) : ''); tip.hidden = false; const r = b.getBoundingClientRect(), t = tip.getBoundingClientRect(); tip.style.left = Math.min(innerWidth - t.width - 8, Math.max(8, r.left + r.width / 2 - t.width / 2)) + 'px'; tip.style.top = (r.top > innerHeight / 2 ? r.top - t.height - 8 : r.bottom + 8) + 'px'; }, 380); });
addEventListener('pointerdown', () => { clearTimeout(tipT); tip.hidden = true; $('#hint').hidden = true; }, true);
export function hint(k, text, ms = 7000) { const s = S.set.seen ||= {}; if (s[k]) return; s[k] = 1; saveSet(); const e = $('#hint'); e.textContent = text; e.hidden = false; setTimeout(() => e.hidden = true, ms); }

// A PDF handed over by the phone's share sheet, or opened with Carrel from a folder
async function take(files) { if (B.book) await close(); const b = await shelve(files); if (b && files.length === 1) { select(b.id); await new Promise(r => setTimeout(r, 420)); open(); } }
async function inbox() {
  window.launchQueue?.setConsumer(async p => { if (p.files?.length) take(await Promise.all(p.files.map(f => f.getFile()))); });
  if (!location.search.includes('in=')) return false; history.replaceState(null, '', './'); try { const c = await caches.open('inbox'), f = []; for (const k of await c.keys()) { const r = await c.match(k); f.push(new File([await r.blob()], decodeURIComponent(r.headers.get('x-name')), { type: r.headers.get('x-type') || 'application/pdf' })); await c.delete(k); } if (f.length) take(f); return f.length > 0; } catch { return false; }
}
function nudge() { if (!unsaved() || Date.now() - (S.set.nudged || 0) < 7 * 864e5) return; S.set.nudged = Date.now(); saveSet(); setTimeout(() => B.book || toast('Your shelf has no recent backup', 'Back up', backup), 4500); }
// Kept on the device for offline use. A new version waits until it is asked for, so nothing changes under an open book.
async function offline() {
  if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || location.search.includes('sw'))) return; try { const had = !!navigator.serviceWorker.controller, r = await navigator.serviceWorker.register('sw.js'), ask = w => toast('A new version of Carrel is ready', 'Reload', () => w.postMessage('go')); let done = false;
    navigator.serviceWorker.addEventListener('controllerchange', async () => { if (!had || done) return; done = true; if (B.book) await close(); location.reload(); }); if (r.waiting && had) ask(r.waiting); r.addEventListener('updatefound', () => { const w = r.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) ask(w); }); }); } catch {}
}

(async () => {
  await Promise.all([openStore().then(loadState), ...['600 40px "Barlow Condensed"', '500 40px "Barlow Condensed"', '600 40px "Libre Caslon Condensed"', '500 40px "Libre Caslon Condensed"', '500 20px Barlow', '600 20px Barlow'].map(f => document.fonts.load(f).catch(() => {}))]);
  document.documentElement.dataset.room = lightKey(); stock(); initReader(P.findPanel, P.notePanel); askScan(P.scanPanel); onSlow(() => toast('Page turns were slow here, so effects are now light. Text stays sharp', 'Undo', () => setFx('full'))); onBooks((id, single) => { if (id) S.set.toured = 1; refresh(id); due(); if (single && S.set.plain) open(); }); onLocked(P.lockedPanel); onText(P.textPanel); setup({ pick: plate, open: () => open(), details: P.detailsPanel }); modes();
  const POPS = ['#pick', '#inkopts', '#box', '#seek'], up = () => POPS.filter(q => !$(q).hidden); initNav([{ count: P.panelDepth, back: P.backPanel }, { count: benchDepth, back: benchEscape }, { count: () => +!$('#recall').hidden, back: shutRecall }, { count: () => document.body.dataset.at === 'book' && up().length ? 1 : 0, back: () => { clearSel(); up().forEach(q => $(q).hidden = true); } }, { count: () => +(document.body.dataset.at === 'book' && holding()), back: () => setTool('glass') }, { count: () => +(document.body.dataset.at === 'book'), back: leave }], ['body', '#panel', '#bench', '#recall', '#glass', ...POPS]);
  if (!await start()) toast('3D is switched off in this browser, so this is the normal view'); modes();
  const first = !S.set.started && !S.books.length; if (first) { plate(null); try { await makeManual(); S.set.started = 1; saveSet(); } catch (e) { console.error(e); } } refresh();
  if (first) (async () => { try { await addNotebook('Lecture notes', 'lines', true); await addNotebook('Rough work', 'grid', true); refresh(current()?.id); } catch (e) { console.error(e); } })();
  $('#scan').onclick = () => { const b = S.books.find(x => x.id === job.id); if (b) P.scanPanel(b); }; setTimeout(resumeScan, 6000); due(); setTimeout(index, 3000); if (!S.set.plain && !wantsFlow()) setTimeout(warm, 2200); if (!durable) toast('This browser is not storing anything. Books last until you close it.');
  if (window.claude) nudge(); else { offline(); inbox().then(got => got || nudge()); }
})();
