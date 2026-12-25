// 여섯째 세계 「서로 붙든 마을」의 소품과 집 짓는 조각. 이 파일만 고치면 된다(부르는 표는 worlds.js). 표에 없는 것은 원래 소품이 나온다. places-flood.js의 stage가 있어야 쓰인다.
// 집은 버섯과 헷갈리지 않게 네모난 몸에 끝이 휜 뾰족지붕이다. 땅에 닿지 않고 밧줄로 서로를 붙들고 있다.
import { THREE, rng } from './kit.js';
import { Part, G, toonMat, INK } from './look.js';
import { softGlow, softSteam } from './props-bright.js';
import { PAPER } from './pen.js';
import { thread } from './places-forest.js'; // 부를 때만 쓴다

// 물감: 벽돌빛, 겨자빛, 푸른빛, 풀빛, 나무, 옅은 나무, 구름 밑의 옅은 푸른빛
export const C = { BR: 0xb8553c, MU: 0xd0a055, BL: 0x5f9ab4, GN: 0x86ad5e, WD: 0xc9a47c, PL: 0xf4dfba, CB: 0xb4d2de, RP: 0xd8b078, LT: 0xffd070 };
const { BR, MU, BL, GN, WD, PL, CB, RP, LT } = C, TWO = { lift: .22, side: THREE.DoubleSide };
const GEO = new Map(), once = (k, f) => { let g = GEO.get(k); if (!g) { g = f(); if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); g.userData.edge = ''; GEO.set(k, g); } return g; };
const tri = (P) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); return g; };
const quad = (P, a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d);
export const grp = (...os) => { const g = new THREE.Group(); for (const o of os) g.add(o); return g; };
export const lit = (p) => { const m = p.mesh({ shadow: false, receive: false, lift: .95 }); m.material = toonMat({ lift: .95 }); return m; };
const mk = (p, o = TWO) => p.mesh(o);
/** 따로 지은 덩이를 통째로 기울이고 옮겨 한 덩이에 합친다 */
export function into(dst, src, x = 0, y = 0, z = 0, k = 1, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(k, k, k)), n = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3();
  for (let i = 0; i < src.pos.length; i += 3) { v.fromArray(src.pos, i).applyMatrix4(m); dst.pos.push(v.x, v.y, v.z); v.fromArray(src.nor, i).applyMatrix3(n).normalize(); dst.nor.push(v.x, v.y, v.z); }
  for (const c of src.col) dst.col.push(c); for (const e of src.edge) dst.edge.push(e); return m; }

// ---------- 조각 ----------
// 네모뿔 지붕: 처마는 넓고 위로 갈수록 가파르며 끝이 옆으로 휜다(크기 1)
const ROW = [[1, 0], [.7, .2], [.45, .46], [.24, .74], [.03, 1]], roofG = (b) => once('roof' + b, () => { const P = [], at = (i, s) => { const [w, y] = ROW[i], o = b * y * y; return [[-w + o, y, w], [w + o, y, w], [w + o, y, -w], [-w + o, y, -w]][s % 4]; };
  for (let i = 0; i < ROW.length - 1; i++) for (let s = 0; s < 4; s++) quad(P, at(i, s), at(i, s + 1), at(i + 1, s + 1), at(i + 1, s)); quad(P, at(0, 3), at(0, 2), at(0, 1), at(0, 0)); return tri(P); });
// 아래로 갈수록 조금 좁은 벽(바닥 0, 높이 1, 윗면의 반 너비 1)
const wallG = once('wall', () => { const P = [], t = [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], b = t.map(([x, , z]) => [x * .86, 0, z * .86]); for (let s = 0; s < 4; s++) quad(P, b[s], b[(s + 1) % 4], t[(s + 1) % 4], t[s]); quad(P, b[3], b[2], b[1], b[0]); return tri(P); });
const arch = (w, h, d = .03) => once(`arch${w}|${h}|${d}`, () => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, h - w); s.absarc(0, h - w, w, 0, Math.PI, false); s.lineTo(-w, 0); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 7 }); });
const flat = (k) => once('flat' + k, () => { const s = new THREE.Shape(); SHAPE[k].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return new THREE.ExtrudeGeometry(s, { depth: .02, bevelEnabled: false }); });
// 빨래: 줄에 걸린 자리가 0이고 아래로 늘어진다
const SHAPE = { arrow: [[-.42, -.12], [.3, -.12], [.5, 0], [.3, .12], [-.42, .12]], kiteL: [[0, .62], [-.5, .05], [0, -.62]], kiteR: [[0, .62], [0, -.62], [.5, .05]],
   shirt: [[-.2, 0], [-.07, 0], [0, -.05], [.07, 0], [.2, 0], [.36, -.2], [.26, -.29], [.18, -.2], [.2, -.62], [-.2, -.6], [-.18, -.2], [-.26, -.29], [-.36, -.2]], sock: [[-.07, 0], [.07, 0], [.07, -.26], [.2, -.33], [.2, -.42], [.02, -.44], [-.07, -.36]], sheet: [[-.34, 0], [.34, 0], [.36, -.62], [.12, -.66], [-.14, -.6], [-.36, -.65]], trousers: [[-.18, 0], [.18, 0], [.22, -.66], [.06, -.67], [.0, -.2], [-.06, -.66], [-.22, -.65]], cloth: [[-.16, 0], [.16, 0], [.15, -.3], [-.17, -.28]] };
/** 두 점 사이에 늘어진 줄의 한 점 */
export const hang = (a, b, sag, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
/** 늘어진 밧줄 하나 */
export const rope = (p, a, b, sag = .4, r = .02, col = 0x34333a, n = 9) => thread(p, Array.from({ length: n + 1 }, (_, i) => hang(a, b, sag, i / n)), r, col);
/** 빨랫줄: list는 [이름, 색, 줄에서의 자리 0~1, 크기] */
export function washing(p, a, b, sag, list, { r = .016, wind = 0 } = {}) { rope(p, a, b, sag, r); const ry = -Math.atan2(b[2] - a[2], b[0] - a[0]);
  list.forEach(([k, c, t, s = 1], i) => { const [x, y, z] = hang(a, b, sag, t); p.add(flat(k), c, x, y + .02, z, s, s, s, 0, ry, wind + (i % 2 ? .06 : -.05)); }); }
/** 뭉게구름 한 덩이: 종이로 남긴 둥근 등과 옅게 푸른 배 */
export function cloud(p, x, y, z, w, h, seed = 1, n = 5, belly = 1) { const r = rng(seed * 31 + 7); if (belly) p.add(G.ball(10), CB, x, y - h * .1, z - .05 * w, w * .98, h * .34, w * .34);
  for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) * 2 - 1 : 0, s = (1 - Math.abs(t) * .55) * (.8 + r() * .35); p.add(G.ball(11), PAPER, x + t * w * .72, y + h * .18 * s, z + (r() - .5) * w * .22, w * .36 * s, h * .62 * s, w * .3 * s); } }
/** 집 한 채. x·y·z는 바닥 한가운데. w 너비의 반, h 벽의 높이, roof 지붕의 높이, win 창 [x, y, 크기] 목록 */
export function house(p, q, { x = 0, y = 0, z = 0, k = 1, w = 1, h = 1.5, roof = 1.9, col = BR, wall = PAPER, trim = WD, tilt = 0, turn = .3, bend = .35, win = [[-.42, .62, 1], [.42, .62, 1]], door = 0, chim = 1, base = 1, shut = BL, tiles = 1, eave = 1.24 } = {}) {
  const a = new Part(), l = new Part(), W2 = w * eave;
  a.add(wallG, wall, 0, 0, 0, w, h, w).add(roofG(bend), col, 0, h - .04, 0, W2, roof, W2).add(G.box(), trim, 0, h - .05, 0, W2 * 2.02, .07, W2 * 2.02);
  if (tiles) for (const [i, n, u] of [[0, 5, .1], [1, 4, .33], [2, 3, .6]]) { const y0 = h + roof * u, hw = W2 * (u < .2 ? 1 - u * 1.5 : u < .46 ? .7 - (u - .2) * .96 : .45 - (u - .46) * .75), ox = bend * u * u * W2; for (let j = 0; j < n; j++) { const c = ox + ((j + .5 + (i % 2) * .25) / n * 2 - 1) * hw * .84, s = hw / n * .7; thread(a, [[c - s, y0 + .03, hw + .03], [c, y0 - .05, hw + .06], [c + s, y0 + .03, hw + .03]], .009); } }
  if (chim) a.add(G.box(), PL, -w * .52, h + roof * .42, -w * .1, .26, roof * .5, .26).add(G.box(), trim, -w * .52, h + roof * .68, -w * .1, .34, .08, .34);
  for (const [wx, wy, s = 1] of win) { const X = wx * w, Y = wy * h - .2 * s, Z = w * (.86 + .14 * wy) + .005; a.add(arch(.25, .62), trim, X, Y - .03, Z - .02, s, s, 1); l.add(arch(.2, .55), LT, X, Y, Z + .005, s, s, 1.1); thread(a, [[X, Y, Z + .05], [X, Y + .55 * s, Z + .05]], .012); thread(a, [[X - .2 * s, Y + .26 * s, Z + .05], [X + .2 * s, Y + .26 * s, Z + .05]], .012); a.add(G.box(), trim, X, Y - .04, Z + .05, .56 * s, .05, .12);
    if (shut) for (const e of [-1, 1]) a.add(G.box(), shut, X + e * .36 * s, Y + .26 * s, Z + .03, .17 * s, .5 * s, .04, 0, e * -.35, 0); }
  if (door) a.add(arch(.3, .92), shut || BL, door * w, .02, w * .87, 1, 1, 1.4).add(G.ball(5), INK, door * w + .18, .45, w * .87 + .07, .03);
  if (base) { a.add(G.half(9), WD, 0, .02, 0, w * .84, w * .52, w * .8, Math.PI); for (const [bx, l2] of [[-.5, .5], [-.1, .75], [.3, .55], [.6, .34]]) thread(a, [[bx * w, -.32 * w, w * .3], [bx * w + .06, -.32 * w - l2 * .5, w * .32], [bx * w - .03, -.32 * w - l2, w * .3]], .012); }
  const m = into(p, a, x, y, z, k, 0, turn, tilt); into(q, l, x, y, z, k, 0, turn, tilt); return (hx, hy, hz) => { const v = new THREE.Vector3(hx * w, hy * h, hz * w).applyMatrix4(m); return [v.x, v.y, v.z]; }; // 밧줄을 맬 자리
}
const sack = (p, x, y, z, r, c, h = r * 1.05) => p.add(G.ball(11), c, x, y + h * .9, z, r, h, r * .9).add(G.cyl(.55, 1, 8), c, x, y + h * 1.85, z, r * .34, r * .4, r * .34).add(G.torus(.25, 9), INK, x, y + h * 1.76, z, r * .3, r * .3, r * .3, Math.PI / 2);
const pot = (p, x, y, z, s, c = BR) => p.add(G.lathe([[.0001, 0], [.24, .01], [.34, .12], [.36, .3], [.32, .42], [.36, .47], [.3, .46], [.0001, .4]], 13), c, x, y, z, s).add(G.torus(.2, 8, Math.PI), c, x + .36 * s, y + .3 * s, z, .09 * s, .09 * s, .09 * s, 0, 0, -Math.PI / 2).add(G.torus(.2, 8, Math.PI), c, x - .36 * s, y + .3 * s, z, .09 * s, .09 * s, .09 * s, 0, 0, Math.PI / 2);
const plateOf = (p, x, y, z, r, c = PAPER) => p.add(G.lathe([[.0001, 0], [.6, .02], [1, .16], [.94, .18], [.56, .07], [.0001, .06]], 13), c, x, y, z, r);
const noteOf = (p, x, y, z, s) => p.add(G.ball(6), INK, x, y, z, .07 * s, .05 * s, .03, 0, 0, .4).rod(INK, x + .06 * s, y, z, x + .06 * s, y + .26 * s, z, .012 * s, 3).rod(INK, x + .06 * s, y + .26 * s, z, x + .17 * s, y + .18 * s, z, .016 * s, 3);
const puff = (p, w = .5) => { for (const [x, z, s] of [[-.6, .1, .8], [.55, .15, .9], [0, .3, 1], [.1, -.2, .7]]) p.add(G.ball(9), PAPER, x * w, .02, z * w, w * .5 * s, w * .24 * s, w * .4 * s); };

// ---------- 소품 ----------
const P = {
  // 산더미 같은 이웃의 짐: 보퉁이, 이불, 솥, 거꾸로 얹은 의자를 밧줄 하나로 묶었다
  pile: () => { const p = new Part(); sack(p, -.42, 0, .1, .44, BL); sack(p, .4, 0, .16, .4, PL); sack(p, .02, 0, -.3, .46, MU); p.add(G.box(), WD, 0, .98, 0, 1.3, .1, .74);
    for (const [y, c, w] of [[1.12, BR, .58], [1.31, PL, .54], [1.48, BL, .5]]) p.add(G.cap(.5, 1, 10), c, 0, y, 0, .2, w, .5, 0, 0, Math.PI / 2); pot(p, -.22, 1.58, .05, .72); p.add(G.box(), MU, .34, 1.72, 0, .36, .34, .32, 0, .3, .08);
    p.add(G.box(), WD, .06, 2.1, 0, .56, .06, .46, 0, .2, -.1); for (const [x, z] of [[-.2, -.16], [.3, -.16], [-.2, .18], [.3, .18]]) p.rod(WD, x, 2.1, z, x * 1.06, 2.62, z, .03, 5); rope(p, [-.74, .1, .52], [.62, 1.98, .36], -.08, .04, RP); rope(p, [.74, .1, .52], [-.6, 1.88, .36], -.08, .04, RP); return grp(mk(p)); },
  // 가벼워 뜨는 수레: 바퀴 밑에 구름이 몇 점
  cart: () => { const p = new Part().add(G.box(), WD, 0, .5, 0, 1.2, .08, .74).add(G.box(), MU, 0, .68, .37, 1.2, .3, .05).add(G.box(), MU, 0, .68, -.37, 1.2, .3, .05).add(G.box(), MU, -.58, .68, 0, .05, .3, .74); for (const z of [-.46, .46]) { p.add(G.torus(.11, 14), BR, .05, .34, z, .32, .32, .32).add(G.ball(6), BR, .05, .34, z, .07); for (let i = 0; i < 3; i++) p.rod(BR, .05 + Math.cos(i * 1.05) * .3, .34 + Math.sin(i * 1.05) * .3, z, .05 - Math.cos(i * 1.05) * .3, .34 - Math.sin(i * 1.05) * .3, z, .02, 4); } p.rod(WD, .58, .5, -.28, 1.16, .74, -.28, .03, 5).rod(WD, .58, .5, .28, 1.16, .74, .28, .03, 5); sack(p, -.2, .54, 0, .24, BL);
    rope(p, [.5, .5, .3], [.62, -1.0, .5], .1, .014); return grp(mk(p)); },
  // 눈금 막대: 길이를 재는 긴 막대에 토막마다 다른 빛깔
  ruler: () => { const p = new Part(); for (let i = 0; i < 7; i++) p.add(G.box(), i % 2 ? PAPER : BR, -.02 * i + .05, .14 + i * .27, 0, .17, .272, .06, 0, 0, .074); for (let i = 1; i < 14; i++) thread(p, [[.13 - .01 * i, .05 + i * .134, .036], [.13 - .01 * i - (i % 2 ? .06 : .1), .05 + i * .134, .036]], .007); p.add(G.ball(8), MU, -.1, 2.0, 0, .11); puff(p, .36); return grp(mk(p)); },
  // 말뚝에 걸어 둔 밧줄 한 타래. 풀린 끝이 앞으로 나와 있다
  coil: () => { const p = new Part().add(G.cyl(.8, 1, 9), WD, 0, .62, 0, .15, 1.24, .15).add(G.ball(9), WD, 0, 1.26, 0, .18, .11, .18).rod(WD, 0, .98, .1, .02, 1.02, .34, .04, 6); for (const [r, a, z] of [[.34, .1, .24], [.3, -.16, .29], [.26, .05, .33]]) p.add(G.torus(.13, 18), RP, .02, 1.0 - r * .98, z, r * .82, r, r, 0, 0, a); for (const y of [.8, .72]) p.add(G.torus(.2, 11), RP, 0, y, 0, .18, .18, .2, Math.PI / 2);
    thread(p, [[.2, .5, .3], [.34, .2, .36], [.52, .07, .44], [.74, .06, .5], [.9, .05, .36], [.76, .05, .22], [.58, .06, .3]], .034, RP); puff(p, .4); return grp(mk(p)); },
  // 떠가는 살림: 솥, 양말, 책, 숟가락, 신 한 짝
  drifting: () => { const p = new Part(); pot(p, -.1, .1, 0, .66); p.add(G.box(), BL, .42, .62, .05, .34, .07, .26, .3, .4, .35).add(G.box(), PAPER, .42, .575, .05, .32, .05, .24, .3, .4, .35).add(flat('sock'), MU, -.52, .74, .1, .8, .8, .8, 0, 0, .5).rod(WD, .1, .72, .1, .22, 1.02, .1, .02, 5).add(G.ball(7), WD, .08, .68, .1, .06, .08, .03, 0, 0, -.35).add(G.ball(9), BR, .5, .2, .2, .17, .07, .09, 0, .4, .3).add(G.cyl(1, .9, 9), BR, .44, .29, .18, .075, .15, .075, 0, 0, .3); for (let i = 1; i < p.pos.length; i += 3) p.pos[i] += .3; return grp(mk(p)); },
  // 마을 종: 기둥 하나에 비스듬히 걸린 큰 종과 당기는 줄
  bell: () => { const s = new Part().add(G.cyl(.7, 1, 9), WD, -.42, .82, 0, .09, 1.64, .09).rod(WD, -.5, 1.58, 0, .42, 1.66, 0, .055, 6).rod(WD, -.4, 1.12, 0, .06, 1.6, 0, .04, 5).add(roofG(0), BR, -.02, 1.68, 0, .5, .3, .24); puff(s, .5);
    const b = new Part().add(G.lathe([[.0001, .52], [.1, .5], [.2, .38], [.25, .12], [.32, 0], [.27, 0], [.0001, .06]], 15), MU, 0, -.56, 0).add(G.torus(.2, 9), MU, 0, 0, 0, .06).add(G.ball(7), INK, 0, -.58, 0, .06); rope(b, [0, -.6, 0], [.14, -1.24, .16], .04, .014); const g = grp(mk(s), mk(b)), w = g.children[1]; w.position.set(.14, 1.62, 0); w.userData.swing = true; g.userData.body = w; return g; },
  // 내 등불: 구름 위로 내민 막대 끝의 둥근 등
  lamp: () => { const p = new Part().add(G.cyl(.7, 1, 8), WD, 0, .7, 0, .05, 1.4, .05).rod(WD, 0, 1.38, 0, .36, 1.46, 0, .035, 6); puff(p, .44); lampAt(p, .34, 1.1, 0, 1); const g = grp(mk(p), lit(new Part().add(G.ball(12), LT, .34, 1.1, 0, .17, .2, .17))), s = softGlow(0xffc766, 1.7, .8); s.position.set(.34, 1.1, .1); g.add(s); g.userData.light = [.34, 1.2, .3, 0xffd08a, 4]; return g; },
  // 젖어서 줄에 널어 둔 지도
  leftmap: () => { const m = P.wetmap(); m.rotation.y = -.6; return grp(m); }, // 오른쪽에 설 때: 다가가는 눈이 왼쪽에서 오므로 그쪽을 보게 돌려 둔다
  wetmap: () => { const p = new Part(); for (const s of [-1, 1]) p.rod(WD, s * .5, 0, 0, s * .46, 1.12, 0, .03, 5); rope(p, [-.46, 1.1, 0], [.46, 1.1, 0], .05, .012); p.add(G.box(), PL, 0, .74, 0, .74, .6, .02, 0, 0, .04); thread(p, [[-.28, .56, .02], [-.12, .72, .02], [.02, .64, .02], [.14, .84, .02], [.27, .88, .02]], .014, BR); for (const [x, y] of [[-.28, .56], [.27, .88]]) p.add(G.ball(6), BR, x, y, .02, .04, .04, .015); p.add(G.ball(8), CB, -.18, .92, .012, .12, .08, .008).add(G.ball(5), BL, .3, .32, 0, .03, .05, .03).add(G.ball(5), BL, -.2, .26, 0, .024, .04, .024); for (const x of [-.3, .3]) p.add(G.box(), MU, x, 1.06, .02, .035, .12, .04); return grp(mk(p)); },
  // 구름에 거의 잠긴 표지: 머리만 내밀고 기울었다
  sunksign: () => { const p = new Part().add(G.cyl(.8, 1, 8), WD, 0, .5, 0, .06, 1.1, .06, 0, 0, -.16).add(flat('arrow'), MU, .12, .92, .05, 1, 1, 2, 0, 0, -.1).add(flat('arrow'), PL, -.02, .62, .12, .86, .86, 2, 0, Math.PI, .22); for (const [x, y] of [[-.12, .95], [.02, .935], [.17, .92]]) thread(p, [[x, y - .04, .1], [x + .02, y + .05, .1]], .009); puff(p, .9); p.add(G.ball(10), PAPER, -.3, .12, .3, .4, .22, .26).add(G.ball(10), PAPER, .34, .1, .34, .36, .18, .26); return grp(mk(p)); },
  // 남은 식량: 낮은 상에 빵 반 덩이, 감자 셋, 빈 자루
  supper: () => { const p = new Part().add(G.box(), WD, 0, .42, 0, 1.1, .07, .66); for (const x of [-.44, .44]) for (const z of [-.22, .22]) p.add(G.cyl(1, .7, 6), WD, x, .2, z, .05, .4, .05); plateOf(p, -.26, .46, .05, .28); p.add(G.half(12), MU, -.27, .5, .05, .2, .2, .16).add(G.disc(12), PAPER, -.16, .57, .06, .12, 1, .14, 0, 0, -1.3); for (const [x, z, s] of [[.16, .12, 1], [.32, .02, .85], [.24, .2, .8]]) p.add(G.ball(8), PL, x, .53, z, .1 * s, .08 * s, .085 * s); p.add(G.ball(9), BL, .36, .5, -.16, .17, .08, .13).add(G.cyl(.7, 1, 8), BL, .2, .55, -.18, .07, .12, .07, 0, 0, 1.1); return grp(mk(p)); },
  // 죽 솥: 세 발 위에 걸린 배부른 솥에서 김이 오른다
  porridge: () => { const p = new Part(); for (let i = 0; i < 3; i++) p.add(G.cyl(1, 1, 7), WD, 0, .07, 0, .055, .62, .055, Math.PI / 2, i * 1.05, 0); for (let i = 0; i < 3; i++) { const a = i * 2.09 + .5; p.rod(WD, Math.cos(a) * .58, 0, Math.sin(a) * .5, 0, 1.42, 0, .032, 5); } thread(p, [[0, 1.4, 0], [0, 1.0, 0]], .014); pot(p, 0, .4, 0, 1.0, BL); p.add(G.disc(14), PL, 0, .83, 0, .33, 1, .33).rod(WD, .08, .8, .04, .42, 1.12, .06, .024, 5);
    const g = grp(mk(p)), f = grp(lit(new Part().add(G.cone(7), 0xffb04a, 0, .22, .1, .16, .4, .12).add(G.cone(6), 0xffb04a, -.14, .16, .12, .09, .26, .08).add(G.cone(6), 0xffb04a, .15, .17, .12, .09, .28, .08))); f.userData.flame = true; g.add(f); const s = softGlow(0xffb84a, 2.0, .6); s.position.set(0, .35, .2); g.add(s, softSteam(1.0, .9)); g.userData.light = [0, .6, .5, 0xffb870, 5]; return g; },
  // 떠온 상자: 뚜껑이 젖혀지고 안에서 나팔 같은 소리통이 고개를 내밀었다. 밑은 구름이다
  chest: () => { const p = new Part(); for (const [x, z, s] of [[-.66, .1, .8], [.66, .12, .85], [-.24, .24, .85], [.3, .22, .8], [0, -.2, 1]]) p.add(G.ball(11), PAPER, x, -.05, z, .42 * s, .2 * s, .3 * s);
    p.add(G.box(), WD, 0, .32, 0, 1.06, .46, .62).add(G.box(), BR, -.36, .32, .01, .1, .47, .63).add(G.box(), BR, .36, .32, .01, .1, .47, .63).add(G.box(), MU, 0, .46, .32, .18, .18, .04).add(G.ball(5), INK, 0, .45, .35, .025).add(G.box(), INK, 0, .552, 0, .94, .012, .5);
    const lid = new Part().add(arch(.53, .62, .1), WD, 0, 0, 0).add(arch(.43, .5, .03), BL, 0, .03, .09).add(G.box(), PAPER, -.2, .2, .125, .2, .15, .01, 0, 0, .1); into(p, lid, 0, .54, -.36, 1, -.24, 0, 0); // 뚜껑 안쪽에 쪽지 한 장이 붙어 있다
    p.rod(MU, .1, .55, .05, .2, .84, .1, .04, 6); const horn = new Part().add(G.lathe([[.035, 0], [.05, .12], [.1, .26], [.2, .38], [.37, .46], [.35, .47], [.18, .4], [.0001, .3]], 15), MU, 0, 0, 0).add(G.disc(14), BR, 0, .405, 0, .215, 1, .215).add(G.disc(9), INK, 0, .415, 0, .08, 1, .08); into(p, horn, .2, .84, .1, 1, .82, 0, -.42); return grp(mk(p)); },
  // 젖지 않은 지붕 한 귀퉁이: 담요 하나, 찻주전자 하나
  dryroof: () => { const p = new Part().add(G.box(), WD, 0, .3, 0, 1.5, .08, .8).add(G.box(), PAPER, 0, .14, 0, 1.3, .28, .66); const s = new Part(); for (let r = 0; r < 3; r++) s.add(G.box(), r % 2 ? 0xc46a50 : BR, 0, -.11 * r, .13 * r, 1.56, .06, .2, .7, 0, 0); into(p, s, 0, .24, .42); p.add(G.rbox(.8, .5, .05, .06), BL, -.2, .37, -.02, 1, 1, 1, Math.PI / 2, 0, .1); for (const x of [-.4, -.18, .04]) p.add(G.box(), PAPER, x, .4, -.02, .05, .012, .5, 0, -.1, 0); p.add(G.ball(10), MU, .5, .46, .0, .14, .12, .13).rod(MU, .6, .46, 0, .72, .56, 0, .025, 5).add(G.ball(5), MU, .5, .6, 0, .035); return grp(mk(p)); },
  // 큰 북: 지붕 귀퉁이에 놓을 통통한 북
  drum: () => { const s = new Part().rod(WD, -.36, 0, .14, .36, .24, .14, .035, 5).rod(WD, .36, 0, .14, -.36, .24, .14, .035, 5).rod(WD, -.36, 0, -.14, .36, .24, -.14, .035, 5); const b = new Part().add(G.lathe([[.0001, -.3], [.3, -.3], [.4, -.16], [.42, 0], [.4, .16], [.3, .3], [.0001, .3]], 18), BR).add(G.cyl(1, 1, 18), PAPER, 0, .31, 0, .29, .02, .29); for (let i = 0; i < 9; i++) { const a = i * .698; thread(b, [[Math.cos(a) * .32, .27, Math.sin(a) * .32], [Math.cos(a + .35) * .43, 0, Math.sin(a + .35) * .43], [Math.cos(a) * .32, -.27, Math.sin(a) * .32]], .011); }
    const d = grp(mk(b)); d.position.set(0, .58, 0); d.rotation.x = 1.15; const g = grp(mk(s), d); g.userData.body = d; return g; },
  // 피리: 빨랫줄 조각에 매어 둔 긴 피리
  flute: () => { const p = new Part().rod(MU, -.5, .22, 0, .5, .72, 0, .05, 8).add(G.torus(.3, 9), BR, .4, .67, 0, .06, .06, .05, 0, Math.PI / 2 - .3, .46); for (let i = 0; i < 5; i++) p.add(G.ball(5), INK, -.24 + i * .13, .355 + i * .065, .048, .018); p.add(G.ball(9), PL, -.2, .08, 0, .3, .1, .2).add(G.ball(9), BL, .16, .16, -.02, .24, .2, .18); thread(p, [[.42, .62, .05], [.48, .4, .08], [.42, .2, .06]], .012, BR); return grp(mk(p)); },
  // 부러진 연: 살 하나가 꺾였고 꼬리마다 접은 편지가 매여 있다
  kite: () => { const p = new Part().add(flat('kiteL'), BR, 0, .86, 0, 1, 1, 1, 0, .25, .2).add(flat('kiteR'), MU, 0, .86, 0, 1, 1, 1, 0, -.55, .06).rod(WD, -.16, 1.52, .04, .1, .2, .04, .022, 5).rod(WD, -.5, .82, .06, -.05, .96, .06, .018, 5).rod(WD, .04, .9, .08, .34, .62, .22, .018, 5);
    thread(p, [[.1, .22, .03], [.34, .06, .16], [.7, .1, .3], [1.0, .04, .26], [1.3, .12, .1]], .012); for (const [x, y, z, c] of [[.4, .1, .2, PAPER], [.74, .12, .32, PL], [1.06, .08, .26, PAPER]]) p.add(G.box(), c, x, y + .03, z, .2, .14, .02, -.5, .2, .2); return grp(mk(p)); },
  // 바람에 누운 갈대밭
  reeds: () => { const p = new Part(), r = rng(9); for (let i = 0; i < 17; i++) { const x = (r() - .5) * 2.2, z = (r() - .5) * .8, h = 1.7 + r() * 1.5, b = .35 + r() * .35; thread(p, [[x, 0, z], [x - b * .2, h * .45, z], [x - b * .6, h * .8, z], [x - b * 1.1, h, z]], .024, GN); p.add(G.cap(.5, 1, 6), i % 3 ? MU : PL, x - b * 1.25, h + .14, z, .09, .24, .08, 0, 0, .55); } puff(p, 1.3); return grp(mk(p)); },
  // ---------- 만남에서만 ----------
  socks: () => { const p = new Part(); for (const s of [-1, 1]) p.rod(WD, s * .5, 0, 0, s * .46, .92, 0, .028, 5); washing(p, [-.46, .9, 0], [.46, .9, 0], .07, [['sock', MU, .28, 1.2], ['sock', BL, .66, 1.2]]); for (const [x, y] of [[-.2, .32], [.2, .3]]) p.add(G.ball(8), PAPER, x + .08, y, .04, .16, .1, .08).add(G.ball(7), PAPER, x - .04, y + .03, .05, .1, .08, .07); return grp(mk(p)); },
  bundle: () => { const p = new Part(); sack(p, 0, 0, 0, .3, BL); sack(p, .34, 0, .12, .22, MU); return grp(mk(p)); },
  photos: () => { const p = new Part(); for (const s of [-1, 1]) p.rod(WD, s * .56, 0, 0, s * .52, .96, 0, .028, 5); rope(p, [-.52, .94, 0], [.52, .94, 0], .08, .012); for (const [x, c, a] of [[-.27, BL, .08], [.02, MU, -.05], [.3, GN, .1]]) { p.add(G.box(), PAPER, x, .68, .01, .25, .3, .02, 0, 0, a).add(G.box(), c, x, .7, .024, .19, .18, .01, 0, 0, a).add(G.half(7), PAPER, x, .64, .032, .05, .07, .01, 0, 0, a).add(G.box(), WD, x, .85, .03, .03, .09, .03); } return grp(mk(p)); },
  whale: () => { const p = new Part(); p.rod(WD, .5, 0, -.1, .5, 1.3, -.1, .03, 5).rod(WD, .5, 1.28, -.1, .1, 1.36, 0, .025, 5); thread(p, [[.1, 1.34, 0], [.06, 1.12, 0]], .01); const g = grp(mk(p)), b = new Part().add(G.ball(14), BL, 0, .9, 0, .38, .25, .24).add(G.half(12), PAPER, 0, .88, .01, .34, .18, .22, Math.PI).add(G.ball(8), BL, -.42, 1.02, 0, .16, .07, .1, 0, 0, -.6).add(G.ball(8), BL, -.52, 1.16, .06, .13, .05, .07, 0, .6, .5).add(G.ball(8), BL, -.52, 1.16, -.06, .13, .05, .07, 0, -.6, .5).add(G.ball(6), INK, .24, .92, .2, .025); g.add(mk(b), lit(new Part().add(G.ball(9), LT, .04, .87, .16, .13, .1, .1))); const s = softGlow(0xffc766, 1.5, .7); s.position.set(0, .88, .2); g.add(s); g.userData.light = [0, 1, .4, 0xffd08a, 4]; return g; },
  // 지붕에서 건네받은 찻잔 하나
  cup: () => { const p = new Part(); plateOf(p, 0, .02, 0, .3, PL); p.add(G.lathe([[.0001, 0], [.1, .01], [.16, .1], [.17, .22], [.15, .21], [.0001, .18]], 13), BL, 0, .06, 0, 1.15).add(G.torus(.22, 8, Math.PI), BL, .19, .18, 0, .07, .07, .07, 0, 0, -Math.PI / 2); const g = grp(mk(p)); g.add(softSteam(.36, .5)); return g; },
  plates: () => { const p = new Part().add(G.box(), WD, 0, .2, 0, .96, .06, .5); for (const x of [-.38, .38]) p.add(G.box(), WD, x, .09, 0, .08, .18, .4); plateOf(p, -.24, .24, .02, .2, PAPER); plateOf(p, .22, .24, .04, .17, BL); p.add(G.half(9), MU, -.24, .27, .02, .12, .1, .1).add(G.ball(7), PL, .22, .3, .04, .07); return grp(mk(p)); },
  // 이불 한 채를 같이 덮고 등을 맞댄 둘
  quilt: () => { const p = new Part().add(G.ball(14), BR, 0, .2, 0, .62, .26, .36).add(G.ball(9), WD, -.36, .42, .04, .17, .15, .15).add(G.ball(9), PL, .36, .42, .04, .16, .15, .15); for (const s of [-1, 1]) p.add(G.ball(6), s < 0 ? WD : PL, s * .36 - .11, .55, .03, .05).add(G.ball(6), s < 0 ? WD : PL, s * .36 + .11, .55, .03, .05); for (const [x, c] of [[-.26, MU], [0, PAPER], [.26, BL]]) p.add(G.box(), c, x, .4 - Math.abs(x) * .16, .2, .17, .012, .17, .9, 0, 0); for (const s of [-1, 1]) thread(p, [[s * .36 - .07, .43, .19], [s * .36 - .03, .415, .2]], .009); for (const s of [-1, 1]) thread(p, [[s * .36 + .03, .415, .2], [s * .36 + .07, .43, .19]], .009); return grp(mk(p)); },
  lids: () => { const p = new Part(); for (const [x, c, a] of [[-.24, MU, .5], [.22, BL, -.4]]) into(p, new Part().add(G.half(13), c, 0, 0, 0, .25, .1, .25).add(G.cyl(1, 1, 7), INK, 0, .12, 0, .04, .05, .04).add(G.torus(.06, 14), WD, 0, 0, 0, .25, .25, .25, Math.PI / 2), x, .18, .05, 1, 1.1, 0, a); return grp(mk(p)); },
  // 이어 붙인 연, 그리고 아직 안 뜬 연 셋
  mended: () => { const p = new Part().add(flat('kiteL'), BR, 0, 1.5, 0, .8, .8, 1, 0, 0, .12).add(flat('kiteR'), MU, 0, 1.5, 0, .8, .8, 1, 0, 0, .12).add(G.box(), PAPER, .02, 1.5, .03, .1, .3, .02, 0, 0, .7).add(G.box(), PL, .06, 1.72, .03, .09, .22, .02, 0, 0, -.5); rope(p, [.06, 1.02, 0], [-.12, .1, .2], .16, .012); for (const [x, y] of [[.1, .84], [.12, .62]]) p.add(G.box(), PAPER, x, y, .03, .15, .1, .02, 0, 0, .3); return grp(mk(p)); },
  threekites: () => { const p = new Part(); for (const [x, z, a, b, s, t] of [[-.42, -.1, BR, PL, .62, .2], [.02, .06, BL, PAPER, .7, -.08], [.46, -.06, MU, BR, .6, -.26]]) p.add(flat('kiteL'), a, x, .62 * s + .02, z, s, s, 1, -.12, 0, t).add(flat('kiteR'), b, x, .62 * s + .02, z, s, s, 1, -.12, 0, t); return grp(mk(p)); },
  ricecake: () => { const p = new Part(); plateOf(p, 0, .02, 0, .27, BL); p.add(G.ball(12), PAPER, -.07, .14, 0, .13, .1, .12).add(G.ball(10), PL, .11, .12, .05, .1, .08, .1); return grp(mk(p)); },
};
export const lampAt = (p, x, y, z, s = 1) => { p.add(G.half(9), INK, x, y + .17 * s, z, .1 * s, .07 * s, .1 * s).add(G.torus(.12, 10), WD, x, y - .17 * s, z, .1 * s, .1 * s, .1 * s, Math.PI / 2); thread(p, [[x, y + .2 * s, z], [x, y + .34 * s, z]], .012); };
export { noteOf, pot, sack, puff };
/** 모습 이름 → 하나 짓는 함수. 만남(meet-flood.js)의 sets와 hide도 이 이름으로 부른다 */
export const PROPS = P;
/** 장면 id → { 소품 id: 모습 이름 또는 [모습 이름, 크기] }. 장면이 여기 있으면 적지 않은 소품은 원래 모습 그대로다 */
export const BY_ID = {
  flood_loads: { load: ['pile', 1.05], cart: ['cart', 1.35], staff: ['ruler', 1.0] },
  flood_roof: { rope: ['coil', 1.1], things: ['drifting', 1.3], bell: ['bell', 1.5] },
  flood_lamps: { lamp: ['lamp', 1.4], map: ['leftmap', 1.35], sign: ['sunksign', 2.0] },
  flood_food: { rice: ['supper', 1.1], fire: ['porridge', 1.0] },
  flood_chest: { chest: ['chest', 1.5], bell: ['bell', 1.5], roof: ['dryroof', 1.0] },
  flood_song: { drum: ['drum', 1.1], flute: ['flute', 1.2] },
  flood_kite: { kite: ['kite', 1.25], reeds: ['reeds', 1.5] },
};
/** 소품 kind → 모습 이름. BY_ID에 없는 장면(짧은 물음)에서만 쓴다 */
export const BY_KIND = { bag: 'pile', cart: 'cart', staff: 'ruler', rope: 'coil', bell: 'bell', lantern: 'lamp', map: 'wetmap', signpost: 'sunksign', food: 'supper', fire: 'porridge', box: 'chest', drum: 'drum', flute: 'flute', kite: 'kite', tree: 'reeds' };
// 문틀에 새긴 무늬: 매듭 하나
const knot = (p, c, x, y, a) => p.add(G.torus(.3, 9), c, x, y, .09, .045, .045, .04, 0, 0, a).rod(c, x - Math.cos(a) * .11, y - Math.sin(a) * .11, .09, x + Math.cos(a) * .11, y + Math.sin(a) * .11, .09, .013, 4);
/** 이 세계로 들어오는 문의 색과 무늬(door.js의 DOORS 한 벌에서 바꿀 값만). 앞 세계의 만남 뒤에 서 있다. null이면 door.js의 것 */
export const DOOR = { wood: BL, dark: 0x3f7088, frame: 0xf0d8ae, knob: 0xf2c25a, light: 0xffcf7a, plate: 0xfff6e2, ink: 0x3f5866, mark: knot, tint: BR };
