// 넷째 세계 「자라는 산」의 무대. 늦은 오후, 산 하나를 통째로 지고 걷는 큰 거북과 그 산에 난 계단. 부르는 표는 worlds.js.
// 물음마다 큰 것 하나가 다르다: 산을 진 거북 / 나보다 큰 등짐 / 산비탈과 구름 샛길 / 쌓다 만 돌탑 / 잎 지는 큰 나무와 계단 / 걸어온 집 / 천을 덮는 산.
// 하늘과 소품은 worlds.js가 먼저 걸어 둔다. 뒤 절반의 도구(surf·soil·view·climb·cloud·star)는 places-ferry.js도 가져다 쓴다.
import { THREE, rng } from './kit.js';
import { Part, G, INK } from './look.js';
import { put, lit, two, hills } from './places-pen.js';
import { tintOf } from './tints.js';
import { thread } from './places-forest.js';
import { softGlow } from './props-bright.js';
import { PAPER, tele } from './pen.js';

/** 낮게 걸린 큰 해, 모래빛 하늘. phase를 낮춰 때가 바뀌어도 늦은 오후가 남는다 */
export const TINT = { top: 0xeaa286, mid: 0xf6dfae, hor: 0xffe6b4, fog: 0xf8e6c0, sun: 0xffe2b0, sunDir: [-6.5, 4.2, 4], hemiSky: 0xfff0d4, hemiGround: 0xdccf9c, ridge: [0xd8b684, 0xe6cb98, 0xf0dcb0], shade: 0xd8b0a0, light: 0xfff6e2, discPos: [-.1, .2, -1], discSize: .062, phase: .12, lamp: .5, ui: '206,150,84' };

const BRICK = 0xb8553c, OCHRE = 0xd0a055, GREEN = 0x86ad5e, PALE = 0xc6d199, WOOD = 0xc9a47c, STONE = 0xdccb9c, SKIN = 0x9dba78, STRAW = 0xe6c886;

// ---------- 두 세계가 함께 쓰는 도구 ----------
/** 값 둘(u, v)로 자리를 주는 겉면을 고운 판으로. 앞면은 v×u 쪽이다 */
export function surf(f, u0, u1, v0, v1, nu, nv) {
  const at = (i, j) => new THREE.Vector3(...f(u0 + (u1 - u0) * i / nu, v0 + (v1 - v0) * j / nv)), e = .002, nrm = (i, j) => { const u = u0 + (u1 - u0) * i / nu, v = v0 + (v1 - v0) * j / nv, q = new THREE.Vector3(...f(u, v)), du = new THREE.Vector3(...f(u + e, v)).sub(q), dv = new THREE.Vector3(...f(u, v + e)).sub(q); if (du.lengthSq() < 1e-14) du.copy(q).sub(new THREE.Vector3(...f(u - e, v))); if (dv.lengthSq() < 1e-14) dv.copy(q).sub(new THREE.Vector3(...f(u, v - e))); /* 끝에서 멈추는 면(강의 끝)은 안쪽으로 재서 방향이 비지 않게 */ return dv.cross(du).normalize(); };
  const P = [], N = [], V = [], M = []; for (let i = 0; i <= nu; i++) { V.push([]); M.push([]); for (let j = 0; j <= nv; j++) { V[i].push(at(i, j)); M[i].push(nrm(i, j)); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) { P.push(...V[i + a][j + b].toArray()); N.push(...M[i + a][j + b].toArray()); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}
/** 땅: 물감 한 번, 펜으로 그은 풀 몇 포기. dome이면 둥근 마루 */
export function soil(c, { col = PALE, seed = 3, z = -1, tufts = 12, keep = 1.6, wide = 7, dome = 0, R = 16 } = {}) {
  const p = new Part(), g = new Part(), r = rng(seed); if (dome) p.add(new THREE.SphereGeometry(R, 56, 22, 0, 6.2832, 0, .95).toNonIndexed(), col, 0, dome - R, 0); else for (let i = 1; i < 14; i++) p.add(new THREE.RingGeometry(i * 4 - 4, i * 4, 44, 1).rotateX(-Math.PI / 2).toNonIndexed(), col, 0, 0, 0);
  const Y = (x, q) => (dome ? dome - R + Math.sqrt(Math.max(0, R * R - x * x - q * q)) : 0); put(c, p.mesh({ shadow: false, lift: .2 }));
  for (let i = 0; i < tufts; i++) { const x = (r() - .5) * wide * 2, q = z + 4 - r() * 13; if (Math.abs(x) < keep) continue; for (let k = 0; k < 5; k++) { const a = (k - 2) * .34, h = .15 + r() * .1; thread(g, [[x + (k - 2) * .02, Y(x, q), q], [x + Math.sin(a) * h, Y(x, q) + Math.cos(a) * h, q]], .0065); } }
  if (tufts) put(c, g.mesh(two));
}
/** 장면마다의 눈: { ly 보는 높이, up 눈이 그보다 높은 만큼, back 뒤로, lx 보는 옆, dx 눈이 옆으로 비킨 만큼, k 당기는 정도 }. p 세로, l 가로 */
export const view = (c, p, l, enter) => { const T = c.S.home.z < 2, v = T ? p : l, K = T ? [.112, .118] : [.17, .172]; if (v.sun) c.hooks.mood = { ...c.hooks.mood, discPos: [v.sun[0] - K[0] * (v.dx || 0), v.sun[1] - K[1] * v.up, -1], discSize: v.sun[2] ?? c.hooks.mood.discSize }; c.hooks.eye = { make: (B, st) => { const q = { lx: 0, dx: 0, k: 2.2, ...(st.portrait ? p : l) }, look = new THREE.Vector3(q.lx, q.ly, -2.5); return tele({ look, pos: new THREE.Vector3(q.lx + q.dx, q.ly + q.up, B.pos.z + q.back), fov: B.fov }, q.k); } }; if (enter) c.hooks.enter = new THREE.Vector3(...enter); };
/** 길 위의 높이를 따라 주인공이 오르내린다. h(x, z)가 0보다 클 때만 만진다(앉은 높이는 그대로) */
export const climb = (c, h) => { c.hooks.dress = ({ st }) => { for (const a of [st.player, ...st.companions]) { const up = a.update; a.update = (dt, t, still) => { const p = a.root.position, y0 = a.onStep || 0; if (y0 && Math.abs(p.y - y0) < 1e-6) p.y = 0; up(dt, t, still); const y = Math.max(0, h(p.x, p.z)); if (y > 0) p.y = y; a.onStep = y; }; } }; };
/** 뭉게구름 하나. 바닥은 평평하다 */
export function cloud(p, x, y, z, s, seed = 1, n = 4, col = PAPER) { const r = rng(seed * 31 + 7), W = n * .36; for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, k = (1 - u * u * .42) * (.86 + r() * .22); p.add(G.half(12), col, x + u * W * s, y, z + (i % 2) * .22 * s, .74 * k * s, .8 * k * s, .5 * k * s); } }
/** 다섯 모난 별(이쪽을 본다) */
const STAR = (() => { let g = null; return () => { if (!g) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .48 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); g = new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }); g.translate(0, 0, -.15); g = g.index ? g.toNonIndexed() : g; } return g; }; })();
export const star = (p, x, y, z, s, rz = 0, col = 0xffd070) => p.add(STAR(), col, x, y, z, s, s, s, 0, 0, rz);
/** 불 하나: 빛나는 알과 그 둘레의 노란 번짐 */
export const glowAt = (c, x, y, z, size, op = 1) => { const s = softGlow(0xffc766, size, op); s.position.set(x, y, z); s.userData.noBlock = true; return c.live(s); };

/** 긴 줄 하나를 한 관으로(막대를 이어 붙이는 것보다 삼각형이 훨씬 적다) */
export const tube = (p, pts, r, col, n = 6) => { const C = new THREE.CurvePath(), V = pts.map((a) => new THREE.Vector3(...a)); for (let i = 1; i < V.length; i++) C.add(new THREE.LineCurve3(V[i - 1], V[i])); return p.add(new THREE.TubeGeometry(C, pts.length - 1, r, n, false).toNonIndexed(), col, 0, 0, 0); };
/** 움직이는 것을 세운다. 움직임을 줄인 기기에서도 첫 자리에 있도록 한 번 놓아 준다 */
export const drift = (c, o) => { o.userData.tick(0); put(c, o); return o; };

// ---------- 산과 거북 ----------
/** 둥근 산. 돌려주는 함수 at(도는 각, 0~1 높이)는 겉의 자리다. bands [[아래, 위, 색]…], pow가 작을수록 봉우리가 둥글다 */
export function peak(p, { x = 0, y = 0, z = 0, r = 3, h = 6, seed = 1, pow = .72, wob = .1, lean = 0, flat = .8, bands = [[0, .5, GREEN], [.5, .82, OCHRE], [.82, 1, PAPER]], n = 30 }) {
  const f = (a, t) => { const w = Math.sin(a * 3 + seed) * .5 + Math.sin(a * 5 + seed * 2.1 + t * 3) * .34 + Math.sin(a * 8 + seed * 1.3) * .16, R = r * Math.pow(Math.max(0, 1 - t), pow) * (1 + wob * w * (1 - t * .4)); return [x + Math.cos(a) * R + lean * t * t, y + h * t, z + Math.sin(a) * R * flat]; };
  const edge = (a, t) => t <= 0 || t >= 1 ? t : t + Math.sin(a * 6 + seed) * .022 + Math.sin(a * 11 + seed * 3) * .014; // 물감 사이의 금은 손으로 그은 듯 구불거린다
  for (const [t0, t1, col] of bands) p.add(surf((a, k) => f(a, edge(a, t0) + (edge(a, t1) - edge(a, t0)) * k), 0, 6.2832, 0, .9995, n, Math.max(3, Math.round((t1 - t0) * 14))), col);
  for (const [t0] of bands) if (t0 > 0) thread(p, Array.from({ length: 23 }, (_, i) => { const a = .06 + i / 22 * 3.02, q = f(a, edge(a, t0)); return [q[0], q[1], q[2] + r * .012]; }), r * .0052); // 물감이 없는 그림에서도 갈리는 데가 보이게
  return f;
}
/** 산비탈의 결: 펜으로 내리그은 짧은 줄 */
function strokes(p, f, list, w = .02) { for (const [a, t0, t1, d = .08] of list) { const pts = []; for (let i = 0; i <= 4; i++) { const t = t0 + (t1 - t0) * i / 4, q = f(a + d * Math.sin(i * 1.3), t); pts.push([q[0], q[1] + .01, q[2] + .03]); } thread(p, pts, w); } }
/** 비탈을 갈지자로 오르는 계단. turns번 꺾는다 */
function zig(p, q, f, { t0 = .02, t1 = .86, turns = 4, a0 = .75, a1 = 2.4, n = 64, w = .5, lamps = 0 } = {}) {
  const rail = [];   for (let i = 0; i < n; i++) { const s = i / n, k = s * turns, m = Math.floor(k), u = k - m, a = m % 2 ? a1 + (a0 - a1) * u : a0 + (a1 - a0) * u, t = t0 + (t1 - t0) * s, [x, y, z] = f(a, t), sz = w * (1 - t * .5); rail.push([x + Math.cos(a) * sz * .7, y - .02, z + Math.sin(a) * sz * .72]); p.add(G.box(), PAPER, x + Math.cos(a) * sz * .25, y + .03, z + Math.sin(a) * sz * .25, sz * .82, .1 + sz * .16, sz * .8, 0, -a, 0); if (lamps && q && i % lamps === lamps - 3) q.add(G.ball(6), 0xffd070, x + Math.cos(a) * sz * .7, y + sz * .75, z + Math.sin(a) * sz * .7 + .1, sz * .2); }
  thread(p, rail, w * .032);
}
/** 작은 나무: 둥근 잎 하나와 줄기 */
export const bushTree = (p, x, y, z, s, col = GREEN) => p.rod(WOOD, x, y - .05, z, x, y + s * .8, z, s * .06, 5).add(G.ball(10), col, x, y + s * 1.05, z, s * .42, s * .5, s * .4);
/** 거북 얼굴: 둥글고 순하다. shut이면 눈을 감고 잔다. 앞(+z)을 본다 */
export function turtleHead({ shut = false } = {}) {
  const g = new THREE.Group(), p = new Part(), e = new Part(); p.add(G.ball(22), SKIN, 0, 0, 0, 1, .9, .92).add(G.ball(16), 0xe9e2c0, 0, -.3, .5, .66, .42, .52);
  for (const s of [-1, 1]) { thread(p, [[s * .07, -.13, 1.005], [s * .1, -.15, 1.0]], .02); if (shut) thread(p, Array.from({ length: 6 }, (_, i) => { const u = i / 5 * 2 - 1; return [s * .5 + u * .17, .1 - (1 - u * u) * .09, .8 + (1 - Math.abs(s * .5 + u * .17)) * .05]; }), .022); else e.add(G.ball(12), INK, s * .5, .1, .76, .1, .135, .06).add(G.ball(6), PAPER, s * .5 + .035, .155, .81, .033); }
  thread(p, Array.from({ length: 9 }, (_, i) => { const u = i / 8 * 2 - 1; return [u * .3, -.36 - (1 - u * u) * .1, 1.0 - u * u * .06]; }), .02); // 웃는 입
  g.add(p.mesh({ lift: .22, shadow: false })); if (!shut) { const m = e.mesh({ lift: .3, shadow: false }); g.add(m); m.userData.tick = (t) => { const k = t % 5.2; m.scale.y = k > 4.9 ? .15 : 1; m.position.y = k > 4.9 ? .1 : 0; }; } return g;
}
/** 산을 지고 걷는 거북(옆모습, 머리는 dir 쪽). 등딱지 가운데 바닥이 0이고 너비는 8 남짓이다 */
function turtle({ dir = 1, h = 8.4, slim = 1 } = {}) {
  const g = new THREE.Group(), p = new Part(), q = new Part(), X = 4.1 * slim, top = 2.9;
  p.add(G.half(30), BRICK, 0, 1.15, 0, X, 1.9, 2.7).add(G.cyl(1, .93, 30), 0xe8d2a0, 0, 1.05, 0, X * 1.06, .42, 2.85).add(G.half(22), 0xe9e2c0, 0, .86, 0, X * .9, .55, 2.4, Math.PI);
  const sh = (a, k, o = 1.012) => [Math.cos(a) * k * X * o, 1.15 + Math.sqrt(Math.max(0, 1 - k * k)) * 1.9 * o, Math.sin(a) * k * 2.7 * o]; for (let i = 0; i < 7; i++) { const a = .1 + i * .49; thread(p, [.985, .93, .85, .74].map((k) => sh(a, k)), .024); if (i < 6) thread(p, [0, .25, .5, .75, 1].map((u) => sh(a + .49 * u, .86 + Math.sin(u * 3.1416) * .025)), .024); } // 등딱지의 금
  const f = peak(p, { y: top - .62, r: 3.0 * slim, h, seed: 2, pow: .74, wob: .09, lean: -dir * .3, flat: .72, bands: [[0, .46, GREEN], [.46, .8, OCHRE], [.8, 1, PAPER]] });
  strokes(p, f, [[.55, .5, .7], [1.1, .82, .94], [1.9, .56, .76], [2.6, .3, .5], [2.2, .84, .95], [1.35, .12, .26], [.3, .16, .34]]); zig(p, q, f, { lamps: 9 });
  for (const [a, t, s] of [[.42, .06, 1.0], [.8, .24, .8], [2.75, .1, 1.1], [2.35, .3, .75], [1.6, .07, .7], [1.2, .42, .6], [2.8, .38, .6]]) { const [x, y, z] = f(a, t); bushTree(p, x, y - .06, z + .1, s, a * 10 % 2 > 1 ? 0x9cbf74 : GREEN); }
  g.add(p.mesh({ lift: .21, shadow: false })); const L = lit(q); g.add(L);
  for (const k of [0, 1]) { const l = new Part(); for (const [x, z] of k ? [[2.5, 1.5], [-2.5, -1.4]] : [[-2.5, 1.5], [2.5, -1.4]]) { l.add(G.cyl(.92, 1.08, 14), SKIN, x * slim, .3, z, .72, 1.7, .66).add(G.ball(14), SKIN, x * slim + dir * .14, -.5, z + .06, .86, .4, .78); for (const s of [-1, 0, 1]) l.add(G.ball(7), 0xf0e8cc, x * slim + dir * .45 + s * .24, -.6, z + .66, .13, .15, .1); } const m = l.mesh({ lift: .2, shadow: false }); m.userData.tick = (t) => { const w = Math.sin(t * .7 + k * Math.PI); m.position.set(dir * w * .16, Math.max(0, Math.cos(t * .7 + k * Math.PI)) * .16, 0); }; g.add(m); } // 다리는 둘씩 번갈아 천천히
  const n = new Part().add(G.ball(12), SKIN, dir * X * .98, 1.12, .3, .95, .66, .7).rod(SKIN, dir * X * .95, 1.1, .3, dir * (X + .75), 1.6, .55, .55, 12); g.add(n.mesh({ lift: .2, shadow: false }));
  const hd = turtleHead(); hd.scale.setScalar(1.12); hd.position.set(dir * (X + 1.0), 2.15, .8); hd.rotation.y = dir * .5; hd.userData.tick = (t) => { hd.rotation.z = Math.sin(t * .7) * .035; hd.position.y = 2.15 + Math.sin(t * 1.4) * .05; }; bushTree(p, 0, 0, 0, 0); g.add(hd);
  g.userData.tick = (t) => { g.position.y = (g.userData.y0 || 0) + Math.sin(t * 1.4) * .06; g.rotation.z = Math.sin(t * .7) * .008; }; return g;
}
/** 앞으로 곧게 오르는 돌계단. 바닥의 앞 끝이 (x, z)이고 뒤로 가며 오른다. 돌려주는 함수는 그 위의 높이 */
function flight(p, x, z, { n = 12, w = 2.2, rise = .3, run = .55, turn = 0, w1 = w, col = STONE, seed = 2 } = {}) {
  const r = rng(seed), C = []; let X = x; for (let i = 0; i < n; i++) { const W = w + (w1 - w) * i / n, Z = z - (i + .5) * run; X = x + turn * i * i * .02 + turn * i * .1; C.push([X, Z, W]); const y = rise * (i + 1); const T2 = Math.min(y, rise * 2.4), dx = (r() - .5) * .1, ww = W + (r() - .5) * .14; p.add(G.box(), col, X + dx, y - T2 / 2, Z, ww, T2, run * 1.02).add(G.box(), PAPER, X + dx, y, Z + .03, ww + .08, rise * .2, run * 1.1); thread(p, [[X + dx - ww / 2, y - rise * .12, Z + run * .59], [X + dx - ww * .1, y - rise * .1 + (r() - .5) * .02, Z + run * .6], [X + dx + ww / 2, y - rise * .12, Z + run * .59]], .014 + W * .002); }
  return (px, pz) => { const i = Math.floor((z - pz) / run); return i < 0 || i >= n || Math.abs(px - C[i][0]) > C[i][2] / 2 + .5 ? 0 : rise * (i + 1); };
}
/** 산비탈이 화면 한쪽을 비스듬히 막는다. side 쪽으로 높아진다 */
const slope = (p, side, x, z, r, h, o = {}) => peak(p, { x: side * x, z, r, h, seed: 4, pow: .82, wob: .07, flat: .55, bands: [[0, .42, GREEN], [.42, .8, OCHRE], [.8, 1, PAPER]], ...o });

// ---------- 물음마다의 자리 ----------
const SET = {
  // 거북이 산을 지고 걷는다. 등으로 오르는 계단이 앞까지 내려와 있다
  stairs_pace(c, T) {
    soil(c, { seed: 6, z: -6, tufts: 12, keep: 1.2 }); const t = turtle({ dir: 1, h: T ? 9.4 : 6.4, slim: T ? .86 : 1.1 }); t.userData.y0 = 1.1; t.position.set(T ? -1.3 : 1.2, 1.1, T ? -17 : -16); c.live(t);
    const p = new Part(), h = flight(p, T ? -.1 : -.4, c.S.center_far.z + .6, { n: 9, w: 1.7, w1: 1.3, rise: .3, run: .52, turn: -.2 }); c.live(p.mesh({ lift: .22, shadow: false })); climb(c, h);
    const q = new Part(); cloud(q, T ? 4.0 : 11, T ? 11.2 : 9, -26, 1.7, 3); cloud(q, T ? -5.6 : -11, T ? 14.5 : 8.5, -30, 1.5, 5, 4); put(c, q.mesh({ shadow: false, lift: .3 }));
    view(c, { ly: 3.9, up: 1.9, back: 6.8, sun: [.14, .3] }, { ly: 3.0, up: 1.9, back: 5.6, sun: [-.38, .28] }, [-1.6, -.6, -1.2]);
  },
  // 나보다 큰 등짐. 계단은 오른쪽 위로 사라진다
  stairs_load(c, T) {
    const { S } = c; S.left_near.set(T ? -1.75 : -3.3, 0, T ? -3.2 : -1.6); S.right_near.set(T ? 1.35 : 2.4, 0, T ? -1.5 : -.2); S.center_far.set(T ? 1.35 : 2.0, 0, -8.6); soil(c, { seed: 9, z: -4, tufts: 10, keep: 1.4 });
    const p = new Part(), h = flight(p, S.center_far.x + .2, -9.4, { n: 24, w: 2.5, w1: 1.5, rise: .42, run: .5, turn: T ? .5 : .62, seed: 5 }); c.live(p.mesh({ lift: .22, shadow: false })); climb(c, h);
    const m = new Part(), f = slope(m, 1, T ? 7.5 : 12, -21, 7, T ? 15 : 12, { seed: 7 }); strokes(m, f, [[2.0, .5, .66], [2.5, .3, .46], [1.7, .2, .34]], .03); const q = new Part(); cloud(q, T ? -4.4 : -9, T ? 13 : 8, -26, 1.6, 4); m.add(G.ball(1 + 5), PAPER, 0, -9, 0, .01); put(c, m.mesh({ shadow: false, lift: .24 })); put(c, q.mesh({ shadow: false, lift: .3 }));
    view(c, { ly: 4.5, up: .9, back: 6.6, dx: -1.2, sun: [-.02, .27] }, { ly: 3.1, up: 1.2, back: 5.4, dx: -1.6, sun: [.1, .3] }, [1.8, -.4, -1.6]);
  },
  // 갈림길: 오른쪽은 발에 익은 돌계단과 산비탈, 왼쪽은 하늘로 감아 도는 구름
  stairs_side(c, T) {
    const { S } = c; S.center_near.set(T ? .5 : .2, 0, T ? -3.4 : -.8); S.left_far.set(T ? -1.9 : -4.2, 0, -7.4); S.right_far.set(T ? 2.5 : 3.9, 0, -7.2); c.hooks.noPath = true; soil(c, { seed: 12, z: -5, tufts: 9, keep: 1.8 });
    const p = new Part(), h = flight(p, S.right_far.x, -7.4, { n: 17, w: 2.1, w1: 1.6, rise: .46, run: .5, turn: T ? .22 : .42, seed: 8 }); c.live(p.mesh({ lift: .22, shadow: false })); climb(c, h);
    const m = new Part(), f = slope(m, 1, T ? 6.8 : 9.6, -17.5, 5.6, T ? 14.5 : 11.5, { seed: 3, wob: .1 }); strokes(m, f, [[2.3, .36, .52], [2.0, .6, .76], [1.7, .28, .4]], .03); for (const [a, t, s] of [[2.6, .2, 1.3], [2.9, .34, 1.0], [2.4, .08, 1.2]]) { const [x, y, z] = f(a, t); bushTree(m, x, y, z + .2, s); } put(c, m.mesh({ shadow: false, lift: .22 }));
    const q = new Part(), N = 11; for (let i = 0; i < N; i++) { const u = i / (N - 1), a = u * 5.4, R = (T ? 1.5 : 2.6) * (1 - u * .35); cloud(q, S.left_far.x - (T ? .1 : 1) + Math.sin(a) * R, -.1 + u * u * (T ? 12.5 : 8.5) + u * 1.4, -7.6 - u * 11, 1.25 - u * .35, i + 2, 4); } put(c, q.mesh({ shadow: false, lift: .3 }));
    view(c, { ly: 4.1, up: 2.8, back: 6.8, dx: .8, sun: [.06, .25, .05] }, { ly: 3.0, up: 2.4, back: 5.4, dx: 1, sun: [.02, .28, .05] }, [-2.6, .8, -1.0]);
  },
  // 산마루. 쌓다 만 돌탑과 큰 해, 발밑은 구름바다
  stairs_cairn(c, T) {
    const { S } = c; S.right_far.set(T ? 1.35 : 3.4, 0, -6.2); S.left_near.set(T ? -1.45 : -2.7, 0, T ? -1.4 : 0); S.center_near.set(T ? .35 : .4, 0, T ? -3.2 : -1.6); soil(c, { col: STRAW, seed: 15, z: -3, tufts: 9, keep: 1.7, wide: 5 }); const q = new Part(), r = rng(4); for (let i = 0; i < 15; i++) { const u = i / 14 * 2 - 1; cloud(q, u * (T ? 8 : 18) + r() * .6, 1.1 + r() * .7 - (i % 2) * .8, -14 - (i % 3) * 2.4, 1.5 + r() * .7, i + 3, 4); } put(c, q.mesh({ shadow: false, lift: .3 }));
    const m = new Part(); peak(m, { x: T ? -5.6 : -12, y: -.6, z: -27, r: 2.6, h: 5.2, seed: 5, bands: [[0, .7, OCHRE], [.7, 1, PAPER]], n: 20 }); put(c, m.mesh({ shadow: false, lift: .24 }));
    // 먼저 온 이가 쌓아 둔 아래쪽: 넓적한 돌 셋
    const b = new Part(); for (const [y, w, a] of [[.3, 1.75, .1], [.92, 1.45, .7], [1.5, 1.2, 1.4]]) b.add(G.ball(16), STONE, S.right_far.x, y, S.right_far.z - .1, w, .36, w * .72, 0, a, (a - .7) * .06); c.live(b.mesh({ lift: .22, shadow: false }));
    view(c, { ly: 3.3, up: .7, back: 6.0, dx: -1.6, sun: [-.1, .17, .13] }, { ly: 2.6, up: .8, back: 5.2, dx: -2, sun: [-.22, .16, .14] }, [1.2, 1.6, -1.4]);
  },
  // 잎 지는 큰 나무가 계단 위로 휘어 있다
  stairs_lamps(c, T) {
    const { S } = c; S.right_far.set(T ? 2.15 : 3.6, 0, -6.4); S.center_near.set(T ? .5 : .6, 0, T ? -2.9 : -1.4); S.left_near.set(T ? -1.5 : -2.6, 0, T ? -1.2 : 0); soil(c, { seed: 18, z: -5, tufts: 9, keep: 1.9 });
    const p = new Part(), h = flight(p, T ? .3 : .6, -8.0, { n: 22, w: T ? 3.0 : 4.2, w1: 1.9, rise: T ? .46 : .36, run: .55, turn: .05, seed: 3 }), r = rng(8), L = [OCHRE, BRICK, 0xdca860]; climb(c, h);
    for (let i = 0; i < 26; i++) { const s = Math.floor(r() * 9), x = (T ? .3 : .6) + (r() - .5) * 2.4; p.add(G.ball(6), L[i % 3], x, h(x, -8.1 - s * .55) + .07, -8.05 - s * .55 - r() * .3, .15, .03, .1, .2, r() * 6, 0); } for (let i = 0; i < 12; i++) p.add(G.ball(6), L[i % 3], (r() - .5) * (T ? 6 : 12), .03, -1 - r() * 6, .13, .025, .09, 0, r() * 6, 0);
    const q = new Part(), hx = T ? .5 : .9, hy = 22 * (T ? .46 : .36); cloud(q, hx - .5, hy - .5, -19.6, T ? 1.5 : 2.1, 3); cloud(q, hx + 1.3, hy + .5, -21.5, T ? 1.2 : 1.8, 6, 4); put(c, q.mesh({ shadow: false, lift: .3 }));
    const tx = T ? -3.5 : -7.2, H = T ? 1 : .72; let a = null; for (const [x, y, w] of [[0, -.2, .78], [-.15, 2.2, .62], [.1, 4.6, .52], [.9, 7.0, .42], [2.2, 8.9, .3], [3.6, 10, .2]]) { if (a) p.rod(WOOD, tx + a[0], a[1] * H, -10.5, tx + x, y * H, -10.5, (a[2] + w) / 2 * .8, 10); a = [x, y, w]; } for (const [x0, y0, x1, y1] of [[.1, 4.6, -1.4, 6.6], [.9, 7, .2, 9.4], [2.2, 8.9, 2.4, 10.8]]) p.rod(WOOD, tx + x0, y0 * H, -10.5, tx + x1, y1 * H, -10.6, .15, 7);
    for (const [x, y, s] of [[-1.7, 7.4, 1.5], [.1, 9.9, 1.7], [2.4, 11.2, 1.7], [4.3, 10.6, 1.4], [1.4, 8.6, 1.0]]) p.add(G.ball(14), y > 9.5 ? OCHRE : 0xdca860, tx + x, y * H, -10.8, s, s * .7, s * .8); c.live(p.mesh({ lift: .21, shadow: false }));
    for (let k = 0; k < 3; k++) { const l = new Part(), W = T ? 3.4 : 7; for (let i = 0; i < 6; i++) l.add(G.ball(6), L[(i + k) % 3], (r() - .5) * W * 2, r() * 8, -6 - r() * 5, .17, .04, .11, r() * 3, r() * 3, r()); const m = l.mesh({ shadow: false, lift: .24 }); m.userData.tick = (t) => { const u = (t * .07 + k / 3) % 1; m.position.set(Math.sin(t * .6 + k * 2) * .5 + u * 1.2, 4 - u * 9, 0); m.visible = u < .92; }; drift(c, m); }
    view(c, { ly: 4.3, up: 3.1, back: 6.8, dx: 1.0, sun: [.15, .14, .05] }, { ly: 3.2, up: 2.3, back: 5.4, dx: 1.4, sun: [.36, .24, .05] }, [0, 2.2, -.6]);
  },
  // 우리 집이 걸어서 따라 올라왔다
  stairs_house(c, T) {
    const { S } = c; S.left_far.set(T ? -1.15 : -2.7, 0, T ? -5.4 : -4.2); S.right_near.set(T ? 1.15 : .35, 0, T ? -4.6 : -3.3); S.center_far.set(T ? 2.75 : 4.6, 0, -8.8); c.hooks.noPath = true; soil(c, { seed: 21, z: -4, tufts: 10, keep: 1.3 });
    const p = new Part(), h = flight(p, S.center_far.x, -8.9, { n: 26, w: 1.8, w1: 1.1, rise: .44, run: .5, turn: T ? .12 : .26, seed: 11 }); c.live(p.mesh({ lift: .22, shadow: false })); climb(c, h);
    const m = new Part(), f = slope(m, 1, T ? 5.2 : 9.0, -23, 5.6, T ? 16 : 13.5, { seed: 5 }); strokes(m, f, [[2.0, .4, .55], [2.5, .2, .36]], .03); put(c, m.mesh({ shadow: false, lift: .24 })); const q = new Part(); cloud(q, T ? -4.8 : -11, T ? 14.2 : 8.6, -27, 1.6, 6); put(c, q.mesh({ shadow: false, lift: .3 }));
    // 걸어온 발자국: 문 앞까지 둘씩
    const s = new Part(); for (let i = 0; i < 6; i++) s.add(G.disc(12), 0xb9a06e, S.left_far.x - .9 - i * .5 + (i % 2) * .5, .012, S.left_far.z + 2.0 + i * .42, .26, 1, .17, 0, .7); put(c, s.mesh({ shadow: false, lift: .2 }));
    view(c, { ly: 3.6, up: 1.3, back: 5.6, dx: 1.6, sun: [.02, .27, .05] }, { ly: 2.8, up: 1.5, back: 5.0, dx: 2, sun: [.05, .27, .05] }, [2.6, -.6, -1.2]);
  },
  // 산에 덮어 줄 천. 반쯤 덮인 산이 앞에 앉아 있고 천은 베틀로 이어진다
  stairs_loom(c, T) {
    const { S } = c; S.left_far.set(T ? -1.75 : -3.4, 0, T ? -5.2 : -3.8); S.right_far.set(T ? 2.35 : 3.4, 0, T ? -5.6 : -4.2); S.right_near.set(T ? .72 : .9, 0, T ? -1.6 : -.4); soil(c, { seed: 24, z: -4, tufts: 10, keep: 1.6 });
    const p = new Part(), mx = T ? .7 : 2.2, H = T ? 10.5 : 7.4, B = [BRICK, PAPER, OCHRE, PAPER, 0x9fb8c2, PAPER], bands = []; for (let i = 0; i < 6; i++) bands.push([i * .085, (i + 1) * .085, B[i]]); // 아랫도리는 이미 덮였다
    const f = peak(p, { x: mx, y: -.2, z: -16, r: T ? 4.3 : 6, h: H, seed: 9, pow: .66, wob: .06, flat: .7, bands: [...bands, [.51, .8, GREEN], [.8, 1, PAPER]], n: 34 }), rim = []; for (let i = 0; i <= 22; i++) { const a = .1 + i / 22 * 2.95, q = f(a, .51 + Math.sin(a * 6 + 9) * .022); rim.push([q[0], q[1], q[2] + .06]); if (i % 1 === 0) thread(p, [rim[i], [q[0] + .03, q[1] + .3, q[2] + .02]], .018); } thread(p, rim, .03); // 천의 술
    strokes(p, f, [[1.0, .6, .74], [1.9, .62, .78], [2.5, .56, .68], [1.5, .84, .94]], .024); c.live(p.mesh({ lift: .22, shadow: false }));
    // 산에서 베틀까지 늘어진 천
    const x0 = S.left_far.x + .2, z0 = S.left_far.z - .7, k = new Part(), run = (u, v) => { const q = f(2.3 + v * .22, .1), s = 1 - u; return [q[0] * u + (x0 + (.5 - v) * 1.5) * s, q[1] * u + 1.5 * s - Math.sin(u * 3.1416) * .7, (q[2] + .2) * u + z0 * s]; }; for (let i = 0; i < 6; i++) k.add(surf(run, i / 6, (i + 1) / 6, 0, 1, 3, 6), B[i]); put(c, k.mesh({ side: THREE.DoubleSide, lift: .24 }));
    const q = new Part(); cloud(q, T ? -4.6 : -10, T ? 12 : 8, -26, 1.6, 8); cloud(q, T ? 5.2 : 12, T ? 14.6 : 9.4, -29, 1.3, 9, 4); put(c, q.mesh({ shadow: false, lift: .3 }));
    view(c, { ly: 3.8, up: 2.3, back: 6.4, dx: -.9, sun: [-.12, .26, .055] }, { ly: 2.9, up: 2.0, back: 5.2, dx: -1.2, sun: [-.22, .25, .055] }, [-1.8, 1.2, -1.2]);
  },
};
/** 만남: 계단참에서 거북도 함께 존다. 뒤로 산과 계단이 높다 */
function meetStage(c, T) {
  const f = c.spec.meet ? c.spec.meet.flip : 1, z0 = c.S.center_near.z - .2; c.hooks.mood = { ...c.hooks.mood, discSize: .05, discPos: [-f * .1, .16, -1] }; soil(c, { seed: 5, z: z0 - 1, tufts: 7, keep: 1.4, wide: 4 });
  const hd = turtleHead({ shut: true }), hy = 1.42; hd.scale.setScalar(.5); hd.position.set(f * (T ? .98 : 1.25), hy, z0 - .75); hd.rotation.y = -f * .3; hd.rotation.z = -f * .1; hd.userData.tick = (t) => { hd.position.y = hy + Math.sin(t * .9) * .02; hd.rotation.z = -f * .1 + Math.sin(t * .9) * .02; }; c.live(hd); // 등짐에 턱을 얹고 존다
  const p = new Part(), g = peak(p, { x: f * (T ? 1.5 : 3.0), y: -.3, z: z0 - 6.5, r: T ? 1.75 : 2.7, h: T ? 4.7 : 4.2, seed: 2, pow: .72, wob: .08, n: 26 }); strokes(p, g, [[1.9, .55, .7], [2.4, .35, .5], [1.2, .84, .94]], .012); const q = new Part(); zig(p, q, g, { w: .32, n: 44, turns: 3, a0: 1.0, a1: 2.6, lamps: 9 });
  p.add(G.half(18), BRICK, f * (T ? 1.9 : 2.3), .5, z0 - 2.3, 1.15, 1.35, 1.0).rod(SKIN, f * (T ? 1.6 : 2.0), 1.0, z0 - 1.8, f * (T ? 1.1 : 1.4), 1.3, z0 - .95, .26, 10); cloud(p, -f * (T ? 1.1 : 3.4), 3.05, z0 - 8, .5, 3, 4); put(c, p.mesh({ lift: .22, shadow: false })); put(c, lit(q));
}
/** 짧은 물음과 우물 물음: 가까이는 비우고, 산을 진 거북이 멀리 걷는다 */
function plain(c, T) { soil(c, { seed: 6, z: -3, tufts: 9, keep: 2.2 }); const t = turtle({ dir: 1, h: 8, slim: .9 }); t.userData.y0 = 1.1; t.position.set(T ? -1 : 1, 1.1, -19); c.live(t); hills(c, -36, [[-20, 22, 6], [22, 24, 7]]); view(c, { ly: 3.6, up: 1.9, back: 6.6 }, { ly: 2.9, up: 1.9, back: 5.4 }); }

/** 회상 우물: 땅과 돌과 둘레만 그 세계의 것이고, 우물의 자리와 물낯(그림을 입히는 곳)은 어디나 같다 */
export function wellOn(c, { ground = PALE, stone = [STONE, 0xd0bd94, 0xe8dfc4], rim = 0xe9e2c0, around } = {}) {
  const z = c.S.center_far.z + 1.2, p = new Part(); soil(c, { col: ground, seed: 8, z: z + 1, tufts: around ? 0 : 10, keep: 2 }); p.add(G.lathe([[1.24, 0], [1.42, .04], [1.42, .5], [1.34, .62], [1.2, .62], [1.2, .3]], 24), rim, 0, 0, z);
  for (let i = 0; i < 12; i++) { const a = i * .5236; p.add(G.ball(10), stone[i % 3], Math.cos(a) * 1.32, .63, z + Math.sin(a) * 1.32, .33, .17, .25, 0, -a); } for (let i = 0; i < 14; i++) { const a = .1 + i * .22, y = .16 + (i % 2) * .2; thread(p, [[Math.cos(a) * 1.43, y, z + Math.sin(a) * 1.43], [Math.cos(a + .14) * 1.43, y + .01, z + Math.sin(a + .14) * 1.43]], .009); }
  if (around) around(p, z); put(c, p.mesh({ lift: .22, shadow: false, side: THREE.DoubleSide }));
  const w = new THREE.Mesh(new THREE.CircleGeometry(1.22, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); w.rotation.x = -Math.PI / 2; w.position.set(0, .5, z); w.userData.live = true; c.live(w); c.hooks.water = w; c.hooks.wellPos = new THREE.Vector3(0, .5, z); c.light(0, 1.3, z, 0xffe9c0, 3, 9);
}
/** 계단참의 우물 */
export function well(c) { c.hooks.mood = tintOf('stairs'); wellOn(c, { around: (p, z) => { for (const s of [-1, 1]) { flight(p, s * 3.4, z + .2, { n: 7, w: 1.5, w1: 1.2, rise: .3, run: .5, seed: 4 + s }); bushTree(p, s * 2.4, 0, z - 1.6, 1.1); } for (let i = 0; i < 9; i++) p.add(G.ball(6), [OCHRE, BRICK][i % 2], Math.cos(i * 2.4) * (1.9 + i * .14), .02, z + 1.2 + Math.abs(Math.sin(i * 2.4)) * 1.7, .13, .025, .09, 0, i, 0); } }); }
/** 쉬는 자리: 거북도 산을 진 채 멀리서 쉰다 */
export function rest(c, z) { c.hooks.mood = tintOf('yard'); soil(c, { seed: 21, z: z + 1, tufts: 10, keep: 1.6 }); const g = turtle({ dir: -1, h: 5.4, slim: .8 }); g.scale.setScalar(.62); g.userData.y0 = .15; g.position.set(1.5, .15, z - 9); put(c, g); const p = new Part(); flight(p, -4.0, z - 2.6, { n: 6, w: 1.5, w1: 1.1, rise: .3, run: .5, seed: 3 }); put(c, p.mesh({ lift: .22, shadow: false })); }

export const stage = (c) => { const id = (c.spec && c.spec.id) || '', T = c.S.home.z < 2; if (id === 'meet') return meetStage(c, T); c.hooks.heroK = 1.4; return (SET[id] || plain)(c, T); };
