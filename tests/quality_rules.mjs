import assert from 'node:assert/strict';
import { loadApp } from '../scripts/quality_eval.mjs';
const app=loadApp();
const score=text=>app.scoreMBTI([{maskedContent:text,isTarget:true}],{}).scores;
for(const [text,pole] of [['민수님은 조용히 앉았어요','I'],['화자B가 차분하게 말했어','I'],['어머니는 혼자 오셨어요','I'],['많이 피곤하시네요','I'],['편하게 하실 수 있어요','P'],['따뜻하게 입고 나오세요','F']]) assert.equal(score(text)[pole],0,text);
for(const [text,pole] of [['저는 피곤해요','I'],['나 혼자 쉴래','I'],['나는 편하게 쉬겠다','P']]) assert(score(text)[pole]>0,text);
for(const text of ['따뜻한 코트를 꺼냈어','물을 따뜻하게 데웠어','날씨가 따뜻하네','책을 좋아하는 친구야','음악을 좋아해','좋아요!']) assert.equal(score(text).F,0,text);
assert(score('그 마음이 따뜻해').F>0);
assert(score('분위기가 좋아서 신나요').F>0);
for(const text of ['기분대로 움직여','그날그날 결정해','그때그때 바꿔','내키는 대로 갈게','즉석에서 골라','계획은 안 세우고 출발해','계획 없이 떠나','무계획으로 여행해']) assert(score(text).P>0,text);
for(const text of ['3시 반에 출발','18분 뒤에 출발','4월 2일 방문','오후 5시 도착','처방전을 챙겨','예약 확인']) assert(score(text).S>0,text);
for(const text of ['회식 즐거워','다 같이 가자','내일 모이자','주말에 모이면 좋겠다']) assert(score(text).E>0,text);
assert.equal(score('회의 자료를 보냈어').E,0.5);
assert.equal(score('회의가 즐거워').E,1);
assert.equal(score('집중해서 작업해').I,0); // 한 글자 집 부분 문자열 금지
for(const text of ['엄마는 피곤하시고 저는 혼자 쉬어요','아빠는 차분하시고, 나는 혼자 쉬어요','언니는 피곤한데 제가 조용히 쉴게요','어머니가 오시고 저도 편하게 쉬어요']) assert(score(text).I > 0 || score(text).P > 0,text);
for(const [text,pole] of [['아버지는 혼자 계세요','I'],['동생이 조용히 있어요','I'],['많이 피곤하셨어요','I'],['누나는 편하게 쉬어요','P']]) assert.equal(score(text)[pole],0,text);
for(const text of ['3시 방향','2분의 1','18분자','이시','역시']) assert.equal(score(text).S,0,text);
for(const text of ['3시 반','오후 2시','10시 30분','12월 25일','5분 뒤','3시로']) assert(score(text).S>0,text);
assert(score('모형은 조용히 있어요').I > 0);
// 문장별로 타인의 상태와 구체적인 시점을 구분한다.
for (const [text, pole, expected] of [
  ['민수님은, 피곤해요', 'I', false], ['아빠가, 피곤해요', 'I', false],
  ['엄마는 피곤하시고', 'I', false], ['너 혼자 가', 'I', false], ['언니도 차분하더라', 'I', false],
  ['엄마는 피곤하시고 저는 혼자 쉬어요', 'I', true], ['저는, 혼자가 편해요', 'I', true], ['나 혼자 쉴래', 'I', true],
  ...['3시 반에 보자', '오후 2시', '10시 30분까지', '12월 25일에 만나자', '12월 25일은 휴일', '5분 뒤에 출발', '2시에'].map(text => [text, 'S', true]),
  ...['3시 방향', '2분의 1', '18분자', '역시 그래', '이시간', '오후 2시 30분짜리 수업', '2시간', '3분기'].map(text => [text, 'S', false]),
]) assert.equal(score(text)[pole] > 0, expected, text);
// Other people's states must not become evidence for the target, on every axis.
for (const [text, pole] of [
  ['민수님은 신나 보여요', 'E'], ['민수님은 피곤해요', 'I'],
  ['민수님은 현실이 힘들어요', 'S'], ['민수님은 꿈이 있어요', 'N'],
  ['민수님은 논리가 부족해요', 'T'], ['민수님은 감정이 상했어요', 'F'],
  ['민수님은 기분이 슬퍼요', 'F'], ['민수님은 공감해요', 'F'], ['민수님은 좋아하네요', 'F'], ['민수님은 계획이 있어요', 'J'],
  ['민수님은 슬퍼하셨어요', 'F'], ['민수님은 마음이 아파요', 'F'], ['민수님은 상처받았어요', 'F'],
  ['공감하시네요', 'F'], ['감사하셨어요', 'F'], ['배려하세요', 'F'],
  ['민수님은 즉흥적이에요', 'P']
]) assert.equal(score(text)[pole], 0, text);
for (const [text, pole] of [['나는 신나', 'E'], ['나는 꿈이 있어', 'N'], ['나는 감정이 슬퍼', 'F'], ['나는 계획이 있어', 'J']]) assert(score(text)[pole] > 0, text);
for (const text of ['사람 많은 카페보다 조용한 곳이 좋아', '여럿이 모이는 것보다 소수끼리 차분하게']) assert.equal(score(text).E, 0, text);
for (const text of ['장단점을 비교하지 말자', '논리를 분석하지 마세요']) assert.equal(score(text).T, 0, text);
assert(score('장단점을 비교해 보자').T > 0);
for (const text of ['감사 보고서를 검토했다', '감사 결과를 공유했다', '감정을 분석해줘', '감정을 설명해줘', '마음을 정리해줘', '상처를 치료해줘']) assert.equal(score(text).F, 0, text);
// 결합된 문맥 규칙은 화자의 배려와 독립적인 분석·추상 표현을 보존한다.
for (const [text, pole] of [
  ['상대방의 감정과 정서를 먼저 살피는 것이 중요해요', 'F'],
  ['사람들이 서운하지 않아야지', 'F'],
  ['비용 대비 효율을 비교하면 A안보다 B안이 나아', 'T'],
  ['기존 틀을 깨고 전혀 다른 관점에서 상상해 보자', 'N'],
  ['서로 관련 없어 보이던 개념이 하나로 이어져', 'N']
]) assert(score(text)[pole] > 0, text);
console.log('quality rules passed');
