// 셋째 세계 「속 보이는 달」에서 만나는 나: 창가에 불을 켜 둔 스무 살 무렵의 나. 그림 차림만 적는다. 글은 meet-text.js, 하는 일은 meet.js에 있다(칸의 뜻도 meet.js 머리에).
export default {
  self: { age: 22, size: 1, calm: true }, doorAt: [-.62, .02, -3.2], // 벽의 두 그림자는 places-inn.js의 만남 무대에 있다
  sets: {
    'inn_silent:talk': ['cups', 1, 'talk', {}], 'inn_silent:beside': ['cup', 1.15, 'share', {}], 'inn_silent:room': ['meal', 1, 'share', {}],
    'inn_bill:terms': ['wash', 1, 'make', {}], 'inn_bill:sit': ['chair', 1, 'share', { dx: .62, dz: .16 }], 'inn_bill:pay': ['meal', 1, 'peek', {}],
    'inn_book:clues': ['open', 1, 'peek', { dz: .42 }], 'inn_book:invent': ['ember', 1, 'make', {}], 'inn_book:host': ['shut', 1, 'wait', {}],
    'inn_farewell:long': ['brew', 1, 'share', {}], 'inn_farewell:short': ['gift', .75, 'make', {}], 'inn_farewell:note': ['sheet', 1.1, 'wait', {}], 'inn_farewell:go': ['light', 1.1, 'make', {}],
    'inn_call:pack': ['chest', 1, 'make', { on: .3, dx: 0, dz: 0 }], 'inn_call:out': [null, 1, 'talk', { pose: null }], 'inn_call:lie': ['hammock', .62, 'rest', { on: .34, dx: .1, dz: 0, kz: 0 }],
    'inn_umbrella:give': ['ember', 1, 'make', {}], 'inn_umbrella:compare': ['routes', 1.05, 'peek', {}], 'inn_umbrella:wait': [null, 1, 'wait', {}],
  },
};
