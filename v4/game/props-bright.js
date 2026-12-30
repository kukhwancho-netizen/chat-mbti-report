// 밝은 동화 마을 모습의 소품. 이름, 크기, 놓이는 높이, 손에 쥐는 자리, userData 약속(light·bob·float·swing·flame·steam·body·glow)은 옛 것과 같다.
// 둥근 모서리, 밝은 나무색. 고장마다의 색은 setPropAccent로 받는다(고장을 짓는 쪽이 부른다).
import { THREE, glowTex } from './kit.js';
import { glowBlend } from './wash.js';
import { penGlow } from './pen.js';
import { Part, G, toonMat } from './look.js';

const W = 0xe9b98a, WD = 0xd49e6e, WL = 0xf6d9b0, CREAM = 0xfff6e6, PAPER = 0xfffaf0, BUTTER = 0xffe08a, STONE = 0xd9dcec, STONE_D = 0xc4c8e0, LEAF = 0x8fd6a8, LEAF_D = 0x74c596, INK = 0x6a5a58;
const DEF = { a: 0xf79a8a, b: 0x9fc4f6 }; let A = DEF.a, B2 = DEF.b;
// 고장의 색 둘(주된 색, 곁들이는 색). 비우면 처음 색으로 돌아간다.
export function setPropAccent(a, b) { A = a ?? DEF.a; B2 = b ?? DEF.b; }
// 빛 번짐과 김: 재질은 모듈에서 한 번만 만들어 되쓴다(장면을 지을 때마다 새로 만들지 않는다). 깜빡임은 재질이 아니라 크기로 준다.
const GLOW_M = new Map();
const glowMat = (c0, opacity, normal) => { const color = normal ? c0 : penGlow(c0); const k = color + '|' + opacity + '|' + normal; let m = GLOW_M.get(k); if (!m) { m = new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity, blending: normal ? THREE.NormalBlending : glowBlend(), depthWrite: false, fog: false }); GLOW_M.set(k, m); } return m; };
export function softGlow(color = 0xffc98a, size = 1, opacity = .8) { const s = new THREE.Sprite(glowMat(color, opacity, false)), ph = Math.random() * 9; s.scale.setScalar(size); s.userData.live = true;
  s.userData.tick = (t) => s.scale.setScalar(size * (1 + .07 * Math.sin(t * 3.1 + ph) * Math.sin(t * 1.7 + ph * 2))); return s; }
export function softSteam(y, size) { const s = new THREE.Sprite(glowMat(0xffffff, .2, true)), ph = Math.random(); s.position.set(0, y, 0); s.scale.setScalar(size); s.userData.live = true;
  s.userData.tick = (t) => { const k = (t * .35 + ph) % 1; s.position.y = y + k * .5; s.scale.setScalar(Math.max(.001, size * (.55 + k * .75) * Math.sin(k * Math.PI) ** .6)); }; return s; }
const glow = softGlow;
const mk = (p, o = {}) => p.mesh({ lift: .22, ...o });
const grp = (...os) => { const g = new THREE.Group(); for (const o of os) g.add(o); return g; };
const lit = (p) => { const m = p.mesh({ shadow: false, lift: .95 }); return m; };
const plate = (p, c, w, d, t, x, y, z, r = .1, ry = 0) => p.add(G.rbox(w, d, t, r), c, x, y, z, 1, 1, 1, Math.PI / 2, 0, ry); // 모서리가 둥근 납작한 판
const steam = softSteam;

// 둥근 등: 작은 갓 아래 동그란 불빛(종이 등 모양이 아니다)
function roundLamp(color = 0xffe08a, s = 1) {
  const g = grp(lit(new Part().add(G.ball(12), color, 0, 0, 0, .13 * s, .14 * s, .13 * s)), mk(new Part().add(G.half(10), CREAM, 0, .1 * s, 0, .1 * s, .07 * s, .1 * s).add(G.ball(6), CREAM, 0, .19 * s, 0, .03 * s)));
  const gl = glow(color, 1.5 * s, .5); g.add(gl); g.userData.glow = gl; return g;
}
export function hangingLamp(color = 0xffe08a, s = 1) { const g = roundLamp(color, s); g.userData.sway = true; return g; }

export const BRIGHT_PROPS = {
  // 걸이등: 굽은 기둥 끝에 둥근 등. 셋째 마디가 등(손에 들 때 이 마디를 떼어 쓴다).
  lantern: () => { const p = new Part().add(G.cyl(.8, 1, 8), W, 0, .625, 0, .04, 1.25, .04).rod(W, 0, 1.22, 0, .3, 1.24, 0, .028, 6).add(G.ball(8), A, 0, 1.27, 0, .06); const base = new Part().add(G.half(8), WD, 0, 0, 0, .1, .06, .1); const g = grp(mk(p), mk(base)); const l = roundLamp(BUTTER, 1.15); l.position.set(.3, 1.02, 0); g.add(l); g.userData.light = [0.3, 1.0, 0, 0xffe0a0, 4]; return g; },
  umbrella: () => grp(mk(new Part().rod(W, .16, 0, 0, -.12, .86, 0, .016, 6).add(G.half(12), A, -.14, .78, 0, .42, .2, .42, 0, 0, .33).add(G.ball(6), CREAM, -.2, .98, 0, .035).add(G.torus(.35, 8, Math.PI), W, .2, .02, 0, .045, .045, .045, 0, 0, Math.PI), { side: THREE.DoubleSide })),
  map: () => { const p = new Part(); plate(p, PAPER, .5, .36, .014, 0, .02, 0, .04, .2); p.rod(W, -.26, .035, -.14, -.2, .035, .2, .024, 6).add(G.ball(6), A, .08, .034, .02, .03, .008, .03).rod(B2, -.1, .03, -.06, .04, .03, .0, .008, 4); return grp(mk(p)); },
  book: () => { const p = new Part(); plate(p, B2, .26, .36, .05, 0, .03, 0, .03, .3); plate(p, A, .25, .35, .045, .02, .08, .01, .03, -.15); plate(p, BUTTER, .24, .34, .04, -.01, .125, 0, .03, .1); return grp(mk(p)); },
  flute: () => grp(mk(new Part().rod(WL, -.26, .08, 0, .26, .32, 0, .02, 6).rod(A, .22, .28, 0, .22, .1, 0, .012, 4).add(G.ball(6), A, .22, .09, 0, .03))),
  // 북: 틀에 걸린 통북. 북면이 앞을 본다.
  drum: () => { const g = grp(mk(new Part().add(G.cyl(.8, 1, 8), W, -.27, .25, 0, .035, .5, .035).add(G.cyl(.8, 1, 8), W, .27, .25, 0, .035, .5, .035).add(G.box(), WD, 0, .03, 0, .62, .05, .3).add(G.ball(6), CREAM, -.27, .52, 0, .045).add(G.ball(6), CREAM, .27, .52, 0, .045)));
    const bp = new Part().add(G.lathe([[.0001, -.15], [.19, -.15], [.235, -.07], [.24, 0], [.235, .07], [.19, .15], [.0001, .15]], 16), A).add(G.cyl(1, 1, 16), PAPER, 0, .155, 0, .19, .012, .19).add(G.cyl(1, 1, 16), PAPER, 0, -.155, 0, .19, .012, .19).add(G.torus(.06, 16), BUTTER, 0, .14, 0, .2, .2, .2, Math.PI / 2).add(G.torus(.06, 16), BUTTER, 0, -.14, 0, .2, .2, .2, Math.PI / 2);
    const d = grp(mk(bp)); d.position.set(0, .36, 0); d.rotation.x = Math.PI / 2; d.userData.drumBody = true; g.add(d); g.userData.body = d; return g; },
  basket: () => grp(mk(new Part().add(G.lathe([[.12, 0], [.2, .08], [.22, .22], [.2, .24], [.18, .08], [.0001, .06]], 10), 0xf2d08c).add(G.torus(.1, 10), W, 0, .23, 0, .21, .21, .21, Math.PI / 2).add(G.ball(7), A, .05, .16, .03, .06).add(G.ball(7), BUTTER, -.06, .15, -.02, .055).add(G.ball(7), LEAF, 0, .17, -.07, .05), { side: THREE.DoubleSide })),
  bench: () => { const p = new Part(); plate(p, WL, 1.5, .8, .08, 0, .34, 0, .14); for (const x of [-1, 1]) for (const z of [-1, 1]) p.add(G.cyl(1, .8, 8), W, x * .62, .16, z * .3, .05, .32, .05); p.rod(WD, -.62, .12, -.3, .62, .12, -.3, .022, 5).rod(WD, -.62, .12, .3, .62, .12, .3, .022, 5); return grp(mk(p)); },
  table: () => { const p = new Part().add(G.cyl(1, 1, 14), WL, 0, .3, 0, .36, .045, .36).add(G.torus(.05, 14), A, 0, .3, 0, .36, .36, .36, Math.PI / 2); for (let i = 0; i < 4; i++) p.add(G.cyl(1, .8, 6), W, Math.cos(i * 1.57 + .78) * .25, .14, Math.sin(i * 1.57 + .78) * .25, .03, .28, .03); return grp(mk(p)); },
  // 작은 배: 둥근 배에 흰 테두리와 앉을 널, 노 하나
  boat: () => { const p = new Part().add(BOWL, A, 0, .34, 0, .48, .3, 1.25).add(G.torus(.07, 16), CREAM, 0, .34, 0, .48, 1.25, 1, Math.PI / 2).add(G.box(), WL, 0, .26, -.5, .8, .04, .26).add(G.box(), WL, 0, .26, .4, .84, .04, .26).rod(WL, .5, .42, -.6, .62, .5, 1.0, .022, 5).add(G.ball(6), WL, .64, .51, 1.12, .07, .02, .14); const g = grp(mk(p, { side: THREE.DoubleSide })); g.userData.bob = true; return g; },
  rope: () => grp(mk(new Part().add(G.torus(.3, 12), 0xf2d8a8, 0, .05, 0, .15, .15, .15, Math.PI / 2).add(G.torus(.3, 12), 0xe8c890, 0, .12, 0, .13, .13, .13, Math.PI / 2).add(G.torus(.3, 12), 0xf2d8a8, 0, .185, 0, .1, .1, .1, Math.PI / 2).rod(0xe8c890, .12, .03, .1, .3, .03, .16, .03, 5))),
  signpost: () => { const p = new Part().add(G.cyl(.8, 1, 8), W, 0, .75, 0, .045, 1.5, .045).add(G.ball(8), A, 0, 1.53, 0, .07); p.add(G.rbox(.6, .17, .045, .05), CREAM, .2, 1.3, .0, 1, 1, 1, 0, 0, .06).add(G.rbox(.5, .15, .045, .05), B2, -.16, 1.05, 0, 1, 1, 1, 0, 0, -.05).add(G.cone(3), A, .52, 1.32, 0, .07, .1, .03, 0, 0, -Math.PI / 2 + .06).add(G.cone(3), CREAM, -.44, 1.06, 0, .06, .09, .03, 0, 0, Math.PI / 2 - .05); return grp(mk(p)); },
  well: () => { const p = new Part().add(G.lathe([[.5, 0], [.58, .04], [.58, .44], [.52, .5], [.44, .5], [.44, .3]], 14), STONE).add(G.cyl(1, 1, 14), 0x9fdcf2, 0, .38, 0, .45, .02, .45); for (let i = 0; i < 7; i++) p.add(G.ball(6), i % 2 ? STONE_D : 0xe8eaf4, Math.cos(i * .9) * .57, .12 + (i % 3) * .13, Math.sin(i * .9) * .57, .1, .07, .1);
    for (const x of [-.55, .55]) p.add(G.cyl(.85, 1, 8), W, x, .6, 0, .04, 1.2, .04); p.rod(W, -.6, 1.2, 0, .6, 1.2, 0, .035, 6).add(G.half(10), BUTTER, 0, 1.24, 0, .78, .3, .5).rod(CREAM, .2, 1.2, 0, .2, .7, .45, .01, 4).add(G.cyl(1, .8, 8), WL, .2, .58, .5, .09, .14, .09); return grp(mk(p, { side: THREE.DoubleSide })); },
  stone_pile: () => { const p = new Part(); [[.2, .09, 0], [.16, .24, .2], [.125, .36, .5], [.09, .46, .9], [.06, .535, 1.3]].forEach(([r, y, ro], i) => p.add(G.ball(9), [STONE, 0xe8eaf4, STONE_D, 0xf3dcd6, STONE][i], Math.sin(ro) * .015, y, 0, r * 1.15, r * .62, r, 0, ro)); return grp(mk(p)); },
  kite: () => { const p = new Part().add(G.cyl(1, 1, 4), A, 0, 1.5, 0, .3, .02, .38, Math.PI / 2, 0, .12).add(G.cyl(1, 1, 4), CREAM, 0, 1.5, .012, .15, .02, .19, Math.PI / 2, 0, .12).rod(CREAM, .03, 1.2, 0, .1, .4, 0, .006, 3); for (let i = 0; i < 3; i++) p.add(G.ball(5), [BUTTER, B2, A][i], .04 + i * .02, 1.05 - i * .2, 0, .05, .03, .012); const g = grp(mk(p, { side: THREE.DoubleSide })); g.userData.float = true; return g; },
  letter: () => { const p = new Part(); plate(p, PAPER, .3, .2, .014, 0, .02, 0, .03, .3); p.add(G.cone(3), CREAM, .0, .03, -.02, .15, .1, .004, Math.PI / 2, .3, 0).add(G.ball(6), A, 0, .034, 0, .032, .01, .032); return grp(mk(p)); },
  // 궤짝: 둥근 나무 상자에 고장 색 띠와 노란 걸쇠
  box: () => { const p = new Part().add(G.rbox(.5, .32, .36, .07), WL, 0, .17, 0).add(G.rbox(.53, .09, .39, .04), W, 0, .34, 0).add(G.box(), A, -.15, .18, 0, .05, .33, .375).add(G.box(), A, .15, .18, 0, .05, .33, .375).add(G.ball(6), BUTTER, 0, .27, .19, .045, .05, .02); return grp(mk(p)); },
  tree: () => { const p = new Part().add(G.cyl(.7, 1, 8), 0xc79a72, 0, .6, 0, .1, 1.2, .1); for (const [x, y, z, r, c] of [[0, 1.5, 0, .55, LEAF], [-.3, 1.25, .1, .36, LEAF_D], [.32, 1.3, .05, .38, LEAF], [0, 1.9, 0, .34, 0xb0e6c0]]) p.add(G.ball(10), c, x, y, z, r); return grp(mk(p)); },
  flower: () => { const p = new Part(); [[0, 0, A], [.16, .08, PAPER], [-.14, .1, BUTTER], [.05, -.14, 0xf9b8c8], [-.08, -.1, PAPER]].forEach(([x, z, c], i) => { const h = .2 + (i % 3) * .05; p.rod(LEAF, x, 0, z, x, h, z, .012, 4).add(G.ball(7), c, x, h + .03, z, .06, .045, .06).add(G.ball(5), BUTTER, x, h + .06, z, .022).add(G.ball(5), LEAF_D, x + .04, h * .4, z, .05, .015, .025); }); return grp(mk(p)); },
  fire: () => { const p = new Part(); for (let i = 0; i < 3; i++) p.add(G.cyl(1, 1, 7), W, 0, .07, 0, .05, .55, .05, Math.PI / 2, i * 1.05, 0); for (let i = 0; i < 6; i++) p.add(G.ball(7), i % 2 ? STONE : STONE_D, Math.cos(i * 1.05) * .32, .04, Math.sin(i * 1.05) * .32, .085, .06, .085);
    const g = grp(mk(p)), f = grp(lit(new Part().add(G.cone(8), 0xff9a5a, 0, .3, 0, .15, .42, .15).add(G.ball(8), 0xff9a5a, 0, .14, 0, .15, .1, .15).add(G.cone(7), 0xffe08a, .02, .24, .03, .09, .28, .09).add(G.ball(7), 0xffe08a, .02, .13, .03, .09, .07, .09))); f.userData.flame = true; g.add(f); const gl = glow(0xffb070, 2.4, .5); gl.position.set(0, .35, 0); g.add(gl); g.userData.light = [0, .5, 0, 0xffb070, 5]; return g; },
  pot: () => { const p = new Part().add(G.cyl(.85, 1, 10), 0xf3dcd6, 0, .11, 0, .36, .22, .36).add(G.lathe([[.0001, 0], [.2, 0], [.34, .1], [.36, .26], [.28, .36], [.3, .4], [.0001, .4]], 12), 0x8f96b8, 0, .22, 0).add(G.ball(6), 0x7a82a8, -.36, .5, 0, .05).add(G.ball(6), 0x7a82a8, .36, .5, 0, .05).add(G.ball(8), CREAM, 0, .6, 0, .27, .03, .27); const g = grp(mk(p), lit(new Part().add(G.ball(7), 0xff9a5a, 0, .08, .34, .1, .06, .04))); g.add(steam(.9, .9)); return g; },
  food: () => { const p = new Part(); plate(p, WL, .34, .34, .02, 0, .012, 0, .06); for (const [x, z, c] of [[-.07, -.05, PAPER], [.07, -.04, PAPER], [0, .08, 0xf9d8c0]]) p.add(G.ball(8), c, x, .06, z, .075, .055, .075); p.add(G.ball(5), A, 0, .12, .08, .02); return grp(mk(p)); },
  tea: () => { const p = new Part().add(G.lathe([[.0001, 0], [.06, 0], [.12, .04], [.13, .12], [.08, .17], [.03, .18], [.0001, .18]], 10), A).add(G.ball(6), CREAM, 0, .2, 0, .03).rod(A, .11, .08, 0, .2, .15, 0, .014, 5).add(G.torus(.2, 8, Math.PI), A, -.13, .1, 0, .045, .045, .045, 0, 0, Math.PI / 2); for (const [x, z] of [[-.2, .14], [-.1, -.16]]) p.add(G.cyl(1, .7, 8), CREAM, x, .025, z, .045, .05, .045); const g = grp(mk(p)); g.add(steam(.36, .45)); return g; },
  bag: () => grp(mk(new Part().add(G.ball(10), 0xf2d8a8, 0, .17, 0, .2, .18, .17).add(G.cyl(.6, 1, 8), 0xf2d8a8, 0, .36, 0, .08, .08, .08).add(G.torus(.3, 10), A, 0, .33, 0, .07, .07, .07, Math.PI / 2).add(G.ball(6), 0xe8c890, 0, .42, 0, .07, .04, .07))),
  staff: () => grp(mk(new Part().rod(W, .08, 0, 0, -.085, 1.4, 0, .022, 6).add(G.ball(7), WL, -.085, 1.42, 0, .045).add(G.torus(.3, 8), A, -.07, 1.28, 0, .03, .03, .03, Math.PI / 2))),
  // 종: 둥근 틀에 걸린 노란 종
  bell: () => { const g = grp(mk(new Part().add(G.cyl(.85, 1, 8), W, -.36, .65, 0, .045, 1.3, .045).add(G.cyl(.85, 1, 8), W, .36, .65, 0, .045, 1.3, .045).rod(W, -.46, 1.3, 0, .46, 1.3, 0, .045, 6).add(G.ball(6), A, -.46, 1.3, 0, .06).add(G.ball(6), A, .46, 1.3, 0, .06)));
    const b = grp(mk(new Part().add(G.lathe([[.0001, .4], [.08, .38], [.15, .3], [.19, .1], [.22, 0], [.18, 0], [.0001, .02]], 12), BUTTER, 0, -.4, 0).add(G.ball(6), WD, 0, -.42, 0, .04).add(G.torus(.3, 8), A, 0, -.02, 0, .04, .04, .04, Math.PI / 2), { side: THREE.DoubleSide })); b.position.set(0, 1.25, 0); b.userData.swing = true; g.add(b); return g; },
  mirror: () => grp(mk(new Part().add(G.cyl(1, 1, 14), BUTTER, 0, .42, 0, .2, .025, .2, Math.PI / 2 - .2).add(G.half(8), W, 0, 0, -.05, .1, .05, .08).rod(W, 0, .04, -.05, 0, .26, -.05, .018, 5)), lit(new Part().add(G.cyl(1, 1, 14), 0xdff2fb, 0, .422, .012, .165, .02, .165, Math.PI / 2 - .2))),
  loom: () => { const p = new Part(); for (const x of [-.4, .4]) p.add(G.cyl(.9, 1, 6), W, x, .45, -.3, .035, .9, .035).add(G.cyl(.9, 1, 6), W, x, .25, .4, .035, .5, .035).rod(WD, x, .5, .4, x, .88, -.3, .025, 5); p.rod(WL, -.42, .88, -.3, .42, .88, -.3, .03, 6).rod(WL, -.42, .5, .4, .42, .5, .4, .03, 6); for (let i = 0; i < 9; i++) p.rod([A, CREAM, B2][i % 3], -.32 + i * .08, .87, -.3, -.32 + i * .08, .51, .4, .008, 3); return grp(mk(p)); },
  // 홍살문: 기둥 둘, 가로대 둘, 그 사이에 살을 세운다(끝을 둥글게)
  gate: () => { const p = new Part(); for (const x of [-.95, .95]) p.add(G.cyl(.85, 1, 8), A, x, 1.35, 0, .095, 2.7, .095).add(G.ball(8), CREAM, x, 2.72, 0, .11); p.rod(A, -1.0, 2.3, 0, 1.0, 2.3, 0, .05, 6).rod(A, -1.0, 1.95, 0, 1.0, 1.95, 0, .05, 6); for (let i = -4; i <= 4; i++) { const h = i === 0 ? .95 : .72; p.add(G.cyl(.7, 1, 5), A, i * .19, 1.9 + h / 2, 0, .026, h, .026).add(G.ball(5), BUTTER, i * .19, 1.9 + h, 0, .035); } return grp(mk(p)); },
  cart: () => { const p = new Part(); plate(p, WL, 1.1, .7, .08, 0, .5, 0, .08); for (const z of [-.33, .33]) p.add(G.rbox(1.1, .22, .05, .05), W, 0, .64, z); p.add(G.rbox(.7, .22, .05, .05), W, -.53, .64, 0, 1, 1, 1, 0, Math.PI / 2); for (const z of [-.4, .4]) p.add(G.cyl(1, 1, 12), A, .1, .28, z, .28, .06, .28, Math.PI / 2).add(G.cyl(1, 1, 8), CREAM, .1, .28, z * 1.06, .08, .06, .08, Math.PI / 2); p.rod(W, .5, .5, -.25, 1.05, .62, -.25, .025, 5).rod(W, .5, .5, .25, 1.05, .62, .25, .025, 5); return grp(mk(p)); },
  fish: () => { const p = new Part(); for (const x of [-.4, .4]) p.add(G.cyl(.85, 1, 6), W, x, .55, 0, .035, 1.1, .035); p.rod(W, -.46, 1.08, 0, .46, 1.08, 0, .028, 5); for (let i = 0; i < 4; i++) { const x = -.27 + i * .18; p.rod(CREAM, x, 1.08, 0, x, .95, 0, .006, 3).add(G.ball(7), [B2, 0xbfd4f6, B2, 0xd8e4fb][i], x, .82, 0, .045, .13, .025).add(G.cone(3), B2, x, .66, 0, .045, .06, .015, Math.PI); } return grp(mk(p)); },
};
const BOWL = (() => { const g = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); return g.index ? g.toNonIndexed() : g; })();
