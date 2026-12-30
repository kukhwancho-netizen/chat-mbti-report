// 깊은 우물. 실행: node --test v4/tests/persona.wells.test.mjs
// 가상 사용자는 평소 주제마다 열 명, PERSONA_BIG=1을 붙이면 예순 명으로 주제마다 따로 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../engine/persona.js';
import { PLANS } from '../engine/scenes.js';
import { RECALLS, WELLS } from '../engine/scenes-recall.js';
import { play, playWell, rng, simulateWell } from './persona.sim.mjs';

const BIG = process.env.PERSONA_BIG === '1';
const engine = P.createEngine();
const done = (i = 1, plan = PLANS.short) => play(engine, { plan, who: 'mixed', how: 'near', i, salt: 77 }).s;
const fill = (s, pick = () => 0) => { for (let q; (q = P.nextItem(s, 'well'));) { const i = pick(q); s = P.answerItem(s, 'well', q.id, typeof i === 'string' ? i : q.answers[i].id); } return s; };
const road = ({ wells, notes, more, complete, grains, ...rest }) => rest;

// 세 갈래를 재는 우물 여섯과, 결만 적는 우물 둘(kind: moments)
const READ = WELLS.filter((w) => w.kind !== 'moments');
const MOMENTS = WELLS.filter((w) => w.kind === 'moments');

test('자료: 주제 여섯, 주제마다 새 질문 10~14개, 세 갈래를 양쪽으로 똑같이 묻는다', () => {
  assert.deepEqual(P.WELLS.map((w) => w.title), ['관계', '다툼', '지칠 때', '일과 공부', '바라는 것과 두려운 것', '마음의 출렁임', '타고난 것', '기른 것']);
  const old = new Set(Object.values(RECALLS).flatMap((r) => r.items.flatMap((it) => [it.text, ...(it.answers ?? []).map((x) => x.text)])));
  const seen = new Set();
  for (const w of READ) {
    const keys = Object.keys(w.sides);
    assert.equal(keys.length, 3);
    assert.ok(w.items.length >= 10 && w.items.length <= 14 && P.CONFIG.well.count >= 8 && P.CONFIG.well.count <= 12);
    assert.deepEqual(Object.keys(w.pairs).sort(), ['++', '+-', '-+', '--'].sort());
    const main = Object.fromEntries(keys.map((k) => [k, [0, 0]]));
    for (const it of w.items) {
      assert.match(it.text, /나는 —$/);
      assert.equal(it.answers.length, 4);
      for (const t of [it.text, ...it.answers.map((x) => x.text)]) { assert.ok(!old.has(t) && !seen.has(t), t); seen.add(t); }
      for (const x of it.answers) {
        assert.ok(x.text.length <= 34 && x.text.endsWith('다.'), x.text);
        const [k, v] = Object.entries(x.weights).sort((m, n) => Math.abs(n[1]) - Math.abs(m[1]))[0];
        main[k][v > 0 ? 0 : 1]++;
      }
    }
    for (const k of keys) assert.deepEqual(main[k], [8, 8], `${w.id}/${k}`);
  }
});

test('자료: 결만 적는 우물 둘은 결 여섯을 두 번씩, 양쪽 답을 둘씩 묻는다', () => {
  assert.equal(MOMENTS.length, 2);
  const seen = new Set(READ.flatMap((w) => w.items.flatMap((it) => [it.text, ...it.answers.map((x) => x.text)])));
  for (const w of MOMENTS) {
    assert.equal(Object.keys(w.sides).length, 6);
    assert.equal(w.items.length, P.CONFIG.well.count);
    for (const { of } of Object.values(w.sides)) assert.ok(P.TRAIT_KEYS.includes(of));
    const asked = Object.fromEntries(Object.keys(w.sides).map((k) => [k, 0]));
    for (const it of w.items) {
      assert.match(it.text, /나는 —$/);
      const keys = new Set(it.answers.flatMap((x) => Object.keys(x.weights)));
      assert.equal(keys.size, 1); asked[[...keys][0]]++;
      assert.equal(it.answers.filter((x) => Object.values(x.weights)[0] > 0).length, 2);
      assert.equal(it.answers.length, 4);
      const long = it.answers.map((x) => x.text.length);
      assert.ok(Math.max(...long) - Math.min(...long) <= 10, `${it.id}: 답의 길이가 고르지 않다`);
      for (const t of [it.text, ...it.answers.map((x) => x.text)]) { assert.ok(!seen.has(t), t); seen.add(t); }
      for (const x of it.answers) assert.ok(x.text.length <= 34 && x.text.endsWith('다.'), x.text);
    }
    assert.ok(Object.values(asked).every((n) => n === 2));
  }
});

test('결만 적는 우물은 어느 쪽이라 정하지 않고, 답한 그대로만 적는다', () => {
  const s = done();
  for (const w of MOMENTS) {
    const card = P.result(fill(P.openWell(s, w.id), () => 'skip')).wells[0];
    assert.ok(card.sides.every((x) => x.tier === 'open' && x.value === '' && !x.basis.length));
    const wanted = Object.keys(w.sides)[0];
    const mix = P.result(fill(P.openWell(s, w.id), (q) => (Object.keys(q.answers[0].weights)[0] === wanted ? q.answers.find((x) => x.weights[wanted] > 0 === q.index <= 6).id : q.answers.find((x) => Object.values(x.weights)[0] > 0).id))).wells[0];
    assert.ok(mix.complete && mix.sides.every((x) => x.tier === 'seen' && x.lean === 0));
    for (const x of mix.sides) {
      const { plus, minus } = w.sides[x.key];
      assert.equal(x.value, x.key === wanted ? `${plus.name} / ${minus.name}` : plus.name);
      assert.equal(x.basis.length, 2);
    }
  }
});

test('글: 병을 가리거나 상처를 캐묻는 말, 못 박는 말, 검사 이름이 없다', () => {
  const bad = /그녀|(^|\s)그(는|가|의|에게)\s|성격|성향|운명|반드시|틀림없|진단|우울|불안|장애|증상|공황|자해|학대|폭력|사고|장례|죽음|때리|애착|회피형|MBTI|아버지|어머니|엄마|아빠|남편|아내/;
  for (const w of WELLS) {
    for (const it of w.items) for (const t of [it.when, it.text, ...it.answers.map((x) => x.text)]) assert.doesNotMatch(t, bad, t);
    for (const t of [w.title, w.about, w.intro, ...Object.values(w.pairs ?? {}), ...Object.values(w.sides).flatMap((s) => [s.name, ...Object.values(s.plus), ...Object.values(s.minus)].filter((x) => typeof x === 'string'))]) assert.doesNotMatch(t, bad, t);
  }
});

test('길을 다 걸은 뒤에만 열고, 모르는 주제와 이미 연 주제는 거절한다', () => {
  assert.throws(() => P.openWell(P.createSession(), 'bond'), RangeError);
  const s = done();
  assert.throws(() => P.openWell(s, 'none'), RangeError);
  const open = P.openWell(s, 'bond');
  assert.throws(() => P.openWell(open, 'rift'), RangeError);
  assert.throws(() => P.openWell(fill(open), 'bond'), RangeError);
  const scene = P.nextScene(open);
  assert.equal(scene.id, 'well');
  assert.equal(scene.recall.title, '관계');
  assert.equal(scene.recall.well, 'bond');
  assert.equal(scene.recall.count, P.CONFIG.well.count);
});

test('우물에서 무엇을 답해도 네 글자, 갈래, 근거, 견주기는 한 글자도 달라지지 않는다', () => {
  for (let i = 0; i < 4; i++) {
    let s = done(i);
    const before = JSON.stringify(road(P.result(s)));
    const more = P.result(s).more;
    const seen = P.memories(s);
    for (const { id } of P.WELLS) s = fill(P.openWell(s, id), (q) => (q.index + i) % q.answers.length);
    const after = P.result(s);
    assert.equal(JSON.stringify(road(after)), before);
    assert.deepEqual(after.more, more);
    assert.deepEqual(P.memories(s), seen);
    assert.equal(after.wells.length, 8);
    assert.ok(after.complete);
    // 우물을 연 뒤에 더 걸어도 우물을 안 연 사람과 같은 질문을 받는다
    const a = P.extendSession(s); const b = P.extendSession(done(i));
    assert.deepEqual(P.nextItem(a, 'more_recall'), P.nextItem(b, 'more_recall'));
  }
});

test('되돌리기와 저장: 한 문항씩 돌아가고, 열기만 했으면 열기 전으로 간다. 도중에 저장해도 이어진다', () => {
  const s = done();
  const open = P.openWell(s, 'wave');
  assert.deepEqual(P.undo(open), s);
  const q = P.nextItem(open, 'well');
  assert.ok(q.escapes.length === 2 && q.well === 'wave' && q.imagined === false);
  const one = P.answerItem(open, 'well', q.id, q.answers[1].id);
  assert.deepEqual(P.undo(one), open);
  assert.deepEqual(P.restoreSession(JSON.stringify(one)), one);
  const mixed = fill(P.openWell(fill(one), 'craft'));
  let more = P.extendSession(mixed);
  for (let x; (x = P.nextItem(more, 'more_recall'));) more = P.answerItem(more, 'more_recall', x.id, x.answers[0].id);
  const last = P.openWell(more, 'bond');
  assert.deepEqual(P.restoreSession(JSON.parse(JSON.stringify(last))), last);
  assert.deepEqual(P.undo(last), more);
});

test('저장: 우물과 더 걷기를 어떤 차례로 섞고 어디서 멈춰도 그대로 되살아난다', () => {
  for (let i = 0; i < (BIG ? 12 : 3); i++) {
    const r = rng(500 + i);
    let s = done(i % 3);
    for (let step = 0; step < 6; step++) {
      const left = P.WELLS.filter((w) => !(s.extra ?? []).some((x) => x.well === w.id));
      const well = r() < 0.6 && left.length;
      s = well ? P.openWell(s, left[Math.floor(r() * left.length)].id) : P.extendSession(s, { count: 1 + Math.floor(r() * 4) });
      const id = well ? 'well' : 'more_recall';
      for (let q; (q = P.nextItem(s, id));) {
        const pick = Math.floor(r() * (q.answers.length + 1));
        s = P.answerItem(s, id, q.id, q.answers[pick]?.id ?? 'skip');
        if (P.nextItem(s, id)) assert.throws(() => P.openWell(s, 'rift'), RangeError); // 하던 것을 마치기 전에는 다른 우물을 열 수 없다
        if (r() < 0.3) assert.deepEqual(P.restoreSession(JSON.stringify(s)), s);
      }
      assert.deepEqual(P.restoreSession(JSON.stringify(s)), s);
    }
  }
});

test('카드: 근거가 적으면 비우고, 정한 쪽에는 그 쪽 답이 근거로 붙는다', () => {
  const s = done();
  const quiet = P.result(fill(P.openWell(s, 'tired'), () => 'unknown')).wells[0];
  assert.equal(quiet.count, 0);
  assert.ok(quiet.complete && quiet.pair === '' && quiet.sides.every((x) => x.tier === 'open' && x.value === '' && !x.basis.length));
  let told = 0;
  for (let i = 0; i < 24; i++) for (const { id } of READ) {
    const { card } = playWell(engine, { well: id, who: 'clear', how: 'near', i, salt: 50 });
    const { sides } = WELLS.find((w) => w.id === id);
    for (const x of card.sides) {
      assert.ok(x.low <= x.lean && x.lean <= x.high);
      if (x.tier === 'open') { assert.equal(x.value, ''); continue; }
      told++;
      assert.equal(x.value, sides[x.key][x.lean > 0 ? 'plus' : 'minus'].name);
      assert.equal(x.basis[0].toward, x.value);
      for (const b of x.basis) { assert.equal(b.other, b.toward !== x.value); assert.equal(b.text.startsWith('다만 '), b.other); }
    }
    assert.equal(Boolean(card.pair), card.sides[0].tier !== 'open' && card.sides[1].tier !== 'open');
  }
  assert.ok(told > 200, String(told));
});

test('가상 사용자: 뚜렷한 사람은 되찾고, 아무렇게나 고르거나 늘 첫 답만 고르면 거의 정하지 않는다', () => {
  const rate = (r) => ({ right: (r.clear.right + r.leaning.right) / r.strong, wrong: (r.clear.wrong + r.leaning.wrong) / r.strong, sure: r.clear.n / r.all });
  const check = (id, clear, nones) => {
    assert.ok(clear.right > 0.55, `${id} 되찾음 ${clear.right}`);
    assert.ok(clear.wrong < 0.05, `${id} 반대로 ${clear.wrong}`);
    for (const [how, none] of Object.entries(nones)) assert.ok(none.sure < 0.13, `${id} ${how} ${none.sure}`);
  };
  const count = BIG ? 60 : 10;
  const all = READ.map(({ id }) => ({
    id, clear: rate(simulateWell(engine, { well: id, who: 'clear', how: 'near', count, salt: 61 })),
    nones: Object.fromEntries(['random', 'first'].map((how) => [how, rate(simulateWell(engine, { well: id, who: 'none', how, count, salt: 62 }))])),
  }));
  if (BIG) return all.forEach((x) => check(x.id, x.clear, x.nones));
  // 평소에는 주제마다 열 명뿐이라 여섯 주제를 합쳐서 본다
  const mean = (f) => all.reduce((sum, x) => sum + f(x), 0) / all.length;
  check('여섯 주제', { right: mean((x) => x.clear.right), wrong: mean((x) => x.clear.wrong) }, Object.fromEntries(['random', 'first'].map((how) => [how, { sure: mean((x) => x.nones[how].sure) }])));
});
