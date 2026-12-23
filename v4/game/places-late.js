// 뒤쪽 네 고장의 풍경: 끝없는 돌계단 · 사공 없는 나루 · 물이 든 마을 · 별 뜨는 고개.
// 무대 규칙: 나그네·인물·소품은 모두 높이 0에 선다. 그래서 고장마다 「디딜 바닥」(높이 0)을 먼저 깔고,
// 물·구름·낭떠러지는 그 바깥에 둔다. 자리(S)는 화면 비율에 따라 달라지므로 모든 치수를 S에서 얻는다.
import { THREE, mat, box, cyl, cone, ball, lathe, at, sc, grp, jitter, rng, canvasTex, glowTex } from './kit.js';
import { oldPine, pine, rocks, grass } from './places.js';

// ---------- 공통 도구 ----------
const CLEAR = { clear: 1, wind: 1, cloudy: .55, snow: .5, mist: .35, rain: .25 };
const weatherOf = (c) => (c.spec && c.spec.weather) || (c.state && c.state.weather) || 'clear';
const timeOf = (c) => (c.spec && c.spec.time) || (c.state && c.state.time) || 'night';
const clearness = (c) => CLEAR[weatherOf(c)] ?? 1;
const kindsAt = (c, slot) => ((c.spec && c.spec.props) || []).filter(p => p.slot === slot).map(p => p.kind);
const K = new THREE.Color();
let VCL = null;
const vcMat = () => VCL || (VCL = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));

// 높이 함수로 빚는 바닥. h가 null을 주면 그 자리는 비운다. 칸마다 색을 조금씩 달리해 손으로 칠한 듯하게.
function terrain({ x0, x1, z0, z1, step = 1, h, col, seed = 1, jit = .28 }) {
  const r = rng(seed), nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step), P = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const edge = i === 0 || j === 0 || i === nx || j === nz, x = x0 + i * step + (edge ? 0 : (r() - .5) * 2 * jit * step), z = z0 + j * step + (edge ? 0 : (r() - .5) * 2 * jit * step);
    P.push([x, h(x, z), z]);
  }
  const pos = [], cl = [], idx = (i, j) => P[j * (nx + 1) + i];
  const tri = (a, b, c) => { if (a[1] == null || b[1] == null || c[1] == null) return; const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, cz = (a[2] + b[2] + c[2]) / 3; K.set(col(cx, cz, cy, r)); for (const v of [a, b, c]) { pos.push(v[0], v[1], v[2]); cl.push(K.r, K.g, K.b); } };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = idx(i, j), b = idx(i + 1, j), c2 = idx(i, j + 1), d = idx(i + 1, j + 1); if ((i + j) % 2) { tri(a, c2, b); tri(b, c2, d); } else { tri(a, c2, d); tri(a, d, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, vcMat()); m.receiveShadow = true; m.castShadow = false; return m;
}
// 장면마다 재질을 새로 만들지 않고 모아 두었다가 다시 쓴다(무대는 도형만 치우므로). 한 번에 한 장면만 살아 있다.
const POOL = new Map();
function pooled(c, sig, make) { const n = c.pn[sig] = (c.pn[sig] || 0) + 1, k = sig + '#' + n; let m = POOL.get(k); if (!m) POOL.set(k, m = make()); return m; }
const ptsMat = (c, size, opacity) => { const m = pooled(c, 'pts', () => new THREE.PointsMaterial({ map: glowTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, sizeAttenuation: true })); m.size = size * c.pk; m.opacity = opacity; return m; };
// 빛 조각 하나. 스스로 움직임(tick)을 갖는다(무대가 덧붙이는 깜박임을 받지 않도록).
function spr(c, color, opacity, normal = false) { const m = pooled(c, 'spr' + (normal ? 'n' : 'a'), () => new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, fog: false, blending: normal ? THREE.NormalBlending : THREE.AdditiveBlending })); m.color.set(color); m.opacity = opacity; m.rotation = 0; const s = new THREE.Sprite(m); s.userData.live = true; s.userData.tick = () => {}; return s; }
// 먼 물은 안개 색으로 하얗게 뜨지 않게 안개를 타지 않는다(눈·안개 날에 수평선이 띠처럼 보이던 것을 고침)
const waterMat = (c, color, glowC) => pooled(c, 'water' + color, () => new THREE.MeshLambertMaterial({ color, emissive: glowC, emissiveIntensity: .55, fog: false }));
const mix = (a, b, t) => K.set(a).lerp(new THREE.Color(b), t).getHex();
// 여러 조각을 빛을 받지 않는 한 덩어리로 합친다(등불 몸통·불 켜진 창). 그리기 횟수 1.
function fuse(c, meshes, { fog = false } = {}) {
  const pos = [], cl = [], v = new THREE.Vector3();
  for (const o of meshes) { o.updateMatrixWorld(true); const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, Pp = g.attributes.position, c = o.material.color; for (let i = 0; i < Pp.count; i++) { v.fromBufferAttribute(Pp, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); cl.push(c.r, c.g, c.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
  const m = new THREE.Mesh(g, pooled(c, 'fuse' + fog, () => new THREE.MeshBasicMaterial({ vertexColors: true, fog, side: THREE.DoubleSide }))); m.userData.live = true; m.userData.noBlock = true; return m;
}
// 빛무리 여러 개를 점 한 묶음으로 그린다. size는 장면 단위의 지름(화면 비율에 맞춰 보정).
function halos(list, c, { size = 1.3, opacity = .55, flicker = .12, speed = 2.1 } = {}) {
  const pos = [], cl = []; for (const [x, y, z, color] of list) { pos.push(x, y, z); K.set(color); cl.push(K.r, K.g, K.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
  const p = new THREE.Points(g, ptsMat(c, size, opacity));
  p.frustumCulled = false; p.userData.tick = (t) => { p.material.opacity = opacity * (1 - flicker + flicker * Math.sin(t * speed) * Math.sin(t * speed * .37 + 1)); }; return p;
}
// 등불 모음: 몸통은 fuse로, 빛무리는 halos로 한꺼번에 그린다.
function lampSet() {
  const bodies = [], hl = [], lines = [];
  const L = {
    paper(x, y, z, color = 0xffb860, s = 1) { bodies.push(at(cyl(.11 * s, .09 * s, .26 * s, color, 6), x, y, z), at(cyl(.12 * s, .12 * s, .03 * s, 0x2a2018, 6), x, y + .145 * s, z), at(cyl(.1 * s, .1 * s, .03 * s, 0x2a2018, 6), x, y - .145 * s, z)); hl.push([x, y, z, color]); return L; },
    spot(x, y, z, color) { hl.push([x, y, z, color]); return L; },
    lit(mesh) { bodies.push(mesh); return L; },
    // 두 점 사이에 늘어진 등불 줄
    string(a, b, n = 5, sag = .5, colors = [0xffb860, 0xf08a5a, 0xffd890], s = .85) {
      const P = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t];
      for (let i = 0; i < 10; i++) lines.push(...P(i / 10), ...P((i + 1) / 10));
      for (let i = 1; i < n; i++) { const p = P(i / n); L.paper(p[0], p[1] - .17 * s, p[2], colors[i % colors.length], s); }
      return L;
    },
    build(c, o = {}) {
      if (bodies.length) c.live(fuse(c, bodies));
      if (hl.length) c.live(halos(hl, c, o));
      if (lines.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); const ln = new THREE.LineSegments(g, pooled(c, 'cord', () => new THREE.LineBasicMaterial({ color: 0x2a221a }))); ln.frustumCulled = false; c.live(ln); }
    },
  };
  return L;
}
// 멀리 깔리는 빛(하늘 기운). 안개를 타지 않는 그림 한 장.
function backdrop(c, key, w, h, draw, { tw = 256, th = 256, opacity = 1, additive = true, order = -7 } = {}) {
  const mt = pooled(c, 'bd' + key, () => new THREE.MeshBasicMaterial({ map: canvasTex(key, tw, th, draw), transparent: true, depthWrite: false, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending })); mt.opacity = opacity;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt);
  m.renderOrder = order; m.frustumCulled = false; m.userData.live = true; m.userData.noBlock = true; return m;
}
const rgba = (hex, a) => { K.set(hex); return `rgba(${Math.round(K.r * 255)},${Math.round(K.g * 255)},${Math.round(K.b * 255)},${a})`; };
// 구름 덩이: 천천히 흘러가는 부드러운 빛 조각
function cloud(c, color, size, opacity, x, y, z, drift = 1.5, ph = 0, sy = .42) {
  const s = spr(c, color, opacity, true); s.scale.set(size, size * sy, 1); s.position.set(x, y, z);
  s.userData.tick = (t) => { s.position.x = x + Math.sin(t * .05 + ph) * drift; s.position.y = y + Math.sin(t * .11 + ph * 2) * .15; }; return s;
}
function prep(c) { const { S } = c; c.pn = {}; c.tall = S.home.z < 2; c.pk = c.tall ? 1.8 : 2.9; c.N = S.left_near; c.F = S.left_far; c.CF = S.center_far; c.nx = Math.abs(S.left_near.x); c.fx = Math.abs(S.left_far.x); c.clear = clearness(c); }

// ---------- 끝없는 돌계단: 산만 한 거북의 등 ----------
const SHELL = [0x3f8a7c, 0x357a70, 0x479484, 0x3a8276], MOSS = [0x6fae5a, 0x8fc06a, 0x5a9a58], SKIN = 0x66aa90, SKIN_D = 0x478470;
function stoneLamp(L, x, z, s = 1, color = 0xffe2a0, ry = 0) {
  const g = grp(at(jitter(cyl(.16 * s, .22 * s, .5 * s, 0x8f9a94, 6), .02, x), 0, .25 * s, 0), at(cyl(.24 * s, .2 * s, .1 * s, 0x7d8a86, 6), 0, .55 * s, 0), at(box(.3 * s, .3 * s, .3 * s, 0x6a7a76), 0, .75 * s, 0), at(cone(.36 * s, .26 * s, 0x7d8a86, 6), 0, 1.03 * s, 0), at(sc(ball(.1 * s, MOSS[0], 0), 1.6, .7, 1.4), .08 * s, 1.1 * s, .05));
  at(g, x, 0, z, 0, ry, 0); if (L) { L.lit(at(box(.2 * s, .2 * s, .32 * s, color), x, .75 * s, z, 0, ry, 0)); L.lit(at(box(.32 * s, .2 * s, .2 * s, color), x, .75 * s, z, 0, ry, 0)); L.spot(x, .75 * s, z, color); } return g;
}
function stoneStairs(c) {
  prep(c); const { S, CF } = c, R = 1.7, zA = CF.z - 7.6, zN = 11.5, XF = 7.4, r = rng(11), L = lampSet(), cl = c.clear;
  // 등딱지 판: 디디는 곳은 평평하고, 바깥으로 갈수록 둥글게 내려간다
  const out = (x, z) => Math.hypot(Math.max(0, Math.abs(x) - XF), Math.max(0, zA - z));
  const hy = (d) => -.05 * d * d - .03 * d;
  const xd = -3, Rx = 11.5, Rz = 15, Hd = 7, y0 = -1, z1 = zA - .15, zd = z1 - .9 * Rz;
  const dome = (x, z) => { const u = ((x - xd) / Rx) ** 2 + ((z - zd) / Rz) ** 2; return u >= 1 ? -99 : y0 + Hd * (1 - u); };
  for (let j = Math.floor((zA - 9) / (1.5 * R)); j * 1.5 * R < zN + 1; j++) for (let i = -6; i <= 6; i++) {
    const x = Math.sqrt(3) * R * (i + (Math.abs(j) % 2) / 2), z = 1.5 * R * j, d = out(x, z); if (d > 8.5) continue; const y = hy(d); if (dome(x, z) > y + .25) continue;
    const p = at(cyl(R * .94, R * 1.0, .16, SHELL[Math.floor(r() * 4)], 6), x, y - .08, z, z < zA ? .1 * d : 0, 0, Math.abs(x) > XF ? -Math.sign(x) * .1 * d : 0); p.castShadow = false; c.add(p);
    if (r() < .5) { const a = r() * 6.28, k = .2 + r() * .22; const m = at(sc(ball(k, MOSS[Math.floor(r() * 3)], 0), 1.6, .4, 1.2), x + Math.cos(a) * R * .8, y - .02, z + Math.sin(a) * R * .8, 0, r() * 3, 0); m.castShadow = false; c.add(m); }
  }
  c.live(terrain({ x0: -17, x1: 17, z0: zA - 9, z1: zN + 1, step: 2.4, seed: 3, h: (x, z) => hy(out(x, z)) - .1, col: (x, z, y, rr) => mix(0x1d3f3c, 0x16302f, rr()) }));
  // 구름 바다: 등딱지 아래로 깔린다
  const seaC = mix(0x3a4a60, 0x3f8684, cl), sea = new THREE.Mesh(new THREE.PlaneGeometry(260, 200), pooled(c, 'sea' + seaC, () => new THREE.MeshBasicMaterial({ color: seaC, fog: false }))); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -6.5, -60); sea.userData.noBlock = true; c.live(sea);
  // 등 한가운데 솟은 둥근 등딱지와, 그 위로 구름 속까지 이어지는 돌계단. 숨 쉴 때 함께 오르내린다.
  const hump = new THREE.Group(), prof = []; for (let k = 0; k <= 8; k++) prof.push([1 - k / 8 + .0001, Hd * (1 - (1 - k / 8) ** 2)]);
  hump.add(at(sc(lathe(prof, 0x2f6e66, 16), Rx, 1, Rz), xd, y0, zd));
  const rr = rng(5);
  for (let j = -5; j <= 5; j++) for (let i = -4; i <= 4; i++) { // 등딱지 무늬
    const x = xd + 3.9 * (i + (Math.abs(j) % 2) / 2), z = zd + 3.4 * j, y = dome(x, z); if (y < y0 + .9 || (Math.abs(x) < 2.1 && z > zd)) continue;
    const n = new THREE.Vector3(2 * Hd * (x - xd) / (Rx * Rx), 1, 2 * Hd * (z - zd) / (Rz * Rz)).normalize(), p = cyl(1.75, 1.95, .22, SHELL[Math.floor(rr() * 4)], 6); p.position.set(x, y - .02, z); p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); hump.add(p);
    if (rr() < .45) { const m = sc(ball(.7, MOSS[Math.floor(rr() * 3)], 0), 1.5, .3, 1.3); m.position.set(x, y + .12, z).addScaledVector(n, .05); hump.add(m); }
  }
  const steps = []; for (let i = 0; i < 21; i++) { const y = .26 * i, q = 1 - (y - y0) / Hd - (xd / Rx) ** 2; if (q < .04) break; steps.push([zd + Rz * Math.sqrt(q), y]); }
  steps.forEach(([z, y], i) => { const nz2 = steps[i + 1] ? steps[i + 1][0] : z - .6, dp = z - nz2 + .3, w = 2.5 - i * .03; hump.add(at(jitter(box(w + Math.sin(i * 3.3) * .16, .3, dp, i % 2 ? 0xa3aaa2 : 0x8f9a94), .02, i), Math.sin(i * 1.7) * .05, y - .13, z - dp / 2 + .1));
    if (i % 4 === 1) for (const sx of [-1, 1]) { hump.add(at(stoneLamp(null, 0, 0, .8), sx * (w / 2 + .32), y, z - .2)); L.lit(at(box(.17, .17, .27, 0xffe2a0), sx * (w / 2 + .32), y + .6, z - .2)); L.spot(sx * (w / 2 + .32), y + .6, z - .2, 0xffe2a0); } });
  for (const [x, z, h, sd] of [[-7, zd + 9, 2.6, 3], [-9.5, zd + 4, 3.2, 5], [3.2, zd + 6, 2.2, 8], [-4.6, zd + 1, 2.8, 12]]) { const y = dome(x, z); if (y > -50) hump.add(at(pine(h, sd), x, y - .1, z)); }
  let HB; hump.userData.tick = (t) => { const s = 1 + Math.sin(t * .85) * .013; HB.scale.y = s; HB.position.y = (s - 1) * y0; }; HB = c.liveGroup(hump);
  // 뒤돌아보는 거북의 머리: 천천히 고개를 돌리고 눈을 껌벅인다
  const hx = c.tall ? 3.5 : 6.2, hz = z1 - 2.6, head = new THREE.Group();
  head.add(jitter(sc(ball(1, SKIN, 2), 1.4, 1.08, 1.7), .04, 3), at(jitter(sc(ball(1, 0x74b096, 1), 1.05, .72, .95), .04, 5), 0, -.2, 1.15), at(sc(ball(1, 0xa8cfa8, 1), .95, .4, .9), 0, -.62, .95), at(box(1.25, .05, .08, 0x1f3a36), 0, -.42, 1.98, 0, 0, 0), at(ball(.06, 0x1f3a36, 0), -.24, -.02, 2.05), at(ball(.06, 0x1f3a36, 0), .24, -.02, 2.05));
  for (const [x, y, z, s] of [[-.5, .95, -.3, .5], [.35, 1.0, -.6, .42], [0, 1.02, .1, .34]]) head.add(at(sc(ball(s, MOSS[(s * 10 | 0) % 3], 0), 1.5, .5, 1.3), x, y, z));
  head.add(at(pine(1.15, 4), -.35, .95, -.55), at(pine(.8, 6), .5, .9, -.2));
  const lids = [], eyes = [];
  for (const sx of [-1, 1]) { const ex = sx * 1.02, ey = .28, ez = .92; eyes.push(at(ball(.33, 0xf6c85a, 1), ex, ey, ez), at(sc(ball(.17, 0x1a1c20, 1), .6, 1.15, 1), ex + sx * .2, ey - .02, ez + .2));
    const lg = new THREE.SphereGeometry(.38, 8, 5); lg.translate(0, -.38, 0); const lid = new THREE.Mesh(lg, mat(SKIN_D)); lid.userData.live = true; at(lid, ex, ey + .39, ez); lids.push(lid); head.add(lid); }
  const eyeM = fuse(c, eyes, { fog: true }); head.add(eyeM);
  for (let i = 0; i < 5; i++) c.add(at(jitter(sc(ball(1, i % 2 ? SKIN : SKIN_D, 1), 1.15 + i * .16, 1 + i * .12, 1.2), .05, i + 20), hx + .5 + i * .95, 2.2 - i * .85 - i * i * .05, hz - 1.3 - i * 1.15)); // 목
  at(head, hx, 2.7, hz, .12, -.42, 0); head.scale.setScalar(1.15);
  let HD; head.userData.tick = (t) => { HD.rotation.y = -.42 + Math.sin(t * .23) * .34; HD.rotation.x = .12 + Math.sin(t * .85) * .025; HD.position.y = 2.7 + Math.sin(t * .85) * .05; const p = t % 5.6, k = p < .34 ? Math.sin(p / .34 * Math.PI) : 0; for (const l of lids) l.scale.y = .3 + k * .78; };
  HD = c.liveGroup(head);
  for (const sx of [-1, 1]) { const pf = spr(c, 0xd8f0e8, 0, true); const v = new THREE.Vector3(); pf.userData.tick = (t) => { const k = ((t * .85 / (Math.PI * 2)) + .25) % 1, on = k < .5 ? k * 2 : 0; v.set(sx * .24, -.02 + on * .5, 2.1 + on * 1.3); HD.localToWorld(v); pf.position.copy(v); pf.scale.setScalar(.3 + on * 1.3); pf.material.opacity = Math.sin(on * Math.PI) * .3; }; c.live(pf); }
  // 길가의 석등, 이끼 낀 돌, 등딱지 가장자리의 소나무
  const e1 = c.tall ? 2.25 : 4.6;
  c.add(stoneLamp(L, -e1, c.N.z - 2.6, 1.15, 0xffe2a0, .3), stoneLamp(L, e1 + .3, c.F.z + 1.2, 1.05, 0xffe2a0, -.4), stoneLamp(L, -1.75, zA + .5, 1.1), stoneLamp(L, 1.75, zA + .5, 1.1));
  c.add(at(rocks(3, .8, 4), -e1 - 1.4, 0, c.N.z + .6), at(rocks(3, .7, 9), e1 + 1.6, 0, c.N.z - .8), at(oldPine(5), -XF + .6, 0, c.F.z - 2.2), at(oldPine(9), XF + 1.2, -.1, c.N.z - 2.4, 0, 2.6, 0), at(grass(10, 3, 0x7fb06a, 4), -e1 - .6, 0, c.N.z - 1), at(grass(10, 3, 0x7fb06a, 7), e1 + .9, 0, c.F.z + 2.4));
  c.light(-e1 + .3, 1.2, c.N.z - 2.3, 0xffdf9a, 6, 8); c.light(0, 1.6, zA + 1.2, 0xbff0dc, 7, 11);
  // 새벽빛: 산 너머로 번지는 청록
  const dawn = backdrop(c, 'late_teal', 420, 110, (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, rgba(0x2f9a8a, 0)); gr.addColorStop(.45, rgba(0x2f9a8a, .28)); gr.addColorStop(.8, rgba(0x7fd8b8, .6)); gr.addColorStop(.9, rgba(0xd8f0c0, .7)); gr.addColorStop(1, rgba(0x7fd8b8, .0)); g.fillStyle = gr; g.fillRect(0, 0, W, H); }, { tw: 8, opacity: .75 * cl });
  at(dawn, 0, 34, -170); c.live(dawn);
  [[-9, 1.2, zd + 13, 13, .3, 0], [8.5, 0, zd + 16, 12, .3, 2], [xd + 3.5, Hd - 1.9, zd + 7.5, 15, .62, 1], [xd - 3, Hd - 1.2, zd + 6.5, 17, .6, 4], [xd + 1, Hd + .6, zd + 5, 20, .7, 3], [xd + 8, Hd - .6, zd + 4, 16, .5, 7], [-14, -1.5, zA + 6, 14, .32, 5], [14, -1.8, zA + 9, 14, .32, 6]].forEach(([x, y, z, s, o, ph]) => c.live(cloud(c, 0xd4f2e6, s, o, x, y, z, 1.4, ph)));
  L.build(c, { size: 1.25, opacity: .6 });
}

// ---------- 사공 없는 나루: 별이 흐르는 강 ----------
function driftStars(n, c, { x0, x1, z0, z1, y, size, seed, opacity = .9, ph = 0 }) {
  const r = rng(seed), W = x1 - x0, bx = [], bz = [], sp = [], pos = new Float32Array(n * 3), cl = [];
  for (let i = 0; i < n; i++) { const k = r(); bx.push(r() * W); bz.push(z0 + (z1 - z0) * k * k); sp.push(.18 + r() * .5); K.set([0xffffff, 0xcfdcff, 0xdfe8ff, 0xfff0c8][Math.floor(r() * 4)]).multiplyScalar(.55 + r() * .45); cl.push(K.r, K.g, K.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
  const p = new THREE.Points(g, ptsMat(c, size, opacity));
  p.frustumCulled = false; const A = g.attributes.position;
  const tick = p.userData.tick = (t) => { for (let i = 0; i < n; i++) A.setXYZ(i, x0 + (bx[i] + t * sp[i]) % W, y, bz[i] + Math.sin(t * .4 + i) * .12); A.needsUpdate = true; p.material.opacity = opacity * (.8 + .2 * Math.sin(t * 1.1 + ph)); };
  tick(0); return p;
}
const DRIFT = [0x8a90ac, 0x767c9c, 0x9aa0ba];
function ferry(c) {
  prep(c); const { S, CF, F, N, nx, fx } = c, cl = c.clear, L = lampSet(), r = rng(7);
  const zs = N.z - 2.3, WY = -.07; // 물가와 물 높이(작은 배가 뜨는 높이)
  const boatL = kindsAt(c, 'left_far').includes('boat'), boatR = kindsAt(c, 'right_far').includes('boat'), boatC = kindsAt(c, 'center_far').includes('boat');
  // 강: 깊은 남색 물에 은빛 별이 떠내려간다
  const w = new THREE.Mesh(new THREE.PlaneGeometry(300, 190), waterMat(c, 0x131a44, 0x1a2560)); w.rotation.x = -Math.PI / 2; w.position.set(0, WY, zs - 88); w.receiveShadow = true; w.userData.noBlock = true; c.live(w);
  const band = backdrop(c, 'late_starflow', 150, 60, (g, W, H) => { const rr = rng(4); for (let i = 0; i < 900; i++) { const u = rr(), v = rr() * rr(), a = (.25 + rr() * .7) * (1 - v * .6); g.fillStyle = rgba([0xffffff, 0xcfdcff, 0xfff0c8][i % 3], a); const s = rr() < .06 ? 2.4 : 1.2; g.fillRect(u * W, H * (.5 + (rr() - .5) * (.2 + v * .8)), s * 1.6, s); } const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(120,150,255,0)'); gr.addColorStop(.5, 'rgba(150,175,255,.2)'); gr.addColorStop(1, 'rgba(120,150,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }, { tw: 512, th: 256, opacity: .8 * cl });
  band.rotation.x = -Math.PI / 2; at(band, 0, WY + .02, zs - 34, -Math.PI / 2, 0, .1); c.live(band);
  if (cl > .2) { c.live(driftStars(c.tall ? 260 : 340, c, { x0: -42, x1: 42, z0: zs - .6, z1: zs - 64, y: WY + .04, size: .2, seed: 3, opacity: .95 * cl })); c.live(driftStars(46, c, { x0: -42, x1: 42, z0: zs - 1.5, z1: zs - 40, y: WY + .05, size: .5, seed: 8, opacity: .8 * cl, ph: 2 })); }
  // 하늘의 별 강이 물로 쏟아져 내린다
  const sky = backdrop(c, 'late_milky', 150, 110, (g, W, H) => { const rr = rng(9); for (let i = 0; i < 1500; i++) { const v = rr(), cx = W * (.34 + v * .3 + Math.sin(v * 3) * .05), sp = W * (.05 + (1 - v) * .1), x = cx + (rr() + rr() + rr() - 1.5) * sp, a = (.2 + rr() * .7) * Math.min(1, v * 4); g.fillStyle = rgba([0xffffff, 0xcfdcff, 0xdfe8ff, 0xfff0c8][i % 4], a); const s = rr() < .05 ? 3 : 1.5; g.fillRect(x, H * (1 - v), s, s); }
    for (let k = 0; k < 14; k++) { const v = k / 14, cx = W * (.34 + v * .3 + Math.sin(v * 3) * .05), gr = g.createRadialGradient(cx, H * (1 - v), 0, cx, H * (1 - v), W * .16); gr.addColorStop(0, 'rgba(140,165,255,.09)'); gr.addColorStop(1, 'rgba(140,165,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); } }, { tw: 512, th: 512, opacity: .95 * cl });
  at(sky, 6, 52, -165); c.live(sky);
  const hz = spr(c, 0x8fa8ff, .32 * cl); hz.scale.set(190, 9, 1); hz.position.set(0, 1.5, -150); c.live(hz);
  // 물가: 자갈 깔린 둔덕
  const edge = (x) => zs + Math.sin(x * .55 + 1) * .45 + Math.sin(x * .23) * .5 - Math.max(0, Math.abs(x) - 5) * .12;
  c.live(terrain({ x0: -26, x1: 26, z0: zs - 2.4, z1: 12, step: 1.15, seed: 5, h: (x, z) => { const d = z - edge(x); return d < -1.5 ? null : d > .5 ? 0 : -.5 * ((.5 - d) / 2) ** 1.2 - (d < 0 ? .0 : 0); }, col: (x, z, y, rr) => y < -.03 ? mix(0x2a3060, 0x1d2452, rr()) : mix(0x62668f, 0x4c507e, rr() * rr()) }));
  // 떠 있는 통나무 나루: 발 디딜 자리마다 놓고, 작은 배가 놓일 자리는 비워 둔다
  const hw = Math.max(1.9, fx * .92), zEnd = boatC ? CF.z + 1.3 : CF.z - 1.15, z0 = edge(0) + .75;
  for (let z = z0, i = 0; z > zEnd; z -= .2, i++) {
    const inWing = z < F.z + 1.3 && z > F.z - 1.3; let xl = -hw, xr = hw;
    if (z < F.z - 1.3) { const k = Math.min(1, (F.z - 1.3 - z) / 1.2); xl = -(hw + (1.15 - hw) * k); xr = -xl; }
    if (inWing) { xl = boatL ? -(fx - .68) : -(fx + 1.35); xr = boatR ? fx - .68 : fx + 1.35; } else if (z < F.z - 1.3) { if (boatL) xl = Math.max(xl, -(fx - .68)); if (boatR) xr = Math.min(xr, fx - .68); }
    const jl = (r() - .5) * .14, jr = (r() - .5) * .14, len = xr - xl + jl + jr, lg = at(cyl(.1, .1, len, DRIFT[i % 3], 6), (xl + xr) / 2 + (jr - jl) / 2, -.1, z, 0, 0, Math.PI / 2); lg.castShadow = false; c.add(lg);
  }
  const posts = [[-hw - .05, z0 - .3], [hw + .05, z0 - .3], [-1.2, zEnd + .12], [1.2, zEnd + .12]]; if (!boatL) posts.push([-(fx + 1.35), F.z - 1.2], [-(fx + 1.35), F.z + 1.2]); if (!boatR) posts.push([fx + 1.35, F.z - 1.2], [fx + 1.35, F.z + 1.2]);
  posts.forEach(([x, z], i) => { const h = .75 + (i % 3) * .14; c.add(at(jitter(cyl(.075, .09, h + .5, 0x5a6082, 6), .012, i), x, h / 2 - .25, z, 0, 0, (i % 2 ? 1 : -1) * .04), at(cyl(.095, .095, .06, 0xaab0c8, 6), x, h * .7, z)); });
  for (const sx of [-1, 1]) { const x = sx * 1.2, z = zEnd + .12; c.add(at(cyl(.02, .025, 1.5, 0x5a6082, 5), x, 1.2, z), at(box(.3, .025, .025, 0x5a6082), x + sx * .13, 1.92, z)); L.paper(x + sx * .26, 1.7, z, 0xdfe8ff, 1.1); }
  // 저 혼자 흔들리는 큰 배
  const boat = new THREE.Group(), WD = 0x8a7a94, WDD = 0x5a4e6c;
  const hullG = new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), hull = new THREE.Mesh(hullG, mat(WD, { side: THREE.DoubleSide })); hull.scale.set(.82, .6, 2.5); hull.castShadow = true; boat.add(hull);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, .06, 5, 18), mat(0x8a7a8e)); rim.scale.set(.83, 2.52, 1); rim.rotation.x = Math.PI / 2; boat.add(rim);
  boat.add(at(box(1.45, .05, .34, 0x9a8aa0), 0, -.16, .5), at(box(1.3, .05, .34, 0x9a8aa0), 0, -.16, -1.0), at(cone(.16, .9, WDD, 5), 0, .28, -2.5, -.7, 0, 0), at(cone(.13, .6, WDD, 5), 0, .2, 2.5, .8, 0, 0), at(cyl(.03, .04, 2.1, WDD, 5), 0, .95, -1.9, -.16, 0, 0), at(box(.03, .03, .5, WDD), 0, 1.98, -2.3));
  const bl = at(cyl(.15, .12, .34, mat(0xeaf0ff, { emissive: 0xdfe8ff, ei: 1 }), 6), 0, 1.72, -2.5), bg = at(spr(c, 0xcfdcff, .7), 0, 1.72, -2.5); bg.scale.setScalar(2.6); boat.add(bl, bg);
  const oar = at(cyl(.03, .035, 3.2, 0xb0a8c0, 5), .62, .22, .4, 1.15, 0, -.5); oar.userData.live = true; boat.add(oar);
  const bx = c.tall ? 2.5 : 4.6, bz = CF.z - (c.tall ? 3.6 : 2.2); at(boat, bx, .3, bz, 0, .55, 0); boat.scale.setScalar(1.15);
  let BT; boat.userData.tick = (t) => { BT.rotation.z = Math.sin(t * 1.15) * .11; BT.rotation.x = Math.sin(t * .8 + 1) * .035; BT.position.y = .3 + Math.sin(t * 1.15 + 1.2) * .04; oar.rotation.x = 1.15 + Math.sin(t * 1.15 + .6) * .22; };
  BT = c.liveGroup(boat);
  for (let i = 0; i < 2; i++) { const ring = new THREE.Mesh(new THREE.RingGeometry(.92, 1, 28), pooled(c, 'ring', () => new THREE.MeshBasicMaterial({ color: 0xcfdcff, transparent: true, opacity: 0, depthWrite: false, fog: false }))); ring.rotation.x = -Math.PI / 2; ring.position.set(bx, WY + .03, bz); ring.userData.live = true; ring.userData.noBlock = true; ring.userData.tick = (t) => { const k = ((t * .18 + i * .5) % 1); ring.scale.set(1.2 + k * 2.6, 2.6 + k * 2.2, 1); ring.material.opacity = (1 - k) * .4; }; ring.rotation.z = .55; c.live(ring); }
  // 갈대, 물가의 돌
  const reed = (x, z, n, seed) => { const rr = rng(seed), g = new THREE.Group(); for (let i = 0; i < n; i++) { const h = 1 + rr() * 1.1, px = (rr() - .5) * 1.6, pz = (rr() - .5) * 1.1, b = at(cone(.035, h, i % 2 ? 0x6a74a4 : 0x565e90, 3), px, h / 2 - .1, pz, (rr() - .5) * .2, 0, (rr() - .5) * .3); b.castShadow = false; g.add(b); if (i % 3 === 0) g.add(at(sc(ball(.06, 0xc8d0ec, 0), 1, 2.6, 1), px, h - .12, pz)); } return at(g, x, 0, z); };
  const e2 = c.tall ? 2.6 : 4.4;
  c.add(reed(-e2 - .6, edge(-e2) + .3, 12, 2), reed(e2 + .9, edge(e2) + .2, 12, 5), reed(-e2 - 4, edge(-e2 - 4) + .5, 14, 8), reed(e2 + 4.5, edge(e2 + 4) + .4, 14, 11), reed(-hw - 1.3, edge(-hw) - .6, 7, 14), reed(hw + 1.5, edge(hw) - .7, 7, 17));
  for (let i = 0; i < 22; i++) { const x = (r() - .5) * (c.tall ? 6 : 13), z = edge(x) + .5 + r() * r() * 5; if (Math.abs(x) < hw + .2 && z < z0 + .2) continue; const pb = at(sc(ball(.07 + r() * .09, i % 3 ? 0x9a9ec4 : 0xc0c4e0, 0), 1.3, .6, 1), x, .03, z, 0, r() * 3, 0); pb.castShadow = false; c.add(pb); }
  c.add(at(grass(8, 3, 0x7078a8, 4), -e2 + .4, 0, N.z + 2.2), at(grass(8, 3, 0x7078a8, 6), e2 - .2, 0, N.z + 1.8));
  c.add(at(rocks(3, .7, 3), -e2 - 1.6, 0, N.z + 1.2), at(rocks(3, .6, 6), e2 + 1.8, 0, N.z + .4), at(rocks(2, .5, 9), -hw - .9, -.1, edge(-hw) + .2));
  c.light(0, 1.7, zEnd + .4, 0xaec4ff, 8, 10); c.light(bx, 1.6, bz - 1.2, 0xc8d6ff, 6, 8); c.light(0, 1.4, N.z + .2, 0x8fa0ff, 4, 7);
  L.build(c, { size: 1.5, opacity: .6 });
}

// ---------- 물이 든 마을: 떠다니는 지붕과 등불 줄 ----------
const STRAW = 0xd0aa62, STRAW_D = 0xa9843f, STRAW_L = 0xe0bf7c, WOODF = 0x7a5638, WOODF_D = 0x4e3628, WALLF = 0xe9dcc0, WARM = [0xffb860, 0xf08a5a, 0xffd890, 0xf5a0a0];
// 발 디디는 지붕: 윗면이 평평한 볏짚 더미. 가장자리가 물에 잠긴다.
function roofRaft(rx, rz, seed = 1) {
  const g = new THREE.Group(), R = 1, skirt = lathe([[R + .13, -.58], [R + .1, -.42], [R, -.13], [R - .16, 0]], STRAW_D, 18), rr = rng(seed);
  g.add(sc(skirt, rx, 1, rz));
  [[R - .16, .6, STRAW], [.6, .32, STRAW_L], [.32, .0001, STRAW]].forEach(([a, b, col]) => g.add(sc(lathe([[a, 0], [b, 0]], col, 18), rx, 1, rz))); // 겹겹이 이은 볏짚
  for (let i = 0; i < 12; i++) { const th = i * Math.PI / 6 + .2, cx = Math.sin(th) * rx, cz = Math.cos(th) * rz; g.add(at(box(.035, .03, Math.hypot(cx, cz) * .93, 0x8a6a30), cx * .5, .012, cz * .5, 0, Math.atan2(cx, cz), 0)); } // 새끼줄
  for (const k of [.32, .6, .84]) { const t = new THREE.Mesh(new THREE.TorusGeometry(1, .02 / Math.min(rx, rz), 3, 26), mat(0x8a6a30)); t.rotation.x = Math.PI / 2; t.scale.set(rx * k, rz * k, Math.min(rx, rz)); t.position.y = .012; g.add(t); }
  for (let i = 0; i < 9; i++) { const a = rr() * 6.28, q = .25 + rr() * .6; g.add(at(sc(ball(.22, i % 2 ? STRAW_L : 0xbf9850, 0), 1.7, .1, .9), Math.cos(a) * rx * q, .012, Math.sin(a) * rz * q, 0, rr() * 3, 0)); }
  g.traverse(o => { if (o.isMesh) o.castShadow = false; }); return g;
}
// 멀리 떠가는 초가지붕: 처마까지 잠긴 집. 창에 불이 켜져 있다.
function floatHouse(L, x, z, s, ry, seed, WY) {
  const g = new THREE.Group(), r = rng(seed), w = 2.5 * s, d = 1.9 * s;
  const roof = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), mat(seed % 2 ? STRAW : 0xc39c58)); roof.scale.set(w, 1.25 * s, d); jitter(roof, .03, seed); g.add(at(roof, 0, .5, 0));
  g.add(at(sc(cyl(1, 1.04, .16, STRAW_D, 12), w, 1, d), 0, .5, 0), at(box(w * 1.5, .9, d * 1.45, 0xd8c4a0), 0, -.12, 0));
  for (let i = -1; i <= 1; i++) g.add(at(box(.04, .03, d * 1.7, 0x8a6a30), i * w * .4, .5 + 1.2 * s - Math.abs(i) * .28 * s, 0));
  const ph = 1.5 + r() * .5, px = (r() > .5 ? 1 : -1) * w * .55, col = WARM[seed % 4]; g.add(at(cyl(.03, .04, ph, WOODF_D, 5), px, .5 + ph / 2 + .3, .1), at(box(.34, .03, .03, WOODF_D), px + .14, .5 + ph + .28, .1));
  if (seed % 3 === 0) g.add(at(cyl(.03, .03, 3, WOODF, 5), -px * 1.2, .5, d * .5, 0, 0, 1.2), at(box(.5, .34, .02, [0xb5493a, 0x2f4468, 0xf1ead9][seed % 3]), -px * .7, 1.35 * s + .5, -.1));
  at(g, x, WY, z, 0, ry, 0); g.updateMatrixWorld(true);
  const v = new THREE.Vector3(px + .28, .5 + ph + .05, .1).applyMatrix4(g.matrixWorld); L.paper(v.x, v.y, v.z, col, 1.1 * Math.max(1, s));
  const wn = at(box(.62 * s, .22, .03, 0xffc878), -w * .35, .2, d * .73); g.add(wn); wn.updateMatrixWorld(true); const wv = new THREE.Vector3().setFromMatrixPosition(wn.matrixWorld); g.remove(wn); const q = at(box(.62 * s, .22, .03, 0xffc878), wv.x, wv.y, wv.z, 0, ry, 0); L.lit(q); L.spot(wv.x, WY + .08, wv.z + .5, 0xff9a50);
  L.spot(v.x, WY + .06, v.z + .3, col);
  return g;
}
function floodVillage(c) {
  prep(c); const { S, CF, F, N, nx, fx } = c, cl = c.clear, L = lampSet(), r = rng(13), WY = -.5, H = S.home;
  const w = new THREE.Mesh(new THREE.PlaneGeometry(300, 200), waterMat(c, 0x1b2944, 0x2a2a48)); w.rotation.x = -Math.PI / 2; w.position.set(0, WY, -80); w.receiveShadow = true; w.userData.noBlock = true; c.live(w);
  // 발 디디는 지붕 넷과 널다리
  const zf = N.z - 2.3, zn = H.z + 4.6, A = { x: 0, z: (zf + zn) / 2, rx: nx + 2.5, rz: (zn - zf) / 2 };
  const rf = Math.min(1.75, Math.hypot(fx, CF.z - F.z) / 2 - .04), far = [{ x: -fx - .25, z: F.z - .1, rx: rf + .3, rz: rf }, { x: fx + .25, z: F.z - .1, rx: rf + .3, rz: rf }, { x: 0, z: CF.z - .25, rx: rf + .15, rz: rf }];
  c.add(at(roofRaft(A.rx, A.rz, 2), A.x, 0, A.z)); far.forEach((f, i) => c.add(at(roofRaft(f.rx, f.rz, 5 + i), f.x, 0, f.z)));
  const inE = (e, x, z, m = 0) => ((x - e.x) / (e.rx - m)) ** 2 + ((z - e.z) / (e.rz - m)) ** 2 < 1;
  [[-fx, F.z, far[0]], [fx, F.z, far[1]], [0, CF.z, far[2]]].forEach(([tx, tz, e], bi) => { // 집 자리에서 대상까지 곧은 길을 따라 널을 놓는다
    const dx = tx - H.x, dz = tz - H.z, len = Math.hypot(dx, dz), ang = Math.atan2(dx, dz); let n = 0;
    for (let s = 0; s < len; s += .34) { const x = H.x + dx * s / len, z = H.z + dz * s / len; if (inE(A, x, z, .45) || inE(e, x, z, .4)) continue; c.add(at(box(1.15 + (r() - .5) * .12, .07, .3, n % 2 ? 0xa98058 : 0x977048), x, -.035, z, 0, ang + (r() - .5) * .08, 0)); if (n % 4 === 1) for (const sx of [-1, 1]) c.add(at(sc(ball(.2, 0x6c4634, 1), 1, .9, 1), x + Math.cos(ang) * sx * .5, -.3, z - Math.sin(ang) * sx * .5)); n++; }
  });
  // 등불 줄: 지붕에서 지붕으로 길을 잇는다
  const pole = (x, z, h = 2.3) => { c.add(at(cyl(.035, .05, h + .5, WOODF_D, 5), x, h / 2 - .25, z)); return [x, h, z]; };
  const pa = [pole(-A.rx * .62, zf + .55), pole(A.rx * .62, zf + .55)], pf = [pole(far[0].x - far[0].rx * .7, far[0].z - far[0].rz * .45, 2.5), pole(far[1].x + far[1].rx * .7, far[1].z - far[1].rz * .45, 2.5), pole(far[2].x + (c.tall ? .9 : 1.0), far[2].z - far[2].rz * .75, 2.7)];
  L.string(pa[0], pf[0], 5, .45).string(pa[1], pf[1], 5, .45, [0xf08a5a, 0xffd890, 0xffb860]).string(pf[0], pf[2], 4, .4, [0xffd890, 0xf5a0a0, 0xffb860]).string(pf[2], pf[1], 4, .4);
  // 멀리 떠가는 지붕들(두 무리가 엇갈려 흔들린다)
  const zb = CF.z, far2 = [[-5.6, zb - 3.2, 1, .3], [5.2, zb - 4.6, 1.1, -.4], [-1.2, zb - 8.5, 1.2, .1], [8.5, zb - 10, 1, -.2], [-9.5, zb - 9, 1.15, .5], [3.4, zb - 14, 1.3, .2], [-6, zb - 17, 1.3, -.3], [12, zb - 19, 1.4, .1], [-14, zb - 22, 1.5, .2], [1, zb - 25, 1.5, 0]];
  if (!c.tall) far2.push([-9.5, F.z + 1.5, 1.05, .7], [9.8, F.z + .5, 1, -.7]);
  const G2 = [new THREE.Group(), new THREE.Group()], tops = [];
  far2.forEach(([x, z, s, ry], i) => { G2[i % 2].add(floatHouse(L, x, z, s, ry, i + 3, WY)); tops.push([x, 2.2 + s * .4, z]); });
  G2.forEach((g, i) => { let B; g.userData.tick = (t) => { B.position.y = Math.sin(t * .7 + i * 2.2) * .045; B.rotation.z = Math.sin(t * .5 + i) * .004; }; B = c.liveGroup(g); });
  L.string(pf[0], [far2[0][0] + 1, 2.3, far2[0][1]], 4, .5).string(pf[1], [far2[1][0] - 1, 2.3, far2[1][1]], 4, .5).string(pf[2], [far2[2][0], 2.5, far2[2][1]], 4, .6).string([far2[2][0], 2.5, far2[2][1]], [far2[5][0], 2.6, far2[5][1]], 5, .7).string([far2[0][0] - 1, 2.3, far2[0][1]], [far2[4][0], 2.4, far2[4][1]], 4, .6).string([far2[1][0] + 1, 2.3, far2[1][1]], [far2[3][0], 2.4, far2[3][1]], 4, .6).string([far2[4][0], 2.4, far2[4][1]], [far2[6][0], 2.5, far2[6][1]], 5, .8).string([far2[3][0], 2.4, far2[3][1]], [far2[7][0], 2.6, far2[7][1]], 5, .8);
  // 떠다니는 살림: 함지박, 박, 널빤지
  const bob = new THREE.Group(); for (const [x, z, k] of [[-A.rx - 1.2, N.z - .5, 0], [A.rx + 1.4, N.z - 1.6, 1], [-1.6, (zf + F.z) / 2, 2], [1.9, (zf + F.z) / 2 - .8, 0], [fx + 2.6, F.z - 2.4, 1], [-fx - 2.8, F.z - 2.8, 2]]) bob.add(k === 0 ? at(cyl(.34, .28, .3, mat(WOODF, { side: THREE.DoubleSide }), 9, { open: true }), x, WY + .1, z) : k === 1 ? at(sc(ball(.2, 0xd8c890, 1), 1, .85, 1), x, WY + .06, z) : at(box(.9, .05, .3, 0xa98058), x, WY + .02, z, 0, x, 0));
  let BB; bob.userData.tick = (t) => { BB.position.y = Math.sin(t * .9) * .03; }; BB = c.liveGroup(bob);
  // 발 디디는 지붕 위의 살림: 굴뚝, 말리는 빨래, 장독
  c.add(at(box(.5, .7, .5, 0x8a7a68), -A.rx * .72, .35, A.z + .6), at(box(.6, .08, .6, 0x6a5a4c), -A.rx * .72, .72, A.z + .6));
  const sm = new THREE.Group(); for (let i = 0; i < 4; i++) { const s = spr(c, 0xf0e0d0, .2, true); s.userData.tick = (t) => { const k = (t * .13 + i / 4) % 1; s.position.set(-A.rx * .72 + Math.sin(k * 3 + i) * .3 + k * .8, .9 + k * 2.6, A.z + .6); s.scale.setScalar(.5 + k * 1.1); s.material.opacity = .22 * Math.sin(k * Math.PI); }; sm.add(s); } c.live(sm);
  c.light(0, 2.1, zf + .2, 0xffa858, 9, 11); c.light(0, 2.3, (F.z + CF.z) / 2, 0xffa858, 9, 11); c.light(far2[0][0] * .5, 2, far2[2][1] + 3, 0xff9a50, 6, 12);
  // 하늘로 띄워 보내는 등(풍등)
  { const n = 16, rr = rng(31), base = [], pos = new Float32Array(n * 3), col = []; for (let i = 0; i < n; i++) { base.push([(rr() - .5) * (c.tall ? 22 : 50), rr(), zb - 8 - rr() * 30, rr() * 6.28]); K.set(WARM[i % 4]); col.push(K.r, K.g, K.b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const p = new THREE.Points(g, ptsMat(c, .95, .9 * (.4 + .6 * cl))); p.frustumCulled = false;
    const tk = p.userData.tick = (t) => { const A2 = g.attributes.position; for (let i = 0; i < n; i++) { const b = base[i], k = (b[1] + t * .012 * (1 + (i % 3) * .3)) % 1; A2.setXYZ(i, b[0] + Math.sin(t * .2 + b[3]) * .8 + k * 3, 2.5 + k * 24, b[2]); } A2.needsUpdate = true; }; tk(0); c.live(p); }
  const warm = spr(c, 0xff9a50, .16 * (.5 + .5 * cl)); warm.scale.set(150, 12, 1); warm.position.set(0, 1.2, -120); c.live(warm);
  L.build(c, { size: 1.35, opacity: .62, flicker: .16 });
}

// ---------- 별 뜨는 고개: 지나온 고장이 발아래 별자리로 ----------
// 일곱 고장의 별자리. [가로 0~1, 세로 0(먼 곳)~1(발밑), 점들…]
const LANDS = [
  { u: .16, v: .2, c: 0xffb860, pts: [[0, 0], [.02, -.05], [.045, .0], [.03, .06], [-.02, .05], [-.035, -.02]], ring: true }, // 장터: 둥근 등불 고리
  { u: .33, v: .34, c: 0x9fc0e8, pts: [[-.05, .03], [-.025, -.03], [0, -.05], [.025, -.03], [.05, .03]] }, // 다리: 무지개 모양
  { u: .52, v: .26, c: 0xff9a50, pts: [[-.03, .05], [-.03, -.02], [0, -.07], [.03, -.02], [.03, .05]], ring: true }, // 주막: 지붕
  { u: .7, v: .42, c: 0x7fd8b8, pts: [[-.05, .06], [-.03, .06], [-.03, .01], [-.005, .01], [-.005, -.04], [.02, -.04], [.02, -.09]] }, // 돌계단
  { u: .47, v: .56, c: 0xcfdcff, pts: [[-.05, -.02], [-.03, .04], [.03, .04], [.055, -.02], [0, -.02], [0, -.1]] }, // 나루: 배와 돛대
  { u: .27, v: .7, c: 0xffd890, pts: [[-.05, 0], [-.02, -.05], [.02, 0], [.05, -.05], [.08, 0]] }, // 물이 든 마을: 등불 줄
  { u: .6, v: .84, c: 0xe8c8ff, pts: [[-.04, .04], [0, -.06], [.04, .04]] }, // 고개
];
function starPass(c) {
  prep(c); const { S, CF, F, N, fx } = c, cl = c.clear, dawn = timeOf(c) === 'dawn', L = lampSet(), r = rng(17);
  const zE = CF.z - 7.8, XF = c.tall ? 4.4 : 5.6; // 벼랑 끝과 평평한 고갯마루의 너비
  // 고갯마루: 가운데는 평평하고 양옆은 바위 어깨로 솟는다. 벼랑 너머는 뚝 떨어진다.
  const hgt = (x, z) => { if (z < zE - .2) return z < zE - 4 ? null : -(zE - z) * 3.2; const d = Math.abs(x) - XF; if (d <= 0) return 0; const k = x < 0 ? 1.25 : .9, n = Math.sin(x * 1.3 + z * .7) * .3 + Math.sin(z * .37 + x * .2) * .45; return Math.max(0, d * k + d * d * .07 * k + n * Math.min(1, d)); };
  c.live(terrain({ x0: -24, x1: 24, z0: zE - 4.2, z1: 12, step: 1.3, seed: 6, jit: .3, h: hgt, col: (x, z, y, rr) => y > .15 ? mix(0x4b4274, 0x322c58, Math.min(1, y * .18 + rr() * .5)) : y < -.2 ? mix(0x2f2a54, 0x1c1a3c, rr()) : Math.abs(x) < 1.1 + Math.sin(z * .6) * .25 ? mix(0x8279a8, 0x7168a0, rr()) : mix(0x5d5488, 0x4b4274, rr() * rr()) }));
  // 발아래: 지나온 고장들이 별자리와 작은 불빛으로 보인다
  const PW = 150, PH = 22, pz = zE - 24, py = 3.55 - PH / 2, lights = [], amb = dawn ? .5 : 1;
  const land = backdrop(c, 'late_lowland' + (dawn ? '_d' : ''), PW, PH, (g, W, Hh) => {
    const gr = g.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, rgba(dawn ? 0x6a5a8c : 0x2c2a5e, 0)); gr.addColorStop(.1, rgba(dawn ? 0x6a5a8c : 0x2c2a5e, .9)); gr.addColorStop(.5, rgba(dawn ? 0x4a4070 : 0x1a1a44, 1)); gr.addColorStop(1, rgba(dawn ? 0x3a3360 : 0x0f1030, 1)); g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
    const rr = rng(21); for (let i = 0; i < 5; i++) { const y = Hh * (.14 + i * .16), gh = g.createLinearGradient(0, y - 10, 0, y + 26); gh.addColorStop(0, 'rgba(120,110,190,0)'); gh.addColorStop(.3, `rgba(120,110,190,${.1 + i * .02})`); gh.addColorStop(1, 'rgba(120,110,190,0)'); g.fillStyle = gh; g.beginPath(); g.moveTo(0, y + 26); for (let x = 0; x <= W; x += 16) g.lineTo(x, y - 6 - Math.sin(x * .011 + i * 2) * 7 - Math.sin(x * .031 + i) * 3); g.lineTo(W, y + 26); g.fill(); }
    for (let i = 0; i < 420; i++) { const v = rr(); g.fillStyle = rgba([0xffd890, 0xcfdcff, 0xffffff][i % 3], (.12 + rr() * .3) * amb); g.fillRect(rr() * W, Hh * (.1 + v * .88), 1.5, 1.2); }
  }, { tw: 2048, th: 512, additive: false, order: -6 });
  at(land, 0, py, pz); c.live(land);
  const cx = c.tall ? 26 : 50, toW = (u, v) => [(u - .5) * 2 * cx * (.55 + v * .45), 3.2 - v * (c.tall ? 6.2 : 6.6), pz + .3]; // 화면에 들어오는 너비 안에 일곱 고장을 편다
  const seg = [], trail = [];
  LANDS.forEach((ld, i) => { const P = ld.pts.map(([a, b]) => toW(ld.u + a * (c.tall ? 1.7 : 1.15), ld.v + b * .9)); P.forEach((p, k) => { lights.push([...p, ld.c]); if (k) seg.push(...P[k - 1], ...p); }); if (ld.ring) seg.push(...P[P.length - 1], ...P[0]); trail.push(toW(ld.u, ld.v)); });
  for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i]; for (let k = 1; k < 7; k++) { const t = k / 7; if (k % 2) seg.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2], a[0] + (b[0] - a[0]) * (t + .09), a[1] + (b[1] - a[1]) * (t + .09), a[2]); } }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3)); const lm = pooled(c, 'starline', () => new THREE.LineBasicMaterial({ color: 0xcfc8ff, transparent: true, fog: false, depthWrite: false })); lm.opacity = .55 * amb * (.4 + .6 * cl); const ln = new THREE.LineSegments(g, lm); ln.frustumCulled = false; ln.renderOrder = -5; c.live(ln); }
  c.live(halos(lights, c, { size: c.tall ? 1.5 : 1.9, opacity: .95 * amb * (.4 + .6 * cl), flicker: .22, speed: 1.3 }));
  { const tiny = [], rr = rng(41); for (let i = 0; i < 70; i++) { const ld = LANDS[i % 7], p = toW(ld.u + (rr() - .5) * .2, Math.min(.97, Math.max(.05, ld.v + (rr() - .5) * .2))); tiny.push([p[0], p[1], p[2], i % 3 ? 0xffd890 : 0xfff2d8]); } c.live(halos(tiny, c, { size: c.tall ? .55 : .7, opacity: .8 * amb * (.4 + .6 * cl), flicker: .3, speed: 2.3 })); }
  // 먼 산은 구름 바다에 잠겨 봉우리만 보인다(높은 데 올라선 느낌)
  const haze = backdrop(c, 'late_haze' + (dawn ? '_d' : ''), 420, 20, (g, W, Hh) => { const gr = g.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, rgba(dawn ? 0xf2cdb4 : 0x3a3c7c, 0)); gr.addColorStop(.45, rgba(dawn ? 0xf2cdb4 : 0x3a3c7c, .55)); gr.addColorStop(1, rgba(dawn ? 0xf6d8c0 : 0x34366e, .96)); g.fillStyle = gr; g.fillRect(0, 0, W, Hh); }, { tw: 8, th: 128, additive: false, order: -7 });
  at(haze, 0, 3.3 + 10, -61); c.live(haze);
  // 멀리 동틀 기운
  const glowD = backdrop(c, 'late_daybreak', 260, 46, (g, W, Hh) => { const gr = g.createRadialGradient(W * .62, Hh, 0, W * .62, Hh, W * .5); gr.addColorStop(0, 'rgba(255,214,170,.95)'); gr.addColorStop(.18, 'rgba(240,150,150,.55)'); gr.addColorStop(.5, 'rgba(150,110,200,.22)'); gr.addColorStop(1, 'rgba(120,100,200,0)'); g.fillStyle = gr; g.save(); g.translate(0, Hh); g.scale(1, .42); g.translate(0, -Hh); g.fillRect(0, -Hh * 2, W, Hh * 3); g.restore(); }, { tw: 256, th: 128, opacity: (dawn ? .5 : .85) * (.35 + .65 * cl), order: -6.5 });
  at(glowD, 0, 3.2 + 23, -168); c.live(glowD);
  // 고갯마루의 것들: 굽은 소나무, 선돌, 벼랑 끝의 낮은 돌
  const px = c.tall ? -3.9 : -5.4;
  c.add(at(oldPine(7), px, 0, F.z - 4.6, 0, .4, 0), at(rocks(3, 1.2, 3), px - .6, 0, F.z - 3.4), at(rocks(4, 1.3, 8), -px + 1.2, 0, F.z - 1.5), at(rocks(3, .9, 5), -XF - .4, .3, N.z + .8), at(rocks(3, 1, 12), XF + .8, .3, N.z - .6));
  const sx0 = c.tall ? -px + .3 : XF - 1.5, sz0 = F.z - 5.2; // 선돌과 바람에 날리는 오색 끈
  c.add(at(jitter(sc(cyl(.3, .42, 2.5, 0x6a6294, 6), 1, 1, .7), .05, 4), sx0, 1.2, sz0, 0, .3, .05), at(jitter(sc(cyl(.22, .3, 1.5, 0x5d5488, 6), 1, 1, .7), .04, 7), sx0 + .9, .7, sz0 + .5, 0, -.2, -.06), at(sc(ball(.2, 0x8279a8, 0), 1.2, .7, 1), sx0, 2.5, sz0));
  for (let i = 0; i < 5; i++) { const fl = new THREE.Mesh(new THREE.PlaneGeometry(.13, .42), mat([0xe8c8ff, 0xffd890, 0x9fc0e8, 0xf5a0a0, 0xf1ead9][i], { side: THREE.DoubleSide })); at(fl, sx0 + .18 + i * .17, 1.95 - i * .2, sz0 + .12 + i * .09); fl.userData.wave = true; fl.userData.live = true; c.live(fl); }
  for (let i = 0; i < 9; i++) { const x = -XF + .6 + i * (XF * 2 - 1.2) / 8 + (r() - .5) * .5; if (Math.abs(x) < 1.3) continue; c.add(at(jitter(sc(ball(.22 + r() * .16, i % 2 ? 0x6a6294 : 0x5d5488, 1), 1.3, .7, 1), .04, i), x, .08, zE + .35 + r() * .3, 0, r() * 3, 0)); }
  c.add(at(grass(12, 4, 0x8f86b8, 3), -XF + 1.2, 0, N.z - 1.5), at(grass(12, 4, 0x8f86b8, 7), XF - 1, 0, F.z + 2), at(grass(8, 3, 0x8f86b8, 9), -1.8, 0, zE + 2));
  c.light(0, 2.2, N.z - 1, 0xb8a8ff, 5, 10); c.light(0, 1.6, zE + 1.5, dawn ? 0xffc8a0 : 0xd0b8ff, 5, 10);
  // 고개 위로 가득 뜬 별
  if (!dawn && cl > .3) { const st = [], rr = rng(51); for (let i = 0; i < 150; i++) { const th = -Math.PI / 2 + (rr() - .5) * 2.2, el = .09 + rr() * rr() * .7, R2 = 165; st.push([Math.cos(th) * Math.cos(el) * R2, 3.5 + Math.sin(el) * R2, Math.sin(th) * Math.cos(el) * R2, [0xffffff, 0xe8d8ff, 0xcfdcff, 0xfff0c8][i % 4]]); } const sp = halos(st, c, { size: 2.6, opacity: .9 * cl, flicker: .25, speed: 1.1 }); sp.renderOrder = -8.5; c.live(sp); }
  // 이따금 흐르는 별똥별
  const sh = spr(c, 0xffffff, 0); sh.userData.tick = (t) => { const k = (t % 11) / 1.1; if (k > 1) { sh.material.opacity = 0; return; } const n = Math.floor(t / 11), x0 = -30 + ((n * 37) % 50); sh.position.set(x0 + k * 22, 44 - k * 9 + (n % 3) * 4, -150); sh.scale.set(7, 1.2, 1); sh.material.rotation = -.39; sh.material.opacity = Math.sin(k * Math.PI) * .9 * cl * (dawn ? .3 : 1); }; c.live(sh);
  L.build(c);
}

export const LATE = { stone_stairs: stoneStairs, ferry, flood_village: floodVillage, star_pass: starPass };
