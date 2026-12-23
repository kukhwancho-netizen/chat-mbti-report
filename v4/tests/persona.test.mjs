// 성향 엔진의 약속: 결정론, 원본 보존, 되돌리기, 저장·복원, 막다른 길 없음, 기억과 성향의 분리.
// 실행: node --test v4/tests/persona.test.mjs
// 수백 판을 도는 큰 측정은 PERSONA_BIG=1을 붙일 때만 돈다. 평소에는 같은 것을 적은 판으로 본다.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as P from '../engine/persona.js';
import { SCENES, REGIONS, PLANS, AXES, TRAITS } from '../engine/scenes.js';

const { RECALLS } = await import('../engine/scenes-recall.js');
const BIG = process.env.PERSONA_BIG === '1';
const freeze = (x) => { if (x && typeof x === 'object') { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// choose(보여 준 것, 차례)는 장면이면 choices, 회상 질문이면 answers에서 하나를 고른다
function walk(options, choose, remember = () => 'skip', recall = null) {
  let s = P.createSession(options); const seen = []; const asked = [];
  for (let c; (c = P.nextScene(s));) {
    seen.push(c);
    if (c.kind === 'choice') { s = P.applyChoice(s, c.id, choose(c, c.choices).id); continue; }
    for (let q; (q = P.nextItem(s, c.id));) {
      asked.push({ ...q, sceneId: c.id, region: c.region });
      s = P.answerItem(s, c.id, q.id, q.kind === 'memory' ? remember(q) : recall ? recall(q) : choose(q, q.answers).id);
    }
  }
  return { s, seen, asked, r: P.result(s) };
}
const randomly = (seed) => { const r = rng(seed); return (_, list) => list[Math.floor(r() * list.length)]; };

const tally = ({ seen, asked }) => [seen.filter((c) => c.kind === 'choice').length, asked.filter((q) => q.kind === 'question').length, asked.filter((q) => q.kind === 'memory').length];

test('길이: 기본은 행동 21과 회상 42문, 짧은 길은 행동 14와 회상 14문', () => {
  assert.deepEqual(tally(walk({ untilAge: 80 }, randomly(1))), [21, 35, 7]);
  assert.deepEqual(tally(walk({ untilAge: 36 }, randomly(1))), [21, 35, 4]);
  assert.deepEqual(tally(walk({}, randomly(1))), [21, 35, 0]);
  assert.deepEqual(tally(walk({ plan: PLANS.short, untilAge: 80 }, randomly(1))), [14, 7, 7]);
  assert.deepEqual(tally(walk({ plan: PLANS.short }, randomly(1))), [14, 14, 0]);
  const first = walk({ plan: PLANS.first, untilAge: 36 }, randomly(1));
  assert.deepEqual(first.seen.map((c) => [c.region, c.kind]), [['market', 'choice'], ['market', 'recall'], ['bridge', 'choice'], ['inn', 'choice']]);
  assert.equal(first.asked.length, 6);
});

test('고장 순서는 고정이고, 한 고장에서 들어설 때와 떠날 때의 장면을 모두 만난다', () => {
  const part = Object.fromEntries(SCENES.map((s) => [s.id, s.part]));
  for (let seed = 1; seed <= (BIG ? 60 : 12); seed++) for (const plan of [PLANS.full, PLANS.short]) {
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
  for (let i = 0; i < 3; i++) walk({ seed: i, untilAge: 90 }, (_, list) => list[Math.min(i, list.length - 1)]);
  for (let seed = 0; seed < (BIG ? 300 : 30); seed++) assert.equal(walk({ seed, untilAge: 90 }, randomly(seed)).seen.length, 28);
});

test('같은 씨앗과 선택이면 같은 결과, 원래 session은 바뀌지 않고 한 문항씩 되돌아간다', () => {
  let s = freeze(P.createSession({ seed: 'a', untilAge: 50 })); const pick = randomly(5);
  const step = (next) => {
    assert.deepEqual(P.undo(next), s);
    assert.deepEqual(P.restoreSession(JSON.stringify(next)), next);
    s = freeze(next);
  };
  for (let c; (c = P.nextScene(s));) {
    assert.deepEqual(P.nextScene(s), c);
    const before = JSON.stringify(s);
    if (c.kind === 'choice') { const next = P.applyChoice(s, c.id, pick(c, c.choices).id); assert.equal(JSON.stringify(s), before); step(next); continue; }
    for (let q, n = 1; (q = P.nextItem(s, c.id)); n++) {
      assert.deepEqual(P.nextItem(s, c.id), q); assert.equal(q.index, n); assert.equal(q.count, c.recall.count);
      step(P.answerItem(s, c.id, q.id, q.kind === 'memory' ? [{ kind: 'win', ageFrom: q.memory.ages[0] }] : n === 2 ? 'unknown' : pick(q, q.answers).id));
    }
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
  assert.throws(() => P.answerItem(s, c.id, 'x', 'skip'), /묻는 때가/);
  assert.equal(P.nextItem(s, 'market_recall'), null);
  const t = P.applyChoice(s, c.id, c.choices[0].id);
  const q = P.nextItem(t, 'market_recall');
  assert.throws(() => P.applyChoice(t, 'market_recall', 'x'), /answerItem/);
  assert.throws(() => P.answerItem(t, 'market_recall', 'nope', 'skip'), /지금 질문/);
  assert.throws(() => P.answerItem(t, 'market_recall', q.id, 'nope'), /없는 답/);
  assert.throws(() => P.createSession({ plan: [{ region: 'inn', recall: 9 }] }), /0~6/);
  assert.throws(() => P.createSession({ plan: [{ region: 'moon' }] }), /모르는 고장/);
  assert.throws(() => P.createSession({ plan: [{ region: 'inn', count: 99 }] }), /0~/);
  assert.throws(() => P.createSession({ plan: [{ region: 'inn', count: 0 }] }), /장면도 회상도/);
  assert.throws(() => P.createSession({ plan: [{ region: 'constructor' }] }), /모르는 고장/);
  assert.throws(() => P.createSession({ untilAge: -1 }));
  assert.equal(P.restoreSession('{깨짐'), null);
  assert.equal(P.restoreSession({ v: 1, data: 'old' }), null);
  assert.deepEqual(P.undo(s), s);
});

test('기억: 산 시기에서만 묻고, 성향·장면 고르기·선택 근거를 바꾸지 않는다', () => {
  for (const age of [2, 5, 13, 29, 30, 47, 75]) {
    const { seen, asked: all } = walk({ seed: age, untilAge: age }, randomly(age));
    const asked = all.filter((q) => q.kind === 'memory');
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
  assert.deepEqual(noAsk.asked.map((q) => q.id), none.asked.filter((q) => q.kind === 'question').map((q) => q.id));
  assert.deepEqual(P.memories(none.s).map((m) => m.kind), Array(7).fill('skip'));
  assert.equal(P.memories(full.s).length, 14);
});

test('기억: 대략의 나이를 받아 그 시기 안으로 맞추고, 뜻이 안 맞는 답은 거절한다', () => {
  let s = P.createSession({ seed: 1, untilAge: 9, plan: PLANS.first });
  s = P.applyChoice(s, P.nextScene(s).id, P.nextScene(s).choices[0].id);
  for (let q; (q = P.nextItem(s, 'market_recall')).kind === 'question';) s = P.answerItem(s, 'market_recall', q.id, 'skip');
  const m = P.nextItem(s, 'market_recall');
  assert.deepEqual(m.memory.ages, [3, 9]);
  const give = (a) => P.memories(P.answerItem(s, 'market_recall', m.id, a)).map(({ kind, ageFrom, ageTo }) => [kind, ageFrom, ageTo]);
  assert.deepEqual(give([{ kind: 'move', ageFrom: 7, ageTo: 14 }]), [['move', 7, 9]]);
  assert.deepEqual(give([{ kind: 'bond', ageFrom: 6 }]), [['bond', 6, 6]]);
  assert.deepEqual(give([{ kind: 'none' }]), [['none', 3, 9]]);
  assert.deepEqual(give([]), [['skip', 3, 9]]);
  assert.deepEqual(give('unknown'), [['unknown', 3, 9]]);
  for (const bad of [[{ kind: 'death', ageFrom: 5 }], [{ kind: 'move', ageFrom: 8, ageTo: 5 }], [{ kind: 'move', ageFrom: 30 }], [{ kind: 'none' }, { kind: 'move', ageFrom: 5 }], 'x', null]) assert.throws(() => P.answerItem(s, 'market_recall', m.id, bad));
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
  const first = walk({ seed: 4, plan: PLANS.first, untilAge: 30 }, (_, list) => list[0]);
  assert.equal(first.r.type, '????'); assert.ok(Object.values(first.r.traits).every((t) => !t.decided));
  assert.match(first.r.notes[0], /짧은 길/);
});

test('결과 글은 실제로 한 선택에서만 나온다', () => {
  for (let seed = 0; seed < 40; seed++) {
    const { s, r } = walk({ seed }, randomly(seed));
    const did = new Set(s.history.map((h) => `${h.sceneId}/${h.itemId ?? ''}/${h.choiceId ?? h.answerId}`));
    const at = (b) => `${b.sceneId}/${b.itemId ?? ''}/${b.choiceId ?? b.answerId}`;
    for (const x of [...Object.values(r.axes), ...Object.values(r.traits)]) for (const b of x.basis) {
      assert.ok(did.has(at(b))); assert.ok(x.text.includes(b.moment));
    }
    for (const x of r.evidence) assert.ok(did.has(at(x)), at(x));
  }
});

test('모두 한 번쯤은 나오는 장면이고, 앞 선택이 뒤에서 돌아온다', () => {
  const count = {}; const items = {}; let echoes = 0; const runs = BIG ? 400 : 60; const least = BIG ? runs * 0.05 : 2; let noEcho = 0;
  for (let seed = 0; seed < runs; seed++) {
    const { seen, asked } = walk({ seed }, randomly(seed + 77));
    for (const q of asked) { const k = `${q.region}/${q.id}`; items[k] = (items[k] ?? 0) + 1; }
    const n = seen.filter((c) => c.echo).length; echoes += n; if (!n) noEcho++;
    for (const c of seen) count[c.id] = (count[c.id] ?? 0) + 1;
  }
  const missing = SCENES.filter((s) => s.kind === 'choice' && (count[s.id] ?? 0) < least).map((s) => `${s.id}:${count[s.id] ?? 0}`);
  assert.deepEqual(missing, [], '거의 안 나오는 장면');
  const rare = Object.entries(RECALLS).flatMap(([r, { items: list }]) => list.map((it) => `${r}/${it.id}`)).filter((k) => (items[k] ?? 0) < least).map((k) => `${k}:${items[k] ?? 0}`);
  assert.deepEqual(rare, [], '거의 안 나오는 회상 질문');
  assert.ok(echoes / runs >= 3, `한 판 평균 ${echoes / runs}번`);
  assert.ok(noEcho / runs < 0.02, `되돌아옴이 없는 판 ${noEcho}`);
});

test('축과 갈래의 이름이 겹치지 않고, 갈래에서 글자를 만들지 않는다', () => {
  assert.ok(!Object.keys(TRAITS).some((t) => t in AXES));
  // 갈래만 건드리는 선택은 네 글자의 근거로 세지 않는다
  const { r } = walk({ seed: 12 }, randomly(12));
  for (const e of r.evidence) assert.equal(e.kind, e.dim in AXES ? 'axis' : 'trait');
});

// 한 축을 한쪽으로만 답하는 사람
const leaning = (dim, sign, weightOf) => (shown, list) => [...list].sort((x, y) => sign * ((weightOf(shown, y)[dim] ?? 0) - (weightOf(shown, x)[dim] ?? 0)))[0];
const { WEIGHTS } = await import('../engine/scenes.js');
const itemWeights = new Map(Object.values(RECALLS).flatMap((r) => r.items.map((it) => [it.id + it.text, it])));
const weightOf = (shown, x) => (shown.choices ? WEIGHTS[shown.id][x.id].axes : itemWeights.get(shown.id + shown.text).answers.find((y) => y.id === x.id).weights);

test('회상: 앞 답이 다음 질문을 바꾸고, 이야기의 차례는 거꾸로 가지 않는다', () => {
  let linked = 0;
  for (let seed = 0; seed < (BIG ? 80 : 20); seed++) {
    const { asked } = walk({ seed, untilAge: 90 }, randomly(seed + 5));
    for (const r of REGIONS) {
      const own = asked.filter((q) => q.region === r.id).map((q) => RECALLS[r.id].items.find((it) => it.id === q.id));
      assert.equal(new Set(own.map((it) => it?.id)).size, own.length);
      const turns = own.filter(Boolean).map((it) => it.at);
      assert.deepEqual(turns, [...turns].sort((x, y) => x - y));
      linked += own.filter((it) => it?.follow).length;
    }
  }
  assert.ok(linked > (BIG ? 40 : 10), `이어진 질문 ${linked}`);
});

test('회상: 기억 안 남과 넘어가기는 판정에 넣지 않는다', () => {
  for (const how of ['unknown', 'skip']) {
    const { s, r } = walk({ seed: 21, untilAge: 90 }, randomly(21), () => how, () => how);
    assert.equal(r.sources.recall.count, 0); assert.deepEqual(r.recallArc, []); assert.equal(r.sources.action.count, 21);
    assert.ok(r.evidence.every((e) => e.source === 'action'));
    const only = walk({ seed: 21, untilAge: 90, plan: PLANS.full.map((p) => ({ ...p, recall: 0 })) }, randomly(21));
    assert.deepEqual(r.axes, only.r.axes);
    assert.equal(s.state.step, s.state.total);
  }
});

test('회상과 행동의 근거를 따로 쌓고, 서로 반대면 정하지 않고 그대로 보여 준다', () => {
  let shown = 0;
  for (let seed = 0; seed < 12; seed++) {
    const talk = leaning('EI', 1, weightOf); const act = leaning('EI', -1, weightOf);
    const { r } = walk({ seed, untilAge: 90 }, act, () => 'skip', (q) => talk(q, q.answers).id);
    assert.deepEqual(Object.keys(r.sources), ['recall', 'action']);
    assert.ok(r.sources.recall.axes.EI.lean > 0 && r.sources.action.axes.EI.lean < 0);
    const gap = r.gaps.find((g) => g.dim === 'EI');
    if (!gap) continue;
    shown++; assert.equal(r.axes.EI.letter, '?'); assert.match(gap.text, /떠올린 나는 .*길 위의 나는/); assert.match(r.axes.EI.text, /떠올린 나와 길 위의 나/);
  }
  assert.ok(shown >= 10, `어긋남을 보여 준 판 ${shown}/12`);
});

test('어린 시절과 지금이 다르면 그 변화를 말하고, 살지 않은 시기는 넣지 않는다', () => {
  let shown = 0;
  for (let seed = 0; seed < 12; seed++) {
    let region = 'market';
    const pick = (dir) => (c, list) => { if (c.region) region = c.region; return leaning('JP', REGIONS.findIndex((r) => r.id === region) < 2 ? dir : -dir, weightOf)(c, list); };
    const { r } = walk({ seed, untilAge: 50 }, pick(1));
    const c = r.changes.find((x) => x.dim === 'JP');
    if (c) { shown++; assert.ok(!['later', 'last'].includes(c.to.stage)); }
    assert.ok(r.changes.length <= 2);
  }
  assert.ok(shown >= 9, `변화를 보여 준 판 ${shown}/12`);
  assert.deepEqual(walk({ seed: 1 }, randomly(1)).r.changes, [], '나이를 모르면 시기를 견주지 않는다');
});

test('늘 첫 답만 고르는 버릇이 한쪽 성격으로 이어지지 않는다', () => {
  const sums = Object.fromEntries([...Object.keys(AXES), ...Object.keys(TRAITS)].map((d) => [d, 0])); const n = BIG ? 80 : 40;
  for (let seed = 0; seed < n; seed++) {
    const { r } = walk({ seed }, randomly(seed), () => 'skip', (q) => q.answers[0].id);
    for (const d of Object.keys(sums)) sums[d] += (r.sources.recall.axes[d] ?? r.sources.recall.traits[d]).lean / n;
  }
  for (const [d, v] of Object.entries(sums)) assert.ok(Math.abs(v) < 0.12, `${d} 평균 ${v.toFixed(2)}`);
});

const allRead = (r) => [...Object.values(r.axes), ...Object.values(r.traits)];
test('단계: 뚜렷함·기움·모름의 말투가 다르고, 표시용 글자와 이어진다', () => {
  const met = { clear: 0, leaning: 0, open: 0 };
  for (let seed = 0; seed < 40; seed++) {
    const { r } = seed % 2 ? walk({ seed }, randomly(seed)) : walk({ seed }, leaning(Object.keys(AXES)[seed / 2 % 4], seed % 4 ? 1 : -1, weightOf));
    for (const x of allRead(r)) {
      met[x.tier]++;
      assert.equal(x.decided, x.tier === 'clear');
      assert.equal(/쪽으로 조금 기웁니다/.test(x.text), x.tier === 'leaning', x.text);
      if (x.tier !== 'open') assert.ok(x.basis.length && x.lean !== 0);
    }
    r.letters.forEach(({ dim, letter, tier }, i) => {
      assert.equal(tier, r.axes[dim].tier);
      assert.equal(r.type[i], tier === 'clear' ? letter : '?');
      assert.equal(letter, tier === 'open' ? '?' : r.axes[dim].lean > 0 ? AXES[dim].plus : AXES[dim].minus);
    });
  }
  for (const n of Object.values(met)) assert.ok(n > 20, JSON.stringify(met));
});

test('한쪽으로만 끝까지 고른 판은 그 축이 비지 않고, 두드러진 갈래가 앞에 선다', () => {
  for (const dim of ['EI', 'SN', 'TF', 'JP']) for (const sign of [1, -1]) {
    const { r } = walk({ seed: `${dim}${sign}`, untilAge: 40 }, leaning(dim, sign, weightOf));
    assert.equal(r.axes[dim].tier, 'clear', dim); assert.equal(Math.sign(r.axes[dim].lean), sign);
    assert.ok(r.highlights.length >= 2 && r.highlights.length <= 3, `${dim} ${r.highlights.length}`);
  }
  for (let seed = 0; seed < 30; seed++) {
    const { r } = walk({ seed }, randomly(seed + 3));
    assert.ok(r.highlights.length <= 3); assert.equal(new Set(r.highlights.map((h) => h.dim)).size, r.highlights.length);
    for (const h of r.highlights) {
      assert.equal(h.tier, r.traits[h.dim].tier); assert.ok(h.basis.length);
      if (h.tier === 'open') { const [, all, most] = h.text.match(/(\d+)번 가운데 (\d+)번/).map(Number); assert.equal(all, r.traits[h.dim].seen); assert.ok(most * 2 > all); }
    }
  }
  assert.deepEqual(walk({ seed: 1, plan: PLANS.first }, randomly(1)).r.highlights, []);
});

test('조금 더 걷기: 안 물은 질문만, 모르는 쪽을 겨냥해, 되돌리기와 저장이 된다', () => {
  for (const plan of [PLANS.short, PLANS.full, PLANS.first]) for (const age of [6, 45, null]) {
    const { s, r, asked } = walk({ seed: 11, plan, untilAge: age }, randomly(4));
    assert.equal(r.more.count, 8); assert.ok(r.more.focus.length >= 1);
    let t = P.extendSession(s); const start = t;
    assert.deepEqual(P.undo(t), s); assert.deepEqual(P.restoreSession(JSON.stringify(t)), t);
    assert.equal(P.result(t).complete, false); assert.equal(P.result(t).more, null);
    const c = P.nextScene(t); assert.equal(c.id, 'more_recall'); assert.equal(c.recall.more, true); assert.equal(c.recall.count, 8);
    const old = new Set(asked.map((q) => `${q.sceneId}/${q.id}`)); const pick = randomly(9); const order = [];
    for (let q; (q = P.nextItem(t, c.id));) {
      assert.ok(!old.has(`${q.home}/${q.id}`)); old.add(`${q.home}/${q.id}`); order.push(REGIONS.findIndex((x) => x.id === q.region));
      const next = P.answerItem(t, c.id, q.id, order.length === 3 ? 'skip' : pick(q, q.answers).id);
      assert.deepEqual(P.undo(next), t); assert.deepEqual(P.restoreSession(JSON.stringify(next)), next); t = next;
    }
    assert.equal(order.length, 8); assert.deepEqual(order, [...order].sort((a, b) => a - b));
    const after = P.result(t);
    assert.equal(after.complete, true); assert.equal(after.recallArc.filter((x) => x.more).length, 7);
    assert.equal(after.sources.recall.count, r.sources.recall.count + 7);
    assert.deepEqual(P.memories(t), P.memories(s)); assert.ok(start.state.total === s.state.total + 1);
    const twice = P.extendSession(t, { focus: 'JP' }); assert.deepEqual(twice.extra.at(-1).focus, ['JP']); assert.deepEqual(P.restoreSession(JSON.stringify(twice)), twice);
  }
  const fresh = P.createSession(); assert.throws(() => P.extendSession(fresh), /다 걸은 뒤/);
  const { s } = walk({ seed: 1, plan: PLANS.short }, randomly(1));
  assert.throws(() => P.extendSession(s, { focus: 'XX' }), /focus/); assert.throws(() => P.extendSession(s, { count: 50 }), /1~8/);
  let t = s; let rounds = 0;
  for (; P.result(t).more; rounds++) { t = P.extendSession(t); for (let q; (q = P.nextItem(t, 'more_recall'));) t = P.answerItem(t, 'more_recall', q.id, 'skip'); }
  assert.ok(rounds >= 6); assert.throws(() => P.extendSession(t), /남아 있지 않습니다/);
});

test('나이: 여섯 살·열두 살·일흔여섯 살에게 겪은 일과 아직인 일을 맞게 나눈다', () => {
  const ageOf = (region, id) => RECALLS[region].items.find((it) => it.id === id).age ?? REGIONS.find((r) => r.id === region).ages[0];
  for (const age of [6, 12, 34, 76]) for (let seed = 0; seed < (BIG ? 25 : 6); seed++) {
    const { asked, r } = walk({ seed, untilAge: age }, randomly(seed));
    for (const q of asked.filter((x) => x.kind === 'question')) assert.equal(q.imagined, age < ageOf(q.region, q.id), `${age}살 ${q.region}/${q.id}`);
    const market = asked.filter((q) => q.region === 'market' && q.kind === 'question');
    assert.ok(market.every((q) => !q.imagined), `${age}살: 어린 시절에 안 겪은 일을 물었다`);
    if (age === 6) assert.ok(market.every((q) => !['rain_break', 'new_seat', 'last_day', 'way_home', 'alley'].includes(q.id)), '학교 이야기를 물었다');
    if (age === 12) assert.ok(asked.filter((q) => q.region === 'bridge').every((q) => q.imagined));
    if (age === 76) assert.ok(asked.every((q) => !q.imagined));
    if (age <= 12) assert.deepEqual(r.changes, []);
    const memory = asked.filter((q) => q.kind === 'memory');
    assert.equal(memory.length, { 6: 1, 12: 1, 34: 4, 76: 7 }[age]);
    assert.ok(memory.every((q) => q.memory.ages[1] <= age));
    assert.match(memory.at(-1).text, age === 34 || age <= 12 || age === 76 ? /요즈음까지/ : /./);
  }
  const intro = (age) => { let s = P.createSession({ seed: 1, untilAge: age, plan: [{ region: 'market', count: 0, recall: 6 }] }); return P.nextScene(s).recall.intro; };
  assert.match(intro(6), /신발/); assert.match(intro(12), /책가방/); assert.match(intro(76), /책가방/);
});
