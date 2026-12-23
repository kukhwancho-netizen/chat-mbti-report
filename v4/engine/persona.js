// 길에서 고른 행동으로 네 축과 일곱 갈래를 읽는다. 외부 호출·난수·시계 없이 같은 입력이면 같은 결과.
// 방법과 한계는 docs/persona.md. 가중치는 사람이 정한 값이며 실제 사람 자료로 검증하지 않았다.
import { AXES, TRAITS, REGIONS, SCENES, WEIGHTS, PLANS, MEMORY_KINDS, DATA_VERSION } from './scenes.js';

export const AXIS_KEYS = Object.freeze(Object.keys(AXES));
export const TRAIT_KEYS = Object.freeze(Object.keys(TRAITS));
const DIMS = [...AXIS_KEYS, ...TRAIT_KEYS];
const N = DIMS.length;

// 조절값. 시험(tests/persona.sim.mjs)을 돌려 정했고, 실제 자료가 생기면 다시 맞춘다.
export const CONFIG = Object.freeze({
  gain: 2.6, // 가중치 1만큼의 차이가 선택을 얼마나 가르는지
  priorSd: 0.6, // 아무것도 모를 때의 폭
  sure: 1.5, // 한쪽이라고 말하려면 추정값이 불확실 폭의 몇 배여야 하는지
  minLean: 0.3, // 한쪽이라고 말할 최소 기울기
  minEvidence: 3, // 같은 축을 가른 장면 수
  minRegions: 2, // 그 장면들이 걸친 고장 수
  minScenes: 8, // 이보다 짧은 판은 아무것도 정하지 않는다
  band: 1.2816, // 80% 구간
  jitter: 0.8, // 비슷하게 쓸모 있는 장면 사이에서 판마다 다르게 고르는 정도
  echoBonus: 1.35, // 앞 선택이 돌아오는 장면을 조금 더 좋아한다
});

const REGION_ORDER = Object.fromEntries(REGIONS.map((r, i) => [r.id, i]));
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

/** scenes·weights를 바꿔 끼울 수 있는 엔진. 보정한 가중치를 시험할 때 쓴다. */
export function createEngine({ scenes = SCENES, weights = WEIGHTS, config = CONFIG } = {}) {
  const byId = new Map(scenes.map((s) => [s.id, s]));
  const choiceScenes = scenes.filter((s) => s.kind === 'choice');
  const vectors = new Map(choiceScenes.map((s) => [s.id, s.choices.map((c) => {
    const { axes, traits } = weights[s.id][c.id];
    return DIMS.map((d) => axes[d] ?? traits[d] ?? 0);
  })]));

  // ── 추정: 선택 확률을 softmax로 두고 가장 그럴듯한 값과 그 둘레의 폭을 구한다
  function posterior(history) {
    const z = new Array(N).fill(0);
    const prior = 1 / config.priorSd ** 2;
    let cov;
    for (let iter = 0; iter < 12; iter++) {
      const grad = z.map((v) => -prior * v);
      const H = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => (i === j ? prior : 0)));
      for (const h of history) {
        if (h.memory) continue; // 기억은 성향에 넣지 않는다
        const X = vectors.get(h.sceneId);
        const { p, mean } = spread(X, z);
        const chosen = X[h.index];
        for (let i = 0; i < N; i++) grad[i] += config.gain * (chosen[i] - mean[i]);
        addInfo(H, X, p, mean);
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
    return { mean: z, cov };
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

  function addInfo(H, X, p, mean) {
    const k2 = config.gain ** 2;
    X.forEach((x, c) => {
      for (let i = 0; i < N; i++) {
        const a = k2 * p[c] * (x[i] - mean[i]);
        if (a !== 0) for (let j = 0; j < N; j++) H[i][j] += a * (x[j] - mean[j]);
      }
    });
  }

  // ── 장면 고르기
  // 고장마다 들어서는 장면(a)으로 시작해 떠날 무렵 장면(b)으로 끝나고, 사이는 자유롭게 고른다
  function steps({ plan, untilAge }) {
    const out = [];
    for (const { region, count, memory } of plan) {
      for (let i = 0; i < count; i++) out.push({ region, part: i === 0 ? 'a' : i === count - 1 ? 'b' : null });
      if (memory && lived(region, untilAge)) out.push({ region, memory: true });
    }
    return out;
  }

  function candidates(session, step) {
    if (step.memory) return scenes.filter((s) => s.region === step.region && s.kind === 'memory');
    const used = new Set(session.history.map((h) => h.sceneId));
    const open = choiceScenes.filter((s) => s.region === step.region && !used.has(s.id) && matches(s.requires, session.state));
    const part = open.filter((s) => s.part === step.part);
    return part.length ? part : open;
  }

  function pick(session) {
    const step = steps(session)[session.history.length];
    if (!step) return null;
    const pool = candidates(session, step);
    if (pool.length < 2) return pool[0] ?? null;
    const picks = session.history.filter((h) => !h.memory);
    const { mean, cov } = posterior(picks);
    const need = DIMS.map((d, i) => {
      const settled = Math.abs(mean[i]) / Math.sqrt(cov[i][i]) >= config.sure;
      return (i < AXIS_KEYS.length ? 1 : 0.6) * (settled ? 0.35 : 1);
    });
    const precision = invert(cov);
    let best = null;
    for (const s of pool) {
      const X = vectors.get(s.id);
      const at = spread(X, mean);
      const H = precision.map((row) => row.slice());
      addInfo(H, X, at.p, at.mean);
      const after = invert(H);
      let gain = 0;
      for (let i = 0; i < N; i++) gain += need[i] * (cov[i][i] - after[i][i]);
      if (s.requires || echoOf(s, session.state)) gain *= config.echoBonus;
      gain *= 1 - config.jitter / 2 + config.jitter * hash(session.seed, picks.length, s.id);
      if (!best || gain > best.gain) best = { scene: s, gain };
    }
    return best.scene;
  }

  // 앞 선택에 맞춰 자막·사람·날씨를 바꾼 장면
  function stage(session, scene) {
    const { echoes, requires, part, story, fixedWeather, ...open } = scene;
    const out = clone(open);
    const { state, history } = session;
    const last = history[history.length - 1];
    if (last && !last.memory && !fixedWeather && byId.get(last.sceneId).region === scene.region) {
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
    const ages = REGIONS[REGION_ORDER[scene.region]].ages;
    // 아직 살지 않은 시기면 화면이 「그때의 나라면」으로 묻는다
    out.imagined = session.untilAge !== null && session.untilAge < ages[0];
    if (out.memory) out.memory.ages[1] = Math.min(ages[1], session.untilAge);
    out.step = history.length + 1;
    out.total = session.state.total;
    return out;
  }

  /** plan: PLANS.full(기본)·short·first 또는 [{region, count, memory}]. untilAge(지금 나이)를 모르면 기억은 묻지 않는다. */
  function createSession({ seed = 1, plan = PLANS.full, untilAge = null } = {}) {
    if (!Array.isArray(plan) || !plan.length) throw new TypeError('plan은 [{region, count, memory}] 꼴이어야 합니다');
    if (untilAge !== null && !(Number.isFinite(untilAge) && untilAge >= 0)) throw new RangeError('untilAge는 0 이상의 수여야 합니다');
    const seen = new Set();
    const clean = plan.map(({ region, count = 3, memory = 0 }) => {
      if (!Object.hasOwn(REGION_ORDER, region)) throw new RangeError(`모르는 고장입니다: ${region}`);
      if (seen.has(region)) throw new RangeError(`고장이 두 번 들어 있습니다: ${region}`);
      seen.add(region);
      const most = choiceScenes.filter((s) => s.region === region && !s.requires).length;
      if (!Number.isInteger(count) || count < 1 || count > most) throw new RangeError(`${region} 장면 수는 1~${most}이어야 합니다`);
      return { region, count, memory: memory ? 1 : 0 };
    }).sort((a, b) => REGION_ORDER[a.region] - REGION_ORDER[b.region]);
    return refresh({ v: 1, data: DATA_VERSION, seed: String(seed), untilAge: untilAge === null ? null : Math.floor(untilAge), plan: clean, history: [] });
  }

  // 지나온 선택만으로 상태를 다시 만든다. 되돌리기와 저장·복원이 같은 길을 쓴다.
  function refresh(session) {
    const all = steps(session);
    const state = {
      companions: [], items: [], weather: 'clear', time: 'dusk', flags: [],
      region: all[0].region, stage: REGIONS[REGION_ORDER[all[0].region]].stage, step: session.history.length, total: all.length,
    };
    const put = (list, v) => { if (!list.includes(v)) list.push(v); };
    for (const h of session.history) {
      const scene = byId.get(h.sceneId);
      const sets = h.memory ? {} : scene.choices[h.index].consequence.sets;
      state.region = scene.region;
      state.stage = scene.stage;
      state.time = sets.time ?? scene.time;
      state.weather = sets.weather ?? h.weather;
      if (sets.companion) put(state.companions, sets.companion);
      if (sets.dropItem) state.items = state.items.filter((x) => x !== sets.dropItem);
      if (sets.item) put(state.items, sets.item);
      for (const f of sets.flags ?? []) put(state.flags, f);
    }
    return { ...session, state };
  }

  const push = (session, entry) => refresh({ ...session, plan: clone(session.plan), history: [...clone(session.history), entry] });

  function current(session, sceneId, kind) {
    const scene = nextScene(session);
    if (!scene) throw new RangeError('이미 끝난 길입니다');
    if (scene.id !== sceneId) throw new RangeError(`지금 장면은 ${scene.id}입니다 (받은 값: ${sceneId})`);
    if (scene.kind !== kind) throw new TypeError(kind === 'memory' ? '선택 장면입니다. applyChoice를 쓰세요' : '기억 장면입니다. applyMemory를 쓰세요');
    return scene;
  }

  function nextScene(session) {
    const scene = pick(session);
    return scene ? stage(session, scene) : null;
  }

  function applyChoice(session, sceneId, choiceId) {
    const scene = current(session, sceneId, 'choice');
    const index = scene.choices.findIndex((c) => c.id === choiceId);
    if (index < 0) throw new RangeError(`${sceneId}에 없는 선택입니다: ${choiceId}`);
    return push(session, { sceneId, choiceId, index, weather: scene.weather, echo: scene.echo });
  }

  /** answer: [{kind, ageFrom, ageTo}] | 'unknown' | 'skip'. 빈 목록은 'skip'으로 본다. */
  function applyMemory(session, sceneId, answer) {
    const scene = current(session, sceneId, 'memory');
    const [from, to] = scene.memory.ages;
    let memory;
    if (answer === 'unknown' || answer === 'skip') memory = answer;
    else if (!Array.isArray(answer)) throw new TypeError("기억은 목록이거나 'unknown', 'skip'이어야 합니다");
    else if (!answer.length) memory = 'skip';
    else {
      memory = answer.map(({ kind, ageFrom = from, ageTo = ageFrom }) => {
        if (!MEMORY_KINDS.some((k) => k.kind === kind)) throw new RangeError(`모르는 기억 종류입니다: ${kind}`);
        if (kind === 'none') return { kind, ageFrom: from, ageTo: to };
        if (!Number.isFinite(ageFrom) || !Number.isFinite(ageTo) || ageFrom > ageTo) throw new RangeError('나이는 ageFrom ≤ ageTo인 수여야 합니다');
        if (ageTo < from || ageFrom > to) throw new RangeError(`이 장면에서는 ${from}~${to}세만 받습니다`);
        return { kind, ageFrom: Math.max(from, Math.floor(ageFrom)), ageTo: Math.min(to, Math.floor(ageTo)) };
      });
      if (memory.length > 1 && memory.some((m) => m.kind === 'none')) throw new RangeError("'별일 없었음'은 다른 기억과 함께 둘 수 없습니다");
    }
    return push(session, { sceneId, memory, ages: [from, to], weather: scene.weather, echo: false });
  }

  /** 사주 견주기에 넘길 기억 목록. 답하지 않은 시기도 kind 'unknown'·'skip'으로 남긴다. */
  function memories(session) {
    return session.history.filter((h) => h.memory).flatMap((h) => {
      const { stage, region } = byId.get(h.sceneId);
      const list = Array.isArray(h.memory) ? h.memory : [{ kind: h.memory, ageFrom: h.ages[0], ageTo: h.ages[1] }];
      return list.map((m) => ({ ...m, stage, region, sceneId: h.sceneId, askedFrom: h.ages[0], askedTo: h.ages[1] }));
    });
  }

  function undo(session) {
    return refresh({ ...session, plan: clone(session.plan), history: clone(session.history).slice(0, -1) });
  }

  /** 저장해 둔 것을 되살린다. 자료가 바뀌었거나 손상됐으면 null. */
  function restoreSession(saved) {
    try {
      const raw = typeof saved === 'string' ? JSON.parse(saved) : saved;
      if (raw.v !== 1 || raw.data !== DATA_VERSION) return null;
      let s = createSession({ seed: raw.seed, plan: raw.plan, untilAge: raw.untilAge });
      for (const h of raw.history) s = h.memory ? applyMemory(s, h.sceneId, h.memory) : applyChoice(s, h.sceneId, h.choiceId);
      return s;
    } catch {
      return null;
    }
  }

  // ── 결과
  function result(session) {
    const picks = session.history.filter((h) => !h.memory);
    const { mean, cov } = posterior(picks);
    const evidence = collectEvidence(picks);
    const enough = picks.length >= config.minScenes;
    const read = (d) => {
      const i = DIMS.indexOf(d);
      const sd = Math.sqrt(cov[i][i]);
      const own = evidence.filter((e) => e.dim === d);
      const regions = new Set(own.map((e) => e.region));
      const decided = enough && own.length >= config.minEvidence && regions.size >= config.minRegions
        && Math.abs(mean[i]) >= config.minLean && Math.abs(mean[i]) / sd >= config.sure;
      return {
        lean: round(clamp(mean[i])),
        low: round(clamp(mean[i] - config.band * sd)),
        high: round(clamp(mean[i] + config.band * sd)),
        decided,
        seen: own.length,
      };
    };
    const used = new Set();
    const axes = {};
    const traits = {};
    // 뚜렷한 것부터 근거를 가져가, 같은 장면이 여러 글에 되풀이되지 않게 한다
    const readings = Object.fromEntries(DIMS.map((d) => [d, read(d)]));
    const order = [...DIMS].sort((a, b) => Math.abs(readings[b].lean) - Math.abs(readings[a].lean) || DIMS.indexOf(a) - DIMS.indexOf(b));
    const words = Object.fromEntries(order.map((d) => [d, describe(d, readings[d], evidence, used, session, enough)]));
    for (const d of AXIS_KEYS) {
      const { plus, minus, name } = AXES[d];
      const r = readings[d];
      axes[d] = { ...r, letter: r.decided ? (r.lean > 0 ? plus : minus) : '?', name, plus, minus, ...words[d] };
    }
    for (const d of TRAIT_KEYS) {
      const { plus, minus, name } = TRAITS[d];
      const r = readings[d];
      traits[d] = { ...r, name, plus, minus, label: r.decided ? (r.lean > 0 ? plus : minus) : '아직 비워 둠', ...words[d] };
    }
    const type = AXIS_KEYS.map((d) => axes[d].letter).join('');
    const arc = picks.map((h, i) => {
      const s = byId.get(h.sceneId);
      const c = s.choices[h.index];
      const home = REGIONS[REGION_ORDER[s.region]];
      return {
        step: i + 1, region: s.region, regionTitle: home.title, stage: s.stage, stageTitle: home.stageTitle, place: s.place,
        imagined: session.untilAge !== null && session.untilAge < home.ages[0],
        sceneId: s.id, choiceId: c.id, moment: `${c.moment} 때`, text: `${weights[s.id][c.id].read}.`, echo: h.echo,
      };
    });
    const notes = ['길에서 한 선택만 보고 정리한 이야기입니다. 정식 성격 검사가 아닙니다.'];
    if (!enough) notes.unshift(`선택 장면 ${picks.length}개만 지났습니다. 흐름을 맛보는 짧은 길이라 성향은 정하지 않았습니다.`);
    else if (type.includes('?')) notes.push('물음표는 근거가 모자라 비워 둔 자리입니다.');
    return { axes, type, traits, evidence, arc, notes, complete: session.history.length === session.state.total, seed: session.seed };
  }

  function collectEvidence(history) {
    const out = [];
    history.forEach((h, step) => {
      const s = byId.get(h.sceneId);
      const X = vectors.get(s.id);
      const c = s.choices[h.index];
      const note = weights[s.id][c.id];
      DIMS.forEach((d, i) => {
        // 다른 선택들과 견주어 이 선택이 얼마나 한쪽인가
        const pull = X[h.index][i] - X.reduce((a, x) => a + x[i], 0) / X.length;
        if (Math.abs(pull) < 0.2 || Math.abs(X[h.index][i]) < 0.2) return;
        const meta = AXES[d] ?? TRAITS[d];
        out.push({
          dim: d, kind: d in AXES ? 'axis' : 'trait', toward: pull > 0 ? meta.plus : meta.minus, pull: round(pull),
          step: step + 1, region: s.region, sceneId: s.id, choiceId: c.id,
          text: `${c.moment} 때, ${note.read}.`, moment: `${c.moment} 때`, read: `${note.read}.`, why: note.why ?? null,
        });
      });
    });
    return out;
  }

  function describe(d, r, evidence, used, session, enough) {
    const own = evidence.filter((e) => e.dim === d);
    const take = (list) => {
      const rank = [...list].sort((a, b) => (used.has(a.sceneId) - used.has(b.sceneId)) || Math.abs(b.pull) - Math.abs(a.pull) || a.step - b.step);
      const e = rank[0];
      if (e) used.add(e.sceneId);
      return e;
    };
    const plusSide = own.filter((e) => e.pull > 0);
    const minusSide = own.filter((e) => e.pull < 0);
    const vary = (list) => list[Math.floor(hash(session.seed, d, own.map((e) => e.sceneId + e.choiceId).join()) * list.length)];
    if (!r.decided) {
      const a = take(plusSide);
      const b = take(minusSide);
      let text;
      if (a && b) text = `${a.moment}는 ${a.read} ${b.moment}는 ${b.read} ${enough ? vary(MIXED) : SHORT}`;
      else if (a || b) text = `${(a || b).text} ${enough ? vary(FEW) : SHORT}`;
      else text = enough ? NONE : SHORT;
      return { title: enough ? '아직 비워 둔 자리' : '조금 더 걸어 봐야 알 자리', text, basis: [a, b].filter(Boolean).map(ref) };
    }
    const side = r.lean > 0 ? plusSide : minusSide;
    const other = r.lean > 0 ? minusSide : plusSide;
    const first = take(side);
    const second = take(side.filter((e) => e !== first));
    const counter = take(other);
    const line = WORDS[d][r.lean > 0 ? 'plus' : 'minus'];
    const parts = [vary(line.open), first.text];
    if (second) parts.push(`${second.moment}도 ${second.read}`);
    if (counter) parts.push(`다만 ${counter.moment}는 ${counter.read}`);
    else parts.push(line.close);
    return { title: line.title, text: parts.join(' '), basis: [first, second, counter].filter(Boolean).map(ref) };
  }

  return { createSession, nextScene, applyChoice, applyMemory, memories, undo, restoreSession, result };
}

const ref = (e) => ({ sceneId: e.sceneId, choiceId: e.choiceId, moment: e.moment, toward: e.toward });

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

// ── 결과에 쓰는 글
const SHORT = '짧은 길이라 여기서는 정하지 않습니다.';
const NONE = '이번 길에서는 이 쪽을 볼 만한 장면을 거의 만나지 않았습니다.';
const FEW = [
  '이것만으로 한쪽이라 말하기는 이릅니다.',
  '한두 장면으로 정하지 않고 비워 두었습니다.',
];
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
    minus: { title: '사람부터 살피는 마음', open: ['일보다 그 일을 겪는 쪽을 먼저 보았습니다.', '옳고 그름을 가리기 전에 마음이 어떤지 살폈습니다.'], close: '셈이 흐려서가 아니라 사람을 먼저 놓은 셈입니다.' },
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
export const { createSession, nextScene, applyChoice, applyMemory, memories, undo, restoreSession, result } = engine;
