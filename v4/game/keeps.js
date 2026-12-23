// 길에서 생긴 것. 규칙은 한 줄이다: 걸어온 기록에서 답을 고른 기록만 읽어, 고장마다 마지막으로 고른 장면의 답 하나에 이름 하나.
// - 읽는 것: 기록의 장면 id와 답 id뿐이다. 점수, 축, 결, 사주 값, 회차, 길 씨앗은 읽지 않는다(이 파일은 그런 값을 받는 자리도 없다).
// - 같은 기록이면 늘 같은 값이다. 어디에도 굳혀 두지 않고 볼 때마다 다시 셈한다(지난 여정도 그 여정의 기록만 있으면 된다).
// - 더 좋고 덜 좋은 것이 없다. 등급, 「새로 얻음」, 몇 개 가운데 몇 개, 빈 칸은 만들지 않는다. 고장마다 꼴이 하나이고 이름만 한 일을 따른다.
// - 창의 메모리에만 있다. 기기, 주소, 결과 엽서(링크), 공유 그림에는 싣지 않는다(이 파일은 저장소와 주소를 건드리지 않는다).
import { REGIONS, SCENE_BY_ID } from '../engine/scenes.js';
import { NEXT } from './story.js';
import { KEEP_NAMES } from './keeps-text.js';

const ORDER = REGIONS.map((r) => r.id);
const list = (v) => (Array.isArray(v) ? v : []);
/** 고장의 꼴 이름(「소리 한 병」). 모르는 고장이면 빈 글 */
export const shapeOf = (region) => NEXT.pocket.shape[region] || '';

/** 답 하나의 이름. 표에 없으면 from과 name이 빈 글이고, 쪽지에는 고장의 꼴 이름만 적힌다(모자랄 때 이름). */
export function keepOf(region, sceneId, choiceId) {
  const row = KEEP_NAMES[sceneId], hit = row && Object.hasOwn(row.names, choiceId) ? row.names[choiceId] : null, shape = shapeOf(region);
  const from = hit ? row.from : '', name = hit ? hit[0] : '';
  return { region, sceneId, choiceId, shape, from, name, text: [from, shape, name].filter(Boolean).join(' · ') };
}

/**
 * 걸어온 기록 → 길에서 생긴 것. 고장의 차례대로, 답을 고른 고장마다 꼭 하나.
 * history: session.history. 답을 고른 기록({ sceneId, choiceId })만 읽고 우물과 짧은 물음의 답({ itemId })은 건너뛴다.
 * except: 아직 보여 주지 않을 고장(지금 걷고 있는 고장). 화면이 넘긴다. 셈이 달라지는 것이 아니라 보이는 때만 늦춘다.
 */
export function keepsOf(history, { except = null } = {}) {
  const last = new Map();
  for (const h of list(history)) {
    if (!h || !h.choiceId || h.itemId) continue;
    const sc = SCENE_BY_ID[h.sceneId]; if (!sc || sc.kind !== 'choice' || !ORDER.includes(sc.region)) continue;
    last.set(sc.region, h); // 같은 고장에서 뒤에 고른 것이 앞의 것을 덮는다
  }
  return ORDER.filter((r) => last.has(r) && r !== except).map((r) => keepOf(r, last.get(r).sceneId, last.get(r).choiceId));
}
/** 그 고장에서 생긴 것 하나(없으면 null) */
export const keepFor = (history, region) => keepsOf(history).find((k) => k.region === region) || null;

const COUNT = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱'];
/** 결과 머리의 한 줄. 멈춘 길과 맛보기 길은 지난 만큼의 수로 적는다. 하나도 없으면 빈 글 */
export function keptLine(history) {
  const n = keepsOf(history).length, word = COUNT[n];
  return word ? NEXT.resultHead(word, n === 1 ? '를' : '을') : '';
}
