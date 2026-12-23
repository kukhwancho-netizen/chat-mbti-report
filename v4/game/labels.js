// 답을 사람이 읽는 말로 바꾼다(3D 없이도 쓰는 작은 도구).
export function timeText(h, mi) { const ap = h < 12 ? '오전' : '오후', hh = h % 12 === 0 ? 12 : h % 12; return `${ap} ${hh}시${mi ? ' ' + mi + '분' : ''}`; }
export function summarize(a) {
  return { date: `${a.calendar === 'lunar' ? '음력' : '양력'} ${a.year}. ${a.month}. ${a.day}.${a.calendar === 'lunar' && a.leap ? ' 윤달' : ''}`, time: a.timeUnknown ? '시각 모름' : timeText(a.hour, a.minute), gender: a.gender === 'F' ? '여자' : a.gender === 'M' ? '남자' : '', place: a.place ? a.place.name : '태어난 곳 모름' };
}

// 긴 이름을 낱말 사이에서 두 줄로 끊는다(낱말 가운데서는 끊지 않는다). 짧으면 한 줄 그대로.
export function twoLines(title, min = 9) { const t = String(title || '').trim(), ws = t.split(/\s+/); if (t.length <= min || ws.length < 2) return [t]; let best = 1, gap = Infinity; for (let i = 1; i < ws.length; i++) { const a = ws.slice(0, i).join(' ').length, b = ws.slice(i).join(' ').length, g = Math.abs(a - b) + (a > b ? .5 : 0); if (g < gap) { gap = g; best = i; } } return [ws.slice(0, best).join(' '), ws.slice(best).join(' ')]; }
// 더 걷기 전과 뒤에 달라진 자리(네 글자와 갈래)
const RANK = { open: 0, leaning: 1, clear: 2 };
export function changedSlots(before, after) { const out = []; if (!before || !after) return out; for (const grp of ['axes', 'traits']) for (const k of Object.keys(after[grp] || {})) { const a = (before[grp] || {})[k] || {}, b = after[grp][k] || {}, sa = Math.sign(a.lean || 0), sb = Math.sign(b.lean || 0); if ((a.tier || 'open') !== (b.tier || 'open') || ((b.tier || 'open') !== 'open' && sa !== sb)) out.push({ key: k, grp, name: b.name || k, from: a.tier || 'open', to: b.tier || 'open', up: (RANK[b.tier] || 0) > (RANK[a.tier] || 0) }); } return out; }
export const TIER_KO = { clear: '뚜렷함', leaning: '조금 기움', open: '아직 모름' };
