// 사주 × 성향. 실제 두 엔진을 붙여 본다. 실행: node --test v4/tests/fusion.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { computeSaju } from '../engine/saju.js';
import { packBundle } from '../engine/saju-bundle.js';
import * as P from '../engine/persona.js';
import { PLANS, AXES, TRAITS } from '../engine/scenes.js';
import { fuse, nameParts, THEMES, CARRY, GAIT } from '../engine/fusion.js';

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

test('할아버지의 말은 3~5줄, 한 줄 60자 안이고 이름을 부르며 끝난다', () => {
  for (const { f } of runs) {
    assert.ok(f.elderLines.length >= 3 && f.elderLines.length <= 5);
    for (const l of f.elderLines) assert.ok(l.length <= 60, `${l.length}자 ${l}`); // 앞쪽·뒤쪽 절반을 있던 줄에 합쳐 40자 안팎에서 늘었다(말풍선 수는 그대로)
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
    assert.match(f.title, /^보따리 메고 .*(여행자|길동무)$/); assert.match(f.sameness[0].text, /비교하지 못했습니다/); assert.ok(f.elderLines.length >= 3);
    assert.ok(![...f.sameness, ...f.difference, ...f.advice, ...f.cards].some((x) => x.saju.length));
  }
  for (const p of [null, P.result(P.createSession())]) assert.ok(fuse(born(1), p).elderLines.length >= 3);
  const first = fuse(born(5), walk(5, PLANS.first, 36));
  assert.ok([...first.sameness, ...first.difference].every((x) => x.theme === null), '맛보기에서는 견주지 않는다');
  assert.match(first.title, /여행자$|길동무$/);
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
    assert.match(t, /(여행자|길동무)$/); assert.ok(lines(t) <= 2, t);
    const verbs = t.match(/(들|지|메|품|차|쥐|짚|달)고 /g); assert.equal(verbs.length, 1, t);
  }
  for (const d of [...Object.keys(AXES), ...Object.keys(TRAITS)]) assert.equal(GAIT[d].length, 2);
  // 이름 속 물건이 보따리에서 받은 것과 같다
  for (let i = 0; i < 40; i++) { const s = born(i); const item = packBundle(s).find((b) => b.pillar === 'day' && b.part === 'stem').item.name; assert.ok(item.includes(CARRY[s.dayMaster.stem].split(' ').slice(0, -1).join(' ')), item); }
});

test('다른 읽기는 실제로 바뀌는 글자만, 한 번만 말한다', () => {
  const said = (input) => fuse(computeSaju({ gender: 'F', ...input }), walk(2)).cards.find((c) => c.id === 'bundle').text;
  assert.match(said({ year: 1988, month: 7, day: 9, hour: 14, minute: 20 }), /태어난 시의 글자가 달라질 수/);
  assert.doesNotMatch(said({ year: 1988, month: 7, day: 9, hour: 14, minute: 20 }), /날의|달의|달과/);
  // 시각을 모르면 하루가 바뀌는 밤에 태어났을 수 있어 날의 글자 후보가 늘 있다. 입춘 날이면 해와 달도
  assert.match(said({ year: 1987, month: 5, day: 9 }), /여섯 글자로만 보았습니다\. 밤늦게 태어났다면 날의 글자가 달라집니다/);
  assert.match(said({ year: 1988, month: 7, day: 9 }), /여섯 글자로만 보았습니다\. 자정을 막 넘겨 태어났다면 날의 글자가 달라집니다/);
  assert.match(said({ year: 1963, month: 2, day: 4 }), /여섯 글자로만.*밤늦게 태어났거나 절기가 바뀌는 때.*해, 달과 날의 글자가/);
  assert.match(said({ year: 1950, month: 1, day: 4, hour: 23, minute: 20 }), /태어난 날과 시의 글자가/);
  const names = { year: '해', month: '달', day: '날', hour: '시' };
  let both = 0;
  for (let i = 0; i < 160; i++) {
    const s = i % 4 ? born(i) : computeSaju({ year: 1950 + ((i * 3) % 70), month: 1 + ((i * 7) % 12), day: 4 + ((i / 4) % 5), gender: 'M' }); // 절기가 드는 무렵
    const all = fuse(s, null).cards; const text = all.find((c) => c.id === 'bundle').text;
    const changed = new Set(s.alternatives.flatMap((a) => a.changed));
    const told = text.match(/(?:태어난|태어났다면) ([해달날시과와, ]+)의 글자가/)?.[1] ?? '';
    for (const [k, n] of Object.entries(names)) assert.equal(told.includes(n), changed.has(k), `${text} / ${[...changed]}`);
    // 함께 달라진다고 적은 것은 어느 후보의 differs에 정말 있다
    const differs = new Set(s.alternatives.flatMap((a) => a.differs.map((d) => d.name)));
    const tail = text.match(/그때는 (.+)도 함께 바뀝니다/)?.[1] ?? '';
    for (const name of ['강약', '가장 짙은 기운', '도움 되는 기운']) assert.equal(tail.includes(name), differs.has(name), text);
    if (s.alternatives.length > 1) both++;
    // 후보가 몇이든 같은 말은 한 번
    for (const again of [/여섯 글자로만/g, /글자가 달라/g, /함께 바뀝니다/g]) assert.ok((all.map((c) => c.text).join(' ').match(again) ?? []).length <= 1, text);
  }
  assert.ok(both > 5);
  // 까닭이나 바뀌는 글자가 비어 있어도 문장이 깨지지 않는다
  for (const hour of [null, 9]) for (const a of [{}, { kinds: [], changed: [], differs: [] }, { kinds: [], changed: ['day'], differs: [] }, { changed: ['hour'] }]) {
    const s = { ...computeSaju({ year: 1988, month: 7, day: 9, hour, minute: hour && 0, gender: 'F' }), alternatives: [a] };
    const text = fuse(s, null).cards.find((c) => c.id === 'bundle').text;
    assert.doesNotMatch(text, /undefined|  | 태어났다면 의|null/); assert.equal(/글자가 달라/.test(text), Boolean(a.changed?.length), text);
  }
});

test('이름의 앞쪽과 뒤쪽: 둘을 이으면 이름이고, 할아버지가 한 번씩 말한다', () => {
  for (const { saju, persona, f } of runs) {
    const { front, back, sure } = nameParts(saju, persona);
    assert.equal(`${front} ${back}`, f.title);
    assert.equal(front, saju.ok ? CARRY[saju.dayMaster.stem] : '보따리 메고'); // 앞쪽은 태어난 날의 글자만으로 정해져 길을 떠나기 전에도 안다
    assert.equal(nameParts(saju, null).front, front);
    const said = f.elderLines.join(' ');
    if (saju.ok) assert.ok(said.includes(`앞쪽은 처음부터 「${front}」`), said);
    // 뒤쪽이 뚜렷하면 따로 한 번 말하고, 흐리면 다독이지 않고 사실만 말한다
    assert.equal(said.includes(`뒤쪽은 걸으면서 생겼지. 「${back}」`), sure, said);
    assert.equal(said.includes('뒤쪽은 아직 흐려서 보이는 데까지만 읽을게.'), !sure, said);
  }
  assert.ok(runs.some((r) => nameParts(r.saju, r.persona).sure) && runs.some((r) => !nameParts(r.saju, r.persona).sure), '뚜렷한 판과 흐린 판을 둘 다 본다');
  assert.deepEqual(nameParts(null, null), { front: '보따리 메고', back: '제 걸음으로 여기까지 온 여행자', sure: false });
});

test('멈춘 길: 첫 말에 한마디가 붙을 뿐 값과 줄 수는 그대로다', () => {
  for (const { saju, persona, f } of runs.slice(0, 12)) {
    const s = fuse(saju, persona, { stopped: true });
    assert.equal(s.elderLines.length, f.elderLines.length);
    assert.equal(s.elderLines[0], `${f.elderLines[0]} 여기까지 걸은 만큼만 읽을게.`);
    assert.deepEqual({ ...s, elderLines: s.elderLines.slice(1) }, { ...f, elderLines: f.elderLines.slice(1) });
  }
});
