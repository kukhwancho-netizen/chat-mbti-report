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
for(const text of ['3시 반에 출발','18분 걸려','4월 2일 방문','오후 5시 도착','처방전을 챙겨','예약 확인']) assert(score(text).S>0,text);
for(const text of ['회식 즐거워','다 같이 가자','내일 모이자','주말에 모이면 좋겠다']) assert(score(text).E>0,text);
assert.equal(score('회의 자료를 보냈어').E,0.5);
assert.equal(score('회의가 즐거워').E,1);
assert.equal(score('집중해서 작업해').I,0); // 한 글자 집 부분 문자열 금지
console.log('quality rules passed');
