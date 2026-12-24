// 넷째 세계 「자라는 산」에서 만나는 나: 등짐을 베고 깜빡 잠든 일하는 나. 그림 차림만 적는다. 글은 meet-text.js, 하는 일은 meet.js에 있다(칸의 뜻도 meet.js 머리에).
// 등짐 베개와 덮어 준 겉옷은 어느 답이든 같고, 손에 쥔 것과 옆에 놓인 것만 답마다 다르다.
import { rest, coat } from './props-stairs.js';
const LEAN = .3; // 등짐 쪽으로 기운 만큼
export default {
  self: { age: 34, size: 1.06, pose: 'sleep', calm: true }, where: '계단참', doorAt: [-.62, .02, -2.7],
  sets: {
    'stairs_pace:steady': ['steps', .8, null, { dx: .5, dz: .62 }], 'stairs_pace:rest': ['warm', .9, null, { dx: .5, dz: .5 }], 'stairs_pace:count': ['tallystone', .95, null, { dx: .52, dz: .5 }],
    'stairs_load:sort': ['tags', 1, null, { dx: .52, dz: .42 }], 'stairs_load:match': ['mat', 1.05, null, { dx: .5, dz: .5 }], 'stairs_load:ahead': ['lamp', 1.15, null, { dx: -.62, dz: .52 }],
    'stairs_side:stay': ['steps', .8, null, { dx: .5, dz: .62 }], 'stairs_side:cloud': ['puffs', 1.05, null, { dx: .34, dz: .5 }], 'stairs_side:picture': ['glasssmall', .34, null, { dx: .5, dz: .5 }],
    'stairs_cairn:stack': ['row1', 1, null, { dx: .42, dz: .52 }], 'stairs_cairn:gather': ['row', 1, null, { dx: .42, dz: .62 }], 'stairs_cairn:flower': ['flowertop', .8, null, { dx: -.5, dz: .14 }],
    'stairs_lamps:all': ['broom1', 1, null, { dx: .46, dz: .42 }], 'stairs_lamps:share': ['broom2', 1, null, { dx: .42, dz: .44 }], 'stairs_lamps:mark': ['ring', 1.1, null, { dx: .46, dz: .66 }],
    'stairs_house:enter': ['rice', 1.15, null, { dx: .5, dz: .56 }], 'stairs_house:climb': ['smallhouse', .92, null, { dx: .62, dz: -1.0 }], 'stairs_house:note': ['tangerine', 1.15, null, { dx: -.56, dz: .62 }],
    'stairs_loom:finish': ['cloth', .95, null, { dx: .5, dz: .5 }], 'stairs_loom:anew': ['ball', 1.05, null, { dx: .5, dz: .5 }], 'stairs_loom:hand': ['shuttle', 1.1, null, { dx: .48, dz: .58 }],
  },
  build: ({ st, m, kid, f, x, z0 }) => {
    const put = (g, px, pz, k = 1) => { g.position.set(px, 0, pz); g.scale.setScalar(k); g.traverse((q) => { q.userData.noBlock = true; if (q.userData.tick) st.tickers.push(q.userData.tick); }); st.world.add(g); return g; };
    put(rest(), x + f * .5, z0 - .12, 1).rotation.y = -f * .3; const c = put(coat(f), x - f * .02, z0 + .02), R = kid.root, a = m.choiceId, foot = { steady: 1, stay: 1.7 }[a] || 0, turn = a === 'picture' ? .22 : 0;
    R.position.x = x - f * .12; R.rotation.x = -.34; R.rotation.z = -f * LEAN; let t = 0; const up = kid.update; kid.update = (dt, ...o) => { t += dt; up(dt, ...o); const b = Math.sin(t * 1.5) * .02, w = turn * Math.sin(t * .8); R.rotation.x = -.34; R.rotation.z = -f * (LEAN + b + w); c.scale.set(1 + b * .5, 1 + b * 1.5, 1 + b); c.rotation.z = -f * w * .3; if (foot) c.position.y = Math.max(0, Math.sin(t * 2.4 * foot)) * .025; };
  },
};
