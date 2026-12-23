// 답을 사람이 읽는 말로 바꾼다(3D 없이도 쓰는 작은 도구).
export function timeText(h, mi) { const ap = h < 12 ? '오전' : '오후', hh = h % 12 === 0 ? 12 : h % 12; return `${ap} ${hh}시${mi ? ' ' + mi + '분' : ''}`; }
export function summarize(a) {
  return { date: `${a.calendar === 'lunar' ? '음력' : '양력'} ${a.year}. ${a.month}. ${a.day}.${a.calendar === 'lunar' && a.leap ? ' 윤달' : ''}`, time: a.timeUnknown ? '시각 모름' : timeText(a.hour, a.minute), gender: a.gender === 'F' ? '여자' : a.gender === 'M' ? '남자' : '', place: a.place ? a.place.name : '태어난 곳 모름' };
}
