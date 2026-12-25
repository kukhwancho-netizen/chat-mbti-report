// 답을 사람이 읽는 말로 바꾼다(3D 없이도 쓰는 작은 도구).
export function timeText(h, mi) { const ap = h < 12 ? '오전' : '오후', hh = h % 12 === 0 ? 12 : h % 12; return `${ap} ${hh}시${mi ? ' ' + mi + '분' : ''}`; }
export function summarize(a) {
  return { date: `${a.calendar === 'lunar' ? '음력' : '양력'} ${a.year}. ${a.month}. ${a.day}.${a.calendar === 'lunar' && a.leap ? ' 윤달' : ''}`, time: a.timeUnknown ? '시각 모름' : timeText(a.hour, a.minute), gender: a.gender === 'F' ? '여자' : a.gender === 'M' ? '남자' : '', place: a.place ? a.place.name : '태어난 곳 모름' };
}

// 답을 사주 엔진에 넣는 값으로 바꾼다(3D·글자 화면·시험이 같이 쓴다).
// 나라 안: 경도만 보정(모르면 엔진이 서울 경도로 셈한다). 나라 밖: 그 도시의 시간대와 경도. 나라 밖인데 어딘지 모르면 적은 시계 그대로.
export function sajuInput(a) {
  const p = a.place, abroad = !!(p && p.abroad), known = abroad && p.tz && typeof p.lon === 'number';
  const options = { dayBoundary: '23', trueSolarTime: false }; if (abroad && !known) options.placeTime = false;
  return { calendar: a.calendar, leapMonth: !!a.leap, year: a.year, month: a.month, day: a.day, hour: a.timeUnknown ? null : a.hour, minute: a.timeUnknown ? 0 : a.minute, gender: a.gender,
    longitude: abroad ? (known ? p.lon : null) : (p ? p.lon : null), timeZone: abroad ? (known ? p.tz : 'UTC') : 'Asia/Seoul', options };
}
// 달리 읽힐 수 있을 때 할아버지가 할 말의 갈래(없으면 null)
export function altKind(saju) {
  const alts = (saju && saju.alternatives) || []; if (!alts.length) return null; if (!saju.pillars.hour) return 'unknown';
  const ks = new Set(alts.flatMap(x => x.kinds || [x.kind])); if (ks.has('term')) return 'term'; if (['minute_edge', 'place_edge', 'clock_repeat'].some(k => ks.has(k))) return 'edge'; if (ks.has('place_unknown')) return 'place'; return 'school'; // school: 보정하는 방식에 따라 갈리는 경우
}
// 서머타임을 뺀 때에만: 「서머타임이라 오전 5시 30분을 오전 4시 30분으로 읽었습니다.」
export function dstLine(a, saju) {
  if (!saju || !saju.method || !saju.method.dst || a.timeUnknown) return '';
  const raw = a.hour * 60 + a.minute - 60, m = (raw % 1440 + 1440) % 1440; /* 한 시간을 빼서 날이 넘어가면 「전날」을 붙인다 */
  const t1 = timeText(a.hour, a.minute), t2 = timeText(Math.floor(m / 60), m % 60);
  return `서머타임이 있던 때라 ${withJosa(t1, '을/를')} ${raw < 0 ? '전날 ' : ''}${withJosa(t2, '으로/로')} 읽었습니다.`;
}
// 떨어지면 읽기 어려운 두 낱말: 「한 시간」처럼 앞말이 뒷말을 꾸미는 한 글자이거나, 「시간 만에」처럼 뒷말이 혼자 서지 못하는 것
const FORE = new Set('앞 뒷 윗 한 두 세 네 첫 그 이 저 제 내 네 새 옛 온 몇 안 못 더 덜 꼭 다 또 늘 잘 막 좀 큰 긴 빈 갈 할 볼 쓸 올'.split(' ')), HIND = /^(만에|만의|때|때면|때는|줄|줄은|수|수가|수는|것|것을|것은|채|채로|뒤|뒤에|뒤에야|뒤에도|전에|전부터|적|데|뿐|만큼|번|번째|개|살|쪽|쪽으로|중|사이|동안|밖에)$/;
const sticks = (a, b) => FORE.has(a) || HIND.test(b);
/** 큰 제목에서 그런 두 낱말과, 짧은 마지막 낱말을 앞말에 붙여 둔다(줄 끝에 「말」 한 글자만 남지 않게) */
export function glue(t) { const ws = String(t || '').trim().split(/\s+/); return ws.map((w, i) => i === ws.length - 1 ? w : w + (sticks(w, ws[i + 1]) || (i === ws.length - 2 && ws[i + 1].length <= 2) ? '\u00a0' : ' ')).join(''); }
// 긴 이름을 낱말 사이에서 두 줄로 끊는다(낱말 가운데서는 끊지 않는다). 짧으면 한 줄 그대로.
export function twoLines(title, min = 9) { const t = String(title || '').trim(), ws = t.split(/\s+/); if (t.length <= min || ws.length < 2) return [t]; let best = 1, gap = Infinity; for (let i = 1; i < ws.length; i++) { const a = ws.slice(0, i).join(' ').length, b = ws.slice(i).join(' ').length, g = Math.abs(a - b) + (a > b ? .5 : 0) + (sticks(ws[i - 1], ws[i]) ? 9 : 0); if (g < gap) { gap = g; best = i; } } return [ws.slice(0, best).join(' '), ws.slice(best).join(' ')]; }
// 더 걷기 전과 뒤에 달라진 자리(네 글자와 갈래)
const RANK = { open: 0, leaning: 1, clear: 2 };
export function changedSlots(before, after) { const out = []; if (!before || !after) return out; for (const grp of ['axes', 'traits']) for (const k of Object.keys(after[grp] || {})) { const a = (before[grp] || {})[k] || {}, b = after[grp][k] || {}, sa = Math.sign(a.lean || 0), sb = Math.sign(b.lean || 0); if ((a.tier || 'open') !== (b.tier || 'open') || ((b.tier || 'open') !== 'open' && sa !== sb)) out.push({ key: k, grp, name: b.name || k, from: a.tier || 'open', to: b.tier || 'open', up: (RANK[b.tier] || 0) > (RANK[a.tier] || 0) }); } return out; }
export const TIER_KO = { clear: '뚜렷함', leaning: '조금 기움', open: '아직 모름' };

// 우물에서 기억을 물은 나이의 끝. 고개(dawn)와 결과를 다시 셈하는 자리(finish), 글자 화면이 모두 이것 하나를 쓴다.
export function askedRange(mem) { let to = 0; for (const m of (Array.isArray(mem) ? mem : [])) to = Math.max(to, m.askedTo || m.ageTo || 0); return { from: 3, to: Math.max(to, 12) }; }
// 미리 짚은 시기와 기억을 견준다. 물은 나이까지만 견주고, 그 뒤의 것은 later에 따로 둔다.
export function recallCompare(E, forecast, mem, untilAge) {
  const list = Array.isArray(mem) ? mem : [], asked = askedRange(list), fc = Array.isArray(forecast) ? forecast : []; let c;
  try { c = E.saju.comparePeriods(fc.filter(f => f.ageFrom <= asked.to), list, { untilAge: Math.min(untilAge, asked.to) }); } catch (_) { c = null; }
  c = { ...(c || { items: [], hits: 0, misses: 0, unforeseen: 0, chance: null, text: '' }) }; c.later = fc.filter(f => f.ageFrom > asked.to); c.asked = asked; c.answered = list.length > 0; return c;
}
// 떠올린 말(r)과 고른 길(c)을 견준 한 줄. 어느 한쪽이 꼭 가운데(0)면 기울었다고도, 닮거나 어긋났다고도 하지 않는다.
export function leanPair(r, c) {
  const side = (v) => (v.lean > 0 ? c.plus || '한쪽' : v.lean < 0 ? c.minus || '다른 쪽' : '가운데'), said = side(r), chose = side(c);
  if (!r.lean || !c.lean) return { badge: '반반', cls: '', said, chose };
  return r.lean > 0 === c.lean > 0 ? { badge: '닮음', cls: 'hit', said, chose } : { badge: '어긋남', cls: 'miss', said, chose };
}
// 견준 글 아래에 덧붙이는 한 줄. 우연을 셈했으면(chance) 그 이야기는 견준 글(text)이 이미 하므로 비우고, 셈하지 못했을 때만 까닭을 적는다.
export const chanceLine = (c) => (c && c.chance != null ? '' : '기억이 적어 우연히 겹칠 가능성은 계산하지 않았습니다.');
// 길 고르기에 적는 걸음 수와 걸리는 때. 걸음은 진행 표시와 같은 기준(고르는 장면 + 고장마다 우물 하나)으로 plan에서 센다. 분은 어림이다(고르는 장면 40초, 우물 물음 15초, 고장 넘어가기 25초).
export function roadSteps(plan) { let n = 0; for (const p of (plan || [])) n += (p.count || 0) + (p.recall ? 1 : 0); return n; }
export function roadNote(plan) { let sec = 0; for (const p of (plan || [])) sec += (p.count || 0) * 40 + (p.recall || 0) * 15 + 25 + Object.values(p.quick || {}).reduce((a, b) => a + (+b || 0), 0) * 8; /* 짧은 물음은 하나에 8초쯤 */ return `${roadSteps(plan)}걸음 · ${Math.max(5, Math.round(sec / 300) * 5)}분쯤`; }
// 길에서 부를 이름: 여덟 글자까지(그림 글자도 한 글자로 센다), 줄바꿈과 보이지 않는 글자는 뺀다. 화면에 넣을 때는 늘 esc()나 textContent를 쓴다.
export function cleanName(s) {
  const t = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f\u200b\u200c\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim(); if (!t) return '';
  let parts; try { parts = [...new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(t)].map(x => x.segment); } catch (_) { parts = Array.from(t); }
  return parts.slice(0, 8).join('').trim();
}
import { hasBatchim, josa, withJosa } from '../engine/josa.js'; // 받침에 맞는 토씨. 규칙은 그 파일 한 곳에만 둔다
export { hasBatchim, josa, withJosa };

// ---------- 태어난 날을 숫자로 적는 칸(그림 화면과 글자 화면이 함께 쓴다) ----------
export const YEAR_MAX = 2020;
export const daysIn = (y, m, lunar) => lunar ? 30 : new Date(Date.UTC(2000 + (y % 400), m, 0)).getUTCDate();
// 적은 숫자를 읽는다. 앞뒤 빈칸은 잘라 주고, 소수점이나 글자가 섞이면 받지 않는다
export const whole = (v) => { const t = String(v ?? '').trim(); return /^\d+$/.test(t) ? +t : NaN; };
// 적은 날이 왜 안 되는지. 되는 날이면 빈 글. 없는 윤달도 다음 물음으로 넘어가기 전에 여기서 알린다
export function dateFault(saju, y, m, d, cal, now = new Date()) {
  const lunar = cal !== 'solar', lo = lunar ? 1949 : 1950;
  if (![y, m, d].every(Number.isInteger)) return '년, 월, 일을 숫자로만 적어 주세요.';
  if (m < 1 || m > 12) return '달은 1부터 12 사이로 적어 주세요.';
  if (new Date(y, m - 1, d) > now) return '아직 오지 않은 날이에요. 다시 적어 주세요.';
  if (y < lo || y > YEAR_MAX) return `해는 ${lo}부터 ${YEAR_MAX} 사이로 적어 주세요. 그 밖의 해는 아직 풀이하지 못해요.`;
  if (d < 1 || d > daysIn(y, m, lunar)) return '그 달에 없는 날이에요.';
  const r = saju.computeSaju({ calendar: lunar ? 'lunar' : 'solar', leapMonth: cal === 'leap', year: y, month: m, day: d });
  return r.ok ? '' : r.message || '달력에 없는 날이에요.';
}
