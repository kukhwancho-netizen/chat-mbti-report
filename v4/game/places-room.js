// 끝 장면의 무대 둘: 동트는 들판에 선 「이름이 적힌 문」과, 그 문을 열면 나오는 「내 방」. 하는 일(글, 걷기, 문 열기)은 room.js에 있다.
// 방은 박공지붕 작은 집을 앞에서 자른 모양이다. 큰 것은 창 하나와 책상 위 등불뿐이고 사람은 작다.
import { THREE, rng } from './kit.js';
import { Part, G, INK } from './look.js';
import { softGlow } from './props-bright.js';
import { makeDoor, DOORS } from './door.js';
import { PAPER, tele } from './pen.js';
import { thread, grass } from './places-forest.js';
import { put, two, land } from './places-pen.js';
import { sprout, lit, DOOR } from './props-starpass.js';
import { tintOf } from './tints.js';

const WD = 0xc9a47c, WL = 0xf4dfba, BR = 0xb8553c, MU = 0xd0a055, BL = 0x5f9ab4, GN = 0x86ad5e, ST = 0x9cb6c4, LT = 0xffd070;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** 앞을 보는 납작한 판 하나(구멍이 있어도 된다) */
const sheet = (shape, d = 0) => { const g = (d ? new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 14 }) : new THREE.ShapeGeometry(shape, 14)), o = g.index ? g.toNonIndexed() : g; o.computeVertexNormals(); return o; };
const poly = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
const archOf = (S, x0, x1, y0, y1) => { const r = (x1 - x0) / 2, cx = (x0 + x1) / 2; S.moveTo(x0, y0); S.lineTo(x1, y0); S.lineTo(x1, y1 - r * .55); S.quadraticCurveTo(x1, y1, cx, y1); S.quadraticCurveTo(x0, y1, x0, y1 - r * .55); S.closePath(); return S; };

// ---------- 이름이 적힌 문 ----------
export const NAME_DOOR = { x: .95, z: -5.6, k: 2.1 };
/** 이름판의 두 쪽에 켜질 붓자국. 어느 글자로도 읽히지 않는다(이름 글자는 화면 위의 카드가 보인다) */
function ink(x0, n, amp, step, ph) { const p = new Part(); let a = null; for (let k = 0; k <= n * 3; k++) { const u = k / 3 * 1.35 + ph, b = [x0 + k / 3 * step + Math.cos(u) * amp * .42, Math.sin(u) * amp * (1 - .35 * Math.sin(k * .21)), 0]; if (a) p.rod(LT, a[0], a[1], 0, b[0], b[1], 0, .011 + .004 * Math.abs(Math.sin(u * .5)), 4); a = b; } return lit(p); }
export function nameDoor(c) {
  const { S } = c, tall = S.right_far.x < 3.2, X = tall ? 1 : 1.7, D = NAME_DOOR, p = new Part(), q = new Part(), g = new Part(), r = rng(12);
  c.hooks.mood = { ...tintOf('dawn'), top: 0x9cc8e0, mid: 0xdfe4d8, hor: 0xffe2a8, fog: 0xf2ecd8, stars: 0, discSize: 0 }; c.hooks.heroK = 1.35;
  S.center_far.set(-1.4, 0, -4.4); S.home.set(-.6, 0, 1.4);
  land(c, { seed: 14, z: -4, tufts: 9, keep: 1.1, wide: 4.2 });
  for (const [x, z, w, h] of [[-5.6, -15, 6.4, 3.0], [5.4, -19, 7.2, 4.2]]) p.add(G.half(28), GN, x * X, -1.2, z, w, h + 1.2, w * .5);
  const door = makeDoor({ look: { ...DOORS.first, ...DOOR, wood: WD, dark: 0x9c6847 } }); door.scale.setScalar(D.k); door.position.set(D.x, .1, D.z); door.userData.open(.012); c.live(door); c.hooks.door = door;
  p.add(G.ball(16), ST, D.x, 0, D.z + .7, 2.1, .2, 1.0).add(G.ball(16), WL, D.x, -.05, D.z + 1.5, 2.5, .16, .8);
  // 이름판에 켜질 두 쪽. 문짝에 붙어 함께 열린다
  const plate = [ink(-.24, 13, .056, .0155, .4), ink(.03, 13, .056, .0155, 1.9)]; plate.forEach((m, i) => { m.position.set(.49, 1.2, .1); m.visible = false; const s = softGlow(0xffc766, .62, 0); s.position.set(i ? .14 : -.14, 0, .05); s.userData.tick = () => {}; m.userData.halo = s; door.userData.leaf.add(m, s); s.position.add(m.position); }); c.hooks.plate = plate;
  // 별 풀은 새벽이라 오므렸다. 두어 송이만 아직 켜져 있다
  for (const [x, z, h, rr, b, close] of [[-2.9, -6.6, 2.5, .3, .22, 0], [-3.3, -5.4, 1.4, .2, .28, 1], [3.1, -5.8, 1.9, .24, -.24, 0], [2.7, -3.6, .9, .16, -.3, 1], [-2.6, -5.9, .9, .13, .2, 1]]) { const [sx, sy, sz] = sprout(p, q, x * X, z, h, rr, { b, close }); if (!close) { const s = softGlow(0xffc766, 1.6, .7); s.position.set(sx, sy, sz + .1); s.userData.noBlock = true; c.live(s); } }
  for (let i = 0; i < 10; i++) { const x = (r() * 2 - 1) * 4 * X, z = -2 - r() * 8; if (Math.abs(x - .3) < 1.9 || (x < 0 && x > -3 && z > -6)) continue; grass(g, x, z, .5 + r() * .5, .6, x < 0 ? 0 : Math.PI, GN, .8); }
  // 할아버지 곁의 작은 등불
  const L = [-2.05, -3.7]; p.add(G.cyl(1, .8, 12), WD, L[0], .06, L[1], .17, .1, .17).add(G.half(10), WD, L[0], .52, L[1], .15, .1, .15); for (const s of [-1, 1]) p.rod(WD, L[0] + s * .13, .08, L[1], L[0] + s * .13, .54, L[1], .014, 4); q.add(G.ball(12), LT, L[0], .3, L[1], .12, .17, .12);
  const s1 = softGlow(0xffc470, 2.2, .85); s1.position.set(L[0], .32, L[1] + .1); s1.userData.noBlock = true; c.live(s1); c.light(L[0], .7, L[1] + .4, 0xffcf8a, 2, 3); c.light(D.x, 1.4, D.z + 1.6, 0xffc470, 3.4, 5);
  c.live(p.mesh({ lift: .21, side: THREE.DoubleSide })); put(c, lit(q)); put(c, g.mesh(two));
}
/** 문 앞을 보는 눈. near: 이야기를 나눌 때(문과 두 사람이 함께 든다), door: 문으로 들어갈 때 */
export const doorEye = (kind, portrait) => { const E = { far: portrait ? [0, 3.7, 5.2, 9.4] : [0, 2.9, 4.2, 8.2], near: portrait ? [.02, 3.2, 4.2, 7.0] : [-1.9, 2.5, 3.5, 6.2], door: [NAME_DOOR.x, 1.9, 2.1, 1.2] }[kind], fov = kind === 'door' ? 40 : portrait ? 54 : 40; return tele({ look: V(E[0], E[1], -4.6), pos: V(E[0], E[2], E[3]), fov }, kind === 'door' ? 1 : 2); };

// ---------- 내 방 ----------
const HW = 2.2, EAVE = 4.0, PEAK = 6.0, ZB = -2.6, ZF = 1.05, WIN = [-.78, 1.38, 1.5, 4.05]; // 방의 반너비, 처마와 용마루, 뒷벽과 앞끝, 창(왼·오른·아래·위)
/** 자리: 세계 → [x, y, z, 크기, 바라보는 x, 든 것이 놓일 앞뒤] . 글(story.js의 ROOM)이 말하는 자리와 같다 */
export const SEATS = {
  market: { at: [1.02, 0, -1.52], k: .66 }, // 책상 밑
  bridge: { at: [-.42, 1.56, -2.26], k: .74, dangle: 1 }, // 창틀
  inn: { at: [.93, 1.56, -2.26], k: .76 }, // 창가, 등불 하나 더
  stairs: { at: [-1.6, .56, -1.75], k: .8, pose: 'sleep' }, // 침대
  ferry: { at: [.26, 1.86, -2.95], k: .92 }, // 창문에 비친 나
  flood: { at: [-.66, 0, -1.7], k: .8 }, // 커튼 줄을 잡고
  starpass: { at: [-1.02, 0, .22], k: .86 }, // 의자 옆 바닥
};
export const CHAIR = { x: .12, y: .43, z: -.28 };
export function myRoom(c) {
  const { S } = c, p = new Part(), q = new Part(), thin = new Part(); c.hooks.mood = { ...tintOf('starpass'), discPos: [.02, .235, -1], discSize: .03 }; c.hooks.noPath = true; S.home.set(1.1, 0, 1.0);
  // 들판과 별 풀
  const f = new Part(); for (let i = 1; i < 12; i++) f.add(new THREE.RingGeometry(i * 4 - 4, i * 4, 40, 1).rotateX(-Math.PI / 2).toNonIndexed(), 0xa3bb80, 0, -.3, 0); put(c, f.mesh({ shadow: false, lift: .2 }));
  // 집: 앞을 터놓은 종이 벽(창 구멍), 마루, 두꺼운 테두리 지붕
  const wall = poly([[-HW, 0], [HW, 0], [HW, EAVE], [0, PEAK], [-HW, EAVE]]); wall.holes.push(archOf(new THREE.Path(), ...WIN)); p.add(sheet(wall), PAPER, 0, 0, ZB);
  for (const s of [-1, 1]) p.add(sheet(poly([[0, 0], [ZF - ZB, 0], [ZF - ZB, EAVE], [0, EAVE]])), PAPER, s * HW, 0, ZB, 1, 1, 1, 0, -Math.PI / 2, 0); // 옆벽
  const roof = poly([[-HW - .22, EAVE - .2], [0, PEAK], [HW + .22, EAVE - .2], [HW + .22, EAVE + .06], [0, PEAK + .28], [-HW - .22, EAVE + .06]]); p.add(sheet(roof, .5), BR, 0, 0, ZF - .5); for (let i = 1; i < 7; i++) for (const s of [-1, 1]) { const u = i / 7, x = s * (HW + .22) * u, y = PEAK + .28 - (PEAK - EAVE + .22) * u; thread(thin, [[x, y, ZF + .01], [x - s * .02, y - .24, ZF + .01]], .007); }
  p.add(G.rbox(HW * 2 + .3, .24, ZF - ZB + .1, .03), WD, 0, -.125, (ZF + ZB) / 2); for (const z of [-1.7, -.8, .15]) thread(thin, [[-HW, .004, z], [HW, .004, z]], .006); // 마룻널
  const cx = -HW + 1.05; p.add(G.cyl(1, 1, 28), GN, -.18, .008, -.1, 1.32, .012, .74).add(G.cyl(1, 1, 28), WL, -.18, .014, -.1, 1.12, .012, .6); // 깔개
  // 창: 틀, 살, 창턱
  const [x0, x1, y0, y1] = WIN, frame = archOf(new THREE.Shape(), x0 - .1, x1 + .1, y0 - .02, y1 + .1); frame.holes.push(archOf(new THREE.Path(), x0, x1, y0, y1)); p.add(sheet(frame, .1), WD, 0, 0, ZB + .005); const mx = (x0 + x1) / 2; p.rod(WD, x0, 3.05, ZB + .02, x1, 3.05, ZB + .02, .026, 5).rod(WD, mx, 3.05, ZB + .02, mx, y1, ZB + .02, .026, 5); p.add(G.rbox(x1 - x0 + .46, .09, .52, .03), WL, mx, y0 + .01, ZB + .3);
  // 커튼: 봉 하나, 양쪽 천. 왼쪽 줄이 아래로 내려온다
  p.rod(WD, x0 - .45, y1 + .28, ZB + .22, x1 + .45, y1 + .28, ZB + .22, .03, 6); for (const [s, x] of [[-1, x0 - .22], [1, x1 + .22]]) { p.add(sheet(poly([[-.27, 0], [.3, 0], [.2, -1.5], [.12, -2.2], [.24, -3.0], [-.24, -3.0], [-.14, -2.2], [-.22, -1.5]].map(([a, b]) => [a * -s, b]))), MU, x, y1 + .26, ZB + .2); for (const d of [-.1, .06]) thread(thin, [[x + d, y1 + .2, ZB + .215], [x + d * .7, y1 - 1.3, ZB + .215], [x + d * .5, y1 - 1.94, ZB + .215], [x + d * 1.1, y1 - 2.7, ZB + .215]], .006); p.rod(BR, x - .15, y1 - 1.96, ZB + .23, x + .15, y1 - 1.96, ZB + .23, .035, 5); }
  thread(thin, [[x0 - .1, y1 + .26, ZB + .3], [x0 - .06, 2.4, ZB + .5], [x0 + .02, 1.2, ZB + .66], [x0 + .14, .5, ZB + .86]], .012, BR);
  // 책상과 등불: 이 불이 들판까지 보였다
  p.add(G.rbox(1.42, .08, .78, .03), WD, 1.36, .99, -1.98); for (const [x, z] of [[.74, -1.66], [1.98, -1.66], [.74, -2.3], [1.98, -2.3]]) p.rod(WD, x, 0, z, x, .97, z, .034, 5);
  const lx = 1.72, lz = -1.9; p.add(G.cyl(.8, 1, 14), INK, lx, 1.07, lz, .15, .08, .15).add(G.half(14), BR, lx, 1.62, lz, .19, .13, .19); for (const s of [-1, 1]) p.rod(INK, lx + s * .15, 1.08, lz, lx + s * .17, 1.62, lz, .011, 4); thread(thin, [[lx - .13, 1.7, lz], [lx - .08, 1.86, lz], [lx + .08, 1.86, lz], [lx + .13, 1.7, lz]], .011); q.add(G.ball(14), LT, lx, 1.34, lz, .13, .2, .13);
  for (const [s, o, z] of [[1.6, 1, .15], [5.6, .5, -.05]]) { const g = softGlow(0xffc766, s, o); g.position.set(lx, 1.36, lz + z); g.userData.noBlock = true; c.live(g); } c.light(lx, 1.6, lz + .7, 0xffcf8a, 5, 6);
  for (const [i, [w, col]] of [[.4, BL], [.36, WL], [.3, BR]].entries()) p.add(G.rbox(w, .07, .28, .02), col, 1.05 + i * .02, 1.075 + i * .075, -2.05, 1, 1, 1, 0, i * .12, 0); // 책 몇 권
  // 침대: 머리맡이 벽 쪽
  p.add(G.rbox(1.02, .3, 2.0, .06), WD, cx - .45, .26, -1.6).add(G.rbox(.96, .2, 1.92, .09), PAPER, cx - .45, .48, -1.6).add(G.rbox(1.06, .82, .1, .2), WD, cx - .45, .55, ZB + .08).add(G.rbox(1.06, .5, .1, .14), WD, cx - .45, .33, -.58).add(G.ball(14), PAPER, cx - .45, .66, -2.28, .36, .13, .2);
  p.add(G.rbox(1.04, .1, .92, .05), BL, cx - .45, .57, -1.05); for (const z of [-1.3, -.95]) thread(thin, [[cx - .95, .625, z], [cx + .05, .625, z]], .006);
  // 비어 있는 의자
  const C = CHAIR; p.add(G.rbox(.62, .07, .54, .05), WD, C.x, C.y - .04, C.z).add(G.rbox(.56, .06, .46, .05), BR, C.x, C.y + .015, C.z); for (const [dx, dz] of [[-.26, .22], [.26, .22], [-.26, -.22], [.26, -.22]]) p.rod(WD, C.x + dx, 0, C.z + dz, C.x + dx * .96, C.y - .04, C.z + dz, .03, 5); for (const dx of [-.26, .26]) p.rod(WD, C.x + dx, C.y, C.z - .24, C.x + dx * 1.04, C.y + .74, C.z - .32, .03, 5); for (const dy of [.36, .66]) p.add(G.rbox(.54, .11, .045, .04), WD, C.x, C.y + dy, C.z - .28 - dy * .04);
  for (const [x, z, a] of [[-1.42, -.18, .2], [-1.2, -.24, -.1]]) p.add(G.ball(9), MU, x, .05, z, .075, .055, .14, 0, a, 0).add(G.ball(8), PAPER, x, .075, z - .03, .045, .04, .07, 0, a, 0); // 실내화
  // 들판의 별 풀
  const tall = S.right_far.x < 3.2, out = tall ? [[-2.75, .5, 1.5, .22, -.1], [2.8, .3, 1.9, .24, .1]] : [[-2.9, .4, 2.1, .26, -.12], [-4.0, -1.4, 3.4, .38, -.1], [-5.4, -.4, 1.8, .24, .2], [3.0, .2, 2.4, .28, .12], [4.1, -1.8, 3.9, .4, .12], [5.6, -.6, 2.0, .26, -.2]]; for (const [x, z, h, r, b] of out) { const [sx, sy, sz] = sprout(p, q, x, z, h, r, { b, y: -.3 }); const g = softGlow(0xffc766, r * 6.5, .75); g.position.set(sx, sy, sz + .1); g.userData.noBlock = true; c.live(g); }
  c.live(p.mesh({ lift: .24, side: THREE.DoubleSide })); put(c, lit(q)); put(c, thin.mesh({ shadow: false, lift: .2 }));
}
export const roomEye = (portrait) => tele(portrait ? { look: V(0, 2.2, -1), pos: V(0, 4.1, 9), fov: 54 } : { look: V(0, 2.35, -1), pos: V(0, 4.2, 9.9), fov: 45 }, 2);
/** 창유리에 어린 옅은 물빛. 비친 나의 앞을 덮는다 */
export function pane() { const [x0, x1, y0] = WIN, s = new THREE.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, 3.05); s.lineTo(x0, 3.05); s.closePath(); const g = new THREE.Group(), m = (o, col, a) => { const e = new THREE.Mesh(o, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: a, depthWrite: false, fog: false })); e.userData.noBlock = true; g.add(e); return e; }; m(new THREE.ShapeGeometry(s), 0x7d93b0, .42); for (const x of [-.1, .08]) m(new THREE.PlaneGeometry(.03, .6), 0xffffff, .5).position.set(x + .85, 2.65, .006), g.children.at(-1).rotation.z = -.6; g.position.z = ZB + .01; return g; }
/** 일하는 내가 덮고 자는 겉옷 자리와 창가에 하나 더 켠 등불 */
export function smallLamp() { const p = new Part(), q = new Part(); q.add(G.ball(12), LT, 0, .13, 0, .085, .11, .085); p.add(G.cyl(1, 1, 11), WD, 0, .02, 0, .1, .04, .1).add(G.half(10), WD, 0, .22, 0, .085, .06, .085); const g = new THREE.Group(), s = softGlow(0xffc766, 1.1, .9); s.position.set(0, .14, .05); g.add(p.mesh({ lift: .22 }), lit(q), s); return g; }
