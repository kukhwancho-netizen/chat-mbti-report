// 다섯째 세계 「되묻는 강」에서 만나는 나: 다른 길을 고른, 물에 비친 나. 그림 차림만 적는다. 글은 meet-text.js, 하는 일은 meet.js에 있다(칸의 뜻도 meet.js 머리에).
// 내 앞에 놓인 것과 똑같은 것이 저쪽 물에도 하나씩 있다. 비친 나는 물결을 따라 조금씩 일렁인다.
const NEAR = { dx: .3, dz: .52 };
const module = {
  self: { age: 46, size: 1, calm: true }, where: '강', doorAt: [-.72, .02, -2.9],
  sets: {
    'ferry_empty:row': ['tinyboat', .58, 'wait', NEAR], 'ferry_empty:hours': ['threestars', .82, 'wait', NEAR], 'ferry_empty:drift': ['ripple', .8, 'wait', { ...NEAR, pose: 'sit' }],
    'ferry_oars:lead': ['shortoar', .85, 'wait', { dx: .46, dz: .34 }], 'ferry_oars:follow': ['ripple', .95, 'wait', { ...NEAR, pose: 'sit' }], 'ferry_oars:bow': ['lantern', .74, 'wait', { dx: .34, dz: .56 }],
    'ferry_knot:undo': ['loose', .72, 'make', NEAR], 'ferry_knot:guide': ['book', .85, 'wait', NEAR], 'ferry_knot:star': ['starboat', .56, 'wait', NEAR],
    'ferry_lights:own': ['lines', .85, 'wait', NEAR], 'ferry_lights:hear': ['shell', 1.1, 'listen', NEAR], 'ferry_lights:faces': ['bubbles', 1.1, 'wait', { dx: -.42, dz: -.55 }],
    'ferry_letter:decode': ['four', .82, 'wait', NEAR], 'ferry_letter:continue': ['ink', .72, 'make', { dx: .32, dz: .52 }], 'ferry_letter:entrust': ['wave', .72, 'wait', { dx: .3, dz: .55 }],
    'ferry_warning:measure': ['shortpole', .9, 'wait', { dx: .36, dz: .3 }], 'ferry_warning:heed': ['embers', .85, 'make', NEAR], 'ferry_warning:go': ['starcap', 1, 'laugh', { dx: 0, dz: 0 }],
    'ferry_mirror:ask': ['notes', 1, 'wait', { dx: -.4, dz: .1 }], 'ferry_mirror:mend': ['nail', .8, 'make', NEAR], 'ferry_mirror:others': ['ripple', .9, 'laugh', NEAR],
  },
  build: ({ st, m, kid, f, z0, add, thing }) => {
    const set = module.sets[m.key] || [null, 1, null, NEAR], [name, size, , o] = set, me = -f * .72, tx = me + f * (o.dx ?? .4); // 이쪽 것은 거울처럼 자리를 뒤집어 놓는다
    if (name) { const g = add(thing(name), 0, 0, size); g.position.set(tx, 0, z0 + .15 + (o.dz ?? .4) * .9); }
    const R = kid.root, sx = R.scale.x, sy = R.scale.y, up = kid.update; let t = 0; kid.update = (dt, ...a) => { t += dt; up(dt, ...a); R.scale.x = sx * (1 + Math.sin(t * 1.7) * .022); R.scale.y = sy * (1 + Math.cos(t * 1.7) * .014); };
    const v = add(thing('veil'), 0, .46, 1); st.tickers.push((q) => { v.position.y = Math.sin(q * 1.1) * .03; v.scale.x = 1 + Math.sin(q * 1.7) * .03; }); // 앞을 지나는 얇은 물빛
    const w = add(thing('ripple'), 0, .12, 1.25); w.userData.noBlock = true; st.tickers.push((q) => { const k = 1.2 + Math.sin(q * 1.3) * .08; w.scale.set(k, 1, k); });
  },
};
export default module;
