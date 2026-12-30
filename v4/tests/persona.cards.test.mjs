// 기질과 성품 묶음, 어린 때와 지금의 견줌, 결과 카드 시험
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine, result } from '../engine/persona.js';
import { SCENES, REGIONS, AXES, TRAITS, PLANS } from '../engine/scenes.js';
import { computeSaju } from '../engine/saju.js';
import { resultCards } from '../engine/persona-cards.js';
import * as T from '../engine/persona-cards-text.js';
import { WITNESSES } from '../engine/persona-cards-witness.js';
import { play } from './persona.sim.mjs';

const engine = createEngine();
const BIRTH = { year: 1987, month: 5, day: 9, hour: 7, minute: 10, gender: 'F', calendar: 'solar' };
const saju = computeSaju(BIRTH);
const choice = SCENES.filter((s) => s.kind === 'choice');
const people = Array.from({ length: 24 }, (_, i) => {
  const who = ['clear', 'clear', 'mixed', 'none'][i % 4];
  const age = [null, 12, 17, 34, 52, 70][i % 6];
  const { s } = play(engine, { who, how: who === 'none' ? 'random' : ['near', 'blind'][i % 2], i, salt: 91, plan: i % 5 === 4 ? PLANS.short : PLANS.full, untilAge: age, more: i % 3 === 0 ? 1 : 0 });
  const r = result(s);
  return { age, s, r, cards: resultCards(r, { animal: 'horse', color: 'white', saju, age }) };
});
const card = (p, id) => p.cards.find((c) => c.id === id);
const cellsOf = (c) => (c.items?.length ? c.items : [c]);

// 화면에 나올 수 있는 카드 글 전부
const strings = (x) => (typeof x === 'string' ? [x] : Array.isArray(x) ? x.flatMap(strings) : x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => (k === 'codes' ? [] : strings(v))) : []);
const ALL_TEXT = [...strings({ ...T }), ...Object.values(WITNESSES).flatMap((w) => [w.who, ...Object.values(w.lines)])];

test('카드 글의 양', () => {
  assert.ok(T.NICKNAMES.length >= 80);
  assert.equal(new Set(T.NICKNAMES.map((x) => x.text[0])).size, T.NICKNAMES.length);
  const daily = Object.values(T.DAILY).flatMap((d) => d.lines);
  assert.ok(daily.length >= 80);
  assert.equal(new Set(daily.map((x) => x.text[0])).size, daily.length);
  // 네 글자의 여덟 쪽과 기질·성품의 쪽마다 홀로 쓰는 글이 있어, 하나만 알아도 말할 것이 있다
  for (const [name, lines] of [['별호', T.NICKNAMES], ['길동무', T.MATES], ...Object.values(T.DAILY).map((d) => [d.title, d.lines])]) {
    for (const code of 'EISNTFJPAaRrWwDdHhGg') assert.ok(lines.some((x) => x.codes === code), `${name} ${code}`);
    for (const x of lines) assert.match(x.codes, /^[EISNTFJPAaRrWwDdHhGgBb]{1,2}$/);
  }
});

test('길에서 만난 이의 말은 고를 수 있는 행동마다 하나', () => {
  let n = 0;
  for (const s of choice) {
    assert.deepEqual(Object.keys(WITNESSES[s.id].lines).sort(), s.choices.map((c) => c.id).sort(), s.id);
    n += s.choices.length;
  }
  assert.equal(n, 154);
  assert.equal(Object.keys(WITNESSES).length, choice.length);
  assert.equal(new Set(Object.values(WITNESSES).flatMap((w) => Object.values(w.lines))).size, 154);
  for (const [id, w] of Object.entries(WITNESSES)) for (const c of w.front) assert.ok(w.lines[c], `${id} ${c}`);
});

test('카드 글의 금지어', () => {
  const bad = /그녀|(^|\s)그(는|가|의|에게)\s|MBTI|검사|유형|성격|운명|반드시|틀림없|진단|우울|불안|장애|증상|공황|자해|학대|폭력|장례|죽음|때리|뚱뚱|못생|가난|이혼|바보|멍청|한심|하옵|니다요|이로다|개꿀|꿀잼|킹받|찐이/;
  for (const t of ALL_TEXT) assert.doesNotMatch(t, bad, t);
  // 누구에게나 맞는 말투
  for (const t of ALL_TEXT) assert.doesNotMatch(t, /때로는|누구나 그렇|가끔은 외롭|사람에 따라/, t);
});

test('카드의 차례와 모양, 같은 결과면 같은 카드', () => {
  for (const p of people) {
    assert.deepEqual(p.cards.map((c) => c.id), ['nickname', 'gukbap', 'witness', 'daily', 'mates', ...(p.r.complete && card(p, 'grown') ? ['grown'] : []), 'saju', 'share']);
    assert.deepEqual(resultCards(result(p.s), { animal: 'horse', color: 'white', saju, age: p.age }), p.cards);
    assert.deepEqual(JSON.parse(JSON.stringify(p.cards)), p.cards);
    assert.doesNotMatch(JSON.stringify(p.cards), /undefined|NaN|\[object/);
    for (const c of p.cards) {
      assert.ok(['clear', 'leaning', 'open'].includes(c.tier));
      assert.equal(typeof c.title, 'string');
      // 먼저 보이는 글은 카드마다 하나, 「이럴 때 나는」만 많아야 둘. 큰 글 하나에 작은 글 하나
      assert.ok(c.front.length === 1 || (c.id === 'daily' && c.front.length === 2), c.id);
      for (const f of c.front) { assert.ok(f.big.length > 1); assert.equal(typeof f.small, 'string'); assert.ok(['clear', 'leaning', 'open'].includes(f.tier)); }
      if (c.items?.length && c.id !== 'gukbap') assert.equal(c.items.filter((x) => !x.folded).length, c.id === 'daily' ? 2 : 1, c.id);
      for (const x of cellsOf(c)) { assert.ok(['clear', 'leaning', 'open'].includes(x.tier)); assert.equal(typeof x.text, 'string'); assert.ok(Array.isArray(x.why)); }
    }
  }
});

test('「왜?」는 실제로 고른 장면과 글', () => {
  for (const { r, cards } of people) {
    const acts = new Map(r.arc.map((x) => [`${x.sceneId}/${x.choiceId}`, x]));
    const recalls = new Set(r.recallArc.map((x) => `${x.sceneId}/${x.itemId}/${x.answerId}`));
    const cells = cards.filter((c) => !['saju', 'share'].includes(c.id)).flatMap((c) => [...(c.items ?? []), ...(c.why?.length ? [c] : []), ...(c.then ? [c.then, c.now] : [])]);
    let seen = 0;
    for (const x of cells) for (const w of x.why) {
      seen++;
      if (w.source === 'action') assert.ok(acts.has(`${w.sceneId}/${w.choiceId}`));
      else assert.ok(recalls.has(`${w.sceneId}/${w.itemId}/${w.answerId}`), JSON.stringify(w));
      assert.ok(w.text.length > 5);
    }
    assert.ok(seen >= 3);
    // 「몇 번 골랐습니다」는 실제로 센 수
    for (const x of cards.flatMap((c) => [c, ...(c.items ?? [])]).filter((x) => x.because)) {
      const list = Array.isArray(x.value) ? x.value : [{ dim: x.dim, side: r.traits[x.dim].lean > 0 ? 'plus' : 'minus' }];
      list.forEach(({ dim, side }, i) => {
        const own = r.evidence.filter((e) => e.dim === dim);
        assert.deepEqual(x.counts[i], [own.filter((e) => (e.pull > 0) === (side === 'plus')).length, own.length]);
        assert.ok(x.because.includes(`${x.counts[i][0]}번`) && x.counts[i][0] > 0);
      });
    }
    for (const x of cards.find((c) => c.id === 'witness').items) assert.equal(x.text, WITNESSES[x.why[0].sceneId].lines[x.why[0].choiceId]);
  }
});

test('모르는 갈래로는 말하지 않고, 조금 기운 것은 세게 말하지 않는다', () => {
  for (const { r, cards } of people) {
    const read = { ...r.axes, ...r.traits };
    for (const id of ['nickname', 'daily', 'mates']) for (const x of cellsOf(cards.find((c) => c.id === id))) {
      if (x.tier === 'open') { assert.deepEqual(x.why, []); assert.ok(x.ask.focus.length); continue; }
      const now = x.value.map((v) => read[v.dim]);
      assert.ok(now.every((v) => v.tier !== 'open'));
      for (const v of x.value) assert.equal(Math.sign(read[v.dim].lean), v.side === 'plus' ? 1 : -1);
      // 받쳐 주는 갈래마다 실제로 고른 것이 하나는 있다
      assert.ok(x.why.length >= 1);
      assert.equal(x.tier, now.every((v) => v.tier === 'clear') ? 'clear' : 'leaning');
      // 토를 괄호로 달지 않는다. 별호만 농담 하나를 더한다
      if (id === 'nickname') assert.equal(T.SOMETIMES.some((h) => x.text.endsWith(h)), x.tier === 'leaning', x.text);
      if (id === 'daily') assert.equal(x.title.endsWith('어떤 날은'), x.tier === 'leaning');
    }
    const pot = cards.find((c) => c.id === 'gukbap').items;
    const shut = Object.keys(r.traits).filter((d) => ['newness', 'risk', 'warmth', 'endure'].includes(d) && read[d].tier === 'open');
    assert.equal(pot.length, shut.length < 2 ? 4 : 5 - shut.length);
    for (const x of pot) {
      if (x.dims) { assert.deepEqual([x.dims, x.ask.focus, x.name, x.text], [shut, shut, `아직 뚜껑 못 연 단지 ${shut.length}개`, '우물에서 열기']); continue; }
      assert.equal(x.tier, read[x.dim].tier);
      if (x.tier === 'open') assert.deepEqual([x.amount, x.value, x.ask.focus], ['?', null, [x.dim]]);
      else {
        // 분량은 실제 값. 소금만 거꾸로(가면서 알수록 적다)
        assert.ok(Math.abs(x.value - (read[x.dim].lean * (x.dim === 'risk' ? -1 : 1) + 1) / 2) < 0.011);
        assert.equal(x.level >= 3, x.value > 0.5);
        if (x.tier === 'leaning') assert.ok(x.level > 0 && x.level < 5);
      }
    }
  }
});

test('사주는 사주 카드에만 쓴다', () => {
  const other = computeSaju({ ...BIRTH, year: 1964, month: 11, day: 23 });
  for (const { r, age, cards } of people.slice(0, 8)) {
    const drop = (list) => list.filter((c) => c.id !== 'saju');
    const none = resultCards(r, { animal: 'horse', color: 'white', age });
    assert.deepEqual(drop(none), drop(cards));
    assert.deepEqual(drop(resultCards(r, { animal: 'horse', color: 'white', saju: other, age })), drop(cards));
    assert.equal(none.find((c) => c.id === 'saju').tier, 'open');
    const mine = cards.find((c) => c.id === 'saju');
    assert.equal(mine.items.length, 3);
    // 거꾸로 성향이 사주 글을 바꾸지도 않는다
    const sameAge = resultCards(people[0].r, { saju, age }).find((c) => c.id === 'saju');
    assert.deepEqual(mine.items.map((x) => x.text), sameAge.items.map((x) => x.text));
  }
});

test('사주 글은 어느 날에 태어나도 나온다', () => {
  for (let i = 0; i < 120; i++) {
    const c = resultCards(people[0].r, { saju: computeSaju({ ...BIRTH, year: 1950 + (i * 7) % 70, month: 1 + (i % 12), day: 1 + ((i * 5) % 27), hour: i % 3 ? i % 24 : null, minute: i % 3 ? 0 : null }) }).find((x) => x.id === 'saju');
    assert.equal(c.items.length, 3);
    for (const x of c.items) assert.ok(x.text.length > 8);
  }
  const away = resultCards(people[0].r, { saju: computeSaju({ ...BIRTH, year: 1930 }) }).find((x) => x.id === 'saju');
  assert.equal(away.tier, 'open');
  assert.ok(T.SAJU_LINES.away.includes(away.text));
});

test('어린 사람에게는 어른의 일을 말하지 않는다', () => {
  const adult = [T.NICKNAMES, ...Object.values(T.DAILY).map((d) => d.lines)].flat().filter((x) => x.adult);
  assert.ok(adult.length);
  for (const t of [T.NICKNAMES, ...Object.values(T.DAILY).map((d) => d.lines)].flat()) if (/회사|회식|퇴근|출근|월급|폐업/.test(t.text.join())) assert.ok(t.adult, t.text[0]);
  for (const t of T.BLANKS.daily) assert.doesNotMatch(t, /퇴근|출근|회사|회식|회의|동료/);
  for (const p of people.filter((x) => x.age !== null && x.age < 19)) {
    const dump = JSON.stringify(p.cards);
    assert.ok(!adult.some((x) => dump.includes(x.text[0])));
    assert.doesNotMatch(dump, /자네|일세|구먼|출근|퇴근|회사|회식|회의|동료|책력|병법|밑천|폐업/);
  }
  const youngDump = JSON.stringify(T.SAJU_LINES_YOUNG);
  assert.doesNotMatch(youngDump, /자네|일세|구먼|걸세|겠네|겠나|책력|병법|밑천|영수증/);
});

test('띠 동물과 색, 모를 때', () => {
  const { r } = people[0];
  const who = (o) => resultCards(r, o)[0].who;
  assert.equal(who({ animal: 'horse', color: 'white' }), '하얀 말');
  assert.equal(who({ animal: '토끼', color: '검은' }), '검은 토끼');
  assert.equal(who({ animal: 'human', color: 'white' }), '여행자');
  assert.equal(who({}), '여행자');
  assert.equal(who({ animal: 'dragon' }), '용');
});

test('아무것도 고르지 않아도 카드는 비어서 나온다', () => {
  const cards = resultCards(result(engine.createSession({ seed: 'blank' })), {});
  assert.deepEqual(cards.map((c) => c.id), ['nickname', 'gukbap', 'witness', 'daily', 'mates', 'saju', 'share']);
  for (const c of cards) assert.equal(c.tier, 'open', c.id);
});

test('되풀이가 적다', () => {
  const words = people.map((p) => card(p, 'nickname').word);
  assert.ok(new Set(words).size >= people.length * 0.75, `${new Set(words).size}`);
  for (const p of people) {
    const texts = [...card(p, 'daily').items, ...card(p, 'mates').items].map((x) => x.text);
    assert.equal(new Set(texts).size, texts.length);
  }
});

test('기질 넷과 성품 셋으로 묶기', () => {
  for (const { r } of people) {
    assert.deepEqual(r.temperament.items.map((x) => x.dim), ['newness', 'risk', 'warmth', 'endure']);
    assert.deepEqual(r.character.items.map((x) => x.dim), ['steer', 'together', 'beyond']);
    for (const pillar of [r.temperament, r.character]) {
      for (const x of pillar.items) { assert.equal(x.tier, r.traits[x.dim].tier); assert.equal(x.lean, r.traits[x.dim].lean); }
      const open = pillar.mix.missing;
      assert.equal(pillar.mix.id === null, open.length > 0);
      if (pillar.mix.id) assert.match(pillar.mix.id, /^[+-]{3}$/);
    }
  }
  const ids = new Set(Object.keys(T.BOWLS));
  assert.equal(ids.size, 8);
});

test('어린 때와 지금의 견줌', () => {
  for (const { r, age } of people) {
    assert.deepEqual(Object.keys(r.since), [...Object.keys(AXES), ...Object.keys(TRAITS)]);
    for (const x of [...r.temperament.items, ...r.character.items]) assert.deepEqual(x.since, r.since[x.dim]);
    for (const since of Object.values(r.since)) {
      assert.ok(['always', 'changed', 'mixed', 'unknown'].includes(since.kind));
      if (age === null || age < 20) assert.equal(since.kind, 'unknown');
      if (since.kind === 'always') assert.equal(since.from.side, since.to.side);
      if (since.kind === 'changed') assert.notEqual(since.from.side, since.to.side);
    }
  }
  let shown = 0;
  for (const p of people) {
    const c = card(p, 'grown');
    const told = Object.values(p.r.since).filter((x) => x.from);
    // 견줄 만한 것이 없으면 카드가 없다. 있으면 달라진 것이 먼저
    assert.equal(Boolean(c), told.length > 0);
    if (!c) continue;
    shown++;
    assert.equal(c.change, told.some((x) => x.kind === 'changed') ? 'changed' : 'always');
    assert.equal(c.why.length, 2); assert.ok(c.then.why.length && c.now.why.length);
  }
  assert.ok(shown >= 4, `${shown}`);
  for (const d of [...Object.keys(AXES), ...Object.keys(TRAITS)]) assert.deepEqual(Object.keys(T.GROWN[d]).sort(), ['++', '+-', '-+', '--']);
  assert.equal(REGIONS.length, 7);
  assert.equal(Object.keys(AXES).length, 4);
});

test('우물을 열지 않은 옛 저장본도 그대로 열리고 새 우물을 열 수 있다', () => {
  const { s } = play(engine, { who: 'clear', how: 'near', i: 3, salt: 17, plan: PLANS.short });
  const { extra, state, ...old } = JSON.parse(JSON.stringify(s));
  assert.deepEqual(extra ?? [], []);
  const back = engine.restoreSession(old);
  assert.deepEqual(result(back), result(s));
  assert.equal(resultCards(result(back)).at(-1).id, 'share');
  for (const id of ['born', 'raised']) {
    const open = engine.openWell(back, id);
    assert.equal(engine.nextItem(open, 'well').count, 12);
    assert.equal(result(open).wells[0].kind, 'moments');
  }
});
