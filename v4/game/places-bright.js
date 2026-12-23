// 밝은 동화 마을 모습으로 다시 지은 고장들. 자리(슬롯)와 뜻은 그대로 두고 모양·색·빛만 바꾼다.
// 고장마다 빛깔이 다르다: 안개 다리는 민트와 연보라, 나루는 밝은 푸른 저녁.
// 조각은 Part로 한 덩이에 묶어 그리는 횟수를 줄인다(한 고장의 풍경이 스무 번 안쪽).
import { THREE, rng, canvasTex, glowTex } from './kit.js';
import * as M2 from './places-market2.js';
import { Part, G, toonMat } from './look.js';
import { setPropAccent, hangingLamp } from './props-bright.js';
import { makeProp } from './props.js';

const kindsAt = (c, slot) => ((c.spec && c.spec.props) || []).filter(p => p.slot === slot).map(p => p.kind);
const live = (c, m, noBlock = false) => { if (noBlock) m.userData.noBlock = true; return c.live(m); };
// 재질은 한 번 만들어 되쓴다(장면을 다시 지어도 늘지 않는다)
const KEPT = new Map(), once = (k, make) => { let m = KEPT.get(k); if (!m) KEPT.set(k, m = make()); return m; };
const flat = (color) => once('flat' + color, () => new THREE.MeshBasicMaterial({ color, fog: true }));
// 둥근 나무, 덤불, 돌, 꽃, 부들
function tree(p, x, z, s, cols, trunk = 0xc79a72, seed = 1, y0 = 0) {
  const r = rng(seed * 5 + 1); p.add(G.cyl(.7, 1, 8), trunk, x, y0 + .6 * s, z, .16 * s, 1.2 * s, .16 * s);
  for (const [dx, dy, dz, rr, k] of [[0, 1.7, 0, .8, 0], [-.52, 1.35, .1, .54, 1], [.5, 1.4, .05, .56, 0], [0, 2.25, -.05, .5, 2], [.1, 1.3, .42, .46, 2]]) p.add(G.ball(10), cols[k], x + dx * s, y0 + dy * s, z + dz * s, rr * s * (.94 + r() * .12));
}
const bush = (p, x, z, s, cols, flower) => { p.add(G.ball(8), cols[1], x, .22 * s, z, .44 * s, .3 * s, .36 * s).add(G.ball(8), cols[0], x + .3 * s, .2 * s, z + .1 * s, .3 * s, .24 * s, .28 * s); if (flower != null) for (const [dx, dy, dz] of [[-.2, .42, .2], [.1, .46, .25], [.36, .36, .28]]) p.add(G.ball(6), flower, x + dx * s, dy * s, z + dz * s, .06 * s); };
const stones = (p, x, z, n, s, cols, seed) => { const r = rng(seed); for (let i = 0; i < n; i++) { const k = (.22 + r() * .3) * s; p.add(G.ball(8), cols[i % cols.length], x + (r() - .5) * 1.4 * s, k * .5, z + (r() - .5) * .9 * s, k * 1.2, k * .8, k); } };
const flowers = (p, x, z, n, area, cols, seed) => { const r = rng(seed); for (let i = 0; i < n; i++) { const fx = x + (r() - .5) * area, fz = z + (r() - .5) * area * .6; p.rod(0x8fd08a, fx, 0, fz, fx, .16, fz, .012, 4).add(G.ball(6), cols[i % cols.length], fx, .19, fz, .055, .04, .055); } };
const reeds = (p, x, z, n, stem, top, seed) => { const r = rng(seed); for (let i = 0; i < n; i++) { const h = .8 + r() * .8, px = x + (r() - .5) * 1.5, pz = z + (r() - .5) * .9, lx = (r() - .5) * .16; p.rod(stem, px, -.2, pz, px + lx, h, pz, .022, 4); if (i % 2 === 0) p.add(G.cap(.5, 1, 6), top, px + lx, h + .08, pz, .1, .14, .1); } };
// 길: 납작한 둥근 판을 이어 놓는다
const path = (p, x1, z1, x2, z2, w, cols, seed) => { const r = rng(seed), n = Math.max(2, Math.round(Math.hypot(x2 - x1, z2 - z1) / (w * .55))); for (let i = 0; i <= n; i++) { const t = i / n; p.add(G.disc(10), cols[0], x1 + (x2 - x1) * t, .012, z1 + (z2 - z1) * t, w * .62, 1, w * .5, 0, r() * 3); } for (let i = 0; i < n * 2; i++) { const t = r(); p.add(G.disc(7), cols[1 + (i % 2)], x1 + (x2 - x1) * t + (r() - .5) * w * .7, .016 + i * .0003, z1 + (z2 - z1) * t, .12 + r() * .2, 1, .08 + r() * .14, 0, r() * 3); } };
// 장면 쪽이 부르는 길(places.js의 pathStrip이 이것을 돌려준다)
export function brightPath(a, b, w, seed) { const p = new Part(); path(p, a.x, a.z, b.x, b.z, w, [0xfdeccc, 0xf3d8ac, 0xfff6e2], seed); const m = p.mesh({ shadow: false, lift: .16 }); m.userData.noBlock = true; return m; }
// 등: 통통한 기둥 위의 둥근 불빛(종이 등이나 석등 모양은 쓰지 않는다)
const lampPost = (p, glow, x, z, h, post, bulb, y0 = 0) => { p.add(G.cyl(.8, 1, 8), post, x, y0 + h / 2, z, .07, h, .07).add(G.ball(8), post, x, y0 + h, z, .1, .06, .1); glow.add(G.ball(10), bulb, x, y0 + h + .17, z, .15); };
const glowMesh = (glow) => { const m = glow.mesh({ shadow: false, lift: .95 }); m.material = toonMat({ lift: .95 }); return m; };
// 잔물결: 밝은 띠 몇 줄이 천천히 흐른다
function ripples(c, n, { x0, x1, z0, z1, y, color, seed, speed = .25 }) {
  const p = new Part(), r = rng(seed), W = x1 - x0;
  for (let i = 0; i < n; i++) { const k = r(); p.add(G.disc(8), color, x0 + r() * W, 0, z0 + (z1 - z0) * k * k, (.5 + r() * .9) * (1 + k * 2), 1, .05 + k * .08); }
  const m = p.mesh({ shadow: false, receive: false, lift: .6 }); m.position.y = y; m.userData.noBlock = true; m.userData.tick = (t) => { m.position.x = Math.sin(t * speed) * .6; }; return m;
}
// 넓은 물
const water = (c, color, y, z, w = 300, d = 200) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), flat(color)); m.rotation.x = -Math.PI / 2; m.position.set(0, y, z); return live(c, m, true); };

// ---------- 안개 낀 다리: 민트빛 냇가, 연보라 안개 ----------
const BR = { grass: 0x7fd6a4, grassD: 0x68c692, grassL: 0xa4e6c0, path: 0xf6d9a4, pathD: 0xeac486, pathL: 0xfde9c4, leaf: [0x86d6b6, 0x6cc7a8, 0xa9e6c8], blossom: [0xf9b8c8, 0xf5a0b6, 0xfdd3dc], stone: [0xd9dcec, 0xc4c8e0, 0xe8eaf4], wood: 0xe8b47c, woodD: 0xd09860, rope: 0xf79a8a, water: 0x86d0ee, mist: 0xe6dcfb };
const BRIDGE_MOOD = { top: 0x8fd0f4, mid: 0xc6e6fa, hor: 0xf3eeff, fog: 0xe9e6fb, fogNear: 22, fogFar: 78, sun: 0xfff3dc, sunI: 1.4, sunDir: [-5, 7.5, 6], hemiSky: 0xdfe8ff, hemiGround: 0xb9e0c8, hemiI: 1.0, disc: 0xfffbe8, discPos: [-.2, .5, -1], discSize: 0, stars: 0, ridge: [0xcfe8e4, 0xdcdcf4, 0xe9e6fb] };
// 널마다 제 재질(하나씩 나타나고 사라진다). 다시 지을 때 같은 것을 되쓴다.
const PLANK = [];
const plankMat = (i) => { if (!PLANK[i]) { const s = toonMat({ lift: .2 }), m = s.clone(); m.onBeforeCompile = s.onBeforeCompile; m.customProgramCacheKey = s.customProgramCacheKey; m.transparent = true; PLANK[i] = m; } return PLANK[i]; };
function bridge(c) {
  const { S } = c, z0 = S.center_near.z - .3, bx = S.center_far.x, LEN = 11, W = 1.5, n = Math.round(LEN / .42);
  c.hooks.mood = BRIDGE_MOOD; setPropAccent(0xf79ab0, 0x8fd6c0);
  water(c, BR.water, -.22, z0 - 100);
  // 이쪽 냇가의 풀밭과 둔덕
  const gp = new Part(), r = rng(5);
  gp.add(G.box(), BR.grass, 0, -.3, z0 + 20, 150, .6, 40).add(G.cyl(1, 1, 24), BR.grass, 0, -.3, z0 + .2, 9, .6, 1.4);
  for (let i = 0; i < 40; i++) { const x = (i - 19.5) * 1.5 + (r() - .5); gp.add(G.ball(7), i % 3 ? BR.grass : BR.grassD, x, -.1, z0 + .1 + Math.sin(i * 1.7) * .25 - Math.max(0, 4 - Math.abs(x)) * .0, 1.1, .22, .7); }
  for (let i = 0; i < 34; i++) { const x = (r() - .5) * 30, z = z0 + 1 + r() * 11; gp.add(G.disc(7), r() > .5 ? BR.grassD : BR.grassL, x, .004 + i * .0003, z, .4 + r() * .9, 1, .22 + r() * .4, 0, r() * 3); }
  path(gp, 0, 9.5, 0, z0 + .3, 1.6, [BR.path, BR.pathD, BR.pathL], 2); path(gp, -.6, S.left_near.z + 1.4, S.left_near.x - 7, S.left_near.z - .2, 1.3, [BR.path, BR.pathD, BR.pathL], 4);
  live(c, gp.mesh({ shadow: false, lift: .16 }), false);
  // 다리: 널은 하나씩 따로(디딜 때마다 생긴다), 난간과 줄은 한 덩이
  const br = new THREE.Group(), planks = [], yAt = (k) => .32 + Math.sin(k * Math.PI) * .28; br.position.set(bx, 0, z0);
  for (let i = 0; i < n; i++) { const p = new Part().add(G.box(), i % 2 ? BR.wood : BR.woodD, 0, 0, 0, W, .09, .37).mesh({ lift: .2 }); p.material = plankMat(i); p.material.opacity = 1; p.position.set(0, yAt(i / (n - 1)), -i * .42 - .2); p.rotation.y = Math.sin(i * 12.9) * .03; p.userData.y0 = p.position.y; p.userData.i = i; if (i > 3) { p.material.opacity = 0; p.position.y -= .6; } planks.push(p); br.add(p); }
  const rail = new Part(), FLAG = [0xf9b8c8, 0xfbe08a, 0xa9e6c8, 0xbfd4f6, 0xd8c6f2];
  for (const sx of [-1, 1]) for (let i = 0; i <= 4; i++) { const z = -i * LEN / 4, y = yAt(i / 4), x = sx * (W / 2 + .07); rail.add(G.cyl(.85, 1, 8), 0xe9b98a, x, y + .42, z, .07, 1.0, .07).add(G.ball(8), BR.rope, x, y + .96, z, .1);
    if (i < 4) { const z2 = -(i + 1) * LEN / 4, y2 = yAt((i + 1) / 4), SEG = 5; for (let k = 0; k < SEG; k++) { const a = k / SEG, b = (k + 1) / SEG, sag = (t) => -Math.sin(t * Math.PI) * .16; rail.rod(BR.rope, x, y + .86 + (y2 - y) * a + sag(a), z + (z2 - z) * a, x, y + .86 + (y2 - y) * b + sag(b), z + (z2 - z) * b, .022, 5); if (k > 0) rail.add(G.cone(4), FLAG[(i * SEG + k) % 5], x, y + .76 + (y2 - y) * a + sag(a), z + (z2 - z) * a, .07, .16, .02, Math.PI); } } }
  br.add(rail.mesh({ lift: .22 })); c.live(br); c.hooks.planks = planks;
  // 나무, 덤불, 돌, 꽃, 부들
  const sp = new Part(), far = new Part(), glow = new Part();
  tree(sp, S.right_near.x + 2.4, z0 + 1.7, 1.25, BR.blossom, 0xc79a72, 3); tree(sp, S.left_near.x - 4.6, z0 + 2.6, 1.05, BR.leaf, 0xc79a72, 5); tree(sp, S.right_near.x + 5.4, z0 + 3.6, .95, BR.leaf, 0xc79a72, 8);
  bush(sp, S.right_near.x + .8, z0 + 2.2, 1, BR.leaf, 0xfdd3dc); bush(sp, S.left_near.x - 2.2, z0 + 2.4, 1.1, BR.leaf, 0xfbe08a); bush(sp, S.left_near.x - 6.2, z0 + 1.2, .9, BR.leaf, null);
  stones(sp, S.right_near.x + 1.4, z0 + .8, 4, 1, BR.stone, 2); stones(sp, S.left_near.x - 2.7, z0 + .6, 3, .8, BR.stone, 5); stones(sp, bx + 2.6, z0 - .5, 3, .7, BR.stone, 9); stones(sp, bx - 3.2, z0 - .6, 2, .6, BR.stone, 12);
  flowers(sp, S.right_near.x + .6, z0 + 2.9, 9, 3, [0xfdd3dc, 0xffffff, 0xfbe08a], 3); flowers(sp, S.left_near.x - 1.6, z0 + 3.3, 9, 3.4, [0xffffff, 0xd8c6f2, 0xfbe08a], 8);
  reeds(sp, bx + 4.4, z0 - .3, 8, 0x86d6b6, 0xfff3dc, 4); reeds(sp, bx - 4.8, z0 - .2, 8, 0x86d6b6, 0xfff3dc, 7); reeds(sp, bx + 9, z0 - .1, 7, 0x86d6b6, 0xfff3dc, 11);
  for (const [x, zz] of [[-1.15, .35], [1.15, .35]]) lampPost(sp, glow, bx + x, z0 + zz, 1.15, 0xe9b98a, 0xffe9a0);
  lampPost(sp, glow, S.left_near.x - 3.6, S.left_near.z - .5, 1.05, 0xe9b98a, 0xffe9a0);
  live(c, sp.mesh({ lift: .22 })); live(c, glowMesh(glow));
  // 건너편: 안개 너머로 어렴풋한 둥근 언덕과 나무
  for (let i = 0; i < 6; i++) { const x = -40 + i * 16 + r() * 5, s = 7 + r() * 5; far.add(G.half(10), [0xbfe6d6, 0xcfdcf2, 0xd9d2f2][i % 3], x, -.4, z0 - 30 - r() * 8, s * 1.5, s * .5, s); }
  for (let i = 0; i < 5; i++) tree(far, -14 + i * 7 + r() * 2, z0 - 15 - r() * 3, 1.6 + r() * .5, [0xbfe6d6, 0xa9dcc8, 0xd3f0e2], 0xd9c4b4, 20 + i);
  live(c, far.mesh({ shadow: false, lift: .3 }), true);
  live(c, ripples(c, 26, { x0: -22, x1: 22, z0: z0 - .8, z1: z0 - 30, y: -.2, color: 0xd6f2fb, seed: 6 }));
  // 안개: 몽실한 구름 덩이가 다리 끝을 덮고 천천히 흐른다
  const MM = toonMat({ lift: .5, transparent: true, opacity: .82 });
  [[0, 1.1, -10.6, 1.35, 0], [-3.6, .9, -10.2, 1.1, 2], [3.8, .9, -10.4, 1.1, 4], [-8, 1.2, -12, 1.5, 1], [8.4, 1.1, -11.6, 1.4, 3]].forEach(([x, y, dz, s, ph], k) => {
    const p = new Part(), rr = rng(30 + k); for (let i = 0; i < 6; i++) p.add(G.ball(9), i % 2 ? BR.mist : 0xf6f1ff, (i - 2.5) * .75 * s + (rr() - .5) * .3, (rr() - .3) * .35 * s, (rr() - .5) * .8 * s, (.62 + rr() * .4) * s, (.46 + rr() * .2) * s, (.55 + rr() * .3) * s);
    const m = p.mesh({ shadow: false, receive: false }); m.material = MM; m.renderOrder = 3; m.position.set(bx + x, y, z0 + dz); m.userData.noBlock = true; m.userData.tick = (t) => { m.position.x = bx + x + Math.sin(t * .13 + ph) * .7; m.position.y = y + Math.sin(t * .31 + ph * 2) * .08; }; c.live(m); });
  c.light(bx, 1.5, z0 + .6, 0xffe9b0, 4, 8); c.light(S.left_near.x - 3.4, 1.4, S.left_near.z - .3, 0xffe9b0, 3, 7);
}

// ---------- 사공 없는 나루: 밝은 푸른 저녁, 별이 흐르는 강 ----------
const FR = { sand: 0xf3dcd6, sandD: 0xe6c8cc, sandL: 0xfbece6, water: 0x7fa6f2, waterL: 0xa9c6fa, wood: [0xe6b98a, 0xd9a878, 0xf0cfa4, 0xcf9c70], post: 0xfff6e6, leaf: [0x8fd0c8, 0x74bfc0, 0xb0e2d6], stone: [0xd8d2f0, 0xc3bce6, 0xe8e4f8], hull: 0xf79a8a, hullD: 0xe07f78, rim: 0xfff6e6, star: 0xffe9a0 };
const FERRY_MOOD = { top: 0x4f6fdc, mid: 0x86a6f4, hor: 0xffd6e2, fog: 0xc6ccf6, fogNear: 34, fogFar: 150, sun: 0xfff0e4, sunI: 1.3, sunDir: [-5, 7, 6], hemiSky: 0xd4dcff, hemiGround: 0xc8b8e0, hemiI: 1.05, disc: 0xfff6d8, discPos: [.3, .42, -1], discSize: .035, stars: .55, ridge: [0xa9b6f2, 0x94a2ea, 0x8090e0] };
// 네 갈래 별 그림 한 장(물 위와 하늘의 별이 함께 쓴다)
const starTex = () => canvasTex('bright_star', 64, 64, (g, W, H) => { g.clearRect(0, 0, W, H); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? 7 : 27; g[i ? 'lineTo' : 'moveTo'](32 + Math.cos(a) * rr, 32 + Math.sin(a) * rr); } g.closePath(); g.fill(); });
function driftStars(n, { x0, x1, z0, z1, y, size, seed }) {
  const r = rng(seed), W = x1 - x0, bx = [], bz = [], sp = [], pos = new Float32Array(n * 3), cl = [], K = new THREE.Color();
  for (let i = 0; i < n; i++) { const k = r(); bx.push(r() * W); bz.push(z0 + (z1 - z0) * k * k); sp.push(.2 + r() * .5); K.set([0xffffff, 0xfff0b8, 0xffe9a0, 0xffd6e2][Math.floor(r() * 4)]); cl.push(K.r, K.g, K.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
  const m = once('star' + size, () => new THREE.PointsMaterial({ map: starTex(), size, vertexColors: true, transparent: true, depthWrite: false, fog: false, sizeAttenuation: true })), p = new THREE.Points(g, m); p.frustumCulled = false; p.userData.noBlock = true; const A = g.attributes.position;
  const tick = p.userData.tick = (t) => { for (let i = 0; i < n; i++) A.setXYZ(i, x0 + (bx[i] + t * sp[i]) % W, y + Math.sin(t * 1.3 + i) * .015, bz[i] + Math.sin(t * .4 + i) * .12); A.needsUpdate = true; };
  tick(0); return p;
}
const HULL = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).toNonIndexed();
function ferry(c) {
  c.S.center_near.x += 1.1; // 가운데 앞자리가 주인공 머리 바로 위에 걸려, 숨쉬는 키에 따라 가려졌다 말았다 했다. 옆으로 비켜 여유를 준다
  const { S } = c, tall = S.home.z < 2, N = S.left_near, F = S.left_far, CF = S.center_far, fx = Math.abs(F.x), r = rng(7);
  const zs = N.z - 2.3, WY = -.07; c.hooks.mood = FERRY_MOOD; setPropAccent(0xf79a8a, 0x9fb6f6);
  const boatL = kindsAt(c, 'left_far').includes('boat'), boatR = kindsAt(c, 'right_far').includes('boat'), boatC = kindsAt(c, 'center_far').includes('boat');
  water(c, FR.water, WY, zs - 88, 300, 190);
  live(c, ripples(c, 30, { x0: -30, x1: 30, z0: zs - 1.5, z1: zs - 50, y: WY + .015, color: FR.waterL, seed: 4, speed: .2 }));
  // 물 위를 떠내려가는 별
  c.live(driftStars(tall ? 120 : 160, { x0: -42, x1: 42, z0: zs - .6, z1: zs - 64, y: WY + .12, size: .34, seed: 3 })); c.live(driftStars(26, { x0: -42, x1: 42, z0: zs - 1.5, z1: zs - 40, y: WY + .16, size: .75, seed: 8 }));
  // 하늘의 별 강이 물로 쏟아져 내린다
  const skyT = canvasTex('bright_milky', 512, 512, (g, W, H) => { g.clearRect(0, 0, W, H); const rr = rng(9);
    for (let k = 0; k < 16; k++) { const v = k / 16, cx = W * (.34 + v * .3 + Math.sin(v * 3) * .05), gr = g.createRadialGradient(cx, H * (1 - v), 0, cx, H * (1 - v), W * .17); gr.addColorStop(0, 'rgba(255,246,216,.16)'); gr.addColorStop(1, 'rgba(255,246,216,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    for (let i = 0; i < 420; i++) { const v = rr(), cx = W * (.34 + v * .3 + Math.sin(v * 3) * .05), sp = W * (.05 + (1 - v) * .1), x = cx + (rr() + rr() + rr() - 1.5) * sp, y = H * (1 - v), big = rr() < .12, s = big ? 5 + rr() * 5 : 1.5 + rr() * 2; g.fillStyle = ['rgba(255,255,255,', 'rgba(255,240,184,', 'rgba(255,214,226,'][i % 3] + (.45 + rr() * .5) * Math.min(1, v * 4) + ')';
      if (big) { g.beginPath(); for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4, d = q % 2 ? s * .32 : s; g[q ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); g.fill(); } else { g.beginPath(); g.arc(x, y, s * .5, 0, 6.3); g.fill(); } } });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(150, 110), once('milky', () => new THREE.MeshBasicMaterial({ map: skyT, transparent: true, depthWrite: false, fog: false }))); sky.renderOrder = -7; sky.frustumCulled = false; sky.position.set(6, 52, -165); live(c, sky, true);
  // 물가: 분홍빛 모래 둔덕
  const edge = (x) => zs + Math.sin(x * .55 + 1) * .45 + Math.sin(x * .23) * .5 - Math.max(0, Math.abs(x) - 5) * .12;
  const gp = new Part(); gp.add(G.box(), FR.sand, 0, -.3, zs + 21.2, 150, .6, 40);
  for (let i = 0; i < 44; i++) { const x = (i - 21.5) * 1.3; gp.add(G.ball(7), i % 3 ? FR.sand : FR.sandD, x, -.12, edge(x) + .5, 1.2, .24, 1.3); }
  for (let i = 0; i < 34; i++) { const x = (r() - .5) * 30, z = zs + 2 + r() * 11; gp.add(G.disc(7), r() > .5 ? FR.sandD : FR.sandL, x, .004 + i * .0003, z, .4 + r() * .9, 1, .22 + r() * .4, 0, r() * 3); }
  path(gp, 0, 9.5, 0, edge(0) + 1, 1.5, [FR.sandL, FR.sandD, 0xffffff], 2);
  live(c, gp.mesh({ shadow: false, lift: .16 }));
  // 떠 있는 통나무 나루: 발 디딜 자리마다 놓고, 작은 배가 놓일 자리는 비워 둔다
  const dk = new Part(), glow = new Part(), hw = Math.max(1.9, fx * .92), zEnd = boatC ? CF.z + 1.3 : CF.z - 1.15, z0 = edge(0) + .75;
  for (let z = z0, i = 0; z > zEnd; z -= .25, i++) {
    const inWing = z < F.z + 1.3 && z > F.z - 1.3; let xl = -hw, xr = hw;
    if (z < F.z - 1.3) { const k = Math.min(1, (F.z - 1.3 - z) / 1.2); xl = -(hw + (1.15 - hw) * k); xr = -xl; }
    if (inWing) { xl = boatL ? -(fx - .68) : -(fx + 1.35); xr = boatR ? fx - .68 : fx + 1.35; } else if (z < F.z - 1.3) { if (boatL) xl = Math.max(xl, -(fx - .68)); if (boatR) xr = Math.min(xr, fx - .68); }
    const jl = (r() - .5) * .06, jr = (r() - .5) * .06; dk.rod(FR.wood[(i * 7) % 4], xl - jl, -.1, z, xr + jr, -.1, z, .1, 8);
  }
  const posts = [[-hw - .05, z0 - .3], [hw + .05, z0 - .3], [-1.2, zEnd + .12], [1.2, zEnd + .12]]; if (!boatL) posts.push([-(fx + 1.35), F.z - 1.2], [-(fx + 1.35), F.z + 1.2]); if (!boatR) posts.push([fx + 1.35, F.z - 1.2], [fx + 1.35, F.z + 1.2]);
  posts.forEach(([x, z], i) => { const h = .75 + (i % 3) * .14; dk.add(G.cyl(.85, 1, 8), FR.post, x, h / 2 - .25, z, .085, h + .5, .085).add(G.ball(8), i % 2 ? 0xf79a8a : 0x9fc4f6, x, h, z, .11); });
  for (const sx of [-1, 1]) lampPost(dk, glow, sx * 1.2, zEnd + .12, 1.75, FR.post, FR.star); // 나루 끝의 별빛 등 둘
  // 저 혼자 흔들리는 큰 배
  const boat = new THREE.Group(), bp = new Part(), bglow = new Part();
  bp.add(HULL, FR.hull, 0, 0, 0, .86, .62, 2.5).add(G.torus(.07, 20), FR.rim, 0, 0, 0, .87, 2.52, 1, Math.PI / 2).add(G.disc(14), FR.rim, 0, -.12, 0, .74, 1, 2.3)
    .add(G.box(), 0xfbe6c6, 0, -.08, .5, 1.45, .07, .34).add(G.box(), 0xfbe6c6, 0, -.08, -1.0, 1.3, .07, .34).add(G.ball(8), FR.hullD, 0, .12, -2.5, .16).add(G.ball(8), FR.hullD, 0, .12, 2.5, .14)
    .rod(FR.post, 0, -.1, -1.9, 0, 1.9, -2.2, .04, 6).rod(0xfbe6c6, .62, .1, -.9, .95, .35, 1.9, .035, 6).add(G.ball(8), 0xfbe6c6, 1.0, .38, 2.1, .12, .04, .22);
  bglow.add(G.ball(10), FR.star, 0, 2.08, -2.22, .2);
  const hullM = bp.mesh({ lift: .22, side: THREE.DoubleSide }); boat.add(hullM, glowMesh(bglow));
  const bxx = tall ? 2.5 : 4.6, bz = CF.z - (tall ? 3.6 : 2.2); boat.position.set(bxx, .3, bz); boat.rotation.y = .55; boat.scale.setScalar(1.15);
  boat.userData.tick = (t) => { boat.rotation.z = Math.sin(t * 1.15) * .1; boat.rotation.x = Math.sin(t * .8 + 1) * .035; boat.position.y = .3 + Math.sin(t * 1.15 + 1.2) * .04; }; c.live(boat);
  // 부들, 물가의 돌, 둥근 나무
  const e2 = tall ? 2.6 : 4.4;
  for (const [x, zz, n, sd] of [[-e2 - .6, .3, 9, 2], [e2 + .9, .2, 9, 5], [-e2 - 4, .5, 10, 8], [e2 + 4.5, .4, 10, 11], [-hw - 1.3, -.6, 6, 14], [hw + 1.5, -.7, 6, 17]]) reeds(dk, x, edge(x) + zz, n, FR.leaf[0], 0xfff3dc, sd);
  for (let i = 0; i < 20; i++) { const x = (r() - .5) * (tall ? 6 : 13), z = edge(x) + .6 + r() * r() * 5; if (Math.abs(x) < hw + .2 && z < z0 + .2) continue; dk.add(G.ball(6), FR.stone[i % 3], x, .03, z, (.07 + r() * .09) * 1.3, .06, .1); }
  stones(dk, -e2 - 1.6, N.z + 1.2, 3, .7, FR.stone, 3); stones(dk, e2 + 1.8, N.z + .4, 3, .6, FR.stone, 6); stones(dk, -hw - .9, edge(-hw) + .3, 2, .5, FR.stone, 9);
  tree(dk, -e2 - 5.5, N.z + 2.4, 1.15, FR.leaf, 0xcaa6a0, 4); tree(dk, e2 + 6.2, N.z + 3.2, 1.0, FR.leaf, 0xcaa6a0, 6); bush(dk, -e2 - 2.6, N.z + 2.6, 1, FR.leaf, 0xffe9a0); bush(dk, e2 + 3.2, N.z + 2.2, .9, FR.leaf, 0xffd6e2);
  flowers(dk, -e2 + .2, N.z + 2.6, 8, 3, [0xffffff, 0xffe9a0, 0xffd6e2], 4); flowers(dk, e2 - .2, N.z + 2.2, 8, 3, [0xffe9a0, 0xffffff, 0xd8c6f2], 6);
  live(c, dk.mesh({ lift: .22 })); live(c, glowMesh(glow));
  // 먼 건너편: 낮은 언덕이 푸르스름하게
  const far = new Part(); for (let i = 0; i < 7; i++) { const x = -48 + i * 16 + r() * 5, s = 8 + r() * 6; far.add(G.half(10), [0x9fb2f2, 0xb0bcf4, 0x8fa4ec][i % 3], x, -.4, zs - 70 - r() * 10, s * 1.7, s * .42, s); }
  live(c, far.mesh({ shadow: false, lift: .3 }), true);
  c.light(0, 1.9, zEnd + .4, 0xffe9b0, 5, 9); c.light(bxx, 1.8, bz - 1.2, 0xffe9b0, 4, 8);
}

// 몽실한 구름 덩이 하나(천천히 흘러간다)
const CLOUD_MAT = () => toonMat({ lift: .5, transparent: true, opacity: .82 });
function puff(c, x, y, z, s, ph, cols = [0xffffff, 0xf3f6ff], seed = 1, drift = .7) {
  const p = new Part(), rr = rng(seed); for (let i = 0; i < 6; i++) p.add(G.ball(9), cols[i % 2], (i - 2.5) * .75 * s + (rr() - .5) * .3, (rr() - .3) * .35 * s, (rr() - .5) * .8 * s, (.62 + rr() * .4) * s, (.46 + rr() * .2) * s, (.55 + rr() * .3) * s);
  const m = p.mesh({ shadow: false, receive: false }); m.material = CLOUD_MAT(); m.renderOrder = 3; m.position.set(x, y, z); m.userData.noBlock = true; m.userData.tick = (t) => { m.position.x = x + Math.sin(t * .13 + ph) * drift; m.position.y = y + Math.sin(t * .31 + ph * 2) * .08; }; return c.live(m);
}

// ---------- 주막: 살굿빛 아늑한 처마 밑 ----------
const IN = { floor: 0xf6cfa4, floorD: 0xeebd8c, floorL: 0xfde2c0, wall: 0xfbe2c8, wain: 0xf2a88a, beam: 0xcf9466, beamD: 0xb87e54, roof: 0xf2c070, roofD: 0xe6ae5a, win: 0xfff0b0, jar: [0xe9a58c, 0xd9c0e6, 0xa9d8c8, 0xf3d08c] };
const INN_MOOD = { top: 0x9fd0f6, mid: 0xffe6cc, hor: 0xfff1dc, fog: 0xfff1dc, fogNear: 30, fogFar: 120, sun: 0xfff0d8, sunI: .95, sunDir: [-3, 7, 8], hemiSky: 0xfff2e0, hemiGround: 0xf0c8a0, hemiI: .95, disc: 0xfffbe8, discPos: [-.2, .5, -1], discSize: 0, stars: 0, ridge: [0xf6d9c0, 0xf9e2cc, 0xfff1dc] };
function inn(c) {
  const { S } = c, zb = S.right_far.z - 2.3, W2 = 6.4, H = 2.75, zf = zb + 7.2; c.hooks.mood = INN_MOOD; setPropAccent(0xf79a8a, 0x9fd6c8);
  const p = new Part(), top = new Part(), glowP = new Part(), r = rng(4);
  // 바닥: 따뜻한 나무 빛 마당
  p.add(G.box(), IN.floor, 0, -.3, zb + 12, 60, .6, 44); for (let i = 0; i < 30; i++) p.add(G.disc(7), r() > .5 ? IN.floorD : IN.floorL, (r() - .5) * 16, .004 + i * .0003, zb + .6 + r() * 12, .4 + r() * .9, 1, .22 + r() * .4, 0, r() * 3);
  // 뒷벽: 크림색 벽에 살굿빛 아랫단, 둥근 기둥, 불 켜진 둥근 창 둘(그림자가 비치는 가운데 벽은 비워 둔다)
  p.add(G.box(), IN.wall, 0, H / 2, zb, W2 * 2 + .6, H, .16).add(G.box(), IN.wain, 0, .3, zb + .05, W2 * 2 + .6, .6, .16);
  for (const x of [-W2, -2.2, 2.2, W2]) p.add(G.cyl(1, 1, 10), IN.beam, x, H / 2, zb + .1, .13, H, .13);
  p.rod(IN.beam, -W2 - .3, H - .1, zb + .1, W2 + .3, H - .1, zb + .1, .12, 8).rod(IN.beamD, -W2, 1.78, zb + .08, W2, 1.78, zb + .08, .05, 6);
  for (const x of [-4.3, 4.3]) { p.add(G.torus(.12, 18), IN.beam, x, 1.08, zb + .1, .68, .68, .5); glowP.add(G.cyl(1, 1, 18), IN.win, x, 1.08, zb + .1, .66, .04, .66, Math.PI / 2); p.rod(IN.beam, x - .66, 1.08, zb + .13, x + .66, 1.08, zb + .13, .03, 5).rod(IN.beam, x, .42, zb + .13, x, 1.74, zb + .13, .03, 5); p.add(G.rbox(1.5, .1, .3, .05), IN.beamD, x, .36, zb + .2); for (let i = 0; i < 3; i++) p.add(G.ball(7), [0xf9b8c8, 0xffe08a, 0xa9e6c8][i], x - .45 + i * .45, .5, zb + .24, .1).add(G.ball(6), 0x8fd6a8, x - .45 + i * .45, .42, zb + .24, .13, .05, .1); }
  // 옆벽: 안쪽으로 좁아지게
  for (const sx of [-1, 1]) p.add(G.box(), 0xfbe6cc, sx * (W2 + .1), H / 2, zb + 3.0, .16, H, 6.2, 0, -sx * .1, 0).add(G.box(), IN.wain, sx * (W2 + .02), .3, zb + 3.0, .16, .6, 6.2, 0, -sx * .1, 0);
  // 서까래와 처마: 화면 위를 덮는다. 볏짚빛 지붕 밑으로 둥근 서까래가 줄지어 있다.
  for (let i = -6; i <= 6; i++) top.rod(i % 2 ? IN.beam : IN.beamD, i * 1.05, H + .22 + .26, zb - .2, i * 1.05, H + .22 - .26, zb + 7.4, .05, 6);
  top.add(G.box(), 0xf3cfa8, 0, H + .42, zb + 3.6, W2 * 2 + 1.6, .1, 7.9, -.07).add(G.box(), IN.roof, 0, H + .78, zb + 3.7, W2 * 2 + 2.2, .5, 8.6, -.07);
  for (let i = 0; i < 16; i++) top.add(G.ball(7), i % 2 ? IN.roof : IN.roofD, -W2 - .6 + i * .9, H + .3, zb + 7.9, .48, .2, .3); // 처마 끝의 둥근 볏짚 단
  for (const x of [-W2 + .2, W2 - .2]) p.add(G.cyl(1, 1, 10), IN.beam, x, H / 2 - .15, zf - .2, .13, H, .13);
  // 평상(둥근 모서리)과 소반, 그릇
  for (const [k, w] of [['right_far', 2.4], ['left_far', 2.2]]) { const P2 = S[k], px = P2.x + (k === 'right_far' ? .1 : -.3), pz = P2.z - .1;
    p.add(G.rbox(w, 1.6, .09, .16), 0xfbe0b8, px, .34 - .045, pz, 1, 1, 1, Math.PI / 2).add(G.rbox(w - .1, 1.5, .05, .14), IN.beam, px, .25, pz, 1, 1, 1, Math.PI / 2); for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.add(G.cyl(1, .8, 8), IN.beam, px + sx * (w / 2 - .18), .13, pz + sz * .62, .07, .26, .07);
    const tx = px + (k === 'right_far' ? -.6 : .6), tb = makeProp('table'); tb.scale.setScalar(.7); tb.position.set(tx, .34, pz - .2); const tea = makeProp('tea'); tea.scale.setScalar(.8); tea.position.set(tx, .34 + .23, pz - .2); const fd = makeProp('food'); fd.scale.setScalar(.7); fd.position.set(tx + .2, .34 + .225, pz - .08); c.live(tb); c.live(tea); c.live(fd); }
  // 장독과 솥
  const jarAt = (x, z, s, col) => p.add(G.lathe([[.0001, 0], [.2, 0], [.33, .18], [.36, .38], [.3, .6], [.2, .7], [.22, .74], [.0001, .74]], 12), col, x, 0, z, s, s, s).add(G.lathe([[.27, .72], [.25, .8], [.08, .86], [.0001, .87]], 12), 0xfff6e6, x, 0, z, s, s, s).add(G.ball(6), 0xfff6e6, x, .89 * s, z, .05 * s);
  [[-W2 + .7, zb + .8, 1.1], [-W2 + 1.5, zb + .7, .8], [-W2 + 1.2, zb + 1.5, .9], [-W2 + 2.1, zb + 1.2, .65], [-W2 + .5, zb + 1.7, .7], [W2 - .8, zb + .8, 1.0], [W2 - 1.5, zb + 1.1, .75], [W2 - .7, zb + 1.6, .8]].forEach(([x, z, s2], i) => jarAt(x, z, s2, IN.jar[i % 4]));
  const pot = makeProp('pot'); pot.position.set(W2 - 1.5, 0, zb + 3.3); c.live(pot);
  path(p, 0, 9.5, 0, zf, 1.6, [IN.floorL, IN.floorD, 0xffffff], 2);
  live(c, p.mesh({ lift: .22 })); live(c, top.mesh({ lift: .12, shadow: false })); live(c, glowMesh(glowP));
  // 매달린 둥근 등: 처마 밑으로 줄지어
  const cord = new Part();
  for (const [x, z, col] of [[-3.1, zb + 1.5, 0xffe08a], [0, zb + 1.2, 0xffc9a0], [3.1, zb + 1.5, 0xffe08a], [-1.7, zb + 4.4, 0xfff0b0], [1.9, zb + 4.6, 0xfff0b0]]) { const l = hangingLamp(col, 1.15); l.position.set(x, H - .5, z); c.live(l); cord.rod(IN.beamD, x, H - .3, z, x, H + .2, z, .012, 4); }
  live(c, cord.mesh({ shadow: false }));
  c.light(0, 2.0, zb + 1.6, 0xffd9a0, 2.5, 9); c.light(-2.6, 1.9, zb + 4.2, 0xffe0b0, 1.8, 7); c.light(2.8, 1.9, zb + 4.4, 0xffe0b0, 1.8, 7);
  c.hooks.shadowWall = { z: zb + .1, x0: -1.9, x1: 1.9, h: H };
}

// ---------- 끝없는 돌계단: 산만 한 거북의 등 ----------
const TS = { shell: [0x8fdcc0, 0x7fd0b4, 0xa4e6cc, 0x96d8c4], moss: [0xc6ee9a, 0xb0e48a, 0xd8f4b0], under: 0x5fbf9a, hump: 0x6fcaa8, skin: 0x9fe0b8, skinD: 0x86d0a6, belly: 0xfff3c8, step: [0xf9e6c4, 0xeed2a8], leaf: [0x8fd6a8, 0x74c596, 0xb0e6c0] };
const STAIRS_MOOD = { top: 0x7fc8f0, mid: 0xc4ecf4, hor: 0xfff6e0, fog: 0xeaf6ee, fogNear: 30, fogFar: 120, sun: 0xfff3dc, sunI: 1.4, sunDir: [-5, 7.5, 6], hemiSky: 0xe0f0ff, hemiGround: 0xb8e6c8, hemiI: 1.0, disc: 0xfffbe8, discPos: [-.2, .5, -1], discSize: 0, stars: 0, ridge: [0xbfe8d8, 0xd0eee4, 0xe4f6ee] };
function stoneStairs(c) {
  const { S } = c, tall = S.home.z < 2, N = S.left_near, F = S.left_far, CF = S.center_far, R = 1.7, zA = CF.z - 7.6, zN = 11.5, XF = 7.4, r = rng(11);
  c.hooks.mood = STAIRS_MOOD; setPropAccent(0xf7b08a, 0x8fd6c0);
  // 등딱지 판: 디디는 곳은 평평하고, 바깥으로 갈수록 둥글게 내려간다
  const out = (x, z) => Math.hypot(Math.max(0, Math.abs(x) - XF), Math.max(0, zA - z)), hy = (d) => -.05 * d * d - .03 * d;
  const xd = -3, Rx = 11.5, Rz = 15, Hd = 7, y0 = -1, z1 = zA - .15, zd = z1 - .9 * Rz;
  const dome = (x, z) => { const u = ((x - xd) / Rx) ** 2 + ((z - zd) / Rz) ** 2; return u >= 1 ? -99 : y0 + Hd * (1 - u); };
  const gp = new Part();
  gp.add(G.ball(16), TS.under, 0, -9.14, (zA + zN) / 2 - 2, 21, 9, 17);
  for (let j = Math.floor((zA - 9) / (1.5 * R)); j * 1.5 * R < zN + 1; j++) for (let i = -6; i <= 6; i++) {
    const x = Math.sqrt(3) * R * (i + (Math.abs(j) % 2) / 2), z = 1.5 * R * j, d = out(x, z); if (d > 8.5) continue; const y = hy(d); if (dome(x, z) > y + .25) continue;
    gp.add(G.cyl(.94, 1, 6), TS.shell[Math.floor(r() * 4)], x, y - .08, z, R, .16, R, z < zA ? .1 * d : 0, 0, Math.abs(x) > XF ? -Math.sign(x) * .1 * d : 0);
    if (r() < .5) { const a = r() * 6.28, k = .2 + r() * .22; gp.add(G.ball(7), TS.moss[Math.floor(r() * 3)], x + Math.cos(a) * R * .8, y - .02, z + Math.sin(a) * R * .8, k * 1.6, k * .4, k * 1.2, 0, r() * 3); }
  }
  live(c, gp.mesh({ shadow: false, lift: .18 }));
  // 구름 바다: 등딱지 아래로 깔린다
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(260, 200), once('sea', () => new THREE.MeshBasicMaterial({ color: 0xf4fbf6, fog: false }))); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -6.5, -60); live(c, sea, true);
  // 등 한가운데 솟은 둥근 등딱지와, 그 위로 구름 속까지 이어지는 돌계단. 숨 쉴 때 함께 오르내린다.
  const hp = new Part(), glowP = new Part(), prof = []; for (let k = 0; k <= 8; k++) prof.push([1 - k / 8 + .0001, Hd * (1 - (1 - k / 8) ** 2)]);
  hp.add(G.lathe(prof, 18), TS.hump, xd, y0, zd, Rx, 1, Rz);
  const rr = rng(5), UP = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), E = new THREE.Euler(), nrm = new THREE.Vector3();
  for (let j = -5; j <= 5; j++) for (let i = -4; i <= 4; i++) { // 등딱지 무늬
    const x = xd + 3.9 * (i + (Math.abs(j) % 2) / 2), z = zd + 3.4 * j, y = dome(x, z); if (y < y0 + .9 || (Math.abs(x) < 2.1 && z > zd)) continue;
    nrm.set(2 * Hd * (x - xd) / (Rx * Rx), 1, 2 * Hd * (z - zd) / (Rz * Rz)).normalize(); E.setFromQuaternion(Q.setFromUnitVectors(UP, nrm));
    hp.add(G.cyl(.9, 1, 6), TS.shell[Math.floor(rr() * 4)], x, y - .02, z, 1.95, .22, 1.95, E.x, E.y, E.z);
    if (rr() < .45) hp.add(G.ball(7), TS.moss[Math.floor(rr() * 3)], x + nrm.x * .05, y + .12, z + nrm.z * .05, 1.05, .21, .9);
  }
  const steps = []; for (let i = 0; i < 21; i++) { const y = .26 * i, q = 1 - (y - y0) / Hd - (xd / Rx) ** 2; if (q < .04) break; steps.push([zd + Rz * Math.sqrt(q), y]); }
  steps.forEach(([z, y], i) => { const nz2 = steps[i + 1] ? steps[i + 1][0] : z - .6, dp = z - nz2 + .3, w = 2.5 - i * .03 + Math.sin(i * 3.3) * .16; hp.add(G.box(), TS.step[i % 2], Math.sin(i * 1.7) * .05, y - .13, z - dp / 2 + .1, w, .3, dp);
    if (i % 4 === 1) for (const sx of [-1, 1]) lampPost(hp, glowP, sx * (w / 2 + .32), z - .2, .62, 0xfff6e6, 0xffe9a0, y); }); // 계단 곁의 둥근 불빛(석등 모양은 쓰지 않는다)
  for (const [x, z, h, sd] of [[-7, zd + 9, 2.6, 3], [-9.5, zd + 4, 3.2, 5], [3.2, zd + 6, 2.2, 8], [-4.6, zd + 1, 2.8, 12]]) { const y = dome(x, z); if (y > -50) tree(hp, x, z, h / 2.6, TS.leaf, 0xc79a72, sd, y - .1); }
  const hump = new THREE.Group(); hump.add(hp.mesh({ lift: .2 }), glowMesh(glowP)); hump.userData.tick = (t) => { const s = 1 + Math.sin(t * .85) * .013; hump.scale.y = s; hump.position.y = (s - 1) * y0; }; c.live(hump);
  // 뒤돌아보는 거북의 머리: 천천히 고개를 돌리고 눈을 껌벅인다
  const hx = tall ? 3.5 : 6.2, hz = z1 - 2.6, head = new THREE.Group(), hd = new Part(), ey = new Part();
  hd.add(G.ball(16), TS.skin, 0, 0, 0, 1.45, 1.25, 1.4).add(G.ball(14), TS.skin, 0, -.24, .78, 1.12, .82, .8).add(G.ball(12), TS.belly, 0, -.66, .62, .98, .42, .78).add(G.torus(.1, 12, Math.PI), 0x4a6a60, 0, -.4, 1.5, .34, .2, .2, .3, 0, Math.PI); /* 길쭉한 주둥이를 줄여 둥근 얼굴로 */
  for (const sx of [-1, 1]) hd.add(G.ball(8), 0xf9b8c8, sx * 1.02, -.26, .98, .26, .17, .12, 0, sx * .9).add(G.ball(6), 0x4a6a60, sx * .2, -.08, 1.56, .045);
  for (const [x, y, z, s2] of [[-.5, .98, -.3, .5], [.35, 1.03, -.6, .42], [0, 1.05, .1, .34]]) hd.add(G.ball(8), TS.moss[(s2 * 10 | 0) % 3], x, y, z, s2 * 1.5, s2 * .5, s2 * 1.3);
  tree(hd, -.35, -.55, .45, TS.leaf, 0xc79a72, 4, .95); tree(hd, .5, -.2, .32, [0xf9b8c8, 0xf5a0b6, 0xfdd3dc], 0xc79a72, 6, .9);
  const lids = [];
  for (const sx of [-1, 1]) { const ex = sx * 1.02, eyy = .28, ez = .92; ey.add(G.ball(12), 0x4a3a34, ex, eyy, ez, .33, .36, .33).add(G.ball(8), 0xffffff, ex + sx * .08, eyy + .12, ez + .27, .1).add(G.ball(6), 0xffffff, ex + sx * .2, eyy - .08, ez + .25, .05);
    const lg = new THREE.SphereGeometry(.39, 10, 6).toNonIndexed(); lg.translate(0, -.39, 0); const lid = new Part().add(lg, TS.skinD).mesh({ lift: .2, shadow: false }); lid.position.set(ex, eyy + .4, ez); lids.push(lid); head.add(lid); }
  head.add(hd.mesh({ lift: .22 }), ey.mesh({ lift: .5, shadow: false }));
  const nk = new Part(); for (let i = 0; i < 5; i++) nk.add(G.ball(12), i % 2 ? TS.skin : TS.skinD, hx + .5 + i * .95, 2.2 - i * .85 - i * i * .05, hz - 1.3 - i * 1.15, 1.15 + i * .16, 1 + i * .12, 1.2); live(c, nk.mesh({ lift: .22 })); // 목
  { const sh = new Part(), cx = hx + 1.5, cz = hz - 4.2; // 머리 뒤로 보이는 둥근 등딱지: 테두리와 여섯 조각 무늬
    sh.add(G.ball(18), TS.shell[1], cx, 2.4, cz, 4.3, 3.6, 3.9).add(G.ball(16), TS.belly, cx, .7, cz, 4.7, 1.1, 4.3); /* 머리보다 높이 솟아야 뒤에서 보인다 */
    for (const [dx, dy, dz, r] of [[0, 2.5, .3, 1.25], [-1.5, 1.95, 1.3, 1.0], [1.4, 2.0, 1.2, 1.0], [-1.9, 1.7, -.6, .95], [1.8, 1.75, -.7, .95], [0, 1.75, 2.2, .9], [-.2, 2.2, -1.5, 1.0]]) sh.add(G.ball(8), TS.shell[2], cx + dx * 1.2, dy * 1.2 + 2.4 - .5, cz + dz * 1.1, r * 1.25, .5, r * 1.25);
    live(c, sh.mesh({ lift: .22 })); }
  head.position.set(hx, 1.9, hz); head.rotation.set(.12, -.42, 0); head.scale.setScalar(.92); /* 머리를 낮추고 줄여 등딱지가 머리보다 크게 보이게 */
  head.userData.tick = (t) => { head.rotation.y = -.42 + Math.sin(t * .23) * .34; head.rotation.x = .12 + Math.sin(t * .85) * .025; head.position.y = 1.9 + Math.sin(t * .85) * .05; const q = t % 5.6, k = q < .34 ? Math.sin(q / .34 * Math.PI) : 0; for (const l of lids) l.scale.y = .3 + k * .78; }; c.live(head);
  // 길가의 둥근 불빛, 돌, 등딱지 가장자리의 나무와 꽃
  const e1 = tall ? 2.25 : 4.6, sp = new Part(), gl2 = new Part();
  lampPost(sp, gl2, -e1, N.z - 2.6, 1.1, 0xfff6e6, 0xffe9a0); lampPost(sp, gl2, e1 + .3, F.z + 1.2, 1.0, 0xfff6e6, 0xffe9a0); lampPost(sp, gl2, -1.75, zA + .5, 1.05, 0xfff6e6, 0xffe9a0); lampPost(sp, gl2, 1.75, zA + .5, 1.05, 0xfff6e6, 0xffe9a0);
  stones(sp, -e1 - 1.4, N.z + .6, 3, .8, [0xfff3dc, 0xf6e2c4, 0xe8f4ea], 4); stones(sp, e1 + 1.6, N.z - .8, 3, .7, [0xfff3dc, 0xf6e2c4, 0xe8f4ea], 9);
  tree(sp, -XF + .6, F.z - 2.2, 1.3, TS.leaf, 0xc79a72, 5); tree(sp, XF + 1.2, N.z - 2.4, 1.2, [0xf9b8c8, 0xf5a0b6, 0xfdd3dc], 0xc79a72, 9, -.1);
  flowers(sp, -e1 - .6, N.z - 1, 8, 3, [0xffffff, 0xffe08a, 0xf9b8c8], 4); flowers(sp, e1 + .9, F.z + 2.4, 8, 3, [0xffe08a, 0xffffff, 0xf9b8c8], 7);
  live(c, sp.mesh({ lift: .22 })); live(c, glowMesh(gl2));
  c.light(-e1 + .3, 1.3, N.z - 2.3, 0xffe9b0, 4, 8); c.light(0, 1.6, zA + 1.2, 0xffe9b0, 4, 10);
  [[-9, 1.2, zd + 13, 1.6, 0], [8.5, 0, zd + 16, 1.5, 2], [xd + 3.5, Hd - 1.9, zd + 7.5, 1.9, 1], [xd - 3, Hd - 1.2, zd + 6.5, 2.1, 4], [xd + 1, Hd + .6, zd + 5, 2.5, 3], [xd + 8, Hd - .6, zd + 4, 2, 7], [-14, -1.5, zA + 6, 1.8, 5], [14, -1.8, zA + 9, 1.8, 6]].forEach(([x, y, z, s2, ph], k) => puff(c, x, y, z, s2, ph, [0xf6faff, 0xe2f0ea], 40 + k, 1.4));
}

// 너른 땅 한 장: 바탕에 얼룩을 흩어 놓는다
function land(c, [base, dark, light], { z = 0, n = 40, area = 30, seed = 3, extra = null } = {}) {
  const gp = new Part(), r = rng(seed); gp.add(G.box(), base, 0, -.3, z, 160, .6, 120);
  for (let i = 0; i < n; i++) gp.add(G.disc(7), r() > .5 ? dark : light, (r() - .5) * area, .004 + i * .0003, z + (r() - .5) * area * .8 + 3, .4 + r() * .9, 1, .22 + r() * .4, 0, r() * 3);
  if (extra) extra(gp); return live(c, gp.mesh({ shadow: false, lift: .16 }));
}
const farHills = (c, cols, z, y = -.4, seed = 2) => { const far = new Part(), r = rng(seed); for (let i = 0; i < 7; i++) { const x = -48 + i * 16 + r() * 5, sc = 8 + r() * 6; far.add(G.half(10), cols[i % 3], x, y, z - r() * 8, sc * 1.6, sc * .5, sc); } return live(c, far.mesh({ shadow: false, lift: .3 }), true); };
const DAY = { top: 0x62b4f2, mid: 0xa6dcfa, hor: 0xeaf8ff, fog: 0xe6f4ea, fogNear: 40, fogFar: 140, sun: 0xfff0d6, sunI: 1.4, sunDir: [-5, 7.5, 6], hemiSky: 0xd8e8ff, hemiGround: 0xc4d6a0, hemiI: 1.0, disc: 0xfffbe8, discPos: [-.2, .5, -1], discSize: 0, stars: 0, ridge: [0xbfe6c4, 0xcdebd0, 0xdcf2e0] };

// ---------- 할아버지 마당: 햇살 든 초가 마당 ----------
function yard(c) {
  c.hooks.mood = DAY; setPropAccent();
  M2.ground(c, { yard: [0, -.6, 5.2, 5.4], seed: 8 }); M2.skyline(c);
  const bg = new Part();
  M2.cottage(bg, 2.9, -5.4, -.34); M2.stoneWall(bg, -9.6, -8.8, -.8, -7.7, 2); M2.stoneWall(bg, 4.2, -8.0, 11, -9.3, 5); M2.stoneWall(bg, -8.4, -6.3, -6.9, -.8, 8);
  M2.tree(bg, -2.9, -3.3, 1.3, 0xf7a04a, 4); for (const [x, z, sc] of [[3.7, -1.9, 1], [4.4, -1.5, .75], [4.5, -2.3, .85], [3.9, -1.1, .6]]) M2.jar(bg, x, z, sc);
  for (const [x, z, sc, sd] of [[-6.5, -11, 1.9, 2], [-3.4, -12.5, 1.6, 5], [8.5, -12, 2, 7], [1, -13.5, 1.5, 9], [11, -9, 1.8, 11]]) M2.tree(bg, x, z, sc, null, sd);
  M2.bush(bg, -4.2, .6, 1, 0xf79a8a); M2.bush(bg, 4.2, 1.2, .9, 0xfbd978); flowers(bg, -3.5, -.5, 10, 4, [0xffffff, 0xfbd978, 0xf9b8c8], 2); flowers(bg, 4, 1, 8, 3, [0xffffff, 0xf9b8c8], 6);
  // 평상: 둥근 모서리의 넓은 마루
  bg.add(G.rbox(2.5, 1.7, .09, .16), 0xf6d9b0, 0, .38 - .045, 0, 1, 1, 1, Math.PI / 2).add(G.rbox(2.4, 1.6, .05, .14), 0xd49e6e, 0, .28, 0, 1, 1, 1, Math.PI / 2); for (const sx of [-1, 1]) for (const sz of [-1, 1]) bg.add(G.cyl(1, .8, 8), 0xd49e6e, sx * 1.05, .14, sz * .65, .07, .28, .07);
  live(c, bg.mesh({ lift: .2 }));
  const lp = makeProp('lantern'); lp.position.set(-1.75, 0, -.5); lp.rotation.y = .5; c.live(lp); c.light(-1.5, 1.1, -.2, 0xffe0a0, 3, 8);
  for (let i = 0; i < 3; i++) puff(c, 4.9 + i * .5, 4.2 + i * .9, -6.2, .28 + i * .1, i * 2, [0xffffff, 0xf6f0ea], 60 + i, .25); // 굴뚝 연기
}

// ---------- 장터: 본보기와 같은 밝은 좌판 거리(자리는 본편 그대로) ----------
function market(c) {
  const { S, big: b } = c; c.hooks.mood = DAY; setPropAccent(0xf79a8a, 0x8fc4ee);
  M2.ground(c, { yard: [0, -2.5, 7 * b, 9 * b], seed: 5 }); M2.skyline(c);
  const SP = [[S.left_far.x - .5 * b, S.left_far.z - 2.1 * b, .25, 0x9adcc0], [S.right_near.x + 1.5 * b, S.right_near.z - .9 * b, -.75, 0xf79a8a], [S.right_far.x + 1.6 * b, S.right_far.z - 1.8 * b, -.4, 0x8fc4ee], [S.left_near.x - 1.9 * b, S.left_near.z - .6 * b, .8, 0xfbd978], [0, S.center_far.z - 5.5 * b, 0, 0xc9b3ea]];
  SP.forEach(([x, z, ry, col], i) => { const q = new Part(); M2.stall(q, 0, 0, 0, col, i); const m = q.mesh({ lift: .2 }); m.position.set(x, 0, z); m.rotation.y = ry; m.scale.setScalar(b * (i === 4 ? .9 : 1)); c.live(m); });
  const bg = new Part();
  M2.bunting(bg, S.left_far.x - 2.5 * b, S.left_far.z - 1, S.right_far.x + 2.5 * b, S.right_far.z - 1.5, 3.6 * b, 11); M2.bunting(bg, S.left_near.x - 2.2 * b, S.left_near.z + .4, S.right_near.x + 2.6 * b, S.right_near.z, 3.3 * b, 9);
  M2.cottage(bg, -9, S.center_far.z - 9, .3); M2.cottage(bg, 9.5, S.center_far.z - 8, -.4, 0xfde6d0); M2.tree(bg, -6.5, S.center_far.z - 5, 1.5, null, 3); M2.tree(bg, 7, S.center_far.z - 6, 1.6, 0xf7a04a, 6);
  M2.bush(bg, S.left_near.x - 3.6, S.left_near.z + 1.8, 1, 0xf9b8c8); M2.bush(bg, S.right_near.x + 3.6, S.right_near.z + 1.6, 1, 0xfbd978);
  live(c, bg.mesh({ lift: .2 }));
  for (const [k, x, y, z, ry, sc] of [['cart', S.left_near.x - .6, 0, S.left_near.z + 2.6, .6, 1], ['basket', S.right_near.x + .2 * b, 0, S.right_near.z + 1.6, 0, 1], ['box', S.left_far.x + 1.6 * b, 0, S.left_far.z - .6, 0, b]]) { const o = makeProp(k); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(sc); c.live(o); }
  // 하늘에 뜬 연 다섯(옛 물고기 등 자리)
  for (let i = 0; i < 5; i++) { const f = M2.kite([0xf79a8a, 0xfbd978, 0x9adcc0, 0x8fc4ee, 0xc9b3ea][i]); f.scale.setScalar(b * .8); f.userData.tick = (t) => { const a = t * (.12 + i * .017) + i * 1.3, rad = .7 + i * .22; f.position.set(1.6 + i * .75 + Math.cos(a) * rad, (3.5 + Math.sin(t * .5 + i) * .3 + i * .3) * b, -10 - i * 1.3 + Math.sin(a) * rad * .6); /* 가까이서 크게 돌면 위쪽 단추를 덮는다. 멀리 오른쪽 하늘에서 작게 돈다 */ f.rotation.y = -a - Math.PI / 2; f.rotation.z = Math.sin(t * 2 + i) * .1; }; c.live(f); }
}

// ---------- 깊은 우물: 푸르스름한 풀밭 한가운데 ----------
const WL = { grass: [0x8fd8c8, 0x78c8ba, 0xa8e6d8], stone: [0xd9dcec, 0xc4c8e0, 0xe8eaf4, 0xf3dcd6], leaf: [0x7fcfc0, 0x66bfb2, 0xa0e0d2] };
const WELL_MOOD = { ...DAY, top: 0x5aa6ea, mid: 0xa0d8f4, hor: 0xe4f6f4, fog: 0xdcf2f0, hemiGround: 0xa8dcd0, ridge: [0xa8dcd4, 0xbce6de, 0xd2f0ea] };
function well(c) {
  const { S } = c, z = S.center_far.z + 1.2; c.hooks.mood = WELL_MOOD; setPropAccent(0xf7b0a0, 0x8fd0e0);
  land(c, WL.grass, { z: 0, seed: 4, extra: (gp) => path(gp, 0, 9.5, 0, z + 1.8, 1.4, [0xfdeccc, 0xf3d8ac, 0xfff6e2], 2) }); farHills(c, [0xa8dcd4, 0xbce6de, 0x98d0cc], -34);
  const p = new Part(); p.add(G.lathe([[1.24, 0], [1.42, .04], [1.42, .5], [1.34, .62], [1.2, .62], [1.2, .3]], 20), 0xe2e4f0, 0, 0, z);
  for (let i = 0; i < 12; i++) p.add(G.ball(8), WL.stone[i % 4], Math.cos(i * .5236) * 1.32, .63, z + Math.sin(i * .5236) * 1.32, .32, .17, .25, 0, -i * .5236);
  tree(p, -3.6, z - 2.5, 1.7, WL.leaf, 0xc79a72, 3); tree(p, 3.4, z - 1.5, 1.5, [0xf9b8c8, 0xf5a0b6, 0xfdd3dc], 0xc79a72, 5); stones(p, -2.8, z + 1.2, 3, .8, WL.stone, 2);
  bush(p, 2.6, z + 1.6, 1, WL.leaf, 0xffe08a); flowers(p, 2, z + 2.2, 10, 5, [0xffffff, 0xffe08a, 0xf9b8c8], 3); flowers(p, -2.4, z + 2.6, 10, 5, [0xffffff, 0xd8c6f2], 9);
  live(c, p.mesh({ lift: .22, side: THREE.DoubleSide }));
  // 물낯: 본편이 여기에 그림을 입힌다(재질을 따로 둔다)
  const wm = new THREE.Mesh(new THREE.CircleGeometry(1.22, 24), once('wellWater', () => new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }))); wm.material.map = null; wm.material.needsUpdate = true; wm.rotation.x = -Math.PI / 2; wm.position.set(0, .5, z); wm.userData.live = true; c.live(wm); c.hooks.water = wm; c.hooks.wellPos = new THREE.Vector3(0, .5, z);
  c.light(0, 1.3, z, 0xcfeeff, 3, 9);
}

// ---------- 동트는 고개: 복숭앗빛 해돋이 ----------
const DP = { ground: [0xf6d2b8, 0xecc0a4, 0xfde4d0], hill: [0xf2b8a8, 0xf6c8b4, 0xeaa89c], leaf: [0xa9dcb0, 0x90cc9c, 0xc4eac4] };
const DAWN_MOOD = { top: 0x8fb8f2, mid: 0xffd2c4, hor: 0xfff0c8, fog: 0xfde4d4, fogNear: 34, fogFar: 130, sun: 0xfff0d6, sunI: 1.35, sunDir: [3, 5, -9], hemiSky: 0xffe8dc, hemiGround: 0xf0c8b0, hemiI: 1.05, disc: 0xfff4c8, discPos: [.08, .16, -1], discSize: .09, stars: 0, ridge: [0xf6c8b8, 0xf9d6c6, 0xfce4d6] };
function dawnPass(c) {
  const { S } = c, CF = S.center_far; c.hooks.mood = DAWN_MOOD; setPropAccent(0xf79a8a, 0xffd978);
  land(c, DP.ground, { seed: 6, extra: (gp) => path(gp, 0, 9.5, CF.x, CF.z - 6, 1.7, [0xfff3dc, 0xf6dcb8, 0xffffff], 2) });
  const p = new Part(); p.add(G.half(12), DP.hill[0], -15, -1.2, CF.z - 5, 16, 4.4, 12.8).add(G.half(12), DP.hill[1], 15, -1.4, CF.z - 4, 14, 5.2, 11.2);
  tree(p, S.left_far.x - 1.6, S.left_far.z - .8, 1.8, DP.leaf, 0xc79a72, 7); stones(p, S.right_near.x + 2.2, S.right_near.z, 4, 1.1, [0xfff3e6, 0xf3dcd6, 0xe8dcec], 3); stones(p, S.left_near.x - 2.4, S.left_near.z + .6, 3, .9, [0xfff3e6, 0xf3dcd6, 0xe8dcec], 7);
  flowers(p, -3, 1, 12, 7, [0xffffff, 0xffe08a, 0xf9b8c8], 2); flowers(p, 3.2, .2, 12, 7, [0xffe08a, 0xffffff], 4);
  // 고갯마루: 길 양쪽의 둥근 기둥과 솟대(새가 앉은 긴 장대)
  for (const [x, z, h] of [[CF.x - 2.1, CF.z - 2.6, 2.1], [CF.x + 2.2, CF.z - 3.0, 1.85]]) p.add(G.cyl(.85, 1, 10), 0xe9b98a, x, h / 2, z, .2, h, .2).add(G.ball(10), 0xf6d9b0, x, h + .05, z, .26, .22, .26).add(G.torus(.2, 10), 0xf79a8a, x, h * .78, z, .21, .21, .21, Math.PI / 2);
  for (const [x, z, h, ry] of [[CF.x + 3.3, CF.z - 4.2, 4.2, 0], [CF.x - 3.4, CF.z - 4.6, 3.4, 2.6]]) p.add(G.cyl(.7, 1, 6), 0xd49e6e, x, h / 2, z, .045, h, .045).add(G.ball(8), 0xfff6e6, x + Math.cos(ry) * .06, h + .1, z - Math.sin(ry) * .06, .2, .12, .11, 0, ry).add(G.ball(6), 0xfff6e6, x + Math.cos(ry) * .22, h + .19, z - Math.sin(ry) * .22, .08).add(G.cone(4), 0xffd978, x + Math.cos(ry) * .33, h + .18, z - Math.sin(ry) * .33, .03, .1, .03, 0, ry, -Math.PI / 2);
  live(c, p.mesh({ lift: .22 }));
  for (const [x, z, sc] of [[S.right_far.x + 1.2, S.right_far.z - .3, 1], [S.right_far.x + 2.1, S.right_far.z - 1.2, 1.5]]) { const o = makeProp('stone_pile'); o.position.set(x, 0, z); o.scale.setScalar(sc); c.live(o); }
  const FM = once('flagToon', () => toonMat({ lift: .3, side: THREE.DoubleSide }));
  for (let i = 0; i < 5; i++) { const fl = new Part().add(G.box(), [0xf79a8a, 0xffd978, 0x8fc4ee, 0xfff6e6, 0xa9dcb0][i], 0, 0, 0, .16, .5, .012).mesh({ shadow: false }); fl.material = FM; fl.position.set(S.right_far.x + 1.1 + i * .22, 1.5 - i * .1, S.right_far.z - .3 - i * .2); fl.userData.wave = true; c.live(fl); }
  puff(c, -12, 5, CF.z - 14, 2.2, 1, [0xffffff, 0xffe8dc], 70, 1.2); puff(c, 10, 6.5, CF.z - 18, 2.6, 3, [0xffffff, 0xffe8dc], 71, 1.2);
}

// ---------- 모닥불 쉼터: 숲 속 빈터 ----------
const CAMP_MOOD = { ...DAY, top: 0x7f9ef0, mid: 0xc4c0f6, hor: 0xffdccc, fog: 0xe6dcf2, hemiGround: 0xb8d8b0, sunI: 1.25, ridge: [0xb8d8c4, 0xc8dcd8, 0xdce4ec] };
function campfire(c) {
  const { S } = c; c.hooks.mood = CAMP_MOOD; setPropAccent(0xf79a8a, 0xa9dcb0);
  land(c, [0x9adcae, 0x84cc9c, 0xb6eac4], { seed: 3, extra: (gp) => path(gp, 0, 9.5, 0, S.center_far.z - 6, 1.4, [0xfdeccc, 0xf3d8ac, 0xfff6e2], 2) }); farHills(c, [0xa8d8c0, 0xb8dcd4, 0xc8dce4], -36);
  const p = new Part(); for (let i = 0; i < 9; i++) { const x = (i % 2 ? 1 : -1) * (4.2 + c.rnd() * 5), z = S.center_far.z - 5 + c.rnd() * 9; tree(p, x, z, 1.5 + c.rnd() * 1.0, i % 3 ? [0x7fd0a0, 0x68c090, 0xa0e0b8] : [0x9adcae, 0x84cc9c, 0xb6eac4], 0xc79a72, i + 2); }
  stones(p, S.left_near.x - 2.6, S.left_near.z, 4, 1, [0xe8eaf4, 0xd9dcec, 0xf3dcd6], 2); stones(p, S.right_near.x + 2.6, S.right_near.z + .5, 3, .9, [0xe8eaf4, 0xd9dcec, 0xf3dcd6], 6); flowers(p, 0, 1, 14, 8, [0xffffff, 0xffe08a, 0xf9b8c8], 3);
  live(c, p.mesh({ lift: .22 }));
  const f = makeProp('fire'); f.position.set(0, 0, S.center_near.z - .6); c.live(f); c.light(0, .7, S.center_near.z - .6, 0xffb070, 4, 9);
}

// ---------- 물이 든 마을: 옥빛 물 위의 지붕들 ----------
const FV = { water: 0x7fd6d8, waterL: 0xb4ecec, straw: 0xefc46a, strawD: 0xdcae54, strawL: 0xf5d488, rope: 0xe0a860, wood: [0xe6b98a, 0xd9a878], wall: 0xfff3dc, bulb: [0xffe08a, 0xffb8a0, 0xfff0b0, 0xf9b8c8] };
const FLOOD_MOOD = { ...DAY, top: 0x5ab8e8, mid: 0xa8e4f0, hor: 0xf0fbf4, fog: 0xdcf4f0, fogNear: 36, fogFar: 150, hemiGround: 0xa8e0dc, ridge: [0xa8dcdc, 0xbce8e4, 0xd0f0ec] };
// 발 디디는 지붕: 윗면이 평평한 볏짚 더미
function raft(p, x, z, rx, rz, seed) {
  const rr = rng(seed); p.add(G.lathe([[1.13, -.58], [1.1, -.42], [1, -.13], [.84, 0], [.0001, 0]], 20), FV.strawD, x, 0, z, rx, 1, rz).add(G.disc(20), FV.straw, x, .004, z, rx * .84, 1, rz * .84).add(G.disc(18), FV.strawL, x, .008, z, rx * .6, 1, rz * .6).add(G.disc(14), FV.straw, x, .012, z, rx * .32, 1, rz * .32);
  for (let i = 0; i < 12; i++) { const th = i * Math.PI / 6 + .2, cx = Math.sin(th) * rx, cz = Math.cos(th) * rz; p.rod(FV.rope, x, .02, z, x + cx * .93, .02, z + cz * .93, .018, 4); }
  for (let i = 0; i < 9; i++) { const a = rr() * 6.28, q = .25 + rr() * .6; p.add(G.disc(7), i % 2 ? FV.strawL : FV.strawD, x + Math.cos(a) * rx * q, .016, z + Math.sin(a) * rz * q, .36, 1, .2, 0, rr() * 3); }
}
// 두 점 사이에 늘어진 알전구 줄
function bulbs(line, glow, a, b, n, sag, k0 = 0) { let px = a[0], py = a[1], pz = a[2]; for (let i = 1; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, z = a[2] + (b[2] - a[2]) * t; line.rod(0xd49e6e, px, py, pz, x, y, z, .012, 3); if (i < n) glow.add(G.ball(7), FV.bulb[(i + k0) % 4], x, y - .1, z, .1); px = x; py = y; pz = z; } }
function floodVillage(c) {
  const { S } = c, tall = S.home.z < 2, N = S.left_near, F = S.left_far, CF = S.center_far, H = S.home, nx = Math.abs(N.x), fx = Math.abs(F.x), r = rng(13), WY = -.5;
  c.hooks.mood = FLOOD_MOOD; setPropAccent(0xf79a8a, 0x7fd0d8);
  water(c, FV.water, WY, -80, 300, 200); live(c, ripples(c, 34, { x0: -30, x1: 30, z0: 8, z1: -50, y: WY + .015, color: FV.waterL, seed: 5, speed: .2 }));
  // 발 디디는 지붕 넷과 널다리
  const zf = N.z - 2.3, zn = H.z + 4.6, A = { x: 0, z: (zf + zn) / 2, rx: nx + 2.5, rz: (zn - zf) / 2 };
  const rf = Math.min(1.75, Math.hypot(fx, CF.z - F.z) / 2 - .04), far = [{ x: -fx - .25, z: F.z - .1, rx: rf + .3, rz: rf }, { x: fx + .25, z: F.z - .1, rx: rf + .3, rz: rf }, { x: 0, z: CF.z - .25, rx: rf + .15, rz: rf }];
  const p = new Part(), line = new Part(), glowP = new Part(); raft(p, A.x, A.z, A.rx, A.rz, 2); far.forEach((f, i) => raft(p, f.x, f.z, f.rx, f.rz, 5 + i));
  const inE = (e, x, z, m = 0) => ((x - e.x) / (e.rx - m)) ** 2 + ((z - e.z) / (e.rz - m)) ** 2 < 1;
  [[-fx, F.z, far[0]], [fx, F.z, far[1]], [0, CF.z, far[2]]].forEach(([tx, tz, e]) => { // 집 자리에서 대상까지 곧은 길을 따라 널을 놓는다
    const dx = tx - H.x, dz = tz - H.z, len = Math.hypot(dx, dz), ang = Math.atan2(dx, dz); let n = 0;
    for (let s2 = 0; s2 < len; s2 += .34) { const x = H.x + dx * s2 / len, z = H.z + dz * s2 / len; if (inE(A, x, z, .45) || inE(e, x, z, .4)) continue; p.add(G.box(), FV.wood[n % 2], x, -.035, z, 1.15 + (r() - .5) * .12, .07, .3, 0, ang + (r() - .5) * .08); if (n % 4 === 1) for (const sx of [-1, 1]) p.add(G.ball(7), 0xf79a8a, x + Math.cos(ang) * sx * .5, -.3, z - Math.sin(ang) * sx * .5, .2, .18, .2); n++; }
  });
  // 알전구 줄: 지붕에서 지붕으로 길을 잇는다
  const pole = (x, z, h = 2.3) => { p.add(G.cyl(.8, 1, 7), 0xfff6e6, x, h / 2 - .25, z, .05, h + .5, .05).add(G.ball(7), 0xf79a8a, x, h + .02, z, .08); return [x, h, z]; };
  const pa = [pole(-A.rx * .62, zf + .55), pole(A.rx * .62, zf + .55)], pf = [pole(far[0].x - far[0].rx * .7, far[0].z - far[0].rz * .45, 2.5), pole(far[1].x + far[1].rx * .7, far[1].z - far[1].rz * .45, 2.5), pole(far[2].x + (tall ? .9 : 1.0), far[2].z - far[2].rz * .75, 2.7)];
  bulbs(line, glowP, pa[0], pf[0], 6, .45); bulbs(line, glowP, pa[1], pf[1], 6, .45, 1); bulbs(line, glowP, pf[0], pf[2], 5, .4, 2); bulbs(line, glowP, pf[2], pf[1], 5, .4, 3);
  // 멀리 떠가는 지붕들(두 무리가 엇갈려 흔들린다)
  const zb = CF.z, far2 = [[-5.6, zb - 3.2, 1, .3], [5.2, zb - 4.6, 1.1, -.4], [-1.2, zb - 8.5, 1.2, .1], [8.5, zb - 10, 1, -.2], [-9.5, zb - 9, 1.15, .5], [3.4, zb - 14, 1.3, .2], [-6, zb - 17, 1.3, -.3], [12, zb - 19, 1.4, .1], [-14, zb - 22, 1.5, .2], [1, zb - 25, 1.5, 0]];
  if (!tall) far2.push([-9.5, F.z + 1.5, 1.05, .7], [9.8, F.z + .5, 1, -.7]);
  const HP = [new Part(), new Part()], HG = [new Part(), new Part()];
  far2.forEach(([x, z, sc, ry], i) => { const q = HP[i % 2], g = HG[i % 2], w = 2.5 * sc, d = 1.9 * sc, cs = Math.cos(ry), sn = Math.sin(ry);
    q.add(G.box(), FV.wall, x, WY - .12, z, w * 1.5, .9, d * 1.45, 0, ry).add(G.half(12), i % 2 ? FV.straw : FV.strawD, x, WY + .5, z, w, 1.25 * sc, d, 0, ry).add(G.cyl(1, 1.04, 14), FV.strawD, x, WY + .5, z, w, .16, d, 0, ry).add(G.ball(7), FV.strawL, x, WY + .5 + 1.25 * sc, z, .22 * sc, .14 * sc, .22 * sc);
    g.add(G.box(), 0xfff0b0, x - w * .35 * cs + d * .73 * sn, WY + .2, z + w * .35 * sn + d * .73 * cs, .62 * sc, .24, .04, 0, ry); });
  HP.forEach((q, i) => { const g = new THREE.Group(); g.add(q.mesh({ lift: .22 }), glowMesh(HG[i])); g.userData.tick = (t) => { g.position.y = Math.sin(t * .7 + i * 2.2) * .045; g.rotation.z = Math.sin(t * .5 + i) * .004; }; c.live(g); });
  bulbs(line, glowP, pf[0], [far2[0][0] + 1, 2.3, far2[0][1]], 5, .5); bulbs(line, glowP, pf[1], [far2[1][0] - 1, 2.3, far2[1][1]], 5, .5, 1); bulbs(line, glowP, pf[2], [far2[2][0], 2.5, far2[2][1]], 5, .6, 2); bulbs(line, glowP, [far2[2][0], 2.5, far2[2][1]], [far2[5][0], 2.6, far2[5][1]], 6, .7, 3);
  // 떠다니는 살림: 함지박, 박, 널빤지
  const bp = new Part(); for (const [x, z, k] of [[-A.rx - 1.2, N.z - .5, 0], [A.rx + 1.4, N.z - 1.6, 1], [-1.6, (zf + F.z) / 2, 2], [1.9, (zf + F.z) / 2 - .8, 0], [fx + 2.6, F.z - 2.4, 1], [-fx - 2.8, F.z - 2.8, 2]]) { if (k === 0) bp.add(G.cyl(1, .8, 10, true), 0xe6b98a, x, WY + .1, z, .34, .3, .34).add(G.disc(10), 0xf6d9b0, x, WY, z, .28); else if (k === 1) bp.add(G.ball(8), 0xc6ee9a, x, WY + .06, z, .2, .17, .2); else bp.add(G.box(), 0xe6b98a, x, WY + .02, z, .9, .05, .3, 0, x); }
  const bob = bp.mesh({ lift: .22, side: THREE.DoubleSide }); bob.userData.tick = (t) => { bob.position.y = Math.sin(t * .9) * .03; }; c.live(bob);
  // 발 디디는 지붕 위의 굴뚝과 연기
  p.add(G.cyl(.9, 1, 8), 0xfff3dc, -A.rx * .72, .35, A.z + .6, .28, .7, .28).add(G.cyl(1, 1, 8), 0xf79a8a, -A.rx * .72, .72, A.z + .6, .33, .08, .33);
  for (let i = 0; i < 3; i++) puff(c, -A.rx * .72 + .3 + i * .4, 1.4 + i * .8, A.z + .6, .22 + i * .1, i * 2, [0xffffff, 0xf0f8f8], 80 + i, .25);
  live(c, p.mesh({ lift: .22 })); live(c, line.mesh({ shadow: false })); live(c, glowMesh(glowP));
  farHills(c, [0xa8dcdc, 0xbce8e4, 0x98d0d4], zb - 60, -.9);
  c.light(0, 2.1, zf + .2, 0xffe9b0, 4, 11); c.light(0, 2.3, (F.z + CF.z) / 2, 0xffe9b0, 4, 11);
  // 하늘로 띄워 보내는 불빛(둥근 빛 방울이 천천히 오른다)
  { const n = 16, rr = rng(31), base = [], pos = new Float32Array(n * 3), col = [], K = new THREE.Color(); for (let i = 0; i < n; i++) { base.push([(rr() - .5) * (tall ? 22 : 50), rr(), zb - 8 - rr() * 30, rr() * 6.28]); K.set(FV.bulb[i % 4]); col.push(K.r, K.g, K.b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const pts = new THREE.Points(g, once('floatLight', () => new THREE.PointsMaterial({ map: glowTex(), size: 1.5, vertexColors: true, transparent: true, depthWrite: false, fog: false }))); pts.frustumCulled = false; pts.userData.noBlock = true;
    const tk = pts.userData.tick = (t) => { const A2 = g.attributes.position; for (let i = 0; i < n; i++) { const b = base[i], k = (b[1] + t * .012 * (1 + (i % 3) * .3)) % 1; A2.setXYZ(i, b[0] + Math.sin(t * .2 + b[3]) * .8 + k * 3, 2.5 + k * 24, b[2]); } A2.needsUpdate = true; }; tk(0); c.live(pts); }
}

// ---------- 별 뜨는 고개: 지나온 고장이 발아래 별자리로 ----------
const SP = { ground: [0xcfc4f2, 0xbcb0e8, 0xe0d8fa], rock: [0xb8aee8, 0xa69cdc, 0xcfc6f4], leaf: [0xa8c8e8, 0x90b4dc, 0xc0dcf4] };
const STAR_MOOD = { top: 0x5a5ad8, mid: 0x9a94f0, hor: 0xffcfe0, fog: 0xcfc6f6, fogNear: 34, fogFar: 150, sun: 0xfff0ea, sunI: 1.25, sunDir: [-5, 7, 6], hemiSky: 0xdcd8ff, hemiGround: 0xc8b8e8, hemiI: 1.05, disc: 0xfff6d8, discPos: [-.3, .4, -1], discSize: .03, stars: .6, ridge: [0xb0a8f0, 0x9c94e8, 0x8880dc] };
const LANDS = [
  { u: .16, v: .2, c: 0xffd08a, pts: [[0, 0], [.02, -.05], [.045, .0], [.03, .06], [-.02, .05], [-.035, -.02]], ring: true }, // 장터
  { u: .33, v: .34, c: 0xa9e6c8, pts: [[-.05, .03], [-.025, -.03], [0, -.05], [.025, -.03], [.05, .03]] }, // 다리
  { u: .52, v: .26, c: 0xffb8a0, pts: [[-.03, .05], [-.03, -.02], [0, -.07], [.03, -.02], [.03, .05]], ring: true }, // 주막
  { u: .7, v: .42, c: 0x9fe0b8, pts: [[-.05, .06], [-.03, .06], [-.03, .01], [-.005, .01], [-.005, -.04], [.02, -.04], [.02, -.09]] }, // 돌계단
  { u: .47, v: .56, c: 0xbfd4ff, pts: [[-.05, -.02], [-.03, .04], [.03, .04], [.055, -.02], [0, -.02], [0, -.1]] }, // 나루
  { u: .27, v: .7, c: 0xfff0b0, pts: [[-.05, 0], [-.02, -.05], [.02, 0], [.05, -.05], [.08, 0]] }, // 물이 든 마을
  { u: .6, v: .84, c: 0xf9c8f0, pts: [[-.04, .04], [0, -.06], [.04, .04]] }, // 고개
];
function starPoints(list, size, key) { const pos = [], col = [], K = new THREE.Color(); for (const [x, y, z, cc] of list) { pos.push(x, y, z); K.set(cc); col.push(K.r, K.g, K.b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = once('sp' + key, () => new THREE.PointsMaterial({ map: starTex(), size, vertexColors: true, transparent: true, depthWrite: false, fog: false })), pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.userData.noBlock = true; pts.userData.tick = (t) => { m.opacity = .85 + .15 * Math.sin(t * 1.3 + size); }; return pts; }
function starPass(c) {
  const { S } = c, tall = S.home.z < 2, N = S.left_near, F = S.left_far, CF = S.center_far, r = rng(17), zE = CF.z - 7.8, XF = tall ? 4.4 : 5.6;
  c.hooks.mood = STAR_MOOD; setPropAccent(0xf9b8d8, 0xb0b8ff);
  // 고갯마루: 가운데는 평평하고 양옆은 둥근 바위 어깨로 솟는다. 벼랑 너머는 뚝 떨어진다.
  const gp = new Part(); gp.add(G.box(), SP.ground[0], 0, -.3, zE + 14, 60, .6, 28);
  for (let i = 0; i < 30; i++) gp.add(G.disc(7), r() > .5 ? SP.ground[1] : SP.ground[2], (r() - .5) * XF * 2.4, .004 + i * .0003, zE + 1 + r() * 18, .4 + r() * .9, 1, .22 + r() * .4, 0, r() * 3);
  path(gp, 0, 9.5, 0, zE + .6, 1.5, [0xd8cdf0, 0xc6bae6, 0xe4dbf7], 2); /* 하얗게 날아가 자리 표시가 묻히던 길을 한 단 낮췄다 */
  for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) { const z = zE - 1 + i * 2.6, d = 2 + r() * 3.5 + i * .15, k = sx < 0 ? 1.25 : .9; gp.add(G.ball(9), SP.rock[i % 3], sx * (XF + d), -.2, z + (r() - .5), 2.6 + d * .7, (1.2 + d * .8) * k, 2.4 + r()); }
  live(c, gp.mesh({ shadow: false, lift: .18 }));
  // 발아래: 지나온 고장들이 별자리와 작은 불빛으로 보인다
  const PW = 150, PH = 22, pz = zE - 24, py = 3.55 - PH / 2;
  const landT = canvasTex('bright_lowland', 1024, 256, (g, W, Hh) => { const gr = g.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, 'rgba(190,180,246,0)'); gr.addColorStop(.1, 'rgba(176,168,244,.92)'); gr.addColorStop(.5, 'rgba(140,134,232,1)'); gr.addColorStop(1, 'rgba(112,108,216,1)'); g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
    for (let i = 0; i < 5; i++) { const y = Hh * (.14 + i * .16), gh = g.createLinearGradient(0, y - 10, 0, y + 26); gh.addColorStop(0, 'rgba(214,206,255,0)'); gh.addColorStop(.3, `rgba(214,206,255,${.22 + i * .03})`); gh.addColorStop(1, 'rgba(214,206,255,0)'); g.fillStyle = gh; g.beginPath(); g.moveTo(0, y + 26); for (let x = 0; x <= W; x += 16) g.lineTo(x, y - 6 - Math.sin(x * .011 + i * 2) * 7 - Math.sin(x * .031 + i) * 3); g.lineTo(W, y + 26); g.fill(); } });
  const landM = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), once('lowland', () => new THREE.MeshBasicMaterial({ map: landT, transparent: true, depthWrite: false, fog: false }))); landM.renderOrder = -6; landM.frustumCulled = false; landM.position.set(0, py, pz); live(c, landM, true);
  const cx = tall ? 26 : 50, toW = (u, v) => [(u - .5) * 2 * cx * (.55 + v * .45), 3.2 - v * (tall ? 6.2 : 6.6), pz + .3];
  const seg = [], trail = [], lights = [];
  LANDS.forEach((ld) => { const P = ld.pts.map(([a, b]) => toW(ld.u + a * (tall ? 1.7 : 1.15), ld.v + b * .9)); P.forEach((q, k) => { lights.push([...q, ld.c]); if (k) seg.push(...P[k - 1], ...q); }); if (ld.ring) seg.push(...P[P.length - 1], ...P[0]); trail.push(toW(ld.u, ld.v)); });
  for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i]; for (let k = 1; k < 7; k++) { const t = k / 7; if (k % 2) seg.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2], a[0] + (b[0] - a[0]) * (t + .09), a[1] + (b[1] - a[1]) * (t + .09), a[2]); } }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3)); const ln = new THREE.LineSegments(g, once('starline', () => new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .7, fog: false, depthWrite: false }))); ln.frustumCulled = false; ln.renderOrder = -5; live(c, ln, true); }
  c.live(starPoints(lights, tall ? 1.9 : 2.4, 'land' + (tall ? 't' : 'w')));
  { const tiny = [], rr = rng(41); for (let i = 0; i < 70; i++) { const ld = LANDS[i % 7], q = toW(ld.u + (rr() - .5) * .2, Math.min(.97, Math.max(.05, ld.v + (rr() - .5) * .2))); tiny.push([q[0], q[1], q[2], i % 3 ? 0xfff0b0 : 0xffffff]); } c.live(starPoints(tiny, tall ? .7 : .9, 'tiny' + (tall ? 't' : 'w'))); }
  // 고개 위로 가득 뜬 별
  { const stl = [], rr = rng(51); for (let i = 0; i < 150; i++) { const th = -Math.PI / 2 + (rr() - .5) * 2.2, el = .09 + rr() * rr() * .7, R2 = 165; stl.push([Math.cos(th) * Math.cos(el) * R2, 3.5 + Math.sin(el) * R2, Math.sin(th) * Math.cos(el) * R2, [0xffffff, 0xfff0b0, 0xffd6e2, 0xdfe8ff][i % 4]]); } const sp2 = starPoints(stl, 4.6, 'sky'); sp2.renderOrder = -8.5; c.live(sp2); }
  // 고갯마루의 것들: 둥근 나무, 선돌과 오색 끈, 벼랑 끝의 낮은 돌
  const px = tall ? -3.9 : -5.4, p = new Part(), sx0 = tall ? -px + .3 : XF - 1.5, sz0 = F.z - 5.2;
  tree(p, px, F.z - 4.6, 1.8, SP.leaf, 0xc0a0b0, 7); stones(p, px - .6, F.z - 3.4, 3, 1.2, SP.rock, 3); stones(p, -px + 1.2, F.z - 1.5, 4, 1.3, SP.rock, 8);
  p.add(G.cap(.5, 1, 8), 0xe0d8fa, sx0, 1.2, sz0, .7, 1.25, .5, 0, .3, .05).add(G.cap(.5, 1, 8), 0xcfc6f4, sx0 + .9, .7, sz0 + .5, .52, .75, .4, 0, -.2, -.06);
  for (let i = 0; i < 9; i++) { const x = -XF + .6 + i * (XF * 2 - 1.2) / 8 + (r() - .5) * .5; if (Math.abs(x) < 1.3) continue; const k = .22 + r() * .16; p.add(G.ball(8), SP.rock[i % 3], x, .08, zE + .35 + r() * .3, k * 1.3, k * .7, k, 0, r() * 3); }
  flowers(p, -XF + 1.2, N.z - 1.5, 8, 3, [0xffffff, 0xfff0b0, 0xffd6e2], 3); flowers(p, XF - 1, F.z + 2, 8, 3, [0xffffff, 0xfff0b0], 7);
  live(c, p.mesh({ lift: .22 }));
  const FM = once('flagToon', () => toonMat({ lift: .3, side: THREE.DoubleSide }));
  for (let i = 0; i < 5; i++) { const fl = new Part().add(G.box(), [0xf9c8f0, 0xfff0b0, 0xa9c8ff, 0xffb8a0, 0xffffff][i], 0, 0, 0, .13, .42, .012).mesh({ shadow: false }); fl.material = FM; fl.position.set(sx0 + .18 + i * .17, 1.95 - i * .2, sz0 + .12 + i * .09); fl.userData.wave = true; c.live(fl); }
  c.light(0, 2.2, N.z - 1, 0xfff0e0, 3, 10);
}

export const BRIGHT = { bridge, ferry, inn, stone_stairs: stoneStairs, yard, market, well, dawn_pass: dawnPass, campfire, flood_village: floodVillage, star_pass: starPass };


