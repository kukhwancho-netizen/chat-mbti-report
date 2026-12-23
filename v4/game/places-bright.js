// 밝은 동화 마을 모습으로 다시 지은 고장들. 자리(슬롯)와 뜻은 그대로 두고 모양·색·빛만 바꾼다.
// 고장마다 빛깔이 다르다: 안개 다리는 민트와 연보라, 나루는 밝은 푸른 저녁.
// 조각은 Part로 한 덩이에 묶어 그리는 횟수를 줄인다(한 고장의 풍경이 스무 번 안쪽).
import { THREE, rng, canvasTex } from './kit.js';
import { Part, G, toonMat } from './look.js';

const kindsAt = (c, slot) => ((c.spec && c.spec.props) || []).filter(p => p.slot === slot).map(p => p.kind);
const live = (c, m, noBlock = false) => { if (noBlock) m.userData.noBlock = true; return c.live(m); };
// 재질은 한 번 만들어 되쓴다(장면을 다시 지어도 늘지 않는다)
const KEPT = new Map(), once = (k, make) => { let m = KEPT.get(k); if (!m) KEPT.set(k, m = make()); return m; };
const flat = (color) => once('flat' + color, () => new THREE.MeshBasicMaterial({ color, fog: true }));
// 둥근 나무, 덤불, 돌, 꽃, 부들
function tree(p, x, z, s, cols, trunk = 0xc79a72, seed = 1) {
  const r = rng(seed * 5 + 1); p.add(G.cyl(.7, 1, 8), trunk, x, .6 * s, z, .16 * s, 1.2 * s, .16 * s);
  for (const [dx, dy, dz, rr, k] of [[0, 1.7, 0, .8, 0], [-.52, 1.35, .1, .54, 1], [.5, 1.4, .05, .56, 0], [0, 2.25, -.05, .5, 2], [.1, 1.3, .42, .46, 2]]) p.add(G.ball(10), cols[k], x + dx * s, dy * s, z + dz * s, rr * s * (.94 + r() * .12));
}
const bush = (p, x, z, s, cols, flower) => { p.add(G.ball(8), cols[1], x, .22 * s, z, .44 * s, .3 * s, .36 * s).add(G.ball(8), cols[0], x + .3 * s, .2 * s, z + .1 * s, .3 * s, .24 * s, .28 * s); if (flower != null) for (const [dx, dy, dz] of [[-.2, .42, .2], [.1, .46, .25], [.36, .36, .28]]) p.add(G.ball(6), flower, x + dx * s, dy * s, z + dz * s, .06 * s); };
const stones = (p, x, z, n, s, cols, seed) => { const r = rng(seed); for (let i = 0; i < n; i++) { const k = (.22 + r() * .3) * s; p.add(G.ball(8), cols[i % cols.length], x + (r() - .5) * 1.4 * s, k * .5, z + (r() - .5) * .9 * s, k * 1.2, k * .8, k); } };
const flowers = (p, x, z, n, area, cols, seed) => { const r = rng(seed); for (let i = 0; i < n; i++) { const fx = x + (r() - .5) * area, fz = z + (r() - .5) * area * .6; p.rod(0x8fd08a, fx, 0, fz, fx, .16, fz, .012, 4).add(G.ball(6), cols[i % cols.length], fx, .19, fz, .055, .04, .055); } };
const reeds = (p, x, z, n, stem, top, seed) => { const r = rng(seed); for (let i = 0; i < n; i++) { const h = .8 + r() * .8, px = x + (r() - .5) * 1.5, pz = z + (r() - .5) * .9, lx = (r() - .5) * .16; p.rod(stem, px, -.2, pz, px + lx, h, pz, .022, 4); if (i % 2 === 0) p.add(G.cap(.5, 1, 6), top, px + lx, h + .08, pz, .1, .14, .1); } };
// 길: 납작한 둥근 판을 이어 놓는다
const path = (p, x1, z1, x2, z2, w, cols, seed) => { const r = rng(seed), n = Math.max(2, Math.round(Math.hypot(x2 - x1, z2 - z1) / (w * .55))); for (let i = 0; i <= n; i++) { const t = i / n; p.add(G.disc(10), cols[0], x1 + (x2 - x1) * t, .012, z1 + (z2 - z1) * t, w * .62, 1, w * .5, 0, r() * 3); } for (let i = 0; i < n * 2; i++) { const t = r(); p.add(G.disc(7), cols[1 + (i % 2)], x1 + (x2 - x1) * t + (r() - .5) * w * .7, .016 + i * .0003, z1 + (z2 - z1) * t, .12 + r() * .2, 1, .08 + r() * .14, 0, r() * 3); } };
// 등: 통통한 기둥 위의 둥근 불빛(종이 등이나 석등 모양은 쓰지 않는다)
const lampPost = (p, glow, x, z, h, post, bulb) => { p.add(G.cyl(.8, 1, 8), post, x, h / 2, z, .07, h, .07).add(G.ball(8), post, x, h, z, .1, .06, .1); glow.add(G.ball(10), bulb, x, h + .17, z, .15); };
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
const BR = { grass: 0x98deb8, grassD: 0x80d0a6, grassL: 0xb8ecd0, path: 0xfbe7c4, pathD: 0xf2d6a8, pathL: 0xfff3dc, leaf: [0x86d6b6, 0x6cc7a8, 0xa9e6c8], blossom: [0xf9b8c8, 0xf5a0b6, 0xfdd3dc], stone: [0xd9dcec, 0xc4c8e0, 0xe8eaf4], wood: 0xf0c796, woodD: 0xdba876, rope: 0xf79a8a, water: 0x9fdcf2, mist: 0xe6dcfb };
const BRIDGE_MOOD = { top: 0x8fd0f4, mid: 0xc6e6fa, hor: 0xf3eeff, fog: 0xe9e6fb, fogNear: 16, fogFar: 62, sun: 0xfff3dc, sunI: 1.4, sunDir: [-5, 7.5, 6], hemiSky: 0xdfe8ff, hemiGround: 0xb9e0c8, hemiI: 1.0, disc: 0xfffbe8, discPos: [-.2, .5, -1], discSize: 0, stars: 0, ridge: [0xcfe8e4, 0xdcdcf4, 0xe9e6fb] };
// 널마다 제 재질(하나씩 나타나고 사라진다). 다시 지을 때 같은 것을 되쓴다.
const PLANK = [];
const plankMat = (i) => { if (!PLANK[i]) { const s = toonMat({ lift: .2 }), m = s.clone(); m.onBeforeCompile = s.onBeforeCompile; m.customProgramCacheKey = s.customProgramCacheKey; m.transparent = true; PLANK[i] = m; } return PLANK[i]; };
function bridge(c) {
  const { S } = c, z0 = S.center_near.z - .3, bx = S.center_far.x, LEN = 11, W = 1.5, n = Math.round(LEN / .42);
  c.hooks.mood = BRIDGE_MOOD;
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
  [[0, 1.1, -9.6, 1.3, 0], [-3.4, .8, -7.6, 1.0, 2], [3.6, .9, -8.2, 1.05, 4], [-7.5, 1.2, -11, 1.5, 1], [8, 1.1, -10.5, 1.4, 3]].forEach(([x, y, dz, s, ph], k) => {
    const p = new Part(), rr = rng(30 + k); for (let i = 0; i < 6; i++) p.add(G.ball(9), i % 2 ? BR.mist : 0xf6f1ff, (i - 2.5) * .75 * s + (rr() - .5) * .3, (rr() - .3) * .35 * s, (rr() - .5) * .8 * s, (.62 + rr() * .4) * s, (.46 + rr() * .2) * s, (.55 + rr() * .3) * s);
    const m = p.mesh({ shadow: false, receive: false }); m.material = MM; m.renderOrder = 3; m.position.set(bx + x, y, z0 + dz); m.userData.noBlock = true; m.userData.tick = (t) => { m.position.x = bx + x + Math.sin(t * .13 + ph) * .7; m.position.y = y + Math.sin(t * .31 + ph * 2) * .08; }; c.live(m); });
  c.light(bx, 1.5, z0 + .6, 0xffe9b0, 4, 8); c.light(S.left_near.x - 3.4, 1.4, S.left_near.z - .3, 0xffe9b0, 3, 7);
}

// ---------- 사공 없는 나루: 밝은 푸른 저녁, 별이 흐르는 강 ----------
const FR = { sand: 0xf3dcd6, sandD: 0xe6c8cc, sandL: 0xfbece6, water: 0x7fa6f2, waterL: 0xa9c6fa, wood: [0xeecfa4, 0xe2bd8e, 0xf4d9b4], post: 0xfff6e6, leaf: [0x8fd0c8, 0x74bfc0, 0xb0e2d6], stone: [0xd8d2f0, 0xc3bce6, 0xe8e4f8], hull: 0xf79a8a, hullD: 0xe07f78, rim: 0xfff6e6, star: 0xffe9a0 };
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
  const { S } = c, tall = S.home.z < 2, N = S.left_near, F = S.left_far, CF = S.center_far, fx = Math.abs(F.x), r = rng(7);
  const zs = N.z - 2.3, WY = -.07; c.hooks.mood = FERRY_MOOD;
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
  for (let z = z0, i = 0; z > zEnd; z -= .2, i++) {
    const inWing = z < F.z + 1.3 && z > F.z - 1.3; let xl = -hw, xr = hw;
    if (z < F.z - 1.3) { const k = Math.min(1, (F.z - 1.3 - z) / 1.2); xl = -(hw + (1.15 - hw) * k); xr = -xl; }
    if (inWing) { xl = boatL ? -(fx - .68) : -(fx + 1.35); xr = boatR ? fx - .68 : fx + 1.35; } else if (z < F.z - 1.3) { if (boatL) xl = Math.max(xl, -(fx - .68)); if (boatR) xr = Math.min(xr, fx - .68); }
    const jl = (r() - .5) * .06, jr = (r() - .5) * .06; dk.rod(FR.wood[i % 3], xl - jl, -.1, z, xr + jr, -.1, z, .1, 6);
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

export const BRIGHT = { bridge, ferry };
