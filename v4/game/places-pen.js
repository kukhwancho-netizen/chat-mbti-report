// 시제품(look=ink1·ink2)의 무대 셋: 밤의 문 앞, 숲, 쉬는 자리. 화면의 반은 비우고, 물건 몇 개와 큰 하늘만 둔다.
import { THREE, rng } from './kit.js';
import { tintOf } from './tints.js';
import { Part, G, toonMat } from './look.js';
import { softGlow } from './props-bright.js';
import { makeProp } from './props.js';
import { makeDoor } from './door.js';
import { forestProp } from './props-forest.js';
import { mushroom, thread, grass, fruit, acorn } from './places-forest.js';
import { PAPER, tele } from './pen.js';
import { INK } from './look.js';

const lit = (p) => { const m = p.mesh({ shadow: false, receive: false, lift: .95 }); m.material = toonMat({ lift: .95 }); return m; }, put = (c, m) => { m.userData.noBlock = true; return c.live(m); }, two = { lift: .22, side: THREE.DoubleSide, shadow: false };
const GR = 0x86ad5e, SAND = 0xeed29a, WOOD = 0xc9a47c, LEG = 0xf4dfba;
// 땅은 모랫빛 물감 한 번, 풀 몇 포기만
function land(c, { seed = 3, z = -1, tufts = 12, keep = 1.6, wide = 7, dome = 0 } = {}) {
  const p = new Part(), g = new Part(), r = rng(seed); if (dome) p.add(new THREE.SphereGeometry(16, 56, 22, 0, 6.2832, 0, .95).toNonIndexed(), SAND, 0, dome - 16, 0); else for (let i = 1; i < 14; i++) p.add(new THREE.RingGeometry(i * 4 - 4, i * 4, 44, 1).rotateX(-Math.PI / 2).toNonIndexed(), SAND, 0, 0, 0); // 땅이 둥글게 휘도록 잘게 나눈다
  const Y = (x, zz) => (dome ? dome - 16 + Math.sqrt(256 - x * x - zz * zz) : 0); put(c, p.mesh({ shadow: false, lift: .2 }));
  for (let i = 0; i < tufts; i++) { const x = (r() - .5) * wide * 2, zz = z + 4 - r() * 13; if (Math.abs(x) < keep) continue; for (let k = 0; k < 5; k++) { const a = (k - 2) * .34, h = .15 + r() * .1; thread(g, [[x + (k - 2) * .02, Y(x, zz), zz], [x + Math.sin(a) * h, Y(x, zz) + Math.cos(a) * h, zz]], .0065); } } // 펜으로 짧게 그은 풀
  put(c, g.mesh(two)); }
const hills = (c, z, list) => { const p = new Part(); for (const [x, w, h] of list) p.add(G.half(26), PAPER, x, -1.5, z, w, h, w * .5); put(c, p.mesh({ shadow: false, lift: .3 })); };

const LX = -1.42, LZ = -.35; // 등불 자리
export { lit, put, two, land, hills }; // 세계마다의 무대(places-<세계>.js)가 함께 쓴다
export function doorPen(c) {
  c.hooks.mood = tintOf('yard'); land(c, { seed: 8, dome: .36, keep: 1.7, tufts: 11, wide: 5, z: 1 });
  const door = makeDoor({ look: 'first' }); door.position.set(.62, .24, -1.7); c.live(door); c.hooks.door = door; c.light(.5, .7, -.7, 0xffc470, 3.2, 2.2);
  put(c, new Part().add(G.cyl(1, .8, 12), WOOD, LX, .415, LZ, .13, .07, .13).add(G.half(10), WOOD, LX, .66, LZ, .085, .05, .085).rod(WOOD, LX - .08, .43, LZ, LX - .08, .7, LZ, .009, 4).rod(WOOD, LX + .08, .43, LZ, LX + .08, .7, LZ, .009, 4).mesh({ lift: .22 })); put(c, lit(new Part().add(G.ball(12), 0xffd070, LX, .55, LZ, .07, .1, .07)));
  const s = softGlow(0xffc470, 1.7, .85); s.position.set(LX, .5, LZ + .05); c.live(s); c.light(LX, .75, LZ + .2, 0xffcf8a, 1.6, 2.4);
}

const SIDE = { market_lost: -1, market_errands: -1, market_coin: -1, market_price: -1 };
export function forestPen(c) {
  const { S } = c, id = (c.spec && c.spec.id) || '', f = SIDE[id] || 1, r = rng(5 + id.length * 3), zb = S.center_far.z, meet = id === 'meet', z0 = S.center_near.z - .2;
  c.hooks.mood = { ...tintOf('market'), discSize: 0 }; if (!meet) c.hooks.heroK = 1.4; /* 숲에서는 멀리서 보므로 얼굴이 보일 만큼 */ c.hooks.prop = (p) => forestProp(id, p); if (!meet) { c.hooks.eye = { make: (B, st) => { const look = new THREE.Vector3(0, st.portrait ? 3.7 : 2.9, -2.5); return tele({ look, pos: new THREE.Vector3(0, look.y + 1.9, B.pos.z + (st.portrait ? 6.6 : 5.4)), fov: B.fov }, 2.2); } }; c.hooks.enter = new THREE.Vector3(f * .8, -.9, -1.6); }
  land(c, { seed: 4 + id.length, z: zb + 5, tufts: 13 });
  const p = new Part(), g = new Part(), q = new Part(), far = new Part(), C = [[0xb8553c, PAPER, LEG, PAPER, INK], [0xd0a055, PAPER, LEG, PAPER, INK], [0xd0a055, PAPER, LEG, PAPER, INK]];
  // 큰 버섯 둘. 갓이 화면 안에 다 들어오게 저쪽은 높고 이쪽은 낮다. 속이 빈 소리 나무가 서는 첫 물음에서는 그 나무가 높은 버섯이다
  const tall = S.right_far.x < 3.2, H = tall ? 1 : .6, own = id === 'market_tent', TOP = [f * 3.5, 5.7 * H, 2.9 * (tall ? 1 : .85)], LOW = [-f * (own ? 2.64 : 3.3), own ? 8.0 : 8.4 * H, own ? 3.1 : 3.1 * (tall ? 1 : .85)];
  if (!meet) { mushroom(p, TOP[0], zb - 2.6, TOP[1], TOP[2], C[0], { seed: 3, lean: f * .03, dome: 1.45 }); if (!own) mushroom(p, LOW[0], zb - 3.6, LOW[1], LOW[2], C[1], { seed: 6, lean: -f * .03, dome: 1.45 }); mushroom(p, f * .6, zb - 15, 4.2 * H, 1.5, C[2], { seed: 9, lean: .04 }); }
  if (id === 'market_drum') S.right_far.set(S.right_near.x + (tall ? .92 : 1.35), 0, S.right_near.z - .1); // 악사가 큰 북에 가리지 않는다
  if (own && !tall) S.right_near.x = 3.9; if (own && tall) { S.home.x = -1.3; S.right_near.x = 1.75; S.right_far.x = .5; S.center_near.set(.1, 0, -2.4); } // 주인공은 솥의 불을 비켜 서고, 요리사는 솥 너머로 얼굴이 보인다 mushroom(p, -f * 3.5, zb + .9, .5, .3, C[0], { seed: 12, gills: false }); mushroom(p, -f * 3.9, zb + 1.2, .3, .2, C[1], { seed: 13, gills: false });
  for (const [x, z, w] of [[-8.5, -13, .5], [-6.2, -19, .5], [8.4, -17, .55]]) { far.rod(PAPER, f * x, 0, zb + z, f * x + .8, 46, zb + z, w, 9); far.rod(PAPER, f * x + .3, 9, zb + z, f * x + 3.4, 13, zb + z - 1, w * .4, 6); }
  // 나무만 한 풀: 한쪽에 몰려 휘어 있다
  if (meet) { mushroom(p, f * 1.02, z0 - 2.0, 2.05, .84, C[0], { seed: 3, lean: f * .02, dome: 1.5 }); for (const [x, z, h, b, s] of [[-1.32, -1.0, 1.3, .7, 1], [-1.5, -.7, .95, .5, 1], [1.4, .2, .9, .6, -1]]) grass(g, f * x, z0 + z, h, b, f * s > 0 ? 0 : Math.PI, GR, .8); } // 만남은 가까이 보므로 버섯 하나와 풀 몇 잎만
  else for (const [x, z, h, b, s] of [[-3.6, -1.4, 6.4, 1.2, 1], [-4.2, -.6, 4.9, .85, 1], [-4.9, -2.2, 7.4, .85, 1], [-5.6, -.9, 5.6, 1.2, -1], [3.4, 1.2, 3.1, 1.2, -1], [3.9, .7, 4.0, .85, -1], [5.8, -3.5, 5.2, .85, 1]]) grass(g, f * x, zb + z, h, b, (f * s > 0 ? 0 : Math.PI) + (r() - .5) * .5, GR, .8);
  // 갓 밑에 실로 매달린 소리 열매와 그 둘레의 노란 빛
  const hz = meet ? z0 - 1.75 : zb - 1.9, HANG = meet ? [[f * .5, 1.42, .11, 2.02]] : [[LOW[0] - f * 1.75, LOW[1] - 3.0, .4, LOW[1]], [LOW[0] + f * 2.15, LOW[1] - 2.0, .44, LOW[1]], [TOP[0] - f * 2.2, TOP[1] - 1.9, .44, TOP[1]], [TOP[0] + f * 1.4, TOP[1] - 1.7, .4, TOP[1]]];
  for (const [x, y, rad, top] of HANG) { fruit(p, q, x, y, hz, rad, { gap: (r() - .5) * .7, col: WOOD, cup: GR }); thread(p, [[x, y + rad, hz], [x + rad * .15, (y + top) / 2, hz], [x, top + rad * .2, hz]], meet ? .004 : .014); const s = softGlow(0xffc766, rad * 8, 1); s.position.set(x, y, hz - rad); s.userData.noBlock = true; c.live(s); }
  if (!meet) acorn(p, f * 3.3, .3, zb + 2.4, .95, { rz: f * 1.35, ry: .4 });
  c.live(p.mesh({ lift: .21 })); c.live(g.mesh(two)) /* 큰 풀잎과 버섯은 눈을 가린다: 컷이 비켜 가게 표시하지 않는다 */; put(c, lit(q)); put(c, far.mesh({ shadow: false, lift: .3 })); hills(c, zb - 32, [[-f * 16, 22, 5], [f * 20, 18, 7]]);
}

export function campPen(c, own = null) {
  const { S } = c, z = S.center_near.z - .6; if (own) own(c, z); else campWood(c, z); // 떠나온 세계가 제 풍경을 내면 그것을, 없으면 숲의 빈터를
  const f = makeProp('fire'); f.position.set(0, 0, z); c.live(f); c.light(0, .7, z, 0xffb070, 6, 8); const s = softGlow(0xffc470, 4.2, .75); s.position.set(0, .6, z); c.live(s);
}
function campWood(c, z) {
  c.hooks.mood = tintOf('yard'); land(c, { seed: 21, z: z + 1, keep: 1.6 }); hills(c, -36, [[-18, 22, 6], [22, 24, 8]]);
  const p = new Part(), g = new Part(); p.rod(WOOD, 4.6, 0, z - 5, 4.3, 3.4, z - 5, .16, 8).rod(WOOD, 4.3, 3.2, z - 5, 3.2, 5.0, z - 5, .08, 6).rod(WOOD, 4.35, 3.0, z - 5, 5.6, 4.7, z - 5, .08, 6).rod(WOOD, 3.7, 4.2, z - 5, 3.8, 5.4, z - 5, .05, 5); for (const [x, y, s] of [[3.1, 5.4, .8], [4.2, 5.9, 1.0], [5.6, 5.1, .85]]) p.add(G.ball(12), GR, x, y, z - 5.1, s, s * .72, s * .7);
  p.add(G.ball(10), 0xcfd3d6, -2.6, .1, z - .3, .4, .26, .32).add(G.ball(10), 0xcfd3d6, -3.1, .06, z + .1, .22, .15, .2); for (const [x, h] of [[-3.7, 1.5], [-3.9, 1.1], [3.1, 1.2]]) grass(g, x, z - 1, h, .85, x < 0 ? 0 : Math.PI, GR, .9);
  c.live(p.mesh({ lift: .22 })); put(c, g.mesh(two));
}
