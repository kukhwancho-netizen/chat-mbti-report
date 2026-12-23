// 소품 34가지와 보따리 물건. 모르는 낱말은 비슷한 것으로 그린다.
import { THREE, mat, box, cyl, cone, ball, lathe, at, sc, grp, jitter, glow, plane } from './kit.js';
import { BRIGHT_PROPS, hangingLamp } from './props-bright.js'; // 밝은 동화 마을 모습(같은 이름을 덮어쓴다)

const WOOD = 0x7a5638, WOOD_D = 0x54392a, WOOD_L = 0xa98058, PAPER = 0xf2e6c8, STONE = 0x8d8a84, STONE_D = 0x6c6a68, STRAW = 0xcdaa6a, INDIGO = 0x2f4468, RED = 0xb5493a, IRON = 0x3a3d44, CLAY = 0x7a4a34, GREEN = 0x4f7a54;
const lit = (c, ei = 1) => mat(c, { emissive: c, ei });

function lantern(color = 0xffc070, s = 1) {
  const g = grp(at(cyl(.11 * s, .09 * s, .26 * s, lit(color, .95), 6), 0, 0, 0), at(cyl(.12 * s, .12 * s, .025 * s, WOOD_D, 6), 0, .14 * s, 0), at(cyl(.1 * s, .1 * s, .025 * s, WOOD_D, 6), 0, -.14 * s, 0));
  const gl = glow(color, 1.5 * s, .55); g.add(gl); g.userData.glow = gl; return g;
}
export function hangingLantern(color = 0xffc070, s = 1) { return hangingLamp(color, s); }

const B = {
  lantern: () => { const g = grp(at(cyl(.025, .03, 1.25, WOOD_D, 5), 0, .625, 0), at(box(.34, .03, .03, WOOD_D), .15, 1.22, 0)); const l = at(lantern(0xffc070, 1.15), .3, 1.02, 0); g.add(l); g.userData.light = [0.3, 1.0, 0, 0xffb060, 5]; return g; },
  umbrella: () => grp(at(cyl(.012, .012, .9, WOOD_D, 5), 0, .45, 0, 0, 0, .35), at(cone(.42, .16, 0xe9dcb8, 10), -.14, .86, 0, 0, 0, .35), at(cone(.43, .02, RED, 10), -.115, .79, 0, 0, 0, .35)),
  map: () => grp(at(box(.5, .012, .36, PAPER), 0, .02, 0, 0, .2, 0), at(cyl(.022, .022, .4, WOOD_D, 6), -.25, .03, 0, Math.PI / 2, 0, -.2), at(box(.12, .014, .1, 0x9fb08a), .02, .022, .03, 0, .2, 0)),
  book: () => grp(at(box(.26, .05, .36, 0x4d5f7a), 0, .03, 0, 0, .3, 0), at(box(.25, .045, .35, 0x8c3f34), .02, .08, .01, 0, -.15, 0), at(box(.24, .04, .34, PAPER), .01, .125, 0, 0, .1, 0)),
  flute: () => grp(at(cyl(.018, .018, .62, 0xbfa066, 6), 0, .2, 0, 0, 0, 1.15), at(box(.02, .16, .01, RED), .22, .2, 0)),
  // 북: 틀에 걸린 통북. 북면이 앞을 본다.
  drum: () => { const g = grp(at(box(.05, .5, .05, WOOD_D), -.27, .25, 0), at(box(.05, .5, .05, WOOD_D), .27, .25, 0), at(box(.62, .05, .3, WOOD_D), 0, .03, 0)); const d = at(grp(lathe([[0, -.15], [.19, -.15], [.235, -.07], [.24, 0], [.235, .07], [.19, .15], [0, .15]], RED, 16), at(cyl(.19, .19, .012, PAPER, 16), 0, .155, 0), at(cyl(.19, .19, .012, PAPER, 16), 0, -.155, 0), at(cyl(.2, .2, .03, WOOD_D, 16, { open: true }), 0, .14, 0), at(cyl(.2, .2, .03, WOOD_D, 16, { open: true }), 0, -.14, 0)), 0, .36, 0, Math.PI / 2, 0, 0); d.userData.drumBody = true; g.add(d); g.userData.body = d; return g; },
  basket: () => grp(at(lathe([[.12, 0], [.2, .08], [.22, .22], [.2, .24], [.18, .08], [0, .06]], STRAW, 9), 0, 0, 0), at(ball(.06, 0xd9623a, 1), .05, .2, 0), at(ball(.06, 0xe0803a, 1), -.05, .21, .04), at(ball(.055, 0xd9623a, 1), 0, .22, -.06)),
  bench: () => grp(at(box(1.5, .07, .8, WOOD_L), 0, .34, 0), ...[-1, 1].flatMap(x => [-1, 1].map(z => at(box(.07, .34, .07, WOOD), x * .66, .17, z * .32))), at(box(1.42, .04, .05, WOOD), 0, .2, .32), at(box(1.42, .04, .05, WOOD), 0, .2, -.32)),
  table: () => grp(at(cyl(.36, .36, .04, 0x5a3626, 10), 0, .3, 0), ...[0, 1, 2, 3].map(i => at(box(.04, .3, .04, 0x4a2c20), Math.cos(i * 1.57 + .78) * .26, .15, Math.sin(i * 1.57 + .78) * .26)), at(lathe([[.03, 0], [.05, .05], [.035, .1], [.015, .14]], 0xe9e4d8, 7), .1, .32, .05), at(cyl(.035, .025, .035, 0xe9e4d8, 7), -.1, .34, -.04)),
  boat: () => { const g = grp(at(sc(jitter(box(.9, .28, 2.4, WOOD), .02, 2), 1), 0, .1, 0), at(box(.74, .2, 2.1, WOOD_D), 0, .2, 0), at(box(.8, .04, .3, WOOD_L), 0, .26, -.5), at(cyl(.02, .02, 1.9, WOOD_L, 5), .5, .5, .2, .9, 0, .2)); g.userData.bob = true; return g; },
  rope: () => grp(at(lathe([[.1, 0], [.19, .03], [.19, .1], [.1, .13]], 0xb89a66, 9), 0, 0, 0), at(lathe([[.09, .1], [.16, .12], [.16, .18], [.09, .2]], 0xc7a873, 9), .01, 0, 0)),
  signpost: () => grp(at(cyl(.035, .045, 1.5, WOOD_D, 5), 0, .75, 0), at(box(.6, .16, .035, WOOD_L), .2, 1.3, 0, 0, 0, .06), at(box(.5, .14, .035, WOOD), -.18, 1.05, 0, 0, 0, -.05), at(cone(.06, .08, WOOD_D, 5), 0, 1.54, 0)),
  well: () => grp(at(cyl(.52, .56, .5, STONE, 9, { open: true }), 0, .25, 0), at(cyl(.5, .5, .02, 0x1c2f4a, 9), 0, .4, 0), at(box(.06, 1.2, .06, WOOD), -.55, .6, 0), at(box(.06, 1.2, .06, WOOD), .55, .6, 0), at(box(1.3, .06, .06, WOOD), 0, 1.2, 0), at(cone(.8, .3, STRAW, 4), 0, 1.4, 0, 0, .78, 0), at(cyl(.09, .07, .14, WOOD_L, 7), .2, .58, .5)),
  stone_pile: () => grp(...[[.2, .09, 0], [.16, .24, .2], [.125, .36, .5], [.09, .46, .9], [.06, .535, 1.3]].map(([r, y, ro], i) => at(jitter(sc(ball(r, i % 2 ? STONE : STONE_D, 1), 1, .55, 1), .02, i + 1), (i % 2 - .5) * .02, y, 0, 0, ro, 0))),
  kite: () => { const g = grp(at(box(.42, .56, .012, PAPER), 0, 1.5, 0, 0, 0, .12), at(cyl(.1, .1, .014, RED, 10), 0, 1.5, .004, Math.PI / 2, 0, 0), at(box(.012, .9, .012, 0xe9e4d8), .03, .85, 0, 0, 0, .1), at(box(.03, .3, .008, INDIGO), -.1, 1.12, 0, 0, 0, .3)); g.userData.float = true; return g; },
  letter: () => grp(at(box(.3, .012, .2, PAPER), 0, .02, 0, 0, .3, 0), at(box(.3, .012, .1, 0xe7d8b4), 0, .03, .02, .18, .3, 0), at(cyl(.03, .03, .012, RED, 8), .02, .04, .03)),
  box: () => grp(at(box(.5, .34, .36, WOOD), 0, .17, 0), at(box(.52, .05, .38, WOOD_D), 0, .355, 0), at(box(.08, .1, .02, 0xc9a850), 0, .27, .19), at(box(.03, .34, .37, IRON), -.2, .17, 0), at(box(.03, .34, .37, IRON), .2, .17, 0)),
  tree: () => grp(at(jitter(cyl(.07, .12, 1.2, WOOD_D, 6), .02, 1), 0, .6, 0), at(jitter(ball(.55, GREEN, 1), .08, 2), 0, 1.5, 0), at(jitter(ball(.4, 0x5d8a5c, 1), .06, 3), .3, 1.25, .15)),
  flower: () => grp(...[[0, 0, 0xe7a6b0], [.16, .08, 0xf1e6d0], [-.14, .1, 0xe7a6b0], [.05, -.14, 0xd98a9a], [-.08, -.1, 0xf1e6d0]].flatMap(([x, z, c], i) => [at(cyl(.008, .008, .3 + i * .03, GREEN, 4), x, .15 + i * .015, z), at(ball(.05, c, 0), x, .32 + i * .03, z)])),
  fire: () => { const g = grp(...[0, 1, 2].map(i => at(cyl(.045, .05, .55, WOOD_D, 5), 0, .07, 0, Math.PI / 2, i * 1.05, 0)), ...[0, 1, 2, 3, 4, 5].map(i => at(jitter(ball(.07, STONE_D, 0), .01, i), Math.cos(i * 1.05) * .32, .04, Math.sin(i * 1.05) * .32))); const f = grp(at(cone(.14, .42, lit(0xff8a3a), 5), 0, .3, 0), at(cone(.09, .3, lit(0xffd070), 5), .03, .26, .02)); f.userData.flame = true; g.add(f); g.add(at(glow(0xff9a4a, 2.6, .6), 0, .35, 0)); g.userData.light = [0, .5, 0, 0xff8a40, 7]; return g; },
  pot: () => { const g = grp(at(lathe([[.2, 0], [.34, .1], [.36, .26], [.28, .36], [.3, .4], [0, .4]], IRON, 9), 0, .22, 0), at(cyl(.3, .36, .22, 0x8a8078, 8), 0, .11, 0), at(box(.2, .12, .06, lit(0xff7a30, .9)), 0, .08, .35)); const st = at(glow(0xffffff, .9, .22), 0, .9, 0); st.material.blending = THREE.NormalBlending; st.userData.steam = true; g.add(st); return g; },
  food: () => grp(at(box(.34, .02, .34, WOOD_L), 0, .01, 0), ...[[-.07, -.05], [.07, -.04], [0, .08]].map(([x, z]) => at(sc(ball(.075, 0xf4f1ea, 1), 1, .8, 1), x, .07, z)), at(box(.06, .012, .06, 0x2c3a2e), 0, .13, .08)),
  tea: () => { const g = grp(at(lathe([[.06, 0], [.12, .04], [.13, .12], [.08, .17], [.03, .18]], 0x6f8f86, 8), 0, .0, 0), at(cyl(.012, .012, .12, 0x6f8f86, 5), .15, .1, 0, 0, 0, -.9), at(cyl(.045, .03, .05, 0xe9e4d8, 7), -.2, .025, .08), at(cyl(.045, .03, .05, 0xe9e4d8, 7), -.12, .025, -.14)); const st = at(glow(0xffffff, .45, .2), 0, .36, 0); st.material.blending = THREE.NormalBlending; st.userData.steam = true; g.add(st); return g; },
  bag: () => grp(at(jitter(sc(ball(.2, 0x8a7350, 1), 1, .9, .85), .015, 3), 0, .17, 0), at(cyl(.05, .09, .08, 0x8a7350, 6), 0, .36, 0), at(cyl(.06, .06, .02, RED, 6), 0, .33, 0)),
  staff: () => grp(at(cyl(.018, .024, 1.4, 0x6b4a32, 5), 0, .7, 0, 0, 0, .12), at(ball(.035, 0x6b4a32, 0), -.085, 1.4, 0)),
  bell: () => { const g = grp(at(box(.06, 1.3, .06, WOOD_D), -.36, .65, 0), at(box(.06, 1.3, .06, WOOD_D), .36, .65, 0), at(box(.9, .07, .08, WOOD_D), 0, 1.3, 0)); const b = at(grp(at(lathe([[.2, 0], [.19, .1], [.15, .3], [.08, .38], [0, .4]], 0x7f8a5c, 9), 0, -.4, 0)), 0, 1.25, 0); b.userData.swing = true; g.add(b); return g; },
  mirror: () => grp(at(cyl(.2, .2, .02, 0xc9a850, 12), 0, .42, 0, Math.PI / 2 - .2, 0, 0), at(cyl(.17, .17, .022, mat(0xdfeaf0, { emissive: 0x8fb0c8, ei: .5 }), 12), 0, .42, .006, Math.PI / 2 - .2, 0, 0), at(box(.16, .2, .1, WOOD_D), 0, .1, -.05)),
  loom: () => grp(at(box(.06, .9, .06, WOOD), -.4, .45, -.3), at(box(.06, .9, .06, WOOD), .4, .45, -.3), at(box(.06, .5, .06, WOOD), -.4, .25, .4), at(box(.06, .5, .06, WOOD), .4, .25, .4), at(box(.86, .05, .05, WOOD), 0, .88, -.3), at(box(.8, .012, .8, 0xf1ead9), 0, .62, .04, -.42, 0, 0), at(box(.8, .014, .2, RED), 0, .52, .3, -.42, 0, 0)),
  // 홍살문: 붉은 기둥 둘, 가로대 둘, 그 사이에 살을 세운다
  gate: () => { const g = grp(at(cyl(.08, .1, 2.7, RED, 7), -.95, 1.35, 0), at(cyl(.08, .1, 2.7, RED, 7), .95, 1.35, 0), at(box(1.9, .07, .1, RED), 0, 2.3, 0), at(box(1.9, .07, .1, RED), 0, 1.95, 0)); for (let i = -4; i <= 4; i++) g.add(at(cyl(.022, .028, i === 0 ? .95 : .72, RED, 4), i * .19, i === 0 ? 2.32 : 2.24, 0)); return g; },
  cart: () => grp(at(box(1.1, .08, .7, WOOD_L), 0, .5, 0), at(box(1.1, .22, .05, WOOD), 0, .64, .33), at(box(1.1, .22, .05, WOOD), 0, .64, -.33), at(cyl(.34, .34, .06, WOOD_D, 10), -.1, .34, .4, Math.PI / 2, 0, 0), at(cyl(.34, .34, .06, WOOD_D, 10), -.1, .34, -.4, Math.PI / 2, 0, 0), at(box(.9, .05, .05, WOOD), .9, .46, .25, 0, 0, -.12), at(box(.9, .05, .05, WOOD), .9, .46, -.25, 0, 0, -.12), at(jitter(sc(ball(.22, 0x8a7350, 1), 1.2, .8, 1), .02, 5), -.1, .72, 0)),
  fish: () => grp(at(box(.05, 1.1, .05, WOOD), -.4, .55, 0), at(box(.05, 1.1, .05, WOOD), .4, .55, 0), at(box(.9, .04, .04, WOOD), 0, 1.08, 0), ...[-.22, 0, .22].map((x, i) => at(sc(ball(.08, i % 2 ? 0x9fb0b8 : 0xb8c2c2, 1), .5, 1.9, .9), x, .86, 0))),
};
Object.assign(B, BRIGHT_PROPS);
B.bench.sit = true;
const ALIAS = { lamp: 'lantern', torch: 'lantern', candle: 'lantern', chair: 'bench', seat: 'bench', stall: 'table', scroll: 'letter', sign: 'signpost', cairn: 'stone_pile', rock: 'stone_pile', stone: 'stone_pile', campfire: 'fire', kettle: 'tea', cup: 'tea', rice: 'food', bundle: 'bag', pouch: 'bag', cane: 'staff', door: 'gate', wagon: 'cart', ship: 'boat', bush: 'flower', instrument: 'drum' };
export function makeProp(kind) {
  const f = B[kind] || B[ALIAS[kind]] || B.bag; const g = f(); g.userData.kind = kind;
  g.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = true; }); return g;
}
export const PROP_KINDS = Object.keys(B);

// ---------- 보따리에 들어가는 물건(손바닥만 한 크기) ----------
const SHAPES = {
  branch: c => grp(at(cyl(.012, .018, .3, 0x6b4a32, 5), 0, 0, 0, 0, 0, .5), at(cone(.07, .13, c, 5), -.09, .1, 0, 0, 0, .5), at(cone(.06, .11, c, 5), .02, .06, .04, .5, 0, -.6), at(cone(.05, .1, c, 5), .08, -.06, -.02, 0, 0, -1.2)),
  rope: c => grp(lathe([[.05, -.03], [.11, -.02], [.11, .03], [.05, .04]], c, 8), at(lathe([[.04, .03], [.09, .04], [.09, .08], [.04, .09]], c, 8), .01, 0, 0)),
  torch: c => grp(at(cyl(.02, .015, .26, 0x6b4a32, 5), 0, -.06, 0), at(cone(.06, .15, lit(c), 5), 0, .13, 0), at(glow(c, .6, .7), 0, .13, 0)),
  candle: c => grp(at(cyl(.03, .03, .16, 0xf1ead9, 6), 0, -.04, 0), at(cone(.025, .07, lit(c), 4), 0, .08, 0), at(glow(c, .45, .7), 0, .08, 0)),
  stone: c => jitter(sc(ball(.1, c, 1), 1.1, .75, .95), .014, 7),
  bowl: c => lathe([[.03, -.05], [.09, -.03], [.12, .05], [.105, .05], [.08, -.01], [0, -.02]], mat(c, { side: THREE.DoubleSide }), 9),
  knife: c => grp(at(box(.03, .2, .008, c), 0, .06, 0), at(box(.036, .1, .024, 0x54392a), 0, -.09, 0), at(box(.06, .012, .03, 0xc9a850), 0, -.04, 0)),
  pin: c => grp(at(cyl(.008, .004, .3, c, 5), 0, 0, 0, 0, 0, .9), at(ball(.03, c, 1), -.115, .092, 0), at(ball(.014, 0xb5493a, 0), -.14, .112, 0)),
  gourd: c => grp(at(ball(.085, 0xcdb27a, 1), 0, -.03, 0), at(ball(.05, 0xcdb27a, 1), 0, .08, 0), at(cyl(.012, .012, .04, 0x6b4a32, 4), 0, .14, 0), at(cyl(.088, .088, .012, c, 8), 0, -.03, 0)),
  bottle: c => grp(at(lathe([[.03, -.09], [.07, -.07], [.075, .01], [.025, .07], [.025, .11], [0, .11]], mat(c, { emissive: c, ei: .25 }), 8), 0, 0, 0), at(cyl(.02, .02, .03, 0x6b4a32, 5), 0, .125, 0)),
  bell: c => grp(at(lathe([[.085, -.07], [.08, -.02], [.055, .05], [.02, .08], [0, .08]], c, 8), 0, 0, 0), at(ball(.02, 0x3a3d44, 0), 0, -.08, 0), at(cyl(.02, .02, .012, 0xb5493a, 6), 0, .095, 0)),
  sprout: c => grp(at(sc(ball(.07, 0x7a5a40, 1), 1, .6, 1), 0, -.07, 0), at(cyl(.008, .008, .12, c, 4), 0, 0, 0), at(sc(ball(.04, c, 0), 1.4, .4, .8), .04, .07, 0, 0, 0, .5), at(sc(ball(.04, c, 0), 1.4, .4, .8), -.04, .06, 0, 0, 0, -.5)),
  flower: c => grp(at(cyl(.007, .007, .18, 0x4f7a54, 4), 0, -.06, 0), ...[0, 1, 2, 3, 4].map(i => at(sc(ball(.035, c, 0), 1, .5, 1), Math.cos(i * 1.257) * .045, .05, Math.sin(i * 1.257) * .045)), at(ball(.022, 0xf0c050, 0), 0, .06, 0)),
  fan: c => grp(...[-2, -1, 0, 1, 2].map(i => at(box(.03, .2, .006, i % 2 ? c : 0xf1ead9), Math.sin(i * .32) * .1, Math.cos(i * .32) * .1 - .05, 0, 0, 0, -i * .32)), at(ball(.016, 0x54392a, 0), 0, -.09, 0)),
  pot: c => grp(lathe([[.05, -.08], [.09, -.03], [.085, .04], [.05, .07], [.06, .09], [0, .09]], 0x7a4a34, 8), at(cyl(.045, .045, .012, lit(c), 7), 0, .092, 0), at(glow(c, .4, .6), 0, .1, 0)),
  mirror: c => grp(at(cyl(.1, .1, .014, 0xc9a850, 12), 0, 0, 0, Math.PI / 2, 0, 0), at(cyl(.082, .082, .016, mat(0xf4f1e0, { emissive: c, ei: .55 }), 12), 0, 0, .003, Math.PI / 2, 0, 0)),
  pouch: c => grp(jitter(sc(ball(.085, c, 1), 1, .9, .8), .008, 3), at(cyl(.02, .05, .05, c, 6), 0, .09, 0), at(cyl(.03, .03, .012, 0xb5493a, 6), 0, .075, 0)),
  key: c => grp(at(cyl(.045, .045, .012, c, 8), 0, .08, 0, Math.PI / 2, 0, 0), at(box(.016, .18, .012, c), 0, -.03, 0), at(box(.05, .016, .012, c), .025, -.1, 0), at(box(.04, .016, .012, c), .02, -.065, 0)),
  shell: c => grp(sc(cone(.1, .05, c, 7), 1, 1, .8), at(sc(cone(.1, .03, 0xe9e4d8, 7), 1, 1, .8), 0, -.03, 0, Math.PI, 0, 0)),
  bead: c => ball(.06, mat(c, { emissive: c, ei: .3 }), 1),
  staff: c => grp(at(cyl(.014, .018, .36, c, 5), 0, 0, 0, 0, 0, .5), at(ball(.03, c, 0), -.09, .16, 0)),
  hatchet: c => grp(at(cyl(.014, .016, .28, 0x6b4a32, 5), 0, 0, 0, 0, 0, .3), at(box(.1, .09, .016, c), -.075, .1, 0, 0, 0, .3), at(box(.03, .1, .02, 0x4a4e55), -.03, .115, 0, 0, 0, .3)),
  brush: c => grp(at(cyl(.012, .012, .26, 0x8a6a40, 5), 0, .03, 0, 0, 0, .4), at(cone(.02, .08, c, 5), .066, -.126, 0, 0, 0, Math.PI + .4), at(box(.02, .05, .004, 0xb5493a), -.06, .17, 0, 0, 0, .4)),
  shoes: c => grp(at(sc(ball(.06, c, 1), .7, .45, 1.5), -.045, 0, 0, 0, .15, 0), at(sc(ball(.06, c, 1), .7, .45, 1.5), .045, .01, .01, 0, -.2, 0), at(box(.012, .012, .12, 0x8a6a40), -.045, .03, .02), at(box(.012, .012, .12, 0x8a6a40), .045, .04, .03)),
  firewood: c => grp(...[[-.03, -.02, 0], [.03, -.02, .1], [0, .03, -.08]].map(([x, y, r]) => at(cyl(.03, .03, .26, 0x8a6a48, 5), x, y, 0, Math.PI / 2, 0, r)), at(cyl(.07, .07, .03, c, 7, { open: true }), 0, 0, 0, Math.PI / 2, 0, 0)),
  basket: c => grp(lathe([[.05, -.06], [.1, -.03], [.11, .05], [.1, .05], [.085, -.02], [0, -.04]], mat(c, { side: THREE.DoubleSide }), 8), at(cyl(.1, .1, .012, 0x6b4a32, 8, { open: true }), 0, .05, 0)),
  umbrella: c => grp(at(cyl(.008, .008, .32, 0x6b4a32, 4), 0, 0, 0, 0, 0, .5), at(cone(.05, .24, c, 7), -.02, .035, 0, 0, 0, .5 + Math.PI), at(ball(.016, 0xb5493a, 0), -.15, .13, 0)),
  blanket: c => grp(sc(cyl(.07, .07, .22, c, 9), 1, 1, .8), at(cyl(.073, .073, .02, 0xb5493a, 9), 0, .06, 0), at(cyl(.073, .073, .02, 0xb5493a, 9), 0, -.06, 0)),
  boat: c => grp(sc(ball(.09, 0x8a6a48, 1), 1.9, .5, .8), at(box(.24, .012, .1, c), 0, .035, 0), at(cyl(.006, .006, .16, 0x6b4a32, 4), 0, .1, 0), at(box(.004, .1, .08, 0xf1ead9), 0, .12, .04)),
};
const SHAPE_ALIAS = { lamp: 'candle', jar: 'pot', brazier: 'pot', flint: 'stone', cup: 'bowl', axe: 'hatchet', cane: 'staff', shoe: 'shoes', wood: 'firewood', quilt: 'blanket', ship: 'boat', pen: 'brush', twig: 'branch', pine: 'branch', tree: 'branch', vine: 'rope', thread: 'rope', string: 'rope', lantern: 'candle', lamp: 'candle', fire: 'torch', flame: 'torch', ember: 'pot', jar: 'pot', rock: 'stone', pebble: 'stone', mountain: 'stone', clay: 'bowl', dish: 'bowl', cup: 'bowl', sword: 'knife', blade: 'knife', axe: 'knife', needle: 'pin', hairpin: 'pin', jewel: 'bead', gem: 'bead', pearl: 'bead', coin: 'bead', water: 'gourd', river: 'gourd', dew: 'bottle', drop: 'bottle', rain: 'bottle', seed: 'pouch', bag: 'pouch', grain: 'pouch', leaf: 'sprout', bud: 'sprout', blossom: 'flower', feather: 'fan', cloud: 'fan', sun: 'mirror', moon: 'mirror', lock: 'key', conch: 'shell' };
const BY_EL = { wood: 'branch', fire: 'candle', earth: 'stone', metal: 'bell', water: 'gourd' };
export function makeItem(entry) {
  const it = (entry && entry.item) || {}; let s = String(it.shape || '').toLowerCase(), f = SHAPES[s] || SHAPES[SHAPE_ALIAS[s]];
  if (!f) for (const w of s.split(/[^a-z]+/)) { f = SHAPES[w] || SHAPES[SHAPE_ALIAS[w]]; if (f) break; }
  if (!f) f = SHAPES[BY_EL[entry && entry.element] || 'bead'];
  const c = new THREE.Color(it.color || '#c9a86a').getHex(), g = new THREE.Group(); g.add(f(c));
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}
// 봉한 봉투
export function makeEnvelope() {
  return grp(box(.3, .012, .19, PAPER), at(box(.3, .008, .1, 0xe5d5ae), 0, .008, -.03, 0, 0, 0), at(cyl(.032, .032, .012, RED, 8), 0, .014, .0), at(box(.3, .006, .012, 0xb5493a), 0, .009, .06));
}
// 기억의 돌: 종류마다 모양과 빛깔이 다르지만 크기와 밝기는 같다.
export const STONE_KINDS = { move: 0x8fa3b0, illness: 0xa89a8a, bond: 0xc9a0a0, parting: 0x8a90a6, win: 0xc8b47a, turn: 0x8fae98 };
export function makeMemoryStone(kind) {
  const c = STONE_KINDS[kind] || 0x9a9a96, i = Object.keys(STONE_KINDS).indexOf(kind);
  return jitter(sc(ball(.13, c, 1), 1 + (i % 3) * .12, .62 + (i % 2) * .14, 1 - (i % 3) * .08), .018, i + 2);
}
