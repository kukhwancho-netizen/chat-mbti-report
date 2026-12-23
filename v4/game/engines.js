// 엔진을 한곳에서 불러 쓴다. 진짜 엔진에 없는 함수만 임시 자료(stub)로 메운다.
import * as sajuStub from './stub/saju.js';
import * as personaStub from './stub/persona.js';
let sajuReal = {}, personaReal = {}, scenesReal = {}, fusionReal = {};
/*ENGINE_IMPORTS*/
const pick = (real, stub, names) => { const o = {}, from = {}; for (const n of names) { const f = typeof real[n] === 'function' ? real[n] : stub[n]; o[n] = f; from[n] = typeof real[n] === 'function' ? 'engine' : 'stub'; } o.__from = from; return o; };
export const saju = pick(sajuReal, sajuStub, ['computeSaju', 'readSaju', 'packBundle', 'forecastPeriods', 'comparePeriods']);
export const persona = pick(personaReal, personaStub, ['createSession', 'nextScene', 'applyChoice', 'undo', 'result', 'nextItem', 'answerItem', 'memories']);
export const fusion = pick(fusionReal, personaStub, ['fuse']);
export const source = { saju: saju.__from, persona: persona.__from, fusion: fusion.__from };
export const usingStub = { saju: Object.values(saju.__from).includes('stub'), persona: Object.values(persona.__from).includes('stub'), fusion: fusion.__from.fuse === 'stub' };
