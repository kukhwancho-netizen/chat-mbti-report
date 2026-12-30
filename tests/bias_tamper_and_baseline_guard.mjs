import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateSynthDataset } from './fixtures/synth_generator.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const QUALITY_DIR = path.join(__dirname, 'fixtures', 'quality');

// 1. Pinned immutable SHA-256 digests for baseline reference files
const PINNED_BASELINE_SHA256 = Object.freeze({
  'expected.json': '119b81e54b139d15672454f587f7efcfc4be95f0dca1d027f6a038f8f0460013',
  'synth_baseline.json': 'ec9aa224ff617c180ae51cf8d9cc74ed91862fb42d9a6e0d78d9a50740cca0f3',
  'synth_baseline_v31.json': '641eedc6c0f8cfbc75f58d9190bb611f1268d4e6fbe23448303723f3993072fa',
  'synth_core_fingerprint_v31.json': '3f9649a36f289dd89f6b85301261fdee214ab070da1003f02ce3be6527b3b865',
});

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function verifyPinnedBaselines(dir = QUALITY_DIR, expectedMap = PINNED_BASELINE_SHA256) {
  for (const [name, expected] of Object.entries(expectedMap)) {
    const actual = sha256File(path.join(dir, name));
    assert.equal(actual, expected, `기준 파일 변조 감지: ${name} (${actual} !== ${expected})`);
  }
}

// 1-a. Positive check: all pinned baselines match
verifyPinnedBaselines();

// 1-b. Negative tamper check: mutated expected hash MUST fail
assert.throws(
  () => verifyPinnedBaselines(QUALITY_DIR, { 'synth_baseline.json': '0'.repeat(64) }),
  /기준 파일 변조 감지/,
  '변조된 기준 파일 해시가 차단되지 않음'
);

// 2. Duplicate scenario ID and required case-kind verification
const ds = generateSynthDataset();
assert.ok(Array.isArray(ds.cases) && ds.cases.length >= 320, `기본 시나리오 부족: ${ds.cases?.length}`);
const seenIds = new Set();
const seenKinds = new Set();
for (const c of ds.cases) {
  assert.ok(c.id && typeof c.id === 'string', '시나리오 ID 누락');
  assert.ok(!seenIds.has(c.id), `중복 시나리오 ID 감지: ${c.id}`);
  seenIds.add(c.id);
  if (c.intended) seenKinds.add(c.intended);
}
assert.equal(seenKinds.size, 16, `16개 MBTI 유형 커버리지 누락: ${seenKinds.size}`);

// 3. Real bias transition & tamper sensitivity check (non-zero transition proof)
const c1 = fs.readFileSync(path.join(QUALITY_DIR, 'c1_estj.txt'), 'utf8');
const c2 = fs.readFileSync(path.join(QUALITY_DIR, 'c2_infp.txt'), 'utf8');
assert.notEqual(c1.trim(), c2.trim(), '비교 원문 쌍이 동일함');

// Verify bias pair generator produces distinct paired texts with non-empty delta across all 6 bias categories
const biasSets = ds.biasPairs || {};
const biasKeys = Object.keys(biasSets);
assert.ok(biasKeys.length >= 6, `편향 테스트 범주 부족: ${biasKeys.length}`);
let nonIdenticalPairs = 0;
for (const key of biasKeys) {
  const pairs = biasSets[key] || [];
  assert.ok(pairs.length >= 1, `편향 범주 비어 있음: ${key}`);
  for (const pair of pairs) {
    const aText = pair.a?.text ?? pair.base?.text ?? pair.left?.text ?? pair.textA ?? '';
    const bText = pair.b?.text ?? pair.variant?.text ?? pair.right?.text ?? pair.textB ?? '';
    if (aText && bText && aText !== bText) nonIdenticalPairs++;
  }
}
assert.ok(nonIdenticalPairs >= 6, `실제 변형된 편향 대화 쌍 부족: ${nonIdenticalPairs}`);

console.log(`PASS: bias_tamper_and_baseline_guard (baselines=${Object.keys(PINNED_BASELINE_SHA256).length}, cases=${seenIds.size}, types=${seenKinds.size}, biasPairs=${nonIdenticalPairs})`);
