// 그 나이의 나와의 만남: 답마다 글이 있고, 같은 입력이면 같은 만남이며, 아무것도 재지 않는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCENES, REGIONS } from '../engine/scenes.js';
import * as P from '../engine/persona.js';
import { MEET, MEET_HEADS, MEET_LINES } from '../game/meet-text.js';
import { meetOf, meetNow, MEET_SETS } from '../game/meet.js';
import { FOREST_PROPS, forestLook } from '../game/props-forest.js';

const forest = SCENES.filter((s) => s.region === 'market' && s.kind === 'choice'), pairs = forest.flatMap((s) => s.choices.map((c) => [s.id, c.id]));
const lines = forest.flatMap((s) => Object.values(MEET_LINES[s.id]));
// 나머지 여섯 세계: 세계마다 [장면 id, 답 id, 몸짓, 말]
const six = REGIONS.slice(1).map((r) => [r.id, SCENES.filter((s) => s.region === r.id && s.kind === 'choice').flatMap((s) => s.choices.map((c) => [s.id, c.id, ...((MEET_LINES[s.id] || {})[c.id] || [])]))]);

test('숲 장면 여덟의 답마다 글과 자리가 꼭 한 벌씩 있다', () => {
  assert.equal(forest.length, 8);
  const want = pairs.map((p) => p.join(':')).sort(), have = Object.entries(MEET_LINES).filter(([s]) => forest.some((x) => x.id === s)).flatMap(([s, r]) => Object.keys(r).map((c) => `${s}:${c}`)).sort();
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

test('여섯 세계: 모든 답마다 글이 꼭 한 벌씩 있고(130벌) 서로 다르다', () => {
  assert.deepEqual(six.map(([, l]) => l.length), [22, 19, 21, 21, 22, 25]);
  const all = six.flatMap(([, l]) => l), want = [...pairs, ...all].map(([s, c]) => `${s}:${c}`).sort(), have = Object.entries(MEET_LINES).flatMap(([s, r]) => Object.keys(r).map((c) => `${s}:${c}`)).sort();
  assert.deepEqual(have, want); for (const l of all) assert.equal(l.length, 4, `${l[0]}:${l[1]}`);
  const texts = Object.values(MEET_LINES).flatMap((r) => Object.values(r).flat()); assert.equal(new Set(texts).size, texts.length);
  assert.deepEqual(Object.keys(MEET_HEADS), REGIONS.slice(1).map((r) => r.id));
});

test('여섯 세계: 글의 길이가 고르고, 꼬리표와 칭찬, 교훈, 앞날, 옛 낱말이 없다', () => {
  const bad = /역시|잘했|착하|용감|신중|똑똑|대단|멋지|너는 |성격|기억해|될 거|거야|해야|괜찮아|하필|갑자기|벌써|자꾸|분명히|결국|용케|무겁|허리|싸우|싸움|장터|주막|나루|사공|국밥|상인|좌판|엽전|평상|처마|고개|널빤|떠내려|그녀|그는 |그가 |벚꽃|표지|운명|죄|…|\.\.\.|!!|\p{Extended_Pictographic}/u;
  for (const [id, l] of six) { const H = MEET_HEADS[id];
    for (const t of [H.who, H.open, H.found]) assert.ok(t && !bad.test(t), `${id}: ${t}`);
    assert.ok(H.open.length <= 62 && /다\.$/.test(H.open) && /다\.$/.test(H.found), id); assert.ok(H.who.endsWith('나') && H.who.length <= 10, H.who);
    for (const [s, c, act, say] of l) { const at = `${s}:${c}`;
      assert.ok(/다\.$/.test(act) && act.length >= 14 && act.length <= 26, `${at} ${act.length}자 ${act}`); assert.ok(say.length >= 13 && say.length <= 23, `${at} ${say.length}자 ${say}`);
      assert.ok(`${H.found} ${act}`.length <= 62, at); assert.ok(!bad.test(`${act} ${say}`), `${at} ${act} / ${say}`); assert.ok(!/(습니|합니)다|세요/.test(say), `${at} ${say}`); }
    // 세계마다 따뜻함과 길이가 고르다: 말의 평균 길이가 숲과 석 자 넘게 벌어지지 않는다
    const mean = (x) => x.reduce((n, t) => n + t.length, 0) / x.length; assert.ok(Math.abs(mean(l.map((x) => x[3])) - mean(lines.map((x) => x[1]))) <= 3, id); }
  // 백발의 나는 어떻게 살았는지, 앞으로 어떻게 되는지 말하지 않는다
  const last = six.at(-1)[1].map((x) => x[3]).join(' '); assert.ok(!/살아 보니|살다 보|나중에|앞으로|젊었|옛날|내 나이|그때는/.test(last));
  // 강의 만남은 강물에 비친 나를 처음 보는 장면(ferry_mirror)을 되풀이하지 않는다
  const mirror = SCENES.find((s) => s.id === 'ferry_mirror'), river = [MEET_HEADS.ferry.open, MEET_HEADS.ferry.found, ...six.find(([id]) => id === 'ferry')[1].flatMap((x) => x.slice(2))];
  for (const t of river) { assert.ok(!/다른 길을 고른|“어\?”|처음/.test(t), t); assert.ok(!mirror.caption.includes(t) && !mirror.choices.some((c) => c.consequence.caption.includes(t)), t); }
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
