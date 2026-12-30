// 날짜와 시각: 율리우스일, 절기, 음력, 표준시·서머타임, 경도·균시차
import { TERM_FROM, TERM_TO, TERM_BASE, TERM_STEP, TERM_PACKED } from './data/solar-terms.js';
import { LUNAR_FROM, LUNAR_TO, LUNAR_YEARS } from './data/lunar-years.js';

// 태어난 해로 받는 범위
export const MIN_YEAR = 1950, MAX_YEAR = 2020;
export const TERM_NAMES = ['소한', '대한', '입춘', '우수', '경칩', '춘분', '청명', '곡우', '입하', '소만', '망종', '하지', '소서', '대서', '입추', '처서', '백로', '추분', '한로', '상강', '입동', '소설', '대설', '동지'];

export function jdn(y, m, d) {
  const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}
export function fromJdn(j) {
  const a = j + 32044, b = Math.floor((4 * a + 3) / 146097), c = a - Math.floor(146097 * b / 4);
  const d = Math.floor((4 * c + 3) / 1461), e = c - Math.floor(1461 * d / 4), m = Math.floor((5 * e + 2) / 153);
  return { year: 100 * b + d - 4800 + Math.floor(m / 10), month: m + 3 - 12 * Math.floor(m / 10), day: e - Math.floor((153 * m + 2) / 5) + 1 };
}
export const daysInMonth = (y, m) => jdn(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1) - jdn(y, m, 1);

const EPOCH = 2440588;
const two = n => String(n).padStart(2, '0');
// 「벽시계 초」: 1970-01-01 00:00을 0으로 둔, 시간대 없는 시각
export const wall = (y, m, d, hh = 0, mm = 0, ss = 0) => (jdn(y, m, d) - EPOCH) * 86400 + hh * 3600 + mm * 60 + ss;
export function unwall(sec) {
  const day = Math.floor(sec / 86400), s = Math.floor(sec - day * 86400);
  return { ...fromJdn(day + EPOCH), hour: Math.floor(s / 3600), minute: Math.floor(s % 3600 / 60), second: s % 60, jdn: day + EPOCH };
}
export const isoDate = o => `${o.year}-${two(o.month)}-${two(o.day)}`;
export const isoMinute = sec => { const o = unwall(sec); return `${isoDate(o)} ${two(o.hour)}:${two(o.minute)}`; };

// ── 절기 ──
let termCache = null;
function termTable() {
  if (termCache) return termCache;
  const n = TERM_PACKED.length / 4, out = new Array(n);
  for (let i = 0; i < n; i++) out[i] = TERM_BASE + i * TERM_STEP + parseInt(TERM_PACKED.slice(i * 4, i * 4 + 4), 36);
  return (termCache = out);
}
// i: 0 소한 … 2 입춘 … 23 동지. 짝수가 달을 가르는 절, 홀수가 중기.
export function termUtc(year, i) {
  if (year < TERM_FROM || year > TERM_TO) return null;
  return termTable()[(year - TERM_FROM) * 24 + i];
}
// 그 순간을 감싸는 앞뒤 절
export function surroundingJeol(utc) {
  const t = termTable();
  let n = Math.min(t.length - 1, Math.max(0, Math.floor((utc - TERM_BASE) / TERM_STEP)));
  while (n > 0 && t[n] > utc) n--;
  while (n + 1 < t.length && t[n + 1] <= utc) n++;
  const p = n - n % 2, info = k => ({ year: TERM_FROM + Math.floor(k / 24), index: k % 24, name: TERM_NAMES[k % 24], utc: t[k] });
  if (p < 0 || p + 2 >= t.length || t[p] > utc) return null;
  return { prev: info(p), next: info(p + 2) };
}

// ── 음력 ──
const lunarYear = y => {
  if (y < LUNAR_FROM || y > LUNAR_TO) return null;
  const [start, leap, bits] = LUNAR_YEARS[y - LUNAR_FROM], count = leap ? 13 : 12, months = [];
  let j = start;
  for (let i = 0; i < count; i++) {
    const days = 29 + (bits >> (count - 1 - i) & 1), isLeap = leap > 0 && i === leap;
    months.push({ year: y, month: leap && i >= leap ? i : i + 1, leap: isLeap, days, jdn: j });
    j += days;
  }
  return { start, end: j, leap, months };
};
export const leapMonthOf = y => lunarYear(y)?.leap ?? null;
export function lunarFromJdn(j) {
  const guess = fromJdn(j).year;
  for (const y of [guess, guess - 1]) {
    const ly = lunarYear(y);
    if (!ly || j < ly.start || j >= ly.end) continue;
    const m = ly.months.findLast(x => x.jdn <= j);
    return { year: y, month: m.month, day: j - m.jdn + 1, leap: m.leap };
  }
  return null;
}
// { jdn } 또는 { error }
export function lunarToJdn(y, m, d, leap) {
  const ly = lunarYear(y);
  if (!ly) return { error: 'data_missing' };
  const mon = ly.months.find(x => x.month === m && x.leap === !!leap);
  if (!mon) return { error: leap ? 'invalid_leap_month' : 'invalid_date', leapMonth: ly.leap };
  if (d < 1 || d > mon.days) return { error: 'invalid_date', days: mon.days };
  return { jdn: mon.jdn + d - 1 };
}

// ── 표준시 ── 1950년부터 IANA tzdb Asia/Seoul과 같은 내용. [UTC 시작(초), 표준시 차(초), 서머타임(초)]
const at = (y, m, d, hh, mm = 0, ss = 0) => wall(y, m, d, hh, mm, ss);
const H9 = 32400, H85 = 30600;
export const SEOUL_ZONE = [
  [-Infinity, H9, 0],
  [at(1950, 3, 31, 15), H9, 3600], [at(1950, 9, 9, 14), H9, 0], [at(1951, 5, 5, 15), H9, 3600], [at(1951, 9, 8, 14), H9, 0],
  [at(1954, 3, 20, 15), H85, 0],
  [at(1955, 5, 4, 15, 30), H85, 3600], [at(1955, 9, 8, 14, 30), H85, 0], [at(1956, 5, 19, 15, 30), H85, 3600], [at(1956, 9, 29, 14, 30), H85, 0],
  [at(1957, 5, 4, 15, 30), H85, 3600], [at(1957, 9, 21, 14, 30), H85, 0], [at(1958, 5, 3, 15, 30), H85, 3600], [at(1958, 9, 20, 14, 30), H85, 0],
  [at(1959, 5, 2, 15, 30), H85, 3600], [at(1959, 9, 19, 14, 30), H85, 0], [at(1960, 4, 30, 15, 30), H85, 3600], [at(1960, 9, 17, 14, 30), H85, 0],
  [at(1961, 8, 9, 15, 30), H9, 0],
  [at(1987, 5, 9, 17), H9, 3600], [at(1987, 10, 10, 17), H9, 0], [at(1988, 5, 7, 17), H9, 3600], [at(1988, 10, 8, 17), H9, 0]
];
export function seoulOffset(utc) {
  let z = SEOUL_ZONE[0];
  for (const row of SEOUL_ZONE) { if (row[0] > utc) break; z = row; }
  return { std: z[1], dst: z[2], total: z[1] + z[2] };
}
// 벽시계 → UTC 후보. 0개면 건너뛴 시각, 2개면 두 번 지나간 시각.
function resolveSeoul(w) {
  const out = [];
  for (const total of [...new Set(SEOUL_ZONE.map(z => z[1] + z[2]))]) {
    const o = seoulOffset(w - total);
    if (o.total === total) out.push({ utc: w - total, ...o });
  }
  return out.sort((a, b) => a.utc - b.utc);
}
// 다른 나라 시간대는 실행 환경의 시간대 자료(Intl)를 빌린다.
const formats = new Map(); // 만드는 데 오래 걸려 시간대마다 한 번만 만든다
function intlOffset(zone) {
  let fmt = formats.get(zone);
  if (!fmt) try { formats.set(zone, fmt = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', era: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })); } catch { return null; }
  return utc => {
    const p = Object.fromEntries(fmt.formatToParts(new Date(utc * 1000)).map(x => [x.type, x.value]));
    return wall(+p.year, +p.month, +p.day, +p.hour, +p.minute, +p.second) - utc;
  };
}
// 그 순간에 쓰던 표준시와 서머타임
export function offsetAt(utc, zone) {
  if (zone === 'Asia/Seoul') return seoulOffset(utc);
  const off = intlOffset(zone), year = unwall(utc).year, total = off(utc), std = Math.min(total, off(wall(year, 1, 5)), off(wall(year, 7, 5)));
  return { std, dst: total - std, total };
}
export function resolveWall(w, zone) {
  if (zone === 'Asia/Seoul') {
    const list = resolveSeoul(w);
    if (list.length) return { list };
    const before = seoulOffset(w - H9 - 7200);
    return { list: [{ utc: w - before.total, ...before }], gap: true };
  }
  const off = intlOffset(zone);
  if (!off) return null;
  const year = unwall(w).year;
  const std = Math.min(off(wall(year, 1, 5)), off(wall(year, 7, 5)));
  const list = [];
  for (const total of new Set([off(w - 86400), off(w + 86400)])) if (off(w - total) === total) list.push({ utc: w - total, std: Math.min(std, total), dst: Math.max(0, total - std), total });
  if (list.length) return { list: list.sort((a, b) => a.utc - b.utc) };
  const total = off(w - 86400);
  return { list: [{ utc: w - total, std: Math.min(std, total), dst: Math.max(0, total - std), total }], gap: true };
}

// 균시차(초): 진태양시 - 평균태양시. Meeus 28장 간이식.
export function equationOfTime(utc) {
  const T = (utc / 86400 + 2440587.5 - 2451545) / 36525, R = Math.PI / 180;
  const L = (280.46646 + 36000.76983 * T) * R, M = (357.52911 + 35999.05029 * T) * R, e = 0.016708634 - 0.000042037 * T;
  const y = Math.tan((23.4392911 - 0.0130042 * T) / 2 * R) ** 2;
  return (y * Math.sin(2 * L) - 2 * e * Math.sin(M) + 4 * e * y * Math.sin(M) * Math.cos(2 * L) - y * y / 2 * Math.sin(4 * L) - 1.25 * e * e * Math.sin(2 * M)) / R * 240;
}

// 풀이하는 날이 사주로 어느 해·어느 달에 드는지. readSaju와 details가 함께 쓴다.
// day를 주면 그날 정오(한국 시각)의 절기로 정하고, 안 주면 그 달의 대부분을 차지하는 쪽으로 본다(1월은 앞 해의 섣달, 2월부터 그해).
export function sajuTime(year, month = null, day = null) {
  const M = Number.isInteger(month) && month >= 1 && month <= 12, D = M && Number.isInteger(day) && day >= 1 && day <= daysInMonth(year, month);
  const spring = termUtc(year, 2) ?? null, noon = D ? wall(year, month, day, 12) - 32400 : 0, near = D && spring !== null ? surroundingJeol(noon) : null;
  const own = near ? noon >= spring ? year : year - 1 : M && month === 1 ? year - 1 : year;
  const start = own < year && spring !== null ? unwall(spring + 32400) : null; // 절기 표가 끝난 뒤의 해는 날짜 없이 「2월 초」로 적는다
  return { year: own, month: M ? near ? (near.prev.index / 2 + 1) % 12 : month % 12 : null, day: D, term: near?.prev.name ?? null, before: own < year, spring: own === year ? null : start ? `${start.month}월 ${start.day}일` : '2월 초' };
}
