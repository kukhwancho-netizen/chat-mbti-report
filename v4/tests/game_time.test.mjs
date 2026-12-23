// 태어난 시각 보정의 기본은 「경도만」이다. 기대값은 엔진 출력이 아니라 손계산(동경 135도와의 차이 1도에 4분)으로 적는다.
// 실행: node --test v4/tests/game_time.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeSaju } from '../engine/saju.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('화면이 computeSaju를 부르는 곳은 모두 trueSolarTime: false 다', () => {
  for (const f of ['game/intake.js', 'game/flat.js', 'game/main.js']) {
    const src = readFileSync(join(root, f), 'utf8'), n = (src.match(/computeSaju\(/g) || []).length;
    assert.ok(n >= 1, `${f}에 computeSaju 호출이 없다`);
    assert.ok(!/trueSolarTime:\s*(true|!!)/.test(src), `${f}가 계절별 해시계 차이까지 넣는다`);
    assert.ok(/trueSolarTime:\s*false/.test(src), `${f}에 trueSolarTime: false 가 없다`);
  }
});

test('1990-05-15 15:20 부산은 경도만 보정하면 14:56, 미시다', () => {
  const lon = 129.08, shift = (lon - 135) * 4;            // -23.68분
  const total = 15 * 60 + 20 + shift, hh = Math.floor(total / 60), mm = Math.floor(total % 60); // 14:56
  assert.equal(`${hh}:${String(mm).padStart(2, '0')}`, '14:56');
  const r = computeSaju({ calendar: 'solar', leapMonth: false, year: 1990, month: 5, day: 15, hour: 15, minute: 20, gender: 'F', longitude: lon, timeZone: 'Asia/Seoul', options: { dayBoundary: '23', trueSolarTime: false } });
  assert.equal(r.usedClock.corrected.slice(11), '14:56');
  assert.equal(r.pillars.hour.branchKo, '미'); // 13시~15시는 미시
});
