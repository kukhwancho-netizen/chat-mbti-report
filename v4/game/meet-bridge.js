// 둘째 세계 「아직 없는 다리」에서 만나는 나: 발판 끝에 걸터앉은 열몇 살의 나. 그림 차림만 적는다. 글은 meet-text.js, 하는 일은 meet.js에 있다(칸의 뜻도 meet.js 머리에).
export default {
  self: { age: 15, size: .96, calm: true }, // 이 나이의 나는 숨지 않는다. 먼저 와서 앉아 있다
  sets: {
    'bridge_step:cross': ['tile', .8, 'wait', { dx: 0, dz: .62 }], 'bridge_step:around': [null, 1, 'peek', {}], 'bridge_step:call': ['cord', 1, 'wait', { dx: .42, dz: -.7 }],
    'bridge_dare:jump': ['gap', 1, 'peek', { dx: .36, dz: .74 }], 'bridge_dare:tie': ['knot', 1.05, 'make', {}], 'bridge_dare:own': [null, 1, 'share', { by: 'friend', pose: null }],
    'bridge_ox:talk': ['oxbell', 1.1, 'listen', {}], 'bridge_ox:lead': ['tuft', 1.15, 'make', {}], 'bridge_ox:back': ['little', 1, 'peek', {}],
    'bridge_fog:wait': ['little', 1, 'rest', {}], 'bridge_fog:slow': ['tile', .8, 'make', { dz: .56 }], 'bridge_fog:light': ['notch', 1.05, 'peek', {}],
    'bridge_voice:prints': ['wet', 1.35, 'peek', {}], 'bridge_voice:voice': [null, 1, 'laugh', {}], 'bridge_voice:still': [null, 1, 'listen', {}],
    'bridge_dog:untie': [null, 1, 'make', { by: 'dog' }], 'bridge_dog:soothe': [null, 1, 'share', { by: 'dog' }], 'bridge_dog:ring': ['cord', 1, 'wait', { by: 'dog', dx: .42, dz: -.7 }],
    'bridge_split:told': ['shoe', 1.2, 'make', {}], 'bridge_split:drawn': ['tile', .8, 'wait', { dx: 0, dz: .66 }], 'bridge_split:weigh': ['filled', .82, 'peek', {}], 'bridge_split:friend': [null, 1, 'make', { by: 'friend' }],
  },
};
