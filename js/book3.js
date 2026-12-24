// The book as an object. Two stacks of paper on open boards; every sheet in the air is a strip of
// linked points with weight, stiffness and drag, so it bends, lags, drops and can be caught.
import * as T from 'three';
import { clamp, lerp, calm, h } from './util.js';
import { S } from './store.js';
import { B, pm } from './doc.js';
import { page, pages, paint, closeup, compose, drop, dropAll, DPR, PAPER, free, night, frame, ROOM, crisp } from './pages.js';
import { clothOf } from './covers.js';
import { light, stock, paperHex, thin, deskSkin, marble, gobo, lampFor, stir } from './room.js';
import { lite, onFx, sample, relief, shadowSize } from './fx.js';
import { sfx } from './audio.js';
import { matter, studio, lampBase, board } from './matter.js';

const PH = 20, NX = 18, ROWS = 3, FINE = 7, STEP = 1 / 120, G = 175, TH = .3, LIP = .5;
let STIFF = 1, ENV = null, LT = null, SK = null, sunI = 0, stirT = 0, nap = 0, odd = 0;
let FAN = 0, M, lampG, fill, R, scene, cam, cv, sun, desk, shell, boards = {}, stacks = {}, tops = {}, PW, THICK, sheets = [], a = 0, b = 0, SN = 0, live = false, raf = 0, last = 0, acc = 0, W = 1, H = 1, base = {}, view = { z: 1, x: 0, y: 0 }, cx = 0, side = 1, one = false, openK = 1, openRun = null, scratch, blank, onmove = () => {}, onrest = () => {}, tapes = new Map(), settledAt = 0, tw = 0, zt = 0;
const ray = new T.Raycaster(), v2 = new T.Vector2(), v3 = new T.Vector3(); ray.params.Mesh = {};

/* ---- The shape of paper lying on a stack ---- */
// Height above the board at distance s from the spine, for the sheet with t of paper below it.
const lam = t => Math.max(PW * .1, t * .92), gut = t => lerp(t, Math.min(t, .1 + t * .2), openK);
const rise = (s, t) => { const g = gut(t); return g + (t - g) * (1 - Math.exp(-s / lam(t))) + Math.sin(Math.min(1, s / PW) * Math.PI) * .1 * openK * Math.min(1, t); };
const prof = new Map();
function profile(t, n = 32) { const k = Math.round(t * 400) + '/' + n + '/' + openK.toFixed(3); let p = prof.get(k); if (p) return p; if (prof.size > 90) prof.clear(); const ds = PW / n; let x = 0, z = rise(0, t); p = [[0, z]]; for (let i = 1; i <= n; i++) { const q = rise(i * ds, t), d = q - z; x += Math.sqrt(Math.max(.05, ds * ds - d * d)); z = q; p.push([x, z]); } prof.set(k, p); return p; }
const leftT = () => THICK * a / SN, rightT = () => THICK * (SN - b) / SN;
const along = (p, f) => { const u = clamp(f, 0, 1) * (p.length - 1), i = Math.min(p.length - 2, u | 0), k = u - i; return [lerp(p[i][0], p[i + 1][0], k), lerp(p[i][1], p[i + 1][1], k)]; };

/* ---- Meshes ---- */
const lam3 = o => new T.MeshLambertMaterial(o), shared = { pt: { value: null }, age: { value: .6 }, dark: { value: 0 }, wt: { value: null }, wire: { value: .55 }, tooth: { value: .6 }, wear: { value: 0 } };
// Printed paper: the page picture, stained and ribbed by the sheet it is printed on, with the other side faintly showing through.
function pageMat(back) {
  const m = new T.MeshStandardMaterial({ map: blank, bumpMap: M.tooth, bumpScale: (SK?.tooth ?? .6) * .95, roughness: lerp(.97, .3, SK?.sheen ?? 0), vertexColors: true, side: back ? T.BackSide : T.FrontSide }); m.shadowSide = T.DoubleSide; const u = m.userData.u = { dt: { value: blank }, dr: { value: new T.Vector4(0, 0, 0, 0) }, bt: { value: blank }, thru: { value: 0 }, sd: { value: new T.Vector3(0, 0, 1) }, ...shared };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.fragmentShader = 'uniform sampler2D dt,bt,pt,wt;uniform vec4 dr;uniform vec3 sd;uniform float thru,age,dark,wire,tooth,wear;\n' + s.fragmentShader.replace('#include <map_fragment>', `
vec2 pu=${back ? 'vec2(1.-vMapUv.x,vMapUv.y)' : 'vMapUv'};vec3 c=texture2D(map,pu,-.8).rgb;c=mix(c,c*c,.45);if(dr.z>0.){vec2 q=(pu-dr.xy)/dr.zw;if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.)c=texture2D(dt,q).rgb;}
vec2 su=pu*vec2(.92,1.3)+sd.xy;vec3 n1=texture2D(pt,su).rgb,n2=n1.gbr;\n#ifndef LITE\nn2=texture2D(pt,su*vec2(2.7,3.)+.37).rgb;\n#endif\n
float o=sd.z>0.?pu.x:1.-pu.x,ed=min(1.-o,min(pu.y,1.-pu.y)*1.15);
if(wear>.01&&dark<.5){float ik=1.-smoothstep(.3,.75,dot(c,vec3(.3,.59,.11))),ph=texture2D(pt,su*7.3).g*.6+texture2D(pt,su*3.1+.2).g*.4;c=mix(c,vec3(.93,.9,.84),ik*wear*(smoothstep(.5,.66,ph)*.62+.1));}
vec3 bk=texture2D(bt,vec2(1.-pu.x,pu.y),1.7).rgb;float lb=dot(bk,vec3(.3,.59,.11));c*=1.-thru*(1.-smoothstep(.15,.95,lb))*(.8+age*.3);
if(dark<.5){float st=smoothstep(.36,.72,n1.r),sp=0.;\n#ifndef LITE\nsp=smoothstep(.79,.86,texture2D(pt,su*vec2(5.,5.)+sd.yx).r);\n#endif\n
 vec3 tan1=mix(vec3(1.),vec3(.955,.855,.66),age);c*=tan1;c*=mix(vec3(1.),vec3(.93,.86,.74),st*age*.75);c*=mix(vec3(1.),vec3(.84,.7,.52),smoothstep(.13,0.,ed+(n2.r-.5)*.07)*age*.62);c*=mix(vec3(1.),vec3(.8,.6,.42),sp*age*.42);
 c*=1.+(n1.g-.5)*(.02+tooth*.13)+(n2.g-.5)*(.015+tooth*.09)+(texture2D(wt,su).g-.5)*wire*(.09+age*.05);
 if(wear>.01){float cr=abs(fract(sd.x*7.)*.5+.3-o+(pu.y-.95)*.8);c*=1.-wear*.16*smoothstep(.0022,0.,cr)*step(.8,pu.y);c*=1.-wear*.2*smoothstep(.1,0.,ed+(n1.r-.5)*.09)*n2.r;}
 float cut=.006+(age*.016+wear*.02)*texture2D(pt,vec2(pu.y*2.3,sd.x)).b,rim=1.-o;if(age+wear>.05){float in1=smoothstep(cut,cut-.0016,rim);c=mix(c,mix(vec3(.60,.45,.26),vec3(.94),1.-age)*(.86+n2.g*.28),in1);c*=1.-.26*age*smoothstep(.0035,0.,abs(rim-cut));}
}else{c*=1.+(n1.g-.5)*.22;}
diffuseColor.rgb*=c;`).replace('#include <bumpmap_pars_fragment>', '#include <bumpmap_pars_fragment>'); }; m.customProgramCacheKey = () => 'paper' + back; plain(m); return m;
}
function plain(m) { if (m.userData.u && SK) { m.roughness = lerp(.97, .3, SK.sheen); m.bumpScale = SK.tooth * .95; } const l = lite(); if (m.userData.u) { if (!!m.defines.LITE !== l) { if (l) m.defines.LITE = 1; else delete m.defines.LITE; m.needsUpdate = true; } } relief(m, !l); }
function dressDown() { if (!R) return; shadowSize(sun, lite() ? 1024 : 2048); scene.traverse(o => { for (const m of [o.material].flat()) if (m) plain(m); }); R.shadowMap.needsUpdate = true; draw(); } onFx(dressDown);
function grid(nx, ny) { const g = new T.PlaneGeometry(1, 1, nx, ny); g.setAttribute('color', new T.BufferAttribute(new Float32Array((nx + 1) * (ny + 1) * 3).fill(1), 3)); return g; }
function topPage(sgn) { const m = new T.Mesh(grid(32, 1), pageMat(false)); m.receiveShadow = true; m.userData.sgn = sgn; shell.add(m); return m; }
function layTop(m, t, group) {   // one page resting on its stack
  const p = profile(t), q = m.geometry.attributes.position, c = m.geometry.attributes.color, u = m.geometry.attributes.uv, sg = m.userData.sgn; for (let i = 0; i <= 32; i++) { const j = sg > 0 ? i : 32 - i, dk = 1 - .5 * openK * Math.exp(-(j / 32) * PW / (lam(t) * .55)); for (let r = 0; r < 2; r++) { const k = r * 33 + i; q.setXYZ(k, sg * p[j][0], (r ? -.5 : .5) * PH, p[j][1] + TH + .012); c.setXYZ(k, dk, dk, dk); u.setXY(k, i / 32, 1 - r); } } q.needsUpdate = c.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); group.add(m);
}
const EN = 16, EM = 7;
function stackGeo(sgn) { // head, tail and rounded fore edge of a pile of paper
  const g = new T.BufferGeometry(), n = EN, v = (n + 1) * 2 * 2 + (EM + 1) * 5; g.setAttribute('position', new T.BufferAttribute(new Float32Array(v * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(v * 2), 2)); const ix = []; for (let e = 0; e < 2; e++) for (let i = 0; i < n; i++) { const o = e * (n + 1) * 2 + i * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } const o = (n + 1) * 4; for (let j = 0; j < 4; j++) for (let i = 0; i < EM; i++) { const p = o + j * (EM + 1) + i, q = p + EM + 1; ix.push(p, p + 1, q, p + 1, q + 1, q); } g.setIndex(ix); const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: M.edges, bumpMap: M.edges, bumpScale: 2.2, roughness: .97, side: T.DoubleSide })); m.castShadow = m.receiveShadow = true; m.userData.sgn = sgn; m.frustumCulled = false; return m;
}
function layStack(m, t) {
  m.visible = t > .004; if (!m.visible) return; const n = EN, P = m.geometry.attributes.position, U = m.geometry.attributes.uv, top = profile(t), sg = m.userData.sgn, fan = Math.min(FAN, t * .62) * openK, hd = Math.min(.2, t * .1); let k = 0; const put = (x, y, z, u, v) => { P.setXYZ(k, x, y, z); U.setXY(k++, u, v); };
  for (const y of [1, -1]) for (let i = 0; i <= n; i++) { const [x, z] = along(top, i / n); put(sg * (i / n * (PW + fan)), y * (PH / 2 + hd), TH, i / n * 1.1, 0); put(sg * x, y * PH / 2, TH + z, i / n * 1.1, t * .3); }
  const [ex, ez] = top.at(-1); for (let j = 0; j < 5; j++) { const y = .5 - j / 4; for (let i = 0; i <= EM; i++) { const f = i / EM, w = Math.cos(f * Math.PI / 2) ** .72; put(sg * (ex + (PW + fan - ex) * w), y * (PH + hd * 2 * (1 - f)), TH + ez * f, j / 4 * 1.5, f * t * .34); } } P.needsUpdate = U.needsUpdate = true; m.geometry.computeVertexNormals();
}

/* ---- One sheet in the air (or a few moving together) ---- */
class Sheet {
  constructor(k0, k1, from) {
    Object.assign(this, { k0, k1, dir: from > 0 ? -1 : 1, from, hold: null, age: 0, free: 0, rest: 0 }); const N = ROWS * (NX + 1); this.x = new Float32Array(N); this.z = new Float32Array(N); this.ox = new Float32Array(N); this.oz = new Float32Array(N);
    const p = profile(from > 0 ? rightT() + this.t : leftT() + this.t, NX); for (let r = 0; r < ROWS; r++) for (let i = 0; i <= NX; i++) { const k = r * (NX + 1) + i; this.x[k] = this.ox[k] = from * p[i][0]; this.z[k] = this.oz[k] = p[i][1] + .01; }
    this.g = grid(NX, FINE - 1); this.front = new T.Mesh(this.g, pageMat(false)); this.back = new T.Mesh(this.g, pageMat(true)); this.front.castShadow = true; for (const m of [this.front, this.back]) { m.receiveShadow = true; m.frustumCulled = false; shell.add(m); } this.pf = k0 * 2 + 1; this.pb = k1 * 2 + 2; dress(this.front, this.pf); dress(this.back, this.pb); this.mesh();
  }
  get t() { return THICK * (this.k1 - this.k0 + 1) / SN; }
  step(dt) {
    this.age += dt; const { x, z, ox, oz } = this, n1 = NX + 1, ds = PW / NX, hd = this.hold, damp = hd ? .9 : .977, push = hd ? 0 : this.dir * 210 * Math.min(1, this.free * 3 + .25), hl = leftT(), hr = rightT(); if (!hd) this.free += dt;
    if (hd?.run) hd.run(this, dt);
    for (let r = 0; r < ROWS; r++) for (let i = 1; i <= NX; i++) { const k = r * n1 + i, f = i / NX, vx = (x[k] - ox[k]) * damp, vz = (z[k] - oz[k]) * damp; ox[k] = x[k]; oz[k] = z[k]; x[k] += vx + push * f * dt * dt; z[k] += vz - G * dt * dt * (hd ? .55 : 1); }
    for (let it = 0; it < 9; it++) {
      if (hd) for (let r = 0; r < ROWS; r++) { const w = hd.w[r], k = r * n1 + hd.i; x[k] += (hd.x - x[k]) * w; z[k] += (hd.z - z[k]) * w; }
      for (let r = 0; r < ROWS; r++) { const o = r * n1; for (let i = 1; i < NX; i++) { const k = o + i, s = (.3 + .12 * (1 - i / NX)) * STIFF, dx = ((x[k - 1] + x[k + 1]) / 2 - x[k]) * s, dz = ((z[k - 1] + z[k + 1]) / 2 - z[k]) * s; x[k] += dx; z[k] += dz; if (i > 1) { x[k - 1] -= dx / 2; z[k - 1] -= dz / 2; } x[k + 1] -= dx / 2; z[k + 1] -= dz / 2; } }
      for (let r = 0; r < ROWS - 1; r++) for (let i = 1; i <= NX; i++) { const k = r * n1 + i, m = k + n1, dx = (x[m] - x[k]) * .16, dz = (z[m] - z[k]) * .16; x[k] += dx; z[k] += dz; x[m] -= dx; z[m] -= dz; }
      for (let r = 0; r < ROWS; r++) { const o = r * n1; for (let i = 1; i <= NX; i++) { const k = o + i, px = x[k - 1], pz = z[k - 1], dx = x[k] - px, dz = z[k] - pz, l = Math.hypot(dx, dz) || 1e-4, q = (ds - l) / l; if (i === 1 || it === 8) { x[k] = px + dx * ds / l; z[k] = pz + dz * ds / l; } else { x[k] += dx * q * .5; z[k] += dz * q * .5; x[k - 1] -= dx * q * .5; z[k - 1] -= dz * q * .5; } const fl = rise(Math.abs(x[k]), x[k] > 0 ? hr : hl) + .012; if (z[k] < fl) { z[k] = fl; ox[k] += (x[k] - ox[k]) * .3; } } }
    }
    if (!hd) { const s = this.dir, p = profile(s > 0 ? hr + this.t : hl + this.t, NX); let far = 0; for (let k = 0; k < x.length; k++) { const q = p[k % n1]; far = Math.max(far, Math.abs(x[k] - s * q[0]) + Math.abs(z[k] - q[1])); } if (this.rest || far < 1.1 || this.free > 1.5) { this.rest = Math.min(1, this.rest + dt / .13); const e = this.rest ** 1.500 * .5 + (this.rest === 1 ? .5 : 0); for (let k = 0; k < x.length; k++) { const q = p[k % n1]; x[k] = lerp(x[k], s * q[0], e); z[k] = lerp(z[k], q[1] + .01, e); } } }
  }
  // Paper cannot pass through paper: the sheet nearer the front stays on the left of the one behind it.
  behind(o) { if (this.rest || o.rest) return; const { x, z } = this; for (let k = 1; k < x.length; k++) { if (k % (NX + 1) === 0) continue; const A = Math.atan2(o.z[k], o.x[k]), C = Math.atan2(z[k], x[k]), gap = .012; if (C > A - gap) { const l = Math.hypot(x[k], z[k]), t = Math.max(0, A - gap); x[k] = Math.cos(t) * l; z[k] = Math.sin(t) * l; } } }
  mesh() {
    const P = this.g.attributes.position, C = this.g.attributes.color, { x, z } = this, n1 = NX + 1; for (let j = 0; j < FINE; j++) { const v = j / (FINE - 1), r = v * (ROWS - 1), q0 = (r - 1) * (r - 2) / 2, q1 = -r * (r - 2), q2 = r * (r - 1) / 2; for (let i = 0; i <= NX; i++) { P.setXYZ(j * n1 + i, x[i] * q0 + x[n1 + i] * q1 + x[2 * n1 + i] * q2, (.5 - v) * PH, z[i] * q0 + z[n1 + i] * q1 + z[2 * n1 + i] * q2 + TH + .02); const d = 1 - .45 * Math.exp(-i / NX * PW / 1.2); C.setXYZ(j * n1 + i, d, d, d); } } P.needsUpdate = C.needsUpdate = true; this.g.computeVertexNormals();
  }
  tip() { return (this.x[NX] + this.x[NX * 2 + 1] + this.x[NX * 3 + 2]) / 3; }
  end() { shell.remove(this.front, this.back); this.g.dispose(); this.front.material.dispose(); this.back.material.dispose(); }
}

/* ---- Page pictures on the paper ---- */
const srgb = t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = R?.capabilities.getMaxAnisotropy() || 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t; };
function dress(m, n) { const p = n >= 1 && n <= B.N ? page(n) : null; m.userData.n = n; m.material.map = p?.tex || blank; const u = m.material.userData.u, k = n % 2 ? n + 1 : n - 1, q = k >= 1 && k <= B.N ? pages.get(k) : null; u.sd.value.set((n >> 1) * .377 % 1, (n >> 1) * .619 % 1, n % 2 ? 1 : -1); u.bt.value = q?.tex || blank; u.thru.value = q?.tex ? .2 * (SK ? thin(SK) : 1) : 0; u.dr.value.set(0, 0, 0, 0); if (p?.dt && view.z > 1.05) { u.dt.value = p.dt; u.dr.value.copy(p.dr); } if (p && !p.tex) want(n); }
const texW = () => base.k * PW * DPR() * ROOM;
let later1 = 0, lastTurn = 0; const busy = () => sheets.length > 1 && performance.now() - lastTurn < 260;
async function want(n) { if (n < 1 || n > B.N) return; const p = page(n); if (busy()) { clearTimeout(later1); later1 = setTimeout(near, 280); if (n >> 1 !== B.at >> 1 || p.base) return; } if (await paint(p, texW(), () => Math.abs(n - B.at) < 12 || sheets.some(s => s.pf === n || s.pb === n))) { upload(p); refit(n); } }
function upload(p) {   // the page and its marks become one picture on the graphics card
  if (!p.base?.width || !R) return; scratch ||= document.createElement('canvas'); if (scratch.width !== p.W || scratch.height !== p.base.height) { scratch.width = p.W; scratch.height = p.base.height; if (p.tex) { p.tex.dispose(); p.tex = null; } } if (p.tex && p.texW !== p.W) { p.tex.dispose(); p.tex = null; }
  const g = scratch.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(p.base, 0, 0); compose(g, p, p.W, 0, 0, { pins: true, tapes: !isTop(p.n) }); p.tapesIn = !isTop(p.n); if (!p.tex) { p.tex = srgb(new T.CanvasTexture(scratch)); p.texW = p.W; } p.tex.image = scratch; p.tex.needsUpdate = true; R.initTexture(p.tex);
}
const isTop = n => tops.l && !sheets.length && (n === a * 2 || n === b * 2 + 1);
function refit(n) { for (const m of meshes()) if (m.userData.n === n || m.userData.n === (n % 2 ? n + 1 : n - 1)) dress(m, m.userData.n); ends(); draw(); }
const meshes = () => [tops.l, tops.r, ...sheets.flatMap(s => [s.front, s.back])];
function settle() {   // restock both piles after anything changed
  const L = leftT(), Q = rightT(); layStack(stacks.l, L); layStack(stacks.r, Q); layTop(tops.l, L, boards.lg); layTop(tops.r, Q, shell); dress(tops.l, a * 2); dress(tops.r, b * 2 + 1);
  ends();
}
function ends() { if (a === 0) tops.l.material.map = boards.end; if (b * 2 + 1 > B.N) tops.r.material.map = boards.end; }
function tapeMeshes() {   // tape is a thing on the paper, not ink in it
  for (const [, t] of tapes) { t.removeFromParent(); t.geometry.dispose(); } const old = tapes; tapes = new Map(); if (sheets.length || openK < 1) return; for (const [m, n] of [[tops.l, a * 2], [tops.r, b * 2 + 1]]) { if (n < 1 || n > B.N) continue; const p = page(n); if (p.tapesIn && p.base) upload(p); for (const t of pm(n).t) { const g = new T.PlaneGeometry(1, 1, 14, 1), q = new T.Mesh(g, boards.tape); q.receiveShadow = true; q.castShadow = true; q.userData = { t, n, k: p.off.has(t.id) ? 1 : 0, to: p.off.has(t.id) ? 1 : 0 }; const o = old.get(t.id); if (o) q.userData.k = o.userData.k; tapes.set(t.id, q); shell.add(q); bend(q); } }
}
function bend(q) { // k: 0 stuck down, 1 rolled up and gone
  const { t, n, k } = q.userData, P = q.geometry.attributes.position, U = q.geometry.attributes.uv, len = t.w * PW, r0 = .28; q.visible = k < .995; if (!q.visible) return; for (let i = 0; i <= 14; i++) { const s = i / 14, peel = k * len * 1.15, d = s * len; let x = t.x + s * t.w, up = .03; if (d < peel) { const e = peel - d, th = Math.min(e / r0, 5.200); x = t.x + (peel + Math.sin(th) * -r0 * 1) / PW; up = .03 + (1 - Math.cos(th)) * r0; } for (let j = 0; j < 2; j++) { const v = spot(n, x, t.y + j * t.h); P.setXYZ(j * 15 + i, v.x, v.y, v.z + up); U.setXY(j * 15 + i, d * 1.1, j); } } P.needsUpdate = U.needsUpdate = true; q.geometry.computeVertexNormals(); q.geometry.computeBoundingSphere();
}

/* ---- Points on the paper to points on the screen, and back ---- */
const v4 = new T.Vector3(); function spot(n, x, y) { const lft = n % 2 === 0, t = lft ? leftT() : rightT(), [X, Z] = along(profile(t), lft ? 1 - x : x); return v4.set(lft ? -X : X, (.5 - y) * PH, Z + TH + .012); }
export function proj(n, x, y) { const v = spot(n, x, y).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }
export function hit(px, py) { ray.setFromCamera(v2.set(px / W * 2 - 1, 1 - py / H * 2), cam); for (const m of [tops.l, tops.r]) { const n = m.userData.n; if (n < 1 || n > B.N) continue; const i = ray.intersectObject(m, false)[0]; if (i) return { p: page(n), x: i.uv.x, y: 1 - i.uv.y }; } return null; }
export const leafPx = n => { const [x0, y0] = proj(n, 0, .5), [x1, y1] = proj(n, 1, .5); return Math.hypot(x1 - x0, y1 - y0); };
export function extend(n, px, py) { const q = hit(px, py); if (q?.p.n === n) return [q.x, q.y]; ray.setFromCamera(v2.set(px / W * 2 - 1, 1 - py / H * 2), cam); const o = ray.ray, t = (TH + (n % 2 ? rightT() : leftT()) - o.origin.z) / o.direction.z, X = o.origin.x + o.direction.x * t, Y = o.origin.y + o.direction.y * t; return [n % 2 ? X / PW : 1 + X / PW, .5 - Y / PH]; }

/* ---- Camera ---- */
function measure() {
  W = innerWidth; H = innerHeight; base = frame(B.A, B.N); one = base.one;
  R.setPixelRatio(DPR()); R.setSize(W, H, false); cam.aspect = W / H; if (lampG) { const k = base.k; lampG.visible = W > H * 1.2 && lampG.children.length > 0; const small = LT && LT.key !== 'desk'; lampG.scale.setScalar(small ? Math.min(1, W / k / 58) * (LT.key === 'banker' ? .84 : 1) : 1); lampG.position.set((small ? W / 2 / k - 2.7 : (W / 2 - 8) / k - 1.6) * (LT?.side || 1) - base.ox / k, small ? H / k * (LT.key === 'banker' ? .27 : .2) : H / 2 / k + base.oy / k + 1.4, 0); }
}
function aim() { const k = base.k * view.z, f = Math.tan(cam.fov * Math.PI / 360), d = H / (2 * f * k), t = base.tilt * clamp(1.6 - view.z * .6, 0, 1) * lerp(.3, 1, openK), fx = cx + view.x - base.ox / k, fy = view.y + base.oy / k + t * 1.2; cam.position.set(fx, fy - Math.sin(t) * d, Math.cos(t) * d + 1); cam.up.set(0, 1, 0); cam.lookAt(fx, fy, 1); cam.near = d * .3; cam.far = d * 4; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
const wantX = () => { if (openK < 1) return PW / 2 * (one ? side : 1 - openK); if (!one) return 0; const h0 = sheets.find(s => s.hold && !s.hold.run); if (h0) return clamp(h0.tip() / PW, -1, 1) * PW / 2; return side * (PW / 2 + .25); };

/* ---- Loop: runs only while something moves ---- */
// Fire is never still. Between turns it is drawn some twenty times a second, and not at all when the page is hidden or the flicker is turned down.
const restless = () => LT && LT.stir > .005 && !calm && !document.hidden && live; let zz = 0;
function rest1() { clearTimeout(zz); if (restless()) zz = setTimeout(() => { if (!raf && restless()) { nap = 2; raf = requestAnimationFrame(tick); } }, LT.gobo ? (lite() ? 160 : 66) : lite() ? 70 : 42); }
function waver(now) { if (!restless()) { if (sun && sunI) sun.intensity = sunI; return; } stirT = now / 1000; if (LT.gobo) { if (!waver.t || now - waver.t > (lite() ? 150 : 60)) { waver.t = now; gobo(LT.gobo, stirT * (LT.gobo === 1 ? LT.stir * 2 : LT.stir * 2.4)); } return; } const n = stir(stirT), m = stir(stirT * .71 + 40); sun.intensity = sunI * (1 + n * LT.stir); const [x, y, z] = LT.at; sun.position.set((x + m * LT.stir * 7) * LT.side, y + n * LT.stir * 6, z); if (!lite() || (odd ^= 1)) R.shadowMap.needsUpdate = true; const f = lampG?.userData.fl; if (f) { const s = f.userData.s; f.userData.flame.scale.set(1.7 * s * (1 - n * .07), 2.8 * s * (1 + n * .16), 1); f.userData.flame.material.rotation = m * .13; f.userData.halo.material.opacity = .8 + n * .16; } }
addEventListener('visibilitychange', () => { if (!document.hidden) draw(); });
function draw() { if (!raf && live) { last = 0; raf = requestAnimationFrame(tick); } }
export const wake = draw;
function tick(now) {
  raf = 0; if (!live) return; const dt = last ? Math.min(.05, (now - last) / 1000) : STEP; last = now; let go = false; const only = nap === 2; nap = 0; waver(now);
  if (openRun) { openRun(dt); go = true; }
  if (sheets.length && dt !== STEP) sample(dt * 1000); if (sheets.length) { acc = Math.min(acc + dt, .06); while (acc >= STEP) { acc -= STEP; for (const s of sheets) s.step(STEP); for (let i = 1; i < sheets.length; i++) sheets[i].behind(sheets[i - 1]); } land(); for (const s of sheets) s.mesh(); go = true; if (!lite() || (odd ^= 1) || !sheets.length) R.shadowMap.needsUpdate = true; }
  const x = wantX(), was = cx; cx = calm ? x : lerp(cx, x, 1 - Math.exp(-dt / .11)); if (Math.abs(cx - x) > .004) go = true; else cx = x;
  for (const [, q] of tapes) { const u = q.userData; if (u.k !== u.to) { u.k = u.to > u.k ? Math.min(1, u.k + dt / .32) : Math.max(0, u.k - dt / .22); bend(q); go = true; R.shadowMap.needsUpdate = true; } }
  aim(); R.render(scene, cam); if (go || !only) onmove(); if (go) raf = requestAnimationFrame(tick); else { last = 0; if (!only) sample(0, true); rest1(); }
}
function land() {
  let ch = false; while (sheets.length && sheets[0].rest >= 1 && sheets[0].dir < 0 && !sheets[0].hold) { const s = sheets.shift(); a = s.k1 + 1; s.end(); ch = true; } while (sheets.length && sheets.at(-1).rest >= 1 && sheets.at(-1).dir > 0 && !sheets.at(-1).hold) { const s = sheets.pop(); b = s.k0; s.end(); ch = true; } if (!ch) return; sfx.land(); if (!sheets.length) { a = b; } settle(); if (!sheets.length) { tapeMeshes(); done(); }
}
// Where the book will be once everything in the air has landed
function aimAt() { let c = a; for (const s of sheets) if (s.dir < 0) c = s.k1 + 1; const keepLeft = !one && B.at === c * 2 && c > 0; B.at = clamp(one ? (side < 0 ? c * 2 : c * 2 + 1) : keepLeft || c * 2 + 1 > B.N ? c * 2 : c * 2 + 1, 1, B.N); return c; }
// Two sheets cannot swap places: whatever lies in front of a falling sheet goes the same way
function agree(s) { const i = sheets.indexOf(s); sheets.forEach((q, j) => { if (q === s || (q.hold && !q.hold.run)) return; if (s.dir < 0 ? j < i : j > i) { if (q.dir !== s.dir) { q.dir = s.dir; q.hold = null; q.free = 0; q.rest = 0; } } }); }
function done() { aimAt(); near(); onrest(); }
function near() { clearTimeout(tw); tw = setTimeout(() => { const l = [a * 2 + 2, a * 2 + 3, a * 2 - 1, a * 2 - 2, a * 2, b * 2 + 1, a * 2 + 4, a * 2 + 5]; l.forEach(want); for (const n of pages.keys()) if (Math.abs(n - B.at) > 9 && !sheets.some(s => s.pf === n || s.pb === n)) drop(n); }, 30); }

/* ---- Turning ---- */
function take(d, n = 1) {   // lifts n sheets as one: d = 1 from the right pile, -1 from the left
  if (d > 0) { if (b >= SN) return null; const k0 = b, k1 = Math.min(SN, b + n) - 1; b = k1 + 1; const s = new Sheet(k0, k1, 1); sheets.push(s); lift(); return s; } if (a <= 0) return null; const k1 = a - 1, k0 = Math.max(0, a - n); a = k0; const s = new Sheet(k0, k1, -1); sheets.unshift(s); lift(); return s;
}
function lift() { for (const [, t] of tapes) t.removeFromParent(); if (tapes.size) for (const n of new Set([...tapes.values()].map(t => t.userData.n))) { upload(page(n)); } tapes.clear(); settle(); for (const s of sheets) { dress(s.front, s.pf); dress(s.back, s.pb); } }
// A hand that carries the sheet over: along an arc, bottom corner leading, then lets go
function carry(s, d, T0 = .3) { const f = d > 0 ? 1 : -1; s.dir = -d; let t = 0; s.hold = { i: NX, w: [.12, .3, .75], x: f * PW * .99, z: s.z[NX * 3 + 2], run: (s, dt) => { t += dt / T0; const e = t * t * (3 - 2 * t), q = e * 1.9, h = s.hold; h.x = f * Math.cos(q) * PW * .97; h.z = Math.sin(q) * PW * .8 + .2; if (t >= 1) { s.hold = null; s.free = 0; } } }; }
export function turn(d) {
  if (openRun) return; let c = a; for (const s of sheets) if (s.dir < 0) c = s.k1 + 1;
  if (one && (d > 0) === (side < 0)) { const n = d > 0 ? c * 2 + 1 : c * 2; if (n > B.N || n < 1) return sfx.tick(); side = d; B.at = n; draw(); near(); sfx.tick(); onrest(); return; }
  const back = d > 0 ? sheets.find(s => s.dir > 0 && !(s.hold && !s.hold.run)) : [...sheets].reverse().find(s => s.dir < 0 && !(s.hold && !s.hold.run)); if (back) { back.dir = -d; back.hold = null; back.free = .1; back.rest = 0; agree(back); if (one) side = -d; aimAt(); onrest(true); draw(); return; }
  if (d > 0 ? b * 2 + 2 > B.N : a < 1) return sfx.tick(); if (calm) { a = b = a + d; if (one) side = -d; settle(); tapeMeshes(); done(); draw(); return; } if (sheets.length > 8) return; lastTurn = performance.now(); const s = take(d); if (!s) return; if (one) side = -d; sfx.page(d); carry(s, d, sheets.length > 3 ? .12 : sheets.length > 1 ? .17 : .3); aimAt(); onrest(true); draw();
}
export function go(n) {
  n = clamp(n, 1, B.N); const c = n >> 1; if (openRun) return; side = n % 2 ? 1 : -1; if (c === a && !sheets.length) { B.at = n; draw(); near(); onrest(); return; } if (sheets.length) return; const d = Math.sign(c - a), m = Math.abs(c - a); if (calm || view.z > 1.05) { a = b = c; B.at = n; settle(); tapeMeshes(); done(); draw(); return; }
  B.at = n; const k = m === 1 ? 1 : Math.min(7, 2 + Math.floor(Math.log2(m))); let left = m, i = 0; const next = () => { if (!live || i >= k) return; const q = i === k - 1 ? left : Math.max(1, Math.round(left / (k - i))); left -= q; i++; const s = take(d, q); if (s) { sfx.page(d); carry(s, d, .26); draw(); } if (i < k) setTimeout(next, 62); }; next(); onrest(true);
}
// Fingers on paper. Returns a handle, or null if there is nothing there to turn.
export function grab(px, py, d) {
  ray.setFromCamera(v2.set(px / W * 2 - 1, 1 - py / H * 2), cam); let s = null, i = NX, row = 1; for (const q of [...sheets].reverse()) { q.g.computeBoundingSphere(); const o = ray.intersectObject(q.front, false)[0] || ray.intersectObject(q.back, false)[0]; if (o) { s = q; i = clamp(Math.round(o.uv.x * NX), 4, NX); row = 1 - o.uv.y; break; } }
  if (!s) { const q = hit(px, py); if (!d) d = q ? (q.p.n % 2 ? 1 : -1) : 0; if (!d || (d > 0 ? b * 2 + 2 > B.N : a < 1) || sheets.length > 5) return null; if (one && ((d > 0) !== (side > 0))) return null; s = take(d); if (!s) return null; const u = q ? q.x : 1, f = d > 0 ? u : 1 - u; i = clamp(Math.round(Math.max(f, .55) * NX), 4, NX); row = q ? q.y : .8; sfx.lift(d); }
  const w = [0, .5, 1].map(r => .1 + .8 * Math.exp(-(((r - row) / .42) ** 2))), rad = i / NX * PW; let vx = 0, lx = null, lt = 0; const k0 = (s.x[i] + s.x[i + NX + 1] + s.x[i + 2 * NX + 2]) / 3; s.rest = 0; s.hold = { i, w, x: k0, z: s.z[i] };
  const at = (X, Y) => { ray.setFromCamera(v2.set(X / W * 2 - 1, 1 - Y / H * 2), cam); const o = ray.ray; let z = 1, x = 0; for (let n = 0; n < 7; n++) { x = o.origin.x + o.direction.x * (z + TH - o.origin.z) / o.direction.z; z = lerp(z, .74 * Math.sqrt(Math.max(0, rad * rad - x * x)) + .3, .7); } return [clamp(x, -rad, rad), z]; }; const off = k0 - at(px, py)[0];
  draw(); return { move(X, Y, t) { const [x0] = at(X, Y), gain = one ? 1.7 : 1, x = clamp((x0 - (k0 - off)) * gain + k0, -rad, rad); if (!s.hold) return; s.hold.x = x; s.hold.z = .74 * Math.sqrt(Math.max(0, rad * rad - x * x)) + .25; if (lx != null) vx = lerp(vx, (x - lx) / Math.max(.004, (t - lt) / 1000), .5); lx = x; lt = t; draw(); }, drop(t, cancel) { if (t - lt > 90) vx = 0; const x = s.hold?.x ?? 0; s.hold = null; s.free = 0; s.dir = cancel ? s.from : Math.abs(vx) > PW * .5 ? Math.sign(vx) : x < PW * .22 * s.from ? -1 : 1; for (let k = 0; k < s.x.length; k++) { const f = (k % (NX + 1)) / NX; s.ox[k] = s.x[k] - clamp(vx, -90, 90) * f * STEP * .8; } if (one) side = s.dir < 0 ? -1 : 1; agree(s); if (!cancel && s.dir === -s.from) sfx.page(-s.dir); aimAt(); onrest(true); draw(); } };
}
export const airborne = () => sheets.length;

/* ---- Opening and closing the covers ---- */
function covers() {   // everything left of the spine folds over as one
  const L = leftT(), Q = rightT(), q = (1 - openK) * Math.PI, zc = lerp((L + Q) / 2 + TH, 0, clamp(openK * 1.3, 0, 1)); boards.lg.rotation.y = q; boards.lg.position.set(0, 0, zc); boards.lg.children.forEach(c => c.position.z = (c.userData.z || 0) - zc); boards.spine.visible = openK > .3;
}
export function swing(open) { if (!open && sheets.length) { for (const s of sheets) s.end(); sheets = []; a = b = clamp(B.at >> 1, 0, SN); settle(); } if (calm) { openK = open ? 1 : 0; covers(); settle(); return Promise.resolve(); } return new Promise(ok => { let t = 0; const D = open ? .85 : .55; if (open) sfx.open(); openRun = dt => { t = Math.min(1, t + dt / D); const e = t * t * (3 - 2 * t); openK = open ? e : 1 - e; prof.clear(); settle(); covers(); R.shadowMap.needsUpdate = true; if (t >= 1) { openRun = null; if (!open) sfx.close(); if (open) { tapeMeshes(); done(); } ok(); } }; if (!open) { for (const [, m] of tapes) m.removeFromParent(); tapes.clear(); } draw(); }); }

/* ---- Set-up ---- */
export function init(canvas, { move, rest }) {
  onmove = move; onrest = rest; if (R) return; cv = canvas; R = new T.WebGLRenderer({ canvas, antialias: !(lite() && DPR() >= 2), powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; R.toneMapping = T.NoToneMapping; scene = new T.Scene(); cam = new T.PerspectiveCamera(33, 1, 1, 400);
  M = matter(); shared.pt.value = M.paper; shared.wt.value = M.tooth; const ph = innerWidth <= 640; sun = new T.SpotLight(0xffffff, 1, 0, .95, .9, 2); sun.position.set(15, 21, 38); sun.castShadow = true; sun.shadow.mapSize.set(lite() ? 1024 : 2048, lite() ? 1024 : 2048); sun.shadow.camera.near = 6; sun.shadow.camera.far = 90; sun.shadow.radius = 5; sun.shadow.bias = -.0008; sun.shadow.normalBias = .06; sun.target.position.set(1, 0, 0); scene.add(sun, sun.target); fill = new T.HemisphereLight(0xffffff, 0xffffff, 1); fill.position.set(-.3, .5, 1); scene.add(fill); for (const t of [M.paper, M.edges, M.leather]) t.anisotropy = R.capabilities.getMaxAnisotropy();
  const t = document.createElement('canvas'); t.width = 64; t.height = 32; const q = t.getContext('2d'); q.fillStyle = '#ef6c25'; q.fillRect(0, 0, 64, 32); q.fillStyle = '#e25e17'; for (let i = -1; i < 5; i++) { q.beginPath(); q.moveTo(i * 16, 32); q.lineTo(i * 16 + 8, 32); q.lineTo(i * 16 + 22, 0); q.lineTo(i * 16 + 14, 0); q.fill(); } const tt = srgb(new T.CanvasTexture(t)); tt.wrapS = T.RepeatWrapping; boards.tape = lam3({ map: tt, side: T.DoubleSide });
  cv.addEventListener('webglcontextrestored', () => { for (const p of pages.values()) if (p.base) { p.tex = null; upload(p); } settle(); R.shadowMap.needsUpdate = true; draw(); });
}
export function open(closed) {
  for (const s of sheets) s.end(); sheets = []; if (shell) { scene.remove(shell); shell.traverse(o => o.geometry?.dispose()); } dropAll(); prof.clear(); PW = PH * B.A; SN = Math.floor(B.N / 2) + 1; THICK = clamp((.42 + SN * .017) * lerp(.7, 1.3, clamp((stock().wt - 30) / 105, 0, 1)), .4, 3.4); STIFF = lerp(.62, 1.3, clamp((stock().wt - 30) / 105, 0, 1)); FAN = Math.min(1.25, THICK * .5); shell = new T.Group(); scene.add(shell); a = b = clamp(B.at >> 1, 0, SN); side = B.at % 2 ? 1 : -1; openK = closed ? 0 : 1; openRun = null; view = { z: 1, x: 0, y: 0 };
  const cl = new T.MeshStandardMaterial({ color: clothOf(B.book), map: M.leatherC, bumpMap: M.leather, bumpScale: 1.6, roughness: .58 }), BW = PW + FAN + LIP, bx = (w, x, z, d = TH) => { const m = new T.Mesh(board(w, PH + LIP * 2, d), cl); m.position.set(x, 0, z); m.userData.z = z; m.castShadow = m.receiveShadow = true; return m; }; boards.lg = new T.Group(); boards.lg.add(bx(BW, -BW / 2, TH / 2)); shell.add(boards.lg, bx(BW, BW / 2, TH / 2)); boards.spine = bx(1, 0, TH * .46); shell.add(boards.spine); boards.cl = cl; boards.w = BW;
  paperStuff(); stacks.l = stackGeo(-1); stacks.r = stackGeo(1); boards.lg.add(stacks.l); shell.add(stacks.r); tops.l = topPage(-1); tops.r = topPage(1); theme(); live = true; cv.style.visibility = 'visible'; measure(); cx = wantX(); settle(); covers(); if (!closed) tapeMeshes(); R.shadowMap.needsUpdate = true; aim(); [b * 2 + 1, a * 2].forEach(want); near(); draw();
}
function paperStuff() {
  SK = stock(); shared.age.value = SK.age; shared.wire.value = SK.lines; shared.tooth.value = SK.tooth; shared.wear.value = SK.wear; shared.dark.value = night() ? 1 : 0; const flat = f => { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = f; g.fillRect(0, 0, 4, 4); return srgb(new T.CanvasTexture(c)); }; blank = flat(night() ? PAPER.night : paperHex(SK)); boards.end = S.set.ends === 'plain' || !B.book ? flat(night() ? '#1d1a18' : '#d8c8a6') : marble(clothOf(B.book));
}
export function theme() {
  if (!shell) return; const was = LT?.key; LT = light(); SK = stock(); Object.assign(shared.age, { value: SK.age }); shared.wire.value = SK.lines; shared.tooth.value = SK.tooth; shared.wear.value = SK.wear;
  const [px, py, pz] = LT.at, d2 = px * px + py * py + pz * pz; sun.position.set(px * LT.side, py, pz); sun.target.position.set(LT.side, 0, 0); sun.target.updateMatrixWorld(); sun.color.set(LT.c); sunI = Math.PI * (1 - LT.k) * d2 * Math.sqrt(d2) / pz * 1.2 * LT.power; sun.intensity = sunI; const gb = LT.gobo ? gobo(LT.gobo, stirT) : null; if (sun.map !== gb) { sun.map = gb; scene.traverse(o => { for (const m of [o.material].flat()) if (m) m.needsUpdate = true; }); } if (gb) sun.intensity = sunI *= 1.12;
  fill.position.set(-.3 * LT.side, .5, 1); fill.color.set(LT.f); fill.groundColor.set(LT.f).multiplyScalar(.75); fill.intensity = Math.PI * LT.k * 1.15 * lerp(.55, 1.12, clamp(LT.power / 1.6, 0, 1)) * 1.1;
  if (!desk) { desk = new T.Mesh(new T.PlaneGeometry(170, 130), new T.MeshStandardMaterial({ map: M.plaster, bumpMap: M.grit, bumpScale: .8, roughness: .8 })); desk.receiveShadow = true; scene.add(desk); }
  if (was !== LT.key || !lampG) { if (lampG) { scene.remove(lampG); lampG.traverse(o => { o.geometry?.dispose(); if (o.material && !o.isSprite) o.material.dispose(); }); } ENV ||= studio(R, 0xffe2b0); lampG = lampFor(LT.key, ENV, () => lampBase(ENV)); scene.add(lampG); } measure();
  const dk = S.set.desk || 'stone', mt = desk.material; if (desk.userData.k !== dk) { desk.userData.k = dk; const s = dk === 'stone' ? { map: M.plaster, bump: M.grit, scale: .8, rough: .8 } : deskSkin(dk); mt.map = s.map; mt.bumpMap = mt.userData.bump = s.bump; mt.bumpScale = s.scale; mt.roughness = s.rough; mt.needsUpdate = true; } if (dk === 'stone') mt.color.set(LT.d); else mt.color.set('#ffffff'); scene.background = new T.Color(dk === 'stone' ? LT.d : dk === 'walnut' ? '#5a3826' : dk === 'oak' ? '#b08a5a' : '#2b553c').multiplyScalar(.3);
  const lea = B.book?.skin !== 'cloth'; if (boards.cl.userData.lea !== lea) { boards.cl.userData.lea = lea; boards.cl.map = lea ? M.leatherC : M.weaveC; boards.cl.bumpMap = boards.cl.userData.bump = lea ? M.leather : M.weave; boards.cl.bumpScale = lea ? 1.6 : 1.1; boards.cl.roughness = lea ? .58 : .9; boards.cl.needsUpdate = true; }
  scene.traverse(o => { for (const m of [o.material].flat()) if (m) plain(m); }); for (const k of [stacks.l, stacks.r]) k.material.color.set(night() ? '#4c463f' : paperHex(SK)).lerp(new T.Color('#ffe2b4'), night() ? 0 : SK.age * .3); boards.cl.color.set(clothOf(B.book)).multiplyScalar(1.25); R.shadowMap.needsUpdate = true; draw();
}
export function onLamp(px, py) { if (!lampG?.visible) return false; ray.setFromCamera(v2.set(px / W * 2 - 1, 1 - py / H * 2), cam); return ray.intersectObject(lampG, true).length > 0; }
export function relayout(repaint) { if (!live) return; for (const s of sheets) s.end(); sheets = []; a = b = clamp(B.at >> 1, 0, SN); if (repaint) { dropAll(); paperStuff(); } side = B.at % 2 ? 1 : -1; view = { z: 1, x: 0, y: 0 }; measure(); cx = wantX(); settle(); theme(); tapeMeshes(); R.shadowMap.needsUpdate = true; aim(); near(); draw(); }
export function close() { live = false; cancelAnimationFrame(raf); raf = 0; for (const s of sheets) s.end(); sheets = []; for (const [, t] of tapes) t.removeFromParent(); tapes.clear(); dropAll(); if (cv) cv.style.visibility = 'hidden'; }
export const spread = () => one ? [0, B.at] : [a * 2, b * 2 + 1]; export const shown = () => [a * 2, b * 2 + 1].filter(n => n >= 1 && n <= B.N); export const zoom = () => view.z; export const isOne = () => one;
export function marksChanged(n) { const p = pages.get(n); if (p?.base) { upload(p); sharpen(p); } if (shown().includes(n)) tapeMeshes(); R.shadowMap.needsUpdate = true; draw(); }
export function peel(n, id, off) { const q = tapes.get(id); if (q) { q.userData.to = off ? 1 : 0; draw(); } }

/* ---- Zoom ---- */
export function pan(dx, dy) { const k = base.k * view.z; view.x -= dx / k; view.y += dy / k; rein(); draw(); later(); }
function rein() { if (view.z <= 1.03) { view = { z: 1, x: 0, y: 0 }; return; } const k = base.k * view.z, mx = Math.max(0, (one ? PW : PW * 2) / 2 - W / k / 2 + 60 / k), my = Math.max(0, PH / 2 - H / k / 2 + 90 / k); view.x = clamp(view.x, -mx, mx); view.y = clamp(view.y, -my, my); }
export function zoomAt(z, px, py) { z = clamp(z, 1, 7); const k0 = base.k * view.z, k1 = base.k * z, dx = px - W / 2 - base.ox, dy = py - H / 2 - base.oy; view.x += dx / k0 - dx / k1; view.y -= dy / k0 - dy / k1; view.z = z; rein(); draw(); later(); }
let zl = 0; function later() { clearTimeout(zt); const t = performance.now(); zt = setTimeout(() => { zl = performance.now(); for (const n of shown()) detail(page(n)); }, t - zl > 260 ? 0 : 50); }
async function detail(p) {   // when zoomed in, redraw just the part on screen at full sharpness
  const kill = () => { p.dt?.dispose(); p.dt = null; free(p.sbase); p.sbase = null; for (const m of [tops.l, tops.r]) if (m.userData.n === p.n) dress(m, p.n); draw(); }; if (view.z < 1.15) { if (p.dt) kill(); return; } const SW = base.k * PW * view.z * DPR(); if (SW < p.W * 1.1) return; let x0 = 1, y0 = 1, x1 = 0, y1 = 0; for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1], [.5, .5]]) { const [x, y] = extend(p.n, u * W, v * H); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } x0 = clamp(x0 - .02, 0, 1); y0 = clamp(y0 - .02, 0, 1); x1 = clamp(x1 + .02, 0, 1); y1 = clamp(y1 + .02, 0, 1); if (x1 - x0 < .01 || y1 - y0 < .01) return;
  const r = [x0, y0, x1 - x0, y1 - y0], q = crisp(r, SW, B.A), id = p.did = (p.did || 0) + 1; try { const c = await closeup(p, r, SW * q, () => live && p.did === id && !p.gone); if (p.did !== id || !live) return; free(p.sbase); p.sbase = c; p.sr = r; p.sw = SW * q; sharpen(p); draw(); } catch {}
}
function sharpen(p) { if (!p.sbase?.width) return; const c = h('canvas', { width: p.sbase.width, height: p.sbase.height }), g = c.getContext('2d'); g.drawImage(p.sbase, 0, 0); compose(g, p, p.sw, p.sr[0] * p.sw, p.sr[1] * p.sw / B.A, { pins: true }); p.dt?.dispose(); p.dt = new T.CanvasTexture(c); p.dt.colorSpace = T.SRGBColorSpace; p.dt.generateMipmaps = false; p.dt.minFilter = T.LinearFilter; R.initTexture(p.dt); p.dr = new T.Vector4(p.sr[0], 1 - p.sr[1] - p.sr[3], p.sr[2], p.sr[3]); for (const m of [tops.l, tops.r]) if (m.userData.n === p.n) dress(m, p.n); }
// the closed cover, for the moment the book leaves the shelf
export function wearCover(canvas) { const t = srgb(new T.CanvasTexture(canvas)); const m = new T.Mesh(new T.PlaneGeometry(boards.w - .08, PH + LIP * 2 - .08), lam3({ map: t })); m.rotation.y = Math.PI; m.position.set(-boards.w / 2, 0, -.004); m.userData.z = -.004; boards.lg.add(m); covers(); draw(); }
// Done quietly while the shelf is idle, so opening a book does not wait for it
export function prewarm(canvas) { if (R) return; init(canvas, { move() {}, rest() {} }); paperStuff(); PW = PH * .7; THICK = 1; SN = 10; const m = [pageMat(false), pageMat(true), new T.MeshStandardMaterial({ map: M.edges, bumpMap: M.edges, side: T.DoubleSide }), new T.MeshStandardMaterial({ map: M.leatherC, bumpMap: M.leather })].map(x => { const q = new T.Mesh(grid(1, 1), x); q.receiveShadow = q.castShadow = true; scene.add(q); return q; }); ENV ||= studio(R, 0xffe2b0); if (!LT) LT = light(); lampG = lampFor(LT.key, ENV, () => lampBase(ENV)); scene.add(lampG); (R.compileAsync ? R.compileAsync(scene, cam) : Promise.resolve(R.compile(scene, cam))).catch(() => {}).then(() => { for (const q of m) { scene.remove(q); q.geometry.dispose(); } }); }
export const stats = () => ({ sheets: sheets.length, calls: R?.info.render.calls, tex: R?.info.memory.textures, geo: R?.info.memory.geometries });

// What the light does to white paper just now, for the reading glass
export const glow = () => { const c = sun.color, f = fill.color, k = LT.k, p = lerp(.8, 1.06, clamp(LT.power / 1.6, 0, 1)); return { c: [0, 1, 2].map(i => Math.min(1.08, ([c.r, c.g, c.b][i] * (1 - k) + [f.r, f.g, f.b][i] * k) * 1.02 * p) ** .4545), side: LT.side }; };
