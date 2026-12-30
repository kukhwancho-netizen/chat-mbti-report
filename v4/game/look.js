// 새 겉모습(본보기): 만화풍 음영, 굵은 어두운 테두리, 색 묶음, 먼지와 별 튀는 효과.
// 「귀엽고 통통한 조선」 — 모양은 둥글고 뭉툭하게, 색은 넓은 면으로, 그늘은 세 단계로 또렷하게.
import { THREE, glowTex, canvasTex } from './kit.js';
import { WASH, washMat } from './wash.js';

// ---------- 색 묶음 ----------
export const INK = 0x3a2a26; // 테두리와 눈·입에 쓰는 따뜻한 먹색
export const PAL = {
  earth: 0xd9a86c, earthD: 0xc08f58, earthL: 0xe9c088, straw: 0xe8c36a, strawD: 0xc79a45, strawL: 0xf6dc94,
  wood: 0xa9713f, woodD: 0x7a4f2c, woodL: 0xd29a5c, hanji: 0xfff4dc, white: 0xfffaf0, cotton: 0xf4ead6,
  jar: 0x6b4433, jarL: 0x8a5a40, stone: 0xb7b0a4, stoneD: 0x8f887e,
  red: 0xe0503c, blue: 0x3d6fb4, yellow: 0xf2c230, green: 0x4f9d6b, pink: 0xf39aa0, navy: 0x2f4a7a, // 단청·색동·청사초롱에 쓰는 오방색 계열
  dan: [0x2f8f7a, 0xe0503c, 0xf2c230, 0x3d6fb4, 0xfffaf0], // 단청 띠
  saek: [0xe0503c, 0xf2c230, 0x4f9d6b, 0x3d6fb4, 0xf39aa0, 0xfffaf0], // 색동
};
// 천간 다섯 빛: 진한 원색이 아니라 그 빛이 도는 부드러운 털색. [털, 밝은 데, 짙은 데, 이름]
export const STEM_COLORS = {
  blue: { fur: 0x86c6ee, light: 0xfff4e2, dark: 0x4a86c0, name: '푸른', stems: '갑·을' },
  red: { fur: 0xffa694, light: 0xfff4e2, dark: 0xe66a5c, name: '붉은', stems: '병·정' },
  yellow: { fur: 0xffd450, light: 0xfff6d4, dark: 0xea962a, name: '누런', stems: '무·기' },
  white: { fur: 0xffeed2, light: 0xfffaf0, dark: 0xd09a70, name: '하얀', stems: '경·신' },
  black: { fur: 0x80708a, light: 0xf6e2da, dark: 0x54425e, name: '검은', stems: '임·계' },
};

// ---------- 만화풍 음영 ----------
let RAMP = null;
function ramp() { if (RAMP) return RAMP; const d = new Uint8Array([150, 150, 150, 255, 212, 212, 212, 255, 255, 255, 255, 255]); RAMP = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter; RAMP.needsUpdate = true; return RAMP; }
const TOON = new Map();
// 꼭짓점 색을 쓰는 만화풍 재질(한 덩어리에 여러 색). lift는 밤에도 환하게 보이도록 스스로 내는 빛.
export function toonMat({ lift = .22, side = THREE.FrontSide, transparent = false, opacity = 1 } = {}) {
  const k = lift + '|' + side + '|' + opacity; let m = TOON.get(k);
  if (!m) { m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp(), side, transparent, opacity }); m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = 0;
    // 꼭짓점 색에 비례해 밝혀 준다(재질 하나로 여러 색을 밝힘)
    washMat(m, 'toon' + lift, { lift, kind: transparent && opacity < 1 ? 'cloud' : 'env' }, (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * ${lift.toFixed(3)};`); });
    TOON.set(k, m); }
  return m;
}
// 봉제 인형 같은 보송한 재질(동물): 계단 없는 부드러운 그늘, 가장자리가 밝아지는 빛, 고운 결. 그늘에도 제 색이 돈다.
// 매끈하고 말랑한 겉(어린이 3D 만화의 장난감 같은 결): 결 무늬 없이 부드러운 그늘, 옅은 가장자리 빛, 작은 빛 반사 하나.
const SOFTM = new Map();
export function softMat({ lift = .2 } = {}) {
  let m = SOFTM.get(lift);
  if (!m) { m = new THREE.MeshLambertMaterial({ vertexColors: true });
    washMat(m, 'soft' + lift, { lift, kind: 'soft' }, (sh) => { sh.fragmentShader = sh.fragmentShader // 따뜻한 그림에서는 폭신한 털(wash.js), 아래는 그것이 안 될 때의 예전 모습
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * ${lift.toFixed(3)};`)
      .replace('#include <opaque_fragment>', `float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.6);\n outgoingLight += (diffuseColor.rgb * .4 + .6) * rim * .2;\n float hl = pow(max(dot(normal, normalize(vec3(-.4, .72, .56))), 0.0), 20.0);\n outgoingLight += vec3(hl * .15);\n#include <opaque_fragment>`); }); SOFTM.set(lift, m); }
  return m;
}
const PLUSH = new Map();
export function plushMat({ lift = .34 } = {}) {
  let m = PLUSH.get(lift);
  if (!m) { m = new THREE.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPl;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vPl = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPl;\nfloat plh(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(.86, .92, 1.0) * ${lift.toFixed(3)};`)
        .replace('#include <opaque_fragment>', `float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.2);\n outgoingLight += (diffuseColor.rgb * .5 + .5) * rim * .42;\n outgoingLight *= .965 + plh(floor(vPl * 110.0)) * .07;\n#include <opaque_fragment>`); };
    m.customProgramCacheKey = () => 'plush' + lift; PLUSH.set(lift, m); }
  return m;
}
// 테두리: 같은 도형을 법선 쪽으로 조금 부풀려 뒷면만 먹색으로 그린다(뒤집은 껍질).
const LINES = new Map();
export function lineMat(w = .02, color = INK) {
  const k = w + '|' + color; let m = LINES.get(k);
  if (!m) { m = new THREE.MeshBasicMaterial({ color: WASH.on && color === INK ? 0x7a4b36 : color, side: THREE.BackSide, fog: true }); m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', WASH.on
      ? `vec3 transformed = position + normalize(normal) * ${(w * .6).toFixed(4)} * ( 0.55 + 0.45 * sin( position.x * 9.0 + position.y * 13.0 + position.z * 7.0 ) );` // 고동색 색연필: 눌린 힘이 고르지 않다
      : `vec3 transformed = position + normalize(normal) * ${w.toFixed(4)};`); }; m.customProgramCacheKey = () => 'line' + w + (WASH.on ? '|w' : ''); LINES.set(k, m); }
  return m;
}

// ---------- 덩어리 짓기: 여러 도형을 색과 함께 한 덩어리로 합친다 ----------
const GEO = new Map(), M4 = new THREE.Matrix4(), N3 = new THREE.Matrix3(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), SC = new THREE.Vector3(), CC = new THREE.Color();
const geo = (k, make) => { let g = GEO.get(k); if (!g) { g = make(); if (g.index) g = g.toNonIndexed(); g.userData.edge = { x: 'box', y: 'cyl', d: 'disc' }[k[0]] || ''; GEO.set(k, g); } return g; };
export const G = {
  ball: (d = 14) => geo('b' + d, () => new THREE.SphereGeometry(1, d, Math.max(6, Math.round(d * .7)))),
  half: (d = 14) => geo('h' + d, () => new THREE.SphereGeometry(1, d, Math.max(4, Math.round(d * .4)), 0, Math.PI * 2, 0, Math.PI / 2)),
  cap: (r = .5, len = 1, d = 10) => geo(`c${r}|${len}|${d}`, () => new THREE.CapsuleGeometry(r, len, 3, d)),
  cyl: (rt = 1, rb = 1, d = 12, open = false) => geo(`y${rt}|${rb}|${d}|${open}`, () => new THREE.CylinderGeometry(rt, rb, 1, d, 1, open)),
  cone: (d = 10) => geo('k' + d, () => new THREE.ConeGeometry(1, 1, d)),
  box: () => geo('x', () => new THREE.BoxGeometry(1, 1, 1)),
  torus: (t = .2, d = 14, arc = Math.PI * 2) => geo(`t${t}|${d}|${arc}`, () => new THREE.TorusGeometry(1, t, 6, d, arc)),
  disc: (d = 20) => geo('d' + d, () => { const g = new THREE.CircleGeometry(1, d); g.rotateX(-Math.PI / 2); return g; }),
  lathe: (pts, d = 14) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), d).toNonIndexed(),
  // 모서리를 둥글린 상자(납작한 판·좌판·북틀에 쓴다)
  rbox: (w, h, dp, r = .08) => geo(`r${w}|${h}|${dp}|${r}`, () => { const s = new THREE.Shape(), x = w / 2, y = h / 2; r = Math.min(r, x, y); s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); const g = new THREE.ExtrudeGeometry(s, { depth: dp, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -dp / 2); return g; }),
};
export class Part {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.edge = []; } // edge: 모서리까지의 거리(wash.js의 연필 선과 헤진 가장자리가 쓴다)
  // 도형, 색, 자리(x,y,z), 크기(sx,sy,sz), 돌림(rx,ry,rz)
  add(g, color, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
    M4.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), SC.set(sx, sy, sz)); N3.getNormalMatrix(M4); CC.set(color);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, K = g.userData.edge, D = this.edge, ax = Math.abs(sx), ay = Math.abs(sy), az = Math.abs(sz);
    for (let i = 0; i < P.count; i++) {
      if (K === 'box') { const a = Math.abs(N.getX(i)) > .5, b = Math.abs(N.getY(i)) > .5, w = a ? az : ax, h = b ? az : ay, u = U.getX(i), v = U.getY(i); D.push(8 - u * w, 8 - (1 - u) * w, 8 - v * h, 8 - (1 - v) * h); }
      else if (K === 'cyl') { if (Math.abs(N.getY(i)) > .98) D.push(-20, -20, -20, 8 - (P.getX(i) ** 2 + P.getZ(i) ** 2 > .01 ? 0 : 1) * Math.min(ax, az)); else { const v = P.getY(i) + .5; D.push(-20, -20, 8 - v * ay, 8 - (1 - v) * ay); } }
      else if (K === 'disc' && Math.min(ax, az) > .3) D.push(-20, -20, -20, 100 + (P.getX(i) ** 2 + P.getZ(i) ** 2 > .01 ? 0 : 1)); // 땅의 얼룩: 물감이 마른 자리처럼 가장자리가 헤진다
      else D.push(-20, -20, -20, -20); V.fromBufferAttribute(P, i).applyMatrix4(M4); this.pos.push(V.x, V.y, V.z); V.fromBufferAttribute(N, i).applyMatrix3(N3).normalize(); this.nor.push(V.x, V.y, V.z); this.col.push(CC.r, CC.g, CC.b); }
    return this;
  }
  // 두 점을 잇는 통통한 막대
  rod(color, ax, ay, az, bx, by, bz, r = .05, d = 8) { const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz), dir = b.clone().sub(a), len = dir.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()), e = new THREE.Euler().setFromQuaternion(q), m = a.add(b).multiplyScalar(.5); return this.add(G.cap(.5, 1, d), color, m.x, m.y, m.z, r * 2, (len + r * 2) / 2, r * 2, e.x, e.y, e.z); }
  get tris() { return this.pos.length / 9; }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); if (WASH.on && this.edge.length / 4 === this.pos.length / 3) g.setAttribute('aEdge', new THREE.Float32BufferAttribute(this.edge, 4)); return g; }
  // line: 테두리 굵기(0이면 없음), plush: 봉제 인형 재질, lineColor: 테두리 색
  mesh({ line = 0, lift = .22, shadow = true, side = THREE.FrontSide, receive = true, plush = false, soft = false, lineColor = INK } = {}) {
    const g = this.geometry(), m = new THREE.Mesh(g, soft ? softMat({ lift }) : plush ? plushMat({ lift }) : toonMat({ lift, side })); m.castShadow = shadow; m.receiveShadow = receive; m.userData.live = true;
    if (line > 0) { const o = new THREE.Mesh(g, lineMat(line, lineColor)); o.userData.outline = true; o.userData.live = true; o.castShadow = false; m.add(o); }
    return m;
  }
}

// ---------- 튀는 효과 ----------
function shapeTex(kind) {
  return canvasTex('fx_' + kind, 64, 64, (g) => {
    g.translate(32, 32); g.fillStyle = '#fff'; g.strokeStyle = 'rgba(58,42,38,.9)'; g.lineWidth = 5; g.lineJoin = 'round';
    if (kind === 'star') { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 11 : 25, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.stroke(); g.fill(); }
    else if (kind === 'note') { g.beginPath(); g.ellipse(-6, 14, 11, 8, -.4, 0, 7); g.stroke(); g.fill(); g.beginPath(); g.rect(2, -22, 6, 36); g.stroke(); g.fill(); g.beginPath(); g.moveTo(8, -22); g.quadraticCurveTo(26, -16, 20, 0); g.quadraticCurveTo(20, -10, 8, -10); g.closePath(); g.stroke(); g.fill(); }
    else { g.beginPath(); g.arc(0, 0, 24, 0, 7); g.fill(); }
  });
}
// 조각이 흩어졌다 사라진다. kind: star(별) · note(음표) · dust(먼지 뭉치) · streak(바람 자국)
export function burst(stage, pos, kind = 'star', { n = 6, colors = [0xffd84a, 0xfff2b0, 0xff8a6a], size = .34, up = 1.2, spread = .9, life = .8 } = {}) {
  if (stage.reduced) return;
  const items = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.SpriteMaterial({ map: kind === 'dust' ? glowTex() : shapeTex(kind), color: kind === 'dust' ? 0xf3e2c4 : colors[i % colors.length], transparent: true, depthWrite: false, fog: false, depthTest: kind === 'dust' });
    if (kind === 'dust') m.blending = THREE.NormalBlending;
    const s = new THREE.Sprite(m), a = (i / n) * Math.PI * 2 + Math.random(), sp = spread * (.6 + Math.random() * .6);
    s.userData.tick = () => {}; s.position.copy(pos); s.renderOrder = 6; stage.world.add(s); items.push({ s, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * .6, vy: up * (.6 + Math.random() * .7), r: (Math.random() - .5) * 3, sz: size * (.7 + Math.random() * .6) });
  }
  let t = 0; const tick = () => { const dt = 1 / 60; t += dt; const k = t / life;
    for (const it of items) { it.s.position.x += it.vx * dt; it.s.position.z += it.vz * dt; it.s.position.y += it.vy * dt; if (kind !== 'dust') it.vy -= 2.6 * dt; it.s.material.rotation += it.r * dt; const sc = it.sz * (kind === 'dust' ? .6 + k * 1.3 : Math.min(1, k * 6) * (1 - Math.max(0, k - .6) * 1.2)); it.s.scale.setScalar(Math.max(.001, sc)); it.s.material.opacity = kind === 'dust' ? .55 * (1 - k) : 1 - Math.max(0, k - .7) / .3; }
    if (k >= 1) { for (const it of items) { stage.world.remove(it.s); it.s.material.dispose(); } const i = stage.tickers.indexOf(tick); if (i >= 0) stage.tickers.splice(i, 1); } };
  stage.tickers.push(tick);
}
// 살짝 눌렸다 튀어 오르기(물건·단추). obj.scale을 잠깐 흔든다.
export function boing(stage, obj, amt = .22, dur = .5) {
  const s0 = obj.userData.s0 || (obj.userData.s0 = obj.scale.clone()); if (stage.reduced) return Promise.resolve();
  return stage.tweens.run(dur, k => { const w = Math.sin(k * Math.PI * 3) * (1 - k) * amt; obj.scale.set(s0.x * (1 + w), s0.y * (1 - w * 1.1), s0.z * (1 + w)); }, x => x).then(() => obj.scale.copy(s0));
}
// 위에서 비스듬히 내려다보는 카메라(작은 모형처럼 한눈에)
export function lookRig(portrait, kind = 'stage') {
  const R = { stage: portrait ? { pos: [2.7, 4.6, 8.6], look: [.1, .75, -1.5], fov: 44 } : { pos: [3.4, 5.2, 9.4], look: [0, .6, -1.2], fov: 30 },
    pick: portrait ? { pos: [0, 2.5, 6.9], look: [0, .3, 0], fov: 40 } : { pos: [0, 2.2, 6.4], look: [0, .5, 0], fov: 26 },
    well: portrait ? { pos: [0, 4.9, 6.4], look: [0, .75, -.2], fov: 44 } : { pos: [0, 5.8, 5.6], look: [0, .2, .3], fov: 30 },
    card: portrait ? { pos: [0, 1.5, 4.9], look: [0, -.2, 0], fov: 36 } : { pos: [0, 1.4, 4.8], look: [0, .5, 0], fov: 26 } }[kind];
  return { pos: new THREE.Vector3(...R.pos), look: new THREE.Vector3(...R.look), fov: R.fov };
}
