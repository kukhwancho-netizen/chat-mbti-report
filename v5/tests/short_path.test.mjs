import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../app/app.js', import.meta.url), 'utf8');
assert.match(source, /function shortStory\(\)/, '짧은 길 진입 함수가 있어야 합니다');
assert.match(source, /new URLSearchParams\(location\.search\)\.get\('short'\)\?shortStory\(\):question\(\)/, 'short 쿼리로 시제품에 진입해야 합니다');
assert.match(source, /function saju\(\)\{birth='';time='';energy=null;result\(\)\}/, '12번째 답 뒤 결과를 바로 보여줘야 합니다');
assert.equal((source.match(/data-short-first/g) || []).length, 2, '첫 장면 선택과 처리 연결이 있어야 합니다');
assert.equal((source.match(/SHORT_STORY\.titles/g) || []).length, 1, '9개 결말 제목 표를 사용해야 합니다');
for (const text of ['북을 친다', '끝까지 듣는다', '자장가를 청한다', '본 대로 말한다', '아이 손을 잡는다', '소리에 귀 기울인다', '박자를 나눈 날', '숲에서 들은 바다']) {
  assert.ok(source.includes(text), `기획안 문장 누락: ${text}`);
}
assert.ok(!source.includes('ALMOST THERE'), '출생정보 중간 화면이 남아 있으면 안 됩니다');
console.log('PASS: short path static contract (8 checks)');
