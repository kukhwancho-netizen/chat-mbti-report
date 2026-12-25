// 나머지 아홉 띠(쥐·소·호랑이·용·말·양·원숭이·닭·돼지)의 새 몸. 짓는 법과 눈금은 animals-pen.js와 같고, 여기에는 동물마다 다른 덩어리와 물감만 있다.
// 물감은 본보기 그림에서 뜬 색이다(own: 재질이 다른 색으로 옮기지 않는다). 본보기 빛깔은 그 동물에 가장 가까운 해의 빛깔에 두고, 다른 해의 빛깔은 같은 물감을 묽게 물들인다.
import { THREE } from './kit.js';
import { Part, G, INK } from './look.js';
import { QUOK, U, BODY, FACE, surface, ball, dome, decal, oval, stroke, limb, fine, tuft, both, muzzle } from './animals-pen.js';

const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
const CREAM = 0xfaf4e4, HOOF = 0x85705f, BROWN = 0x8d684f, PAPER = 0xfff6e3;
// 태어난 해의 빛깔: 물들일 물감과 그 세기. home에 적힌 빛깔은 본보기 그대로다. natural은 빛깔을 묻지 않는 자리(고르는 단추, 엽서 표지)
const DYE = { blue: [0xa3bccb, .72], red: [0xe39a82, .62], yellow: [0xefc77c, .66], white: [0xf1e8d6, .74], black: [0x98908c, .74] };
const dye = (home, fur, dark, k = 1) => (C, name) => { const d = name === home || name === 'natural' ? null : DYE[name]; return d ? { fur: mix(fur, d[0], d[1] * k), dark: mix(dark, d[0], d[1] * .35), light: CREAM, name } : { fur, dark, light: CREAM, name }; };

// ---------- 덩어리 ----------
/** 앞면에 붙이는 무늬를 등 쪽으로 돌려 붙인다 */
export function behind(p, f) { const i0 = p.pos.length; f(); for (let i = i0; i < p.pos.length; i += 3) for (const a of [p.pos, p.nor]) { a[i] = -a[i]; a[i + 2] = -a[i + 2]; } return p; }
/** 테두리를 둥글린 납작한 조각(귀, 지느러미). pts는 눈금, sharp면 모서리를 살린다 */
export function slab(p, color, pts, deep, { sharp = false, x = 0, y = 0, z = 0, ry = 0, rz = 0, n = 26 } = {}) {
  p.thin = true;  const v = pts.map((a) => new THREE.Vector2(a[0] * U, a[1] * U)), line = sharp ? v : new THREE.SplineCurve([...v, v[0]]).getPoints(n).slice(0, -1), g = new THREE.ExtrudeGeometry(new THREE.Shape(line), { depth: deep * U * .5, bevelEnabled: true, bevelThickness: deep * U * .25, bevelSize: deep * U * .2, bevelSegments: 1, curveSegments: 1 }); g.translate(0, 0, -deep * U * .25);
  return p.add(g.index ? g.toNonIndexed() : g, color, x * U, y * U, z * U, 1, 1, 1, 0, ry, rz);
}
/** 뭉게뭉게한 덩어리(양털)와 가시 덩어리(spike). 가운데 c, 반지름 r, n은 봉오리 수, amp는 솟은 만큼 */
export function fluff(p, color, c, r, n, amp, { d = 34, spike = false, keep = null } = {}) {
  const dirs = Array.from({ length: n }, (_, i) => { const y = 1 - (i + .5) / n * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y); return new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q); }), wide = 1.86 / Math.sqrt(n), e = new THREE.Vector3(), g = new THREE.SphereGeometry(1, d, Math.round(d * .66)).toNonIndexed(), P = g.attributes.position, N = g.attributes.normal;
  for (let i = 0; i < P.count; i++) { e.fromBufferAttribute(P, i).normalize(); let near = 9; for (const q of dirs) near = Math.min(near, Math.acos(Math.max(-1, Math.min(1, e.dot(q))))); const k = near / wide, up = keep && !keep(e) ? 0 : amp * (spike ? Math.max(0, 1 - k * 1.15) : Math.sqrt(Math.max(0, 1 - k * k)));
    P.setXYZ(i, e.x * (r[0] + up), e.y * (r[1] + up), e.z * (r[2] + up)); N.setXYZ(i, e.x / r[0], e.y / r[1], e.z / r[2]); }
  return p.add(g, color, c[0] * U, c[1] * U, c[2] * U, U);
}
/** 펜으로 그은 가는 줄. 마디마다 둥근 막대를 쓰면 삼각형이 많아 한 줄기로 짓는다 */
export const wire = (p, color, pts, r = .55, n = 0) => limb(fine(p), color, pts, [r, r, r], { n: n || Math.max(2, (pts.length - 1) * 2), d: 5 });
/** 줄기(꼬리)를 두르는 띠 */
export function bands(p, color, pts, rad, ts, w = 1.2) { fine(p); const cv = new THREE.CatmullRomCurve3(pts.map((a) => new THREE.Vector3(...a))), q = new THREE.Quaternion(), e = new THREE.Euler(), Z = new THREE.Vector3(0, 0, 1);
  for (const t of ts) { const c = cv.getPoint(t), f = t * (rad.length - 1), j = Math.min(rad.length - 2, Math.floor(f)), r = rad[j] + (rad[j + 1] - rad[j]) * (f - j); e.setFromQuaternion(q.setFromUnitVectors(Z, cv.getTangent(t))); p.add(G.torus(.13, 12), color, c.x * U, c.y * U, c.z * U, r * .97 * U, r * .97 * U, w * 6 * U, e.x, e.y, e.z); } return p; }
const disc = (p, C, k, a, b, c, inner, ia, ib) => { p.add(G.ball(14), C.fur, 0, 0, 0, a * U, b * U, c * U); decal(p, ball(a, b, c), inner, oval(k * -.6, -.8, ia, ib, 0, 16), .004, 2); };
const nostrils = (p, S, x, y, r = 1.25) => both((k) => decal(p, S, INK, oval(k * x, y, r, r * 1.15, 0, 10), .006, 1));
const bulge = (p, S, color) => p.add(G.ball(18), color, ...S.R.slice(0, 3).map((v) => v * U), ...S.R.slice(3).map((v) => v * U));

const OXM = dome(0, -16.6, 22.5, 18.6, 9.4, 12), HORSEM = dome(0, -16.8, 21.5, 16.4, 9.6, 14.5), PIGM = dome(0, -12, 26, 9.8, 7, 9.5);
const PLATE = dome(0, -6.8, 11, 23.5, 18.8, 22), HEARTFACE = [[-25, -6], [-21, 8], [-10, 11.5], [0, 5.5], [10, 11.5], [21, 8], [25, -6], [17.5, -19.6], [0, -23.6], [-17.5, -19.6]];
const EGG = surface([[0, -1], [11, .4], [18.5, 7], [21.5, 18], [20, 28], [14.5, 36], [7, 40], [0, 41]], 1.04), CHICK = surface([[0, -22], [13, -20], [16.5, -12], [19.2, 0], [17.5, 13], [10, 21.4], [0, 23.4]], .96);
const TAILS = { tiger: [[[6, 5, -18], [27, 1.5, -26], [44, 6, -22], [51, 19, -16], [50, 35, -14]], [5, 6.4, 7, 7, 6.8]] };

const NINE = {
  // 쥐: 머리만 한 둥근 귀, 도토리, 선 하나로 그은 꼬리
  rat: { own: true, earRy: .5, size: .78, tilt: .07, color: dye('black', 0xd3cbbe, 0x9a8f86),
    face(p, C) { muzzle(p, CREAM); tuft(p); },
    ear(p, C, k) { disc(p, C, k, 19.5, 19, 6.5, 0xddb4a2, 12.6, 12.6); }, earAt: [30, 27.5, -3],
    tail(p) { fine(p); wire(p, INK, [[10, 5, -20], [27, 3, -27], [40, 3, -21], [49, 10, -14], [47, 21, -11], [56, 27, -10], [64, 21, -9]], .85, 20); },
    rest(p) { p.add(new THREE.LatheGeometry([[0, -10], [1.6, -8.6], [6, -4], [8.6, 2], [8.8, 6], [0, 7]].map((a) => new THREE.Vector2(a[0] * U + .0001, a[1] * U)), 14).toNonIndexed(), 0xd9a866).add(G.half(14), 0x9a7053, 0, 3.4 * U, 0, 11 * U, 7.4 * U, 11 * U).rod(0x9a7053, 0, 10 * U, 0, 1.4 * U, 13.4 * U, 0, 1.1 * U, 6); } }, // 도토리
  // 소: 옆으로 누운 잎 같은 귀, 작은 뿔, 한쪽 눈가의 얼룩, 입에 문 토끼풀
  ox: { own: true, size: .78, tilt: -.06, hoof: true, eyeY: -2.6, nose: (p) => nostrils(p, OXM, 6, -13.4), lips: OXM, lipY: -17.6, lipW: .95, color: (C, name) => (typeof name === 'object' ? { ...name, foot: 0x9a938e, horn: 0xf3ecd9 } : { ...dye('yellow', 0xdfc29d, 0x98765a)(C, name), foot: HOOF }),
    face(p, C) { both((k) => limb(p, C.horn || 0xf3e6c4, [[k * 16, 20, 0], [k * 17, 32, 0], [k * 23, 42, 0]], [6, 5.6, 2.6], { n: 6, d: 8 })); bulge(p, OXM, C.muz || 0xf6e8cf); decal(p, FACE, C.dark, [[-26, 10], [-22, 18], [-13, 22.5], [-4, 16], [-4.5, 5], [-7.5, -1.5], [-15, -8], [-24, -5]], .004, 5); tuft(p); },
    ear(p, C, k) { p.add(G.ball(13), C.fur, k * 14 * U, 3 * U, 0, 15.5 * U, 8.8 * U, 5 * U, 0, 0, k * .16); decal(p, { z: (x, y) => 5.3 * U * Math.sqrt(Math.max(.01, 1 - ((x / U - k * 14) / 15.5) ** 2 - ((y / U - 3) / 8.8) ** 2)) }, mix(C.fur, 0xd98a76, .34), oval(k * 14.6, 2.6, 9, 4, k * .16), .004, 3); }, earAt: [24, 11, 0],
    body(p, C) { decal(p, BODY, C.dark, [[17, 36], [23, 31], [28, 21], [28.4, 14], [22, 14], [18, 22]], .012, 4); behind(p, () => decal(p, BODY, C.dark, [[-4, 36], [8, 40], [16, 30], [12, 18], [0, 17], [-8, 26]], .012, 5)); },
    tail(p, C) { limb(p, C.dark, [[46, 19, -15], [44, 28, -14], [48, 38, -13]], [3.6, 7.4, 2], { flat: .7 }); fine(p); wire(p, INK, [[10, 9, -20], [28, 7, -25], [42, 9, -19], [47, 20, -15]], .8, 12); },
    bite(p) { const S = [30, -20.5, 33]; for (const [x, y] of [[-5.4, 2], [2.4, 5.4], [1.4, -4.4]]) p.add(G.ball(8), 0xb3bf8a, (S[0] + x) * U, (S[1] + y) * U, S[2] * U, 5 * U, 4.6 * U, 2.6 * U); fine(p); wire(p, 0x74834f, [[7, -20.6, 34.5], [17, -23.6, 35.5], [28, -20.6, 33.5]], .75); } }, // 토끼풀
  // 호랑이: 둥근 귀, 이마의 굵은 세 줄, 볼과 옆구리의 줄, 줄무늬 꼬리. 한 손을 들어 인사한다
  tiger: { own: true, earRy: .35, size: .78, tilt: -.08, hail: true, color: dye('yellow', 0xeebd7c, 0xd9995a),
    face(p, C) { muzzle(p, CREAM); for (const [x, y] of [[-8, 16.5], [0, 14.5], [8, 16.5]]) stroke(p, FACE, [[x * 1.05, 26.2 - Math.abs(x) * .12], [x, y]], 2.5, .008); both((k) => { stroke(p, FACE, [[k * 35, .5], [k * 25.5, -1.4]], 2.3, .008); stroke(p, FACE, [[k * 34.5, -9.4], [k * 26, -10]], 2.3, .008); });
      behind(p, () => { for (const [x, y] of [[-12, 13], [0, 9], [12, 13]]) stroke(p, FACE, [[x * 1.08, 25.4 - Math.abs(x) * .2], [x, y]], 2.7, .008); both((k) => { stroke(p, FACE, [[k * 36, 0], [k * 21, -1.4]], 2.6, .008); stroke(p, FACE, [[k * 35, -10], [k * 23, -11]], 2.6, .008); }); }); },
    ear(p, C, k) { disc(p, C, k, 12.6, 12.2, 6, 0xfbf5e6, 6.8, 6.8); }, earAt: [24.5, 26, 0],
    body(p) { both((k) => { stroke(p, BODY, [[k * 27.6, 25], [k * 19.6, 22.6]], 2.4, .017); stroke(p, BODY, [[k * 30.4, 15.4], [k * 22, 14]], 2.4, .017); }); behind(p, () => { both((k) => { for (const [x, y, a] of [[24.5, 34, 9], [27.6, 25, 7], [30.4, 15.4, 9]]) stroke(p, BODY, [[k * x, y], [k * a, y - 1.4]], 2.6, .012); }); }); },
    tail(p, C) { limb(p, C.fur, ...TAILS.tiger); bands(p, INK, ...TAILS.tiger, [.3, .52, .7, .86], 1.3); } },
  // 용: 물결 같은 옆 지느러미, 노란 뿔, 정수리에서 등까지 이어진 작은 봉우리, 등불 같은 꼬리 끝, 송곳니 하나
  dragon: { own: true, size: .76, tilt: -.07, color: (C, name) => ({ ...dye('blue', 0xb9d0b3, 0x93b38f, .9)(C, name), ...(name === 'red' ? { fur: 0xdea48d } : name === 'yellow' ? { fur: 0xe2cb8a } : {}), belly: 0xf4eacd }), nose: (p) => nostrils(p, FACE, 3.4, -11.6, 1.1), lipY: -16.4, lipW: 1.2, fang(p, S, M) { const e = [[3.6, M - 2.4], [8, M - 1.6], [6.2, M - 6.6]]; decal(p, S, PAPER, e, .012, 1); stroke(p, S, [e[0], e[2]], .6, .014); stroke(p, S, [e[2], e[1]], .6, .014); },
    face(p, C) { both((k) => limb(p, 0xecd193, [[k * 15.5, 20, 0], [k * 15.5, 32, 0], [k * 20.5, 46, 0]], [6, 5.8, 1.6], { n: 6, d: 8 })); const c = mix(C.fur, PAPER, .55), sp = (x, y, z, rx, rz = 0, h = 9) => p.add(G.cone(6), c, x * U, y * U, z * U, 4.2 * U, h * U, 3.2 * U, rx, 0, rz); for (const x of [-7.4, 0, 7.4]) sp(x, 30 - Math.abs(x) * .16, 3, .1, -x * .025); for (const [y, z, a] of [[28, -13, -.5], [18, -26, -.75], [4, -32.5, -.9], [-11, -31.5, -.95]]) sp(0, y, z, a, 0, 13); },
    ear(p, C, k) { slab(p, 0xe9ac7c, [[0, 7], [6, 15], [14, 22], [27, 20], [21.5, 10], [27, 2], [18, -1], [18.5, -9], [2, -8]].map(([x, y]) => [k * x, y]), 3.6, { sharp: true, ry: k * .35 }); fine(p); wire(p, INK, [[k * 4, 4, 2.4 - 1.4], [k * 17, 13, -3.4]], .35); }, earAt: [26, 5, 0],
    body(p, C) { for (const y of [21, 13]) stroke(p, BODY, [[-14, y + 1.6], [0, y - 1.4], [14, y + 1.6]], .7, .016);  },
    tail(p, C) { limb(p, C.fur, [[6, 6, -17], [27, 3.5, -26], [43, 6, -23], [51, 16, -18], [50, 27, -15]], [8.5, 9, 8, 6, 4]); for (const [y, z, h] of [[33, -22, 9], [22, -27, 11], [11, -28, 10]]) p.add(G.cone(6), mix(C.fur, PAPER, .55), 0, y * U, z * U, 4.8 * U, (h + 4) * U, 3.6 * U, -.85); limb(p, 0xe3a06a, [[50, 25, -15], [47, 32, -15], [50, 41, -14], [55, 52, -14]], [2, 8, 7, 1], { flat: .7, n: 12 }); } },
  // 말: 이마로 흘러내린 앞머리, 한쪽으로 넘긴 갈기, 바닥에 부려 놓은 넓은 꼬리. 쉬면 웃는 눈
  horse: { own: true, noPuff: true, beardAt: [0, -27.6, 27, 1], size: .77, tilt: .07, hoof: true, calm: 'happy', eyeY: -1.6, nose: (p) => nostrils(p, HORSEM, 5.6, -14), lips: HORSEM, lipY: -18, lipW: .86, color: (C, name) => ({ ...dye('yellow', 0xe3c49b, 0x98705a)(C, name), foot: HOOF, mane: name === 'black' ? 0x5f514c : name === 'white' ? 0xb99a80 : name === 'red' ? 0x8a5746 : 0x96705a }),
    face(p, C) { bulge(p, HORSEM, 0xf6e8d0); const m = C.mane; limb(p, m, [[-2, 26, 7], [-7, 28.5, -7], [-14, 24, -19], [-24, 12, -24], [-31, -4, -20], [-32, -19, -16], [-29, -31, -13]], [5, 7, 8.4, 9.4, 9.4, 8, 3.6], { n: 20, d: 10 });
      limb(p, m, [[-5, 28, 4], [2, 28, 14], [5, 21, 23.5], [2, 13, 28.5]], [5, 7.6, 7.4, 1.8], { n: 12 }); fine(p); wire(p, INK, [[-31, 15, -15], [-39, 2, -13], [-40.5, -12, -11]], .4); wire(p, INK, [[-19, 20, -29.5], [-28, 5, -30.5], [-31, -11, -26]], .4); },
    ear(p, C) { p.add(EAR.geo(12), C.fur, 0, 0, 0, 1, 1, EAR.deep); decal(p, EAR, 0xdba48a, oval(0, 10.5, 4.4, 9.4, 0, 16), .004, 3); }, earAt: [21, 20, 0], earRz: .16,
    tail(p, C) { limb(p, C.mane, [[4, 12, -18], [22, 21, -27], [39, 20, -26], [52, 11, -22], [56, 4.5, -20]], [5, 9.5, 12.5, 9, 3.6], { flat: .75, n: 18 }); fine(p); wire(p, INK, [[18, 23, -19], [34, 22, -17], [49, 13, -16]], .38, 6); wire(p, INK, [[24, 15, -20], [36, 14, -17], [46, 8, -17]], .38, 5); } },
  // 양: 구름 같은 털, 옆으로 늘어진 귀, 쉬면 스르르 감기는 눈
  sheep: { own: true, noPuff: true, beardAt: [0, -26, 24, .9], size: .8, tilt: -.07, hoof: true, bare: true, calm: 'nap', plate: PLATE, eyeX: 11, browW: .8, browUp: 7, lipY: -17.6, color: (C, name) => { const c = dye('white', 0xf7f1e3, 0xe3cfb4, .8)(C, name); return { ...c, foot: HOOF, skin: name === 'black' ? 0xb9a28c : 0xe5d1b6 }; },
    face(p, C) { fluff(p, C.fur, [0, 1.5, -5], [30, 21.5, 19], 26, 8); bulge(p, PLATE, C.skin); },
    ear(p, C, k) { p.add(G.ball(13), C.skin, k * 15 * U, -2 * U, 0, 15 * U, 8.8 * U, 5 * U, 0, 0, -k * .12); }, earAt: [25, 3, 0],
    torso(p, C) { fluff(p, C.fur, [0, 23, 0], [22, 17, 17.6], 26, 7.4); },
    tail(p, C) { fluff(p, C.fur, [32, 13, -14], [6.4, 6.4, 6.4], 9, 3, { d: 16 }); } },
  // 원숭이: 하트 모양 얼굴, 옆으로 큰 귀, 끝이 말린 가는 꼬리. 쉬면 웃는 눈, 한 손을 들어 인사한다
  monkey: { own: true, earRy: .3, size: .78, tilt: -.08, hail: true, calm: 'happy', eyeX: 12.5, browW: .85, browUp: 7.4, color: dye('yellow', 0xd3b28f, 0x5f4838),
    face(p, C) { const h = new THREE.SplineCurve([...HEARTFACE, HEARTFACE[0]].map((a) => new THREE.Vector2(...a))).getPoints(40).map((v) => v.toArray()); decal(p, FACE, 0xf6e6cd, h.slice(0, -1), .004, 5); for (let i = 0; i < 40; i += 8) stroke(p, FACE, [h[i], h[i + 2], h[i + 4], h[i + 6], h[Math.min(40, i + 8.0)]], .75, .007, 8); },
    ear(p, C, k) { disc(p, C, k, 13.6, 14, 5.6, 0xf6e6cd, 7.8, 8.4); }, earAt: [36, 0, -1],
    tail(p) { p.thin = true; limb(p, 0x8a6a54, [[10, 6, -18], [30, 3.5, -26], [47, 6, -20], [53, 18, -15], [53, 32, -13], [61, 41, -13], [70, 35, -13], [67, 25, -13], [60.5, 28.5, -13]], [2.7, 2.7, 2.7, 2.7, 2.6, 2.6, 2.6, 2.5, 2.4], { n: 28, d: 6 }); } },
  // 닭: 둥근 머리와 알 같은 몸, 왕관 같은 볏, 뒤로 뻗은 꽁지깃 몇 장, 실 같은 다리. 앉지 않고 서서 쉰다
  rooster: { own: true, noPuff: true, beardAt: [0, -17, 15.6, .62], bird: true, bare: true, size: .84, tilt: .04, plate: CHICK, eyeX: 9, eyeY: 4.6, eyeR: [2.3, 2.6], browW: .6, browUp: 6.4, legH: 11, headAt: 57, shoulder: [14.6, 29, 11], color: (C, name) => { const d = name === 'yellow' || name === 'natural' ? null : DYE[name]; return { fur: name === 'white' ? 0xf1e4cb : d ? mix(0xe9c98e, d[0], d[1]) : 0xe9c98e, head: name === 'black' ? 0xcfc6ba : name === 'white' ? 0xf6efdd : 0xf6ecd2, light: CREAM, dark: name === 'black' ? 0x5c5450 : 0x8aa3b0, name }; },
    face(p, C) { p.add(CHICK.geo(26), C.head, 0, 0, 0, 1, 1, CHICK.deep); for (const [x, z, h, rz] of [[-7.6, 2, 13, .2], [0, 3, 18, 0], [7.6, 2, 13, -.2], [0, -8, 14, 0]]) p.add(G.cone(7), 0xc9705a, x * U, (20 + h * .42) * U, z * U, 5.6 * U, h * U, 5 * U, z < 0 ? -.35 : 0, 0, rz); p.add(G.ball(12), 0xc9705a, 0, 21.4 * U, -1 * U, 10.5 * U, 4.6 * U, 8 * U); },
    beak(g, add) { const S = dome(0, -2, 17.6, 5, 5, 1.6); add((p) => { p.add(G.cone(3), 0xe8b45a, 0, -1.8 * U, 21 * U, 4.4 * U, 8.4 * U, 3.6 * U, Math.PI * .72, Math.PI, 0); decal(p, CHICK, 0xc9705a, [[-2.8, -6], [2.8, -6], [3, -11], [1.2, -14], [-1.2, -14], [-3, -11]], .012, 2); stroke(p, CHICK, [[-2.8, -5.6], [-3.1, -11], [0, -14.6], [3.1, -11], [2.8, -5.6]], .75, .016, 12); stroke(p, S, [[-4.4, 2.6], [4.4, 2.6]], .6, .02); stroke(p, S, [[-4.4, 2.6], [0, -5]], .6, .03); stroke(p, S, [[4.4, 2.6], [0, -5]], .6, .03); }); g.open = add((p) => p.add(G.cone(3), 0xb5524a, 0, -6.6 * U, 19.6 * U, 3 * U, 5 * U, 2.4 * U, Math.PI * .8, Math.PI, 0)); },
    torso(p, C) { p.add(EGG.geo(26), C.fur, 0, 0, 0, 1, 1, EGG.deep); fine(p); stroke(p, EGG, [[-5, 12], [-2.5, 10], [0, 12]], .6, .008); stroke(p, EGG, [[4, 15], [6.5, 13], [9, 15]], .6, .008); },
    leg(p, C, k) { fine(p); const y = -10.2; wire(p, INK, [[0, 3, 0], [0, y + 1, 0]], .62); for (const [x, z] of [[-4.6, 5], [0, 7], [4.6, 5], [0, -3.6]]) wire(p, INK, [[0, y + 1.6, 0], [x, y + .2, z]], .55); }, stand: [5.5, 0, 0],
    arm(p, C, k) { limb(p, mix(C.fur, 0xb98a50, .14), [[0, 2, 0], [k * 2, -5, 2.6], [k * 1, -13, 3.6], [-k * 3, -18.5, 4]], [4.4, 8.4, 8, 2.4], { flat: .5, n: 12 }); fine(p); wire(p, INK, [[-k * 2.6, -7, 7.2], [k * 1.4, -12, 7.6]], .42); },
    tail(p, C) { p.thin = true; const f = (c, a, b, m, r) => limb(p, c, [[-6, 14, -15], [m[0], m[1], -21], a, b], [2.4, r * .8, r, r * .55], { flat: .5, n: 11, d: 8 }); f(0xd9937f, [-35, 47, -25], [-34, 60, -25], [-22, 30], 8.4); f(C.dark, [-40, 36, -29], [-46, 47, -31], [-26, 24], 5.6); f(0xd9937f, [-21, 52, -31], [-17, 63, -33], [-14, 32], 7); f(C.dark, [-41, 25, -28], [-52, 33, -30], [-26, 19], 4.6); fine(p); wire(p, INK, [[-22, 33, -16], [-33, 52, -21]], .4); } },
  // 돼지: 한 귀씩 접힌 끝, 단추 같은 코, 스프링 꼬리
  pig: { own: true, earRy: .55, size: .8, tilt: -.06, hoof: true, eyeY: -5, nose: (p) => nostrils(p, PIGM, 3.4, -12, 1.45), lipY: -20.6, lipW: .8, color: (C, name) => ({ ...dye('red', 0xf3d6c8, 0xdca895)(C, name), foot: HOOF }),
    face(p, C) { bulge(p, PIGM, mix(C.fur, 0xd9907e, .42)); },
    ear(p, C, k) { slab(p, C.fur, [[-13, 0], [-9, 9], [-3, 18], [6, 19], [13, 15], [15.4, 6], [13, -3], [5, -11], [-6, -9]].map(([x, y]) => [k * x, y]), 6); const S = { z: () => 3.1 * U }; decal(p, S, mix(C.fur, 0xd98a76, .5), [[-2, 17.4], [6, 18.4], [12.6, 14.6], [14.8, 6], [13.4, -1], [7, 2.6], [2, 8.6]].map(([x, y]) => [k * x, y]), .006, 3); stroke(p, S, [[-2.6, 17.6], [1.4, 9], [7, 2.8], [13.8, -1.6]].map(([x, y]) => [k * x, y]), .8, .010); }, earAt: [25, 21, 0],
    tail(p) { fine(p); wire(p, INK, [[14, 12, -20], [28, 13, -24], [38, 18, -20], [41, 26, -18], [35, 29, -18], [32, 22, -18], [39, 17, -16], [49, 20, -14]], .8, 24); } },
};
for (const k in NINE) QUOK[k] = { lite: 26, rows: 18, ...NINE[k] }; // 덩어리를 승인된 셋보다 조금 성기게: 숲 장면의 삼각형을 전보다 10% 넘게 늘리지 않는다
const EAR = surface([[0, -5], [8, -1], [10, 7], [8, 16], [3.4, 25], [0, 28]], .5, 11);
export { DYE, dye, mix, disc, nostrils, bulge, CREAM, HOOF, BROWN, PAPER };
