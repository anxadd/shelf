// How much dressing the 3D gets. Light drops paper grain, leather and desk relief, half the shadow detail and the tilt under the mouse. It never touches the sharpness of pages or text.
import { S, saveSet } from './store.js';
export const lite = () => S.set.fx === 'light' || (S.set.fx !== 'full' && !!S.set.slow);
let hooks = []; export const onFx = f => hooks.push(f); export const applyFx = () => hooks.forEach(f => f());
export function setFx(v) { S.set.fx = v; S.set.slow = 0; saveSet(); applyFx(); }
// Watches how long frames take while something moves. If most of them are late, light is switched on once things are still.
let t = [], told = () => {}; export const onSlow = f => told = f;
export function sample(ms, still) { if (S.set.fx === 'full' || lite()) return; if (ms > 4 && ms < 400) t.push(ms); if (t.length > 90) t.shift(); if (!still || t.length < 50) return; const mid = [...t].sort((a, b) => a - b)[t.length >> 1]; t = []; if (mid > 23) { S.set.slow = 1; saveSet(); applyFx(); told(); } }
// Takes the relief off a material, or puts it back
export function relief(m, on) { if (!m || (!m.bumpMap && !m.userData.bump)) return; m.userData.bump ||= m.bumpMap; const w = on ? m.userData.bump : null; if (m.bumpMap === w) return; m.bumpMap = w; m.needsUpdate = true; }
export function shadowSize(l, n) { if (l.shadow.mapSize.x === n) return; l.shadow.mapSize.set(n, n); l.shadow.map?.dispose(); l.shadow.map = null; }
