import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html = fs.readFileSync('index.html', 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const element = () => ({ addEventListener() {}, appendChild() {}, removeChild() {}, style: {}, classList: { add() {}, remove() {} }, textContent: '', innerHTML: '', value: '' });
const s = { console, alert() {}, localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} }, document: { getElementById: element, createElement: element, body: element() } };
vm.createContext(s); vm.runInContext(script, s);
const call = code => vm.runInContext(code, s);
for (const bad of [NaN, Infinity, 123, 133, '127']) assert.throws(() => s.calcPillars(2000, 6, 15, 12, false, 0, {longitude: bad}));
for (const lon of [124, 132]) assert.ok(s.calcPillars(2000, 6, 15, 12, false, 0, {longitude: lon}).hour);
assert.equal(s.calcPillars(2000, 6, 15, null, true, 0, {longitude: NaN}).hour, null);
for (const answers of [Array(24), Array(24).fill(2.5), Array(24).fill(true), Array(24).fill(6)]) {
 assert.equal(s.tciScore(answers)['인내력'].score, null);
 assert.equal(s.tciConsistencyFlags(answers).straight, false);
}
assert.notEqual(s.tciScore(Array(24).fill('3'))['인내력'].score, null);
for (const input of ['900101-1234567', '900101 1234567', '9001011234567', '991231-0123456', '991231-9123456']) assert.equal(s.maskPII(input), '[주민번호 마스킹]');
assert.equal(s.isNegatedContext('계획이 싫지 않아', 0, '계획'), false);
assert.equal(s.isNegatedContext('계획이 안 싫지 않아', 0, '계획'), true);
assert.equal(JSON.stringify(s.calcPillars(2000, 2, 10, null, true, NaN)), JSON.stringify(s.calcPillars(2000, 2, 10, null, true, 0)));
assert.equal(s.isNegatedContext('계획 세우기 싫어', 0, '계획'), true);
const parsed = s.parseChatText('[민준] [오후 3:00] 계획을 좋아해, 정말 좋아\n[지혜] [오후 3:01] 응\n[민준] [오후 3:02] ㅋㅋㅋ\n[민준] [오후 3:03] 새로운 계획을 세우자', '민준');
assert.equal(parsed.messages.length, 4);
assert.equal(s.scoreMBTI(parsed.messages.filter(m => m.isTarget), s.calculateMetrics(parsed.messages)).substantiveMsgCount, 2);
const long = '계획 '.repeat(40000);
const result = s.scoreMBTI([{maskedContent: long, isTarget: true}], {});
assert.ok(result.scores.J <= 2.5);
const term = s.findTermKST(2026, 2);
for (const delta of [-15, 0, 15]) {
 const dt = new Date(Date.UTC(2026, 1, term.day, term.hour, term.minute + delta));
 assert.throws(() => s.calcPillars(dt.getUTCFullYear(), dt.getUTCMonth()+1, dt.getUTCDate(), dt.getUTCHours(), false, dt.getUTCMinutes()));
}
const weighted = call('weightedFiveElements(calcPillars(2000,6,15,12,false,0))');
assert.ok(Math.abs(weighted.total - 8) < 1e-9);
assert.ok(Math.abs(Object.values(weighted.percentages).reduce((a,b) => a+b,0)-100) <= 0.2);
console.log('PASS: engine and saju hardening boundaries');
