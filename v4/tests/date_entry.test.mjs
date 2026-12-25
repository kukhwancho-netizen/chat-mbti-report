// 숫자로 적는 칸: 빈칸은 잘라 주고, 소수점·오지 않은 날·범위 밖·없는 윤달은 그 자리에서 까닭을 말한다
import test from 'node:test';
import assert from 'node:assert/strict';
import * as saju from '../engine/saju.js';
import { whole, dateFault } from '../game/labels.js';
const now = new Date(2026, 11, 26), f = (y, m, d, cal = 'solar') => dateFault(saju, y, m, d, cal, now);
test('적은 숫자 읽기', () => { assert.equal(whole(' 1990 '), 1990); for (const v of ['1990.5', '', ' ', '19a0', '-3', null]) assert.ok(Number.isNaN(whole(v)), String(v)); });
test('되는 날은 막지 않는다', () => { for (const a of [[1950, 1, 1], [2020, 12, 31], [2000, 2, 29], [1990, 5, 15, 'lunar'], [1990, 5, 10, 'leap'], [1949, 12, 1, 'lunar']]) assert.equal(f(...a), '', a.join()); });
test('안 되는 날은 저마다 다른 까닭을 말한다', () => {
  assert.match(f(2030, 1, 1), /아직 오지 않은/); assert.match(f(2026, 12, 27), /아직 오지 않은/); assert.match(f(2024, 3, 1), /2020 사이/); assert.match(f(1930, 3, 1), /1950부터/);
  assert.match(f(1990, 13, 1), /달은/); assert.match(f(2001, 2, 29), /없는 날/); assert.match(f(NaN, 1, 1), /숫자로만/);
  assert.match(f(1990, 2, 5, 'leap'), /윤2월이 없습니다.*윤5월/); assert.match(f(1991, 2, 5, 'leap'), /윤달이 없습니다/); assert.ok(f(1949, 1, 5, 'lunar')); assert.ok(f(1990, 1, 0));
});
