// 장소 조립 부품과 장소별 조립법. 조립법은 slot 자리(S)를 받아 그 둘레에 풍경을 놓는다.
import { THREE, mat, box, cyl, cone, ball, lathe, plane, at, sc, grp, jitter, glow, rng, canvasTex, textTex } from './kit.js';
import { hangingLantern, makeProp } from './props.js';
import { setPropAccent } from './props-bright.js';
import { BRIGHT, brightPath } from './places-bright.js'; // 밝은 동화 마을 모습으로 다시 지은 고장(같은 이름을 덮어쓴다)
import { LATE } from './places-late.js'; // 뒤쪽 네 고장(돌계단·나루·물이 든 마을·별 뜨는 고개)

const WOOD = 0x7a5638, WOOD_D = 0x4e3628, WOOD_L = 0xa98058, STRAW = 0xc9a560, STRAW_D = 0xa5823f, WALL = 0xe9dcc0, STONE = 0x8d8a84, STONE_D = 0x66646a, PINE = 0x3d6e58, PINE_D = 0x2f5a4a, LEAF = 0x5d8a5c, RED = 0xb5493a, INDIGO = 0x2f4468;
const lit = (c, ei = 1) => mat(c, { emissive: c, ei });

export function ground(color, { r = 70, patch = null, seed = 2 } = {}) {
  const g = new THREE.CircleGeometry(r, 48, 0, Math.PI * 2).toNonIndexed(); g.rotateX(-Math.PI / 2);
  // 가운데는 촘촘하게 다시 나눈 평면을 덧댄다
  const p = new THREE.PlaneGeometry(44, 44, 22, 22).toNonIndexed(); p.rotateX(-Math.PI / 2); p.translate(0, .01, -4);
  const c0 = new THREE.Color(color), c1 = new THREE.Color(patch ?? color).multiplyScalar(patch ? 1 : .86), rr = rng(seed), col = [];
  const P = p.attributes.position;
  for (let i = 0; i < P.count; i += 3) { const k = rr(); const c = c0.clone().lerp(c1, k * k); c.multiplyScalar(.94 + rr() * .1); for (let j = 0; j < 3; j++) col.push(c.r, c.g, c.b); }
  p.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(p, new THREE.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true;
  const far = new THREE.Mesh(g, mat(new THREE.Color(color).multiplyScalar(.9).getHex())); far.receiveShadow = false;
  return grp(far, m);
}
// 두 점을 잇는 흙길
// 길: 밝게 다시 지은 고장에서는 납작한 둥근 판을 이어 놓는다(밝은 모랫빛). 아직 옛 모습인 고장은 옛 길 그대로.
let brightNow = false;
export function pathStrip(a, b, w = 1.1, color = 0xc7b08a, seed = 1) { return brightNow ? brightPath(a, b, w, seed) : oldPathStrip(a, b, w, color, seed); }
function oldPathStrip(a, b, w = 1.1, color = 0xc7b08a, seed = 1) {
  const g = new THREE.Group(), d = new THREE.Vector3(b.x - a.x, 0, b.z - a.z), len = d.length(), n = Math.max(2, Math.round(len / .9)), r = rng(seed);
  for (let i = 0; i < n; i++) { const t = (i + .5) / n; const s = at(sc(cyl(w * (.46 + r() * .12), w * (.46 + r() * .12), .02, color, 7), 1, 1, .8 + r() * .3), a.x + d.x * t + (r() - .5) * .15, .015 + i * .0004, a.z + d.z * t + (r() - .5) * .15, 0, r() * 3, 0); s.castShadow = false; g.add(s); }
  return g;
}
export function pine(h = 4, seed = 1) {
  const r = rng(seed), g = grp(at(jitter(cyl(.07 * h / 4, .13 * h / 4, h * .55, WOOD_D, 6), .03, seed), 0, h * .27, 0));
  for (let i = 0; i < 3; i++) g.add(at(jitter(cone((1.25 - i * .3) * h / 4, h * .34, i % 2 ? PINE : PINE_D, 7), .1, seed + i), (r() - .5) * .1, h * (.5 + i * .19), (r() - .5) * .1, 0, r() * 3, 0));
  return g;
}
// 굽은 소나무(고개·절벽에 서는 나무)
export function oldPine(seed = 1) {
  const g = new THREE.Group(); let p = new THREE.Vector3(0, 0, 0), ang = .25;
  for (let i = 0; i < 4; i++) { const l = 1 - i * .12, seg = at(jitter(cyl(.1 - i * .018, .13 - i * .018, l, WOOD_D, 6), .015, seed + i), p.x + Math.sin(ang) * l / 2, p.y + Math.cos(ang) * l / 2, 0, 0, 0, -ang); g.add(seg); p.x += Math.sin(ang) * l; p.y += Math.cos(ang) * l; ang += .32; }
  for (const [x, y, z, s] of [[0, 0, 0, 1], [-.9, -.25, .2, .8], [.5, .3, -.3, .7], [-.2, -.7, -.3, .6]]) g.add(at(jitter(sc(ball(.75 * s, PINE, 1), 1.5, .42, 1.2), .08, seed + x * 7), p.x + x, p.y + y + .1, z));
  return g;
}
export function broadleaf(h = 3.4, color = LEAF, seed = 1) {
  const r = rng(seed), g = grp(at(jitter(cyl(.09, .16, h * .5, WOOD_D, 6), .03, seed), 0, h * .25, 0));
  for (let i = 0; i < 4; i++) g.add(at(jitter(ball(.7 + r() * .4, i % 2 ? color : new THREE.Color(color).multiplyScalar(.84).getHex(), 1), .12, seed + i), (r() - .5) * 1.1, h * .62 + r() * .7, (r() - .5) * 1.1));
  return g;
}
export function persimmon(seed = 1) {
  const r = rng(seed), g = grp(at(jitter(cyl(.1, .17, 1.7, 0x3f2f28, 6), .03, seed), 0, .85, 0, 0, 0, .06));
  const tips = [];
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + r(), l = 1.1 + r() * .7, el = .5 + r() * .5; const b = at(cyl(.025, .05, l, 0x3f2f28, 5), Math.cos(a) * Math.cos(el) * l / 2, 1.7 + Math.sin(el) * l / 2, Math.sin(a) * Math.cos(el) * l / 2); b.lookAt(Math.cos(a) * Math.cos(el) * l, 1.7 + Math.sin(el) * l, Math.sin(a) * Math.cos(el) * l); b.rotateX(Math.PI / 2); g.add(b); tips.push([Math.cos(a) * Math.cos(el) * l, 1.7 + Math.sin(el) * l, Math.sin(a) * Math.cos(el) * l]); }
  for (const t of tips) { g.add(at(jitter(sc(ball(.42, 0xb5713a, 1), 1.2, .6, 1.2), .08, t[0] * 9), t[0], t[1] + .1, t[2])); for (let k = 0; k < 3; k++) g.add(at(ball(.075, lit(0xe8752a, .35), 1), t[0] + (r() - .5) * .7, t[1] - .1 - r() * .35, t[2] + (r() - .5) * .7)); }
  return g;
}
export function rocks(n = 3, s = 1, seed = 1) { const r = rng(seed), g = new THREE.Group(); for (let i = 0; i < n; i++) { const k = (.25 + r() * .4) * s; g.add(at(jitter(sc(ball(k, i % 2 ? STONE : STONE_D, 1), 1.2, .7, 1), k * .16, seed + i), (r() - .5) * 1.6 * s, k * .3, (r() - .5) * 1.2 * s, 0, r() * 3, 0)); } return g; }
export function grass(n = 10, area = 3, color = 0x7a9a5a, seed = 1) { const r = rng(seed), g = new THREE.Group(); for (let i = 0; i < n; i++) { const x = (r() - .5) * area, z = (r() - .5) * area; for (let k = 0; k < 3; k++) { const b = at(cone(.035, .22 + r() * .16, color, 3), x + (r() - .5) * .1, .12, z + (r() - .5) * .1, (r() - .5) * .5, 0, (r() - .5) * .5); b.castShadow = false; g.add(b); } } return g; }
export function stoneWall(len = 6, h = .9, seed = 1) {
  const r = rng(seed), g = new THREE.Group(), n = Math.round(len / .42);
  for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) g.add(at(jitter(sc(ball(.24, (i + j) % 3 ? 0x9a938a : 0x7d7873, 1), 1.05, .72, .9), .03, seed + i * 3 + j), -len / 2 + (i + (j % 2) * .5) * .42, .16 + j * h / 3, (r() - .5) * .05));
  g.add(at(sc(box(len + .2, .16, .62, STRAW), 1), 0, h + .06, 0), at(box(len + .1, .1, .4, STRAW_D), 0, h + .17, 0));
  return g;
}
function paperDoorTex() {
  return canvasTex('door', 128, 160, (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#ffe2a6'); gr.addColorStop(1, '#f6b565'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.strokeStyle = '#4e3628'; g.lineWidth = 5; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * W / 4, 0); g.lineTo(i * W / 4, H); g.stroke(); } for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i * H / 6); g.lineTo(W, i * H / 6); g.stroke(); } g.lineWidth = 12; g.strokeRect(0, 0, W, H); });
}
export function litDoor(w = .8, h = 1.25) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: paperDoorTex(), fog: true })); m.userData.live = true; return m; }
// 초가집: 돌 기단, 흙벽, 나무 기둥, 마루, 둥근 볏짚 지붕
export function choga({ w = 5, d = 2.6, open = false, seed = 1 } = {}) {
  const g = new THREE.Group(), wh = 1.75;
  g.add(at(jitter(box(w + .5, .28, d + .6, 0x8a857c), .03, seed), 0, .14, 0));
  if (!open) g.add(at(box(w, wh, d, WALL), 0, .28 + wh / 2, 0));
  else g.add(at(box(w, wh, .12, WALL), 0, .28 + wh / 2, -d / 2 + .06), at(box(.12, wh, d, WALL), -w / 2 + .06, .28 + wh / 2, 0), at(box(.12, wh, d, WALL), w / 2 - .06, .28 + wh / 2, 0), at(box(w, .08, d, WOOD_L), 0, .5, 0));
  for (let i = 0; i <= 3; i++) g.add(at(box(.14, wh + .1, .14, WOOD_D), -w / 2 + i * w / 3, .28 + wh / 2, d / 2 + .02));
  g.add(at(box(w + .1, .14, .16, WOOD_D), 0, .28 + wh, d / 2 + .02), at(box(w, .1, .1, WOOD_D), 0, .75, d / 2 + .03));
  g.add(at(box(w * .62, .12, .7, WOOD_L), -w * .12, .52, d / 2 + .4), at(box(.1, .3, .1, WOOD_D), -w * .4, .38, d / 2 + .68), at(box(.1, .3, .1, WOOD_D), w * .16, .38, d / 2 + .68));
  if (!open) { g.add(at(litDoor(.82, 1.2), -w / 6, 1.32, d / 2 + .1), at(litDoor(.82, 1.2), w / 6 - .62, 1.32, d / 2 + .1)); g.add(at(litDoor(.6, .6), w / 3, 1.45, d / 2 + .1)); }
  // 지붕: 눌린 반구를 흔들어 볏짚 더미처럼
  const roof = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(STRAW)); roof.scale.set(w * .68, 1.25, d * .92); roof.position.y = .28 + wh - .02; jitter(roof, .035, seed + 5); roof.castShadow = true; g.add(roof);
  const eave = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.03, .16, 14), mat(STRAW_D)); eave.scale.set(w * .68, 1, d * .92); eave.position.y = .28 + wh + .02; g.add(eave);
  for (let i = -2; i <= 2; i++) g.add(at(box(.05, .04, d * 1.5, 0x8a6a30), i * w * .2, .28 + wh + 1.22 - Math.abs(i) * .2, 0, 0, 0, 0));
  g.userData.doorZ = d / 2;
  return g;
}
export function jars(n = 5, seed = 1) { const r = rng(seed), g = grp(at(jitter(box(1.9, .14, 1.2, 0x8a857c), .02, seed), 0, .07, 0)); for (let i = 0; i < n; i++) { const s = .7 + r() * .7; g.add(at(sc(lathe([[.12, 0], [.2, .1], [.22, .26], [.15, .38], [.17, .42], [0, .44]], i % 2 ? 0x5a3a2c : 0x6c4634, 9), s), -.7 + (i % 3) * .62 + r() * .1, .14, -.3 + Math.floor(i / 3) * .56)); } return g; }
export function pyeongsang(w = 2.3, d = 1.6, h = .38) { const g = grp(at(box(w, .07, d, WOOD_L), 0, h - .035, 0)); for (let i = 0; i < 7; i++) g.add(at(box(.015, .075, d, 0x8d6843), -w / 2 + (i + .5) * w / 7, h - .034, 0)); for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(box(.1, h - .07, .1, WOOD), x * (w / 2 - .12), (h - .07) / 2, z * (d / 2 - .12))); g.add(at(box(w - .1, .06, .06, WOOD), 0, h * .45, d / 2 - .12), at(box(w - .1, .06, .06, WOOD), 0, h * .45, -d / 2 + .12)); return g; }
// 장터 가게: 기둥 넷, 기운 차양, 좌판, 매단 등
export function stall({ w = 2.2, cloth = RED, big = 1, seed = 1, lamp = 0xffb860 } = {}) {
  const g = new THREE.Group(), r = rng(seed), h = 2.1;
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(cyl(.045, .055, h + (z < 0 ? .5 : 0), WOOD_D, 5), x * w / 2, (h + (z < 0 ? .5 : 0)) / 2, z * .7));
  const aw = at(box(w + .5, .05, 1.9, mat(cloth, { side: THREE.DoubleSide })), 0, h + .28, 0, -.33, 0, 0); g.add(aw);
  for (let i = 0; i < 5; i++) g.add(at(box((w + .5) / 5 - .04, .22, .02, i % 2 ? cloth : 0xf1ead9), -(w + .5) / 2 + (i + .5) * (w + .5) / 5, h - .12, .93));
  g.add(at(box(w, .08, 1, WOOD_L), 0, .78, 0), at(box(w - .1, .7, .06, WOOD), 0, .4, .45));
  for (let i = 0; i < 6; i++) { const c = [0xd9623a, 0xe9c05a, 0x8db3a4, 0xf1ead9, 0x7a4a34, 0x6f8f86][Math.floor(r() * 6)]; g.add(at(r() > .5 ? ball(.11, c, 1) : cyl(.1, .08, .16, c, 7), -w / 2 + .25 + i * (w - .5) / 5, .9, (r() - .5) * .5)); }
  const l1 = at(hangingLantern(lamp, 1.2), -w / 2 - .12, h - .35, .95), l2 = at(hangingLantern(lamp, 1.2), w / 2 + .12, h - .35, .95); g.add(l1, l2);
  g.scale.setScalar(big); g.userData.lanterns = [l1, l2]; return g;
}
// 처음 보는 천막: 둥근 지붕에 깃발. 크기와 밝기는 가게와 같게 둔다.
export function tent({ big = 1, cloth = 0x3f6d6a, lamp = 0xffb860 } = {}) {
  const g = new THREE.Group();
  g.add(at(cone(1.7, 1.5, mat(cloth, { side: THREE.DoubleSide }), 8, { open: true }), 0, 2.75, 0), at(cyl(1.7, 1.55, 2, mat(0xe6dcc4, { side: THREE.DoubleSide }), 8, { open: true }), 0, 1, 0));
  for (let i = 0; i < 8; i++) g.add(at(box(.5, .3, .02, i % 2 ? cloth : RED), Math.sin(i * .785 + .39) * 1.63, 1.95, Math.cos(i * .785 + .39) * 1.63, 0, i * .785 + .39, 0));
  g.add(at(box(.9, 1.7, .05, lit(0xf6b565, .55)), 0, .85, 1.56), at(box(.5, 1.7, .08, cloth), -.5, .85, 1.6, 0, 0, .08), at(cyl(.02, .02, .9, WOOD_D, 4), 0, 3.9, 0), at(box(.4, .22, .01, RED), .2, 4.2, 0));
  const l1 = at(hangingLantern(lamp, 1.2), -1.2, 1.75, 1.45), l2 = at(hangingLantern(lamp, 1.2), 1.2, 1.75, 1.45); g.add(l1, l2);
  g.scale.setScalar(big); g.userData.lanterns = [l1, l2]; return g;
}
export function lanternString(a, b, n = 6, colors = [0xffb860, 0xf08a5a, 0xffd890], sag = .5) {
  const g = new THREE.Group(), L = [];
  for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, z = a[2] + (b[2] - a[2]) * t; if (i > 0 && i < n) { const l = at(hangingLantern(colors[i % colors.length], .8), x, y - .14, z); g.add(l); L.push(l); } }
  const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t)); }
  const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x2a221a })); g.add(ln);
  g.userData.lanterns = L; return g;
}
export function water(w = 60, d = 30, color = 0x24406a, opacity = .9) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 24, 12), new THREE.MeshLambertMaterial({ color, flatShading: true, transparent: opacity < 1, opacity, emissive: color, emissiveIntensity: .25 })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
  const P = m.geometry.attributes.position, base = P.array.slice();
  m.userData.tick = (t) => { for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(base[i * 3] * .7 + t * .8) * .05 + Math.cos(base[i * 3 + 1] * .9 + t * .6) * .05); P.needsUpdate = true; m.geometry.computeVertexNormals(); };
  return m;
}
export function plankBridge(len = 9, w = 1.5) {
  const g = new THREE.Group(), planks = [], n = Math.round(len / .42);
  for (let i = 0; i < n; i++) { const p = at(box(w, .07, .36, i % 2 ? WOOD_L : 0x977048), 0, .32 + Math.sin(i / (n - 1) * Math.PI) * .28, -i * .42 - .2, 0, (Math.sin(i * 12.9) * .5) * .06, 0); p.userData.live = true; p.material = p.material.clone(); p.material.transparent = true; planks.push(p); g.add(p); }
  for (const x of [-1, 1]) for (let i = 0; i <= 4; i++) { const z = -i * len / 4, y = .32 + Math.sin(i / 4 * Math.PI) * .28; g.add(at(cyl(.045, .05, 1.1, WOOD_D, 5), x * (w / 2 + .05), y + .45, z)); if (i < 4) { const r = at(cyl(.02, .02, len / 4 + .1, 0xb89a66, 4), x * (w / 2 + .05), y + .88 + (Math.sin((i + .5) / 4 * Math.PI) - Math.sin(i / 4 * Math.PI)) * .14, z - len / 8, Math.PI / 2 + (Math.sin((i + 1) / 4 * Math.PI) - Math.sin(i / 4 * Math.PI)) * .28 / (len / 4), 0, 0); g.add(r); } }
  g.userData.planks = planks; return g;
}
export function stairs(n = 14, w = 2.2) { const g = new THREE.Group(); for (let i = 0; i < n; i++) g.add(at(jitter(box(w + Math.sin(i * 3.3) * .2, .22, .6, i % 2 ? 0x9a938a : 0x86817a), .025, i), Math.sin(i * 1.7) * .08, .11 + i * .22, -i * .55)); return g; }
export function hill(r = 6, h = 2.4, color = 0x6a7a5a, seed = 1) { const m = jitter(sc(ball(1, color, 2), r, h, r * .8), .04, seed); m.castShadow = false; return m; }
function flag(text, c = RED) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.42, .9), new THREE.MeshBasicMaterial({ map: textTex(text, { size: 128, color: '#f6efe0', bg: '#' + new THREE.Color(c).getHexString(), w: 96, h: 200, pad: .2 }), side: THREE.DoubleSide })); m.userData.live = true; m.userData.wave = true; return m; }

// ---------- 장소별 조립법 ----------
// ctx: { S(slot→Vector3), add(정적), live(움직이는 것), light(x,y,z,color,dist), big, rnd, back(z) }
const GROUND = { yard: [0xb99a72, 0xa8875f], market: [0x8a6a50, 0x74573f], bridge: [0x4a5a58, 0x3d4c4c], inn: [0x7a6048, 0x69503c], well: [0x6a7260, 0x5c6454], dawn_pass: [0xb8a07c, 0xa08a6a], forest: [0x4f6a4a, 0x425a40], field: [0x9aa868, 0x8a9a5a], water: [0x6a7868, 0x5a6a5c], stone: [0x8a8a80, 0x76766e], village: [0xa89070, 0x94805f] };
const R = {};
R.yard = (c) => {
  c.ground(...GROUND.yard);
  c.add(at(choga({ w: 5.2, d: 2.7, seed: 3 }), 2.9, 0, -5.4, 0, -.34, 0));
  c.add(at(stoneWall(9, .95, 2), -5.2, 0, -8.2, 0, .12, 0), at(stoneWall(7, .95, 5), 7.6, 0, -8.6, 0, -.2, 0), at(stoneWall(6, .95, 8), -7.6, 0, -3.5, 0, 1.3, 0));
  c.add(at(persimmon(4), -2.9, 0, -3.3), at(jars(6, 2), 4.2, 0, -1.7, 0, -.5, 0));
  c.add(at(pine(6.5, 2), -6.5, 0, -11), at(pine(5.2, 5), -3.4, 0, -12.5), at(pine(7, 7), 8.5, 0, -12), at(pine(5, 9), 1, 0, -13.5), at(pine(6, 11), 11, 0, -9));
  c.add(at(rocks(3, .8, 3), -4.2, 0, .6), at(grass(14, 5, 0x9a9a5a, 2), -3.5, 0, -.5), at(grass(10, 4, 0x9a9a5a, 6), 4, 0, 1));
  c.add(pathStrip({ x: 0, z: 2 }, { x: 0, z: 9 }, 1.3, 0xcbb089, 3));
  c.add(at(pyeongsang(2.5, 1.7, .38), 0, 0, 0));
  const lp = at(makeProp('lantern'), -1.75, 0, -.5, 0, .5, 0); c.live(lp); c.light(-1.5, 1.1, -.2, 0xffb060, 6.5, 9);
  c.light(2.2, 1.3, -3.6, 0xffb060, 5, 5);
  const smoke = new THREE.Group(); for (let i = 0; i < 5; i++) { const s = glow(0xe8dcd0, 1 + i * .35, .22); s.material.blending = THREE.NormalBlending; s.userData.i = i; smoke.add(s); } at(smoke, 4.6, 3.4, -6.2);
  smoke.userData.tick = (t) => { for (const s of smoke.children) { const k = ((t * .12 + s.userData.i / 5) % 1); s.position.set(Math.sin(k * 3 + s.userData.i) * .4 + k * 1.2, k * 3.2, 0); s.material.opacity = .26 * Math.sin(k * Math.PI); } }; c.live(smoke);
};
R.market = (c) => {
  c.ground(...GROUND.market); const { S, big } = c, b = big;
  // 왼쪽 먼 자리: 처음 보는 천막 / 오른쪽 가까운 자리: 국밥집 같은 가게. 등 개수·밝기는 같다.
  c.liveGroup(at(tent({ big: b }), S.left_far.x - .5 * b, 0, S.left_far.z - 2.1 * b, 0, .25, 0));
  c.liveGroup(at(stall({ big: b, cloth: 0xb0714a, seed: 4 }), S.right_near.x + 1.5 * b, 0, S.right_near.z - .9 * b, 0, -.75, 0));
  c.liveGroup(at(stall({ big: b, cloth: INDIGO, seed: 7 }), S.right_far.x + 1.6 * b, 0, S.right_far.z - 1.8 * b, 0, -.4, 0));
  c.liveGroup(at(stall({ big: b, cloth: 0x8c3f34, seed: 9 }), S.left_near.x - 1.9 * b, 0, S.left_near.z - .6 * b, 0, .8, 0));
  c.liveGroup(at(stall({ big: b * .9, cloth: 0x6a5947, seed: 12 }), 0, 0, S.center_far.z - 5.5 * b, 0, 0, 0));
  c.liveGroup(lanternString([S.left_far.x - 2.5 * b, 3.6 * b, S.left_far.z - 1], [S.right_far.x + 2.5 * b, 3.9 * b, S.right_far.z - 1.5], 9));
  c.liveGroup(lanternString([S.left_near.x - 2.2 * b, 3.3 * b, S.left_near.z + .4], [S.right_near.x + 2.6 * b, 3.5 * b, S.right_near.z], 7, [0xf08a5a, 0xffd890, 0xffb860]));
  c.add(pathStrip({ x: 0, z: 9 }, { x: 0, z: S.center_far.z - 4 }, 2.2 * b, 0x9c7c5e, 5));
  c.add(at(makeProp('cart'), S.left_near.x - .6, 0, S.left_near.z + 2.6, 0, .6, 0), at(makeProp('basket'), S.right_near.x + .2 * b, 0, S.right_near.z + 1.6), at(sc(makeProp('box'), b), S.left_far.x + 1.6 * b, 0, S.left_far.z - .6));
  c.light(S.left_far.x, 2.2 * b, S.left_far.z, 0xffa850, 9, 12); c.light(S.right_near.x + .6, 2.2 * b, S.right_near.z + .3, 0xffa850, 9, 12);
  // 판타지: 하늘을 헤엄치는 물고기 등
  for (let i = 0; i < 5; i++) { const f = new THREE.Group(), col = [0xffb860, 0xf08a5a, 0xffd890, 0x9fd0c8, 0xf0a0a8][i]; f.add(sc(ball(.22, lit(col, .9), 1), 1.9, .9, .6), at(sc(cone(.16, .3, lit(col, .9), 4), 1, 1, .3), -.5, 0, 0, 0, 0, -Math.PI / 2), glow(col, 1.6, .45)); f.userData.i = i; f.scale.setScalar(b * .8);
    f.userData.tick = (t) => { const a = t * (.12 + i * .017) + i * 1.3, rad = 3.2 + i * .9; f.position.set(Math.cos(a) * rad, (3.4 + Math.sin(t * .5 + i) * .35 + i * .28) * b, -3 + Math.sin(a) * rad * .6); f.rotation.y = -a - Math.PI / 2; f.rotation.z = Math.sin(t * 2 + i) * .1; }; c.live(f); }
};
R.bridge = (c) => {
  const { S } = c; c.ground(...GROUND.bridge);
  const z0 = S.center_near.z - .3, w = water(240, 240, 0x1c3a5c, .92); at(w, 0, .06, z0 - 120.4); // 먼 물은 안개 속으로 이어진다 w.rotation.x = -Math.PI / 2; c.live(w);
  c.add(at(jitter(box(70, .5, .8, 0x55625c), .06, 3), 0, -.1, z0 - .2));
  const br = at(plankBridge(11, 1.5), S.center_far.x, 0, z0); c.liveGroup(br); c.hooks.planks = br.userData.planks;
  // 다리는 처음 몇 칸만 있고, 디딜 때마다 한 칸씩 생긴다
  br.userData.planks.forEach((p, i) => { p.userData.y0 = p.position.y; p.userData.i = i; if (i > 3) { p.material.opacity = 0; p.position.y -= .6; } });
  c.add(pathStrip({ x: 0, z: 9 }, { x: 0, z: z0 + .3 }, 1.5, 0x7d8078, 2));
  c.add(pathStrip({ x: -.6, z: S.left_near.z + 1.4 }, { x: S.left_near.x - 7, z: S.left_near.z - .2 }, 1.2, 0x7d8078, 4));
  c.add(at(rocks(4, .9, 2), S.right_near.x + 1.4, 0, z0 + .9), at(rocks(3, .7, 5), S.left_near.x - 2.6, 0, z0 + .7), at(oldPine(3), S.right_near.x + 2.2, 0, z0 + 1.6));
  c.add(at(grass(12, 4, 0x5a7468, 3), S.right_near.x + .5, 0, z0 + 2), at(grass(12, 4, 0x5a7468, 8), S.left_near.x - 2, 0, z0 + 2.4));
  for (const [x, zz] of [[-1.1, .1], [1.1, .1]]) { const l = at(makeProp('lantern'), S.center_far.x + x, 0, z0 + zz + .3, 0, x > 0 ? 2.6 : .5, 0); c.live(l); }
  c.light(S.center_far.x, 1.4, z0 + .6, 0x9fc0e8, 6, 9); c.light(S.left_near.x - 1.5, 1.2, S.left_near.z, 0x9fc0e8, 6, 9);
  const l3 = at(makeProp('lantern'), S.left_near.x - 3.6, 0, S.left_near.z - .5); c.live(l3);
};
R.inn = (c) => {
  // 주막: 처마 밑 안쪽으로 들어와 있는 구도. 뒤는 창호지 문이 난 흙벽, 위는 서까래와 처마, 양옆은 기둥과 벽.
  const { S } = c; c.ground(0x6e553f, 0x5f4936);
  const zb = S.right_far.z - 2.3, W2 = 6.4, H = 2.75, zf = zb + 7.2, WALL = 0xcdb68e, BEAM = 0x4a3324;
  c.add(at(box(W2 * 2 + .6, H, .16, WALL), 0, H / 2, zb), at(box(W2 * 2 + .6, .5, .2, 0x8a7458), 0, .25, zb + .03)); // 그림자가 비치는 흙벽과 하방
  for (const x of [-W2, -2.2, 2.2, W2]) c.add(at(box(.2, H, .2, BEAM), x, H / 2, zb + .1));
  c.add(at(box(W2 * 2 + .6, .2, .22, BEAM), 0, H - .1, zb + .1), at(box(W2 * 2 + .6, .1, .18, BEAM), 0, 1.75, zb + .08));
  for (const x of [-4.3, 4.3]) { const d = at(litDoor(1.5, 1.45), x, 1.0, zb + .1); c.live(d); c.add(at(box(1.7, .08, .1, BEAM), x, 1.76, zb + .12), at(box(1.7, .08, .1, BEAM), x, .25, zb + .12)); }
  // 옆벽: 안쪽으로 좁아지게
  c.add(at(box(.16, H, 6.2, 0xbfa780), -W2 - .1, H / 2, zb + 3.0, 0, .1, 0), at(box(.16, H, 6.2, 0xbfa780), W2 + .1, H / 2, zb + 3.0, 0, -.1, 0));
  // 서까래와 처마: 화면 위를 덮어 하늘을 가린다
  for (let i = -6; i <= 6; i++) c.add(at(box(.12, .12, 7.6, BEAM), i * 1.05, H + .22 + .0, zb + 3.6, -.07, 0, 0));
  c.add(at(box(W2 * 2 + 1.6, .1, 7.9, 0x7a6248), 0, H + .42, zb + 3.6, -.07, 0, 0), at(jitter(box(W2 * 2 + 2.2, .5, 8.6, 0xb08a4a), .05, 4), 0, H + .78, zb + 3.7, -.07, 0, 0));
  for (const x of [-W2 + .2, W2 - .2]) c.add(at(box(.22, H, .22, BEAM), x, H / 2 - .15, zf - .2));
  // 평상과 소반, 그릇
  for (const [k, w] of [['right_far', 2.4], ['left_far', 2.2]]) { const P2 = S[k], px = P2.x + (k === 'right_far' ? .1 : -.3), pz = P2.z - .1; c.add(at(pyeongsang(w, 1.6, .34), px, 0, pz)); const tb = at(sc(makeProp('table'), .7), px + (k === 'right_far' ? -.6 : .6), .34, pz - .2); c.add(tb, at(sc(makeProp('tea'), .8), tb.position.x, .34 + .22, tb.position.z), at(sc(makeProp('food'), .7), tb.position.x + .2, .34 + .215, tb.position.z + .12)); }
  c.add(at(jars(5, 4), -W2 + 1.1, 0, zb + .9, 0, .3, 0), at(jars(3, 7), W2 - 1.0, 0, zb + 1.0, 0, -.4, 0), at(makeProp('pot'), W2 - 1.5, 0, zb + 3.3));
  // 매달린 등: 처마 밑으로 줄지어
  for (const [x, z, col] of [[-3.1, zb + 1.5, 0xffb060], [0, zb + 1.2, 0xff9a50], [3.1, zb + 1.5, 0xffb060], [-1.7, zb + 4.4, 0xffc070], [1.9, zb + 4.6, 0xffc070]]) { const l = at(hangingLantern(col, 1.15), x, H - .5, z); c.live(l); c.add(at(cyl(.008, .008, .5, 0x2a2018, 4), x, H - .08, z)); }
  c.light(0, 2.0, zb + 1.6, 0xff9a48, 11, 10); c.light(-2.6, 1.9, zb + 4.2, 0xffa858, 7, 8); c.light(2.8, 1.9, zb + 4.4, 0xffa858, 7, 8);
  c.add(pathStrip({ x: 0, z: 9 }, { x: 0, z: zf }, 1.6, 0x8a6e52, 2));
  c.hooks.shadowWall = { z: zb + .1, x0: -1.9, x1: 1.9, h: H };
};
R.well = (c) => {
  const { S } = c; c.ground(...GROUND.well);
  const z = S.center_far.z + 1.2;
  const rim = grp(at(cyl(1.25, 1.35, .62, mat(0x8d8a84, { side: THREE.DoubleSide }), 12, { open: true }), 0, .31, 0)); for (let i = 0; i < 12; i++) rim.add(at(jitter(sc(ball(.28, i % 2 ? 0x9a938a : 0x7d7873, 1), 1.2, .6, .9), .03, i), Math.cos(i * .5236) * 1.3, .62, Math.sin(i * .5236) * 1.3, 0, -i * .5236, 0));
  c.add(at(rim, 0, 0, z));
  const wm = new THREE.Mesh(new THREE.CircleGeometry(1.22, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); wm.rotation.x = -Math.PI / 2; at(wm, 0, .5, z); wm.rotation.x = -Math.PI / 2; wm.userData.live = true; c.live(wm); c.hooks.water = wm; c.hooks.wellPos = new THREE.Vector3(0, .5, z);
  c.live(at(glow(0x9fd0f0, 4.4, .4), 0, .8, z));
  c.add(at(broadleaf(5, 0x4d7a6a, 3), -3.6, 0, z - 2.5), at(oldPine(5), 3.4, 0, z - 1.5), at(rocks(3, .8, 2), -2.8, 0, z + 1.2), at(grass(16, 6, 0x5f806a, 3), 2, 0, z + 2), at(grass(16, 6, 0x5f806a, 9), -2.4, 0, z + 2.6));
  c.add(pathStrip({ x: 0, z: 9 }, { x: 0, z: z + 1.8 }, 1.4, 0x8a8a76, 2));
  c.light(0, 1.3, z, 0x8fc8f0, 8, 9);
};
R.dawn_pass = (c) => {
  const { S } = c; c.ground(...GROUND.dawn_pass);
  c.add(at(hill(16, 3.4, 0x9a8a6a, 3), -15, -1.2, S.center_far.z - 5), at(hill(14, 4.2, 0x8a7c62, 5), 15, -1.4, S.center_far.z - 4));
  c.add(pathStrip({ x: 0, z: 9 }, { x: S.center_far.x, z: S.center_far.z - 6 }, 1.7, 0xd8c29a, 2));
  c.add(at(oldPine(7), S.left_far.x - 1.6, 0, S.left_far.z - .8), at(makeProp('stone_pile'), S.right_far.x + 1.2, 0, S.right_far.z - .3), at(sc(makeProp('stone_pile'), 1.5), S.right_far.x + 2.1, 0, S.right_far.z - 1.2), at(rocks(4, 1.1, 3), S.right_near.x + 2.2, 0, S.right_near.z), at(rocks(3, .9, 7), S.left_near.x - 2.4, 0, S.left_near.z + .6));
  c.add(at(grass(18, 7, 0xc2b070, 2), -3, 0, 1), at(grass(18, 7, 0xc2b070, 4), 3.2, 0, .2));
  // 고갯마루: 길 양쪽의 장승과 솟대
  const jang = (h, seed) => { const g = new THREE.Group(), w = 0x6e5540, d = 0x2e241c; g.add(at(cyl(.2, .24, h, w, 6), 0, h / 2, 0), at(cone(.26, .34, w, 6), 0, h + .15, 0), at(box(.09, .05, .04, d), -.09, h * .82, .2), at(box(.09, .05, .04, d), .09, h * .82, .2), at(box(.06, .16, .07, 0x86694e), 0, h * .72, .22), at(box(.2, .04, .04, d), 0, h * .6, .2)); g.rotation.z = (seed % 3 - 1) * .04; return g; };
  const sot = (h) => { const g = new THREE.Group(); g.add(at(cyl(.035, .05, h, 0x5a4636, 5), 0, h / 2, 0), at(sc(ball(.13, 0x3a2e26, 0), 1.7, .8, .8), .06, h + .08, 0), at(cone(.04, .16, 0x3a2e26, 4), .32, h + .1, 0, 0, 0, -1.57)); return g; };
  c.add(at(jang(2.3, 1), S.center_far.x - 2.1, 0, S.center_far.z - 2.6, 0, .25, 0), at(jang(2.0, 2), S.center_far.x + 2.2, 0, S.center_far.z - 3.0, 0, -.3, 0), at(sot(4.2), S.center_far.x + 3.3, 0, S.center_far.z - 4.2), at(sot(3.4), S.center_far.x - 3.4, 0, S.center_far.z - 4.6, 0, 2.6, 0));
  for (let i = 0; i < 5; i++) { const fl = new THREE.Mesh(new THREE.PlaneGeometry(.16, .5), mat([0xb5493a, 0xe9c05a, 0x2f4468, 0xf1ead9, 0x4f7a54][i], { side: THREE.DoubleSide })); at(fl, S.right_far.x + 1.1 + i * .22, 1.5 - i * .1, S.right_far.z - .3 - i * .2); fl.userData.wave = true; c.live(fl); }
  c.live(Object.assign(new THREE.Group(), {}));
};
// 나머지 장소는 가족별 공통 조립법에 고유 소품을 더한다.
function mountainFamily(extra) { return (c) => { const { S } = c; c.ground(...GROUND.forest); c.add(pathStrip({ x: 0, z: 9 }, { x: 0, z: S.center_far.z - 6 }, 1.4, 0x9a8a6a, 2)); for (let i = 0; i < 9; i++) { const x = (i % 2 ? 1 : -1) * (4.2 + c.rnd() * 5), z = S.center_far.z - 5 + c.rnd() * 9; c.add(at(pine(4.5 + c.rnd() * 3, i + 2), x, 0, z)); } c.add(at(rocks(4, 1, 2), S.left_near.x - 2.6, 0, S.left_near.z), at(rocks(3, .9, 6), S.right_near.x + 2.6, 0, S.right_near.z + .5), at(grass(16, 8, 0x5f806a, 3), 0, 0, 1)); extra && extra(c); }; }
function villageFamily(extra) { return (c) => { const { S } = c; c.ground(...GROUND.village); c.add(pathStrip({ x: 0, z: 9 }, { x: 0, z: S.center_far.z - 5 }, 1.6, 0xc7b08a, 2)); c.add(at(choga({ w: 4.6, seed: 4 }), S.left_far.x - 3.6, 0, S.left_far.z - 3, 0, .5, 0), at(choga({ w: 4.4, seed: 8 }), S.right_far.x + 3.8, 0, S.right_far.z - 2.6, 0, -.5, 0), at(stoneWall(5, .9, 3), S.left_near.x - 3.6, 0, S.left_near.z, 0, 1.2, 0), at(persimmon(6), S.right_near.x + 3, 0, S.right_near.z - .6), at(jars(4, 3), S.right_far.x + 1.6, 0, S.right_far.z - .6)); c.light(S.left_far.x - 2, 1.4, S.left_far.z - 1.4, 0xffb060, 5, 7); c.light(S.right_far.x + 2, 1.4, S.right_far.z - 1.2, 0xffb060, 5, 7); extra && extra(c); }; }
function waterFamily(extra) { return (c) => { const { S } = c; c.ground(...GROUND.water); const z0 = S.center_far.z + .8; const w = water(70, 26, 0x24486a, .92); at(w, 0, .05, z0 - 13.2); w.rotation.x = -Math.PI / 2; c.live(w); c.add(pathStrip({ x: 0, z: 9 }, { x: 0, z: z0 + .4 }, 1.5, 0x9a9a82, 2), at(rocks(4, .9, 2), S.right_near.x + 2, 0, z0 + 1), at(rocks(3, .8, 5), S.left_near.x - 2.4, 0, z0 + 1.2), at(broadleaf(4.4, 0x5a8a6a, 3), S.left_near.x - 3.4, 0, S.left_near.z - .4), at(grass(18, 8, 0x6a8a6a, 3), 0, 0, 2)); extra && extra(c); }; }
R.mountain_path = mountainFamily();
R.forest = mountainFamily(c => { for (let i = 0; i < 6; i++) c.add(at(broadleaf(3.6 + c.rnd() * 2, 0x4d7a5a, i + 20), (i % 2 ? 1 : -1) * (3 + c.rnd() * 3), 0, -2 - i * 1.6)); });
R.fork = mountainFamily(c => { const { S } = c; c.add(pathStrip({ x: 0, z: S.center_near.z + 1 }, { x: S.left_far.x - 5, z: S.left_far.z - 4 }, 1.3, 0x9a8a6a, 5), pathStrip({ x: 0, z: S.center_near.z + 1 }, { x: S.right_far.x + 5, z: S.right_far.z - 4 }, 1.3, 0x9a8a6a, 7), at(makeProp('signpost'), 0, 0, S.center_near.z - 1.2)); });
R.pass = mountainFamily(c => { const { S } = c; c.add(at(makeProp('stone_pile'), S.right_far.x + 1.4, 0, S.right_far.z - .4), at(oldPine(4), S.left_far.x - 1.8, 0, S.left_far.z - .6)); });
R.campfire = mountainFamily(c => { const { S } = c; const f = at(makeProp('fire'), 0, 0, S.center_near.z - .6); c.live(f); c.light(0, .7, S.center_near.z - .6, 0xff8a40, 9, 9); });
R.temple = mountainFamily(c => { const { S } = c; c.add(at(makeProp('gate'), 0, 0, S.center_far.z - 3), at(sc(makeProp('stone_pile'), 1.6), S.right_far.x + 1.6, 0, S.right_far.z - .6)); c.live(at(makeProp('bell'), S.left_far.x - 1.4, 0, S.left_far.z - .8)); });
R.field = (c) => { const { S } = c; c.ground(...GROUND.field); c.add(pathStrip({ x: 0, z: 9 }, { x: 0, z: S.center_far.z - 6 }, 1.4, 0xc7b08a, 2), at(broadleaf(5, 0x6a9a5a, 3), S.left_far.x - 2.8, 0, S.left_far.z - 2), at(grass(40, 16, 0xa8b868, 3), 0, 0, -2), at(grass(30, 14, 0xc2c070, 6), 1, 0, -6), at(rocks(3, .8, 2), S.right_near.x + 2.6, 0, S.right_near.z)); };
R.village = villageFamily();
R.eaves = villageFamily();
R.feast = villageFamily(c => { const { S } = c; c.add(at(pyeongsang(2.6, 1.7, .36), 0, 0, S.center_far.z - .4)); c.liveGroup(lanternString([S.left_far.x - 2, 3, S.left_far.z - 1], [S.right_far.x + 2, 3, S.right_far.z - 1], 8)); });
R.workshop = villageFamily(c => { const { S } = c; c.add(at(makeProp('loom'), S.left_far.x - 1.5, 0, S.left_far.z - .6, 0, .4, 0)); });
R.riverside = waterFamily();
Object.assign(R, LATE, BRIGHT);
export const RECIPES = R;
const FALLBACK = { yard: 'village', pass: 'mountain_path' };
function recipeOf(place) { return R[place] || R[FALLBACK[place]] || (/(pass|path|stair|hill|mount)/.test(place) ? R.mountain_path : /(river|sea|ferry|water|flood|lake)/.test(place) ? R.riverside : R.village); }
// 고장을 지을 때마다 소품의 색을 처음으로 돌린다(밝게 다시 지은 고장은 제 색을 다시 정한다)
export function recipeFor(place) { const f = recipeOf(place); return (c) => { setPropAccent(); brightNow = f === BRIGHT[place]; return f(c); }; }
