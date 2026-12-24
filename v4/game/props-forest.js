// 숲의 소품. 놓이는 자리·kind·크기·userData 약속(light·body·steam)은 props-bright.js와 같고 겉모습만 숲의 것이다.
// 북은 나만 한 열매, 솥은 버섯 수프 솥, 의자는 버섯, 편지는 잎, 등불은 떠다니는 열매다.
import { THREE } from './kit.js';
import { Part, G, toonMat, INK } from './look.js';
import { softGlow, softSteam } from './props-bright.js';
import { PEN, PAPER } from './pen.js';
import { mushroom } from './places-forest.js'; // 부를 때만 쓴다(서로 불러오지만 읽는 차례에는 기대지 않는다)

const W = 0xd6a070, WD = 0xb07c54, CREAM = 0xfff4de, LEAF = 0x9cc070, LEAF_D = 0x7fa65a, NUT = 0xd9a062, CUP = 0x94694a, HONEY = 0xffc766, SHELL = 0xb9785a, CLAY = 0xcf8a66;
const grp = (...os) => { const g = new THREE.Group(); for (const o of os) g.add(o); return g; };
const mk = (p, o = {}) => p.mesh({ lift: .22, ...o });
const lit = (p) => { const m = p.mesh({ shadow: false, lift: .95 }); m.material = toonMat({ lift: .95 }); return m; };
const SH = (() => { let g = null; return () => { if (!g) { g = new THREE.SphereGeometry(1, 15, 9, Math.PI / 2 + .5, Math.PI * 2 - 1.0).toNonIndexed(); g.userData.edge = ''; } return g; }; })();
// 잎 한 장(접시, 쪽지, 그릇): 가운데 잎맥
const leaf = (p, x, y, z, l, w, ry = 0, c = LEAF, v = LEAF_D) => { p.add(G.ball(12), c, x, y, z, l, .018, w, 0, ry, 0).rod(v, x - Math.cos(ry) * l * 1.18, y + .014, z + Math.sin(ry) * l * 1.18, x + Math.cos(ry) * l * .8, y + .02, z - Math.sin(ry) * l * .8, .011, 4); for (const k of [-.35, .05, .42]) for (const s of [-1, 1]) { const cx = x + Math.cos(ry) * l * k, cz = z - Math.sin(ry) * l * k; p.rod(v, cx, y + .019, cz, cx + (Math.cos(ry) * .18 + Math.sin(ry) * s * .55 * w / l) * l, y + .019, cz + (-Math.sin(ry) * .18 + Math.cos(ry) * s * .55 * w / l) * l, .006, 3); } };
const nut = (p, x, y, z, s, rz = 0) => { p.add(G.ball(9), NUT, x - Math.sin(rz) * .3 * s, y + Math.cos(rz) * .3 * s, z, .34 * s, .42 * s, .34 * s, 0, 0, rz).add(G.half(9), CUP, x - Math.sin(rz) * .5 * s, y + Math.cos(rz) * .5 * s, z, .38 * s, .28 * s, .38 * s, 0, 0, rz).add(G.cyl(1, 1, 5), CUP, x - Math.sin(rz) * .82 * s, y + Math.cos(rz) * .82 * s, z, .04 * s, .14 * s, .04 * s, 0, 0, rz); };
const toad = (p, x, z, h, r, c, y = 0) => p.add(G.cyl(.8, 1.15, 9), CREAM, x, y + h / 2, z, r * .4, h, r * .4).add(G.half(13), c, x, y + h * .86, z, r, r * .62, r).add(G.disc(13), 0xf6dcc0, x, y + h * .86, z, r * .96, 1, r * .96, Math.PI);

// 잎 쪽지는 조약돌에 기대어 비스듬히 선다(누워 있으면 그림이 보이지 않는다)
const prop = (p) => { const m = mk(p), s = mk(new Part().add(G.ball(8), 0xcfc4b4, 0, .07, -.1, .15, .1, .1)); m.rotation.x = .85; m.position.set(0, .13, .03); return grp(m, s); };
const FLAME = G.lathe([[.0001, 0], [.6, .15], [.8, .55], [.62, 1.0], [.3, 1.5], [.0001, 2.1]], 9);
const P = {
  // 속이 빈 나무: 열린 틈 안에서 소리 열매가 익는다. 크게(2.6배) 놓인다
  hollow: () => { const p = new Part(), q = new Part(), arc = 5.0; // 앞이 트인 줄기
    const pts = [[1.12, -.02], [.86, .22], [.74, .7], [.7, 1.4], ...(PEN.on ? [[.7, 1.44]] : [[.72, 2.2], [.8, 3.4]])], open = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 16, (Math.PI * 2 - arc) / 2, arc).toNonIndexed(), top = new THREE.LatheGeometry((PEN.on ? [[.7, 1.42], [.64, 1.9], [.5, 2.4], [.4, 2.8], [.42, 3.1], [.5, 3.34]] : [[.7, 1.42], [.72, 2.2], [.8, 3.4], [.9, 5]]).map(([a, b]) => new THREE.Vector2(a, b)), 16).toNonIndexed();
    const BARK = PEN.on ? 0xdccaa8 : 0xb98a66; p.add(open, BARK).add(top, BARK); for (const s of [-1, 1]) { let a = null; for (const [x, y, z] of [[.66, 0, .92], [.56, .35, .64], [.5, .8, .56], [.42, 1.15, .58], [.2, 1.42, .66], [0, 1.5, .7]]) { if (a) p.rod(0xd3a67e, s * a[0], a[1], a[2], s * x, y, z, .075, 7); a = [x, y, z]; } } // 트인 틈의 두툼한 테
    for (const [a, h] of [[2.85, .46], [3.6, .42], [4.5, .55], [.25, .4]]) p.rod(PEN.on ? BARK : 0xa87a58, Math.cos(a) * .82, h, Math.sin(a) * .82, Math.cos(a) * 1.45, .02, Math.sin(a) * 1.35, .15, 7);
    if (PEN.on) { const R = (y) => (y < 1.9 ? .7 - (y - 1.42) * .125 : y < 2.4 ? .64 - (y - 1.9) * .28 : .5 - (y - 2.4) * .25) + .008; for (const [a, y0, y1] of [[-.6, 1.9, 2.7], [-.25, 1.75, 2.3], [.05, 1.8, 2.8], [.4, 2.0, 2.6]]) for (let i = 0; i < 4; i++) { const u = y0 + (y1 - y0) * i / 4, v = y0 + (y1 - y0) * (i + 1) / 4; p.rod(INK, Math.sin(a) * R(u), u, Math.cos(a) * R(u), Math.sin(a) * R(v), v, Math.cos(a) * R(v), .0055, 3); } mushroom(p, 0, 0, 3.2, 1.22, [0xd0a055, PAPER, BARK, PAPER, INK], { seed: 6, dome: 1.55, foot: false }); } // 결 몇 줄과 봉긋한 갓: 이 숲에서는 버섯이 나무다
    for (const s of [-1, 1]) p.add(G.ball(9), BARK, s * .37, 1.38, .6, .17, .16, .1);
    p.add(G.ball(10), 0xe8c08a, 0, .02, .1, .7, .05, .6); q.add(G.half(14), 0xffd998, 0, .0, -.42, .62, 1.3, .16); // 안쪽은 꿀빛
    for (const [x, y, z, r] of [[-.24, .96, .16, .13], [.2, 1.12, .1, .1], [.05, .7, .22, .115], [.3, .62, .0, .08]]) { p.rod(LEAF_D, x, 1.45, z, x, y + r, z, .012, 4).add(SH(), SHELL, x, y, z, r, r * 1.12, r).add(G.half(7), LEAF_D, x, y + r * .8, z, r * .5); q.add(G.ball(8), 0xffb648, x, y, z, r * .92, r * 1.02, r * .92); }
    p.add(G.half(9), 0xe08e62, .84, .84, .5, .24, .1, .2).add(G.half(9), 0xe9b45c, .8, .62, .6, .17, .08, .15).add(G.half(9), 0xe08e62, -.78, 1.3, .42, .2, .09, .17);
    const g = grp(mk(p, { side: THREE.DoubleSide }), lit(q)), s = softGlow(HONEY, 1.9, .5); s.position.set(0, .85, .5); g.add(s); g.userData.light = [0, 1.6, 1.8, 0xffcf86, 5]; return g; },
  // 버섯 수프 솥: 배부른 흙솥에 버섯이 둥둥 뜨고 국자가 걸쳐 있다
  soup: () => { const p = new Part().add(G.lathe([[.0001, .15], [.16, .155], [.27, .2], [.345, .28], [.37, .37], [.355, .46], [.31, .53], [.335, .57], [.325, .6], [.285, .565]], 26), CLAY).add(G.disc(20), 0xf7dca8, 0, .545, 0, .3, 1, .3).add(G.torus(.05, 26), 0xe0a27c, 0, .4, 0, .366, .366, .3, Math.PI / 2);
    for (let i = 0; i < 5; i++) p.add(G.ball(7), i % 2 ? 0xe2cdb6 : 0xd0b69c, Math.cos(i * 1.257 + .3) * .27, .055, Math.sin(i * 1.257 + .3) * .27, .085, .07, .08); for (const s of [-1, 1]) p.add(G.torus(.28, 9, Math.PI), 0xa9694c, s * .37, .42, 0, .06, .06, .06, 0, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    for (const [x, z, r, c] of [[-.12, .08, .085, 0xe08e62], [.09, .15, .07, 0xf0b878], [.15, -.06, .06, 0xd98a78], [-.05, -.15, .06, 0xf0b878]]) p.add(G.half(8), c, x, .545, z, r, r * .75, r).add(G.cyl(1, 1, 6), CREAM, x + r * 1.3, .555, z, r * .3, .02, r * .5);
    p.rod(W, .1, .54, .02, .36, .8, -.06, .021, 6).add(G.ball(6), WD, .37, .81, -.06, .03); for (let i = 0; i < 3; i++) p.rod(WD, Math.cos(i * 2.1) * .28, .035, Math.sin(i * 2.1) * .28, -Math.cos(i * 2.1) * .1, .06, -Math.sin(i * 2.1) * .1, .04, 6);
    const g = grp(mk(p, { side: THREE.DoubleSide }), lit(new Part().add(FLAME, 0xff9a5a, 0, .05, .17, .075).add(FLAME, 0xffc068, .09, .04, .2, .05).add(FLAME, 0xffc068, -.09, .04, .19, .055))); g.add(softSteam(.72, .7), softSteam(.75, .5)); return g; },
  // 앉는 버섯(윗면 .38)
  stool: () => grp(mk(new Part().add(G.cyl(.72, 1, 11), CREAM, 0, .13, 0, .26, .26, .26).add(G.ball(18), 0xe08e62, 0, .24, 0, .66, .15, .44).add(G.ball(14), 0xeaa57c, 0, .335, 0, .46, .05, .3).add(G.ball(7), 0xf9c79a, -.42, .33, .12, .07, .025, .055).add(G.ball(7), 0xf9c79a, .4, .335, -.1, .08, .025, .06).add(G.ball(7), 0xf9c79a, .3, .32, .24, .05, .02, .04))),
  // 열매 북: 통통한 열매 껍질의 벌어진 면에 가죽 대신 얇은 속껍질이 팽팽하다
  drum: () => { const g = grp(mk(new Part().add(G.ball(8), LEAF_D, -.22, .05, .02, .17, .05, .24, 0, .5, 0).add(G.ball(8), LEAF, .22, .055, .02, .17, .05, .24, 0, -.5, 0).rod(WD, -.3, .06, .16, .3, .06, .16, .035, 6).rod(WD, -.3, .06, -.16, .3, .06, -.16, .035, 6)));
    const bp = new Part().add(G.lathe([[.0001, -.27], [.12, -.255], [.23, -.16], [.27, -.02], [.255, .1], [.205, .155], [.0001, .155]], 18), SHELL).add(G.cyl(1, 1, 18), 0xfff0cc, 0, .16, 0, .195, .014, .195).add(G.torus(.07, 18), 0xe9b45c, 0, .155, 0, .2, .2, .2, Math.PI / 2); for (let i = 0; i < 6; i++) { const a = i * 1.047; bp.rod(0x98604a, Math.cos(a) * .262, .06, Math.sin(a) * .262, Math.cos(a) * .15, -.235, Math.sin(a) * .15, .01, 4); }
    bp.add(G.half(8), LEAF_D, 0, -.25, 0, .12, .07, .12, Math.PI).rod(LEAF_D, 0, -.28, 0, .05, -.38, .03, .018, 5);
    const d = grp(mk(bp)); d.position.set(0, .36, 0); d.rotation.x = Math.PI / 2; g.add(d); g.userData.body = d; return g; },
  // 도토리를 담는 잎 그릇
  acorns: () => { const p = new Part().add(G.lathe([[.0001, .02], [.16, .03], [.24, .12], [.27, .2], [.25, .19], [.17, .07], [.0001, .06]], 12), LEAF).rod(LEAF_D, .25, .17, 0, .38, .26, .02, .014, 5); nut(p, -.07, .08, .04, .2, .3); nut(p, .08, .08, -.02, .19, -.5); nut(p, .0, .1, -.1, .18, 1.0); return grp(mk(p, { side: THREE.DoubleSide })); },
  acorn: () => { const p = new Part(); leaf(p, 0, .012, 0, .24, .16, .3); nut(p, 0, .02, 0, .3, .25); return grp(mk(p)); },
  // 꿀사탕: 잎 그릇에 담긴 호박빛 알
  candy: () => { const p = new Part().add(G.lathe([[.0001, .02], [.16, .03], [.24, .12], [.27, .2], [.25, .19], [.17, .07], [.0001, .06]], 12), LEAF_D), q = new Part(); for (const [x, y, z, r] of [[-.09, .15, .04, .085], [.08, .15, .05, .08], [0, .15, -.09, .085], [0, .245, .01, .08]]) q.add(G.ball(10), 0xf6ae48, x, y, z, r).add(G.ball(5), 0xffe6a8, x - r * .35, y + r * .55, z + r * .6, r * .24); return grp(mk(p, { side: THREE.DoubleSide }), lit(q)); },
  // 잎 쪽지: 찾을 것 셋이 줄로 그려져 있다 / 뜻 모를 그림
  note: () => { const p = new Part(); leaf(p, 0, .03, 0, .27, .17, .3); for (let i = 0; i < 3; i++) p.add(G.ball(6), [0xe08e62, 0xfff0cc, 0xd9a062][i], -.12 + i * .12, .05, -.03 + i * .02, .036, .014, .036); return prop(p); },
  picture: () => { const p = new Part(); leaf(p, 0, .03, 0, .3, .2, .25, 0xd8d08c, 0xb8ae68); const ink = (pts, r = .011) => { for (let i = 0; i < pts.length - 1; i++) p.rod(0x7a5a48, pts[i][0], .05, pts[i][1], pts[i + 1][0], .05, pts[i + 1][1], r, 4); };
    ink([[-.15, .03], [-.13, -.04], [-.06, -.075], [.02, -.06], [.08, -.01], [.13, -.03]]); ink([[-.15, .03], [-.08, .055], [.02, .05], [.08, -.01]]); ink([[.13, -.03], [.18, -.07]]); ink([[.13, -.03], [.19, .0]]); ink([[-.08, -.09], [-.1, -.125]], .008); ink([[-.07, -.09], [-.05, -.125]], .008); p.add(G.ball(5), 0x7a5a48, -.1, .05, -.005, .013, .01, .013); return prop(p); },
  // 꿀떡: 잎에 놓인 커다란 떡에 꿀이 흐른다
  ricecake: () => { const p = new Part(); leaf(p, 0, .012, 0, .3, .24, .2); p.add(G.ball(14), 0xfff0d6, 0, .13, 0, .17, .13, .16); const q = new Part().add(G.half(13), 0xf6b04c, 0, .165, 0, .165, .1, .155); for (const [a, l] of [[.4, .07], [1.3, .1], [2.2, .06], [3.4, .09], [4.6, .08], [5.6, .1]]) q.rod(0xf6b04c, Math.cos(a) * .155, .17, Math.sin(a) * .145, Math.cos(a) * .172, .17 - l, Math.sin(a) * .16, .022, 5); return grp(mk(p), lit(q)); },
  // 달빛 사탕: 희고 둥근 알이 제 빛을 낸다
  moon: () => { const p = new Part(); leaf(p, 0, .012, 0, .3, .2, -.3); return grp(mk(p), lit(new Part().add(G.ball(14), 0xe9f0ff, 0, .2, 0, .165).add(G.ball(6), 0xcfdcf6, -.06, .25, .13, .035, .035, .015).add(G.ball(6), 0xcfdcf6, .06, .17, .148, .025, .025, .012).add(G.ball(6), 0xcfdcf6, .02, .3, .11, .02, .02, .012))); },
  // 빗소리 상자: 나무 상자에 빗방울이 새겨져 있다
  rainbox: () => { const s = new Part(); toad(s, 0, 0, .42, .36, 0xe9b45c); s.add(G.cyl(1, 1, 14), 0xf3cf86, 0, .56, 0, .24, .06, .2); const b = P.rainboxlow(); b.position.y = .56; return grp(mk(s), b); },
  rainboxlow: () => { const p = new Part(); p.add(G.rbox(.5, .32, .36, .09), W, 0, .17, 0).add(G.rbox(.53, .09, .39, .045), 0xeac294, 0, .34, 0).add(G.ball(6), 0xf2c25a, 0, .3, .195, .04, .045, .02); for (const [x, y, s] of [[-.15, .2, 1], [-.03, .13, .8], [.13, .19, 1.1], [.05, .22, .6]]) p.add(G.ball(7), 0x8fb6d4, x, y, .185, .022 * s, .03 * s, .012).add(G.cone(6), 0x8fb6d4, x, y + .035 * s, .185, .015 * s, .035 * s, .01); p.add(G.ball(8), LEAF, -.2, .4, .05, .13, .02, .075, 0, .5, .15); return grp(mk(p)); },
  // 금 간 소리 열매: 껍질이 둘로 갈라지고 틈에서 소리와 빛이 샌다
  cracked: () => { const p = new Part().add(SH(), SHELL, -.05, .3, 0, .33, .34, .33, 0, 0, .3).add(G.half(10), LEAF_D, -.16, .56, 0, .17, .14, .17, 0, 0, .3), q = new Part().add(G.ball(11), 0xffbe5c, -.05, .3, 0, .3, .31, .3); for (const [x, z, s, a] of [[.38, .22, .13, .4], [.5, -.02, .1, 1.7], [-.42, .32, .11, 2.6], [.2, .44, .085, 3.4]]) p.add(SH(), SHELL, x, .04, z, s, s * .4, s * .8, .2, a, .2); return grp(mk(p, { side: THREE.DoubleSide }), lit(q)); },
  // 떠다니는 등불: 잎 날개를 단 열매
  drift: () => { const p = new Part().add(SH(), 0xc08a58, 0, .7, 0, .2, .225, .2).add(G.half(8), LEAF_D, 0, .88, 0, .11, .1, .11).rod(LEAF_D, 0, .96, 0, .04, 1.06, 0, .014, 5); for (const s of [-1, 1]) p.add(G.ball(9), LEAF, s * .27, .84, 0, .17, .02, .075, 0, 0, s * .5); const g = grp(mk(p, { side: THREE.DoubleSide }), lit(new Part().add(G.ball(12), 0xffd27a, 0, .7, 0, .18, .205, .18))), s = softGlow(HONEY, 1.5, .55); s.position.y = .7; g.add(s); g.userData.light = [0, 1.0, 0, 0xffd08a, 5]; return g; },
  // 밤톨만 한 등불 셋: 버섯 상 위에 나란히
  chestnuts: () => { const p = new Part(), q = new Part(); toad(p, 0, 0, .34, .32, 0xe9b45c); for (const [x, z] of [[-.17, .08], [.02, .16], [.18, .02]]) { const y = .3 + .62 * .32 * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / .1024)) + .035; q.add(G.ball(9), 0xffd27a, x, y + .03, z, .07, .075, .07); p.add(G.half(8), CUP, x, y + .075, z, .045, .04, .045).add(G.torus(.2, 7), CUP, x, y + .14, z, .02); } const g = grp(mk(p), lit(q)), s = softGlow(HONEY, 1.1, .5); s.position.set(0, .58, .1); g.add(s); return g; },
  // 옆 나무의 별난 것: 버섯 상과 저 혼자 걸어 다니는 등
  odd: () => { const p = new Part(); toad(p, 0, -.12, .3, .4, 0xa98bb0); nut(p, -.2, .5, -.1, .2, .5); const w = grp(mk(new Part().add(G.half(8), CUP, 0, .27, 0, .08, .07, .08).add(G.torus(.2, 7), CUP, 0, .37, 0, .03).rod(CUP, -.05, .1, 0, -.07, 0, .02, .013, 4).rod(CUP, .05, .1, 0, .07, 0, .02, .013, 4)), lit(new Part().add(G.ball(9), 0xffd27a, 0, .19, 0, .11, .12, .11)));
    w.position.set(.32, 0, .34); w.userData.tick = (t) => { const a = t * .7; w.position.set(.1 + Math.cos(a) * .42, Math.abs(Math.sin(t * 5)) * .05, .32 + Math.sin(a) * .16); w.rotation.z = Math.sin(t * 5) * .16; }; return grp(mk(p), w); },
  // 숨기 좋은 버섯 둘과 풀 한 줌(어린 나와의 만남)
  hideout: () => { const p = new Part(); toad(p, 0, 0, .5, .44, 0xe08e62); toad(p, -.42, .16, .26, .24, 0xe9b45c); for (const [x, z, a] of [[.3, .22, .5], [.42, .1, .9], [-.2, .3, -.4], [-.62, .05, -.8]]) p.add(G.cone(5), a > 0 ? LEAF_D : LEAF, x, .24, z, .05, .52, .03, 0, 0, -a * .4); return grp(mk(p)); },
  // 수프 두 그릇(어린 나와의 만남)
  bowls: () => { const p = new Part(); leaf(p, 0, .012, 0, .42, .26, .1); for (const s of [-1, 1]) p.add(G.lathe([[.0001, 0], [.09, .01], [.14, .06], [.15, .11], [.13, .1], [.0001, .085]], 14), CLAY, s * .19, .02, .02, 1.2, 1.5, 1.2).add(G.disc(12), 0xf7dca8, s * .19, .158, .02, .15, 1, .15).add(G.half(7), 0xe08e62, s * .19 + .03, .158, .05, .055, .05, .055); const g = grp(mk(p, { side: THREE.DoubleSide })); g.add(softSteam(.25, .5)); return g; },
  // 도토리 하나 든 주머니
  pouch: () => { const p = new Part().add(G.ball(11), 0xe8c69a, 0, .16, 0, .19, .17, .16).add(G.cyl(.65, 1, 9), 0xe8c69a, 0, .33, 0, .09, .08, .09).add(G.torus(.3, 10), LEAF_D, 0, .31, 0, .075, .075, .075, Math.PI / 2).add(G.ball(6), LEAF, .1, .3, .06, .06, .012, .035, 0, .4, -.3); nut(p, .27, .02, .1, .2, -.35); return grp(mk(p)); },
};
// [장면, 소품 id] → 숲의 모습. 짧은 물음처럼 장면이 따로 없는 데서는 kind로 고른다
const BY_ID = { market_tent: { tent: 'hollow', soup: 'soup', seat: 'stool' }, market_lost: { smell: 'soup', alley: 'drift' }, market_drum: { drum: 'drum', seat: 'stool', dish: 'acorns' }, market_errands: { list: 'note', alley: 'ricecake' },
  market_strange: { odd: 'rainbox', picture: 'picture' }, market_coin: { moon: 'moon', taffy: 'candy', purse: 'pouch' }, market_broken: { jar: 'cracked' }, market_price: { sweet: 'chestnuts', stall: 'odd' } };
const BY_KIND = { gate: 'hollow', pot: 'soup', bench: 'stool', drum: 'drum', box: 'rainbox', letter: 'note', table: 'odd' };
export const FOREST_PROPS = Object.freeze(Object.keys(P));
/** 모습의 이름으로 하나 짓는다(어린 나와의 만남) */
export const forestThing = (k) => { const g = P[k](); g.userData.forest = k; return g; };
/** 숲의 소품 하나. 숲에 따로 없는 것이면 null(부르는 쪽이 원래 소품을 쓴다) */
export function forestProp(sceneId, p) {
  const k = (BY_ID[sceneId] || {})[p.id] || (BY_ID[sceneId] ? null : BY_KIND[p.kind]); if (!k) return null;
  const g = P[k](); if (k === 'soup') { const s = new THREE.Group(); s.add(...g.children); s.scale.setScalar(sceneId === 'market_lost' ? .66 : .84); g.add(s); } /* 멀리서 냄새로 찾아온 솥: 어른과 등불을 가리지 않게 조금 작다 */ g.userData.kind = p.kind; g.userData.forest = k; g.traverse((o) => { if (o.isMesh && o.castShadow !== false && !o.material.transparent) o.castShadow = true; }); return g;
}
export const forestLook = (sceneId, id) => (BY_ID[sceneId] || {})[id] || null;
