// 엔진을 한곳에서 불러 쓴다. 모두 v4/engine 의 진짜 엔진이다(임시 자료 없음).
import * as sajuReal from '../engine/saju.js';
import * as real from '../engine/persona.js';
import * as scenes from '../engine/scenes.js';
import { fuse } from '../engine/fusion.js';
import { personaDetails } from '../engine/persona-details.js';

const take = (m, names) => { const o = {}; for (const n of names) { if (typeof m[n] !== 'function') throw new Error(`엔진에 ${n} 함수가 없습니다`); o[n] = m[n]; } return o; };
export const saju = take(sajuReal, ['computeSaju', 'readSaju', 'packBundle', 'forecastPeriods', 'comparePeriods', 'details']);
export const persona = take(real, ['createSession', 'nextScene', 'applyChoice', 'undo', 'result', 'nextItem', 'answerItem', 'memories', 'extendSession']);
persona.personaDetails = personaDetails; // 성향 「자세히 보기」(사주 details와 같은 꼴)
export const fusion = { fuse };
export const usingStub = { saju: false, persona: false, recall: false, fusion: false };
export const plans = scenes.PLANS || {};
export const plan = plans.full || null; // 기본은 긴 길. 맛보기(first)는 ?plan=first 로만 연다
persona.restoreSession = real.restoreSession;
export const regions = scenes.REGIONS || [];
export const memoryKinds = scenes.MEMORY_KINDS || [];
