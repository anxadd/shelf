// Small helpers shared by every file.
export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else if (k === 'html') e.innerHTML = v;            // fixed icons only, never a person's text
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter(x => x != null && x !== false));
  return e;
}
export const icon = d => `<svg viewBox="0 0 24 24">${d}</svg>`;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export function hash(s) { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.codePointAt(0), 16777619); return x >>> 0; }
export function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6D2B79F5 | 0, ((s ^ (s >>> 14)) >>> 0) / 4294967296)); }
export const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return day(new Date(y, m - 1, d + n)); };
export const daysTo = s => { const [y, m, d] = s.split('-').map(Number), n = new Date(); return Math.round((new Date(y, m - 1, d) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5); };
export const mins = s => s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min`;
let tt;
export function toast(text, act, fn) {
  const t = $('#toast'); t.replaceChildren(h('span', {}, text), act ? h('button', { onclick: () => { t.hidden = true; fn(); } }, act) : '');
  t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, act ? 7000 : 3200);
}
export async function save(name, blob) {
  if (window.claude?.use) {
    const d = await window.claude.use('downloads');
    if (!d) { toast('Saving files is not available here'); return false; }
    try { await d.save({ filename: name, data: blob }); } catch { toast('The file was not saved'); return false; }
    return true;
  }
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
// Ask twice instead of a dialog: the button itself becomes the question.
export function sure(btn, question, fn) {
  let armed = false; const was = btn.textContent;
  btn.addEventListener('click', () => { if (armed) return fn(); armed = true; btn.textContent = question; setTimeout(() => { armed = false; btn.textContent = was; }, 4000); });
  return btn;
}
export const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join('');
export const luma = c => (parseInt(c.slice(1, 3), 16) * .3 + parseInt(c.slice(3, 5), 16) * .59 + parseInt(c.slice(5, 7), 16) * .11) / 255;
