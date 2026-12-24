// 일곱째 세계 「별이 돋는 들판」의 소품과 별 풀 조각. 이 파일만 고치면 된다(부르는 표는 worlds.js). 표에 없는 것은 원래 소품이 나온다. places-starpass.js의 stage가 있어야 쓰인다.
// 이 들판에서는 별이 하늘에 박혀 있지 않고 땅에서 풀처럼 돋는다. 줄기 끝에 통통한 별이 하나씩 달린다.
import { THREE, rng } from './kit.js';
import { Part, G, toonMat, INK } from './look.js';
import { softGlow, softSteam } from './props-bright.js';
import { PAPER } from './pen.js';
import { thread } from './places-forest.js'; // 부를 때만 쓴다

// 물감: 벽돌빛, 겨자빛, 푸른빛, 풀빛, 나무, 옅은 나무, 돌, 별빛
export const C = { BR: 0xb8553c, MU: 0xd0a055, BL: 0x5f9ab4, GN: 0x86ad5e, WD: 0xc9a47c, PL: 0xf4dfba, ST: 0x9cb6c4, LT: 0xffd070 };
const { BR, MU, BL, GN, WD, PL, ST, LT } = C, TWO = { lift: .22, side: THREE.DoubleSide };
const GEO = new Map(), once = (k, f) => { let g = GEO.get(k); if (!g) { g = f(); if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); g.userData.edge = ''; GEO.set(k, g); } return g; };
const grp = (...os) => { const g = new THREE.Group(); for (const o of os) g.add(o); return g; };
export const lit = (p) => { const m = p.mesh({ shadow: false, receive: false, lift: .95 }); m.material = toonMat({ lift: .95 }); return m; };
const mk = (p, o = TWO) => p.mesh(o);
/** 통통한 별 하나(크기 1). 가운데가 봉긋하고 모서리가 둥글다 */
export const starG = once('star', () => { const P = [], R = (i) => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .56 : 1; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }, m = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
  const pts = []; for (let i = 0; i < 10; i++) { const a = R(i), pr = R((i + 9) % 10), nx = R((i + 1) % 10); if (i % 2) pts.push(a); else pts.push(m(a, pr, .2), m(a, nx, .2)); } // 뾰족한 끝을 조금 깎는다
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; P.push(0, 0, .34, ...a, ...b, 0, 0, -.34, ...b, ...a); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); return g; });
/** 별 풀 한 줄기: p에는 줄기와 잎, q에는 별. b 휘는 정도, close 1이면 오므린 봉오리 */
export function sprout(p, q, x, z, h, r, { y = 0, b = .15, tw = 0, close = 0, col = LT, stem = 0, leaf = 1 } = {}) { const w = stem || Math.max(.011, h * .009), e = [x + b * h, y + h * (1 - Math.abs(b) * .25), z];
  thread(p, [[x, y - .05, z], [x + b * h * .12, y + h * .4, z], [x + b * h * .45, y + h * .76, z], e], w, GN); if (leaf) for (const s of [-1, 1]) p.add(G.ball(7), GN, x + s * h * .09 + b * h * .05, y + h * (.16 + (s > 0 ? .08 : 0)), z, h * .1, h * .022, h * .05, 0, 0, s * .7);
  if (close) p.add(G.ball(8), GN, e[0], e[1] + r * .3, z, r * .5, r * .66, r * .5).add(G.cone(6), PL, e[0], e[1] + r * 1.1, z, r * .34, r * .7, r * .34); else q.add(starG, col, e[0] + b * r * .5, e[1] + r * .7, z + .02, r, r, r, 0, 0, tw - b * .8); return [e[0] + b * r * .5, e[1] + r * .7, z]; }
/** 땅에 놓인 별자리: 점마다 작은 별, 사이마다 가는 줄 */
export function constel(p, q, pts, links, { r = .12, w = .014, col = PAPER, up = .05 } = {}) { for (const [a, b] of links) thread(p, [[pts[a][0], up, pts[a][1]], [pts[b][0], up, pts[b][1]]], w, col); pts.forEach(([x, z, s = 1], i) => q.add(starG, LT, x, up + r * .5 * s, z, r * s, r * s, r * s, -1.0, 0, i * .7)); }
const sack = (p, x, y, z, r, c, h = r * 1.05) => p.add(G.ball(12), c, x, y + h * .9, z, r, h, r * .9).add(G.cyl(.55, 1, 8), c, x, y + h * 1.85, z, r * .34, r * .4, r * .34).add(G.torus(.25, 9), INK, x, y + h * 1.76, z, r * .3, r * .3, r * .3, Math.PI / 2);
const rock = (p, x, y, z, w, h, d = w * .8, rz = 0, c = ST) => p.add(G.ball(9), c, x, y, z, w, h, d, 0, .3, rz);
const nut = (p, x, y, z, s, rz = 0) => p.add(G.ball(9), MU, x, y + .3 * s, z, .3 * s, .38 * s, .3 * s, 0, 0, rz).add(G.half(9), WD, x - Math.sin(rz) * .2 * s, y + .48 * s, z, .35 * s, .26 * s, .35 * s, 0, 0, rz);
const log = (p, ax, ay, az, bx, by, bz, r) => { p.rod(WD, ax, ay, az, bx, by, bz, r, 9); };
// 불꽃: 바람에 일렁이는 혀 셋. 안쪽은 종이빛으로 남긴다
const flameG = once('flame', () => { const s = new THREE.Shape(); s.moveTo(-.34, 0); s.bezierCurveTo(-.62, .22, -.56, .5, -.44, .74); s.bezierCurveTo(-.36, .92, -.42, 1.04, -.5, 1.16); s.bezierCurveTo(-.24, 1.08, -.16, .92, -.17, .76); s.bezierCurveTo(-.04, 1.06, .1, 1.3, .0, 1.72); s.bezierCurveTo(.34, 1.44, .36, 1.1, .3, .86); s.bezierCurveTo(.42, .94, .46, 1.06, .44, 1.2); s.bezierCurveTo(.66, .92, .64, .36, .34, 0); s.lineTo(-.34, 0); return new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false, curveSegments: 5 }); });
const flames = (s, h = 1) => lit(new Part().add(flameG, 0xffb04a, 0, .02, 0, .9 * s, .62 * s * h, 1).add(flameG, 0xfff2dc, .02 * s, .02, .06, .46 * s, .3 * s * h, 1));
const row = (p, y = 0) => { // 지나온 곳에서 챙겨 온 것들: 도토리, 고래 등, 달팽이 껍데기, 접은 편지
  nut(p, -.52, y, .04, .5, .3); p.add(G.ball(11), BL, -.14, y + .13, .02, .17, .12, .12).add(G.ball(6), BL, -.32, y + .2, .02, .07, .04, .06, 0, 0, -.6).add(G.ball(5), INK, -.05, y + .15, .13, .014).add(G.torus(.42, 10), MU, .2, y + .13, .02, .09, .1, .1).add(G.ball(7), MU, .2, y + .13, .02, .05, .05, .06).add(G.box(), PAPER, .5, y + .05, .05, .26, .05, .19, .12, .3, 0); thread(p, [[.4, y + .085, -.0], [.5, y + .08, .08], [.61, y + .085, .03]], .008); };

// 땅에 누운 그림을 이쪽으로 조금 일으킨다(낮은 눈에서도 보이게)
const tip = (o, a, y) => { o.rotation.x = a; o.position.y = y; return o; };

// ---------- 소품 ----------
const P = {
  // 풀린 보따리: 매듭이 풀려 챙겨 온 것들이 굴러 나온다
  spill: () => { const p = new Part(); sack(p, .2, 0, -.2, .42, BR, .4); p.add(G.ball(12), BR, .1, .03, .16, .62, .035, .42); thread(p, [[-.4, .05, .3], [-.6, .04, .42], [-.78, .05, .34]], .02, BR); const s = new Part(); row(s, 0); for (let i = 0; i < s.pos.length; i += 3) { s.pos[i] = s.pos[i] * .95 + .02; s.pos[i + 2] += .34; s.pos[i + 1] += .05; } for (const k of ['pos', 'nor', 'col', 'edge']) for (const v of s[k]) p[k].push(v); return grp(mk(p)); },
  // 들판 등불: 별 하나를 담은 등
  starlamp: () => { const p = new Part(); p.rod(WD, 0, 0, 0, .04, 1.55, 0, .045, 7).rod(WD, .04, 1.53, 0, .46, 1.62, 0, .03, 6); thread(p, [[.42, 1.6, 0], [.42, 1.42, 0]], .012); p.add(G.half(10), INK, .42, 1.34, 0, .15, .09, .15).add(G.cyl(1, 1, 10), WD, .42, .92, 0, .15, .04, .15); for (let i = 0; i < 4; i++) { const a = i * 1.57 + .78; thread(p, [[.42 + Math.cos(a) * .14, .93, Math.sin(a) * .14], [.42 + Math.cos(a) * .18, 1.13, Math.sin(a) * .18], [.42 + Math.cos(a) * .13, 1.34, Math.sin(a) * .13]], .011); }
    const g = grp(mk(p), lit(new Part().add(starG, LT, .42, 1.13, 0, .16, .16, .16))), s = softGlow(0xffc766, 1.7, .8); s.position.set(.42, 1.13, .1); g.add(s); g.userData.light = [.42, 1.2, .3, 0xffd08a, 4]; return g; },
  // 들꽃: 별 풀 사이에 핀 꽃 세 송이
  wildflower: () => { const p = new Part(); for (const [x, z, h, c, b] of [[-.16, 0, .98, BL, -.12], [.12, .06, .74, PAPER, .18], [.02, .14, .5, BL, .05]]) { thread(p, [[x, 0, z], [x + b * .3, h * .5, z], [x + b, h, z]], .016, GN); for (let i = 0; i < 5; i++) { const a = i * 1.257 + .3; p.add(G.ball(7), c, x + b + Math.cos(a) * .115, h + Math.sin(a) * .115, z + .02, .085, .06, .03, 0, 0, a); } p.add(G.ball(7), MU, x + b, h, z + .05, .055, .055, .04).add(G.ball(7), GN, x + .1, h * .3, z, .13, .025, .05, 0, 0, .6).add(G.ball(7), GN, x - .09, h * .42, z, .12, .025, .05, 0, 0, -.7); } return grp(mk(p)); },
  // 낡은 지도: 돌에 기대어 펼쳐 놓았다. 삐뚤빼뚤한 길과 작은 솥, 고래, 문
  sidemap: () => { const m = P.map(); m.rotation.y = .6; return grp(m); }, // 왼쪽에 설 때: 다가가는 눈이 오른쪽에서 오므로 그쪽을 보게 돌려 둔다
  map: () => { const m = new Part().add(G.box(), PL, 0, .5, 0, 1.0, .74, .02).rod(PL, -.52, .13, .01, .52, .13, .01, .035, 7).rod(PL, -.52, .88, .01, .52, .88, .01, .035, 7); thread(m, [[-.4, .24, .02], [-.26, .36, .02], [-.32, .5, .02], [-.1, .56, .02], [.02, .42, .02], [.18, .46, .02], [.16, .64, .02], [.38, .76, .02]], .013, BR); m.add(G.half(8), BR, -.34, .6, .02, .07, .06, .015, Math.PI).add(G.ball(8), BL, .02, .32, .02, .08, .05, .012).add(G.box(), BL, .3, .56, .02, .08, .1, .012).add(starG, MU, .4, .78, .025, .05); for (const [x, y] of [[-.42, .4], [-.06, .74], [.3, .3]]) thread(m, [[x - .04, y, .02], [x, y + .05, .02], [x + .04, y, .02]], .007);
    const a = mk(m), s = new Part(); a.rotation.x = -.34; a.position.z = .1; rock(s, .1, .22, -.26, .46, .36, .26); rock(s, -.4, .1, -.12, .2, .15, .16); return grp(a, mk(s)); },
  // 지팡이: 손잡이가 굽은 마른 나무. 짚고 온 자국이 뒤로 이어진다
  cane: () => { const p = new Part(); p.rod(WD, .1, 0, 0, .02, .8, 0, .04, 7).rod(WD, .02, .8, 0, -.02, 1.45, 0, .045, 7).rod(WD, -.02, 1.45, 0, .08, 1.68, 0, .045, 7).rod(WD, .08, 1.68, 0, .27, 1.66, 0, .042, 7).rod(WD, .27, 1.66, 0, .3, 1.5, 0, .036, 7).add(G.torus(.3, 9), BR, -.01, 1.3, 0, .06, .06, .07, Math.PI / 2); thread(p, [[-.06, 1.3, .03], [-.14, 1.14, .05], [-.1, 1.0, .04]], .014, BR); for (let i = 0; i < 4; i++) p.add(G.ball(6), INK, .34 + i * .3, .012, .14 + i * .1, .035, .008, .03); return grp(mk(p)); },
  // 남은 장작: 세 묶음
  logs: () => { const p = new Part(); for (const [x, y, z] of [[-.34, .15, 0], [.3, .15, .04], [-.02, .42, .0]]) { for (const [dx, dy] of [[-.12, 0], [.12, 0], [0, .15]]) { p.add(G.cyl(1, 1, 9), WD, x + dx, y + dy * .9, z, .115, .9, .115, Math.PI / 2, 0, .06).add(G.cyl(1, 1, 9), PL, x + dx, y + dy * .9, z + .455, .09, .01, .09, Math.PI / 2, 0, .06); thread(p, [[x + dx - .04, y + dy * .9, z + .468], [x + dx + .02, y + dy * .9 + .03, z + .468], [x + dx + .045, y + dy * .9 - .02, z + .468]], .006); } p.add(G.torus(.1, 12), BR, x, y + .05, z + .1, .25, .21, .25); } return grp(mk(p)); },
  // 모닥불: 돌을 두르고 장작을 세웠다
  fire: () => { const p = new Part(); for (let i = 0; i < 8; i++) rock(p, Math.cos(i * .785) * .52, .07, Math.sin(i * .785) * .44, .13, .1, .11); for (const [x, z] of [[-.34, .1], [.34, .06], [0, -.3], [-.1, .32]]) log(p, x, .06, z, -x * .2, .62, -z * .2, .05); const g = grp(mk(p)), f = grp(flames(1)); f.position.y = .1; f.userData.flame = true; g.add(f); const s = softGlow(0xffb84a, 2.6, .7); s.position.set(0, .55, .2); g.add(s); g.userData.light = [0, .7, .5, 0xffb870, 6]; return g; },
  bigfire: () => { const g = P.fire(), f = g.children[1]; f.clear(); f.add(flames(1.1, 1.5)); return g; },
  // 바위 틈: 서로 기댄 큰 바위 둘. 틈 안은 마르고 어둡다
  nook: () => { const p = new Part().add(G.ball(11), ST, -.62, .74, 0, .56, 1.02, .6, 0, .2, -.34).add(G.ball(11), ST, .6, .62, -.05, .6, .84, .62, 0, -.2, .42).add(G.ball(10), ST, .02, 1.5, -.08, .74, .28, .56, 0, 0, .08).add(G.ball(9), INK, 0, .42, .06, .26, .5, .3).add(G.ball(8), ST, 1.02, .16, .34, .26, .2, .22).add(G.ball(8), ST, -1.02, .12, .3, .2, .16, .18); for (const pts of [[[-.86, 1.1, .5], [-.7, .9, .57], [-.76, .66, .6]], [[.78, .92, .5], [.68, .74, .56], [.82, .56, .56]], [[-.2, 1.6, .44], [.1, 1.56, .47], [.34, 1.62, .42]]]) thread(p, pts, .012); const m = mk(p); m.rotation.y = -.5; return grp(m); /* 틈이 불 쪽을 보게 */ },
  // 불가 자리: 통나무 하나에 담요를 걸쳤다(윗면 .34)
  seatlog: () => { const p = new Part().add(G.cyl(1, 1, 12), WD, 0, .19, 0, .19, 1.35, .19, 0, 0, Math.PI / 2).add(G.cyl(1, 1, 12), PL, .68, .19, 0, .15, .012, .15, 0, 0, Math.PI / 2).add(G.cyl(1.0, 1.0, 12, true), BL, -.18, .19, 0, .205, .62, .205, 0, 0, Math.PI / 2); for (const x of [-.4, -.18, .04]) p.add(G.cyl(1, 1, 12, true), PAPER, x, .19, 0, .212, .05, .212, 0, 0, Math.PI / 2); rock(p, -.5, .06, .16, .12, .09); rock(p, .5, .06, .16, .13, .09); return grp(mk(p)); },
  // 기운 자리가 많은 큰 우산. 펼친 채 땅에 기대어 있다
  umbrella: () => { const p = new Part(), u = new Part(), n = 8, H = [[.0001, .62], [.34, .54], [.68, .32], [1, 0]]; for (let i = 0; i < n; i++) { const g = once('gore' + i, () => new THREE.LatheGeometry(H.map(([a, b]) => new THREE.Vector2(a, b)), 2, i / n * Math.PI * 2, Math.PI * 2 / n)); u.add(g, [BR, BR, MU, BR, BL, BR, BR, PL][i], 0, 0, 0, 1, 1, 1); }
    u.rod(WD, 0, -1.25, 0, 0, .74, 0, .03, 6).add(G.torus(.3, 8, Math.PI), WD, .1, -1.25, 0, .1, .1, .1, Math.PI, 0, 0).add(G.ball(6), INK, 0, .76, 0, .04); for (const a of [.4, 1.6, 2.9]) thread(u, [[Math.cos(a) * .5, .47, Math.sin(a) * .5], [Math.cos(a + .12) * .56, .43, Math.sin(a + .12) * .56], [Math.cos(a + .2) * .5, .47, Math.sin(a + .2) * .5]], .012);
    const m = mk(u); m.rotation.set(.42, 0, .34); m.position.set(.2, 1.18, 0); p.add(G.ball(7), GN, .5, .04, .5, .2, .05, .1); return grp(m, mk(p)); },
  // 언덕길 등불: 낮은 돌 등
  hilllamp: () => { const p = new Part(); rock(p, 0, .12, 0, .3, .16, .26); p.add(G.cyl(.8, 1, 8), WD, 0, .5, 0, .055, .8, .055).add(G.half(10), INK, 0, 1.14, 0, .2, .13, .2).add(G.cyl(1, 1, 10), WD, 0, .86, 0, .15, .04, .15); const g = grp(mk(p), lit(new Part().add(G.ball(11), LT, 0, 1.0, 0, .14, .15, .14))), s = softGlow(0xffc766, 1.8, .8); s.position.set(0, 1.0, .1); g.add(s); g.userData.light = [0, 1.1, .3, 0xffd08a, 4]; return g; },
  // 돌탑: 지나간 이들이 하나씩 얹은 돌
  cairn: () => { const p = new Part(); for (const [y, w, h, x, a, c] of [[.24, .82, .3, 0, .02, ST], [.68, .64, .24, .06, -.06, ST], [1.04, .54, .2, -.05, .08, PL], [1.36, .42, .18, .04, -.1, ST], [1.64, .34, .15, -.02, .1, ST], [1.88, .24, .12, .03, -.12, MU], [2.07, .16, .1, .0, .16, ST], [2.21, .1, .07, .01, 0, PL]]) p.add(G.ball(11), c, x, y, 0, w, h, w * .8, 0, y * 3, a); for (const [x, z, w] of [[-.95, .3, .22], [.98, .2, .26], [.62, .52, .16]]) rock(p, x, w * .4, z, w, w * .7); thread(p, [[-.4, .3, .62], [-.2, .2, .66], [.06, .26, .66]], .012); thread(p, [[.1, .74, .52], [.26, .68, .5]], .011); return grp(mk(p)); },
  // 매듭을 묶은 보따리
  bundle: () => { const p = new Part(); sack(p, 0, 0, 0, .46, BR, .44); for (const s of [-1, 1]) p.add(G.ball(8), BR, s * .17, .93, 0, .15, .07, .06, 0, 0, s * .6); thread(p, [[-.3, .5, .3], [-.18, .42, .37], [-.24, .28, .38]], .011); thread(p, [[.2, .58, .33], [.28, .4, .34]], .011); return grp(mk(p)); },
  // 땅에 무언가를 그리던 막대기와 그 그림
  drawstick: () => { const p = new Part(); p.rod(WD, .34, 0, -.02, .62, 1.12, -.12, .035, 6).rod(WD, .55, .82, -.1, .8, 1.0, -.1, .022, 5).add(G.ball(7), GN, .84, 1.04, -.1, .09, .025, .05, 0, 0, .6); const ring = (cx, cz, r, n = 14) => thread(p, Array.from({ length: n + 1 }, (_, i) => { const a = i / n * 6.0 + .5, k = r * (1 + .06 * Math.sin(i * 2.3)); return [cx + Math.cos(a) * k, .035, cz + Math.sin(a) * k * .8]; }), .016); ring(-.2, .16, .44); ring(-.2, .16, .2, 9); thread(p, [[.26, .035, .2], [.5, .035, .42], [.84, .035, .4]], .016); for (let i = 0; i < 6; i++) { const a = i * 1.047 + .2; thread(p, [[-.2 + Math.cos(a) * .54, .035, .16 + Math.sin(a) * .44], [-.2 + Math.cos(a) * .7, .035, .16 + Math.sin(a) * .57]], .014); } return grp(mk(p)); },
  // 오래된 별: 낮게 내려온 큰 별 하나
  skystar: () => { const q = new Part().add(starG, LT, 0, 1.55, 0, .66, .66, .66, 0, 0, .16), g = grp(lit(q)), s = softGlow(0xffc766, 3.6, .8); s.position.set(0, 1.55, .2); g.add(s); g.userData.light = [0, 1.4, .8, 0xffd08a, 4]; return g; },
  lowsky: () => { const g = grp(lit(new Part().add(starG, LT, 0, 2.3, 0, .5, .5, .5, 0, 0, .16))), s = softGlow(0xffc766, 2.6, .7); s.position.set(0, 2.3, .2); g.add(s); return g; },
  // 어린나무(장면에서 절반으로 줄어든다): 떡잎 둘에 새잎 하나, 둘레에 돌 몇 개
  sapling: () => { const p = new Part(); p.add(G.half(12), WD, 0, 0, 0, .56, .16, .44); thread(p, [[0, .1, 0], [.04, .6, 0], [-.04, 1.1, 0], [.02, 1.5, 0]], .05, WD); for (const [x, y, a, s, c] of [[.4, .92, .5, .42, GN], [-.42, 1.16, -.55, .4, GN], [.3, 1.52, .75, .32, GN], [-.2, 1.68, -.9, .3, GN]]) p.add(G.ball(11), c, x, y, 0, s, .07, s * .5, .3, 0, a); for (let i = 0; i < 6; i++) rock(p, Math.cos(i * 1.047) * .7, .06, Math.sin(i * 1.047) * .5, .14, .11); return grp(mk(p)); },
  // ---------- 만남에서만 ----------
  things: () => { const p = new Part().add(G.rbox(1.3, .5, .02, .06), BR, 0, .02, .04, 1, 1, 1, Math.PI / 2); row(p, .03); return grp(mk(p)); },
  // 땅에 놓인 고래 별자리와 꽃잎 하나
  whale: () => { const p = new Part(), q = new Part(); constel(p, q, [[-.5, .1], [-.2, -.16], [.2, -.14], [.46, .08], [.1, .2], [-.24, .2], [-.72, -.12]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 6]], { r: .075, w: .012, col: INK }); p.add(G.ball(8), BL, .02, .05, .02, .11, .014, .07, 0, .5, 0); const g = grp(mk(p), lit(q)); return grp(tip(g, .85, .2)); },
  lowstar: () => { const p = new Part(), q = new Part(), e = sprout(p, q, 0, 0, .52, .3, { b: .06, stem: .02 }), g = grp(mk(p), lit(q)), s = softGlow(0xffc766, 1.5, .7); s.position.set(e[0], e[1], .15); g.add(s); return g; },
  newstar: () => { const p = new Part(), q = new Part(); for (const [y, w, h, a] of [[.12, .3, .13, 0], [.33, .22, .1, .1], [.5, .15, .08, -.1], [.63, .09, .06, .1]]) p.add(G.ball(9), ST, -.2, y, 0, w, h, w * .8, 0, y * 4, a); const e = sprout(p, q, .26, .08, .5, .16, { b: .16, stem: .015 }), g = grp(mk(p), lit(q)), s = softGlow(0xffc766, 1.0, .7); s.position.set(e[0], e[1], .1); g.add(s); return g; },
  // 바위 틈에 놓은 부싯돌
  flint: () => { const p = new Part(); rock(p, -.24, .2, -.06, .3, .28, .22, .2); rock(p, .26, .17, -.05, .28, .22, .2, -.3); p.add(G.ball(7), INK, .0, .1, .02, .1, .12, .08).add(G.box(), MU, .0, .06, .16, .15, .1, .1, .1, .5, .1).add(G.box(), PL, .17, .04, .22, .11, .07, .08, 0, -.4, .1); return grp(mk(p)); },
  blanket: () => { const p = new Part().add(G.rbox(.9, .6, .05, .08), BL, 0, .04, 0, 1, 1, 1, Math.PI / 2, 0, .1).add(G.cap(.5, 1, 9), BL, -.36, .1, .02, .16, .3, .16, Math.PI / 2, 0, 0); for (const x of [-.12, .1, .32]) p.add(G.box(), PAPER, x, .068, 0, .05, .012, .56, 0, -.1, 0); return grp(mk(p)); },
  drawing: () => { const p = new Part(); const ring = (r) => thread(p, Array.from({ length: 13 }, (_, i) => { const a = i / 12 * 5.4 + .5; return [Math.cos(a) * r, .03, Math.sin(a) * r * .7]; }), .007); ring(.3); ring(.14); p.rod(WD, .36, .03, .12, .7, .05, -.06, .026, 5); return grp(tip(mk(p), .7, .16)); },
  // 아침에 오므린 별 한 송이
  bud: () => { const p = new Part(), q = new Part(); sprout(p, q, 0, 0, .5, .2, { b: .12, stem: .014, close: 1 }); sprout(p, q, .22, .08, .3, .14, { b: .2, stem: .012, close: 1 }); return grp(mk(p)); },
  littleumbrella: () => { const g = P.umbrella(); g.children[0].scale.setScalar(.5); g.children[0].position.set(.1, .56, 0); g.remove(g.children[1]); return g; },
};
const softSmoke = softSteam;
export { rock, flames, softSmoke, grp, rng };
/** 모습 이름 → 하나 짓는 함수. 만남(meet-starpass.js)의 sets와 hide도 이 이름으로 부른다 */
export const PROPS = P;
/** 장면 id → { 소품 id: 모습 이름 또는 [모습 이름, 크기] }. 장면이 여기 있으면 적지 않은 소품은 원래 모습 그대로다 */
export const BY_ID = {
  star_open: { bundle: ['spill', 1.25], lamp: ['starlamp', 1.25], flower: ['wildflower', 1.2] },
  star_map: { map: ['sidemap', 1.3], staff: ['cane', 1.15] },
  star_fire: { wood: ['logs', 1.15], fire: ['bigfire', 2.1], nook: ['nook', 1.45], seat: ['seatlog', 1.1] },
  star_umbrella: { umbrella: ['umbrella', 1.3], path: ['hilllamp', 1.4] },
  star_leave: { cairn: ['cairn', 1.6], bundle: ['bundle', 1.1] },
  star_question: { stick: ['drawstick', 1.2], sky: ['skystar', 1.6] },
  star_child: { map: ['sidemap', 1.2], seed: ['sapling', 1.5] },
  star_dawn: { lamp: ['starlamp', 1.2] },
};
/** 소품 kind → 모습 이름. BY_ID에 없는 장면(짧은 물음)에서만 쓴다 */
export const BY_KIND = { bag: 'bundle', lantern: 'starlamp', flower: 'wildflower', map: 'map', staff: 'cane', basket: 'logs', fire: 'fire', stone_pile: 'cairn', bench: 'seatlog', umbrella: 'umbrella', tree: 'sapling' };
// 문틀에 새긴 무늬: 작은 별 하나
const star = (p, c, x, y, a) => p.add(starG, c, x, y, .1, .07, .07, .05, 0, 0, a);
/** 이 세계로 들어오는 문의 색과 무늬(door.js의 DOORS 한 벌에서 바꿀 값만). 앞 세계의 만남 뒤에 서 있다. null이면 door.js의 것 */
export const DOOR = { wood: 0x86ad5e, dark: 0x62834a, frame: 0xd8ccae, knob: 0xf2c25a, light: 0xffd68a, plate: 0xfff6e2, ink: 0x3a4438, mark: star, tint: MU };
