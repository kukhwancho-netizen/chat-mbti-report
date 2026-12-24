// 둘째 세계 「아직 없는 다리」의 소품. 떠내려온 나무, 굵은 밧줄, 젖은 돌로만 지었다. 표에 없는 것은 원래 소품이 나온다. kind와 userData 약속(light·body·swing)은 props-bright.js와 같다.
import { THREE } from './kit.js';
import { Part, G, toonMat, INK } from './look.js';
import { softGlow } from './props-bright.js';
import { PAPER } from './pen.js';
import { thread } from './places-forest.js'; // 부를 때만 쓴다

const WOOD = 0xb58d62, WOOD_L = 0xcaa77c, WOOD_D = 0x8f6c50, ROPE = 0xd2a868, STONE = 0xe4d6b6, STONE_D = 0xb6a4d2, BRASS = 0xe2ac48, WET = 0x7fa8c4, GLOW = 0xffcc66;
const grp = (...os) => { const g = new THREE.Group(); for (const o of os) g.add(o); return g; }, mk = (p, o = {}) => p.mesh({ lift: .22, ...o }), lit = (p) => { const m = p.mesh({ shadow: false, lift: .95 }); m.material = toonMat({ lift: .95 }); return m; };
const wrapR = (p, x, y, z, r, n = 3, gap = .06) => { for (let k = 0; k < n; k++) p.add(G.torus(.34, 11), ROPE, x, y - k * gap, z, r, r, r, Math.PI / 2 + .1); };
/** 낡은 널빤지: 한쪽 끝이 뾰족하고, 읽히지 않는 긁힌 자국 두 줄 */
const arrow = (p, x, y, z, l, h, dir, tilt, c) => { const s = new THREE.Shape(); s.moveTo(-l * .5, -h * .5); s.lineTo(l * .32, -h * .46); s.lineTo(l * .55, .02); s.lineTo(l * .3, h * .5); s.lineTo(-l * .46, h * .44); s.lineTo(-l * .52, .05); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }); p.add(g, c, x, y, z, 1, 1, 1, 0, dir < 0 ? Math.PI : 0, tilt); const Z = z + (dir < 0 ? .012 : .062); for (const [a, b, e] of [[-.3, .1, .22], [-.34, -.12, .05]]) { const u = dir * a * l, v = dir * e * l; thread(p, [[x + u, y + b * h + Math.sin(tilt) * u, Z], [x + (u + v) / 2, y + b * h + .012, Z], [x + v, y + b * h + Math.sin(tilt) * v, Z]], .008); } };
// 말아 둔 굵은 밧줄
const coil = (p, x, y, z, r, n = 4) => { for (let i = 0; i < n; i++) { const q = r * (1 - i * .035) , yy = y + .055 + i * .095; p.add(G.torus(.17, 22), ROPE, x + Math.sin(i * 2.2) * .025, yy, z + Math.cos(i * 1.7) * .02, q, q, q, Math.PI / 2); for (let k = 0; k < 9; k++) { const a = k * .7 + i * .3; if (Math.sin(a) < -.1) continue; const R = q * 1.15; thread(p, [[x + Math.cos(a) * R, yy + .05, z + Math.sin(a) * R], [x + Math.cos(a + .12) * R * 1.02, yy - .045, z + Math.sin(a + .12) * R * 1.02]], .0065, 0x6b5444); } } };
const pebble = (p, x, y, z, a, b, c = STONE, rz = 0) => p.add(G.ball(12), c, x, y, z, a, b, a * .82, 0, x * 3, rz);
const print = (p, x, y, z, ry, k = 1) => p.add(G.ball(12), WET, x, y, z, .1 * k, .014, .15 * k, 0, ry, 0).add(G.ball(9), WET, x + Math.sin(ry) * .2 * k, y, z + Math.cos(ry) * .2 * k, .065 * k, .014, .055 * k, 0, ry, 0);
const lantern = (p, q, x, y, z, s = 1) => { q.add(G.ball(12), GLOW, x, y, z, .15 * s, .18 * s, .15 * s); p.add(G.half(10), WOOD_D, x, y + .13 * s, z, .15 * s, .1 * s, .15 * s).add(G.cyl(1, 1, 10), WOOD_D, x, y - .17 * s, z, .11 * s, .035 * s, .11 * s).add(G.torus(.16, 10), WOOD_D, x, y + .26 * s, z, .05 * s); for (const a of [-.5, .5, 1.57]) thread(p, [[x + Math.sin(a) * .145 * s, y + .11 * s, z + Math.cos(a) * .145 * s], [x + Math.sin(a) * .168 * s, y, z + Math.cos(a) * .168 * s], [x + Math.sin(a) * .12 * s, y - .14 * s, z + Math.cos(a) * .12 * s]], .007 * s); };
const bellG = () => G.lathe([[.0001, .3], [.09, .285], [.15, .2], [.175, .06], [.24, -.08], [.25, -.12], [.21, -.11], [.0001, -.02]], 20);
/** 글이 있거나 없는 펼친 공책 */
const pages = (full) => () => { const p = new Part(); p.add(G.rbox(.74, .03, .5, .01), 0x9a6a4c, 0, .02, 0); for (const s of [-1, 1]) p.add(G.box(), PAPER, s * .175, .06, 0, .33, .05, .44, 0, 0, s * .1); thread(p, [[0, .07, -.22], [0, .072, .22]], .007); if (full) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = -.16 + i * .063, pts = []; for (let k = 0; k <= 8; k++) pts.push([s * .175 - .12 + k * .03, .09 + s * (s * .175 - .12 + k * .03 - s * .175) * .1, z + Math.sin(k * 2.3 + i) * .008]); thread(p, pts, .0055); } const m = mk(p); m.rotation.x = .42; m.position.y = .11; return grp(m, mk(new Part().add(G.ball(9), STONE_D, 0, .06, -.14, .26, .11, .12))); };

/** 모습 이름 → 하나 짓는 함수. 만남(meet-bridge.js)의 sets와 hide도 이 이름으로 부른다 */
export const PROPS = {
  // 떠내려온 나무로 세운 이정표: 하나는 위를, 하나는 옆을 가리킨다
  sign: () => { const p = new Part(); p.rod(WOOD, 0, -.1, 0, .04, .95, 0, .085, 8).rod(WOOD, .04, .92, 0, -.03, 1.85, 0, .07, 8).rod(WOOD, .02, 1.2, 0, .2, 1.42, -.02, .035, 6); wrapR(p, .02, 1.02, 0, .1); arrow(p, .12, 1.5, .08, 1.0, .3, 1, .16, WOOD_L); arrow(p, -.1, 1.14, .08, .86, .27, -1, .05, 0xd9bd92); pebble(p, -.16, .05, .1, .15, .1); pebble(p, .17, .04, .05, .12, .08, STONE_D); return grp(mk(p)); },
  // 갈림길의 이정표: 여러 사람이 덧대 놓은 널이 모두 한쪽을 가리킨다
  signs: () => { const p = new Part(); p.rod(WOOD, 0, -.1, 0, 0, 2.0, 0, .09, 8); for (const [y, l, t, c] of [[1.78, .8, .05, WOOD_L], [1.45, .95, -.04, 0xd9bd92], [1.12, .74, .08, WOOD_L], [.82, .86, -.02, 0xd9bd92]]) arrow(p, -.12, y, .09, l, .25, -1, t, c); wrapR(p, 0, .62, 0, .1); return grp(mk(p)); },
  // 다리 종: 굽은 기둥 끝에 매달려 있다
  bell: () => { const p = new Part(); p.rod(WOOD, -.35, -.1, 0, -.42, .9, 0, .085, 8).rod(WOOD, -.42, .88, 0, -.24, 1.55, 0, .075, 8).rod(WOOD, -.24, 1.53, 0, .14, 1.72, 0, .06, 8); wrapR(p, .02, 1.69, 0, .075, 2); pebble(p, -.5, .05, .1, .16, .1); pebble(p, -.22, .04, .12, .12, .08, STONE_D);
    const b = new Part().rod(ROPE, 0, 0, 0, 0, -.2, 0, .018, 5).add(bellG(), BRASS, 0, -.56, 0, 1.15).add(G.torus(.05, 20), 0xb98a3c, 0, -.62, 0, .245).rod(ROPE, 0, -.62, .02, .03, -1.18, .04, .017, 5).add(G.ball(8), ROPE, .03, -1.2, .04, .045, .06, .045); thread(b, [[-.12, -.4, .17], [-.15, -.52, .19]], .009); const h = grp(mk(b, { side: THREE.DoubleSide })); h.position.set(.06, 1.66, 0); const g = grp(mk(p), h); g.userData.body = h; g.userData.swing = h; return g; },
  // 굵은 밧줄 타래와 풀려 나온 끝
  rope: () => { const p = new Part(); coil(p, 0, 0, 0, .36, 4); thread(p, [[.38, .05, .1], [.55, .04, .3], [.42, .04, .48], [.15, .04, .5], [-.05, .04, .42]], .045, ROPE); p.add(G.torus(.34, 11), ROPE, -.07, .05, .41, .06, .06, .06, .4, 1.2); return grp(mk(p)); },
  // 옆 돌길: 안개에서 띄엄띄엄 솟은 돌들
  stones: () => { const p = new Part(); for (const [x, y, z, a, c, s] of [[-.55, -.12, .62, .42, STONE, 1], [.12, -.02, .05, .52, STONE, 2], [.62, .1, -.85, .46, STONE, 3], [.2, .2, -1.9, .4, STONE, 4], [-.55, .32, -2.9, .34, STONE, 5]]) { p.add(G.cyl(1, .7, 11), STONE_D, x, y - .24, z, a, .5, a * .8, 0, s).add(G.cyl(.7, .6, 11), PAPER, x, y - .74, z, a, .5, a * .8, 0, s).add(G.ball(13), c, x, y - .02, z, a * 1.04, .09, a * .84, 0, s); thread(p, [[x - a * .4, y - .15, z + a * .74], [x - a * .3, y - .45, z + a * .7]], .012); thread(p, [[x + a * .3, y - .2, z + a * .76], [x + a * .34, y - .62, z + a * .68]], .012); } return grp(mk(p)); },
  // 다리 어귀: 닳은 돌 둘에 걸친 널(윗면 .34)과 어귀 기둥
  porch: () => { const p = new Part(); p.add(G.rbox(1.45, .13, .46, .02), WOOD, 0, .275, 0, 1, 1, 1, 0, .03, .015); for (const s of [-1, 1]) p.add(G.ball(12), s < 0 ? STONE : STONE_D, s * .48, .1, .05, .24, .15, .24); thread(p, [[-.5, .35, .1], [-.1, .352, .12], [.2, .352, .08]], .008); thread(p, [[.1, .352, -.08], [.5, .355, -.05]], .008); p.rod(WOOD, .95, -.1, -.2, 1.02, 1.6, -.2, .1, 8).add(G.ball(9), ROPE, 1.02, 1.62, -.2, .15, .11, .15); wrapR(p, 1.01, 1.35, -.2, .115, 4); return grp(mk(p)); },
  // 난간 자리: 굵은 통나무 하나(윗면 .36)
  railseat: () => { const p = new Part(); p.rod(WOOD_L, -.72, .24, 0, .72, .26, 0, .13, 10); for (const s of [-1, 1]) { p.rod(WOOD, s * .6, -.1, .02, s * .64, 1.2, -.12, .07, 8); wrapR(p, s * .62, .42, -.02, .1, 3); } thread(p, [[-.63, 1.12, -.1], [0, .98, -.1], [.63, 1.12, -.1]], .026, ROPE); thread(p, [[-.4, .37, .06], [.1, .38, .07]], .008); return grp(mk(p)); },
  // 난간 등불: 기둥에 누군가 새긴 금들
  lamp: () => { const p = new Part(), q = new Part(); p.rod(WOOD, 0, -.1, 0, .03, 1.5, 0, .12, 9).rod(WOOD, .02, 1.42, 0, -.42, 1.56, .04, .04, 6); thread(p, [[-.42, 1.56, .04], [-.42, 1.4, .06]], .012); for (let i = 0; i < 7; i++) thread(p, [[-.06, .42 + i * .1, .118], [.0, .425 + i * .1, .125], [i % 3 === 2 ? .09 : .05, .44 + i * .1, .118]], .011); wrapR(p, .03, 1.32, 0, .135, 2); lantern(p, q, -.42, 1.12, .06, 1.15); const g = grp(mk(p), lit(q)), s = softGlow(0xffc766, 2.0, .85); s.position.set(-.42, 1.1, .1); g.add(s); g.userData.light = [-.3, 1.2, .6, 0xffcf86, 5]; return g; },
  // 젖은 발자국: 내 것보다 크다
  prints: () => { const p = new Part(); p.add(G.ball(16), STONE, 0, .0, 0, .74, .07, .62); print(p, -.2, .07, .22, -.35, 1.35); print(p, .16, .075, -.12, -.3, 1.35); p.add(G.ball(9), WET, .42, .055, .3, .07, .012, .05).add(G.ball(7), WET, .5, .05, .12, .035, .01, .03); const m = mk(p); m.rotation.x = .62; m.position.y = .3; return grp(m, mk(new Part().add(G.ball(11), STONE_D, .02, .1, -.26, .6, .32, .26))); },
  // 안개에서 오는 목소리: 둥글게 번지는 물결
  voice: () => { const g = new THREE.Group(); [.34, .62, .94].forEach((r, i) => { const p = new Part(); for (const [a0, a1] of [[.2, 2.5], [2.8, 4.4], [4.7, 6.2]]) { const pts = []; for (let k = 0; k <= 12; k++) { const a = a0 + i * .5 + (a1 - a0) * k / 12, w = r * (1 + Math.sin(a * 3 + i) * .04); pts.push([Math.cos(a) * w, .3 + Math.sin(a) * w * .34, Math.sin(a) * -.1 * r]); } thread(p, pts, .013 - i * .002, INK); } const m = mk(p, { shadow: false, side: THREE.DoubleSide }); m.userData.noBlock = true; m.userData.tick = (t) => { const s = 1 + Math.sin(t * 1.8 - i * .9) * .05; m.scale.set(s, 1, 1); }; g.add(m); }); const q = new Part().add(G.ball(11), 0xffb95e, 0, .36, .03, .11, .13, .11); g.add(lit(q)); const s = softGlow(0xffc070, 1.5, .85); s.position.y = .34; g.add(s); return g; },
  // 난간 밖 바위에 걸린 줄
  snag: () => { const p = new Part(); p.add(G.ball(14), STONE_D, .1, .22, -.12, .5, .42, .4, 0, .4, -.12).add(G.ball(11), STONE, .3, .5, -.16, .26, .2, .22); for (let i = 0; i < 3; i++) p.add(G.torus(.09, 22), 0xb0523c, .1, .24 + i * .1, -.1, .5 - i * .045, .5 - i * .045, .42, Math.PI / 2 + .12, i * .1, 0); thread(p, [[-.38, .3, .02], [-.5, .14, .2], [-.32, .05, .4], [-.12, .05, .36]], .03, 0xb0523c); thread(p, [[.0, .12, .28], [.04, .0, .3]], .012); return grp(mk(p)); },
  // 빈 공책
  blank: pages(false),
  filled: pages(true),
  // ---- 만남에서 쓰는 것 ----
  cord: () => { const p = new Part(); p.rod(WOOD, 0, 0, 0, .02, .7, 0, .05, 7).rod(WOOD, .02, .68, 0, -.26, .78, 0, .035, 6); const b = new Part().add(bellG(), BRASS, 0, -.26, 0, .62).rod(ROPE, 0, 0, 0, 0, -.1, 0, .012, 5).rod(ROPE, 0, -.3, .02, -.12, -.52, .1, .012, 5); const h = grp(mk(b, { side: THREE.DoubleSide })); h.position.set(-.24, .77, 0); const g = grp(mk(p), h); g.userData.sway = true; return g; },
  knot: () => { const p = new Part(); coil(p, 0, 0, 0, .19, 3); thread(p, [[.2, .04, .05], [.32, .03, .16], [.2, .03, .28], [.0, .03, .26]], .026, ROPE); p.add(G.ball(9), ROPE, -.02, .04, .26, .055, .045, .05); return grp(mk(p)); },
  lone: () => { const p = new Part(); p.add(G.cyl(1, .7, 12), STONE_D, 0, -.45, 0, .34, .9, .28).add(G.ball(12), STONE, 0, 0, 0, .35, .06, .29); return grp(mk(p)); },
  oxbell: () => { const p = new Part(); p.add(G.torus(.12, 16), 0xb0523c, 0, .3, 0, .17, .2, .17).add(bellG(), BRASS, 0, .1, .04, .5); return grp(mk(p, { side: THREE.DoubleSide })); },
  tuft: () => { const p = new Part(); for (let i = 0; i < 9; i++) { const a = -1.1 + i * .27; thread(p, [[Math.sin(a) * .02, .02, 0], [Math.sin(a) * .1, .1, .01], [Math.sin(a) * .15 + .02, .15 + Math.cos(a) * .05, .03]], .013, 0xb98a5c); } return grp(mk(p)); },
  little: () => { const p = new Part(), q = new Part(); lantern(p, q, 0, .2, 0, .95); const g = grp(mk(p), lit(q)), s = softGlow(0xffc766, .95, .9); s.position.set(0, .2, .05); g.add(s); g.userData.light = [0, .4, .5, 0xffcf86, 3]; return g; },
  notch: () => { const p = new Part(), q = new Part(); p.rod(WOOD, .14, 0, -.05, .16, .85, -.05, .085, 8); for (let i = 0; i < 6; i++) thread(p, [[.08, .26 + i * .075, .03], [.18, .272 + i * .075, .036]], .008); lantern(p, q, -.1, .19, .1, .85); const g = grp(mk(p), lit(q)), s = softGlow(0xffc766, .9, .9); s.position.set(-.1, .2, .12); g.add(s); return g; },
  wet: () => { const p = new Part(); print(p, -.09, .015, 0, -.12, .95); print(p, .12, .015, .09, .1, .95); p.add(G.ball(7), WET, .26, .012, .0, .03, .008, .025); return grp(mk(p)); },
  hum: () => { const g = PROPS.voice(); g.children.forEach((o) => { o.position.multiplyScalar(.42); o.scale.multiplyScalar(.42); if (o.userData.tick) delete o.userData.tick; }); return g; },
  shoe: () => { const p = new Part(); p.add(G.ball(12), 0xb0643e, 0, .06, .05, .08, .065, .14).add(G.cyl(.9, 1, 11), 0xb0643e, 0, .13, -.04, .07, .12, .075).add(G.disc(11), INK, 0, .192, -.04, .055, 1, .06).add(G.ball(10), WOOD_L, 0, .012, .03, .09, .015, .16); thread(p, [[-.03, .13, .08], [.1, .1, .16], [.16, .02, .12], [.2, .012, .2]], .009, PAPER); thread(p, [[.03, .13, .08], [-.08, .09, .17], [-.13, .02, .16]], .009, PAPER); return grp(mk(p)); },
  post: () => { const p = new Part(); p.rod(WOOD, 0, 0, 0, .02, 1.0, 0, .05, 7); arrow(p, -.04, .84, .04, .5, .16, -1, .06, WOOD_L); arrow(p, -.02, .62, .04, .44, .14, -1, -.05, 0xd9bd92); return grp(mk(p)); },
  tile: () => lit(new Part().add(G.box(), 0xffbe62, 0, .0, 0, .62, .05, .34).add(G.box(), 0xef9a4e, 0, -.05, 0, .6, .05, .32)),
};
/** 장면 id → { 소품 id: 모습 이름 또는 [모습 이름, 크기] }. 장면이 여기 있으면 적지 않은 소품은 원래 모습 그대로다 */
export const BY_ID = {
  bridge_step: { sign: 'sign', bell: ['bell', 1.05] }, bridge_dare: { rope: ['rope', 1.1], stones: 'stones' }, bridge_ox: { seat: 'porch' }, bridge_fog: { seat: 'railseat', lamp: ['lamp', 1.1] },
  bridge_voice: { prints: 'prints', voice: ['voice', 1.2] }, bridge_dog: { rope: ['snag', 1.05], bell: ['bell', 1.05] }, bridge_split: { sign: ['signs', 1.1], scale: ['blank', 1.15] },
};
/** 소품 kind → 모습 이름. BY_ID에 없는 장면(짧은 물음)에서만 쓴다 */
export const BY_KIND = { signpost: 'sign', bell: 'bell', rope: 'rope', stone_pile: 'stones', bench: 'railseat', lantern: 'lamp', mirror: 'voice', book: 'blank' };
/** 이 세계로 들어오는 문의 색과 무늬. 나무는 떠내려온 보랏빛, 문틀에는 켜진 발판이 박혀 있다 */
export const DOOR = { wood: 0xa48cc4, dark: 0x74608f, frame: 0xd9c49c, knob: 0xf6b48c, light: 0xffbe78, tint: 0xef9a4e, mark: 'step' };
