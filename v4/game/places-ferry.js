// 다섯째 세계 「되묻는 강」의 무대. 별이 물처럼 흐르고, 강이 휘어져 하늘로 올라간다. 부르는 표는 worlds.js.
// 물음마다 강이 다르게 흐른다: 하늘로 굽이치는 강 / 내가 탄 배 안 / 별을 당기는 엉킨 줄 / 둘로 갈린 물길 / 편지가 거슬러 오는 강 / 맴도는 물살 / 물에 선 나.
// 하늘과 소품은 worlds.js가 먼저 걸어 둔다. 두 세계가 함께 쓰는 도구는 places-stairs.js에 있다.
import { THREE, rng } from './kit.js';
import { Part, G } from './look.js';
import { put, lit, two } from './places-pen.js';
import { thread } from './places-forest.js';
import { hero } from './cast.js';
import { PAPER } from './pen.js';
import { surf, soil, view, cloud, star, glowAt, wellOn, tube, drift } from './places-stairs.js';
import { tintOf } from './tints.js';
import { paperBoat } from './props-ferry.js';

/** 별이 많은 남빛 하늘, 그믐달 하나 */
export const TINT = { top: 0x3a50b0, stars: .95, phase: .08, discPos: [.14, .16, -1], discSize: .034, ui: '112,142,206' };

const WATER = 0xc6dce6, DEEP = 0x9cc0d2, BANK = 0x7fa6b8, WOOD = 0xc9a47c, WOOD_D = 0xa9764c, GOLD = 0xffd070, REED = 0x86a878;
const V = (a) => new THREE.Vector3(...a);

// ---------- 별이 흐르는 강 ----------
/** 강 한 줄기. pts는 [x, y, z, 너비]…. 땅에서는 눕고 하늘에서는 이쪽을 본다. 돌려주는 at(u, v)는 물 위의 자리(v는 -1~1) */
function river(c, p, q, pts, { seed = 1, n = 60, flow = 5, stars = 16, run = 5, s = .17, col = WATER, face = 3, seg = 16 } = {}) {
  const C = new THREE.CatmullRomCurve3(pts.map((a) => V(a)), false, 'centripetal'), W = (u) => { const k = Math.min(.9999, Math.max(0, u)) * (pts.length - 1), i = Math.floor(k), f = k - i; return pts[i][3] + (pts[i + 1][3] - pts[i][3]) * f * f * (3 - 2 * f); }, r = rng(seed * 17 + 3);
  const at = (u, v, lift = 0) => { const uu = Math.min(1, Math.max(0, u)), o = C.getPoint(uu), t = C.getTangent(uu), k = Math.min(1, Math.max(0, o.y / face)), nn = new THREE.Vector3(0, 1 - k, .05 + k).normalize(), x = t.clone().cross(nn); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize(); const w = W(uu) / 2 * (1 + Math.sin(uu * 21 + seed + (v > 0 ? 2 : 0)) * .05); return o.addScaledVector(x, v * w).addScaledVector(nn, lift).toArray(); };
  p.add(surf((u, v) => at(u, v), 0, 1, -1, 1, n, 4), col);
  for (let i = 0; i < flow; i++) { const v = -.72 + i / Math.max(1, flow - 1) * 1.44, a = r() * .5, len = .28 + r() * .4; for (const o of [0, .52]) { const l = []; for (let k = 0; k <= seg; k++) l.push(at(Math.min(1, a + o + len * k / seg * .8), v + Math.sin(k / seg * 11 + i) * .05, .03)); thread(p, l, .016, 0x6f9ab0); } } // 물결
  for (let i = 0; i < stars; i++) star(q, ...at((i + r() * .8) / stars, (r() - .5) * 1.5, .12), s * (.55 + r() * .8), r() * 2, GOLD);
  for (let i = 0; i < run; i++) { const m = new Part(); star(m, 0, 0, 0, s * 1.5, 0, GOLD); const g = lit(m), v = (r() - .5) * 1.2, o = i / run; g.userData.tick = (t) => { const u = (t * .035 + o) % 1; g.position.set(...at(u, v, .16)); g.rotation.z = t * .5 + i; g.scale.setScalar(Math.min(1, u * 8, (1 - u) * 8) + .001); }; drift(c, g); } // 떠내려가는 별
  return at;
}
/** 물가의 갈대 몇 줄기 */
function reeds(p, x, z, n = 5, h = 1.5, seed = 1) { const r = rng(seed); for (let i = 0; i < n; i++) { const a = (r() - .5) * .5, H = h * (.7 + r() * .5), X = x + (r() - .5) * .7, Z = z + (r() - .5) * .3; thread(p, [[X, 0, Z], [X + a * .4, H * .6, Z], [X + a, H, Z]], .018, REED); p.add(G.ball(8), WOOD, X + a, H + .1, Z, .055, .2, .055, 0, 0, -a * .5); } }
const pebbles = (p, list) => { for (const [x, z, s] of list) p.add(G.ball(10), 0xd5dfe2, x, s * .22, z, s, s * .5, s * .8); };
const paint = (c, p, o = {}) => put(c, p.mesh({ shadow: false, lift: .24, side: THREE.DoubleSide, ...o }));

const SET = {
  // 빈 나루: 굽이치는 강이 하늘로 올라가고, 강가에 빈 배 하나
  ferry_empty(c, T) {
    const { S } = c; S.center_far.set(T ? .95 : 1.6, 0, -6.6); c.hooks.noPath = true; soil(c, { col: BANK, seed: 4, z: -2, tufts: 0 }); const p = new Part(), q = new Part(), k = T ? 1 : 1.25, h = T ? 1 : .72;
    river(c, p, q, [[6 * k, .03, -6.2, 2.6], [1.2, .04, -7.6, 2.9], [-3.6 * k, .3, -11.5, 2.7], [-3.8 * k, 3.6 * h, -15, 2.3], [.6 * k, 6.2 * h, -16.5, 1.9], [3.6 * k, 8.8 * h, -17.5, 1.5], [2.2 * k, 11.6 * h, -18.5, 1.0], [-1.4 * k, 13.4 * h, -19.5, .55], [-2.6 * k, 15 * h, -20.5, .16]], { seed: 2, stars: 24, run: 7 });
    paint(c, p); put(c, lit(q)); const g = new Part(); reeds(g, T ? -2.6 : -5.2, -3.4, 6, 2.0, 3); reeds(g, T ? 3.0 : 6.2, -4.6, 5, 1.7, 7); pebbles(g, [[-2.9, -2.2, .3], [3.1, -2.4, .26], [2.7, -2.0, .16]]); // 나루의 널
    for (let i = 0; i < 7; i++) g.add(G.rbox(1.25, .07, .3, .02), i % 2 ? WOOD : 0xd6b48c, S.center_far.x - (T ? .55 : .4) + i * .06, .1, -3.6 - i * .34, 1, 1, 1, 0, .05 * (i % 3 - 1), 0); c.live(g.mesh({ lift: .22, shadow: false }));
    view(c, { ly: 4.3, up: 2.6, back: 6.6, sun: [-.13, .3, .034] }, { ly: 3.0, up: 2.0, back: 5.4, sun: [-.36, .3, .034] }, [-1.4, 0, .6]);
  },
  // 내가 탄 배 안. 뱃머리가 높이 말려 있고 등불이 매달렸다. 앞으로 강이 하늘까지 곧게 이어진다
  ferry_oars(c, T) {
    const { S } = c, W = T ? 2.25 : 4.4, Z1 = -8.4, zz = (u) => 5 + (Z1 - 5) * u, half = (u) => W * Math.pow(Math.max(0, 1 - Math.pow(u, 2.6)), .62) + .06; S.left_far.set(T ? -1.15 : -2.2, 0, T ? -3.4 : -2.2); S.right_near.set(T ? 1.1 : 2.2, 0, T ? -1.6 : -.4); S.center_far.set(0, 0, -7.2); c.hooks.noPath = true;
    const p = new Part(); p.add(surf((u, v) => [v * half(u), Math.max(0, u - .8) * 1.2, zz(u)], 0, 1, -1, 1, 26, 4), WOOD); for (const v of [-.66, -.33, 0, .33, .66]) thread(p, Array.from({ length: 13 }, (_, i) => { const u = i / 12 * .96; return [v * half(u), Math.max(0, u - .8) * 1.2 + .012, zz(u)]; }), .009); // 널 바닥
    for (const s of [-1, 1]) { const rim = (u) => .5 + Math.pow(u, 5) * 2.3; p.add(surf((u, v) => [s * (half(u) + v * .2), rim(u) * v, zz(u)], 0, 1, 0, 1, 26, 2), 0xb98a5e); let a = null; for (let i = 0; i <= 18; i++) { const u = i / 18, b = [s * (half(u) + .2), rim(u), zz(u)]; if (a) p.rod(0xd6b48c, ...a, ...b, .085, 7); a = b; } } // 뱃전
    let a = null; for (const b of [[0, 2.6, -8.35, .2], [0, 3.6, -8.75, .19], [0, 4.6, -8.7, .17], [.1, 5.4, -8.35, .15], [.45, 5.85, -8.1, .13], [.85, 5.7, -8.0, .11], [.95, 5.3, -8.0, .1]]) { if (a) p.rod(0xd6b48c, a[0], a[1], a[2], b[0], b[1], b[2], b[3], 9); a = b; } p.add(G.ball(12), WOOD_D, .9, 5.2, -8, .17); for (const z of [-4.6]) p.add(G.rbox(half((5 - z) / (5 - Z1)) * 2 + .2, .09, .5, .03), 0xd6b48c, 0, .42, z); c.live(p.mesh({ lift: .21, shadow: false, side: THREE.DoubleSide }));
    const w = new Part(), q = new Part(); w.add(new THREE.RingGeometry(.1, 60, 48, 8).rotateX(-Math.PI / 2).toNonIndexed(), WATER, 0, -.55, 0); const r = rng(5); for (let i = 0; i < 18; i++) { const s = i % 2 ? 1 : -1, x = s * (W + .8 + r() * (T ? 2.4 : 8)), z = 2 - r() * 13, l = .5 + r(); thread(w, [[x - l, -.52, z], [x - l * .3, -.5, z + .08], [x + l * .3, -.52, z - .05], [x + l, -.5, z]], .013, 0x6f9ab0); star(q, x + r(), -.4, z - .6, .12 + r() * .08, r() * 2); }
    river(c, w, q, [[0, -.4, -12, 7], [.4, .6, -17, 5.6], [-1.2, 4 * (T ? 1 : .8), -20, 3.6], [1.0, 8 * (T ? 1 : .76), -22, 2.2], [-.3, 12 * (T ? 1 : .74), -24, 1.1], [.5, 15.5 * (T ? 1 : .72), -26, .3]], { seed: 6, stars: 16, run: 5 }); paint(c, w); put(c, lit(q));
    view(c, { ly: 3.5, up: 3.4, back: 5.6, sun: [.14, .27, .034] }, { ly: 2.6, up: 2.8, back: 5.0, sun: [.36, .3, .034] }, [0, 0, 1.4]);
  },
  // 묵은 매듭: 엉킨 줄 뭉치 끝이 별 하나를 붙들고 있다. 강은 멀리 낮게 지난다
  ferry_knot(c, T) {
    const { S } = c; S.left_near.set(T ? -1.35 : -2.6, 0, T ? -3.4 : -1.6); S.right_near.set(T ? 1.5 : 2.5, 0, T ? -1.0 : .3); S.center_far.set(T ? .85 : 1.0, 0, -7.4); c.hooks.noPath = true; soil(c, { col: BANK, seed: 7, z: -2, tufts: 0 }); const p = new Part(), q = new Part();
    river(c, p, q, [[-16, .03, -9.6, 1.6], [-5, .04, -8.8, 2.0], [2, .04, -10.4, 2.2], [9, .06, -11.5, 2.2], [18, .06, -10, 2]], { seed: 8, stars: 14, run: 4 }); paint(c, p);
    // 매듭에서 별까지 감아 올라가는 굵은 줄
    const g = new Part(), H = T ? 11.4 : 8.2, x0 = S.left_near.x, z0 = S.left_near.z - .3, pts = [], base = (u) => [x0 + .2 + u * (T ? 2.9 : 5.2) + Math.sin(u * 9) * (.8 - u * .5) * (T ? 1 : 1.3), 2.0 + u * (H - 2.0), z0 - 2 - u * 8]; for (let i = 0; i <= 54; i++) { const u = i / 54, on = Math.min(1, Math.max(0, (u - .36) / .28)), k = u < .36 ? u / .72 : u > .64 ? .5 + (u - .64) / .72 : .5, a = on * 6.2832, o = base(k); pts.push([o[0] + Math.sin(a) * .85, o[1] + (1 - Math.cos(a)) * .85 * (on > 0 && on < 1 ? 1 : 0), o[2] + on * .3 - (on === 1 ? .3 : 0)]); } // 중간에 한 번 고리를 짓는다
    tube(g, pts, .15, 0xd9b98a, 8); for (let i = 1; i < 54; i += 2) { const [x, y, z] = pts[i]; thread(g, [[x - .13, y - .05, z + .12], [x + .13, y + .07, z + .12]], .012); }
    const e = pts[54]; c.live(g.mesh({ lift: .22, shadow: false })); star(q, e[0] + .1, e[1] + 1.25, e[2], 1.5, .18); put(c, lit(q)); glowAt(c, e[0] + .1, e[1] + 1.25, e[2] + .4, 7, .95); const f = new Part(); reeds(f, T ? 2.9 : 6, -4, 5, 1.8, 4); pebbles(f, [[2.7, -2.6, .3], [-2.9, -.8, .22]]); c.live(f.mesh({ lift: .22, shadow: false }));
    view(c, { ly: 4.3, up: 1.2, back: 6.6, dx: -1.1, sun: [-.13, .33, .03] }, { ly: 3.1, up: 1.3, back: 5.4, dx: -1.4, sun: [-.34, .32, .03] }, [2.2, 0, -.8]);
  },
  // 물길이 둘로 갈려 하늘로 간다. 끝마다 불 켜진 데가 하나씩
  ferry_lights(c, T) {
    const { S } = c; S.left_far.set(T ? -2.0 : -3.3, 0, T ? -5.2 : -4.0); S.right_near.set(T ? 1.4 : 2.4, 0, T ? -1.6 : -.2); S.center_near.set(T ? -.2 : -.2, 0, T ? -3.6 : -2.2); c.hooks.noPath = true; soil(c, { col: BANK, seed: 10, z: -2, tufts: 0 }); const p = new Part(), q = new Part(), k = T ? 1 : 1.9, h = T ? 1 : .74;
    const fork = [[0, .03, -6.4, 2.6], [.1, .08, -9.4, 2.4], [0, 1.6, -13, 2.0]]; river(c, p, q, [...fork, [-1.6 * k, 4.6 * h, -15.5, 1.5], [-3.7 * k, 7.4 * h, -17, 1.15], [-3.1 * k, 10 * h, -18, .8], [-2.4 * k, 11.8 * h, -19, .36]], { seed: 3, stars: 17, run: 2, flow: 4 }); river(c, p, q, [[0, .02, -6.4, 2.5], [0, .06, -9.4, 2.3], [.1, 1.5, -13.05, 1.9], [1.8 * k, 4.2 * h, -15.6, 1.5], [2.7 * k, 6.6 * h, -17, 1.15], [4.0 * k, 8.4 * h, -18, .8], [3.7 * k, 9.9 * h, -19, .36]], { seed: 9, stars: 16, run: 2, flow: 4 });
    for (const [x, y, z, s, n] of [[-2.4 * k, 11.9 * h, -19, 1, 1], [3.7 * k, 10 * h, -19, .85, 2]]) { cloud(p, x, y, z, 1.1 * s, 4 + n, 4); if (n > 1) { for (const [d, w] of [[-.42, .8], [.4, 1.05]]) p.add(G.rbox(.62, w, .5, .05), PAPER, x + d, y + .8 + w / 2, z + .1).add(G.cone(4), 0xb8553c, x + d, y + 1.05 + w, z + .1, .56, .5, .5, 0, .785, 0); for (const [d, w] of [[-.42, .8], [.4, 1.05]]) q.add(G.rbox(.2, .26, .05, .02), GOLD, x + d, y + .8 + w * .55, z + .37); } else { p.rod(WOOD, x, y + .6, z, x + .05, y + 2.1, z, .07, 6).add(G.half(12), 0xb8553c, x + .05, y + 2.6, z, .42, .3, .42).add(G.cyl(1, 1, 12), 0xb8553c, x + .05, y + 1.98, z, .34, .1, .34); q.add(G.ball(12), GOLD, x + .05, y + 2.32, z, .3, .38, .3); } glowAt(c, x, y + 1.9, z + .7, 4.4 * s, .95); }
    paint(c, p); put(c, lit(q)); const f = new Part(); reeds(f, T ? -2.9 : -6, -2.6, 4, 1.4, 4); reeds(f, T ? 2.8 : 6, -4.6, 5, 1.7, 8); c.live(f.mesh({ lift: .22, shadow: false }));
    view(c, { ly: 4.4, up: 2.2, back: 6.8, sun: [.02, .35, .026] }, { ly: 3.2, up: 1.9, back: 5.5, sun: [0, .3, .026] }, [0, 0, 1.4]);
  },
  // 안개 낀 물을 거슬러 종이배로 접은 편지들이 온다. 강은 옆으로 비스듬히 오른다
  ferry_letter(c, T) {
    const { S } = c; S.left_near.set(T ? -1.3 : -2.4, 0, T ? -2.6 : -1.2); S.right_near.set(T ? .35 : .4, 0, T ? -1.4 : .2); S.right_far.set(T ? 2.0 : 3.1, 0, -5.8); c.hooks.noPath = true; soil(c, { col: BANK, seed: 13, z: -2, tufts: 0 }); const p = new Part(), q = new Part(), h = T ? 1 : .74, k = T ? 1 : 1.9;
    const at = river(c, p, q, [[-8 * k, .04, -6.6, 2.6], [-2.6 * k, .05, -7.6, 2.8], [1.6 * k, .7, -11, 2.7], [4.0 * k, 3.4 * h, -14, 2.4], [2.6 * k, 6.6 * h, -15.5, 2.0], [-1.6 * k, 8.6 * h, -16.5, 1.6], [-3.8 * k, 11 * h, -17.5, 1.1], [-3.0 * k, 13.6 * h, -18.5, .4]], { seed: 5, stars: 15, run: 3 }); paint(c, p); put(c, lit(q));
    for (let i = 0; i < 6; i++) { const b = paperBoat(i), o = i / 6, s = 1.5 - i % 3 * .2; b.userData.tick = (t) => { const u = .93 - ((t * .012 + o) % 1) * .82, a = at(u, Math.sin(i * 2.4) * .35, .1), n = at(u - .01, Math.sin(i * 2.4) * .35, .1); b.position.set(...a); b.rotation.set(.12, a[0] > n[0] ? Math.PI : 0, Math.sin(t * 1.3 + i) * .08); b.scale.setScalar(s); }; drift(c, b); }
    const m = new Part(); cloud(m, T ? 3.6 : 9, 1.6, -13, 1.2, 4); cloud(m, T ? -3.2 : -8, 3.6 * h, -16, 1.3, 7); cloud(m, T ? 1.0 : 2, 5.0 * h, -18, 1.1, 9, 3); put(c, m.mesh({ shadow: false, lift: .3 })); const f = new Part(); reeds(f, T ? 2.9 : 6.2, -3.4, 5, 1.7, 5); c.live(f.mesh({ lift: .22, shadow: false }));
    view(c, { ly: 4.2, up: 2.0, back: 6.6, dx: 1.0, sun: [.13, .3, .036] }, { ly: 3.0, up: 1.8, back: 5.4, dx: 1.2, sun: [.36, .3, .036] }, [-1.6, 0, .8]);
  },
  // 물살이 한 군데로 맴돌며 솟는다. 가장자리는 얌전하고 가운데만 빠르다
  ferry_warning(c, T) {
    const { S } = c; S.left_far.set(T ? -1.3 : -2.6, 0, -6.2); S.right_far.set(T ? 2.0 : 3.4, 0, -5.6); S.right_near.set(T ? .5 : 1.0, 0, T ? -1.8 : -.4); c.hooks.noPath = true; soil(c, { col: BANK, seed: 16, z: -2, tufts: 0 }); const p = new Part(), q = new Part(), cx = T ? -.1 : 0, cy = T ? 8.4 : 6.1, R = T ? 4.0 : 3.6, sp = [];
    sp.push([T ? 7 : 12, .03, -6.4, 2.6], [1.5, .05, -8, 3.0], [T ? -3.4 : -5, .5, -12, 2.6]); for (let i = 0; i <= 30; i++) { const u = i / 30, a = Math.PI * 1.12 - u * 11.4, d = R * (1 - u * .9); sp.push([cx + Math.cos(a) * d * (T ? 1 : 1.35), cy + Math.sin(a) * d, -16 - u * 1.2, 1.75 * (1 - u * .78)]); } river(c, p, q, sp, { seed: 12, n: 150, seg: 40, stars: 26, run: 9, flow: 4 }); paint(c, p); put(c, lit(q));
    const m = new Part(); for (let i = 0; i < 9; i++) { const a = i * .7; star(m, cx + Math.cos(a) * (R + 1.0) * (T ? .92 : 1.5), cy + Math.sin(a) * (R + 1.2), -15, .13 + (i % 3) * .06, i); } const g = lit(m); put(c, g); const f = new Part(); reeds(f, T ? 2.9 : 6, -3.4, 6, 1.9, 6); reeds(f, T ? -2.8 : -5.8, -2.6, 4, 1.4, 9); pebbles(f, [[-2.4, -1.6, .3], [-2.0, -1.4, .18]]); c.live(f.mesh({ lift: .22, shadow: false }));
    view(c, { ly: 4.2, up: 1.4, back: 6.6, dx: .8, sun: [.14, .38, .024] }, { ly: 3.0, up: 1.4, back: 5.4, dx: 1, sun: [.38, .3, .03] }, [2.4, 0, .4]);
  },
  // 강이 가만히 서서 거울이 되었다. 그 안에 커다란 내가 앉아 이쪽을 본다
  ferry_mirror(c, T) {
    const { S } = c; S.left_far.set(T ? -.95 : -2.0, 0, -5.8); S.right_far.set(T ? 2.35 : 3.8, 0, -5.4); S.right_near.set(T ? .95 : 1.5, 0, T ? -1.5 : 0); c.hooks.noPath = true; soil(c, { col: BANK, seed: 19, z: -2, tufts: 0 }); const p = new Part(), q = new Part(), h = T ? 1 : .78, X = T ? -.75 : -1.9, zf = -10.6, H = 8.2 * h, Wd = 3.0 * h;
    river(c, p, q, [[X - .4, .02, -5.2, 3.2], [X, .03, -8.2, 4.4], [X, .1, -10.8, 5.4]], { seed: 4, n: 20, flow: 0, stars: 6, run: 0 }); // 선 물: 아래가 넓고 위로 갈수록 가늘어져 하늘로 이어진다
    const wd = (v) => Wd * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, .16 + v * .84))), .5) * (1 + Math.sin(v * 17) * .02), pane = (u, v) => [X + u * wd(v), v * H, zf - .3 + Math.abs(u) * .12]; p.add(surf(pane, -1, 1, 0, .985, 10, 24), DEEP); for (const s of [-1, 1]) for (const k of [.9, .78]) thread(p, Array.from({ length: 18 }, (_, i) => { const a = pane(s * k, .04 + i / 17 * .88); return [a[0], a[1], a[2] + .05]; }), .016, 0x6f9ab0);
    river(c, p, q, [[X, H * .96, zf - .4, 1.5], [X + 1.2, H + 1.6 * h, zf - 3, 1.3], [X + 3.6, H + 2.6 * h, zf - 5, 1.0], [X + 4.6, H + 5 * h, zf - 7, .6], [X + 3.2, H + 7.4 * h, zf - 9, .2]], { seed: 7, stars: 12, run: 2, n: 40, face: 1 }); for (let i = 0; i < 12; i++) { const a = i * 2.4, u = Math.cos(a) * .74, v = .5 + Math.sin(a) * .4, b = pane(u, v); star(q, b[0], b[1], b[2] + .1, .11 + (i % 3) * .05, i); } paint(c, p); put(c, lit(q));
    const f = new Part(); reeds(f, T ? 2.9 : 5.8, -3.2, 5, 1.7, 5); reeds(f, T ? -2.8 : -5.6, -3.4, 5, 1.6, 8); c.live(f.mesh({ lift: .22, shadow: false }));
    c.hooks.dress = ({ st, scene }) => { if (scene && scene.kind && scene.kind !== 'choice') return; const me = hero({ age: 46 }); me.root.scale.multiplyScalar(4.6 * h); me.root.position.set(X, .7, zf + .1); me.root.traverse((o) => { o.userData.noBlock = true; }); st.addActor(me); me.face(X * .2, 14); me.lookAt(new THREE.Vector3(.4, 3.2, 14)); const up = me.update; me.root.traverse((o) => { if (o.isMesh) o.castShadow = false; }); const sx = me.root.scale.x, sy = me.root.scale.y; let t = 0; me.update = (dt, ...o) => { t += dt; up(dt, ...o); me.root.scale.x = sx * (1 + Math.sin(t * 1.1) * .018); me.root.scale.y = sy * (1 + Math.cos(t * 1.1) * .012); }; me.feel && me.feel('smile', 9999); };
    view(c, { ly: 4.3, up: 1.3, back: 6.6, dx: .9, sun: [.12, .3, .03] }, { ly: 3.1, up: 1.4, back: 5.4, dx: 1.2, sun: [.34, .3, .034] }, [2.2, 0, .6]);
  },
};
/** 만남: 떠나는 물가. 물에 비친 나는 강 쪽에 그대로 있고, 강은 그 뒤에서 하늘로 오른다 */
function meetStage(c, T) {
  const f = c.spec.meet ? c.spec.meet.flip : 1, z0 = c.S.center_near.z - .2, p = new Part(), q = new Part(), k = T ? 1 : 1.7; c.hooks.mood = { ...c.hooks.mood, discSize: .03, discPos: [-f * .11, .17, -1] }; soil(c, { col: BANK, seed: 5, z: z0 - 1, tufts: 0 });
  river(c, p, q, [[f * 1.9, .02, z0 + 5.2, 2.6], [f * 1.6, .02, z0 + 2.9, 2.2], [f * 1.3, .022, z0 + 1.5, 2.3], [f * 1.2, .025, z0 + .1, 2.6], [f * 1.1 * k, .03, z0 - 1.6, 2.3], [f * 1.7 * k, .4, z0 - 3.4, 1.7], [f * 1.5 * k, 1.7, z0 - 4.4, 1.25], [f * .3 * k, 2.75, z0 - 5.2, .95], [f * .1 * k, 3.7, z0 - 5.8, .7], [f * 1.1 * k, 4.6, z0 - 6.4, .45], [f * 1.6 * k, 5.6, z0 - 7, .15]], { seed: 3, stars: 26, run: 4, s: .06, n: 90, face: 1.2, flow: 4 });
  paint(c, p); put(c, lit(q)); const g = new Part(); reeds(g, -f * (T ? 1.2 : 3.0), z0 - 2.6, 3, .8, 3); c.live(g.mesh({ lift: .22, shadow: false }));
}
/** 짧은 물음과 우물 물음: 가까이는 비우고 강이 멀리서 하늘로 오른다 */
function plain(c, T) { soil(c, { col: BANK, seed: 6, z: -3, tufts: 0 }); const p = new Part(), q = new Part(), k = T ? 1 : 1.6, h = T ? 1 : .72; river(c, p, q, [[-14, .03, -11, 2.4], [-4 * k, .05, -11.5, 2.6], [2.4 * k, .6, -13.5, 2.5], [3.4 * k, 4 * h, -16, 2.0], [-.6 * k, 6.6 * h, -17, 1.6], [-3.2 * k, 9.4 * h, -18, 1.2], [-1.6 * k, 12 * h, -19, .7], [1.2 * k, 14.4 * h, -20, .2]], { seed: 4, stars: 22, run: 5 }); paint(c, p); put(c, lit(q)); const g = new Part(); reeds(g, T ? -3.2 : -5.6, -4.4, 5, 1.6, 3); reeds(g, T ? 3.2 : 5.8, -5, 5, 1.7, 5); put(c, g.mesh({ lift: .22, shadow: false })); view(c, { ly: 4.0, up: 2.0, back: 6.6, sun: [.12, .3, .034] }, { ly: 2.9, up: 1.9, back: 5.4, sun: [.34, .3, .034] }); }

/** 강가의 우물: 둘레로 별 물이 가늘게 돈다 */
export function well(c) { c.hooks.mood = tintOf('ferry'); wellOn(c, { ground: BANK, rim: 0xd5dfe2, stone: [0xd5dfe2, 0xbccbd0, 0xe2e8e6], around: (g, z) => { const p = new Part(), q = new Part(); river(c, p, q, [[-7, .03, z + 1.4, 1.1], [-2.6, .03, z + 2.3, .95], [0, .03, z + 2.6, .9], [2.6, .03, z + 1.6, .95], [3.0, .03, z - 1.4, .95], [6, .03, z - 3.2, 1.1]], { seed: 3, stars: 16, run: 4, s: .1, flow: 3 }); paint(c, p); put(c, lit(q)); reeds(g, -2.7, z - .9, 5, 1.3, 3); reeds(g, 2.2, z - 2.2, 4, 1.2, 6); pebbles(g, [[-2.1, z + 1.1, .22], [-2.4, z + .8, .14], [2.0, z + .9, .2]]); } }); }
/** 쉬는 자리: 강이 멀리 돌아 하늘로 간다 */
export function rest(c, z) { c.hooks.mood = tintOf('ferry'); soil(c, { col: BANK, seed: 21, z: z + 1, tufts: 0 }); const p = new Part(), q = new Part(), g = new Part(); river(c, p, q, [[-12, .03, z - 5, 1.5], [-3, .04, z - 5.4, 1.7], [1.8, .1, z - 6.4, 1.7], [3.0, 1.7, z - 8, 1.3], [1.6, 3.4, z - 9, .9], [2.6, 5.4, z - 10, .3]], { seed: 6, stars: 14, run: 4, s: .12, face: 1.4 }); paint(c, p); put(c, lit(q)); reeds(g, -3.4, z - 1.4, 5, 1.4, 3); reeds(g, 3.1, z - 1.9, 5, 1.3, 7); pebbles(g, [[-2.6, z - .3, .3], [-3.0, z, .18], [2.6, z + .4, .22]]); put(c, g.mesh({ lift: .22, shadow: false })); }

export const stage = (c) => { const id = (c.spec && c.spec.id) || '', T = c.S.home.z < 2; if (id === 'meet') return meetStage(c, T); c.hooks.heroK = 1.4; return (SET[id] || plain)(c, T); };
