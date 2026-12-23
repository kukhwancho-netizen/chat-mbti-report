// 태어난 시각 보정의 기본은 「경도만」이다. 기대값은 엔진 출력이 아니라 손계산(동경 135도와의 차이 1도에 4분)으로 적는다.
// 실행: node --test v4/tests/game_time.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeSaju } from '../engine/saju.js';
import { sajuInput, altKind, dstLine } from '../game/labels.js';
import { STORY, ABROAD } from '../game/story.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('화면이 사주 엔진에 넣는 값은 모두 trueSolarTime: false 다', () => {
  // 3D 화면과 글자 화면은 labels.js의 sajuInput 한 곳을 거치고, 시험용 예시는 main.js에 따로 있다
  for (const f of ['game/intake.js', 'game/flat.js']) { const src = readFileSync(join(root, f), 'utf8'); assert.ok(/computeSaju\(sajuInput\(a\)\)|const input = sajuInput\(a\)/.test(src), `${f}가 sajuInput을 거치지 않는다`); assert.ok(!/trueSolarTime/.test(src), `${f}가 보정 방식을 따로 정한다`); }
  for (const f of ['game/labels.js', 'game/main.js']) { const src = readFileSync(join(root, f), 'utf8'); assert.ok(!/trueSolarTime:\s*(true|!!)/.test(src), `${f}가 계절별 해시계 차이까지 넣는다`); assert.ok(/trueSolarTime:\s*false/.test(src), `${f}에 trueSolarTime: false 가 없다`); }
});

test('태어난 곳에 따라 넣는 값: 나라 안, 모름, 나라 밖 도시, 나라 밖인데 모름', () => {
  const b = { calendar: 'solar', leap: false, year: 1987, month: 7, day: 28, hour: 5, minute: 30, timeUnknown: false, gender: 'F' };
  const home = sajuInput({ ...b, place: { name: '부산', lon: 129.08, lat: 35.18 } }); assert.equal(home.longitude, 129.08); assert.equal(home.timeZone, 'Asia/Seoul'); assert.equal(home.options.placeTime, undefined);
  const unk = sajuInput({ ...b, place: null }); assert.equal(unk.longitude, null); assert.equal(unk.timeZone, 'Asia/Seoul');
  const ny = sajuInput({ ...b, place: { name: '뉴욕', lon: -74.01, lat: null, tz: 'America/New_York', abroad: true } }); assert.equal(ny.longitude, -74.01); assert.equal(ny.timeZone, 'America/New_York');
  const far = sajuInput({ ...b, place: { name: '나라 밖', lon: null, lat: null, tz: null, abroad: true } }); assert.equal(far.longitude, null); assert.equal(far.options.placeTime, false); assert.notEqual(far.timeZone, 'Asia/Seoul');
  // 손계산: 1987-07-28은 한국 서머타임 때다. 곳을 모르면 5:30 - 1시간 - 32분(서울, (126.98-135)*4) = 3:58 인시. 나라 밖인데 모르면 시계 그대로 5:30 묘시.
  const r1 = computeSaju(unk), r2 = computeSaju(far), r3 = computeSaju(ny);
  assert.equal(r1.pillars.hour.branchKo, '인'); assert.equal(r1.method.usedLongitude, 126.98); assert.equal(r1.method.dst, true);
  assert.equal(r2.pillars.hour.branchKo, '묘'); assert.equal(r2.method.usedLongitude, null); assert.equal(r2.method.dst, false);
  assert.ok(r3.ok); assert.equal(r3.method.timeZone, 'America/New_York');
  assert.equal(dstLine({ ...b }, r1), '서머타임이 있던 때라 오전 5시 30분을 오전 4시 30분으로 읽었습니다.'); assert.equal(dstLine({ ...b }, r2), '');
  for (const [n, lon, tz] of ABROAD) { const r = computeSaju(sajuInput({ ...b, place: { name: n, lon, lat: null, tz, abroad: true } })); assert.ok(r.ok, `${n}(${tz})에서 셈이 안 된다`); }
});

test('달리 읽힐 수 있을 때 하는 말의 갈래: 시각을 모르면 「문턱」이라 하지 않는다', () => {
  const b = { calendar: 'solar', leap: false, year: 1987, month: 7, day: 28, hour: 5, minute: 30, timeUnknown: true, gender: 'F', place: null };
  const r = computeSaju(sajuInput(b)); assert.ok(r.alternatives.length >= 1); assert.equal(altKind(r), 'unknown'); assert.ok(!/문턱/.test(STORY.alt.unknown));
  assert.equal(altKind(computeSaju(sajuInput({ ...b, timeUnknown: false, hour: 14, minute: 0 }))), 'school'); // 시계 그대로면 미시, 보정하면 오시
  assert.equal(altKind(computeSaju(sajuInput({ ...b, timeUnknown: false, hour: 15, minute: 0 }))), null); // 어느 쪽이든 미시
});

test('1990-05-15 15:20 부산은 경도만 보정하면 14:56, 미시다', () => {
  const lon = 129.08, shift = (lon - 135) * 4;            // -23.68분
  const total = 15 * 60 + 20 + shift, hh = Math.floor(total / 60), mm = Math.floor(total % 60); // 14:56
  assert.equal(`${hh}:${String(mm).padStart(2, '0')}`, '14:56');
  const r = computeSaju({ calendar: 'solar', leapMonth: false, year: 1990, month: 5, day: 15, hour: 15, minute: 20, gender: 'F', longitude: lon, timeZone: 'Asia/Seoul', options: { dayBoundary: '23', trueSolarTime: false } });
  assert.equal(r.usedClock.corrected.slice(11), '14:56');
  assert.equal(r.pillars.hour.branchKo, '미'); // 13시~15시는 미시
});
