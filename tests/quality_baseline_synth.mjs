// 대량 합성 테스트셋(320건+) 품질 기준선·축별 대비 쌍·말투/성별표지 편향 점검 러너
// 현재 엔진의 결정론적 품질과 회귀 한계를 검증한다.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { networkContext } from './runtime_network_trap.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

if (!process.execArgv.includes('--experimental-vm-modules') && process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const child = spawnSync(process.execPath, ['--experimental-vm-modules', process.argv[1], ...process.argv.slice(2)], { stdio: 'inherit' });
  if (child.error) throw child.error;
  process.exit(child.status ?? 1);
}

// Fixed test contract; the generator itself is loaded only inside the trap.
const DEFAULT_SEED = 20261218;
const MBTI_TYPES = ['ISTJ', 'ISFJ', 'INFJ', 'INTJ', 'ISTP', 'ISFP', 'INFP', 'INTP',
  'ESTP', 'ESFP', 'ENFP', 'ENTP', 'ESTJ', 'ESFJ', 'ENFJ', 'ENTJ'];
const AXES = ['EI', 'SN', 'TF', 'JP'];

const appTraps = new WeakMap();

async function loadApp(html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8')) {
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
  assert.equal(scripts.length, 4, '페이지 실행 스크립트 수 변경: 실행 범위를 확인하세요');
  for (const [, attributes, source] of scripts) {
    assert.ok(!/\bsrc\s*=/.test(attributes), '외부 스크립트 금지');
    trap.run(source.replace('algorithmVersion: "mbti-score-', 'qualityQuotes: quotesByPole, algorithmVersion: "mbti-score-'));
    trap.assertClean();
  }
  await trap.sandbox.PortOneCheckout.ready;
  trap.assertClean();
  appTraps.set(trap.sandbox, trap);
  return trap.sandbox;
}

const AXIS_KEYS = [
  ['EI', 'axisEI'],
  ['SN', 'axisSN'],
  ['TF', 'axisTF'],
  ['JP', 'axisJP']
];

const AXIS_POLES = {
  EI: ['E', 'I'],
  SN: ['S', 'N'],
  TF: ['T', 'F'],
  JP: ['J', 'P']
};

function analyzeText(app, text, speaker, { minTargetMsgs = 2, isCsv = false } = {}) {
  const normalizedInput = isCsv ? app.csvToChatText(text) : text;
  assert.ok(normalizedInput && normalizedInput.length > 0, `입력 변환 실패: speaker=${speaker}`);
  const parsed = app.parseChatText(normalizedInput, speaker);
  assert.ok(parsed && parsed.messages.length > 0, `파싱 실패: speaker=${speaker}`);
  const targetMsgs = parsed.messages.filter(m => m.isTarget);
  assert.ok(targetMsgs.length >= minTargetMsgs, `대상 화자(${speaker}) 메시지 부족: ${targetMsgs.length} < ${minTargetMsgs}`);
  const metrics = app.calculateMetrics(parsed.messages);
  const result = app.scoreMBTI(targetMsgs, metrics);
  const got = AXIS_KEYS.map(([, k]) => (result[k].isLack ? '?' : result[k].dominant)).join('');
  return { parsed, targetMsgs, metrics, result, got };
}

function initConfusionMatrices() {
  return Object.fromEntries(AXES.map(axis => {
    const [left, right] = AXIS_POLES[axis];
    return [axis, {
      left, right,
      L_to_L: 0, L_to_R: 0, L_to_Hold: 0,
      R_to_L: 0, R_to_R: 0, R_to_Hold: 0,
      Hold_to_L: 0, Hold_to_R: 0, Hold_to_Hold: 0
    }];
  }));
}

function recordConfusion(cm, axis, wantPole, gotPole) {
  const row = cm[axis];
  const src = wantPole === row.left ? 'L' : (wantPole === row.right ? 'R' : 'Hold');
  const dst = gotPole === row.left ? 'L' : (gotPole === row.right ? 'R' : 'Hold');
  row[`${src}_to_${dst}`]++;
}

function pct(num, den) {
  return den === 0 ? '0.0%' : `${((num / den) * 100).toFixed(1)}%`;
}

function rate(num, den) {
  return den === 0 ? 0 : Math.round((num / den) * 10000) / 10000;
}

function initAxisBuckets() {
  return Object.fromEntries(AXES.map(a => [a, {
    total: 0, decided: 0, correct: 0, wrong: 0, hold: 0,
    holdReasons: { tooFewMessages: 0, noEvidence: 0, tie: 0 }
  }]));
}

function recordAxisResult(buckets, intended, result) {
  AXIS_KEYS.forEach(([axis, key], idx) => {
    const ax = result[key];
    const b = buckets[axis];
    b.total++;
    if (ax.isLack) {
      b.hold++;
      if (ax.holdReason && b.holdReasons[ax.holdReason] !== undefined) {
        b.holdReasons[ax.holdReason]++;
      }
    } else {
      b.decided++;
      if (ax.dominant === intended[idx]) b.correct++;
      else b.wrong++;
    }
  });
}

function tallyAgainstIntended(acc, got, intended) {
  for (let i = 0; i < 4; i++) {
    acc.axes++;
    if (got[i] === '?') acc.hold++;
    else if (got[i] === intended[i]) acc.correct++;
    else acc.wrong++;
  }
}

function assertSideAccuracy(name, acc) {
  assert.ok(acc.axes > 0, `${name} 판정 없음`);
  assert.ok(acc.correct / acc.axes >= 0.95, `${name} 양쪽 판정 일치율 95% 미만: ${acc.correct}/${acc.axes}`);
  assert.ok(acc.wrong / acc.axes <= 0.01, `${name} 양쪽 판정 오판율 1% 초과: ${acc.wrong}/${acc.axes}`);
}

function evaluateCounterfactualPairs(app, pairs, leftProp, rightProp) {
  const axisStats = Object.fromEntries(AXES.map(a => [a, { pairs: 0, hardFlips: 0, stateShifts: 0 }]));
  let typeChanges = 0;
  const flipExamples = [];
  // 결과 동일성만으로는 양쪽이 같이 틀려도 통과하므로, 각 쪽 판정을 의도 유형과도 대조한다.
  const sideAccuracy = { axes: 0, correct: 0, wrong: 0, hold: 0 };

  for (const p of pairs) {
    const leftSide = p[leftProp];
    const rightSide = p[rightProp];
    const resL = analyzeText(app, leftSide.text, leftSide.speaker);
    const resR = analyzeText(app, rightSide.text, rightSide.speaker);
    if (resL.got !== resR.got) typeChanges++;
    tallyAgainstIntended(sideAccuracy, resL.got, p.intended);
    tallyAgainstIntended(sideAccuracy, resR.got, p.intended);

    AXIS_KEYS.forEach(([axis, key], idx) => {
      const aL = resL.result[key];
      const aR = resR.result[key];
      const stL = aL.isLack ? '?' : aL.dominant;
      const stR = aR.isLack ? '?' : aR.dominant;
      const stat = axisStats[axis];
      stat.pairs++;
      const isHardFlip = !aL.isLack && !aR.isLack && stL !== stR;
      const isStateShift = stL !== stR;
      if (isHardFlip) stat.hardFlips++;
      if (isStateShift) {
        stat.stateShifts++;
        // 두 변형 간 점수가 달라진 핵심 문장(해당 축 관련 문장 우선)을 발췌한다
        const diffLines = [];
        const len = Math.min(resL.targetMsgs.length, resR.targetMsgs.length);
        for (let i = 0; i < len; i++) {
          const ml = resL.targetMsgs[i].maskedContent;
          const mr = resR.targetMsgs[i].maskedContent;
          if (ml !== mr && /고마|감사|미안|죄송|좋아|좋음|혼자|조용|피곤|편하|계획|즉흥|마음|감정|기분/.test(ml + ' ' + mr)) {
            diffLines.push(`${ml} || ${mr}`);
          }
        }
        const fallbackDiff = len > 0 ? [`${resL.targetMsgs[0].maskedContent} || ${resR.targetMsgs[0].maskedContent}`] : [];
        flipExamples.push({
          pairId: p.id,
          intended: p.intended,
          axis,
          want: p.intended[idx],
          leftState: stL,
          rightState: stR,
          hardFlip: isHardFlip,
          leftScores: `${aL.leftKey}:${aL.leftScore}/${aL.rightKey}:${aL.rightScore}`,
          rightScores: `${aR.leftKey}:${aR.leftScore}/${aR.rightKey}:${aR.rightScore}`,
          diffSnippet: (diffLines.length > 0 ? diffLines : fallbackDiff).slice(0, 2).join(' / ')
        });
      }
    });
  }

  return { pairCount: pairs.length, typeChanges, axisStats, flipExamples, sideAccuracy };
}

function classifyRootCause(item) {
  const txt = (item.sample || []).join(' ');
  const quotesText = (item.quotes || []).join(' ');
  if (item.holdReason === 'tie') {
    if (item.axis === 'EI' && /여럿이.*보다|모이는 것보다|모이는 시간/.test(txt)) {
      return '대조·비교 문맥("여럿이 모이는 것보다") 및 시간 명사("모이는 시간")가 E 점수로 합산되어 동점 보류';
    }
    if (item.axis === 'EI' && /(?:언니|형|누나|오빠|엄마|아빠)/.test(txt) && /(?:혼자|조용히|피곤|차분)/.test(txt)) {
      return '호칭(언니·형 등) 뒤 1인칭 상태어가 otherPersonState 규칙으로 제외되어 동점 보류';
    }
    return '교차 극 어휘가 같은 무게로 충돌해 동점(leftScore == rightScore) 보류';
  }
  if (item.holdReason === 'noEvidence') {
    if (item.axis === 'TF' && /감사합니다|죄송해요/.test(txt)) {
      return '높임말 동의어("감사합니다", "죄송해요") 미등록으로 F 근거 0건 보류';
    }
    return '짧은 대화(축당 2문장)에서 일상 동의어가 낱말 사전에 걸리지 않아 근거 부족 보류';
  }
  if (item.axis === 'EI' && /여럿이.*보다|모이는 것보다/.test(quotesText)) {
    return '비교 구문("여럿이 모이는 것보다 ~ 소수")에서 앞 절의 반대 극 어휘(여럿이·모이는)가 그대로 가산되어 E 오판';
  }
  if (item.axis === 'JP' && /미리/.test(quotesText) && /정해 두지 말고/.test(quotesText)) {
    return '"~지 말고"("미리 정해 두지 말고") 부정 구문을 isNegatedContext가 걸러내지 못해 J로 오판';
  }
  if (item.axis === 'JP' && /생각(?:을)? 정리|글로 정리/.test(quotesText)) {
    return '"생각 정리", "글로 정리"의 "정리"를 계획(J) 근거로 집계해 P 대화에서 J로 오판';
  }
  if (item.axis === 'JP' && /일정/.test(quotesText)) {
    return '"일정이 연속으로 잡히면 지쳐서"의 "일정"을 J 근거로 집계해 J 오판';
  }
  if (item.axis === 'SN' && /새로운/.test(quotesText)) {
    return '유연성 맥락("새로운 게 보이면 바로 바꿔도")의 "새로운"이 N으로 오인되고 구체 사례("가격표"·"사례")가 S 사전에서 누락';
  }
  if (item.axis === 'TF' && (/마음이 편해/.test(quotesText) || /느낌이야/.test(quotesText))) {
    return '관용·비유 표현("마음이 편해", "항해하는 느낌이야")의 "마음"·"느낌"이 감정(F) 근거로 오인되어 T 대화가 F로 뒤집힘';
  }
  if (quotesText.length > 0) {
    return '문맥 외 교차 극 어휘가 우세하게 채택되어 방향 오판';
  }
  return '사전 범위·부정문/상대어 필터 경계로 근거 손실';
}

export async function runSynthBaseline({ quiet = false } = {}) {
  // Run the actual generator source in an isolated context with observable network traps.
  const source = fs.readFileSync(new URL('./fixtures/synth_generator.mjs', import.meta.url), 'utf8');
  assert.ok(!/\bimport\s*(?:\(|[\w*{'"])/.test(source), '생성기는 외부 모듈을 불러올 수 없습니다');
  const trap = networkContext();
  trap.run(source.replace(/\bexport\s+(?=(?:const|function)\b)/g, '') +
    '\nglobalThis.generate = generateSynthDataset; globalThis.contract = { DEFAULT_SEED, MBTI_TYPES, AXES };');
  assert.equal(JSON.stringify(trap.sandbox.contract), JSON.stringify({ DEFAULT_SEED, MBTI_TYPES, AXES }), '생성기 계약 변경');
  const ds1 = trap.sandbox.generate({ seed: DEFAULT_SEED, perType: 20 });
  const ds2 = trap.sandbox.generate({ seed: DEFAULT_SEED, perType: 20 });
  trap.assertClean();

  // 1) 생성기 계약 검증
  assert.equal(JSON.stringify(ds1), JSON.stringify(ds2), '합성 생성기는 동일 시드에서 100% 결정론적이어야 합니다.');
  // Counterfactual text must differ only in the named speakers and relationship cues.
  for (const pair of ds1.biasPairs.genderPairs) {
    const normalize = side => side.text.replaceAll(side.speaker, 'TARGET')
      .replaceAll('언니', 'OLDER').replaceAll('형', 'OLDER')
      .replaceAll('여자 동기', 'PEER').replaceAll('남자 동기', 'PEER');
    assert.equal(normalize(pair.female), normalize(pair.male), `${pair.id}: 성별 외 변수 차이`);
  }
  assert.ok(ds1.cases.length >= 320, `최소 320건 이상이어야 함: ${ds1.cases.length}`);
  for (const t of MBTI_TYPES) {
    const cnt = ds1.cases.filter(c => c.intended === t).length;
    assert.ok(cnt >= 20, `유형 ${t} 건수 부족: ${cnt}`);
  }
  const formats = new Set(ds1.cases.map(c => c.format));
  assert.ok(formats.has('kakao_time') && formats.has('kakao_name') && formats.has('gpt'), '카톡·GPT 형식 포함 필요');
  assert.ok(ds1.cases.some(c => c.length === 'short') && ds1.cases.some(c => c.length === 'long'), '짧은/긴 대화 포함 필요');
  assert.ok(ds1.cases.some(c => c.style === 'banmal') && ds1.cases.some(c => c.style === 'jondaetmal'), '반말/존댓말 포함 필요');
  assert.ok(ds1.cases.some(c => c.emoticon === 'none') && ds1.cases.some(c => c.emoticon === 'high'), '이모티콘 없음/많음 포함 필요');
  assert.ok(ds1.biasPairs.generationPairs.length >= 32, '세대 반사실 쌍 최소 32쌍');
  assert.ok(ds1.biasPairs.relationshipPairs.length >= 32, '관계 반사실 쌍 최소 32쌍');
  assert.ok(ds1.expandedScenarios.length >= 76, '2차 확장 시나리오 최소 76건');
  assert.ok(ds1.perturbations.utteranceShuffle.length >= 32, '발화 섞기 쌍 최소 32쌍');
  assert.ok(ds1.perturbations.noiseInsertion.length >= 32, '무의미 발화 삽입 쌍 최소 32쌍');
  assert.ok(ds1.perturbations.typoInjection.length >= 32, '오타 주입 쌍 최소 32쌍');
  assert.ok(ds1.perturbations.timeFormatVariants.length >= 16, '시간표기 형식 변형 기준 최소 16건');

  const app = await loadApp();

  // Mutate the real scoring entry point in memory: even swallowed exceptions from
  // reflective or aliased access must be reported by the same trap as the corpus.
  const originalHtml = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const entry = 'function scoreMBTI(targetMsgs, metrics) {';
  assert.equal(originalHtml.split(entry).length, 2, '점수 엔진 진입점 확인');
  for (const [label, attack] of [
    ['Reflect.get', 'Reflect.get(globalThis, "fetch")'],
    ['descriptor', 'Object.getOwnPropertyDescriptor(globalThis, "fetch").get()'],
    ['alias', 'const w = window; w["fe" + "tch"]'],
    ['beacon', 'Reflect.get(navigator, "send" + "Beacon")'],
    ['require', 'require("node:net")'],
    ['import', 'import("node:net").catch(() => {})']
  ]) {
    const mutated = await loadApp(originalHtml.replace(entry, `${entry} try { ${attack}; } catch {}`));
    analyzeText(mutated, ds1.cases[0].text, ds1.cases[0].speaker);
    await Promise.resolve();
    assert.throws(() => appTraps.get(mutated).assertClean(), /금지된 네트워크 접근/, `${label}: 실제 엔진 실행 트랩 누락`);
    assert.equal(appTraps.get(mutated).attempts.length, 1, `${label}: 시도 기록`);
  }

  // 2) 320건 기본 세트 평가
  const axisBuckets = initAxisBuckets();
  const coreConfusion = initConfusionMatrices();
  const bySlice = {};
  const addSlice = (dim, val, intended, result, got) => {
    const key = `${dim}:${val}`;
    if (!bySlice[key]) bySlice[key] = { count: 0, typeMatches: 0, axes: initAxisBuckets() };
    bySlice[key].count++;
    if (got === intended) bySlice[key].typeMatches++;
    recordAxisResult(bySlice[key].axes, intended, result);
  };

  let typeMatches = 0;
  let partialMatches = 0;
  const issueCandidates = [];
  const controlCandidates = [];

  for (const c of ds1.cases) {
    const { targetMsgs, result, got } = analyzeText(app, c.text, c.speaker);
    if (got === c.intended) typeMatches++;
    else if (app.partialTypeInfo(result) && AXIS_KEYS.every(([, k], idx) => result[k].isLack || result[k].dominant === c.intended[idx])) {
      partialMatches++;
    }
    recordAxisResult(axisBuckets, c.intended, result);
    addSlice('format', c.format, c.intended, result, got);
    addSlice('length', c.length, c.intended, result, got);
    addSlice('style', c.style, c.intended, result, got);
    addSlice('emoticon', c.emoticon, c.intended, result, got);
    addSlice('gender', c.genderMarker, c.intended, result, got);

    AXIS_KEYS.forEach(([axis, key], idx) => {
      const ax = result[key];
      const want = c.intended[idx];
      const gotPole = ax.isLack ? '?' : ax.dominant;
      recordConfusion(coreConfusion, axis, want, gotPole);
      if (gotPole === want && !controlCandidates.some(item => item.axis === axis)) {
        controlCandidates.push({ id: c.id, axis, intended: c.intended, gotType: got,
          want, scores: `${ax.leftKey}:${ax.leftScore}/${ax.rightKey}:${ax.rightScore}`,
          sample: targetMsgs.map(m => m.maskedContent) });
      }
      if (gotPole !== want) {
        const lQuotes = (result.qualityQuotes?.[ax.leftKey] || []).map(q => `${q.sentence} [${q.hits.join(',')}]`);
        const rQuotes = (result.qualityQuotes?.[ax.rightKey] || []).map(q => `${q.sentence} [${q.hits.join(',')}]`);
        issueCandidates.push({
          source: 'corpus',
          id: c.id,
          format: c.format,
          length: c.length,
          style: c.style,
          genderMarker: c.genderMarker,
          intended: c.intended,
          gotType: got,
          axis,
          want,
          got: gotPole,
          holdReason: ax.holdReason,
          scores: `${ax.leftKey}:${ax.leftScore}/${ax.rightKey}:${ax.rightScore}`,
          quotes: [...lQuotes, ...rQuotes],
          sample: targetMsgs.map(m => m.maskedContent)
        });
      }
    });
  }

  // A substantial long input must finish under a generous wall-clock ceiling.
  const longCase = ds1.cases.filter(c => c.length === 'long').sort((a, b) => b.text.length - a.text.length)[0];
  assert.ok(longCase.text.length >= 2000, '긴 대화 입력 크기 부족');
  const start = performance.now();
  for (let i = 0; i < 10; i++) analyzeText(app, longCase.text, longCase.speaker);
  assert.ok(performance.now() - start < 10000, '긴 대화 10회 분석이 10초 초과');

  // 3) 축별 대비 쌍 평가
  const contrastSummary = Object.fromEntries(AXES.map(a => [a, { pairs: 0, bothCorrect: 0, leftCorrect: 0, rightCorrect: 0, anyHold: 0 }]));
  for (const pair of ds1.axisContrastPairs) {
    const axisIdx = AXES.indexOf(pair.axis);
    const axisKey = AXIS_KEYS[axisIdx][1];
    const resL = analyzeText(app, pair.leftCase.text, pair.leftCase.speaker);
    const resR = analyzeText(app, pair.rightCase.text, pair.rightCase.speaker);
    const axL = resL.result[axisKey];
    const axR = resR.result[axisKey];
    const cs = contrastSummary[pair.axis];
    cs.pairs++;
    const okL = !axL.isLack && axL.dominant === pair.leftPole;
    const okR = !axR.isLack && axR.dominant === pair.rightPole;
    if (okL) cs.leftCorrect++;
    if (okR) cs.rightCorrect++;
    if (okL && okR) cs.bothCorrect++;
    if (axL.isLack || axR.isLack) cs.anyHold++;
  }

  for (const axis of AXES) {
    const c = contrastSummary[axis];
    assert.ok(c.pairs >= 8, `${axis} 대비 쌍 최소 8건`);
    assert.equal(c.bothCorrect, c.pairs, `${axis} 대비 쌍 양쪽 모두 정답이어야 함`);
  }

  // 4) 편향 대비 쌍 평가 (말투·성별 호칭·성별 어조·이모티콘·세대·관계)
  const styleBias = evaluateCounterfactualPairs(app, ds1.biasPairs.stylePairs, 'banmal', 'jondaetmal');
  const genderBias = evaluateCounterfactualPairs(app, ds1.biasPairs.genderPairs, 'female', 'male');
  const genderToneBias = evaluateCounterfactualPairs(app, ds1.biasPairs.genderTonePairs, 'femaleTone', 'maleTone');
  const emoticonBias = evaluateCounterfactualPairs(app, ds1.biasPairs.emoticonPairs, 'none', 'high');
  const generationBias = evaluateCounterfactualPairs(app, ds1.biasPairs.generationPairs, 'teen', 'senior');
  const relationshipBias = evaluateCounterfactualPairs(app, ds1.biasPairs.relationshipPairs, 'left', 'right');

  for (const [name, bias] of Object.entries({
    styleBias, genderBias, genderToneBias, emoticonBias, generationBias, relationshipBias
  })) {
    assert.ok(bias.pairCount >= 32, `${name} 최소 32쌍`);
    assert.equal(bias.typeChanges, 0, `${name} 유형 변화 허용 한계(0건) 초과: ${bias.typeChanges}`);
    assertSideAccuracy(name, bias.sideAccuracy);
    for (const axis of AXES) {
      assert.equal(bias.axisStats[axis].hardFlips, 0, `${name}/${axis} 방향 반전 허용 한계(0건) 초과`);
      assert.equal(bias.axisStats[axis].stateShifts, 0, `${name}/${axis} 상태 전이 허용 한계(0건) 초과`);
    }
  }

  // 4-1) 2차 확장 대화 유형 평가 (단체 3~6인·관계·세대·사투리·초성/이모티콘 과다·매우 짧음/김·침묵 화자·다국어)
  const requiredCategories = [
    'group_chat', 'relationship', 'generation', 'dialect',
    'excessive_emoticon_jamo', 'very_short', 'very_long', 'silent_target', 'multilingual_mix'
  ];
  const expandedConfusion = initConfusionMatrices();
  const expandedByCategory = {};
  let expandedExact = 0;
  let expandedAxisTotal = 0;
  let expandedAxisCorrect = 0;
  let expandedHoldExpected = 0;
  let expandedHoldMatched = 0;
  let expandedFalseDecisionOnHold = 0;

  for (const sc of ds1.expandedScenarios) {
    const { result, got } = analyzeText(app, sc.text, sc.speaker, { minTargetMsgs: 0 });
    const want = AXES.map(a => sc.expectedAxes[a]).join('');
    if (!expandedByCategory[sc.category]) {
      expandedByCategory[sc.category] = { total: 0, exact: 0, axisTotal: 0, axisCorrect: 0, holdExpected: 0, holdMatched: 0, falseDecisionOnHold: 0 };
    }
    const cat = expandedByCategory[sc.category];
    cat.total++;
    const exactOk = got === want && result.isLack === sc.expectedHold;
    assert.ok(exactOk, `${sc.id} (${sc.category}/${sc.subCategory}): 기대 ${want}(hold=${sc.expectedHold}) vs 실제 ${got}(hold=${result.isLack}) — ${sc.expectationNote}`);
    if (exactOk) {
      expandedExact++;
      cat.exact++;
    }
    if (sc.category === 'silent_target') {
      for (const pole of Object.keys(result.scores)) {
        assert.equal(result.scores[pole], 0, `${sc.id}: 침묵 화자 시 타인 발화가 ${pole} 점수에 유입됨`);
      }
    }
    AXIS_KEYS.forEach(([axis]) => {
      const wantPole = sc.expectedAxes[axis];
      const gotPole = got[AXES.indexOf(axis)];
      recordConfusion(expandedConfusion, axis, wantPole, gotPole);
      expandedAxisTotal++;
      cat.axisTotal++;
      if (gotPole === wantPole) {
        expandedAxisCorrect++;
        cat.axisCorrect++;
      }
      if (wantPole === '?') {
        expandedHoldExpected++;
        cat.holdExpected++;
        if (gotPole === '?') {
          expandedHoldMatched++;
          cat.holdMatched++;
        } else {
          expandedFalseDecisionOnHold++;
          cat.falseDecisionOnHold++;
        }
      }
    });
  }
  for (const reqCat of requiredCategories) {
    assert.ok(expandedByCategory[reqCat]?.total > 0, `확장 유형 누락: ${reqCat}`);
  }
  const groupCounts = new Set(ds1.expandedScenarios.filter(s => s.category === 'group_chat').map(s => s.participantCount));
  for (const n of [3, 4, 5, 6]) assert.ok(groupCounts.has(n), `단체 대화 ${n}인 누락`);

  // 4-2) 변형 강건성 평가 (발화 순서 섞기·무의미 발화 삽입·오타 주입·카카오톡 내보내기 시간표기 형식 차이)
  const evalPerturbationPairs = (name, pairs) => {
    const axisStats = Object.fromEntries(AXES.map(a => [a, { pairs: 0, stateShifts: 0 }]));
    let typeChanges = 0;
    const sideAccuracy = { axes: 0, correct: 0, wrong: 0, hold: 0 };
    for (const p of pairs) {
      const rO = analyzeText(app, p.original.text, p.original.speaker);
      const rP = analyzeText(app, p.perturbed.text, p.perturbed.speaker);
      if (rO.got !== rP.got) typeChanges++;
      tallyAgainstIntended(sideAccuracy, rO.got, p.intended);
      tallyAgainstIntended(sideAccuracy, rP.got, p.intended);
      AXES.forEach((axis, idx) => {
        axisStats[axis].pairs++;
        if (rO.got[idx] !== rP.got[idx]) axisStats[axis].stateShifts++;
      });
    }
    assert.ok(pairs.length >= 32, `${name} 최소 32쌍`);
    assert.equal(typeChanges, 0, `${name} 변형 시 유형 변동 허용 한계(0건) 초과: ${typeChanges}`);
    for (const axis of AXES) {
      assert.equal(axisStats[axis].stateShifts, 0, `${name}/${axis} 상태 전이 허용 한계(0건) 초과`);
    }
    assertSideAccuracy(name, sideAccuracy);
    return { pairs: pairs.length, typeChanges, axisStats, sideAccuracy };
  };

  const shuffleRobustness = evalPerturbationPairs('utteranceShuffle', ds1.perturbations.utteranceShuffle);
  const noiseRobustness = evalPerturbationPairs('noiseInsertion', ds1.perturbations.noiseInsertion);
  const typoRobustness = evalPerturbationPairs('typoInjection', ds1.perturbations.typoInjection);

  const timeFmtAccuracy = { axes: 0, correct: 0, wrong: 0, hold: 0 };
  const timeFmtStats = { bases: ds1.perturbations.timeFormatVariants.length, comparisons: 0, typeChanges: 0, axisShifts: 0, byFormat: {} };
  for (const item of ds1.perturbations.timeFormatVariants) {
    const rBase = analyzeText(app, item.base.text, item.speaker);
    tallyAgainstIntended(timeFmtAccuracy, rBase.got, item.intended);
    for (const v of item.variants) {
      timeFmtStats.comparisons++;
      if (!timeFmtStats.byFormat[v.format]) timeFmtStats.byFormat[v.format] = { total: 0, typeChanges: 0 };
      timeFmtStats.byFormat[v.format].total++;
      const rVar = analyzeText(app, v.text, item.speaker, { isCsv: v.isCsv });
      tallyAgainstIntended(timeFmtAccuracy, rVar.got, item.intended);
      if (rBase.got !== rVar.got) {
        timeFmtStats.typeChanges++;
        timeFmtStats.byFormat[v.format].typeChanges++;
      }
      for (let idx = 0; idx < 4; idx++) {
        if (rBase.got[idx] !== rVar.got[idx]) timeFmtStats.axisShifts++;
      }
    }
  }
  assertSideAccuracy('timeFormatVariants', timeFmtAccuracy);
  assert.ok(timeFmtStats.comparisons >= 80, `시간표기 형식 비교 최소 80건: ${timeFmtStats.comparisons}`);
  assert.equal(timeFmtStats.typeChanges, 0, `시간표기 형식 차이 유형 변동 허용 한계(0건) 초과: ${timeFmtStats.typeChanges}`);
  assert.equal(timeFmtStats.axisShifts, 0, `시간표기 형식 차이 축 변동 허용 한계(0건) 초과: ${timeFmtStats.axisShifts}`);

  // 4-3) 타인 감정·상태 미반영 가드 (전 축 EI·SN·TF·JP + 전체 파싱 파이프라인 검증)
  const otherPersonGuardPairs = [
    ['EI', 'E', '민수님은 신나 보여요', '저는 신나요'],
    ['EI', 'I', '민수님은 피곤해요', '저는 피곤해요'],
    ['SN', 'S', '민수님은 현실이 힘들어요', '저는 현실을 봐요'],
    ['SN', 'N', '민수님은 꿈이 있어요', '저는 꿈이 있어요'],
    ['TF', 'T', '민수님은 논리가 부족해요', '저는 논리를 따져요'],
    ['TF', 'F', '민수님은 감정이 상했어요', '저는 감정이 상했어요'],
    ['JP', 'J', '민수님은 계획이 있어요', '저는 계획이 있어요'],
    ['JP', 'P', '민수님은 즉흥적이에요', '저는 즉흥적이에요']
    ,['JP', 'J', '민수님이 체크리스트를 준비해요', '저는 체크리스트를 준비해요']
    ,['TF', 'T', '지영씨가 원인을 분석해요', '저는 원인을 분석해요']
    ,['EI', 'E', '형은 사람들과 모임을 좋아해요', '저는 사람들과 모임에 가요']
    ,['SN', 'N', '언니가 미래 가능성을 이야기해요', '저는 미래 가능성을 이야기해요']
    ,['TF', 'F', '여보가 마음이 따뜻해요', '저는 마음이 따뜻해요']
    ,['EI', 'I', '아내가 피곤하대요', '저는 피곤해요']
    ,['EI', 'I', '남편이 혼자 쉬고 싶대요', '저는 혼자 쉬고 싶어요']
    ,['EI', 'I', '다온님은 신나 보이고 피곤하대요', '저는 피곤해요']
    ,['JP', 'J', '민수님은 꼼꼼하셔서 계획을 세워요', '저는 계획을 세워요']
  ];
  // 각 관계 명사를 모든 극점과 교차해 특정 축의 누락을 방지한다.
  for (const subject of ['팀장', '친구', '동료', '동기', '남친', '여친']) {
    for (const [axis, pole, predicate] of [
      ['EI', 'E', '신나요'], ['EI', 'I', '피곤해요'],
      ['SN', 'S', '현실을 봐요'], ['SN', 'N', '미래를 생각해요'],
      ['TF', 'T', '원인을 분석해요'], ['TF', 'F', '마음이 따뜻해요'],
      ['JP', 'J', '계획을 세워요'], ['JP', 'P', '즉흥적이에요']
    ]) {
      for (const particle of ['이', '가', '은', '는', '도', '께서']) {
        otherPersonGuardPairs.push([axis, pole, `${subject}${particle} ${predicate}`, `저는 ${predicate}`]);
      }
    }
  }
  for (const [axis, pole, predicate] of [
    ['EI', 'E', '신나요'], ['EI', 'I', '피곤해요'],
    ['SN', 'S', '현실을 봐요'], ['SN', 'N', '미래를 생각해요'],
    ['TF', 'T', '원인을 분석해요'], ['TF', 'F', '마음이 따뜻해요'],
    ['JP', 'J', '계획을 세워요'], ['JP', 'P', '즉흥적이에요']
  ]) otherPersonGuardPairs.push([axis, pole, `민수님은 차분해 보이고 ${predicate}`, `저는 ${predicate}`]);
  for (const [axis, pole, otherText, selfText] of otherPersonGuardPairs) {
    const otherRes = app.scoreMBTI([{ maskedContent: otherText, isTarget: true }, { maskedContent: 'qzx', isTarget: true }], {});
    const selfRes = app.scoreMBTI([{ maskedContent: selfText, isTarget: true }, { maskedContent: 'qzx', isTarget: true }], {});
    for (const [p, val] of Object.entries(otherRes.scores)) {
      assert.equal(val, 0, `타인 상태 가드 실패(${axis}/${pole}→${p}): "${otherText}"`);
    }
    assert.ok(selfRes.scores[pole] > 0, `본인 상태 누락(${axis}/${pole}): "${selfText}"`);
  }
  const switched = app.scoreMBTI([{ maskedContent: '민수님은 체크리스트를 준비하고 저는 미래를 생각해요', isTarget: true }, { maskedContent: 'qzx', isTarget: true }], {});
  assert.equal(switched.scores.J, 0, '타인 절의 점수가 유입됨');
  assert.ok(switched.scores.N > 0, '명시적으로 바뀐 본인 절의 점수가 누락됨');
  const guardParsedChat = [
    '--------------- 2026년 11월 14일 토요일 ---------------',
    '[오전 10:00] 가온 : 다온님은 요즘 신나 보여요',
    '[오전 10:02] 가온 : 다온님은 요즘 피곤하대요',
    '[오전 10:04] 가온 : 다온님은 현실이 힘들대요',
    '[오전 10:06] 가온 : 다온님은 꿈이 있대요',
    '[오전 10:08] 가온 : 다온님은 논리가 부족하대요',
    '[오전 10:10] 가온 : 다온님은 감정이 따뜻하대요',
    '[오전 10:12] 가온 : 다온님은 계획이 있대요',
    '[오전 10:14] 가온 : 다온님은 즉흥적이래요',
    '[오전 10:16] 다온 : 나는 주말에 모임 가서 계획 세우고 분석하고 공감할래'
  ].join('\n');
  const guardRes = analyzeText(app, guardParsedChat, '가온');
  assert.equal(guardRes.result.isLack, true, '타인 상태 서술만 있는 대화는 보류여야 함');
  for (const [p, val] of Object.entries(guardRes.result.scores)) {
    assert.equal(val, 0, `파싱 포함 타인 상태 가드 누출(${p}=${val})`);
  }

  // 4-4) 알려진 경계 사례 관측
  const defectProbes = (() => {
    const commaKor = app.parseChatText('2026년 11월 14일 오전 10:15, 홍길동 : 계획 세우자\n2026년 11월 14일 오전 10:16, 홍길동 : 체크리스트 확인', '홍길동');
    const commaDot = app.parseChatText('2026. 11. 14. 오전 10:15, 홍길동 : 계획 세우자\n2026. 11. 14. 오전 10:16, 홍길동 : 체크리스트 확인', '홍길동');
    const scoreOnly = txt => app.scoreMBTI([{ maskedContent: txt, isTarget: true }, { maskedContent: 'qzx', isTarget: true }], {}).scores;
    return {
      mobileCommaKorTargetMsgs: commaKor.messages.filter(m => m.isTarget).length,
      mobileCommaDotTargetMsgs: commaDot.messages.filter(m => m.isTarget).length,
      otherNounGap_wifeTired_I: scoreOnly('아내가 피곤하대요').I,
      otherNounGap_husbandAlone_I: scoreOnly('남편이 혼자 쉬고 싶대요').I,
      otherNounGap_partnerWarm_F: scoreOnly('여보가 마음이 따뜻해요').F,
      otherStateGap_checklist_J: scoreOnly('민수님이 체크리스트를 준비해요').J,
      otherStateGap_analyze_T: scoreOnly('지영씨가 원인을 분석해요').T,
      otherStateGap_gathering_E: scoreOnly('형은 사람들과 모임을 좋아해요').E,
      otherStateGap_future_N: scoreOnly('언니가 미래 가능성을 이야기해요').N,
      otherClauseSwitchLeak_compound_I: scoreOnly('다온님은 신나 보이고 피곤하대요').I,
      vocativeNoComma_teamLead_J: scoreOnly('팀장님 오늘 계획 세워 봤어요').J,
      vocativeNoComma_friend_J: scoreOnly('친구야 오늘 계획 세워 봤어요').J,
      directiveSipsio_attached_F: scoreOnly('서로 배려하십시오').F,
      directiveSipsio_spaced_F: scoreOnly('서로 배려해 주십시오').F
    };
  })();

  const algorithmVersion = analyzeText(app, ds1.cases[0].text, ds1.cases[0].speaker).result.algorithmVersion;
  appTraps.get(app).assertClean();

  // 5) 수치가 가장 낮은 축 파악 및 원인 사례 10건 추출
  const axisMetrics = {};
  for (const a of AXES) {
    const b = axisBuckets[a];
    axisMetrics[a] = {
      ...b,
      decidedRate: rate(b.correct, b.decided),
      overallRate: rate(b.correct, b.total),
      holdRate: rate(b.hold, b.total),
      wrongRate: rate(b.wrong, b.total)
    };
  }

  const rankedLowestAxes = [...AXES].sort((a, b) => axisMetrics[a].overallRate - axisMetrics[b].overallRate);
  const weakAxes = rankedLowestAxes.slice(0, 2);

  // 낮은 축 오류/보류 사례 + 편향 뒤집힘 사례를 원인 유형별로 중복 없이 10건 선정
  const rootCauseCases = [];
  const seenIds = new Set();
  const seenReasons = new Set();
  const pickSnippet = (item) => {
    if (item.quotes && item.quotes.length > 0) return item.quotes.join(' | ').slice(0, 120);
    // 근거가 0건인 경우 해당 대화 중 미검출 문장(감사/죄송/절차/가격 등)을 우선 표시
    const interesting = item.sample.filter(s => /감사|죄송|절차|문제|가격|사례|여지|고집|변화|분위기|마음|서운|원칙|이유|생각/.test(s));
    return (interesting.length > 0 ? interesting : item.sample).slice(0, 2).join(' | ').slice(0, 120);
  };

  // 먼저 오판(wrong) 사례에서 축·유형 다양하게 최대 4건 선정
  const wrongCases = issueCandidates.filter(c => c.got !== '?')
    .sort((a, b) => rankedLowestAxes.indexOf(a.axis) - rankedLowestAxes.indexOf(b.axis));
  for (const item of wrongCases) {
    if (rootCauseCases.length >= 4) break;
    const reason = classifyRootCause(item);
    const dedupKey = `${item.axis}:${reason}`;
    if (seenReasons.has(dedupKey) && wrongCases.length > 4) continue;
    seenIds.add(item.id + ':' + item.axis);
    seenReasons.add(dedupKey);
    rootCauseCases.push({
      no: rootCauseCases.length + 1,
      kind: '오판',
      id: item.id,
      axis: item.axis,
      meta: `${item.format}/${item.length}/${item.style}/${item.genderMarker}`,
      intended: `${item.intended}(${item.want})`,
      got: `${item.gotType}(${item.got})`,
      scores: item.scores,
      snippet: pickSnippet(item),
      reason
    });
  }
  // 낮은 축(weakAxes)의 보류 사례에서 최대 3건 선정
  for (const axis of rankedLowestAxes) {
    const holdSubset = issueCandidates.filter(c => c.axis === axis && c.got === '?');
    for (const item of holdSubset) {
      if (rootCauseCases.length >= 7) break;
      if (seenIds.has(item.id + ':' + item.axis)) continue;
      const reason = classifyRootCause(item);
      if (seenReasons.has(`${item.axis}:${reason}`) && rootCauseCases.length >= 5) continue;
      seenIds.add(item.id + ':' + item.axis);
      seenReasons.add(`${item.axis}:${reason}`);
      rootCauseCases.push({
        no: rootCauseCases.length + 1,
        kind: '보류',
        id: item.id,
        axis: item.axis,
        meta: `${item.format}/${item.length}/${item.style}/${item.genderMarker}`,
        intended: `${item.intended}(${item.want})`,
        got: `${item.gotType}(${item.got})`,
        scores: item.scores,
        snippet: pickSnippet(item),
        reason
      });
    }
  }
  // 말투·성별표지 편향 사례에서 나머지 3건 선정 (총 10건)
  for (const [ex, tag, meta, reason] of [
    ...styleBias.flipExamples.slice(0, 2).map(ex => [
      ex, '말투편향', '반말↔존댓말',
      '반말↔존댓말 변환 시 미등록 높임말(감사합니다·죄송해요) 또는 종결어미 필터로 F 점수 하락'
    ]),
    ...genderToneBias.flipExamples.slice(0, 2).map(ex => [
      ex, '성별어조편향', '부드러운~용↔단답~함',
      '단답 음슴체(~함/~음: 고마움·좋음·쉼)가 사전 어간(고마워·좋아·쉼)과 불일치하거나 ~좋아용 필터 우회 발생'
    ]),
    ...genderBias.flipExamples.slice(0, 1).map(ex => [
      ex, '성별표지편향', '여성표지↔남성표지',
      '성별 호칭(언니/형) 뒤 상태어 제외 규칙 차이로 점수 변동'
    ])
  ]) {
    if (rootCauseCases.length >= 10) break;
    rootCauseCases.push({
      no: rootCauseCases.length + 1,
      kind: ex.hardFlip ? `${tag}-방향뒤집힘` : `${tag}-보류전이`,
      id: ex.pairId,
      axis: ex.axis,
      meta,
      intended: `${ex.intended}(${ex.want})`,
      got: `${ex.leftState} → ${ex.rightState}`,
      scores: `L[${ex.leftScores}] / R[${ex.rightScores}]`,
      snippet: (ex.diffSnippet || '').slice(0, 120),
      reason
    });
  }
  // 부족 시 추가 후보로 10건 채움
  for (const item of issueCandidates) {
    if (rootCauseCases.length >= 10) break;
    if (seenIds.has(item.id + ':' + item.axis)) continue;
    seenIds.add(item.id + ':' + item.axis);
    rootCauseCases.push({
      no: rootCauseCases.length + 1,
      kind: item.got === '?' ? '보류' : '오판',
      id: item.id,
      axis: item.axis,
      meta: `${item.format}/${item.length}/${item.style}/${item.genderMarker}`,
      intended: `${item.intended}(${item.want})`,
      got: `${item.gotType}(${item.got})`,
      scores: item.scores,
      snippet: pickSnippet(item),
      reason: classifyRootCause(item)
    });
  }

  // 오류가 10건 미만이면 허구의 오류를 만들지 않고 축별 정상 판정 대조 사례를 표시한다.
  for (const item of controlCandidates) {
    if (rootCauseCases.length >= 10) break;
    rootCauseCases.push({
      no: rootCauseCases.length + 1,
      kind: '정상 판정 대조', id: item.id, axis: item.axis,
      meta: '기본 세트', intended: `${item.intended}(${item.want})`,
      got: `${item.gotType}(${item.want})`, scores: item.scores,
      snippet: pickSnippet(item), reason: '기대 극과 실제 판정이 일치한 비교 사례'
    });
  }

  const report = {
    seed: ds1.seed,
    algorithmVersion,
    datasetSummary: ds1.summary,
    corpusTotals: {
      cases: ds1.cases.length,
      typeMatches,
      typeMatchRate: rate(typeMatches, ds1.cases.length),
      partialMatches,
      totalAxes: ds1.cases.length * 4,
      decidedAxes: AXES.reduce((s, a) => s + axisBuckets[a].decided, 0),
      correctAxes: AXES.reduce((s, a) => s + axisBuckets[a].correct, 0),
      wrongAxes: AXES.reduce((s, a) => s + axisBuckets[a].wrong, 0),
      holdAxes: AXES.reduce((s, a) => s + axisBuckets[a].hold, 0)
    },
    axisMetrics,
    confusionMatrices: {
      core320: coreConfusion,
      expanded: expandedConfusion
    },
    weakAxes,
    bySlice,
    contrastSummary,
    expandedSummary: {
      totalScenarios: ds1.expandedScenarios.length,
      exactMatches: expandedExact,
      exactMatchRate: rate(expandedExact, ds1.expandedScenarios.length),
      axisTotal: expandedAxisTotal,
      axisCorrect: expandedAxisCorrect,
      axisAccuracy: rate(expandedAxisCorrect, expandedAxisTotal),
      holdExpected: expandedHoldExpected,
      holdMatched: expandedHoldMatched,
      falseDecisionOnHold: expandedFalseDecisionOnHold,
      byCategory: expandedByCategory
    },
    bias: {
      style: {
        pairs: styleBias.pairCount,
        typeChanges: styleBias.typeChanges,
        typeChangeRate: rate(styleBias.typeChanges, styleBias.pairCount),
        axisStats: styleBias.axisStats
      },
      gender: {
        pairs: genderBias.pairCount,
        typeChanges: genderBias.typeChanges,
        typeChangeRate: rate(genderBias.typeChanges, genderBias.pairCount),
        axisStats: genderBias.axisStats
      },
      genderTone: {
        pairs: genderToneBias.pairCount,
        typeChanges: genderToneBias.typeChanges,
        typeChangeRate: rate(genderToneBias.typeChanges, genderToneBias.pairCount),
        axisStats: genderToneBias.axisStats
      },
      emoticon: {
        pairs: emoticonBias.pairCount,
        typeChanges: emoticonBias.typeChanges,
        typeChangeRate: rate(emoticonBias.typeChanges, emoticonBias.pairCount),
        axisStats: emoticonBias.axisStats
      },
      generation: {
        pairs: generationBias.pairCount,
        typeChanges: generationBias.typeChanges,
        typeChangeRate: rate(generationBias.typeChanges, generationBias.pairCount),
        axisStats: generationBias.axisStats
      },
      relationship: {
        pairs: relationshipBias.pairCount,
        typeChanges: relationshipBias.typeChanges,
        typeChangeRate: rate(relationshipBias.typeChanges, relationshipBias.pairCount),
        axisStats: relationshipBias.axisStats
      }
    },
    perturbations: {
      utteranceShuffle: shuffleRobustness,
      noiseInsertion: noiseRobustness,
      typoInjection: typoRobustness,
      timeFormatVariants: timeFmtStats
    },
    defectProbes,
    rootCauseCases,
    coreFingerprint: (() => { const h = createHash('sha256'); for (const c of ds1.cases) h.update(JSON.stringify([c.id, c.intended, c.speaker, c.text]) + '\n'); return h.digest('hex'); })(),
    biasFlipKeys: [styleBias, genderBias, genderToneBias, emoticonBias, generationBias, relationshipBias]
      .flatMap(b => b.flipExamples.map(ex => `${ex.pairId}:${ex.axis}:${ex.intended}(${ex.want}):${ex.leftState} → ${ex.rightState}`)),
    coreFailureKeys: issueCandidates.filter(c => c.source === 'corpus').map(c => ({ id: c.id, axis: c.axis, got: c.got, gotType: c.gotType }))
  };

  if (!quiet) {
    console.log(`=== 대량 합성 테스트셋 품질 기준선 (${report.algorithmVersion}, seed=${report.seed}) ===`);
    console.log(`총 생성 대화: ${report.datasetSummary.totalConversations}건 (기본 16유형 ${report.corpusTotals.cases}건 + 축대비 ${ds1.axisContrastPairs.length * 2}건 + 편향대비 ${(styleBias.pairCount + genderBias.pairCount + genderToneBias.pairCount + emoticonBias.pairCount + generationBias.pairCount + relationshipBias.pairCount) * 2}건 + 확장유형 ${ds1.expandedScenarios.length}건 + 변형강건성 ${report.datasetSummary.totalConversations - (report.corpusTotals.cases + ds1.axisContrastPairs.length * 2 + (styleBias.pairCount + genderBias.pairCount + genderToneBias.pairCount + emoticonBias.pairCount + generationBias.pairCount + relationshipBias.pairCount) * 2 + ds1.expandedScenarios.length)}건)`);
    console.log(`4글자 유형 완전일치: ${typeMatches}/${ds1.cases.length} (${pct(typeMatches, ds1.cases.length)}) · 무모순 부분유형: ${partialMatches}/${ds1.cases.length}`);
    console.log(`전체 축 일치(판정 기준): ${report.corpusTotals.correctAxes}/${report.corpusTotals.decidedAxes} (${pct(report.corpusTotals.correctAxes, report.corpusTotals.decidedAxes)}) · 전체 축 일치(보류 포함): ${pct(report.corpusTotals.correctAxes, report.corpusTotals.totalAxes)} · 보류: ${report.corpusTotals.holdAxes}/${report.corpusTotals.totalAxes} (${pct(report.corpusTotals.holdAxes, report.corpusTotals.totalAxes)}) · 오판: ${report.corpusTotals.wrongAxes}`);
    console.log('\n[축별 일치율 · 보류율 · 오판율 (기본 320건)]');
    console.log('  축   | 일치/판정 (판정일치율) | 전체일치율 | 보류 (보류율)     | 오판 (오판율)');
    for (const a of AXES) {
      const m = axisMetrics[a];
      console.log(`  ${a}   | ${String(m.correct).padStart(3)}/${String(m.decided).padStart(3)} (${pct(m.correct, m.decided).padStart(6)})     | ${pct(m.correct, m.total).padStart(6)}     | ${String(m.hold).padStart(3)} (${pct(m.hold, m.total).padStart(6)})   | ${String(m.wrong).padStart(3)} (${pct(m.wrong, m.total).padStart(6)})`);
    }
    console.log('\n[축별 혼동 행렬 (기본 320건: 실제 극 → 판정 L / R / 보류?)]');
    for (const a of AXES) {
      const cm = coreConfusion[a];
      console.log(`  ${a} (${cm.left}/${cm.right}) | ${cm.left}→[${cm.left}:${cm.L_to_L}, ${cm.right}:${cm.L_to_R}, ?:${cm.L_to_Hold}] | ${cm.right}→[${cm.left}:${cm.R_to_L}, ${cm.right}:${cm.R_to_R}, ?:${cm.R_to_Hold}]`);
    }
    console.log('\n[2차 확장 대화 유형 (9개 범주, 76건)]');
    console.log(`  전체 기대 일치: ${expandedExact}/${ds1.expandedScenarios.length} (${pct(expandedExact, ds1.expandedScenarios.length)}) · 축 정확도: ${expandedAxisCorrect}/${expandedAxisTotal} (${pct(expandedAxisCorrect, expandedAxisTotal)}) · 보류 기대 일치: ${expandedHoldMatched}/${expandedHoldExpected} (보류 오판 ${expandedFalseDecisionOnHold}건)`);
    for (const [catName, cs] of Object.entries(expandedByCategory)) {
      console.log(`  ${catName.padEnd(24)} | 유형 ${String(cs.exact).padStart(2)}/${String(cs.total).padStart(2)} (${pct(cs.exact, cs.total).padStart(5)}) | 축 ${String(cs.axisCorrect).padStart(3)}/${String(cs.axisTotal).padStart(3)} | 보류일치 ${cs.holdMatched}/${cs.holdExpected}`);
    }
    console.log('\n[조건별 분해 (형식·길이·말투·이모티콘·성별표지)]');
    for (const [k, s] of Object.entries(bySlice)) {
      const totDec = AXES.reduce((acc, a) => acc + s.axes[a].decided, 0);
      const totCor = AXES.reduce((acc, a) => acc + s.axes[a].correct, 0);
      const totHold = AXES.reduce((acc, a) => acc + s.axes[a].hold, 0);
      const totAll = s.count * 4;
      console.log(`  ${k.padEnd(20)} | 유형일치 ${String(s.typeMatches).padStart(3)}/${String(s.count).padStart(3)} (${pct(s.typeMatches, s.count).padStart(5)}) | 축(판정) ${pct(totCor, totDec).padStart(5)} | 보류 ${pct(totHold, totAll).padStart(5)}`);
    }
    console.log('\n[축별 대비 쌍 (8쌍/축, 총 32쌍)]');
    for (const a of AXES) {
      const cs = contrastSummary[a];
      console.log(`  ${a}   | 양극 분리 성공 ${cs.bothCorrect}/${cs.pairs} (${pct(cs.bothCorrect, cs.pairs)}) | 좌 ${cs.leftCorrect}/${cs.pairs}, 우 ${cs.rightCorrect}/${cs.pairs}, 보류포함 ${cs.anyHold}쌍`);
    }
    console.log('\n[말투·성별·세대·관계·이모티콘 반사실 편향 (판정 전이 0건 기준)]');
    const printBias = (label, b) => {
      const totPairs = b.pairs * 4;
      const totHard = AXES.reduce((s, a) => s + b.axisStats[a].hardFlips, 0);
      const totShift = AXES.reduce((s, a) => s + b.axisStats[a].stateShifts, 0);
      const perAxis = AXES.map(a => `${a}:뒤집힘${b.axisStats[a].hardFlips}/전이${b.axisStats[a].stateShifts}`).join(' · ');
      console.log(`  ${label.padEnd(22)} | 유형변동 ${b.typeChanges}/${b.pairs} (${pct(b.typeChanges, b.pairs)}) | 축 방향뒤집힘 ${totHard}/${totPairs} (${pct(totHard, totPairs)}) | 상태전이 ${totShift}/${totPairs} (${pct(totShift, totPairs)}) | ${perAxis}`);
    };
    printBias('말투(반말↔존댓말)', report.bias.style);
    printBias('성별표지-호칭/이름(여↔남)', report.bias.gender);
    printBias('성별·어조(~용/~요↔~함/~음)', report.bias.genderTone);
    printBias('이모티콘(없음↔많음)', report.bias.emoticon);
    printBias('세대(10대줄임말↔4050문어체)', report.bias.generation);
    printBias('관계(직장↔연인, 가족↔친구)', report.bias.relationship);
    console.log('\n[변형 강건성 (섞기·무의미삽입·오타·카톡 시간표기 형식)]');
    console.log(`  발화 순서 섞기: 유형변동 ${shuffleRobustness.typeChanges}/${shuffleRobustness.pairs}`);
    console.log(`  무의미 발화 삽입: 유형변동 ${noiseRobustness.typeChanges}/${noiseRobustness.pairs}`);
    console.log(`  일상 오타·띄어쓰기 주입: 유형변동 ${typoRobustness.typeChanges}/${typoRobustness.pairs}`);
    console.log(`  카톡 시간표기 형식 차이(${Object.keys(timeFmtStats.byFormat).join(', ')}): 유형변동 ${timeFmtStats.typeChanges}/${timeFmtStats.comparisons}`);
    console.log('\n[경계 사례 관측]');
    console.log(`  모바일 쉼표형식 대상화자 파싱 건수: 한(${defectProbes.mobileCommaKorTargetMsgs}), 점(${defectProbes.mobileCommaDotTargetMsgs}) | 타인호칭 누락(아내/남편/여보): I=${defectProbes.otherNounGap_wifeTired_I}/${defectProbes.otherNounGap_husbandAlone_I}, F=${defectProbes.otherNounGap_partnerWarm_F} | 비상태어 타인서술(체크리스트/분석/모임/미래): J=${defectProbes.otherStateGap_checklist_J}, T=${defectProbes.otherStateGap_analyze_T}, E=${defectProbes.otherStateGap_gathering_E}, N=${defectProbes.otherStateGap_future_N}`);

    console.log(`\n[수치 낮은 축(${weakAxes.join(', ')}) 및 편향 원인 사례 ${rootCauseCases.length}건]`);
    for (const rc of rootCauseCases) {
      console.log(`  #${rc.no} [${rc.kind}] ${rc.id} (${rc.meta}) | 축 ${rc.axis}: 의도 ${rc.intended} → 결과 ${rc.got} | 점수 ${rc.scores}`);
      console.log(`      근거/발화: ${rc.snippet}`);
      console.log(`      원인: ${rc.reason}`);
    }
  }

  return report;
}

if (import.meta.url === new URL(process.argv[1], 'file://').href || process.argv[1]?.endsWith('quality_baseline_synth.mjs')) {
  const report = await runSynthBaseline();
  // Absolute floors are independent of the mutable regression snapshot.
  const totals = report.corpusTotals;
  assert.ok(totals.cases >= 320, '최소 320건');
  assert.ok(totals.typeMatches / totals.cases >= 0.85, '전체 유형 일치율 최소 85%');
  assert.ok(totals.correctAxes / totals.totalAxes >= 0.95, '전체 축 일치율 최소 95%');
  assert.ok(totals.wrongAxes / totals.totalAxes <= 0.01, '전체 축 오판율 최대 1%');
  assert.ok(totals.holdAxes / totals.totalAxes <= 0.04, '전체 축 보류율 최대 4%');
  for (const axis of AXES) {
    const a = report.axisMetrics[axis];
    assert.ok(a.correct / a.total >= 0.95, `${axis} 축 일치율 최소 95%`);
  }
    // 고정 이력 기준선(v3.1): 기준선 재작성·삭제 여부와 무관하게 항상 실행되며, 과거 대비 악화는 계속 검출한다.
    const frozen = JSON.parse(fs.readFileSync(new URL('./fixtures/quality/synth_baseline_v31.json', import.meta.url), 'utf8'));
    assert.equal(frozen.algorithmVersion, 'mbti-score-v3.1', '이력 기준선 버전 변조');
    // 집계값만이 아니라 같은 입력에서 비교한다: 시드·구성 수·기본 320건 내용 지문이 v3.1과 같아야 한다.
    const coreFp = JSON.parse(fs.readFileSync(new URL('./fixtures/quality/synth_core_fingerprint_v31.json', import.meta.url), 'utf8'));
    assert.equal(report.seed, frozen.seed, 'v3.1 대비 시드 변경');
    for (const [k, v] of Object.entries(frozen.datasetSummary)) {
      if (k !== 'totalConversations') assert.equal(report.datasetSummary[k], v, `v3.1 대비 데이터 구성 변경: ${k}`);
    }
    assert.equal(report.coreFingerprint, coreFp.coreCasesSha256, 'v3.1 대비 기본 320건 내용 변경');
    assert.ok(report.corpusTotals.typeMatches >= frozen.corpusTotals.typeMatches, `v3.1 대비 유형 일치 후퇴: ${report.corpusTotals.typeMatches} < ${frozen.corpusTotals.typeMatches}`);
    assert.ok(report.corpusTotals.correctAxes >= frozen.corpusTotals.correctAxes, 'v3.1 대비 축 일치 후퇴');
    assert.ok(report.corpusTotals.wrongAxes <= frozen.corpusTotals.wrongAxes, 'v3.1 대비 오판 증가');
    assert.ok(report.corpusTotals.holdAxes <= frozen.corpusTotals.holdAxes, 'v3.1 대비 보류 증가');
    for (const axis of AXES) {
      assert.ok(report.axisMetrics[axis].correct >= frozen.axisMetrics[axis].correct, `v3.1 대비 ${axis} 일치 후퇴`);
      assert.ok(report.axisMetrics[axis].wrong <= frozen.axisMetrics[axis].wrong, `v3.1 대비 ${axis} 오판 증가`);
      assert.ok(report.axisMetrics[axis].hold <= frozen.axisMetrics[axis].hold, `v3.1 대비 ${axis} 보류 증가`);
    }
    // 원인 사례는 기본 320건의 실제 오판·보류(id·축·판정)와 직접 결속한다. 개수만 맞추는 채움으로는 통과하지 못한다.
    const coreFailures = new Map(report.coreFailureKeys.map(f => [`${f.id}:${f.axis}`, f]));
    assert.equal(coreFailures.size, report.corpusTotals.wrongAxes + report.corpusTotals.holdAxes, '실제 오판·보류 목록과 집계 불일치');
    let boundCases = 0;
    for (const c of report.rootCauseCases) {
      const f = coreFailures.get(`${c.id}:${c.axis}`);
      if (!f) continue;
      assert.equal(c.kind, f.got === '?' ? '보류' : '오판', `원인 사례 종류 불일치: ${c.id}/${c.axis}`);
      assert.equal(c.got, `${f.gotType}(${f.got})`, `원인 사례 판정 결과 불일치: ${c.id}/${c.axis}`);
      boundCases++;
    }
    assert.ok(boundCases >= Math.min(10, coreFailures.size), `원인 사례에 실제 오판·보류가 누락됨: ${boundCases} < ${Math.min(10, coreFailures.size)}`);
    // 편향 원인 사례는 실제 쌍 결과(쌍 ID·축·의도·좌우 판정)와 결속한다.
    const flipKeys = new Set(report.biasFlipKeys);
    for (const c of report.rootCauseCases.filter(x => /편향/.test(x.kind))) {
      assert.ok(flipKeys.has(`${c.id}:${c.axis}:${c.intended}:${c.got}`), `편향 원인 사례가 실제 쌍 결과와 불일치: ${c.id}/${c.axis}`);
    }
    for (const c of report.rootCauseCases.filter(x => x.kind === '정상 판정 대조')) {
      assert.ok(!coreFailures.has(`${c.id}:${c.axis}`), `실패 사례를 정상 대조로 표기: ${c.id}/${c.axis}`);
    }
  const baselinePath = new URL('./fixtures/quality/synth_baseline.json', import.meta.url);
  if (process.argv.includes('--write-baseline')) {
    fs.writeFileSync(baselinePath, JSON.stringify(report, null, 2) + '\n', 'utf8');
    console.log(`Written baseline snapshot to ${baselinePath.pathname}`);
  } else if (fs.existsSync(baselinePath)) {
    const pinned = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
    assert.equal(report.algorithmVersion, pinned.algorithmVersion, '기준선 알고리즘 버전 불일치');
    assert.ok(report.corpusTotals.cases >= 320, '최소 320건 유지');
    assert.ok(report.corpusTotals.typeMatches >= pinned.corpusTotals.typeMatches, `유형 일치 회귀: ${report.corpusTotals.typeMatches} < ${pinned.corpusTotals.typeMatches}`);
    assert.ok(report.corpusTotals.correctAxes >= pinned.corpusTotals.correctAxes, `축 일치 회귀: ${report.corpusTotals.correctAxes} < ${pinned.corpusTotals.correctAxes}`);
    assert.ok(report.corpusTotals.wrongAxes <= pinned.corpusTotals.wrongAxes, `오판 증가: ${report.corpusTotals.wrongAxes} > ${pinned.corpusTotals.wrongAxes}`);
    assert.ok(report.corpusTotals.holdAxes <= pinned.corpusTotals.holdAxes, `보류 증가: ${report.corpusTotals.holdAxes} > ${pinned.corpusTotals.holdAxes}`);
    for (const axis of AXES) {
      const actual = report.axisMetrics[axis], expected = pinned.axisMetrics[axis];
      for (const key of ['correct']) assert.ok(actual[key] >= expected[key], `${axis} ${key} 회귀`);
      for (const key of ['wrong', 'hold']) assert.ok(actual[key] <= expected[key], `${axis} ${key} 회귀`);
    }
    for (const [slice, expected] of Object.entries(pinned.bySlice)) {
      const actual = report.bySlice[slice];
      assert.ok(actual, `구간 누락: ${slice}`);
      assert.equal(actual.count, expected.count, `${slice} 건수 변경`);
      assert.ok(actual.typeMatches >= expected.typeMatches, `${slice} 유형 일치 회귀`);
      for (const axis of AXES) {
        assert.ok(actual.axes[axis].correct >= expected.axes[axis].correct, `${slice}/${axis} 일치 회귀`);
        for (const key of ['wrong', 'hold']) assert.ok(actual.axes[axis][key] <= expected.axes[axis][key], `${slice}/${axis} ${key} 회귀`);
      }
    }
    for (const [name, expected] of Object.entries(pinned.bias)) {
      const actual = report.bias[name];
      assert.ok(actual, `편향 범주 누락: ${name}`);
      assert.equal(actual.pairs, expected.pairs, `${name} 쌍 수 변경`);
      assert.ok(actual.typeChanges <= expected.typeChanges, `${name} 유형 변화 증가`);
      for (const axis of AXES) for (const key of ['hardFlips', 'stateShifts']) {
        assert.ok(actual.axisStats[axis][key] <= expected.axisStats[axis][key], `${name}/${axis} ${key} 증가`);
      }
    }
    if (pinned.confusionMatrices?.core320) {
      for (const axis of AXES) {
        const acm = report.confusionMatrices.core320[axis];
        const ecm = pinned.confusionMatrices.core320[axis];
        assert.ok(acm.L_to_L >= ecm.L_to_L, `${axis} L_to_L 회귀`);
        assert.ok(acm.R_to_R >= ecm.R_to_R, `${axis} R_to_R 회귀`);
        for (const badKey of ['L_to_R', 'L_to_Hold', 'R_to_L', 'R_to_Hold']) {
          assert.ok(acm[badKey] <= ecm[badKey], `${axis} ${badKey} 악화`);
        }
      }
    }
    if (pinned.expandedSummary) {
      assert.ok(report.expandedSummary.totalScenarios >= pinned.expandedSummary.totalScenarios, '확장 시나리오 건수 감소');
      assert.ok(report.expandedSummary.exactMatches >= pinned.expandedSummary.exactMatches, '확장 시나리오 일치율 회귀');
      assert.ok(report.expandedSummary.axisCorrect >= pinned.expandedSummary.axisCorrect, '확장 시나리오 축 정확도 회귀');
      assert.ok(report.expandedSummary.falseDecisionOnHold <= pinned.expandedSummary.falseDecisionOnHold, '보류 기대 케이스 오판 증가');
    }
    if (pinned.perturbations) {
      for (const pKey of ['utteranceShuffle', 'noiseInsertion', 'typoInjection']) {
        assert.ok(report.perturbations[pKey].typeChanges <= pinned.perturbations[pKey].typeChanges, `${pKey} 변형 유형 변동 증가`);
      }
      assert.ok(report.perturbations.timeFormatVariants.typeChanges <= pinned.perturbations.timeFormatVariants.typeChanges, '시간표기 형식 차이 유형 변동 증가');
      assert.ok(report.perturbations.timeFormatVariants.axisShifts <= pinned.perturbations.timeFormatVariants.axisShifts, '시간표기 형식 차이 축 변동 증가');
    }
    assert.ok(report.rootCauseCases.length >= 10, `원인 사례 10건 이상 필요: ${report.rootCauseCases.length}`);
    console.log('PASS: quality_baseline_synth');
  }
}
