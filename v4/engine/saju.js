// 사주 계산 엔진 입구. 규격은 v4/SPEC.md, 세부 규칙은 v4/docs/saju.md.
// 외부 호출이 없고 같은 입력이면 늘 같은 결과를 낸다(현재 시각을 읽지 않는다).
import * as cal from './saju-calendar.js';
import * as ch from './saju-chart.js';
export { readSaju } from './saju-reading.js';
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
function placeLine(clock, o, assumed, noHour) {
  const about = sec => `약 ${Math.max(1, Math.round(Math.abs(sec) / 60))}분을 ${sec < 0 ? '뺐' : '더했'}`;
  if (o.useLongitude === null) return '태어난 곳의 경도와 계절별 해시계 차이는 넣지 않고, 시계에 적힌 시각 그대로 썼습니다.';
  const where = assumed ? '태어난 곳을 몰라 서울의 경도' : '태어난 곳의 경도', first = Math.abs(clock.lmt) < 30 ? `${where}로는 시계와 차이가 거의 없었` : `${where}로 ${about(clock.lmt)}`;
  const line = !o.trueSolarTime ? `${first}고, 계절별 해시계 차이는 넣지 않았습니다.` : Math.abs(clock.eot) < 30 ? `${first}고, 계절별 해시계 차이는 그날 거의 없었습니다.` : `${first}고, 계절별 해시계 차이로 ${about(clock.eot)}습니다.`;
  return noHour ? line + ' 태어난 시각을 몰라 시주 후보를 고를 때만 씁니다.' : line;
}
const keyOf = i => [i.year, i.month, i.day, i.hour].join();
const full = i => Object.fromEntries(ch.PILLARS.map(p => [p, i[p] === null ? null : ch.describeFull(i[p], i.day % 10, p === 'day')]));
const nameOf = i => ch.PILLARS.filter(p => i[p] !== null).map(p => ch.gzKo(i[p]) + ch.PILLAR_KO[p]).join(' ');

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

  // ── 3. 갈리는 후보 ──
  const alternatives = [], hourCandidates = [];
  const offer = (kind, i, label, reason) => {
    if (keyOf(i) === keyOf(idx)) return;
    const same = alternatives.find(a => a.key === keyOf(i));
    if (same) { same.reason += ' ' + reason; same.kinds.push(kind); return; }
    alternatives.push({ key: keyOf(i), kind, kinds: [kind], label, reason, changed: ch.PILLARS.filter(p => i[p] !== idx[p]), summary: nameOf(i), pillars: full(i) });
  };
  const near = t.utc - ym.prev.utc <= ym.next.utc - t.utc ? ym.prev : ym.next, gap = Math.abs(t.utc - near.utc);
  const termKst = cal.isoMinute(near.utc + 32400);
  if (noHour) {
    const start = cal.resolveWall(cal.wall(solar.year, solar.month, solar.day), timeZone).list[0], end = start.utc + 86400;
    const inside = [ym.prev, ym.next].find(x => x.utc > start.utc && x.utc < end);
    if (inside) {
      const other = yearMonth(inside === ym.prev ? inside.utc - 1 : inside.utc), when = cal.isoMinute(inside.utc + 32400);
      offer('term_day', { ...idx, year: other.year, month: other.month }, `${inside.name} 절입 ${inside === ym.prev ? '전' : '뒤'}에 태어났다면`, `그날 ${when.slice(11)}(지금 표준시)에 ${inside.name}이 들어 앞뒤로 월주가 바뀝니다.`);
      doubt('term_day', `태어난 날 ${when.slice(11)}(지금 표준시)에 ${inside.name}이 듭니다. 정오를 기준으로 세웠고, 다른 쪽 후보를 함께 드립니다.`);
    }
    // 하루를 훑어 시주 후보를 모은다. from 이상 to 미만, 분 단위.
    const at = m => { const r = cal.resolveWall(cal.wall(solar.year, solar.month, solar.day, Math.floor(m / 60), m % 60), timeZone); return r.gap ? null : cast(r.list[0], opt, false); };
    const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    let open = null, last = null;
    const put = (i, m) => { if (open) open.to = hm(m); if (i) hourCandidates.push(open = { from: hm(m), to: '24:00', name: ch.gzKo(i.hour) + '시', changed: ch.PILLARS.filter(p => p !== 'hour' && i[p] !== idx[p]), pillars: Object.fromEntries(ch.PILLARS.map(p => [p, ch.describe(i[p], i.day % 10, p === 'day')])) }); else open = null; };
    for (let m = 0; m < 1440; m++) { const i = at(m), k = i ? keyOf(i) : ''; if (k !== last) { put(i, m); last = k; } }
    doubt('hour_unknown_late', opt.dayBoundary === '23' ? '밤 11시 무렵 뒤에 태어났다면 일주가 다음 날 것으로 바뀝니다.' : '시각을 모르면 늦은 밤 태생의 시주를 정할 수 없습니다.');
    doubt('hour_unknown_luck', '대운이 시작되는 때는 정오에 태어난 것으로 셈해 두 달쯤 앞뒤로 움직일 수 있습니다.');
  } else {
    if (res.list[1]) offer('clock_repeat', cast(res.list[1], opt, false), '시계를 되돌린 뒤의 시각이라면', '서머타임이 끝나던 밤이라 같은 시각이 두 번 지나갔습니다.');
    if (gap <= margin) {
      const o = yearMonth(near === ym.prev ? near.utc - 1 : near.utc);
      offer('term', { ...idx, year: o.year, month: o.month }, `${near.name} 절입 ${near === ym.prev ? '전' : '뒤'}이라면`, `${near.name}이 드는 ${termKst}(지금 표준시)과 ${margin}초 안쪽으로 붙어 있어 어느 쪽인지 확정할 수 없습니다.`);
    }
    if (gap <= TERM_NOTICE_SEC) doubt('near_term', `${near.name}이 드는 ${termKst}(지금 표준시)과 ${Math.max(1, Math.round(gap / 60))}분 차이입니다. 기억한 시각이 조금만 달라도 월주${near.index === 2 ? '와 년주' : ''}가 바뀌고 대운이 시작되는 나이도 크게 달라집니다.`);
    offer('day_boundary', cast(t, { ...opt, dayBoundary: opt.dayBoundary === '23' ? '00' : '23' }, false), opt.dayBoundary === '23' ? '자정에 날이 바뀐다고 보면' : '밤 11시에 날이 바뀐다고 보면', '밤 11시에서 자정 사이는 날이 바뀌는 때를 어디로 보느냐에 따라 일주가 갈립니다.');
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
    if (assumed) for (const lon of KOREA_LONGITUDE) offer('place_unknown', cast(t, { ...opt, useLongitude: lon }, false), lon < SEOUL_LONGITUDE ? '서울보다 서쪽에서 태어났다면' : '서울보다 동쪽에서 태어났다면', '태어난 곳을 몰라 서울 경도로 셈했습니다. 우리나라 안에서도 어디인지에 따라 시의 경계가 달라집니다.');
    if (corrected) offer('no_correction', cast(t, { ...opt, useLongitude: null, trueSolarTime: false }, false), '시계에 적힌 시각 그대로 보면', '태어난 곳에 맞춘 시각 보정을 하지 않으면 시의 경계가 달라집니다.');
    else if (!opt.placeTime && timeZone === 'Asia/Seoul') offer('correction', cast(t, { ...opt, useLongitude: longitude ?? SEOUL_LONGITUDE }, false), longitude === null ? '서울의 해 위치에 맞춰 보면' : '태어난 곳의 해 위치에 맞춰 보면', '태어난 곳에 맞춰 시각을 보정하면 시의 경계가 달라집니다.');
  }
  for (const a of alternatives) delete a.key;

  // ── 4. 명식 풀이 ──
  const dayStem = idx.day % 10, bal = ch.balance(idx), strength = { ...ch.strengthOf(idx, bal), certain: true, possible: [], topCertain: true }, v = ch.voidBranches(idx.day);
  const topOf = g => Object.keys(g).reduce((a, b) => g[b] > g[a] ? b : a);
  strength.possible = [strength.label];
  if (noHour) {
    // 시주가 무엇이든 강약과 가장 짙은 기운이 그대로인지 열두 시를 모두 넣어 본다
    const labels = new Set([strength.label]), tops = new Set([topOf(bal.groups)]);
    for (let b = 0; b < 12; b++) { const i = { ...idx, hour: ch.gz((dayStem % 5 * 2 + b) % 10, b) }, x = ch.balance(i); labels.add(ch.strengthOf(i, x).label); tops.add(topOf(x.groups)); }
    strength.possible = ['태약', '신약', '중화', '신강', '태강'].filter(l => labels.has(l)); strength.certain = labels.size === 1; strength.topCertain = tops.size === 1;
    doubt('hour_unknown', `태어난 시각을 몰라 시주 두 글자를 비웠습니다. 시주의 십성과 신살, 시주와 맺는 합·충은 빠져 있고, ${strength.certain ? '강약은 어느 시에 태어났어도 같습니다' : `강약은 시각에 따라 ${strength.possible.join('·')} 가운데 하나로 갈립니다`}.`);
  }
  if (strength.certain && (strength.label === '태약' || strength.label === '태강')) doubt('extreme', '한쪽으로 크게 기운 명식입니다. 유파에 따라 기운을 거스르지 않고 따라가는 종격으로 보아 도움 되는 기운을 반대로 잡기도 합니다.');
  const daysIn = (t.utc - ym.prev.utc) / 86400;
  let acc = 0; const hid = ch.HIDDEN[idx.month % 12], cmd = hid.find(h => (acc += h[1]) > daysIn) ?? hid.at(-1);

  // 대운: 양년 남자·음년 여자는 순행. 절입까지 사흘을 한 해로 센다.
  let luck = { direction: null, directionKo: null, startAge: null, startDate: null, cycles: [] };
  if (gender) {
    const fwd = (idx.year % 2 === 0) === (gender === 'M'), span = fwd ? ym.next.utc - t.utc : t.utc - ym.prev.utc;
    const years = span / 86400 / 3, startAge = Math.max(1, Math.round(years)), startUtc = t.utc + years * 365.2425 * 86400;
    const s0 = cal.unwall(startUtc + 32400);
    luck = {
      direction: fwd ? 'forward' : 'backward', directionKo: fwd ? '순행' : '역행', startAge, startAgeExact: Math.round(years * 100) / 100, startDate: cal.isoDate(s0), towardTerm: { name: (fwd ? ym.next : ym.prev).name, kst: cal.isoMinute((fwd ? ym.next : ym.prev).utc + 32400) },
      cycles: Array.from({ length: 10 }, (_, n) => ({ index: n + 1, age: startAge + n * 10, endAge: startAge + n * 10 + 9, startYear: s0.year + n * 10, ...ch.describe(ch.mod(idx.month + (fwd ? n + 1 : -n - 1), 60), dayStem) }))
    };
  } else doubt('gender_missing', '성별을 몰라 대운의 방향과 시작 나이를 세지 않았습니다.');
  const years = Array.from({ length: 101 }, (_, n) => ({ year: solar.year + n, age: n, ...ch.describe(ch.yearGz(solar.year + n), dayStem) }));

  // ── 5. 어떤 기준으로 셈했나 ──
  const zone = timeZone === 'Asia/Seoul' ? '한국' : timeZone;
  const lines = [
    solar.year >= 2004 && solar.year <= 2017
      ? `절기가 드는 시각은 태양의 위치를 미리 계산해 둔 표에서 가져왔고, 이해의 한국천문연구원 발표 시각과 견주어 ${termError}초 안쪽으로 맞습니다.`
      : `절기가 드는 시각은 태양의 위치를 미리 계산해 둔 표에서 가져왔습니다. 이해는 한국천문연구원 발표 시각과 직접 견주지 못했고, 견줄 수 있었던 해에는 ${termError}초 안쪽으로 맞았습니다.`,
    '해는 1월 1일이 아니라 입춘이 드는 시각에, 달은 절기가 드는 시각에 바뀝니다.',
    opt.dayBoundary === '23' ? '하루는 밤 11시(자시가 시작될 때)에 바뀐다고 보았습니다.' : '하루는 자정에 바뀐다고 보았습니다. 밤 11시대는 그날 일주에 다음 날 자시를 붙입니다.',
    `태어난 때의 ${zone} 표준시(${zoneText(t.std)})를 썼고, ${t.dst ? '서머타임 한 시간을 뺐습니다.' : '서머타임은 없던 때입니다.'}`,
    placeLine(clock, opt, assumed, noHour),
    '음력과 윤달은 한국천문연구원 자료를 따랐습니다.'
  ];
  return {
    ok: true,
    input: { calendar, leapMonth: calendar === 'lunar' && leapMonth, year, month, day, hour, minute: noHour ? null : minute, gender, longitude, timeZone, options: { dayBoundary: opt.dayBoundary, trueSolarTime: opt.trueSolarTime, placeTime: opt.placeTime } },
    method: { termSource: TERM_SOURCE, termErrorSec: termError, termMarginSec: margin, dayBoundary: opt.dayBoundary, trueSolarTime: opt.trueSolarTime, longitude, usedLongitude: opt.useLongitude, timeZone, utcOffset: t.std / 60, dst: t.dst > 0, lines },
    solarDate: { ...solar, iso: cal.isoDate(solar) }, lunarDate: { ...lunar, label: `음력 ${lunar.year}년 ${lunar.leap ? '윤' : ''}${lunar.month}월 ${lunar.day}일` },
    usedClock: { kst: noHour ? null : cal.isoMinute(t.utc + 32400), corrected: noHour ? null : cal.isoMinute(clock.sec), notes },
    pillars: full(idx), elements: bal.elements, elementCount: bal.count, tenGods: bal.groups, tenGodDetail: Object.fromEntries(Object.entries(bal.detail).map(([k, w]) => [k, Math.round(w * 10) / 10])), dayMaster: { stem: ch.STEMS[dayStem], stemKo: ch.STEMS_KO[dayStem], element: ch.stemEl(dayStem), elementKo: ch.ELEMENT_KO[ch.stemEl(dayStem)], yinYang: dayStem % 2 ? '음' : '양' },
    season: { term: ym.prev.name, termKst: cal.isoMinute(ym.prev.utc + 32400), nextTerm: ym.next.name, nextTermKst: cal.isoMinute(ym.next.utc + 32400), commander: ch.STEMS[cmd[0]], commanderKo: ch.STEMS_KO[cmd[0]] },
    strength, favorable: ch.favorableOf(idx, bal, strength), interactions: ch.relationsBetween(ch.PILLARS.filter(p => idx[p] !== null).map(p => ({ pillar: p, idx: idx[p] }))),
    stars: ch.starsOf(idx), gongmang: v.map(b => ({ branch: ch.BRANCHES[b], branchKo: ch.BRANCHES_KO[b], pillars: ch.PILLARS.filter(p => p !== 'day' && idx[p] !== null && idx[p] % 12 === b) })),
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
