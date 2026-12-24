// 여섯째 세계 「서로 붙든 마을」의 무대. 이 파일만 고치면 된다(부르는 표는 worlds.js). stage가 null이면 지금까지의 모습이 그대로 나온다.
// stage(c): c.spec.id가 장면 id다('meet'은 만남, 짧은 물음은 물음의 id). 하늘(c.hooks.mood)과 소품(c.hooks.prop)은 worlds.js가 먼저 걸어 두므로 바꿀 것만 다시 적는다.
// 노을빛 하늘에 집들이 떠 있고, 밧줄과 빨랫줄로 서로를 붙들고 있다. 바닥은 물이 아니라 구름이다. 장면마다 큰 것 하나와 보는 눈이 다르다.
import { THREE, rng } from './kit.js';
import { Part, G, INK } from './look.js';
import { softGlow } from './props-bright.js';
import { PAPER, tele } from './pen.js';
import { thread, grass } from './places-forest.js';
import { put, two } from './places-pen.js';
import { tintOf } from './tints.js';
import { C, house, rope, washing, cloud, lit, lampAt, noteOf, into } from './props-flood.js';

const { BR, MU, BL, GN, WD, PL, CB, RP, LT } = C;
/** 이 세계의 하늘과 빛에서 바꿀 값만(tints.js의 칸 이름 그대로). null이면 tints.js의 것 */
export const TINT = { paint: 0xe9c6a0, top: 0xe8a878, mid: 0xf6cf98, hor: 0xffe6b8, fog: 0xffe8c4, hemiGround: 0xcfe0e0, ridge: [0xcfdfe2, 0xdfe8e6, 0xeef0e8], discPos: [-.1, .2, -1], discSize: .055, stars: 0, ui: '224,160,96' };

/** 보는 눈: ly 바라보는 높이, up 거기서 눈이 더 높은 만큼, back 물러난 만큼, k 멀리서 당겨 보는 정도, lx·px 좌우 */
const eyeOf = (c, tall, wide) => { c.hooks.eye = { make: (B, st) => { const { ly, up = 1.9, back = 6.6, k = 2.2, lx = 0, px = lx, lz = -2.5 } = st.portrait ? tall : { ...tall, lx: 0, px: 0, back: 5.4, ...wide }, look = new THREE.Vector3(lx, ly, lz); return tele({ look, pos: new THREE.Vector3(px, ly + up, B.pos.z + back), fov: B.fov }, k); } }; };
/** 구름 바닥: 흰 종이 위에 뭉게구름을 띄엄띄엄. 앞자락에도 낮은 구름이 겹겹이라 무릎까지 잠긴다. 물처럼 보이지 않게 넓게 칠하지 않는다 */
function floor(c, p, list, { col = PAPER, front = 1, far = 0 } = {}) { const g = new Part(), T = c.S.center_far.z < -7, X = T ? 1 : 2.1, z0 = c.S.home.z; for (let i = 1; i < 14; i++) g.add(new THREE.RingGeometry(i * 4 - 4, i * 4, 44, 1).rotateX(-Math.PI / 2).toNonIndexed(), far && i > far ? 0xf0bc8c : col, 0, 0, 0);
  if (front) for (const [x, dz, w, h] of [[-2.0, 1.7, 1.5, .5], [1.8, 2.3, 1.7, .52], [-.7, 3.9, 1.9, .56], [2.5, 4.7, 1.7, .56], [-2.3, 6.0, 1.9, .6], [.8, 7.4, 2.1, .6]]) cloud(p, x * X, -.1, z0 + dz, w, h, Math.round(9 + dz * 3), 5, 0);
  put(c, g.mesh({ shadow: false, lift: .2 })); list.forEach(([x, z, w, h, y = 0, n = 5], i) => cloud(p, x, y, z, w, h, i + 3, n)); }
/** 구름 결: 짧게 말린 펜 선 몇 개 */
const curls = (p, list, r = .012) => { for (const [x, z, s] of list) thread(p, [[x - .5 * s, .03, z], [x - .2 * s, .12 * s + .03, z], [x + .15 * s, .13 * s + .03, z], [x + .34 * s, .04 * s + .03, z], [x + .2 * s, .0 + .03, z + .06 * s]], r); };
const glows = (c, list) => { for (const [x, y, z, s, o = .7] of list) { const g = softGlow(0xffc766, s, o); g.position.set(x, y, z); g.userData.noBlock = true; c.live(g); } };
/** 큰 밧줄은 나무빛으로 굵게 */
const cable = (p, a, b, sag = .3, r = .05) => rope(p, a, b, sag, r, RP, 10);

const SCENES = {
  // 짐 산더미 옆에서 큰 집 하나가 떠오르려 한다. 밧줄 한 가닥이 말뚝에 걸려 버틴다
  flood_loads: ({ c, p, q, g, S, T, H, X, zb }) => { eyeOf(c, { ly: 3.7 }, { ly: 2.7 });
    const a = house(p, q, { x: -2.0 * X, y: 5.4 * H, z: zb - 1.6, k: T ? 1.3 : 1.05, w: 1.15, h: 1.7, roof: 2.3, col: BR, tilt: .1, turn: .45, door: 0, win: [[-.4, .6], [.42, .6]], bend: -.35 });
    const b = house(p, q, { x: 3.3 * X, y: .9 * H, z: zb - 4, k: 1.25, w: 1.1, h: 1.6, roof: 2.0, col: MU, tilt: -.07, turn: -.5, win: [[-.4, .6]], bend: .4 });
    house(p, q, { x: 2.5 * X, y: 11.2 * H, z: zb - 11, k: .95, col: BL, trim: WD, tilt: -.12, turn: -.3, shut: 0, bend: -.3, tiles: 0 });
    const st = [S.center_far.x - .2, .1, zb + 2.4]; cable(p, a(.2, -.2, .4), st, -.1, .055); p.add(G.cyl(.8, 1, 8), WD, st[0], .4, st[2], .16, .9, .16, 0, 0, -.2); washing(g, a(1, .5, .6), b(-.9, .95, .6), .7, [['shirt', MU, .22, 1.15], ['sheet', PAPER, .42, 1.1], ['sock', BL, .58, 1.2], ['trousers', BL, .76, 1]], { wind: .08 });
    floor(c, p, [[-3.4 * X, zb + 1.5, 1.7, .8], [3.4 * X, zb + .6, 2.1, 1.1], [.6, zb - 3, 2.6, 1.0], [-1.9 * X, zb - 1.2, 1.5, .5, 4.4 * H]]); curls(p, [[-1.6, -3.4, 1.4], [1.9, -4.4, 1.2]]); },
  // 구름에 처마까지 잠긴 집이 흘러오다 큰 나무에 걸렸다. 지붕마루에 이웃이 앉아 있다
  flood_roof: ({ c, p, q, g, S, T, H, X }) => { eyeOf(c, { ly: 3.1, up: 1.5, back: 5.6 }, { ly: 2.5 }); S.right_near.set(T ? 1.95 : 3.8, 0, S.home.z - (T ? .6 : 1.4)); if (!T) S.right_far.x -= .3; S.home.x = T ? -.1 : 0; c.hooks.mood.discPos = [.0, .16, -1]; const { x, z } = S.right_far, top = T ? 1.5 : 1.85; /* 가로에서는 이름표가 지붕에 놓이고 이웃이 그 위로 보이게 */ c.hooks.seatY.right_far = top;
    const r = new Part(); r.add(ridge, BR, 0, 0, 0, 1.75, top + .05, 1.15).add(G.box(), WD, 0, .02, 0, 3.6, .09, 2.36).add(G.box(), PAPER, 0, -.7, 0, 3.0, 1.4, 1.9).add(G.box(), PL, -1.15, top - .05, -.25, .34, .9, .34).add(G.box(), WD, -1.15, top + .4, -.25, .44, .09, .44); for (const [i, n] of [[0, 7], [1, 7], [2, 6]]) for (let j = 0; j < n; j++) { const y = .22 + i * .4, zz = 1.15 * (1 - y / top) + .03, xx = ((j + .5 + (i % 2) * .4) / n * 2 - 1) * 1.5; thread(r, [[xx - .2, y + .06, zz - .03], [xx, y - .08, zz + .08], [xx + .2, y + .06, zz - .03]], .011); } into(p, r, x, .05, z, 1, 0, -.12, 0);
    const tx = x + (T ? 2.15 : 3.1), tz = z - 1.8; bough(p, [[tx + .3, -.6, tz], [tx, 2.4 * H, tz], [tx - .35, 4.8 * H, tz], [tx - 1.2, 6.8 * H, tz]], .5, .26); bough(p, [[tx - .1, 3.0 * H, tz], [tx - 1.6, 3.7 * H, tz + .8], [tx - 3.0, 3.5 * H, tz + 1.1]], .2, .08); bough(p, [[tx - .3, 4.8 * H, tz], [tx - 2.2, 6.2 * H, tz], [tx - 3.9, 6.6 * H, tz]], .22, .07); bough(p, [[tx - .2, 4.4 * H, tz], [tx + 1.2, 6.4 * H, tz]], .24, .12);
    for (const [ax, ay, s] of [[-.6, 8.6, 1.7], [-2.6, 7.7, 1.35], [-4.1, 6.9, .95], [.9, 7.2, 1.4], [-1.5, 9.8, 1.2]]) p.add(G.ball(13), GN, tx + ax, ay * H, tz - .3, s * (T ? 1 : .8), s * .74 * (T ? 1 : .7), s * .7); for (const [ax, ay] of [[-1.1, 8.2], [-2.9, 7.4], [.7, 7.0], [-1.7, 9.6], [-.2, 9.0]]) thread(p, [[tx + ax - .3, ay * H, tz + 1.0], [tx + ax, ay * H - .22, tz + 1.12], [tx + ax + .3, ay * H, tz + 1.0]], .014);
    cable(p, [x - 1.1, top + .1, z + .1], [tx - 2.6, 3.5 * H, tz + 1.0], -.1, .05); thread(p, [[tx - 2.6, 3.55 * H, tz + 1.05], [tx - 2.7, 2.7 * H, tz + 1.2], [tx - 2.5, 1.9 * H, tz + 1.2]], .045, RP); // 풀린 줄이 가지에 감겼다
    house(p, q, { x: -3.6 * X, y: 7.8 * H, z: zbOf(S) - 9, k: 1.05, col: MU, tilt: .1, turn: .4, bend: -.35 }); floor(c, p, [[x - .8, z + 1.1, 1.6, .55], [x + 1.6, z + .9, 1.4, .6], [-3.3 * X, z - 1.4, 1.9, 1.0], [-.7, z - 5, 2.4, .9]]); curls(p, [[-1.0, -3.2, 1.3], [.8, -2.7, 1.0]]); },
  // 높은 데서 내려다본다. 구름 위로 내민 등불이 굽이굽이 길을 이루는데 한 자리가 비었다. 아이는 그 너머에 서 있다
  flood_lamps: ({ c, p, q, S, T, H, X, zb }) => { eyeOf(c, { ly: 1.1, up: 9.2, back: 5.0 }, { ly: .9, up: 6.0, back: 5.0 }); S.left_near.set(T ? -1.5 : -2.6, 0, S.left_near.z); S.right_near.set(T ? 2.2 : 3.6, 0, S.right_near.z - .4); S.left_far.set(T ? -2.9 : -4.6, 0, S.left_far.z + .6); const { z } = S.center_far, n = S.center_near.z, x2 = T ? 1 : 1.5;
    const near = [[.75, n - 1.2], [.3, n - 3.0]], far = [[1.35, z + .3], [2.9, z - 1.4], [1.9, z - 3.6], [-.4, z - 4.6], [-2.6, z - 5.8], [-2.2, z - 8.2]], road = [...near, ...far].map(([a, b]) => [a * x2, b]);
    road.forEach(([lx, lz], i) => { const s = 1.35, y = 1.5; p.add(G.cyl(.7, 1, 7), WD, lx, y / 2, lz, .055, y, .055).rod(WD, lx, y, lz, lx + .34, y + .06, lz, .036, 5); lampAt(p, lx + .34, y - .42, lz, s); q.add(G.ball(11), LT, lx + .34, y - .42, lz, .15 * s, .18 * s, .15 * s); cloud(p, lx, 0, lz, .55, .26, i, 3); }); glows(c, road.map(([lx, lz]) => [lx + .34, 1.08, lz + .1, 2.4]));
    for (let i = 0; i < road.length - 1; i++) if (i !== 1) rope(p, [road[i][0], 1.45, road[i][1]], [road[i + 1][0], 1.45, road[i + 1][1]], .35, .018); const e = road[1]; thread(p, [[e[0], 1.45, e[1]], [e[0] - .3, .7, e[1] - .4], [e[0] - .2, .15, e[1] - .9]], .018); // 줄도 거기서 끊겼다
    for (const [hx, hy, hz, k, col, t] of [[-3.0, 3.5, -5.5, 1.1, BR, .1], [2.9, 2.8, -6.5, 1.1, MU, -.1]]) { const at = house(p, q, { x: hx * X, y: hy * H, z: zb + hz, k, col, tilt: t, turn: -t * 4, bend: t * 3 }); thread(p, [at(0, -.3, .3), [hx * X * .97, hy * H - 1.4, zb + hz + .4], [hx * X * .93, hy * H - 2.2, zb + hz + .5]], .02); } // 줄을 놓친 집은 저만치 떠올랐다
    floor(c, p, [[-3.3 * X, n - 1.0, 1.2, .5], [3.4 * X, n - 3.0, 1.2, .5], [-1.9 * X, z + 2.4, 1.2, .45], [0, z - .2, .9, .3], [3.8 * X, z + .8, 1.4, .6], [-3.4 * X, z - 1.0, 1.6, .7], [.4 * X, z - 7.2, 1.6, .7], [3.9 * X, z - 5, 1.7, .8], [-4.4 * X, z - 4.2, 1.4, .7]], { far: 3 }); },
  // 마주 선 두 집. 창문마다 이웃이 내다보고, 그 사이에 상과 솥이 놓였다
  flood_food: ({ c, p, q, g, S, T, H, X, zb }) => { eyeOf(c, { ly: 3.6, up: .9, back: 5.8 }, { ly: 2.6, up: .9 }); S.right_near.set(T ? 1.85 : 3.2, 0, S.right_near.z + (T ? .9 : .2)); S.center_near.x = T ? -.3 : 0; S.right_far.x = T ? 1.0 : 1.7; S.left_far.x = T ? -1.8 : -2.4; const W = [[-.44, .8, 1.75], [.44, .8, 1.75], [.44, .48, 1.75]], k = T ? 1 : .72, hz = zb - .2, hx = T ? 3.35 : 5.2;
    const a = house(p, q, { x: -hx, y: .5, z: hz, k, w: 1.75, h: 6.0, roof: 3.6, col: BR, turn: .62, tilt: .03, win: W, bend: .25, eave: 1.16 }), b = house(p, q, { x: hx, y: .5, z: hz - .4, k, w: 1.75, h: 5.2, roof: 3.8, col: BL, shut: MU, turn: -.62, tilt: -.03, win: W.map(([x, y, s]) => [-x, y, s]), bend: -.25, eave: 1.16 });
    for (const [at, s, list] of [[a, 1, W], [b, -1, W]]) list.forEach(([wx, wy, ws], i) => { const h = s > 0 ? 6.0 : 5.2, v = at(wx * s, wy + .0 / h, .9 + .14 * wy), e = i % 3, col = [WD, PL, MU][e], r = .24 * k; p.add(G.ball(9), col, v[0], v[1], v[2] + .06, r, r * .95, r * .8); for (const u of [-1, 1]) p.add(e === 1 ? G.cap(.5, 1, 6) : G.ball(7), col, v[0] + u * r * .6, v[1] + r * (e === 1 ? 1.3 : .85), v[2] + .06, r * .34, r * (e === 1 ? .5 : .34), r * .3).add(G.ball(5), INK, v[0] + u * r * .36, v[1] + r * .08, v[2] + .06 + r * .78, r * .13); }); // 내다보는 얼굴들
    washing(g, a(.9, 1.02, .7), b(-.9, 1.1, .7), .9, [['sheet', PAPER, .3, 1.2], ['shirt', BR, .5, 1.1], ['cloth', MU, .66, 1.2]]); washing(g, a(.95, .62, .8), b(-.95, .72, .8), .6, [['sock', BL, .36, 1.2], ['sock', BR, .46, 1.2], ['trousers', MU, .62, 1]]);
    floor(c, p, [[-3.1 * X, zb + 1.7, 1.6, .6], [3.1 * X, zb + 1.5, 1.6, .6], [0, zb - 4, 2.6, 1.3]]); curls(p, [[-.2, -4.6, 1.2], [1.4, -2.8, 1]]); },
  // 탑처럼 피어오른 큰 구름 앞에 상자 하나. 소리가 줄을 타고 올라간다
  flood_chest: ({ c, p, q, S, T, H, X, zb }) => { eyeOf(c, { ly: 2.9, up: 1.3, back: 4.4, lx: .05 }, { ly: 2.1, up: 1.3, back: 4.6 });
    c.hooks.mood.discPos = [-.02, .2, -1]; c.hooks.mood.discSize = .042; S.left_near.set(T ? -1.6 : -3.0, 0, S.left_near.z + (T ? .5 : .2)); S.center_near.set(T ? .35 : .5, 0, S.center_near.z - (T ? .5 : .2)); S.home.x = T ? -.7 : -1.0; S.right_far.x = T ? 2.4 : 3.6; const f = T ? 1 : 1.5; for (const [x, y, s] of [[1.5, .9, 1.9], [3.5, .9, 1.8], [2.4, 2.9, 1.9], [.9, 3.4, 1.2], [3.7, 3.7, 1.5], [2.0, 5.2, 1.5], [3.2, 5.7, 1.3], [2.5, 7.1, 1.05]]) p.add(G.ball(16), PAPER, x * f, y * H, zb - 3.4 - s * .3, s * f, s * .92 * (T ? 1 : .8), s * .8); for (const [x, y, s] of [[1.5, 2.1, .7], [2.9, 4.4, .7], [2.2, 6.3, .5], [3.6, 2.3, .6]]) p.add(G.ball(12), CB, x * f, y * H, zb - 1.9, s * f, s * .26, s * .2);
    const a = house(p, q, { x: -2.9 * X, y: 5.0 * H, z: zb - 3.6, k: 1.15, col: MU, turn: .45, tilt: .1, bend: -.4, door: 0 }), k = S.center_near; rope(p, a(.3, -.25, .4), [k.x - .7, 1.0, k.z - .3], .4, .026, RP); // 마을에서 던져 건 줄
    const n = T ? 9 : 8; let last = null; for (let i = 0; i <= n * 3; i++) { const t = i / (n * 3), v = [k.x + .15 - Math.sin(t * 7) * (.35 + t * .8) * (T ? 1 : 1.4), 2.6 + t * (T ? 4.9 : 2.7), k.z - .6 - t * 3]; if (last) thread(p, [last, v], .012); if (i % 3 === 1) noteOf(p, v[0], v[1] + .06, v[2] + .05, 1.15); last = v; }
    floor(c, p, [[-3.0 * X, zb + 1.8, 1.7, .7], [k.x, k.z - .7, 1.5, .34], [2.9 * X, zb + 2.3, 1.4, .6]]); curls(p, [[-1.6, -3.6, 1.1], [1.5, -3.0, 1.1]]); },
  // 집들을 꽃다발처럼 한데 묶었다. 우리는 그 앞 지붕 위에 모여 앉는다
  flood_song: ({ c, p, q, g, S, T, H, X, zb }) => { eyeOf(c, { ly: 4.3, up: 2.2, back: 7.0 }, { ly: 3.1, up: 1.9 }); c.hooks.seatY.left_far = .5; S.left_far.x = T ? -2.75 : -4.2; S.left_near.x = T ? -1.0 : -2.0; c.hooks.mood.discPos = [-.13, .24, -1]; c.hooks.mood.discSize = .036; const L = S.left_far;
    p.add(G.box(), WD, L.x, .25, L.z, 1.15, .5, .9).add(G.box(), BR, L.x, .5, L.z, 1.25, .06, 1.0);
    const z = zb - 4, foot = [.2, .3, zb - .6], ks = [], set = T ? [[-2.5, 3.6, -.5, 1.0, BR, .16], [2.6, 3.9, -.5, 1.0, MU, -.16], [.1, 5.0, .4, 1.15, BL, .02], [-2.0, 8.3, -1.5, .95, MU, .12], [2.1, 8.8, -1.5, .95, BR, -.12], [.1, 11.4, -2.5, .85, BR, .05]] : [[-6, 2.6, -.5, .9, BR, .16], [6, 2.8, -.5, .9, MU, -.16], [-2.4, 3.6, .3, .95, BL, .06], [2.5, 3.9, .3, .95, BR, -.06], [-4.4, 5.9, -2, .75, MU, .1], [4.6, 6.2, -2, .75, BL, -.1]];
    for (const [x, y, dz, k, col, t] of set) { const at = house(p, q, { x, y, z: z + dz, k, col, shut: col === BL ? MU : BL, tilt: t, turn: -t * 3, bend: t * 2.4, tiles: k > .9 ? 1 : 0 }); ks.push(at); cable(p, at(0, -.32, .3), foot, .0, .034); }
    p.add(G.torus(.3, 12), RP, foot[0], 1.0, foot[2] - .1, .24, .24, .3, Math.PI / 2).add(G.torus(.3, 12), RP, foot[0], 1.16, foot[2] - .1, .24, .24, .3, Math.PI / 2).add(G.cyl(.8, 1, 8), WD, foot[0], .4, foot[2], .2, .9, .2); // 한데 맨 매듭
    washing(g, ks[0](.9, .4, .9), ks[2](-.9, .3, .9), .4, [['sock', MU, .3, 1.1], ['cloth', BL, .6, 1.2]]); washing(g, ks[2](.9, .35, .9), ks[T ? 1 : 3](-.9, .45, .9), .4, [['shirt', BR, .5, .95]]);
    glows(c, set.slice(0, 5).map(([x, y, dz, k]) => [x, y + 1.0 * k, z + dz + 1.6, 3.0 * k, .3]));
    floor(c, p, [[-3.6 * X, zb + .4, 1.7, .9], [3.5 * X, zb + .2, 1.9, 1.0]], { col: 0xd9a48e, front: 0 }); for (let r = 0; r < 9; r++) for (let i = -4; i <= 4; i++) { const x = (i + (r % 2) * .5) * 1.25, zz = 6.1 - r * 1.5; thread(p, [[x - .5, .03, zz], [x, .03, zz + .34], [x + .5, .03, zz]], .016); } }, // 기와 줄이 보이는 넓은 지붕
  // 바람 부는 구름 끝. 꼬리에 편지를 단 연들이 멀리 건너편 집까지 줄지어 있다
  flood_kite: ({ c, p, q, g, S, T, H, X, zb }) => { eyeOf(c, { ly: 4.7, up: 1.2, back: 6.8, lx: -.1 }, { ly: 3.3, up: 1.2 }); S.left_far.x = T ? -2.5 : -3.8; S.left_near.x = T ? -.7 : -1.5; S.home.x = T ? 1.0 : .9; c.hooks.mood.discPos = [-.1, .24, -1];
    const far = house(p, q, { x: -2.6 * X, y: 7.2 * H, z: zb - 13, k: 1.15, col: BL, shut: MU, turn: .4, tilt: .06, bend: .6 }); cloud(p, -2.6 * X, 6.7 * H, zb - 13, 2.4, .8, 5); // 건너편 친구네
    const s0 = [2.3 * X, 10.6 * H, zb - 4]; for (const [part, col] of [['kL', BR], ['kR', MU]]) p.add(part === 'kL' ? kL : kR, col, s0[0], s0[1], s0[2], 1.5 * (T ? 1 : .8), 1.5 * (T ? 1 : .8), 1, 0, 0, -.42); const kx = T ? .55 : .42; p.rod(WD, s0[0] - kx, s0[1] - 1.2 * (T ? 1 : .8), s0[2] + .05, s0[0] + kx, s0[1] + 1.2 * (T ? 1 : .8), s0[2] + .05, .03, 5);
    const tail = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [s0[0] - kx - .05 - t * 3.6 * X, s0[1] - 1.4 * (T ? 1 : .7) - Math.sin(t * 6.5) * .55 - t * 1.6 * H, s0[2]]; }); thread(p, tail, .016); tail.forEach((v, i) => { if (i % 2) p.add(G.box(), i % 4 === 1 ? PAPER : PL, v[0], v[1], v[2] + .03, .5, .34, .02, 0, 0, .4 * Math.cos(i)); });
    for (const [x, z, h, b] of [[3.6, 1.0, 5.6, .9], [4.1, .2, 7.0, 1.1], [3.2, -.8, 4.4, .8], [4.7, 1.2, 6.2, 1.0], [2.7, -1.6, 3.4, .7]]) { grass(g, x * (T ? 1 : 1.7), zb + z, h * (T ? 1 : .7), b, Math.PI, GN, .7); const tx = x * (T ? 1 : 1.7) - h * (T ? 1 : .7) * .5 * b; p.add(G.cap(.5, 1, 7), MU, tx + .25, h * (T ? 1 : .7) * (.98 - .1 * b), zb + z, .2, .5, .18, 0, 0, .95); }
    rope(p, far(.6, -.2, .4), [-.9 * X, .3, zb - 1], 1.2, .018); floor(c, p, [[-3.5 * X, zb + .8, 1.8, .7], [3.3 * X, zb + 1.8, 1.6, .5], [-.4, zb - 5, 2.8, 1.0]]); curls(p, [[-1.8, -3.5, 1.4], [.6, -4.8, 1.4], [1.9, -2.6, 1.0]]); },
  // 만남: 흔들리는 집 하나와 줄 하나
  meet: ({ c, p, S }) => { const z0 = S.center_near.z - .2; floor(c, p, [[-1.5, z0 - 1.6, .75, .4], [1.55, z0 - 1.3, .7, .34], [.1, z0 - 6, 2.4, .9]], { front: 0 }); for (const [x, dz, w, h] of [[-.75, 1.5, .62, .13], [.8, 1.75, .7, .14], [-.1, 2.5, .8, .15], [.95, 3.0, .6, .14], [-1.0, 3.2, .7, .15]]) cloud(p, x, -.03, z0 + dz, w, h, Math.round(4 + dz * 3), 4); },
  // 짧은 물음: 빨랫줄로 이어진 집 셋이 나란히
  other: ({ c, p, q, g, S, T, H, X, zb }) => { eyeOf(c, { ly: 3.6 }, { ly: 2.6 });
    const a = house(p, q, { x: -3.0 * X, y: 1.6 * H, z: zb - 1, k: 1.15, col: MU, turn: .4, tilt: .05, bend: .35 }), b = house(p, q, { x: .5, y: 4.4 * H, z: zb - 4, k: 1.2, col: BL, shut: BR, turn: -.15, tilt: -.05, bend: -.35 }), d = house(p, q, { x: 3.3 * X, y: 2.2 * H, z: zb - 1.4, k: 1.15, col: BR, turn: -.45, tilt: -.08, bend: .3 });
    washing(g, a(.9, .9, .7), b(-.9, .3, .9), .6, [['shirt', BR, .4, 1.1], ['sock', BL, .62, 1.2]]); washing(g, b(.9, .3, .9), d(-.9, .9, .7), .6, [['sheet', PAPER, .4, 1.1], ['cloth', MU, .66, 1.1]]); cable(p, b(0, -.3, .3), [.3, .2, zb], .1); floor(c, p, [[-3.2 * X, zb + 1.4, 1.7, .7], [3.2 * X, zb + 1.2, 1.8, .8], [0, zb - 6, 2.8, 1]]); curls(p, [[-1.4, -3.6, 1.2], [1.6, -4.2, 1.2]]); },
};
const zbOf = (S) => S.center_far.z;
// 가지: 점들을 따라 굵기가 줄어드는 나무
const bough = (p, pts, r0, r1) => { for (let i = 0; i < pts.length - 1; i++) { const n = pts.length - 1, a = r0 + (r1 - r0) * i / n, [x, y, z] = pts[i], [u, v, w] = pts[i + 1]; p.rod(0xc4a07c, x, y, z, u, v, w, a, 9); } };
// 맞배지붕(마루가 옆으로 길다). 크기 1
const ridge = (() => { const P = [], A = [-1, 0, 1], B = [1, 0, 1], D = [1, 0, -1], E = [-1, 0, -1], U = [-.92, 1, 0], V = [.92, 1, 0], f = (...t) => t.forEach((v) => P.push(...v)); f(A, B, V, A, V, U, D, E, U, D, U, V, E, A, U, B, D, V); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.computeVertexNormals(); g.userData.edge = ''; return g; })();
const half = (s) => { const h = new THREE.Shape(); h.moveTo(0, .8); h.lineTo(s * .62, .1); h.lineTo(0, -.8); h.lineTo(0, .8); const g = new THREE.ExtrudeGeometry(h, { depth: .02, bevelEnabled: false }); g.computeVertexNormals(); g.userData.edge = ''; return g.index ? g.toNonIndexed() : g; }, kL = half(-1), kR = half(1);

/** (c) => { … } 또는 null */
export const stage = (c) => {
  const { S } = c, id = (c.spec && c.spec.id) || '', T = S.right_far.x < 3.2 && S.center_far.z < -7, p = new Part(), q = new Part(), g = new Part(), meet = id === 'meet';
  c.hooks.noPath = true; if (!meet) c.hooks.heroK = 1.4;
  (SCENES[id] || SCENES.other)({ c, p, q, g, S, T, H: T ? 1 : .62, X: T ? 1 : 1.9, zb: S.center_far.z, meet });
  c.live(p.mesh({ lift: .21, side: THREE.DoubleSide })); if (q.pos.length) put(c, lit(q)); if (g.pos.length) put(c, g.mesh(two));
};

/** 우물 하나: 둥근 테 위에 돌을 얹었다. 물낯(hooks.water)에는 본편이 그림을 입힌다 */
export function wellAt(c, p, { rim = PL, stone = [PAPER, CB, PL] } = {}) { const z = c.S.center_far.z + 1.2; p.add(G.lathe([[1.24, 0], [1.42, .04], [1.42, .5], [1.34, .62], [1.2, .62], [1.2, .3]], 24), rim, 0, 0, z); for (let i = 0; i < 12; i++) { const a = i * .5236; p.add(G.ball(10), stone[i % 3], Math.cos(a) * 1.32, .63, z + Math.sin(a) * 1.32, .33, .17, .25, 0, -a); }
  const w = new THREE.Mesh(new THREE.CircleGeometry(1.22, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); w.rotation.x = -Math.PI / 2; w.position.set(0, .5, z); w.userData.live = true; c.live(w); c.hooks.water = w; c.hooks.wellPos = new THREE.Vector3(0, .5, z); c.light(0, 1.3, z, 0xffe9c0, 3, 9); return z; }
/** 회상의 우물: 구름 사이에 뚫린 우물 하나, 둘레에 뜬 집과 빨랫줄 */
export function well(c) { c.hooks.mood = tintOf('flood'); const p = new Part(), q = new Part(), g = new Part(), z = wellAt(c, p); floor(c, p, [[-2.5, z - .4, 1.2, .5], [2.5, z - .7, 1.3, .55], [-.2, z - 2.4, 1.9, .6], [-2.0, z + 2.3, .9, .28], [2.1, z + 2.6, .9, .28]], { front: 0 });
  const a = house(p, q, { x: -2.9, y: 1.3, z: z - 3.4, k: .72, col: MU, tilt: .07, turn: .4, bend: -.3 }), b = house(p, q, { x: 2.9, y: 1.7, z: z - 3.8, k: .72, col: BR, tilt: -.07, turn: -.4, bend: .3 }); washing(g, a(.95, .9, .7), b(-.95, .9, .7), .45, [['sheet', PAPER, .3, .7], ['shirt', BL, .5, .7], ['sock', MU, .7, .8]]); for (const [at, x] of [[a, -1.35], [b, 1.35]]) rope(p, at(0, -.3, .4), [x, .6, z - .3], .2, .022, RP);
  c.live(p.mesh({ lift: .21, side: THREE.DoubleSide })); put(c, lit(q)); put(c, g.mesh(two)); }
/** 쉬는 자리: 밤이 되어 창마다 불이 켜졌다. 묶어 둔 집들이 구름 위에서 잔다 */
export function rest(c, z) { c.hooks.mood = tintOf('yard'); const p = new Part(), q = new Part(), g = new Part(); floor(c, p, [[-3.6, z - 1.6, 1.4, .5], [3.4, z - 1.9, 1.6, .55], [.3, z - 5, 2.4, .7], [-2.1, z + 2.0, 1.0, .24], [2.3, z + 2.4, 1.1, .24]], { front: 0 });
  const a = house(p, q, { x: -3.0, y: .9, z: z - 6, k: .9, col: MU, tilt: .06, turn: .4, bend: -.3 }), b = house(p, q, { x: 3.0, y: 1.5, z: z - 6.6, k: .95, col: BR, tilt: -.06, turn: -.4, bend: .3 }); washing(g, a(.95, .8, .7), b(-.95, .6, .7), .4, [['sock', BR, .34, 1], ['shirt', PAPER, .6, .9]]); rope(p, b(0, -.3, .4), [1.7, .1, z - 1.6], .3, .03, RP);
  c.live(p.mesh({ lift: .21, side: THREE.DoubleSide })); put(c, lit(q)); put(c, g.mesh(two)); }
export { floor, cable, curls };
