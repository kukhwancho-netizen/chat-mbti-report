// 엔진을 한곳에서 불러 쓴다. 사주·성향은 진짜 엔진(v4/engine), 아직 없는 것만 임시 자료(game/stub)로 메운다.
import * as sajuStub from './stub/saju.js';
import * as stub from './stub/persona.js';
import * as sajuReal from '../engine/saju.js';
import * as real from '../engine/persona.js';
import * as scenes from '../engine/scenes.js';

const pick = (r, s, names) => { const o = {}, from = {}; for (const n of names) { const ok = typeof r[n] === 'function'; o[n] = ok ? r[n] : s[n]; from[n] = ok ? 'engine' : 'stub'; } o.__from = from; return o; };
export const saju = pick(sajuReal, sajuStub, ['computeSaju', 'readSaju', 'packBundle', 'forecastPeriods', 'comparePeriods']);

// 성향 엔진에는 아직 회상 이야기(nextItem/answerItem)와 결합 해석(fuse)이 없다.
// 그래서 진짜 엔진의 「기억 장면」 자리에 임시 회상 이야기를 얹는다: 회상의 답은 따로 쌓고, 마지막 물음(있었던 일)만 엔진의 applyMemory로 넘긴다.
const hasRecall = typeof real.nextItem === 'function' && typeof real.answerItem === 'function';
const wrap = (inner, recall, log) => ({ inner, recall, log, state: inner.state, picks: log });
const facade = {
  createSession: (o = {}) => wrap(real.createSession({ ...o, plan: o.plan || (scenes.PLANS && scenes.PLANS.first) }), [], []),
  nextScene: (s) => { const n = real.nextScene(s.inner); if (!n || n.kind !== 'memory') return n; const R = stub.RECALL_STORY, ages = (n.memory && n.memory.ages) || [4, 12]; return { ...JSON.parse(JSON.stringify(R)), id: n.id, region: n.region, stage: n.stage, kind: 'recall', ageFrom: Math.max(4, ages[0]), ageTo: ages[1], time: 'night', memoryKinds: n.memory && n.memory.kinds }; },
  nextItem: (s, sceneId) => { const n = real.nextScene(s.inner); if (!n || n.id !== sceneId) return null; const it = stub.recallNextItem(s.recall); return it ? JSON.parse(JSON.stringify(it)) : null; },
  answerItem: (s, sceneId, itemId, answer) => { const it = stub.RECALL_STORY.recall.items.find(i => i.id === itemId); if (it && it.memory) return wrap(real.applyMemory(s.inner, sceneId, answer), s.recall.concat([{ itemId, answer: 'done' }]), s.log.concat(['m'])); return wrap(s.inner, s.recall.concat([{ itemId, answer }]), s.log.concat(['r'])); },
  applyChoice: (s, sceneId, choiceId) => wrap(real.applyChoice(s.inner, sceneId, choiceId), s.recall, s.log.concat(['c'])),
  undo: (s) => { if (!s.log.length) return s; const last = s.log[s.log.length - 1], log = s.log.slice(0, -1); if (last === 'r') return wrap(s.inner, s.recall.slice(0, -1), log); return wrap(real.undo(s.inner), last === 'm' ? s.recall.slice(0, -1) : s.recall, log); },
  result: (s) => { const r = real.result(s.inner), rc = stub.recallLean(s.recall); return { ...r, sources: { recall: { axes: rc.axes, traits: rc.traits }, action: { axes: r.axes, traits: r.traits } }, recallArc: rc.arc }; },
  memories: (s) => real.memories(s.inner),
};
const realOk = typeof real.createSession === 'function';
export const persona = !realOk ? { ...pick({}, stub, ['createSession', 'nextScene', 'applyChoice', 'undo', 'result', 'nextItem', 'answerItem', 'memories']) } : hasRecall ? pick(real, stub, ['createSession', 'nextScene', 'applyChoice', 'undo', 'result', 'nextItem', 'answerItem', 'memories']) : facade;
export const fusion = { fuse: stub.fuse };
export const usingStub = { saju: Object.values(saju.__from).includes('stub'), persona: !realOk, recall: !hasRecall, fusion: true };
export const plan = (scenes.PLANS && scenes.PLANS.first) || null;
export const regions = scenes.REGIONS || [];
