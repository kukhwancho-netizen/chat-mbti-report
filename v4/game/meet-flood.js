// 여섯째 세계 「서로 붙든 마을」에서 만나는 나: 줄 한쪽을 잡고 있는 나. 그림 차림만 적는다. 글은 meet-text.js, 하는 일은 meet.js에 있다(칸의 뜻도 meet.js 머리에).
import { THREE } from './kit.js';
import { Part, G } from './look.js';
import { C, house, rope, washing, lit } from './props-flood.js';
import { put, two } from './places-pen.js';

// 떠오르려는 집 하나와 그 줄. 만나는 나가 한쪽을, 내가 남은 쪽을 잡는다. 집은 줄 끝에서 풍선처럼 조금 흔들린다
function build({ st, m, f, x, z0 }) {
  const c = { live: (o) => { st.world.add(o); if (o.userData.tick) st.tickers.push(o.userData.tick); return o; } }, p = new Part(), q = new Part(), g = new Part(), hand = [x + f * .16, .36, z0 + .36], mine = [-f * .52, .36, z0 + .5];
  const at = house(p, q, { x: f * .86 - hand[0], y: 1.36 - hand[1], z: z0 - 2.0 - hand[2], k: .4, col: m.choiceId.length % 2 ? C.BR : C.MU, tilt: f * -.1, turn: -f * .35, bend: f * -.35 }), knot = at(-f * .1, -.32, .5); rope(p, knot, [0, 0, 0], .06, .017, C.RP, 8);
  washing(g, at(-f * .95, .9, .6), [-f * 1.75 - hand[0], 2.05 - hand[1], z0 - 2.1 - hand[2]], .16, [['shirt', C.BL, .34, .42], ['sock', C.MU, .56, .46], ['cloth', C.BR, .74, .5]], { r: .008 });
  const sway = new THREE.Group(); sway.add(p.mesh({ lift: .21, side: THREE.DoubleSide }), lit(q), g.mesh(two)); sway.position.set(...hand); sway.traverse((o) => { o.userData.noBlock = true; }); if (!st.reduced) sway.userData.tick = (t) => { sway.rotation.z = Math.sin(t * .9) * .022; }; c.live(sway);
  const r = new Part(); rope(r, hand, mine, .13, .017, C.RP, 8); rope(r, mine, [-f * .98, .03, z0 + .72], .02, .017, C.RP, 5); r.add(G.torus(.3, 8), C.RP, ...hand, .035, .035, .035, .4, 0, 0).add(G.torus(.3, 8), C.RP, ...mine, .035, .035, .035, .4, 0, 0); put(c, r.mesh(two));
}

export default {
  self: { age: 58, size: 1 }, where: '마을', build,
  sets: { // '장면 id:답 id': [소품 이름 또는 null, 크기, 몸짓 또는 null, { 더 할 것 }]
    'flood_loads:carry': ['socks', .82, 'wait', { dx: .5, dz: -.42 }], 'flood_loads:link': ['bundle', .9, 'wait', { dx: .5, dz: -.3 }], 'flood_loads:order': ['ruler', .62, 'peek', { dx: .5, dz: -.3 }],
    'flood_roof:tie': ['coil', .62, 'make', { dx: .5, dz: -.26 }], 'flood_roof:speak': [null, 1, 'listen', { by: 'elder' }], 'flood_roof:gather': ['photos', .86, 'make', { dx: .5, dz: -.42 }], 'flood_roof:call': ['bell', .62, 'peek', { dx: .5, dz: -.5 }],
    'flood_lamps:stand': ['lamp', .78, 'wait', { dx: .56, dz: -.4 }], 'flood_lamps:draw': ['whale', .74, 'laugh', { dx: .56, dz: -.4 }], 'flood_lamps:count': ['sunksign', .72, 'peek', { dx: .5, dz: -.44 }],
    'flood_food:rule': ['plates', .78, 'share', { dx: .5, dz: -.2 }], 'flood_food:hear': ['quilt', .74, 'talk', { dx: .5, dz: -.36 }], 'flood_food:cook': ['porridge', .62, 'make', { dx: .5, dz: -.4 }],
    'flood_chest:search': ['chest', .58, 'peek', { dx: .5, dz: -.34 }], 'flood_chest:spread': ['bell', .62, 'listen', { dx: .5, dz: -.5 }], 'flood_chest:keep': ['chest', .58, 'rest', { dx: .5, dz: -.34 }],
    'flood_song:drum': ['drum', .7, 'laugh', { dx: .5, dz: -.3 }], 'flood_song:flute': ['flute', .66, 'hide', { dx: -.42, dz: -.42 }], 'flood_song:parts': ['lids', .9, 'make', { dx: .5, dz: -.2 }],
    'flood_kite:mend': ['mended', .8, 'peek', { dx: .5, dz: -.42 }], 'flood_kite:listen': ['ricecake', .95, 'rest', { dx: .5, dz: -.16 }], 'flood_kite:many': ['threekites', .95, 'wait', { dx: .5, dz: -.3 }],
  },
};
