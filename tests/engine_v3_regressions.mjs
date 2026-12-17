import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = fs.readFileSync('index.html', 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(script, 'index.html의 스크립트를 읽어야 합니다.');
const element = () => ({ addEventListener() {}, appendChild() {}, removeChild() {}, style: {}, classList: { add() {}, remove() {} }, textContent: '', innerHTML: '', value: '' });
const sandbox = {
  console,
  alert() {},
  localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
  document: { getElementById: () => element(), createElement: () => element(), body: element() }
};
vm.createContext(sandbox);
vm.runInContext(script, sandbox);

const message = (maskedContent, i = 0) => ({ maskedContent, isTarget: true, date: '2026-12-03', hour: 10, minute: i });
const score = messages => sandbox.scoreMBTI(messages, sandbox.calculateMetrics(messages));

// 1. 가까운 부정 표현은 해당 낱말의 양(+) 극 가중치를 주지 않는다.
const negated = score([message('계획 세우기 싫어', 0), message('자유롭게 해보자', 1)]);
assert.equal(sandbox.isNegatedContext('계획 세우기 싫어', 0, '계획'), true, '부정 문맥을 감지해야 합니다.');
assert.equal(sandbox.isNegatedContext('계획을 세우지 않을 거예요', 0, '계획'), true);
assert.equal(negated.scores.J, 0, '부정된 계획 표현은 J 점수를 올리면 안 됩니다.');
assert.ok(negated.scores.P > 0, '독립적인 P 신호는 보존해야 합니다.');
for (const [text, pole] of [['계획은 싫다', 'J'], ['무계획으로 갔다', 'J'], ['비논리적이다', 'T'], ['무논리다', 'T'], ['비체계적이다', 'J'], ['계획은 별로다', 'J'], ['논리가 없다', 'T']]) {
  const result = score([message(text)]);
  assert.equal(result.scores[pole], 0, `${text}는 ${pole} 점수를 올리면 안 됩니다.`);
  // v3.1: 무계획은 J가 아닌 P 근거로 인용될 수 있다.
  if (text !== '무계획으로 갔다') assert.equal(result[`axis${pole === 'J' ? 'JP' : 'TF'}`].evidenceQuotes.some(q => q.text === text), false);
}
assert.ok(score([message('계획을 세웠다')]).scores.J > 0, '정상적인 조사 결합은 인정해야 합니다.');
assert.ok(score([message('논리적이다')]).scores.T > 0, '정상적인 활용은 인정해야 합니다.');

// 2. 잡음 발화는 표본에서 제외하고, 한 장문의 극별 점수는 2.5로 제한한다.
const wall = '계획 일정 미리 체계 정리 마감 약속 체크리스트 규칙 시간표 순서 준비 기한 확정 타임테이블';
const capped = score([message(wall, 0), message('자유롭게 해보자', 1), message('ㅋㅋㅋ', 2), message('👍', 3), message('네', 4)]);
assert.equal(capped.substantiveMsgCount, 2, '채움말·이모지는 실질 발화 수에서 제외해야 합니다.');
assert.equal(capped.scores.J, 2.5, '한 메시지의 J 기여는 2.5를 넘으면 안 됩니다.');

// 3. 모든 축과 종합 결과는 수치와 등급을 함께 제공한다.
const confident = score([
  message('모임 현실 논리 계획', 0),
  message('친구들 사실 객관 일정', 1),
  message('함께 데이터 분석 체계', 2)
]);
for (const key of ['axisEI', 'axisSN', 'axisTF', 'axisJP']) {
  const axis = confident[key];
  assert.equal(Number.isInteger(axis.confidenceScore), true, `${key} 신뢰도는 정수여야 합니다.`);
  assert.ok(axis.confidenceScore >= 0 && axis.confidenceScore <= 100, `${key} 신뢰도 범위는 0..100입니다.`);
  assert.equal(axis.confidenceGrade, '높음', `${key}는 충분한 반복 독립 신호에서 높음이어야 합니다.`);
}
assert.equal(confident.overallConfidenceGrade, '높음', '종합 신뢰 등급을 제공해야 합니다.');
assert.ok(Number.isInteger(confident.overallConfidenceScore), '종합 신뢰도는 정수여야 합니다.');

// 4. 각 축의 실제 마스킹 발화 인용은 가능한 경우 서로 다른 메시지를 쓴다.
const quotedMessageIndexes = ['모임 현실 논리 계획', '친구들', '사실', '객관', '일정'];
const quoted = score(quotedMessageIndexes.map(message));
const firstQuotes = ['axisEI', 'axisSN', 'axisTF', 'axisJP'].map(key => {
  const quote = quoted[key].evidenceQuotes[0];
  assert.ok(quote, `${key}에 설명 가능한 인용이 있어야 합니다.`);
  assert.ok(['left', 'right'].includes(quote.pole), `${key} 인용에는 극 방향이 있어야 합니다.`);
  assert.equal(quote.reasonTag, '낱말 근거', `${key} 인용에는 한국어 근거 꼬리표가 있어야 합니다.`);
  assert.ok(quotedMessageIndexes.includes(quote.text), `${key} 인용은 실제 마스킹 발화여야 합니다.`);
  return quote.text;
});
assert.equal(new Set(firstQuotes).size, 4, '대체 발화가 있으면 축 간 같은 메시지를 재사용하면 안 됩니다.');

console.log('PASS: Engine v3 negation, cap, confidence, evidence regressions');
