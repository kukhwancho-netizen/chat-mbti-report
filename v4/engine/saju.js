// 사주 계산 엔진 입구. 규격은 v4/SPEC.md, 세부 규칙은 v4/docs/saju.md.
// 외부 호출이 없고 같은 입력이면 늘 같은 결과를 낸다(현재 시각을 읽지 않는다).
import * as cal from './saju-calendar.js';
import * as ch from './saju-chart.js';
import { withJosa } from './josa.js';
import { readSaju } from './saju-reading.js';
export { readSaju };
export { packBundle } from './saju-bundle.js';
export { details } from './saju-details.js';
export { forecastPeriods, comparePeriods } from './saju-life.js';

// 절입 시각의 최대 오차(초). 2035년까지는 천문연구원 발표 시각과 견준 실측(최대 39초, 발표값의 분 반올림 포함)이고,
// 그 뒤는 지구 자전이 얼마나 늦어질지 알 수 없어 넉넉히 잡은 추정이다. 근거는 v4/docs/saju-accuracy.md.
export const TERM_ERROR = [{ to: 2035, sec: 40 }, { to: 2100, sec: 90 }];
export const termErrorSec = year => TERM_ERROR.find(e => year <= e.to)?.sec ?? TERM_ERROR.at(-1).sec;
// 태어난 시각은 분까지만 적으므로 그만큼의 오차가 있다.
export const INPUT_ERROR_SEC = 60;
// 절입 시각과 이보다 가까우면 앞뒤 두 후보를 함께 준다.
export const termMarginSec = year => termErrorSec(year) + INPUT_ERROR_SEC;
// 후보까지는 아니어도 「기억한 시각이 조금만 달라도 바뀐다」고 알려 주는 폭
export const TERM_NOTICE_SEC = 1800;
export const SEOUL_LONGITUDE = 126.98;
// 태어난 곳을 시·군의 대푯값 경도로 넣어서 생기는 차이(초). 경도 0.5도가 2분이다.
export const PLACE_ERROR_SEC = 120;
// 우리나라 서쪽 끝(백령도 언저리)과 동쪽 끝(독도)의 경도. 태어난 곳을 모를 때 시주가 갈릴 수 있는지 본다.
export const KOREA_LONGITUDE = [124.6, 131.9];
export const TERM_SOURCE = 'VSOP87D 태양 황경(전체 항)·장동·광행차·ΔT로 미리 계산한 표';

const fail = (code, message) => ({ ok: false, code, message });
const signed = n => `${n < 0 ? '-' : '+'}${Math.floor(Math.abs(n) / 60)}분 ${Math.abs(n) % 60}초`;
const zoneText = sec => { const a = Math.abs(sec), h = Math.floor(a / 3600), m = Math.floor(a % 3600 / 60), s = a % 60; return `UTC${sec < 0 ? '-' : '+'}${h}:${String(m).padStart(2, '0')}${s ? ':' + String(s).padStart(2, '0') : ''}`; };

function yearMonth(utc) {
  const s = cal.surroundingJeol(utc);
  if (!s) return null;
  const y = cal.unwall(utc + 32400).year, sajuYear = utc >= cal.termUtc(y, 2) ? y : y - 1;
  const year = ch.yearGz(sajuYear), branch = (s.prev.index / 2 + 1) % 12;
  return { year, month: ch.monthGz(year % 10, branch), prev: s.prev, next: s.next };
}
// 보정 시계와 자시 방식으로 일주·시주를 정한다.
function dayHour(clockSec, boundary, noHour) {
  const c = cal.unwall(clockSec), late = c.hour === 23, today = c.jdn + 49;
  const day = ch.mod(today + (late && boundary === '23' ? 1 : 0), 60);
  if (noHour) return { day: ch.mod(today, 60), hour: null };
  const branch = Math.floor((c.hour + 1) / 2) % 12;
  // 00 방식(야자시)에서도 23시대의 시간(時干)은 다음 날 자시로 센다.
  const from = late ? ch.mod(today + 1, 60) : day;
  return { day, hour: ch.gz((from % 10 % 5 * 2 + branch) % 10, branch) };
}
function clockOf(t, o) {
  const lon = o.useLongitude, eot = o.trueSolarTime ? Math.round(cal.equationOfTime(t.utc)) : 0;
  const mean = lon === null ? t.std : Math.round(lon * 240);
  return { sec: t.utc + mean + eot, lmt: mean - t.std, eot };
}
// o.shift: 시주·일주의 경계에 걸리는지 볼 때만 쓰는 초. 월주·년주(절입)는 따로 견준다.
const cast = (t, o, noHour) => { const ym = yearMonth(t.utc); return { year: ym.year, month: ym.month, ...dayHour(clockOf(t, o).sec + (o.shift ?? 0), o.dayBoundary, noHour) }; };
// 시각 보정에서 쓴 것과 쓰지 않은 것을 함께 말한다.
function placeLine(clock, o, assumed, noHour, dst) {
  const about = sec => `약 ${Math.max(1, Math.round(Math.abs(sec) / 60))}분을 ${sec < 0 ? '뺐' : '더했'}`;
  if (o.useLongitude === null) return `태어난 곳의 경도와 계절별 해시계 차이는 넣지 않고, ${dst ? '시계에 적힌 시각에서 서머타임만 뺐습니다' : '시계에 적힌 시각 그대로 썼습니다'}.`;
  const where = assumed ? '태어난 곳을 몰라 서울의 경도' : '태어난 곳의 경도', first = Math.abs(clock.lmt) < 30 ? `${where}로는 시계와 차이가 거의 없었` : `${where}로 ${about(clock.lmt)}`;
  const line = !o.trueSolarTime ? `${first}고, 계절별 해시계 차이는 넣지 않았습니다.` : Math.abs(clock.eot) < 30 ? `${first}고, 계절별 해시계 차이는 그날 거의 없었습니다.` : `${first}고, 계절별 해시계 차이로 ${about(clock.eot)}습니다.`;
  return noHour ? line + ' 태어난 시각을 몰라, 날이 바뀌는 때와 시주 후보를 볼 때만 씁니다.' : line;
}
const keyOf = i => [i.year, i.month, i.day, i.hour].join();
const full = i => Object.fromEntries(ch.PILLARS.map(p => [p, i[p] === null ? null : ch.describeFull(i[p], i.day % 10, p === 'day')]));
const nameOf = i => ch.PILLARS.filter(p => i[p] !== null).map(p => ch.gzKo(i[p]) + ch.PILLAR_KO[p]).join(' ');

const subject = name => withJosa(name, '이/가');
const clockKo = (h, m) => `${h === 0 ? '0' : h < 6 ? '새벽 ' + h : h < 12 ? '오전 ' + h : h === 12 ? '낮 12' : h < 18 ? '오후 ' + (h - 12) : h < 21 ? '저녁 ' + (h - 12) : '밤 ' + (h - 12)}시${m ? ` ${m}분` : ''}`;
const minuteUp = sec => Math.ceil(sec / 60) * 60;
// 벽시계에서 얼마를 왜 뺐는지. 뺀 것이 없으면 빈 글.
function shiftText(t, clock, assumed) {
  const sec = t.utc + t.std + t.dst - clock.sec, a = Math.round(Math.abs(sec) / 60), long = `${a >= 60 ? `${Math.floor(a / 60)}시간${a % 60 ? ' ' : ''}` : ''}${a % 60 ? `${a % 60}분` : ''}`;
  const why = [t.dst ? '서머타임' : '', Math.abs(clock.lmt) >= 30 ? assumed ? '서울의 경도' : '태어난 곳의 경도' : '', Math.abs(clock.eot) >= 30 ? '계절별 해시계 차이' : ''].filter(Boolean);
  return !a || !why.length ? '' : `${why.length > 1 ? (why.length > 2 ? why.join(', ') : `${withJosa(why[0], '과/와')} ${why[1]}`) + '를 합쳐' : withJosa(why[0], '으로/로')} 약 ${long}을 ${sec > 0 ? '빼' : '더하'}므로 `;
}
// 기둥에서 바로 나오는 값들. 시각을 모르면 열두 시를 모두 넣어 강약이 그대로인지 본다.
const topOf = g => Object.keys(g).reduce((a, b) => g[b] > g[a] ? b : a);
function chartOf(i) {
  const day = i.day % 10, bal = ch.balance(i), strength = { ...ch.strengthOf(i, bal), certain: true, possible: [], topCertain: true };
  strength.possible = [strength.label];
  if (i.hour === null) {
    const labels = new Set([strength.label]), tops = new Set([topOf(bal.groups)]);
    for (let b = 0; b < 12; b++) { const j = { ...i, hour: ch.gz((day % 5 * 2 + b) % 10, b) }, x = ch.balance(j); labels.add(ch.strengthOf(j, x).label); tops.add(topOf(x.groups)); }
    strength.possible = ['태약', '신약', '중화', '신강', '태강'].filter(l => labels.has(l)); strength.certain = labels.size === 1; strength.topCertain = tops.size === 1;
  }
  return {
    pillars: full(i), elements: bal.elements, elementCount: bal.count, tenGods: bal.groups, tenGodDetail: Object.fromEntries(Object.entries(bal.detail).map(([k, w]) => [k, Math.round(w * 10) / 10])), dayMaster: { stem: ch.STEMS[day], stemKo: ch.STEMS_KO[day], element: ch.stemEl(day), elementKo: ch.ELEMENT_KO[ch.stemEl(day)], yinYang: day % 2 ? '음' : '양' },
    strength, favorable: ch.favorableOf(i, bal, strength), interactions: ch.relationsBetween(ch.PILLARS.filter(p => i[p] !== null).map(p => ({ pillar: p, idx: i[p] }))),
    stars: ch.starsOf(i), gongmang: ch.voidBranches(i.day).map(b => ({ branch: ch.BRANCHES[b], branchKo: ch.BRANCHES_KO[b], pillars: ch.PILLARS.filter(p => p !== 'day' && i[p] !== null && i[p] % 12 === b) }))
  };
}
// 후보로 읽으면 무엇이 달라지는지. affects는 글이 달라지는 갈래, differs는 달라지는 값.
// 같은 뜻의 문장을 번갈아 쓰는 것은 셈에 넣지 않는다(plain). 대운과 올해 흐름은 년·월·일주가 바뀌면 늘 달라진다.
function compareCharts(now, other, changed) {
  const a = readSaju({ ok: true, ...now }, { plain: true }).sections, b = readSaju({ ok: true, ...other }, { plain: true }).sections;
  const affects = a.filter((s, n) => s.text !== b[n].text).map(({ id, title }) => ({ id, title }));
  if (changed.some(p => p !== 'hour')) affects.push({ id: 'flow', title: '지금 대운과 올해 흐름' });
  const rows = { 일간: r => r.dayMaster.stemKo + r.dayMaster.elementKo, 강약: r => r.strength.possible.join('·'), '가장 짙은 기운': r => topOf(r.tenGods), '도움 되는 기운': r => r.favorable.map(f => ch.ELEMENT_KO[f.element]).join('·') };
  return { affects, differs: Object.entries(rows).map(([name, f]) => ({ name, now: f(now), other: f(other) })).filter(d => d.now !== d.other) };
}
// 대운: 양년 남자·음년 여자는 순행. 절입까지 사흘을 한 해로 센다.
function luckStart(utc, gender) {
  const ym = yearMonth(utc), fwd = (ym.year % 2 === 0) === (gender === 'M'), years = (fwd ? ym.next.utc - utc : utc - ym.prev.utc) / 86400 / 3;
  return { fwd, term: fwd ? ym.next : ym.prev, years, age: Math.max(1, Math.round(years)), utc: utc + years * 365.2425 * 86400 };
}
// 태어난 때가 lo~hi 사이일 때 대운이 시작되는 날의 폭
function luckSpan(lo, hi, gender) {
  const two = [luckStart(lo, gender), luckStart(hi, gender)].sort((a, b) => a.utc - b.utc), [f, e] = two.map(x => cal.unwall(x.utc + 32400)), ages = two.map(x => x.age);
  return { from: cal.isoDate(f), to: cal.isoDate(e), yearFrom: f.year, yearTo: e.year, ageFrom: Math.min(...ages), ageTo: Math.max(...ages) };
}

export function computeSaju(raw) {
  // ── 1. 입력 확인 ──
  if (!raw || typeof raw !== 'object') return fail('invalid_date', '태어난 날을 알려 주세요.');
  const { calendar = 'solar', leapMonth = false, year, month, day, hour = null, gender = null } = raw;
  const minute = hour === null ? 0 : raw.minute ?? 0, longitude = raw.longitude ?? null, timeZone = raw.timeZone ?? 'Asia/Seoul';
  const opt = { dayBoundary: raw.options?.dayBoundary ?? '23', trueSolarTime: raw.options?.trueSolarTime ?? false, placeTime: raw.options?.placeTime ?? true };
  if (calendar !== 'solar' && calendar !== 'lunar') return fail('invalid_date', '양력인지 음력인지 골라 주세요.');
  if (![year, month, day].every(Number.isInteger) || month < 1 || month > 12 || day < 1 || day > 31) return fail('invalid_date', '없는 날짜입니다. 연·월·일을 다시 살펴봐 주세요.');
  if (hour !== null && (!Number.isInteger(hour) || hour < 0 || hour > 23) || !Number.isInteger(minute) || minute < 0 || minute > 59) return fail('invalid_date', '태어난 시각을 다시 살펴봐 주세요.');
  if (longitude !== null && (typeof longitude !== 'number' || !(longitude >= -180 && longitude <= 180))) return fail('invalid_date', '태어난 곳의 경도를 다시 살펴봐 주세요.');
  if (typeof leapMonth !== 'boolean') return fail('invalid_date', '윤달인지 아닌지 다시 골라 주세요.');
  if (gender !== null && gender !== 'M' && gender !== 'F') return fail('invalid_date', '성별을 다시 골라 주세요.');
  if (!['23', '00'].includes(opt.dayBoundary) || typeof opt.trueSolarTime !== 'boolean' || typeof opt.placeTime !== 'boolean' || opt.trueSolarTime && !opt.placeTime) return fail('invalid_date', '계산 방식 선택을 다시 살펴봐 주세요.');
  // 태어난 곳을 모르면 한국 시간대에서는 서울 경도를 쓴다. 다른 시간대는 어디인지 짐작할 수 없어 시계 그대로 둔다.
  const assumed = longitude === null && timeZone === 'Asia/Seoul' && opt.placeTime;
  opt.useLongitude = !opt.placeTime ? null : longitude ?? (assumed ? SEOUL_LONGITUDE : null);
  if (opt.useLongitude === null && opt.trueSolarTime) return fail('invalid_date', '해시계 차이까지 넣으려면 태어난 곳의 경도가 필요합니다.');
  const rangeText = '1950년부터 2020년 사이에 태어난 분만 볼 수 있습니다. 양력 1950년 1월 1일~2020년 12월 31일에 태어났거나, 음력으로 1950~2020년생이면 됩니다.';
  const first = cal.jdn(cal.MIN_YEAR, 1, 1), last = cal.jdn(cal.MAX_YEAR, 12, 31), uncertainty = [];
  const doubt = (code, text) => uncertainty.push({ code, text });
  let j;
  if (calendar === 'lunar') {
    if (year < cal.MIN_YEAR - 1 || year > cal.MAX_YEAR) return fail('out_of_range', rangeText);
    const r = cal.lunarToJdn(year, month, day, leapMonth);
    if (r.error === 'invalid_leap_month') return fail(r.error, r.leapMonth ? `음력 ${year}년에는 윤${month}월이 없습니다. 그해 윤달은 윤${r.leapMonth}월입니다.` : `음력 ${year}년에는 윤달이 없습니다.`);
    if (r.error === 'data_missing') return fail(r.error, '그해의 음력 자료가 없습니다.');
    if (r.error) return fail(r.error, r.days ? `음력 ${year}년 ${leapMonth ? '윤' : ''}${month}월은 ${r.days}일까지 있습니다.` : '없는 날짜입니다.');
    j = r.jdn;
    if (!leapMonth && cal.leapMonthOf(year) === month) doubt('leap_month', `음력 ${year}년에는 ${month}월과 윤${month}월이 모두 있습니다. 평달로 계산했으니 윤달에 태어났다면 다시 골라 주세요.`);
  } else {
    if (day > cal.daysInMonth(year, month)) return fail('invalid_date', `${year}년 ${month}월은 ${cal.daysInMonth(year, month)}일까지 있습니다.`);
    j = cal.jdn(year, month, day);
  }
  // 음력 2020년생은 양력으로 2021년 초여도 받는다
  if (j < first || j > last && !(calendar === 'lunar' && year <= cal.MAX_YEAR)) return fail('out_of_range', rangeText + (j > last && cal.lunarFromJdn(j) ? ' 음력 2020년 섣달에 태어났다면 음력 날짜로 넣어 주세요.' : ''));
  const solar = cal.fromJdn(j), lunar = cal.lunarFromJdn(j);
  if (!lunar) return fail('data_missing', '그날의 음력 자료가 없습니다.');

  // ── 2. 시계 ──
  const noHour = hour === null, termError = termErrorSec(solar.year), margin = termMarginSec(solar.year);
  const res = cal.resolveWall(cal.wall(solar.year, solar.month, solar.day, noHour ? 12 : hour, minute), timeZone);
  if (!res) return fail('data_missing', `시간대 「${timeZone}」의 자료를 이 기기에서 찾지 못했습니다.`);
  const t = res.list[0], clock = clockOf(t, opt), corrected = clock.sec !== t.utc + t.std;
  const idx = cast(t, opt, noHour), ym = yearMonth(t.utc), notes = [];
  if (t.dst) notes.push('서머타임이 시행되던 때라 한 시간을 뺐습니다.');
  if (timeZone === 'Asia/Seoul' && t.std === 30600) notes.push('우리나라 표준시가 지금보다 30분 늦던 때입니다.');
  if (res.gap) { notes.push('시계를 앞으로 돌리느라 건너뛴 시각입니다.'); doubt('clock_gap', '그날 시계를 앞으로 돌리면서 건너뛴 시각입니다. 돌리기 전 시계로 읽었습니다.'); }
  if (clock.lmt) notes.push(`${assumed ? '태어난 곳을 몰라 서울' : '태어난 곳'}의 해 위치에 맞춰 ${signed(clock.lmt)} 옮겼습니다.`);
  if (clock.eot) notes.push(`계절에 따른 해시계 차이 ${signed(clock.eot)}를 더했습니다.`);
  if (Math.abs(clock.lmt) > 10800) doubt('longitude_zone', '태어난 곳의 경도와 시간대가 서로 멀리 떨어져 있습니다. 둘 중 하나를 확인해 주세요.');

  // 보정한 시각으로 j일 h시가 되는 순간을 그날 시계로 적은 값(분 단위로 올림)
  const edge = (j, h) => {
    const w = (j - cal.jdn(1970, 1, 1)) * 86400 + h * 3600, lon = opt.useLongitude; let u = w - (lon === null ? t.std : Math.round(lon * 240));
    if (lon === null) u = w - cal.offsetAt(u, timeZone).std; else if (opt.trueSolarTime) u -= Math.round(cal.equationOfTime(u));
    return cal.unwall(minuteUp(u + cal.offsetAt(u, timeZone).total));
  };
  const nightHour = opt.dayBoundary === '23' ? 23 : 24, turn = edge(j, nightHour), moved = turn.hour * 60 + turn.minute !== nightHour % 24 * 60;

  // ── 3. 갈리는 후보 ──
  const BOUNDARY_TAIL = ' 시의 경계가 달라집니다.';
  const ALSO_TAIL = ['그렇습니다.', '마찬가지입니다.'];
  const alsoReason = (text, n) => {
    const end = ALSO_TAIL[(n - 1) % ALSO_TAIL.length];
    return text
      .replace(/따라 시의 경계가 달라집니다\.$/, `따라서도 ${end}`)
      .replace(/하지 않으면 시의 경계가 달라집니다\.$/, `하지 않아도 ${end}`)
      .replace(/넣으면 시의 경계가 달라집니다\.$/, `넣어도 ${end}`)
      .replace(/보정하면 시의 경계가 달라집니다\.$/, `보정해도 ${end}`);
  };
  const alternatives = [], hourCandidates = [];
  const offer = (kind, i, label, reason, more = []) => {
    if (keyOf(i) === keyOf(idx)) return;
    const same = alternatives.find(a => a.key === keyOf(i));
    if (same) {
      const hasTail = reason.endsWith(BOUNDARY_TAIL);
      if (!same.reason.includes(reason)) {
        same.reason += ' ' + (hasTail && same.tailN > 0 ? alsoReason(reason, same.tailN) : reason);
        if (hasTail) same.tailN++;
      }
      same.kinds.push(kind, ...more);
      return;
    }
    alternatives.push({ key: keyOf(i), i, kind, kinds: [kind, ...more], label, reason, tailN: reason.endsWith(BOUNDARY_TAIL) ? 1 : 0, changed: ch.PILLARS.filter(p => i[p] !== idx[p]), summary: nameOf(i), pillars: full(i) });
  };
  const near = t.utc - ym.prev.utc <= ym.next.utc - t.utc ? ym.prev : ym.next, gap = Math.abs(t.utc - near.utc);
  const termKst = cal.isoMinute(near.utc + 32400);
  let inside = null, dayFrom = t.utc, dayTo = t.utc;
  if (noHour) {
    // 그날을 1분씩 훑는다. 시계를 되돌린 날은 같은 시각을 두 번, 앞으로 돌린 날은 건너뛴 시각을 빼고 본다.
    const day0 = cal.wall(solar.year, solar.month, solar.day), R = m => cal.resolveWall(day0 + m * 60, timeZone), A = R(0), B = R(1440), moments = [];
    const even = !A.gap && !B.gap && A.list.length === 1 && B.list.length === 1 && B.list[0].utc - A.list[0].utc === 86400;
    for (let m = 0; m < 1440; m++) { if (even) { moments.push({ m, t: { ...A.list[0], utc: A.list[0].utc + m * 60 } }); continue; } const r = R(m); if (!r.gap) r.list.forEach((x, n) => moments.push({ m, t: x, again: n > 0 })); }
    moments.sort((x, y) => x.t.utc - y.t.utc);
    dayFrom = moments[0].t.utc; dayTo = moments.at(-1).t.utc;
    inside = [ym.prev, ym.next].find(x => x.utc > dayFrom && x.utc < dayTo + 60) ?? null;
    const zone = inside && cal.offsetAt(inside.utc, timeZone), local = inside && cal.unwall(inside.utc + zone.total);
    // 절입 순간도 한 점으로 끼워 넣어, 1분이 안 되는 틈에 절입이 들어도 빠지지 않게 한다
    if (inside) moments.splice(moments.findLastIndex(e => e.t.utc <= inside.utc) + 1, 0, { m: local.hour * 60 + local.minute, t: { ...zone, utc: inside.utc }, term: true });
    // 시주 후보. from 이상 to 미만, 그날 시계로 분 단위.
    const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, groups = new Map();
    let open = null, last = null;
    const gather = (i, e) => { const g = { ...i, hour: null }, k = keyOf(g); if (!groups.has(k)) groups.set(k, { i: g, first: e }); groups.get(k).end = e; };
    for (const e of moments) {
      const i = cast(e.t, opt, false), k = keyOf(i); gather(i, e); if (e.term || k === last) continue; last = k; if (open) open.to = hm(e.m);
      hourCandidates.push(open = { from: hm(e.m), to: '24:00', name: ch.gzKo(i.hour) + '시', changed: ch.PILLARS.filter(p => p !== 'hour' && i[p] !== idx[p]), pillars: Object.fromEntries(ch.PILLARS.map(p => [p, ch.describe(i[p], i.day % 10, p === 'day')])) });
    }
    const say = m => clockKo(Math.floor(m / 60) % 24, m % 60), late = [], told = new Set();
    // 년·월·일주가 다른 묶음마다 후보 하나
    for (const { i, first, end } of groups.values()) {
      const step = ch.mod(i.day - idx.day + 30, 60) - 30, side = i.month !== idx.month ? `${inside.name} 절입 ${inside === ym.prev ? '전' : '뒤'}` : '';
      if (!step && !side) continue;
      const e = step > 0 ? first : end, span = step > 0 ? `${first.again ? '시계를 되돌린 뒤 ' : ''}${say(first.m)}부터 자정 사이` : end.m || end.again ? `자정부터 ${end.again ? '시계를 되돌린 뒤 ' : ''}${say(end.m)} 사이` : '0시 정각', which = step > 0 ? '다음 날' : '전날';
      const why = [], kinds = [];
      if (step) {
        const from = edge(j - (step < 0 ? 1 : 0), nightHour);
        kinds.push(step > 0 ? 'next_day' : 'prev_day');
        why.push(`하루는 ${nightHour === 23 ? '밤 11시' : '자정'}에 바뀐다고 보는데, ${shiftText(e.t, clockOf(e.t, opt), assumed)}그날 시계로는 ${say(from.hour * 60 + from.minute)}${step > 0 ? `부터 ${which} 일주로 봅니다.` : `${from.minute ? '이' : '가'} 되어야 그날 일주로 봅니다.`}`);
        if (!told.has(step)) told.add(step), late.push(`${span}에 태어났다면 일주가 ${which} 것으로 바뀝니다.`);
      }
      if (side) { kinds.push('term_day'); why.push(`그날 시계로 ${say(local.hour * 60 + local.minute)}에 ${subject(inside.name)} 들어 앞뒤로 월주${i.year !== idx.year ? '와 년주' : ''}가 바뀝니다.`); }
      offer(kinds[0], i, step ? `${span}${side ? `, ${side}` : ''}에 태어났다면` : `${side}에 태어났다면`, why.join(' '), kinds.slice(1));
    }
    if (inside) doubt('term_day', `태어난 날 시계로 ${say(local.hour * 60 + local.minute)}에 ${subject(inside.name)} 듭니다. 정오를 기준으로 세웠고, 다른 쪽 후보를 함께 드립니다.`);
    if (opt.dayBoundary === '00') { const x = edge(j, 23); if (x.jdn === j) late.push(`밤 11시에 하루가 바뀐다고 보는 쪽에서는, 시계로 ${say(x.hour * 60 + x.minute)}부터 다음 날 일주로 읽습니다.`); }
    if (late.length) doubt('hour_unknown_late', `태어난 시각을 몰라 일주는 그날 낮을 기준으로 적었습니다. ${late.join(' ')}`);
  } else {
    if (res.list[1]) offer('clock_repeat', cast(res.list[1], opt, false), '시계를 되돌린 뒤의 시각이라면', '서머타임이 끝나던 밤이라 같은 시각이 두 번 지나갔습니다.');
    if (gap <= margin) {
      const o = yearMonth(near === ym.prev ? near.utc - 1 : near.utc);
      offer('term', { ...idx, year: o.year, month: o.month }, `${near.name} 절입 ${near === ym.prev ? '전이' : '뒤'}라면`, `${subject(near.name)} 드는 시각(${termKst}, 지금 표준시)과 ${margin}초 안쪽으로 붙어 있어 어느 쪽인지 확정할 수 없습니다.`);
    }
    if (gap <= TERM_NOTICE_SEC) doubt('near_term', `${subject(near.name)} 드는 시각(${termKst}, 지금 표준시)과 ${Math.max(1, Math.round(gap / 60))}분 차이입니다. 기억한 시각이 조금만 달라도 월주${near.index === 2 ? '와 년주' : ''}가 바뀌고 대운이 시작되는 나이도 크게 달라집니다.`);
    const own = cal.unwall(clock.sec).jdn, [e23, e24] = [edge(own, 23), edge(own, 24)], onDay = e => `${e.month}월 ${e.day}일 ${clockKo(e.hour, e.minute)}`;
    offer('day_boundary', cast(t, { ...opt, dayBoundary: opt.dayBoundary === '23' ? '00' : '23' }, false), opt.dayBoundary === '23' ? '자정에 날이 바뀐다고 보면' : '밤 11시에 날이 바뀐다고 보면', `밤 11시에서 자정 사이${e23.hour * 60 + e23.minute === 1380 ? '' : `(보정하기 전 시계로는 ${onDay(e23)}부터 ${onDay(e24)} 사이)`}는 날이 바뀌는 때를 어디로 보느냐에 따라 일주가 갈립니다.`);
    // 시각이 sec초 달라졌을 때. 앞뒤를 모두 보고, 같은 결과는 offer가 하나로 합친다.
    const shifted = (o, sec) => cast(t, { ...o, shift: sec }, false), around = (kind, o, sec, label, reason) => { for (const d of [-sec, sec]) offer(kind, shifted(o, d), label, reason); };
    if (opt.useLongitude !== null) {
      if (opt.trueSolarTime) offer('mean_time', shifted({ ...opt, trueSolarTime: false }, 0), '해시계 차이를 빼고 보면', '계절에 따른 해시계 차이를 넣느냐에 따라 시의 경계가 달라집니다.');
      else {
        const solarOpt = { ...opt, trueSolarTime: true }, eot = Math.round(cal.equationOfTime(t.utc)), sun = shifted(solarOpt, 0);
        if (keyOf(sun) !== keyOf(idx)) offer('true_solar', sun, '계절별 해시계 차이까지 넣으면', `그날의 해시계 차이 ${signed(eot)}를 넣으면 시의 경계가 달라집니다.`);
        else around('true_solar', solarOpt, INPUT_ERROR_SEC, '계절별 해시계 차이까지 넣으면', `그날의 해시계 차이 ${signed(eot)}를 넣으면 시의 경계와 1분 안쪽으로 붙습니다.`);
      }
    }
    around('minute_edge', opt, INPUT_ERROR_SEC, '실제 시각이 1분쯤 달랐다면', '태어난 시각은 분까지만 적혀 있는데, 시의 경계가 앞뒤 1분 안에 있습니다.');
    if (longitude !== null && opt.placeTime) around('place_edge', opt, PLACE_ERROR_SEC, '태어난 자리가 대푯값과 조금 달랐다면', '태어난 곳은 그 지역을 대표하는 경도로 넣어 실제 자리와 1~2분 다를 수 있는데, 시의 경계가 그 안에 있습니다.');
    if (assumed) for (const lon of KOREA_LONGITUDE) offer('place_unknown', cast(t, { ...opt, useLongitude: lon }, false), lon < SEOUL_LONGITUDE ? '서울보다 서쪽에서 태어났다면' : '서울보다 동쪽에서 태어났다면', '태어난 곳을 몰라 서울 경도로 계산했습니다. 우리나라 안에서도 어디인지에 따라 시의 경계가 달라집니다.');
    if (corrected) offer('no_correction', cast(t, { ...opt, useLongitude: null, trueSolarTime: false }, false), t.dst ? '서머타임만 빼고 보면' : '시계에 적힌 시각 그대로 보면', '태어난 곳에 맞춘 시각 보정을 하지 않으면 시의 경계가 달라집니다.');
    else if (!opt.placeTime && timeZone === 'Asia/Seoul') offer('correction', cast(t, { ...opt, useLongitude: longitude ?? SEOUL_LONGITUDE }, false), longitude === null ? '서울의 해 위치에 맞춰 보면' : '태어난 곳의 해 위치에 맞춰 보면', '태어난 곳에 맞춰 시각을 보정하면 시의 경계가 달라집니다.');
  }

  // ── 4. 명식 풀이 ──
  const base = chartOf(idx), { strength } = base, dayStem = idx.day % 10;
  for (const a of alternatives) Object.assign(a, compareCharts(base, chartOf(a.i), a.changed));
  if (noHour) doubt('hour_unknown', `태어난 시각을 몰라 시주 두 글자를 비웠습니다. 시주의 십성과 신살, 시주와 맺는 합·충은 빠져 있고, ${strength.certain ? '강약은 어느 시에 태어났어도 같습니다' : `강약은 시각에 따라 ${strength.possible.join('·')} 가운데 하나로 갈립니다`}.`);
  if (strength.certain && (strength.label === '태약' || strength.label === '태강')) doubt('extreme', '한쪽으로 크게 기운 명식입니다. 유파에 따라 기운을 거스르지 않고 따라가는 종격으로 보아 도움 되는 기운을 반대로 잡기도 합니다.');
  const daysIn = (t.utc - ym.prev.utc) / 86400;
  let acc = 0; const hid = ch.HIDDEN[idx.month % 12], cmd = hid.find(h => (acc += h[1]) > daysIn) ?? hid.at(-1);

  let luck = { direction: null, directionKo: null, startAge: null, startDate: null, approx: null, yearSure: null, range: null, cycles: [] };
  if (gender) {
    const { fwd, term, years, age: startAge, utc: startUtc } = luckStart(t.utc, gender), s0 = cal.unwall(startUtc + 32400);
    // 대운이 시작되는 때의 폭. 시각을 모르면 그날 하루, 알면 분 단위 입력과 절입 오차만큼 앞뒤로 본다. 절입 반대쪽이면 크게 뛰므로 jump로 나눈다(대운이 향하는 절입이 아니라 방금 지난 절입이라도, 그 전에 태어났다면 월주와 향하는 절입이 바뀐다).
    const lo = noHour ? dayFrom : t.utc - margin, hi = noHour ? dayTo : res.list.at(-1).utc + margin, split = noHour ? inside : gap <= margin ? near : null, after = split && t.utc >= split.utc;
    const own = !split ? luckSpan(lo, hi, gender) : after ? luckSpan(split.utc, hi, gender) : luckSpan(lo, split.utc - 1, gender), jump = !split ? null : { term: split.name, side: after ? '전' : '뒤', ...(after ? luckSpan(lo, split.utc - 1, gender) : luckSpan(split.utc, hi, gender)) };
    const ym0 = iso => `${+iso.slice(0, 4)}년 ${+iso.slice(5, 7)}월`, about = r => ym0(r.from) === ym0(r.to) ? `${ym0(r.from)}` : `${ym0(r.from)}에서 ${ym0(r.to)} 사이`;
    const days = Math.max(...[own.from, own.to].map(x => Math.abs(cal.jdn(...x.split('-').map(Number)) - s0.jdn))), sure = own.yearFrom === own.yearTo && (!jump || jump.yearFrom === own.yearFrom && jump.yearTo === own.yearFrom);
    const text = (noHour ? `대운이 시작되는 때는 정오에 태어난 것으로 계산했습니다. 시각에 따라 ${about(own)}입니다.` : days <= 1 ? '적은 시각이 1분쯤 달라도 대운이 시작되는 날은 하루 안팎만 움직입니다.' : `시계를 되돌리던 밤이라 대운이 시작되는 날이 ${days}일쯤 움직일 수 있습니다.`) + (jump ? ` 다만 ${withJosa(jump.term, '이/가')} 드는 때와 붙어 있어, 절입 ${jump.side}에 태어났다면 ${about(jump)}입니다.` : '');
    luck = {
      direction: fwd ? 'forward' : 'backward', directionKo: fwd ? '순행' : '역행', startAge, startAgeExact: Math.round(years * 100) / 100, startDate: cal.isoDate(s0), towardTerm: { name: term.name, kst: cal.isoMinute(term.utc + 32400) },
      approx: noHour || !!jump || days > 1, yearSure: sure, /* 1년을 360일로 세는 만세력과는 시작일이 나흘까지 다르다. 해가 바뀌는 언저리면 시작하는 해도 갈린다 */ yearEdge: Math.min(...[0, 1].map(k => Math.abs(cal.jdn(s0.year + k, 1, 1) - s0.jdn))) <= 4, range: { days, ...own, jump, text },
      cycles: Array.from({ length: 10 }, (_, n) => ({ index: n + 1, age: startAge + n * 10, endAge: startAge + n * 10 + 9, startYear: s0.year + n * 10, ...ch.describe(ch.mod(idx.month + (fwd ? n + 1 : -n - 1), 60), dayStem) }))
    };
    if (noHour) doubt('hour_unknown_luck', text);
  } else doubt('gender_missing', '성별을 몰라 대운의 방향과 시작 나이를 세지 않았습니다.');
  for (const a of alternatives) { delete a.key; delete a.i; delete a.tailN; }
  const years = Array.from({ length: 101 }, (_, n) => ({ year: solar.year + n, age: n, ...ch.describe(ch.yearGz(solar.year + n), dayStem) }));

  // ── 5. 어떤 기준으로 셈했나 ──
  const zone = timeZone === 'Asia/Seoul' ? '한국' : timeZone;
  const lines = [
    solar.year >= 2004 && solar.year <= 2017
      ? `절기가 드는 시각은 태양의 위치를 미리 계산해 둔 표에서 가져왔고, 그해의 한국천문연구원 발표 시각과 비교해 ${termError}초 안쪽으로 맞습니다.`
      : `절기가 드는 시각은 태양의 위치를 미리 계산해 둔 표에서 가져왔습니다. 그해는 한국천문연구원 발표 시각과 직접 비교하지 못했고, 비교할 수 있었던 해에는 ${termError}초 안쪽으로 맞았습니다.`,
    '해는 1월 1일이 아니라 입춘이 드는 시각에, 달은 절기가 드는 시각에 바뀝니다.',
    (opt.dayBoundary === '23' ? '하루는 밤 11시(자시가 시작될 때)에 바뀐다고 보았습니다.' : '하루는 자정에 바뀐다고 보았습니다. 밤 11시대는 그날 일주에 다음 날 자시를 붙입니다.') + (moved ? ` 시각을 보정해서, ${turn.jdn > j ? '시계로는 다음 날 ' : '그날 시계로는 '}${clockKo(turn.hour, turn.minute)}에 바뀝니다.` : ''),
    `태어난 때의 ${zone} 표준시(${zoneText(t.std)})를 썼고, ${t.dst ? '서머타임 한 시간을 뺐습니다.' : '서머타임은 없던 때입니다.'}`,
    placeLine(clock, opt, assumed, noHour, t.dst),
    '음력과 윤달은 한국천문연구원 자료를 따랐습니다.'
  ];
  return {
    ok: true,
    input: { calendar, leapMonth: calendar === 'lunar' && leapMonth, year, month, day, hour, minute: noHour ? null : minute, gender, longitude, timeZone, options: { dayBoundary: opt.dayBoundary, trueSolarTime: opt.trueSolarTime, placeTime: opt.placeTime } },
    method: { termSource: TERM_SOURCE, termErrorSec: termError, termMarginSec: margin, dayBoundary: opt.dayBoundary, trueSolarTime: opt.trueSolarTime, longitude, usedLongitude: opt.useLongitude, timeZone, utcOffset: t.std / 60, dst: t.dst > 0, lines },
    solarDate: { ...solar, iso: cal.isoDate(solar) }, lunarDate: { ...lunar, label: `음력 ${lunar.year}년 ${lunar.leap ? '윤' : ''}${lunar.month}월 ${lunar.day}일` },
    usedClock: { kst: noHour ? null : cal.isoMinute(t.utc + 32400), corrected: noHour ? null : cal.isoMinute(clock.sec), notes },
    ...base,
    season: { term: ym.prev.name, termKst: cal.isoMinute(ym.prev.utc + 32400), nextTerm: ym.next.name, nextTermKst: cal.isoMinute(ym.next.utc + 32400), commander: ch.STEMS[cmd[0]], commanderKo: ch.STEMS_KO[cmd[0]] },
    luck, years, uncertainty, alternatives, hourCandidates
  };
}
// 그해의 월운 열두 달(입춘이 든 달부터). 절입 시각을 함께 준다.
export function monthLuck(result, year) {
  if (!result?.ok || !Number.isInteger(year) || cal.termUtc(year, 0) === null || cal.termUtc(year + 1, 0) === null) return [];
  const day = ch.STEMS.indexOf(result.dayMaster.stem), ys = ch.yearGz(year) % 10;
  return Array.from({ length: 12 }, (_, n) => { const i = 2 + n * 2, y = year + (i >= 24 ? 1 : 0), utc = cal.termUtc(y, i % 24), k = cal.unwall(utc + 32400); return { year: k.year, month: k.month, startKst: cal.isoMinute(utc + 32400), ...ch.describe(ch.monthGz(ys, (2 + n) % 12), day) }; });
}
export { gzKo, relationsBetween } from './saju-chart.js';
