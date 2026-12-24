// 일곱째 세계 「별이 돋는 들판」에서 만나는 나: 먼저 와서 자리를 맡아 둔 백발의 나. 그림 차림만 적는다. 글은 meet-text.js, 하는 일은 meet.js에 있다(칸의 뜻도 meet.js 머리에).
export default {
  self: { age: 80, size: 1, pose: 'sit', calm: true }, where: '들판',
  sets: { // '장면 id:답 id': [소품 이름 또는 null, 크기, 몸짓 또는 null, { 더 할 것 }]
    'star_open:trace': ['bundle', .72, 'peek', {}], 'star_open:next': ['things', .72, 'make', {}], 'star_open:name': ['whale', .8, 'peek', { dz: .5 }],
    'star_map:match': ['map', .7, 'peek', { dx: .5, dz: -.1 }], 'star_map:reach': ['lowstar', 1, 'rest', { dx: .5, dz: .1 }], 'star_map:pace': ['cane', .62, 'make', { dx: .4, dz: .3 }],
    'star_fire:ration': ['logs', .56, 'hide', { dx: -.56, dz: -.36 }], 'star_fire:blaze': ['fire', .8, 'rest', { dx: .52, dz: -.5 }], 'star_fire:leave': ['flint', .85, 'make', {}], 'star_fire:recall': ['fire', .62, 'laugh', { dx: .52, dz: .2 }],
    'star_umbrella:take': ['littleumbrella', .8, 'wait', { dx: .46, dz: .1 }], 'star_umbrella:sit': [null, 1, 'listen', { by: 'elder' }], 'star_umbrella:pass': ['hilllamp', .72, 'peek', { dx: .52, dz: -.3 }],
    'star_leave:leave': ['newstar', 1.1, 'peek', {}], 'star_leave:keep': ['bundle', .62, 'rest', { dx: .3, dz: .34 }], 'star_leave:undecided': ['things', .72, 'make', {}],
    'star_question:feel': ['blanket', .78, 'share', {}], 'star_question:trace': ['drawing', .9, 'make', { dz: .5 }], 'star_question:sky': ['lowsky', .7, 'peek', { dx: .52, dz: -.7 }],
    'star_child:imagine': [null, 1, 'make', {}], 'star_child:road': ['map', .7, 'peek', { dx: .5, dz: -.1 }], 'star_child:seed': ['sapling', .5, 'make', { by: 'child' }],
    'star_dawn:call': [null, 1, 'laugh', { by: 'traveler' }], 'star_dawn:alone': ['newstar', .9, 'rest', { dx: .5, dz: .2 }], 'star_dawn:tidy': ['starlamp', .62, 'share', { dx: .52, dz: .1 }],
  },
};
