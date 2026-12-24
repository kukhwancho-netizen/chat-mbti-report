// 여섯째 세계 「서로 붙든 마을」에서 만나는 나: 줄 한쪽을 잡고 있는 나. 그림 차림만 적는다. 글은 meet-text.js, 하는 일은 meet.js에 있다(칸의 뜻도 meet.js 머리에).
import { THREE } from './kit.js';
import { Part, G } from './look.js';
import { C, house, rope, washing, lit } from './props-flood.js';
import { put, two } from './places-pen.js';

// 떠오르려는 집 하나와 그 줄. 만나는 나가 한쪽을, 내가 남은 쪽을 잡는다. 집은 줄 끝에서 풍선처럼 조금 흔들린다
function build({ st, m, f, x, z0 }) {
  const c = { live: (o) => { st.world.add(o); if (o.userData.tick) st.tickers.push(o.userData.tick); return o; } }, p = new Part(), q = new Part(), g = new Part(), hand = [x + f * .1, .27, z0 + .42], mine = [-f * .5, .2, z0 + .62];
  const at = house(p, q, { x: f * .74 - hand[0], y: 1.36 - hand[1], z: z0 - 2.0 - hand[2], k: .4, col: m.choiceId.length % 2 ? C.BR : C.MU, tilt: f * -.1, turn: -f * .35, bend: f * -.35 }), knot = at(-f * .1, -.32, .5); rope(p, knot, [0, 0, 0], .06, .017, C.RP, 8);
  washing(g, at(-f * .95, .9, .6), [-f * 1.75 - hand[0], 2.05 - hand[1], z0 - 2.1 - hand[2]], .16, [['shirt', C.BL, .34, .42], ['sock', C.MU, .56, .46], ['cloth', C.BR, .74, .5]], { r: .008 });
  const sway = new THREE.Group(); sway.add(p.mesh({ lift: .21, side: THREE.DoubleSide }), lit(q), g.mesh(two)); sway.position.set(...hand); sway.traverse((o) => { o.userData.noBlock = true; }); if (!st.reduced) sway.userData.tick = (t) => { sway.rotation.z = Math.sin(t * .9) * .022; }; c.live(sway);
  const r = new Part(); rope(r, hand, mine, .13, .017, C.RP, 8); rope(r, mine, [-f * .86, .03, z0 + .86], .02, .017, C.RP, 5); r.add(G.torus(.3, 8), C.RP, ...hand, .035, .035, .035, .4, 0, 0).add(G.torus(.3, 8), C.RP, ...mine, .035, .035, .035, .4, 0, 0); put(c, r.mesh(two));
}

export default {
  self: { age: 58, size: 1 }, where: '마을', build,
  sets: { // '장면 id:답 id': [소품 이름 또는 null, 크기, 몸짓 또는 null, { 더 할 것 }]
    'flood_loads:carry': ['socks', 1.3, 'wait', { dx: .5, dz: -.6 }], 'flood_loads:link': ['bundle', .52, 'wait', { dx: .46, dz: .7 }], 'flood_loads:order': ['ruler', .62, 'peek', { dx: .5, dz: -.3 }],
    'flood_roof:tie': ['coil', .82, 'make', { dx: .5, dz: -.3 }], 'flood_roof:speak': ['cup', .8, 'listen', { dx: .46, dz: .72 }], 'flood_roof:gather': ['photos', 1.3, 'make', { dx: .5, dz: -.6 }], 'flood_roof:call': ['bell', .72, 'peek', { dx: .5, dz: -.6 }],
    'flood_lamps:stand': ['lamp', .78, 'wait', { dx: .56, dz: -.4 }], 'flood_lamps:draw': ['whale', .95, 'laugh', { dx: .56, dz: -.6 }], 'flood_lamps:count': ['sunksign', 1.15, 'peek', { dx: .5, dz: -.5 }],
    'flood_food:rule': ['plates', .62, 'share', { dx: .46, dz: .72 }], 'flood_food:hear': ['quilt', .5, 'talk', { dx: .46, dz: .78 }], 'flood_food:cook': ['porridge', .78, 'make', { dx: .5, dz: -.5 }],
    'flood_chest:search': ['chest', .74, 'peek', { dx: .5, dz: -.5 }], 'flood_chest:spread': ['bell', .72, 'listen', { dx: .5, dz: -.6 }], 'flood_chest:keep': ['chest', .74, 'rest', { dx: .5, dz: -.5 }],
    'flood_song:drum': ['drum', .54, 'laugh', { dx: .46, dz: .72 }], 'flood_song:flute': ['flute', .66, 'hide', { dx: -.42, dz: -.42 }], 'flood_song:parts': ['lids', .62, 'make', { dx: .46, dz: .74 }],
    'flood_kite:mend': ['mended', .82, 'peek', { dx: .5, dz: -.6 }], 'flood_kite:listen': ['ricecake', .8, 'rest', { dx: .46, dz: .72 }], 'flood_kite:many': ['threekites', .7, 'wait', { dx: .46, dz: .72 }],
  },
};
