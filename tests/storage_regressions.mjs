// tests/storage_regressions.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const htmlPath = path.resolve(process.cwd(), "index.html");
const html = fs.readFileSync(htmlPath, "utf8");
const startMarker = "/* JPJG_STORE_START */";
const endMarker = "/* JPJG_STORE_END */";
const startIdx = html.indexOf(startMarker);
const endIdx = html.indexOf(endMarker);

assert.ok(startIdx !== -1 && endIdx !== -1 && endIdx > startIdx, "JPJG_STORE 마커 구간이 index.html에 존재해야 합니다.");
const moduleCode = html.slice(startIdx, endIdx + endMarker.length);

function createMockEnv() {
  const store = new Map();
  let throwOnSet = false;
  const legacyRenders = [];
  const tciLegacyBox = { innerHTML: "" };

  const localStorage = {
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      if (throwOnSet) {
        const err = new Error("QuotaExceededError");
        err.name = "QuotaExceededError";
        throw err;
      }
      store.set(String(k), String(v));
    },
    removeItem(k) {
      store.delete(String(k));
    },
    clear() {
      store.clear();
    }
  };

  function makeEl(id) {
    const listeners = {};
    return {
      id,
      checked: false,
      disabled: false,
      value: "",
      textContent: "",
      innerHTML: "",
      style: {},
      addEventListener(type, fn) {
        listeners[type] = listeners[type] || [];
        listeners[type].push(fn);
      },
      dispatch(type) {
        (listeners[type] || []).forEach((fn) => fn());
      }
    };
  }

  const elements = new Map([["tciLegacyResult", tciLegacyBox]]);
  for (const id of [
    "jpjgConsentSave",
    "jpjgConsentBirth",
    "jpjgClearSaju",
    "jpjgClearTci",
    "jpjgClearMbti",
    "jpjgClearAll",
    "jpjgStatus",
    "jpjgRestoredSaju",
    "jpjgRestoredMbti",
    "v2BirthDate",
    "v2BirthTime",
    "v2NoTime",
    "v2Gender",
    "v2BirthLon",
    "v2DayBoundary",
    "rawChatInput",
    "chatFileInput",
    "speakerSelect",
    "birthDetails",
    "sajuResult",
    "daewunResult",
    "tciResult",
    "tciQuestions",
    "fusionBox",
    "jegalReportBox",
    "deepAnalysisFreeBox",
    "quoteCardsGrid",
    "maskedChatPreview",
    "maskedPreviewWrapper",
    "reportSection",
    "deepAnalysisSection",
    "shareCanvas"
  ]) {
    elements.set(id, makeEl(id));
  }
  elements.get("jpjgConsentBirth").disabled = true;

  const radios = new Map();
  const tciInputs = Array.from({ length: 24 }, (_, index) => ({ name: "tciq" + index, checked: false }));
  const document = {
    readyState: "complete",
    addEventListener() {},
    getElementById(id) {
      return elements.get(id) || null;
    },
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
        return {
          set checked(v) {
            if (v) radios.set(name, val);
          }
        };
      }
      return null;
    },
    querySelectorAll(sel) {
      return sel === 'input[name^="tciq"]' ? tciInputs : [];
    }
  };

  const v2State = { saju: null, tci: null, mbti: null, daewun: null, birthY: null };
  const ctx = vm.createContext({
    localStorage,
    document,
    v2State,
    REPORT_COPY: JSON.parse(html.match(/\/\*REPORT_COPY_BEGIN\*\/([\s\S]*?)\/\*REPORT_COPY_END\*\//)[1]),
    console,
    calcSajuFromInputs: () => {},
    submitTci: () => {}
  });
  const extract = (from, to) => {
    const a = html.indexOf(from), b = html.indexOf(to, a);
    assert.ok(a >= 0 && b > a, `실제 코드 구간 ${from}`);
    return html.slice(a, b);
  };
  vm.runInContext(extract('const LEGACY_TCI_QUESTIONS =', 'const TCI_QUESTIONS ='), ctx);
  vm.runInContext(extract('function legacyTciScore12(', '// 응답 일관성 배지'), ctx);
  vm.runInContext(html.match(/const SEC1_NOTICE_LEGACY = [^;]+;/)[0], ctx);
  vm.runInContext(extract('function renderLegacyTciResult(', 'function buildTciQuestions('), ctx);
  const realRender = ctx.renderLegacyTciResult;
  ctx.renderLegacyTciResult = (answers) => {
    legacyRenders.push(Array.isArray(answers) ? answers.slice() : answers);
    return realRender(answers);
  };
  vm.runInContext(moduleCode, ctx);

  return {
    ctx,
    store,
    elements,
    radios,
    tciInputs,
    legacyRenders,
    tciLegacyBox,
    setThrowOnSet(flag) {
      throwOnSet = flag;
    }
  };
}

// 컨텍스트 안 let 전역(jpjgLegacyTciAnswers 등)은 ctx 속성으로 보이지 않으므로 컨텍스트 내부에서 읽는다
function readGlobal(env, expr) {
  return vm.runInContext(expr, env.ctx);
}

function makeSampleState() {
  return {
    saju: { dayMaster: "갑목", strength: "신강" },
    daewun: { startAge: 5, list: ["을해", "병자"] },
    birthY: 1995,
    tci: { 자극추구: { score: 14, label: "높음" } },
    mbti: {
      mbtiType: "INTJ",
      rawType: "INTJ",
      isLack: false,
      scores: { E: 12, I: 38 },
      axisEI: {
        leftKey: "E",
        rightKey: "I",
        leftScore: 12,
        rightScore: 38,
        leftRatio: 24,
        rightRatio: 76,
        dominant: "I",
        isLack: false,
        confidence: "높음",
        validQuotes: [{ sentence: "합성테스트문장ABC", hits: ["혼자"], weight: 2 }],
        bestQuote: { sentence: "합성테스트문장ABC", hits: ["합성테스트문장ABC"], weight: 5 }
      },
      axisSN: { leftKey: "S", rightKey: "N", leftRatio: 30, rightRatio: 70, dominant: "N", isLack: false, confidence: "높음", bestQuote: { sentence: "합성테스트문장ABC", hits: [], weight: 1 } },
      axisTF: { leftKey: "T", rightKey: "F", leftRatio: 65, rightRatio: 35, dominant: "T", isLack: false, confidence: "보통", bestQuote: { sentence: "합성테스트문장ABC", hits: [], weight: 1 } },
      axisJP: { leftKey: "J", rightKey: "P", leftRatio: 60, rightRatio: 40, dominant: "J", isLack: false, confidence: "보통", bestQuote: { sentence: "합성테스트문장ABC", hits: [], weight: 1 } }
    }
  };
}

// 1. 기본 꺼짐이면 저장 안 됨
{
  const env = createMockEnv();
  Object.assign(env.ctx.v2State, makeSampleState());
  const saved = env.ctx.jpjgSave();
  assert.equal(saved, false);
  assert.equal(env.store.get("jpjg_v1_state"), undefined);
}

// 2. 동의 후 직렬화에 합성 문장 "합성테스트문장ABC", bestQuote, scores(MBTI) 없음
{
  const env = createMockEnv();
  const sample = makeSampleState();
  Object.assign(env.ctx.v2State, sample);
  for (let i = 0; i < 12; i++) env.radios.set("tciq" + i, 3);

  const pureOut = env.ctx.jpjgSerialize(sample, { save: true, birthInput: false }, { tciAnswers: Array(12).fill(3) });
  assert.equal(env.store.size, 0, "jpjgSerialize는 부수효과가 없어야 함");
  assert.equal(pureOut.mbti.scores, undefined);
  assert.equal(pureOut.mbti.axes.EI.bestQuote, undefined);
  assert.ok(!JSON.stringify(pureOut).includes("합성테스트문장ABC"));
  assert.equal(pureOut.saju, null, "출생·사주 전용 동의 전에는 사주 요약도 직렬화하지 않는다");

  env.elements.get("jpjgConsentSave").checked = true;
  assert.equal(env.ctx.jpjgSave(), true);

  const raw = env.store.get("jpjg_v1_state");
  assert.ok(raw, "동의 후 저장되어야 함");
  assert.ok(!raw.includes("합성테스트문장ABC"), "대화 원문 합성 문장이 저장되면 안 됨");
  assert.ok(!raw.includes("bestQuote"), "bestQuote 키가 저장되면 안 됨");
  assert.ok(!raw.includes("validQuotes"), "validQuotes 키가 저장되면 안 됨");
  const parsed = JSON.parse(raw);
  assert.equal(parsed.mbti.scores, undefined);
  assert.equal(parsed.mbti.mbtiType, "INTJ");
  assert.equal(parsed.mbti.axes.EI.dominant, "I");
  assert.equal(parsed.saju, null, "출생 정보 저장 미동의 시 사주·출생연도를 저장하지 않는다");
  assert.ok(!raw.includes("birthY"), "출생 정보 저장 미동의 시 birthY가 남지 않는다");
}

// 2-1. 전용 opt-in 전에는 출생·사주가 저장되지 않고, 해제하면 기존 저장분도 즉시 제거한다.
{
  const env = createMockEnv();
  const birthOptInMarkup = html.match(/<input[^>]*id="jpjgConsentBirth"[^>]*>/);
  assert.ok(birthOptInMarkup, "출생·사주 저장 전용 opt-in 체크박스가 있어야 한다");
  assert.doesNotMatch(birthOptInMarkup[0], /\schecked(?:\s|=|>)/, "출생·사주 저장 opt-in은 HTML 기본값이 해제여야 한다");
  Object.assign(env.ctx.v2State, makeSampleState());
  env.elements.get("v2BirthDate").value = "2000-03-15";
  env.elements.get("v2BirthTime").value = "23:30";
  env.elements.get("v2Gender").value = "M";
  env.elements.get("jpjgConsentSave").checked = true;
  const birthEl = env.elements.get("jpjgConsentBirth");
  assert.equal(birthEl.checked, false, "출생·사주 저장 opt-in은 기본 해제여야 한다");
  assert.equal(env.ctx.jpjgSave("saju"), true);
  let stored = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.equal(stored.saju, null, "전용 opt-in 전에는 사주 결과를 저장하지 않는다");
  assert.doesNotMatch(JSON.stringify(stored), /2000-03-15|23:30|birthY/, "전용 opt-in 전에는 출생 필드가 저장분에 없어야 한다");
  assert.notEqual(env.ctx.v2State.saju, null, "전용 opt-in 전 사주 결과는 현재 메모리에서만 계속 사용할 수 있다");

  birthEl.checked = true;
  birthEl.dispatch("change");
  stored = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.ok(stored.saju, "전용 opt-in 후에는 사주 결과를 저장할 수 있다");
  assert.equal(stored.saju.input.birthDate, "2000-03-15");

  birthEl.checked = false;
  birthEl.dispatch("change");
  stored = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.equal(stored.saju, null, "전용 opt-in 해제 즉시 저장된 사주 결과를 제거한다");
  assert.notEqual(env.ctx.v2State.saju, null, "전용 opt-in 해제는 현재 화면의 사주 결과를 지우지 않는다");
}

// 3. 엔진별 삭제
{
  const env = createMockEnv();
  Object.assign(env.ctx.v2State, makeSampleState());
  env.elements.get("jpjgConsentSave").checked = true;
  env.ctx.jpjgSave();

  env.ctx.jpjgClearEngine("saju");
  let parsed = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.equal(parsed.saju, null);
  assert.notEqual(parsed.tci, null);
  assert.notEqual(parsed.mbti, null);

  env.ctx.jpjgClearEngine("tci");
  parsed = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.equal(parsed.tci, null);
  assert.notEqual(parsed.mbti, null);

  env.ctx.jpjgClearEngine("mbti");
  parsed = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.equal(parsed.mbti, null);
}

// 4. 전체 삭제 후 결제 키 jegal_premium_token 유지
{
  const env = createMockEnv();
  env.store.set("jegal_premium_token", "premium_valid_token_999");
  Object.assign(env.ctx.v2State, makeSampleState());
  env.elements.get("jpjgConsentSave").checked = true;
  env.ctx.jpjgSave();

  env.ctx.jpjgClearAll();
  assert.equal(env.store.get("jpjg_v1_state"), undefined);
  assert.equal(env.store.get("jegal_premium_token"), "premium_valid_token_999");
}

// 5. setItem 예외에도 jpjgSave가 던지지 않음
{
  const env = createMockEnv();
  Object.assign(env.ctx.v2State, makeSampleState());
  env.elements.get("jpjgConsentSave").checked = true;
  env.setThrowOnSet(true);

  let ok = true;
  assert.doesNotThrow(() => {
    ok = env.ctx.jpjgSave();
  });
  assert.equal(ok, false);
  assert.equal(
    env.elements.get("jpjgStatus").textContent,
    "저장하지 못했습니다. 이번 분석은 계속 사용할 수 있습니다."
  );
}

// 6. 스키마·엔진버전 불일치 폐기 및 MBTI 복원 시 v2State.mbti 미주입 확인
{
  const env = createMockEnv();
  env.store.set("jpjg_v1_state", JSON.stringify({
    schemaVersion: 999,
    engineVersion: "v2.1-termlong",
    consent: { save: true, birthInput: false }
  }));
  const resSchema = env.ctx.jpjgLoad();
  assert.equal(resSchema.ok, false);
  assert.ok(resSchema.message.length > 0);
  assert.equal(env.store.get("jpjg_v1_state"), undefined);

  env.store.set("jpjg_v1_state", JSON.stringify({
    schemaVersion: 1,
    engineVersion: "v1.0-legacy",
    consent: { save: true, birthInput: false }
  }));
  const resEngine = env.ctx.jpjgLoad();
  assert.equal(resEngine.ok, false);
  assert.ok(resEngine.message.length > 0);
  assert.equal(env.store.get("jpjg_v1_state"), undefined);

  env.store.set("jpjg_v1_state", JSON.stringify({
    schemaVersion: 1,
    engineVersion: "v2.1-termlong",
    savedAt: "2026-11-19T00:00:00.000Z",
    consent: { save: true, birthInput: false },
    saju: null,
    tci: null,
    mbti: {
      mbtiType: "INTJ",
      isLack: false,
      axes: {
        EI: { dominant: "I", leftRatio: 24, rightRatio: 76, confidence: "높음", isLack: false },
        SN: { dominant: "N", leftRatio: 30, rightRatio: 70, confidence: "높음", isLack: false },
        TF: { dominant: "T", leftRatio: 65, rightRatio: 35, confidence: "보통", isLack: false },
        JP: { dominant: "J", leftRatio: 60, rightRatio: 40, confidence: "보통", isLack: false }
      }
    }
  }));
  assert.equal(env.ctx.jpjgRestore(), true);
  assert.equal(env.ctx.v2State.mbti, null, "복원 시 v2State.mbti에 넣지 않아야 함");
  assert.ok(env.elements.get("jpjgRestoredMbti").textContent.includes("INTJ"));
}

// 6-1. 전용 동의 없는 이전 저장분의 사주를 제거·재저장하고, 동의한 사주는 보존한다.
{
  const legacySaju = { input: { birthDate: "2000-03-15" }, summary: { dayMaster: "갑목" } };
  const baseRecord = (birthInput) => ({
    schemaVersion: 1,
    engineVersion: "v2.1-termlong",
    savedAt: "2026-12-03T00:00:00.000Z",
    consent: { save: true, birthInput },
    saju: legacySaju,
    tci: null,
    mbti: null
  });

  const withoutBirthConsent = createMockEnv();
  withoutBirthConsent.store.set("jpjg_v1_state", JSON.stringify(baseRecord(false)));
  const stripped = withoutBirthConsent.ctx.jpjgLoad();
  assert.equal(stripped.ok, true);
  assert.equal(stripped.data.saju, null, "출생 저장 동의가 없으면 이전 사주를 복원하지 않는다");
  assert.equal(JSON.parse(withoutBirthConsent.store.get("jpjg_v1_state")).saju, null, "제거한 이전 사주가 저장소에도 반영된다");

  const withBirthConsent = createMockEnv();
  withBirthConsent.store.set("jpjg_v1_state", JSON.stringify(baseRecord(true)));
  const preserved = withBirthConsent.ctx.jpjgLoad();
  assert.equal(preserved.ok, true);
  assert.deepEqual(JSON.parse(JSON.stringify(preserved.data.saju)), legacySaju, "출생 저장 동의가 있으면 사주를 보존한다");
  assert.deepEqual(JSON.parse(withBirthConsent.store.get("jpjg_v1_state")).saju, legacySaju, "보존 경로는 저장분을 변경하지 않는다");
}

// 7. 엔진별 삭제·전체 삭제 후 다른 엔진 저장 시 부활 방지 및 새 결과 시 재저장
{
  const env = createMockEnv();
  Object.assign(env.ctx.v2State, makeSampleState());
  for (let i = 0; i < 12; i++) env.radios.set("tciq" + i, 4);
  env.elements.get("jpjgConsentSave").checked = true;
  assert.equal(env.ctx.jpjgSave(), true);

  env.ctx.jpjgClearEngine("saju");
  env.ctx.jpjgSave("invalidEngine");
  env.ctx.jpjgSave("mbti");
  let parsed = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.equal(parsed.saju, null);
  assert.notEqual(parsed.mbti, null);
  assert.notEqual(parsed.tci, null);

  env.elements.get("jpjgConsentBirth").checked = true;
  env.ctx.jpjgSave("saju");
  parsed = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.notEqual(parsed.saju, null);

  env.ctx.jpjgClearAll();
  assert.equal(env.store.get("jpjg_v1_state"), undefined);
  assert.equal(env.elements.get("jpjgConsentSave").checked, false, "전체 삭제는 결과 저장 동의도 초기화한다");
  assert.equal(env.elements.get("jpjgConsentBirth").checked, false, "전체 삭제는 출생·사주 저장 opt-in도 초기화한다");
  env.elements.get("jpjgConsentSave").checked = true;
  env.ctx.v2State.mbti = makeSampleState().mbti;
  env.ctx.jpjgSave("mbti");
  parsed = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.equal(parsed.saju, null);
  assert.equal(parsed.tci, null);
  assert.notEqual(parsed.mbti, null);
}

// 8. 동의 철회 후 재동의 시 현재 화면 결과만 다시 저장 가능, 복원 캐시는 되살리지 않는다
{
  const env = createMockEnv();
  Object.assign(env.ctx.v2State, makeSampleState());
  for (let i = 0; i < 12; i++) env.radios.set("tciq" + i, 3);
  const saveEl = env.elements.get("jpjgConsentSave");

  saveEl.checked = true;
  saveEl.dispatch("change");
  assert.ok(env.store.get("jpjg_v1_state"));

  saveEl.checked = false;
  saveEl.dispatch("change");
  assert.equal(env.store.get("jpjg_v1_state"), undefined);

  saveEl.checked = true;
  saveEl.dispatch("change");
  let parsed = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.equal(parsed.saju, null, "동의 철회 뒤에는 출생 전용 opt-in 없이 사주를 저장하지 않는다");
  assert.notEqual(parsed.tci, null, "재동의 시 현재 화면의 설문 결과는 새 저장분으로 기록할 수 있다");
  assert.notEqual(parsed.mbti, null, "재동의 시 현재 화면의 대화 분석은 새 저장분으로 기록할 수 있다");

  Object.assign(env.ctx.v2State, makeSampleState());
  const birthEl = env.elements.get("jpjgConsentBirth");
  birthEl.checked = true;
  birthEl.dispatch("change");
  parsed = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.notEqual(parsed.saju, null, "새 전용 opt-in 뒤 새 사주 결과는 저장한다");
  assert.notEqual(parsed.tci, null);
  assert.notEqual(parsed.mbti, null);

  env.ctx.jpjgClearEngine("saju", true);
  env.ctx.jpjgSave("mbti");
  parsed = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.notEqual(parsed.saju, null);

  env.ctx.jpjgClearEngine("tci");
  assert.equal(env.ctx.jpjgRestore(), true);
  env.ctx.jpjgSave();
  parsed = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.notEqual(parsed.tci, null);
}

// 9. (가) 옛 12문항 저장분은 새 24문항 제출·자기보고 삭제 전까지 저장 때 지워지지 않는다
{
  const env = createMockEnv();
  const legacyTci = {
    answers: [3, 4, 2, 5, 1, 3, 3, 4, 2, 5, 1, 3],
    scores: {
      "새로움 추구": { score: 3, label: "보통" },
      "위험 회피": { score: 2.5, label: "낮음" }
    }
  };
  env.store.set("jpjg_v1_state", JSON.stringify({
    schemaVersion: 1,
    engineVersion: "v2.1-termlong",
    savedAt: "2026-11-29T00:00:00.000Z",
    consent: { save: true, birthInput: false },
    saju: null,
    tci: legacyTci,
    mbti: null
  }));
  assert.equal(env.ctx.jpjgRestore(), true);
  assert.equal(env.radios.size, 0, "옛 12문항 저장분은 24문항 선택칸에 채워지지 않는다");
  assert.ok(Array.isArray(readGlobal(env, "jpjgLegacyTciAnswers")) && readGlobal(env, "jpjgLegacyTciAnswers").length === 12);

  // 새 자기보고는 없는 상태(v2State.tci null)에서 세 저장 경로를 모두 시험한다
  const sample = makeSampleState();
  sample.tci = null;
  Object.assign(env.ctx.v2State, sample);

  // 경로 1: 대화 분석 뒤 저장(jpjgSave('mbti'))
  assert.equal(env.ctx.jpjgSave("mbti"), true);
  let parsed = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.deepEqual(parsed.tci, legacyTci, "대화 분석 저장 뒤에도 옛 tci 원본(scores·12개 answers)이 보존된다");

  // 경로 2: 사주 저장(jpjgSave('saju'))
  assert.equal(env.ctx.jpjgSave("saju"), true);
  parsed = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.deepEqual(parsed.tci, legacyTci, "사주 저장 뒤에도 옛 tci 원본이 보존된다");

  // 경로 3: 동의 체크 변경(출생 동의 토글 → jpjgSave())
  const birthEl = env.elements.get("jpjgConsentBirth");
  birthEl.checked = true;
  birthEl.dispatch("change");
  parsed = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.deepEqual(parsed.tci, legacyTci, "동의 체크 변경 저장 뒤에도 옛 tci 원본이 보존된다");

  // 세 경로 뒤 다시 복원해도 「이전 12문항 결과」가 나온다
  const rendersBefore = env.legacyRenders.length;
  assert.equal(env.ctx.jpjgRestore(), true);
  assert.equal(env.radios.size, 0, "다시 복원 때도 옛 답을 24문항 선택칸에 채우지 않는다");
  assert.equal(env.legacyRenders.length, rendersBefore + 1, "다시 복원 때 이전 12문항 결과를 렌더한다");
  const lastRender = env.legacyRenders[env.legacyRenders.length - 1];
  // 렌더 배열은 vm 컨텍스트(다른 realm) 출신이므로 Array.from으로 렘 중립 배열로 바꿔 비교한다
  assert.deepEqual(Array.from(lastRender), legacyTci.answers, "렌더된 답은 저장된 옛 12개 답 그대로다");
}

// 10. (가) 새 24문항 제출 뒤 교체, 자기보고·전체 기록 삭제 뒤에는 되살아나지 않는다
{
  // 10-1. 24문항 제출 뒤에는 새 24개 답이 저장되고 옛 원본은 더 보존되지 않는다
  const env = createMockEnv();
  env.store.set("jpjg_v1_state", JSON.stringify({
    schemaVersion: 1,
    engineVersion: "v2.1-termlong",
    savedAt: "2026-11-29T00:00:00.000Z",
    consent: { save: true, birthInput: false },
    saju: null,
    tci: { answers: Array(12).fill(3), scores: { "새로움 추구": { score: 3, label: "보통" } } },
    mbti: null
  }));
  assert.equal(env.ctx.jpjgRestore(), true);
  const newTciState = { "새로움 추구": { score: 4, label: "높음", rawAvg: 4.2 } };
  env.ctx.v2State.tci = newTciState;
  for (let i = 0; i < 24; i++) env.radios.set("tciq" + i, (i % 5) + 1);
  assert.equal(env.ctx.jpjgSave("tci"), true);
  let parsed = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.equal(parsed.tci.answers.length, 24, "24문항 제출 뒤에는 새 24개 답이 저장된다");
  assert.deepEqual(parsed.tci.answers, Array.from({ length: 24 }, (_, i) => (i % 5) + 1));
  assert.deepEqual(parsed.tci.scores, { "새로움 추구": { score: 4, label: "높음" } }, "새 점수가 저장된다");
  // 새 세대로 교체된 뒤 상태가 비면 옛 12문항이 되살아나지 않는다
  env.ctx.v2State.tci = null;
  for (let i = 0; i < 24; i++) env.radios.delete("tciq" + i);
  assert.equal(env.ctx.jpjgSave("mbti"), true);
  parsed = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.equal(parsed.tci, null, "24문항 제출 뒤에는 옛 12문항 원본이 더 이상 붙지 않는다");

  // 10-2. 자기보고(TCI) 기록 삭제 뒤에는 되살아나지 않는다
  const env2 = createMockEnv();
  env2.store.set("jpjg_v1_state", JSON.stringify({
    schemaVersion: 1,
    engineVersion: "v2.1-termlong",
    savedAt: "2026-11-29T00:00:00.000Z",
    consent: { save: true, birthInput: false },
    saju: null,
    tci: { answers: Array(12).fill(2), scores: { "새로움 추구": { score: 2, label: "낮음" } } },
    mbti: null
  }));
  assert.equal(env2.ctx.jpjgRestore(), true);
  Object.assign(env2.ctx.v2State, makeSampleState());
  env2.ctx.v2State.tci = null;
  env2.ctx.jpjgClearEngine("tci");
  assert.equal(env2.ctx.jpjgSave("mbti"), true);
  parsed = JSON.parse(env2.store.get("jpjg_v1_state"));
  assert.equal(parsed.tci, null, "자기보고 기록 삭제 뒤 저장에 옛 tci가 되살아나지 않는다");
  assert.equal(env2.ctx.jpjgRestore(), true);
  assert.ok(!Array.isArray(env2.legacyRenders[env2.legacyRenders.length - 1]), "재복원 때도 이전 12문항 결과가 나오지 않는다");

  // 10-3. 전체 기록 삭제 뒤에는 되살아나지 않는다
  const env3 = createMockEnv();
  env3.store.set("jpjg_v1_state", JSON.stringify({
    schemaVersion: 1,
    engineVersion: "v2.1-termlong",
    savedAt: "2026-11-29T00:00:00.000Z",
    consent: { save: true, birthInput: false },
    saju: null,
    tci: { answers: Array(12).fill(4), scores: { "새로움 추구": { score: 4, label: "높음" } } },
    mbti: null
  }));
  assert.equal(env3.ctx.jpjgRestore(), true);
  Object.assign(env3.ctx.v2State, makeSampleState());
  env3.ctx.v2State.tci = null;
  env3.ctx.jpjgClearAll();
  env3.elements.get("jpjgConsentSave").checked = true;
  env3.ctx.v2State.mbti = makeSampleState().mbti;
  assert.equal(env3.ctx.jpjgSave("mbti"), true);
  parsed = JSON.parse(env3.store.get("jpjg_v1_state"));
  assert.equal(parsed.tci, null, "전체 기록 삭제 뒤 저장에 옛 tci가 되살아나지 않는다");
}

// 11. (나) 동점 축 저장 요약은 dominant 글자 대신 '-'를 표시한다
{
  const env = createMockEnv();
  const tieAxis = (dominant) => ({
    dominant,
    leftRatio: 50,
    rightRatio: 50,
    confidence: "보통",
    isLack: true,
    isTie: true
  });
  env.store.set("jpjg_v1_state", JSON.stringify({
    schemaVersion: 1,
    engineVersion: "v2.1-termlong",
    savedAt: "2026-11-29T00:00:00.000Z",
    consent: { save: true, birthInput: false },
    saju: null,
    tci: null,
    mbti: {
      mbtiType: "판단 보류",
      isLack: true,
      tieOnly: true,
      axes: {
        EI: tieAxis("E"),
        SN: tieAxis("S"),
        TF: tieAxis("T"),
        JP: tieAxis("J")
      }
    }
  }));
  assert.equal(env.ctx.jpjgRestore(), true);
  const text = env.elements.get("jpjgRestoredMbti").textContent;
  for (const key of ["EI", "SN", "TF", "JP"]) {
    assert.ok(text.includes(key + ": - ("), `${key} 동점 축 요약은 '-'를 쓴다`);
    assert.doesNotMatch(text, new RegExp(key + ": [EISNTFJP] \\("), `${key} 동점 축에 한쪽 글자 판정이 앞에 붙지 않는다`);
  }
  assert.ok(!text.includes("50% / 50%"), "보류 축에는 비율을 표시하지 않는다");
  assert.ok(!text.includes("신뢰도"), "확신도는 저장하되 화면에는 표시하지 않는다");
  assert.equal((text.match(/판단 보류/g) || []).length, 1, "전체 유형이 보류로 표시된다");
  for (const key of ["EI", "SN", "TF", "JP"]) assert.equal(text.split("\n").find(line => line.startsWith(key + ":")), key + ": - (동점 보류)");
  assert.equal((text.match(/동점/g) || []).length, 4, "옛 저장분의 isTie로 동점 꼬리표를 표시한다");
}

// 12. (다) 전체 삭제·동의 해제 뒤에도 옛 12문항 결과가 화면에 남지 않는다
{
  const seedTci = { answers: Array(12).fill(3), scores: { "새로움 추구": { score: 3, label: "보통" } } };
  const seedRecord = () => JSON.stringify({
    schemaVersion: 1,
    engineVersion: "v2.1-termlong",
    savedAt: "2026-11-29T00:00:00.000Z",
    consent: { save: true, birthInput: false },
    saju: null,
    tci: seedTci,
    mbti: null
  });

  // 경로 1: 「분석 기록 전체 삭제」 버튼(jpjgClearAll())
  const env = createMockEnv();
  env.store.set("jpjg_v1_state", seedRecord());
  assert.equal(env.ctx.jpjgRestore(), true);
  assert.match(env.tciLegacyBox.innerHTML, /이전 12문항 결과/, "삭제 전에는 이전 12문항 결과가 보인다");
  env.ctx.jpjgClearAll();
  assert.equal(env.tciLegacyBox.innerHTML, "", "전체 삭제 뒤 tciLegacyResult 내용이 빈다");
  assert.equal(env.legacyRenders[env.legacyRenders.length - 1], null, "전체 삭제가 렌더 클리어(null)를 부른다");
  env.ctx.renderLegacyTciResult(seedTci.answers);
  assert.match(env.tciLegacyBox.innerHTML, /이전 12문항 결과/, "초기화 뒤 실제 렌더가 다시 표시한다");

  // 경로 2: 저장 동의 해제(저장소·복원 캐시만 지우고 현재 화면 분석은 유지)
  const env2 = createMockEnv();
  env2.store.set("jpjg_v1_state", seedRecord());
  assert.equal(env2.ctx.jpjgRestore(), true);
  assert.match(env2.tciLegacyBox.innerHTML, /이전 12문항 결과/);
  Object.assign(env2.ctx.v2State, makeSampleState());
  env2.elements.get("rawChatInput").value = "현재 화면 대화";
  env2.elements.get("sajuResult").innerHTML = "현재 화면 명식";
  const saveEl = env2.elements.get("jpjgConsentSave");
  saveEl.checked = false;
  saveEl.dispatch("change");
  assert.equal(env2.tciLegacyBox.innerHTML, "", "저장 동의 해제 뒤에도 tciLegacyResult 내용이 빈다");
  assert.equal(env2.legacyRenders[env2.legacyRenders.length - 1], null, "동의 해제도 같은 렌더 클리어를 탄다");
  assert.equal(env2.store.get("jpjg_v1_state"), undefined);
  assert.match(env2.elements.get("jpjgStatus").textContent, /현재 화면 결과는 유지됩니다/, "동의 해제 상태가 화면 결과 유지 사실을 안내한다");
  assert.equal(env2.elements.get("rawChatInput").value, "현재 화면 대화", "동의 해제는 현재 입력을 지우지 않는다");
  assert.equal(env2.elements.get("sajuResult").innerHTML, "현재 화면 명식", "동의 해제는 현재 렌더 결과를 지우지 않는다");
  assert.equal(env2.ctx.v2State.mbti.mbtiType, "INTJ", "동의 해제는 현재 분석 메모리를 유지한다");
}

// 12-1. 전체 삭제는 저장소뿐 아니라 화면 입력·렌더 결과·메모리 상태를 같은 클릭에서 모두 비운다.
{
  const env = createMockEnv();
  Object.assign(env.ctx.v2State, makeSampleState(), { tciAnswers: Array(24).fill(4) });
  env.elements.get("rawChatInput").value = "민감한 대화 원문";
  env.elements.get("chatFileInput").value = "chat.txt";
  env.elements.get("speakerSelect").value = "실명화자";
  env.elements.get("v2BirthDate").value = "2000-03-15";
  env.elements.get("v2BirthTime").value = "23:30";
  env.elements.get("v2Gender").value = "M";
  env.elements.get("v2NoTime").checked = true;
  env.elements.get("v2BirthLon").value = "126.98";
  env.elements.get("v2DayBoundary").value = "zi23";
  env.elements.get("jpjgConsentSave").checked = true;
  env.elements.get("jpjgConsentBirth").checked = true;
  for (const id of ["sajuResult", "daewunResult", "tciResult", "fusionBox", "jegalReportBox", "deepAnalysisFreeBox", "quoteCardsGrid", "maskedChatPreview"]) {
    env.elements.get(id).innerHTML = "이전 분석 결과";
  }
  for (const id of ["reportSection", "deepAnalysisSection", "maskedPreviewWrapper"]) {
    env.elements.get(id).style.display = "block";
  }
  env.tciInputs.forEach(input => { input.checked = true; });

  env.elements.get("jpjgClearAll").dispatch("click");
  for (const key of ["saju", "daewun", "birthY", "tci", "tciAnswers", "mbti"]) {
    assert.equal(env.ctx.v2State[key], null, `전체 삭제 뒤 ${key} 메모리 상태가 비어야 한다`);
  }
  for (const id of ["rawChatInput", "chatFileInput", "speakerSelect", "v2BirthDate", "v2BirthTime", "v2Gender", "v2BirthLon"]) {
    assert.equal(env.elements.get(id).value, "", `전체 삭제 뒤 ${id} 입력이 비어야 한다`);
  }
  assert.equal(env.elements.get("v2NoTime").checked, false);
  assert.equal(env.elements.get("v2DayBoundary").value, "midnight");
  assert.ok(env.tciInputs.every(input => input.checked === false), "전체 삭제 뒤 모든 설문 응답이 해제되어야 한다");
  for (const id of ["sajuResult", "daewunResult", "tciResult", "fusionBox", "jegalReportBox", "deepAnalysisFreeBox", "quoteCardsGrid", "maskedChatPreview"]) {
    assert.equal(env.elements.get(id).innerHTML, "", `전체 삭제 뒤 ${id} 렌더 결과가 비어야 한다`);
  }
  for (const id of ["reportSection", "deepAnalysisSection", "maskedPreviewWrapper"]) {
    assert.equal(env.elements.get(id).style.display, "none", `전체 삭제 뒤 ${id}가 숨겨져야 한다`);
  }
  assert.equal(env.elements.get("jpjgConsentSave").checked, false);
  assert.equal(env.elements.get("jpjgConsentBirth").checked, false);
  assert.equal(env.elements.get("jpjgConsentBirth").disabled, true);
}


// 13. 사유가 있는 저장분과 사유 없는 옛 저장분을 추측 없이 복원한다.
{
  const env = createMockEnv();
  const state = makeSampleState();
  state.mbti.isLack = true;
  state.mbti.axisEI = { dominant: 'E', leftRatio: 50, rightRatio: 50, confidence: 25, isLack: true, isTie: false, holdReason: 'tooFewMessages' };
  state.mbti.axisSN = { dominant: 'S', leftRatio: 50, rightRatio: 50, confidence: 25, isLack: true, isTie: false, holdReason: 'noEvidence' };
  state.mbti.axisTF = { dominant: 'T', leftRatio: 50, rightRatio: 50, confidence: 25, isLack: true, isTie: true, holdReason: 'tie' };
  state.mbti.axisJP = { dominant: 'J', leftRatio: 75, rightRatio: 25, confidence: 60, isLack: false, isTie: false, holdReason: null };
  Object.assign(env.ctx.v2State, state);
  env.elements.get('jpjgConsentSave').checked = true;
  assert.equal(env.ctx.jpjgSave('mbti'), true);
  const saved = JSON.parse(env.store.get('jpjg_v1_state')).mbti;
  assert.equal(saved.axes.EI.holdReason, 'tooFewMessages');
  assert.equal(saved.axes.SN.holdReason, 'noEvidence');
  assert.equal(saved.axes.TF.holdReason, 'tie');
  assert.equal(saved.axes.JP.holdReason, null);
  assert.equal(saved.axes.EI.confidence, 25, 'confidence 저장값은 유지한다');
  assert.equal(env.ctx.jpjgRestore(), true);
  const lines = env.elements.get('jpjgRestoredMbti').textContent.split('\n');
  assert.ok(lines[0].includes('저장된 대화 분석 요약 (대화 원문은 저장되지 않음)'));
  assert.ok(lines.find(x => x.startsWith('EI:')).includes('판단 보류 (메시지 부족)'));
  assert.ok(lines.find(x => x.startsWith('SN:')).includes('판단 보류 (근거 문장 없음)'));
  assert.equal(lines.find(x => x.startsWith('TF:')), 'TF: - (동점 보류)');
  assert.ok(lines.find(x => x.startsWith('JP:')).includes('75% / 25%'), '정상 축은 비율을 유지한다');
  for (const line of lines.filter(x => /^(EI|SN|TF):/.test(x))) assert.ok(!line.includes('%'));
  assert.ok(!lines.join('\n').includes('신뢰도'));

  delete saved.axes.EI.holdReason;
  saved.axes.EI.isTie = false;
  delete saved.axes.TF.holdReason;
  env.ctx.jpjgRenderRestoredMbti(saved);
  const legacy = env.elements.get('jpjgRestoredMbti').textContent.split('\n');
  assert.equal(legacy.find(x => x.startsWith('EI:')), 'EI: - (판단 보류)', '이유 없는 옛 보류는 이유를 추정하지 않는다');
  assert.ok(legacy.find(x => x.startsWith('TF:')).includes('동점'), '옛 isTie는 동점으로 표시한다');
}

// 14. 사주 선택 항목(출생지 경도·날짜 경계)의 저장·복원·옛 저장분 기본값·삭제
{
  // 14-1. 출생 정보 저장에 동의한 경우에만 두 값이 저장된다
  const env = createMockEnv();
  Object.assign(env.ctx.v2State, makeSampleState());
  env.elements.get("v2BirthDate").value = "2000-03-15";
  env.elements.get("v2BirthLon").value = "126.98";
  env.elements.get("v2DayBoundary").value = "zi23";
  env.elements.get("jpjgConsentSave").checked = true;
  assert.equal(env.ctx.jpjgSave(), true);
  let parsed = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.equal(parsed.saju, null, "출생 정보 저장 미동의 시 사주 결과와 선택 값도 저장하지 않는다");
  assert.ok(!env.store.get("jpjg_v1_state").includes("birthLongitude"));

  env.elements.get("jpjgConsentBirth").checked = true;
  assert.equal(env.ctx.jpjgSave(), true);
  parsed = JSON.parse(env.store.get("jpjg_v1_state"));
  assert.equal(parsed.saju.input.birthLongitude, "126.98", "동의한 경우 경도를 문자열로 저장한다");
  assert.equal(parsed.saju.input.dayBoundary, "zi23", "동의한 경우 날짜 경계 선택을 저장한다");

  // 14-2. 복원 때 두 값을 계산 전 입력에 채운다
  const env2 = createMockEnv();
  env2.store.set("jpjg_v1_state", JSON.stringify({
    schemaVersion: 1,
    engineVersion: "v2.1-termlong",
    savedAt: "2026-11-29T00:00:00.000Z",
    consent: { save: true, birthInput: true },
    saju: { input: { birthDate: "2001-01-01", birthTime: "00:10", noTime: false, gender: "M", birthLongitude: "126.98", dayBoundary: "zi23" } },
    tci: null,
    mbti: null
  }));
  assert.equal(env2.ctx.jpjgRestore(), true);
  assert.equal(env2.elements.get("v2BirthLon").value, "126.98", "복원 때 경도 입력을 채운다");
  assert.equal(env2.elements.get("v2DayBoundary").value, "zi23", "복원 때 날짜 경계 선택을 채운다");

  // 14-3. 두 값이 없는 옛 저장분은 기본값(빈 값·midnight)이고 이상한 값은 midnight으로 정규화한다
  const env3 = createMockEnv();
  env3.store.set("jpjg_v1_state", JSON.stringify({
    schemaVersion: 1,
    engineVersion: "v2.1-termlong",
    savedAt: "2026-11-29T00:00:00.000Z",
    consent: { save: true, birthInput: true },
    saju: { input: { birthDate: "1999-02-04", birthTime: "16:02", noTime: false, gender: "M", dayBoundary: "weird" } },
    tci: null,
    mbti: null
  }));
  assert.equal(env3.ctx.jpjgRestore(), true);
  assert.equal(env3.elements.get("v2BirthLon").value, "", "옛 저장분 경도는 빈 값(보정 안 함)이 기본값이다");
  assert.equal(env3.elements.get("v2DayBoundary").value, "midnight", "옛 저장분과 이상한 값은 midnight이 기본값이다");

  // 14-4. 전체 삭제 뒤 두 값은 저장분에서 사라지고 입력은 기본값(빈 값·midnight)으로 돌아간다
  env3.ctx.jpjgClearAll();
  assert.equal(env3.store.get("jpjg_v1_state"), undefined);
  assert.equal(env3.elements.get("v2BirthLon").value, "", "삭제 뒤 경도는 빈다");
  assert.equal(env3.elements.get("v2DayBoundary").value, "midnight", "삭제 뒤 날짜 경계는 midnight이다");

  // 14-5. 사주 기록만 삭제한 뒤에도 저장분에 두 값이 남지 않는다
  const env4 = createMockEnv();
  Object.assign(env4.ctx.v2State, makeSampleState());
  env4.elements.get("v2BirthDate").value = "2000-03-15";
  env4.elements.get("v2BirthLon").value = "126.98";
  env4.elements.get("v2DayBoundary").value = "zi23";
  env4.elements.get("jpjgConsentSave").checked = true;
  env4.elements.get("jpjgConsentBirth").checked = true;
  assert.equal(env4.ctx.jpjgSave(), true);
  env4.ctx.jpjgClearEngine("saju");
  parsed = JSON.parse(env4.store.get("jpjg_v1_state"));
  assert.equal(parsed.saju, null);
  assert.ok(!env4.store.get("jpjg_v1_state").includes("birthLongitude"), "사주 삭제 뒤 저장분에 경도 값이 남지 않는다");
}

// 15. 실제 사주 계산 선택값은 출생 정보 저장 동의와 관계없이 요약에서 제외한다.
{
  const env = createMockEnv();
  const calcStart = html.indexOf("    const GAN = [");
  const calcEnd = html.indexOf("    const btnCalcSaju =", calcStart);
  assert.ok(calcStart !== -1 && calcEnd > calcStart, "페이지의 사주 계산 구간이 있어야 한다");
  vm.runInContext(html.slice(calcStart, calcEnd), env.ctx);

  const state = {
    saju: env.ctx.sajuSummary(env.ctx.calcPillars(2000, 3, 15, 23, false, 30, {
      longitude: 126.98,
      dayBoundary: "zi23"
    }))
  };
  const options = state.saju.pillars.options;
  assert.equal(options.longitude, 126.98);
  assert.equal(options.dayBoundary, "zi23");
  assert.equal(typeof options.calcHour, "number");
  assert.equal(options.offsetMinutes, -32);
  const original = JSON.stringify(state);
  const extra = {
    birthInput: {
      birthDate: "2000-03-15", birthTime: "23:30", noTime: false, gender: "M",
      birthLongitude: "126.98", dayBoundary: "zi23"
    }
  };

  const withoutBirth = env.ctx.jpjgSerialize(state, { save: true, birthInput: false }, extra);
  const withoutBirthJson = JSON.stringify(withoutBirth);
  for (const forbidden of ["options", "birthLongitude", "calcHour", "offsetMinutes", "126.98", "zi23"]) {
    assert.ok(!withoutBirthJson.includes(forbidden), `출생 정보 미동의 저장분에 ${forbidden}이 없어야 한다`);
  }
  assert.equal(withoutBirth.saju, null, "출생·사주 전용 동의가 없으면 사주 요약 전체를 제외한다");
  assert.strictEqual(state.saju.pillars.options, options, "직렬화가 원본 options를 지우거나 교체하지 않는다");
  assert.equal(JSON.stringify(state), original, "출생 정보 미동의 직렬화 뒤 원본 상태가 유지된다");

  const withBirth = env.ctx.jpjgSerialize(state, { save: true, birthInput: true }, extra);
  assert.equal(withBirth.saju.input.birthLongitude, "126.98");
  assert.equal(withBirth.saju.input.dayBoundary, "zi23");
  assert.ok(!Object.hasOwn(withBirth.saju.summary.pillars, "options"), "출생 정보 동의 시에도 요약에 options가 없어야 한다");
  assert.strictEqual(state.saju.pillars.options, options, "출생 정보 동의 직렬화 뒤에도 원본 options가 유지된다");
  assert.equal(JSON.stringify(state), original, "출생 정보 동의 직렬화 뒤 원본 상태가 유지된다");
}

console.log("ALL STORAGE REGRESSION TESTS PASSED");
