// 규격 모양 확인. 실행: node v4/tests/saju_smoke.mjs
import assert from 'node:assert/strict';
import { computeSaju, readSaju, packBundle } from '../engine/saju.js';
const r = computeSaju({ calendar: 'solar', year: 1990, month: 5, day: 15, hour: 14, minute: 30, gender: 'M', longitude: 126.98 });
for (const k of ['ok', 'input', 'method', 'solarDate', 'lunarDate', 'usedClock', 'pillars', 'elements', 'dayMaster', 'strength', 'favorable', 'interactions', 'stars', 'gongmang', 'luck', 'years', 'uncertainty', 'alternatives']) assert.ok(k in r, k);
assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
const read = readSaju(r, { year: 2026, month: 12 });
assert.ok(read.headline && read.sections.length >= 6 && read.sections.every(s => s.id && s.title && s.text && s.basis.length));
assert.equal(packBundle(r).length, 8);
const u = computeSaju({ year: 1990, month: 5, day: 15, gender: 'F' });
assert.equal(u.pillars.hour, null); assert.equal(packBundle(u).length, 6); assert.ok(u.uncertainty.some(x => x.code === 'hour_unknown'));
for (const [input, code] of [[{ year: 2023, month: 2, day: 30 }, 'invalid_date'], [{ calendar: 'lunar', leapMonth: true, year: 2024, month: 2, day: 1 }, 'invalid_leap_month'], [{ year: 1899, month: 12, day: 31 }, 'out_of_range'], [{ year: 2000, month: 1, day: 1, timeZone: 'No/Where' }, 'data_missing']]) assert.equal(computeSaju(input).code, code);
console.log('saju_smoke 통과');
