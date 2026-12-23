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
  const m = ((a.hour * 60 + a.minute - 60) % 1440 + 1440) % 1440; return `서머타임이 있던 때라 ${timeText(a.hour, a.minute)}을 ${timeText(Math.floor(m / 60), m % 60)}으로 읽었습니다.`;
}
// 긴 이름을 낱말 사이에서 두 줄로 끊는다(낱말 가운데서는 끊지 않는다). 짧으면 한 줄 그대로.
export function twoLines(title, min = 9) { const t = String(title || '').trim(), ws = t.split(/\s+/); if (t.length <= min || ws.length < 2) return [t]; let best = 1, gap = Infinity; for (let i = 1; i < ws.length; i++) { const a = ws.slice(0, i).join(' ').length, b = ws.slice(i).join(' ').length, g = Math.abs(a - b) + (a > b ? .5 : 0); if (g < gap) { gap = g; best = i; } } return [ws.slice(0, best).join(' '), ws.slice(best).join(' ')]; }
// 더 걷기 전과 뒤에 달라진 자리(네 글자와 갈래)
const RANK = { open: 0, leaning: 1, clear: 2 };
export function changedSlots(before, after) { const out = []; if (!before || !after) return out; for (const grp of ['axes', 'traits']) for (const k of Object.keys(after[grp] || {})) { const a = (before[grp] || {})[k] || {}, b = after[grp][k] || {}, sa = Math.sign(a.lean || 0), sb = Math.sign(b.lean || 0); if ((a.tier || 'open') !== (b.tier || 'open') || ((b.tier || 'open') !== 'open' && sa !== sb)) out.push({ key: k, grp, name: b.name || k, from: a.tier || 'open', to: b.tier || 'open', up: (RANK[b.tier] || 0) > (RANK[a.tier] || 0) }); } return out; }
export const TIER_KO = { clear: '뚜렷함', leaning: '조금 기움', open: '아직 모름' };
