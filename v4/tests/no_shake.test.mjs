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
    assert.ok(seen.flat().every(Number.isFinite), `${kind} ${act}: 숫자가 아닌 값`);
    for (const c of [0, 1]) { let turns = 0, last = 0; for (let i = 1; i < seen.length; i++) { const d = seen[i][c] - seen[i - 1][c], s = Math.abs(d) < 5e-4 ? 0 : Math.sign(d); if (s && last && s !== last) turns++; if (s) last = s; } assert.ok(turns / 6.5 < 6, `${kind} ${act}: 1초에 ${(turns / 6.5).toFixed(1)}번`); }
  }
});
test('말하다 그치고 곧바로 자세를 맞추면 들썩임이 남지 않고, 움직임을 줄이면 들썩이지 않는다', () => {
  const at = (h) => [h.body.children[0].position.y, h.body.scale.y], fresh = makeHero('dog', 'white', {}); fresh.update(0, 5, false);
  const h = makeHero('dog', 'white', {}); h.setAct('talk'); for (let i = 0; i < 90; i++) h.update(1 / 60, i / 60, false); assert.ok(h.bobK > .3); h.setAct(null); h.update(0, 5, false); assert.equal(h.bobK, 0);
  const q = makeHero('dog', 'white', {}); q.setAct('talk'); const ys = new Set(); for (let i = 0; i < 90; i++) { q.update(1 / 60, i / 60, true); ys.add(at(q)[0].toFixed(4)); } assert.equal(q.bobK, 0); assert.equal(ys.size, 1); assert.ok(at(fresh).every(Number.isFinite));
});
