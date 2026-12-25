// 일곱째 세계 「별이 돋는 들판」에서 만나는 나: 먼저 와서 자리를 맡아 둔 백발의 나. 그림 차림만 적는다. 글은 meet-text.js, 하는 일은 meet.js에 있다(칸의 뜻도 meet.js 머리에).
import { THREE } from './kit.js';
import { Part, G } from './look.js';
import { PAPER } from './pen.js';

// 만나는 나의 정수리에 흰 머리 한 줌을 얹는다. 동물마다 머리의 꼴이 달라, 위에서 내려다본 자리를 찾아 얹는다
function build({ kid }) {
  const h = kid.head; if (!h) return; kid.root.updateWorldMatrix(true, true); const c = h.getWorldPosition(new THREE.Vector3()), ears = new Set(), hit = [];
  (kid.ears || []).forEach((e) => e && e.traverse && e.traverse((o) => ears.add(o))); const ray = new THREE.Raycaster(c.clone().add(new THREE.Vector3(0, 3, 0)), new THREE.Vector3(0, -1, 0)); h.traverse((o) => { if (o.isMesh && o.visible && !ears.has(o) && !o.userData.outline) hit.push(...ray.intersectObject(o, false)); });
  hit.sort((a, b) => a.distance - b.distance); if (!hit.length) return; const top = h.worldToLocal(hit[0].point.clone()), u = 1 / h.getWorldScale(new THREE.Vector3()).y, p = new Part();
  for (const [x, y, z, r, a] of [[0, .012, .07, .075, 0], [-.085, -.005, .06, .062, .5], [.085, -.005, .06, .062, -.5], [-.04, .03, .02, .06, .3], [.05, .025, .01, .058, -.3], [.015, .06, .04, .034, .5]]) p.add(G.ball(9), PAPER, x * u, y * u, z * u, r * u, r * u * .86, r * u * .9, 0, 0, a);
  const m = p.mesh({ lift: .3, shadow: false }); m.position.copy(top); m.userData.noBlock = true; h.add(m);
}

export default {
  self: { age: 80, size: 1, pose: 'sit', calm: true }, where: '들판', build,
  sets: { // '장면 id:답 id': [소품 이름 또는 null, 크기, 몸짓 또는 null, { 더 할 것 }]
    'star_open:trace': ['bundle', .46, 'peek', { dx: .46, dz: .72 }], 'star_open:next': ['things', .72, 'make', {}], 'star_open:name': ['whale', .8, 'peek', { dx: .46, dz: .7 }],
    'star_map:match': ['map', .52, 'peek', { dx: .46, dz: .74 }], 'star_map:reach': ['lowstar', 1, 'rest', { dx: .5, dz: .1 }], 'star_map:pace': ['cane', .62, 'make', { dx: .4, dz: .3 }],
    'star_fire:ration': ['logs', .56, 'hide', { dx: -.56, dz: -.36 }], 'star_fire:blaze': ['fire', .8, 'rest', { dx: .52, dz: -.5 }], 'star_fire:leave': ['flint', .62, 'make', { dx: .46, dz: .7 }], 'star_fire:recall': ['fire', .42, 'laugh', { dx: .46, dz: .8 }],
    'star_umbrella:take': ['littleumbrella', .8, 'wait', { dx: .46, dz: .1 }], 'star_umbrella:sit': [null, 1, 'listen', { by: 'friend' }], 'star_umbrella:pass': ['hilllamp', .72, 'peek', { dx: .52, dz: -.3 }],
    'star_leave:leave': ['newstar', .68, 'peek', { dx: .46, dz: .72 }], 'star_leave:keep': ['bundle', .4, 'rest', { dx: .06, dz: .46 }], 'star_leave:undecided': ['things', .72, 'make', {}],
    'star_question:feel': ['blanket', .74, 'share', { dx: .46, dz: .62 }], 'star_question:trace': ['drawing', .8, 'make', { dx: .46, dz: .74 }], 'star_question:sky': ['lowsky', .62, 'peek', { dx: .52, dz: -.9 }],
    'star_child:imagine': [null, 1, 'make', {}], 'star_child:road': ['map', .52, 'peek', { dx: .46, dz: .74 }], 'star_child:seed': ['sapling', .5, 'make', { by: 'child' }],
    'star_dawn:call': [null, 1, 'laugh', { by: 'traveler' }], 'star_dawn:alone': ['bud', .8, 'rest', { dx: .46, dz: .6 }], 'star_dawn:tidy': ['starlamp', .62, 'share', { dx: .52, dz: .1 }],
  },
};
