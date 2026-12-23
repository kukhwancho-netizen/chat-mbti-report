// 성향 엔진의 약속: 결정론, 원본 보존, 되돌리기, 저장·복원, 막다른 길 없음, 기억과 성향의 분리.
// 실행: node --test v4/tests/persona.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import * as P from '../engine/persona.js';
import { SCENES, REGIONS, PLANS, AXES, TRAITS } from '../engine/scenes.js';

const freeze = (x) => { if (x && typeof x === 'object') { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function walk(options, choose, remember = () => 'skip') {
  let s = P.createSession(options); const seen = [];
  for (let c; (c = P.nextScene(s));) {
    seen.push(c);
    s = c.kind === 'memory' ? P.applyMemory(s, c.id, remember(c)) : P.applyChoice(s, c.id, choose(c, seen.length).id);
  }
  return { s, seen, r: P.result(s) };
}
const randomly = (seed) => { const r = rng(seed); return (c) => c.choices[Math.floor(r() * c.choices.length)]; };

test('길이: 기본 28장면, 짧은 길 14장면, 첫 완성본 4장면', () => {
  assert.equal(walk({ untilAge: 80 }, randomly(1)).seen.length, 28);
  assert.equal(walk({ untilAge: 36 }, randomly(1)).seen.length, 25);
  assert.equal(walk({}, randomly(1)).seen.length, 21);
  assert.equal(walk({ plan: PLANS.short }, randomly(1)).seen.length, 14);
  assert.deepEqual(walk({ plan: PLANS.first, untilAge: 36 }, randomly(1)).seen.map((c) => [c.region, c.kind]),
    [['market', 'choice'], ['market', 'memory'], ['bridge', 'choice'], ['inn', 'choice']]);
});

test('고장 순서는 고정이고, 한 고장에서 들어설 때와 떠날 때의 장면을 모두 만난다', () => {
  const part = Object.fromEntries(SCENES.map((s) => [s.id, s.part]));
  for (let seed = 1; seed <= 60; seed++) for (const plan of [PLANS.full, PLANS.short]) {
    const { seen, s } = walk({ seed, plan, untilAge: 90 }, randomly(seed));
    const order = seen.map((c) => REGIONS.findIndex((r) => r.id === c.region));
    assert.deepEqual(order, [...order].sort((a, b) => a - b));
    assert.equal(new Set(seen.map((c) => c.id)).size, seen.length);
    assert.equal(s.state.step, s.state.total);
    for (const r of REGIONS) {
      const own = seen.filter((c) => c.region === r.id && c.kind === 'choice').map((c) => part[c.id]);
      assert.equal(own[0], 'a'); assert.equal(own.at(-1), 'b');
    }
  }
});

test('막다른 길이 없다: 무엇을 골라도 끝까지 간다', () => {
  for (let i = 0; i < 3; i++) walk({ seed: i, untilAge: 90 }, (c) => c.choices[Math.min(i, c.choices.length - 1)]);
  for (let seed = 0; seed < 300; seed++) assert.equal(walk({ seed, untilAge: 90 }, randomly(seed)).seen.length, 28);
});

test('같은 씨앗과 선택이면 같은 결과, 원래 session은 바뀌지 않는다', () => {
  let s = freeze(P.createSession({ seed: 'a', untilAge: 50 })); const pick = randomly(5);
  for (let c; (c = P.nextScene(s));) {
    assert.deepEqual(P.nextScene(s), c);
    const before = JSON.stringify(s);
    const next = c.kind === 'memory' ? P.applyMemory(s, c.id, 'unknown') : P.applyChoice(s, c.id, pick(c).id);
    assert.equal(JSON.stringify(s), before);
    assert.deepEqual(P.undo(next), s);
    assert.deepEqual(P.restoreSession(JSON.stringify(next)), next);
    s = freeze(next);
  }
  assert.deepEqual(P.result(s), P.result(JSON.parse(JSON.stringify(s))));
  assert.equal(P.nextScene(s), null);
});

test('넘겨준 장면을 화면이 고쳐도 엔진 자료는 그대로다', () => {
  const s = P.createSession({ seed: 3 });
  const c = P.nextScene(s); const copy = structuredClone(c);
  c.choices.length = 0; c.caption = ''; c.props.push({});
  assert.deepEqual(P.nextScene(s), copy);
});

test('잘못된 입력은 까닭을 말하며 거절한다', () => {
  const s = P.createSession({ seed: 1, untilAge: 40, plan: PLANS.first });
  const c = P.nextScene(s);
  assert.throws(() => P.applyChoice(s, 'inn_bill', 'sit'), /지금 장면/);
  assert.throws(() => P.applyChoice(s, c.id, 'nope'), /없는 선택/);
  assert.throws(() => P.applyMemory(s, c.id, 'skip'), /applyChoice/);
  assert.throws(() => P.createSession({ plan: [{ region: 'moon' }] }), /모르는 고장/);
  assert.throws(() => P.createSession({ plan: [{ region: 'inn', count: 99 }] }), /1~/);
  assert.throws(() => P.createSession({ plan: [{ region: 'constructor' }] }), /모르는 고장/);
  assert.throws(() => P.createSession({ untilAge: -1 }));
  assert.equal(P.restoreSession('{깨짐'), null);
  assert.equal(P.restoreSession({ v: 1, data: 'old' }), null);
  assert.deepEqual(P.undo(s), s);
});

test('기억: 산 시기에서만 묻고, 성향·장면 고르기·선택 근거를 바꾸지 않는다', () => {
  for (const age of [2, 5, 13, 29, 30, 47, 75]) {
    const { seen } = walk({ seed: age, untilAge: age }, randomly(age));
    const asked = seen.filter((c) => c.kind === 'memory');
    assert.deepEqual(asked.map((c) => c.region), REGIONS.filter((r) => r.ages[0] <= age).map((r) => r.id));
    for (const c of asked) assert.ok(c.memory.ages[1] <= age && c.memory.ages[0] <= c.memory.ages[1]);
    for (const c of seen) assert.equal(c.imagined, REGIONS.find((r) => r.id === c.region).ages[0] > age);
  }
  const say = (answer) => walk({ seed: 9, untilAge: 90 }, randomly(9), answer);
  const none = say(() => 'skip');
  const full = say((c) => [{ kind: 'move', ageFrom: c.memory.ages[0] }, { kind: 'turn', ageFrom: c.memory.ages[0], ageTo: c.memory.ages[1] }]);
  assert.deepEqual(full.seen.map((c) => c.id), none.seen.map((c) => c.id));
  assert.deepEqual(full.r, none.r);
  const noAsk = walk({ seed: 9 }, randomly(9));
  assert.deepEqual(noAsk.r.axes, none.r.axes);
  assert.deepEqual(P.memories(none.s).map((m) => m.kind), Array(7).fill('skip'));
  assert.equal(P.memories(full.s).length, 14);
});

test('기억: 대략의 나이를 받아 그 시기 안으로 맞추고, 뜻이 안 맞는 답은 거절한다', () => {
  let s = P.createSession({ seed: 1, untilAge: 9, plan: PLANS.first });
  s = P.applyChoice(s, P.nextScene(s).id, P.nextScene(s).choices[0].id);
  const m = P.nextScene(s);
  assert.deepEqual(m.memory.ages, [3, 9]);
  const give = (a) => P.memories(P.applyMemory(s, m.id, a)).map(({ kind, ageFrom, ageTo }) => [kind, ageFrom, ageTo]);
  assert.deepEqual(give([{ kind: 'move', ageFrom: 7, ageTo: 14 }]), [['move', 7, 9]]);
  assert.deepEqual(give([{ kind: 'bond', ageFrom: 6 }]), [['bond', 6, 6]]);
  assert.deepEqual(give([{ kind: 'none' }]), [['none', 3, 9]]);
  assert.deepEqual(give([]), [['skip', 3, 9]]);
  assert.deepEqual(give('unknown'), [['unknown', 3, 9]]);
  for (const bad of [[{ kind: 'death', ageFrom: 5 }], [{ kind: 'move', ageFrom: 8, ageTo: 5 }], [{ kind: 'move', ageFrom: 30 }], [{ kind: 'none' }, { kind: 'move', ageFrom: 5 }], 'x', null]) assert.throws(() => P.applyMemory(s, m.id, bad));
});

test('결과 모양이 SPEC과 같고, 짧은 판은 아무것도 정하지 않는다', () => {
  const { r } = walk({ seed: 4 }, randomly(4));
  assert.deepEqual(Object.keys(r.axes), ['EI', 'SN', 'TF', 'JP']);
  assert.deepEqual(Object.keys(r.traits), ['newness', 'risk', 'warmth', 'endure', 'steer', 'together', 'beyond']);
  assert.match(r.type, /^[EI?][SN?][TF?][JP?]$/);
  for (const x of [...Object.values(r.axes), ...Object.values(r.traits)]) {
    assert.ok(x.low <= x.lean && x.lean <= x.high && x.low >= -1 && x.high <= 1);
    assert.equal(typeof x.decided, 'boolean'); assert.ok(x.text.length > 10);
  }
  const first = walk({ seed: 4, plan: PLANS.first, untilAge: 30 }, (c) => c.choices[0]);
  assert.equal(first.r.type, '????'); assert.ok(Object.values(first.r.traits).every((t) => !t.decided));
  assert.match(first.r.notes[0], /짧은 길/);
});

test('결과 글은 실제로 한 선택에서만 나온다', () => {
  for (let seed = 0; seed < 40; seed++) {
    const { s, r } = walk({ seed }, randomly(seed));
    const did = new Set(s.history.map((h) => `${h.sceneId}/${h.choiceId}`));
    for (const x of [...Object.values(r.axes), ...Object.values(r.traits)]) for (const b of x.basis) {
      assert.ok(did.has(`${b.sceneId}/${b.choiceId}`)); assert.ok(x.text.includes(b.moment));
    }
    for (const x of r.evidence) assert.ok(did.has(`${x.sceneId}/${x.choiceId}`));
  }
});

test('모두 한 번쯤은 나오는 장면이고, 앞 선택이 뒤에서 돌아온다', () => {
  const count = {}; let echoes = 0; const runs = 400; let noEcho = 0;
  for (let seed = 0; seed < runs; seed++) {
    const { seen } = walk({ seed }, randomly(seed + 77));
    const n = seen.filter((c) => c.echo).length; echoes += n; if (!n) noEcho++;
    for (const c of seen) count[c.id] = (count[c.id] ?? 0) + 1;
  }
  const missing = SCENES.filter((s) => s.kind === 'choice' && (count[s.id] ?? 0) < runs * 0.05).map((s) => `${s.id}:${count[s.id] ?? 0}`);
  assert.deepEqual(missing, [], '거의 안 나오는 장면');
  assert.ok(echoes / runs >= 3, `한 판 평균 ${echoes / runs}번`);
  assert.ok(noEcho / runs < 0.02, `되돌아옴이 없는 판 ${noEcho}`);
});

test('축과 갈래의 이름이 겹치지 않고, 갈래에서 글자를 만들지 않는다', () => {
  assert.ok(!Object.keys(TRAITS).some((t) => t in AXES));
  // 갈래만 건드리는 선택은 네 글자의 근거로 세지 않는다
  const { r } = walk({ seed: 12 }, randomly(12));
  for (const e of r.evidence) assert.equal(e.kind, e.dim in AXES ? 'axis' : 'trait');
});
