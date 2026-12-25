// 어느 동물도, 어느 몸짓에서도 몸이 떨리지 않는다: 몸 높이와 크기가 1초에 여러 번 방향을 바꾸면 떨려 보인다(달리기는 발걸음이라 뺀다)
import test from 'node:test';
import assert from 'node:assert/strict';
const ctx = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {}), set: () => true });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx }), createElementNS: () => ({ style: {} }), documentElement: { classList: { contains: () => false } } };
const { makeHero, ACT_NAMES, SPECIES } = await import('../game/animals.js');
test('말하기와 웃기를 비롯한 모든 몸짓이 떨리지 않는다', () => {
  for (const start of [0, 1800]) for (const act of [null, ...ACT_NAMES.filter((a) => a !== 'run')]) for (const kind of Object.keys(SPECIES)) {
    const h = makeHero(kind, 'white', {}), hips = h.body.children[0], seen = []; h.setAct(null);
    for (let i = 0; i < 420; i++) { if (i === 30) h.setAct(act); h.update(1 / 60, start + i / 60, false); if (i > 30) seen.push([hips.position.y, h.body.scale.y]); }
    for (const c of [0, 1]) { let turns = 0, last = 0; for (let i = 1; i < seen.length; i++) { const d = seen[i][c] - seen[i - 1][c], s = Math.abs(d) < 5e-4 ? 0 : Math.sign(d); if (s && last && s !== last) turns++; if (s) last = s; } assert.ok(turns / 6.5 < 6, `${kind} ${act}: 1초에 ${(turns / 6.5).toFixed(1)}번`); }
  }
});
