// 둘째 세계 「아직 없는 다리」의 무대(부르는 표는 worlds.js). 땅이 없다: 보랏빛 안개 골짜기에 바위섬이 솟아 있고, 난간 줄은 걸려 있는데 발판이 없다.
// 발판은 디딘 자리에만 켜진다(follow). 아직 안 디딘 자리는 펜 점선으로만 그려 둔다. 지나온 발판은 낡고 이가 빠져 있고, 안개 밑은 어디서도 보이지 않는다.
import { THREE, rng, lerp } from './kit.js';
import { Part, G, toonMat, INK } from './look.js';
import { softGlow } from './props-bright.js';
import { put, lit, two } from './places-pen.js';
import { tintOf } from './tints.js';
import { thread } from './places-forest.js';
import { PAPER, tele, PEN } from './pen.js';
import { hero, npc } from './cast.js';

/** 이 세계의 하늘과 빛에서 바꿀 값만(tints.js의 칸 이름 그대로) */
export const TINT = { top: 0xaf96c8, mid: 0xc8bcd8, hor: 0xf6e4c8, fog: 0xece2ea, ridge: [0xb0a2cc, 0xc4b8d6, 0xdcd2e2], shade: 0xb8a8c8, light: 0xfaf4f6, hemiSky: 0xf6ecf2, hemiGround: 0xd8ccd8, lamp: .8, phase: .08, ui: '150,132,190' };

const V = (x, y, z) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h);
const VIO = 0xa08cc8, VIO_D = 0x8470b4, VIO_L = 0xbcaedd, STONE = 0xe4d6b6, STONE_D = 0xb6a4d2, WOOD = 0xb58d62, WOOD_D = 0x8f6c50, ROPE = 0xcfa566, GLOW = 0xffbe62, SIDE = 0xef9a4e;
/** 땅이 둥글게 휘어 내려앉는 만큼 미리 올려 둔다(먼 배경에만 쓴다) */
export const lift = (x, z) => .0125 * (x * x + z * z);

// ---------- 조각 ----------
/** 세로로 선 얇은 판: 윗선은 f(x), 색은 위에서 아래로 종이로 풀린다. 안개와 벽이 함께 쓴다 */
export function sheet(p, x0, x1, z, f, depth, cols, { n = 56, bow = 0 } = {}) {
  const K = cols.map(([t, c]) => [t, C(c)]), at = (i, j) => { const x = x0 + (x1 - x0) * i / n, y = f(x), t = K[j][0], zz = z + bow * (x * x); return [x, y - depth * t + lift(x, zz), zz, K[j][1]]; };
  for (let j = 0; j < K.length - 1; j++) for (let i = 0; i < n; i++) for (const q of [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i + 1, j)]) { p.pos.push(q[0], q[1], q[2]); p.nor.push(0, 0, 1); p.col.push(q[3].r, q[3].g, q[3].b); p.edge.push(-20, -20, -20, -20); }
}
// 뭉게뭉게한 안개 한 겹: 크고 작은 봉우리가 이어진 윗선
const puffs = (y, amp, seed, w = 2.1) => { const r = rng(seed), P = []; for (let x = -27; x < 27;) { const s = w * (.55 + r() * .9); P.push([x + s / 2, s * .62, amp * (.35 + r() * .8)]); x += s * .86; } return (x) => { let m = 0; for (const [c, s, h] of P) { const d = (x - c) / s; if (Math.abs(d) < 1) m = Math.max(m, h * Math.sqrt(1 - d * d)); } return y + m; }; };
function mist(c, z, y, amp, seed, { col = VIO, depth = 3.6, w = 2.1, wide = 12, n = 90, curl = 5, drift = .25 } = {}) { if (wide === 12) { wide = 24; n = 150; }
  if (c.wide) { n = Math.round(n * (wide < 17 ? 1.9 : 1.4)); wide = wide < 17 ? wide * 2.2 : 26; } // 가로 화면에서는 끝이 보이지 않게 넓힌다
  const f = puffs(y, amp, seed, w), p = new Part(), r = rng(seed + 9); sheet(p, -wide, wide, z, f, depth, [[0, col], [.16, col], [.62, PAPER], [1, PAPER]], { n });
  for (let i = 0; i < curl; i++) { const x = (r() - .5) * Math.min(wide * 1.6, 11), s = .22 + r() * .3, y0 = f(x) - .35 - r() * .5, d = r() < .5 ? -1 : 1, pts = []; for (let k = 0; k <= 9; k++) { const a = .3 + k * .52, q = s * (1 - k * .085); const X = x + d * Math.cos(a) * q; pts.push([X, y0 + Math.sin(a) * q * .7 + lift(X, z), z + .03]); } thread(p, pts, .012 + Math.max(0, -z) * .0007, 0x6a6078); }
  const m = p.mesh({ shadow: false, receive: false, lift: .5, side: THREE.DoubleSide }); m.userData.noBlock = true; const ph = seed; m.userData.tick = (t) => { m.position.x = Math.sin(t * .16 + ph) * drift; }; return put(c, m);
}
const mistPass = (list) => (c) => list.forEach(([z, y, a, s, o]) => mist(c, z, y, a, s, o));
const dyeFrom = (p, i0, f) => { for (let i = i0 * 3; i < p.col.length; i += 3) { const k = f(p.pos[i], p.pos[i + 1], p.pos[i + 2]); if (k <= 0) continue; const e = C(PAPER); p.col[i] = lerp(p.col[i], e.r, k); p.col[i + 1] = lerp(p.col[i + 1], e.g, k); p.col[i + 2] = lerp(p.col[i + 2], e.b, k); } };
const RG = new Map();
const rockG = (seed, tall) => { const k = seed + '|' + tall; let g = RG.get(k); if (g) return g; const r = rng(seed * 7 + 3), N = 13, a0 = Array.from({ length: N }, () => .86 + r() * .3), prof = [[.0001, .03], [.6, .035], [.95, .0], [1.03, -.14], [.9, -.42], [.74, -1.1], [.66, -2.1], [.72, -3.3], [.92, -5], [1.1, -6.6]];
  g = new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b * tall)), N); const A = g.attributes.position; for (let i = 0; i < A.count; i++) { const x = A.getX(i), z = A.getZ(i), d = Math.hypot(x, z); if (d < .3) continue; const s = Math.floor(i / prof.length) % N, w = a0[s] * (1 + Math.sin(A.getY(i) * 2.3 + s) * .07); A.setX(i, x * w); A.setZ(i, z * w); } g.computeVertexNormals(); g = g.toNonIndexed(); RG.set(k, g); return g; };
/** 바위섬: 윗면이 발 디딜 높이(y 0)이고 아래는 안개 속으로 풀린다 */
export function rock(p, x, z, r, { seed = 1, y = 0, tall = 1, dz = .85, cracks = 3 } = {}) {
  const i0 = p.pos.length / 3; p.add(rockG(seed % 5, tall), STONE_D, x, y, z, r, 1, r * dz, 0, seed); const top = C(STONE); for (let i = i0 * 3; i < p.col.length; i += 3) if (p.pos[i + 1] > y - .06) { p.col[i] = top.r; p.col[i + 1] = top.g; p.col[i + 2] = top.b; }
  dyeFrom(p, i0, (_, Y) => Math.min(1, Math.max(0, (y - .75 * tall - Y) / (2.0 * tall)))); const q = rng(seed + 40);
  for (let i = 0; i < cracks; i++) { const a = -.8 + 1.6 * (i + .5) / cracks + (q() - .5) * .3, X = (k) => x + Math.sin(a) * r * k, Z = (k) => z + Math.cos(a) * r * dz * k + .05; thread(p, [[X(1.05), y - .16, Z(1.05)], [X(.96) + .04, y - .5 * tall, Z(1)], [X(.82), y - (1 + q() * .5) * tall, Z(.9)]], .008 + r * .004); }
}
/** 비스듬히 박힌 난간 기둥 */
function post(p, x, z, h, { lean = 0, r = .09, y = 0, foot = 2.2 } = {}) { const X = x + lean * h, i0 = p.pos.length / 3; p.rod(WOOD, x - lean * foot, y - foot, z, x, y - .1, z, r, 8); dyeFrom(p, i0, (_, Y) => Math.min(1, Math.max(0, (y - .3 - Y) / (foot * .55)))); p.rod(WOOD, x, y - .2, z, X, y + h, z, r, 8).add(G.ball(8), ROPE, X, y + h, z, r * 1.5, r * 1.1, r * 1.5); for (let k = 0; k < 3; k++) p.add(G.torus(.32, 9), ROPE, x + lean * (h - .34 - k * .1), y + h - .34 - k * .1, z, r * 1.22, r * 1.22, r * 1.22, Math.PI / 2); return [X, y + h - .4, z]; }
/** 늘어진 줄 */
const line = (p, a, b, sag, r = .022, col = 0x6b5444, n = 9) => { const at = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag, lerp(a[2], b[2], t)]; thread(p, Array.from({ length: n + 1 }, (_, i) => at(i / n)), r, col); return at; };
/** 난간 줄 두 벌과, 발판이 없어 그냥 늘어져 있는 고리들 */
function rail(p, P, { sag = .3, r = .017, loops = 4, down = .95 } = {}) { for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], at = line(p, a, b, sag, r), lo = line(p, [a[0], a[1] - .42, a[2]], [b[0], b[1] - .42, b[2]], sag * 1.15, r * .8); for (let k = 0; k < loops; k++) { const t = (k + .5) / loops, q = at(t), w = lo(t); thread(p, [q, [w[0], w[1] - down * .4, w[2]], [w[0] + .05, w[1] - down * .7, w[2]]], r * .5); } } }
/** 낡은 발판 한 장 */
function board(p, x, z, w, d, ry, { y = 0, seed = 1, tilt = 0 } = {}) { const r = rng(seed * 5 + 1); p.add(G.box(), r() < .5 ? WOOD : 0xc7a47a, x, y - .06, z, w, .12, d, 0, ry, tilt); const cs = Math.cos(ry), sn = Math.sin(ry), at = (u, v) => [x + cs * u + sn * v, y + .012 + u * Math.sin(tilt), z - sn * u + cs * v]; thread(p, [at(-w * .42, d * (.1 + r() * .2)), at(w * (.1 + r() * .3), d * (r() * .2))], .009); thread(p, [at(w * .44, -d * .1), at(w * .2, -d * .22)], .009); }
/** 아직 없는 발판: 점선 네모 */
function ghost(p, x, z, w, d, ry = 0, r = .017, y = 0) { r *= .62; const cs = Math.cos(ry), sn = Math.sin(ry), at = (u, v) => [x + cs * u + sn * v, y, z - sn * u + cs * v], P = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]]; for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], n = i % 2 ? 1 : 4; for (let k = 0; k < n; k++) { const t0 = (k + .18) / n, t1 = (k + .72) / n; thread(p, [at(lerp(a[0], b[0], t0), lerp(a[1], b[1], t0)), at(lerp(a[0], b[0], t1), lerp(a[1], b[1], t1))], r, 0x5e546c); } } }
/** 길을 따라 놓은 것들의 자리: 꺾이는 점들을 step 간격으로 [x, z, 도는 각] */
const along = (pts, step) => { const out = []; let left = 0; for (let i = 0; i < pts.length - 1; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0); let d = left; for (; d < L; d += step) out.push([x0 + (x1 - x0) * d / L, z0 + (z1 - z0) * d / L, ry]); left = d - L; } return out; };
/** 멀리 솟은 바위기둥(윗면 높이 h) */
const spire = (p, x, z, r, h, seed) => rock(p, x, z, r, { seed, y: h + lift(x, z), tall: 1.25 + h * .1, cracks: 4 });
const lampAt = (c, p, q, x, y, z, s = 1) => { q.add(G.ball(10), 0xffcc66, x, y, z, .13 * s, .16 * s, .13 * s); p.add(G.half(9), WOOD_D, x, y + .13 * s, z, .11 * s, .07 * s, .11 * s).add(G.cyl(1, 1, 8), WOOD_D, x, y - .16 * s, z, .08 * s, .03 * s, .08 * s); const g = softGlow(0xffc766, 1.7 * s, .9); g.position.set(x, y, z - .1); g.userData.noBlock = true; c.live(g); };

/** 몸의 윤곽만 납작하게 떠서 한 덩이로(안개에 비친 큰 나, 달의 벽에 비친 그림자가 함께 쓴다) */
export function outline(actor, color, flat = .03, more = null, grid = 0) { const seen = new Set(), sn = (x) => Math.round(x / grid) * grid; // grid: 작게 보일 그림자는 점을 촘촘한 모눈에 붙여 겹치거나 납작해진 조각을 덜어 낸다
  actor.update(0, 0, true); actor.root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(actor.root.matrixWorld).invert(), M = new THREE.Matrix4(), v = new THREE.Vector3(), p = new Part(), k = C(color);
  const walk = (o) => { if (!o.visible) return; const m = o.material; if (o.isMesh && m && !o.userData.outline && m.side !== THREE.BackSide && !m.transparent) { const A = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : A.count; M.multiplyMatrices(inv, o.matrixWorld); for (let i = 0; i + 2 < n; i += 3) { const T = [0, 1, 2].map((j) => v.fromBufferAttribute(A, I ? I.getX(i + j) : i + j).applyMatrix4(M).toArray()); if (grid) { for (const t of T) { t[0] = sn(t[0]); t[1] = sn(t[1]); } if (Math.abs((T[1][0] - T[0][0]) * (T[2][1] - T[0][1]) - (T[1][1] - T[0][1]) * (T[2][0] - T[0][0])) < 1e-7) continue; const id = T.map((t) => t[0].toFixed(3) + ',' + t[1].toFixed(3)).sort().join('|'); if (seen.has(id)) continue; seen.add(id); if ((T[1][0] - T[0][0]) * (T[2][1] - T[0][1]) - (T[1][1] - T[0][1]) * (T[2][0] - T[0][0]) < 0) T.reverse(); /* 모두 앞을 보게 */ } if ((T[1][0] - T[0][0]) * (T[2][1] - T[0][1]) - (T[1][1] - T[0][1]) * (T[2][0] - T[0][0]) <= 0 && !grid) continue; /* 뒤쪽 면은 겹치기만 한다 */ for (const t of T) { p.pos.push(t[0], t[1], t[2] * flat); p.nor.push(0, 0, 1); p.col.push(k.r, k.g, k.b); p.edge.push(-20, -20, -20, -20); } } } for (const c of o.children) walk(c); }; walk(actor.root); if (more) more(p, color);
  const m = new THREE.Mesh(p.geometry(), toonMat({ lift: .5, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = false; m.userData.live = m.userData.noBlock = true; return m;
}

// ---------- 발밑에 켜지는 발판 ----------
// 걷는 이의 발밑을 따라 하나씩 켜지고, 멀어지면 낡은 나무로 식는다. 바위 위에서는 켜지 않는다. 움직임을 줄인 화면에서도 서 있는 자리에는 늘 놓인다.
const tileG = (w, d) => new Part().add(G.box(), GLOW, 0, -.045, 0, w, .09, d).add(G.box(), SIDE, 0, -.12, 0, w * .98, .075, d * .96);
function follow(c, solid, { n = 5, w = 1.25, d = .62, max = 2 } = {}) {
  c.hooks.dress = (o) => { const st = o.st, J = o.J; if (c.after) c.after(o);
    const mk = (a, count, k) => { const pool = Array.from({ length: count }, () => { const m = lit(tileG(w * k, d)); m.userData.noBlock = true; m.visible = false; const g = softGlow(0xffb95e, 1.9 * k, .75); g.position.set(0, .06, .1); m.add(g); st.world.add(m); return { m, x: 1e9, z: 0, k: 0 }; }); let i = 0, lx = 1e9, lz = 1e9;
      const drop = (x, z, ry, snap) => { const t = pool[i++ % count]; t.x = x; t.z = z; t.k = snap ? 1 : 0; t.y = c.climb ? c.climb(x, z) : 0; t.m.position.set(x, t.y, z); t.m.rotation.y = ry; lx = x; lz = z; return t; }, up = a.update;
      a.update = (dt, t, still) => { up(dt, t, still); const P = a.root.position, far = Math.hypot(P.x - lx, P.z - lz); if (P.z < 28 && !solid(P.x, P.z) && far > d * 1.12) { const jump = far > 2.4; drop(P.x, P.z, jump ? 0 : Math.atan2(P.x - lx, P.z - lz), still || jump); if (!still && a === st.player && !jump && J && J.app.audio) J.app.audio.tick(); }
        for (const q of pool) { const on = a.root.visible && q.x < 1e8 && !solid(q.x, q.z), near = Math.hypot(P.x - q.x, P.z - q.z); q.k = still ? 1 : Math.min(1, q.k + dt * 7); const fade = Math.min(1, Math.max(0, (3.6 - near) / 1.6)); q.m.visible = on && fade > .02; const s = q.k * fade; q.m.scale.set(.4 + .6 * s, 1, .4 + .6 * s); q.m.position.y = (q.y || 0) - .5 * (1 - s); } }; };
    if (c.climb) st.tickers.push(() => { for (const a of [st.player, ...st.companions]) { const P = a.root.position; if (P.z < -4) { P.y = c.climb(P.x, P.z); a.onClimb = true; } else if (a.onClimb) { P.y = 0; a.onClimb = false; } } });
    mk(st.player, n, 1); st.companions.slice(0, max).forEach((a) => mk(a, 2, .7)); };
}

// ---------- 장면마다의 자리 ----------
// home 주인공, 나머지는 소품과 사람의 자리. [세로 화면, 가로 화면]
const SET = {
  bridge_step: { home: [[-.35, 1.0], [-.6, 2.0]], left_near: [[-2.35, -1.2], [-4.2, -.6]], right_near: [[2.35, -.5], [3.9, .1]], center_far: [[.9, -7.0], [2.4, -6.6]] },
  bridge_dare: { home: [[1.0, 1.75], [1.2, 2.2]], left_near: [[-2.2, .1], [-3.8, .7]], right_near: [[2.5, -1.7], [4.6, -.8]], center_far: [[-.1, -2.9], [-.3, -2.2]], left_far: [[-1.75, -8.0], [-3.2, -7.0]] },
  bridge_ox: { home: [[-1.75, 1.2], [-2.6, 2.2]], right_near: [[2.25, .2], [4.4, .6]], center_far: [[2.3, -4.6], [3.3, -4.4]], left_far: [[-.15, -4.4], [-.4, -4.2]] },
  bridge_fog: { home: [[0, .4], [0, 1.4]], left_near: [[-2.2, -1.5], [-4.0, -.8]], right_near: [[2.2, -1.0], [4.0, -.4]], center_far: [[.15, -5.6], [.2, -5.4]] },
  bridge_voice: { home: [[.2, 1.5], [.4, 2.4]], right_near: [[2.35, -.9], [4.4, -.4]], left_far: [[-1.75, -3.4], [-3.0, -3.4]] },
  bridge_dog: { home: [[.1, 1.4], [.2, 2.4]], left_near: [[-2.4, -.5], [-4.6, .1]], right_near: [[2.3, -.2], [4.2, .4]], center_far: [[-.55, -4.4], [-.8, -4.2]] },
  bridge_split: { home: [[-.2, 1.8], [-.3, 2.8]], left_far: [[-2.35, -6.0], [-4.4, -5.4]], center_near: [[.75, -3.0], [1.1, -2.4]], right_near: [[2.35, .1], [4.4, .7]], right_far: [[2.5, -5.8], [4.7, -4.8]] },
};
// 보는 눈: [바라보는 x, 바라보는 높이, 눈이 더 높은 만큼, 옆으로 비킨 만큼, 뒤로 물린 만큼]. 세로 / 가로
const EYE = {
  bridge_step: [[.1, 3.0, 2.6, -1.2, 6.4], [.3, 2.3, 2.4, -1.4, 5.0]], bridge_dare: [[0, 3.0, 2.6, 2.2, 6.6], [0, 2.2, 2.4, 2.4, 5.0]], bridge_ox: [[.1, 3.3, 2.0, -.8, 6.2], [.3, 2.6, 2.0, -.8, 5.0]], bridge_fog: [[0, 1.7, 6.0, 0, 5.4], [0, 1.2, 5.4, 0, 4.4]],
  bridge_voice: [[.1, 3.5, 1.8, 1.6, 6.6], [.4, 2.7, 1.8, 1.6, 5.0]], bridge_dog: [[0, 2.9, 2.4, 0, 6.2], [0, 2.3, 2.2, 0, 4.8]], bridge_split: [[.1, 2.5, 4.0, 0, 6.6], [.1, 1.8, 3.8, 0, 5.2]],
};
const ENTER = { bridge_step: V(-.6, -2.0, -2.4), bridge_dare: V(3.0, .4, -.6), bridge_ox: V(.6, -1.6, -3.0), bridge_fog: V(0, 3.0, 1.0), bridge_voice: V(2.6, -1.2, -1.0), bridge_dog: V(-3.4, .4, -.6), bridge_split: V(0, 3.4, -1.4) };

/** (c) => { … } */
export const stage = PEN.on ? (c) => {
  const { S } = c, id = (c.spec && c.spec.id) || '', wide = S.right_far.x > 2.4, L = wide ? 1 : 0, T = SET[id], meet = id === 'meet';
  c.wide = wide; c.hooks.noPath = true; if (meet) return meetStage(c);
  if (T) for (const [k, v] of Object.entries(T)) S[k].set(v[L][0], 0, v[L][1]); c.hooks.heroK = 1.4; c.hooks.enter = ENTER[id] || V(-1.4, -1.0, -1.4);
  const e = (EYE[id] || [[0, 3.2, 2.2, 0, 6.4], [0, 2.5, 2.1, 0, 5.0]])[L]; c.hooks.eye = { make: (B) => { const look = V(e[0], e[1], -2.5); return tele({ look, pos: V(e[0] + e[3], e[1] + e[2], B.pos.z + e[4]), fov: B.fov }, 2.2); } };
  const R = [], p = new Part(), q = new Part(), w = new Part(), far = new Part(), K = { c, S, L, wide, p, q, w, far, R, isle: (x, z, r, o) => { R.push([x, z, r * .92, r * .8]); rock(p, x, z, r, o); } };
  // 소품과 사람이 서는 자리마다 바위섬 하나
  const spec = c.spec || {}, seat = { bridge_ox: { right_near: 1.75 }, bridge_dare: { left_far: 2.15, right_near: .0 }, bridge_split: { right_far: 1.0 } }[id] || {}, on = new Set([...(spec.props || []), ...(spec.cast || [])].map((o) => o.slot)); let n = 2; for (const s of on) { const r = seat[s] ?? .98; if (r && !(id === 'bridge_ox' && s !== 'right_near') && !(id === 'bridge_voice' && s === 'left_far') && !(id === 'bridge_dog' && s === 'center_far')) K.isle(S[s].x, S[s].z, r, { seed: n++ }); }
  (SCENE[id] || plain)(K);
  c.live(p.mesh({ lift: .24, side: THREE.DoubleSide })); if (w.pos.length) put(c, w.mesh(two)); if (q.pos.length) put(c, lit(q)); if (far.pos.length) put(c, far.mesh({ shadow: false, lift: .3, side: THREE.DoubleSide }));
  const solid = (x, z) => R.some(([a, b, r, d]) => ((x - a) / r) ** 2 + ((z - b) / d) ** 2 < 1); follow(c, solid); c.light(S.home.x, 1.0, S.home.z + .3, 0xffb870, 3, 4);
} : null;

const SCENE = {
  // 첫 걸음: 난간 줄만 하늘로 휘어 올라가고 발판은 점선이다. 저 끝 바위기둥에 작은 불 하나
  bridge_step({ c, S, L, p, q, w, far }) {
    const x = S.home.x + .3, tx = L ? 7.4 : 2.9, P = [[x, -.7, 0, 1.12], [x + .25, -4.2, 0, 1.0], [lerp(x, tx, .42), -8.4, 1.3, .88], [lerp(x, tx, .72), -12.6, 3.6, .74], [tx, -16.2, 5.0, .6]], side = (s) => P.map(([X, z, y, g], i) => post(p, X + s * g, z, 1.55 + i * .1, { y: y + (i ? lift(X, z) * .6 : 0), lean: s * .06, r: .1 + i * .012, foot: 2.4 }));
    const yy = (X, z, y, i) => y + (i ? lift(X, z) * .6 : 0); c.climb = (X, z) => { if (z > P[1][1]) return 0; let i = 1; while (i < P.length - 2 && z < P[i + 1][1]) i++; const a = P[i], b = P[i + 1], t = Math.min(1, (z - a[1]) / (b[1] - a[1])); return yy(X, z, lerp(a[2], b[2], t), 1) - lift(X, P[1][1]) * .6 * (1 - Math.min(1, (P[1][1] - z) / 3)); }; /* 건너는 이는 난간을 따라 올라간다 */
    rail(w, side(-1), { sag: .45, loops: 4 }); rail(w, side(1), { sag: .45, loops: 4 }); for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], n = 4; for (let k = i ? 0 : 1; k < n; k++) { const t = k / n, X = lerp(a[0], b[0], t), Z = lerp(a[1], b[1], t); ghost(w, X, Z, 1.28 - (i * n + k) * .02, .62, Math.atan2(b[0] - a[0], a[1] - b[1]) * -.5, .02 + i * .004, lerp(a[2], b[2], t) + lift(X, Z) * .6); } }
    for (const [i, z] of [2.0, 3.0, 4.1].entries()) board(p, S.home.x + (i % 2 ? .1 : -.08), z, 1.45, .55, .06 - i * .07, { y: -.05 * i, seed: i + 2, tilt: i === 1 ? -.05 : .02 }); // 여기까지 온 낡은 발판
    spire(far, L ? 7.4 : 2.9, -17, 1.7, 4.6, 3); lampAt(c, far, q, L ? 7.4 : 2.9, 5.7 + lift(L ? 7.4 : 3, 17), -16.6, 1.7); spire(far, L ? -8 : -4.3, -19, 1.9, 2.0, 1);
    mistPass([[-21, 2.6, 1.7, 3, { col: VIO_L }], [-13.4, .2, 1.3, 5, { col: VIO }], [-7.2, -1.7, 1.0, 8, { col: VIO_L }], [-2.4, -2.6, .8, 11, { col: VIO }], [2.6, -3.0, .7, 15, { col: VIO_L, curl: 3 }]])(c);
  },
  // 부르는 또래들: 커다란 바위 고리가 선 섬. 그리로 가는 낡은 발판 가운데 하나가 비었다
  bridge_dare({ c, S, L, p, q, w, far, R }) {
    const F = S.left_far, gap = S.center_far, A = [S.home.x, S.home.z + 2.6], B = [F.x + .7, F.z + 1.7], pts = [A, [S.home.x, S.home.z], [gap.x, gap.z], B];
    along(pts, .78).forEach(([x, z, ry], i) => { if (Math.hypot(x - gap.x, z - gap.z) < .62) return; board(p, x, z, 1.4 - i * .02, .56, ry + Math.sin(i * 7) * .06, { seed: i, tilt: Math.sin(i * 3.1) * .035 }); }); ghost(w, gap.x, gap.z, 1.3, .66, Math.atan2(gap.x - A[0], gap.z - A[1]), .022);
    R.push([S.home.x, S.home.z, .75, 1.6]); for (const s of [-1, 1]) rail(w, [[S.home.x + s * .9, S.home.z - .9, 1.5], [gap.x + s * .95 - .1, gap.z - .1, 1.7], [B[0] + s * .8, B[1], 1.6]].map(([x, z, h]) => post(p, x, z, h, { lean: s * .07, r: .085 })), { sag: .3, loops: 4, down: .5 });
    // 바위 고리
    const X = F.x - .2, Z = F.z - 1.5, RR = L ? 2.5 : 2.55, ring = []; for (let i = 0; i <= 13; i++) { const a = -.25 + i / 13 * 3.64; ring.push([X + Math.cos(a) * RR * .86, 2.1 + Math.sin(a) * RR * 1.12, Z, .5 + Math.sin(i * 2.1) * .1 + (i < 2 || i > 11 ? .28 : 0)]); } for (let i = 0; i < 13; i++) { const a = ring[i], b = ring[i + 1]; p.rod(STONE_D, a[0], a[1], a[2], b[0], b[1], b[2], (a[3] + b[3]) / 2, 9); } for (const i of [3, 5, 8, 10]) { const a = ring[i]; thread(p, [[a[0] - .2, a[1] + .22, Z + a[3]], [a[0] + .02, a[1], Z + a[3] + .03], [a[0] + .06, a[1] - .24, Z + a[3]]], .016); }
    lampAt(c, w, q, X, 2.1 + RR * 1.12 - 1.25, Z, 1.6); thread(w, [[X, 2.1 + RR * 1.12 - .3, Z], [X, 2.1 + RR * 1.12 - 1.0, Z]], .016);
    spire(far, L ? 8.5 : 3.6, -17, 1.6, 3.4, 2); mistPass([[-20, 1.9, 1.5, 21, { col: VIO_L }], [-13, .1, 1.2, 23, { col: VIO }], [-5.6, -2.0, 1.0, 26, { col: VIO_L }], [-.4, -2.8, .8, 28, { col: VIO }], [3.2, -3.2, .7, 31, { col: VIO_L, curl: 3 }]])(c);
    // 먼저 간 또래 둘이 더 있다
    c.after = ({ J, st }) => { for (const [role, dx, dz, pose] of [['child', 1.25, .35, 'stand']]) { const a = npc(role, { pose }); a.root.position.set(F.x + dx, 0, F.z + dz); a.face(S.home.x, S.home.z); st.addActor(a); if (role === 'child') a.wave = 1; } };
  },
  // 안개소: 커다란 소가 안개에 비친 제 그림자를 보고 얼었다
  bridge_ox({ c, S, L, p, w, far, R }) {
    const O = S.left_far, D = S.center_far, x0 = O.x - 3.2, x1 = D.x + 2.6; for (let x = x0, i = 0; x < x1; x += .62, i++) board(p, x, O.z - .7 + Math.sin(i * 5) * .05, 2.9, .5, Math.PI / 2 + Math.sin(i * 9) * .04, { seed: i, tilt: Math.sin(i * 2.3) * .025 }); R.push([(x0 + x1) / 2, O.z - .7, (x1 - x0) / 2, 1.5]);
    for (const dz of [-2.4]) rail(w, [x0 - 2, O.x - 1.7, (O.x + D.x) / 2 + 1.0, x1 + 1.6].map((x, i) => post(p, x, O.z + dz, 1.5 + (i % 2) * .2, { lean: (i % 2 ? 1 : -1) * .05, r: .09 })), { sag: .3, loops: 5, down: .5 });
    for (const [i, a] of along([[S.home.x, S.home.z - .9], [O.x + 1.1, O.z + 1.2]], .95).entries()) ghost(w, a[0], a[1], 1.25, .58, a[2], .018); board(p, S.home.x, S.home.z + 1.0, 1.4, .55, .05, { seed: 4 }); board(p, S.home.x + .1, S.home.z + 1.9, 1.4, .55, -.08, { seed: 7, tilt: .05 });
    // 그림자: 소보다 훨씬 크고, 뿔은 더 크다
    const z = -11.5, s = new Part(), B = (x, y, a, b, r = 0) => s.add(G.ball(22), VIO_D, x, y, 0, a, b, .02, 0, 0, r), X = L ? -1.6 : -.75, Y = lift(1, z) + (L ? 4.1 : 5.1); B(X + .9, Y - .5, 2.5, 1.85); B(X - 1.35, Y + 1.0, 1.42, 1.3); B(X - 1.5, Y + .3, .95, .7); for (const k of [-1, 1]) { B(X - 1.35 + k * 1.5, Y + 1.25, .5, .24, k * -.35); let a = null; for (const [u, v] of [[.7, 1.05], [1.35, 1.45], [1.65, 2.1], [1.5, 2.75]]) { const b = [X - 1.35 + k * u, Y + 1 + v]; if (a) s.rod(VIO_D, a[0], a[1], 0, b[0], b[1], 0, .34 - v * .1, 7); a = b; } } for (const k of [-.9, .0, 1.6, 2.6]) s.rod(VIO_D, X + k, Y - 1.6, 0, X + k, Y - 5.2, 0, .42, 8);
    const m = s.mesh({ shadow: false, receive: false, lift: .5 }); m.scale.z = .02; m.position.z = z; m.userData.tick = (t) => { m.position.x = Math.sin(t * 9) * .02 * (Math.sin(t * .8) > .4 ? 1 : 0); }; put(c, m);
    mistPass([[-13, 6.6, 1.9, 41, { col: VIO_L, depth: 7 }], [-9.2, .7, 1.2, 43, { col: VIO_L }], [-2.6, -1.9, .9, 46, { col: VIO }], [2.8, -3.0, .7, 48, { col: VIO_L, curl: 3 }]])(c); c.after = ({ b, st }) => { const ox = st.actors.find((a) => a.spec && a.spec.id === 'ox'); if (!ox) return; ox.root.scale.multiplyScalar(1.3); for (const t of b.targets.values()) if (t.actor === ox) t.h = new THREE.Box3().setFromObject(ox.root).max.y * 1.5; };
  },
  // 안개 속: 위에서 내려다본다. 켜진 발판 한 칸 말고는 켜켜이 안개뿐이다
  bridge_fog({ c, S, L, p, q, w, R }) {
    const N = S.left_near, M = S.right_near; for (const s of [-1, 1]) { const x = s < 0 ? N.x : M.x, z = s < 0 ? N.z : M.z; rail(w, [[x + s * .5, 3.4, 1.7], [x + s * .1, z - 4.4, 1.7], [x - s * .2, z - 9.5, 1.7]].map(([a, b, h]) => post(p, a, b, h, { lean: s * .06, r: .1, foot: 3 })), { sag: .3, loops: 5, down: .5 }); }
    board(p, S.home.x + .05, S.home.z + 1.25, 1.35, .5, .07, { seed: 5, tilt: .06 }); ghost(w, S.home.x + .03, S.home.z - 1.0, 1.25, .62, 0, .017); ghost(w, S.center_far.x, S.center_far.z, 1.1, .6, .1, .015);
    mistPass([[-21, 5.2, 2.0, 51, { col: VIO_D, depth: 5 }], [-16.5, 2.6, 1.7, 53, { col: VIO, depth: 5 }], [-12.4, .3, 1.5, 55, { col: VIO_L, depth: 5 }], [-8.2, -1.4, 1.3, 57, { col: VIO, depth: 4 }], [-4.4, -2.0, 1.0, 59, { col: VIO_L, depth: 4 }], [3.8, -1.7, .9, 63, { col: VIO, depth: 4, curl: 4 }]])(c);
  },
  // 목소리: 어른이 된 내가 안개에 커다랗게 비친다
  bridge_voice({ c, S, L, p, q, w, far }) {
    const O = S.left_far, A = hero({ age: 34 }); A.setAct('talk'); const big = outline(A, VIO_D, .02), k = L ? 5.2 : 5.9, z = -10.5, hd = A.head.getWorldPosition(new THREE.Vector3()), face = new Part(), ln = (P) => thread(face, P.map(([x, y]) => [hd.x + x, hd.y + y, .06]), .009, INK);
    for (const s of [-1, 1]) ln([[s * .2 - .075, .03], [s * .2 - .03, -.0], [s * .2 + .03, -.0], [s * .2 + .075, .03]]); ln([[-.06, -.13], [-.03, -.165], [.03, -.165], [.06, -.13]]); const fm = face.mesh(two); fm.position.z = 0; big.add(fm); // 감은 눈과 입
    big.scale.setScalar(k); big.position.set(O.x + (L ? 1.4 : 1.6), 2.0 + lift(1, z), z); big.userData.tick = (t) => { big.position.y = 2.0 + lift(1, z) + Math.sin(t * .7) * .08; big.rotation.z = Math.sin(t * .5) * .025; }; put(c, big);
    // 젖은 발자국이 난 발판이 그리로 이어진다
    const T = along([[S.right_near.x - .9, S.right_near.z - 1.3], [O.x + 1.7, O.z - .9], [O.x + .6, O.z - 4]], 1.0); T.forEach(([x, z0, ry], i) => { board(p, x, z0, 1.35, .6, ry, { seed: i + 3 }); w.add(G.ball(10), 0x7fa8c4, x + (i % 2 ? .22 : -.22) * Math.cos(ry), .02, z0 - (i % 2 ? .22 : -.22) * Math.sin(ry), .13, .012, .2, 0, ry, 0).add(G.ball(7), 0x7fa8c4, x + (i % 2 ? .22 : -.22) * Math.cos(ry) + Math.sin(ry) * .24, .02, z0 - (i % 2 ? .22 : -.22) * Math.sin(ry) + Math.cos(ry) * .24, .075, .012, .06); });
    for (const [i, a] of along([[S.home.x - .3, S.home.z - 1.0], [O.x + .7, O.z + .9]], 1.0).entries()) ghost(w, a[0], a[1], 1.2, .58, a[2], .018); board(p, S.home.x + .1, S.home.z + 1.1, 1.4, .55, -.05, { seed: 9, tilt: -.05 });
    rail(w, [[S.right_near.x + 1.25, S.right_near.z + 1.4, 1.7], [S.right_near.x + 1.0, S.right_near.z - 1.6, 1.9], [O.x + 3.0, O.z - 3.2, 1.8]].map(([x, zz, h]) => post(p, x, zz, h, { lean: .06, r: .1, foot: 3 })), { sag: .35, loops: 5, down: .5 });
    mistPass([[-15, 7.4, 1.6, 71, { col: VIO_L, depth: 8 }], [-9.4, 1.5, 1.4, 73, { col: VIO_L, depth: 5 }], [-6.4, -1.3, 1.1, 75, { col: VIO }], [-1.4, -2.5, .8, 77, { col: VIO_L }], [3.0, -3.0, .7, 79, { col: VIO, curl: 3 }]])(c);
  },
  // 강아지: 다리가 옆으로 길게 걸려 있고, 뒤에는 아슬아슬하게 쌓인 큰 바위
  bridge_dog({ c, S, L, p, q, w, far, R }) {
    const D = S.center_far, W = L ? 9 : 5.6; for (let x = -W, i = 0; x < W; x += .66, i++) board(p, x, D.z + Math.sin(i * 5) * .05, 1.7, .54, Math.PI / 2 + Math.sin(i * 9) * .05, { seed: i, tilt: 0, y: .0 }); R.push([0, D.z, W, .85]);
    const posts = [-W - .3, -W * .42, W * .3, W + .4].map((x, i) => post(p, x, D.z - 1.0, 1.75 + (i % 2) * .25, { lean: (i % 2 ? 1 : -1) * .06, r: .1, foot: 3 })); rail(w, posts, { sag: .32, loops: 6, down: .45 });
    const X = L ? 4.6 : 1.7, Z = -9.5, y0 = lift(X, Z); for (const [dx, y, a, b, s] of [[0, 1.0, 1.75, 1.35, 1], [-.35, 3.15, 1.25, .95, 2], [.3, 4.75, 1.45, .8, 3], [-.1, 6.05, .8, .62, 4], [.12, 6.95, .42, .36, 5]]) { p.add(G.ball(18), s % 2 ? STONE_D : STONE, X + dx, y + y0, Z, a, b, a * .8, 0, s, (s % 2 ? -1 : 1) * .06); thread(p, [[X + dx - a * .5, y + y0 + b * .35, Z + a * .72], [X + dx - a * .2, y + y0 + b * .1, Z + a * .8], [X + dx - a * .25, y + y0 - b * .3, Z + a * .76]], .02); } rock(p, X, Z, 2.0, { seed: 4, y: y0 - .2, tall: 1.2 });
    for (const [i, a] of along([[S.home.x, S.home.z - .95], [D.x + .4, D.z + 1.1]], .98).entries()) ghost(w, a[0], a[1], 1.25, .58, a[2], .018); board(p, S.home.x, S.home.z + 1.1, 1.4, .55, .06, { seed: 6, tilt: .04 });
    spire(far, L ? -8 : -3.6, -18, 1.5, 3.8, 1); mistPass([[-20, 1.8, 1.6, 81, { col: VIO_L }], [-12.6, .1, 1.2, 83, { col: VIO }], [-7, -1.6, 1.0, 85, { col: VIO_L }], [-1.8, -2.4, .8, 87, { col: VIO }], [3.0, -3.0, .7, 89, { col: VIO_L, curl: 3 }]])(c);
    // 강아지 목에서 바위까지 팽팽한 줄
    c.after = ({ b, st }) => { const dog = st.actors.find((a) => a.spec && a.spec.id === 'dog'), t = b.targets.get('untie'); if (!dog || !t) return; const s = new Part(), a = dog.root.position; line(s, [a.x + .22, .5, a.z + .25], [t.pos.x - .1, .62, t.pos.z + .1], .12, .024, 0xb0523c); const m = s.mesh(two); m.userData.noBlock = true; st.world.add(m); };
  },
  // 갈림길: 두 갈래로 벌어진 커다란 마른 나무가 가운데 서고, 왼쪽은 고른 발판, 오른쪽은 점선
  bridge_split({ c, S, L, p, q, w, far, R }) {
    const F = S.left_far, N = S.center_near, fz = S.home.z - 2.4, fx = S.home.x, up = along([[fx - .25, fz + .5], [F.x + .55, F.z + 1.2]], .74); up.forEach(([x, z, ry], i) => board(p, x, z, 1.25, .54, ry, { seed: i * 2 })); R.push(...up.map(([x, z]) => [x, z, .6, .45]));
    for (const [i, z] of [fz + 1.3, S.home.z + .9, S.home.z + 1.8].entries()) if (i) board(p, fx + (i % 2 ? .08 : -.05), z, 1.4, .55, .05 - i * .05, { seed: i + 9, tilt: i === 1 ? .04 : -.03 });
    along([[fx + .3, fz + .4], [N.x, N.z], [S.right_far.x - 1.4, S.right_far.z + .4], [S.right_far.x - 1.8, S.right_far.z - 4]], .98).forEach(([x, z, ry], i) => ghost(w, x, z, 1.2, .58, ry, .018));
    // 갈래 나무: 굵은 밑동에서 두 팔이 양쪽으로 휜다
    const X = L ? -.9 : -.62, Z = F.z - 1.2, limb = (P0) => { const pts = L ? P0.map(([x, y, zz, w0]) => [x, y < 2.9 ? y * .8 : 2.32 + (y - 2.9) * .6, zz, w0]) : P0; /* 가로 화면은 낮으니 가지를 옆으로 눕힌다 */ for (let i = 0; i < pts.length - 1; i++) p.rod(i ? 0xb99a7c : 0xb39272, ...pts[i].slice(0, 3), ...pts[i + 1].slice(0, 3), (pts[i][3] + pts[i + 1][3]) / 2, 9); }; const k = L ? 1.15 : 1;
    limb([[X, -3, Z, .75], [X + .05, 1.6, Z, .6], [X, 3.0, Z, .55]]); limb([[X, 2.9, Z, .5], [X - .95 * k, 4.6, Z, .4], [X - 1.35 * k, 6.4, Z, .3], [X - 2.3 * k, 8.0, Z, .2], [X - 2.5 * k, 9.1, Z, .09]]); limb([[X, 2.9, Z, .5], [X + 1.15 * k, 4.4, Z, .38], [X + 2.1 * k, 5.7, Z, .3], [X + 2.5 * k, 7.4, Z, .19], [X + 3.5 * k, 8.5, Z, .08]]); limb([[X - 1.3 * k, 6.2, Z, .2], [X - .5 * k, 7.6, Z, .13], [X - .55 * k, 8.6, Z, .05]]); limb([[X + 2.2 * k, 6.0, Z, .18], [X + 3.2 * k, 6.5, Z, .1], [X + 3.7 * k, 7.3, Z, .04]]);
    for (const [a, b, d] of [[-.25, .4, 1.2], [.2, 1.1, 1.0], [-.05, 1.9, .8], [.3, 2.4, .5]]) thread(p, [[X + a, b, Z + .6], [X + a + .04, b + d * .5, Z + .58], [X + a - .03, b + d, Z + .52]].map(([x, y, zz]) => [x, y * (L ? .72 : 1), zz]), .016); rock(p, X, Z, 1.25, { seed: 3, y: -.02 }); R.push([X, Z, 1.1, .9]);
    // 왼쪽 끝에는 먼저 간 어른들의 불이 나란하다
    for (const [i, a] of [[-1.0, -1.6], [-.2, -2.4], [.7, -3.1]].entries()) lampAt(c, w, q, F.x + a[0], 1.0 + i * .5, F.z + a[1] - i, 1.25);
    rail(w, [[fx - 1.05, fz + 1.2, 1.4], [F.x - .5, F.z + 2.0, 1.5], [F.x - 1.6, F.z - 3, 1.5]].map(([x, z, h]) => post(p, x, z, h, { lean: -.06, r: .09 })), { sag: .28, loops: 5, down: .4 }); rail(w, [[fx + 1.35, fz + 1.4, 1.4], [S.right_far.x + .9, S.right_far.z + 1.4, 1.6], [S.right_far.x + 1.2, S.right_far.z - 4.5, 1.6]].map(([x, z, h]) => post(p, x, z, h, { lean: .06, r: .09 })), { sag: .34, loops: 5, down: .4 });
    mistPass([[-20, 3.2, 1.8, 91, { col: VIO_L, depth: 5 }], [-14, 1.0, 1.4, 93, { col: VIO, depth: 5 }], [-9.4, -1.0, 1.1, 95, { col: VIO_L }], [-3.2, -2.4, .9, 97, { col: VIO }], [3.6, -2.8, .7, 99, { col: VIO_L, curl: 3 }]])(c);
  },
};
// 짧은 물음이 묻는 자리: 넓은 바위 하나와 그 뒤로 이어지는 빈 난간
function plain({ c, S, L, p, q, w, far, R, isle }) {
  const zc = (S.home.z + S.center_near.z) / 2; isle(0, zc, 4.4, { seed: 2, dz: .8, cracks: 6 }); const P = (s) => [[s * 1.3, S.center_near.z - 2.6, 1.8], [s * 1.2 + .5, S.center_near.z - 7, 2.2], [s + 1.6, S.center_near.z - 12, 2.8]].map(([x, z, h]) => post(p, x, z, h, { lean: s * .06, r: .1, foot: 3 }));
  rail(w, P(-1), { sag: .5, loops: 5 }); rail(w, P(1), { sag: .5, loops: 5 }); for (const a of along([[0, S.center_near.z - 2.9], [.5, S.center_near.z - 7], [1.6, S.center_near.z - 12]], 1.05)) ghost(w, a[0], a[1], 1.3, .6, a[2] * .4, .019);
  spire(far, L ? -7.5 : -3.2, -16, 1.8, 4.6, 3); lampAt(c, far, q, L ? -7.5 : -3.2, 5.6 + lift(L ? 7.5 : 3, 16), -15.6, 1.6); spire(far, L ? 8 : 3.8, -19, 1.5, 2.6, 1);
  mistPass([[-21, 2.4, 1.7, 3, { col: VIO_L }], [-12.4, .1, 1.3, 5, { col: VIO }], [-7, -1.7, 1.0, 8, { col: VIO_L }], [4.4, -2.4, .7, 15, { col: VIO, curl: 3 }]])(c);
}
// 만남: 발판 끝. 앞은 허공이고 둘이 나란히 걸터앉는다. 위에는 난간 줄과 등불 하나, 뒤에는 다음 문이 선 바위
function meetStage(c) {
  const { S } = c, z0 = S.center_near.z - .2, f = (c.spec.meet && c.spec.meet.flip) || 1, p = new Part(), q = new Part(), w = new Part(), far = new Part();
  for (let i = 0; i < 2; i++) p.add(G.box(), i ? 0xc7a47a : WOOD, 0, -.06, z0 + .2 - i * 1.02, 3.3, .12, .98, 0, Math.sin(i * 5) * .015, 0); q.add(G.box(), GLOW, 0, -.075, z0 + .705, 3.24, .1, .03); // 맨 끝 발판의 앞면만 켜져 있다
  for (const x of [-1.3, 1.3]) thread(p, [[x, -.05, z0 + .5], [x * 1.02, -.5, z0 + .5], [x * .98, -.95, z0 + .55]], .014, 0x6b5444); p.add(G.box(), WOOD_D, .35 * f, -.86, z0 + .6, .62, .07, .22, .2, .3, .32 * f); thread(p, [[.35 * f, -.05, z0 + .5], [.32 * f, -.45, z0 + .56], [.14 * f, -.8, z0 + .6]], .011, 0x6b5444); // 매달린 헌 발판
  // 굵은 밧줄 난간 하나가 비스듬히 지나가고, 등불은 그 줄에 걸려 있다
  const A = post(p, f * 1.2, z0 - 1.2, 2.05, { lean: f * -.09, r: .1 }), B = post(p, -f * 1.9, z0 - 2.4, 2.75, { lean: f * .07, r: .09 }), rope = line(p, [A[0], A[1] + .1, A[2]], [B[0], B[1] + .1, B[2]], .34, .03, ROPE), [lx, ly, lz] = rope(.36); line(p, [f * 2.8, 1.9, z0 - .4], [A[0], A[1] + .1, A[2]], .12, .03, ROPE);
  thread(w, [[lx, ly, lz], [lx, ly - .16, lz]], .008); q.add(G.ball(12), 0xffcc66, lx, ly - .34, lz, .13, .16, .13); w.add(G.half(10), WOOD_D, lx, ly - .22, lz, .12, .08, .12).add(G.cyl(1, 1, 10), WOOD_D, lx, ly - .5, lz, .08, .03, .08); const g = softGlow(0xffc766, 1.3, 1); g.position.set(lx, ly - .34, lz - .1); g.userData.noBlock = true; c.live(g); c.light(lx, ly - .4, lz + .6, 0xffc470, 1.6, 2.6);
  rock(p, -f * .5, z0 - 3.0, 1.15, { seed: 3, y: .0, tall: .8 }); spire(far, f * 2.7, -14, 1.2, 1.5, 2); spire(far, -f * 2.9, -17, 1.0, 2.6, 1);
  c.live(p.mesh({ lift: .24, side: THREE.DoubleSide })); put(c, w.mesh(two)); put(c, lit(q)); put(c, far.mesh({ shadow: false, lift: .3, side: THREE.DoubleSide }));
  mistPass([[-19, .9, 1.0, 21, { col: VIO_L, w: 1.4, wide: 8 }], [-11, -.1, .7, 23, { col: VIO, w: 1.1, wide: 7 }], [-5.6, -.95, .5, 26, { col: VIO_L, w: .9, wide: 6 }], [z0 + 1.1, -1.35, .3, 28, { col: VIO, w: .7, wide: 5, curl: 3, depth: 2 }]])(c);
}

// ---------- 회상의 우물과 쉬는 자리 ----------
/** 우물 하나: 둥근 테 위에 돌을 얹었다. 물낯(hooks.water)에는 본편이 그림을 입힌다 */
export function wellAt(c, p, rim, stone, light = 0xffe9c0) { const z = c.S.center_far.z + 1.2; p.add(G.lathe([[1.24, 0], [1.42, .04], [1.42, .5], [1.34, .62], [1.2, .62], [1.2, .3]], 24), rim, 0, 0, z); for (let i = 0; i < 12; i++) { const a = i * .5236; p.add(G.ball(10), stone[i % stone.length], Math.cos(a) * 1.32, .63, z + Math.sin(a) * 1.32, .33, .17, .25, 0, -a); }
  const w = new THREE.Mesh(new THREE.CircleGeometry(1.22, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); w.rotation.x = -Math.PI / 2; w.position.set(0, .5, z); w.userData.live = true; c.live(w); c.hooks.water = w; c.hooks.wellPos = new THREE.Vector3(0, .5, z); c.light(0, 1.3, z, light, 3, 9); return z; }
/** 우물: 안개에 뜬 바위 하나. 디디고 온 발판이 아직 켜져 있다 */
export function well(c) { c.wide = c.S.right_far.x > 2.4; c.hooks.mood = tintOf('bridge'); const p = new Part(), q = new Part(), w = new Part(), z = wellAt(c, p, STONE, [STONE, PAPER, STONE_D]); rock(p, 0, z + .5, 3.3, { seed: 2, y: -.02, dz: .9, cracks: 6 });
  for (let i = 0; i < 3; i++) q.add(G.box(), GLOW, -2.0 - i * .85, -.05, z + 3.2 + i * .5, .72, .09, .5, 0, .5, 0).add(G.box(), SIDE, -2.0 - i * .85, -.12, z + 3.2 + i * .5, .7, .08, .48, 0, .5, 0); for (const [x, zz, k] of [[2.9, .4, 0], [3.4, 1.7, .3], [-3.1, -1.6, .2]]) ghost(w, x, z + zz, 1.0, .5, k);
  c.live(p.mesh({ lift: .24, side: THREE.DoubleSide })); put(c, lit(q)); put(c, w.mesh(two)); mistPass([[z - 5.5, -.6, 1.0, 21, { col: VIO_L }], [z - 3.4, -1.4, .8, 23, { col: VIO }], [z + 4.4, -1.5, .6, 26, { col: VIO_L, curl: 3 }]])(c); }
/** 쉬는 자리: 다리 어귀의 넓은 바위. 지나온 난간이 뒤로 이어진다 */
export function rest(c, z) { c.wide = c.S.right_far.x > 2.4; c.hooks.mood = { ...tintOf('yard'), top: 0x4e306c, mid: 0x7a689c }; const p = new Part(), w = new Part(); rock(p, 0, z + .6, 4.6, { seed: 1, y: -.02, dz: .8, cracks: 7 });
  const P = (s) => [[2.7 + s * .8, z - 1.6, 1.5], [3.2 + s * .75, z - 6, 1.6], [2.9 + s * .7, z - 11, 1.7]].map(([x, zz, h]) => post(p, x, zz, h, { lean: s * .06, r: .1 })); rail(w, P(-1), { sag: .3, loops: 4, down: .5 }); rail(w, P(1), { sag: .3, loops: 4, down: .5 });
  along([[2.7, z - 2.2], [3.2, z - 6], [2.9, z - 11]], .82).forEach(([x, zz, ry], i) => board(p, x, zz, 1.3, .56, -ry, { seed: i + 2, tilt: Math.sin(i * 3) * .03 })); p.add(G.ball(12), STONE_D, -2.5, .12, z - .2, .42, .27, .34).add(G.ball(10), STONE, -3.0, .07, z + .2, .24, .15, .2);
  c.live(p.mesh({ lift: .24, side: THREE.DoubleSide })); put(c, w.mesh(two)); mistPass([[z - 15, .6, 1.4, 41, { col: VIO_L }], [z - 8.5, -.9, 1.0, 43, { col: VIO }], [z + 4.6, -2.2, .7, 46, { col: VIO_L, curl: 3 }]])(c); }
