// What stands around the book: the light it is read by, the paper it is printed on, the table under it and the paper inside its covers.
import * as T from 'three';
import { S } from './store.js';
import { rng, hash, mix, clamp, lerp } from './util.js';

/* ---- Lights ---- */
// c the light, f what the room gives back, k how much of it, d the table's tone, at where it stands, amp how restless it is
export const LIGHTS = {
  desk: { name: 'Desk lamp', c: '#ffe0b8', f: '#dcb795', k: .42, d: '#c9b498', at: [15, 21, 38], amp: 0 },
  candle: { name: 'Candle', c: '#ffc384', f: '#b07a4c', k: .36, d: '#b59570', at: [16, 15, 25], amp: .13 },
  oil: { name: 'Oil lamp', c: '#ffc888', f: '#b27a4a', k: .38, d: '#b4946c', at: [16, 18, 29], amp: .05 },
  banker: { name: 'Banker’s lamp', c: '#ffeabf', f: '#b7bd98', k: .4, d: '#b9ab88', at: [14, 20, 30], amp: 0 },
  fire: { name: 'Fireplace', c: '#ffad72', f: '#b87350', k: .42, d: '#b08a68', at: [27, -7, 25], amp: .24 },
  window: { name: 'Window', c: '#fff4e2', f: '#e3eaf2', k: .5, d: '#cfc9be', at: [20, 27, 44], amp: .5, gobo: 1, day: 1 },
  rain: { name: 'Rain', c: '#e3ebf3', f: '#a9bac8', k: .56, d: '#9a9c9c', at: [18, 26, 44], amp: .5, gobo: 2 },
};
const OLD = { night: 'desk', red: 'fire', noon: 'window' };
export const lightKey = () => LIGHTS[S.set.room] ? S.set.room : S.set.room = OLD[S.set.room] || 'desk';
export const lightSet = () => ({ b: .5, w: .5, f: .5, side: 1, ...S.set.glow });
export function light() { const L = LIGHTS[lightKey()], g = lightSet(), w = g.w - .5, warm = c => w < 0 ? mix(c, '#f4f7ff', -w * 1.3) : mix(c, '#ff9236', w * .9); return { ...L, key: S.set.room, c: warm(L.c), f: warm(L.f), power: .4 + g.b * 1.2, stir: L.amp * g.f * 2, side: g.side }; }

/* ---- Paper ---- */
export const STOCKS = {
  wove: { name: 'Book wove', c: '#f6efdf', lines: 0, wt: 90, tooth: .3, sheen: .1, shade: .5, age: .15 },
  bright: { name: 'Bright', c: '#fdfaf3', lines: 0, wt: 90, tooth: .15, sheen: .2, shade: .1, age: 0 },
  antique: { name: 'Antique', c: '#f2ecdf', lines: .55, wt: 80, tooth: .6, sheen: .05, shade: .5, age: .6 },
  laid: { name: 'Laid', c: '#f3e8cf', lines: 1.5, wt: 110, tooth: .5, sheen: .05, shade: .55, age: .3 },
  bible: { name: 'Bible', c: '#faf5e8', lines: 0, wt: 32, tooth: .08, sheen: .3, shade: .4, age: .05 },
  news: { name: 'Newsprint', c: '#dedacd', lines: 0, wt: 48, tooth: .85, sheen: 0, shade: .6, age: .2 },
  coated: { name: 'Coated', c: '#ffffff', lines: 0, wt: 135, tooth: 0, sheen: .85, shade: .1, age: 0 },
};
export function stock() { if (S.set.paper === 'white') { S.set.paper = 'paper'; S.set.stock = { k: 'bright' }; } const s = S.set.stock || { k: 'antique', ...(S.set.age != null ? { age: S.set.age } : {}) }, d = STOCKS[s.k] || STOCKS.antique; return { wear: 0, ...d, ...s }; }
// The sheet's own colour: white when shade is nothing, the stock's at the middle, deeper beyond
export const paperHex = (s = stock()) => s.shade <= .5 ? mix('#ffffff', s.c, s.shade * 2) : mix(s.c, '#c9b184', (s.shade - .5) * 1.1);
export const thin = s => clamp(1.75 - s.wt / 80 * .8 - s.wt * .001, .12, 1.7);

/* ---- Drawn stuff ---- */
const can = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, rep) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
function field(n, cell, seed) { const r = rng(seed), g = new Float32Array(cell * cell).map(() => r()), o = new Float32Array(n * n), sm = t => t * t * (3 - 2 * t); for (let y = 0; y < n; y++) { const v = y / n * cell, j = v | 0, fy = sm(v - j), a = j * cell, b = (j + 1) % cell * cell; for (let x = 0; x < n; x++) { const u = x / n * cell, i = u | 0, fx = sm(u - i), k = (i + 1) % cell; o[y * n + x] = lerp(lerp(g[a + i], g[a + k], fx), lerp(g[b + i], g[b + k], fx), fy); } } return o; }
export const DESKS = { stone: 'Stone', walnut: 'Walnut', oak: 'Oak', felt: 'Green felt' };
const made = {};
export function deskSkin(k) {
  if (made[k]) return made[k]; const n = 1024, [c, g] = can(n, n), d = g.createImageData(n, n), P = d.data;
  if (k === 'felt') { const a = field(n, 256, 3), b = field(n, 512, 8), e = field(n, 6, 5); for (let i = 0; i < n * n; i++) { const v = .74 + a[i] * .2 + b[i] * .26 + (e[i] - .5) * .16; P[i * 4] = 46 * v; P[i * 4 + 1] = 92 * v; P[i * 4 + 2] = 66 * v; P[i * 4 + 3] = 255; } }
  else { // boards running across, each cut from its own part of the tree
    const dark = k === 'walnut', lo = dark ? [58, 32, 20] : [156, 112, 66], hi = dark ? [126, 78, 50] : [214, 172, 116], w1 = field(n, 5, 11), w2 = field(n, 23, 12), fi = field(n, 512, 13), pores = field(n, 341, 14), rows = 4, r = rng(dark ? 21 : 34), bd = Array.from({ length: rows }, () => ({ s: r() * 400, l: .86 + r() * .26, q: 4 + r() * 4, m: r() * n | 0, knot: r() < .6 ? [r() * n, r() * .6 + .2, 26 + r() * 30] : null }));
    for (let y = 0; y < n; y++) { const bi = y / n * rows | 0, B = bd[bi], ty = y / n * rows - bi, gap = Math.min(ty, 1 - ty) * n / rows; for (let x = 0; x < n; x++) { const i = y * n + x, X = (x + B.m) % n; const run = (f, k) => { const q = X / k, j = q | 0, t = q - j, w = t * t * (3 - 2 * t); return lerp(f[y * n + j], f[y * n + (j + 1) % (n / k | 0)], w); }; let u = ty * B.q + (w1[((y >> 1) + bi * 200) % n * n + (X >> 1)] - .5) * 3.4 + (w2[((y >> 1) + bi * 90) % n * n + (X >> 2)] - .5) * .9; if (B.knot) { const dx = (X - B.knot[0]) / 3.2, dy = (ty - B.knot[1]) * n / rows, q = Math.exp(-(dx * dx + dy * dy) / (B.knot[2] ** 2)); u += q * 3.1; } const ring = u * 1.35 + B.s, f = ring - Math.floor(ring), band = f < .82 ? f / .82 : (1 - f) / .18, fibre = run(fi, 32) - .5, pore = clamp((run(pores, 16) - .66) * 2.4, 0, .16); let v = clamp(.34 + (1 - band) * .3 + (run(w2, 16) - .5) * .34 + fibre * .4 - pore * .8 + (run(fi, 8) - .5) * .16, 0, 1), s = B.l * (gap < 1.4 ? .28 : gap < 3.5 ? .78 : 1); for (let c = 0; c < 3; c++) P[i * 4 + c] = lerp(lo[c], hi[c], v) * s; P[i * 4 + 3] = 255; } } }
  g.putImageData(d, 0, 0); const t = tex(c, true); if (k === 'felt') t.repeat.set(7, 5.4); else t.repeat.set(1.7, 1.35); const b = tex(c, true); b.colorSpace = T.NoColorSpace; b.repeat.copy(t.repeat); return made[k] = { map: t, bump: b, scale: k === 'felt' ? 1.6 : .9, rough: k === 'felt' ? 1 : k === 'walnut' ? .46 : .55 };
}
// Marbled endpapers: drops of colour in rows, pulled through with combs one way and then the other
export function marble(col) {
  const key = 'm' + col; if (made[key]) return made[key]; const w = 640, h = 900, [c, g] = can(w, h), d = g.createImageData(w, h), P = d.data, r = rng(hash(col)), rgb = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)), inks = [mix(col, '#101418', .45), col, mix(col, '#101418', .2), '#c89a45', mix(col, '#e9dcc0', .55), '#7c2e22', mix(col, '#1d2b2b', .6), '#d9c49a'].map(rgb), seq = Array.from({ length: 97 }, () => inks[r() < .62 ? r() * 3 | 0 : r() * inks.length | 0]), n1 = field(512, 9, 51), n2 = field(512, 33, 52);
  const comb = (v, gap, z, k) => { const a = Math.abs(((v / gap) % 1 + 1) % 1 - .5) * gap; return z * Math.pow(k, a); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = (y & 511) * 512 + (x & 511), wob = (n1[q] - .5) * 46; let X = x + wob * .5, Y = y + (n1[(q + 7000) % 262144] - .5) * 40; const sw = Math.sin(X / 58 + Math.sin(Y / 96) * 1.5); Y += sw * 17; X += Math.cos(Y / 44 + X / 130) * 11; Y += comb(X, 23, 44, .8) * ((Math.floor(X / 23) & 1) ? 1 : -1); X += comb(Y, 74, 40, .93) * ((Math.floor(Y / 74) & 1) ? 1 : -1); const t = Y / 6.4 + (n2[q] - .5) * 1.7, i = Math.floor(t), f = t - i, A = seq[((i % 97) + 97) % 97], vein = f < .1 ? .62 : f > .93 ? 1.13 : 1, o = (y * w + x) * 4, v = vein * (.93 + n2[(q + 991) % 262144] * .12); for (let c = 0; c < 3; c++) P[o + c] = A[c] * v; P[o + 3] = 255; } g.putImageData(d, 0, 0); return made[key] = tex(c);
}
// What the window throws on the table. t moves the leaves, or the water on the glass.
let gob = null; export function gobo(kind, t = 0) {
  const n = 512; if (!gob) { const [c, g] = can(n, n); gob = { c, g, t: tex(c) }; gob.t.generateMipmaps = false; gob.t.minFilter = T.LinearFilter; } const { c, g } = gob, r = rng(kind * 7); g.filter = 'none'; g.fillStyle = kind === 2 ? '#5d6166' : '#2b2824'; g.fillRect(0, 0, n, n); g.save(); g.translate(n / 2, n / 2); g.transform(1, .1, -.26, 1, 0, 0); g.filter = `blur(${kind === 2 ? 5 : 2.6}px)`; g.fillStyle = kind === 2 ? '#dfe5ea' : '#fff'; const P = 49, H = 62; for (let i = -2; i < 3; i++) for (let j = -2; j < 2; j++) g.fillRect(i * P - P / 2 + 2.6, j * H + 2.6 + 6, P - 5.2, H - 5.2);
  if (kind === 1) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(52,58,40,.42)'; for (let i = 0; i < 46; i++) { const a = r() * 6.3, R = 40 + r() * 130, sw = Math.sin(t * (.5 + r() * .7) + i) * (2 + r() * 5), x = -70 + Math.cos(a) * R * .95 + sw, y = -88 + Math.sin(a) * R * .62 + sw * .5, z = 7 + r() * 12; g.beginPath(); g.ellipse(x, y, z, z * .46, a + sw * .06, 0, 7); g.fill(); } }
  else { g.globalCompositeOperation = 'source-atop'; g.filter = 'blur(1.6px)'; for (let i = 0; i < 54; i++) { const x = (r() - .5) * 250, sp = 5 + r() * 26, len = 6 + r() * 26, y = ((r() * 300 + t * sp) % 300) - 150, z = 1 + r() * 1.9; g.fillStyle = `rgba(70,80,90,${.2 + r() * .22})`; g.beginPath(); g.roundRect(x + Math.sin(y / 14 + i) * 2, y, z, len, z); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(x + z / 2 + Math.sin(y / 14 + i) * 2, y + len, z * 1.1, 0, 7); g.fill(); } } g.restore(); g.globalCompositeOperation = 'source-over'; gob.t.needsUpdate = true; return gob.t;
}
/* ---- The thing that gives the light, standing at the corner of the table ---- */
const spin = (pts, m, seg = 72) => { const g = new T.Mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), seg), m); g.rotation.x = Math.PI / 2; g.castShadow = g.receiveShadow = true; return g; };
let puff = null; function glowTex() { if (puff) return puff; const [c, g] = can(128, 128), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,240,205,1)'); q.addColorStop(.12, 'rgba(255,205,120,.72)'); q.addColorStop(.4, 'rgba(255,150,60,.2)'); q.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return puff = tex(c); }
let fl = null; function flameTex() { if (fl) return fl; const [c, g] = can(96, 160); g.filter = 'blur(3px)'; const f = (w, y0, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(48, y0); g.bezierCurveTo(48 + w * .5, y0 + 46, 48 + w, 104, 48 + w * .72, 128); g.quadraticCurveTo(48, 156, 48 - w * .72, 128); g.bezierCurveTo(48 - w, 104, 48 - w * .5, y0 + 46, 48, y0); g.fill(); }; f(25, 8, '#ff9a3a'); f(19, 30, '#ffd27a'); f(12, 58, '#fff6dc'); return fl = tex(c); }
function flame(z, s) { const g = new T.Group(), a = new T.Sprite(new T.SpriteMaterial({ map: flameTex(), blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })), b = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), blending: T.AdditiveBlending, depthWrite: false, opacity: .8, toneMapped: false })); a.scale.set(1.7 * s, 2.8 * s, 1); a.center.set(.5, .2); b.scale.setScalar(13 * s); g.add(b, a); g.position.z = z; g.userData.flame = a; g.userData.halo = b; g.userData.s = s; return g; }
export function lampFor(kind, env, base) {
  const G = new T.Group(), brass = (c = 0x9a6c3a, r = .33) => new T.MeshStandardMaterial({ color: c, metalness: 1, roughness: r, envMap: env, envMapIntensity: .72, side: T.DoubleSide });
  if (kind === 'desk') return base();
  if (kind === 'candle') { G.add(spin([[0, .1], [3.9, .1], [4.5, .45], [4.9, 1], [5.05, 1.05], [4.95, .8], [4.55, .2], [3.9, -.05]].reverse(), brass(0x8a5f34, .4))); G.add(spin([[1.5, .1], [1.62, 1.3], [1.85, 1.5], [1.5, 1.62], [1.3, 1.5]], brass(0x8a5f34, .4))); const ring = new T.Mesh(new T.TorusGeometry(1.35, .26, 12, 40), brass(0x8a5f34, .4)); ring.position.set(-4.6, -4.1, .7); ring.castShadow = true; G.add(ring); G.add(spin([[1.22, .3], [1.2, 6], [1.08, 6.5], [.75, 6.62], [.45, 6.4], [0, 6.3]], new T.MeshStandardMaterial({ color: 0xf6e2ba, roughness: .5, emissive: 0xff9a44, emissiveIntensity: .34 }), 40)); const f = flame(7.1, 1); G.add(f); G.userData.fl = f; }
  if (kind === 'oil') { G.add(spin([[0, .2], [4.4, .2], [4.6, .5], [4.1, .9], [2.2, 1.3], [1.5, 2]], brass(0x5a4028, .42))); G.add(spin([[1.5, 2], [3.2, 2.9], [3.5, 3.9], [2.7, 4.8], [1.5, 5.2]], new T.MeshStandardMaterial({ color: 0x7a3c12, roughness: .08, transparent: true, opacity: .8, envMap: env, emissive: 0x7a3408, emissiveIntensity: .35 }))); G.add(spin([[1.45, 5.1], [1.9, 5.4], [1.9, 5.9], [1.3, 6]], brass(0xb0803e, .28))); const f = flame(6.6, .85); G.add(f); G.userData.fl = f; const gl = spin([[1.5, 5.9], [2.1, 7.4], [1.7, 9.4], [1.25, 11.5]], new T.MeshStandardMaterial({ color: 0xffffff, roughness: .04, transparent: true, opacity: .17, envMap: env, envMapIntensity: 1.8, side: T.DoubleSide, depthWrite: false })); gl.castShadow = false; G.add(gl); }
  if (kind === 'banker') { const base2 = spin([[0, .1], [4, .1], [4.2, .5], [3.6, .9], [1, 1.3], [.6, 2], [.6, 9]], brass(0xa8783c, .3)); G.add(base2); const sh = new T.Mesh(new T.CapsuleGeometry(3.1, 8.6, 18, 40), new T.MeshStandardMaterial({ color: 0x0d6b3f, roughness: .12, envMap: env, envMapIntensity: 1.5, emissive: 0x0a5a33, emissiveIntensity: .55 })); sh.scale.z = .62; sh.position.z = 10; sh.rotation.z = Math.PI / 2 - .32; sh.castShadow = false; G.add(sh); const bar = new T.Mesh(new T.CapsuleGeometry(.26, 13.6, 8, 16), brass(0xc08d48, .22)); bar.position.z = 11.9; bar.rotation.z = Math.PI / 2 - .32; G.add(bar); const knob = new T.Mesh(new T.SphereGeometry(.62, 24, 16), brass(0xc08d48, .22)); knob.position.z = 12.1; G.add(knob); }
  return G;
}
// A restless number, never quite repeating, roughly between -1 and 1
export const stir = t => (Math.sin(t * 9.1) * .34 + Math.sin(t * 13.7 + 1.3) * .27 + Math.sin(t * 4.3 + .6) * .3 + Math.sin(t * 23.9 + 2.1) * .13) * (.7 + .3 * Math.sin(t * .83));
