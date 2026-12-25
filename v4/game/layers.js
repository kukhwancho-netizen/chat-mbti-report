// 문의 표시: 문 번호, 등불 점, 어느 글을 쓸지 고르는 순수한 셈. 화면도 저장소도 주소도 건드리지 않는다.
// 세계 하나가 문 하나다(첫째 문 나보다 큰 숲 ~ 일곱째 문 별이 돋는 들판). 쉬는 자리와 이름이 적힌 문은 세지 않는다. 문은 위아래가 아니라 안쪽으로 이어진다.
// 짧은 길(맛보기, 멈춘 깊은 길)도 지난 고장의 차례로 센다. 등불 점은 늘 일곱이고 지난 만큼 켜진다.
// 화면(journey.js, flat.js)은 문패와 넘어감의 글(story.js의 NEXT)을 바로 읽지 않고 이 파일을 거친다.
import { REGIONS, SCENE_BY_ID } from '../engine/scenes.js';
import { STORY, NEXT } from './story.js';

export const LAMPS = REGIONS.length; // 등불 점의 수(일곱)
const ORDER = REGIONS.map((r) => r.id), NAMES = ORDER.map((id) => NEXT.layer[id]);
const list = (v) => (Array.isArray(v) ? v : []);
const picked = (h) => !!h && !!h.choiceId && !h.itemId; // 답을 고른 기록(우물과 짧은 물음의 답은 아니다)
/** 이번 길이 지나는 고장의 차례. plan이 없으면 일곱 고장 모두 */
const roadOf = (plan) => { const ids = list(plan).map((p) => p && p.region).filter((id) => ORDER.includes(id)); return ids.length ? ids : ORDER; };

/** 세계의 문 번호(1부터). 이름이 적힌 문과 모르는 곳은 0 */
export function layerOf(region, plan) { return roadOf(plan).indexOf(region) + 1; }
/** 문의 이름(「둘째 문」). 세지 않는 곳은 빈 글 */
export function layerName(region, plan) { return NAMES[layerOf(region, plan) - 1] || ''; }
/** 등불 점 일곱: 켜진 수 n만큼 앞에서부터 true */
export function lamps(n) { const on = Math.max(0, Math.min(LAMPS, n | 0)); return Array.from({ length: LAMPS }, (_, i) => i < on); }
/** 등불 점을 글로(화면낭독기): 「일곱 문 가운데 둘째 문」. 문을 세지 않는 곳(쉬는 자리, 이름이 적힌 문)은 켜진 수만 */
export function lampsLabel(n, counted = true) { const on = Math.max(0, Math.min(LAMPS, n | 0)); return counted && NAMES[on - 1] ? NEXT.lampsAt(NAMES[on - 1]) : NEXT.lampsLit(on); }
/** 지금까지 지난 고장의 수(답을 하나라도 고른 고장). 이름이 적힌 문 앞의 등불에 쓴다 */
export function walkedCount(history) { return new Set(list(history).filter(picked).map((h) => (SCENE_BY_ID[h.sceneId] || {}).region).filter((r) => ORDER.includes(r))).size; }

/**
 * 고장에 들어설 때의 문패. { layer, on, line }
 * - 고장: 작은 글(「둘째 문」), 켜진 등불 수(지금 고장까지), 들어설 때의 한 줄.
 * - 이름이 적힌 문('dawn')과 모르는 곳: 문 번호와 한 줄이 없다. 등불은 지난 고장만큼 켜져 있다(walked. 없으면 길의 길이).
 * scene과 history는 달의 한 줄(곰의 사촌)을 낼지 가리는 데만 쓴다.
 */
export function doorplate(region, { plan = null, scene = null, history = null, walked = null } = {}) {
  const n = layerOf(region, plan);
  if (!n) return { layer: '', on: Math.max(0, Math.min(LAMPS, walked == null ? roadOf(plan).length : walked | 0)), line: '' };
  return { layer: NAMES[n - 1] || '', on: n, line: [NEXT.enter[region] || '', cousin(region, scene, history) ? NEXT.innCousin : ''].filter(Boolean).join(' ') };
}
// 「곰의 사촌」: 숲에서 열매지기 곰(merchant)을 만났고, 달의 첫 장면이 셈을 치르는 자리(inn_bill)이며, 거기 주인이 상인 차림으로 서 있을 때만 낸다.
const merchants = (cast) => list(cast).filter((c) => c && c.role === 'merchant');
function cousin(region, scene, history) {
  if (region !== 'inn' || !scene || scene.id !== 'inn_bill') return false;
  const here = merchants(scene.cast); if (here.length !== 1 || here[0].id !== 'host') return false;
  const past = list(history).filter(picked).map((h) => SCENE_BY_ID[h.sceneId]).filter(Boolean);
  return !past.some((sc) => sc.region === 'inn') && past.some((sc) => sc.region === 'market' && merchants(sc.cast).length > 0);
}

/** 문패가 머무는 시간(ms): 바탕 1.7초에 한 줄의 길이만큼 더한다(많아야 1.5초). 눌러 넘길 수 있다 */
export function plateHold(line) { return 1700 + Math.min(1500, [...String(line || '')].length * 30); }

// 웃지 않는 장면(이별, 돌봄, 미안함). 이 장면을 만난 여정에서는 가벼운 한 줄을 내지 않는다
const GRAVE = ['inn_farewell', 'flood_kite', 'star_question'];
/**
 * 쉬는 자리의 첫 글. 떠나온 고장의 한 줄 + 별이 켜질까 말까 한다.
 * - again(「나머지 이어 걷기」 바퀴): 떠날 때의 글과 새 별이 없다. 모닥불만 말한다.
 * - 가벼운 한 줄(계단 하나뿐)은 회차에서 나온 곁가지 값(sideValue: round.js의 side)이 고른 판에서만, 그 고장 우물에 돌을 놓지 않았고(stone)
 *   웃지 않는 장면을 만나지 않았을 때만 낸다. 한 여정에 많아야 한 번이다.
 * - 떠날 때의 글이 없는 곳은 옛 글(「○○에서 여기까지 왔다.」)로 받는다.
 */
export function restLine(prev, { again = false, sideValue = null, stone = false, history = null } = {}) {
  if (again) return NEXT.restAgain;
  const lite = sideValue != null && ((sideValue >>> 0) % 2) === 0 && !stone && !list(history).some((h) => h && GRAVE.includes(h.sceneId)) ? NEXT.leaveLight[prev] : '';
  const line = lite || NEXT.leave[prev];
  return line ? STORY.rest.passedWith(line) : STORY.rest.passed((STORY.regions[prev] || {}).name || '');
}
/** 그 고장 우물에 돌을 놓았는가. memories: 엔진의 memories(session). 놓은 돌이 있는지만 본다(점수는 읽지 않는다) */
export function stoneAt(memories, region) { return list(memories).some((m) => m && m.region === region && !['none', 'unknown', 'skip'].includes(m.kind)); }

/**
 * 쉬는 자리의 주머니 속말. nth: 몇째 쉬는 자리인가(1부터). 첫째와 둘째에서만 나온다.
 * - 첫째: 뭐가 들어 있다(병이면 「작은 병이다」까지).  - 둘째: 넣은 기억은 없다(그 고장 우물에 돌을 놓은 판은 이 문장을 뺀다).
 */
export function pocketLine(nth, keep, { stone = false } = {}) {
  if (!keep) return '';
  if (nth === 1) return NEXT.pocket.first(/병$/.test(keep.shape) ? NEXT.pocket.bottle : '');
  if (nth === 2) return NEXT.pocket.second(stone ? '' : NEXT.pocket.noMemory);
  return '';
}
/** 이름이 적힌 문 앞의 물음과 속말 */
export const dawnTalk = () => ({ ask: NEXT.dawnAsk, pocket: NEXT.dawnPocket });
