import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { loadApp, pipeline, syntheticChat } from '../scripts/bench_long_chat.mjs';

// v3.2: 한국어 대화 특화 피처(발화 패턴·어미·턴 구조·짧은 대화 축소 추정·일관성 기반 신뢰도) 반영에 따른 전체 출력 기준값.
const expected = '3e07c27c87aadc2559ad6678de7bcdd8f050eed92f67f6826b533ad269cec8ef';
const { times, ...output } = pipeline(loadApp(), syntheticChat(5000));
const actual = createHash('sha256').update(JSON.stringify(output)).digest('hex');
assert.equal(actual, expected, 'Synthetic pipeline output changed');

// 빈 입력은 화자 목록 없이도 빈 문자열을 돌려준다(최적화 전 동작 유지).
{
  const app = loadApp();
  assert.equal(typeof app.maskSpeakerNamesInText, 'function', 'maskSpeakerNamesInText 노출 필요');
  assert.equal(app.maskSpeakerNamesInText(''), '');
  assert.equal(app.maskSpeakerNamesInText('홍길동님 안녕', new Set(['홍길동']), '홍길동', { '홍길동': '화자A' }), app.maskSpeakerNamesInText('홍길동님 안녕', new Set(['홍길동']), '홍길동', { '홍길동': '화자A' }, app.buildSpeakerNameMatchers(new Set(['홍길동']), { '홍길동': '화자A' })));
}
