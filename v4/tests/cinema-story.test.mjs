// 컷을 짜는 표(누가·무엇이·몸짓)는 물음의 id로 찾는다. 물음이 표에서 빠지면 주인공 혼자 나오므로 여기서 잡는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAST, castOf } from '../game/cinema-story.js';
import { QUICK } from '../engine/scenes-quick.js';
import { SCENES } from '../engine/scenes.js';

test('짧은 물음과 회상 물음은 모두 컷 표에 있다', () => {
  const ids = [...QUICK.map((x) => x.id), ...SCENES.filter((s) => s.kind === 'recall').flatMap((s) => s.recall.items).filter((i) => i.text && !i.memory).map((i) => i.id)];
  assert.deepEqual(ids.filter((id) => !CAST[id]), []);
});
test('표는 글이 아니라 id로 찾는다', () => {
  const id = QUICK[0].id;
  assert.deepEqual(castOf({ id, text: '전혀 다른 글' }), CAST[id]);
  assert.deepEqual(castOf({ id: '없는 물음', text: '가게 주인이 사과를 판다' }), [null, null, null, 'calm']);
});
