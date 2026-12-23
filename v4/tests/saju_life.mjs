// 일생의 길 시험: 짚기 규칙, 견주기, 우연 수준 확인. 실행: node v4/tests/saju_life.mjs
// 기본은 표본을 줄여 20초 안에 끝난다. 전체(5,000명, 6,000명×4)는 node v4/tests/saju_life.mjs --full
import assert from 'node:assert/strict';
import { computeSaju, forecastPeriods, comparePeriods } from '../engine/saju.js';
import { placementDistribution, FIRST_AGE } from '../engine/saju-life.js';
let seed = 7; const rnd = n => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return Math.floor(((t ^ t >>> 14) >>> 0) / 4294967296 * n); };
const chart = () => computeSaju({ year: 1950 + rnd(71), month: 1 + rnd(12), day: 1 + rnd(28), hour: rnd(8) ? rnd(24) : null, gender: 'MF'[rnd(2)] });

const chartFixed = () => computeSaju({ year: 1985, month: 3, day: 20, hour: 8, gender: 'F' });
// 1. 짚는 규칙
let years = 0, lived = 0, none = 0; const FULL = process.argv.includes('--full'), N = FULL ? 5000 : 800;
for (let i = 0; i < N; i++) {
  const r = chart(), untilAge = 10 + rnd(80), f = forecastPeriods(r, { untilAge }), sum = f.reduce((s, p) => s + p.ageTo - p.ageFrom + 1, 0);
  assert.ok(sum <= untilAge / 3, `${sum}/${untilAge}`); years += sum; lived += untilAge; if (!f.length) none++;
  f.forEach((p, n) => { assert.ok(p.ageFrom >= FIRST_AGE && p.ageTo <= untilAge && p.basis.length && p.line && p.theme); if (n) assert.ok(p.ageFrom > f[n - 1].ageTo + 1); assert.equal(p.yearFrom, r.solarDate.year + p.ageFrom); });
  assert.deepEqual(forecastPeriods(r, { untilAge }), f);
}
console.log(`짚은 햇수는 산 세월의 ${(years / lived * 100).toFixed(1)}%, 하나도 못 짚은 경우 ${none}/${N}`);

// 2. 확률 계산을 모든 배치를 직접 늘어놓은 값과 견준다
function brute(lengths, spans, lo, hi) {
  const cnt = {}; let total = 0; const seen = new Set();
  const go = (i, placed) => {
    if (i === lengths.length) { const key = placed.map(p => p.join('-')).sort().join(); if (seen.has(key)) return; seen.add(key); total++; const t = spans.filter(m => placed.some(([a, b]) => a <= m.to && b >= m.from) !== m.quiet).length; cnt[t] = (cnt[t] ?? 0) + 1; return; }
    for (let s = lo; s + lengths[i] - 1 <= hi; s++) { const e = s + lengths[i] - 1; if (placed.every(([a, b]) => s > b + 1 || e < a - 1)) go(i + 1, [...placed, [s, e]]); }
  }; go(0, []); return Array.from({ length: spans.length + 1 }, (_, t) => (cnt[t] ?? 0) / total);
}
for (const [L, M] of [[[2, 2, 1], [[5, 6, false], [8, 11, true], [10, 12, false]]], [[2, 2, 2], [[4, 9, false], [6, 7, false], [15, 15, true], [14, 18, false]]], [[1], [[4, 4, false]]]]) {
  const spans = M.map(([from, to, quiet]) => ({ from, to, quiet })), a = placementDistribution(L, spans, 4, 20), b = brute(L, spans, 4, 20);
  a.forEach((p, t) => assert.ok(Math.abs(p - b[t]) < 1e-12));
}
// 견주기가 내주는 어울린 수·우연 기대·확률도 시험 쪽에서 따로 세어 견준다
const fits = (periods, mem, last) => mem.filter(m => { const from = Math.max(FIRST_AGE, m.ageFrom), to = Math.min(last, m.ageTo); return periods.some(([a, b]) => a <= to && b >= from) !== (m.kind === 'none'); }).length;
let checked = 0;
for (let i = 0; i < 400 && checked < 60; i++) {
  const untilAge = 14 + rnd(14), f = forecastPeriods(chart(), { untilAge }).slice(0, 3), mem = Array.from({ length: 3 + rnd(3) }, (_, k) => { const a = FIRST_AGE + rnd(untilAge - FIRST_AGE); return { kind: k ? ['move', 'win', 'none'][rnd(3)] : 'move', ageFrom: a, ageTo: Math.min(untilAge, a + rnd(3)) }; });
  if (!f.length) continue; checked++;
  const q = comparePeriods(f, mem, { untilAge }), agree = fits(f.map(p => [p.ageFrom, p.ageTo]), mem, untilAge);
  const b = brute(f.map(p => p.ageTo - p.ageFrom + 1), mem.map(m => ({ from: m.ageFrom, to: m.ageTo, quiet: m.kind === 'none' })), FIRST_AGE, untilAge);
  assert.equal(q.agree, agree); assert.ok(Math.abs(q.expected - b.reduce((t, p, n) => t + p * n, 0)) <= .00501); assert.ok(Math.abs(q.chance - b.slice(agree).reduce((x, y) => x + y, 0)) <= .0000501);
}
assert.equal(checked, 60);
console.log('확률 계산이 모든 배치를 늘어놓은 값과 같음, 견주기 결과 60건도 따로 센 값과 같음');

// 3. 무작위 명식 × 무작위 기억이면 우연 수준이어야 한다
// 우연 기대는 엔진 값을 쓰지 않고, 같은 길이의 시기를 시험 쪽에서 아무 데나 놓아 본 평균으로 잰다
const DRAWS = 4;
function scatter(lengths, lo, hi) { for (;;) { const out = []; for (const L of lengths) { const s = lo + rnd(hi - L + 2 - lo), e = s + L - 1; if (out.some(([a, b]) => s <= b + 1 && e >= a - 1)) break; out.push([s, e]); } if (out.length === lengths.length) return out; } }
// 하나라도 겹치면 모두 버리고 처음부터 다시 뽑으므로 가능한 배치가 저마다 같은 확률로 나온다. 작은 경우를 다 늘어놓아 확인한다.
{
  const seen = new Map(), draws = 120000; for (let i = 0; i < draws; i++) { const k = scatter([2, 2, 1], 4, 12).map(p => p.join('-')).sort().join(); seen.set(k, (seen.get(k) ?? 0) + 1); }
  let all = 0; for (let a = 4; a <= 11; a++) for (let b = a + 3; b <= 11; b++) for (let c = 4; c <= 12; c++) if ([a, b].every(s => c > s + 2 || c < s - 1)) all++;
  const want = draws / all, chi = [...seen.values()].reduce((t, n) => t + (n - want) ** 2 / want, 0);
  assert.equal(seen.size, all); assert.ok(chi < all - 1 + 4 * Math.sqrt(2 * (all - 1)), `고르지 않다 ${chi}`);
  console.log(`아무 데나 놓기: 가능한 배치 ${all}가지가 고르게 나옴(카이제곱 ${chi.toFixed(1)}, 자유도 ${all - 1})`);
}
const kinds = ['move', 'illness', 'bond', 'parting', 'win', 'turn', 'none'];
const cases = {
  '고르게 흩어진 기억': u => FIRST_AGE + rnd(u - FIRST_AGE + 1),
  '15~35살에 몰린 기억': u => Math.min(u, 15 + rnd(21)),
  '어린 때 몰린 기억': u => Math.min(u, FIRST_AGE + rnd(12)),
  '최근에 몰린 기억': u => Math.max(FIRST_AGE, u - rnd(12))
};
for (const [name, pick] of Object.entries(cases)) {
  const n = FULL ? 6000 : 700; let c = 0, le05 = 0, le10 = 0, le30 = 0, ag = 0, ex = 0, own = 0;
  for (let i = 0; i < n; i++) {
    const r = chart(), untilAge = 20 + rnd(60), mem = Array.from({ length: 3 + rnd(6) }, () => { const a = pick(untilAge), w = rnd(4); return { kind: kinds[rnd(7)], ageFrom: a, ageTo: Math.min(untilAge, a + w) }; });
    const f = forecastPeriods(r, { untilAge }), q = comparePeriods(f, mem, { untilAge }); if (q.chance === null) continue;
    for (let k = 0; k < DRAWS; k++) own += fits(scatter(f.map(p => p.ageTo - p.ageFrom + 1), FIRST_AGE, untilAge), mem, untilAge) / DRAWS;
    c++; ag += q.agree; ex += q.expected; if (q.chance <= .05) le05++; if (q.chance <= .1) le10++; if (q.chance <= .3) le30++;
  }
  console.log(`${name}: ${c}건, 어울린 수 실제 ${(ag / c).toFixed(3)} 아무 데나 놓아 본 평균 ${(own / c).toFixed(3)} (엔진이 셈한 기대 ${(ex / c).toFixed(3)}), chance≤5% ${(le05 / c * 100).toFixed(2)}%, ≤10% ${(le10 / c * 100).toFixed(2)}%, ≤30% ${(le30 / c * 100).toFixed(2)}%`);
  assert.ok(le05 / c < 0.06 && le10 / c < 0.115, name); assert.ok((ag - own) / own < 0.03, name + ' 유리하게 기울었다'); assert.ok(Math.abs(ex - own) / own < 0.015, name + ' 기대값 계산이 다르다');
}
assert.deepEqual(forecastPeriods(chartFixed(), { untilAge: 41, memories: [{ kind: 'win', ageFrom: 20, ageTo: 20 }] }), forecastPeriods(chartFixed(), { untilAge: 41 }));
// 4. 모자란 기억, 모름, 앞날
const r = computeSaju({ year: 1985, month: 3, day: 20, hour: 8, gender: 'F' }), f = forecastPeriods(r, { untilAge: 41 });
const few = comparePeriods(f, [{ kind: 'move', ageFrom: 9, ageTo: 10 }], { untilAge: 41 }); assert.equal(few.chance, null); assert.match(few.text, /모이지 않았/);
assert.equal(comparePeriods(f, [{ kind: 'win', ageFrom: 60, ageTo: 61 }], { untilAge: 41 }).compared, 0);
assert.ok(comparePeriods(f, [{ kind: 'unknown', ageFrom: 4, ageTo: 41 }], { untilAge: 41 }).items.every(i => i.type === 'unknown'));
assert.deepEqual(forecastPeriods(r, {}), []); assert.deepEqual(forecastPeriods({ ok: false }, { untilAge: 30 }), []); assert.ok(comparePeriods(null, null).text);
let t = performance.now(); for (let i = 0; i < 100; i++) comparePeriods(forecastPeriods(r, { untilAge: 90 }), Array.from({ length: 14 }, (_, k) => ({ kind: 'move', ageFrom: 5 + k * 6, ageTo: 7 + k * 6 })), { untilAge: 90 });
console.log(`짚기+견주기 평균 ${((performance.now() - t) / 100).toFixed(2)}ms`); console.log(f, comparePeriods(f, [{ kind: 'move', ageFrom: 9, ageTo: 10 }, { kind: 'win', ageFrom: 19, ageTo: 20 }, { kind: 'none', ageFrom: 30, ageTo: 33 }], { untilAge: 41 }).text);
console.log('saju_life 통과');
