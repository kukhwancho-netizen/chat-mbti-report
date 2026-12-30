// 펜 선 그림의 동물: 목 없이 머리로 이어지는 통통한 물방울 몸, 옆으로 넓적한 머리, 쉬면 똑바로 앉아 앞발을 배에 모은다.
// 뼈대와 움직임은 animals.js의 것을 그대로 쓰고 여기서는 덩어리만 짓는다. 동물을 늘리려면 QUOK에 한 칸만 더한다. 나머지 아홉은 zodiac-pen.js, 길에서 만나는 이들은 folk-pen.js에 있다. 없는 동물은 예전 몸으로 선다.
import { THREE } from './kit.js';
import { Part, G, INK } from './look.js';
import { INKU } from './pen.js';

/** 본보기 그림의 한 눈금. 앉은키(귀 빼고)가 90눈금 */
export const U = .0112;
export const LEG = 11 * U, HEAD_AT = 62 * U, SPREAD = { stand: [13, 3, 0], sit: [18.5, 14.2, 15] }; // 다리가 붙는 자리(눈금): 섰을 때와 앉았을 때

// ---------- 겉: 옆으로 돌린 몸의 앞면을 (x, y)로 읽어 무늬와 선을 그 위에 붙인다 ----------
const smooth = (pts, n) => new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(p[0] * U, p[1] * U))).getPoints(n).map((v) => [Math.max(v.x, .0001), v.y]);
/** 결의 촘촘함. 끝 장면의 방처럼 일곱이 작게 모이는 자리에서만 잠깐 낮춘다(room.js) */
export const FINE = { k: 1 };
const cut = (n, least) => (FINE.k === 1 ? n : Math.max(least, Math.round(n * FINE.k)));
export const surface = (pts, deep, n = 24) => { const prof = smooth(pts, n), wide = (y) => { for (let i = 1; i < prof.length; i++) if (y <= prof[i][1]) { const a = prof[i - 1], b = prof[i], k = (y - a[1]) / Math.max(1e-6, b[1] - a[1]); return a[0] + (b[0] - a[0]) * Math.max(0, k); } return .0001; };
  return { prof, deep, z: (x, y) => deep * Math.sqrt(Math.max(1e-6, wide(y) ** 2 - x * x)), geo: (d0, r0 = n, d = cut(d0, 12), r = cut(r0, 10)) => new THREE.LatheGeometry((r === n ? prof : smooth(pts, r)).map((p) => new THREE.Vector2(...p)), d).toNonIndexed() }; };
export const BODY = surface([[0, 0], [15, .2], [27, 4], [31, 13], [29.5, 22], [25.5, 31], [21, 39], [15, 47], [0, 52]], .84);
export const FACE = surface([[0, -28], [24, -26.8], [33.5, -20.5], [37.5, -8], [35, 6], [28.5, 17], [18, 25], [0, 28]], .84); // 머리 가운데가 0
export const ball = (a, b, c) => ({ z: (x, y) => c * U * Math.sqrt(Math.max(.002, 1 - (x / (a * U)) ** 2 - (y / (b * U)) ** 2)) });

const geoOf = (pos, nor) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g; };
/** 겉에서 볼록 나온 자리(주둥이). 가운데가 (cx, cy, cz), 반지름이 a·b·c 눈금 */
export const dome = (cx, cy, cz, a, b, c) => ({ R: [cx, cy, cz, a, b, c], z: (x, y) => (cz + c * Math.sqrt(Math.max(.002, 1 - ((x / U - cx) / a) ** 2 - ((y / U - cy) / b) ** 2))) * U });
const at = (S, x, y, o) => { const e = .004, z = S.z(x, y), n = new THREE.Vector3(-(S.z(x + e, y) - S.z(x - e, y)) / (2 * e), -(S.z(x, y + e) - S.z(x, y - e)) / (2 * e), 1).normalize(); return { p: [x + n.x * o, y + n.y * o, z + n.z * o], n: [n.x, n.y, n.z] }; };
/** 겉에 붙는 납작한 무늬. pts는 눈금으로 적은 테두리, o는 겉에서 뜬 만큼 */
export function decal(p, S, color, pts, o = .005, rings = 3) {
  rings = cut(rings, 1); fine(p); let A = 0; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; A += a[0] * b[1] - b[0] * a[1]; }); if (A < 0) pts = [...pts].reverse();
  const cx = pts.reduce((s, a) => s + a[0], 0) / pts.length, cy = pts.reduce((s, a) => s + a[1], 0) / pts.length, pos = [], nor = [], v = (i, r) => { const a = pts[i % pts.length], k = r / rings; return at(S, (cx + (a[0] - cx) * k) * U, (cy + (a[1] - cy) * k) * U, o); };
  const tri = (...q) => q.forEach((e) => { pos.push(...e.p); nor.push(...e.n); });
  for (let i = 0; i < pts.length; i++) for (let r = 0; r < rings; r++) { const a = v(i, r), b = v(i, r + 1), c = v(i + 1, r + 1), d = v(i + 1, r); tri(a, b, c); if (r) tri(a, c, d); }
  return p.add(geoOf(pos, nor), color);
}
export const oval = (x, y, a, b, rot = 0, n = 18) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, u = Math.cos(t) * a, v = Math.sin(t) * b; return [x + u * Math.cos(rot) - v * Math.sin(rot), y + u * Math.sin(rot) + v * Math.cos(rot)]; });
/** 겉을 따라 그은 펜 한 획 */
export function stroke(p, S, pts, w = .9, o = .009, n = 8) {
  fine(p); const c = new THREE.SplineCurve(pts.map((a) => new THREE.Vector2(...a))).getPoints(pts.length > 2 ? n : 3), L = [], R = []; c.forEach((q, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, k = w * .5 * (.55 + .45 * Math.sin(Math.PI * (i + .6) / (c.length + .2))), nx = -(b.y - a.y) / l * k, ny = (b.x - a.x) / l * k; L.push([q.x + nx, q.y + ny]); R.push([q.x - nx, q.y - ny]); });
  const pos = [], nor = []; for (let i = 1; i < c.length; i++) for (const [x, y] of [R[i - 1], R[i], L[i], R[i - 1], L[i], L[i - 1]]) { const e = at(S, x * U, y * U, o); pos.push(...e.p); nor.push(...e.n); }
  return p.add(geoOf(pos, nor), INK);
}
/** 굵기가 달라지는 폭신한 줄기(꼬리, 접힌 귀). pts·rad는 눈금 */
export function limb(p, color, pts, rad, { flat = 1, n = 14, d = 10 } = {}) {
  n = cut(n, 6); d = cut(d, 6);
  const cv = new THREE.CatmullRomCurve3(pts.map((a) => new THREE.Vector3(a[0] * U, a[1] * U, (a[2] || 0) * U))), pos = [], nor = [], ring = [];
  for (let i = 0; i <= n; i++) { const t = i / n, c = cv.getPoint(t), T = cv.getTangent(t), B = new THREE.Vector3(0, 0, 1).addScaledVector(T, -T.z).normalize(), N = new THREE.Vector3().crossVectors(B, T), f = t * (rad.length - 1), j = Math.min(rad.length - 2, Math.floor(f)), r = (rad[j] + (rad[j + 1] - rad[j]) * (f - j)) * U * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - .8) / .2) ** 2)) + .0004;
    ring.push(Array.from({ length: d }, (_, k) => { const a = k / d * Math.PI * 2, m = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a) * flat); return { p: c.clone().addScaledVector(m, r).toArray(), n: N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a) / flat).normalize().toArray() }; })); }
  for (let i = 1; i <= n; i++) for (let k = 0; k < d; k++) { const a = ring[i - 1][k], b = ring[i - 1][(k + 1) % d], c = ring[i][(k + 1) % d], e = ring[i][k]; for (const q of [a, b, c, a, c, e]) { pos.push(...q.p); nor.push(...q.n); } }
  return p.add(geoOf(pos, nor), color);
}
export const fine = (p) => { p.hull ??= p.pos.length / 3; return p; }; // 여기부터 뒤에 더하는 것은 가는 조각이라 먹선을 두르지 않는다
export const tuft = (p) => { fine(p); let a = [-3, 26.6]; for (const b of [[-1, 32], [1, 27.4], [5, 31.4], [4.6, 27]]) { p.rod(INK, a[0] * U, a[1] * U, 0, b[0] * U, b[1] * U, 0, .0042, 3); a = b; } }; // 정수리의 몇 올
export const both = (f) => { f(-1); f(1); };
export const muzzle = (p, c, y = -17.5, a = 17, b = 10) => decal(p, FACE, c, oval(0, y, a, b, 0, 24), .004, 4);
const NOSE = [[-4.6, -9], [0, -8.2], [4.6, -9], [4.2, -11], [1.2, -14], [0, -14.4], [-1.2, -14], [-4.2, -11]];

const GOLD = { fur: 0xffcb52, light: 0xffffff, belly: 0xfdf0d6, dark: 0xe6a04c };
// ---------- 동물마다 다른 것 ----------
// color: 털빛, face: 머리에 붙는 무늬, ear·tail: 덩어리, rest: 쉴 때 배에 안고 있는 것, tilt: 갸웃한 만큼, size: 다른 고장에서 물건을 가리지 않는 크기(귀가 길면 조금 작게), tongue: 웃을 때 내민 혀
export const QUOK = {
  // 개는 골든리트리버. 털은 늘 황금빛이고, 태어난 해의 빛깔은 목에 두른 천에만 쓴다
  dog: { tilt: .1, tongue: true, band: true, color: (C, name) => (typeof name === 'object' ? C : GOLD), // 길에서 만나는 강아지는 표의 옅은 털
    face(p, C) { muzzle(p, 0xfaeaca, -17.8, 21, 12.4); both((k) => decal(p, FACE, 0xf5e0b3, oval(k * 18.5, 6, 5.4, 3.1, k * .08), .004)); tuft(p); },
    ear(p, C, k) { limb(p, C.dark, [[k * -4, -1, 0], [k * 5, 0, 1], [k * 11.5, -9, 2], [k * 14.5, -22, 2], [k * 13.5, -35, 2]], [4, 6.6, 8.6, 9.6, 9.4, 7.4], { flat: .62, n: 18, d: 12 }); }, earAt: [23, 18.5, 4], // 머리 위쪽 모서리에서 접혀 바깥으로 벌어지며 눈 아래까지 늘어진 큰 귀
    body(p) { for (const [x, y] of [[-7, 13], [7, 13], [0, 9]]) stroke(p, BODY, [[x - 2.8, y + 1.5], [x, y - 1.2], [x + 2.8, y + 1.5]], .7, .016); },
    tail(p, C) { limb(p, C.fur, [[2, 7, -19], [22, 4, -27], [40, 8, -24], [48, 22, -19], [46, 38, -16], [40, 48, -14]], [6, 9, 12, 13, 12, 8], { flat: .8 }); } },
  rabbit: { size: .76, tilt: .08, color: (C) => C,
    face(p, C) { muzzle(p, C.light); tuft(p); },
    ear(p, C, k) { if (k < 0) { p.add(G.ball(16), C.fur, -1 * U, 26 * U, 0, 11 * U, 29.5 * U, 6.5 * U, 0, 0, .06); const S = { z: (x, y) => 6.5 * U * Math.sqrt(Math.max(.002, 1 - ((x + U) / (11 * U)) ** 2 - ((y - 26 * U) / (29.5 * U)) ** 2)) }; decal(p, S, 0xdba893, oval(-.6, 23, 5.6, 18, .06), .005); }
      else limb(p, C.fur, [[-1, -3], [2, 14], [8, 29], [18, 35], [27, 28], [30, 15]], [8.5, 9.5, 10, 9.5, 9, 7.5], { flat: .6, n: 18 }); }, earAt: [14.5, 21, 0], // 하나는 서고 하나는 접혔다
    tail(p) { p.add(G.ball(12), 0xffffff, 26 * U, 12 * U, -18 * U, 9 * U); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; p.add(G.ball(8), 0xffffff, (26 + Math.cos(a) * 7) * U, (12 + Math.sin(a) * 7) * U, -18 * U, 4.6 * U); } }, // 솜뭉치 꼬리
    rest(p) { p.add(new THREE.LatheGeometry([[0, -13], [2.4, -9], [5.6, 0], [6.6, 6], [5, 10], [0, 11]].map((a) => new THREE.Vector2(a[0] * U + .0001, a[1] * U)), 12).toNonIndexed(), 0xd9863f); fine(p); for (const [x, y] of [[-6, 19], [0, 21], [6, 18]]) p.rod(0x7f9a5a, 0, 10 * U, 0, x * U, y * U, 0, .012, 5); for (const [x, y] of [[-3, 3], [2, -2]]) p.rod(INK, (x - 1.8) * U, y * U, 6 * U, (x + 1.8) * U, (y - .4) * U, 6 * U, .004, 3); } }, // 당근
  // 뱀: 두 겹 똬리 위에 곧게 선 목과 둥근 머리
  snake: { size: .92, noPuff: true, beardAt: [0, -11.6, 16.4, .5], coil: true, tilt: .03, color: (C, name) => name === 'blue' ? { fur: 0xa3bd84, light: 0xfff4e2, dark: 0x6d8a55 } : C, // 「푸른」 뱀은 풀빛
    neckAt: .27, headAt: .54,
    base(p, C) { const T = (R, r, y, sy) => p.add(new THREE.TorusGeometry(R, r, 10, 28).toNonIndexed(), C.fur, 0, y, 0, 1, 1, sy, Math.PI / 2); T(.255, .125, .118, .94); p.add(G.disc(18), C.fur, 0, .2, 0, .25, 1, .25); T(.155, .108, .305, .9); p.add(G.disc(16), C.fur, 0, .38, 0, .15, 1, .15);
      fine(p); const ring = (R, r, y, a) => p.add(G.torus(.13, 10), INK, Math.sin(a) * (R + r + .003), y, Math.cos(a) * (R + r + .003), .023, .027, .02, 0, a); for (let i = 0; i < 11; i++) ring(.255, .125, .118, (i - 1.5) * .571); for (let i = 0; i < 6; i++) ring(.155, .108, .305, (i - .5) * 1.047); // 동그란 무늬
      let q = [.33, .06, .12]; for (const v of [[.47, .055, .12], [.56, .09, .11], [.6, .17, .1]]) { p.rod(C.fur, ...q, ...v, .016 * (1.5 - v[0]), 6); q = v; } }, // 가는 꼬리 끝
    neck(p, C) { p.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [.01, .15, .012], [-.008, .3, .012], [0, .5, 0]].map((a) => new THREE.Vector3(...a))), 14, .112, 12).toNonIndexed(), C.fur); },
    R: [.25, .188, .22], head(p, C) { p.add(G.ball(24), C.fur, 0, 0, 0, ...this.R); } },
};

const LINE = {}; // 굵기의 아래끝은 화면 높이에 견준 몫(uBold)이라 멀리 작게 서도 선이 남는다
/** 덩어리마다 두르는 먹선 테. 눈 쪽으로 조금 당겨 그려 배에 붙은 앞발이나 머리에 붙은 귀에도 선이 산다. 굵기는 고르지 않고 군데군데 끊긴다 */
export function inked(p, mesh) {
  const pull = p.thin ? '0.008' : '0.034'; // 얇은 조각(지느러미, 꽁지깃)은 덜 당긴다. 그러지 않으면 작게 설 때 먹이 앞면을 덮는다
  let LINE0 = LINE[pull]; if (!LINE0) { LINE0 = LINE[pull] = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide, fog: true }); LINE0.onBeforeCompile = (sh) => { sh.uniforms.uBold = INKU.uBold; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uBold;').replace('#include <begin_vertex>', 'float inkN = sin( position.x * 11.0 + position.y * 17.0 + 1.3 ) * sin( position.y * 9.0 - position.z * 13.0 + position.x * 5.0 ); float inkD = - ( modelViewMatrix * vec4( position, 1.0 ) ).z; vec3 transformed = position + normalize( normal ) * max( 0.0062, uBold.x * 2.0 * inkD / projectionMatrix[1][1] / length( modelMatrix[1].xyz ) ) * mix( smoothstep( -0.80, 0.45, inkN ), 1.0, uBold.y );').replace('#include <project_vertex>', '#include <project_vertex>\n\tmvPosition.z += ' + pull + '; gl_Position = projectionMatrix * mvPosition;'); }; LINE0.customProgramCacheKey = () => 'inked' + pull; }
  const all = mesh.geometry, own = p.own && all.attributes.aEdge; if (own) for (let i = 0; i < own.count; i++) own.setX(i, -60); /* 제 물감을 그대로 쓰는 털(pen.js) */ if (p.hull === 0) return mesh; /* 두를 덩어리가 없으면 그리는 횟수를 늘리지 않는다 */ const g = new THREE.BufferGeometry(); g.setAttribute('position', all.attributes.position); g.setAttribute('normal', all.attributes.normal); g.setDrawRange(0, p.hull ?? Infinity); g.boundingSphere = (all.computeBoundingSphere(), all.boundingSphere); g.boundingBox = (all.computeBoundingBox(), all.boundingBox); const o = new THREE.Mesh(g, LINE0); o.userData.outline = true; o.userData.live = true; o.castShadow = false; mesh.add(o); return mesh;
}
/** 머리에 붙는 얼굴. 돌려주는 update(k)가 기분에 맞춰 눈과 입을 바꾼다 */
export function faceOf(q, C, mk, old) {
  const g = new THREE.Group(), add = (f) => { const p = new Part(); f(p); const m = p.mesh({ lift: .5, shadow: false, receive: false }); g.add(m); return m; };
  if (q.coil) { const S = ball(q.R[0] / U, q.R[1] / U, q.R[2] / U), X = 9.8, Y = 1.5; g.eyes = add((p) => both((k) => decal(p, S, INK, oval(k * X, Y, 1.75, 2, 0, 12), .005, 2))); g.arcs = add((p) => both((k) => stroke(p, S, [[k * X - 2.6, Y - .8], [k * X, Y + 1.3], [k * X + 2.6, Y - .8]], .9)));
    add((p) => both((k) => decal(p, S, INK, oval(k * 1.5, -3.4, .6, .7, 0, 8), .005, 1))); g.smile = add((p) => stroke(p, S, [[-4.4, -6.2], [-1.6, -7.4], [1.6, -7.4], [4.4, -6.2]], .8, .009, 12)); g.sad = add((p) => stroke(p, S, [[-3.4, -7.8], [0, -6.4], [3.4, -7.8]], .8)); g.open = add((p) => decal(p, S, 0x9a4a40, oval(0, -7.6, 2.4, 1.9, 0, 12), .006, 2)); if (old) add((p) => both((k) => decal(p, S, 0xffffff, oval(k * X, 6.4, 4, 1.2, -k * .2), .008))); return g; }
  const F = q.plate || FACE, W = q.lips || F, X = q.eyeX || 17.5, Y = q.eyeY ?? -5.5, [ea, eb] = q.eyeR || [3.3, 3.7], bow = (p, d) => both((k) => stroke(p, F, [[k * X - 4, Y - 1.4 * d], [k * X, Y + 1.9 * d], [k * X + 4, Y - 1.4 * d]], 1.2)); // 넓고 낮은 자리의 까만 눈, 흰 점 하나
  g.eyes = add((p) => both((k) => { decal(p, F, INK, oval(k * X, Y, ea, eb, 0, 18), .006, 2); if (!q.dim) decal(p, F, 0xffffff, oval(k * X + ea / 3, Y + eb * .38, ea * .35, eb * .34, 0, 10), .011, 1); })); g.arcs = add((p) => bow(p, 1)); if (q.calm === 'nap') g.naps = add((p) => bow(p, -1));
  if (q.beak) { q.beak(g, add); g.smile = g.sad = new THREE.Group(); }
  else {
  if (q.nose) add(q.nose); else if (q.nose !== null) add((p) => { decal(p, F, INK, NOSE, .007, 2); stroke(p, F, [[0, -14.6], [0, -17]], .55); });
  const M = q.lipY ?? -17.2, w = q.lipW || 1; g.smile = add((p) => { stroke(p, W, [[-7.4 * w, 1.4], [-4.4 * w, -2], [0, -3.2], [4.4 * w, -2], [7.4 * w, 1.4]].map(([x, y]) => [x, y + M]), 1.0, .010, 14); both((k) => stroke(p, W, [[k * (7.4 * w - 1), M + 2.8], [k * (7.4 * w + 1), M + 1.7], [k * (7.4 * w + 1.2), M - .7]], .7, .010)); if (q.fang) q.fang(p, W, M); }); // 올라간 입꼬리가 볼을 누른다
  g.sad = add((p) => stroke(p, W, [[-4.4, M - 3], [0, M - .8], [4.4, M - 3]], 1.0));
  g.open = add((p) => { decal(p, W, 0x9a4a40, oval(0, M - (q.lips ? 2 : 3.6), 4.3, q.lips ? 2.6 : 3.4, 0, 16), .007, 2); }); if (q.tongue && !old) g.tongue = add((p) => { const e = [[-3.3, M - 2.8], [3.3, M - 2.8], [3.2, M - 6.4], [1.4, M - 8.4], [-1.4, M - 8.4], [-3.2, M - 6.4]]; decal(p, FACE, 0xd98a7c, e, .008, 2); stroke(p, FACE, [e[1], e[2], e[3], e[4], e[5], e[0]], .6, .012, 12); });
  }
  if (old) add((p) => { both((k) => decal(p, F, 0xffffff, oval(k * X, Y + (q.browUp || 8.5), 6 * (q.browW || 1), 1.9, -k * .16), .010)); });
  return g;
}
/** 기분 → 눈과 입. happy 웃음, shut 감음, sad 0~1, open 벌린 만큼 0~1 */
export function setFace(g, { happy, shut, sad, open, wow, dozy }) {
  const line = happy || shut || dozy, nap = line && !happy && !!g.naps; if (g.naps) g.naps.visible = nap; g.arcs.visible = line && !nap; g.eyes.visible = !line; const talk = open > .18; g.open.visible = talk; const low = sad > .5; g.smile.visible = !low; if (g.sad) g.sad.visible = low; if (g.tongue) g.tongue.visible = !low && !talk && !shut && wow < .4;
}
/** 다리 하나: 발은 둥글고 짧다. 붙는 자리(위)가 0 */
export function legOf(C, k, q) { if (q && q.leg) { const p = new Part(); q.leg(p, C, k); return p; } const p = new Part(), S = ball(9.2, 6.6, 8.5), y = -(LEG / U + SPREAD.stand[1] - 6.4), T = { z: (x, v) => S.z(x, v - y * U) + 5 * U }; p.rod(C.fur, 0, 1 * U, 0, 0, (y + 1) * U, 3 * U, 5.6 * U, q && q.lite ? 8 : 10).add(G.ball(q && q.lite ? 12 : 16), C.foot ?? C.fur, 0, y * U, 5 * U, 9.2 * U, 6.6 * U, 8.5 * U); if (!(q && q.hoof)) for (const x of [-2.3, 2.3]) stroke(p, T, [[x, y - 4], [x, y - .4]], .6, .007); return p; }
export function armOf(C, k, q) { const p = new Part(); if (q && q.arm) { q.arm(p, C, k); return p; } limb(p, C.fur, [[0, 3, -3], [0, -4, 0], [0, -12, 1], [0, -21.5, 1]], [5, 6.2, 5.8, 6], { n: q && q.lite ? 9 : 12, d: q && q.lite ? 8 : 10 }); const H = { z: (x, y) => 1 * U + 5.6 * U * Math.sqrt(Math.max(.05, 1 - (x / (6 * U)) ** 2)) }; stroke(p, H, [[0, -20.6], [0, -17.4]], .6, .005); return p; }
export function torsoOf(q, C) { const p = new Part(); if (q.torso) { q.torso(p, C); return p; } p.add(BODY.geo(q.lite ? q.lite - 2 : 30, q.rows), C.fur, 0, 0, 0, 1, 1, BODY.deep); decal(p, BODY, C.belly ?? C.light, [[-11, 41], [-16, 31], [-18, 20], [-17, 9], [-9, 4.5], [0, 3.4], [9, 4.5], [17, 9], [18, 20], [16, 31], [11, 41], [0, 43]], .011, 8); if (q.body) q.body(p, C); return p; }
export function headOf(q, C) { const p = new Part(); if (!q.bare) p.add(FACE.geo(q.lite || 32, q.rows), C.fur, 0, 0, 0, 1, 1, FACE.deep); q.face(p, C); return p; }
/** 백발: 정수리의 흰 머리 한 줌(갈기나 볏이 있으면 없이)과 턱의 흰 수염 */
export function greyOf(q) { const p = Object.assign(new Part(), { thin: true }), [x, y, z, k] = q.beardAt || [0, (q.lipY ?? -17.2) - 6.8, 25.4, 1]; if (!q.noPuff) for (const [a, b, c, r] of [[-5, 26.6, 9, 5.4], [4.6, 26.8, 9, 5.2], [0, 29.4, 6, 5.6]]) p.add(G.ball(10), 0xfffdf8, a * U, b * U, c * U, r * 1.15 * U, r * U, r * U);
  p.add(new THREE.LatheGeometry([[0, -19], [2.2, -16.4], [6, -9], [8.6, -3], [8, 1.4], [0, 2.6]].map((a) => new THREE.Vector2(a[0] * k * U + .0001, a[1] * k * U)), 12).toNonIndexed(), 0xfffdf8, x * U, y * U, z * U, 1, 1, .62, -.12); fine(p); for (const s of [-1, 0, 1]) p.rod(INK, (x + s * 3 * k) * U, (y - 3 * k) * U, (z + 5.2 * k) * U, (x + s * 1.4 * k) * U, (y - (11 - Math.abs(s) * 2) * k) * U, (z + 4.4 * k) * U, .0036, 3); return p; }
/** 목에 두른 천: 태어난 해의 빛깔을 여기에만 */
export function bandOf(c) { const p = fine(new Part()); p.add(new THREE.TorusGeometry(1, .1, 6, 26).toNonIndexed(), c, 0, 34.5 * U, 0, 25.2 * U, 21.5 * U, .3, Math.PI / 2).add(G.ball(8), c, 13 * U, 33 * U, 18.5 * U, 3.2 * U).rod(c, 13 * U, 33 * U, 19 * U, 16 * U, 25 * U, 21 * U, 2.3 * U, 6); return p; }
