// 사주 × 성향. 실제 두 엔진을 붙여 본다. 실행: node --test v4/tests/fusion.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { computeSaju } from '../engine/saju.js';
import { packBundle } from '../engine/saju-bundle.js';
import * as P from '../engine/persona.js';
import { PLANS, AXES, TRAITS } from '../engine/scenes.js';
import { fuse, THEMES, CARRY, GAIT } from '../engine/fusion.js';

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function walk(seed, plan = PLANS.full, untilAge = 45, pickAt = null) {
  const r = rng(seed); const pick = (list) => list[pickAt ?? Math.floor(r() * list.length)] ?? list[0];
  let s = P.createSession({ seed, plan, untilAge });
  for (let c; (c = P.nextScene(s));) {
    if (c.kind === 'choice') s = P.applyChoice(s, c.id, pick(c.choices).id);
    else for (let q; (q = P.nextItem(s, c.id));) s = P.answerItem(s, c.id, q.id, q.kind === 'memory' ? 'skip' : pick(q.answers).id);
  }
  return P.result(s);
}
const born = (i) => computeSaju({ year: 1950 + (i * 7) % 71, month: 1 + (i * 5) % 12, day: 1 + (i * 11) % 28, hour: i % 4 ? (i * 5) % 24 : null, minute: 10, gender: i % 2 ? 'M' : 'F' });
const strings = (x) => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(strings) : []);
const runs = Array.from({ length: 60 }, (_, i) => { const saju = born(i); const persona = walk(i, i % 3 ? PLANS.full : PLANS.short, 20 + i, i % 5 === 0 ? 0 : null); return { saju, persona, f: fuse(saju, persona) }; });

test('모양이 SPEC과 같고, 같은 입력이면 같은 글이 나온다', () => {
  for (const { saju, persona, f } of runs) {
    assert.ok(saju.ok);
    assert.deepEqual(Object.keys(f), ['title', 'sameness', 'difference', 'advice', 'cards', 'elderLines']);
    for (const x of [...f.sameness, ...f.difference, ...f.advice, ...f.cards]) { assert.ok(x.text); assert.ok(Array.isArray(x.saju) && Array.isArray(x.choices)); }
    assert.ok(f.advice.length >= 1 && f.sameness.length >= 1 && f.difference.length >= 1);
    assert.deepEqual(fuse(saju, persona), f);
  }
});

test('사주는 성향 결과를 건드리지 않는다', () => {
  const persona = walk(3); const copy = structuredClone(persona); const saju = born(3); const before = structuredClone(saju);
  fuse(saju, persona); assert.deepEqual(persona, copy); assert.deepEqual(saju, before);
});

test('견준 말에는 사주 근거와 실제 고른 근거가 따로 붙고, 방향이 맞다', () => {
  let same = 0; let apart = 0;
  for (const { saju, persona, f } of runs) {
    const said = new Set(persona.evidence.map((e) => e.text));
    for (const [list, match] of [[f.sameness, true], [f.difference, false]]) for (const x of list.filter((y) => y.theme)) {
      assert.equal(x.saju.length, 1); assert.ok(x.choices.length >= 1 && x.choices.every((c) => said.has(c)));
      const lean = (persona.axes[x.dim] ?? persona.traits[x.dim]).lean;
      assert.equal(THEMES.find((t) => t.id === x.theme).read(saju).lean > 0 === lean > 0, match);
      const { tier } = persona.axes[x.dim] ?? persona.traits[x.dim];
      assert.equal(tier, x.sure ? 'clear' : 'leaning');
      assert.equal(/조금 기운 정도입니다/.test(x.text), !x.sure);
      if (match) same++; else apart++;
    }
  }
  assert.ok(same > 10 && apart > 10, `같음 ${same} 다름 ${apart}`);
});

test('할아버지의 말은 3~5줄, 한 줄 40자 안팎이고 이름을 부르며 끝난다', () => {
  for (const { f } of runs) {
    assert.ok(f.elderLines.length >= 3 && f.elderLines.length <= 5);
    for (const l of f.elderLines) assert.ok(l.length <= 44, `${l.length}자 ${l}`);
    assert.ok(f.elderLines.at(-1).includes(f.title)); assert.ok(f.title.length <= 24, f.title);
  }
  assert.ok(new Set(runs.map((r) => r.f.title)).size >= 30, '이름이 너무 겹친다');
});

test('단정·진단·예언하는 말과 검사 흉내를 내는 말이 없다', () => {
  const bad = /운명|팔자|반드시|틀림없|진단|검사|유형|타고난 성격|될 것입니다|맞았습니다|적중|등급|점수|undefined|null|NaN/;
  for (const { f } of runs) for (const t of strings(f)) assert.doesNotMatch(t, bad);
  for (const t of strings(THEMES)) assert.doesNotMatch(t, bad);
});

test('한쪽이 비어도 멈추지 않는다', () => {
  const persona = walk(8);
  for (const s of [null, undefined, { ok: false, code: 'invalid_date' }]) {
    const f = fuse(s, persona);
    assert.match(f.title, /^보따리 메고 .*(나그네|길동무)$/); assert.match(f.sameness[0].text, /견주지 못했습니다/); assert.ok(f.elderLines.length >= 3);
    assert.ok(![...f.sameness, ...f.difference, ...f.advice, ...f.cards].some((x) => x.saju.length));
  }
  for (const p of [null, P.result(P.createSession())]) assert.ok(fuse(born(1), p).elderLines.length >= 3);
  const first = fuse(born(5), walk(5, PLANS.first, 36));
  assert.ok([...first.sameness, ...first.difference].every((x) => x.theme === null), '맛보기에서는 견주지 않는다');
  assert.match(first.title, /나그네$|길동무$/);
  const noHour = fuse(computeSaju({ year: 1990, month: 5, day: 15, gender: 'F' }), persona);
  assert.match(noHour.cards.find((c) => c.id === 'bundle').text, /여섯 글자/);
});

test('대조표는 있는 갈래만 가리키고 양쪽 말을 모두 갖췄다', () => {
  assert.equal(new Set(THEMES.map((t) => t.dim)).size, THEMES.length);
  for (const t of THEMES) { assert.ok(AXES[t.dim] || TRAITS[t.dim]); for (const k of ['same', 'differ', 'act']) assert.equal(t[k].length, 2); }
});

test('이름 220가지: 사람을 부르는 말이고, 공유 카드에서 두 줄 안에 든다', () => {
  // 공유 카드는 76px 글자를 880px 폭에서 낱말 단위로 넘긴다. 한글 한 자를 1em, 띄어쓰기를 0.3em으로 넉넉히 잡는다
  const lines = (title) => title.split(' ').reduce((l, w) => { const next = l.at(-1) + (l.at(-1) ? 0.3 : 0) + w.length; if (next * 76 > 880 && l.at(-1)) l.push(w.length); else l[l.length - 1] = next; return l; }, [0]).length;
  const all = Object.values(CARRY).flatMap((c) => Object.values(GAIT).flat().map((g) => `${c} ${g}`));
  assert.equal(new Set(all).size, 220);
  for (const t of all) {
    assert.match(t, /(나그네|길동무)$/); assert.ok(lines(t) <= 2, t);
    const verbs = t.match(/(들|지|메|품|차|쥐|짚|달)고 /g); assert.equal(verbs.length, 1, t);
  }
  for (const d of [...Object.keys(AXES), ...Object.keys(TRAITS)]) assert.equal(GAIT[d].length, 2);
  // 이름 속 물건이 보따리에서 받은 것과 같다
  for (let i = 0; i < 40; i++) { const s = born(i); const item = packBundle(s).find((b) => b.pillar === 'day' && b.part === 'stem').item.name; assert.ok(item.includes(CARRY[s.dayMaster.stem].split(' ').slice(0, -1).join(' ')), item); }
});

test('다른 읽기는 실제로 바뀌는 기둥만 말한다', () => {
  const said = (input) => fuse(computeSaju({ gender: 'F', ...input }), walk(2)).cards.find((c) => c.id === 'bundle').text;
  assert.match(said({ year: 1988, month: 7, day: 9, hour: 14, minute: 20 }), /태어난 시의 글자가 달라질 수/);
  assert.doesNotMatch(said({ year: 1988, month: 7, day: 9, hour: 14, minute: 20 }), /날|달의|달과/);
  assert.match(said({ year: 1963, month: 2, day: 4 }), /여섯 글자로만.*태어난 해와 달의 글자가/);
  assert.match(said({ year: 1950, month: 1, day: 4, hour: 23, minute: 20 }), /태어난 날과 시의 글자가/);
  const names = { year: '해', month: '달', day: '날', hour: '시' };
  for (let i = 0; i < 120; i++) {
    const s = born(i); const text = fuse(s, null).cards.find((c) => c.id === 'bundle').text;
    const changed = new Set((s.alternatives ?? []).flatMap((a) => a.changed));
    const told = text.match(/태어난 ([해달날시과와, ]+)의 글자가/)?.[1] ?? '';
    for (const [k, n] of Object.entries(names)) assert.equal(told.includes(n), changed.has(k), `${text} / ${[...changed]}`);
  }
});
