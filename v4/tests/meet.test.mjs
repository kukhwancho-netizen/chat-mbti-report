// 어린 나와의 만남: 답마다 글이 있고, 같은 입력이면 같은 만남이며, 아무것도 재지 않는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCENES } from '../engine/scenes.js';
import * as P from '../engine/persona.js';
import { MEET, MEET_LINES } from '../game/meet-text.js';
import { meetOf, meetNow, MEET_SETS } from '../game/meet.js';
import { FOREST_PROPS, forestLook } from '../game/props-forest.js';

const forest = SCENES.filter((s) => s.region === 'market' && s.kind === 'choice'), pairs = forest.flatMap((s) => s.choices.map((c) => [s.id, c.id]));
const lines = Object.values(MEET_LINES).flatMap((r) => Object.values(r));

test('숲 장면 여덟의 답마다 글과 자리가 꼭 한 벌씩 있다', () => {
  assert.equal(forest.length, 8);
  const want = pairs.map((p) => p.join(':')).sort(), have = Object.entries(MEET_LINES).flatMap(([s, r]) => Object.keys(r).map((c) => `${s}:${c}`)).sort();
  assert.deepEqual(have, want); assert.deepEqual([...MEET_SETS].sort(), want);
  assert.equal(new Set(lines.map((l) => l[0])).size, lines.length); assert.equal(new Set(lines.map((l) => l[1])).size, lines.length);
});

test('글의 길이가 고르고, 꼬리표와 칭찬, 교훈, 앞날, 옛 낱말이 없다', () => {
  for (const [act, say] of lines) {
    assert.ok(/다\.$/.test(act) && act.length >= 14 && act.length <= 26, act); assert.ok(say.length >= 13 && say.length <= 23, say);
    assert.ok(`${MEET.found} ${act}`.length <= 62);
  }
  const all = [MEET.open, MEET.found, ...lines.flat()].join('\n');
  for (const w of ['역시', '잘했', '착하', '용감', '신중', '똑똑', '대단', '멋지', '너는 ', '성격', '기억해', '될 거', '거야', '해야', '괜찮아', '하필', '벌써', '자꾸', '용케', '장터', '주막', '나루', '사공', '국밥', '상인', '좌판', '엽전', '그녀', '벚꽃']) assert.ok(!all.includes(w), w);
  assert.ok(MEET.open.length <= 62);
});

test('같은 기록과 회차면 늘 같은 만남이고, 회차는 좌우만 바꾼다', () => {
  for (const [sceneId, choiceId] of pairs) {
    const h = [{ sceneId, choiceId }], a = meetOf(h, 7); assert.deepEqual(meetOf(structuredClone(h), 7), a); assert.equal(a.key, `${sceneId}:${choiceId}`);
    for (const r of [0, 1, 2, 3, 99, 4294967295]) { const b = meetOf(h, r); assert.ok(b.flip === 1 || b.flip === -1); assert.deepEqual({ ...b, flip: 0 }, { ...a, flip: 0 }); }
  }
  assert.equal(new Set(Array.from({ length: 40 }, (_, r) => meetOf([{ sceneId: 'market_tent', choiceId: 'soup' }], r).flip)).size, 2);
});

test('숲에서 고른 것이 없으면 나오지 않고, 숲을 떠날 때 한 번만 나온다', () => {
  const other = SCENES.find((s) => s.region === 'bridge' && s.kind === 'choice'), h = [{ sceneId: 'market_tent', choiceId: 'tent' }, { sceneId: 'market_coin', choiceId: 'save' }];
  for (const none of [[], null, [{ sceneId: other.id, choiceId: other.choices[0].id }], [{ sceneId: 'market_tent', itemId: 'x', choiceId: 'tent' }]]) assert.equal(meetOf(none, 1), null);
  assert.equal(meetNow('market', h, 1).key, 'market_coin:save'); // 숲에서 생긴 것이 나온 답(마지막 답)
  assert.equal(meetNow('bridge', h, 1), null); assert.equal(meetNow('market', h, 1, { again: true }), null); assert.equal(meetNow('market', h, 1, { met: new Set(['market_coin:save']) }), null);
});

test('만남은 기록, 점수, 깃발을 읽기만 한다', () => {
  let s = P.createSession({ seed: 5 }), n = 0, sc; const freeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
  while ((sc = P.nextScene(s)) && sc.region === 'market' && sc.kind === 'choice') { s = P.applyChoice(s, sc.id, sc.choices[n++ % sc.choices.length].id); }
  assert.ok(n > 0); const before = JSON.stringify(s); freeze(s.history); assert.ok(meetNow('market', s.history, 3)); assert.equal(JSON.stringify(s), before);
  const code = readFileSync(new URL('../game/meet.js', import.meta.url), 'utf8') + readFileSync(new URL('../game/journey.js', import.meta.url), 'utf8').match(/async meet\(region\)[^\n]*/)[0];
  for (const w of ['applyChoice', 'answerItem', 'app.session =', 'app.session.state.', 'localStorage', 'sessionStorage', 'indexedDB', 'document.cookie', 'fetch(', 'location', 'points', 'flags']) assert.ok(!code.includes(w), w);
});

test('숲 장면의 소품은 모두 숲의 모습이 있거나 원래 모습을 그대로 쓴다', () => {
  const known = new Set(FOREST_PROPS); let n = 0;
  for (const s of forest) for (const p of s.props || []) { const k = forestLook(s.id, p.id); if (k) { assert.ok(known.has(k), k); n++; } }
  assert.ok(n >= 14, String(n));
});
