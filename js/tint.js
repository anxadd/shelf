// The room takes its colour from the book in front.
import { S } from './store.js';
import { clothOf } from './covers.js';
const hsl = x => { const [r, g, b] = [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16) / 255), a = Math.max(r, g, b), c = Math.min(r, g, b), l = (a + c) / 2, d = a - c; if (!d) return [30, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); return [(a === r ? ((g - b) / d + 6) % 6 : a === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60, s, l]; };
export function tintOf(b) {
  let [h, s0] = b ? hsl(clothOf(b)) : [32, .2]; const day = S.set.room === 'window'; if (!day && h > 32 && h < 75) h = 32 + (h - 32) * .12; const s = Math.min(s0, .74), c = (sat, l) => `hsl(${h.toFixed(0)} ${(sat * 100).toFixed(0)}% ${(l * 100).toFixed(0)}%)`;
  return day ? { wall: c(s * .34, .83), spot: c(s * .5, .95), floor: c(s * .3, .74), ink: c(s * .6, .11), soft: c(s * .35, .3), day: 1 } : { wall: c(s * .86, .235), spot: c(s * .98, .47), floor: c(s * .8, .135), ink: '#fffaf2', soft: c(s * .55, .85), day: 0 };
}
export function paintTint(t) { const r = document.documentElement; for (const k of ['wall', 'spot', 'floor', 'ink', 'soft']) r.style.setProperty('--t-' + k, t[k]); r.toggleAttribute('data-day', !!t.day); }
