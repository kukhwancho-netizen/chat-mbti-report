import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { loadApp, pipeline, syntheticChat } from '../scripts/bench_long_chat.mjs';

// v3.1: 채점 규칙 및 버전 변경에 따른 전체 출력 기준값. P5(부분 유형 표시)로 보고서 HTML만 바뀜 — 채점·파싱·지표 출력은 그대로.
const expected = '5367f2b6e71a757d9fa474a6acd5ac46306c405b7487176fb29170971715d0dc';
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
