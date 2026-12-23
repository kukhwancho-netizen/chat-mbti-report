// 자세히 보기와 세부 결. 실행: node --test v4/tests/persona.details.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../engine/persona.js';
import { SCENES, WEIGHTS, PLANS, AXES, TRAITS } from '../engine/scenes.js';
import { RECALLS } from '../engine/scenes-recall.js';
import { FACETS, facetOf } from '../engine/persona-facets.js';
import { MEETS, AREAS, SIDES, WIDE, ASKS, LETTERS, POWERS } from '../engine/persona-detail-text.js';
import { personaDetails, powersOf } from '../engine/persona-details.js';
import { play } from './persona.sim.mjs';

const DIMS = [...P.AXIS_KEYS, ...P.TRAIT_KEYS];
const engine = P.createEngine();
const walk = (who, i, plan = PLANS.full, how = 'near') => engine.result(play(engine, { plan, who, how, i, salt: 77 }).s);
const weights = new Map([
  ...SCENES.filter((s) => s.kind === 'choice').flatMap((s) => s.choices.map((c) => [`${s.id}/${c.id}`, { ...WEIGHTS[s.id][c.id].axes, ...WEIGHTS[s.id][c.id].traits }])),
  ...Object.entries(RECALLS).flatMap(([region, { items }]) => items.flatMap((it) => (it.answers ?? []).map((a) => [`${region}:${it.id}/${a.id}`, a.weights]))),
]);

test('결: 축과 갈래마다 셋에서 다섯, 표시는 모두 실제 선택이고 한 선택은 한 결에만 든다', () => {
  assert.deepEqual(Object.keys(FACETS), DIMS);
  for (const d of DIMS) {
    assert.ok(FACETS[d].length >= 3 && FACETS[d].length <= 5, d);
    const seen = new Set();
    for (const { id, plus, minus, picks } of FACETS[d]) {
      const signs = picks.map((k) => {
        assert.ok(weights.has(k), `없는 선택 ${k}`);
        assert.ok(weights.get(k)[d], `${k}에는 ${d} 가중치가 없다`);
        assert.ok(!seen.has(k), `${d}에서 ${k}가 두 결에 들었다`); seen.add(k);
        return Math.sign(weights.get(k)[d]);
      });
      assert.ok(signs.filter((x) => x > 0).length >= 3, `${d}/${id} plus`);
      if (minus) assert.ok(signs.filter((x) => x < 0).length >= 2, `${d}/${id} minus`);
      else assert.ok(!signs.includes(-1), `${d}/${id}에 이름 없는 쪽의 선택이 있다`);
      assert.ok(plus.name && plus.meaning.endsWith('다.'));
    }
  }
});

test('결: 뚜렷이 한쪽인 선택은 열에 아홉 넘게 결이 표시되어 있다', () => {
  let all = 0; let told = 0;
  for (const [key, w] of weights) for (const [d, v] of Object.entries(w)) if (Math.abs(v) >= 0.5) { all++; told += FACETS[d].some((x) => x.picks.includes(key)); }
  assert.ok(told / all > 0.9, `${told}/${all}`);
});

test('결은 가중치와 같은 쪽을 가리킨다', () => {
  for (let i = 0; i < 12; i++) for (const e of walk('mixed', i).evidence) {
    if (!facetOf(e)) continue;
    const key = e.itemId ? `${e.region}:${e.itemId}/${e.answerId}` : `${e.sceneId}/${e.choiceId}`;
    assert.equal(Math.sign(e.pull), Math.sign(weights.get(key)[e.dim]), `${e.dim} ${key}`);
  }
});

test('자세히 보기: 모양이 같고, 비운 자리는 값도 근거 단정도 없이 무엇을 물을지만 말한다', () => {
  for (const [who, i, plan] of [['clear', 1], ['clear', 3], ['none', 4], ['mixed', 5, PLANS.short], ['mixed', 6]]) {
    const r = walk(who, i, plan);
    const before = JSON.stringify(r);
    const groups = personaDetails(r);
    assert.equal(JSON.stringify(r), before, '결과를 바꾸지 않는다');
    assert.deepEqual(personaDetails(r), groups);
    assert.equal(new Set(groups.map((g) => g.id)).size, groups.length);
    for (const g of groups) {
      assert.ok(g.group && g.summary && g.items.length, g.id);
      for (const it of g.items) {
        assert.ok(['clear', 'leaning', 'open', 'seen'].includes(it.tier));
        assert.ok(it.name && it.meaning.endsWith('다.') || /요\.$|\?$/.test(it.meaning), `${g.id} ${it.name}: ${it.meaning}`);
        assert.ok(Array.isArray(it.basis) && it.basis.every((b) => b.text && b.sceneId && b.source));
        assert.equal(it.tier === 'open', it.value === '');
        assert.doesNotMatch(`${it.name} ${it.value} ${it.meaning}`, /undefined|null|\[object|쪽으로에/);
        if (it.tier === 'open' && !it.ask) assert.match(it.meaning, /묶지 않았습니다/);
        if (it.ask) assert.ok(it.tier === 'open' && (it.ask.well ? P.WELLS.some((w) => w.id === it.ask.well) : it.ask.focus.every((d) => DIMS.includes(d))));
      }
    }
  }
});

test('자세히 보기: 정하지 않은 축은 어느 갈래에서도 어느 쪽인지 말하지 않는다', () => {
  let checked = 0;
  for (let i = 0; i < 20; i++) {
    const r = walk('mixed', i, PLANS.short);
    for (const d of DIMS) {
      const v = (r.axes[d] ?? r.traits[d]);
      if (v.tier !== 'open') continue;
      const both = AXES[d] ? [AXES[d].plusSide, AXES[d].minusSide] : [TRAITS[d].plus, TRAITS[d].minus];
      for (const g of personaDetails(r)) for (const it of g.items) for (const side of both) assert.ok(!it.value.includes(side), `${d} ${g.id} ${it.value}`);
      const names = FACETS[d].filter((x) => x.minus).map((x) => [x.plus.name, x.minus.name]);
      const facets = personaDetails(r).find((g) => g.id === 'facets').items;
      for (const it of facets.filter((x) => x.dim === d)) assert.match(it.meaning, /아직 정하지 않았/, `${d} ${it.value}`);
      for (const it of facets.filter((x) => x.tier === 'open')) for (const [a, b] of names) assert.equal(it.meaning.includes(a), it.meaning.includes(b), `한쪽 결만 말했다: ${a}`);
      checked++;
    }
  }
  assert.ok(checked > 40);
});

test('네 글자 글: 열여섯이 다 있고 서로 다르며, 실제로 고른 한 줄이 들어간다', () => {
  const all = ['E', 'I'].flatMap((a) => ['S', 'N'].flatMap((b) => ['T', 'F'].flatMap((c) => ['J', 'P'].map((d) => a + b + c + d))));
  assert.deepEqual(Object.keys(MEETS).sort(), [...all].sort());
  const lines = Object.values(MEETS).flatMap((m) => Object.values(m)).flatMap((t) => t.split(/(?<=\.)\s/));
  assert.equal(new Set(lines).size, lines.length, '되풀이된 문장이 있다');
  let met = 0;
  for (let i = 0; i < 40; i++) {
    const r = walk('clear', i);
    const item = personaDetails(r).find((g) => g.id === 'letters').items.find((x) => x.name === '네 글자가 만났을 때');
    if (r.letters.some((x) => x.tier === 'open')) { assert.equal(item.tier, 'open'); continue; }
    met++;
    assert.ok(all.includes(item.value));
    assert.ok(r.evidence.some((e) => item.meaning.includes(e.text)));
  }
  assert.ok(met >= 8, String(met));
});

test('힘의 차례: 열여섯 조합이 저마다 다르고, 첫째와 넷째가 짝을 이룬다', () => {
  const rows = Object.keys(MEETS).map((t) => powersOf(t));
  assert.equal(new Set(rows.map((r) => r.join())).size, 16);
  for (const r of rows) { assert.equal(new Set(r).size, 4); assert.ok(r.every((x) => POWERS[x])); assert.notEqual(r[0].slice(1), r[3].slice(1)); }
  assert.deepEqual(powersOf('INFP'), ['Fin', 'Nout', 'Sin', 'Tout']);
  assert.deepEqual(powersOf('ESTJ'), ['Tout', 'Sin', 'Nout', 'Fin']);
});

test('자세히 보기의 글: 못 박는 말, 병 이름, 검사 이름이 없다', () => {
  const bad = /반드시|틀림없|운명|진단|우울|불안장애|장애|MBTI|유형 검사|빅\s?파이브|에니어그램|애착|신경증|내향|외향|그녀/i;
  const words = JSON.stringify([MEETS, AREAS, SIDES, WIDE, ASKS, LETTERS, POWERS, FACETS]);
  assert.doesNotMatch(words, bad);
});

test('자세히 보기: 우물을 열지 않으면 권하는 빈자리가, 열면 그 카드가 제자리에 들어간다', () => {
  let { s } = play(engine, { plan: PLANS.short, who: 'clear', how: 'near', i: 2, salt: 77 });
  const before = personaDetails(engine.result(s));
  for (const id of ['bond', 'rift', 'work', 'rest', 'wish', 'wave']) assert.ok(before.find((g) => g.id === id).items.some((x) => x.ask?.well), id);
  assert.equal(before.find((g) => g.id === 'wide').items.length, 5);
  for (const well of ['wave', 'bond']) {
    s = engine.openWell(s, well);
    for (let q; (q = engine.nextItem(s, 'well'));) s = engine.answerItem(s, 'well', q.id, [...q.answers].sort((x, y) => (Object.values(y.weights)[0] - Object.values(x.weights)[0]))[0].id);
  }
  const groups = personaDetails(engine.result(s));
  const wave = groups.find((g) => g.id === 'wave');
  assert.ok(!wave.items.some((x) => x.ask) && wave.items.some((x) => x.tier !== 'open'));
  assert.ok(!groups.find((g) => g.id === 'bond').items.some((x) => x.ask?.well));
  const wide = groups.find((g) => g.id === 'wide').items.at(-1);
  assert.equal(wide.name, '마음의 출렁임');
  assert.equal(wide.value, wave.items.find((x) => x.name === '움직이는 크기').value);
});
