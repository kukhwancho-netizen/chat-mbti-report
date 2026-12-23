// 세부 결과 깊은 길. 실행: node --test v4/tests/persona.grains.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../engine/persona.js';
import { GRAINS, SHARED, BUNDLES, membersOf } from '../engine/persona-grains.js';
import { SIDES, ALSO, PAIRS } from '../engine/persona-grains-text.js';
import { TEXT } from '../engine/quick-text.js';
import { QUICK, QUICK_READY, BANK, KINDS, BEATS, PARTS } from '../engine/scenes-quick.js';
import { PLANS } from '../engine/scenes.js';
import { walk } from './persona.grains.sim.mjs';

const { CONFIG } = P;
const deep = Array.from({ length: 4 }, (_, i) => walk(P, { plan: PLANS.deep, who: ['clear', 'apart', 'mixed', 'none'][i], how: i === 3 ? 'random' : 'near', i, salt: 5 }));
const numbers = (r) => Object.values(r.traits).map((x) => [x.tier, x.lean, x.low, x.high, x.seen]);
const total = (plan) => plan.reduce((n, x) => n + Object.values(x.quick).reduce((a, b) => a + b, 0), 0);
const isQuick = (h) => h.sceneId === 'quick';

test('결의 표: 네 글자마다 다섯, 묶음마다 둘 이상, 이름과 부호가 어긋나지 않는다', () => {
  const ids = GRAINS.map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const d of BUNDLES.axis) assert.equal(GRAINS.filter((x) => x.of === d).length, 5, d);
  for (const d of [...BUNDLES.temperament, ...BUNDLES.character]) assert.ok(membersOf(d).length >= 2, d);
  for (const x of SHARED) { assert.ok(ids.includes(x.grain)); assert.ok(!x.grain.startsWith(x.of)); }
  for (const x of GRAINS) assert.notEqual(x.plus.name, x.minus.name);
  assert.equal(new Set(GRAINS.flatMap((x) => [x.plus.name, x.minus.name])).size, ids.length * 2);
});

test('짧은 물음: 결마다 같은 수, 답은 양쪽이 같은 무게이고 id가 겹치지 않는다', () => {
  assert.equal(new Set(QUICK.map((x) => x.id)).size, QUICK.length);
  for (const g of GRAINS) {
    const own = QUICK.filter((x) => x.grain === g.id);
    assert.equal(own.length, BANK, g.id);
    assert.equal(new Set(own.map((x) => x.region)).size, BANK, `${g.id}: 한 이야기에 같은 결이 두 번`);
    for (const { id, answers, kind, well } of own) {
      assert.equal(answers.reduce((s, x) => s + x.at, 0), 0, id);
      if (!well) assert.deepEqual(answers.map((x) => [x.id, x.at]), KINDS[kind], id);
    }
  }
});

test('짧은 물음의 글: 모두 있고, 짧고, 두 답의 길이가 비슷하다', () => {
  assert.ok(QUICK_READY);
  const fresh = QUICK.filter((x) => TEXT[x.id]);
  assert.equal(fresh.length, Object.keys(TEXT).length); // 쓰이지 않는 글도, 이름이 틀린 글도 없다
  assert.equal(new Set(fresh.map((x) => x.text)).size, fresh.length);
  for (const x of fresh) {
    const [text, ...own] = TEXT[x.id];
    assert.equal(own.length, x.kind === 'picture' ? 3 : 2, x.id);
    assert.ok(text.length >= 14 && text.length <= 44, `${x.id} ${text.length}`);
    const long = own.map((y) => y.length);
    assert.ok(Math.max(...long) <= 22 && Math.max(...long) - Math.min(...long) <= 9, `${x.id} ${long}`);
    assert.ok(new Set(own).size === own.length && ![text, ...own].some((y) => /[[\]]|그녀|백분위|퍼센트/.test(y)), x.id);
  }
});

test('결의 풀이: 빠진 것이 없고, 결과에 그대로 실린다', () => {
  const both = (list, ids) => { assert.deepEqual(Object.keys(list).sort(), [...ids].sort()); return Object.values(list).flatMap((x) => [x.plus, x.minus]); };
  const sides = both(SIDES, GRAINS.map((x) => x.id));
  const also = both(ALSO, GRAINS.filter((x) => BUNDLES.axis.includes(x.of)).map((x) => x.id));
  assert.deepEqual(Object.keys(PAIRS), BUNDLES.temperament.flatMap((t) => BUNDLES.character.map((c) => `${t}+${c}`)));
  const pairs = Object.values(PAIRS).flatMap((x) => { assert.deepEqual(Object.keys(x), ['plus/plus', 'plus/minus', 'minus/plus', 'minus/minus']); return Object.values(x); });
  assert.deepEqual([sides.length, also.length, pairs.length], [84, 40, 48]);
  const all = [...sides, ...also, ...pairs];
  assert.equal(new Set(all).size, all.length);
  for (const x of all) { assert.match(x, /[.]$/); assert.doesNotMatch(x, /그녀|퍼센트|백분위|반드시|절대|장애|증상|성격 유형/); }
  assert.ok(sides.every((x) => x.length >= 40 && x.length <= 90) && also.every((x) => x.length >= 24 && x.length <= 48) && pairs.every((x) => x.length >= 48 && x.length <= 110));
  for (const { s } of deep) {
    const { items, also: seen, pairs: cross, wholes } = P.result(s).grains;
    for (const x of items) assert.equal(x.text, x.side && SIDES[x.id][x.side]);
    for (const x of seen) assert.equal(x.text, ALSO[x.grain][x.side]);
    for (const x of cross) assert.equal(x.text, x.key && PAIRS[x.id][x.key]);
    assert.ok(Object.values(wholes).every((x) => x.plus.length > 3 && x.minus.length > 3));
  }
});

test('이야기는 고장마다 도막 하나에 하나, 대목마다 물음이 넉넉하고 답의 꼴이 섞여 있다', () => {
  for (const part of PARTS) for (const { region } of PLANS.deep) for (let b = 0; b < BEATS; b++) assert.ok(QUICK.filter((x) => x.part === part && x.region === region && x.beat === b).length >= 5, `${part} ${region} ${b}`);
  for (const { log } of deep) {
    let run = 0; for (let i = 3; i < log.length; i++) if (log.slice(i - 3, i + 1).every((x) => x.kind === log[i].kind)) run++;
    assert.ok(log.filter((x) => x.kind !== 'pair').length >= log.length / 5 && run <= log.length / 4, `${run}`);
    for (let i = 1; i < log.length; i++) if (log[i].region === log[i - 1].region && log[i].part === log[i - 1].part) assert.ok(log[i].beat >= log[i - 1].beat, `${i}`); // 이야기는 거꾸로 가지 않는다
  }
});

test('두 도막: 하나만 걸어도 그쪽 결을 모두 묻고, 길은 80개와 25분 안쪽이다', () => {
  for (const [name, part] of [['deepLetters', 'letters'], ['deepNature', 'nature']]) {
    const { s, log } = walk(P, { plan: PLANS[name], who: 'clear', i: 3, salt: 7 });
    const { grains } = P.result(s);
    const own = grains.items.filter((x) => (part === 'letters' ? x.bundle === 'axis' : x.bundle !== 'axis' || SHARED.some((y) => y.grain === x.id)));
    assert.equal(own.length, grains.parts[part].grains);
    assert.equal(grains.parts[part].asked, log.length);
    assert.ok(own.every((x) => x.seen >= 1), own.filter((x) => !x.seen).map((x) => x.id).join());
    assert.ok(log.every((x) => own.some((y) => y.id === x.grain)));
  }
  for (const name of ['deep', 'deepLetters', 'deepNature']) {
    assert.ok(total(PLANS[name]) <= 80, name);
    const minutes = (14 * 40 + 14 * 15 + total(PLANS[name]) * 8 + 6 * 25) / 60;
    assert.ok(minutes <= 25, `${name} ${minutes}`);
  }
});

test('이미 뚜렷한 결은 다른 물을 것이 있는 동안 묻지 않는다. 되돌린 뒤에도 같은 물음이 나온다', () => {
  const { s: end } = deep[0];
  let s = P.createSession({ seed: end.seed, plan: PLANS.deep });
  let again = 0; let asked = 0;
  for (const h of end.history) {
    const scene = P.nextScene(s);
    if (isQuick(h)) {
      const q = P.nextItem(s, scene.id);
      if (P.result(s).grains.items.find((x) => x.id === q.grain).tier === 'clear') again++;
      const back = P.undo(P.answerItem(s, scene.id, q.id, q.answers[1].id));
      assert.deepEqual([back, P.nextItem(back, scene.id)], [s, q]);
      asked++;
    }
    s = h.itemId ? P.answerItem(s, h.sceneId, h.itemId, h.memory ?? h.answerId) : P.applyChoice(s, h.sceneId, h.choiceId);
  }
  assert.ok(again <= asked * 0.05, `${again}/${asked}`);
});

test('깊은 길은 지름길에 짧은 물음만 더한 것이다: 장면과 회상은 같은 답이면 같은 차례', () => {
  for (const [i, { s }] of deep.entries()) {
    const road = s.history.filter((h) => !isQuick(h));
    let t = P.createSession({ seed: s.seed, plan: PLANS.short });
    for (const h of road) {
      const scene = P.nextScene(t); assert.equal(scene.id, h.sceneId, `${i}`);
      t = h.itemId ? P.answerItem(t, h.sceneId, h.itemId, h.memory ?? h.answerId) : P.applyChoice(t, h.sceneId, h.choiceId);
    }
    assert.equal(P.nextScene(t), null);
    const [a, b] = [P.result(s), P.result(t)];
    assert.deepEqual([numbers(a), a.evidence, a.arc, a.recallArc], [numbers(b), b.evidence, b.arc, b.recallArc]); // 짧은 물음은 네 글자에만 보탠다
    assert.equal(s.history.filter(isQuick).length, total(PLANS.deep));
  }
});

test('짧은 물음은 같은 결이나 같은 묶음을 잇달아 묻지 않고, 두 번 묻지 않는다', () => {
  for (const { log } of deep) {
    assert.equal(new Set(log.map((x) => x.id)).size, log.length);
    for (let i = 1; i < log.length; i++) {
      assert.notEqual(log[i].of, log[i - 1].of, `${i}`);
      assert.ok(!log.slice(Math.max(0, i - CONFIG.grain.apart), i).some((x) => x.grain === log[i].grain), `${i}`);
    }
  }
});

test('결의 자료 모양', () => {
  for (const { s } of deep) {
    const { grains, axes } = P.result(s);
    assert.deepEqual(grains.items.map((x) => x.id), GRAINS.map((x) => x.id));
    for (const x of grains.items) {
      assert.ok(x.low <= x.lean && x.lean <= x.high && x.low >= -1 && x.high <= 1, x.id);
      assert.equal(x.side === null, x.tier === 'open');
      if (x.tier !== 'open') { assert.equal(x.side, x.lean > 0 ? 'plus' : 'minus'); assert.equal(x.basis[0].side, x.side); assert.ok(x.toward * 2 > x.seen && x.seen <= 40); }
      assert.ok(x.basis.every((b) => ['plus', 'minus', 'middle'].includes(b.side)));
      if (x.tier === 'clear') assert.ok(x.seen >= CONFIG.grain.minEvidence);
      assert.ok(x.basis.length <= 3 && x.basis.length === Math.min(3, x.seen));
    }
    for (const x of grains.also) {
      const g = grains.items.find((y) => y.id === x.grain);
      assert.ok(g.lean * axes[x.of].lean < 0 && g.tier === 'clear' && axes[x.of].tier !== 'open');
      assert.ok(x.chance >= CONFIG.grain.also);
    }
    assert.equal(grains.pairs.length, 12);
    for (const p of grains.pairs) assert.equal(p.key === null, p.tier === 'open');
    assert.equal(grains.told.clear + grains.told.leaning + grains.told.open, GRAINS.length);
  }
});

test('아무렇게나 고르면 뚜렷한 결이 거의 없다. 뚜렷한 사람의 결은 반대로 말하지 않는다', () => {
  assert.ok(P.result(deep[3].s).grains.told.clear <= 3);
  const { grains } = P.result(deep[0].s);
  const wrong = grains.items.filter((x) => x.tier === 'clear' && Math.abs(deep[0].own[x.id]) >= 0.5 && x.lean * deep[0].own[x.id] < 0);
  assert.ok(wrong.length <= 1 && grains.told.clear + P.result(deep[0].s).grains.told.leaning >= 12, `${wrong.length} ${grains.told.clear}`);
});

test('어느 길에서나 결과 뒤에 결을 더 묻고, 되돌리고, 되살릴 수 있다', () => {
  const { s } = walk(P, { plan: PLANS.short, who: 'clear', i: 1, salt: 6 });
  const before = P.result(s);
  const open = P.deepen(s);
  assert.equal(P.nextScene(open).id, 'quick_more');
  assert.deepEqual(P.undo(open), s);
  let t = P.deepen(s, { of: 'TF', count: 6 });
  for (let q; (q = P.nextItem(t, 'quick_more'));) { assert.ok(q.grain.startsWith('TF.')); t = P.answerItem(t, 'quick_more', q.id, q.answers[0].id); }
  assert.equal(P.nextScene(t), null);
  const after = P.result(t);
  assert.deepEqual([numbers(after), after.evidence, after.axes.EI.lean], [numbers(before), before.evidence, before.axes.EI.lean]); // 묻지 않은 글자는 그대로
  assert.ok(after.grains.asked === 6);
  assert.deepEqual(P.restoreSession(JSON.stringify(t)), t);
  assert.deepEqual(P.restoreSession(JSON.stringify(deep[0].s)), deep[0].s);
  assert.throws(() => P.deepen(s, { of: '없는결' }), RangeError);
  assert.throws(() => P.deepen(P.createSession({ plan: PLANS.short })), RangeError);
});

test('짧은 물음이 가져다 쓴 우물은 다시 열지 않는다. 건너뛴 답은 세지 않는다', () => {
  const left = P.wellsLeft(deep[0].s);
  assert.ok(left.includes('bond'));
  for (const id of ['born', 'raised']) if (!left.includes(id)) assert.throws(() => P.openWell(deep[0].s, id), RangeError);
  const { s } = walk(P, { plan: PLANS.short, who: 'clear', i: 2, salt: 6 });
  let t = P.deepen(s, { count: 4 });
  for (let q; (q = P.nextItem(t, 'quick_more'));) t = P.answerItem(t, 'quick_more', q.id, 'skip');
  assert.deepEqual(P.result(t).grains.items.map((x) => [x.lean, x.seen]), P.result(s).grains.items.map((x) => [x.lean, x.seen]));
  let w = P.openWell(s, 'born');
  for (let q; (q = P.nextItem(w, 'well'));) w = P.answerItem(w, 'well', q.id, q.answers[0].id);
  assert.equal(P.result(w).grains.items.find((x) => x.id === 'newness.spend').seen, 2);
});

test('고장 하나를 지날 때마다 여기까지로 마치고 결과를 볼 수 있다. 길이 어느 쪽이든 같다', () => {
  for (const name of ['deep', 'deepLetters', 'deepNature', 'full', 'short']) {
    const plan = PLANS[name];
    let s = P.createSession({ seed: 9, plan, untilAge: 45 });
    let stops = 0; let region = s.state.region;
    assert.equal(P.canStop(s), false);
    for (let c; (c = P.nextScene(s));) {
      const moved = s.state.region !== region; region = s.state.region;
      assert.equal(P.canStop(s), moved, `${name} ${s.state.step}`);
      if (moved) {
        stops++;
        const end = P.stopHere(s);
        assert.equal(P.nextScene(end), null);
        const res = P.result(end);
        assert.ok(res.complete && res.grains.items.length === GRAINS.length);
        const same = P.result(s); // 그치기 전에 들여다본 것과 셈이 같다
        assert.deepEqual([res.axes, res.traits, res.grains.items], [same.axes, same.traits, same.grains.items]);
        assert.deepEqual(P.restoreSession(JSON.stringify(end)), end);
        if (stops === 1) assert.equal(res.type, '????'); // 한 고장만으로는 정하지 않는다
        const more = P.deepen(end, { count: 3 });
        assert.equal(P.nextItem(more, 'quick_more').count, 3);
        P.openWell(end, 'bond');
      } else assert.throws(() => P.stopHere(s), RangeError);
      if (c.kind !== 'recall') { s = P.applyChoice(s, c.id, c.choices[0].id); continue; }
      for (let q; (q = P.nextItem(s, c.id));) s = P.answerItem(s, c.id, q.id, q.kind === 'memory' ? 'skip' : q.answers[0].id);
    }
    assert.equal(stops, plan.length - 1);
    assert.equal(P.canStop(s), false);
  }
});

test('한 도막의 결과를 본 뒤 나머지 도막을 짧은 물음만으로 이어 걷는다', () => {
  const answer = (s, id) => { const q = P.nextItem(s, id); return P.answerItem(s, id, q.id, q.answers[0].id); };
  for (const [name, part, other] of [['deepLetters', 'letters', 'nature'], ['deepNature', 'nature', 'letters']]) {
    const { s } = walk(P, { plan: PLANS[name], who: 'clear', i: 4, salt: 8 });
    const before = P.result(s);
    assert.deepEqual([P.partsLeft(s), before.grains.rest], [[other], [{ part: other, count: 56 }]]);
    assert.throws(() => P.walkOn(s, part), RangeError);
    const open = P.walkOn(s);
    assert.deepEqual(P.undo(open), s); // 답하기 전에는 없던 일로 할 수 있다
    let t = open; let stops = 0; const asked = [];
    for (let c; (c = P.nextScene(t));) {
      assert.deepEqual([c.id, c.recall.part, t.state.region], [`quick_rest_${s.plan[stops].region}`, other, s.plan[stops].region]); // 장면과 회상은 다시 걷지 않는다
      assert.equal(P.canStop(t), stops > 0);
      if (stops === 0) assert.throws(() => P.stopHere(t), RangeError);
      else {
        const end = P.stopHere(t);
        assert.equal(P.nextScene(end), null);
        assert.deepEqual(P.result(end).grains.items, P.result(t).grains.items);
        assert.deepEqual(P.restoreSession(JSON.stringify(end)), end);
        const back = P.undo(t); // 다음 고장에 막 들어선 자리에서는 앞 답으로 돌아간다
        assert.equal(back.history.length, t.history.length - 1);
        P.deepen(end, { count: 3 });
      }
      for (let q; (q = P.nextItem(t, c.id));) { asked.push(q.grain); t = answer(t, c.id); if (asked.length % 9 === 0) assert.deepEqual(P.restoreSession(JSON.stringify(t)), t); }
      stops++;
    }
    assert.deepEqual([stops, asked.length], [7, 56]);
    assert.ok(asked.every((x) => (GRAINS.find((y) => y.id === x).of.length === 2) === (other === 'letters')));
    const after = P.result(t);
    assert.deepEqual([numbers(after), after.evidence], [numbers(before), before.evidence]);
    if (other === 'nature') assert.deepEqual(after.axes, before.axes); // 묻지 않은 네 글자는 그대로
    assert.deepEqual([P.partsLeft(t), after.grains.rest], [[], []]);
    assert.throws(() => P.walkOn(t), RangeError);
    assert.deepEqual(P.restoreSession(JSON.stringify(t)), t);
  }
  // 고장 셋에서 그쳤으면 나머지 도막도 그 셋만 묻는다. 우물을 먼저 열었으면 그만큼 덜 묻는다
  let s = P.createSession({ seed: 3, plan: PLANS.deepLetters.slice(0, 3) });
  for (let c; (c = P.nextScene(s));) { if (c.kind !== 'recall') s = P.applyChoice(s, c.id, c.choices[0].id); else s = answer(s, c.id); }
  assert.equal(P.walkOn(s).state.total - s.state.total, 3);
  const whole = walk(P, { plan: PLANS.short, who: 'clear', i: 4, salt: 8 }).s; // 짧은 물음이 없던 길에서도 두 도막을 차례로 걸을 수 있다
  let w = P.openWell(whole, 'born'); for (let c; (c = P.nextScene(w));) w = answer(w, c.id);
  w = P.openWell(w, 'raised'); for (let c; (c = P.nextScene(w));) w = answer(w, c.id);
  for (const part of ['nature', 'letters']) { w = P.walkOn(w, part); for (let c; (c = P.nextScene(w));) w = answer(w, c.id); }
  assert.equal(new Set(w.history.filter((h) => h.sceneId.startsWith('quick')).map((h) => h.itemId)).size, 112);
  assert.deepEqual(P.restoreSession(JSON.stringify(w)), w);
});

test('눈금의 가운데 답은 뒤집혀 나와도 이름표가 가리키는 끝과 점수 방향이 같다', () => {
  const seen = { plusTop: 0, minusTop: 0 };
  for (let seed = 1; seed <= 12; seed++) {
    let s = P.createSession({ seed: `notch-${seed}`, plan: PLANS.deepLetters, untilAge: 40 }), sc;
    while ((sc = P.nextScene(s))) {
      if (sc.kind !== 'recall') { s = P.applyChoice(s, sc.id, sc.choices[0].id); continue; }
      let it;
      while ((it = P.nextItem(s, sc.id))) {
        if (it.quick && it.form === 'scale') {
          const w = it.answers.map((a) => a.weights[it.grain]);
          assert.deepEqual(it.answers.slice(1, 4).map((a) => a.text), ['위쪽에 더 가깝다', '그때그때 다르다', '아래쪽에 더 가깝다']);
          assert.equal(Math.sign(w[1]), Math.sign(w[0])); assert.equal(Math.sign(w[3]), Math.sign(w[4])); assert.equal(w[2], 0);
          assert.ok(Math.abs(w[1]) < Math.abs(w[0]) && Math.sign(w[0]) === -Math.sign(w[4])); seen[w[0] > 0 ? 'plusTop' : 'minusTop']++;
        }
        s = P.answerItem(s, sc.id, it.id, it.memory ? [{ kind: 'none' }] : it.answers[0].id);
      }
    }
  }
  assert.ok(seen.plusTop > 5 && seen.minusTop > 5, JSON.stringify(seen));
});
