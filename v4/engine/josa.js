// 받침에 맞는 토씨. 화면과 엔진이 모두 이 파일 하나를 쓴다.
// 한글이 아니면 숫자는 읽는 소리로, 그 밖에는 받침이 없는 것으로 본다. 끝에 붙은 따옴표·괄호와 한자 풀이 「갑인(甲寅)」의 괄호 속은 건너뛴다.
const QUOTE = /[\s"'”’」』\]!?.,~]+$/, bare = (word) => String(word || '').replace(QUOTE, '').replace(/\([一-鿿]+\)$/, '').replace(/[\s"'”’」』)\]!?.,~]+$/, '');
const endsRieul = (word) => { const w = bare(word), c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 === 8 : /[178lLrR]$/.test(w); };
export function hasBatchim(word) {
  const w = bare(word), ch = w.charCodeAt(w.length - 1); if (!w) return false;
  if (ch >= 0xac00 && ch <= 0xd7a3) return (ch - 0xac00) % 28 > 0; if (/[0-9]$/.test(w)) return '013678'.includes(w[w.length - 1]); if (/[lmnrLMNR]$/.test(w)) return true; return false;
}
/** josa('보름이', '은/는') → '는'. pair는 '은/는', '이/가', '을/를', '아/야', '이라/라', '과/와', '으로/로' 처럼 받침 있는 쪽을 앞에 적는다. '으로/로'만은 ㄹ 받침이면 뒤쪽이다(물로) */
export function josa(word, pair) { const [a, b] = pair.split('/'); return hasBatchim(word) && !(a === '으로' && endsRieul(word)) ? a : b; }
/** withJosa('물', '을/를') → '물을' */
export const withJosa = (word, pair) => `${word}${josa(word, pair)}`;
