// 셋째 세계 「속 보이는 달」의 무대(부르는 표는 worlds.js). 속이 빈 커다란 달을 반으로 갈라 안을 보인다: 벽을 빙 두른 회랑과 작은 방, 창마다 켜진 불.
// 밖은 짙은 밤, 안은 종이처럼 흰 벽. 장면마다 달의 다른 구석을 본다. 그림자는 한숨까지만 쉰다. 비는 땅에서 하늘로 올라간다.
import { THREE, rng, lerp } from './kit.js';
import { Part, G, toonMat, INK } from './look.js';
import { softGlow } from './props-bright.js';
import { put, lit, two } from './places-pen.js';
import { thread } from './places-forest.js';
import { PAPER, tele, PEN } from './pen.js';
import { hero, npc } from './cast.js';
import { outline, wellAt } from './places-bridge.js';
import { tintOf } from './tints.js';

/** 이 세계의 하늘과 빛에서 바꿀 값만(tints.js의 칸 이름 그대로) */
export const TINT = { top: 0x263056, mid: 0x4c5a80, hor: 0xe8d8b8, fog: 0x8c98ac, ridge: [0x4a587c, 0x66749a, 0x8894b0], shade: 0xa8a4b0, light: 0xd8d0cc, hemiSky: 0xfff0d8, hemiGround: 0xd8c8b0, stars: 1, discSize: 0, lamp: 1, phase: .5, ui: '222,170,84' };

const V = (x, y, z) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h);
const MOON = 0xf0dcae, MOON_D = 0xdcc290, CRATER = 0xc9b48c, WOOD = 0xb98a5c, WOOD_D = 0x8a6448, SHADE = 0x8fa4b8, NIGHT = 0x5f7698, RUST = 0xb8604a, GLOW = 0xffcc66;
const tri = (p, P, N, K) => { for (const i of [0, 1, 2]) { p.pos.push(...P[i]); p.nor.push(...N); p.col.push(K[i].r, K[i].g, K[i].b); p.edge.push(-20, -20, -20, -20); } }, quad = (p, a, b, c, d, N, k) => { tri(p, [a, b, c], N, [k[0], k[1], k[2]]); tri(p, [a, c, d], N, [k[0], k[2], k[3]]); };
const mixC = (a, b, t) => C(a).lerp(C(b), Math.min(1, Math.max(0, t)));

// ---------- 달의 속 ----------
// M: { x, y, z 가운데, R 반지름, d 안쪽 깊이 }. 벽의 한 점: a 옆으로 돈 각, y 높이
const at = (M, a, y, k = 1) => { const r = Math.sqrt(Math.max(0, M.R * M.R - (y - M.y) ** 2)) * k; return [M.x + Math.sin(a) * r, y, M.z - Math.cos(a) * r * M.d]; };
const arc = (M, y, a0, a1, n, k = 1) => Array.from({ length: n + 1 }, (_, i) => at(M, lerp(a0, a1, i / n), y, k));
/** 두 점을 잇는 각진 띠(회랑의 마루, 책장) */
const bar = (p, c, a, b, h, d) => { const x = b[0] - a[0], z = b[2] - a[2], l = Math.hypot(x, z); p.add(G.box(), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, l * 1.03, h, d, 0, Math.atan2(-z, x), 0); };
/** 오목한 안쪽 벽: 종이가 많이 남고 가장자리와 아래에만 물감이 묻는다 */
function shell(p, M, { y0 = -.1, col = MOON, seed = 1 } = {}) { const r = rng(seed), ph = [r() * 6, r() * 6, r() * 6], N = 40, H = 20, y1 = M.y + M.R; const ink = (a, y) => { const u = Math.abs(a) / 1.57, v = (y - y0) / (y1 - y0), w = Math.sin(a * 2.3 + ph[0]) * .5 + Math.sin(v * 5 + ph[1] + a) * .5; return mixC(PAPER, col, (u * 1.25 - .42 + w * .3 + Math.max(0, .16 - v) * 2.2) * 1.8); };
  for (let i = 0; i < N; i++) for (let j = 0; j < H; j++) { const A = -1.57 + 3.14 * i / N, B = -1.57 + 3.14 * (i + 1) / N, f = (t) => y0 + (y1 - y0) * Math.sin(t / H * 1.57), Y = f(j), Z = f(j + 1), m = (A + B) / 2; quad(p, at(M, A, Y), at(M, B, Y), at(M, B, Z), at(M, A, Z), [-Math.sin(m) * .8, -.1, Math.cos(m)], [ink(A, Y), ink(B, Y), ink(B, Z), ink(A, Z)]); } }
/** 갈라 놓은 자리의 두툼한 테: 한쪽이 더 두꺼워 초승달처럼 보인다 */
function rim(p, w, M, { t0 = .42, t1 = 1.0, lean = 2.4, seed = 2, holes = 9 } = {}) { const n = 72, z = M.z + .02, th = (a) => t0 + (t1 - t0) * (.5 - .5 * Math.cos(a - lean)) * (1 + Math.sin(a * 5) * .05), P = (a, r) => [M.x + Math.cos(a) * r, M.y + Math.sin(a) * r, z], k = (a) => mixC(MOON, PAPER, .5 + .5 * Math.cos(a - lean));
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2; quad(p, P(a, M.R), P(a, M.R + th(a)), P(b, M.R + th(b)), P(b, M.R), [0, .2, 1], [k(a), C(MOON), C(MOON), k(b)]); }
  const r = rng(seed); for (let i = 0; i < holes; i++) { const a = lean + Math.PI + (i / (holes - 1) - .5) * 3.6, t = th(a), q = M.R + t * (.35 + r() * .35), s = t * (.13 + r() * .13), [x, y] = P(a, q); p.add(G.ball(8), CRATER, x, y, z + .02, s, s * .8, .03); thread(w, Array.from({ length: 6 }, (_, j) => [x + Math.cos(.4 + j * .45) * s * 1.05, y + Math.sin(.4 + j * .45) * s * .85, z + .07]), .014); } }
/** 달바닥: 둥근 바닥과 그 밑으로 둥글게 받친 껍데기 */
function ground(p, w, { x = 0, z = -1.8, rx = 3.5, rz = 4.6, deep = 3.6 } = {}) { const n = 44, R = 7; for (let i = 0; i < n; i++) for (let j = 0; j < R; j++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, u = j / R, v = (j + 1) / R, P = (t, k) => [x + Math.cos(t) * rx * k, 0, z + Math.sin(t) * rz * k], K = (k) => mixC(PAPER, MOON_D, (k - .62) * 2.2); quad(p, P(a, u), P(b, u), P(b, v), P(a, v), [0, 1, 0], [K(u), K(u), K(v), K(v)]); }
  for (let i = 0; i < n / 2; i++) for (let j = 0; j < 9; j++) { const A = i / n * 6.2832, B = (i + 1) / n * 6.2832, P = (t, k) => { const c = Math.cos(k * 1.5), s = Math.sin(k * 1.5); return [x + Math.cos(t) * rx * c, -deep * s, z + Math.sin(t) * rz * c]; }, K = (k) => mixC(MOON_D, PAPER, k * 2.6 - .05); quad(p, P(A, j / 9), P(B, j / 9), P(B, (j + 1) / 9), P(A, (j + 1) / 9), [Math.cos((A + B) / 2), -.1, 1], [K(j / 9), K(j / 9), K((j + 1) / 9), K((j + 1) / 9)]); }
  for (const k of [.36, .66]) for (const [a0, a1] of [[.3, 1.2], [1.7, 2.9], [3.5, 4.4], [4.9, 5.9]]) thread(w, Array.from({ length: 9 }, (_, i) => { const a = lerp(a0, a1, i / 8); return [x + Math.cos(a) * rx * k, .012, z + Math.sin(a) * rz * k]; }), .009); // 나이테 같은 둥근 금
  for (const [u, y, s] of [[.62, -.95, .3], [-.42, -.7, .2], [.18, -1.7, .24], [-.7, -1.5, .16]]) { const X = x + u * rx, Z = z + rz * Math.sqrt(Math.max(.05, 1 - u * u - (y / deep) ** 2)); p.add(G.ball(8), CRATER, X, y, Z, s, s * .62, .05, -.3, u * .8, 0); thread(w, Array.from({ length: 6 }, (_, j) => [X + Math.cos(3.4 + j * .45) * s * 1.06, y + Math.sin(3.4 + j * .45) * s * .7, Z + .07]), .012); } }
const AG = new Map(), archG = (w, h, t) => { const k = [w, h, t].join('|'); let g = AG.get(k); if (g) return g; const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0); g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 9 }); AG.set(k, g); return g; };
/** 불 켜진 창 하나. 안에 저마다의 하루가 조금 비친다. o.off면 꺼진 창 */
function pane(p, q, w, [x, y, z], ry, s = 1, { kind = 0, off = false } = {}) { const cs = Math.cos(ry), sn = Math.sin(ry), T = (u, v, d = .1) => [x + (cs * u + sn * d) * s, y + v * s, z + (-sn * u + cs * d) * s], ln = (P, r = .011) => thread(w, P.map(([u, v]) => T(u, v)), r);
  p.add(archG(.62, .86, .05), WOOD, ...T(0, -.05, 0), s, s, s, 0, ry, 0).add(G.box(), WOOD_D, ...T(0, -.08, .05), .74 * s, .07 * s, .16 * s, 0, ry, 0); (off ? p : q).add(archG(.5, .76, .03), off ? NIGHT : GLOW, ...T(0, 0, .035), s, s, s, 0, ry, 0);
  if (off) return ln([[-.27, 0], [-.27, .5], [-.2, .68], [0, .78], [.2, .68], [.27, .5], [.27, 0]]); if (kind % 5 === 0) { ln([[0, 0], [0, .74]]); ln([[-.24, .36], [.24, .36]]); } else if (kind % 5 === 1) { ln([[.02, 0], [.0, .2], [-.1, .34]], .013); ln([[.0, .2], [.11, .4]], .013); ln([[.0, .16], [.02, .46]], .013); p.add(G.cyl(1, .7, 8), RUST, ...T(.01, .05, .1), .075 * s, .11 * s, .075 * s); } else if (kind % 5 === 2) p.add(G.ball(9), SHADE, ...T(.04, .13, .07), .14 * s, .18 * s, .03 * s, 0, ry, 0).add(G.ball(9), SHADE, ...T(.04, .36, .07), .12 * s, .11 * s, .03 * s, 0, ry, 0).add(G.cone(5), SHADE, ...T(-.03, .48, .07), .04 * s, .09 * s, .02 * s).add(G.cone(5), SHADE, ...T(.11, .48, .07), .04 * s, .09 * s, .02 * s); else if (kind % 5 === 3) for (const u of [-.13, .02, .15]) p.add(G.box(), [RUST, SHADE, WOOD][Math.round((u + .13) * 7) % 3], ...T(u, .12, .09), .1 * s, .24 * s, .05 * s, 0, ry, u * .5); else { ln([[-.24, .74], [-.18, .4], [-.24, .02]], .02); ln([[.24, .74], [.17, .42], [.23, .02]], .02); } }
/** 벽을 두른 회랑 한 층: 마루, 난간, 그 위의 창 */
function ring(p, q, w, M, y, { a0 = -1.45, a1 = 1.45, n = 7, s = 1.1, skip = () => false, seed = 0, out = .9, rail = true } = {}) { const N = 22, F = arc(M, y, a0, a1, N, out); for (let i = 0; i < N; i++) { bar(p, MOON_D, F[i], F[i + 1], .13, .3); if (rail) { const u = F[i], v = F[i + 1]; if (i % 2 === 0) thread(w, [u, [u[0], u[1] + .42, u[2]]], .013); if (i === N - 1) thread(w, [v, [v[0], v[1] + .42, v[2]]], .013); } } if (rail) thread(w, F.map(([a, b, c], i) => [a, b + .42 + Math.sin(i * 1.7) * .012, c]), .019);
  const G2 = []; for (let i = 0; i < n; i++) { const a = lerp(a0, a1, (i + .5) / n); if (skip(a, i)) continue; const rr = (Y) => Math.sqrt(Math.max(.1, M.R * M.R - (Y - M.y) ** 2)), P = at(M, a, y + .2, Math.min(rr(y + .2), rr(y + .2 + s)) / rr(y + .2) * .965); pane(p, q, w, P, -a, s, { kind: i + seed, off: (i * 7 + seed * 3) % 6 === 5 }); G2.push(P); } return G2; }
const glowAt = (c, x, y, z, s, k = .8) => { const g = softGlow(0xffc766, s, k); g.position.set(x, y, z); g.userData.noBlock = true; c.live(g); };
/** 천장에서 길게 내려온 등 */
const hang = (c, p, q, w, x, y, z, top, s = 1) => { thread(w, [[x + .04, top, z], [x, (top + y) / 2, z], [x, y + .3 * s, z]], .009); q.add(G.ball(14), GLOW, x, y, z, .27 * s, .24 * s, .27 * s); p.add(G.half(12), WOOD_D, x, y + .16 * s, z, .22 * s, .13 * s, .22 * s).add(G.cyl(1, 1, 10), WOOD_D, x, y - .23 * s, z, .12 * s, .04 * s, .12 * s); glowAt(c, x, y, z - .15, 2.7 * s, .9); };
/** 그릇 탑 */
const bowls = (p, w, x, z, n, r, seed = 1) => { const q = rng(seed); let X = x, y = 0; n = Math.round(n * .62); for (let i = 0; i < n; i++) { const k = r * (i ? .74 + q() * .36 : 1.1), h = k * .56; X += (q() - .5) * .16 + Math.sin(i * .5 + seed) * .06; p.add(BOWL(), [PAPER, MOON, PAPER, SHADE, PAPER, PAPER, RUST][Math.floor(q() * 6.4)], X, y, z, k, k, k, 0, i, (q() - .5) * .17); y += h * (.62 + q() * .12); } return [X, y]; };
let BG = null; const BOWL = () => BG || (BG = G.lathe([[.0001, 0], [.42, 0], [.46, .06], [.82, .13], [.98, .3], [1.0, .54], [.93, .54], [.8, .3], [.0001, .2]], 11));

// ---------- 장면마다의 자리 ----------
const SET = {
  inn_silent: { home: [[-.55, 1.5], [-.9, 1.9]], left_near: [[-2.2, -.4], [-3.0, .4]], right_near: [[1.05, -.7], [1.5, -.2]], right_far: [[2.2, -3.0], [3.0, -2.8]] },
  inn_bill: { home: [[-.4, 1.4], [-.6, 2.4]], left_near: [[-2.2, -.2], [-4.0, .5]], right_near: [[2.05, -.3], [3.8, .5]], center_far: [[.55, -4.4], [.8, -4.0]] },
  inn_book: { home: [[.75, 1.6], [1.3, 2.5]], left_far: [[-1.75, -3.6], [-3.2, -3.2]], center_near: [[-.85, -.6], [-1.0, .5]], right_far: [[2.25, -3.2], [3.4, -3.0]] },
  inn_farewell: { home: [[-.3, 1.5], [-.4, 2.5]], left_far: [[-2.0, -4.0], [-3.6, -3.6]], left_near: [[-2.25, -.2], [-4.2, .6]], right_near: [[2.05, .0], [3.9, .8]], right_far: [[1.95, -4.6], [3.4, -4.2]] },
  inn_call: { home: [[.1, 1.5], [.2, 2.5]], left_far: [[-1.35, -5.4], [-2.2, -5.0]], left_near: [[-2.0, -.6], [-4.0, .3]], right_near: [[2.0, -.4], [3.8, .4]] },
  inn_umbrella: { home: [[-.35, 1.3], [-.5, 2.3]], left_far: [[-1.05, -4.0], [-2.2, -3.6]], left_near: [[-2.2, -.3], [-4.0, .4]], right_near: [[2.0, -1.4], [3.8, -.7]] },
};
const EYE = {
  inn_silent: [[0, 3.6, 1.6, 0, 7.2], [0, 3.2, 1.6, 0, 8.4]], inn_bill: [[0, 3.2, 1.2, 2.4, 6.2], [0, 2.5, 1.2, 2.2, 5.0]], inn_book: [[0, 3.4, 1.4, -2.0, 6.2], [0, 2.8, 1.4, -2.0, 5.2]],
  inn_farewell: [[0, 3.0, 2.8, 0, 6.2], [0, 2.3, 2.4, 0, 5.0]], inn_call: [[0, 3.3, 1.6, 1.8, 6.4], [0, 2.7, 1.6, 1.8, 5.2]], inn_umbrella: [[0, 3.5, 3.0, -1.4, 6.6], [0, 2.8, 2.6, -1.4, 5.2]],
};
const ENTER = { inn_silent: V(0, .6, 3.4), inn_bill: V(2.6, -1.4, -1.8), inn_book: V(-3.0, 1.2, -1.0), inn_farewell: V(-2.4, 0, -1.6), inn_call: V(2.6, .8, -2.2), inn_umbrella: V(-1.0, 2.6, -1.0) };

/** (c) => { … } */
export const stage = PEN.on ? (c) => {
  const { S } = c, id = (c.spec && c.spec.id) || '', L = S.right_far.x > 2.4 ? 1 : 0, T = SET[id]; c.hooks.noPath = true; if (id === 'meet') return meetStage(c);
  if (T) for (const [k, v] of Object.entries(T)) S[k].set(v[L][0], 0, v[L][1]); c.hooks.heroK = 1.4; c.hooks.enter = ENTER[id] || V(0, .6, 2.4);
  const e = (EYE[id] || [[0, 3.4, 1.8, 0, 6.6], [0, 2.8, 1.8, 0, 6.0]])[L]; c.hooks.eye = { make: (B) => { const look = V(e[0], e[1], -2.5); return tele({ look, pos: V(e[0] + e[3], e[1] + e[2], B.pos.z + e[4]), fov: B.fov }, 2.2); } };
  const K = { c, S, L, p: new Part(), q: new Part(), w: new Part(), far: new Part() }; (SCENE[id] || plain)(K); if (K.after) c.hooks.dress = K.after;
  c.live(K.p.mesh({ lift: .24, side: THREE.DoubleSide })); put(c, K.w.mesh(two)); if (K.q.pos.length) put(c, lit(K.q)); if (K.far.pos.length) put(c, K.far.mesh({ shadow: false, lift: .34, side: THREE.DoubleSide }));
  c.light(S.home.x + .4, 1.6, S.home.z + .8, 0xffd49a, 3, 5);
} : null;

const SCENE = {
  // 말이 없는 밤: 달 하나가 통째로 보이고, 벽에는 손님의 커다란 그림자가 고개를 떨군다
  inn_silent({ c, S, L, p, q, w }) {
    const M = { x: 0, y: 4.0, z: -3.0, R: L ? 5.2 : 4.3, d: .62 }; if (L) M.y = 3.6; shell(p, M, { seed: 4 }); rim(p, w, M, { t0: .3, t1: 1.05, lean: 5.4 }); ground(p, w, { z: -1.5, rx: L ? 4.7 : 3.55, rz: 4.4, deep: 3.3 });
    ring(p, q, w, M, L ? 5.0 : 5.15, { n: 7, s: .95, seed: 1 }); for (const s of [-1, 1]) ring(p, q, w, M, 2.5, { n: 2, s: 1.0, seed: 3 + s, rail: false, a0: s < 0 ? -1.3 : .72, a1: s < 0 ? -.72 : 1.3, out: .97 }); hang(c, p, q, w, L ? .2 : -.1, L ? 7.3 : 7.0, M.z - .6, M.y + M.R - .15, 1.1);
    const g = npc('traveler', { pose: 'sit' }); g.setAct('rest'); const s = outline(g, SHADE, .01), k = L ? 3.5 : 3.6; s.scale.set(k, k, k); s.position.set(L ? .3 : -.1, .05, M.z - .95); s.userData.tick = (t) => { const u = Math.sin(t * .8); s.scale.set(k * (1 - u * .012), k * (1 + u * .03), k); }; put(c, s);
    thread(w, [[.98, 2.62], [1.12, 2.74], [1.3, 2.72], ...Array.from({ length: 13 }, (_, i) => { const a = -1.3 + i * .55, k = .24 * (1 - i / 15); return [1.52 + Math.cos(a) * k, 2.94 + Math.sin(a) * k]; })].map(([x, y]) => [x + (L ? .5 : 0), y, -3.8]), .013); // 한숨 한 모금
  },
  // 밥값: 천장까지 쌓인 그릇 탑과 긴 상
  inn_bill({ c, S, L, p, q, w }) {
    const M = { x: 0, y: 3.4, z: -2.0, R: 8.2, d: .72 }; shell(p, M, { seed: 7 }); ground(p, w, { z: -1.2, rx: L ? 9 : 5.6, rz: 5.6, deep: 4 }); ring(p, q, w, M, 6.6, { n: 11, s: 1.25, seed: 2, a0: -1.2, a1: 1.2 });
    const z = S.center_far.z + 1.0, W = L ? 4.6 : 2.7; p.add(G.rbox(W * 2, .13, .8, .03), WOOD, .25, .62, z, 1, 1, 1, 0, .02, .008); for (const [x, d] of [[-W + .5, -.25], [W - .3, .2], [-W + .7, .25], [W - .5, -.25]]) p.rod(WOOD_D, .25 + x, .6, z + d, .25 + x * 1.03, 0, z + d, .06, 7); thread(w, [[-W * .7, .7, z + .2], [-W * .2, .705, z + .26], [W * .3, .7, z + .18]], .01);
    const [tx, ty] = bowls(p, w, L ? -2.6 : -1.75, S.center_far.z - .6, L ? 26 : 30, L ? .74 : .72, 3); bowls(p, w, L ? 4.2 : 2.35, S.center_far.z - .9, 13, .58, 5); thread(p, [[tx - .05, ty + .1, S.center_far.z - .5], [tx + .2, ty + .5, S.center_far.z - .5], [tx + .5, ty + .85, S.center_far.z - .5]], .035, WOOD_D); p.add(G.ball(9), WOOD_D, tx + .55, ty + .92, S.center_far.z - .5, .12, .16, .05, 0, 0, -.7); // 꼭대기 그릇에 꽂힌 숟가락
    for (const [x, k] of [[-1.3, .2], [1.75, .17], [L ? 3.2 : 1.35, .15]]) p.add(BOWL(), PAPER, x, .69, z + .1, k); hang(c, p, q, w, L ? 1.6 : 1.1, 4.5, S.center_far.z + .3, 12, 1.15); glowAt(c, 0, 7.3, -7, 5, .35);
  },
  // 끝이 비어 있는 책: 벽이 통째로 책장이다
  inn_book({ c, S, L, p, q, w }) {
    const M = { x: 0, y: 3.8, z: -2.2, R: 7.4, d: .72 }, r = rng(5); shell(p, M, { seed: 9 }); ground(p, w, { z: -1.2, rx: L ? 8 : 5.4, rz: 5.4, deep: 4 }); const A = L ? 1.15 : .85;
    for (let k = 0; k < 6; k++) { const y = .75 + k * 1.42, F = arc(M, y, -A, A, 16, .95); for (let i = 0; i < 16; i++) bar(p, WOOD, F[i], F[i + 1], .1, .4); thread(w, F.map(([X, Y, Z], i) => [X * .975, Y + .05 + Math.sin(i * 2.1 + k) * .012, Z + .24]), .011); let nth = k; for (let a = -A + .02; a < A - .02;) { const t = .022 + r() * .02, h = .62 + r() * .45, u = r(); if (u < .1) { a += .06 + r() * .06; continue; } const P = at(M, a + t / 2, y + .06 + h / 2, .955), Q = at(M, a + t / 2, y > M.y ? y + h * .7 : y, .955); p.add(G.box(), u < .62 ? PAPER : u < .74 ? RUST : u < .88 ? MOON_D : SHADE, Q[0], P[1], Q[2], t * M.R * .92, h, .3, 0, -a, r() < .12 ? .16 : 0); if (u < .62 && r() < .4) thread(w, [[Q[0] - .05, y + h * .75, Q[2] + .17], [Q[0] + .05, y + h * .75, Q[2] + .17]], .012); if (nth++ % 3 === 0) thread(w, [[Q[0] + t * M.R * .44, y + .08, Q[2] + .17], [Q[0] + t * M.R * .44, y + .02 + h, Q[2] + .17]], .009); a += t + .004; } }
    // 사다리: 위쪽 책장까지 비스듬히
    const x0 = L ? 1.2 : .1, z0 = -5.2, x1 = x0 + 1.15, y1 = 7.4, z1 = -6.6; for (const s of [-.28, .28]) p.rod(WOOD_D, x0 + s, 0, z0, x1 + s, y1, z1, .055, 7); for (let i = 1; i < 13; i++) { const t = i / 13.4; p.rod(WOOD, lerp(x0, x1, t) - .3, y1 * t, lerp(z0, z1, t) + .04, lerp(x0, x1, t) + .3, y1 * t + .02, lerp(z0, z1, t) + .04, .035, 6); }
    hang(c, p, q, w, L ? -1.6 : -1.0, 6.0, -4.4, 12, 1.15); glowAt(c, S.left_far.x, 2.0, S.left_far.z - .6, 4.6, .7);
  },
  // 헤어지는 아침: 빛이 다른 둥근 문 둘
  inn_farewell({ c, S, L, p, q, w, far }) {
    const zw = -6.4, X = [S.left_far.x + (L ? 0 : -.05), S.right_far.x + .1], R = L ? 2.0 : 1.72, Y = L ? 1.9 : 1.62; // 벽은 세로 띠로 잘게 나눈다(큰 조각은 땅의 휨 때문에 꺾인 금이 보인다)
    const bend = (x) => { const u = x / 13; return 8.0 + (1 - u * u) * 1.6 + Math.sin((1 - u) * 13.3) * .1; }, xs = [...new Set([...Array.from({ length: 53 }, (_, i) => -13 + i * .5), ...X.flatMap((x) => Array.from({ length: 23 }, (_, i) => x - Math.cos(i / 22 * Math.PI) * R))].map((x) => +x.toFixed(3)))].sort((a, b) => a - b), K4 = [0, 0, 0, 0].map(() => C(PAPER)), half = (x, c0) => Math.sqrt(Math.max(0, R * R - (x - c0) ** 2));
    for (let i = 0; i + 1 < xs.length; i++) { const a = xs[i], b = xs[i + 1], c0 = X.find((x) => Math.abs((a + b) / 2 - x) < R), strip = (y0, y1, z0, z1, n) => { for (let k = 0; k < n; k++) quad(p, [a, lerp(y0, y1, k / n), zw], [b, lerp(z0, z1, k / n), zw], [b, lerp(z0, z1, (k + 1) / n), zw], [a, lerp(y0, y1, (k + 1) / n), zw], [0, 0, 1], K4); }; if (c0 === undefined) strip(-.7, bend(a), -.7, bend(b), 7); else { strip(-.7, Y - half(a, c0), -.7, Y - half(b, c0), 2); strip(Y + half(a, c0), bend(a), Y + half(b, c0), bend(b), 5); } }
    ground(p, w, { z: -1.4, rx: L ? 9 : 5.4, rz: 5.8, deep: 4 }); // 달을 쌓은 벽
    X.forEach((x, i) => { const n = 26; for (let k = 0; k < n; k++) { const a = k / n * 6.2832 + .06, b = (k + .82) / n * 6.2832 + .06, m = (a + b) / 2, r = R + .2; if (Y + Math.sin(m) * r < -.05) continue; p.add(G.rbox(.4, .34, .3, .07), i ? SHADE : MOON_D, x + Math.cos(m) * r, Y + Math.sin(m) * r, zw + .06, .92 + Math.sin(k * 3) * .1, 1, 1, 0, 0, m + Math.PI / 2); } });
    // 왼쪽 문 밖은 해 뜨는 쪽, 오른쪽 문 밖은 아직 밤길
    q.add(G.ball(30), 0xffd98c, X[0], Y, zw - 1.5, R * 1.25, R * 1.25, .02).add(G.ball(22), 0xffb95a, X[0] + .1, .9, zw - 1.45, .72, .72, .02); far.add(G.ball(30), NIGHT, X[1], Y, zw - 1.6, R * 1.25, R * 1.25, .02); for (const [u, v, s] of [[-.8, .9, .06], [.5, 1.1, .05], [.95, .35, .045], [-.2, .55, .04], [.2, 1.45, .045], [-1.1, .2, .04]]) q.add(G.ball(6), 0xfff0c0, X[1] + u, Y + v, zw - 1.45, s, s, .02);
    far.add(G.ball(16), PAPER, X[1] + .9, .15, zw - 1.4, 1.4, .55, .03).add(G.ball(16), PAPER, X[1] - .8, .0, zw - 1.35, 1.5, .5, .03); for (const [a, b] of [[-.32, -.12], [.32, .1]]) thread(w, [[X[1] + a * 1.9, .02, zw + .1], [X[1] + a, .3, zw - 1.2], [X[1] + b + .1, .62, zw - 1.25]], .016);
    glowAt(c, X[0], Y, zw + .3, 5.4, .75); pane(p, q, w, [L ? 0 : -.02, 5.1, zw + .02], 0, 1.5, { kind: 4 }); pane(p, q, w, [L ? -4.6 : -2.5, 5.7, zw + .02], 0, 1.2, { kind: 1 }); pane(p, q, w, [L ? 4.7 : 2.5, 5.7, zw + .02], 0, 1.2, { off: true }); for (const [x, y, s] of [[-1.2, 7.4, .28], [1.4, 7.2, .2], [3.4, 4.3, .24], [-3.6, 4.2, .18]]) { p.add(G.ball(8), CRATER, x, y, zw + .02, s, s * .8, .03); thread(w, Array.from({ length: 6 }, (_, j) => [x + Math.cos(.4 + j * .45) * s * 1.05, y + Math.sin(.4 + j * .45) * s * .85, zw + .07]), .014); }
  },
  // 떠나자: 벽 한쪽이 통째로 열린 창. 너머로 달의 건너편 창들이 보인다
  inn_call({ c, S, L, p, q, w, far }) {
    const zw = -4.7, X = L ? -.6 : -.45, R = L ? 3.6 : 2.65, Y = L ? 3.0 : 3.6; { const E = [], K = [0, .12, .4, .85, 1.6, 2.8, 5], P = ([x, y], k) => [X + (x - X) * (1 + k), y * (1 + k), zw], col = (k) => mixC(MOON, PAPER, k * 1.6 + .15); for (let i = 0; i <= 6; i++) E.push([X + R, Y * i / 6]); for (let i = 1; i <= 26; i++) E.push([X + Math.cos(i / 26 * Math.PI) * R, Y + Math.sin(i / 26 * Math.PI) * R]); for (let i = 5; i >= 0; i--) E.push([X - R, Y * i / 6]);
      for (let i = 0; i < E.length - 1; i++) for (let j = 0; j < K.length - 1; j++) quad(p, P(E[i], K[j]), P(E[i], K[j + 1]), P(E[i + 1], K[j + 1]), P(E[i + 1], K[j]), [0, 0, 1], [col(K[j]), col(K[j + 1]), col(K[j + 1]), col(K[j])]); } ground(p, w, { z: -1.4, rx: L ? 9 : 5.6, rz: 5.8, deep: 4 });
    let a = [X - R - .1, 0]; for (const [x, y] of [[X - R - .1, Y], ...Array.from({ length: 16 }, (_, i) => { const t = Math.PI * (1 - (i + 1) / 16); return [X + Math.cos(t) * (R + .1), Y + Math.sin(t) * (R + .1)]; }), [X + R + .1, 0]]) { p.rod(WOOD, a[0], a[1], zw + .04, x, y, zw + .04, .13, 8); a = [x, y]; } p.add(G.rbox(R * 2 + .7, .16, .5, .04), WOOD_D, X, .04, zw + .12);
    for (const s of [-1, 1]) { const x = X + s * (R + .62); p.add(archG(1.1, Y + R * .72, .07), MOON_D, x + s * .1, .1, zw + .5, 1, 1, 1, 0, -s * .9, 0); thread(w, [[x + s * .1, .4, zw + .62], [x + s * .1, Y + R * .5, zw + .62]], .012); } // 활짝 젖힌 덧창
    // 건너편: 커다란 벽이 휘어 있고 창마다 불
    const M = { x: X + (L ? 2.5 : 1.9), y: 4.2, z: -11, R: L ? 5.6 : 4.4, d: .3 }; shell(far, M, { seed: 12, y0: -2 }); rim(far, w, M, { t0: .3, t1: .8, lean: .6, holes: 6 }); for (const [y, n, sd] of [[1.7, 7, 1], [3.6, 8, 2], [5.5, 7, 4]]) ring(far, q, w, M, y, { n, s: 1.0, seed: sd, a0: -1.2, a1: 1.2, rail: false }); glowAt(c, M.x, 4, -10, 7, .35);
    for (const [x, y, s] of [[-2.3, 8.6, .3], [1.9, 9.0, .22], [.2, 9.6, .16]]) { p.add(G.ball(8), CRATER, x, y, zw + .03, s, s * .8, .03); thread(w, Array.from({ length: 6 }, (_, j) => [x + Math.cos(.4 + j * .45) * s * 1.05, y + Math.sin(.4 + j * .45) * s * .85, zw + .08]), .014); }
  },
  // 거꾸로 올라가는 비: 달의 바깥 난간. 처마 밑에 창 하나
  inn_umbrella(K) { const { c, S, L, p, q, w, far } = K;
    ground(p, w, { z: -1.6, rx: L ? 7.2 : 4.6, rz: 5.4, deep: 4 }); const x = S.right_near.x + (L ? .7 : .55), z = S.right_near.z - 1.3, W = L ? 2.3 : 1.75;
    // 달의 겉벽이 오른쪽에 서 있고 처마가 나와 있다
    const M = { x: x + (L ? 3.2 : 2.5), y: 2.4, z: z - 2.2, R: L ? 5.8 : 5.0 }; p.add(G.ball(40), MOON, M.x, M.y, M.z, M.R, M.R * 1.22, 1.2); for (const [a, r, s] of [[2.5, .78, .5], [2.95, .62, .32], [2.15, .84, .3], [3.1, .86, .24]]) { const X = M.x + Math.cos(a) * M.R * r, Y = M.y + Math.sin(a) * M.R * 1.22 * r, Z = M.z + 1.2 * Math.sqrt(1 - r * r) + .02; p.add(G.ball(14), CRATER, X, Y, Z, s, s * .85, .06); thread(w, Array.from({ length: 7 }, (_, j) => [X + Math.cos(.3 + j * .4) * s * 1.05, Y + Math.sin(.3 + j * .4) * s * .9, Z + .1]), .016); }
    pane(p, q, w, [x - .35, 1.15, z - 1.14], 0, 1.85, { kind: 2 }); glowAt(c, x - .3, 1.7, z - .3, 4.2, .8);
    for (const s of [-1, 1]) p.rod(WOOD, x + s * W * .62 - .3, 0, z + .7, x + s * W * .62 - .3, 2.75, z + .7, .075, 8); const top = (u, d) => [x - .3 + u * W, 2.75 + (1 - d) * .75 - u * u * .16, z - 1.05 + d * 2.3]; for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { const [X, Y, Z] = top(-1 + (i + .5 + (j % 2) * .5 - .25) / 4.5, (j + .5) / 4); p.add(G.rbox(W / 4.7, .06, .62, .02), (i * 3 + j * 5) % 7 === 0 ? RUST : MOON_D, X, Y, Z, 1, 1, 1, .4, (i % 3 - 1) * .05, -(X - x + .3) * .1); }
    // 난간과 물웅덩이
    const F = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1.02 + i / 8 * .62); return [Math.cos(a) * (L ? 6.6 : 4.1), 0, -1.6 + Math.sin(a) * 4.9]; }); for (let i = 0; i < 8; i++) { p.rod(WOOD, F[i][0], .82, F[i][2], F[i + 1][0], .82, F[i + 1][2], .055, 6); p.rod(WOOD, F[i][0], 0, F[i][2], F[i][0], .82, F[i][2], .05, 6); }
    for (const [u, v, s] of [[-1.2, -2.0, .62], [-2.6, -2.2, .4], [-.1, -3.4, .5], [-3.0, 1.5, .5], [1.0, 2.0, .42]]) { p.add(G.disc(18), 0x86a8c0, u, .015, v, s, 1, s * .8); thread(w, Array.from({ length: 9 }, (_, i) => [u + Math.cos(i * .7) * s * .55, .03, v + Math.sin(i * .7) * s * .42]), .009); }
    // 웅덩이에서 하늘로 올라가는 빗줄기: 꼬리가 아래에 있다
    const r = rng(8), rains = [0, 1].map((k) => { const P = new Part(); for (let i = 0; i < 54; i++) { const X = (r() - .5) * (L ? 18 : 10), Y = r() * 13, Z = -7.5 + r() * 7.5, l = .2 + r() * .3, s = .75 + r() * .5; if (X > x - W - .5 && X < x + W && Z < z + 1.4) continue; /* 처마 밑으로는 오르지 않는다 */ for (const y of [Y, Y - 13]) { P.add(G.cone(7), 0x86a8c0, X, y + .11 * s, Z, .042 * s, .24 * s, .03, Math.PI, 0, .06).add(G.half(8), 0x86a8c0, X, y + .23 * s, Z, .042 * s, .04 * s, .03); if (i % 3 === 0) thread(P, [[X, y - .1, Z], [X + .008, y - .1 - l * .6, Z]], .004, 0x6f98b4); } } const m = P.mesh({ shadow: false, receive: false, lift: .7, side: THREE.DoubleSide }); m.userData.tick = (t) => { m.position.y = (t * (2.6 + k * .9) + k * 5) % 13; }; /* 위아래로 두 벌이라 이어 붙는 자리가 없다 */ return put(c, m); });
    K.after = ({ st }) => { st.world.traverse((o) => { if (o.isLineSegments) o.visible = false; }); };
  },
};
function plain({ c, S, L, p, q, w }) { const M = { x: 0, y: 4.0, z: -3.0, R: L ? 5.4 : 4.5, d: .62 }; shell(p, M, { seed: 4 }); rim(p, w, M, { t0: .3, t1: 1.0, lean: 5.4 }); ground(p, w, { z: -1.2, rx: L ? 5.2 : 3.9, rz: 5, deep: 3.4 }); ring(p, q, w, M, 5.1, { n: 7, s: .95, seed: 1 }); ring(p, q, w, M, 2.2, { n: 9, s: 1.0, seed: 3, a0: -1.35, a1: 1.35 }); hang(c, p, q, w, 0, 7.1, M.z - .6, M.y + M.R - .15, 1.1); }

// 만남: 불 켜진 창가. 둘이 창턱에 걸터앉고, 뒤쪽 벽에서는 두 그림자가 먼저 손을 흔든다
function meetStage(c) {
  const { S } = c, z0 = S.center_near.z - .2, f = (c.spec.meet && c.spec.meet.flip) || 1, p = new Part(), q = new Part(), w = new Part(), far = new Part(), R = 1.36, Y = 1.75, zf = z0 + .62;
  const wall = new THREE.Shape(); wall.moveTo(-6, -3); wall.lineTo(6, -3); wall.lineTo(6, 7); wall.lineTo(-6, 7); wall.closePath(); const h = new THREE.Path(); h.moveTo(R, .0); h.lineTo(R, Y); h.absarc(0, Y, R, 0, Math.PI, false); h.lineTo(-R, .0); h.closePath(); wall.holes.push(h); p.add(new THREE.ExtrudeGeometry(wall, { depth: .22, bevelEnabled: false, curveSegments: 24 }), PAPER, 0, 0, zf - .3);
  let a = [-R, .02]; for (const [x, y] of [[-R, Y], ...Array.from({ length: 16 }, (_, i) => { const t = Math.PI * (1 - (i + 1) / 16); return [Math.cos(t) * R, Y + Math.sin(t) * R]; }), [R, .02]]) { p.rod(WOOD, a[0], a[1], zf, x, y, zf, .055, 8); a = [x, y]; }
  p.add(G.rbox(R * 2 + .5, .12, 1.5, .03), WOOD, 0, -.06, z0 + .05); thread(w, [[-1.0, .01, z0 + .6], [-.2, .012, z0 + .66], [.7, .01, z0 + .58]], .005); for (const [x, y, s] of [[-.9, -.75, .16], [.75, -.55, .1], [.3, -1.0, .13]]) { p.add(G.ball(8), CRATER, x * f, y, zf - .06, s, s * .7, .02); thread(w, Array.from({ length: 6 }, (_, j) => [x * f + Math.cos(3.4 + j * .45) * s, y + Math.sin(3.4 + j * .45) * s * .75, zf - .03]), .006); }
  // 방 안: 등 하나, 벽, 벽의 두 그림자
  const zb = z0 - 4.0; far.add(G.box(), PAPER, 0, 1.9, zb - .05, 9, 9, .05); for (const [x, y, a, b] of [[f * 1.5, 3.6, .5, .3], [f * .5, 3.2, .16, .11]]) far.add(G.ball(12), CRATER, x, y, zb, a, b, .02); p.add(G.box(), MOON_D, 0, -.05, z0 - 2.4, 9, .08, 3.6); hang(c, p, q, w, -f * .72, 2.52, z0 - 1.7, 5, .42); c.light(-f * .3, 1.9, z0 + .3, 0xffcf8a, 2.4, 4);
  const sh = (age, x, s, turn, ph) => { const A = hero({ age }); const o = outline(A, SHADE, .01, (q, k) => q.rod(k, -.2, .5, 0, -.46, .92, 0, .075, 8).add(G.ball(9), k, -.47, .97, 0, .1, .1, .01), .035); /* 마주 든 손 */ o.scale.set(s * turn, s, s); o.position.set(x, 1.38, zb + .06); o.userData.tick = (t) => { o.rotation.z = Math.sin(t * 1.6 + ph) * .05; }; put(c, o); }; sh(22, f * 1.0, .67, f, 0); sh(18, f * .36, .62, -f, 1.6);
  c.live(p.mesh({ lift: .24, side: THREE.DoubleSide })); put(c, w.mesh(two)); put(c, lit(q)); put(c, far.mesh({ shadow: false, receive: false, lift: .5 }));
}

// ---------- 회상의 우물과 쉬는 자리 ----------
/** 우물: 달바닥의 둥근 구덩이에 물이 고였다. 둘레에 작은 구덩이와 불 켜진 창 둘 */
export function well(c) { c.hooks.mood = { ...tintOf('inn'), stars: 0 }; const p = new Part(), w = new Part(), z = wellAt(c, p, MOON, [MOON, PAPER, MOON_D]); ground(p, w, { z: z + .4, rx: 5.2, rz: 4.6, deep: 3.6 });
  for (const [x, zz, s] of [[-2.6, 1.0, .5], [2.5, 1.7, .42], [2.9, -.9, .6], [-3.3, -1.0, .34], [1.7, 2.9, .26], [-1.6, 3.1, .3]]) { p.add(G.disc(18), CRATER, x, .02, z + zz, s, 1, s * .8); thread(w, Array.from({ length: 9 }, (_, i) => [x + Math.cos(3.3 + i * .36) * s * 1.05, .03, z + zz + Math.sin(3.3 + i * .36) * s * .84]), .014); }
  c.live(p.mesh({ lift: .24, side: THREE.DoubleSide })); const f = new Part(), g = new Part(); for (const s of [-1, 1]) pane(f, g, w, [s * 2.3, .1, z - 2.6], -s * .3, 1.35, { kind: s + 1 }); put(c, f.mesh(two)); put(c, lit(g)); put(c, w.mesh(two)); for (const s of [-1, 1]) glowAt(c, s * 2.3, .7, z - 2.4, 2.2, .7); }
/** 쉬는 자리: 달 바깥의 너른 등. 뒤로 속이 환한 달이 보인다 */
export function rest(c, z) { c.hooks.mood = { ...tintOf('yard'), top: 0x263056, mid: 0x4c5a80 }; const p = new Part(), q = new Part(), w = new Part(), far = new Part(); ground(p, w, { z: z + .2, rx: 6.2, rz: 4.4, deep: 3.4 });
  const M = { x: 2.7, y: 2.6, z: z - 10, R: 2.1, d: .5 }; shell(far, M, { seed: 5, y0: .6 }); rim(far, w, M, { t0: .18, t1: .55, lean: 5.4, holes: 6 }); ring(far, q, w, M, 2.6, { n: 6, s: .62, seed: 2, rail: false, a0: -1.2, a1: 1.2 }); glowAt(c, M.x, 2.6, z - 9, 4.4, .6);
  for (const [x, zz, s] of [[-2.7, -.4, .5], [2.8, .6, .4], [-3.4, 1.4, .3]]) { p.add(G.disc(16), CRATER, x, .02, z + zz, s, 1, s * .7); thread(w, Array.from({ length: 9 }, (_, i) => [x + Math.cos(3.3 + i * .36) * s * 1.05, .03, z + zz + Math.sin(3.3 + i * .36) * s * .75]), .012); }
  c.live(p.mesh({ lift: .24, side: THREE.DoubleSide })); put(c, far.mesh({ shadow: false, lift: .34, side: THREE.DoubleSide })); put(c, lit(q)); put(c, w.mesh(two)); }
