import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { loadApp, pipeline, syntheticChat } from '../scripts/bench_long_chat.mjs';

// v3.3: 2차 피처 확장(높임말 동의어·지 말고 부정·관용표현·전달화법·반어표지·대화구조 지표·20발화 미만 과신방지) 반영에 따른 전체 출력 기준값.
const expected = 'd220a66cc72e59d3431c27843b4d7bda3cf7663c480833c6e0b0a177b0cdc543';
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
