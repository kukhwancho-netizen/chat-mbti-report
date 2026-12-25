// 긴 풀이: 어떤 생일이 와도 짧은 풀이의 갈래마다 글이 있고, 어른과 어린 사람의 글이 갈린다. 실행: node --test v4/tests/saju_deep.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSaju, readSaju } from '../engine/saju.js';
import { deepOf, PARTS } from '../engine/saju-deep.js';
import { ADULT, YOUNG } from '../engine/data/saju-deep-text.js';

test('생일 3,000개: 갈래마다 긴 풀이가 빠짐없이 나오고, 같은 입력이면 같은 글이다', () => {
  let s = 7; const n = (k) => ((s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) >>> 12) % k;
  const used = { ADULT: new Set(), YOUNG: new Set() };
  for (let i = 0; i < 3000; i++) {
    const r = computeSaju({ year: 1950 + n(71), month: 1 + n(12), day: 1 + n(28), hour: i % 4 ? n(24) : null, minute: 10, gender: i % 5 ? 'MF'[i % 2] : null, longitude: 127 }), q = readSaju(r, { year: 2026, month: 1 + n(12), day: 1 + n(28) });
    for (const sec of q.sections) {
      const d = deepOf(q.keys, sec.id), want = { nature: 2, relation: 2, flow: q.keys.luck ? 2 : 1 }[sec.id] || 1;
      assert.equal(d.length, want, `${sec.id} ${JSON.stringify(q.keys)}`); for (const x of d) assert.ok(x.parts.length >= 2 && x.parts.every((p) => p.name && p.text), sec.id); assert.equal(d[0].parts.length, PARTS.length, sec.id);
      const other = deepOf({ ...q.keys, young: !q.keys.young }, sec.id); assert.equal(other.length, want); assert.notDeepEqual(d, other, `${sec.id}: 어른과 어린 글이 같다`);
      assert.deepEqual(d, deepOf(q.keys, sec.id));
    }
    assert.equal(q.keys.young, 2026 - r.solarDate.year <= 18);
    for (const [k, v] of Object.entries(q.keys)) if (ADULT[k]?.[v]) used[q.keys.young ? 'YOUNG' : 'ADULT'].add(`${k}.${v}`);
  }
  const all = Object.entries(ADULT).flatMap(([k, t]) => Object.keys(t).map((w) => `${k}.${w}`)), never = all.filter((x) => !used.ADULT.has(x)); assert.ok(never.length <= all.length * .1, `어른 글 가운데 한 번도 안 나온 칸: ${never}`);
});

test('글: 어른 표와 어린 표의 칸이 같고, 부르는 말·겁주는 말·성별 대명사·어려운 이름이 없다', () => {
  const shape = (b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Object.entries(v).map(([w, row]) => `${w}:${Object.keys(row)}`).sort()]).sort()); assert.deepEqual(shape(ADULT), shape(YOUNG));
  const NAMES = PARTS.map(([k]) => k); for (const b of [ADULT, YOUNG]) for (const [k, t] of Object.entries(b)) for (const row of Object.values(t)) assert.deepEqual(Object.keys(row), ['force', 'bond'].includes(k) ? NAMES.slice(0, 2) : NAMES);
  for (const [who, b] of [['어른', ADULT], ['어린', YOUNG]]) for (const [k, t] of Object.entries(b)) for (const [w, row] of Object.entries(t)) for (const [p, v] of Object.entries(row)) {
    assert.ok(v.length >= 60 && v.length <= 420, `${who} ${k} ${w} ${p} ${v.length}`); assert.match(v, /(니다|세요)\.$/);
    assert.ok(!/당신|그대[가는를]|그녀|MBTI|백분위|이혼|파산|사망|수명|질병|반드시|틀림없|[一-龥A-Za-z"“]/.test(v), `${who} ${k} ${w} ${p}: ${v}`);
    if (who === '어린') assert.ok(!/직장|회사|상사|배우자|남편|(?<![가-힣])아내(?![고어기려주는])|애인|투자/.test(v), `${k} ${w} ${p}: ${v}`);
  }
});

test('열쇠가 없거나 모르는 값이면 빈 목록이다', () => { assert.deepEqual(deepOf(null, 'work'), []); assert.deepEqual(deepOf({ work: '없음' }, 'work'), []); assert.deepEqual(deepOf({ work: '비견' }, 'zz'), []); assert.deepEqual(deepOf({ work: 'toString' }, 'work'), []); assert.deepEqual(deepOf({}, 'toString'), []); });

test('화면: 사주 갈래와 올해 화면 두 곳 모두 긴 풀이를 붙인다', async () => {
  const { readFileSync } = await import('node:fs'), s = readFileSync(new URL('../game/result.js', import.meta.url), 'utf8'), line = (k) => s.split('\n').find((l) => l.includes(k));
  assert.match(line('const secHtml'), /\$\{deepHtml\(s\)\}/); assert.match(line('const year = '), /\$\{deepHtml\(s, 1\)\}/);
});
