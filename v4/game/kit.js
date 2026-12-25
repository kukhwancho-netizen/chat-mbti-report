// 낮은 다각형 그리기 도구: 재질, 기본 도형, 합치기, 하늘, 날씨, 빛무리.
import * as THREE from '../vendor/three-0.170.0.module.min.js';
import { WASH, washTex, washMat, skyShader, dabify, glowBlend } from './wash.js';
import { penGlow, INKU } from './pen.js';
export { THREE };

export function rng(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = { io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, out: t => 1 - Math.pow(1 - t, 3), in: t => t * t * t, lin: t => t,
  back: t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); } };

// ---------- 재질 ----------
const MATS = new Map();
export function mat(color, o = {}) {
  const key = color + '|' + (o.emissive || '') + '|' + (o.opacity ?? 1) + '|' + (o.side || 0) + '|' + (o.basic ? 1 : 0);
  let m = MATS.get(key);
  if (!m) {
    if (o.basic) m = new THREE.MeshBasicMaterial({ color, transparent: (o.opacity ?? 1) < 1, opacity: o.opacity ?? 1, side: o.side || THREE.FrontSide, fog: o.fog !== false });
    else m = washMat(new THREE.MeshLambertMaterial({ color, flatShading: true, emissive: o.emissive || 0x000000, emissiveIntensity: o.emissive ? (o.ei ?? 1) : 0, transparent: (o.opacity ?? 1) < 1, opacity: o.opacity ?? 1, side: o.side || THREE.FrontSide }), 'kitmat', { lift: o.emissive ? .6 : .22 });
    MATS.set(key, m);
  }
  return m;
}
function mesh(geo, color, o) { const m = new THREE.Mesh(geo, typeof color === 'object' && color.isMaterial ? color : mat(color, o)); m.castShadow = !(o && o.noShadow); m.receiveShadow = true; return m; }
export const box = (w, h, d, c, o) => mesh(new THREE.BoxGeometry(w, h, d), c, o);
export const cyl = (rt, rb, h, c, seg = 8, o) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!(o && o.open)), c, o);
export const cone = (r, h, c, seg = 7, o) => mesh(new THREE.ConeGeometry(r, h, seg), c, o);
export const ball = (r, c, detail = 1, o) => mesh(new THREE.IcosahedronGeometry(r, detail), c, o);
export const lathe = (pts, c, seg = 10, o) => mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), c, o);
export const plane = (w, h, c, o) => mesh(new THREE.PlaneGeometry(w, h), c, o);
export function at(o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; }
export function sc(o, x, y = x, z = x) { o.scale.set(x, y, z); return o; }
export function grp(...kids) { const g = new THREE.Group(); for (const k of kids) if (k) g.add(k); return g; }

// 꼭짓점을 위치 기준으로 흔들어 손으로 깎은 듯하게 만든다(같은 자리는 같이 움직여 틈이 안 생긴다).
export function jitter(m, amt = 0.05, seed = 1) {
  const p = m.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 13.13) * 43758.5453, h2 = Math.sin(x * 269.5 + y * 183.3 + z * 246.1 + seed * 7.7) * 43758.5453, h3 = Math.sin(x * 113.5 + y * 271.9 + z * 124.6 + seed * 3.1) * 43758.5453;
    p.setXYZ(i, x + ((h - Math.floor(h)) - .5) * 2 * amt, y + ((h2 - Math.floor(h2)) - .5) * 2 * amt, z + ((h3 - Math.floor(h3)) - .5) * 2 * amt);
  }
  m.geometry.computeVertexNormals(); return m;
}

// 움직이지 않는 묶음을 꼭짓점 색 한 덩어리로 합쳐 그리기 횟수를 줄인다.
let VC_MAT = null, VC_MAT_DS = null;
export function bake(group, { shadow = true } = {}) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = { lit: { pos: [], nor: [], col: [] }, ds: { pos: [], nor: [], col: [] } }, keep = [];
  const nm = new THREE.Matrix3(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), n = new THREE.Vector3();
  group.traverse(o => {
    if (!o.isMesh) { if (o.isSprite || o.isPoints || o.isLight || o.isLine) keep.push(o); return; }
    const mt = o.material;
    if (!mt.isMeshLambertMaterial || mt.transparent || mt.emissiveIntensity > 0 || mt.map || o.userData.live) { keep.push(o); return; }
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    if (!g.attributes.normal) g.computeVertexNormals();
    m4.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m4);
    const b = mt.side === THREE.DoubleSide ? buckets.ds : buckets.lit, P = g.attributes.position, c = mt.color;
    for (let i = 0; i < P.count; i += 3) {
      const tri = [];
      for (let k = 0; k < 3; k++) { v.fromBufferAttribute(P, i + k).applyMatrix4(m4); tri.push(v.clone()); }
      n.subVectors(tri[1], tri[0]).cross(v.subVectors(tri[2], tri[0])).normalize();
      for (const t of tri) { b.pos.push(t.x, t.y, t.z); b.nor.push(n.x, n.y, n.z); b.col.push(c.r, c.g, c.b); }
    }
  });
  const out = new THREE.Group();
  for (const [k, b] of Object.entries(buckets)) {
    if (!b.pos.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    if (!VC_MAT) { VC_MAT = washMat(new THREE.MeshLambertMaterial({ vertexColors: true }), 'kitvc'); VC_MAT_DS = washMat(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'kitvc'); }
    const m = new THREE.Mesh(g, k === 'ds' ? VC_MAT_DS : VC_MAT); m.castShadow = shadow; m.receiveShadow = true; out.add(m);
  }
  for (const o of keep) { m4.multiplyMatrices(inv, o.matrixWorld); const p = o.parent; if (p) p.remove(o); m4.decompose(o.position, o.quaternion, o.scale); out.add(o); }
  out.position.copy(group.position); out.quaternion.copy(group.quaternion); out.scale.copy(group.scale);
  out.userData = group.userData;
  return out;
}

// ---------- 그림 재질 ----------
const TEX = new Map();
export function canvasTex(key, w, h, draw) {
  if (key && TEX.has(key)) return TEX.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (key) TEX.set(key, t); return t;
}
export function glowTex() {
  return canvasTex('glow', 64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(.6, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
}
export function glow(color = 0xffc98a, size = 1, opacity = .8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: penGlow(color), transparent: true, opacity, blending: glowBlend(), depthWrite: false, fog: false }));
  s.scale.setScalar(size); s.userData.live = true; s.userData.lit = true; return s;
}
export const FONT_SERIF = '"Hanja Serif","Gowun Dodum","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
// 글자가 적힌 종이(한자·한글). 등불과 꼬리표에 쓴다.
export function textTex(text, { size = 128, color = '#2a221a', bg = null, font = FONT_SERIF, weight = 700, pad = .18, w = 0, h = 0 } = {}) {
  return canvasTex(`t|${text}|${size}|${color}|${bg}|${w}|${h}`, w || size, h || size, (g, W, H) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
    let fs = H * (1 - pad * 2); g.font = `${weight} ${fs}px ${font}`;
    const mw = g.measureText(text).width; if (mw > W * (1 - pad)) { fs *= W * (1 - pad) / mw; g.font = `${weight} ${fs}px ${font}`; }
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + fs * .04);
  });
}

// ---------- 하늘 ----------
export const SKIES = {
  dusk: { top: 0x2b3a66, mid: 0xc47a72, hor: 0xf8bd72, fog: 0xc98a78, fogNear: 14, fogFar: 62, sun: 0xffa868, sunI: 2.6, sunDir: [-7, 3.4, -9], hemiSky: 0x9a92c0, hemiGround: 0x6b4a3a, hemiI: 1.25, disc: 0xffd9a0, discPos: [-0.17, 0.13, -1], discSize: .07, stars: .25, ridge: [0xb98a8c, 0x8a6a84, 0x5a4f74] },
  night: { top: 0x070b1c, mid: 0x121d3d, hor: 0x2a3c68, fog: 0x16213d, fogNear: 10, fogFar: 46, sun: 0x93aee0, sunI: 1.15, sunDir: [5, 8, -4], hemiSky: 0x40568c, hemiGround: 0x191a26, hemiI: 1.25, disc: 0xf3f0dc, discPos: [0.34, 0.5, -1], discSize: .04, stars: 1, ridge: [0x22335e, 0x18264c, 0x0f1936] },
  dawn: { top: 0x3c5388, mid: 0xf0a98c, hor: 0xffe2a4, fog: 0xf2c6a2, fogNear: 14, fogFar: 70, sun: 0xffc890, sunI: 2.8, sunDir: [1.5, 2.6, -9], hemiSky: 0xb7c2e6, hemiGround: 0x8a6a52, hemiI: 1.35, disc: 0xfff2c8, discPos: [0.06, 0.1, -1], discSize: .11, stars: .12, ridge: [0xe8b8a0, 0xb890a0, 0x74709a] },
  day: { top: 0x5f97c4, mid: 0xa9cbd8, hor: 0xeee6cf, fog: 0xdbe2d6, fogNear: 18, fogFar: 80, sun: 0xfff1d6, sunI: 2.9, sunDir: [4, 9, 3], hemiSky: 0xcfe0ee, hemiGround: 0x8c8266, hemiI: 1.4, disc: 0xfffbe6, discPos: [0.3, 0.75, -1], discSize: .05, stars: 0, ridge: [0xc2d0cc, 0x9fb6bc, 0x7d98a8] },
};
export const ELEMENT_TINT = { wood: 0x6fae7a, fire: 0xe8704a, earth: 0xd8a850, metal: 0xd9dde4, water: 0x4a78b8 };

export function makeSky() {
  const u = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, disc: { value: new THREE.Color() }, discDir: { value: new THREE.Vector3(0, .2, -1) }, discSize: { value: .08 }, tint: { value: new THREE.Color(0, 0, 0) }, tintAmt: { value: 0 },
    uPaper: WASH.u.uPaper, uWashTex: WASH.u.uWashTex, uPenTex: WASH.u.uPenTex, uLayers: { value: 3 }, uSeed: { value: 0 }, ...INKU };
  const plain = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec3 d; uniform vec3 top, mid, hor, disc, discDir, tint; uniform float discSize, tintAmt;
      void main(){ float h = clamp(d.y, -0.2, 1.0);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.22, h)); c = mix(c, top, smoothstep(0.16, 0.7, h)); c = mix(c, hor * 0.82, smoothstep(0.0, -0.18, h));
        float a = acos(clamp(dot(normalize(d), normalize(discDir)), -1.0, 1.0));
        c += disc * (smoothstep(discSize * 6.0, 0.0, a) * 0.32 + smoothstep(discSize * 2.2, 0.0, a) * 0.25);
        c = mix(c, disc, smoothstep(discSize, discSize * 0.86, a));
        c = mix(c, c * 0.55 + tint * 0.55, tintAmt * smoothstep(-0.1, 0.6, h));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }` });
  let sm = plain; if (WASH.on) { washTex(); sm = plain.clone(); sm.uniforms = u; sm.fragmentShader = skyShader(); } // 새 하늘이 안 되면 plain으로 돌아간다
  const m = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), sm); m.userData.plain = plain;
  m.renderOrder = -10; m.frustumCulled = false; m.userData.u = u; return m;
}
export function makeStars(seed = 7) {
  const r = rng(seed), n = 260, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const th = r() * Math.PI * 2, y = .08 + r() * .9, rad = Math.sqrt(1 - y * y); pos.set([Math.cos(th) * rad * 170, y * 170, Math.sin(th) * rad * 170], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const plain = new THREE.PointsMaterial({ color: 0xfff6dc, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 1, depthWrite: false, fog: false, map: glowTex(), blending: THREE.AdditiveBlending });
  let m = plain; if (WASH.on) { const col = new Float32Array(n * 3), K = new THREE.Color(); for (let i = 0; i < n; i++) { K.set([0xfff6dc, 0xffe6a4, 0xffd6c8, 0xfff0c0][i % 4]); col.set([K.r, K.g, K.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); m = dabify(g, 4.2, { att: 0, seed: seed + 2, spread: [.4, 2.3], key: 'sky' }); }
  const p = new THREE.Points(g, m); p.userData.plain = plain;
  p.renderOrder = -9; p.frustumCulled = false; return p;
}
// 겹겹이 물러나는 산 능선(수묵 느낌). 멀수록 옅다.
export function makeRidges(colors, seed = 3, { base = -1, spread = 1 } = {}) {
  const g = new THREE.Group(), r = rng(seed);
  colors.forEach((c, li) => {
    const far = colors.length - 1 - li, z = -62 - far * 26, w = 300 + far * 80, n = 46, pts = [], hmax = (9 + far * 9) * spread;
    let ph = r() * 10;
    for (let i = 0; i <= n; i++) { const x = -w / 2 + w * i / n; const y = (Math.sin(i * .37 + ph) * .5 + Math.sin(i * .93 + ph * 2) * .28 + Math.sin(i * .17 + ph * .5) * .6 + 1.15) * hmax * .5 + r() * hmax * .08; pts.push([x, Math.max(1, y)]); }
    const pos = [], col = [];
    if (WASH.on) for (let i = 0; i < n; i++) { // 마루에 물감이 고여 짙고, 아래로 물에 풀리듯 옅어진다
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], m0 = y0 * .5, m1 = y1 * .5, T = [.88, .84, .86, 1], M = [1, 1, 1, .62], B = [1, 1, 1, .08];
      pos.push(x0, m0 + base, z, x1, m1 + base, z, x1, y1 + base, z, x0, m0 + base, z, x1, y1 + base, z, x0, y0 + base, z, x0, base, z, x1, base, z, x1, m1 + base, z, x0, base, z, x1, m1 + base, z, x0, m0 + base, z); col.push(...M, ...M, ...T, ...M, ...T, ...T, ...B, ...B, ...M, ...B, ...M, ...M); }
    else for (let i = 0; i < n; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; pos.push(x0, base, z, x1, base, z, x1, y1 + base, z, x0, base, z, x1, y1 + base, z, x0, y0 + base, z); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (col.length) geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, fog: false, vertexColors: col.length > 0, transparent: col.length > 0 })); m.userData.live = true; m.renderOrder = -8 + li; m.material.depthWrite = false; g.add(m);
  });
  return g;
}

// ---------- 날씨·떠다니는 것 ----------
export function makeMotes(n, { area = [8, 3, 8], color = 0xffe2a8, size = .09, center = [0, 1.2, 0], seed = 5, opacity = .9 } = {}) {
  const r = rng(seed), pos = new Float32Array(n * 3), ph = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos.set([center[0] + (r() - .5) * area[0], center[1] + (r() - .5) * area[1], center[2] + (r() - .5) * area[2]], i * 3); ph.set([r() * 6.28, .3 + r() * .7, r() * 6.28], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size, map: glowTex(), transparent: true, opacity, depthWrite: false, blending: glowBlend(), fog: false }));
  const base = pos.slice(); p.frustumCulled = false;
  p.userData.tick = (t) => { const a = g.attributes.position; for (let i = 0; i < n; i++) { const s = ph[i * 3 + 1]; a.setXYZ(i, base[i * 3] + Math.sin(t * .35 * s + ph[i * 3]) * .5, base[i * 3 + 1] + Math.sin(t * .5 * s + ph[i * 3 + 2]) * .3, base[i * 3 + 2] + Math.cos(t * .3 * s + ph[i * 3]) * .5); } a.needsUpdate = true; p.material.opacity = opacity * (.75 + .25 * Math.sin(t * 1.3)); };
  return p;
}
export function makeFall(kind, n = 500, seed = 9) {
  const r = rng(seed), W = 26, H = 13, pos = new Float32Array(n * (kind === 'rain' ? 6 : 3)), sp = new Float32Array(n);
  const base = []; for (let i = 0; i < n; i++) { base.push([(r() - .5) * W, r() * H, (r() - .5) * W - 2, r() * 6.28]); sp[i] = kind === 'rain' ? 11 + r() * 5 : .7 + r() * .6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const o = kind === 'rain' ? new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xbfd0e6, transparent: true, opacity: .42, fog: false }))
    : new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: .09, map: glowTex(), transparent: true, opacity: .9, depthWrite: false, fog: false }));
  o.frustumCulled = false;
  o.userData.tick = (t) => { const a = g.attributes.position; for (let i = 0; i < n; i++) { const b = base[i]; const y = H - ((t * sp[i] + b[1]) % H); if (kind === 'rain') { a.setXYZ(i * 2, b[0], y, b[2]); a.setXYZ(i * 2 + 1, b[0] + .05, y - .34, b[2]); } else a.setXYZ(i, b[0] + Math.sin(t * .6 + b[3]) * .4, y, b[2] + Math.cos(t * .5 + b[3]) * .3); } a.needsUpdate = true; };
  return o;
}
export function makeMist(n = 7, color = 0xcfd8e8, { y = .7, area = [20, 12], opacity = .2, seed = 4, zc = -3 } = {}) {
  const g = new THREE.Group(), r = rng(seed);
  for (let i = 0; i < n; i++) { const s = glow(color, 7 + r() * 7, opacity * (.6 + r() * .6)); s.material.blending = THREE.NormalBlending; s.material.fog = false; s.position.set((r() - .5) * area[0], y + r() * 1.2, zc + (r() - .5) * area[1]); s.userData.ph = r() * 6.28; s.userData.x0 = s.position.x; g.add(s); }
  g.userData.tick = (t) => { for (const s of g.children) s.position.x = s.userData.x0 + Math.sin(t * .07 + s.userData.ph) * 2.2; };
  return g;
}

// ---------- 시간 흐름(짧은 움직임) ----------
export class Tweens {
  constructor() { this.list = []; this.speed = 1; this.gen = 0; }
  run(dur, fn, e = ease.io) {
    return new Promise(res => { if (dur <= 0 || this.speed > 50) { fn(1); res(); return; } this.list.push({ t: 0, dur, fn, e, res, gen: this.gen }); });
  }
  wait(dur) { return this.run(dur, () => {}); }
  flush() { const l = this.list; this.list = []; for (const w of l) { try { w.fn(1); } catch (_) {} w.res(); } }
  tick(dt) {
    const l = this.list;
    for (let i = l.length - 1; i >= 0; i--) { const w = l[i]; w.t += dt * this.speed; const k = clamp(w.t / w.dur); w.fn(w.e(k)); if (k >= 1) { const j = this.list.indexOf(w); if (j >= 0) this.list.splice(j, 1); w.res(); } }
  }
}
export function dispose(root) {
  root.traverse(o => { if (o.geometry) o.geometry.dispose(); });
}
