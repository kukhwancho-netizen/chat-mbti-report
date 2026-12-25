// 계산 정확도 시험. 기대값은 모두 바깥 자료(saju_fixtures)나 전통 표에서 가져온다.
// 실행: node v4/tests/saju_accuracy.mjs
// 태어난 해를 1950~2020년만 받게 되면서(2026-12-23) 정리한 시험. 남긴 시험의 기대값은 바꾸지 않았다.
//  - 지움: 홍콩천문대 2051~2100년 음력(그 음력 표를 없앰), 1908·1910·1948년의 옛 시계, 1911년까지 UTC+8로 본 음력 대조
//  - 범위 밖 날짜를 쓰던 규칙 시험(자시 경계, 대운, 윤달 없음)은 범위 안의 날짜로 바꾸고 기대값을 바깥 자료에서 새로 가져왔다
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as cal from '../engine/saju-calendar.js';
import * as ch from '../engine/saju-chart.js';
import { computeSaju, monthLuck, TERM_ERROR, termErrorSec, INPUT_ERROR_SEC } from '../engine/saju.js';
import { deltaT, computeMonths } from '../engine/data/build-tables.mjs';

const load = f => JSON.parse(readFileSync(new URL(`./saju_fixtures/${f}.json`, import.meta.url), 'utf8')).rows;
let passed = 0; const failed = [];
const test = (name, fn) => { try { const note = fn(); passed++; console.log(`  통과 ${name}${note ? ` — ${note}` : ''}`); } catch (e) { failed.push(name); console.log(`  실패 ${name}\n    ${String(e.message).split('\n').slice(0, 6).join('\n    ')}`); } };
const names = r => ch.PILLARS.map(p => r.pillars[p]?.name ?? null).join(' ');
const BORN = y => y >= 1950 && y <= 2020;
const S = o => { const r = computeSaju(o); assert.ok(r.ok, r.message); return r; };
const kst = (y, mo, d, h, mi) => ({ year: y, month: mo, day: d, hour: h, minute: mi });
const fromWall = sec => { const o = cal.unwall(sec); return kst(o.year, o.month, o.day, o.hour, o.minute); };

const json = f => JSON.parse(readFileSync(new URL(`./saju_fixtures/${f}`, import.meta.url), 'utf8'));
function dice(seed) { return n => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return Math.floor(((t ^ t >>> 14) >>> 0) / 4294967296 * n); }; }

console.log('절기');
const terms = load('kasi_terms');
test('천문연구원 절기 시각과 40초(반올림 30초 포함) 안', () => {
  let max = 0, n = 0, same = 0, sum = 0;
  for (const [y, rows] of terms) rows.forEach((r, i) => { const d = cal.termUtc(y, i) + 32400 - cal.wall(y, ...r); max = Math.max(max, Math.abs(d)); sum += d; n++; if (Math.round(d / 60) === 0) same++; });
  assert.ok(max <= 40, `최대 ${max}초`); return `${n}건, 최대 ${max}초, 평균 ${(sum / n).toFixed(1)}초, 분 단위까지 같은 것 ${same}건`;
});
test('그 가운데 태어난 해 범위(2004~2017년)', () => {
  let max = 0, n = 0, same = 0, sum = 0;
  for (const [y, rows] of terms) if (BORN(y)) rows.forEach((r, i) => { const d = cal.termUtc(y, i) + 32400 - cal.wall(y, ...r); max = Math.max(max, Math.abs(d)); sum += d; n++; if (Math.round(d / 60) === 0) same++; });
  assert.ok(max <= 40); return `${n}건, 최대 ${max}초, 평균 ${(sum / n).toFixed(1)}초, 분 단위까지 같은 것 ${same}건`;
});
test('JPL Horizons 태양 황경과 1949~2100년 대조', () => {
  let max = 0, n = 0, born = 0, bornMax = 0;
  for (const [y, i, jd, lon] of load('jpl_sun')) {
    const err = ((lon - (285 + 15 * i) % 360 + 540) % 360 - 180) * 365.2422 / 360 * 86400; // 물어본 시각의 어긋남(초)
    const year = 2000 + (jd - 2451544.5) / 365.2425, ours = cal.termUtc(y, i) + deltaT(year), exact = (jd - 2440587.5) * 86400 - err;
    max = Math.max(max, Math.abs(ours - exact)); n++; if (BORN(y)) { born++; bornMax = Math.max(bornMax, Math.abs(ours - exact)); }
  }
  assert.ok(max < 5, `최대 ${max}초`); return `${n}건, 최대 ${max.toFixed(1)}초(역학시 기준, ΔT 제외). 1950~2020년만 보면 ${born}건, 최대 ${bornMax.toFixed(1)}초`;
});

console.log('음력');
const starts = load('kasi_month_starts'), toJ = s => s.length === 8 ? cal.jdn(+s.slice(0, 4), +s.slice(4, 6), +s.slice(6)) : cal.jdn(...s.split('-').map(Number));
test('천문연구원 1949~2020년 모든 달 초하루·그믐·윤달·일진', () => {
  for (const [d, y, m, leap, days, iljin] of starts) {
    const j = toJ(d);
    assert.deepEqual(cal.lunarFromJdn(j), { year: y, month: m, day: 1, leap: !!leap }, d);
    assert.deepEqual(cal.lunarFromJdn(j + days - 1), { year: y, month: m, day: days, leap: !!leap }, d);
    assert.equal(cal.lunarToJdn(y, m, days, !!leap).jdn, j + days - 1); assert.ok(cal.lunarToJdn(y, m, days + 1, !!leap).error);
    assert.equal(ch.gzKo(ch.mod(j + 49, 60)), iljin, d);
  } return `${starts.length}달`;
});
test('천문 계산(독립 경로)과 천문연구원 자료가 같은가', () => {
  const calc = new Map(computeMonths(cal.termUtc, 1950, 2020).map(m => [m[0], m]));
  const rows = starts.filter(x => x[1] >= 1950), off = rows.filter(([d, y, m, leap, n]) => { const c = calc.get(toJ(d)); return !c || c[1] !== y || c[2] !== m || c[3] !== !!leap || c[4] !== n; });
  assert.deepEqual(off, []); return `${rows.length}달, 어긋남 0`;
});
test('천문연구원 날짜별 조회: 음력·세차·일진', () => {
  const rows = load('kasi_days');
  for (const [d, y, m, day, leap, yg, , dg] of rows) { const j = toJ(d); assert.deepEqual(cal.lunarFromJdn(j), { year: y, month: m, day, leap }, d); assert.equal(ch.gzKo(ch.yearGz(y)), yg); assert.equal(ch.gzKo(ch.mod(j + 49, 60)), dg); }
  return `${rows.length}건`;
});
test('음력으로 넣은 결과와 양력으로 넣은 결과가 같다(윤달 포함)', () => {
  for (const [d, y, m, day, leap] of load('kasi_days')) {
    const [sy, sm, sd] = d.split('-').map(Number), a = S({ year: sy, month: sm, day: sd, hour: 9, gender: 'F' }), b = S({ calendar: 'lunar', leapMonth: leap, year: y, month: m, day, hour: 9, gender: 'F' });
    assert.equal(names(a), names(b)); assert.deepEqual(a.solarDate, b.solarDate);
  }
});
test('받는 날이 모두 음력으로 바뀌고 되돌아온다', () => {
  let n = 0;
  for (let j = cal.jdn(1950, 1, 1); j <= cal.jdn(2021, 2, 11); j++, n++) { const l = cal.lunarFromJdn(j); assert.equal(cal.lunarToJdn(l.year, l.month, l.day, l.leap).jdn, j); }
  return `${n}일`;
});
test('받는 범위의 양 끝과 바로 밖(양력·음력·윤달)', () => {
  // 짝이 되는 날짜는 천문연구원 초하루 자료에서 셈했다: 음력 1949년 11월 1일 = 1949-12-20, 12월 1일 = 1950-01-18,
  // 1950년 1월 1일 = 1950-02-17, 2020년 11월 1일 = 2020-12-15(29일까지), 12월 1일 = 2021-01-13(30일까지), 윤4월 1일 = 2020-05-23(29일까지)
  const sol = (year, month, day) => computeSaju({ year, month, day, hour: 12, gender: 'F' }), lun = (year, month, day, leapMonth = false) => computeSaju({ calendar: 'lunar', leapMonth, year, month, day, hour: 12, gender: 'F' });
  const ok = (r, iso, label) => { assert.ok(r.ok, r.message); assert.equal(r.solarDate.iso, iso); assert.equal(r.lunarDate.label, '음력 ' + label); assert.ok(r.pillars.year.name && r.luck.cycles.length === 10 && r.years.length === 101); };
  const out = r => { assert.equal(r.code, 'out_of_range'); assert.match(r.message, /1950년부터 2020년/); };
  ok(sol(1950, 1, 1), '1950-01-01', '1949년 11월 13일'); ok(lun(1949, 11, 13), '1950-01-01', '1949년 11월 13일'); ok(lun(1949, 12, 30), '1950-02-16', '1949년 12월 30일'); ok(lun(1950, 1, 1), '1950-02-17', '1950년 1월 1일');
  ok(sol(2020, 12, 31), '2020-12-31', '2020년 11월 17일'); ok(lun(2020, 11, 18), '2021-01-01', '2020년 11월 18일'); ok(lun(2020, 12, 1), '2021-01-13', '2020년 12월 1일'); ok(lun(2020, 12, 30), '2021-02-11', '2020년 12월 30일');
  ok(lun(2020, 4, 1, true), '2020-05-23', '2020년 윤4월 1일'); ok(lun(2020, 4, 29, true), '2020-06-20', '2020년 윤4월 29일'); assert.equal(lun(2020, 4, 30, true).code, 'invalid_date'); assert.equal(lun(1950, 5, 1, true).code, 'invalid_leap_month');
  for (const r of [sol(1949, 12, 31), lun(1949, 11, 12), lun(1949, 7, 1, true), lun(1948, 12, 1), sol(2021, 1, 1), sol(2021, 2, 11), lun(2021, 1, 1), sol(2100, 1, 1), sol(1900, 1, 1)]) out(r);
  assert.match(sol(2021, 1, 20).message, /음력 날짜로/); assert.doesNotMatch(sol(2021, 2, 12).message, /음력 날짜로/);
  // 입춘(2021-02-03 23:59, 천문연구원) 앞뒤: 음력 2020년 12월 22일은 신축년이다
  assert.equal(lun(2020, 12, 21).pillars.year.name, '경자'); assert.equal(lun(2020, 12, 23).pillars.year.name, '신축');
});
test('대운·세운·월운은 태어난 해 제한을 받지 않는다', () => {
  const r = S({ year: 2020, month: 12, day: 31, hour: 12, gender: 'M' }); assert.ok(r.luck.cycles.at(-1).startYear > 2100); assert.equal(r.years.at(-1).year, 2120); assert.equal(monthLuck(r, 2100).length, 12);
});

console.log('년주·월주와 절입');
// 월건은 천문연구원이 음력 달마다 적은 간지다. 절기로 나눈 같은 번호의 달과 간지가 같다.
test('절입 5분 전·5분 뒤의 년주와 월주(천문연구원 시각과 간지)', () => {
  const wolgeon = {}, secha = {}; for (const [, y, m, , leap, yg, mg] of load('kasi_days')) { secha[y] = yg; if (!leap) wolgeon[`${y}-${m}`] = mg; }
  const FIRST = { 갑: '병', 기: '병', 을: '무', 경: '무', 병: '경', 신: '경', 정: '임', 임: '임', 무: '갑', 계: '갑' }; // 오호둔: 그해 인월의 천간
  const G = '갑을병정무기경신임계', Z = '인묘진사오미신유술해자축', B60 = '자축인묘진사오미신유술해';
  const yname = y => G[(y + 6) % 10] + B60[(y + 8) % 12], mname = (y, m) => G[(G.indexOf(FIRST[yname(y)[0]]) + m - 1) % 10] + Z[m - 1];
  for (const y in secha) assert.equal(yname(+y), secha[y]); for (const k in wolgeon) { const [y, m] = k.split('-').map(Number); assert.equal(mname(y, m), wolgeon[k], k); }
  let n = 0;
  for (const [y, rows] of terms) if (BORN(y)) rows.forEach((r, i) => {
    if (i % 2) return; const w = cal.wall(y, ...r), before = i === 0 ? [y - 1, 11] : i === 2 ? [y - 1, 12] : [y, i / 2 - 1], after = i === 0 ? [y - 1, 12] : [y, i / 2];
    for (const [sec, [ey, em]] of [[w - 300, before], [w + 300, after]]) { const q = S({ ...fromWall(sec), gender: 'M' }); assert.equal(q.pillars.year.name, yname(ey), `${y} ${i}`); assert.equal(q.pillars.month.name, mname(ey, em), `${y} ${i}`); n++; }
  }); return `${n}건`;
});
test('절입 시각과 (실측 오차+입력 1분) 안이면 두 후보, 밖이면 하나', () => {
  assert.equal(INPUT_ERROR_SEC, 60); assert.deepEqual(TERM_ERROR, [{ to: 2035, sec: 40 }, { to: 2100, sec: 90 }]);
  let two = 0, one = 0;
  for (const [y, rows] of terms) if (BORN(y)) rows.forEach((r, i) => {
    if (i % 2) return; const w = cal.wall(y, ...r);
    for (const d of [-60, 0, 60]) { const q = S(fromWall(w + d)), a = q.alternatives.find(x => x.kinds.includes('term')); assert.ok(a, `${y} ${i} ${d}`); assert.ok(a.changed.includes('month') && a.reason && a.pillars.month.name !== q.pillars.month.name); assert.equal(a.changed.includes('year'), i === 2); two++; }
    for (const d of [-180, 180]) { const q = S(fromWall(w + d)); assert.ok(!q.alternatives.some(x => x.kinds.includes('term'))); assert.ok(q.uncertainty.some(u => u.code === 'near_term')); one++; }
  }); return `두 후보 ${two}건, 하나 ${one}건`;
});
test('시각을 모르고 그날 절입이 있으면 두 후보', () => {
  let n = 0; for (const [y, rows] of terms) if (BORN(y)) rows.forEach((r, i) => { if (i % 2) return; const q = S({ year: y, month: r[0], day: r[1] }); if (r[2] === 0 && r[3] === 0) return; assert.ok(q.alternatives.some(a => a.kinds.includes('term_day') && a.changed.includes('month'))); assert.equal(q.pillars.hour, null); n++; const x = S({ year: y, month: r[0], day: r[1] + 3 }); assert.deepEqual(x.alternatives.flatMap(a => a.changed), ['day']); }); return `${n}일`;
});

console.log('일주·시주와 시계');
test('다섯 일간 무리의 열두 시주(오서둔 표)', () => {
  const T = { 갑: '갑자 을축 병인 정묘 무진 기사 경오 신미 임신 계유 갑술 을해', 을: '병자 정축 무인 기묘 경진 신사 임오 계미 갑신 을유 병술 정해', 병: '무자 기축 경인 신묘 임진 계사 갑오 을미 병신 정유 무술 기해', 정: '경자 신축 임인 계묘 갑진 을사 병오 정미 무신 기유 경술 신해', 무: '임자 계축 갑인 을묘 병진 정사 무오 기미 경신 신유 임술 계해' };
  const pair = { 기: '갑', 경: '을', 신: '병', 임: '정', 계: '무' };
  for (let d = 1; d <= 10; d++) for (let b = 0; b < 12; b++) { const q = S({ year: 2020, month: 3, day: d + 10, hour: b * 2 }); const g = q.pillars.day.stemKo; assert.equal(q.pillars.hour.name, T[pair[g] ?? g].split(' ')[b]); }
});
test('밤 11시·자정 경계, 두 방식', () => {
  // 2020-01-25는 정묘일(천문연구원 2020년 음력 정월 초하루 일진). 시주는 위의 오서둔 표
  const q = (day, h, m, b) => { const r = S({ year: 2020, month: 1, day, hour: h, minute: m, options: { dayBoundary: b, placeTime: false } }); return `${r.pillars.day.name} ${r.pillars.hour.name}`; };
  assert.equal(q(25, 22, 59, '23'), '정묘 신해'); assert.equal(q(25, 23, 0, '23'), '무진 임자'); assert.equal(q(25, 23, 0, '00'), '정묘 임자');
  assert.equal(q(26, 0, 0, '23'), '무진 임자'); assert.equal(q(26, 0, 0, '00'), '무진 임자'); assert.equal(q(26, 0, 59, '00'), '무진 임자'); assert.equal(q(26, 1, 0, '23'), '무진 계축');
  const r = S({ year: 2020, month: 1, day: 25, hour: 23, minute: 30, longitude: 135 }); assert.deepEqual(r.alternatives.find(a => a.kinds.includes('day_boundary')).changed, ['day']);
});
test('IANA Asia/Seoul과 표준시·서머타임 대조', () => {
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  const off = utc => { const p = Object.fromEntries(fmt.formatToParts(new Date(utc * 1000)).map(x => [x.type, +x.value])); return cal.wall(p.year, p.month, p.day, p.hour, p.minute, p.second) - utc; };
  let n = 0; for (const [u] of cal.SEOUL_ZONE.slice(1)) for (const d of [-1, 0, 1]) { assert.equal(cal.seoulOffset(u + d).total, off(u + d), cal.isoMinute(u)); n++; }
  for (let u = cal.wall(1950, 1, 1); u < cal.wall(2100, 12, 31); u += 86400 * 3 + 4321) { assert.equal(cal.seoulOffset(u).total, off(u), cal.isoMinute(u)); n++; } return `${n}시점`;
});
test('서머타임·옛 표준시의 시계 환산', () => {
  const at = (...a) => S({ ...kst(...a), options: { placeTime: false } }).usedClock;
  assert.equal(at(1988, 7, 1, 12, 0).kst, '1988-07-01 11:00'); assert.equal(at(1955, 6, 15, 12, 0).kst, '1955-06-15 11:30'); assert.equal(at(1955, 6, 15, 12, 0).corrected, '1955-06-15 11:00');
  assert.equal(at(1958, 1, 1, 12, 0).kst, '1958-01-01 12:30');
  assert.ok(S(kst(1987, 5, 10, 2, 30)).uncertainty.some(u => u.code === 'clock_gap')); assert.equal(cal.resolveWall(cal.wall(1988, 10, 9, 2, 30), 'Asia/Seoul').list.length, 2);
});
test('경도 보정: 동경 127.5도(표준시 기준선 135도에서 30분)', () => {
  const base = { ...kst(2020, 3, 11, 13, 20), gender: 'M' }, a = S({ ...base, options: { placeTime: false } }), b = S({ ...base, longitude: 127.5 });
  assert.equal(b.usedClock.corrected, '2020-03-11 12:50'); assert.equal(a.pillars.hour.branchKo, '미'); assert.equal(b.pillars.hour.branchKo, '오');
  assert.ok(b.alternatives.some(x => x.kinds.includes('no_correction') && x.changed.join() === 'hour')); assert.ok(a.alternatives.some(x => x.kinds.includes('correction')));
  assert.equal(b.pillars.month.name, a.pillars.month.name);
});
test('경도 보정과 시주 경계: 표준시가 바뀐 날, 서머타임 시작·끝 날 (기대값은 tzdb와 손계산)', () => {
  const F = json('local_time.json'), cross = {}; let n = 0;
  for (const c of F.cases) { const q = S({ ...kst(...c.when), longitude: c.longitude }), tag = c.when.join('-') + c.place;
    const p = c.second ? q.alternatives.find(a => a.kinds.includes('clock_repeat'))?.pillars ?? q.pillars : q.pillars; assert.equal(`${p.day.name} ${p.hour.name}`, `${c.day} ${c.hour}`, tag);
    if (!c.second) { assert.equal(q.usedClock.corrected.slice(5), c.local.slice(0, 11), tag); assert.equal(q.method.utcOffset + (q.method.dst ? 60 : 0), c.offset, tag); }
    const [, h, m, s] = c.local.match(/ (\d+):(\d+):(\d+)/).map(Number), into = ((h + 1) % 2) * 3600 + m * 60 + s, edge = Math.min(into, 7200 - into); // 홀수 시에서 떨어진 초
    if (!c.second) for (const [kind, sec] of [['minute_edge', 60], ['place_edge', 120]]) assert.equal(q.alternatives.some(a => a.kinds.includes(kind)), edge <= sec, tag + kind + edge); n++; }
  return `${n}건`;
});
test('갈리는 후보: 해시계 차이, 앞뒤 1분, 지역 대푯값, 모르는 태어난 곳', () => {
  const bs = S({ ...kst(1990, 5, 15, 15, 20), longitude: 129.08 }), a = bs.alternatives.find(x => x.kinds.includes('true_solar')); assert.equal(bs.pillars.hour.name, '계미'); assert.equal(a.pillars.hour.name, '갑신'); assert.deepEqual(a.changed, ['hour']); assert.ok(a.reason.includes('+3분 41초')); assert.ok(!a.kinds.includes('minute_edge'));
  assert.equal(bs.method.lines[4], '태어난 곳의 경도로 약 24분을 뺐고, 계절별 해시계 차이는 넣지 않았습니다.');
  assert.equal(S({ ...kst(1990, 5, 15, 15, 20), longitude: 129.08, options: { trueSolarTime: true } }).method.lines[4], '태어난 곳의 경도로 약 24분을 뺐고, 계절별 해시계 차이로 약 4분을 더했습니다.');
  // 태어난 곳을 모르면 서울 경도(32분 5초를 뺌). 백령도 쪽 124.6도는 41분 36초, 독도 쪽 131.9도는 12분 24초를 뺀다
  const un = (h, m, o) => S({ ...kst(1990, 5, 15, h, m), ...o }), has = q => q.alternatives.filter(x => x.kinds.includes('place_unknown')).map(x => x.pillars.hour.name).join();
  assert.equal(un(15, 20).pillars.hour.name, S({ ...kst(1990, 5, 15, 15, 20), longitude: 126.98 }).pillars.hour.name); assert.match(un(15, 20).method.lines[4], /^태어난 곳을 몰라 서울의 경도로 약 32분을 뺐고/);
  for (const [h, m, want] of [[15, 12, ''], [15, 13, '갑신'], [15, 32, '갑신'], [15, 33, '계미'], [15, 41, '계미'], [15, 42, ''], [16, 30, '']]) assert.equal(has(un(h, m)), want, h + ':' + m);
  assert.equal(has(un(15, 20, { longitude: 129.08 })), ''); assert.equal(un(15, 20, { timeZone: 'Asia/Tokyo' }).usedClock.corrected, '1990-05-15 15:20'); // 다른 시간대는 짐작하지 않는다
  const raw = un(15, 20, { options: { placeTime: false } }); assert.equal(raw.pillars.hour.name, '갑신'); assert.ok(raw.alternatives.some(x => x.kinds.includes('correction'))); assert.equal(raw.method.lines[4], '태어난 곳의 경도와 계절별 해시계 차이는 넣지 않고, 시계에 적힌 시각 그대로 썼습니다.');
  { const s = S({ ...kst(1988, 7, 1, 11, 30), options: { placeTime: false } }); assert.equal(s.usedClock.corrected, '1988-07-01 10:30'); assert.equal(s.pillars.hour.branchKo, '사'); assert.match(s.method.lines[4], /서머타임만 뺐습니다/); } // 시계 그대로여도 서머타임은 뺀다
  assert.equal(computeSaju({ ...kst(1990, 5, 15, 15, 20), options: { placeTime: false, trueSolarTime: true } }).code, 'invalid_date');
  const N = 5000, cnt = {}, rnd = dice(77); let any = 0; for (let k = 0; k < N; k++) { const q = S({ year: 1950 + rnd(71), month: 1 + rnd(12), day: 1 + rnd(28), hour: rnd(24), minute: rnd(60), longitude: 125 + rnd(65) / 10 }), keys = q.alternatives.map(x => x.summary); assert.equal(new Set(keys).size, keys.length); for (const x of q.alternatives) for (const z of new Set(x.kinds)) cnt[z] = (cnt[z] ?? 0) + 1; if (keys.length) any++; for (const x of q.alternatives) { assert.equal(new Set(x.kinds).size, x.kinds.length); assert.ok(x.reason.split('니다.').length - 1 >= x.kinds.length); assert.ok(x.reason.split('시의 경계가 달라집니다.').length - 1 <= 1, x.reason); } }
  // 여러 까닭이 합쳐져도 「시의 경계가 달라집니다.」는 한 번만 나온다(서울 경도 가정 + 시각 보정 해제 + 균시차 등)
  for (let k = 0; k < 2000; k++) { const q = S({ year: 1950 + rnd(71), month: 1 + rnd(12), day: 1 + rnd(28), hour: rnd(24), minute: rnd(60), longitude: rnd(3) ? 125 + rnd(65) / 10 : null, options: { placeTime: rnd(5) !== 0, trueSolarTime: false } }); for (const x of q.alternatives) assert.ok(x.reason.split('시의 경계가 달라집니다.').length - 1 <= 1, x.reason); }
  return `무작위 ${N}명 가운데 후보가 하나라도 있는 사람 ${(any / N * 100).toFixed(1)}%: ${Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / N * 100).toFixed(1)}%`).join(', ')}`;
});
test('시각을 모를 때: 앞날·다음 날 일주, 절입으로 갈리는 월주·년주, 그날의 시주 (기대값은 tzdb와 천문연구원 절입)', () => {
  const F = json('local_time.json'), ko = c => { const [h, m] = c.split(':').map(Number); return `${h === 0 ? '0' : '밤 ' + (h - 12)}시${m ? ` ${m}분` : ''}`; }; let n = 0;
  for (const c of F.unknown) {
    const [year, month, day] = c.date, q = S({ year, month, day, longitude: c.longitude, gender: 'F' }), tag = c.date.join('-') + c.place, three = p => [p.year.name, p.month.name, p.day.name].join(' ');
    assert.equal(three(q.pillars), c.base.join(' '), tag); assert.deepEqual(q.alternatives.map(a => three(a.pillars)).sort(), c.others.map(o => o.pillars.join(' ')).sort(), tag);
    for (const o of c.others) {
      const a = q.alternatives.find(x => three(x.pillars) === o.pillars.join(' ')), dayOff = o.pillars[2] !== c.base[2], termOff = o.pillars[1] !== c.base[1]; n++;
      assert.deepEqual(a.changed, ['year', 'month', 'day'].filter((p, k) => o.pillars[k] !== c.base[k]), tag); assert.equal(a.pillars.hour, null);
      assert.equal(a.kinds.includes('next_day') || a.kinds.includes('prev_day'), dayOff, tag); assert.equal(a.kinds.includes('term_day'), termOff, tag);
      if (dayOff) assert.ok(a.label.includes(o.first === '00:00' ? `자정부터 ${ko(o.last)} 사이` : `${ko(o.first)}부터 자정 사이`), tag + a.label); assert.ok(a.affects.length && a.affects.every(x => x.id && x.title)); if (dayOff) assert.ok(a.differs.some(d => d.name === '일간'));
    }
    const hours = []; for (const h of q.hourCandidates) { const k = [h.from, h.pillars.day.name, h.pillars.hour.name]; if (hours.at(-1)?.slice(1).join() !== k.slice(1).join()) hours.push(k); } assert.deepEqual(hours, c.hours, tag);
    const late = q.uncertainty.find(u => u.code === 'hour_unknown_late')?.text ?? ''; for (const o of c.others) if (o.pillars[2] !== c.base[2] && o.pillars[1] === c.base[1]) assert.ok(late.includes(ko(o.first === '00:00' ? o.last : o.first)), tag);
  }
  // 1954-03-20은 밤 11시 30분~자정이 두 번 지나갔고, 1955-09-08은 되돌린 뒤 밤 11시 3분(표준시 +8:30, 서울 2분 5초)부터 다음 날이다. 손계산
  const back = S({ year: 1955, month: 9, day: 8 }).alternatives.find(a => a.kinds.includes('next_day')); assert.match(back.label, /^시계를 되돌린 뒤 밤 11시 3분부터 자정 사이/);
  // 자정에 날이 바뀐다고 보면 보정한 자정(서울 시계로 0시 33분) 전이 앞날이다
  const z = S({ year: 1990, month: 5, day: 15, options: { dayBoundary: '00' } }); assert.deepEqual(z.alternatives.map(a => a.label), ['자정부터 0시 32분 사이에 태어났다면']); assert.equal(z.alternatives[0].pillars.day.name, '기묘'); assert.ok(z.uncertainty.find(u => u.code === 'hour_unknown_late').text.includes('밤 11시 33분부터 다음 날'));
  assert.deepEqual(S({ year: 1990, month: 5, day: 15, options: { dayBoundary: '00', placeTime: false } }).alternatives, []); assert.match(S({ year: 1990, month: 5, day: 15, options: { placeTime: false } }).alternatives[0].label, /^밤 11시부터 자정/);
  return `${F.unknown.length}일, 갈리는 묶음 ${n}개`;
});
test('대운이 시작되는 때의 폭 (기대값은 천문연구원 절입까지 날수 ÷ 3)', () => {
  const near = (a, b, tag) => assert.ok(Math.abs(Date.parse(a) - Date.parse(b)) <= 86400000, `${tag} ${a} ${b}`), F = json('local_time.json').luck;
  for (const c of F) { const [year, month, day] = c.date, L = S({ year, month, day, gender: c.gender }).luck, tag = c.date.join('-') + c.gender; near(L.startDate, c.start, tag); near(L.range.from, c.own[0], tag); near(L.range.to, c.own[1], tag); assert.equal(!!L.range.jump, !!c.jump); if (c.jump) { near(L.range.jump.from, c.jump[0], tag); near(L.range.jump.to, c.jump[1], tag); }
    assert.equal(L.approx, true); assert.equal(L.yearSure, new Set([...c.own, ...(c.jump ?? [])].map(x => x.slice(0, 4))).size === 1, tag); }
  // 시각을 알 때: 입춘(2016-02-04 18:46) 5분 뒤면 갈리지 않고, 1분 뒤면 입춘 전(소한에서 센 역행)의 시작 날을 jump로 준다. 날짜는 위 자료의 절입 바로 앞뒤 값
  const at = mi => S({ ...kst(2016, 2, 4, 18, mi), gender: 'M' }).luck, edge = F.find(c => c.date.join() === '2016,2,4' && c.gender === 'M'); assert.equal(at(51).range.jump, null); assert.equal(at(41).range.jump, null); assert.equal(at(51).approx, false);
  near(at(47).startDate, edge.jump[1], '입춘 뒤'); near(at(47).range.jump.to, edge.own[1], '입춘 전'); near(at(45).startDate, edge.own[1], '입춘 전'); near(at(45).range.jump.from, edge.jump[1], '입춘 뒤');
  const rnd = dice(5), N = 3000, stat = { known: [0, 0, 0], unknown: [0, 0, 0] };
  for (let i = 0; i < N * 2; i++) {
    const known = i % 2 === 0, o = { year: 1950 + rnd(71), month: 1 + rnd(12), day: 1 + rnd(28), gender: 'MF'[rnd(2)], longitude: 127 }, L = S({ ...o, hour: known ? rnd(24) : null, minute: rnd(60) }).luck, s = stat[known ? 'known' : 'unknown'];
    // 시각을 몰랐을 때의 폭은 그날 아무 시각에 태어난 사람의 실제 대운 시작을 모두 품는다
    if (!known) { const T = S({ ...o, hour: rnd(24), minute: rnd(60) }).luck, inR = r => r && T.startDate >= r.from && T.startDate <= r.to && T.startAge >= r.ageFrom && T.startAge <= r.ageTo; assert.ok(inR(L.range) || inR(L.range.jump), JSON.stringify(o)); if (L.yearSure) assert.equal(T.cycles[0].startYear, L.cycles[0].startYear); }
    assert.ok(L.startDate >= L.range.from && L.startDate <= L.range.to); s[0]++; if (!L.yearSure) s[1]++; s[2] = Math.max(s[2], L.range.days);
  }
  { const w = S({ ...kst(1987, 10, 11, 2, 32), gender: 'M', longitude: 127 }).luck; assert.ok(w.approx && w.range.days >= 5 && w.range.days <= 6 && w.range.text.includes('되돌리던 밤')); } // 한 시간은 닷새쯤(1시간 ÷ 3일 × 1년)
  assert.ok(stat.known[2] <= 1); assert.ok(stat.unknown[2] <= 70); assert.equal(S({ year: 1990, month: 5, day: 15 }).luck.range, null);
  return Object.entries(stat).map(([k, [n, y, d]]) => `${k === 'known' ? '시각을 알 때' : '모를 때'} 앞뒤 최대 ${d}일, 연도가 갈리는 사람 ${(y / n * 100).toFixed(1)}%`).join(' / ');
});
test('후보마다 달라지는 갈래', () => {
  const by = (o, kind) => S(o).alternatives.find(a => a.kinds.includes(kind)), ids = a => a.affects.map(x => x.id);
  const h = by({ ...kst(1990, 5, 15, 15, 20), longitude: 129.08 }, 'true_solar'); assert.ok(ids(h).includes('rest') && !ids(h).includes('flow') && !ids(h).includes('relation')); // 시주만 다르면 일지·대운에 기대는 갈래는 그대로다
  const d = by({ year: 1990, month: 5, day: 15 }, 'next_day'); assert.deepEqual(d.differs[0], { name: '일간', now: '경금', other: '신금' }); for (const id of ['nature', 'work', 'relation', 'flow']) assert.ok(ids(d).includes(id), id);
  const m = by(kst(2016, 2, 4, 18, 46), 'term'); assert.ok(ids(m).includes('nature') && ids(m).includes('work') && ids(m).includes('flow') && !ids(m).includes('relation') || ids(m).length === 6);
});
test('균시차: 2월 중순 약 -14분, 11월 초 약 +16분, 4월 15일·9월 1일 무렵 0', () => {
  // 널리 알려진 해시계 값(NOAA Solar Calculator의 균시차 정의와 같은 부호)
  const e = (m, d) => cal.equationOfTime(cal.wall(2024, m, d, 3)) / 60;
  assert.ok(Math.abs(e(2, 11) + 14.2) < 0.2 && Math.abs(e(11, 3) - 16.4) < 0.2 && Math.abs(e(4, 15)) < 0.3 && Math.abs(e(9, 1)) < 0.3, [e(2, 11), e(11, 3), e(4, 15), e(9, 1)].join());
});

console.log('글자 규칙');
test('십성 표(갑·을 일간, 나머지는 같은 규칙의 자리 옮김)', () => {
  assert.equal([...Array(10).keys()].map(s => ch.tenGod(0, s)).join(), '비견,겁재,식신,상관,편재,정재,편관,정관,편인,정인');
  assert.equal([...Array(10).keys()].map(s => ch.tenGod(1, s)).join(), '겁재,비견,상관,식신,정재,편재,정관,편관,정인,편인');
  assert.equal([...Array(10).keys()].map(s => ch.tenGod(6, s)).join(), '편재,정재,편관,정관,편인,정인,비견,겁재,식신,상관');
  assert.equal([...Array(10).keys()].map(s => ch.tenGod(9, s)).join(), '상관,식신,정재,편재,정관,편관,정인,편인,겁재,비견');
});
test('12운성: 장생과 제왕 자리', () => {
  const T = { 甲: '亥卯', 乙: '午寅', 丙: '寅午', 丁: '酉巳', 戊: '寅午', 己: '酉巳', 庚: '巳酉', 辛: '子申', 壬: '申子', 癸: '卯亥' };
  for (const s in T) { const i = ch.STEMS.indexOf(s); assert.equal(ch.lifeStage(i, ch.BRANCHES.indexOf(T[s][0])), '장생'); assert.equal(ch.lifeStage(i, ch.BRANCHES.indexOf(T[s][1])), '제왕'); }
});
test('공망: 여섯 순', () => { for (const [d, v] of [[0, '戌亥'], [10, '申酉'], [20, '午未'], [30, '辰巳'], [40, '寅卯'], [50, '子丑'], [59, '子丑']]) assert.equal(ch.voidBranches(d).map(b => ch.BRANCHES[b]).join(''), v); });
test('지장간 날수 합 30', () => { for (const h of ch.HIDDEN) assert.equal(h.reduce((s, x) => s + x[1], 0), 30); });
test('대운: 순역과 시작 나이(절입까지 날수 ÷ 3)', () => {
  // 2016-02-14 12:00. 입춘 2/4 18:46, 경칩 3/5 12:43(천문연구원). 병신년은 양년이라 남자 순행. 월주는 경인.
  const m = S({ ...kst(2016, 2, 14, 12, 0), gender: 'M' }).luck, f = S({ ...kst(2016, 2, 14, 12, 0), gender: 'F' }).luck;
  assert.equal(m.direction, 'forward'); assert.equal(m.startAge, 7); assert.equal(m.cycles[0].name, '신묘'); assert.ok(Math.abs(m.startAgeExact - (cal.wall(2016, 3, 5, 12, 43) - cal.wall(2016, 2, 14, 12)) / 86400 / 3) < 0.01);
  assert.equal(f.direction, 'backward'); assert.equal(f.startAge, 3); assert.equal(f.cycles[0].name, '기축');
});
test('세운·월운 간지', () => {
  const r = S({ ...kst(1990, 5, 15, 14, 30), gender: 'M' }); assert.equal(r.years.find(y => y.year === 2026).name, '병오');
  // 2026년 월력요항의 월건: 정월 경인 … 섣달 신축
  assert.equal(monthLuck(r, 2026).map(m => m.name).join(' '), '경인 신묘 임진 계사 갑오 을미 병신 정유 무술 기해 경자 신축');
});

test('대운이 시작되는 날이 해가 바뀌는 언저리면 알린다(만세력마다 한 해 갈릴 수 있다)', () => {
  const near = S({ ...kst(1950, 6, 9, 10, 20), gender: 'M' }).luck, far = S({ ...kst(1990, 5, 15, 14, 30), gender: 'M' }).luck;
  assert.equal(near.startDate, '1960-01-02'); assert.equal(near.yearEdge, true); assert.equal(near.yearSure, true);
  assert.equal(S({ ...kst(1950, 7, 27, 10, 20), gender: 'F' }).luck.yearEdge, true); // 1956-12-31
  assert.equal(far.yearEdge, false);
});

console.log('입력과 튼튼함');
test('실패 구분 네 가지', () => {
  const c = o => computeSaju(o).code;
  for (const o of [undefined, null, 3, {}, { year: 2023, month: 2, day: 29 }, { year: 1900, month: 2, day: 29 }, { year: 2016, month: 13, day: 1 }, { year: '2016', month: 1, day: 1 }, { year: 2016, month: 1, day: 1, hour: 24 }, { year: 2016, month: 1, day: 1, hour: 1, minute: 60 }, { year: 2016, month: 1, day: 1, hour: NaN }, { year: 2016, month: 1, day: 1, hour: 3, longitude: 999 }, { year: 2016, month: 1, day: 1, gender: 'X' }, { calendar: 'lunar', year: 2020, month: 4, day: 1, leapMonth: 1 }, { calendar: 'lunar', year: 2020, month: 2, day: 30 }, { calendar: 'moon', year: 2023, month: 1, day: 3 }]) assert.equal(c(o), 'invalid_date', JSON.stringify(o));
  assert.equal(c({ calendar: 'lunar', leapMonth: true, year: 2020, month: 3, day: 1 }), 'invalid_leap_month'); assert.equal(c({ calendar: 'lunar', leapMonth: true, year: 2020, month: 4, day: 30 }), 'invalid_date');
  for (const o of [{ year: 1899, month: 12, day: 31 }, { year: 2101, month: 1, day: 1 }, { calendar: 'lunar', year: 1850, month: 1, day: 1 }, { calendar: 'lunar', year: 2101, month: 1, day: 1 }]) assert.equal(c(o), 'out_of_range');
  assert.equal(c({ year: 2000, month: 1, day: 1, timeZone: 'No/Where' }), 'data_missing');
});
test('무작위 5만 건: 예외 없음, 같은 입력 같은 결과, 구조', () => {
  const rnd = dice(20261223);
  let ok = 0; const N = 50000, codes = {};
  for (let i = 0; i < N; i++) {
    const o = { calendar: rnd(3) ? 'solar' : 'lunar', leapMonth: rnd(9) === 0, year: 1948 + rnd(75), month: 1 + rnd(12), day: 1 + rnd(31), hour: rnd(6) ? rnd(24) : null, minute: rnd(60), gender: 'MF'[rnd(2)], longitude: rnd(3) ? 124 + rnd(80) / 10 : null, options: { dayBoundary: rnd(2) ? '23' : '00', trueSolarTime: !rnd(2) } };
    const r = computeSaju(o); if (!r.ok) { codes[r.code] = (codes[r.code] ?? 0) + 1; assert.ok(r.message); continue; } ok++;
    assert.ok(Math.abs(Object.values(r.elements).reduce((a, b) => a + b) - 100) < 1e-6); assert.equal(r.method.lines.length, 6); assert.ok(r.favorable.length); assert.equal(r.luck.cycles.length, 10); assert.ok(r.luck.startAge >= 1 && r.luck.startAge <= 11);
    assert.equal(r.pillars.hour === null, o.hour === null); for (const a of r.alternatives) assert.ok(a.reason && a.changed.length && a.pillars);
    if (i % 100 === 0) assert.equal(JSON.stringify(computeSaju(o)), JSON.stringify(r));
  } return `계산 ${ok}건, 거절 ${JSON.stringify(codes)}`;
});
console.log(`\n정확도 시험: 통과 ${passed}, 실패 ${failed.length}${failed.length ? ' — ' + failed.join(' / ') : ''}`);
process.exitCode = failed.length ? 1 : 0;
