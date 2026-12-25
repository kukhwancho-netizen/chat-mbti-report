// 문 하나. 둥근 나무 방문 꼴이고 색과 무늬만 바꿔 여덟 번 쓴다(문 앞의 밤, 일곱 세계 사이, 마지막 문).
// 벽도 담도 없이 문만 서 있다. 문틈으로 빛이 새고, 이름판에는 이름이 반만 적혀 있다(글자가 아니라 읽히지 않는 붓자국이라 누구의 이름도 아니다).
//   makeDoor({ look: 'first' })              표에 있는 한 벌
//   makeDoor({ look: { wood, … } })          새 한 벌(mark에는 MARKS의 이름이나 같은 꼴의 함수를 넣는다)
//   door.userData.open(0~1)                  문짝을 안으로 연다(빛이 함께 넓어진다)
import { THREE } from './kit.js';
import { Part, G, toonMat, INK } from './look.js';
import { PEN } from './pen.js';
import { softGlow } from './props-bright.js';

// wood 문짝 · dark 문짝의 골과 뒷면 · frame 문틀 · knob 손잡이 · light 새는 빛 · plate 이름판 · ink 붓자국 · mark 문틀에 새긴 무늬
export const DOORS = Object.freeze({
  first: { wood: 0xc98f62, dark: 0x9c6847, frame: 0xe7c08e, knob: 0xf2c25a, light: 0xffc46a, plate: 0xfff3d8, ink: 0x6a4636, mark: 'leaf', tint: 0x9cbf84 },
  bridge: { wood: 0x9c86b8, dark: 0x74608f, frame: 0xd8c4e4, knob: 0xf6b48c, light: 0xffc09a, plate: 0xfff1e6, ink: 0x5c4668, mark: 'step', tint: 0xf6b48c },
});
const W = .98, H = 1.72, R = W / 2, D = .09; // 문짝의 너비, 높이(둥근 머리까지), 두께
const GEO = new Map(), once = (k, f) => { let g = GEO.get(k); if (!g) { g = f(); if (g.index) g = g.toNonIndexed(); g.userData.edge = ''; GEO.set(k, g); } return g; };
/** 머리가 둥근 판. grow만큼 사방으로 넓다 */
const arch = (grow, depth) => once(`a${grow}|${depth}`, () => { const w = R + grow, y = H - R, s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, y); s.absarc(0, y, w, 0, Math.PI, false); s.lineTo(-w, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 14 }); g.translate(0, 0, -depth / 2); return g; });
// 문틀에 새긴 무늬. 세계마다 하나씩 더한다: 자리(각도)를 받아 작은 것을 하나 붙인다
const MARKS = {
  leaf: (p, c, x, y, a) => p.add(G.ball(8), c, x, y, .1, .05, .085, .022, 0, 0, a - .5).add(G.ball(8), c, x * .97, y - .07, .1, .035, .06, .02, 0, 0, a + .7),
  step: (p, c, x, y, a) => p.add(G.rbox(.13, .05, .03, .02), c, x, y, .1, 1, 1, 1, 0, 0, a),
};

export function makeDoor({ look = 'first', named = 'half' } = {}) {
  const L = typeof look === 'string' ? (DOORS[look] || DOORS.first) : { ...DOORS.first, ...look }, g = new THREE.Group(), body = new Part(), y0 = H - R;
  // 문틀: 둥근 나무를 휘어 세운 꼴
  const n = 12, rr = R + .085; let px = -rr, py = 0;
  for (const [x, y] of [[-rr, y0], ...Array.from({ length: n }, (_, i) => { const a = Math.PI - (i + 1) / n * Math.PI; return [Math.cos(a) * rr, y0 + Math.sin(a) * rr]; }), [rr, 0]]) { body.rod(L.frame, px, py, 0, x, y, 0, .078, 8); px = x; py = y; }
  for (const s of [-1, 1]) body.add(G.ball(9), L.frame, s * rr, .06, 0, .13, .1, .13);
  for (const a of [.55, 1.05, 2.09, 2.59]) (typeof L.mark === 'function' ? L.mark : MARKS[L.mark] || MARKS.leaf)(body, L.tint, Math.cos(a) * rr, y0 + Math.sin(a) * rr, a - Math.PI / 2);
  // 문지방: 닳아서 둥근 돌 하나
  body.add(G.ball(12), 0xd8c8b4, 0, -.02, .16, .82, .1, .36).add(G.ball(8), 0xc4b09c, .56, 0, .34, .2, .09, .15).add(G.ball(8), 0xe6d8c4, -.6, 0, .3, .17, .08, .13);
  const frame = body.mesh({ lift: .24 }); frame.userData.noBlock = true; g.add(frame);
  // 새는 빛: 문짝보다 조금 큰 빛 판이 뒤에 있어 가장자리로 한 줄 비친다. 열면 이 판이 문 안이 된다
  const lit = new Part().add(arch(.022, .02), L.light, 0, .015, -.05).add(G.ball(16), 0xffe2b4, 0, .72, -.045, .4, .62, .012).add(G.ball(14), 0xfff2d6, 0, .62, -.036, .25, .42, .012).mesh({ shadow: false, receive: false }); lit.material = toonMat({ lift: .95 }); lit.userData.noBlock = true; g.add(lit);
  // 문짝: 널 다섯 쪽. 왼쪽을 축으로 열린다
  const leaf = new THREE.Group(); leaf.position.set(-R, 0, 0); g.add(leaf);
  const q = new Part().add(arch(-.018, D), L.wood, R, .03, 0, 1, .985, 1);
  for (const x of [-.29, -.1, .1, .29]) { const top = y0 + Math.sqrt(R * R - x * x) - .07; q.rod(PEN.on ? INK : L.dark, R + x, .1, D / 2, R + x, top - (PEN.on ? .12 + x * .2 : 0), D / 2, PEN.on ? .0065 : .009, 4); }
  if (!PEN.on) for (const y of [.34, .78]) q.add(G.rbox(W - .16, .1, .035, .045), L.frame, R, y, D / 2 + .012); // 가로 띠 둘
  if (PEN.on) q.add(G.cyl(1, 1, 12), INK, W - .15, .98, D / 2 + .02, .072, .02, .072, Math.PI / 2).add(G.cyl(1, 1, 12), L.wood, W - .15, .98, D / 2 + .026, .056, .02, .056, Math.PI / 2); else q.add(G.ball(10), L.knob, W - .15, .98, D / 2 + .05, .058).add(G.cyl(1, 1, 10), L.dark, W - .15, .98, D / 2 + .012, .075, .02, .075, Math.PI / 2);
  // 이름판: 왼쪽 반에만 붓자국이 있고 오른쪽 반은 비어 있다
  if (named) { const y = 1.2, z = D / 2 + .028; if (PEN.on) q.add(G.rbox(.63, .28, .02, .02), INK, R - .02, y, z - .002); q.add(G.rbox(.6, .25, .03, .07), L.plate, R - .02, y, z);
    const mark = (x0, y1, x1, y2, r = .011) => q.rod(PEN.on ? INK : L.ink, R - .02 + x0, y + y1, z + .021, R - .02 + x1, y + y2, z + .021, r, 5);
    // 고리가 이어지는 붓자국. 어느 글자로도 읽히지 않는다
    const wave = (x0, n, amp, step, ph = 0) => { let a = null; for (let k = 0; k <= n * 3; k++) { const u = k / 3 * 1.35 + ph, b = [x0 + k / 3 * step + Math.cos(u) * amp * .42, Math.sin(u) * amp * (1 - .35 * Math.sin(k * .21))]; if (a) mark(a[0], a[1], b[0], b[1], .006 + .004 * Math.abs(Math.sin(u * .5))); a = b; } };
    wave(-.24, 13, .048, .0155, .4);
    if (named === 'full') wave(-.04, 17, .044, .0155, 1.9);
    else for (let i = 0; i < 4; i++) q.add(G.ball(5), PEN.on ? INK : 0xe2cfae, R + .04 + i * .055, y - .058, z + .018, .008); } // 비어 있는 자리의 옅은 점 넷
  leaf.add(q.mesh({ lift: .24 })); leaf.children[0].userData.noBlock = true;
  // 문 밑과 옆으로 번지는 빛
  const spill = softGlow(L.light, 1.5, .5); spill.position.set(0, .16, .3); g.add(spill); const side = softGlow(L.light, .9, .35); side.position.set(R, .95, .12); g.add(side);
  g.userData.live = true; g.userData.leaf = leaf; g.userData.light = L.light; g.userData.size = { w: W + .3, h: H + .16 };
  g.userData.open = (k) => { leaf.rotation.y = 1.75 * k; }; // 안쪽(뒤)으로 연다
  return g;
}
