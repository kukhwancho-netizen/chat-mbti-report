// 길에서 고른 행동으로 네 축과 일곱 갈래를 읽는다. 외부 호출·난수·시계 없이 같은 입력이면 같은 결과.
// 방법과 한계는 docs/persona.md. 가중치는 사람이 정한 값이며 실제 사람 자료로 검증하지 않았다.
import { AXES, TRAITS, REGIONS, SCENES, MORE_SCENE, WEIGHTS, PLANS, SOURCE_WEIGHTS, MEMORY_KINDS, MEMORY_ESCAPES, DATA_VERSION } from './scenes.js';
import { WELLS as WELL_DATA } from './scenes-recall.js';
import { GRAINS, SHARED, BUNDLES, bundleOf, membersOf, roadSigns, readGrains, opposite } from './persona-grains.js';
import { QUICK, QUICK_WEIGHT, BEATS, PARTS } from './scenes-quick.js';
import { INTROS, NOTCHES } from './quick-text.js';
import { SIDES, ALSO, PAIRS, WHOLE_NAMES } from './persona-grains-text.js';

export const AXIS_KEYS = Object.freeze(Object.keys(AXES));
export const TRAIT_KEYS = Object.freeze(Object.keys(TRAITS));
const DIMS = [...AXIS_KEYS, ...TRAIT_KEYS];
const N = DIMS.length;

// 조절값. 시험(tests/persona.sim.mjs)을 돌려 정했고, 실제 자료가 생기면 다시 맞춘다.
export const CONFIG = Object.freeze({
  gain: 2.6, // 가중치 1만큼의 차이가 선택을 얼마나 가르는지
  priorSd: 0.6, // 아무것도 모를 때의 폭
  // 결과를 낼 때는 「이 사람의 선택에 얼마나 뚜렷한 결이 있는가」도 함께 추정한다.
  // 결이 없으면(아무렇게나 고르면) 작은 폭이 이겨 모든 값이 0으로 모인다.
  spreads: [0.1, 0.3, 0.6, 1.0],
  margin: 0.05, // 0에서 이만큼은 떨어져 있어야 한쪽이라고 본다
  sure: 0.82, // 한쪽일 가능성이 이 이상일 때만 정한다
  settled: 1.5, // 장면을 고를 때, 이미 뚜렷하다고 보는 기준(추정값 ÷ 폭)
  leaning: 0.6, // 이 이상이면 「조금 기움」. 뚜렷하다고 말하지는 않는다 (고른 방법은 docs/persona.md)
  leaningEvidence: 2, // 기움이라 말하는 데 필요한 근거 수
  minEvidence: 3, // 같은 축을 가른 장면 수
  minRegions: 2, // 그 장면들이 걸친 고장 수
  minAnswers: 12, // 행동과 회상을 합쳐 이보다 적게 답한 판은 아무것도 정하지 않는다
  then: 2, // 어린 때와 그 뒤를 견주려면 양쪽에 근거가 저마다 이만큼은 있어야 한다
  spread: 0.45, // 한 시절 안에서 답 하나하나가 평균에서 벗어나는 폭(가상 사용자에서 잰 값)
  thenSame: 1.5, // 두 시절이 저마다 답의 퍼짐에 견주어 이만큼은 같은 쪽이고 지금 읽은 쪽과도 맞아야 「그대로」라고 한다
  thenGap: 3, // 두 시절이 반대쪽이고 그 차이가 답의 퍼짐에 견주어 이만큼은 되어야 「달라짐」이라고 한다 (docs/persona.md의 측정)
  minAlone: 8, // 행동만, 회상만 따로 볼 때의 최소 수
  clash: 0.75, // 행동과 회상이 서로 반대쪽일 가능성이 저마다 이 이상이면 어긋났다고 본다
  band: 1.2816, // 80% 구간
  sources: SOURCE_WEIGHTS, // 행동과 회상을 합칠 때의 비중
  jitter: 0.8, // 비슷하게 쓸모 있는 장면 사이에서 판마다 다르게 고르는 정도
  itemJitter: 1.7, // 회상 질문에서 같은 구실. 차례마다 후보가 둘셋뿐이라 더 크게 섞어야 고루 나온다
  more: 8, // 「조금 더 걷기」 한 번에 묻는 수
  echoBonus: 1.35, // 앞 선택이 돌아오는 장면을 조금 더 좋아한다
  // 깊은 우물. 주제마다 세 갈래를 따로 재고 위의 값과 섞지 않는다
  // 세부 결과 깊은 길 (docs/persona-grains.md). feed: 짧은 물음이 네 글자를 읽을 때 갖는 비중
  grain: Object.freeze({ count: 12, most: 10, rest: 8, sure: 0.9, minEvidence: 3, leaning: 0.7, leaningEvidence: 2, apart: 4, feed: 0.7, follow: 0.6, stray: 0.45, also: 0.7 }),
  well: Object.freeze({ count: 12, minAnswers: 6, minEvidence: 3, leaningEvidence: 2, share: 1, sure: 0.75, leaning: 0.55 }),
});

/** 깊은 우물의 주제. 결과를 본 뒤 openWell(session, id)로 연다. count는 한 번에 묻는 수. */
export const WELLS = Object.freeze(WELL_DATA.map(({ id, title, about }) => Object.freeze({ id, title, about, count: CONFIG.well.count })));
const WELL_SCENE = Object.freeze({ ...MORE_SCENE, id: 'well' });
// 짧은 물음. 길 위에서 묻는 것과 결과를 본 뒤에 묻는 것은 이름이 다르다(저장한 것을 되살릴 때 가른다)
const QUICK_SCENE = Object.freeze({ ...MORE_SCENE, id: 'quick' });
const REFILL_SCENE = Object.freeze({ ...MORE_SCENE, id: 'quick_more' });
// 나머지 도막을 이어 걸을 때. 고장마다 이름이 달라야 고장 사이에서 nextItem이 null을 주고 화면이 쉬어 간다
const REST_SCENES = new Map(REGIONS.map((r) => [r.id, Object.freeze({ ...MORE_SCENE, id: `quick_rest_${r.id}` })]));
const REST_IDS = new Set([...REST_SCENES.values()].map((x) => x.id));
const isQuick = (h) => h.sceneId === QUICK_SCENE.id || h.sceneId === REFILL_SCENE.id || REST_IDS.has(h.sceneId);
const quickById = new Map(QUICK.map((x) => [x.id, x]));
const grainById = new Map(GRAINS.map((x) => [x.id, x]));
const wellById = new Map(WELL_DATA.map((w) => [w.id, w]));
const wellHome = (id) => `well_${id}`;

const REGION_ORDER = Object.fromEntries(REGIONS.map((r, i) => [r.id, i]));
const imagined = (region, untilAge) => (untilAge === null ? null : untilAge < REGIONS[REGION_ORDER[region]].ages[0]);
// 아직 겪지 않은 일을 묻는가. 같은 시기 안에서도 질문마다 나이가 다를 수 있다
const ahead = (region, item, untilAge) => (untilAge === null ? null : untilAge < (item.age ?? REGIONS[REGION_ORDER[region]].ages[0]));
const lived = (region, untilAge) => untilAge !== null && untilAge >= REGIONS[REGION_ORDER[region]].ages[0];

const clone = (x) => JSON.parse(JSON.stringify(x));
const clamp = (x) => Math.max(-1, Math.min(1, x));
const round = (x) => Math.round(x * 1000) / 1000;

function hash(...parts) {
  let h = 2166136261;
  for (const ch of parts.join('|')) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const sourceOf = (h) => (isQuick(h) ? 'quick' : h.itemId ? 'recall' : 'action');
const counted = (h) => h.index >= 0; // 기억·「기억 안 남」·「말하지 않음」은 세지 않는다
// 깊은 우물의 답은 네 글자와 일곱 갈래를 셈하는 데 넣지 않는다
const onRoad = (h) => counted(h) && h.sceneId !== WELL_SCENE.id && !isQuick(h);
// 「조금 더 걷기」에서 답한 것은 home에 원래 회상의 id를 적어 둔다
const homeOf = (h) => (isQuick(h) ? QUICK_SCENE.id : h.home ?? h.sceneId);
const keyOf = (h) => (h.itemId ? `${homeOf(h)}/${h.itemId}` : h.sceneId);

/** scenes·weights를 바꿔 끼울 수 있는 엔진. 보정한 가중치를 시험할 때 쓴다. */
export function createEngine({ scenes = SCENES, weights = WEIGHTS, config = CONFIG } = {}) {
  const byId = new Map([...scenes, MORE_SCENE, WELL_SCENE, QUICK_SCENE, REFILL_SCENE, ...REST_SCENES.values()].map((s) => [s.id, s]));
  const choiceScenes = scenes.filter((s) => s.kind === 'choice');
  const recallOf = new Map(scenes.filter((s) => s.kind === 'recall').map((s) => [s.region, s]));
  const roadItems = [...recallOf.values()].flatMap((s) => s.recall.items.map((it) => [`${s.id}/${it.id}`, it]));
  const itemById = new Map([...roadItems, ...WELL_DATA.flatMap((w) => w.items.map((it) => [`${wellHome(w.id)}/${it.id}`, it])), ...QUICK.map((it) => [`${QUICK_SCENE.id}/${it.id}`, it])]);
  const vector = (w) => DIMS.map((d) => w[d] ?? 0);
  const vectors = new Map([
    ...choiceScenes.map((s) => [s.id, s.choices.map((c) => vector({ ...weights[s.id][c.id].axes, ...weights[s.id][c.id].traits }))]),
    ...roadItems.filter(([, it]) => it.answers).map(([key, it]) => [key, it.answers.map((x) => vector(x.weights))]),
    // 짧은 물음은 저마다 한 글자 쪽으로만 셈한다. 기질과 성품은 결을 모아 따로 읽는다
    ...QUICK.map((it) => [`${QUICK_SCENE.id}/${it.id}`, it.answers.map((x) => vector(AXES[it.of] ? { [it.of]: x.at * QUICK_WEIGHT } : {}))]),
  ]);
  const signs = roadSigns((dim, pick) => {
    const [scene, choice] = pick.split('/');
    if (!scene.includes(':')) return { ...weights[scene][choice].axes, ...weights[scene][choice].traits }[dim];
    const [region, item] = scene.split(':');
    return itemById.get(`${recallOf.get(region).id}/${item}`).answers.find((x) => x.id === choice).weights[dim];
  });

  // ── 추정: 선택 확률을 softmax로 두고 가장 그럴듯한 값과 그 둘레의 폭을 구한다
  function posterior(history, share, sdAxis = config.priorSd, sdTrait = sdAxis) {
    const z = new Array(N).fill(0);
    const prior = DIMS.map((_, i) => 1 / (i < AXIS_KEYS.length ? sdAxis : sdTrait) ** 2);
    let cov;
    for (let iter = 0; iter < 12; iter++) {
      const grad = z.map((v, i) => -prior[i] * v);
      const H = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => (i === j ? prior[i] : 0)));
      for (const h of history) {
        const X = vectors.get(keyOf(h));
        const { p, mean } = spread(X, z);
        const chosen = X[h.index];
        const part = share[sourceOf(h)];
        for (let i = 0; i < N; i++) grad[i] += part * config.gain * (chosen[i] - mean[i]);
        addInfo(H, X, p, mean, part);
      }
      cov = invert(H);
      let move = 0;
      for (let i = 0; i < N; i++) {
        let d = 0;
        for (let j = 0; j < N; j++) d += cov[i][j] * grad[j];
        d = Math.max(-0.6, Math.min(0.6, d));
        z[i] += d;
        move = Math.max(move, Math.abs(d));
      }
      if (move < 1e-7) break;
    }
    return { mean: z, cov, prior };
  }

  // 여러 폭으로 풀어 보고, 선택을 잘 설명하는 폭일수록 크게 친다(라플라스 근사)
  function reading(history, share = config.sources) {
    const fits = [];
    for (const a of config.spreads) for (const b of config.spreads) {
      const { mean, cov, prior } = posterior(history, share, a, b);
      let log = logDet(cov) / 2;
      for (let i = 0; i < N; i++) log += (Math.log(prior[i]) - prior[i] * mean[i] ** 2) / 2;
      for (const h of history) log += share[sourceOf(h)] * Math.log(spread(vectors.get(keyOf(h)), mean).p[h.index]);
      fits.push({ mean, cov, log });
    }
    const top = Math.max(...fits.map((f) => f.log));
    const total = fits.reduce((s, f) => s + Math.exp(f.log - top), 0);
    return DIMS.map((_, i) => {
      let m = 0; let square = 0; let plus = 0; let minus = 0;
      for (const f of fits) {
        const share = Math.exp(f.log - top) / total;
        const sd = Math.sqrt(f.cov[i][i]);
        m += share * f.mean[i];
        square += share * (f.mean[i] ** 2 + sd ** 2);
        plus += share * normal((f.mean[i] - config.margin) / sd);
        minus += share * normal((-f.mean[i] - config.margin) / sd);
      }
      return { mean: m, sd: Math.sqrt(Math.max(0, square - m * m)), sure: Math.max(plus, minus) };
    });
  }

  function spread(X, z) {
    const u = X.map((x) => config.gain * x.reduce((s, v, i) => s + v * z[i], 0));
    const top = Math.max(...u);
    const e = u.map((v) => Math.exp(v - top));
    const sum = e.reduce((a, b) => a + b, 0);
    const p = e.map((v) => v / sum);
    const mean = new Array(N).fill(0);
    X.forEach((x, c) => { for (let i = 0; i < N; i++) mean[i] += p[c] * x[i]; });
    return { p, mean };
  }

  function addInfo(H, X, p, mean, part) {
    const k2 = part * config.gain ** 2;
    X.forEach((x, c) => {
      for (let i = 0; i < N; i++) {
        const a = k2 * p[c] * (x[i] - mean[i]);
        if (a !== 0) for (let j = 0; j < N; j++) H[i][j] += a * (x[j] - mean[j]);
      }
    });
  }

  /** 후보 가운데 지금 헷갈리는 축과 갈래의 폭을 가장 많이 줄일 것을 고른다. */
  function mostTelling(session, pool, keyFor, { boost = () => 1, jitter = config.jitter, focus = null } = {}) {
    if (pool.length < 2) return pool[0] ?? null;
    const answered = session.history.filter(onRoad);
    const { mean, cov } = posterior(answered, config.sources);
    const need = DIMS.map((d, i) => {
      const settled = Math.abs(mean[i]) / Math.sqrt(cov[i][i]) >= config.settled;
      return (focus ? (focus.includes(d) ? 1 : 0.1) : i < AXIS_KEYS.length ? 1 : 0.6) * (settled ? 0.35 : 1);
    });
    const precision = invert(cov);
    let best = null;
    for (const one of pool) {
      const key = keyFor(one);
      const X = vectors.get(key);
      const at = spread(X, mean);
      const H = precision.map((row) => row.slice());
      addInfo(H, X, at.p, at.mean, 1);
      const after = invert(H);
      let gain = 0;
      for (let i = 0; i < N; i++) gain += need[i] * (cov[i][i] - after[i][i]);
      gain *= boost(one) * (1 - jitter / 2 + jitter * hash(session.seed, answered.length, key));
      if (!best || gain > best.gain) best = { one, gain };
    }
    return best.one;
  }

  // ── 길의 순서. 고장마다 들어서는 장면(a)으로 시작해 떠날 무렵 장면(b)으로 끝나고, 회상이 뒤따른다
  function steps({ plan, untilAge, extra = [] }) {
    const out = [];
    for (const { region, count, recall, quick } of plan) {
      // 짧은 물음은 첫 장면 뒤와 고장을 떠나기 전, 두 번에 나눈다. 두 도막을 다 걸으면 하나씩, 하나만 걸으면 반씩이다
      const asks = (part, n, beat = null) => ({ region, recall: QUICK_SCENE.id, questions: n, memory: false, quick: true, part, both: parts.length > 1, beat });
      const parts = PARTS.filter((x) => quick?.[x]);
      const half = parts.length === 1 ? Math.ceil(quick[parts[0]] / 2) : 0;
      const [early, late] = !parts.length ? [[], []] : parts.length > 1 ? parts.map((x) => [asks(x, quick[x])]) : [half, quick[parts[0]] - half].map((n, b) => (n ? [asks(parts[0], n, b)] : []));
      for (let i = 0; i < count; i++) {
        out.push({ region, part: i === 0 ? 'a' : i === count - 1 ? 'b' : null });
        if (i === 0) out.push(...early);
      }
      if (!count) out.push(...early);
      if (!recall) { out.push(...late); continue; }
      const memory = lived(region, untilAge);
      const turns = new Set(recallOf.get(region).recall.items.filter((it) => it.at).map((it) => it.at)).size;
      out.push({ region, recall: recallOf.get(region).id, memory, questions: Math.min(turns, memory ? recall - 1 : recall) });
      out.push(...late);
    }
    for (const { count, focus, well, quick, of, rest, each, regions } of extra) if (rest) plan.slice(0, regions).forEach((x, turn) => out.push({ region: x.region, recall: REST_SCENES.get(x.region).id, questions: each, memory: false, quick: true, part: rest, both: true, beat: null, rest: true, turn }));
    else if (quick) out.push({ region: plan.at(-1).region, recall: REFILL_SCENE.id, questions: count, memory: false, quick: true, of });
    else out.push({ region: plan.at(-1).region, recall: (well ? WELL_SCENE : MORE_SCENE).id, questions: count, memory: false, focus, well });
    return out;
  }

  /** 지금 서 있는 곳. 다 지났으면 step이 null. */
  function progress(session) {
    let pos = 0;
    const all = steps(session);
    for (let i = 0; i < all.length; i++) {
      const step = all[i];
      const size = step.recall ? step.questions + (step.memory ? 1 : 0) : 1;
      const own = session.history.slice(pos, pos + size);
      if (own.length < size) return { step, done: i, total: all.length, own, size };
      pos += size;
    }
    return { step: null, done: all.length, total: all.length, own: [], size: 0 };
  }

  function pick(session, step) {
    if (step.recall) return byId.get(step.recall);
    const used = new Set(session.history.map((h) => h.sceneId));
    const open = choiceScenes.filter((s) => s.region === step.region && !used.has(s.id) && matches(s.requires, session.state));
    const part = open.filter((s) => s.part === step.part);
    return mostTelling(session, part.length ? part : open, (s) => s.id, { boost: (s) => (s.requires || echoOf(s, session.state) ? config.echoBonus : 1) });
  }

  // 앞 선택에 맞춰 자막·사람·날씨를 바꾼 장면
  function stage(session, scene) {
    const { echoes, requires, part, story, fixedWeather, recall, ...open } = scene;
    const out = clone(open);
    const { state, history } = session;
    const last = history[history.length - 1];
    if (last && !last.itemId && !fixedWeather && byId.get(last.sceneId).region === scene.region) {
      const set = byId.get(last.sceneId).choices[last.index].consequence.sets.weather;
      if (set) out.weather = set;
    }
    const echo = echoOf(scene, state);
    if (echo) {
      if (echo.caption) out.caption = echo.caption;
      if (echo.weather) out.weather = echo.weather;
      for (const patch of echo.cast ?? []) Object.assign(out.cast.find((c) => c.id === patch.id), patch);
      // 이미 함께 걷는 사람이면 화면이 두 번 그리지 않도록 알려 준다
      for (const c of out.cast) if (echo.when.companions?.includes(c.role)) c.companion = true;
    }
    out.echo = Boolean(echo || requires);
    // 아직 살지 않은 시기면 화면이 「그때의 나라면」으로 묻는다. 나이를 모르면 null.
    out.imagined = imagined(scene.region, session.untilAge);
    const at = progress(session);
    if (recall) {
      const more = scene.id === MORE_SCENE.id;
      const young = recall.young && session.untilAge !== null && session.untilAge <= recall.young.until && !out.imagined;
      const well = wellById.get(at.step?.well);
      const quick = at.step?.quick;
      if (more || well || quick) Object.assign(out, { region: session.state.region, stage: session.state.stage, imagined: null }); // 질문마다 시기가 다르다
      out.recall = { title: (young ? recall.young : recall).title, intro: young ? recall.young.intro : out.imagined ? recall.imagined : recall.intro, count: at.size, more };
      if (well) Object.assign(out.recall, { title: well.title, intro: well.intro, well: well.id });
      if (quick) Object.assign(out.recall, { title: '짧은 물음', intro: at.step.part ? INTROS[at.step.region][at.step.part] : INTROS.more, quick: true, part: at.step.part ?? null });
      out.caption = out.recall.intro;
    }
    out.step = at.done + 1;
    out.total = at.total;
    return out;
  }

  /** plan: PLANS.full(기본)·short·first 또는 [{region, count, recall}]. untilAge(지금 나이)를 모르면 그 무렵의 큰일은 묻지 않는다. */
  function createSession({ seed = 1, plan = PLANS.full, untilAge = null } = {}) {
    if (!Array.isArray(plan) || !plan.length) throw new TypeError('plan은 [{region, count, recall}] 꼴이어야 합니다');
    if (untilAge !== null && !(Number.isFinite(untilAge) && untilAge >= 0)) throw new RangeError('untilAge는 0 이상의 수여야 합니다');
    const seen = new Set();
    const clean = plan.map(({ region, count = 3, recall = 0, quick = {} }) => {
      if (!Object.hasOwn(REGION_ORDER, region)) throw new RangeError(`모르는 고장입니다: ${region}`);
      if (seen.has(region)) throw new RangeError(`고장이 두 번 들어 있습니다: ${region}`);
      seen.add(region);
      const most = choiceScenes.filter((s) => s.region === region && !s.requires).length;
      if (!Number.isInteger(count) || count < 0 || count > most) throw new RangeError(`${region} 장면 수는 0~${most}이어야 합니다`);
      if (!Number.isInteger(recall) || recall < 0 || recall > 6) throw new RangeError('회상 질문 수는 0~6이어야 합니다');
      const asks = Object.entries(quick).filter(([, n]) => n);
      if (asks.some(([part, n]) => !PARTS.includes(part) || !Number.isInteger(n) || n < 0 || n > config.grain.most)) throw new RangeError(`짧은 물음은 도막마다 0~${config.grain.most}개여야 합니다`);
      if (count + recall === 0) throw new RangeError(`${region}에 장면도 회상도 없습니다`);
      return { region, count, recall, ...(asks.length ? { quick: Object.fromEntries(asks) } : {}) };
    }).sort((a, b) => REGION_ORDER[a.region] - REGION_ORDER[b.region]);
    return refresh({ v: 1, data: DATA_VERSION, seed: String(seed), untilAge: untilAge === null ? null : Math.floor(untilAge), plan: clean, extra: [], history: [] });
  }

  // 지나온 답만으로 상태를 다시 만든다. 되돌리기와 저장·복원이 같은 길을 쓴다.
  function refresh(session) {
    const at = progress(session);
    const state = { companions: [], items: [], weather: 'clear', time: 'dusk', flags: [] };
    const put = (list, v) => { if (!list.includes(v)) list.push(v); };
    for (const h of session.history) {
      if (h.itemId) {
        const flag = counted(h) && itemById.get(keyOf(h)).answers[h.index].flag;
        if (flag) put(state.flags, flag);
        continue;
      }
      const scene = byId.get(h.sceneId);
      const { sets } = scene.choices[h.index].consequence;
      state.time = sets.time ?? scene.time;
      state.weather = sets.weather ?? h.weather;
      if (sets.companion) put(state.companions, sets.companion);
      if (sets.dropItem) state.items = state.items.filter((x) => x !== sets.dropItem);
      if (sets.item) put(state.items, sets.item);
      for (const f of sets.flags ?? []) put(state.flags, f);
    }
    // 지금 서 있는 고장(다 지났으면 마지막 고장)
    const region = at.step?.region ?? session.plan.at(-1).region;
    Object.assign(state, {
      region, stage: REGIONS[REGION_ORDER[region]].stage, step: at.done, total: at.total,
      recall: at.step?.recall ? { sceneId: at.step.recall, done: at.own.length, count: at.size } : null,
    });
    return { ...session, state };
  }

  const push = (session, entry) => refresh({ ...session, plan: clone(session.plan), history: [...clone(session.history), entry] });

  function nextScene(session) {
    const { step } = progress(session);
    return step ? stage(session, pick(session, step)) : null;
  }

  function applyChoice(session, sceneId, choiceId) {
    const scene = nextScene(session);
    if (!scene) throw new RangeError('이미 끝난 길입니다');
    if (scene.id !== sceneId) throw new RangeError(`지금 장면은 ${scene.id}입니다 (받은 값: ${sceneId})`);
    if (scene.kind !== 'choice') throw new TypeError('회상 이야기입니다. nextItem과 answerItem을 쓰세요');
    const index = scene.choices.findIndex((c) => c.id === choiceId);
    if (index < 0) throw new RangeError(`${sceneId}에 없는 선택입니다: ${choiceId}`);
    return push(session, { sceneId, choiceId, index, weather: scene.weather, echo: scene.echo });
  }

  // ── 회상 이야기
  /** 지금 물을 것. 이 회상이 끝났으면 null이고, 그때는 nextScene으로 넘어간다. */
  function nextItem(session, sceneId) {
    const { step, own, size } = progress(session);
    if (step?.recall !== sceneId) return null;
    const { items } = byId.get(sceneId).recall;
    const rest = step.questions - own.length;
    if (step.focus) return moreItem(session, step, own, size);
    if (step.quick) return quickItem(session, step, own, size);
    if (step.well) return wellItem(session, step.well, own.length, size);
    const base = { index: own.length + 1, count: size, imagined: imagined(step.region, session.untilAge), escapes: clone(MEMORY_ESCAPES) };
    if (rest <= 0) {
      const { memory, now, ...item } = items.find((it) => it.memory);
      const [from, to] = memory.ages;
      if (session.untilAge <= to) item.text = now;
      return clone({ ...item, ...base, kind: 'memory', answers: [], memory: { kinds: memory.kinds, ages: [from, Math.min(to, session.untilAge)] } });
    }
    const last = own.at(-1);
    const before = last && itemById.get(keyOf(last));
    const linked = last && counted(last) && before.answers[last.index].next;
    const turns = Math.max(...items.map((it) => it.at ?? 0));
    const open = items.filter((it) => it.at && !it.follow && it.at > (before?.at ?? 0) && turns - it.at >= rest - 1);
    // 이미 겪었을 일이 하나라도 있으면 그 가운데서 묻는다
    const known = open.filter((it) => !ahead(step.region, it, session.untilAge));
    const chosen = linked
      ? items.find((it) => it.id === linked)
      : mostTelling(session, known.length ? known : open, (it) => `${sceneId}/${it.id}`, { jitter: config.itemJitter });
    return shape(session, chosen, { ...base, imagined: ahead(step.region, chosen, session.untilAge) });
  }

  // ── 짧은 물음
  const quickAsked = (session) => session.history.filter(isQuick);
  /** 이 결들에서 아직 묻지 않은 물음. 「타고난 것」「기른 것」 우물을 이미 열었으면 거기서 물은 것도 뺀다. */
  function quickLeft(session, of = null) {
    const used = new Set(quickAsked(session).map((h) => h.itemId));
    const wells = new Set((session.extra ?? []).map((x) => x.well).filter(Boolean));
    return QUICK.filter((x) => !used.has(x.id) && !wells.has(x.well) && (!of || of.includes(x.grain)));
  }

  // 이야기의 지금 대목에 있는 물음 가운데, 아직 모르는 결이고 가장 적게 물은 것을 고른다.
  // 같은 결이나 같은 묶음을 잇달아 묻지 않고, 답의 꼴도 세 번 이어지지 않게 한다
  function quickItem(session, step, own, size) {
    const asked = quickAsked(session).map((h) => quickById.get(h.itemId));
    const read = grainReadings(session);
    const left = quickLeft(session, step.of);
    // 두 도막에 걸친 결은 기질과 성품만 걸을 때 그쪽에서 묻는다
    const mine = (x) => x.region === step.region && (x.part === step.part || (!step.both && SHARED.some((y) => y.grain === x.grain)));
    const story = left.filter((x) => step.part && mine(x));
    const beat = step.beat ?? Math.floor((own.length * BEATS) / size);
    const here = step.part ? [story.filter((x) => x.beat === beat), story, left.filter((x) => x.part === step.part)] : [left];
    const near = new Set(asked.slice(-config.grain.apart).map((x) => x.grain));
    const [before, last] = asked.slice(-2);
    const fresh = (x) => !near.has(x.grain) && x.of !== last?.of;
    const other = (x) => !(before && last && x.kind === before.kind && x.kind === last.kind);
    // 이미 뚜렷한 결은 이 도막에 물을 것이 남아 있는 동안 묻지 않는다
    const open = (x) => read[x.grain].tier !== 'clear';
    const pools = [open, () => true].flatMap((want) => here.flatMap((list) => [list.filter((x) => want(x) && fresh(x) && other(x)), list.filter((x) => want(x) && fresh(x))]));
    const pool = [...pools, left.filter((x) => !near.has(x.grain)), left].find((list) => list.length);
    const cost = (x) => read[x.grain].seen + 0.9 * hash(session.seed, asked.length, x.id);
    const { id, kind, text, ready, grain, answers } = pool.map((x) => ({ x, cost: cost(x) })).reduce((a, b) => (a.cost <= b.cost ? a : b)).x;
    // 둘 중 하나는 차례를 섞고, 눈금과 그림은 차례를 지킨 채 좌우만 바꾼다
    const list = kind === 'pair' ? [...answers].sort((x, y) => hash(session.seed, id, x.id) - hash(session.seed, id, y.id)) : hash(session.seed, id) < 0.5 ? answers : [...answers].reverse();
    return clone({
      id, text, index: own.length + 1, count: size, imagined: false, escapes: MEMORY_ESCAPES, quick: true, form: kind, grain, ready, part: step.part ?? null, beat: step.part ? beat : null,
      kind: 'question', answers: list.map(({ id: key, text: words, at, picture }, i) => ({ id: key, text: kind === 'scale' && i > 0 && i < 4 ? NOTCHES[i - 1] : words, ...(picture ? { picture } : {}), weights: { [grain]: at * QUICK_WEIGHT } })),
    });
  }

  /**
   * 결과를 본 뒤 모자란 결을 더 묻는다. of를 주지 않으면 아직 비었거나 기운 결을 겨냥한다. 어느 길을 걸었든 쓸 수 있다.
   * 그다음은 여느 회상과 같다: nextScene → nextItem → answerItem. 답하지 않고 undo하면 열기 전으로 돌아간다.
   */
  function deepen(session, { of = null, count = config.grain.count } = {}) {
    if (progress(session).step) throw new RangeError('길을 다 걸은 뒤에 더 물을 수 있습니다');
    const aims = of === null ? grainsToAsk(session) : [of].flat().flatMap((x) => (grainById.has(x) ? [x] : membersOf(x).length ? membersOf(x).map((y) => y.id) : partGrains(x)));
    if (of !== null && (!aims.length || [of].flat().some((x) => !grainById.has(x) && !DIMS.includes(x) && !PARTS.includes(x)))) throw new RangeError('of는 결, 묶음, 도막의 이름이어야 합니다');
    if (!Number.isInteger(count) || count < 1 || count > config.grain.count) throw new RangeError(`더 물을 수는 1~${config.grain.count}이어야 합니다`);
    const size = Math.min(count, quickLeft(session, aims).length);
    if (!size) throw new RangeError('더 물을 짧은 물음이 남아 있지 않습니다');
    return refresh({ ...session, plan: clone(session.plan), history: clone(session.history), extra: [...clone(session.extra ?? []), { quick: true, count: size, of: aims }] });
  }
  /** 아직 걷지 않은 도막 */
  const partsLeft = (session) => PARTS.filter((x) => !session.plan.some((y) => y.quick?.[x]) && !(session.extra ?? []).some((y) => y.rest === x));
  /** 나머지 도막을 이어 걸을 때 고장마다 물을 수. 우물이나 더 묻기에서 이미 쓴 만큼 준다 */
  const restSize = (session, part) => Math.min(config.grain.rest, Math.floor(quickLeft(session).filter((x) => x.part === part).length / session.plan.length));
  /**
   * 한 도막의 결과를 본 뒤 나머지 도막을 이어 걷는다. 장면과 회상은 다시 걷지 않고, 지나온 고장마다 짧은 물음만 묻는다.
   * 고장마다 canStop·stopHere로 그칠 수 있고, 답하지 않고 undo하면 열기 전으로 돌아간다.
   */
  function walkOn(session, part = partsLeft(session)[0]) {
    if (progress(session).step) throw new RangeError('길을 다 걸은 뒤에 이어 걸을 수 있습니다');
    if (!partsLeft(session).includes(part)) throw new RangeError(`이어 걸을 도막이 아닙니다: ${part}`);
    const each = restSize(session, part);
    if (!each) throw new RangeError('이어 물을 짧은 물음이 남아 있지 않습니다');
    return refresh({ ...session, plan: clone(session.plan), history: clone(session.history), extra: [...clone(session.extra ?? []), { rest: part, each, regions: session.plan.length }] });
  }
  /** 도막 하나의 결과를 이루는 결. 기질과 성품은 네 글자 쪽에서 빌려 온 결까지 */
  const partGrains = (part) => (PARTS.includes(part) ? [...new Set((part === 'letters' ? BUNDLES.axis : [...BUNDLES.temperament, ...BUNDLES.character]).flatMap((d) => membersOf(d).map((x) => x.id)))] : []);
  function grainsToAsk(session) {
    const read = grainReadings(session);
    const left = new Set(quickLeft(session).map((x) => x.grain));
    return GRAINS.filter((x) => left.has(x.id) && read[x.id].tier !== 'clear').map((x) => x.id);
  }

  // 답 하나하나를 결의 근거로 바꾼다. 길 위의 선택은 표시해 둔 것만, 그 자리에 있던 다른 선택과 견주어 센다
  function grainAnswers(session) {
    return session.history.filter(counted).flatMap((h) => {
      if (isQuick(h)) { const x = quickById.get(h.itemId); return [{ h, grain: x.grain, sign: Math.sign(x.answers[h.index].at), options: x.answers.map((y) => y.at * QUICK_WEIGHT), index: h.index, share: 1, source: 'quick', region: null }]; }
      if (h.sceneId === WELL_SCENE.id) {
        const x = quickById.get(`${h.well ?? h.home.replace('well_', '')}_${h.itemId}`);
        return x ? [{ h, grain: x.grain, sign: x.answers[h.index].at, options: x.answers.map((y) => y.at * QUICK_WEIGHT), index: h.index, share: 1, source: 'well', region: null }] : [];
      }
      const s = byId.get(homeOf(h));
      const name = h.itemId ? `${s.region}:${h.itemId}` : h.sceneId;
      const list = h.itemId ? itemById.get(keyOf(h)).answers : s.choices;
      const told = list.map((x) => signs.get(`${name}/${x.id}`) ?? []);
      const X = vectors.get(keyOf(h));
      return [...new Set(told.flatMap((x) => x.map((y) => y.grain)))].map((grain) => {
        const options = told.map((x, i) => { const hit = x.find((y) => y.grain === grain); return hit ? hit.sign * Math.max(0.3, ...X[i].map(Math.abs)) : 0; });
        return { h, grain, sign: Math.sign(options[h.index]), options, index: h.index, share: config.sources[sourceOf(h)], source: sourceOf(h), region: s.region };
      });
    });
  }

  function grainReadings(session, answers = grainAnswers(session)) {
    const read = readGrains(answers, config);
    const { sure: sureAt, minEvidence, leaning, leaningEvidence } = config.grain;
    return Object.fromEntries(GRAINS.map(({ id }) => {
      const { mean, sd, sure, up, like } = read[id];
      // 길 위에서 다른 쪽을 고른 것은 세지 않지만, 짧은 물음에 「그 사이」라고 답한 것은 센다
      const own = answers.filter((x) => x.grain === id && (x.sign !== 0 || x.source === 'quick'));
      const toward = own.filter((x) => x.sign === (up ? 1 : -1)).length;
      const tier = sure >= sureAt && own.length >= minEvidence && toward * 2 > own.length ? 'clear' : sure >= leaning && own.length >= leaningEvidence && toward * 2 > own.length ? 'leaning' : 'open';
      return [id, { mean, sd, sure, up, like, tier, seen: own.length, toward, own }];
    }));
  }

  // 화면에 줄 질문. 첫 답만 고르는 습관이 한쪽으로 쌓이지 않게 판마다 답의 차례를 섞는다
  function shape(session, { id, text, answers }, base) {
    const shuffled = answers.map((x) => ({ id: x.id, text: x.text, weights: x.weights }))
      .sort((x, y) => hash(session.seed, id, x.id) - hash(session.seed, id, y.id));
    return clone({ id, text, ...base, kind: 'question', answers: shuffled });
  }

  // ── 조금 더 걷기
  /** 아직 묻지 않은 회상 질문 [{ region, home, item }]. 앞 답에 이어서만 나오는 질문은 뺀다. */
  function unasked(session) {
    const used = new Set(session.history.filter((h) => h.itemId).map(keyOf));
    return REGIONS.filter((r) => recallOf.has(r.id)).flatMap((r) => {
      const home = recallOf.get(r.id).id;
      return recallOf.get(r.id).recall.items.filter((it) => it.at && !it.follow && !used.has(`${home}/${it.id}`)).map((item) => ({ region: r.id, home, item }));
    });
  }

  function moreItem(session, step, own, size) {
    const left = unasked(session);
    // 어린 시절부터 차례로 올라오게, 몇 번째 질문이냐에 따라 닿을 수 있는 시기를 정한다
    const from = own.length ? REGION_ORDER[byId.get(homeOf(own.at(-1))).region] : 0;
    const to = Math.floor(((own.length + 1) * REGIONS.length) / size);
    const near = left.filter((x) => REGION_ORDER[x.region] >= from && REGION_ORDER[x.region] <= to);
    const later = near.length ? near : left.filter((x) => REGION_ORDER[x.region] >= from);
    const pool = later.length ? later : left;
    const known = pool.filter((x) => !ahead(x.region, x.item, session.untilAge));
    const { region, home, item } = mostTelling(session, known.length ? known : pool, (x) => `${x.home}/${x.item.id}`, { jitter: config.jitter, focus: step.focus });
    const { stage: when, stageTitle } = REGIONS[REGION_ORDER[region]];
    return shape(session, item, {
      index: own.length + 1, count: size, imagined: ahead(region, item, session.untilAge), escapes: clone(MEMORY_ESCAPES),
      home, region, stage: when, stageTitle,
    });
  }

  /**
   * 결과를 본 뒤 회상 질문을 더 받는다. focus를 주지 않으면 아직 뚜렷하지 않은 축을, 축이 다 뚜렷하면 갈래를 겨냥한다.
   * 그다음은 여느 회상과 같다: nextScene → nextItem → answerItem. 답하지 않고 undo하면 더 걷기 전으로 돌아간다.
   */
  function extendSession(session, { focus = null, count = config.more } = {}) {
    if (progress(session).step) throw new RangeError('길을 다 걸은 뒤에 더 걸을 수 있습니다');
    const aims = focus === null ? aimsOf(result(session)) : [focus].flat();
    if (!aims.length || aims.some((d) => !DIMS.includes(d))) throw new RangeError('focus는 축이나 갈래의 이름이어야 합니다');
    if (!Number.isInteger(count) || count < 1 || count > config.more) throw new RangeError(`더 물을 수는 1~${config.more}이어야 합니다`);
    const size = Math.min(count, unasked(session).length);
    if (!size) throw new RangeError('더 물을 질문이 남아 있지 않습니다');
    return refresh({ ...session, plan: clone(session.plan), history: clone(session.history), extra: [...clone(session.extra ?? []), { count: size, focus: aims }] });
  }

  // ── 깊은 우물
  /** 결과를 본 뒤 주제 하나를 골라 더 답한다. 그다음은 여느 회상과 같다. 한 주제는 한 번만 열고, 답하지 않고 undo하면 열기 전으로 돌아간다. */
  function openWell(session, wellId) {
    if (!wellById.has(wellId)) throw new RangeError(`모르는 주제입니다: ${wellId}`);
    if (progress(session).step) throw new RangeError('길을 다 걸은 뒤에 우물을 열 수 있습니다');
    if (!wellsLeft(session).includes(wellId)) throw new RangeError(`이미 물은 우물입니다: ${wellId}`);
    return refresh({ ...session, plan: clone(session.plan), history: clone(session.history), extra: [...clone(session.extra ?? []), { well: wellId, count: config.well.count }] });
  }

  /** 아직 열 수 있는 우물. 짧은 물음에서 이미 물은 우물은 뺀다. */
  function wellsLeft(session) {
    const used = new Set([...(session.extra ?? []).map((x) => x.well), ...quickAsked(session).map((h) => quickById.get(h.itemId).well)]);
    return WELL_DATA.map((w) => w.id).filter((id) => !used.has(id));
  }

  // 써 둔 차례대로 묻는다. 준비된 질문이 묻는 수보다 많으면 판마다 다른 것을 뺀다
  function wellItem(session, wellId, at, size) {
    const { items } = wellById.get(wellId);
    const out = [...items].sort((x, y) => hash(session.seed, wellId, x.id) - hash(session.seed, wellId, y.id)).slice(size);
    const item = items.filter((it) => !out.includes(it))[at];
    return shape(session, item, { index: at + 1, count: size, imagined: false, escapes: clone(MEMORY_ESCAPES), home: wellHome(wellId), well: wellId });
  }

  /** 결마다 읽은 것과, 네 글자와 반대로 나온 결, 묶음마다의 눈금, 기질과 성품을 겹쳐 읽을 자리. */
  function grainReport(session, axes) {
    const read = grainReadings(session);
    const g = config.grain;
    const basisOf = ({ h, sign, source }, x) => {
      const it = source === 'action' ? null : itemById.get(keyOf(h));
      return { source, sceneId: h.sceneId, itemId: h.itemId ?? null, choiceId: h.choiceId ?? null, answerId: h.answerId ?? null,
        moment: it ? it.when : `${byId.get(h.sceneId).choices[h.index].moment} 때`, text: it ? it.answers[h.index].text : weights[h.sceneId][h.choiceId].read, side: sign > 0 ? 'plus' : sign < 0 ? 'minus' : 'middle', toward: sign ? (sign > 0 ? x.plus : x.minus).name : '', ready: it?.ready ?? true };
    };
    const left = quickLeft(session);
    const items = GRAINS.map((x) => {
      const { mean, sd, tier, seen, toward, up, own } = read[x.id];
      const toUp = (e) => e.sign === (up ? 1 : -1);
      const sorted = [...own].sort((a, b) => toUp(b) - toUp(a) || (b.source === 'quick') - (a.source === 'quick'));
      return {
        id: x.id, bundle: bundleOf(x.of), of: x.of, plus: x.plus.name, minus: x.minus.name,
        lean: round(clamp(mean)), low: round(clamp(mean - config.band * sd)), high: round(clamp(mean + config.band * sd)),
        tier, side: tier === 'open' ? null : up ? 'plus' : 'minus', text: tier === 'open' ? null : SIDES[x.id][up ? 'plus' : 'minus'], seen, toward: tier === 'open' ? null : toward,
        left: left.filter((q) => q.grain === x.id).length, basis: sorted.slice(0, 3).map((e) => basisOf(e, x)),
      };
    });
    // 뚜렷한 결만, 글자가 한쪽으로 보일 때만 견준다. 결은 대개 글자를 따라가므로, 그렇게 여기고 다시 보아도
    // 반대쪽일 가능성이 높은 것만 남긴다. 그래도 가상 응답자에서 셋 가운데 하나는 틀렸다(docs/persona-grains.md).
    // 그래서 「반대」라 하지 않고 「이런 면도 보였습니다」로만 낸다
    const also = items.filter((x) => AXES[x.of] && x.tier === 'clear' && axes[x.of].tier !== 'open' && x.lean * axes[x.of].lean < 0)
      .map((x) => ({ ...x, chance: opposite(read[x.id].like, axes[x.of].lean, g, config) })).filter((x) => x.chance >= g.also)
      .map((x) => ({ grain: x.id, of: x.of, letter: axes[x.of].lean > 0 ? axes[x.of].plus : axes[x.of].minus, name: x[x.side], side: x.side, text: ALSO[x.id][x.side], lean: x.lean, chance: round(x.chance) }))
      .sort((a, b) => b.chance - a.chance);
    // 묶음의 눈금은 그 아래 결들의 가운데값이다. 물은 결이 셋이 안 되면(결이 둘뿐인 묶음은 둘) 비운다
    const wholes = Object.fromEntries(DIMS.map((d) => {
      const own = membersOf(d);
      const told = own.filter((x) => read[x.id].seen >= g.leaningEvidence);
      const mean = told.length ? told.reduce((sum, x) => sum + x.sign * read[x.id].mean, 0) / told.length : 0;
      const sd = told.length ? Math.sqrt(told.reduce((sum, x) => sum + read[x.id].sd ** 2, 0)) / told.length : 1;
      const sure = normal((Math.abs(mean) - config.margin) / sd);
      const enough = told.length >= Math.min(3, own.length) && told.length * 2 > own.length;
      const tier = !enough || round(mean) === 0 ? 'open' : sure >= 0.9 ? 'clear' : sure >= 0.7 ? 'leaning' : 'open';
      const { plus, minus } = WHOLE_NAMES[d] ?? (AXES[d] ? { plus: AXES[d].plusSide, minus: AXES[d].minusSide } : TRAITS[d]);
      return [d, { of: d, bundle: bundleOf(d), plus, minus, lean: round(clamp(mean)), low: round(clamp(mean - config.band * sd)), high: round(clamp(mean + config.band * sd)), tier, side: tier === 'open' ? null : mean > 0 ? 'plus' : 'minus', told: told.length, grains: own.length }];
    }));
    const pairs = BUNDLES.temperament.flatMap((t) => BUNDLES.character.map((c) => {
      const known = wholes[t].tier !== 'open' && wholes[c].tier !== 'open';
      const key = known ? `${wholes[t].side}/${wholes[c].side}` : null;
      return { id: `${t}+${c}`, temperament: t, character: c, tier: !known ? 'open' : wholes[t].tier === 'clear' && wholes[c].tier === 'clear' ? 'clear' : 'leaning', key, text: key && PAIRS[`${t}+${c}`][key] };
    }));
    const count = (tier) => items.filter((x) => x.tier === tier).length;
    return {
      items, also, wholes, pairs, shared: SHARED.map((x) => ({ ...x })),
      told: { clear: count('clear'), leaning: count('leaning'), open: count('open') },
      parts: Object.fromEntries(PARTS.map((part) => { const own = partGrains(part).map((id) => read[id]); return [part, { grains: own.length, clear: own.filter((x) => x.tier === 'clear').length, leaning: own.filter((x) => x.tier === 'leaning').length, asked: quickAsked(session).filter((h) => counted(h) && partGrains(part).includes(quickById.get(h.itemId).grain)).length }]; })),
      asked: quickAsked(session).filter(counted).length,
      rest: session.state.step === session.state.total ? partsLeft(session).map((part) => ({ part, count: restSize(session, part) * session.plan.length })).filter((x) => x.count) : [],
      more: session.state.step === session.state.total && grainsToAsk(session).length ? { count: Math.min(g.count, quickLeft(session, grainsToAsk(session)).length), of: grainsToAsk(session) } : null,
    };
  }

  /** 우물 하나에서 읽은 것. 세 갈래를 촘촘한 눈금 위에서 한꺼번에 추정한다. */
  function wellCard(session, wellId) {
    const { id, title, about, kind, sides, pairs, items } = wellById.get(wellId);
    if (kind === 'moments') return momentCard(session, wellId);
    const keys = Object.keys(sides);
    const own = session.history.filter((h) => counted(h) && h.home === wellHome(id));
    const picks = own.map((h) => {
      const item = items.find((it) => it.id === h.itemId);
      return { h, item, X: item.answers.map((x) => keys.map((k) => x.weights[k] ?? 0)) };
    });
    const read = wellReading(picks, config);
    const out = keys.map((key, k) => {
      const { mean, sd, sure } = read[k];
      const evidence = picks.map(({ h, item, X }) => ({ h, item, pull: X[h.index][k] - X.reduce((s, x) => s + x[k], 0) / X.length })).filter((e) => Math.abs(e.pull) >= 0.2);
      const enough = own.length >= config.well.minAnswers && evidence.length >= config.well.leaningEvidence && round(mean) !== 0;
      const tier = !enough ? 'open' : sure >= config.well.sure && evidence.length >= config.well.minEvidence ? 'clear' : sure >= config.well.leaning ? 'leaning' : 'open';
      const side = mean > 0 ? 'plus' : 'minus';
      const rank = (plus) => evidence.filter((e) => e.pull > 0 === plus).sort((x, y) => Math.abs(y.pull) - Math.abs(x.pull));
      const show = tier === 'open' ? [...rank(true).slice(0, 1), ...rank(false).slice(0, 1)] : [...rank(mean > 0).slice(0, 2), ...rank(mean < 0).slice(0, 1)];
      const words = sides[key];
      return {
        key, name: words.name, tier, lean: round(clamp(mean)), low: round(clamp(mean - config.band * sd)), high: round(clamp(mean + config.band * sd)),
        value: tier === 'open' ? '' : words[side].name,
        text: tier === 'open' ? (evidence.length < config.well.leaningEvidence ? '이쪽을 볼 만한 답이 적어 비워 두었습니다.' : show.length > 1 ? '두 모습이 섞여 나와 비워 두었습니다.' : '한쪽 모습이 보였지만 정하기에는 모자라 비워 두었습니다.') : words[side].text,
        tip: tier === 'open' ? '' : words[side].tip,
        basis: show.map(({ h, item, pull }) => ({ source: 'recall', sceneId: wellHome(id), itemId: h.itemId, answerId: h.answerId, moment: `${item.when}에`, text: `${tier !== 'open' && pull > 0 !== mean > 0 ? '다만 ' : ''}${item.when}에 “${item.answers[h.index].text}”라고 답했습니다.`, toward: words[pull > 0 ? 'plus' : 'minus'].name, other: tier !== 'open' && pull > 0 !== mean > 0 })),
      };
    });
    const [first, second] = out;
    const pair = first.tier !== 'open' && second.tier !== 'open' ? pairs[`${first.lean > 0 ? '+' : '-'}${second.lean > 0 ? '+' : '-'}`] : '';
    return { id, title, about, count: own.length, sides: out, pair, complete: session.history.filter((h) => h.home === wellHome(id)).length === (session.extra.find((x) => x.well === id)?.count) };
  }

  /** 결마다 두 번씩만 물은 우물. 어느 쪽이라 정하지 않고(tier 'seen') 그렇게 답한 순간만 적는다. */
  function momentCard(session, wellId) {
    const { id, title, about, sides, items } = wellById.get(wellId);
    const all = session.history.filter((h) => h.home === wellHome(id));
    const own = all.filter(counted).map((h) => ({ h, item: items.find((it) => it.id === h.itemId) }));
    const out = Object.entries(sides).map(([key, { of, name, plus, minus }]) => {
      const mine = own.map((x) => ({ ...x, w: x.item.answers[x.h.index].weights[key] ?? 0 })).filter((x) => x.w !== 0);
      const base = { key, of, name, low: -1, high: 1, lean: 0 };
      if (!mine.length) return { ...base, tier: 'open', value: '', text: '이쪽을 물은 두 번에 답이 없어 비워 두었습니다.', tip: '', basis: [] };
      const both = mine.some((x) => x.w > 0) && mine.some((x) => x.w < 0);
      const side = mine[0].w > 0 ? plus : minus;
      return {
        ...base, tier: 'seen', value: both ? `${plus.name} / ${minus.name}` : side.name,
        text: both ? '한 번은 이쪽, 한 번은 저쪽이었습니다. 그날 형편에 따라 달라지는 자리로 보입니다.' : `${mine.length > 1 ? '두 번 다 이쪽이었습니다.' : '한 번 그렇게 답했습니다.'} ${side.text}`,
        tip: both ? '' : side.tip,
        basis: mine.map(({ h, item, w }) => ({ source: 'recall', sceneId: wellHome(id), itemId: h.itemId, answerId: h.answerId, moment: `${item.when}에`, text: `${item.when}에 “${item.answers[h.index].text}”라고 답했습니다.`, toward: (w > 0 ? plus : minus).name, other: false })),
      };
    });
    return { id, title, about, kind: 'moments', count: own.length, sides: out, pair: '', complete: all.length === session.extra.find((x) => x.well === id)?.count };
  }

  // 모르는 축 먼저, 그다음 조금 기운 축. 축이 다 뚜렷하면 뚜렷하지 않은 갈래
  function aimsOf({ axes, traits }) {
    const unclear = (group) => ['open', 'leaning'].flatMap((tier) => Object.keys(group).filter((d) => group[d].tier === tier));
    const first = unclear(axes);
    const second = first.length ? first : unclear(traits);
    return second.length ? second : [...AXIS_KEYS];
  }

  /** answer: 답의 id | 'unknown' | 'skip'. 기억 질문이면 [{kind, ageFrom, ageTo}]도 받는다(빈 목록은 'skip'). */
  function answerItem(session, sceneId, itemId, answer) {
    const item = nextItem(session, sceneId);
    if (!item) throw new RangeError(`지금은 ${sceneId}를 묻는 때가 아닙니다`);
    if (item.id !== itemId) throw new RangeError(`지금 질문은 ${item.id}입니다 (받은 값: ${itemId})`);
    const base = { sceneId, itemId, index: -1, ...(item.home ? { home: item.home } : {}) };
    if (item.kind === 'memory') return push(session, { ...base, memory: readMemory(answer, item.memory.ages), ages: item.memory.ages });
    if (answer === 'unknown' || answer === 'skip') return push(session, { ...base, answerId: answer });
    const index = itemById.get(keyOf(base)).answers.findIndex((x) => x.id === answer);
    if (index < 0) throw new RangeError(`${itemId}에 없는 답입니다: ${answer}`);
    return push(session, { ...base, index, answerId: answer });
  }

  function readMemory(answer, [from, to]) {
    if (answer === 'unknown' || answer === 'skip') return answer;
    if (!Array.isArray(answer)) throw new TypeError("기억은 목록이거나 'unknown', 'skip'이어야 합니다");
    if (!answer.length) return 'skip';
    if (answer.length > 1 && answer.some((m) => m.kind === 'none')) throw new RangeError("'별일 없었음'은 다른 기억과 함께 둘 수 없습니다");
    return answer.map(({ kind, ageFrom = from, ageTo = ageFrom }) => {
      if (!MEMORY_KINDS.some((k) => k.kind === kind)) throw new RangeError(`모르는 기억 종류입니다: ${kind}`);
      if (kind === 'none') return { kind, ageFrom: from, ageTo: to };
      if (!Number.isFinite(ageFrom) || !Number.isFinite(ageTo) || ageFrom > ageTo) throw new RangeError('나이는 ageFrom ≤ ageTo인 수여야 합니다');
      if (ageTo < from || ageFrom > to) throw new RangeError(`이 질문에서는 ${from}~${to}세만 받습니다`);
      return { kind, ageFrom: Math.max(from, Math.floor(ageFrom)), ageTo: Math.min(to, Math.floor(ageTo)) };
    });
  }

  /** 사주 견주기(comparePeriods)에 넘길 기억 목록. 답하지 않은 시기도 kind 'unknown'·'skip'으로 남긴다. */
  function memories(session) {
    return session.history.filter((h) => h.memory).flatMap((h) => {
      const { stage: when, region } = byId.get(h.sceneId);
      const list = Array.isArray(h.memory) ? h.memory : [{ kind: h.memory, ageFrom: h.ages[0], ageTo: h.ages[1] }];
      return list.map((m) => ({ ...m, stage: when, region, sceneId: h.sceneId }));
    });
  }

  function undo(session) {
    const extra = clone(session.extra ?? []);
    // 더 걷기나 우물을 열고 아직 답하지 않았으면 그 결정을 먼저 되돌린다
    const { step, own } = progress(session);
    if ((step?.focus || step?.well || step?.of || (step?.rest && !step.turn)) && !own.length) return refresh({ ...session, plan: clone(session.plan), history: clone(session.history), extra: extra.slice(0, -1) });
    return refresh({ ...session, plan: clone(session.plan), history: clone(session.history).slice(0, -1), extra });
  }

  /** 고장 하나를 다 지난 자리인가. 그 자리에서만 여기까지로 그칠 수 있다. */
  function canStop(session) {
    const { step, own } = progress(session);
    if (!step || own.length || step.focus || step.well || !session.history.length) return false;
    if (step.rest) return step.turn > 0;
    const { region } = step;
    const before = steps({ ...session, plan: session.plan.slice(0, session.plan.findIndex((x) => x.region === region)), extra: [] });
    return session.plan[0].region !== region && session.state.step === before.length;
  }
  /** 남은 고장을 걷지 않고 여기까지로 마친다. 그 뒤는 길을 다 걸은 것과 같아 결과, 우물, 더 묻기가 모두 된다. */
  function stopHere(session) {
    if (!canStop(session)) throw new RangeError('고장 하나를 다 지난 자리에서만 그칠 수 있습니다');
    const { step } = progress(session);
    if (step.rest) return refresh({ ...session, plan: clone(session.plan), history: clone(session.history), extra: clone(session.extra).map((x, i, all) => (i === all.length - 1 ? { ...x, regions: step.turn } : x)) });
    const at = session.plan.findIndex((x) => x.region === session.state.region);
    return refresh({ ...session, plan: clone(session.plan).slice(0, at), history: clone(session.history) });
  }

  /** 저장해 둔 것을 되살린다. 자료가 바뀌었거나 손상됐으면 null. */
  function restoreSession(saved) {
    try {
      const raw = typeof saved === 'string' ? JSON.parse(saved) : saved;
      if (raw.v !== 1 || raw.data !== DATA_VERSION) return null;
      let s = createSession({ seed: raw.seed, plan: raw.plan, untilAge: raw.untilAge });
      const early = raw.history.filter((h) => ![MORE_SCENE.id, WELL_SCENE.id, REFILL_SCENE.id, ...REST_IDS].includes(h.sceneId));
      const later = raw.history.slice(early.length);
      const replay = (list) => { for (const h of list) s = h.itemId ? answerItem(s, h.sceneId, h.itemId, h.memory ?? h.answerId) : applyChoice(s, h.sceneId, h.choiceId); };
      replay(early);
      for (const { focus, count, well, quick, of, rest, each, regions } of raw.extra ?? []) {
        if (rest) {
          s = walkOn(s, rest);
          const last = s.extra.at(-1);
          if (last.each !== each || !Number.isInteger(regions) || regions < 1 || regions > last.regions) return null;
          s = refresh({ ...s, extra: [...s.extra.slice(0, -1), { ...last, regions }] });
          replay(later.splice(0, each * regions));
          continue;
        }
        s = quick ? deepen(s, { of, count }) : well ? openWell(s, well) : extendSession(s, { focus, count });
        replay(later.splice(0, count));
      }
      return later.length ? null : s;
    } catch {
      return null;
    }
  }

  // ── 결과
  function result(session) {
    const answered = session.history.filter(onRoad);
    const actions = answered.filter((h) => !h.itemId);
    const evidence = collectEvidence(session);
    const enough = answered.length >= config.minAnswers;
    // 짧은 물음은 네 글자를 읽는 데 비중을 줄여 보탠다. 짧은 물음이 없는 길의 결과는 그대로다
    const readings = readAll(answered, evidence, enough);
    const more = quickAsked(session).filter((h) => counted(h) && AXES[quickById.get(h.itemId).of]);
    if (more.length) { const both = readAll([...answered, ...more], evidence, enough, { ...config.sources, quick: config.grain.feed }); 
      for (const d of new Set(more.map((h) => quickById.get(h.itemId).of))) {
        readings[d] = both[d];
        // 글자의 풀이는 길 위에서 고른 순간을 들어 말한다. 그쪽 순간이 하나도 없으면 비워 둔다
        if (!evidence.some((e) => e.dim === d && e.pull * both[d].lean > 0)) Object.assign(readings[d], { decided: false, tier: 'open' });
      }
    }
    const alone = { action: 1, recall: 1 };
    const sources = Object.fromEntries(['recall', 'action'].map((name) => {
      const own = answered.filter((h) => sourceOf(h) === name);
      const all = readAll(own, evidence.filter((e) => e.source === name), own.length >= config.minAlone, alone);
      return [name, {
        count: own.length,
        axes: Object.fromEntries(AXIS_KEYS.map((d) => [d, { ...open(all[d]), letter: letterOf(d, all[d]) }])),
        traits: Object.fromEntries(TRAIT_KEYS.map((d) => [d, open(all[d])])),
        sure: all,
      }];
    }));
    // 떠올린 나와 길 위의 나가 반대쪽이면 정하지 않고 어긋난 그대로 보여 준다
    const gaps = enough ? DIMS.filter((d) => {
      const [r, m] = [sources.recall.sure[d], sources.action.sure[d]];
      return r.seen >= 2 && m.seen >= 2 && r.sure >= config.clash && m.sure >= config.clash && r.lean * m.lean < 0;
    }) : [];
    for (const d of gaps) Object.assign(readings[d], { decided: false, tier: 'open' });
    for (const name of ['recall', 'action']) delete sources[name].sure;

    const used = new Set();
    const axes = {};
    const traits = {};
    // 뚜렷한 것부터 근거를 가져가, 같은 장면이 여러 글에 되풀이되지 않게 한다
    const order = [...DIMS].sort((x, y) => Math.abs(readings[y].lean) - Math.abs(readings[x].lean) || DIMS.indexOf(x) - DIMS.indexOf(y));
    const words = Object.fromEntries(order.map((d) => [d, describe(d, readings[d], evidence, used, session, enough, gaps.includes(d))]));
    for (const d of AXIS_KEYS) {
      const { plus, minus, name } = AXES[d];
      axes[d] = { ...open(readings[d]), letter: letterOf(d, readings[d]), name, plus, minus, ...words[d] };
    }
    for (const d of TRAIT_KEYS) {
      const { plus, minus, name } = TRAITS[d];
      const r = readings[d];
      traits[d] = { ...open(r), name, plus, minus, label: r.tier === 'open' ? '아직 비워 둠' : `${r.lean > 0 ? plus : minus}${r.tier === 'clear' ? '' : '에 조금 가까움'}`, ...words[d] };
    }
    const type = AXIS_KEYS.map((d) => axes[d].letter).join('');
    // 화면에 그릴 네 글자. 뚜렷한 글자는 진하게, 기운 글자는 옅게, 모르는 자리는 비운다
    const letters = AXIS_KEYS.map((d) => ({ dim: d, tier: axes[d].tier, letter: axes[d].tier === 'open' ? '?' : axes[d].lean > 0 ? axes[d].plus : axes[d].minus }));
    const arc = actions.map((h, i) => {
      const s = byId.get(h.sceneId);
      const c = s.choices[h.index];
      const home = REGIONS[REGION_ORDER[s.region]];
      return {
        step: i + 1, region: s.region, regionTitle: home.title, stage: s.stage, stageTitle: home.stageTitle, place: s.place,
        imagined: imagined(s.region, session.untilAge), sceneId: s.id, choiceId: c.id,
        moment: `${c.moment} 때`, text: `${weights[s.id][c.id].read}.`, echo: h.echo,
      };
    });
    // 우물에서 떠올린 답을 물은 차례대로. 답하지 않은 것과 큰일(기억)은 넣지 않는다
    const recallArc = answered.filter((h) => h.itemId).map((h) => {
      const home = REGIONS[REGION_ORDER[byId.get(homeOf(h)).region]];
      const item = itemById.get(keyOf(h));
      return {
        region: home.id, regionTitle: home.title, stage: home.stage, stageTitle: home.stageTitle, imagined: ahead(home.id, item, session.untilAge), more: Boolean(h.home),
        sceneId: homeOf(h), itemId: h.itemId, answerId: h.answerId, label: item.when, text: item.answers[h.index].text,
      };
    });
    const notes = ['길에서 고른 것과 떠올린 기억만 보고 정리한 이야기입니다. 정식 성격 검사가 아닙니다.'];
    if (!enough) notes.unshift('흐름을 맛보는 짧은 길이라 성향은 정하지 않았습니다.');
    else {
      const tiers = letters.map((x) => x.tier);
      if (tiers.includes('leaning')) notes.push('옅은 글자는 조금 기울어 보이는 정도입니다. 다시 걸으면 바뀔 수 있습니다.');
      if (tiers.includes('open')) notes.push('비어 있는 칸은 근거가 모자라거나 모습이 엇갈려 비워 둔 자리입니다.');
    }
    const since = Object.fromEntries(DIMS.map((d) => [d, sinceOf(d, readings[d], evidence, session, enough)]));
    const left = session.state.step === session.state.total ? unasked(session).length : 0;
    return {
      axes, type, letters, traits,
      // 일곱 갈래를 타고난 기질 넷과 살며 기른 성품 셋으로 묶은 것. 점수는 traits와 같고 새로 셈하지 않는다
      temperament: pillarOf('temperament', traits, since), character: pillarOf('character', traits, since),
      // 네 글자와 일곱 갈래 모두의 어린 때와 그 뒤
      since,
      highlights: enough ? highlightsOf(traits, evidence) : [], evidence, sources,
      // 「조금 더 걷기」를 권할 수 있는가
      more: left ? { count: Math.min(config.more, left), left, focus: aimsOf({ axes, traits }) } : null,
      gaps: gaps.map((d) => gapText(d, sources, evidence)),
      // 연 우물마다 카드 하나. 네 글자와 일곱 갈래에는 더하지 않는다
      wells: (session.extra ?? []).filter((x) => x.well).map((x) => wellCard(session, x.well)),
      grains: grainReport(session, axes),
      arc, recallArc, changes: enough ? changesOf(evidence) : [],
      notes, complete: session.state.step === session.state.total, seed: session.seed,
    };
  }

  const open = ({ sure, ...r }) => r;
  const letterOf = (d, r) => (r.decided ? (r.lean > 0 ? AXES[d].plus : AXES[d].minus) : '?');

  function readAll(history, evidence, enough, share) {
    const all = reading(history, share);
    return Object.fromEntries(DIMS.map((d, i) => {
      const { mean, sd, sure } = all[i];
      const own = evidence.filter((e) => e.dim === d);
      const decided = enough && own.length >= config.minEvidence
        && new Set(own.map((e) => e.region)).size >= config.minRegions && sure >= config.sure;
      const tier = decided ? 'clear' : enough && own.length >= config.leaningEvidence && sure >= config.leaning && Math.abs(round(mean)) > 0 ? 'leaning' : 'open';
      return [d, {
        tier,
        lean: round(clamp(mean)), low: round(clamp(mean - config.band * sd)), high: round(clamp(mean + config.band * sd)),
        decided, seen: own.length, sure,
      }];
    }));
  }

  function collectEvidence(session) {
    const out = [];
    session.history.filter(onRoad).forEach((h) => {
      const s = byId.get(homeOf(h));
      const X = vectors.get(keyOf(h));
      const source = sourceOf(h);
      const future = h.itemId ? ahead(s.region, itemById.get(keyOf(h)), session.untilAge) : imagined(s.region, session.untilAge);
      let words;
      if (source === 'recall') {
        const item = itemById.get(keyOf(h));
        const read = `“${item.answers[h.index].text}”라고 ${future ? '그려 보았습니다' : '답했습니다'}.`;
        words = { itemId: item.id, answerId: h.answerId, moment: `${item.when}에`, read, text: `${item.when}에 ${read}`, why: null };
      } else {
        const c = s.choices[h.index];
        const note = weights[s.id][c.id];
        words = { choiceId: c.id, moment: `${c.moment} 때`, read: `${note.read}.`, text: `${c.moment} 때, ${note.read}.`, why: note.why ?? null };
      }
      DIMS.forEach((d, i) => {
        // 다른 선택들과 견주어 이 선택이 얼마나 한쪽인가
        const pull = X[h.index][i] - X.reduce((sum, x) => sum + x[i], 0) / X.length;
        if (Math.abs(pull) < 0.2 || Math.abs(X[h.index][i]) < 0.2) return;
        const meta = AXES[d] ?? TRAITS[d];
        out.push({
          dim: d, kind: d in AXES ? 'axis' : 'trait', source, toward: pull > 0 ? meta.plus : meta.minus, pull: round(pull),
          region: s.region, stage: s.stage, imagined: future, sceneId: s.id, ...words,
        });
      });
    });
    return out;
  }

  // 일곱 갈래를 다 앞세우지 않고, 이 사람에게서 두드러진 두셋만 고른다.
  // 뚜렷하거나 기운 것이 둘이 안 되면, 한쪽 모습이 가장 자주 보인 것을 센 그대로 보탠다.
  function highlightsOf(traits, evidence) {
    const rank = { clear: 0, leaning: 1 };
    const told = TRAIT_KEYS.filter((d) => traits[d].tier !== 'open')
      .sort((x, y) => rank[traits[x].tier] - rank[traits[y].tier] || Math.abs(traits[y].lean) - Math.abs(traits[x].lean)).slice(0, 3)
      .map((d) => ({ dim: d, name: traits[d].name, tier: traits[d].tier, label: traits[d].label, title: traits[d].title, text: traits[d].text, basis: traits[d].basis }));
    if (told.length >= 2) return told;
    const often = TRAIT_KEYS.filter((d) => !told.some((t) => t.dim === d)).map((d) => {
      const own = evidence.filter((e) => e.dim === d);
      const plus = own.filter((e) => e.pull > 0);
      const most = plus.length * 2 >= own.length ? plus : own.filter((e) => e.pull < 0);
      return { d, own: own.length, most };
    }).filter((x) => x.most.length >= 2 && x.most.length * 2 > x.own)
      .sort((x, y) => (2 * y.most.length - y.own) - (2 * x.most.length - x.own)).slice(0, 2 - told.length)
      .map(({ d, own, most }) => {
        const side = sideName(d, most[0].pull > 0);
        const best = strongest(most);
        return { dim: d, name: TRAITS[d].name, tier: 'open', label: side, title: '자주 보인 모습', basis: [ref(best)], text: `이 갈래가 드러날 만한 ${own}번 가운데 ${most.length}번은 ${side.replace(/ 편$/, "")} 쪽이었습니다. ${best.text} 한쪽으로 정하기에는 아직 이릅니다.` };
      });
    return [...told, ...often];
  }

  function pillarOf(id, traits, since) {
    const { title, about, dims, mixDims, mixes } = PILLARS[id];
    const items = dims.map((d) => ({ dim: d, name: traits[d].name, tier: traits[d].tier, side: traits[d].tier === 'open' ? null : traits[d].lean > 0 ? 'plus' : 'minus', lean: traits[d].lean, low: traits[d].low, high: traits[d].high, label: traits[d].label, title: traits[d].title, text: traits[d].text, basis: traits[d].basis, since: since[d] }));
    const missing = mixDims.filter((d) => traits[d].tier === 'open');
    // 셋 가운데 하나라도 모르면 묶지 않는다
    if (missing.length) return { id, title, about, items, mix: { id: null, tier: 'open', name: '', text: `${missing.map((d) => `「${traits[d].name}」`).join(', ')} 자리가 비어 있어 아직 하나로 묶지 않았습니다.`, basis: [], missing } };
    const key = mixDims.map((d) => (traits[d].lean > 0 ? '+' : '-')).join('');
    const tier = mixDims.every((d) => traits[d].tier === 'clear') ? 'clear' : 'leaning';
    const [name, text] = mixes[key];
    return { id, title, about, items, mix: { id: key, tier, name, text: tier === 'clear' ? text : `조금만 기운 갈래가 섞여 있으니 대략으로 읽어 주세요. ${text}`, basis: mixDims.flatMap((d) => traits[d].basis.slice(0, 1)), missing } };
  }

  // 어린 시절·열몇 살 고장에서 답한 것과 그 뒤 고장에서 답한 것을 견준다. 떠올린 답만으로는 근거가 거의 모이지 않아
  // 그 시절 고장에서 고른 행동도 함께 본다. 다만 뚜렷하다고 하려면 양쪽 모두에 떠올린 답이 있어야 한다.
  // kind: always(그대로) · changed(달라짐) · mixed(뚜렷하지 않음) · unknown(견줄 수 없음)
  function sinceOf(d, r, evidence, session, enough) {
    const own = evidence.filter((e) => e.dim === d && e.imagined === false);
    const before = own.filter((e) => YOUNG_STAGES.includes(e.stage));
    const after = own.filter((e) => !YOUNG_STAGES.includes(e.stage));
    const mean = (list) => (list.length ? list.reduce((sum, e) => sum + e.pull, 0) / list.length : 0);
    const [x, y] = [mean(before), mean(after)];
    const none = (kind, text) => ({ kind, tier: 'open', from: null, to: null, text });
    if (session.untilAge === null) return none('unknown', '나이를 몰라 어린 시절과 지금을 비교하지 않았습니다.');
    if (session.untilAge < REGIONS[2].ages[0]) return none('unknown', '아직 자라는 중이라 견줄 뒷이야기가 없습니다.');
    if (!enough || Math.min(before.length, after.length) < config.then) return none('unknown', '어린 시절이나 그 뒤의 답이 모자라 비교하지 않았습니다.');
    const same = x * y > 0;
    // 답 하나하나의 퍼짐(config.spread)에 견주어, 두 시절의 차이가 우연히 벌어질 만한 폭을 넘는가
    const gap = Math.abs(y - x) / (config.spread * Math.sqrt(1 / before.length + 1 / after.length));
    const hold = Math.min(Math.abs(x) * Math.sqrt(before.length), Math.abs(y) * Math.sqrt(after.length)) / config.spread;
    if (same ? hold < config.thenSame || r.tier === 'open' || r.lean * y < 0 : gap < config.thenGap) return none('mixed', '달라졌다고도 그대로라고도 할 만큼 답이 모이지 않아 한마디로 하지 않습니다.');
    const pick = (list, m) => strongest(list.filter((e) => e.pull * m > 0));
    const [from, to] = [pick(before, x), pick(after, y)];
    const agree = (list, m) => list.filter((e) => e.pull * m > 0).length / list.length;
    const told = (list) => list.some((e) => e.source === 'recall');
    const tier = Math.min(before.length, after.length) > config.then && told(before) && told(after) && agree(before, x) >= 0.75 && agree(after, y) >= 0.75 ? 'clear' : 'leaning';
    const [a, b] = [sideName(d, x > 0), sideName(d, y > 0)];
    return {
      kind: same ? 'always' : 'changed', tier, size: round(same ? hold : gap),
      from: { side: x > 0 ? 'plus' : 'minus', label: a, count: before.length, basis: { ...ref(from), text: from.text } },
      to: { side: y > 0 ? 'plus' : 'minus', label: b, count: after.length, basis: { ...ref(to), text: to.text } },
      text: `${same ? `어린 때도 그 뒤에도 「${b}」에 가까운 답이 많았습니다.` : `어린 때는 「${a}」, 그 뒤로는 「${b}」에 가까운 답이 많았습니다.`} 그 시절을 떠올리며 고른 것이라 실제와 다를 수 있습니다.`,
    };
  }

  const strongest = (list) => [...list].sort((x, y) => Math.abs(y.pull) - Math.abs(x.pull))[0];

  function gapText(d, sources, evidence) {
    const group = d in AXES ? 'axes' : 'traits';
    const side = (name) => {
      const plus = sources[name][group][d].lean > 0;
      const e = strongest(evidence.filter((x) => x.dim === d && x.source === name && x.pull > 0 === plus));
      return { plus, label: sideName(d, plus), basis: e ? ref(e) : null, text: e?.text ?? '' };
    };
    const [r, m] = [side('recall'), side('action')];
    return {
      dim: d, name: (AXES[d] ?? TRAITS[d]).name, recall: r, action: m,
      text: `떠올린 나는 ${r.label}인데, 길 위의 나는 ${m.label}이었습니다. ${r.text} ${m.text}`.trim(),
    };
  }

  // 이미 산 시기만 놓고 앞쪽과 뒤쪽의 답이 갈리는지 본다
  function changesOf(evidence) {
    const real = evidence.filter((e) => e.imagined === false);
    const stages = REGIONS.filter((r) => real.some((e) => e.stage === r.stage));
    if (stages.length < 2) return [];
    const cut = Math.floor(stages.length / 2);
    const early = new Set(stages.slice(0, cut).map((r) => r.stage));
    const mean = (list) => list.reduce((sum, e) => sum + e.pull, 0) / list.length;
    return DIMS.map((d) => {
      const own = real.filter((e) => e.dim === d);
      const before = own.filter((e) => early.has(e.stage));
      const after = own.filter((e) => !early.has(e.stage));
      if (before.length < 2 || after.length < 2) return null;
      const [x, y] = [mean(before), mean(after)];
      if (x * y >= 0 || Math.min(Math.abs(x), Math.abs(y)) < 0.35) return null;
      const from = strongest(before.filter((e) => e.pull * x > 0));
      const to = strongest(after.filter((e) => e.pull * y > 0));
      const title = (e) => REGIONS.find((r) => r.stage === e.stage).stageTitle;
      return {
        dim: d, name: (AXES[d] ?? TRAITS[d]).name, size: round(Math.abs(x - y)),
        from: { stage: from.stage, label: sideName(d, x > 0), basis: ref(from) }, to: { stage: to.stage, label: sideName(d, y > 0), basis: ref(to) },
        text: `${title(from)}에는 ${sideName(d, x > 0)}에 가까운 답이, ${title(to)}에는 ${sideName(d, y > 0)}에 가까운 답이 많았습니다. ${from.text} ${to.text}`,
      };
    }).filter(Boolean).sort((x, y) => y.size - x.size).slice(0, 2);
  }

  function describe(d, r, evidence, used, session, enough, clash) {
    const own = evidence.filter((e) => e.dim === d);
    const take = (list) => {
      const rank = [...list].sort((a, b) => (used.has(keyOf(a)) - used.has(keyOf(b))) || Math.abs(b.pull) - Math.abs(a.pull) );
      const e = rank[0];
      if (e) used.add(keyOf(e));
      return e;
    };
    const plusSide = own.filter((e) => e.pull > 0);
    const minusSide = own.filter((e) => e.pull < 0);
    const vary = (list) => list[Math.floor(hash(session.seed, d, own.map((e) => keyOf(e) + (e.choiceId ?? e.answerId)).join()) * list.length)];
    if (r.tier === 'open') {
      const a = take(plusSide);
      const b = take(minusSide);
      let text;
      if (a && b) text = `${a.moment}는 ${a.read} ${b.moment}는 ${b.read} ${clash ? CLASH : enough ? vary(MIXED) : SHORT}`;
      else if (a || b) text = `${(a || b).text} ${enough ? vary(FEW) : SHORT}`;
      else text = enough ? NONE : SHORT;
      return { title: enough ? '아직 비워 둔 자리' : '조금 더 걸어 봐야 알 자리', text, basis: [a, b].filter(Boolean).map(ref) };
    }
    const side = r.lean > 0 ? plusSide : minusSide;
    const other = r.lean > 0 ? minusSide : plusSide;
    const first = take(side);
    const second = take(side.filter((e) => e !== first));
    const counter = take(other);
    if (r.tier === 'leaning') {
      const lean = `${sideName(d, r.lean > 0).replace(/ 편$/, '')} 쪽으로 조금 기웁니다.`;
      const back = counter ? `${counter.moment}는 ${counter.read} 그래서 아직 못 박지 않습니다.` : '아직 못 박을 만큼은 아닙니다.';
      return { title: '조금 기운 자리', text: [lean, first?.text, back].filter(Boolean).join(' '), basis: [first, counter].filter(Boolean).map(ref) };
    }
    const line = WORDS[d][r.lean > 0 ? 'plus' : 'minus'];
    const parts = [vary(line.open), first.text];
    if (second) parts.push(`${second.moment}도 ${second.read}`);
    if (counter) parts.push(`다만 ${counter.moment}는 ${counter.read}`);
    else parts.push(line.close);
    return { title: line.title, text: parts.join(' '), basis: [first, second, counter].filter(Boolean).map(ref) };
  }

  return { createSession, nextScene, applyChoice, nextItem, answerItem, extendSession, openWell, wellsLeft, deepen, walkOn, partsLeft, canStop, stopHere, memories, undo, restoreSession, result };
}

// 세 갈래를 눈금 위에서 추정한다. 축과 같은 선택 규칙과 폭을 쓰되 셋뿐이라 근사 없이 그대로 셈한다.
const STEPS = Array.from({ length: 17 }, (_, i) => (i - 8) / 5);
const GRID = STEPS.flatMap((x) => STEPS.flatMap((y) => STEPS.map((z) => [x, y, z])));
function wellReading(picks, { gain, spreads, well }) {
  // 눈금마다 폭 네 가지의 사전 확률을 더해 둔 것에, 답 하나하나의 가능도를 곱해 간다
  const total = new Float64Array(GRID.length);
  for (const sd of spreads) {
    const prior = GRID.map(([x, y, z]) => Math.exp(-(x * x + y * y + z * z) / (2 * sd * sd)));
    const all = prior.reduce((s, v) => s + v, 0);
    for (let i = 0; i < prior.length; i++) total[i] += prior[i] / all;
  }
  for (const { h, X } of picks) {
    const [cx, cy, cz] = X[h.index];
    for (let i = 0; i < GRID.length; i++) {
      const [x, y, z] = GRID[i];
      let sum = 0; // 고른 답 자신(=1)까지 더하므로 정확히 1 ÷ 고른 답의 확률
      for (const w of X) sum += Math.exp(gain * ((w[0] - cx) * x + (w[1] - cy) * y + (w[2] - cz) * z));
      total[i] *= sum ** -well.share;
    }
  }
  const all = total.reduce((s, v) => s + v, 0);
  return [0, 1, 2].map((k) => {
    let mean = 0; let square = 0; let plus = 0; let minus = 0;
    for (let i = 0; i < GRID.length; i++) {
      const p = total[i] / all; const v = GRID[i][k];
      mean += p * v; square += p * v * v;
      if (v > 0) plus += p; else if (v < 0) minus += p;
    }
    return { mean, sd: Math.sqrt(Math.max(0, square - mean ** 2)), sure: Math.max(plus, minus) };
  });
}

const ref = (e) => ({ source: e.source, sceneId: e.sceneId, ...(e.itemId ? { itemId: e.itemId, answerId: e.answerId } : { choiceId: e.choiceId }), moment: e.moment, toward: e.toward });
const sideName = (d, plus) => (AXES[d] ? AXES[d][plus ? 'plusSide' : 'minusSide'] : TRAITS[d][plus ? 'plus' : 'minus']);

function matches(cond, state) {
  if (!cond) return true;
  return (cond.flags ?? []).every((f) => state.flags.includes(f))
    && (cond.anyFlags ?? [cond]).some((f) => f === cond || state.flags.includes(f))
    && (cond.items ?? []).every((i) => state.items.includes(i))
    && (cond.companions ?? []).every((c) => state.companions.includes(c));
}
const echoOf = (scene, state) => scene.echoes?.find((e) => matches(e.when, state));

// 가우스 소거. 대칭 양의 정부호 11×11만 다룬다.
function invert(M) {
  const n = M.length;
  const A = M.map((row, i) => [...row, ...row.map((_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    const piv = A[c][c];
    for (let j = c; j < 2 * n; j++) A[c][j] /= piv;
    for (let r = 0; r < n; r++) {
      const f = A[r][c];
      if (r === c || f === 0) continue;
      for (let j = c; j < 2 * n; j++) A[r][j] -= f * A[c][j];
    }
  }
  return A.map((row) => row.slice(n));
}

function logDet(M) {
  const A = M.map((row) => row.slice());
  let out = 0;
  for (let c = 0; c < A.length; c++) {
    out += Math.log(A[c][c]);
    for (let r = c + 1; r < A.length; r++) {
      const f = A[r][c] / A[c][c];
      for (let j = c; j < A.length; j++) A[r][j] -= f * A[c][j];
    }
  }
  return out;
}

// 표준정규분포의 누적값
function normal(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const tail = 0.3989422804 * Math.exp((-x * x) / 2) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x > 0 ? 1 - tail : tail;
}

// ── 결과에 쓰는 글
// 어린 때로 치는 시기. 그 뒤의 시기와 견준다
const YOUNG_STAGES = ['childhood', 'youth'];
// 두 번째 기둥. 묶어 읽기의 부호는 mixDims의 차례이고, 어느 모습도 더 낫지 않다.
const PILLARS = {
  temperament: {
    title: '타고난 기질', about: '생각하기 전에 저절로 나오는 쪽', dims: ['newness', 'risk', 'warmth', 'endure'], mixDims: ['newness', 'risk', 'warmth'],
    mixes: {
      '+++': ['같이 뛰어드는 모습', '새로운 것이 보이면 발이 먼저 나가고, 가면서 옆 사람 손까지 잡습니다. 혼자 뛰면 심심해서 그렇습니다. 끌려간 쪽은 놀랐다가 대체로 즐거워합니다.'],
      '++-': ['혼자 먼저 가 보는 모습', '궁금하면 말하지 않고 다녀옵니다. 숨기려던 것은 아닙니다. 설명하는 사이에 늦을까 봐 그랬습니다. 다녀와서 들려주는 이야기는 짧고 굵습니다.'],
      '+-+': ['떨면서도 같이 가는 모습', '새로운 것은 궁금한데 앞이 안 보이면 멈칫합니다. 그래서 “같이 갈래?”가 먼저 나옵니다. 함께 갈 사람이 정해지면 생각보다 멀리 갑니다.'],
      '+--': ['멀리서 오래 구경하는 모습', '궁금한 것은 많은데 바로 만지지는 않습니다. 알아볼 것을 다 알아보고도 관심 없는 척합니다. 마음은 이미 여러 번 다녀왔습니다.'],
      '-++': ['내 사람 일이면 뛰는 모습', '평소에는 하던 것을 하며 지냅니다. 그러다 아끼는 사람 일이 되면 앞뒤를 덜 봅니다. 그럴 때마다 본인이 제일 놀랍니다.'],
      '-+-': ['하던 일은 겁 없이 하는 모습', '새것에는 별로 흔들리지 않고, 아는 일은 망설임 없이 해치웁니다. 힘든 내색도 잘 안 합니다. 그래서 남들은 쉬운 일인 줄 압니다.'],
      '--+': ['가까운 사람을 오래 챙기는 모습', '낯선 자리보다 늘 보던 얼굴이 좋습니다. 그 사람들에게 무슨 일이 생길까 미리 걱정까지 해 둡니다. 걱정이 곧 인사입니다.'],
      '---': ['제자리에서 단단한 모습', '아는 길로, 확인하고, 조용히 갑니다. 심심하다는 말을 들어도 급할 때 다들 찾는 쪽은 여기입니다.'],
    },
  },
  character: {
    title: '살며 기른 성품', about: '겪으며 몸에 붙인 쪽', dims: ['steer', 'together', 'beyond'], mixDims: ['steer', 'together', 'beyond'],
    mixes: {
      '+++': ['스스로 정하고 직접 남기는 모습', '할 일을 정하고, 손수 하고, 다음 사람 몫까지 남깁니다. 쉬라는 말은 잘 안 들립니다. 남기는 것 가운데 본인이 쉴 자리도 하나 있으면 좋겠습니다.'],
      '++-': ['제 손으로 제 길을 쌓는 모습', '묻기보다 정하고, 시키기보다 합니다. 그렇게 해 온 일들이 곧 본인의 이야기입니다. 누가 알아주지 않아도 본인은 다 기억합니다.'],
      '+-+': ['판을 짜서 넘겨주는 모습', '어디로 갈지는 스스로 정하고, 일은 잘하는 사람에게 이어 줍니다. 본인이 빠져도 굴러가야 마음이 놓입니다. 막상 잘 굴러가면 조금 서운합니다.'],
      '+--': ['제 길을 가며 사람을 잇는 모습', '중심은 제 안에 두고, 함께할 사람은 그때그때 잇습니다. 멀리 남길 것보다 지금까지의 제 이야기가 소중합니다. 같이 있으면 오늘이 또렷해집니다.'],
      '-++': ['들은 것을 보태어 물려주는 모습', '먼저 묻고, 들은 것에 제 손을 보태고, 다음 사람에게 건넵니다. 누가 잘했느냐고 하면 남의 이름부터 나옵니다. 본인 이름은 맨 끝에, 그것도 작게 말합니다.'],
      '-+-': ['부르면 와서 손을 보태는 모습', '방향은 함께 정해도 손은 제일 먼저 나갑니다. 함께 고생한 날을 오래 간직합니다. “그때 힘들었지”로 시작하는 이야기를 좋아합니다.'],
      '--+': ['여럿을 이어 멀리 보내는 모습', '혼자 정하지 않고 혼자 하지도 않습니다. 사람을 모아 오래갈 것을 만듭니다. 누가 했느냐고 물으면 “다 같이요”라고 합니다.'],
      '---': ['곁의 사람들과 오늘을 모으는 모습', '물어보고, 나눠 하고, 함께 지낸 날을 간직합니다. 거창한 말은 낯간지러워합니다. 대신 누가 무엇을 잘하는지는 다 압니다.'],
    },
  },
};

const SHORT = '짧은 길이라 여기서는 정하지 않습니다.';
const NONE = '이번 길에서는 이쪽을 볼 만한 장면을 거의 만나지 않았습니다.';
const FEW = [
  '이것만으로 한쪽이라 말하기는 이릅니다.',
  '한두 장면으로 정하지 않고 비워 두었습니다.',
];
const CLASH = '떠올린 나와 길 위의 나가 달라 한쪽으로 정하지 않았습니다.';
const MIXED = [
  '두 모습이 비슷하게 나와 한쪽으로 묶지 않았습니다.',
  '자리에 따라 다르게 움직여서 비워 두었습니다.',
  '어느 한쪽보다 그때그때의 형편이 더 크게 보입니다.',
];

const WORDS = {
  EI: {
    plus: { title: '사람 곁에서 풀리는 걸음', open: ['이번 길에서는 말을 꺼내며 일을 풀어 간 때가 많았습니다.', '생각이 다 여물기 전에도 먼저 사람 쪽으로 움직였습니다.'], close: '혼자 삭이기보다 주고받는 사이에 길이 보인 셈입니다.' },
    minus: { title: '조용한 데서 여무는 걸음', open: ['이번 길에서는 한 걸음 떨어진 자리에서 힘을 모았습니다.', '말보다 먼저 자리를 고르고 살핀 때가 많았습니다.'], close: '사람을 멀리했다기보다 조용한 자리에서 더 잘 보았습니다.' },
  },
  SN: {
    plus: { title: '눈앞의 것에서 찾는 답', open: ['손에 잡히고 눈에 보이는 것에서 실마리를 찾았습니다.', '짐작을 늘리기보다 있는 것을 먼저 확인했습니다.'], close: '작은 자국 하나도 그냥 지나치지 않았습니다.' },
    minus: { title: '보이지 않는 데까지 닿는 눈', open: ['눈에 보이는 것 너머를 자주 떠올렸습니다.', '지금 있는 것보다 거기서 이어질 것에 눈이 갔습니다.'], close: '비어 있는 자리를 그냥 두지 않고 이야기를 놓았습니다.' },
  },
  TF: {
    plus: { title: '까닭부터 짚는 마음', open: ['일이 꼬이면 어디가 막혔는지부터 짚었습니다.', '누구에게나 통할 기준을 먼저 찾았습니다.'], close: '차가워서가 아니라 그렇게 해야 도움이 된다고 본 셈입니다.' },
    minus: { title: '사람부터 살피는 마음', open: ['일보다 그 일을 겪는 쪽을 먼저 보았습니다.', '옳고 그름을 가리기 전에 마음이 어떤지 살폈습니다.'], close: '계산이 부족해서가 아니라 사람을 먼저 생각한 것입니다.' },
  },
  JP: {
    plus: { title: '매듭을 지으며 가는 길', open: ['다음 일을 정해 두고 움직인 때가 많았습니다.', '열어 두기보다 하나씩 닫으며 걸었습니다.'], close: '정해 둔 덕분에 남은 길이 가벼웠습니다.' },
    minus: { title: '열어 두고 가는 길', open: ['미리 정하기보다 그때의 형편에 맞춰 움직였습니다.', '계획에 없던 쪽에도 자리를 남겨 두었습니다.'], close: '정하지 않은 덕분에 만난 것들이 있었습니다.' },
  },
  newness: {
    plus: { title: '낯선 것부터', open: ['처음 보는 것 앞에서 손이 먼저 나갔습니다.', '아는 것과 모르는 것이 나란하면 모르는 쪽으로 갔습니다.'], close: '모르는 채로 두는 것도 겁내지 않았습니다.' },
    minus: { title: '아는 것을 깊이', open: ['이미 겪어 본 것에서 힘을 얻었습니다.', '새것을 좇기보다 아는 것을 잘 썼습니다.'], close: '익숙한 것의 쓸모를 잘 아는 걸음입니다.' },
  },
  risk: {
    plus: { title: '가면서 알기', open: ['앞이 다 보이지 않아도 발을 내디뎠습니다.', '확실해지기를 기다리기보다 움직이며 알아 갔습니다.'], close: '흔들리는 동안에도 걸음을 멈추지 않았습니다.' },
    minus: { title: '알고 나서 가기', open: ['발을 내딛기 전에 형편을 먼저 알아보았습니다.', '앞이 흐리면 보일 때까지 기다릴 줄 알았습니다.'], close: '돌아가더라도 아는 길을 만들어 두었습니다.' },
  },
  warmth: {
    plus: { title: '기색을 따라', open: ['누군가의 표정이 바뀌면 걸음도 그쪽으로 바뀌었습니다.', '말로 하지 않은 것에도 몸이 먼저 움직였습니다.'], close: '큰 말 없이도 곁에 있었습니다.' },
    minus: { title: '한 걸음 두고', open: ['가까이 가기보다 그 사람의 자리를 남겨 두었습니다.', '묻지 않고 맡겨 두는 쪽을 골랐습니다.'], close: '모른 척이 아니라 자리를 지켜 준 쪽에 가깝습니다.' },
  },
  endure: {
    plus: { title: '같은 걸음으로', open: ['속도를 바꾸지 않고 이어 간 때가 많았습니다.', '한번 시작한 걸음은 좀처럼 끊지 않았습니다.'], close: '빠르지 않아도 멈추지 않는 걸음입니다.' },
    minus: { title: '쉴 때를 골라', open: ['오래 가려고 쉴 자리와 바꿀 때를 골랐습니다.', '밀어붙이기보다 숨을 고르며 걸었습니다.'], close: '멈춘 자리마다 다음 걸음의 힘을 모았습니다.' },
  },
  steer: {
    plus: { title: '내 기준부터', open: ['남에게 묻기 전에 스스로 가늠해 보았습니다.', '방향을 정할 때 제 기준을 먼저 꺼냈습니다.'], close: '정한 뒤에는 그 몫도 스스로 맡았습니다.' },
    minus: { title: '묻고 맞춰 가며', open: ['정하기 전에 먼저 겪은 사람의 말을 들었습니다.', '혼자 정하기보다 물어 가며 방향을 잡았습니다.'], close: '누구 말을 들을지 고른 것도 스스로 한 일입니다.' },
  },
  together: {
    plus: { title: '곁에서 직접', open: ['일이 생기면 그 자리에 직접 들어갔습니다.', '맡길 데를 찾기 전에 자기 손을 먼저 썼습니다.'], close: '손이 닿는 거리에서 함께했습니다.' },
    minus: { title: '여럿을 이어서', open: ['혼자 메우기보다 여럿이 할 수 있게 이었습니다.', '필요한 사람과 할 일을 서로 만나게 했습니다.'], close: '내가 떠난 뒤에도 일이 이어지게 했습니다.' },
  },
  beyond: {
    plus: { title: '다음까지 이어서', open: ['지금의 일을 나중에 올 누군가와 이어 보았습니다.', '내 길이 끝난 뒤의 일까지 마음에 두었습니다.'], close: '지나간 자리에 무언가를 남기는 걸음입니다.' },
    minus: { title: '지나온 길에 모아', open: ['겪은 일 하나하나를 제 이야기로 간직했습니다.', '멀리 있는 뜻보다 손안에 남은 것을 소중히 했습니다.'], close: '지나온 길을 허투루 흘리지 않았습니다.' },
  },
};

const engine = createEngine();
export const { createSession, nextScene, applyChoice, nextItem, answerItem, extendSession, openWell, wellsLeft, deepen, walkOn, partsLeft, canStop, stopHere, memories, undo, restoreSession, result } = engine;
