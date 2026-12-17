// tests/report_item4.mjs — 통합 분석서(24문항·동점 보류·1~6절) 계약 시험
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = fs.readFileSync(process.env.REPORT_INDEX || 'index.html', 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function createHarness() {
  const storage = new Map();
  const radios = new Map();
  const listeners = new Map();
  const drawnTexts = [];
  const drawnRects = [];
  const downloads = [];
  const clearedRects = [];
  const domElements = new Map();

  const canvasCtx = new Proxy({}, {
    get(t, k) {
      if (k === 'createLinearGradient') return () => ({ addColorStop: () => {} });
      if (k === 'fillText') return (text) => { drawnTexts.push(String(text)); };
      if (k === 'clearRect') return (...args) => { clearedRects.push(args); };
      if (k === 'roundRect') return (...args) => { drawnRects.push(args); };
      if (k === 'measureText') return () => ({ width: 10 });
      if (typeof t[k] !== 'undefined') return t[k];
      return () => {};
    }
  });

  function mkEl(id = '') {
    return {
      id,
      style: {},
      parentElement: { style: {} },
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
      click() { if (id === "a") downloads.push({ name: this.download, href: this.href }); },
      toDataURL: () => "data:image/png;base64,cG5n",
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
  return { storage, radios, listeners, drawnTexts, drawnRects, downloads, clearedRects, domElements, sandbox, call };
}

const { storage, radios, listeners, drawnTexts, domElements, sandbox, call } = createHarness();
const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// 마지막 오행의 발음에 따른 조사와 단독·복수 표현을 문장 전체로 확인한다.
{
  const cases = [
    [{ 木: 3, 火: 0, 土: 0, 金: 0, 水: 0 }, '木이 3개로 최다', '火·土·金·水는'],
    [{ 木: 0, 火: 3, 土: 0, 金: 0, 水: 0 }, '火가 3개로 최다', '木·土·金·水는'],
    [{ 木: 0, 火: 0, 土: 3, 金: 0, 水: 0 }, '土가 3개로 최다', '木·火·金·水는'],
    [{ 木: 0, 火: 0, 土: 0, 金: 3, 水: 0 }, '金이 3개로 최다', '木·火·土·水는'],
    [{ 木: 0, 火: 0, 土: 0, 金: 0, 水: 3 }, '水가 3개로 최다', '木·火·土·金은'],
    [{ 木: 3, 火: 3, 土: 1, 金: 1, 水: 1 }, '木·火가 각각 3개로 공동 최다', null],
    [{ 木: 3, 火: 1, 土: 3, 金: 1, 水: 1 }, '木·土가 각각 3개로 공동 최다', null],
    [{ 木: 3, 火: 1, 土: 1, 金: 3, 水: 1 }, '木·金이 각각 3개로 공동 최다', null],
    [{ 木: 3, 火: 1, 土: 1, 金: 1, 水: 3 }, '木·水가 각각 3개로 공동 최다', null],
    [{ 木: 0, 火: 1, 土: 1, 金: 1, 水: 3 }, '水가 3개로 최다', '木은'],
    [{ 木: 1, 火: 0, 土: 1, 金: 1, 水: 3 }, '水가 3개로 최다', '火는'],
    [{ 木: 1, 火: 1, 土: 0, 金: 1, 水: 3 }, '水가 3개로 최다', '土는'],
    [{ 木: 1, 火: 1, 土: 1, 金: 0, 水: 3 }, '水가 3개로 최다', '金은'],
    [{ 木: 1, 火: 1, 土: 1, 金: 1, 水: 0 }, '木·火·土·金이 각각 1개로 공동 최다', '水는']
  ];
  for (const [elCount, leader, absent] of cases) {
    const absence = absent
      ? `${absent} 표면 글자에서 0개입니다. 지장간까지 없다는 뜻은 아닙니다. 해당 능력의 부재를 뜻하지도 않습니다.`
      : '다섯 오행이 표면 글자에 모두 있습니다.';
    assert.strictEqual(sandbox.elementCountReading({ elCount }),
      `표면 글자에서는 ${leader}입니다. ${absence} 계절·뿌리·합충을 평가하지 않은 단순 개수이므로 신강·신약이나 용신을 판정하지 않습니다.`,
      JSON.stringify(elCount));
  }
}

// === 1. REPORT_COPY: 순수 JSON, 키 구조·말단 수·일관된 문구 상태 ===
{
  const marker = html.match(/\/\*REPORT_COPY_BEGIN\*\/([\s\S]*?)\/\*REPORT_COPY_END\*\//);
  assert.ok(marker, 'REPORT_COPY BEGIN/END 마커가 있어야 합니다.');
  const parsed = JSON.parse(marker[1]); // 후행 쉼표·주석 없는 순수 JSON이어야 한다
  assert.strictEqual(JSON.stringify(parsed), JSON.stringify(sandbox.REPORT_COPY), '마커 내 JSON과 상수가 같아야 합니다.');

  const axes = { EI: ['E', 'I', 'hold'], SN: ['S', 'N', 'hold'], TF: ['T', 'F', 'hold'], JP: ['J', 'P', 'hold'] };
  const areas = ['새로움 추구', '위험 회피', '유대 민감', '인내력', '자기지향', '협력성'];
  const obj = (keys, value = () => null) => Object.fromEntries(keys.map(k => [k, value(k)]));
  const qTip = () => obj(['q', 'tip']);
  const schema = {
    items: obj(['3', '4', '23']),
    sec1_mbti: obj(Object.keys(axes), k => obj(axes[k])),
    sec1_area: obj(areas, () => obj(['높음', '보통', '낮음'])),
    sec3_area: obj(areas, () => obj(['높음', '보통', '낮음'])),
    sec4_state: obj(['same', 'split_chat_high', 'split_chat_low', 'mid', 'chat_hold', 'self_waiting']),
    sec5_split: obj(['JP', 'SN', 'TF'], () => obj(['chat_high', 'chat_low'], qTip)),
    sec5_extreme: obj(areas, () => obj(['high', 'low'], qTip)),
    sec5_common: [qTip(), qTip(), qTip()],
    tie: obj(['sec2_line', 'short_tag', 'axis_label', 'result_persona', 'card_persona']),
    h1: obj(['2', '3', '4', '5']),
    h2: obj(['2', '7'])
  };
  let leafCount = 0;
  const walk = (node, expected, path) => {
    if (expected !== null) {
      assert.ok(node && typeof node === 'object', `${path || 'REPORT_COPY'}는 구조를 유지해야 합니다.`);
      assert.strictEqual(Array.isArray(node), Array.isArray(expected), `${path}의 배열/객체 형식`);
      assert.deepStrictEqual(Object.keys(node).sort(), Object.keys(expected).sort(), `${path || 'REPORT_COPY'}의 키 구조`);
      for (const k of Object.keys(expected)) walk(node[k], expected[k], path ? `${path}.${k}` : k);
      return;
    }
    leafCount++;
    assert.strictEqual(typeof node, 'string', `${path}는 문자열이어야 합니다.`);
    assert.ok(node.trim(), `${path}는 비어 있으면 안 됩니다.`);
    assert.ok(!node.startsWith('[['), `${path}는 자리표시자가 아니라 실제 문장이어야 합니다.`);
    if (path === 'h1.2') {
      for (const v of ['대상화자', '총메시지수', '유효인용문장수', '대화개시율', '평균응답지연', 'MBTI결과']) {
        assert.ok(node.includes('{{' + v + '}}'), `h1.2에 {{${v}}} 치환 변수가 있어야 합니다.`);
      }
    }
  };
  walk(parsed, schema, '');
  assert.strictEqual(leafCount, 110, `REPORT_COPY 말단 수는 110개여야 합니다(현재 ${leafCount}).`);
}

// === 2. 24문항·역채점·구간 경계(rawAvg 4.25/4.0, 3.5/3.25, 2.5/2.25, 2.0/1.75)·미응답 ===
{
  const { tciScore, TCI_QUESTIONS, LEGACY_TCI_QUESTIONS, TCI_AREA_ORDER } = sandbox;
  assert.strictEqual(TCI_QUESTIONS.length, 24, '24문항이어야 합니다.');
  const correctedItems = {
    "1": "처음 접하는 활동이 눈에 띄면 직접 해 보려 하는 편이다.",
    "3": "평소와 다른 방식으로 해 볼 때는 의욕이 떨어지는 편이다.",
    "4": "주변에 새로운 변화가 생겨도 그다지 관심이 가지 않는 편이다.",
    "5": "일을 시작하기 전에 잘못될까 봐 미리 긴장하는 편이다.",
    "7": "결과가 불확실한 상황에서도 대체로 마음이 평온한 편이다.",
    "9": "대화하다가 상대와 마음이 통하면 금방 정이 드는 편이다.",
    "12": "상대가 내 말에 다정하게 공감해 주어도 마음이 무덤덤한 편이다.",
    "14": "시간이 오래 걸리는 과제라도 꾸준히 이어 가는 편이다.",
    "16": "반복되는 작업이 길어지면 도중에 멈추는 편이다.",
    "19": "일이 기대만큼 풀리지 않으면 내 판단보다 주변 여건 때문이라고 생각하는 편이다.",
    "20": "그날그날 흘러가는 대로 시간을 보내는 편이다.",
    "23": "여럿이 결정을 내릴 때 다른 사람의 입장에 크게 관심을 두지 않는 편이다."
  };
  for (const [number, expected] of Object.entries(correctedItems)) {
    assert.strictEqual(TCI_QUESTIONS[Number(number) - 1].text, expected, `${number}번 원문 일치`);
  }
  const expectedAreas = ["새로움 추구", "위험 회피", "유대 민감", "인내력", "자기지향", "협력성"];
  expectedAreas.forEach((area, i) => {
    const questions = Array.from(TCI_QUESTIONS.slice(i * 4, i * 4 + 4));
    assert.deepStrictEqual(questions.map(q => q.area), [area, area, area, area], `${area} 문항 배치`);
    assert.deepStrictEqual(questions.map(q => q.rev), [false, false, true, true], `${area} 정·역방향 배치`);
  });
  assert.strictEqual(LEGACY_TCI_QUESTIONS.length, 12, '옛 12문항은 별도 보존되어야 합니다.');
  const revFlags = TCI_QUESTIONS.map(q => !!q.rev);
  assert.strictEqual(revFlags.filter(Boolean).length, 12, '역문항은 12개여야 합니다.');
  [2, 3, 6, 7, 10, 11, 14, 15, 18, 19, 22, 23].forEach(i => {
    assert.strictEqual(revFlags[i], true, `${i + 1}번은 역문항이어야 합니다.`);
  });
  assert.strictEqual(TCI_QUESTIONS[2].text, sandbox.REPORT_COPY.items['3'], '3번 문장은 REPORT_COPY.items를 씁니다.');
  assert.strictEqual(TCI_QUESTIONS[3].text, sandbox.REPORT_COPY.items['4'], '4번 문장은 REPORT_COPY.items를 씁니다.');
  assert.strictEqual(TCI_QUESTIONS[22].text, sandbox.REPORT_COPY.items['23'], '23번 문장은 REPORT_COPY.items를 씁니다.');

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
  assert.strictEqual(status(mixed), '24문항 응답 방식에 특이 사항이 없습니다.');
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
  assert.ok(rowTie.chat.includes(sandbox.REPORT_COPY.tie.sec2_line), '동점 축 대화 줄은 tie 문구를 쓴다');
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
  const { listeners, drawnTexts, domElements, sandbox, call } = createHarness();
  const copy = sandbox.REPORT_COPY;
  assert.strictEqual(call('v2State.tci'), null, '새 분석은 자기보고가 없는 상태에서 시작');
  assert.strictEqual(call('v2State.tciAnswers'), null, '새 분석은 자기보고 응답이 없는 상태에서 시작');
  assert.strictEqual(call('jpjgLegacyTciAnswers'), null, '옛 자기보고도 없는 상태에서 시작');
  const tieChat = [
    '--------------- 2026년 11월 30일 일요일 ---------------',
    '[오전 10:00] 친구 : 안녕',
    '[오후 12:00] 나 : 혼자 대화 사실 상상 논리 마음 계획 즉흥',
    '[오후 12:05] 나 : 대화 혼자 상상 사실 마음 논리 즉흥 계획'
  ].join('\n');
  domElements.get('rawChatInput').value = tieChat;
  listeners.get('speakerSelect:change')({ target: { value: '나' } });
  listeners.get('btnAnalyze:click')();

  const metrics = sandbox.calculateMetrics(sandbox.parsedData.messages);
  const mbti = call('v2State.mbti');
  assert.strictEqual(metrics.hasInitiateRate, false, '대화 개시율 가중치 없음');
  assert.strictEqual(metrics.hasAvgLatency, false, '응답 지연 가중치 없음');
  assert.strictEqual(metrics.laughDensity, '0.0', '웃음 가중치 없음');
  assert.strictEqual(metrics.emojiDensity, '0.0', '이모지 가중치 없음');
  for (const axis of ['EI', 'SN', 'TF', 'JP']) {
    assert.strictEqual(mbti['axis' + axis].isTie, true, `${axis} 실제 대화 동점`);
  }

  assert.strictEqual(domElements.get('mbtiTypeDisplay').textContent, '판단 보류', '전체 유형 표시');
  assert.strictEqual(domElements.get('mbtiPersonaDisplay').textContent, copy.tie.result_persona, '결과 상단 설명');
  assert.strictEqual(domElements.get('overallConfidenceBadge').textContent, copy.tie.short_tag, '전체 배지');
  assert.ok(domElements.get('evidenceT').textContent.includes('동점 보류'), '인라인 판단 보류 꼬리표');
  assert.strictEqual(domElements.get('evidenceT').textContent, '판단 및 의사결정: 동점 보류', '인라인 동점 라벨 전체 줄');
  assert.ok(!domElements.get('evidenceT').textContent.includes('근거 부족'));

  const quoteHtml = domElements.get('quoteCardsGrid').innerHTML;
  assert.ok(quoteHtml.includes(escapeHtml('동점 보류')), '근거 카드 꼬리표');
  assert.ok(quoteHtml.includes(escapeHtml(copy.tie.sec2_line)), '대표 인용 자리');
  assert.ok(!quoteHtml.includes('근거 부족'), '동점뿐이면 근거 부족 문구 없음');
  assert.ok(!quoteHtml.includes('표본 부족'));

  const reportHtml = domElements.get('deepAnalysisFreeBox').innerHTML;
  assert.ok(reportHtml.includes('제1절. 통합 요약: 대화 관찰 × 자기보고'));
  assert.ok(reportHtml.includes('제2절. 대화 성향검사 4축 해석'));
  assert.ok(reportHtml.includes('제3절. 자기보고 6영역 프로파일'));
  assert.ok(reportHtml.includes('제4절. 관점 교차 분석: 대화 관찰 vs 자기보고'));
  assert.ok(reportHtml.includes('제5절. 맞춤 성찰 질문 & 소통 팁'));
  assert.ok(reportHtml.includes('제6절. 분석 방법·학문적 배경 및 한계 안내'));
  const sec1 = reportHtml.slice(reportHtml.indexOf('제1절.'), reportHtml.indexOf('제2절.'));
  const axisNames = { EI: '에너지 방향(E/I)', SN: '정보 인식(S/N)', TF: '판단 방식(T/F)', JP: '생활 양식(J/P)' };
  const tieSentences = { EI: '이 대화에서는 외향과 내향의 점수가 같아 어느 한쪽으로 정하지 않고 보류했습니다.', SN: '이 대화에서는 감각과 직관의 점수가 같아 어느 한쪽으로 정하지 않고 보류했습니다.', TF: '이 대화에서는 사고와 감정의 점수가 같아 어느 한쪽으로 정하지 않고 보류했습니다.', JP: '이 대화에서는 판단과 인식의 점수가 같아 어느 한쪽으로 정하지 않고 보류했습니다.' };
  assert.strictEqual(copy.tie.axis_label, '동점 보류');
  for (const [axis, label] of Object.entries(axisNames)) {
    assert.ok(sec1.includes(`<strong>${label}</strong>: ${escapeHtml(copy.sec1_mbti[axis].hold)}`), `1절 ${axis} 동점 축은 hold 문장`);
    assert.strictEqual(copy.sec1_mbti[axis].hold, tieSentences[axis]);
    assert.ok(sec1.includes(`<div class="isec-line"><strong>${label}</strong>: ${tieSentences[axis]}</div>`), `1절 ${axis} 전체 줄`);
  }
  const sec4 = reportHtml.slice(reportHtml.indexOf('제4절.'), reportHtml.indexOf('제5절.'));
  assert.strictEqual(sec4.split('<div class="isec-line">대화 관찰: 판단 보류 — 이 축은 양쪽 점수가 같아 어느 한쪽으로 정하지 않았습니다.</div>').length - 1, 3, '4절 동점 전체 줄');
  assert.ok(reportHtml.includes(escapeHtml(copy.sec4_state.chat_hold)), '4절 대화 쪽 보류 문장');
  assert.ok(reportHtml.includes(escapeHtml(copy.sec4_state.self_waiting)), '4절 자기보고 대기 문장');
  assert.ok(reportHtml.includes(escapeHtml(copy.tie.sec2_line)));
  const h1Vars = {
    대상화자: '나(화자A)', 총메시지수: metrics.count, 유효인용문장수: mbti.evidenceSentences,
    대화개시율: metrics.initiateRateDisplay, 평균응답지연: metrics.avgLatencyDisplay, MBTI결과: '판단 보류'
  };
  const h1Line2 = copy.h1['2'].replace(/\{\{([^}]+)\}\}/g, (match, key) =>
    Object.hasOwn(h1Vars, key) ? String(h1Vars[key]) : match);
  assert.ok(reportHtml.includes(`<div class="isec-line">${escapeHtml(h1Line2)}</div>`), 'H-1 2번의 문구와 치환 결과');
  assert.ok(reportHtml.includes(escapeHtml(copy.h1['5'])));
  assert.ok(reportHtml.includes(escapeHtml(copy.h2['2'])));
  assert.ok(reportHtml.includes('6-1. 이 결과가 어떻게 나왔는지'));
  assert.ok(reportHtml.includes('6-2. 학문적 배경과 한계'));
  assert.ok(reportHtml.includes('6-3. 전통 명리(사주)와의 구분 안내'));
  assert.ok(!reportHtml.includes('[이 결과가 어떻게 나왔는지]'));
  assert.ok(!reportHtml.includes('[학문적 배경과 한계]'));
  assert.ok(!reportHtml.includes('[전통 명리(사주)와의 구분 안내]'));
  assert.ok(reportHtml.includes('R12 | Park, Gregory'), '참고문헌 F-2 포함');
  assert.ok(!reportHtml.includes('자기보고(6영역 점수)'), '자기보고가 없으면 H-1 6·7·8번은 숨김');
  assert.ok(!reportHtml.includes('구간 라벨과 응답 패턴'), '자기보고가 없으면 H-1 7번은 숨김');
  assert.ok(!reportHtml.includes('관점 교차(3대 생활 주제)'));
  assert.ok(!reportHtml.includes('[[') && !reportHtml.includes('{{'), '실제 문장의 분석서에 미치환 표시는 없어야 합니다.');
  assert.ok(drawnTexts.every(t => !t.includes('[[') && !t.includes('{{')), '실제 문장의 공유 카드에 미치환 표시는 없어야 합니다.');
  // 예외는 측정값 자리뿐이다: 습관 점수가 없는 대화는 개시율·응답 지연 「값」이 근거 부족으로 표시된다(판정 문구가 아님).
  // H-1 2번 줄은 위에서 전체 문자열을 확인했고, 틀 문장 자체에는 부족 문구가 없어야 한다.
  assert.ok(!/근거 부족|표본 부족/.test(copy.h1['2']), 'H-1 2번 틀 문장에 부족 문구 없음');
  const reportRest = reportHtml.replace(escapeHtml(h1Line2), '');
  assert.ok(!reportRest.includes('근거 부족'), '분석서 전체에 근거 부족 문구 없음(동점뿐, 측정값 줄 제외)');
  assert.ok(!reportRest.includes('표본 부족'), '분석서 전체에 표본 부족 문구 없음(동점뿐)');

  // 공유 카드(canvas로 그려진 문자열)
  assert.ok(drawnTexts.some(t => t === '판단 보류'), '카드 중앙 유형 표시');
  assert.ok(drawnTexts.includes(`전체 ${copy.tie.short_tag}`), '카드의 전체 근거 표시는 동점 사유를 유지');
  assert.ok(!drawnTexts.some(t => /신뢰도.*\d+%/.test(t)), '카드에 신뢰도 백분율 없음');
  assert.ok(drawnTexts.some(t => t.includes(copy.tie.card_persona)), '카드 페르소나');
  const cardRest = drawnTexts.map(t => t
    .replace(`개시율: ${metrics.initiateRateDisplay}`, '')
    .replace(`응답 지연: ${metrics.avgLatencyDisplay}`, ''));
  assert.ok(!cardRest.some(t => t.includes('근거 부족') || t.includes('표본 부족')), '카드에 근거 부족·표본 부족 없음(측정값 자리 제외)');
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


// === 10. 보류 이유·확정 문구·화면/카드/분석서 전환 ===
{
  const h = createHarness();
  const { sandbox: app, listeners: events, domElements: el, drawnTexts: texts, drawnRects: rects, downloads, clearedRects, call: evalApp } = h;
  const msg = text => ({ maskedContent: text, isTarget: true });
  const scored = messages => app.scoreMBTI(messages, app.calculateMetrics(messages));
  const one = scored([msg('혼자')]);
  const none = scored([msg('qzxqzx'), msg('vvvzzz')]);
  const tie = scored(tieMsgs);
  const valid = scored([msg('혼자 사실 논리 계획'), msg('혼자 사실 논리 계획 기록')]);
  for (const key of ['axisEI', 'axisSN', 'axisTF', 'axisJP']) {
    assert.strictEqual(one[key].holdReason, 'tooFewMessages', `${key}: 한 메시지가 근거 부재보다 우선`);
    assert.strictEqual(none[key].holdReason, 'noEvidence', `${key}: 2개 이상인데 이 축에 근거 없음`);
    assert.strictEqual(tie[key].holdReason, 'tie', `${key}: 유효 근거가 같은 동점`);
    assert.strictEqual(valid[key].holdReason, null, `${key}: 보류가 아니면 null`);
  }
  const long = {
    tooFewMessages: '판단 보류. 분석할 메시지가 2개 미만이라 방향을 정하지 않았습니다. 대화를 더 넣으시면 확인할 수 있습니다.',
    noEvidence: '판단 보류. 이 축의 사전 낱말이 걸린 문장이 없어 방향을 정하지 않았습니다. 대화를 더 넣으시면 확인할 수 있습니다.'
  };
  for (const [value, expected] of [[one, long.tooFewMessages], [none, long.noEvidence], [tie, app.REPORT_COPY.tie.sec2_line]]) {
    const box = { innerHTML: '' };
    app.renderDeepMbtiAnalysis(box, value);
    assert.ok(box.innerHTML.includes(expected), '심층 해석은 이유별 확정 문구를 사용한다');
  }
  const legacyHold = JSON.parse(JSON.stringify(none));
  for (const key of ['axisEI', 'axisSN', 'axisTF', 'axisJP']) delete legacyHold[key].holdReason;
  const legacyBox = { innerHTML: '' };
  app.renderDeepMbtiAnalysis(legacyBox, legacyHold);
  assert.ok(legacyBox.innerHTML.includes('판단 보류'));
  assert.ok(!legacyBox.innerHTML.includes(long.noEvidence), '옛 보류는 이유를 추측하지 않는다');

  function runChat(lines) {
    texts.length = 0; rects.length = 0;
    el.get('rawChatInput').value = ['[오전 10:00] 친구 : 시작', ...lines.map((line, i) => `[오전 10:0${i + 1}] 나 : ${line}`)].join('\n');
    events.get('speakerSelect:change')({ target: { value: '나' } });
    assert.notStrictEqual(events.get('btnAnalyze:click')(), false);
  }
  const axes = [['E','I'], ['S','N'], ['T','F'], ['J','P']];
  for (const [lines, tag, noQuote, sec1Hold] of [
    [['qzxqzx'], '메시지 부족', '근거로 실을 문장이 아직 없습니다.', long.tooFewMessages],
    [['qzxqzx', 'vvvzzz'], '근거 문장 없음', '근거로 실을 문장이 아직 없습니다.', long.noEvidence],
    [['혼자 대화 사실 상상 논리 마음 계획 즉흥', '대화 혼자 상상 사실 마음 논리 즉흥 계획'], app.REPORT_COPY.tie.short_tag, '모든 축이 동점이라 대표 문장을 싣지 않았습니다.', null]
  ]) {
    runChat(lines);
    const holdLabel = tag === app.REPORT_COPY.tie.short_tag ? '동점 보류' : `판단 보류 (${tag})`;
    const report = el.get('deepAnalysisFreeBox').innerHTML;
    const section1 = report.slice(report.indexOf('제1절.'), report.indexOf('제2절.'));
    const section2 = report.slice(report.indexOf('제2절.'), report.indexOf('제3절.'));
    const section4 = report.slice(report.indexOf('제4절.'), report.indexOf('제5절.'));
    if (sec1Hold) {
      // 이유가 확인된 보류: 1절은 이유별 문장만 보이고 동점 꼬리표는 붙이지 않는다.
      assert.strictEqual(section1.split(escapeHtml(sec1Hold)).length - 1, 4, '1절 네 축이 이유별 보류 문장을 보인다');
      assert.ok(!section1.includes(`(${tag})`), '1절 이유별 보류 축은 동점 꼬리표를 붙이지 않는다');
    } else {
      assert.strictEqual(section1.split(`(${tag})`).length - 1, 0, '1절 동점 꼬리표 없음');
    }
    assert.strictEqual(section4.split(`(${tag})`).length - 1, sec1Hold ? 3 : 0, '4절 이유별 꼬리표 표시');
    assert.strictEqual((section2.match(/class="mini-axis"/g) || []).length, 4);
    assert.ok(!section2.includes('%') && !section2.includes('class="isec-bar"'), '보류 축은 비율과 막대를 렌더링하지 않는다');
    assert.ok(section2.includes(holdLabel), '2절에 보류 이유가 보인다');
    for (const [left, right] of axes) {
      assert.strictEqual(el.get('val' + left).textContent, '');
      assert.strictEqual(el.get('val' + right).textContent, '');
      assert.strictEqual(el.get('bar' + left).style.display, 'none');
      assert.strictEqual(el.get('bar' + right).style.display, 'none');
      assert.strictEqual(el.get('bar' + left).parentElement.style.display, 'none');
      assert.ok(el.get('evidence' + left).textContent.includes(holdLabel));
    }
    const cardHolds = texts.filter(t => t === holdLabel);
    assert.strictEqual(cardHolds.length, 4, '카드의 각 축에 보류 이유가 보인다');
    assert.ok(cardHolds.every(t => t === holdLabel), '카드의 보류 표시는 이유별 확정 문구와 일치한다');
    assert.ok(!texts.some(t => /^(외향 E|감각 S|사고 T|판단 J).*%|% (내향 I|직관 N|감정 F|인식 P)$/.test(t)));
    assert.ok(!rects.some(r => r[0] === 90 && [388, 443, 498, 553].includes(r[1])), '카드 보류 축에는 막대를 그리지 않는다');
    assert.ok(texts.includes(noQuote));
    assert.ok(!texts.some(t => t.includes('No-Server Client-side')));
    assert.ok(texts.includes('지피지기 백전백승 나의 대화 성향'));
    assert.ok(texts.includes('분석 대상 나(화자A), 이 기기 안에서만 처리'));
  }

  // 대화만으로 보류 카드 저장이 가능하며, 본인 변경·입력 교체 뒤에는 다시 분석해야 한다.
  runChat(['qzxqzx', 'vvvzzz']);
  const heldReport = app.buildJegalReport({
    pillars: app.calcPillars(1995, 3, 15, 0, true),
    elCount: { 木: 2, 火: 1, 土: 1, 金: 0, 水: 1 },
    groupCount: {}
  }, evalApp('v2State.mbti'), null)[3];
  assert.equal(heldReport.html.split('판단 보류 (근거 문장 없음)').length - 1, 4);
  assert.doesNotMatch(heldReport.html, /쪽 관찰됨/);
  const downloadCard = events.get('btnDownloadCard:click');
  downloadCard();
  assert.deepEqual(downloads, [{ name: 'chat-tendency-card.png', href: 'data:image/png;base64,cG5n' }]);
  events.get('speakerSelect:change')({ target: { value: '' } });
  assert.equal(events.get('btnAnalyze:click')(), false);
  downloadCard();
  assert.equal(downloads.length, 1);
  runChat(['qzxqzx', 'vvvzzz']);
  el.get('shareCanvas').width = 800;
  el.get('shareCanvas').height = 960;
  clearedRects.length = 0;
  el.get('rawChatInput').value = '';
  events.get('rawChatInput:input')();
  assert.equal(el.get('reportSection').style.display, 'none');
  assert.equal(el.get('mbtiTypeDisplay').textContent, '');
  assert.equal(el.get('quoteCardsGrid').innerHTML, '');
  assert.equal(el.get('evidenceChipsE').innerHTML, '');
  assert.equal(el.get('jegalReportBox').innerHTML, '');
  assert.deepEqual(clearedRects, [[0, 0, 800, 960]]);
  downloadCard();
  assert.equal(downloads.length, 1);

  // 일부 축만 보류된 입력은 해당 축만 숨기고 나머지 축의 비율은 유지한다.
  runChat(['혼자', '혼자 조용히']);
  assert.match(el.get('valE').textContent, /%$/);
  for (const left of ['S', 'T', 'J']) {
    assert.strictEqual(el.get('val' + left).textContent, '');
    assert.ok(el.get('evidence' + left).textContent.includes('근거 문장 없음'));
  }
  assert.ok(texts.some(t => /^외향 E .*%$/.test(t)));
  assert.strictEqual(texts.filter(t => t.includes('판단 보류 (근거 문장 없음)')).length, 3);

  // 같은 화면에서 보류가 풀리면 모든 축에 비율과 막대가 돌아온다.
  runChat(['혼자 사실 논리 계획', '혼자 사실 논리 계획 기록']);
  for (const [left, right] of axes) {
    assert.match(el.get('val' + left).textContent, /%$/);
    assert.match(el.get('val' + right).textContent, /%$/);
    assert.strictEqual(el.get('bar' + left).style.display, '');
    assert.strictEqual(el.get('bar' + right).style.display, '');
    assert.strictEqual(el.get('bar' + left).parentElement.style.display, '');
    assert.match(el.get('bar' + left).style.width, /%$/);
  }
  const reportAfter = el.get('deepAnalysisFreeBox').innerHTML;
  const sec2After = reportAfter.slice(reportAfter.indexOf('제2절.'), reportAfter.indexOf('제3절.'));
  assert.strictEqual((sec2After.match(/class="isec-bar"/g) || []).length, 4);
  assert.ok(texts.some(t => /^외향 E .*%$/.test(t)));
  assert.ok(el.get('quoteCardsGrid').innerHTML.includes('<strong>매칭 단어:</strong>'));
  assert.ok(el.get('quoteCardsGrid').innerHTML.includes('<br>I 쪽 사전 낱말이 걸렸습니다.'));
  assert.ok(!el.get('quoteCardsGrid').innerHTML.includes(' | <strong>판정 근거:'));

  // 제1절 안내는 6영역이 있을 때만 한 번 나온다. 동일 꼬리 문장은 한 번만 나온다.
  const summary = { pillars: app.calcPillars(1990, 5, 15, 14, false), elCount: { 木: 2, 火: 1, 土: 2, 金: 1, 水: 2 }, groupCount: { 비겁: 1, 관성: 1, 인성: 1, 재성: 1 } };
  const limit = '한계 안내: 이 리포트는 전통 명리 관행과 규칙 기반 관찰을 함께 담은 자기이해 콘텐츠입니다. 표준화·공인 심리검사나 의학적 진단, 운세 확정이 아니며 과학적으로 검증된 검사도 아닙니다. 출생 시각·절기·자시 기준에 따라 명식이 달라질 수 있습니다. 대운은 근사 절기로 추정합니다. 명식 화면의 가중 오행에는 지장간을 반영합니다. 신강·신약과 용신은 판정하지 않습니다.';
  const extra = '. 대화 분석을 하면 대화 관찰과의 대조를, 성향 설문에 답하면 자기보고와 함께 볼 성찰 질문을 확인할 수 있습니다';
  const withoutSources = app.buildJegalReport(summary, null, null).map(x => x.html).join('');
  const withSources = app.buildJegalReport(summary, valid, {}).map(x => x.html).join('');
  assert.ok(withoutSources.includes(limit.slice(0, -1) + extra + '.'));
  assert.ok(withSources.includes(limit) && !withSources.includes(extra));
  for (const [result, label] of [[one, '메시지 부족'], [none, '근거 문장 없음'], [tie, '동점 보류']]) {
    const section4 = app.buildJegalReport(summary, result, null).find(x => x.title.startsWith('4. 대화'));
    assert.strictEqual(section4.html.split(label).length - 1, 4, '제갈량 4절 각 축의 보류 이유');
  }

  const lead = '아래 내용은 성향 설문에 직접 답하신 결과를 옮긴 것으로, 앱이 성격을 판정한 것이 아닙니다.';
  assert.ok(!reportAfter.includes(lead));
  evalApp('v2State.tciAnswers = Array(24).fill(3); v2State.tci = tciScore(v2State.tciAnswers); renderIntegratedReport()');
  const withSelf = el.get('deepAnalysisFreeBox').innerHTML;
  const section1 = withSelf.slice(withSelf.indexOf('제1절.'), withSelf.indexOf('제2절.'));
  const section3 = withSelf.slice(withSelf.indexOf('제3절.'), withSelf.indexOf('제4절.'));
  assert.strictEqual(section1.split(lead).length - 1, 1);
  assert.ok(section1.indexOf(lead) < section1.indexOf('<strong>새로움 추구</strong>'));
  assert.ok(!section3.includes('보통 · 보통(균형)'));
  assert.ok(section3.includes('보통(균형)'));
  evalApp('v2State.tciAnswers = TCI_QUESTIONS.map(q => q.rev ? 1 : 5); v2State.tci = tciScore(v2State.tciAnswers); renderIntegratedReport()');
  const highReport = el.get('deepAnalysisFreeBox').innerHTML;
  const highSection3 = highReport.slice(highReport.indexOf('제3절.'), highReport.indexOf('제4절.'));
  assert.ok(highSection3.includes('뚜렷이 높음') && !highSection3.includes('높음 · 뚜렷이 높음'));
  const section4 = withSelf.slice(withSelf.indexOf('제4절.'), withSelf.indexOf('제5절.'));
  const midTail = app.REPORT_COPY.sec4_state.mid;
  assert.strictEqual(section4.split(midTail).length - 1, 1);
}

// === 11. 지정된 고정 문구와 변경 금지 구간 ===
{
  const literals = [
    '지피지기 백전백승 성향검사',
    '카톡이나 지피티 대화를 붙여 넣으면 개인정보를 자동으로 가린 뒤, 대화 패턴과 사주, 자기보고를 나란히 비교해 드립니다.',
    '입력한 대화·생년월일은 외부 서버로 전송되지 않고 기기 브라우저에서만 처리됩니다.',
    '대화 속 상대방의 말도 함께 처리되므로, 동의받지 않은 대화는 넣지 마시고 결과는 다른 사람에게 공유하지 마세요.',
    '이 결과는 규칙에 따른 참고용 관찰이며 신뢰도와 타당도를 재지 않았습니다. 표준화·공인 심리검사나 의학적·심리학적 진단, 운명 예측이 아닙니다.',
    'MBTI®는 The Myers-Briggs Company의 등록상표이며 본 서비스는 제휴·승인되지 않은 참고용 대화 성향 관찰 도구입니다.',
    '각 축에서 기준 낱말이 걸린 실제 문장입니다. 개인정보는 가린 상태로 보여 드립니다.',
    '아래 이미지는 이 기기 안에서 만들어지며 파일로 저장할 수 있습니다.',
    '저장된 성향 설문 기록 삭제', '저장된 대화 분석 기록 삭제', '성향 설문 삭제', '대화 분석 삭제', '성향 설문 완료',
    '저장된 대화 분석 요약 (대화 원문은 저장되지 않음)', '성향 설문 대기 중', '설문 대기', '판단 보류 상태',
    '자체 문항으로 만든 성향 설문이라 표준화·공인 심리검사 점수나 백분위가 아니며, 정상이나 비정상을 가리는 판정이 아닙니다.',
    '제2절. 대화 성향검사 4축 해석',
    '따라서 이 통합 분석서에는 사주를 넣지 않고 완전히 따로 두었으며, 사주 십성 개수를 대화 분석이나 자기보고 점수와 합산하거나 두 관점이 같은지 다른지 따지는 데 쓰지 않습니다.',
    '아래 목록은 본문에서 참고한 문헌 R1~R12, B1, B2의 서지 정보를 원문 그대로 적은 것이다. R7, B1, B2는 내용 근거가 아니라 읽을거리와 개념 출처로만 적었으며 본문은 확인하지 않았다.',
    '참고문헌 보기', '일부 축에 근거가 부족해 네 글자 유형을 표시하지 않았습니다.',
    '24문항 응답 방식에 특이 사항이 없습니다.', 'chat-tendency-card.png'
  ];
  for (const text of literals) assert.ok(html.includes(text), `확정 문구: ${text}`);
  assert.equal((html.match(/공식/g) || []).length, 0, 'index.html에는 "공식" 표현이 남아 있지 않아야 합니다.');
  const disclaimer = 'MBTI®는 The Myers-Briggs Company의 등록상표이며 본 서비스는 제휴·승인되지 않은 참고용 대화 성향 관찰 도구입니다.';
  assert.ok(html.indexOf(disclaimer) < html.indexOf('<!-- 대화 텍스트 입력 및 PII 설정 카드 -->'), '상표 비제휴 고지는 상단 안내에 있어야 합니다.');
  assert.ok(!html.includes('자리표시자다'));
}

console.log('PASS: report_item4 — REPORT_COPY 계약, 24문항 채점·경계·일관성, 옛 12문항 분리, 동점 보류(4축·화면·카드), selectReflectionItems, fusionRow rawAvg, HTML 이스케이프');
