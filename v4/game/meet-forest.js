// 첫째 세계 「나보다 큰 숲」에서 만나는 나: 아직 숨바꼭질 중인 어린 나. 그림 차림만 적는다. 글은 meet-text.js, 하는 일은 meet.js에 있다(칸의 뜻도 meet.js 머리에).
export default {
  self: { age: 4, size: .74 }, where: '숲', hide: { thing: 'hideout', at: [.98, -1.15] }, // 숨어 있던 버섯
  sets: {
    'market_tent:tent': ['hollow', 1.12, 'wait', { dx: 0, dz: -1.0, kz: -.42, bare: 1, from: [.12, -.85] }], 'market_tent:soup': ['bowls', 1, 'wait', {}], 'market_tent:watch': ['stool', 1, 'wait', { on: .3, dx: 0, dz: 0, two: 1 }],
    'market_lost:back': ['soup', 1.05, 'listen', { dx: -.62, dz: -.42 }], 'market_lost:alley': ['drift', .85, null, { dx: -.42, dz: -.3, hop: 1 }], 'market_lost:ask': [null, 1, 'share', { by: 'merchant' }],
    'market_drum:play': ['drum', .92, 'make', { dx: -.12, dz: .5 }], 'market_drum:listen': ['stool', 1, 'wait', { on: .3, dx: 0, dz: 0, by: 'musician' }], 'market_drum:request': ['acorn', 1.2, 'wait', { by: 'musician' }],
    'market_errands:order': ['note', 1.25, 'peek', {}], 'market_errands:smell': ['ricecake', 1.2, 'make', {}], 'market_errands:ask': ['note', 1.25, 'peek', { by: 'merchant' }],
    'market_strange:handle': ['rainboxlow', 1.0, 'make', {}], 'market_strange:hear': ['rainboxlow', 1.0, 'wait', { by: 'merchant' }], 'market_strange:guess': ['picture', 1.3, 'listen', {}],
    'market_coin:moon': ['moon', 1.15, 'share', {}], 'market_coin:taffy': ['candy', 1.2, 'make', {}], 'market_coin:save': ['pouch', 1.15, 'make', {}],
    'market_broken:tell': ['cracked', .8, 'make', { dx: .62 }], 'market_broken:hand': [null, 1, 'wait', { by: 'child' }], 'market_broken:sound': ['cracked', .95, 'listen', { dx: .6 }],
    'market_price:fair': ['chestnuts', .9, 'share', {}], 'market_price:reason': [null, 1, 'wait', { by: 'merchant' }], 'market_price:other': ['odd', .85, null, { hop: 1, dx: .5, dz: .1 }],
  },
};
