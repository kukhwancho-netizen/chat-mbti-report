// 회차: 여정마다 한 번 뽑는 무작위 값. 길을 섞는 씨앗을 여기서 만든다. 태어난 날은 섞지 않는다.
// 회차, 길 씨앗, 카드 소금은 모두 이 창의 메모리에만 둔다. 주소에도 기기에도 다른 곳에도 쓰지 않는다.
// 이 파일은 순수 함수만 둔다(창·문서·저장소를 건드리지 않는다). node에서 바로 시험한다: tests/round.test.mjs

/** 32비트 값을 빠짐없이 하나씩 다른 값으로 옮기는 섞기(되돌릴 수 있다). mix32(0)은 0이다. */
export const mix32 = (x) => { x = Math.imul(x ^ (x >>> 16), 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); return (x ^ (x >>> 16)) >>> 0; };
const fnv = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return h >>> 0; };

/** 태어난 날에서 나오는 옛 씨앗. 회차 0(시험 길, 무작위 값을 못 뽑는 기기)에서만 쓴다. */
export function birthSeed(a) { return ((a.year * 372 + a.month * 31 + a.day) * 24 + (a.timeUnknown ? 25 : a.hour)) >>> 0; }
/** 길 씨앗(숫자 하나). 회차가 0이 아니면 회차에서만 만든다: 태어난 날이 달라도 같다. 회차 0이면 옛 식 그대로다. */
export const roadSeed = (round, answers) => ((round >>> 0) ? mix32(round >>> 0) : birthSeed(answers));
/**
 * 곁가지: 재지 않는 겉모습(하늘의 달, 가벼운 줄의 자리, 스치는 배역)을 회차에서만 고른다. 길 씨앗과 태어난 날은 받지 않는다.
 * salt는 무엇을 고르는지의 이름('moon', 'guest:market' …). 돌려주는 값은 32비트 수이고 `side(round, 'moon') % 3`처럼 쓴다. 같은 회차면 늘 같다.
 */
export const side = (round, salt) => mix32((mix32(((round >>> 0) ^ 0x9e3779b9) >>> 0) ^ fnv(salt)) >>> 0);

const draw32 = () => { try { const u = new Uint32Array(1); globalThis.crypto.getRandomValues(u); return u[0]; } catch (_) { return null; } };
/**
 * 여정을 시작할 때(태어난 때를 묻기 전에) 한 번 부른다 → { round, cardSalt }. 둘 다 0이 아닌 32비트 값이고 서로 따로 뽑는다.
 * - 주소의 round=숫자(시험용. 로컬 주소에서만 읽힌다, gateQuery): 그 회차로 고정한다. 소금도 회차에서 만들어 화면이 되풀이된다. round=0이면 옛 식.
 * - testRoad(at= 으로 들어온 시험 길, 시험 손잡이): 회차 0, 소금 없음. 지금까지의 시험과 화면 갈무리가 그대로다.
 * - 그 밖에는 회차와 소금을 무작위로 뽑는다. 못 뽑는 기기는 회차 0, 소금 없음으로 간다(옛 식).
 * cardSalt가 null이면 결과 카드의 글 고르기에 길 씨앗을 그대로 쓴다(game/cards.js).
 */
export function drawRound(query, { testRoad = false, random = draw32 } = {}) {
  const q = query ? query.get('round') : null;
  if (q != null && /^\d{1,10}$/.test(q) && +q <= 0xffffffff) { const round = +q; return { round, cardSalt: round ? side(round, 'card') : null }; }
  if (testRoad) return { round: 0, cardSalt: null };
  const a = random(), b = random();
  if (a == null || b == null) return { round: 0, cardSalt: null };
  return { round: (a >>> 0) || 1, cardSalt: (b >>> 0) || 1 };
}
/**
 * 결과 카드에 넘길 결과. 카드의 글 고르기에 쓰는 씨앗 자리(result.seed)에 판마다 따로 뽑은 소금을 넣은 얕은 사본이다.
 * 소금은 태어난 날에서도 길 씨앗에서도 나오지 않은 값이라, 카드의 글만 보고는 둘을 되짚을 수 없다. 잰 값(눈금, 네 글자, 결)은 건드리지 않는다.
 * 소금이 없으면(null: 회차 0) 받은 결과를 그대로 돌려준다(옛 식: 길 씨앗으로 고른다).
 */
export const saltedResult = (persona, cardSalt) => (cardSalt == null || !persona ? persona : { ...persona, seed: String(cardSalt) });

// ── 시험용 주소 값의 문. 공개 주소에서는 아래 OPEN_KEYS만 읽고 나머지는 없는 것으로 친다 ──
/** 어디서나 읽는 값: 3D 끄기, 움직임 줄이기, 파일 보관함 끄기. 태어난 때나 길과 얽히지 않는다. */
export const OPEN_KEYS = Object.freeze(['nogl', 'rm', 'nosw']);
/** 로컬 주소에서만 읽는 시험용 값. 목록에 없는 값도 공개 주소에서는 읽히지 않는다(여기에는 지금 쓰는 것을 적어 둔다). */
export const TEST_KEYS = Object.freeze(['look', 'round', 'at', 'plan', 'pick', 'n', 'name', 'animal', 'color', 'q']);
/** 이 기기에서 띄운 주소인가: 127.0.0.1, localhost, [::1] 셋뿐이다. */
export const isLocalHost = (hostname) => ['127.0.0.1', 'localhost', '[::1]'].includes(String(hostname == null ? '' : hostname).toLowerCase());
/** 주소의 물음표 뒤 값을 걸러 돌려준다. 로컬 주소면 그대로, 아니면 OPEN_KEYS만 남긴 새 묶음. */
export function gateQuery(query, hostname) {
  if (isLocalHost(hostname)) return query;
  const out = new URLSearchParams(); for (const k of OPEN_KEYS) if (query.has(k)) out.set(k, query.get(k)); return out;
}
