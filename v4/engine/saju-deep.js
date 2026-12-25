// 긴 풀이: 미리 써 둔 글(data/saju-deep-text.js)에서 짧은 풀이와 같은 열쇠의 글을 골라 준다. 실행 중에 글을 짓지 않는다.
// 글이 커서 처음 화면에서는 받지 않고, 결과를 펼 때 이 파일을 뒤늦게 부른다.
import { ADULT, YOUNG } from './data/saju-deep-text.js';

export const PARTS = [['why', '왜 그렇게 읽나'], ['how', '생활에서는'], ['good', '힘이 되는 때'], ['hard', '지치기 쉬운 때'], ['tryit', '해 볼 만한 것']];
const FROM = { nature: [['stem', '태어난 날의 글자'], ['force', '가장 짙은 기운']], work: [['work', '']], relation: [['relation', '사람을 대하는 모습'], ['bond', '가까운 자리와 만나는 모양']], money: [['money', '']], rest: [['rest', '']], flow: [['luck', '지금 지나는 십 년'], ['year', '올해']] };

/** 갈래 하나의 긴 풀이. [{ title, parts: [{ name, text }] }]. 열쇠나 글이 없으면 그 도막을 뺀다(없는 글을 지어내지 않는다). */
export function deepOf(keys, id) {
  const book = keys?.young ? YOUNG : ADULT;
  const own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : null);
  return (own(FROM, id) || []).map(([table, title]) => {
    const row = own(own(book, table), own(keys, table));
    return { title, parts: row ? PARTS.filter(([k]) => row[k]).map(([k, name]) => ({ name, text: row[k] })) : [] };
  }).filter((d) => d.parts.length);
}
