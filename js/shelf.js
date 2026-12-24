// The shelf: one book out in front, the rest standing behind it in line. Nothing else in the scene.
// The backdrop is plain CSS under a clear canvas, so it can take its colour from the book and cost nothing.
import { lite, onFx, sample, relief, shadowSize } from './fx.js';
import * as T from 'three';
import { S, shown } from './store.js';
import { drawCover, drawSpine, clothOf } from './covers.js';
import { clamp, lerp, hash, rng, calm } from './util.js';
import { sfx } from './audio.js';
import { frame } from './pages.js';
import { studio, pebble } from './matter.js';

let R, scene, cam, key, rim, floor, blob, W = 1, H = 1, on = true, raf = 0, tall = false, items = [], sel = 0, list = [], weft, hide, holder, opening = null, lastT = 0, onpick = () => {}, U = .05, aimX = 0, tiltX = 0, tiltY = 0, lookX = 0, lookY = 0, drag = 0, fresh = true, clock = 0;
export const current = () => list[sel];
function weave() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = rng(3), d = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const o = ((x >> 1) + (y >> 1)) & 1, v = 120 + (o ? Math.sin((x % 4) / 4 * 3.14) : Math.sin((y % 4) / 4 * 3.14)) * 70 + r() * 45, i = (y * 128 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}

/* ---- Books ---- */
export const dims = b => { const a = b.aspect || .707, j = (hash(b.id) % 100) / 100, h = a > 1.1 ? 15 + j : 18.4 + j * 2.8, w = h * a; const k = Math.min(1, (a > 1.1 ? 22 : 16) / w); return { w: w * k, h: h * k, t: clamp(1.25 + (b.pages || 1) * .0088, 1.35, 6) }; };
const canvasTex = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = R?.capabilities.getMaxAnisotropy() || 8; return t; };
let paperTex;
function edgesTex() { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const g = c.getContext('2d'), r = rng(5); for (let x = 0; x < 64; x++) { const v = 196 + r() * 44 | 0; g.fillStyle = `rgb(${v},${v - 8},${v - 26})`; g.fillRect(x, 0, 1, 8); } const t = canvasTex(c); t.wrapS = T.RepeatWrapping; return t; }
const skin = () => { const t = new T.CanvasTexture(pebble().lc); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3.2, 4.4); return t; };
async function buildBook(it) {
  if (it.g) return; const b = it.b, d = it.d, g = it.g = new T.Group(), th = .16, lip = .28; it.tex = [];
  const lea = b.skin !== 'cloth', bump = lea ? (hide ||= skin()) : weft, rough = lea ? .56 : .84, cloth = new T.MeshStandardMaterial({ color: clothOf(b), roughness: rough, bumpMap: bump, bumpScale: lea ? 1.1 : .6 });
  const face = new T.MeshStandardMaterial({ color: 0xffffff, roughness: b.cover ? .42 : rough, bumpMap: b.cover ? null : bump, bumpScale: lea ? 1.1 : .6 });
  const spine = new T.MeshStandardMaterial({ color: 0xffffff, roughness: rough, bumpMap: bump, bumpScale: lea ? .9 : .5 });
  const box = (w, h, z, m) => { const x = new T.Mesh(new T.BoxGeometry(w, h, z), m); x.castShadow = x.receiveShadow = true; return x; };
  const hinge = it.hinge = new T.Group(); hinge.position.set(-d.w / 2, 0, d.t / 2 - th);
  const front = box(d.w, d.h, th, [cloth, cloth, cloth, cloth, face, new T.MeshStandardMaterial({ color: 0xded5c2, roughness: .9 })]); front.position.set(d.w / 2, 0, th / 2); hinge.add(front); g.add(hinge);
  const back = box(d.w, d.h, th, cloth); back.position.z = -d.t / 2 + th / 2; g.add(back);
  const em = new T.MeshStandardMaterial({ map: paperTex, roughness: .95 }), pm = new T.MeshStandardMaterial({ color: 0xece5d5, roughness: .95 });
  const rot = em.clone(); rot.map = paperTex.clone(); rot.map.rotation = Math.PI / 2; rot.map.needsUpdate = true;
  const block = box(d.w - lip - .1, d.h - lip * 2, d.t - th * 2 - .02, [em, em, rot, rot, pm, pm]); block.position.x = -lip / 2; g.add(block);
  // rounded back
  const n = 12, bow = Math.min(.55, d.t * .22), pos = [], uv = [], ix = [];
  for (let i = 0; i <= n; i++) { const u = i / n, z = (u - .5) * d.t, x = -d.w / 2 - Math.sin(u * Math.PI) ** .7 * bow; for (const y of [0, 1]) { pos.push(x, (y - .5) * d.h, z); uv.push(u, y); } if (i < n) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); sg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); sg.setIndex(ix); sg.computeVertexNormals();
  spine.side = T.DoubleSide; const sm = new T.Mesh(sg, spine); sm.castShadow = true; g.add(sm);
  for (const y of [-1, 1]) { const cs = new T.Shape(); cs.moveTo(-d.w / 2 + .1, -d.t / 2); for (let i = 0; i <= n; i++) { const u = i / n; cs.lineTo(-d.w / 2 - Math.sin(u * Math.PI) ** .7 * bow, (u - .5) * d.t); } cs.lineTo(-d.w / 2 + .1, d.t / 2); const cap = new T.Mesh(new T.ShapeGeometry(cs), new T.MeshStandardMaterial({ color: clothOf(b), roughness: .9, side: T.DoubleSide })); cap.rotation.x = Math.PI / 2; cap.position.y = y * (d.h / 2 - .12); g.add(cap); }
  g.userData.it = it; holder.add(g);
  const st = canvasTex(drawSpine(b, Math.round(clamp(d.t * 88, 96, 520)), 2048)); spine.map = st; it.tex.push(st); it.mats = [cloth, face, spine, em, rot, pm]; it.mats.forEach(m => relief(m, !lite()));
  let img = null; if (b.cover) { const blob = b.thumb; if (blob) try { img = await createImageBitmap(blob); } catch {} }
  if (it.g !== g) return; const cw = 1280, ct = canvasTex(drawCover(b, cw, Math.round(cw * d.h / d.w), img)); face.map = ct; face.needsUpdate = true; it.tex.push(ct); wake();
}
function dropBook(it) { if (!it.g) return; holder.remove(it.g); it.g.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => m.dispose()); }); it.tex.forEach(t => t.dispose()); it.g = null; }


// Everything waits its turn in a ring: what you pass goes round to the back of the line.
const face = .4, ring = i => (i - sel + items.length) % items.length, far = () => W * U * .5 + 24;
const fitW = it => tall ? Math.min(1, 15.2 / it.d.w) : 1;
function layout() {
  if (!items.length) return; const n = items.length, f = items[sel].d; let x = f.w * fitW(items[sel]) / 2 * Math.cos(face) + (tall ? 1.6 : 2.4); items[sel].tx = 0; for (let r = 1; r < n; r++) { const it = items[(sel + r) % n]; x += it.d.t / 2; it.tx = x; x += it.d.t / 2 + .16; }
}
function near() { const n = items.length, edge = far() + 14; items.forEach((it, i) => { const show = i === sel || it.tx < edge || it.out || ring(i) === n - 1; if (show) buildBook(it); else if (it.g && it.tx > edge * 2.2) dropBook(it); }); }
const tell = () => onpick(current(), sel, items.length);
export function refresh(keep) {
  const was = keep || current()?.id, had = new Map(items.map(i => [i.b.id, i])); items.forEach(dropBook); list = shown(); items = list.map(b => ({ b, d: dims(b), k: 0, x: null, y: 0, vx: 0, late: 0 })); sel = Math.max(0, list.findIndex(b => b.id === was)); layout();
  items.forEach((it, i) => { const o = had.get(it.b.id), r = ring(i); if (o?.x != null && !fresh) { it.x = o.x; it.k = o.k; it.y = o.y; } else if (calm) { it.x = it.tx; it.k = i === sel ? 1 : 0; } else if (fresh) { it.x = it.tx + (r ? 30 + r * 2 : 13); it.k = 0; it.late = clock + (r ? 210 + Math.min(r, 14) * 45 : 90); } else { it.x = i === sel ? 0 : it.tx + 26; it.k = 0; } }); if (items.length) fresh = false; near(); wake(); tell();
}
export function choose(i, quiet) {
  const n = items.length; if (!n) return false; i = clamp(i, 0, n - 1); if (i === sel) return false; const old = items[sel], back = ring(i) === n - 1 && n > 2, edge = far(); sel = i; layout(); const now = items[sel]; if (calm) items.forEach(it => { it.x = it.tx; }); else if (back) { now.x = -edge; now.vx = 0; now.out = false; } else { old.out = true; } near(); if (!quiet) sfx.shelf(); tell(); wake(); return true;
}
export const step = d => { const n = items.length; if (n > 1) choose((sel + d + n) % n); };

/* ---- Set-up and loop ---- */
export function initShelf(canvas, pick, open) {
  onpick = pick; R = new T.WebGLRenderer({ canvas, antialias: !(lite() && devicePixelRatio >= 2), alpha: true, powerPreference: 'high-performance' }); R.setClearColor(0, 0); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.02;
  scene = new T.Scene(); cam = new T.PerspectiveCamera(24, 1, 1, 400); weft = weave(); weft.repeat.set(9, 12); paperTex = edgesTex(); paperTex.repeat.set(2, 1); scene.environment = studio(R, 0xffffff); scene.environmentIntensity = .34;
  key = new T.DirectionalLight(0xffffff, 2.5); key.castShadow = true; key.shadow.mapSize.set(lite() ? 1024 : 2048, lite() ? 1024 : 2048); key.shadow.radius = 9; key.shadow.blurSamples = 16; key.shadow.bias = -.0006; key.shadow.normalBias = .05; const c = key.shadow.camera; c.left = -40; c.right = 40; c.top = 34; c.bottom = -14; c.near = 5; c.far = 130; scene.add(key, key.target); rim = new T.DirectionalLight(0xffffff, 1.500); rim.position.set(34, 22, -26); scene.add(rim);
  floor = new T.Mesh(new T.PlaneGeometry(300, 140), new T.ShadowMaterial({ opacity: .34 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const g = document.createElement('canvas'); g.width = g.height = 128; const q = g.getContext('2d'), rr = q.createRadialGradient(64, 64, 4, 64, 64, 64); rr.addColorStop(0, 'rgba(0,0,0,.62)'); rr.addColorStop(.45, 'rgba(0,0,0,.26)'); rr.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = rr; q.fillRect(0, 0, 128, 128); blob = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(g), transparent: true, depthWrite: false, toneMapped: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = .03; scene.add(blob);
  holder = new T.Group(); scene.add(holder); addEventListener('resize', size); size(); setRoom(); gestures(canvas, open);
}
onFx(() => { if (!R) return; if (lite()) lookX = lookY = 0; shadowSize(key, lite() ? 1024 : 2048); for (const it of items) it.mats?.forEach(m => relief(m, !lite())); wake(); });
export function setRoom() { if (!R) return; const day = S.set.room === 'window'; key.intensity = day ? 2.7 : 2.8; scene.environmentIntensity = day ? .85 : .7; floor.material.opacity = day ? .18 : .32; blob.material.opacity = day ? .45 : 1; key.color.set(day ? 0xffffff : 0xfff4e6); wake(); }
// The camera is placed so the chosen book lands exactly where the page leaves room for it.
function size() {
  W = innerWidth; H = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio || 1, 4)); R.setSize(W, H, false); cam.aspect = W / H; tall = W < H * .95; const low = H < 560, bookPx = tall ? Math.min(H * .43, W * 1.02) : H * (low ? .66 : .62); U = 21 / bookPx; const cx = tall ? W * .4 : W * .625, base = tall ? H * .555 : H * (low ? .8 : .8), d = H * U / (2 * Math.tan(cam.fov * Math.PI / 360)); aimX = (W / 2 - cx) * U; const y0 = (base - H / 2) * U; cam.userData = { x: aimX, y: y0, d }; cam.updateProjectionMatrix(); key.position.set(14, 58, 60); layout(); near(); wake();
}
export function wake() { if (on && !raf && R) { lastT = performance.now(); raf = requestAnimationFrame(tick); } }
export function setOn(v) { on = v; if (v) wake(); }
const spring = (x, v, to, dt, w) => { const e = Math.exp(-w * dt), a = x - to, b = v + w * a; return [to + (a + b * dt) * e, (v - b * w * dt) * e]; };
let idle = 0;
function tick(now) {
  raf = 0; const gone = now - lastT, ms = Math.min(40, gone), dt = ms / 1000; lastT = now; clock += ms; let live = false; const edge = far();
  items.forEach((it, i) => {
    const me = i === sel, to = it.out ? -edge : it.tx - (me ? drag : drag * .5), kt = me ? 1 : 0; if (it.late > clock) { live = true; if (it.g) it.g.visible = false; return; }
    if (calm) { it.x = it.out ? it.tx : to; it.k = kt; it.out = false; } else { [it.x, it.vx] = spring(it.x ?? to, it.vx, to, dt, it.out ? 9 : 7.5); it.k += (kt - it.k) * (1 - Math.exp(-dt * (kt ? 6.5 : 9))); } if (it.out && it.x < -edge * .8) { it.out = false; it.x = Math.max(it.tx, 0) + 24; it.vx = 0; it.k = 0; }
    if (Math.abs(it.x - to) > .006 || Math.abs(it.k - kt) > .0015 || it.out) live = true; if (!it.g) return; it.g.visible = it.x < edge * 1.3 && it.x > -edge; const e = it.k, g = it.g, sc = lerp(1, fitW(it), e), o = opening && me ? opening.e : 0, hop = Math.sin(Math.min(1, e) * Math.PI) * .9;
    g.position.set(lerp(it.x, opening?.x ?? 0, o), lerp(it.d.h * sc / 2 + hop, opening?.y ?? 0, o), lerp(lerp(-2.4 - it.d.w / 2, 1.500, e), opening?.z ?? 0, o)); g.scale.setScalar(lerp(sc, 1, o)); g.rotation.set(tiltY * e * (1 - o), lerp(Math.PI / 2, face + tiltX, e) * (1 - o), 0); if (me) { blob.position.x = it.x; blob.position.z = 1; blob.scale.set(it.d.w * sc * 1.500, 9, 1); blob.material.visible = e > .3 && o < .2; }
  });
  const k = 1 - Math.exp(-dt * 7); tiltX += (lookX - tiltX) * k; tiltY += (lookY - tiltY) * k; if (Math.abs(tiltX - lookX) + Math.abs(tiltY - lookY) > .0008) live = true;
  if (opening) { opening.run(now); live = true; floor.material.visible = opening?.e < .5 || !opening; } else floor.material.visible = true; const c = cam.userData; cam.position.set(c.x, c.y + c.d * .075, c.d); cam.lookAt(c.x, c.y, 0); R.render(scene, cam); if (live) { idle = 0; if (!fresh && clock > 5000) sample(gone); } else sample(0, true); if (live || idle++ < 2) { if (on) raf = requestAnimationFrame(tick); } else near();
}
// The book leaves the line and turns to face you, closed, exactly where the reader takes it over.
export function openAnim(back) {
  if (calm || !items[sel]?.g) return Promise.resolve(); const it = items[sel], f = frame(it.b.leaf || it.b.aspect || .707, it.b.pages), tn = Math.tan(cam.fov * Math.PI / 360), D0 = it.d.h * H / (2 * tn * 20.8 * f.k), u = 2 * tn * D0 / H, dir = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), p = cam.position.clone().addScaledVector(dir, D0);
  return new Promise(ok => { const t0 = performance.now(), D = back ? 520 : 600; opening = { e: back ? 1 : 0, x: p.x + f.ox * u, y: p.y - f.oy * u, z: p.z - it.d.t / 2, run(q) { const t = clamp((q - t0) / D, 0, 1), v = back ? 1 - t : t; this.e = v < .5 ? 4 * v ** 3 : 1 - (-2 * v + 2) ** 3 / 2; if (t >= 1) { if (back) opening = null; ok(); } } }; setTimeout(ok, D + 500); wake(); });
}
export function resetOpen() { opening = null; }
function gestures(cv, open) {
  let p = null, wh = 0, wt = 0; const ray = new T.Raycaster(), at = e => { ray.setFromCamera(new T.Vector2(e.clientX / W * 2 - 1, -(e.clientY / H) * 2 + 1), cam); let o = ray.intersectObjects(holder.children, true)[0]?.object; while (o && !o.userData.it) o = o.parent; return o ? items.indexOf(o.userData.it) : -1; };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); p = { x: e.clientX, y: e.clientY, base: 0 }; });
  cv.addEventListener('pointermove', e => { if (!p) { if (e.pointerType === 'mouse' && !calm && lite()) cv.style.cursor = at(e) >= 0 ? 'pointer' : 'default'; else if (e.pointerType === 'mouse' && !calm) { lookX = (e.clientX / W - .6) * .2; lookY = (e.clientY / H - .5) * .07; cv.style.cursor = at(e) >= 0 ? 'pointer' : 'default'; wake(); } return; } const dx = p.x - e.clientX; if (Math.abs(dx) > 8) p.moved = true; if (!p.moved) return; const w = dx * U - p.base, s = tall ? 5 : 7; if (Math.abs(w) > s && items.length > 1) { p.base += Math.sign(w) * s; step(Math.sign(w)); drag = 0; } else drag = clamp(w, -s, s) * .42; wake(); });
  cv.addEventListener('pointerleave', () => { lookX = lookY = 0; wake(); }); const up = e => { if (!p) return; const q = p; p = null; drag = 0; wake(); if (q.moved || e.type === 'pointercancel') return; const i = at(e); if (i < 0) return; if (i === sel) open(); else choose(i); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); const n = performance.now(); if (n - wt > 220) wh = 0; wt = n; wh += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(wh) > 60) { step(Math.sign(wh)); wh = 0; } }, { passive: false });
}
