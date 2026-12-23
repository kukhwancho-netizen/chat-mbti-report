// 새 장터(본보기): 귀엽고 통통한 조선 장터. 흰 차일과 짚 이엉 가게, 멍석과 좌판, 장독, 장승과 솟대, 청사초롱, 연, 태극 북.
// 조립법(recipe)과 같은 꼴(c.live, c.light)로 부르지만, 새 카메라에 맞춰 자리를 스스로 정한다.
import { THREE, glowTex, rng } from './kit.js';
import { Part, G, PAL, INK } from './look.js';

const P = PAL;
// ---------- 물건 ----------
// 청사초롱: 위는 붉고 아래는 푸른 비단 등. 위아래 나무 테, 노란 술.
export function chorong(p, x, y, z, s = 1) {
  p.add(G.cyl(.8, 1, 8), P.red, x, y + .1 * s, z, .15 * s, .2 * s, .15 * s).add(G.cyl(1, .8, 8), P.blue, x, y - .1 * s, z, .15 * s, .2 * s, .15 * s)
    .add(G.cyl(1, 1, 8), P.woodD, x, y + .215 * s, z, .1 * s, .04 * s, .1 * s).add(G.cyl(1, 1, 8), P.woodD, x, y - .215 * s, z, .1 * s, .04 * s, .1 * s)
    .add(G.ball(6), P.yellow, x, y - .3 * s, z, .035 * s, .08 * s, .035 * s);
  return [x, y, z];
}
// 장독: 배가 부른 옹기와 뚜껑
export function jar(p, x, z, s = 1, c = P.jar) {
  p.add(G.lathe([[.0001, 0], [.2, 0], [.33, .18], [.36, .38], [.3, .6], [.2, .7], [.22, .74], [.0001, .74]], 12), c, x, 0, z, s, s, s).add(G.lathe([[.27, .72], [.25, .8], [.08, .86], [.0001, .87]], 12), P.jarL, x, 0, z, s, s, s).add(G.ball(6), P.jarL, x, .89 * s, z, .05 * s);
}
// 멍석: 둥글게 만 짚자리
export function mat(p, x, z, w = 1.6, d = 1.2, ry = 0) { p.add(G.rbox(w, d, .05, .16), P.straw, x, .03, z, 1, 1, 1, -Math.PI / 2, 0, ry).add(G.rbox(w - .22, d - .22, .052, .1), P.strawL, x, .034, z, 1, 1, 1, -Math.PI / 2, 0, ry); }
// 장승: 눈이 부리부리하고 이가 드러난 나무 지킴이(글자는 새기지 않는다)
export function jangseung(p, x, z, h = 2.1, ry = 0, cap = P.red) {
  const c = Math.cos(ry), s = Math.sin(ry), f = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
  p.add(G.cyl(.86, 1, 10), P.wood, x, h / 2, z, .26, h, .26).add(G.half(10), P.woodL, x, h, z, .225, .16, .225).add(G.cyl(1.25, 1, 10), cap, x, h + .08, z, .2, .12, .2).add(G.ball(8), cap, x, h + .2, z, .1);
  for (const sx of [-1, 1]) { const [ex, ez] = f(sx * .1, .2); p.add(G.ball(8), 0xffffff, ex, h * .78, ez, .075, .085, .04, 0, ry).add(G.ball(6), INK, ...f(sx * .1, .235).slice(0, 1), h * .78, f(sx * .1, .235)[1], .035, .04, .02, 0, ry).add(G.ball(6), P.woodD, ...f(sx * .1, .2).slice(0, 1), h * .87, f(sx * .1, .2)[1], .09, .025, .03, 0, ry, -sx * .35); }
  const [nx, nz] = f(0, .25); p.add(G.ball(8), P.woodL, nx, h * .68, nz, .06, .1, .06);
  const [mx, mz] = f(0, .23); p.add(G.rbox(.24, .1, .04, .04), 0xffffff, mx, h * .56, mz, 1, 1, 1, 0, ry).add(G.rbox(.02, .1, .045, .005), P.woodD, mx, h * .56, mz, 1, 1, 1, 0, ry);
}
// 솟대: 긴 장대 끝의 나무 오리
export function sotdae(p, x, z, h = 3, ry = 0) { p.add(G.cyl(.7, 1, 8), P.woodD, x, h / 2, z, .07, h, .07).add(G.ball(10), P.wood, x, h + .1, z, .2, .12, .11, 0, ry).add(G.ball(8), P.wood, x + Math.cos(ry) * .2, h + .22, z - Math.sin(ry) * .2, .08).add(G.cone(6), P.yellow, x + Math.cos(ry) * .32, h + .21, z - Math.sin(ry) * .32, .035, .12, .035, 0, ry, -Math.PI / 2); }
// 흰 차일 가게: 기둥 넷에 흰 무명 차일, 아래에 좌판
function chailStall(p, x, z, ry = 0, goods = 0) {
  const q = new Part(), W = 1.5, D = 1.1;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) q.add(G.cyl(1, 1, 8), P.wood, sx * W, 1.05, sz * D, .07, 2.1, .07);
  q.add(G.cone(4), P.white, 0, 2.45, 0, 2.5, .8, 2.5, 0, Math.PI / 4).add(G.cyl(1, 1, 4), P.cotton, 0, 2.03, 0, 2.5, .12, 2.5, 0, Math.PI / 4).add(G.ball(8), P.red, 0, 2.9, 0, .09); // 차일과 꼭지
  q.add(G.rbox(2.6, .16, 1.5, .07), P.woodL, 0, .5, .1, 1, 1, 1, -Math.PI / 2).add(G.rbox(2.3, .4, .1, .05), P.wood, 0, .22, .7).add(G.rbox(2.3, .4, .1, .05), P.wood, 0, .22, -.5); // 좌판
  const r = rng(goods + 5);
  if (goods === 0) { for (let i = 0; i < 9; i++) q.add(G.ball(10), i % 3 ? 0xf08a2c : 0xf4c95a, -.95 + (i % 5) * .3 + (i > 4 ? .15 : 0), .7 + (i > 4 ? .17 : 0), .3 - (i > 4 ? .1 : 0), .13, .11, .13); // 감과 배
    q.add(G.rbox(.7, .5, .1, .08), P.strawD, .75, .64, -.1, 1, 1, 1, -Math.PI / 2); for (let i = 0; i < 6; i++) q.add(G.rbox(.16, .12, .1, .04), [0xffffff, P.pink, 0x9fd08a][i % 3], .55 + (i % 3) * .2, .73, -.2 + Math.floor(i / 3) * .2, 1, 1, 1, -Math.PI / 2); } // 떡판
  else { for (let i = 0; i < 4; i++) q.add(G.cyl(1, 1, 12), P.saek[i], -.9 + i * .45, .68 + (i % 2) * .05, .1, .15, .2 + (i % 2) * .1, .15, Math.PI / 2, 0, .2); // 비단 필
    for (let i = 0; i < 3; i++) q.add(G.ball(8), P.strawL, .9, .66 + i * .08, -.1, .2 - i * .03, .06, .14); } // 짚신 더미
  merge(p, q, x, z, ry);
}
// 짚 이엉 가게: 볏짚 지붕 아래 가마솥이 끓는 국밥집
function thatchStall(p, x, z, ry = 0) {
  const q = new Part();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) q.add(G.cyl(1, 1, 8), P.woodD, sx * 1.4, sz > 0 ? 1.0 : 1.25, sz * 1.0, .08, sz > 0 ? 2.0 : 2.5, .08);
  q.add(G.half(14), P.straw, 0, 2.05, 0, 2.05, .75, 1.6, -.14).add(G.cyl(1, 1.02, 14), P.strawD, 0, 2.06, 0, 2.05, .14, 1.6, -.14).add(G.half(10), P.strawL, 0, 2.5, -.1, 1.1, .34, .8, -.14);
  for (let i = -2; i <= 2; i++) q.add(G.rbox(.05, .04, 3, .02), P.strawD, i * .7, 2.56 - Math.abs(i) * .17, 0, 1, 1, 1, -.14);
  q.add(G.cyl(1, 1.1, 12), 0xc9a27a, -.5, .3, 0, .55, .6, .55).add(G.cyl(1, .8, 14), 0x34313c, -.5, .68, 0, .5, .22, .5).add(G.cyl(1, 1, 14), 0x4a4652, -.5, .8, 0, .52, .04, .52).add(G.disc(14), 0xf3ead2, -.5, .83, 0, .44).add(G.rbox(.3, .2, .2, .08), 0x2a2420, -.5, .2, .52); // 부뚜막과 가마솥
  q.add(G.rbox(1.1, .1, .7, .06), P.woodL, .85, .5, .2, 1, 1, 1, -Math.PI / 2).add(G.rbox(.9, .4, .08, .04), P.wood, .85, .25, .2); for (let i = 0; i < 3; i++) q.add(G.lathe([[.0001, 0], [.07, 0], [.14, .1], [.15, .12], [.0001, .12]], 10), 0x5a4638, .55 + i * .3, .56, .2).add(G.disc(10), 0xf6e6c0, .55 + i * .3, .67, .2, .12); // 국밥 그릇
  merge(p, q, x, z, ry);
}
function merge(p, q, x, z, ry) { const c = Math.cos(ry), s = Math.sin(ry); for (let i = 0; i < q.pos.length; i += 3) { const px = q.pos[i], pz = q.pos[i + 2], nx = q.nor[i], nz = q.nor[i + 2]; p.pos.push(x + px * c + pz * s, q.pos[i + 1], z - px * s + pz * c); p.nor.push(nx * c + nz * s, q.nor[i + 1], -nx * s + nz * c); p.col.push(q.col[i], q.col[i + 1], q.col[i + 2]); } }
// 연: 방패연(가운데 구멍과 꼭지 무늬)과 가오리연
export function kite(kind = 'shield') {
  const p = new Part(), g = new THREE.Group();
  if (kind === 'shield') { p.add(G.rbox(.8, 1.0, .03, .06), P.hanji, 0, 0, 0).add(G.cyl(1, 1, 16), P.red, 0, .28, .02, .17, .02, .17, Math.PI / 2).add(G.cyl(1, 1, 16), 0x6a5a4a, 0, -.05, .02, .12, .025, .12, Math.PI / 2);
    for (const [x, c] of [[-.28, P.blue], [0, P.yellow], [.28, P.green]]) p.add(G.rbox(.2, .22, .035, .03), c, x, -.36, .003); p.rod(P.woodD, -.38, .48, .02, .38, -.48, .02, .012, 6).rod(P.woodD, .38, .48, .02, -.38, -.48, .02, .012, 6); }
  else { p.add(G.cone(4), P.yellow, 0, 0, 0, .55, .08, .55, Math.PI / 2, 0, 0).add(G.rbox(.5, .09, .03, .03), P.blue, 0, .0, .05).add(G.rbox(.3, .09, .03, .03), P.green, 0, -.2, .04).rod(P.blue, 0, -.5, 0, .08, -.95, 0, .04, 6).rod(P.pink, .08, -.95, 0, -.06, -1.4, 0, .035, 6).rod(P.yellow, -.06, -1.4, 0, .05, -1.8, 0, .03, 6); }
  const m = p.mesh({ line: .014, lift: .35, side: THREE.DoubleSide }); g.add(m); return g;
}
// 태극과 단청을 그린 북, 나무 북틀. 곁에 장구. body는 칠 때 통통 튀는 몸통.
export function drumSet() {
  const g = new THREE.Group(), body = new THREE.Group(), p = new Part(), R = .62, T = .3;
  p.add(G.cyl(1, 1, 20), 0xc4502e, 0, 0, 0, R, .62, R, Math.PI / 2).add(G.cyl(1.06, 1.06, 20), 0xa63d22, 0, 0, 0, R, .3, R, Math.PI / 2); // 붉은 칠 북통
  for (const sz of [-1, 1]) { p.add(G.cyl(1, 1, 20), P.hanji, 0, 0, sz * .315, R * .97, .03, R * .97, Math.PI / 2); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; p.add(G.ball(6), P.yellow, Math.cos(a) * R * 1.0, Math.sin(a) * R * 1.0, sz * .24, .045); } }
  for (let i = 0; i < 12; i++) p.add(G.torus(.085, 4, Math.PI / 6 - .02), P.dan[i % 4], 0, 0, .325, R * .9, R * .9, .25, 0, 0, i * Math.PI / 6); // 단청 띠
  // 태극: 붉은 반과 푸른 반, 서로 물고 도는 두 원
  const z0 = .335, tr = R * .5; p.add(G.cyl(1, 1, 20), P.blue, 0, 0, z0, tr, .012, tr, Math.PI / 2);
  const ta = Math.PI / 2 - .35, lx = Math.sin(ta) * tr / 2, ly = -Math.cos(ta) * tr / 2;
  p.add(new THREE.CylinderGeometry(1, 1, 1, 14, 1, false, 0, Math.PI).toNonIndexed(), P.red, 0, 0, z0 + .004, tr, .012, tr, Math.PI / 2, ta, 0);
  p.add(G.cyl(1, 1, 12), P.red, lx, ly, z0 + .008, tr / 2, .012, tr / 2, Math.PI / 2).add(G.cyl(1, 1, 12), P.blue, -lx, -ly, z0 + .012, tr / 2, .012, tr / 2, Math.PI / 2);
  const bm = p.mesh({ line: .028, lift: .3 }); body.add(bm); body.position.set(0, .98, 0); body.rotation.x = -.22; g.add(body);
  const f = new Part(); for (const sx of [-1, 1]) { f.rod(P.wood, sx * .78, 0, .35, sx * .7, 1.7, 0, .06).rod(P.wood, sx * .78, 0, -.35, sx * .7, 1.7, 0, .06).add(G.ball(8), P.yellow, sx * .7, 1.74, 0, .085); } f.rod(P.woodD, -.7, 1.62, 0, .7, 1.62, 0, .05).rod(P.wood, -.76, .28, .3, .76, .28, .3, .045).rod(P.wood, -.76, .28, -.3, .76, .28, -.3, .045);
  for (const sx of [-1, 1]) f.rod(P.cotton, sx * .5, 1.6, 0, sx * .45, 1.42, 0, .025, 6); // 북을 매단 끈
  g.add(f.mesh({ line: .02 }));
  // 장구
  const j = new Part(); j.add(G.lathe([[.0001, -.3], [.2, -.3], [.21, -.24], [.07, -.02], [.07, .02], [.21, .24], [.2, .3], [.0001, .3]], 12), 0xc4502e, 0, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2).add(G.cyl(1, 1, 14), P.hanji, -.31, 0, 0, .25, .03, .25, 0, 0, Math.PI / 2).add(G.cyl(1, 1, 14), P.hanji, .31, 0, 0, .25, .03, .25, 0, 0, Math.PI / 2);
  for (let i = 0; i < 6; i++) { const an = i * Math.PI / 3; j.rod(i % 2 ? P.blue : P.yellow, -.3, Math.cos(an) * .23, Math.sin(an) * .23, .3, Math.cos(an + .5) * .23, Math.sin(an + .5) * .23, .012, 5); }
  const jm = j.mesh({ line: .018 }); jm.position.set(1.05, .26, .35); jm.rotation.y = .5; g.add(jm);
  g.userData.body = body; g.userData.kind = 'drum'; return g;
}
// 통나무 평상(뒷자리)
export function logSeat() { const p = new Part(); p.add(G.rbox(1.5, .14, .8, .06), P.woodL, 0, .36, 0, 1, 1, 1, -Math.PI / 2); for (const sx of [-1, 1]) p.add(G.cyl(1, 1, 10), P.wood, sx * .52, .16, 0, .15, .78, .15, Math.PI / 2); p.add(G.rbox(.6, .1, .5, .05), P.red, .05, .46, 0, 1, 1, 1, -Math.PI / 2).add(G.rbox(.5, .1, .4, .05), P.yellow, .05, .47, 0, 1, 1, 1, -Math.PI / 2); const g = new THREE.Group(); g.add(p.mesh({ line: .022 })); g.userData.kind = 'bench'; return g; }
// 엽전 바구니
export function coinBasket() { const p = new Part(); p.add(G.lathe([[.0001, 0], [.2, 0], [.3, .14], [.31, .24], [.27, .24], [.24, .08], [.0001, .06]], 12), P.strawD, 0, 0, 0).add(G.torus(.08, 12), P.straw, 0, .24, 0, .29, .29, .5, Math.PI / 2); for (let i = 0; i < 6; i++) p.add(G.cyl(1, 1, 10), P.yellow, Math.cos(i * 1.1) * .11, .11 + i * .012, Math.sin(i * 1.7) * .11, .075, .02, .075, .2 * Math.sin(i), 0, .2 * Math.cos(i)); const g = new THREE.Group(); g.add(p.mesh({ line: .02 })); g.userData.kind = 'basket'; return g; }
// 해금(악사가 켠다)
export function haegeum() { const p = new Part(); p.add(G.cyl(1, 1, 10), P.woodL, 0, 0, 0, .07, .1, .07, Math.PI / 2).rod(P.woodD, 0, 0, 0, 0, .5, 0, .016, 6).rod(P.cotton, .1, .12, .05, -.12, .3, .05, .01, 5); return p.mesh({ line: .012 }); }

// ---------- 장터 짓기 ----------
// 돌려주는 것: { home, spots: {drum, seat, basket, musician}, kites }
export function market2(c, { portrait = true } = {}) {
  const w = portrait ? 1 : 1.55, spots = { home: [0, 2.5], drum: [-1.05 * w, -.7], musician: [1.2 * w, -2.2], basket: [1.25 * w, .7], seat: [-.95 * w, -4.0] };
  // 바닥: 다져진 흙마당과 밝은 길
  const gp = new Part(), r = rng(3);
  gp.add(G.disc(40), P.earth, 0, 0, -3, 46).add(G.disc(24), P.earthL, 0, .006, -1.5, 3.6 * w, 1, 5.6);
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 2 + r() * 9; gp.add(G.disc(8), r() > .5 ? P.earthD : P.earthL, Math.cos(a) * d * w, .008 + i * .0004, -3 + Math.sin(a) * d * .9, .3 + r() * .7, 1, .2 + r() * .4, 0, r() * 3); }
  const ground = gp.mesh({ shadow: false, lift: .12 }); c.live(ground);
  // 뒤쪽 풍경 한 덩어리
  const bg = new Part(), lamps = [];
  chailStall(bg, -2.55 * w, -6.6, .32, 0); thatchStall(bg, 2.5 * w, -6.9, -.3); chailStall(bg, 0, -9.6, 0, 1);
  mat(bg, 1.2 * w, -2.3, 1.7, 1.3, .25); mat(bg, -2.6 * w, -2.6, 1.4, 1.1, -.3);
  for (let i = 0; i < 5; i++) bg.add(G.lathe([[.0001, 0], [.16, 0], [.24, .12], [.25, .2], [.0001, .2]], 10), P.strawD, -2.6 * w + (i % 3 - 1) * .38, .05, -2.6 + (i > 2 ? .3 : -.1)).add(G.ball(8), [0x9fd08a, 0xf08a2c, 0xe0503c][i % 3], -2.6 * w + (i % 3 - 1) * .38, .27, -2.6 + (i > 2 ? .3 : -.1), .19, .1, .19); // 나물·과일 소쿠리
  for (const [x, z, s] of [[3.5, -3.6, 1.1], [4.1, -3.2, .8], [3.9, -4.3, .9], [-4.2, -4.6, 1], [-3.7, -5.1, .75]]) jar(bg, x * w, z, s, s > .95 ? P.jar : 0x7a4e3a); // 장독대
  jangseung(bg, 2.35 * w, -4.7, 2.2, -.35, P.red); jangseung(bg, 3.0 * w, -5.3, 1.9, -.5, P.blue); sotdae(bg, -2.3 * w, -5.2, 3.1, .6); sotdae(bg, -2.9 * w, -5.5, 2.5, -.4);
  // 청사초롱 줄: 장대에서 장대로
  const poles = [[-3.3 * w, -3.9], [0, -5.6], [3.3 * w, -3.9]], lines = [];
  for (const [x, z] of poles) bg.add(G.cyl(.8, 1, 8), P.woodD, x, 1.6, z, .06, 3.2, .06).add(G.ball(8), P.red, x, 3.25, z, .09);
  for (let k = 0; k < 2; k++) { const a = poles[k], b = poles[k + 1]; const pt = (t) => [a[0] + (b[0] - a[0]) * t, 3.1 - Math.sin(t * Math.PI) * .5, a[1] + (b[1] - a[1]) * t]; for (let i = 0; i < 10; i++) lines.push(...pt(i / 10), ...pt((i + 1) / 10)); for (let i = 1; i < 5; i++) { const q = pt(i / 5); lamps.push(chorong(bg, q[0], q[1] - .32, q[2], 1.25)); } }
  lamps.push(chorong(bg, -2.55 * w - 1.2, 1.75, -5.3, 1.1), chorong(bg, 2.5 * w + 1.2, 1.7, -5.7, 1.1));
  c.live(bg.mesh({ lift: .2 }));
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); const ln = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: INK })); ln.frustumCulled = false; c.live(ln); }
  { const pos = lamps.flat(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.5 * (portrait ? 2.2 : 3.4), map: glowTex(), color: 0xffc070, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); pts.frustumCulled = false; pts.userData.tick = (t) => { pts.material.opacity = .46 + Math.sin(t * 2.1) * .06; }; c.live(pts); }
  // 가마솥 김
  for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xfff6e8, transparent: true, depthWrite: false, fog: false })); const bx = 2.5 * w - .5 * Math.cos(.3), bz = -6.9 - .5 * Math.sin(.3); s.userData.tick = (t) => { const k = (t * .3 + i / 3) % 1; s.position.set(bx + Math.sin(k * 4 + i) * .15, 1 + k * 1.3, bz); s.scale.setScalar(.4 + k * .8); s.material.opacity = .4 * Math.sin(k * Math.PI); }; c.live(s); }
  // 연: 장터 위를 낮게 난다
  const kites = [[kite('shield'), -1.75 * w, 3.3, -4.4], [kite('ray'), 1.9 * w, 3.5, -5.6]].map(([k, x, y, z], i) => { k.position.set(x, y, z); k.rotation.set(-.5, i ? -.3 : .3, 0); k.userData.tick = (t) => { k.position.y = y + Math.sin(t * .9 + i * 2) * .18; k.position.x = x + Math.sin(t * .5 + i) * .25; k.rotation.z = Math.sin(t * 1.3 + i) * .14; }; c.live(k); return k; });
  c.light(0, 2.6, -3.5, 0xffb060, 10, 13); c.light(-1.5 * w, 2.2, .5, 0xffc080, 6, 9); c.light(2 * w, 2.2, -1, 0xffc080, 6, 9);
  return { spots, kites };
}
