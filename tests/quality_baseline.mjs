// 결과 품질 기준선(P8): 가상 합성 대화 6개로 축 판정과 엉뚱한 근거를 측정하고, 기준선보다 나빠지면 실패한다.
// 좋아지면 통과하면서 "기준선 갱신 가능"을 출력한다 — expected.json 의 baseline·baselineTotals 를 올려 고정한다.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

function load(path) {
  const html = fs.readFileSync(path, 'utf8');
  const element = () => ({value:'', textContent:'', innerHTML:'', style:{}, classList:{add(){},remove(){}}, addEventListener(){}, appendChild(){}, removeChild(){}, getContext(){return null}});
  const els = new Map();
  const sandbox = {console, document:{getElementById(id){if(!els.has(id)) els.set(id,element()); return els.get(id)}, createElement:element, body:element()}, localStorage:{getItem(){return null},setItem(){},removeItem(){}}, alert(){}, setTimeout(){}};
  vm.createContext(sandbox); vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], sandbox); return sandbox;
}
const app = load('index.html');
const dir = 'tests/fixtures/quality/';
const spec = JSON.parse(fs.readFileSync(dir + 'expected.json', 'utf8'));
const AXES = [['EI','axisEI'],['SN','axisSN'],['TF','axisTF'],['JP','axisJP']];

const totals = {typeMatches: 0, correctAxes: 0, wrongAxes: 0, holdAxes: 0, offTargetEvidence: 0};
const rows = [];
const regressions = [];
for (const c of spec.cases) {
  const parsed = app.parseChatText(fs.readFileSync(dir + c.file, 'utf8'), c.speaker);
  const msgs = parsed.messages.filter(m => m.isTarget);
  assert(msgs.length >= 6, `${c.file}: 대상 화자 메시지를 찾지 못함`);
  const r = app.scoreMBTI(msgs, {});
  const got = AXES.map(([, k]) => r[k].isLack ? '?' : r[k].dominant).join('');
  AXES.forEach(([name], i) => {
    const want = c.intended[i], now = got[i], base = c.baseline[i];
    if (now === '?') totals.holdAxes++; else if (now === want) totals.correctAxes++; else totals.wrongAxes++;
    if (base === want && now !== want) regressions.push(`${c.file} ${name}: 기준선 ${base} → 지금 ${now}`);
  });
  if (got === c.intended) totals.typeMatches++;
  // 엉뚱한 근거: 사전 낱말이 걸린 문장 가운데 알려진 오인 문장이 아직 남아 있는지
  const quoteTexts = AXES.flatMap(([, k]) => (r[k].evidenceQuotes || []).map(q => q.text));
  const allEvidence = JSON.stringify(r);
  for (const bad of spec.offTargetEvidence.filter(b => b.file === c.file)) {
    if (allEvidence.includes(bad.quote) || quoteTexts.some(t => t.includes(bad.quote))) totals.offTargetEvidence++;
  }
  rows.push(`${c.file.padEnd(13)} 의도 ${c.intended}  결과 ${got}  기준선 ${c.baseline}`);
}
console.log('--- 결과 품질 기준선 (가상 합성 대화 6개) ---');
rows.forEach(r => console.log('  ' + r));
console.log(`  유형 일치 ${totals.typeMatches}/6 · 축 일치 ${totals.correctAxes} · 오판 ${totals.wrongAxes} · 보류 ${totals.holdAxes}/24 · 엉뚱한 근거 ${totals.offTargetEvidence}/${spec.offTargetEvidence.length}`);

const b = spec.baselineTotals;
assert.deepEqual(regressions, [], '기준선에서 맞던 축이 틀리거나 보류로 바뀜');
assert(totals.typeMatches >= b.typeMatches, `유형 일치 감소: ${totals.typeMatches} < ${b.typeMatches}`);
assert(totals.correctAxes >= b.correctAxes, `축 일치 감소: ${totals.correctAxes} < ${b.correctAxes}`);
assert(totals.wrongAxes <= b.wrongAxes, `오판 증가: ${totals.wrongAxes} > ${b.wrongAxes}`);
assert(totals.holdAxes <= b.holdAxes, `보류 증가: ${totals.holdAxes} > ${b.holdAxes}`);
assert(totals.offTargetEvidence <= b.offTargetEvidence, `엉뚱한 근거 증가: ${totals.offTargetEvidence} > ${b.offTargetEvidence}`);
const improved = totals.typeMatches > b.typeMatches || totals.correctAxes > b.correctAxes || totals.wrongAxes < b.wrongAxes || totals.holdAxes < b.holdAxes || totals.offTargetEvidence < b.offTargetEvidence;
if (improved) console.log('  ↑ 기준선보다 좋아졌습니다. tests/fixtures/quality/expected.json 의 baseline·baselineTotals 를 갱신해 고정하세요.');
console.log('PASS: quality_baseline');
