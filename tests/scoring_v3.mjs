import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';

function load(path) {
  const html = fs.readFileSync(path, 'utf8');
  const element = () => ({value:'', textContent:'', innerHTML:'', style:{}, classList:{add(){},remove(){}}, addEventListener(){}, appendChild(){}, removeChild(){}, getContext(){return null}});
  const els = new Map();
  const sandbox = {console, document:{getElementById(id){if(!els.has(id)) els.set(id,element()); return els.get(id)}, createElement:element, body:element()}, localStorage:{getItem(){return null},setItem(){},removeItem(){}}, alert(){}, setTimeout(){}};
  vm.createContext(sandbox); vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], sandbox); return sandbox;
}
const app = load('index.html');
const plain = x => JSON.parse(JSON.stringify(x));
const snap = x => ({type:x.mbtiType, axes:['axisEI','axisSN','axisTF','axisJP'].map(k => {const a=x[k]; return [a.leftRatio,a.rightRatio,a.confidence,plain(a.ci80)];})});
assert.equal(app.evidenceFromCounts(new Map([['x',10]])), 1 + Math.log(10));
assert.equal(app.evidenceFromCounts(new Map([['x',0.25],['y',1]])), 1.25);
assert.equal(app.evidenceFromCounts(new Map()), 0);
assert(Math.abs(app.normalCDF(0)-0.5)<1e-6);
assert(Math.abs(app.normalCDF(1)-0.8413447)<1e-6);
const u=app.axisUncertainty(1,0); assert.equal(u.share,2/3); assert.deepEqual(plain(u.ci80),[0.365,0.969]); assert.equal(u.strength,'경계');
assert.equal(app.axisUncertainty(30,0).strength,'뚜렷');
assert.equal(app.axisUncertainty(100,70).strength,'약함');
const fixtures=[['tests/fixtures/synthetic_kakao.txt','민준'],['sample_conversation.txt','홍길동']];
const snapshots=fixtures.map(([path,speaker])=>{const parsed=app.parseChatText(fs.readFileSync(path,'utf8'),speaker); const msgs=parsed.messages.filter(m=>m.isTarget); const first=app.scoreMBTI(msgs,{}); assert.equal(JSON.stringify(first),JSON.stringify(app.scoreMBTI(msgs,{}))); return snap(first)});
// 두 번째 예제의 EI·JP는 메시지별 상한으로 변화한다. TF도 상한으로 변화하며,
// 상한을 끈 비교에서는 병합 전 부정문 판정 차이로 이미 80:20에서 79:21로 바뀐다.
// 타인의 영감을 화자의 N 근거로 삼지 않는 개선을 반영한다.
const otherInspiration = app.scoreMBTI([{maskedContent:'학도님의 영감도 좋지만, 논리적인 문제 해결이 먼저입니다.',isTarget:true},{maskedContent:'qzx',isTarget:true}],{});
assert.equal(otherInspiration.scores.N, 0);
assert.ok(otherInspiration.scores.T > 0);
assert.ok(app.scoreMBTI([{maskedContent:'저는 영감을 얻었어요',isTarget:true},{maskedContent:'qzx',isTarget:true}],{}).scores.N > 0);
assert.ok(app.scoreMBTI([{maskedContent:'민수는 힘들어서 마음이 쓰여요',isTarget:true},{maskedContent:'qzx',isTarget:true}],{}).scores.F > 0);
// v3.2: 짧은 대화 축소 추정과 일관성 반영. 두 번째 예제의 '학도님의 영감'은 타인 신호라 N에서 제외한다.
// v3.3: 20발화 미만 과신 방지(20발화 기준 축소 추정·짧은 대화 상한)와 관용 표현('마음이 편할') F 제외 반영.
assert.deepEqual(snapshots, [{type:'근거 부족',axes:[[50,50,25,[0.252,0.748]],[50,50,25,[0.252,0.748]],[50,50,25,[0.252,0.748]],[63,37,60,[0.421,0.844]]]},{type:'ESTJ',axes:[[59,41,60,[0.384,0.798]],[63,37,60,[0.405,0.857]],[72,28,79,[0.524,0.908]],[75,25,84,[0.604,0.905]]]}]);
const mk=s=>({maskedContent:s,isTarget:true});
const capped=app.scoreMBTI([mk('계획 일정 미리 체계 정리'),mk('qzx')],{});
assert.equal(capped.scores.J,2.5);
assert.equal(capped.axisJP.bestQuote.weight,2.5);
const repeatedCap=app.scoreMBTI([mk('계획 일정 미리 체계 정리'),mk('계획 일정 미리 체계 정리 번호 2')],{});
assert.equal(repeatedCap.scores.J,5);
const mixed=app.scoreMBTI(['모임 혼자 가자','모임 혼자 쉬자','함께 가자'].map(mk),{});
assert.equal(mixed.axisEI.validQuotes,3);
const oneMixed=app.scoreMBTI([mk('모임 혼자 함께'),mk('qzx')],{});
assert.equal(oneMixed.axisEI.validQuotes,1);
assert.equal(oneMixed.axisEI.isLack,false);
assert(oneMixed.axisEI.confidence<=60);
// v3.1: 선호 서술어를 넣어 주제어 감쇠 없이 동률을 검증한다.
const closeScores=app.scoreMBTI([...Array.from({length:2000},(_,i)=>mk(`모임 가자 번호 ${i}`)), ...Array.from({length:2001},(_,i)=>mk(`혼자 번호 ${i}`))],{});
assert.equal(closeScores.scores.E,8.601); assert.equal(closeScores.scores.I,8.601); assert.equal(closeScores.axisEI.isTie,false); assert.equal(closeScores.axisEI.dominant,'I');
const jpTie=app.scoreMBTI([mk('계획 세웠어'),mk('그냥 즉흥적으로')],{});
assert.equal(jpTie.scores.J,1); assert.equal(jpTie.scores.P,1); assert.equal(jpTie.axisJP.isTie,true); assert.equal(jpTie.axisJP.isLack,true); assert.equal(jpTie.axisJP.leftRatio,50); assert.equal(jpTie.axisJP.confidence,25);
const repeated=Array.from({length:10},(_,i)=>mk(`일단 항목 ${i}`));
const varied=['즉흥','유연','그때','자유','편하게','흐름','일단','알아서','변경','융통성'].map((w,i)=>mk(`${w} 항목 ${i}`));
assert(app.scoreMBTI(repeated,{}).scores.P < app.scoreMBTI(varied,{}).scores.P);
const single=app.scoreMBTI([mk('대화 해요'),mk('qzx')],{}); assert(single.axisEI.leftRatio<100 && single.axisEI.rightRatio>0);
// 각 유형의 낱말을 별도로 채점해 빈도를 집계한 참조값과 대용량 결과를 비교한다.
const patterns=['계획 정리','혼자 생각','함께 대화','즉흥 자유','체크리스트','계획은 싫지만 일정 좋아'];
const counts=Object.fromEntries('EISNTFJP'.split('').map(p=>[p,new Map()]));
for (let i=0;i<patterns.length;i++) {
  const sample=app.scoreMBTI([mk(patterns[i]),mk('qzx')],{});
  const frequency=Math.floor((19999-i)/patterns.length)+1;
  for (const key of ['axisEI','axisSN','axisTF','axisJP']) {
    const axis=sample[key]; if (!axis.isLack && axis.bestQuote) for (const word of new Set(axis.bestQuote.hits)) counts[axis.dominant].set(word,frequency);
  }
}
const messages=Array.from({length:20000},(_,i)=>mk(`${patterns[i%6]} 번호 ${i}`));
const start=performance.now(); const result=app.scoreMBTI(messages,{}); const elapsed=performance.now()-start;
for (const p of Object.keys(counts)) assert.equal(result.scores[p],Math.round(app.evidenceFromCounts(counts[p])*1000)/1000, `reference ${p}`);
assert(elapsed<5000, `20k ${elapsed}ms`); assert.equal(JSON.stringify(result),JSON.stringify(app.scoreMBTI(messages,{})));
const shuffled=app.scoreMBTI([...messages].reverse(),{}); for(const p of Object.keys(result.scores)) assert.equal(result.scores[p],shuffled.scores[p]);
console.log(`PASS scoring_v3 20k ${elapsed.toFixed(1)} ms`);

// 순서 불변: 점수뿐 아니라 축별 비율·확신도·구간·강도도 같아야 한다.
{
  const msgs=['모임 함께 하자','혼자 쉬자','계획 세웠어','일단 가자','마음 아파','논리 따져','현실 봐','상상 해봐'].map(t=>({maskedContent:t,isTarget:true}));
  const f=app.scoreMBTI(msgs,{}), r=app.scoreMBTI([...msgs].reverse(),{});
  for (const k of ['axisEI','axisSN','axisTF','axisJP']) for (const field of ['leftRatio','rightRatio','confidence','strength','dominant','isTie']) assert.deepEqual(f[k][field], r[k][field], `${k}.${field} 순서 불변`);
  for (const k of ['axisEI','axisSN','axisTF','axisJP']) assert.deepEqual(f[k].ci80, r[k].ci80, `${k}.ci80 순서 불변`);
}
// 중복 문장이 서로 다른 밀도의 메시지에 있을 때도 상한 적용은 순서에 무관하다.
{
  const msgs=['계획 일정. 정리 체계 미리', '계획 일정'].map(mk);
  const f=app.scoreMBTI(msgs,{}), r=app.scoreMBTI([...msgs].reverse(),{});
  assert.deepEqual(plain(f.scores),plain(r.scores));
}
// 대표 인용 규칙(v2 유지): 무게가 같으면 먼저 나온 문장
{
  const m=[{maskedContent:'모임 가자',isTarget:true},{maskedContent:'함께 가자',isTarget:true}];
  assert.equal(app.scoreMBTI(m,{}).axisEI.bestQuote.sentence,'모임 가자');
  assert.equal(app.scoreMBTI([...m].reverse(),{}).axisEI.bestQuote.sentence,'함께 가자');
}
console.log('PASS scoring_v3 order invariance + bestQuote rule');
