// 태어난 시각 보정의 기본은 「경도만」이다. 기대값은 엔진 출력이 아니라 손계산(동경 135도와의 차이 1도에 4분)으로 적는다.
// 실행: node --test v4/tests/game_time.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeSaju } from '../engine/saju.js';
import { sajuInput, altKind, dstLine, askedRange, recallCompare, roadSteps, roadNote } from '../game/labels.js';
import * as SAJU from '../engine/saju.js';
import * as PERSONA from '../engine/persona.js';
import { PLANS } from '../engine/scenes.js';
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

test('서머타임으로 한 시간을 빼서 날이 넘어가면 「전날」이라고 적는다', () => {
  const dst = { method: { dst: true } };
  assert.equal(dstLine({ hour: 0, minute: 30 }, dst), '서머타임이 있던 때라 오전 12시 30분을 전날 오후 11시 30분으로 읽었습니다.');
  assert.equal(dstLine({ hour: 1, minute: 0 }, dst), '서머타임이 있던 때라 오전 1시를 오전 12시로 읽었습니다.');
});

test('기억을 물은 나이의 끝은 한 곳에서 세고, 13세 이후의 기억 대조가 다시 셈해도 남는다', () => {
  // 손으로 센 값: 지름길의 우물은 3~12, 13~19, 20~29, 30~39(서른아홉 살이면 넷째에서 끝)
  let s = PERSONA.createSession({ seed: 3, plan: PLANS.short, untilAge: 39 }), sc;
  while ((sc = PERSONA.nextScene(s))) { if (sc.kind === 'recall') { let it; while ((it = PERSONA.nextItem(s, sc.id))) s = PERSONA.answerItem(s, sc.id, it.id, it.memory ? (it.memory.ages[0] === 20 ? [{ kind: 'turn', ageFrom: 21, ageTo: 22 }] : 'skip') : it.answers[0].id); } else s = PERSONA.applyChoice(s, sc.id, sc.choices[0].id); }
  const mem = PERSONA.memories(s); assert.deepEqual(askedRange(mem), { from: 3, to: 39 }); assert.deepEqual(askedRange([]), { from: 3, to: 12 }); assert.deepEqual(askedRange(null), { from: 3, to: 12 });
  const saju = computeSaju(sajuInput({ calendar: 'solar', leap: false, year: 1987, month: 7, day: 28, hour: 5, minute: 30, timeUnknown: false, gender: 'F', place: null })); assert.equal(saju.ok, true);
  const fc = SAJU.forecastPeriods(saju, { untilAge: 39 }), c = recallCompare({ saju: SAJU }, fc, mem, 39);
  assert.equal(c.asked.to, 39); assert.equal(c.answered, true); assert.equal(c.later.length, fc.filter((f) => f.ageFrom > 39).length);
  assert.ok(c.items.some((i) => i.ageFrom > 12), '13세 이후 대목이 없다'); assert.ok(c.items.some((i) => (i.memories || []).some((m) => m.ageFrom === 21)), '스물한 살 기억이 대조에 없다');
  // 우물을 하나 연 뒤에도 같다
  const s2 = PERSONA.openWell(s, PERSONA.WELLS[0].id), c2 = recallCompare({ saju: SAJU }, fc, PERSONA.memories(s2), 39); assert.deepEqual(c2.asked, c.asked); assert.equal(c2.items.length, c.items.length);
  // 견주기가 실패해도 빈 틀을 돌려준다
  const c3 = recallCompare({ saju: { comparePeriods() { throw new Error('x'); } } }, fc, mem, 39); assert.equal(c3.items.length, 0); assert.equal(c3.asked.to, 39);
});

test('길 고르기의 걸음 수는 진행 표시와 같은 기준으로 plan에서 센다', () => {
  for (const k of ['full', 'short', 'first']) { const s = PERSONA.createSession({ seed: 1, plan: PLANS[k], untilAge: 80 }); assert.equal(roadSteps(PLANS[k]), PERSONA.nextScene(s).total, k); }
  assert.equal(roadSteps(PLANS.full), 28); assert.equal(roadSteps(PLANS.short), 21); // 손으로 센 값: 고장 일곱에 (셋+우물), (둘+우물)
  assert.match(roadNote(PLANS.short), /^21걸음 · \d+분쯤$/); assert.ok(!('note' in STORY.road.full) && !('note' in STORY.road.short));
});
