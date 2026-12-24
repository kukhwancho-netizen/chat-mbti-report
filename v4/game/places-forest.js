// 새 이야기의 두 무대. 밤의 작은 문 앞(yard)과 첫째 세계 「나보다 큰 숲」(market. id는 옛 장터 자리 그대로다).
// 숲에서는 풀이 나무만 하고 버섯이 집채만 하다. 가지에는 소리가 열매로 달려 익고, 벌어진 틈으로 꿀빛이 샌다.
// 되풀이되는 풀·버섯·열매는 모두 한 덩이로 합쳐 그린다(무대 한 장에 여덟 번 안쪽).
import { THREE, rng } from './kit.js';
import { tintOf } from './tints.js';
import { PEN } from './pen.js';
import { Part, G, toonMat } from './look.js';
import { setPropAccent, softGlow } from './props-bright.js';
import { makeProp } from './props.js';
import { makeDoor } from './door.js';
import { forestProp } from './props-forest.js';

const GEO = new Map(), once = (k, f) => { let g = GEO.get(k); if (!g) { g = f(); if (g.index) g = g.toNonIndexed(); g.userData.edge = ''; GEO.set(k, g); } return g; };
const put = (c, m, noBlock = false) => { if (noBlock) m.userData.noBlock = true; return c.live(m); };
const lit = (p) => { const m = p.mesh({ shadow: false, receive: false, lift: .95 }); m.material = toonMat({ lift: .95 }); return m; };

// ---------- 조각 ----------
// 풀잎 한 장: 밑동은 넓고 끝은 가늘며 제 무게로 휜다. 가운데가 접혀 두 빛깔 그늘이 진다. 크기 1, 휘는 정도 bend
const blade = (bend) => once('blade' + bend, () => { const N = 8, P = [], at = (i, s) => { const t = i / N, w = .085 * Math.pow(1 - t, .7) * (.55 + Math.sin(Math.min(1, t * 2.2) * 1.57) * .45), a = t * t * bend; return [(1 - Math.cos(a)) * .62 + Math.sin(a) * t * .3 + s * w * Math.cos(a), Math.sin(t * 1.2) / Math.sin(1.2) * (1 - .13 * bend * t * t) - s * w * Math.sin(a) * .6, s ? 0 : .035 * (1 - t)]; };
  for (let i = 0; i < N; i++) for (const s of [-1, 1]) { const A = at(i, 0), B = at(i, s), C = at(i + 1, s), E = at(i + 1, 0), tri = s > 0 ? [A, B, C, A, C, E] : [B, A, E, B, E, C]; for (const q of tri) P.push(...q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.computeVertexNormals(); return g; });
export const grass = (p, x, z, h, bend, ry, col, w = 1) => p.add(blade(bend), col, x, -.1, z, h * w, h, h, 0, ry, 0);
// 버섯 갓: 가장자리가 물결치고 안으로 말린다
const CAP = [[.0001, .62], [.3, .6], [.6, .5], [.84, .32], [.97, .1], [1, -.02], [.96, -.08], [.9, -.075]], UNDER = [[.92, -.07], [.72, .0], [.45, .07], [.0001, .1]];
const cap = (seed, under, n = 26) => once('cap' + seed + (under ? 'u' : '') + n, () => { const g = new THREE.LatheGeometry((under ? UNDER : CAP).map(([a, b]) => new THREE.Vector2(a, b)), n), A = g.attributes.position;
  for (let i = 0; i < A.count; i++) { const x = A.getX(i), y = A.getY(i), z = A.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x), k = Math.max(0, r - .45) / .55; const w = (Math.sin(a * 3 + seed) * .07 + Math.sin(a * 5 + seed * 2.3) * .045) * k; A.setXYZ(i, x * (1 + w * .8), y + w * .9, z * (1 + w * .8)); }
  g.computeVertexNormals(); return g; });
const stem = (n) => once('stem' + n, () => new THREE.LatheGeometry([[.0001, 0], [.62, 0], [.5, .06], [.34, .22], [.27, .5], [.27, .8], [.36, .97], [.44, 1.02]].map(([a, b]) => new THREE.Vector2(a, b)), n));
/** 버섯. h 갓 밑까지의 높이, r 갓의 너비, dome 갓이 봉긋한 정도, foot 대를 세우나. col [갓, 갓 밑, 대, 얼룩] */
/** 펜으로 그은 한 줄: 세모난 가는 대롱 하나(둥근 막대보다 조각이 훨씬 적다) */
export function thread(p, pts, r, col = 0x34333a) { const V = pts.map((q) => new THREE.Vector3(...q)), path = new THREE.CurvePath(); for (let i = 1; i < V.length; i++) path.add(new THREE.LineCurve3(V[i - 1], V[i])); p.add(new THREE.TubeGeometry(path, V.length - 1, r, 3, false).toNonIndexed(), col, 0, 0, 0); }
export function mushroom(p, x, z, h, r, col, { seed = 1, lean = 0, gills = true, y = 0, dome = 1, foot = true } = {}) {
  const rr = rng(seed * 13 + 5), tx = x + Math.sin(-lean) * h, ty = y + Math.cos(lean) * h, sw = r * (.62 + rr() * .12);
  const N = gills ? 26 : 13; if (foot) p.add(stem(gills ? 14 : 8), col[2], x, y - .05, z, sw, h + .1, sw, 0, rr() * 6, lean);
  const cy = ty - .04 * r, ca = rr() * 6; p.add(cap(seed % 4, false, N), col[0], tx, cy, z, r, r * .86 * dome, r, 0, ca, lean * .7).add(cap(seed % 4, true, N), col[1], tx, cy, z, r, r * .86 * dome, r, 0, ca, lean * .7);
  if (gills) for (let i = 0; i < (PEN.on ? 28 : 22); i++) { const a = i / (PEN.on ? 28 : 22) * 6.283, c0 = Math.cos(a) * r, s0 = Math.sin(a) * r; if (PEN.on) thread(p, [[tx + c0 * .34, cy + r * .062 * dome, z + s0 * .34], [tx + c0 * .86, cy - r * .055 * dome, z + s0 * .86]], r * .0026); else p.rod(col[4] || 0xe2b48e, tx + c0 * .34, cy + r * .062 * dome, z + s0 * .34, tx + c0 * .86, cy - r * .055 * dome, z + s0 * .86, r * (PEN.on ? .0026 : .006), 3); } // 갓 밑의 가는 주름
  if (PEN.on && gills) return dots(p, [tx, cy, z, r, r * .86 * dome, ca, lean * .7], seed % 4, col[3], r, rr);
  for (let i = 0; i < (gills ? 7 : 3); i++) { const a = rr() * 6.283, k = .3 + rr() * .5, up = Math.sqrt(Math.max(0, 1 - k * k)) * .56 + .02, s = r * (.05 + rr() * .07); p.add(G.ball(gills ? 7 : 5), col[3], tx + Math.cos(a) * r * k, ty + r * .84 * dome * up, z + Math.sin(a) * r * k, s * 1.2, s * .45, s, Math.sin(a) * .5, 0, -Math.cos(a) * .5); }
}
// 펜 선 그림의 큰 갓: 얼룩이 갓 겉을 따라 붙고 이쪽을 본다. [도는 각, 꼭대기(0)에서 가장자리(1)까지, 크기]
const DOTS = [[1.72, .47, .2], [1.02, .6, .14], [2.42, .66, .15], [.5, .76, .1], [2.86, .84, .08]];
function dots(p, [x, y, z, r, ry, turn, lean], seed, color, R, rr) {
  const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, lean)), new THREE.Vector3(r, ry, r)), C = CAP.slice(0, 6), L = [0]; for (let i = 1; i < C.length; i++) L.push(L[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1]));
  const on = (a, t, o) => { const l = Math.min(1, Math.max(0, t)) * L[5]; let i = 1; while (i < 5 && L[i] < l) i++; const u = (l - L[i - 1]) / (L[i] - L[i - 1]), k = (C[i - 1][0] + (C[i][0] - C[i - 1][0]) * u) * o, h = (C[i - 1][1] + (C[i][1] - C[i - 1][1]) * u) * o, w = (Math.sin(a * 3 + seed) * .07 + Math.sin(a * 5 + seed * 2.3) * .045) * Math.max(0, k - .45) / .55; return new THREE.Vector3(Math.cos(a) * k * (1 + w * .8), h + w * .9, Math.sin(a) * k * (1 + w * .8)).applyMatrix4(M).toArray(); };
  const at = [], N = 14; for (const [a0, t0, s0] of DOTS) { const a = a0 + turn + (rr() - .5) * .16, t = t0 + (rr() - .5) * .08, s = s0 * (.9 + rr() * .25), k = Math.max(.25, Math.sin(Math.min(1, t) * 1.5)), rim = (f, o) => Array.from({ length: N + 1 }, (_, i) => { const u = i / N * 6.283; return on(a + Math.cos(u) * s * f / k, t + Math.sin(u) * s * f * .82, o); });
    const c = on(a, t, 1.03), m = rim(.55, 1.025), e = rim(1, 1.015); for (let i = 0; i < N; i++) at.push(...c, ...m[i], ...m[i + 1], ...m[i], ...e[i], ...e[i + 1], ...m[i], ...e[i + 1], ...m[i + 1]); thread(p, rim(1, 1.02), R * .0042); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.computeVertexNormals(); p.add(g, color, 0, 0, 0);
}
// 소리 열매: 껍질이 한쪽으로 벌어져 속의 꿀빛이 보인다
const shell = once('shell', () => new THREE.SphereGeometry(1, 15, 9, Math.PI / 2 + .52, Math.PI * 2 - 1.04));
/** p 껍질이 들어갈 덩이, q 빛나는 덩이. gap 벌어진 쪽(라디안) */
export function fruit(p, q, x, y, z, r, { col = 0xb9785a, light = 0xffc766, gap = 0, vine = 0, cup = 0x8a9c62, side } = {}) {
  p.add(shell, col, x, y, z, r, r * 1.14, r, 0, gap, 0); (side || p).add(G.half(8), cup, x, y + r * .8, z, r * .52, r * .5, r * .52); q.add(G.ball(9), light, x, y, z, r * .9, r * 1.03, r * .9);
  if (vine > 0) p.rod(cup, x, y + r * 1.1, z, x + r * .3, y + vine * .5, z, .03 * (1 + r), 5).rod(cup, x + r * .3, y + vine * .5, z, x, y + vine, z, .03 * (1 + r), 5);
}
/** 도토리(크기 1쯤) */
export function acorn(p, x, y, z, s, { rx = 0, ry = 0, rz = 0, nut = 0xd9a062, cup = 0x9a7048 } = {}) { const e = new THREE.Euler(rx, ry, rz), v = (a, b, c2) => new THREE.Vector3(a * s, b * s, c2 * s).applyEuler(e), n = v(0, .42, 0), c = v(0, .66, 0), t = v(0, 1.0, 0), b = v(0, 0, 0); p.add(G.ball(11), nut, x + n.x, y + n.y, z + n.z, .34 * s, .44 * s, .34 * s, rx, ry, rz).add(G.ball(5), nut, x + b.x, y + b.y, z + b.z, .06 * s).add(G.half(11), cup, x + c.x, y + c.y, z + c.z, .39 * s, .3 * s, .39 * s, rx, ry, rz).add(G.cyl(.8, 1, 6), cup, x + t.x, y + t.y, z + t.z, .05 * s, .16 * s, .05 * s, rx, ry, rz); }
// 토끼풀: 우산만 한 잎 셋
const clover = (p, x, z, h, s, cols, seed) => { const a0 = seed * 1.7; p.rod(cols[1], x, 0, z, x + .06, h, z, .022, 5); for (let i = 0; i < 3; i++) { const a = a0 + i * 2.094; p.add(G.ball(9), cols[0], x + .06 + Math.cos(a) * s * .52, h + .02, z + Math.sin(a) * s * .52, s * .5, s * .07, s * .5, Math.sin(a) * .2, 0, -Math.cos(a) * .2).add(G.ball(6), cols[2], x + .06 + Math.cos(a) * s * .42, h + .02 + s * .06, z + Math.sin(a) * s * .42, s * .2, s * .025, s * .1, 0, -a, 0); } };
// 집보다 굵은 나무줄기. 뿌리가 땅을 움켜쥔다
const trunkG = once('trunk', () => new THREE.LatheGeometry([[2.1, -.1], [1.55, .5], [1.2, 1.6], [1.02, 4], [.94, 9], [.98, 16], [1.2, 24]].map(([a, b]) => new THREE.Vector2(a, b)), 14));
const trunk = (p, x, z, r, col, dark, seed) => { const q = rng(seed); p.add(trunkG, col, x, 0, z, r, 1, r, 0, q() * 6, (q() - .5) * .06); for (let i = 0; i < 5; i++) { const a = .4 + i * .55 + q() * .2; p.rod(dark, x + Math.cos(a) * r * 1.28, .9 + q(), z + Math.sin(a) * r * 1.28, x + Math.cos(a) * r * 1.02, 5 + q() * 5, z + Math.sin(a) * r * 1.02, .045 * r, 4); } };
function land(c, [base, dark, light], { z = 0, n = 40, area = 30, seed = 3, extra = null } = {}) {
  const gp = new Part(), r = rng(seed); gp.add(G.box(), base, 0, -.3, z, 160, .6, 120);
  for (let i = 0; i < n; i++) gp.add(G.disc(7), r() > .5 ? dark : light, (r() - .5) * area, .004 + i * .0003, z + (r() - .5) * area * .8 + 3, .4 + r() * .9, 1, .22 + r() * .4, 0, r() * 3);
  if (extra) extra(gp); return put(c, gp.mesh({ shadow: false, lift: .16 }));
}
const trail = (p, pts, w, cols, seed) => { const r = rng(seed); for (let k = 0; k < pts.length - 1; k++) { const [x1, z1] = pts[k], [x2, z2] = pts[k + 1], n = Math.max(2, Math.round(Math.hypot(x2 - x1, z2 - z1) / (w * .5))); for (let i = 0; i < n; i++) { const t = i / n; p.add(G.disc(10), cols[i % 3 ? 0 : 1], x1 + (x2 - x1) * t + (r() - .5) * .2, .014 + (i % 5) * .001, z1 + (z2 - z1) * t, w * (.5 + r() * .2), 1, w * .42, 0, r() * 3); } } };

// ---------- 첫 장면: 밤, 작은 문 앞 ----------
export function doorNight(c) {
  c.hooks.mood = tintOf('yard'); setPropAccent(0xe59a80, 0xa8b8e0);
  const r = rng(6);
  land(c, [0x86a98e, 0x76997f, 0x9dbd9c], { z: -2, n: 46, area: 26, seed: 8, extra: (gp) => trail(gp, [[.3, 9], [-.2, 4.5], [0, 1.5]], 1.25, [0xd8c3a4, 0xc8b092], 4) });
  const p = new Part(), g = new Part(), q = new Part();
  // 문이 선 둔덕과 둥근 디딤돌 둘
  p.add(G.half(20), 0x8fb296, 0, -.12, -2.45, 2.6, .78, 1.4).add(G.ball(12), 0xd8ccc0, 0, .1, -1.2, .74, .14, .28).add(G.ball(12), 0xcabcb0, .05, .28, -1.45, .68, .14, .27).add(G.ball(12), 0xd8ccc0, -.03, .46, -1.72, .72, .13, .27);
  // 할아버지가 앉은 둥근 나무 자리(윗면 .38)
  p.add(G.cyl(1, 1, 26), 0xe8c69a, 0, .335, .1, 1.3, .09, 1.08).add(G.cyl(1, .94, 26), 0xbf8d62, 0, .25, .1, 1.22, .1, 1.0); for (const [x, z] of [[-.85, .6], [.85, .6], [-.8, -.45], [.8, -.45]]) p.add(G.ball(8), 0xbf8d62, x, .12, z, .1, .16, .1);
  // 둘레: 둥근 덤불, 키 큰 풀, 밤에 핀 작은 꽃. 문 너머에는 아무것도 없다
  for (const [x, z, s] of [[-2.5, -2.3, 1.1], [2.7, -2.7, 1.2], [-3.4, -.2, .8], [3.3, .3, .8], [-5.5, -4, 1.7], [5.7, -4.6, 1.8]]) p.add(G.ball(10), 0x6f957f, x, .3 * s, z, .7 * s, .5 * s, .55 * s).add(G.ball(9), 0x82a88c, x + .45 * s, .24 * s, z + .16 * s, .45 * s, .36 * s, .4 * s);
  for (let i = 0; i < 70; i++) { const a = r() * 6.283, d = 1.9 + r() * 4, x = Math.cos(a) * d * 1.1, z = -1.4 + Math.sin(a) * d * .7; if (Math.abs(x) < 1.4 && z > -1.6) continue; grass(g, x, z, .4 + r() * .7, .6 + Math.round(r() * 2) * .3, r() * 6, [0x8fbb92, 0xa8cda0, 0x7ea888][i % 3], 2.4); }
  for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, x = s * (1.5 + r() * 2), z = -1.8 + r() * 2.6; p.rod(0x7ba487, x, 0, z, x, .2, z, .016, 4).add(G.ball(6), [0xfff0dc, 0xf6c4b4, 0xf8dc9c][i % 3], x, .23, z, .055, .04, .055); }
  put(c, p.mesh({ lift: .2 })); put(c, g.mesh({ lift: .5, side: THREE.DoubleSide, shadow: false }), true);
  // 멀리 둥근 언덕
  const far = new Part(); for (let i = 0; i < 6; i++) far.add(G.half(12), [0x7a86ac, 0x8b8eb4, 0x9c98bc][i % 3], -30 + i * 12 + r() * 5, -1, -26 - r() * 9, 11, 3.2 + r() * 2.4, 7); put(c, far.mesh({ shadow: false, lift: .3 }), true);
  const door = makeDoor({ look: 'first' }); door.position.set(0, .6, -2.1); c.live(door); c.hooks.door = door; c.light(0, 1.0, -1.35, 0xffc470, 5, 7);
  // 켜 둔 불: 자리 끝의 작은 등잔
  q.add(G.ball(12), 0xffd98a, -.86, .55, -.12, .105, .13, .105); const b = new Part().add(G.cyl(1, .8, 12), 0xc98f62, -.86, .415, -.12, .13, .07, .13).add(G.half(10), 0xe7c08e, -.86, .66, -.12, .085, .05, .085).add(G.torus(.12, 10), 0xe7c08e, -.86, .74, -.12, .05); put(c, b.mesh({ lift: .22 })); put(c, lit(q));
  const gl = softGlow(0xffc470, 1.5, .55); gl.position.set(-.86, .56, -.1); c.live(gl); c.light(-.8, .85, .2, 0xffcf8a, 5, 6);
}

// ---------- 첫째 세계: 나보다 큰 숲 ----------
const F = { moss: [0xa4bd76, 0x92ad69, 0xbccf8c], path: [0xe9cf9c, 0xdcbd86], blade: [0x86ad5e, 0x9dc06c, 0x739a58, 0xb5cd7c], bark: 0xb48a68, barkD: 0x95705a, far: [0xb09468, 0xbda276, 0xa58c66],
  caps: [[0xe08e62, 0xfbe0b8, 0xf6e4c8, 0xf9c79a], [0xc97f78, 0xf8d6c4, 0xf4dfcc, 0xe9aa9c], [0xe9b45c, 0xfdeac0, 0xf8e8cc, 0xf9d892], [0xa98bb0, 0xeedcea, 0xf0e2dc, 0xcab0d0]] };
// 장면마다 숲의 다른 자리다. flip 좌우, wall 풀숲이 다가선 정도, low 낮게 내려온 열매, ring 둘러앉은 작은 버섯, roof 머리 위를 덮은 큰 갓, beads 갓에 매단 불빛
const SPOT = {
  market_tent: { flip: 1, wall: 1, low: 0 }, market_lost: { flip: -1, wall: 3, low: 0 }, market_drum: { flip: 1, wall: 1, low: 0, ring: 1 }, market_errands: { flip: -1, wall: 1, low: 1 },
  market_strange: { flip: 1, wall: 1, low: 0, roof: 1 }, market_coin: { flip: -1, wall: 1, low: 3 }, market_broken: { flip: 1, wall: 2, low: 1 }, market_price: { flip: -1, wall: 1, low: 0, beads: 1 }, meet: { flip: 1, wall: 2, low: 1 },
};
// 장면마다의 눈. eye [자리, 바라보는 데]를 늘 보던 눈에 더하고, enter는 들어설 때 눈이 떠나오는 자리다(고를 것이 다 보이는지 시험이 본다)
const v3 = (a) => new THREE.Vector3(...a), low = [[0, -.5, .55], [0, .28, 0]];
const EYE = { market_tent: [...low, [-.6, -1.2, -1.4]], market_lost: [[.25, -.6, .5], [0, .3, 0], [2.4, -.9, 1.2]], market_drum: [[-.2, -.5, .55], [.05, .25, 0], [3.0, 1.0, -.6]], market_errands: [[.2, -.35, .55], [0, .2, 0], [-2.8, .4, .6]],
  market_strange: [...low, [0, 3.0, .8]], market_coin: [[.15, -.45, .6], [0, .3, 0], [.4, 2.6, -2.2]], market_broken: [[-.2, -.55, .45], [0, .22, 0], [-2.4, -1.0, -1.0]], market_price: [[.2, -.45, .55], [0, .28, 0], [2.6, 1.6, 0]] };
export function forest(c) {
  const { S, big: b } = c, id = (c.spec && c.spec.id) || '', K = SPOT[id] || SPOT.market_tent, f = K.flip, r = rng(5 + id.length * 3), zb = S.center_far.z, tall = S.home.z < 5, hx = Math.abs(S.right_far.x);
  c.hooks.mood = tintOf('market'); setPropAccent(0xe59a6a, 0x9cbf84); c.hooks.prop = (p) => forestProp(id, p); const E = EYE[id]; if (E) { c.hooks.eye = { pos: v3(E[0]), look: v3(E[1]) }; c.hooks.enter = v3(E[2]); }
  land(c, F.moss, { z: zb + 2, n: 52, area: 30, seed: 5 + id.length, extra: (gp) => { trail(gp, [[0, S.home.z + 4], [0, S.home.z - .6], [f * .5, zb + 1.5], [f * 2.6, zb - 6], [f * 1, zb - 15]], 1.5, F.path, 3);
    for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1; gp.add(G.half(9), F.moss[i % 3], s * (hx + 2.6 + r() * 6), -.08, zb + 5 - r() * 12, .8 + r() * 1.2, .3 + r() * .5, .7 + r() * .8); } } });
  const p = new Part(), g = new Part(), q = new Part(), near = new Part(), far = new Part();
  // 1) 멀리: 집보다 굵은 나무줄기들이 꿀빛 안개 속으로 겹쳐 선다
  for (const [x, z, w] of [[-7.6, -11, 1.25], [-3.4, -17, 1.2], [4.9, -14, 1.35], [9.8, -11.5, 1.3], [-12.5, -19, 1.7], [13.5, -20, 1.8], [1.2, -23, 1.3], [-6.4, -25, 1.4], [7.6, -26, 1.5]]) trunk(far, f * x, zb + z, w, F.far[(Math.abs(x * 3) | 0) % 3], 0x8f7652, 7 + x);
  for (let i = 0; i < 15; i++) far.add(G.ball(10), [0xa9bd78, 0xbccb88, 0x98b070][i % 3], -21 + i * 3 + r() * 2, 11.5 + r() * 3.5, zb - 15 - r() * 9, 3.2 + r() * 1.6, 1.6 + r() * .9, 2.4); // 우듬지
  put(c, far.mesh({ shadow: false, lift: .3 }), true);
  // 2) 집채만 한 버섯. 갓 밑의 주름이 올려다보인다
  const M = [[f * (hx + 2.0), zb - 2.6, 5.6, 2.9, 0, .05], [-f * (hx + 2.6), zb - 4.6, 7.4, 3.5, 1, -.05], [f * 1.2, zb - 8.8, 6.2, 3.1, 2, .03], [-f * (hx + 1.1), zb - .6, 2.5, 1.35, 3, .09], [f * (hx + 4.6), zb - 7.5, 9, 4, 1, -.04]];
  if (K.roof) M.push([-f * 1.5, zb - 3.6, 5.0, 4.0, 0, .02]);
  M.forEach(([x, z, h, w, k, lean], i) => mushroom(p, x, z, h, w, F.caps[k], { seed: i + 1 + id.length, lean: lean * f, gills: i < 3 || i > 4 }));
  for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, x = s * (hx + .9 + r() * 2.4), z = zb + 2.6 - r() * 6; mushroom(p, x, z, .35 + r() * .6, .24 + r() * .24, F.caps[(i + 1) % 4], { seed: 20 + i, lean: (r() - .5) * .3, gills: false }); }
  if (K.ring) for (let i = 0; i < 6; i++) { const a = Math.PI * (.12 + i * .152); mushroom(p, Math.cos(a) * 3.1, zb - .7 - Math.sin(a) * 1.7, .34, .36, F.caps[i % 4], { seed: 40 + i, gills: false }); }
  // 3) 풀: 나무만 한 풀잎이 양옆에서 휘어 들어온다. 한가운데는 비워 둔다
  const nb = 34 + K.wall * 9; for (let i = 0; i < nb; i++) { const s = i % 2 ? 1 : -1, k = r(), z = zb + 3.2 - k * 11, x = s * (hx + 1.5 - (K.wall - 1) * .16 + r() * 4.2 + k * .8), h = 3.4 + r() * 4.6 + (K.wall > 2 ? 1.2 : 0); grass(g, x, z, h, [.55, .85, 1.2][i % 3], s > 0 ? Math.PI + (r() - .5) * 1.6 : (r() - .5) * 1.6, F.blade[i % 4], 1.05); }
  for (let i = 0; i < 40; i++) { const s = i % 2 ? 1 : -1, x = s * (hx * .9 + .5 + r() * 3.4), z = zb + 4.4 - r() * 8; grass(g, x, z, .5 + r() * 1.0, [.6, 1, 1.4][i % 3], r() * 6, F.blade[(i + 1) % 4], 1.6); }
  put(c, g.mesh({ lift: .2, side: THREE.DoubleSide, shadow: false }), true);
  // 화면 맨 앞: 눈이 풀숲 사이에 있다(가장자리만)
  const hz = S.home.z; for (const [s, dz, h, bend, dx] of [[-1, 1.1, 3.0, .7, .25], [-1, .2, 2.0, 1.2, .5], [1, .9, 2.4, 1.0, .25], [1, -.1, 3.6, .6, .6]]) grass(near, s * ((tall ? 1.4 : 2.9) + dx), hz + dz, h, bend, s > 0 ? Math.PI - .35 : .35, F.blade[(h * 10 | 0) % 4], .95);
  const nm = near.mesh({ lift: .2, side: THREE.DoubleSide, shadow: false, receive: false }); c.hooks.nearGrass = nm; put(c, nm, true);
  // 4) 토끼풀과 떨어진 도토리: 이 숲에서는 작은 것들
  for (const [x, z, h, s, k] of [[f * (hx + 1.3), zb + 3.4, 1.15, .8, 1], [f * (hx + 2.2), zb + 2.5, .8, .62, 2], [-f * (hx + 1.6), zb + 3.0, .95, .7, 3], [-f * (hx + 2.7), zb + 1.6, 1.35, .85, 4]]) clover(p, x, z, h, s, [0x8fb868, 0x86ad5e, 0xc4d89a], k);
  acorn(p, f * (hx + 1.75), .34, zb + 1.9, 1.05, { rz: f * 1.35, ry: .4 }); acorn(p, -f * (hx + 2.3), .0, zb + 1.2, .8, { rz: f * .2 });
  // 5) 가지마다 달린 소리 열매. 가지는 화면 위 저 멀리에서 건너온다
  const Bz = zb - 5.2, limb = (pts, rad) => { for (let i = 0; i < pts.length - 1; i++) p.rod(F.bark, ...pts[i], ...pts[i + 1], rad * (1 - i / pts.length * .5), 7); };
  limb([[-f * 11, 9.6, Bz - 2], [-f * 6, 8.2, Bz - .6], [-f * 2.4, 7.9, Bz], [f * .8, 7.2, Bz + .3], [f * 2.6, 7.4, Bz + .4]], .3); limb([[f * 11, 11, Bz - 5], [f * 5, 9.4, Bz - 4], [f * 0, 9.0, Bz - 3.4], [-f * 3.4, 8.2, Bz - 3]], .26);
  for (let i = 0; i < 16; i++) { const x = f * (-7.4 + i * .72 + (r() - .5) * .3), z = Bz + (r() - .5) * .8; p.add(G.ball(7), F.blade[i % 4], x, 8.2 - (i / 16) * .7 + (r() - .3) * .5, z, .55 + r() * .3, .12, .3, r() - .5, r() * 6, (r() - .5) * .8); }
  const HANG = [[-3.0, 5.6, 0, .56, 2.2], [-1.5, 6.4, .2, .4, 1.5], [.3, 5.3, .3, .5, 1.9], [1.7, 6.2, .3, .36, 1.1], [2.5, 5.2, .4, .46, 2.1], [-4.4, 6.5, -.4, .46, 1.5], [-.9, 6.9, -3.3, .5, 2.1], [2.0, 7.0, -3.6, .56, 2.3], [-2.6, 6.6, -3.1, .42, 1.8]];
  HANG.forEach(([x, y, z, rad, v], i) => fruit(p, q, f * x, y, Bz + z, rad, { gap: (r() - .5) * 1.1, vine: v, col: [0xb9785a, 0xa96a62, 0xc08a58][i % 3], light: [0xffc766, 0xffd686, 0xffb85c][i % 3] }));
  for (let i = 0; i < K.low; i++) fruit(p, q, (i % 2 ? 1 : -1) * f * (hx * .62 + i * .5), 3.1 + i * .3, zb - 2.2 - i * .6, .3, { gap: (r() - .5) * .8, vine: 15, col: 0xb9785a }); // 손이 닿을 듯 내려온 열매
  if (K.beads) for (let i = 0; i < 9; i++) { const a = .5 + i * .27, R0 = 2.75; q.add(G.ball(7), 0xffd686, f * (hx + 2.0) - f * Math.cos(a) * R0, 4.7 - (i % 3) * .22, zb - 2.6 + Math.sin(a) * R0, .1, .13, .1); }
  put(c, p.mesh({ lift: .21 })); const lm = lit(q); put(c, lm, true);
  for (const i of [0, 2, 4]) { const [x, y, z, rad] = HANG[i], s = softGlow(0xffc766, rad * 5.5, .34); s.position.set(f * x, y, Bz + z + .4); s.userData.noBlock = true; c.live(s); }
  c.light(f * .3, 3.4, zb - 2.4, 0xffcf86, 5, 9);
}
