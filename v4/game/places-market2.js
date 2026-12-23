// 새 장터(본보기): 밝고 화사한 동화 마을 장터. 줄무늬 차양 가게, 둥근 나무와 꽃, 깃발 줄, 구름과 낮은 산.
// 우리 것은 은근하게 한두 가지만: 둥근 볏짚 지붕, 장독, 돌담, 멍석.
import { THREE, rng } from './kit.js';
import { Part, G, PAL } from './look.js';

const P = PAL;
export const SOFT = { grass: 0xa9dc8c, grassD: 0x92cc7a, grassL: 0xc0e8a2, path: 0xf0cc96, pathD: 0xe2b87e, pathL: 0xf7dcb0, wall: 0xfff3dc, wallD: 0xf0dcc0, leaf: 0x8fd08a, leafD: 0x72bd7a, leafL: 0xb2e3a0, trunk: 0xb98a5e, stone: 0xcfd3d6, stoneD: 0xb4bac0,
  coral: 0xf79a8a, sky: 0x8fc4ee, butter: 0xfbd978, mint: 0x9adcc0, lilac: 0xc9b3ea, cream: 0xfffaf0, wood: 0xd6a36c, woodD: 0xb5814e, woodL: 0xecc592, water: 0x8fd3f0, waterD: 0x6fbfe6 };
const S = SOFT;
// p에 q를 자리(x,z)와 방향(ry)을 주어 옮겨 붙인다
function merge(p, q, x, z, ry = 0, y = 0) { const c = Math.cos(ry), s = Math.sin(ry); for (let i = 0; i < q.pos.length; i += 3) { const px = q.pos[i], pz = q.pos[i + 2], nx = q.nor[i], nz = q.nor[i + 2]; p.pos.push(x + px * c + pz * s, y + q.pos[i + 1], z - px * s + pz * c); p.nor.push(nx * c + nz * s, q.nor[i + 1], -nx * s + nz * c); p.col.push(q.col[i], q.col[i + 1], q.col[i + 2]); } return p; }

// ---------- 물건 ----------
// 장독: 배가 부른 옹기와 뚜껑
export function jar(p, x, z, s = 1, c = 0xb9805e) {
  p.add(G.lathe([[.0001, 0], [.2, 0], [.33, .18], [.36, .38], [.3, .6], [.2, .7], [.22, .74], [.0001, .74]], 14), c, x, 0, z, s, s, s).add(G.lathe([[.27, .72], [.25, .8], [.08, .86], [.0001, .87]], 14), 0xd29a78, x, 0, z, s, s, s).add(G.ball(8), 0xd29a78, x, .89 * s, z, .05 * s);
}
// 멍석: 둥글게 깎은 짚자리
export function mat(p, x, z, w = 1.6, d = 1.2, ry = 0) { p.add(G.rbox(w, d, .05, .2), 0xe9c884, x, .03, z, 1, 1, 1, -Math.PI / 2, 0, ry).add(G.rbox(w - .22, d - .22, .052, .14), 0xf6dfa6, x, .034, z, 1, 1, 1, -Math.PI / 2, 0, ry); }
// 둥근 나무. fruit: 열매 색(감나무는 주황)
export function tree(p, x, z, s = 1, fruit = null, seed = 1) {
  const r = rng(seed * 7 + 3); p.add(G.cyl(.7, 1, 10), S.trunk, x, .6 * s, z, .16 * s, 1.2 * s, .16 * s);
  for (const [dx, dy, dz, rr, c] of [[0, 1.7, 0, .78, S.leaf], [-.5, 1.35, .1, .52, S.leafD], [.5, 1.4, .05, .55, S.leaf], [0, 2.2, -.05, .5, S.leafL], [.1, 1.3, .4, .45, S.leafL]]) p.add(G.ball(11), c, x + dx * s, dy * s, z + dz * s, rr * s);
  if (fruit != null) for (let i = 0; i < 9; i++) { const a = r() * 6.28, h = 1.2 + r() * .9, rad = .55 + r() * .2; p.add(G.ball(8), fruit, x + Math.cos(a) * rad * s, h * s, z + Math.abs(Math.sin(a)) * rad * s * .9 + .1, .09 * s); }
}
export function bush(p, x, z, s = 1, flower = null) { p.add(G.ball(9), S.leafD, x, .22 * s, z, .42 * s, .3 * s, .36 * s).add(G.ball(9), S.leaf, x + .28 * s, .2 * s, z + .1 * s, .3 * s, .24 * s, .28 * s); if (flower != null) for (const [dx, dy, dz] of [[-.2, .42, .2], [.1, .46, .25], [.35, .36, .28], [-.05, .3, .34]]) p.add(G.ball(6), flower, x + dx * s, dy * s, z + dz * s, .055 * s); }
// 돌담: 둥근 돌을 두 줄로 쌓는다
export function stoneWall(p, x1, z1, x2, z2, seed = 1) {
  const r = rng(seed), n = Math.max(2, Math.round(Math.hypot(x2 - x1, z2 - z1) / .34));
  for (let i = 0; i <= n; i++) { const t = i / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t; p.add(G.ball(8), r() > .5 ? S.stone : S.stoneD, x, .17, z, .21, .18, .19).add(G.ball(8), r() > .5 ? S.stone : 0xdfe3e6, x + .15, .45, z, .19, .15, .17); }
}
// 볏짚 지붕을 얹은 둥근 집
export function cottage(p, x, z, ry = 0, wall = S.wall) {
  const q = new Part();
  q.add(G.rbox(2.6, 1.5, 2.0, .25), wall, 0, .75, 0).add(G.rbox(2.7, .28, 2.1, .1), S.wallD, 0, .14, 0);
  q.add(G.half(14), 0xf1cf7c, 0, 1.38, 0, 1.95, 1.0, 1.65).add(G.cyl(1, 1.03, 20), 0xdcb45e, 0, 1.4, 0, 1.95, .16, 1.65).add(G.half(12), 0xf9e2a2, 0, 2.05, 0, .9, .42, .75);
  q.add(G.rbox(.62, 1.0, .08, .28), S.woodD, -.5, .5, 1.02).add(G.ball(6), P.yellow, -.32, .5, 1.08, .04).add(G.rbox(.6, .5, .08, .12), S.sky, .62, .85, 1.02).add(G.rbox(.66, .08, .1, .03), S.cream, .62, .85, 1.03).add(G.rbox(.08, .56, .1, .03), S.cream, .62, .85, 1.03);
  merge(p, q, x, z, ry);
}
// 줄무늬 차양 가게: 좌판에 과일이나 빵
export function stall(p, x, z, ry = 0, color = S.coral, goods = 0) {
  const q = new Part(), W = 1.15;
  for (const sx of [-1, 1]) q.add(G.cyl(1, 1, 8), S.woodD, sx * W, .95, -.55, .06, 1.9, .06).add(G.cyl(1, 1, 8), S.woodD, sx * W, .8, .55, .06, 1.6, .06);
  for (let i = 0; i < 6; i++) q.add(G.rbox(.42, .1, 1.5, .05), i % 2 ? S.cream : color, -1.05 + i * .42, 1.82, 0, 1, 1, 1, .25).add(G.half(8), i % 2 ? S.cream : color, -1.05 + i * .42, 1.56, .73, .21, .16, .06, Math.PI); // 차양과 둥근 끝자락
  q.add(G.rbox(2.5, .8, 1.0, .12), S.wood, 0, .4, 0).add(G.rbox(2.6, .12, 1.1, .05), S.woodL, 0, .84, 0, 1, 1, 1, 0);
  if (goods === 0) { for (let i = 0; i < 8; i++) q.add(G.ball(10), [0xf7a04a, S.coral, S.butter][i % 3], -.9 + (i % 4) * .28 + (i > 3 ? .14 : 0), 1.0 + (i > 3 ? .16 : 0), .2 - (i > 3 ? .12 : 0), .13); q.add(G.rbox(.8, .16, .6, .08), S.woodD, .7, .98, .05); for (let i = 0; i < 3; i++) q.add(G.ball(10), 0x9fd68a, .45 + i * .25, 1.1, .05, .12, .11, .12); }
  else { for (let i = 0; i < 4; i++) q.add(G.ball(9), 0xf2c488, -.85 + i * .42, 1.0, .1, .17, .11, .13).add(G.ball(8), 0xfbe2b4, -.85 + i * .42, 1.07, .1, .1, .05, .08); for (let i = 0; i < 3; i++) q.add(G.cyl(1, 1, 12), [S.lilac, S.mint, S.butter][i], .75, .96 + i * .1, 0, .22 - i * .03, .1, .22 - i * .03); }
  merge(p, q, x, z, ry);
}
// 깃발 줄: 장대 둘 사이에 작은 세모 깃발
export function bunting(p, x1, z1, x2, z2, h = 2.7, n = 9) {
  const cols = [S.coral, S.butter, S.mint, S.sky, S.lilac], yaw = Math.atan2(-(z2 - z1), x2 - x1);
  for (const [x, z] of [[x1, z1], [x2, z2]]) p.add(G.cyl(.8, 1, 8), S.woodD, x, h / 2 + .1, z, .055, h + .2, .055).add(G.ball(8), S.butter, x, h + .25, z, .09);
  let px = x1, py = h, pz = z1;
  for (let i = 1; i <= n; i++) { const t = i / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t, y = h - Math.sin(t * Math.PI) * .45; p.rod(S.cream, px, py, pz, x, y, z, .012, 4); if (i < n) p.add(G.cone(3), cols[i % 5], x, y - .14, z, .13, .26, .03, Math.PI, yaw, 0); px = x; py = y; pz = z; }
}
// 구름과 낮은 산(먼 배경)
export function skyline(c) {
  const p = new Part(), r = rng(11);
  for (let i = 0; i < 7; i++) { const x = -42 + i * 14 + r() * 5, s = 8 + r() * 6; p.add(G.half(12), [0xa8dcae, 0xbfe6b4, 0x98d0b0][i % 3], x, -.5, -34 - r() * 8, s * 1.5, s * .55, s); }
  c.live(p.mesh({ shadow: false, lift: .3, receive: false }));
  const q = new Part();
  for (let i = 0; i < 6; i++) { const x = -30 + i * 12 + r() * 6, y = 9 + r() * 7, z = -36 - r() * 6, s = 1.6 + r() * 1.2; for (const [dx, dy, k] of [[0, 0, 1], [-1.1, -.25, .7], [1.1, -.2, .75], [.4, .45, .7], [-2, -.4, .45], [2, -.4, .5]]) q.add(G.ball(8), 0xffffff, x + dx * s, y + dy * s, z, k * s, k * s * .8, k * s * .6); }
  const cm = q.mesh({ shadow: false, lift: .75, receive: false }); cm.userData.tick = (t) => { cm.position.x = Math.sin(t * .03) * 3; }; c.live(cm);
}
// 연: 단순한 마름모 연과 꼬리 리본
export function kite(color = S.coral) {
  const p = new Part(), g = new THREE.Group();
  p.add(G.cone(4), color, 0, 0, 0, .5, .06, .62, Math.PI / 2, 0, 0).add(G.rbox(.07, 1.2, .07, .03), S.cream, 0, 0, .03).add(G.rbox(.95, .07, .07, .03), S.cream, 0, 0, .03);
  let y = -.62; for (let i = 0; i < 4; i++) { p.rod(S.cream, 0, y, 0, (i % 2 ? -.1 : .1), y - .32, 0, .012, 4); y -= .32; p.add(G.ball(6), [S.butter, S.mint, S.sky, S.lilac][i], (i % 2 ? -.1 : .1), y, 0, .09, .05, .03); }
  g.add(p.mesh({ line: .012, lift: .35, side: THREE.DoubleSide, shadow: false })); return g;
}
// 북: 태극 없이 단순한 통북. 낮은 받침에 비스듬히 놓였다. body는 칠 때 통통 튀는 몸통.
export function drumSet() {
  const g = new THREE.Group(), body = new THREE.Group(), p = new Part(), R = .55;
  p.add(G.cyl(1, 1, 24), S.coral, 0, 0, 0, R, .6, R).add(G.cyl(1.07, 1.07, 24), 0xfbb3a4, 0, 0, 0, R, .26, R).add(G.cyl(1, 1, 24), S.cream, 0, .3, 0, R * .96, .05, R * .96).add(G.cyl(1, 1, 24), S.butter, 0, .27, 0, R * 1.04, .07, R * 1.04).add(G.cyl(1, 1, 24), S.butter, 0, -.27, 0, R * 1.04, .07, R * 1.04);
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; p.add(G.ball(6), S.cream, Math.cos(a) * R * 1.05, .27, Math.sin(a) * R * 1.05, .04); }
  body.add(p.mesh({ line: .026, lift: .3 })); body.position.set(0, .62, 0); body.rotation.x = .42; g.add(body);
  const f = new Part(); for (const sx of [-1, 1]) f.rod(S.woodD, sx * .5, 0, .45, sx * .32, .42, -.1, .055).rod(S.woodD, sx * .5, 0, -.45, sx * .32, .5, .1, .055); f.rod(S.wood, -.5, .16, .28, .5, .16, .28, .045).rod(S.wood, -.5, .16, -.3, .5, .16, -.3, .045);
  g.add(f.mesh({ line: .02 }));
  const st = new Part(); st.rod(S.woodL, 0, 0, 0, 0, .5, 0, .03, 8).add(G.ball(10), S.cream, 0, .52, 0, .07); // 북채 둘
  for (const sx of [-1, 1]) { const m = st.mesh({ line: .014 }); m.position.set(sx * .72, .03, .5); m.rotation.set(0, 0, -sx * .5); g.add(m); }
  g.userData.body = body; g.userData.kind = 'drum'; return g;
}
// 그루터기 자리와 방석
export function stumpSeat() { const p = new Part(); p.add(G.cyl(.95, 1, 16), S.wood, 0, .19, 0, .46, .38, .46).add(G.cyl(1, 1, 16), S.woodL, 0, .385, 0, .42, .02, .42).add(G.cyl(1, 1, 12), S.wood, 0, .392, 0, .22, .012, .22).add(G.ball(11), S.lilac, 0, .45, 0, .34, .09, .34); const g = new THREE.Group(); g.add(p.mesh({ line: .022 })); g.userData.kind = 'seat'; return g; }
// 동전 바구니
export function coinBasket() { const p = new Part(); p.add(G.lathe([[.0001, 0], [.2, 0], [.3, .14], [.31, .24], [.27, .24], [.24, .08], [.0001, .06]], 14), 0xdcb45e, 0, 0, 0).add(G.torus(.08, 14), 0xf1cf7c, 0, .24, 0, .29, .29, .5, Math.PI / 2); for (let i = 0; i < 6; i++) p.add(G.cyl(1, 1, 10), P.yellow, Math.cos(i * 1.1) * .11, .11 + i * .012, Math.sin(i * 1.7) * .11, .075, .02, .075, .2 * Math.sin(i), 0, .2 * Math.cos(i)); const g = new THREE.Group(); g.add(p.mesh({ line: .02 })); g.userData.kind = 'basket'; return g; }
// 해금(악사가 켠다)
export function haegeum() { const p = new Part(); p.add(G.cyl(1, 1, 14), S.woodL, 0, -.05, .02, .15, .17, .15, Math.PI / 2).add(G.cyl(1, 1, 14), S.cream, 0, -.05, .11, .12, .02, .12, Math.PI / 2).rod(S.woodD, 0, .05, 0, 0, .78, 0, .028, 8).rod(S.woodD, -.09, .7, 0, .09, .7, 0, .022, 6).rod(S.cream, 0, .0, .12, 0, .68, .03, .008, 4).rod(S.coral, .34, .12, .16, -.3, .42, .16, .016, 6); return p.mesh({ line: .016 }); }

// 바닥: 풀밭 위에 밝은 흙길과 마당. 풀·돌·꽃으로 면을 나눈다.
export function ground(c, { w = 1, yard = [0, -1.5, 3.4, 5.4], seed = 3 } = {}) {
  const gp = new Part(), r = rng(seed);
  gp.add(G.disc(40), S.grass, 0, 0, -6, 60).add(G.disc(28), S.path, yard[0], .006, yard[1], yard[2] * w, 1, yard[3]).add(G.disc(20), S.path, 0, .005, 7, 1.7, 1, 6);
  for (let i = 0; i < 22; i++) { const a = r() * 6.28, d = r() * .82; gp.add(G.disc(8), r() > .5 ? S.pathD : S.pathL, yard[0] + Math.cos(a) * d * yard[2] * w, .008 + i * .0004, yard[1] + Math.sin(a) * d * yard[3], .25 + r() * .5, 1, .16 + r() * .3, 0, r() * 3); }
  for (let i = 0; i < 30; i++) { const a = r() * 6.28, d = 1.1 + r() * 1.6; gp.add(G.disc(8), r() > .5 ? S.grassD : S.grassL, yard[0] + Math.cos(a) * d * yard[2] * w, .004 + i * .0002, yard[1] + Math.sin(a) * d * yard[3], .4 + r() * .9, 1, .25 + r() * .5, 0, r() * 3); }
  c.live(gp.mesh({ shadow: false, lift: .16 }));
}

// ---------- 장터 짓기 ----------
// 돌려주는 것: { spots: {home, drum, seat, basket, musician} }
export function market2(c, { portrait = true } = {}) {
  const w = portrait ? 1 : 1.5, spots = { home: [1.0 * w, 2.5], drum: [-.9 * w, -1.3], musician: [1.0 * w, -2.6], basket: [1.4 * w, -.1], seat: [-.45 * w, .85], merchant: [-1.15 * w, -4.4] };
  ground(c, { w }); skyline(c);
  const bg = new Part(), far = new Part(); // far: 멀거나 낮아서 그림자를 드리우지 않아도 되는 것
  cottage(far, -3.4 * w, -8.2, .35); cottage(far, 3.9 * w, -8.6, -.4, 0xffe9e0);
  stall(bg, -2.2 * w, -5.4, .3, S.coral, 0); stall(bg, 1.6 * w, -6.0, -.22, S.sky, 1);
  tree(far, .1, -8.6, 1.5, 0xf7a04a, 1); tree(far, -5.6 * w, -5.2, 1.2, null, 2); tree(far, 5.2 * w, -4.6, 1.25, null, 3); tree(bg, 3.6 * w, 1.6, 1.0, null, 4);
  mat(bg, spots.musician[0], spots.musician[1] - .05, 1.5, 1.2, .2);
  for (const [x, z, s] of [[3.3, -3.6, 1.0], [3.8, -3.2, .75], [3.75, -4.1, .85]]) jar(bg, x * w, z, s, s > .9 ? 0xb9805e : 0xcf9a74); // 장독 셋
  stoneWall(far, -4.4 * w, -3.6, -3.0 * w, -1.2, 5); stoneWall(far, 3.2 * w, -2.2, 4.3 * w, -.2, 6);
  bush(far, -3.2 * w, -.2, 1.1, S.coral); bush(far, 3.0 * w, 2.6, .9, 0xffffff); bush(far, -2.8 * w, 3.2, 1.0, S.butter); bush(far, -.4, -6.9, .9, S.lilac);
  bunting(bg, -3.0 * w, -3.9, .2, -4.9, 2.9, 8); bunting(bg, .2, -4.9, 3.3 * w, -4.2, 2.9, 8);
  const r = rng(9); for (let i = 0; i < 14; i++) { const x = (r() - .5) * 9 * w, z = 2.5 - r() * 9; if (Math.abs(x) < 2.6 * w && z > -4 && z < 3.4) continue; far.add(G.ball(6), [S.coral, 0xffffff, S.butter, S.lilac][i % 4], x, .1, z, .07).add(G.cyl(1, 1, 5), S.leafD, x, .05, z, .015, .1, .015); } // 들꽃
  c.live(bg.mesh({ lift: .2 })); c.live(far.mesh({ lift: .2, shadow: false }));
  const k = kite(S.coral); k.position.set(-1.7 * w, 3.5, -5.5); k.rotation.set(-.35, .3, .2); k.userData.tick = (t) => { k.position.y = 3.5 + Math.sin(t * .9) * .2; k.position.x = -1.7 * w + Math.sin(t * .5) * .3; k.rotation.z = .2 + Math.sin(t * 1.3) * .14; }; c.live(k);
  return { spots };
}
// 고르기 마당: 볏짚 지붕 집, 돌담, 감나무
export function yard(c) {
  ground(c, { yard: [0, .2, 2.6, 2.4], seed: 8 }); skyline(c);
  const bg = new Part();
  cottage(bg, -1.3, -4.4, .22); tree(bg, 2.1, -3.2, 1.25, 0xf7a04a, 5); stoneWall(bg, -4.2, -2.3, -1.6, -2.5, 3); stoneWall(bg, 1.2, -2.2, 4.2, -1.9, 4);
  for (const [x, z, s] of [[-2.3, -2.0, .8], [-2.8, -1.8, .6]]) jar(bg, x, z, s);
  bush(bg, -2.3, .3, .8, S.coral); bush(bg, 2.4, .2, .8, S.butter); mat(bg, 0, .75, 2.4, 1.1);
  c.live(bg.mesh({ lift: .2 }));
}
const RIPPLE = [0, 1].map(() => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .6, depthWrite: false })); // 물결 고리 둘(장면이 바뀌어도 다시 쓴다)
// 우물: 둥근 돌 우물을 위에서 들여다본다. 물 위에 떠오르는 장면은 따로 얹는다.
export function well(c) {
  const gp = new Part(); gp.add(G.disc(40), S.grass, 0, 0, 0, 40); const r = rng(4);
  for (let i = 0; i < 16; i++) { const a = r() * 6.28, d = 3.2 + r() * 4; gp.add(G.disc(8), r() > .5 ? S.grassD : S.grassL, Math.cos(a) * d, .004 + i * .0003, Math.sin(a) * d, .5 + r() * .8, 1, .3 + r() * .4, 0, r() * 3); }
  c.live(gp.mesh({ shadow: false, lift: .16 }));
  const p = new Part(), R = 1.6;
  for (let k = 0; k < 2; k++) for (let i = 0; i < 20; i++) { const a = (i + k * .5) / 20 * 6.283; p.add(G.ball(10), (i + k) % 3 ? S.stone : S.stoneD, Math.cos(a) * (R + .14 - k * .04), .16 + k * .27, Math.sin(a) * (R + .14 - k * .04), .3, .2, .27, 0, -a + Math.PI / 2); }
  for (const [x, z, f] of [[-2.2, 1.9, S.coral], [2.2, 2.0, S.butter], [-2.3, -2.0, 0xffffff], [2.3, -2.1, S.lilac]]) bush(p, x, z, .8, f);
  c.live(p.mesh({ lift: .2 }));
  const wp = new Part(); wp.add(G.disc(40), S.water, 0, .2, 0, R).add(G.disc(30), 0xa8e0f6, -.3, .204, -.3, R * .7, 1, R * .55);
  const wm = wp.mesh({ shadow: false, lift: .45 }); c.live(wm);
  for (let i = 0; i < 2; i++) { const g = new THREE.RingGeometry(.97, 1, 48); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, RIPPLE[i]); m.position.y = .21; m.userData.live = true; m.userData.tick = (t) => { const k = (t * .25 + i * .5) % 1; m.scale.setScalar(.5 + k * 1.7); m.material.opacity = .55 * (1 - k); }; c.live(m); }
  return { R, y: .2 };
}
// 장난감(우물 질문에 쓰는 작은 물건)
export const TOYS = {
  top: (p, x, z) => p.add(G.cone(10), S.coral, x, .13, z, .13, .26, .13, Math.PI).add(G.cyl(1, 1, 8), S.butter, x, .27, z, .14, .04, .14).add(G.cyl(1, 1, 6), S.woodD, x, .33, z, .025, .1, .025),
  ball: (p, x, z) => p.add(G.ball(9), S.sky, x, .15, z, .15).add(G.torus(.2, 12), S.cream, x, .15, z, .15, .15, .15, Math.PI / 2),
  block: (p, x, z) => p.add(G.rbox(.24, .24, .24, .05), S.mint, x, .12, z),
  ring: (p, x, z) => p.add(G.torus(.34, 12), S.lilac, x, .06, z, .13, .13, .13, Math.PI / 2),
  duck: (p, x, z) => p.add(G.ball(10), S.butter, x, .12, z, .15, .12, .12).add(G.ball(8), S.butter, x + .1, .25, z, .08).add(G.cone(6), S.coral, x + .2, .24, z, .03, .08, .03, 0, 0, -Math.PI / 2),
};
// 이불 집(조각 이불을 둥글게 덮은 굴)
export function blanketDen() { const p = new Part(), cols = [S.coral, S.butter, S.mint, S.sky, S.lilac]; p.add(G.half(18), S.cream, 0, 0, 0, .85, .8, .8); for (let i = 0; i < 12; i++) { const a = i * .9 + .3, h = .25 + (i % 3) * .2, rr = .84 * Math.sqrt(1 - (h / .8) ** 2); p.add(G.ball(6), cols[i % 5], Math.cos(a) * rr * .97, h, Math.sin(a) * rr * .92, .2, .16, .2); } p.add(G.ball(9), 0x6a5a66, 0, .22, .62, .34, .36, .22); const g = new THREE.Group(); g.add(p.mesh({ line: .018 })); return g; }
// 가마솥(국밥 카드): 부뚜막 위 검은 솥. broth는 끓는 국물 면.
export function gukbapPot() {
  const g = new THREE.Group(), p = new Part();
  p.add(G.cyl(1, 1.12, 20), 0xf0dcc0, 0, .3, 0, 1.0, .6, 1.0).add(G.rbox(.5, .34, .3, .14), 0x6a5a56, 0, .2, .9).add(G.ball(8), 0xffb060, 0, .16, .98, .14, .1, .05);
  p.add(G.lathe([[.0001, .5], [.5, .52], [.82, .7], [.92, .95], [.98, .98], [.9, 1.02], [.8, .8], [.0001, .62]], 24), 0x5a5560, 0, 0, 0).add(G.torus(.07, 24), 0x77727e, 0, .99, 0, .94, .94, .94, Math.PI / 2);
  for (const sx of [-1, 1]) p.add(G.ball(8), 0x77727e, sx * 1.0, .92, 0, .12, .07, .1);
  g.add(p.mesh({ line: .024, lift: .25 }));
  const b = new Part().add(G.disc(28), 0xfbeed2, 0, 0, 0, .86).mesh({ shadow: false, lift: .5 }); b.position.y = .9; g.add(b); g.userData.broth = b; return g;
}
