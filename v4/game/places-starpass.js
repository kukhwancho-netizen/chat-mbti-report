// 일곱째 세계 「별이 돋는 들판」의 무대. 이 파일만 고치면 된다(부르는 표는 worlds.js). stage가 null이면 지금까지의 모습이 그대로 나온다.
// stage(c): c.spec.id가 장면 id다('meet'은 만남, 짧은 물음은 물음의 id). 하늘(c.hooks.mood)과 소품(c.hooks.prop)은 worlds.js가 먼저 걸어 두므로 바꿀 것만 다시 적는다.
// 깊은 밤 들판에 별이 풀처럼 돋아 있고, 먼 언덕 위에 문 하나가 서 있다. 장면마다 큰 것 하나와 보는 눈이 다르다. 마지막 물음에서만 동이 튼다.
import { THREE, rng } from './kit.js';
import { Part, G, INK } from './look.js';
import { softGlow } from './props-bright.js';
import { makeDoor, DOORS } from './door.js';
import { PAPER, tele } from './pen.js';
import { thread, grass, mushroom } from './places-forest.js';
import { put, two } from './places-pen.js';
import { C, sprout, constel, starG, rock, lit, DOOR } from './props-starpass.js';
import { house } from './props-flood.js';
import { wellAt } from './places-flood.js';
import { tintOf } from './tints.js';

const { BR, MU, BL, GN, WD, PL, ST, LT } = C, FIELD = 0xa3bb80;
/** 이 세계의 하늘과 빛에서 바꿀 값만(tints.js의 칸 이름 그대로). null이면 tints.js의 것 */
export const TINT = { top: 0x232c50, mid: 0x4a5a84, hor: 0xc8c4b0, fog: 0x8c98ac, hemiGround: 0xc4cdb4, ridge: [0x5a6a8a, 0x74849c, 0x98a4ac], discPos: [-.13, .3, -1], discSize: .034, stars: 1, ui: '110,130,180' };
// 마지막 물음의 새벽: 별이 오므라들고 옅은 하늘에 해가 낮게 떠오른다
const DAWN = { top: 0x9cc8e0, mid: 0xdfe4d8, hor: 0xffe2a8, fog: 0xf2ecd8, stars: 0, discPos: [-.045, .035, -1], discSize: .085 };

/** 보는 눈: ly 바라보는 높이, up 거기서 눈이 더 높은 만큼, back 물러난 만큼, k 멀리서 당겨 보는 정도, lx·px 좌우 */
const eyeOf = (c, tall, wide) => { c.hooks.eye = { make: (B, st) => { const { ly, up = 1.9, back = 6.6, k = 2.2, lx = 0, px = lx, lz = -2.5 } = st.portrait ? tall : { ...tall, lx: 0, px: 0, back: 5.4, ...wide }, look = new THREE.Vector3(lx, ly, lz); return tele({ look, pos: new THREE.Vector3(px, ly + up, B.pos.z + back), fov: B.fov }, k); } }; };
const field = (c, col = FIELD) => { const g = new Part(); for (let i = 1; i < 14; i++) g.add(new THREE.RingGeometry(i * 4 - 4, i * 4, 44, 1).rotateX(-Math.PI / 2).toNonIndexed(), col, 0, 0, 0); put(c, g.mesh({ shadow: false, lift: .2 })); };
/** 언덕 하나: 꼭대기 높이 h */
const hill = (p, x, z, w, h, col = FIELD, d = w * .6) => p.add(G.half(30), col, x, -1.2, z, w, h + 1.2, d);
/** 잔별: 무릎 높이의 별 풀을 흩어 놓는다. keep 안쪽(가운데 길)과 avoid 둘레는 비운다 */
function sow(p, q, { n = 26, seed = 5, zb = -9.6, X = 1, z0 = -2.4, z1 = -14, w = 4.6, keep = .9, h = [.35, 1.0], close = 0, avoid = [] } = {}) { const r = rng(seed); for (let i = 0, k = 0; i < n && k < n * 5; k++) { const z = z0 + (z1 - z0) * Math.pow(r(), .8), x = (r() * 2 - 1) * w * X; if (Math.abs(x) < keep || avoid.some(([ax, az, ar = 1]) => Math.hypot(ax - x, (az - z) * .5) < ar)) continue; i++; const hh = h[0] + r() * (h[1] - h[0]); sprout(p, q, x, z, hh, .09 + hh * .13, { b: (r() - .5) * .5, tw: r() * 1.2, close, leaf: hh > .55 ? 1 : 0 }); } }
/** 언덕 앞면 위의 한 점: 왼쪽 오른쪽 x와 높이 y를 주면 겉에 붙은 자리가 나온다 */
const onHill = (x0, z0, w, h, d = w * .6) => (x, y, up = .05) => [x, y, z0 + d * Math.sqrt(Math.max(.02, 1 - ((x - x0) / w) ** 2 - ((y + 1.2) / (h + 1.2)) ** 2)) + up];
/** 언덕에 돋은 별자리: 점마다 별, 사이는 언덕을 따라 휘는 가는 줄 */
function onSlope(p, q, at, pts, links, r = .2) { for (const [a, b] of links) thread(p, Array.from({ length: 6 }, (_, i) => { const t = .1 + i * .16; return at(pts[a][0] + (pts[b][0] - pts[a][0]) * t, pts[a][1] + (pts[b][1] - pts[a][1]) * t, .06); }), .026, PAPER); pts.forEach(([x, y, s = 1], i) => { const v = at(x, y, .14); q.add(starG, LT, v[0], v[1], v[2], r * s, r * s, r * s, -.35, 0, i * .7); }); }
const glows = (c, list) => { for (const [x, y, z, s, o = .7] of list) { const g = softGlow(0xffc766, s, o); g.position.set(x, y, z); g.userData.noBlock = true; c.live(g); } };
/** 언덕 위의 문 */
function doorAt(c, x, y, z, k, open = 0, ry = 0) { const d = makeDoor({ look: { ...DOORS.first, ...DOOR } }); d.scale.setScalar(k); d.position.set(x, y, z); d.rotation.y = ry; d.userData.open(open); d.traverse((o) => { o.userData.noBlock = true; }); c.live(d); return d; }
const path = (p, pts, w0, w1) => { for (const s of [-1, 1]) thread(p, pts.map(([x, y, z], i) => [x + s * (w0 + (w1 - w0) * i / (pts.length - 1)), y, z]), .014); };
const spots = (S, ...k) => k.map((n) => [S[n].x, S[n].z, 1.25]);

const SCENES = {
  // 건너편 비탈이 온통 별자리다. 지나온 곳들이 돋아 있다: 고래, 활, 집, 배
  star_open: ({ c, p, q, S, T, X, zb }) => { eyeOf(c, { ly: 3.6, up: 3.1, back: 6.2 }, { ly: 2.5, up: 2.6 }); field(c); const R = T ? 1 : .62, w = T ? 6.4 : 11, h = 9.4 * R, z = zb - 5, at = onHill(0, z, w, h, 5); hill(p, 0, z, w, h, FIELD, 5);
    const move = (ox, oy, s, pts) => pts.map(([x, y, r]) => [(ox + x * s) * (T ? 1 : 1.75), (oy + y * s) * R, r]);
    onSlope(p, q, at, move(-1.7, 3.0, 1.25, [[-1.2, -.05, 1.2], [-.75, .5], [.1, .62, 1.2], [.8, .25], [.7, -.3], [-.1, -.5, 1.1], [-.85, -.42], [1.35, .75], [1.55, .2]]), [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [3, 7], [3, 8]]); // 숲의 고래
    onSlope(p, q, at, move(2.2, 3.5, 1.2, [[-1.05, -.6, 1.2], [-.75, .15], [0, .5, 1.3], [.75, .15], [1.05, -.6, 1.2]]), [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]); // 다리의 활
    onSlope(p, q, at, move(-1.35, 6.0, 1.1, [[-.6, -.6], [-.6, .15], [0, .8, 1.3], [.6, .15], [.6, -.6]]), [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [1, 3]], .19); // 집
    onSlope(p, q, at, move(1.35, 6.3, 1.1, [[-.85, -.1], [-.45, -.6], [.45, -.6], [.85, -.1], [0, -.1], [0, .9, 1.2]]), [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 3]], .19); // 배
    doorAt(c, .2, h - .15, z + .4, T ? 1.0 : .8, .25); sow(p, q, { n: 14, seed: 4, w: 4.6, X, z0: -3.6, z1: zb + 1.4, keep: 1.0, h: [.25, .6], avoid: spots(S, 'left_far') });
    const e = [[-3.0 * X, -1.6, 2.0, .3], [3.0 * X, -1.9, 1.7, .26]].map(([x, zz, hh, r]) => sprout(p, q, x, zz, hh, r, { b: x < 0 ? .3 : -.3 })); glows(c, [...e.map(([x, y, zz]) => [x, y, zz + .1, 2.0]), [0, 4 * R, zb + 1, 9, .28]]); },
  // 별 풀숲 한가운데. 나무만큼 자란 별들이 휘어 내려와 손이 닿는다
  star_map: ({ c, p, q, g, S, T, H, X, zb }) => { eyeOf(c, { ly: 3.8, up: .5, back: 6.0 }, { ly: 2.6, up: .6 }); field(c); const e = [];
    for (const [x, z, h, r, b] of [[-3.5, -.6, 8.4, .82, .16], [3.7, -1.6, 9.8, .95, -.18], [-2.2, -5, 11.2, .72, .1], [2.6, 2.2, 5.4, .62, -.18], [-3.6, 2.4, 5.0, .6, .2], [1.2, -7, 8.6, .6, .16], [4.2, .8, 3.4, .45, -.3], [-4.3, .8, 3.0, .4, .3]]) e.push(sprout(p, q, x * X, zb + z, h * H, r * (T ? 1 : .8), { b, stem: .05, tw: b * 3 }));
    const s = S.center_far; e.push(sprout(p, q, s.x + .5, s.z - .2, 2.5, .72, { b: -.2, stem: .045 })); // 손이 닿는 낮은 별
    for (const [x, z, h, b, a] of [[-4.0, 1.2, 3.4, 1.0, 0], [-3.2, .2, 2.4, .8, 0], [4.0, 1.4, 3.0, .9, Math.PI], [3.1, -.2, 2.2, 1.1, Math.PI], [-1.6, -2.6, 2.0, .6, 0], [2.0, -3, 2.2, .7, Math.PI]]) grass(g, x * X, zb + z, h * (T ? 1 : .7), b, a, GN, .7); glows(c, e.slice(0, 5).concat([e[8]]).map(([x, y, z], i) => [x, y, z + .2, i === 5 ? 3.0 : 3.8, .65])); sow(p, q, { n: 16, seed: 8, X, keep: 1.1, z0: -4.5, z1: zb - 3, h: [.3, .8], avoid: spots(S, 'left_far', 'right_far') }); },
  // 큰 불 하나와 바위. 연기가 하늘로 곧게 오르고 둘레의 별은 봉오리를 오므렸다
  star_fire: ({ c, p, q, S, T, H, X, zb }) => { eyeOf(c, { ly: 4.0, up: 1.3 }, { ly: 2.8, up: 1.3 }); S.center_far.x = T ? -.9 : -1.2; S.right_far.x = T ? 2.45 : 4.4; field(c); const f = S.center_far;
    const r = rng(6); for (let i = 0; i < 11; i++) q.add(starG, LT, f.x + Math.sin(i * 1.9) * (.3 + i * .12), 4.2 + i * .95 * H, f.z - .3, .12 + r() * .1, undefined, undefined, 0, 0, i); // 불티가 별 모양으로 오른다
    hill(p, -5.4 * X, zb - 8, 6.4 * X, 4.6); hill(p, 4.6 * X, zb - 11, 6.4 * X, 6.6); for (const [x, y, z, w, h] of [[3.6, 0, .3, 1.2, 1.7], [4.4, 0, -.8, 1.5, 3.0], [-3.8, 0, .2, .9, .8]]) rock(p, x * X, h * .5, zb + z, w, h * .7, w * .7, x > 0 ? -.14 : .1); doorAt(c, 4.0 * X * (T ? .72 : .9), 6.1 * (T ? 1 : .96), zb - 9.6, .8);
    for (const [x, z, h, b] of [[-3.4, 1.8, 1.5, .2], [-2.8, .4, 1.0, .3], [-3.9, .6, 2.1, .15], [3.2, 3.6, 1.1, -.2]]) sprout(p, q, x * X, zb + z, h, .2, { b, close: 1 }); glows(c, [[f.x, 1.6, f.z + .5, 7.5, .55]]); },
  // 비스듬한 언덕길. 등불이 굽이굽이 이어져 꼭대기의 문까지 간다
  star_umbrella: ({ c, p, q, S, T, H, X, zb }) => { eyeOf(c, { ly: 4.2, up: 1.6, back: 6.0 }, { ly: 3.0, up: 1.6 }); field(c); const R = T ? 1 : .62;
    hill(p, 2.6 * X, zb - 5, 5.6 * X, 6.2 * R, FIELD, 3.6); hill(p, 3.4 * X, zb - 10, 5.4 * X, 10.2 * R, FIELD, 4); hill(p, -5.4 * X, zb - 12, 5.6 * X, 4.4 * R); doorAt(c, 2.5 * X * (T ? 1 : 1.1), 9.6 * R, zb - 8.0, 1.25, .3, -.1);
    const low = onHill(2.6 * X, zb - 5, 5.6 * X, 6.2 * R, 3.6), top = onHill(3.4 * X, zb - 10, 5.4 * X, 10.2 * R, 4), way = [[.2, .5, 0], [1.6, 1.4, 0], [2.7, 2.3, 0], [1.6, 3.3, 0], [2.3, 4.5, 0], [3.3, 6.3, 1], [2.3, 7.4, 1], [2.6, 8.6, 1]].map(([x, y, k]) => (k ? top : low)(x * X, y * R, .02));
    for (const k of [0, 1]) path(p, way.slice(k ? 5 : 0, k ? 8 : 5), k ? .24 : .42, k ? .14 : .24); const L = [way[1], way[2], way[3], way[4], way[6]].map(([x, y, z], i) => [x + (i % 2 ? .5 : -.5), y, z]); for (const [x, y, z] of L) { p.add(G.cyl(.8, 1, 7), WD, x, y + .4, z, .06, 1.0, .06).add(G.half(9), INK, x, y + 1.12, z, .2, .13, .2); q.add(G.ball(10), LT, x, y + .95, z, .16, .17, .16); } glows(c, L.map(([x, y, z]) => [x, y + .95, z + .2, 2.2]));
    for (const [x, y, w] of [[-2.4, 7.4, 1.9], [-3.0, 10.6, 1.5]]) thread(p, [[x * X - w, y * H, zb - 9], [x * X - w * .2, y * H + .2, zb - 9], [x * X + w * .6, y * H + .06, zb - 9], [x * X + w, y * H - .3, zb - 9], [x * X + w * .8, y * H - .6, zb - 9], [x * X + w * .5, y * H - .45, zb - 9]], .035, PAPER); // 바람
    sow(p, q, { n: 15, seed: 15, X, z0: -3.4, z1: zb + 1.6, h: [.3, .8], avoid: spots(S, 'left_far', 'right_near') }); },
  // 텅 빈 벌판에 돌탑 하나. 하늘이 화면의 반이 넘는다
  star_leave: ({ c, p, q, S, T, H, X, zb }) => { eyeOf(c, { ly: 5.0, up: .8, back: 5.4 }, { ly: 3.3, up: .9 }); field(c); hill(p, -4.6 * X, zb - 9, 6.6 * X, 3.4); hill(p, 5.2 * X, zb - 14, 7 * X, 5.2); doorAt(c, -2.6 * X, 3.0, zb - 7.6, .95); const C2 = S.right_far;
    for (const [x, z, h, w] of [[-3.7, -1.2, 1.0, .5], [-3.2, -1.0, .6, .32], [3.9, -3.2, 1.9, .6]]) for (let i = 0, y = 0; i < 4; i++) { const k = 1 - i * .22, hh = h * .2 * k + .06; p.add(G.ball(8), i % 2 ? PL : ST, x * X + Math.sin(i * 2) * .04, y + hh, zb + z, w * k, hh, w * k * .8); y += hh * 1.75; } // 멀리 다른 이들의 돌탑
    glows(c, [[C2.x, 1.9, C2.z - .8, 6.0, .4]]); const g = new Part(), r = rng(3); for (let i = 0; i < 22; i++) { const x = (r() * 2 - 1) * 4.4 * X, z = -3 - r() * 9; if (Math.hypot(x - C2.x, z - C2.z) < 1.6) continue; for (let k = -1; k < 2; k++) thread(g, [[x + k * .05, 0, z], [x + k * .16, .34 + r() * .24, z]], .009); } put(c, g.mesh(two)); },
  // 둥근 언덕마루에 나란히 앉는다. 등 뒤로 하늘이 가득하고 오래된 별이 낮게 걸렸다
  star_question: ({ c, p, q, S, T, H, X, zb }) => { eyeOf(c, { ly: 4.6, up: 1.5, back: 6.4 }, { ly: 3.2, up: 1.5 }); field(c); c.hooks.seatY.right_far = .34; const m = S.right_far; p.add(G.cyl(1, 1, 11), WD, m.x, .17, m.z, .2, 1.3, .2, 0, 0, Math.PI / 2).add(G.cyl(1, 1, 11), PL, m.x - .66, .17, m.z, .16, .012, .16, 0, 0, Math.PI / 2);
    const sky = [[-3.3, 13.8, 1], [-1.9, 12.6, 1.4], [-2.4, 10.9, 1], [-.6, 10.2, 1.2], [.7, 11.5, 1.6], [2.3, 10.9, 1], [2.9, 9.2, 1.3], [1.5, 8.0, 1]].map(([x, y, s]) => [x * X, y * H, zb - 6, s]); for (const [x, y, z, s] of sky) q.add(starG, PAPER, x, y, z, .24 * s, .24 * s, .24 * s, 0, 0, x); for (let i = 0; i < sky.length - 1; i++) { const a = sky[i], b = sky[i + 1]; thread(p, [[a[0], a[1], a[2]], [b[0], b[1], b[2]]], .024, PAPER); }
    hill(p, -5.6 * X, zb - 12, 6 * X, 3.0); hill(p, 4.4 * X, zb - 16, 7 * X, 5.4); doorAt(c, 2.4 * X, 4.7, zb - 13.6, .95); sow(p, q, { n: 20, seed: 23, X, z0: -3.8, z1: zb - 2, h: [.25, .7], avoid: spots(S, 'left_far', 'right_far', 'right_near') }); },
  // 문 바로 앞까지 왔다. 나보다 몇 배 큰 문이 조금 열려 빛이 길게 깔린다
  star_child: ({ c, p, q, S, T, H, X, zb }) => { eyeOf(c, { ly: 4.0, up: 1.5, back: 5.4 }, { ly: 2.7, up: 1.6 }); field(c); const k = T ? 4.1 : 2.75, z = zb - 3.4;
    doorAt(c, .1, .5, z, k, .5); p.add(G.ball(16), ST, 0, .1, z + .7, 3.3, .42, 1.4).add(G.ball(16), PL, 0, -.05, z + 1.7, 3.9, .3, 1.3); const l = new Part(), P2 = [], N = 14, w = k * .3, edge = (t) => { const zz = z + 2.6 + (-1.6 - z - 2.6) * t; return [[-w * (1 + t * 1.1) + .1, .045, zz], [w * (1 + t * 1.3) + .1, .045, zz]]; }; for (let i = 0; i < N; i++) { const [a, b] = edge(i / N), [d, e2] = edge((i + 1) / N); P2.push(...a, ...d, ...e2, ...a, ...e2, ...b); } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P2.length / 3 * 2), 2)); lg.computeVertexNormals(); l.add(lg, 0xffe2a0); put(c, lit(l)); // 문틈으로 나온 빛이 길을 낸다
    const e = []; for (const [x, dz, h, r, b] of [[-3.6, 1.0, 4.6, .52, .2], [-4.2, 0, 6.6, .6, .16], [3.8, .8, 5.4, .56, -.2], [4.3, -.4, 7.6, .62, -.14], [-3.1, 2.4, 2.4, .36, .25], [3.2, 2.6, 2.8, .4, -.25]]) e.push(sprout(p, q, x * X, zb + dz, h * H, r, { b, stem: .04 })); glows(c, [...e.slice(0, 4).map(([x, y, zz]) => [x, y, zz + .2, 2.8]), [0, 2.6 * (T ? 1.2 : 1), z + 1.4, 8, .5]]); sow(p, q, { n: 12, seed: 31, X, keep: 1.8, z0: -3.6, z1: zb + 1, h: [.25, .7], avoid: spots(S, 'left_far', 'right_far') }); },
  // 동이 튼다. 별은 봉오리로 오므라들고, 바위 끝 너머로 지나온 세계들이 조그맣게 보인다
  star_dawn: ({ c, p, q, S, T, H, X, zb }) => { Object.assign(c.hooks.mood, DAWN); eyeOf(c, { ly: 4.2, up: 1.7, back: 6.4 }, { ly: 2.9, up: 1.7 }); field(c, 0xb9c58a); const L = S.left_far;
    for (const [x, y, z, w, h, d, r] of [[L.x - .9, .15, L.z - 1.6, 2.0, .9, 1.3, .08], [L.x + .7, .05, L.z - 1.9, 1.2, .6, 1.1, -.06], [L.x - 2.2, 1.0, L.z - 1.9, 1.5, 2.4, 1.2, .16]]) p.add(G.ball(11), ST, x, y, z, w, h, d, 0, .3, r); thread(p, [[L.x - 2.1, .62, L.z + .4], [L.x - 1.4, .7, L.z + .3], [L.x - .8, .55, L.z + .1]], .014);
    hill(p, 4.6 * X, zb - 5, 5.4 * X, 4.4, 0xb9c58a, 3.6); doorAt(c, 3.0 * X, 4.0, zb - 3.0, 1.15, .2, -.2); path(p, [[S.right_far.x + .2, .06, S.right_far.z], [2.6 * X, .4, zb + .6], [2.2 * X, 1.6, zb - 1.0], [2.8 * X, 3.0, zb - 2.0]], .34, .16);
    const far = zb - 7, y = T ? 2.6 : 1.4, K = T ? 1 : .7; hill(p, -1.6 * X, far - .4, 4.6 * X, y - .1, 0xd9dfc0, 2); mushroom(p, -3.1 * X, far + 1.2, 1.9 * K, .8 * K, [BR, PAPER, PL, PAPER, INK], { seed: 3, dome: 1.4, gills: false, y: y - .5 }); mushroom(p, -2.0 * X, far + 1, 1.3 * K, .55 * K, [MU, PAPER, PL, PAPER, INK], { seed: 6, dome: 1.4, gills: false, y: y - .2 }); house(p, q, { x: -.6 * X, y: y + 1.5 * K, z: far + 1, k: .42 * K, col: MU, tilt: .08, turn: .3, tiles: 0, shut: 0 }); house(p, q, { x: .5 * X, y: y + 2.2 * K, z: far + 1, k: .36 * K, col: BR, tilt: -.08, turn: -.3, tiles: 0, shut: 0 }); thread(p, [[-.2 * X, y + 1.9 * K, far + 1.4], [.0, y + 1.8 * K, far + 1.4], [.24 * X, y + 2.4 * K, far + 1.4]], .02); // 숲과 뜬 집들이 조그맣게
    for (const [x, z, h, b] of [[-3.6, 4.2, 1.2, .2], [-2.6, 5.0, .8, .3], [3.6, 3.0, 1.6, -.2], [3.0, 4.6, .9, -.3], [-.9, -.8, 1.0, .2], [.6, -1.6, 1.3, -.1], [3.9, 1.6, 1.0, .1], [-.2, 1.2, .7, .3]]) sprout(p, q, x * X, zb + z, h, .17, { b, close: 1 }); },
  // 만남: 앉은 두 사람 위로 큰 별 풀 몇 줄기
  meet: ({ c, p, q, g, S }) => { const z0 = S.center_near.z - .2, f = c.spec.meet ? c.spec.meet.flip : 1; field(c); const e = [[1.05, -1.9, 3.0, .34, -.12], [1.4, -1.1, 1.9, .24, -.2], [-1.35, -1.4, 1.5, .2, .14], [.62, -2.7, 3.9, .26, -.06]].map(([x, z, h, r, b]) => sprout(p, q, f * x, z0 + z, h, r, { b: f * b, stem: .017 })); glows(c, e.map(([x, y, z], i) => [x, y, z + .1, [1.7, 1.3, 1.1, 1.4][i]])); sow(p, q, { n: 12, seed: 5, w: 1.7, z0: z0 - 1.0, z1: z0 - 5, keep: .5, h: [.15, .4] }); hill(p, -f * 3.4, z0 - 16, 5, 2.4); },
  // 짧은 물음: 야트막한 언덕과 별 풀 몇 줄기
  other: ({ c, p, q, S, T, H, X, zb }) => { eyeOf(c, { ly: 3.7 }, { ly: 2.7 }); field(c); hill(p, -3.4 * X, zb - 7, 6 * X, 4.6); hill(p, 5 * X, zb - 11, 6.4 * X, 5.4); doorAt(c, -1.8 * X, 4.2, zb - 5.6, 1.15); const e = [[3.3, 0, 7.4, .72, -.18], [3.9, 1.2, 4.6, .5, -.2], [-3.7, 1.0, 3.6, .46, .2], [2.4, -2, 5.0, .46, .1]].map(([x, z, h, r, b]) => sprout(p, q, x * X, zb + z, h * H, r, { b, stem: .04 })); glows(c, e.map(([x, y, z]) => [x, y, z + .2, 3.0])); sow(p, q, { n: 20, seed: 12, X }); },
};

/** (c) => { … } 또는 null */
export const stage = (c) => {
  const { S } = c, id = (c.spec && c.spec.id) || '', T = S.right_far.x < 3.2 && S.center_far.z < -7, p = new Part(), q = new Part(), g = new Part();
  c.hooks.noPath = true; if (id !== 'meet') c.hooks.heroK = 1.4;
  (SCENES[id] || SCENES.other)({ c, p, q, g, S, T, H: T ? 1 : .62, X: T ? 1 : 1.9, zb: S.center_far.z });
  c.live(p.mesh({ lift: .21, side: THREE.DoubleSide })); if (q.pos.length) put(c, lit(q)); if (g.pos.length) put(c, g.mesh(two));
};

/** 회상의 우물: 들판 한가운데의 우물, 둘레에 별 풀 */
export function well(c) { c.hooks.mood = tintOf('starpass'); const p = new Part(), q = new Part(), z = wellAt(c, p, { rim: ST, stone: [ST, PL, 0xb4c6cc] }); field(c); const e = [[-2.4, -.6, 2.3, .3, .2], [2.5, -.9, 2.8, .34, -.2], [-3.1, .8, 1.3, .2, .3], [2.9, 1.0, 1.1, .18, -.3], [-1.5, -2.2, 1.6, .22, .1], [1.3, -2.6, 1.9, .22, -.1]].map(([x, dz, h, r, b]) => sprout(p, q, x, z + dz, h, r, { b })); glows(c, e.slice(0, 3).map(([x, y, zz]) => [x, y, zz + .1, 1.7])); hill(p, 3, z - 9, 6, 2.6);
  c.live(p.mesh({ lift: .21, side: THREE.DoubleSide })); put(c, lit(q)); }
/** 쉬는 자리: 들판의 모닥불, 먼 언덕의 문 */
export function rest(c, z) { c.hooks.mood = tintOf('starpass'); c.hooks.mood.discSize = 0; field(c); const p = new Part(), q = new Part(); hill(p, -3.6, z - 9, 6.4, 3.0); hill(p, 4.6, z - 12, 6, 3.4); doorAt(c, -2.6, 2.75, z - 7.4, .7); const e = [[3.0, -2.6, 2.9, .4, -.2], [3.7, -1.8, 1.7, .28, -.25], [-3.6, -1.6, 1.4, .24, .25]].map(([x, dz, h, r, b]) => sprout(p, q, x, z + dz, h, r, { b })); glows(c, e.map(([x, y, zz]) => [x, y, zz + .1, 1.9])); sow(p, q, { n: 12, seed: 9, w: 4, z0: z - 1.6, z1: z - 5, keep: 1.3, h: [.2, .5] });
  c.live(p.mesh({ lift: .21, side: THREE.DoubleSide })); put(c, lit(q)); }
