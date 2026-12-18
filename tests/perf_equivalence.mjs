import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { loadApp, pipeline, syntheticChat } from '../scripts/bench_long_chat.mjs';

// '사실과 근거를 확인하고 공감'의 근거 확인도 T 신호로 반영해 TF 과신이 보류로 개선됐다.
const expected = 'aa07db4e1102c8b0c83adc54551ffb8d6d9bc32e9d69cc3a70b43e983d243f0c';
const { times, ...output } = pipeline(loadApp(), syntheticChat(5000));
const actual = createHash('sha256').update(JSON.stringify(output)).digest('hex');
assert.equal(actual, expected, 'Synthetic pipeline output changed');
assert.equal(output.mbti.axisTF.isTie, true, '근거 확인과 공감이 함께 있으면 TF 동점');

// 빈 입력은 화자 목록 없이도 빈 문자열을 돌려준다(최적화 전 동작 유지).
{
  const app = loadApp();
  assert.equal(typeof app.maskSpeakerNamesInText, 'function', 'maskSpeakerNamesInText 노출 필요');
  assert.equal(app.maskSpeakerNamesInText(''), '');
  assert.equal(app.maskSpeakerNamesInText('홍길동님 안녕', new Set(['홍길동']), '홍길동', { '홍길동': '화자A' }), app.maskSpeakerNamesInText('홍길동님 안녕', new Set(['홍길동']), '홍길동', { '홍길동': '화자A' }, app.buildSpeakerNameMatchers(new Set(['홍길동']), { '홍길동': '화자A' })));
}
