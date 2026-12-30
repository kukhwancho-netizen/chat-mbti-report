// 주소의 # 뒤(결과 엽서가 실려 오는 자리)를 다루는 순수 함수. boot.js가 가장 먼저 쓴다: 읽기 전에 주소창에서 지우는 일.
// 창·문서·저장소를 건드리지 않는다. node에서 바로 시험한다: tests/note_code.test.mjs
/** 엽서를 연 창의 주소에 남겨도 되는 물음표 뒤 값(round.js의 OPEN_KEYS와 같다: 3D 끄기, 움직임 줄이기, 파일 보관함 끄기). */
export const KEEP_KEYS = Object.freeze(['nogl', 'rm', 'nosw']);
/** 메모리로 옮기는 # 뒤 글자의 길이. 받는 쪽은 200자까지만 엽서로 읽고, 한 글자 더 옮겨 넘친 것을 알아본다. */
export const TAIL_MAX = 201;

/** 주소의 # 뒤 글자(# 는 뺀다). 없거나 주소가 깨져 있으면 빈 글. */
export function tailOf(href) { try { return new URL(String(href)).hash.slice(1, 1 + TAIL_MAX); } catch (_) { return ''; } }
/** 엽서 꼴일 수 있는가: r로 시작한다(판이 바뀌어도 그대로인 표시). 풀어 보는 일은 engine/persona-cards-note.js의 readNote가 한다. */
export const noteLike = (tail) => typeof tail === 'string' && tail[0] === 'r';
/**
 * # 뒤를 뗀 주소를 돌려준다. strip이면 물음표 뒤도 KEEP_KEYS만 남긴다(엽서를 연 창).
 * 늘 절대 주소다: 경로가 `//`로 시작해도 다른 곳의 주소로 읽히지 않아, 주소창을 고쳐 쓰는 일이 막히지 않는다. 깨진 주소면 null.
 */
export function cleanHref(href, { strip = false } = {}) {
  let u; try { u = new URL(String(href)); } catch (_) { return null; }
  u.hash = '';
  if (strip) { const keep = []; for (const k of KEEP_KEYS) if (u.searchParams.has(k)) keep.push(`${k}=${encodeURIComponent(u.searchParams.get(k))}`); u.search = keep.join('&'); }
  return u.href;
}
