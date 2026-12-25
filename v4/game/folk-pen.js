// 길에서 만나는 이들의 새 몸(곰·너구리·수달·다람쥐·고슴도치·사슴·부엉이·고양이·거북). 짓는 법은 animals-pen.js, 표는 animals.js의 NPC에 있다.
// 주인공보다 눈에 띄지 않게: 색을 더 묽게, 눈은 조금 작고 반짝이는 점 없이(dim), 덩어리도 성기게(lite) 짓는다. 빛깔은 표의 {fur, light, dark}를 그대로 쓴다.
import { G, INK, Part } from './look.js';
import { QUOK, U, BODY, FACE, surface, ball, decal, oval, stroke, limb, fine, both, muzzle } from './animals-pen.js';
import { behind, slab, fluff, wire, bands, mix, disc, nostrils, HOOF } from './zodiac-pen.js';

const BASE = { own: true, dim: true, lite: 22, rows: 15, eyeR: [2.9, 3.3], color: (C) => C };
const EAR = surface([[0, -4], [6.6, 0], [7.6, 8], [4, 17], [0, 21]], .5, 9);
const RING = [[[6, 6, -17], [27, 3.5, -26], [43, 9, -22], [50, 23, -17], [48, 37, -15]], [6, 9, 10.4, 10, 7]];
/** 이미 놓은 덩어리의 뒤쪽을 다른 색으로 */
function backside(p, c, z) { const k = new Part().add(G.box(), c).col.slice(0, 3); for (let i = 0; i < p.pos.length; i += 9) if (p.pos[i + 2] + p.pos[i + 5] + p.pos[i + 8] < z * 3 * U) for (let j = 0; j < 9; j++) p.col[i + j] = k[j % 3]; }
const whisk = (p) => both((k) => { for (const [a, b] of [[-14, -12.6], [-18.6, -19.4]]) stroke(p, FACE, [[k * 17, a], [k * 27, b]], .5, .008); });

export const FOLK = {
  // 열매지기 곰: 넉넉한 몸집, 작은 동그란 귀
  bear: { ...BASE, size: .92, tilt: .05, face(p, C) { muzzle(p, C.light, -16.5, 16, 10.4); }, ear(p, C, k) { disc(p, C, k, 10.4, 10.2, 6, C.light, 5.6, 5.6); }, earAt: [25.5, 22.5, -2], earRy: .3,
    tail(p, C) { p.add(G.ball(10), C.fur, 0, 11 * U, -26 * U, 7 * U); } },
  // 악사 너구리: 눈가의 짙은 무늬, 띠를 두른 굵은 꼬리
  raccoon: { ...BASE, size: .8, tilt: -.05, face(p, C) { both((k) => { decal(p, FACE, C.dark, oval(k * 18.4, -6.4, 10.4, 7.6, k * -.32), .003, 3); decal(p, FACE, C.light, oval(k * 15.5, 5, 6, 2.8, k * -.16), .004, 2); }); muzzle(p, C.light, -17, 13.5, 9.6); stroke(p, FACE, [[0, 24], [0, 11]], 1.6, .006); },
    ear(p, C, k) { disc(p, C, k, 10.4, 10.6, 5.6, C.light, 5.6, 5.8); }, earAt: [25, 23, -2], earRy: .35, tail(p, C) { limb(p, C.fur, ...RING, { n: 12, d: 9 }); bands(p, C.dark, ...RING, [.3, .5, .7, .88], 3.4); } },
  // 수달: 낮고 작은 귀, 넓은 주둥이와 수염, 굵고 긴 꼬리
  otter: { ...BASE, size: .8, tilt: .06, face(p, C) { muzzle(p, C.light, -17, 20, 10.6); whisk(p); }, ear(p, C, k) { disc(p, C, k, 6.4, 6.2, 4.4, C.dark, 3.2, 3.2); }, earAt: [31.5, 13, -1],
    tail(p, C) { limb(p, C.fur, [[4, 8, -17], [22, 5.4, -28], [42, 4.4, -29], [58, 7, -24]], [9, 9, 7, 3], { flat: .8, n: 12, d: 9 }); } },
  // 옆집 아이 다람쥐: 귀 끝의 털, 이마의 줄, 머리만큼 올라온 말린 꼬리
  squirrel: { ...BASE, size: .74, tilt: -.07, face(p, C) { muzzle(p, C.light, -17, 15, 9.6); both((k) => { decal(p, FACE, C.light, oval(k * 16.8, 3.4, 5.4, 2.6, k * -.1), .004, 2); decal(p, FACE, C.dark, oval(k * 6.4, 17.4, 2, 6, k * .16), .004, 3); }); },
    ear(p, C, k) { p.add(EAR.geo(12), C.fur, 0, 0, 0, 1, 1, EAR.deep); wire(p, INK, [[-1.6, 17, 0], [-2.6, 25, 0]], .5); wire(p, INK, [[1, 18, 0], [1.6, 26, 0]], .5); }, earAt: [19, 22, 0], earRz: .28,
    tail(p, C) { limb(p, C.fur, [[6, 7, -18], [26, 6, -29], [43, 20, -29], [47, 42, -25], [38, 58, -24], [27, 52, -23]], [6, 11, 14, 14.6, 11, 5], { flat: .7, n: 16, d: 10 }); wire(p, INK, [[33, 14, -18], [42, 28, -18], [42, 43, -15]], .4); } },
  // 솜씨꾼 고슴도치: 얼굴만 내놓은 가시 옷
  hedgehog: { ...BASE, size: .76, tilt: .05, eyeY: -7, face(p, C) { backside(p, C.dark, 4); fluff(p, C.dark, [0, 3.4, -6.4], [35.6, 27, 28], 52, 9, { d: 24, spike: true }); decal(p, FACE, C.light, oval(0, -17, 14, 9), .003, 3); },
    ear(p, C, k) { disc(p, C, k, 7, 7, 4.4, C.light, 3.6, 3.6); }, earAt: [27, 14, 9], body(p, C) { backside(p, C.dark, 3); fluff(p, C.dark, [0, 23, -6.4], [30, 23, 23.6], 40, 7, { d: 20, spike: true }); } },
  // 길손 사슴: 짧은 가지뿔, 잎 같은 귀, 등의 흰 점
  deer: { ...BASE, size: .82, tilt: -.06, hoof: true, eyeY: -4.6, face(p, C) { both((k) => { limb(p, C.dark, [[k * 9, 22, -2], [k * 11.5, 34, -3], [k * 18, 44, -3]], [3, 2.6, 1.6], { n: 8, d: 7 }); limb(p, C.dark, [[k * 11, 31, -3], [k * 6.6, 37, -2], [k * 5.6, 43, -2]], [2.4, 2.2, 1.4], { n: 6, d: 7 }); }); muzzle(p, C.light, -17, 15, 10); both((k) => { for (const [x, y] of [[7, 13], [14, 9.6]]) decal(p, FACE, C.light, oval(k * x, y, 1.7, 1.5, 0, 8), .004, 1); }); },
    ear(p, C, k) { p.add(G.ball(14), C.fur, k * 11 * U, 3 * U, 0, 13 * U, 6.6 * U, 4.4 * U, 0, 0, k * .34); decal(p, { z: (x, y) => 4.6 * U * Math.sqrt(Math.max(.01, 1 - ((x / U - k * 11) / 13) ** 2 - ((y / U - 3) / 9) ** 2)) }, C.light, oval(k * 11.4, 3, 7.4, 2.9, k * .34, 14), .004, 2); }, earAt: [25, 11, 0],
    body(p, C) { behind(p, () => { for (const [x, y] of [[-13, 32], [0, 36], [13, 31], [-8, 22], [8, 23], [-17, 16], [16, 15]]) decal(p, BODY, C.light, oval(x, y, 2.3, 2, 0, 9), .008, 1); }); }, tail(p, C) { p.add(G.ball(10), C.light, 0, 14 * U, -26 * U, 5 * U, 7 * U, 5 * U, -.5); } },
  // 밤길의 부엉이: 둥근 눈자위, 귀깃, 작은 부리
  owl: { ...BASE, size: .8, tilt: .05, eyeX: 13.4, eyeY: -3.4, eyeR: [3.6, 4], face(p, C) { both((k) => { decal(p, FACE, C.light, oval(k * 13.4, -4, 12.4, 12.8, 0, 22), .003, 4); stroke(p, FACE, Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (.12 + i * .1) + (k < 0 ? 0 : -.0); return [k * 13.4 + Math.cos(a) * 12.4, -4 + Math.sin(a) * 12.8]; }), .7, .006, 14); }); },
    beak(g, add) { add((p) => decal(p, FACE, 0xe0b069, [[-3, -9.6], [3, -9.6], [0, -16]], .012, 1)); g.open = add((p) => decal(p, FACE, 0x9a4a40, oval(0, -18.4, 2.4, 1.6, 0, 10), .008, 1)); }, ear(p, C, k) { limb(p, C.dark, [[0, 0, 0], [k * 5, 9, 0], [k * 9, 18, 0]], [6, 4.6, 1], { n: 7, d: 8 }); }, earAt: [20, 19, 0],
    body(p) { for (const [x, y] of [[-8, 27], [0, 27], [8, 27], [-4, 20], [4, 20]]) stroke(p, BODY, [[x - 2.6, y + 1.2], [x, y - 1], [x + 2.6, y + 1.2]], .55, .016); }, tail(p, C) { p.add(G.ball(10), C.dark, 0, 7 * U, -26 * U, 9 * U, 5 * U, 9 * U, .3); } },
  cat: { ...BASE, size: .74, tilt: .06, face(p, C) { muzzle(p, C.light, -17, 15, 9.4); whisk(p); }, ear(p, C, k) { slab(p, C.fur, [[-9, -4], [k * -1.5, 16], [10, -5]].sort((a, b) => a[0] - b[0]), 5); decal(p, { z: () => 2.7 * U }, 0xdfb5a2, [[-4.6, -1], [k * -1, 9], [5, -1.4]].sort((a, b) => a[0] - b[0]), .004, 2); }, earAt: [21, 21, 0], earRy: .25,
    tail(p, C) { limb(p, C.fur, [[8, 6, -18], [28, 3.4, -27], [44, 8, -22], [48, 24, -17], [55, 34, -15]], [3.6, 3.8, 3.8, 3.6, 3], { n: 16, d: 8 }); } },
  // 거북: 등에 진 둥근 집
  turtle: { ...BASE, size: .8, tilt: -.05, nose: (p) => nostrils(p, FACE, 3, -11.4, .95), lipY: -16.6, lipW: 1.1, face() {}, tail(p, C) { p.add(G.ball(20), C.shell, 0, 27 * U, -11 * U, 32 * U, 27 * U, 21 * U).add(G.ball(8), C.fur, 0, 5 * U, -30 * U, 4 * U, 3 * U, 7 * U); const S = { z: (x, y) => 21 * U * Math.sqrt(Math.max(.002, 1 - (x / (32 * U)) ** 2 - ((y - 27 * U) / (27 * U)) ** 2)) + 11 * U }; behind(p, () => { const h = [[0, 11], [10, 5.5], [10, -5.5], [0, -11], [-10, -5.5], [-10, 5.5]].map(([x, y]) => [x, y + 27]); for (let i = 0; i < 6; i++) { stroke(p, S, [h[i], h[(i + 1) % 6]], .8, .008); stroke(p, S, [h[i], [h[i][0] * 2.5, 27 + (h[i][1] - 27) * 2.05]], .8, .008); } }); } },
};
Object.assign(QUOK, FOLK);

/** 앞치마: 배에 두른 천 한 장과 주머니 */
export function apronOf(c, trim) { const p = fine(new Part()), e = [[-13, 37], [-18, 28], [-20.5, 17], [-19, 9], [-8, 5.4], [8, 5.4], [19, 9], [20.5, 17], [18, 28], [13, 37]]; decal(p, BODY, c, e, .016, 7); for (let i = 0; i < 9; i++) stroke(p, BODY, [e[i], e[i + 1]], .6, .020); decal(p, BODY, mix(c, trim ?? 0xd9a08a, .55), [[-7, 21], [7, 21], [6.4, 11.6], [-6.4, 11.6]], .022, 2); both((k) => stroke(p, BODY, [[k * 13, 37], [k * 17, 45]], 1.4, .012)); return p; }
/** 밀짚모자 */
export function strawOf() { const p = new Part(); p.add(G.cyl(1, 1.04, 22), 0xe6cf98, 0, 20.5 * U, -1 * U, 43 * U, 2.6 * U, 37 * U, -.08).add(G.half(16), 0xecd9a8, 0, 21 * U, -2 * U, 24 * U, 17 * U, 21 * U, -.08); fine(p); p.add(G.torus(.1, 20), 0xc98a72, 0, 23.4 * U, -2 * U, 23.8 * U, 20.8 * U, 20 * U, Math.PI / 2 - .08); return p; }
export { HOOF };
