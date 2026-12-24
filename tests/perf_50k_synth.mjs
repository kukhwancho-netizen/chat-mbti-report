// 5만 발화 합성 대화 입력의 실행 시간·메모리 상한·결정론·네트워크 격리 검증 러너
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { networkContext } from './runtime_network_trap.mjs';

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain && (!process.execArgv.includes('--experimental-vm-modules') || typeof globalThis.gc !== 'function')) {
  const child = spawnSync(
    process.execPath,
    ['--experimental-vm-modules', '--expose-gc', process.argv[1], ...process.argv.slice(2)],
    { stdio: 'inherit' }
  );
  if (child.error) throw child.error;
  process.exit(child.status ?? 1);
}

const MAX_PIPELINE_MS = 5000;
const MAX_HEAP_DELTA_MIB = 200;
const MAX_POST_GC_RETAINED_MIB = 50;

async function loadIsolatedApp() {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const trap = networkContext();
  trap.run(`
    const element = () => ({ value: '', textContent: '', innerHTML: '', style: {},
      classList: { add() {}, remove() {} }, addEventListener() {},
      appendChild() {}, removeChild() {}, setAttribute() {}, removeAttribute() {}, getContext() { return null; } });
    const els = new Map();
    globalThis.console = { log() {}, warn() {}, error() {} };
    globalThis.document = {
      getElementById(id) { if (!els.has(id)) els.set(id, element()); return els.get(id); },
      createElement: element, body: element(), documentElement: element(), addEventListener() {}, readyState: 'complete'
    };
    globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
    globalThis.alert = () => {};
    globalThis.setTimeout = () => {};
    globalThis.location = { href: 'https://example.test/' };
    globalThis.URL = class { constructor() { this.searchParams = { has() { return false; }, delete() {} }; this.hash = ''; } };
  `);
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 4, '페이지 실행 스크립트 수 변경 확인');
  for (const [, attributes, source] of scripts) {
    assert.ok(!/\bsrc\s*=/.test(attributes), '외부 스크립트 금지');
    trap.run(source);
    trap.assertClean();
  }
  await trap.sandbox.PortOneCheckout.ready;
  trap.assertClean();
  return { app: trap.sandbox, trap };
}

function loadIsolatedPerfGenerator() {
  const source = fs.readFileSync(new URL('./fixtures/synth_generator.mjs', import.meta.url), 'utf8');
  assert.ok(!/\bimport\s*(?:\(|[\w*{'"])/.test(source), '생성기는 외부 모듈을 불러올 수 없습니다');
  const trap = networkContext();
  trap.run(
    source.replace(/\bexport\s+(?=(?:const|function)\b)/g, '') +
    '\nglobalThis.generatePerf50kChat = generatePerf50kChat; globalThis.DEFAULT_SEED = DEFAULT_SEED;'
  );
  trap.assertClean();
  return { gen: trap.sandbox, trap };
}

function runPipelineScoped(app, text, targetSpeaker, heapBefore) {
  let peakSampledHeap = heapBefore;
  const sampleHeap = () => {
    const now = process.memoryUsage().heapUsed;
    if (now > peakSampledHeap) peakSampledHeap = now;
  };

  const t0 = performance.now();
  const tParse0 = performance.now();
  const parsed = app.parseChatText(text, targetSpeaker);
  const parseMs = performance.now() - tParse0;
  sampleHeap();

  const tMetrics0 = performance.now();
  const metrics = app.calculateMetrics(parsed.messages);
  const metricsMs = performance.now() - tMetrics0;
  sampleHeap();

  const targetMsgs = parsed.messages.filter(m => m.isTarget);
  const tScore0 = performance.now();
  const mbti = app.scoreMBTI(targetMsgs, metrics);
  const scoreMs = performance.now() - tScore0;
  sampleHeap();

  const box = { innerHTML: '' };
  const tRender0 = performance.now();
  app.renderDeepMbtiAnalysis(box, mbti);
  const renderMs = performance.now() - tRender0;
  sampleHeap();

  const totalMs = performance.now() - t0;

  let unmaskedPiiCount = 0;
  let maskedPlaceholderCount = 0;
  for (let i = 0; i < parsed.messages.length; i++) {
    const mc = parsed.messages[i].maskedContent;
    if (/010-0000-\d{4}/.test(mc)) unmaskedPiiCount++;
    if (mc.includes('[전화번호 마스킹]')) maskedPlaceholderCount++;
  }

  return {
    parsedMsgCount: parsed.messages.length,
    targetMsgCount: targetMsgs.length,
    mbtiType: mbti.mbtiType,
    isLack: mbti.isLack,
    mbtiSnapshot: JSON.stringify(mbti),
    mbtiRepeat: JSON.stringify(app.scoreMBTI(targetMsgs, metrics)),
    boxLen: box.innerHTML.length,
    unmaskedPiiCount,
    maskedPlaceholderCount,
    totalMs,
    parseMs,
    metricsMs,
    scoreMs,
    renderMs,
    heapDeltaMiB: (peakSampledHeap - heapBefore) / 1048576
  };
}

export async function runPerf50kTest({ quiet = false } = {}) {
  const { gen, trap: genTrap } = loadIsolatedPerfGenerator();
  const c1 = gen.generatePerf50kChat({ seed: gen.DEFAULT_SEED, totalMessages: 50000, targetType: 'ESTJ' });
  const c2 = gen.generatePerf50kChat({ seed: gen.DEFAULT_SEED, totalMessages: 50000, targetType: 'ESTJ' });
  genTrap.assertClean();
  assert.equal(c1.text, c2.text, '5만 발화 합성 생성기는 100% 결정론적이어야 합니다');

  const { app, trap: appTrap } = await loadIsolatedApp();

  // 소규모 워밍업(500건)으로 초기 JIT 편차 완화
  const warmup = gen.generatePerf50kChat({ seed: gen.DEFAULT_SEED, totalMessages: 500, targetType: 'ESTJ' });
  const warmParsed = app.parseChatText(warmup.text, warmup.targetSpeaker);
  app.scoreMBTI(warmParsed.messages.filter(m => m.isTarget), app.calculateMetrics(warmParsed.messages));

  globalThis.gc();
  const heapBefore = process.memoryUsage().heapUsed;
  const stats = runPipelineScoped(app, c1.text, c1.targetSpeaker, heapBefore);

  assert.equal(stats.parsedMsgCount, 50000, `파싱 메시지 수 불일치: ${stats.parsedMsgCount}`);
  assert.equal(stats.targetMsgCount, 12500, `대상 화자 메시지 수 불일치: ${stats.targetMsgCount}`);
  assert.equal(stats.mbtiType, 'ESTJ', `5만 발화 기대 유형(ESTJ) 불일치: ${stats.mbtiType}`);
  assert.equal(stats.isLack, false, '5만 발화에서 보류가 발생하면 안 됨');
  assert.equal(stats.mbtiSnapshot, stats.mbtiRepeat, '5만 발화 채점 결과가 재실행 시 달라짐');
  assert.ok(stats.boxLen > 0, '상세 리포트 HTML 렌더링 결과 비어 있음');
  assert.equal(stats.unmaskedPiiCount, 0, `5만 발화 전체 중 전화번호 미마스킹 건수: ${stats.unmaskedPiiCount}`);
  assert.ok(stats.maskedPlaceholderCount >= 50, `전화번호 마스킹 치환 건수 부족: ${stats.maskedPlaceholderCount}`);

  // 스코프 해제 후 GC 수행으로 실제 잔류 힙(누수) 측정
  globalThis.gc();
  const postGcRetainedMiB = (process.memoryUsage().heapUsed - heapBefore) / 1048576;
  appTrap.assertClean();

  assert.ok(
    stats.totalMs <= MAX_PIPELINE_MS,
    `5만 발화 전체 파이프라인 실행 시간 상한 초과: ${stats.totalMs.toFixed(1)}ms > ${MAX_PIPELINE_MS}ms`
  );
  assert.ok(
    stats.heapDeltaMiB <= MAX_HEAP_DELTA_MIB,
    `5만 발화 힙 증가량 상한 초과: ${stats.heapDeltaMiB.toFixed(1)}MiB > ${MAX_HEAP_DELTA_MIB}MiB`
  );
  assert.ok(
    postGcRetainedMiB <= MAX_POST_GC_RETAINED_MIB,
    `5만 발화 GC 후 잔류 힙 상한 초과: ${postGcRetainedMiB.toFixed(1)}MiB > ${MAX_POST_GC_RETAINED_MIB}MiB`
  );

  if (!quiet) {
    console.log(
      `PASS: perf_50k_synth (${stats.parsedMsgCount} msgs, target=${stats.targetMsgCount}, mbti=${stats.mbtiType} | ` +
      `total=${stats.totalMs.toFixed(1)}ms [parse=${stats.parseMs.toFixed(1)}, metrics=${stats.metricsMs.toFixed(1)}, score=${stats.scoreMs.toFixed(1)}, render=${stats.renderMs.toFixed(1)}] <= ${MAX_PIPELINE_MS}ms | ` +
      `peakDelta=${stats.heapDeltaMiB.toFixed(1)}MiB <= ${MAX_HEAP_DELTA_MIB}MiB | postGcRetained=${postGcRetainedMiB.toFixed(1)}MiB <= ${MAX_POST_GC_RETAINED_MIB}MiB)`
    );
  }

  return {
    parsedMsgCount: stats.parsedMsgCount,
    targetMsgCount: stats.targetMsgCount,
    mbtiType: stats.mbtiType,
    totalMs: stats.totalMs,
    parseMs: stats.parseMs,
    metricsMs: stats.metricsMs,
    scoreMs: stats.scoreMs,
    renderMs: stats.renderMs,
    heapDeltaMiB: stats.heapDeltaMiB,
    postGcRetainedMiB
  };
}

if (isMain) {
  await runPerf50kTest();
}
