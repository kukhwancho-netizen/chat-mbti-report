// 엔진을 한곳에서 불러 쓴다. 모두 v4/engine 의 진짜 엔진이다(임시 자료 없음).
import * as sajuReal from '../engine/saju.js';
import * as real from '../engine/persona.js';
import * as scenes from '../engine/scenes.js';
import { fuse } from '../engine/fusion.js';
import { personaDetails } from '../engine/persona-details.js';
import { resultCards } from '../engine/persona-cards.js';

const take = (m, names) => { const o = {}; for (const n of names) { if (typeof m[n] !== 'function') throw new Error(`엔진에 ${n} 함수가 없습니다`); o[n] = m[n]; } return o; };
export const saju = take(sajuReal, ['computeSaju', 'readSaju', 'packBundle', 'forecastPeriods', 'comparePeriods', 'details']);
export const persona = take(real, ['createSession', 'nextScene', 'applyChoice', 'undo', 'result', 'nextItem', 'answerItem', 'memories', 'extendSession', 'openWell']);
persona.WELLS = real.WELLS || []; persona.resultCards = resultCards; // 깊은 우물의 주제와 결과 카드(카드 화면은 새 모습이 정해지면 붙인다)
persona.personaDetails = personaDetails; // 성향 「자세히 보기」(사주 details와 같은 꼴)
export const fusion = { fuse };
export const usingStub = { saju: false, persona: false, recall: false, fusion: false };
export const plans = scenes.PLANS || {};
export const plan = plans.full || null; // 기본은 긴 길. 맛보기(first)는 ?plan=first 로만 연다
persona.restoreSession = real.restoreSession;
for (const n of ['deepen', 'walkOn', 'canStop', 'stopHere', 'wellsLeft']) if (typeof real[n] === 'function') persona[n] = real[n]; // 깊은 길: 짧은 물음 더 묻기, 고장을 마친 자리에서 멈추기
export const regions = scenes.REGIONS || [];
export const memoryKinds = scenes.MEMORY_KINDS || [];
