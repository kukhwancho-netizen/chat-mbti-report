// tests/report_item4.mjs — 통합 분석서(24문항·동점 보류·1~6절) 계약 시험
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = fs.readFileSync('index.html', 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

const storage = new Map();
const radios = new Map();
const listeners = new Map();
const drawnTexts = [];
const domElements = new Map();

const canvasCtx = new Proxy({}, {
  get(t, k) {
    if (k === 'createLinearGradient') return () => ({ addColorStop: () => {} });
    if (k === 'fillText') return (text) => { drawnTexts.push(String(text)); };
    if (k === 'measureText') return () => ({ width: 10 });
    if (typeof t[k] !== 'undefined') return t[k];
    return () => {};
  }
});

function mkEl(id = '') {
  return {
    id,
    style: {},
    classList: { add() {}, remove() {} },
    value: '',
    textContent: '',
    innerHTML: '',
    checked: false,
    disabled: false,
    addEventListener(type, fn) { listeners.set(id + ':' + type, fn); },
    appendChild(c) { this.innerHTML += (c && c.innerHTML) || ''; },
    removeChild() {},
    insertAdjacentHTML(_pos, markup) { this.innerHTML += markup; },
    scrollIntoView() {},
    focus() {},
    getContext: () => canvasCtx
  };
}

const sandbox = {
  console,
  setTimeout: () => {},
  document: {
    getElementById: (id) => {
      const el = mkEl(id);
      if (!domElements.has(id)) domElements.set(id, el);
      return domElements.get(id);
    },
    createElement: (tag) => mkEl(tag),
    body: mkEl('body'),
    addEventListener() {},
    querySelector(sel) {
      const checkedMatch = sel.match(/^input\[name="(tciq\d+)"\]:checked$/);
      if (checkedMatch) {
        const val = radios.get(checkedMatch[1]);
        return val !== undefined ? { value: String(val), checked: true } : null;
      }
      const valMatch = sel.match(/^input\[name="(tciq\d+)"\]\[value="(\d+)"\]$/);
      if (valMatch) {
        const name = valMatch[1];
        const val = Number(valMatch[2]);
        return { set checked(v) { if (v) radios.set(name, val); } };
      }
      return null;
    }
  },
  localStorage: {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => { storage.set(String(k), String(v)); },
    removeItem: (k) => { storage.delete(String(k)); },
    clear: () => storage.clear()
  },
  alert: () => {}
};

vm.createContext(sandbox);
vm.runInContext(script, sandbox);
const call = (src) => vm.runInContext(src, sandbox);

// === 1. REPORT_COPY: 순수 JSON 블록, 말단 수와 자리표시자 일치 ===
{
  const marker = html.match(/\/\*REPORT_COPY_BEGIN\*\/([\s\S]*?)\/\*REPORT_COPY_END\*\//);
  assert.ok(marker, 'REPORT_COPY BEGIN/END 마커가 있어야 합니다.');
  const parsed = JSON.parse(marker[1]); // 후행 쉼표·주석 없는 순수 JSON이어야 한다
  assert.strictEqual(JSON.stringify(parsed), JSON.stringify(sandbox.REPORT_COPY), '마커 내 JSON과 상수가 같아야 합니다.');

  let leafCount = 0;
  const walk = (node, path) => {
    if (Array.isArray(node)) { node.forEach((v, i) => walk(v, path + '.' + i)); return; }
    if (node && typeof node === 'object') {
      for (const k of Object.keys(node)) walk(node[k], path ? path + '.' + k : k);
      return;
    }
    leafCount++;
    const s = String(node);
    if (path === 'h1.2') {
      assert.ok(s.startsWith('[[h1.2]] '), 'h1.2는 자기 경로 자리표시자로 시작해야 합니다.');
      for (const v of ['대상화자', '총메시지수', '유효인용문장수', '대화개시율', '평균응답지연', 'MBTI결과']) {
        assert.ok(s.includes('{{' + v + '}}'), `h1.2에 {{${v}}} 치환 변수가 있어야 합니다.`);
      }
    } else {
      assert.strictEqual(s, '[[' + path + ']]', `말단 ${path} 값은 자기 경로 자리표시자여야 합니다.`);
    }
  };
  walk(parsed, '');
  assert.strictEqual(leafCount, 109, `REPORT_COPY 말단 수는 109개여야 합니다(현재 ${leafCount}).`);
}

// === 2. 24문항·역채점·구간 경계(rawAvg 4.25/4.0, 3.5/3.25, 2.5/2.25, 2.0/1.75)·미응답 ===
{
  const { tciScore, TCI_QUESTIONS, LEGACY_TCI_QUESTIONS, TCI_AREA_ORDER } = sandbox;
  assert.strictEqual(TCI_QUESTIONS.length, 24, '24문항이어야 합니다.');
  assert.strictEqual(LEGACY_TCI_QUESTIONS.length, 12, '옛 12문항은 별도 보존되어야 합니다.');
  const revFlags = TCI_QUESTIONS.map(q => !!q.rev);
  assert.strictEqual(revFlags.filter(Boolean).length, 12, '역문항은 12개여야 합니다.');
  [2, 3, 6, 7, 10, 11, 14, 15, 18, 19, 22, 23].forEach(i => {
    assert.strictEqual(revFlags[i], true, `${i + 1}번은 역문항이어야 합니다.`);
  });
  assert.strictEqual(TCI_QUESTIONS[2].text, '[[items.3]]', '3번 문장은 REPORT_COPY.items를 씁니다.');
  assert.strictEqual(TCI_QUESTIONS[3].text, '[[items.4]]', '4번 문장은 REPORT_COPY.items를 씁니다.');
  assert.strictEqual(TCI_QUESTIONS[22].text, '[[items.23]]', '23번 문장은 REPORT_COPY.items를 씁니다.');

  const mk = (first4) => { const arr = Array(24).fill(3); for (let i = 0; i < 4; i++) arr[i] = first4[i]; return arr; };
  const cases = [
    { ans: [5, 2, 1, 1], rawAvg: 4.25, label: '높음', detail: '뚜렷이 높음' },
    { ans: [5, 1, 1, 1], rawAvg: 4.0, label: '높음', detail: '다소 높음' },
    { ans: [4, 2, 2, 2], rawAvg: 3.5, label: '높음', detail: '다소 높음' },
    { ans: [3, 2, 2, 2], rawAvg: 3.25, label: '보통', detail: '보통(균형)' },
    { ans: [2, 2, 3, 3], rawAvg: 2.5, label: '보통', detail: '보통(균형)' },
    { ans: [2, 1, 3, 3], rawAvg: 2.25, label: '낮음', detail: '다소 낮음' },
    { ans: [1, 1, 3, 3], rawAvg: 2.0, label: '낮음', detail: '다소 낮음' },
    { ans: [1, 1, 4, 3], rawAvg: 1.75, label: '낮음', detail: '뚜렷이 낮음' }
  ];
  for (const c of cases) {
    const out = tciScore(mk(c.ans))['새로움 추구'];
    assert.strictEqual(out.rawAvg, c.rawAvg, `rawAvg ${c.rawAvg} 경계`);
    assert.strictEqual(out.score, Math.round(c.rawAvg * 10) / 10, '표시 점수는 소수 첫째 자리 반올림');
    assert.strictEqual(out.label, c.label, `rawAvg ${c.rawAvg} label`);
    assert.strictEqual(out.detailLabel, c.detail, `rawAvg ${c.rawAvg} detailLabel`);
  }
  // 역채점 방향: 역문항 5점은 1점으로 계산된다
  assert.strictEqual(tciScore(mk([1, 1, 5, 5]))['새로움 추구'].rawAvg, 1.0);
  assert.strictEqual(tciScore(mk([5, 5, 1, 1]))['새로움 추구'].rawAvg, 5.0);
  // 미응답 형태
  for (const bad of [null, [], Array(23).fill(3), Array(24).fill(0)]) {
    const out = tciScore(bad);
    for (const k of TCI_AREA_ORDER) {
      assert.strictEqual(out[k].score, null, '미응답 score null');
      assert.strictEqual(out[k].rawAvg, null, '미응답 rawAvg null');
      assert.strictEqual(out[k].label, '미응답');
      assert.strictEqual(out[k].detailLabel, '미응답');
    }
  }
  // 옛 12문항 규칙(영역당 2문항 단순 평균, 역문항 없음) 보존
  const leg = sandbox.legacyTciScore12([5, 4, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3]);
  assert.strictEqual(leg['새로움 추구'].score, 4.5);
  assert.strictEqual(leg['새로움 추구'].label, '높음');
}

// === 3. 일관성 배지 경계(직선 20/19, 중립 18/17, 상반 2영역/1영역) ===
{
  const flags = sandbox.tciConsistencyFlags;
  const status = sandbox.tciConsistencyStatus;
  // 직선 20개(3점 20개)
  let a = Array(24).fill(3); [0, 1, 2, 3].forEach(i => { a[i] = 1; });
  assert.strictEqual(flags(a).straight, true, '같은 번호 20개는 직선 응답 주의');
  // 직선 19개
  let b = Array(24).fill(3); [0, 1, 2, 3, 4].forEach(i => { b[i] = 1; });
  assert.strictEqual(flags(b).straight, false, '같은 번호 19개는 직선 응답 주의 아님');
  // 중립 18개
  let c = Array(24).fill(4); for (let i = 0; i < 18; i++) c[i] = 3;
  assert.strictEqual(flags(c).neutral, true, '3점 18개는 중립 밀집 참고');
  assert.strictEqual(flags(c).straight, false);
  // 중립 17개
  let d = Array(24).fill(4); for (let i = 0; i < 17; i++) d[i] = 3;
  assert.strictEqual(flags(d).neutral, false, '3점 17개는 중립 밀집 참고 아님');
  // 상반 2영역(새로움·위험 모두 정·역 원점수 평균 4)
  let e = Array(24).fill(3); for (let i = 0; i < 8; i++) e[i] = 4;
  assert.strictEqual(flags(e).contradict, true, '상반 영역 2개는 상반 문항 모순 주의');
  assert.strictEqual(flags(e).contradictAreas, 2);
  // 상반 1영역
  let f = Array(24).fill(3); for (let i = 0; i < 4; i++) f[i] = 4;
  assert.strictEqual(flags(f).contradict, false, '상반 영역 1개는 주의 아님');
  // 상태 문자열
  assert.ok(status(a).includes('직선 응답 주의(앱 자체 임의 기준)'));
  assert.ok(status(e).includes('상반 문항 모순 주의(앱 자체 임의 기준)'));
  assert.ok(status(c).includes('중립 밀집 참고(앱 자체 임의 기준)'));
  const mixed = Array.from({ length: 24 }, (_, i) => (i % 5) + 1); // 같은 번호 최대 5개, 3점 5개, 상반 없음
  assert.strictEqual(status(mixed), '주의 없음');
}

// === 4. 옛 12문항 저장분 분리: 24 라디오에 채우지 않고 새 자기보고로 쓰지 않음 ===
{
  sandbox.localStorage.clear(); radios.clear();
  const payload12 = {
    schemaVersion: 1,
    engineVersion: 'v2.1-termlong',
    savedAt: '2026-11-29T00:00:00.000Z',
    consent: { save: true, birthInput: false },
    saju: null,
    tci: { answers: Array(12).fill(3), scores: { '새로움 추구': { score: 3, label: '보통' } } },
    mbti: null
  };
  sandbox.localStorage.setItem('jpjg_v1_state', JSON.stringify(payload12));
  assert.strictEqual(sandbox.jpjgRestore(), true);
  assert.strictEqual(radios.size, 0, '길이 12 저장분은 24문항 라디오에 채워지지 않아야 합니다.');
  assert.strictEqual(call('v2State.tci'), null, 'rawAvg 없는 옛 저장 객체는 새 분석의 자기보고로 쓰지 않습니다.');
  const legacy = call('jpjgLegacyTciAnswers');
  assert.ok(Array.isArray(legacy) && legacy.length === 12, '옛 12문항은 별도 경로로만 보존됩니다.');

  const payload24 = JSON.parse(JSON.stringify(payload12));
  payload24.tci = { answers: Array(24).fill(4), scores: null };
  sandbox.localStorage.setItem('jpjg_v1_state', JSON.stringify(payload24));
  assert.strictEqual(sandbox.jpjgRestore(), true);
  assert.strictEqual(radios.size, 24, '길이 24 저장분은 라디오에 복원됩니다.');
  const tci24 = call('v2State.tci');
  assert.strictEqual(tci24['새로움 추구'].rawAvg, 3, '정4·역2 조합 rawAvg 3');
  assert.strictEqual(call('jpjgLegacyTciAnswers'), null, '새 분석 제출 후 옛 12문항 표시는 대체됩니다.');
}

// === 5. T 기본점 제거와 동점→isTie 보류(4축) ===
const tieMsgs = [
  { maskedContent: '혼자 대화 사실 상상 논리 마음 계획 즉흥', isTarget: true, date: 'd', hour: 10, minute: 0 },
  { maskedContent: '대화 혼자 상상 사실 마음 논리 즉흥 계획', isTarget: true, date: 'd', hour: 10, minute: 5 }
];
const tieMbti = sandbox.scoreMBTI(tieMsgs, sandbox.calculateMetrics(tieMsgs));
{
  for (const key of ['axisEI', 'axisSN', 'axisTF', 'axisJP']) {
    const ax = tieMbti[key];
    assert.strictEqual(ax.isTie, true, `${key} 동점 축은 isTie`);
    assert.strictEqual(ax.isLack, true, `${key} 동점 축은 보류`);
    assert.strictEqual(ax.leftRatio, 50);
    assert.strictEqual(ax.rightRatio, 50);
    assert.strictEqual(ax.confidence, 25, '동점 축 확신도 25');
    assert.strictEqual(ax.bestQuote, null, '동점 축은 대표 인용 없음');
  }
  assert.strictEqual(tieMbti.scores.T, tieMbti.scores.F, 'T 기본점이 제거되어 T/F가 동점이다');
  assert.ok(tieMbti.scores.T > 0, '양쪽 모두 근거가 있음');
  assert.strictEqual(tieMbti.tieOnly, true, '동점뿐인 보류');
  assert.strictEqual(tieMbti.mbtiType, '판단 보류', '동점뿐일 때 전체 유형 표시는 판단 보류');
  assert.strictEqual(tieMbti.rawType, 'ESTJ');
}

// === 6. fusionRow: rawAvg 사용(반올림 점수와 결과가 달라지는 사례)·tie 문구 ===
{
  const tciMid = {
    인내력: { score: 3, rawAvg: 3.2, label: '보통', detailLabel: '보통(균형)' },
    자기지향: { score: 4, rawAvg: 3.7, label: '높음', detailLabel: '다소 높음' }
  };
  const rowMid = call(`fusionRow(FUSION_THEMES[0], null, ${JSON.stringify(tciMid)}, null)`);
  assert.strictEqual(rowMid.tciDir, 'mid', 'rawAvg 평균 3.45는 mid — 반올림 점수 평균(3.5)이라면 high였을 사례');
  assert.strictEqual(rowMid.agree, '대화 분석 전');

  const rowTie = call(`fusionRow(FUSION_THEMES[0], ${JSON.stringify({ axisJP: tieMbti.axisJP })}, null, null)`);
  assert.ok(rowTie.chat.includes('[[tie.sec2_line]]'), '동점 축 대화 줄은 tie 문구를 쓴다');
  assert.strictEqual(rowTie.agree, '대화 쪽 보류');
}

// === 7. selectReflectionItems: 우선순위·항상 3개·같은 입력 같은 출력 ===
{
  const sri = sandbox.selectReflectionItems;
  const r1 = sri(null, null, []);
  assert.strictEqual(r1.length, 3);
  assert.deepStrictEqual(Array.from(r1, i => i.type), ['common', 'common', 'common']);
  assert.deepStrictEqual(Array.from(r1, i => i.index), [0, 1, 2]);
  assert.strictEqual(JSON.stringify(sri(null, null, [])), JSON.stringify(r1), '같은 입력 같은 출력');

  const threeSplits = [
    { axis: 'JP', chatDir: 'high', tciDir: 'low' },
    { axis: 'SN', chatDir: 'low', tciDir: 'high' },
    { axis: 'TF', chatDir: 'high', tciDir: 'low' }
  ];
  const r2 = sri(null, null, threeSplits);
  assert.deepStrictEqual(Array.from(r2, i => [i.type, i.axis || '', i.dir || '']), [
    ['split', 'JP', 'chat_high'], ['split', 'SN', 'chat_low'], ['common', '', '']
  ], '갈림 주제 JP→SN→TF 최대 2개, TF는 세 번째라 제외');

  const extremesTci = {
    '새로움 추구': { rawAvg: 4.75 }, '위험 회피': { rawAvg: 3.0 }, '유대 민감': { rawAvg: 1.25 },
    '인내력': { rawAvg: 3.0 }, '자기지향': { rawAvg: 3.0 }, '협력성': { rawAvg: 3.0 }
  };
  const r3 = sri(null, extremesTci, []);
  assert.deepStrictEqual(Array.from(r3, i => [i.type, i.area || i.axis || '', i.band || '']), [
    ['extreme', '새로움 추구', 'high'],
    ['extreme', '유대 민감', 'low'],
    ['common', '', '']
  ], '극단 |rawAvg-3.0| 동점은 6영역 순서(새로움 → 유대)로 채움');

  // 극단 경계: rawAvg 4.2는 포함, 2.0은 제외
  const boundsTci = {
    '새로움 추구': { rawAvg: 4.2 }, '위험 회피': { rawAvg: 3.0 }, '유대 민감': { rawAvg: 3.0 },
    '인내력': { rawAvg: 3.0 }, '자기지향': { rawAvg: 3.0 }, '협력성': { rawAvg: 2.0 }
  };
  const r4 = sri(null, boundsTci, []);
  assert.strictEqual(r4[0].type, 'extreme');
  assert.strictEqual(r4[0].area, '새로움 추구');
  assert.strictEqual(r4[0].band, 'high', 'rawAvg 4.2는 극단 high');
  assert.strictEqual(r4.filter(i => i.type === 'extreme').length, 1, 'rawAvg 2.0은 극단 아님');

  // 1개 갈림 + 극단 2개
  const r5 = sri(null, extremesTci, [threeSplits[0]]);
  assert.strictEqual(r5[0].type, 'split');
  assert.strictEqual(r5[1].type, 'extreme');
  assert.strictEqual(r5[2].type, 'extreme');

  // 갈림 3개 + 극단이 있어도 갈림은 2개까지만
  const r6 = sri(null, extremesTci, threeSplits);
  assert.strictEqual(r6.filter(i => i.type === 'split').length, 2);
  assert.strictEqual(r6[2].type, 'extreme');
}

// === 8. 동점뿐일 때 화면·공유 카드 문구에 「근거 부족」이 없음 (runAnalysis 체인) ===
{
  storage.clear(); radios.clear();
  const tieChat = [
    '--------------- 2026년 11월 30일 일요일 ---------------',
    '[오전 10:00] 친구 : 안녕 오늘 일정 어떻게 돼?',
    '[오전 10:05] 나 : 혼자 대화 사실 상상 논리 마음 계획 즉흥',
    '[오전 10:10] 친구 : 좋아 확인했어',
    '[오전 10:15] 나 : 대화 혼자 상상 사실 마음 논리 즉흥 계획'
  ].join('\n');
  domElements.get('rawChatInput').value = tieChat;
  listeners.get('speakerSelect:change')({ target: { value: '나' } });
  listeners.get('btnAnalyze:click')();

  assert.strictEqual(domElements.get('mbtiTypeDisplay').textContent, '판단 보류', '전체 유형 표시');
  assert.strictEqual(domElements.get('mbtiPersonaDisplay').textContent, '[[tie.result_persona]]', '결과 상단 설명');
  assert.strictEqual(domElements.get('overallConfidenceBadge').textContent, '[[tie.short_tag]]', '전체 배지');
  assert.ok(domElements.get('evidenceT').textContent.includes('[[tie.short_tag]]'), '인라인 판단 보류 꼬리표');
  assert.ok(!domElements.get('evidenceT').textContent.includes('근거 부족'));

  const quoteHtml = domElements.get('quoteCardsGrid').innerHTML;
  assert.ok(quoteHtml.includes('[[tie.short_tag]]'), '근거 카드 꼬리표');
  assert.ok(quoteHtml.includes('[[tie.sec2_line]]'), '대표 인용 자리');
  assert.ok(!quoteHtml.includes('근거 부족'), '동점뿐이면 근거 부족 문구 없음');
  assert.ok(!quoteHtml.includes('표본 부족'));

  const reportHtml = domElements.get('deepAnalysisFreeBox').innerHTML;
  assert.ok(reportHtml.includes('제1절. 통합 요약: 대화 관찰 × 자기보고'));
  assert.ok(reportHtml.includes('제2절. 대화 기반 MBTI 4축 심층 해석'));
  assert.ok(reportHtml.includes('제3절. 자기보고 6영역 프로파일'));
  assert.ok(reportHtml.includes('제4절. 관점 교차 분석: 대화 관찰 vs 자기보고'));
  assert.ok(reportHtml.includes('제5절. 맞춤 성찰 질문 & 소통 팁'));
  assert.ok(reportHtml.includes('제6절. 분석 방법·학문적 배경 및 한계 안내'));
  assert.ok(reportHtml.includes('[[sec1_mbti.EI.hold]]'), '1절 동점 축은 hold 문장');
  assert.ok(reportHtml.includes('[[sec4_state.chat_hold]]'), '4절 대화 쪽 보류 문장');
  assert.ok(reportHtml.includes('[[sec4_state.self_waiting]]'), '4절 자기보고 대기 문장');
  assert.ok(reportHtml.includes('[[tie.sec2_line]]'));
  assert.ok(reportHtml.includes('[[h1.2]]'), 'H-1 2번은 REPORT_COPY 값');
  assert.ok(reportHtml.includes('[[h1.5]]'));
  assert.ok(reportHtml.includes('[[h2.2]]'));
  assert.ok(reportHtml.includes('[이 결과가 어떻게 나왔는지]'));
  assert.ok(reportHtml.includes('[학문적 배경과 한계]'));
  assert.ok(reportHtml.includes('[전통 명리(사주)와의 구분 안내]'));
  assert.ok(reportHtml.includes('R12 | Park, Gregory'), '참고문헌 F-2 포함');
  assert.ok(!reportHtml.includes('자기보고(6영역 점수)'), '자기보고가 없으면 H-1 6·7·8번은 숨김');
  assert.ok(!reportHtml.includes('관점 교차(3대 생활 주제)'));
  assert.ok(!reportHtml.includes('근거 부족'), '분석서 전체에 근거 부족 문구 없음(동점뿐)');
  assert.ok(!reportHtml.includes('표본 부족'), '분석서 전체에 표본 부족 문구 없음(동점뿐)');

  // 공유 카드(canvas로 그려진 문자열)
  assert.ok(drawnTexts.some(t => t === '판단 보류'), '카드 중앙 유형 표시');
  assert.ok(drawnTexts.some(t => t.includes('[[tie.card_persona]]')), '카드 페르소나');
  assert.ok(!drawnTexts.some(t => t.includes('근거 부족') || t.includes('표본 부족')), '카드에 근거 부족·표본 부족 없음');
}

// === 9. 화자 발화에 HTML이 들어가도 새 분석서에서 이스케이프 ===
{
  drawnTexts.length = 0;
  const xssChat = [
    '[오전 10:00] 친구 : 시작할게',
    '[오전 10:05] 나 : 논리로 따지면 되는데 <img src=x onerror=alert(1)> 마음이 좋아',
    '[오전 10:10] 친구 : 봤어',
    '[오전 10:15] 나 : 마음 기록 남겨'
  ].join('\n');
  domElements.get('rawChatInput').value = xssChat;
  listeners.get('speakerSelect:change')({ target: { value: '나' } });
  listeners.get('btnAnalyze:click')();

  const quoteHtml = domElements.get('quoteCardsGrid').innerHTML;
  assert.ok(quoteHtml.includes('&lt;img'), '근거 카드에서 이스케이프됨');
  assert.ok(!quoteHtml.includes('<img'), '근거 카드에 원시 HTML 없음');
  const reportHtml = domElements.get('deepAnalysisFreeBox').innerHTML;
  assert.ok(reportHtml.includes('&lt;img'), '통합 분석서 대표 인용에서 이스케이프됨');
  assert.ok(!reportHtml.includes('<img'), '통합 분석서에 원시 HTML 없음');
}

console.log('PASS: report_item4 — REPORT_COPY 계약, 24문항 채점·경계·일관성, 옛 12문항 분리, 동점 보류(4축·화면·카드), selectReflectionItems, fusionRow rawAvg, HTML 이스케이프');
