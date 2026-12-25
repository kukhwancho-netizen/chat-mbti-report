// 해석 시험(계산 정확도와 따로 본다). 실행: node v4/tests/saju_reading.mjs [--show]
import assert from 'node:assert/strict';
import { computeSaju, readSaju, packBundle } from '../engine/saju.js';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parseLine, stageOf } from '../engine/saju-reading.js';
import { BUNDLE_CHARS } from '../engine/saju-bundle.js';
import * as T from '../engine/data/saju-text.js';
let seed = 11; const rnd = n => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return Math.floor(((t ^ t >>> 14) >>> 0) / 4294967296 * n); };
const make = noHour => computeSaju({ year: 1950 + rnd(71), month: 1 + rnd(12), day: 1 + rnd(28), hour: noHour ? null : rnd(24), minute: rnd(60), gender: 'MF'[rnd(2)], longitude: 127 });
const NOW = { year: 2026, month: 12 }, LINKED = /^(다만|또|특히|그리고|대신|그래서|그러니|그래도|그중|그런데|하지만|반대로|그러다|그 덕에|그만큼) /; let links = 0, sentences = 0;

// 문장 → 결
const tag = new Map(), all = []; const walk = v => { if (typeof v === 'string') { const p = parseLine(v), t = p.text; all.push(t); if (p.axes.length) tag.set(t, p.axes); } else for (const k in v) walk(v[k]); }; for (const table of [T, T.YOUNG]) { const { MONTH_NAME, WHO, MONTH, GROUPS, LIFE, CYCLE, IMAGE, YOUNG, TITLE, ...rest } = table; walk(rest); }

// 1. 쓰지 말아야 할 말
const BAN = /과학적으로|입증|증명|진단|질병|암\b|사망|죽|이혼|파산|단명|흉|액운|저주|재앙|반드시|틀림없이|무조건|100%|운명입니다|될 것입니다|하게 됩니다|에 있어서|으로 하여금|가지고 있습니다|MBTI|성격검사/;
const flat = v => typeof v === 'string' ? [v] : Object.values(v).flatMap(flat); for (const t of flat(T)) assert.ok(!BAN.test(t), t);
for (const h of T.HEAD.flat()) assert.ok(h.length <= 40 && !/습니다/.test(h), h); // 할아버지 말투
assert.equal(new Set(T.HEAD.flat()).size, 40);

// 2. 구조, 근거, 어긋남, 속도
const N = 10000, whole = new Map(), bySection = {}, bySentence = new Map(); const owner = new Map(); let clash = 0, conflicts = 0, chars = 0, min = 1e9, max = 0, slow = 0; const t0 = performance.now();
for (let i = 0; i < N; i++) {
  const t = performance.now(), r = make(i % 5 === 0), read = readSaju(r, i % 3 ? NOW : { ...NOW, age: 5 + rnd(14) }); slow = Math.max(slow, performance.now() - t);
  assert.deepEqual(read.sections.map(s => s.id), ['nature', 'work', 'relation', 'money', 'rest', 'flow']);
  const text = read.sections.map(s => s.text).join('\n'); assert.ok(!/undefined|null|NaN|사람와|연와|%과|%에게|\|/.test(text), text); chars += text.length; min = Math.min(min, text.length); max = Math.max(max, text.length);
  for (const s of read.sections) { assert.ok(s.text.length >= 60, s.id + s.text); assert.ok(s.basis.length && s.basis.every(b => typeof b === 'string' && !/undefined/.test(b)), s.id); (bySection[s.id] ??= new Map()).set(s.text, (bySection[s.id].get(s.text) ?? 0) + 1); }
  // 이음말은 한 갈래에 한 번까지
  for (const s of read.sections) { const n = s.text.split(/(?<=[.?!]) /).filter(l => LINKED.test(l)).length; links += n; sentences += s.text.split(/(?<=[.?!]) /).length; assert.ok(n <= 1, s.text); }
  if (!r.pillars.hour) assert.ok(read.sections.every(s => s.basis.every(b => !/시간 |시지 /.test(b))), '시각 미상인데 시주 근거');
  const seen = {}; for (const [line, axes] of tag) if (text.includes(line)) for (const [a, s] of axes) { if (seen[a] && seen[a] !== s) conflicts++; seen[a] = s; }
  const who = Object.values(r.pillars).map(p => p?.name).join() + r.input.gender; if (owner.has(text) && owner.get(text) !== who) clash++; owner.set(text, who);
  whole.set(text, (whole.get(text) ?? 0) + 1); for (const l of new Set(all)) if (l.length > 12 && text.includes(l)) bySentence.set(l, (bySentence.get(l) ?? 0) + 1);
}
const spent = performance.now() - t0;
assert.equal(conflicts, 0);
const dup = m => ([...m.values()].reduce((s, v) => s + v * (v - 1), 0) / (N * (N - 1)) * 100).toFixed(3);
console.log(`무작위 ${N}명: 서로 다른 풀이 ${whole.size}, 아무 두 사람의 풀이 전체가 같을 확률 ${dup(whole)}%, 어긋난 짝 ${conflicts}`);
for (const k in bySection) console.log(`  ${k}: 서로 다른 글 ${bySection[k].size}, 두 사람이 같은 글을 받을 확률 ${dup(bySection[k])}%`);
const top = [...bySentence].sort((a, b) => b[1] - a[1]).slice(0, 5); for (const [l, n] of top) console.log(`  자주 나온 문장 ${(n / N * 100).toFixed(1)}% ${l}`);
console.log(`  명식이 다른데 풀이 전체가 같은 경우 ${clash}건(명식과 성별이 다른 사람 ${new Set(owner.values()).size}명)`); assert.ok(clash <= N / 1000); assert.ok(top[0][1] / N < 0.3, '한 문장이 너무 자주 나온다');
const unused = all.filter(l => l.length > 12 && !T.HEAD.flat().includes(l) && !bySentence.has(l) && !l.includes('%'));
console.log(`  이음말로 시작하는 문장 ${(links / sentences * 100).toFixed(1)}%, 한 사람에 ${(links / N).toFixed(2)}개`);
console.log(`  글자 수 ${min}~${max}, 평균 ${Math.round(chars / N)}`);
console.log(`  쓰인 적 없는 문장 ${unused.length}개 ${unused.join(' / ')}`);

// 3. 속도: 계산+해석+보따리
const list = Array.from({ length: 500 }, (_, i) => ({ year: 1950 + i % 71, month: 1 + i % 12, day: 1 + i % 28, hour: i % 4 ? i % 24 : null, gender: 'F', longitude: 127, options: { trueSolarTime: true } })), times = list.map(o => { const a = performance.now(), r = computeSaju(o); readSaju(r, NOW); packBundle(r); return performance.now() - a; }).sort((a, b) => a - b);
console.log(`계산+해석+보따리: 중앙값 ${times[250].toFixed(2)}ms, 최대 ${times.at(-1).toFixed(2)}ms`); assert.ok(times.at(-1) < 50);

// 4. 보따리
assert.equal(BUNDLE_CHARS.length, 22); const names = new Set(), shapes = new Set();
for (let i = 0; i < 3000; i++) { const r = make(i % 4 === 0), b = packBundle(r); assert.equal(b.length, r.pillars.hour ? 8 : 6); assert.equal(new Set(b.map(x => x.line)).size, b.length); for (const x of b) { names.add(x.item.name); shapes.add(x.item.shape); assert.ok(x.line.length <= 45, x.line); assert.match(x.item.shape, /^[a-z]+$/); assert.match(x.item.color, /^#[0-9a-f]{6}$/); assert.ok(x.element && x.charKo); assert.ok(!BAN.test(x.line)); } }
assert.equal(names.size, 22); assert.equal(shapes.size, 22);
// 5. 연·월을 주지 않으면 흐름을 지어내지 않는다
const one = computeSaju({ year: 1990, month: 5, day: 15, hour: 14, minute: 30, gender: 'M', longitude: 126.98 }); assert.equal(readSaju(one).sections.length, 5); assert.deepEqual(readSaju({ ok: false }), { headline: '', sections: [] });
if (process.argv.includes('--show')) for (const o of [one, computeSaju({ year: 1985, month: 1, day: 3, gender: 'F' }), computeSaju({ calendar: 'lunar', leapMonth: true, year: 1987, month: 6, day: 10, hour: 5, gender: 'F', longitude: 129 }), computeSaju({ year: 1972, month: 10, day: 9, hour: 21, gender: 'M' })]) { const q = readSaju(o, NOW); console.log('\n───', Object.values(o.pillars).map(p => p?.name).join(' '), o.strength.label, '\n「' + q.headline + '」'); for (const s of q.sections) console.log(`\n[${s.title}] ${s.text}\n   근거: ${s.basis.join(' · ')}`); }
// 6. 열여덟 살까지는 어린이·청소년 말, 열한 살까지는 첫머리가 「아이는」, 어른 글은 그대로
const ADULT = /직업|직장|일터|조직|회사|배우자|대출|사업|재물|재산|살림|결혼|동료|자녀|후배|선배|상사|통장|벌이로|벌어|굴리|투자|월급|남편|손님|업무|승진|계약|일하는|일을 시킨|저녁 약속|(^|[^가-힣])아내(?!고)|(?<![용정])돈(?![다을해아독])/;
const YOUNG_TITLE = ['바탕 기질', '공부하고 노는 방식', '친구와 가족', '용돈과 물건', '쉬는 방법', '지금 대운과 올해 흐름'], ADULT_TITLE = ['바탕 기질', '일하는 방식', '관계', '돈 다루는 습관', '쉬는 방법', '지금 대운과 올해 흐름'];
for (let i = 0; i < 4000; i++) {
  const age = 3 + rnd(16), r = make(i % 5 === 0), q = readSaju(r, { year: 2026, month: 1 + rnd(12), day: 1 + rnd(28), age }), old = readSaju(r, { ...NOW, age: 40 });
  assert.equal(q.headline, old.headline); assert.deepEqual(q.sections.map(s => s.title), YOUNG_TITLE); assert.deepEqual(old.sections.map(s => s.title), ADULT_TITLE);
  for (const s of q.sections) { assert.ok(!ADULT.test(s.text), s.text); assert.equal(/^아이(는|에게) /.test(s.text), age <= 11 && (s.id !== 'flow' || / 때로 봅니다/.test(s.text)), s.text); }
}
{ const r = computeSaju({ year: 2014, month: 7, day: 9, hour: 9, gender: 'M' }), title = w => readSaju(r, w).sections[1].title, kid = w => readSaju(r, w).sections[0].text.startsWith('아이는 ');
  for (const [w, s] of [[{ year: 2025 }, 'child'], [{ year: 2026 }, 'teen'], [{ year: 2032 }, 'teen'], [{ year: 2033 }, 'adult'], [{ age: 11 }, 'child'], [{ age: 12 }, 'teen'], [{ age: 18, year: 2050 }, 'teen'], [{ age: 19, untilAge: 7 }, 'adult'], [{ untilAge: 7, year: 2050 }, 'child'], [{}, 'adult'], [undefined, 'adult'], [null, 'adult']]) { assert.equal(stageOf(r, w ?? {}), s); assert.equal(title(w), s === 'adult' ? '일하는 방식' : '공부하고 노는 방식'); assert.equal(kid(w), s === 'child'); } }
{ const kid = { year: 2023, month: 1, day: 1 }, birth = { year: 2014, month: 7, day: 9, hour: 9 }, flow = gender => readSaju(computeSaju({ ...birth, gender }), kid).sections.at(-1).text; // 첫 대운 전에도 앞말을 붙이고, 대운을 세지 않으면 붙이지 않는다
  assert.ok(flow('M').startsWith('아이에게 지금은 ')); assert.ok(!flow(null).startsWith('아이')); }
// 바꾼 문장은 바꾸기 전 문장과 결이 같아야 앞뒤가 맞는다
const pairs = (y, o, path) => { if (typeof y === 'string') { if (o !== undefined) assert.deepEqual(parseLine(y).axes, parseLine(o).axes, path + y); } else for (const k in y) pairs(y[k], o?.[k], path + k + ' '); };
for (const k in T.YOUNG) if (k !== 'TITLE') { for (const j in T.YOUNG[k]) assert.ok(T[k][j] !== undefined, k + j); pairs(T.YOUNG[k], T[k], k + ' '); }
{ const saved = JSON.parse(readFileSync(new URL('./saju_fixtures/adult_reading.json', import.meta.url))).hashes, hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);
  const now = saved.map((_, b) => hash(Array.from({ length: 20 }, (_, k) => { const i = b * 20 + k; return readSaju(computeSaju({ year: 1950 + i * 7 % 58, month: 1 + i * 5 % 12, day: 1 + i * 11 % 28, hour: i % 5 ? i * 13 % 24 : null, minute: i % 60, gender: i % 7 ? 'MF'[i % 2] : null, longitude: 127 }), [{ year: 2026, month: 1 + i % 12, day: 1 + i % 28 }, { year: 2030, month: 1 + i % 12 }, undefined][i % 3]); })));
  if (process.argv.includes('--accept')) { writeFileSync(new URL('./saju_fixtures/adult_reading.json', import.meta.url), JSON.stringify({ ...JSON.parse(readFileSync(new URL('./saju_fixtures/adult_reading.json', import.meta.url))), hashes: now }, null, 1) + '\n'); console.log('어른 글 지문을 새로 찍음'); process.exit(0); }
  assert.equal(saved.length, 60); assert.deepEqual(now, saved); console.log(`어른 글 ${saved.length * 20}명 그대로(2026-12-26에 문장을 다듬고 새로 뜬 지문)`); }
console.log('saju_reading 통과', Math.round(spent) + 'ms');
