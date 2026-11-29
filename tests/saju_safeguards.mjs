import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';

// 1. index.html에서 스크립트 추출 및 순수 로직 샌드박스 평가
const html = fs.readFileSync('index.html', 'utf-8');
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
if (!scriptMatch) {
  throw new Error('index.html 내에서 <script> 태그를 찾을 수 없습니다.');
}

const mockStorage = new Map();
const mockLocalStorage = {
  getItem: (key) => mockStorage.has(key) ? mockStorage.get(key) : null,
  setItem: (key, val) => mockStorage.set(key, String(val)),
  removeItem: (key) => mockStorage.delete(key),
  clear: () => mockStorage.clear()
};

const domElements = new Map();
const createMockElement = (id = '') => {
  const el = {
    id,
    listeners: {},
    addEventListener(type, handler) {
      (this.listeners[type] ||= []).push(handler);
    },
    appendChild: () => {},
    removeChild: () => {},
    style: {},
    classList: { add: () => {}, remove: () => {} },
    value: '',
    textContent: '',
    innerHTML: '',
    scrollIntoView: () => {}
  };
  return el;
};

const sandbox = {
  console,
  document: {
    getElementById: (id) => {
      if (!domElements.has(id)) {
        domElements.set(id, createMockElement(id));
      }
      return domElements.get(id);
    },
    createElement: (tag) => createMockElement(tag),
    body: createMockElement('body')
  },
  localStorage: mockLocalStorage,
  alert: () => {}
};

vm.createContext(sandbox);
vm.runInContext(scriptMatch[1], sandbox);


const call = src => vm.runInContext(src, sandbox);

// 저장된 한국천문연구원 달력자료의 96개 절입과 보류 구간을 대조한다.
const kasiRows = JSON.parse(fs.readFileSync(new URL('./fixtures/kasi_terms_2021_2028.json', import.meta.url), 'utf-8')).rows;
const holdMinutes = call('TERM_HOLD_MINUTES');
assert.equal(holdMinutes, 15);
assert.equal(kasiRows.length, 96);
const kasiMonths = new Set();
const termDifferences = [];
for (const row of kasiRows) {
  assert.ok(Number.isInteger(row.y) && row.y >= 2021 && row.y <= 2028);
  assert.ok(Number.isInteger(row.month) && row.month >= 1 && row.month <= 12);
  const key = `${row.y}-${row.month}`;
  assert.ok(!kasiMonths.has(key), `${key} 기준값이 중복됩니다.`);
  kasiMonths.add(key);
  const kasiTime = Date.UTC(row.y, row.month - 1, row.day, row.hour, row.minute);
  const kasiDate = new Date(kasiTime);
  assert.equal(kasiDate.getUTCDate(), row.day, `${key} 기준 일자`);
  assert.equal(kasiDate.getUTCHours(), row.hour, `${key} 기준 시각`);
  assert.equal(kasiDate.getUTCMinutes(), row.minute, `${key} 기준 분`);
  const term = sandbox.findTermKST(row.y, row.month);
  assert.ok(term, `${key} 앱 절입을 찾아야 합니다.`);
  const termTime = Date.UTC(row.y, term.month - 1, term.day, term.hour, term.minute);
  const difference = (termTime - kasiTime) / 60000;
  termDifferences.push(difference);
  assert.ok(Math.abs(difference) <= holdMinutes, `${key} 절입 차이 ${difference}분이 보류 폭을 넘습니다.`);
  for (const offset of [-1, 1]) {
    const birth = new Date(kasiTime + offset * 60000);
    assert.throws(
      () => sandbox.calcPillars(birth.getUTCFullYear(), birth.getUTCMonth() + 1, birth.getUTCDate(), birth.getUTCHours(), false, birth.getUTCMinutes()),
      new RegExp(`절입 전후 ${holdMinutes}분`),
      `${key} 기준 절입 ${offset}분 출생은 보류해야 합니다.`
    );
  }
}
assert.equal(kasiMonths.size, 96);
assert.deepEqual([Math.min(...termDifferences), Math.max(...termDifferences)], [-13, 9]);
for (const minute of [47, 48]) {
  assert.throws(() => sandbox.calcPillars(2026, 5, 5, 20, false, minute), /절입 전후 15분/, `2026-05-05 20:${minute}은 보류해야 합니다.`);
}
console.log('PASS: KASI 달력자료 96건 차이 -13~+9분, 각 기준 ±1분 및 2026-05-05 20:47·20:48 보류');

// 1999년 입춘을 기준으로 분 단위 보류 경계를 양쪽 모두 확인한다.
const term1999 = sandbox.findTermKST(1999, 2);
const relativeBirth = offset => {
  const date = new Date(Date.UTC(1999, 1, term1999.day, term1999.hour, term1999.minute + offset));
  return [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), date.getUTCHours(), false, date.getUTCMinutes()];
};
for (const offset of [11, 15, -15]) {
  assert.throws(() => sandbox.calcPillars(...relativeBirth(offset)), /15분/, `입춘 ${offset}분은 보류해야 합니다.`);
}
for (const offset of [16, -16]) {
  assert.doesNotThrow(() => sandbox.calcPillars(...relativeBirth(offset)), `입춘 ${offset}분은 계산해야 합니다.`);
}

// 실제 절입을 탐색하면서 지원 연도의 모든 절입 시·분·날짜 범위도 검증한다.
const nearMidnight = { early: null, late: null, supportedEarly: null, supportedLate: null };
let validatedTerms = 0;
for (let year = 1900; year <= 2100; year++) {
  for (let month = 1; month <= 12; month++) {
    const term = sandbox.findTermKST(year, month);
    assert.ok(term, `${year}-${month} 절입을 찾아야 합니다.`);
    if (year >= 1989) {
      const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
      assert.equal(term.month, month, `${year}-${month} 절입 월`);
      assert.ok(Number.isInteger(term.day) && term.day >= 1 && term.day <= daysInMonth, `${year}-${month} 절입 일`);
      assert.ok(Number.isInteger(term.hour) && term.hour >= 0 && term.hour <= 23, `${year}-${month} 절입 시`);
      assert.ok(Number.isInteger(term.minute) && term.minute >= 0 && term.minute <= 59, `${year}-${month} 절입 분`);
      validatedTerms++;
    }
    if (term.hour === 0 && term.minute <= 14 && term.day > 1) {
      nearMidnight.early ||= { year, month, term, neighbor: term.day - 1 };
      if (year >= 1989) nearMidnight.supportedEarly ||= { year, month, term, neighbor: term.day - 1 };
    }
    if (term.hour === 23 && term.minute >= 45 && term.minute <= 59 && term.day < 28) {
      nearMidnight.late ||= { year, month, term, neighbor: term.day + 1 };
      if (year >= 1989) nearMidnight.supportedLate ||= { year, month, term, neighbor: term.day + 1 };
    }
  }
}
assert.equal(validatedTerms, 112 * 12);
for (const [side, example] of Object.entries(nearMidnight)) {
  if (!example) {
    console.log(`실제 자정 인접 사례 없음: ${side}; 합성 절입으로 확인합니다.`);
    continue;
  }
  assert.throws(() => sandbox.calcPillars(example.year, example.month, example.neighbor, null, true), /15분/, `${side} 이웃날은 보류해야 합니다.`);
  console.log(`PASS: 자정 인접 ${side} ${example.year}-${example.month}-${example.term.day} ${example.term.hour}:${String(example.term.minute).padStart(2, '0')}, 이웃날 ${example.neighbor}일 보류`);
}

// 경계 포함과 바로 바깥을 각각 확인한다. 다음 날 00:00도 겹침에 포함된다.
const originalFindTermKST = sandbox.findTermKST;
try {
  for (const [hour, minute, day, held] of [[0, 14, 9, true], [0, 15, 9, false], [23, 45, 11, true], [23, 44, 11, false]]) {
    sandbox.findTermKST = (year, month) => ({ month, day: 10, hour, minute });
    const calculate = () => sandbox.calcPillars(2000, 2, day, null, true);
    if (held) assert.throws(calculate, /15분/);
    else assert.doesNotThrow(calculate);
  }
} finally {
  sandbox.findTermKST = originalFindTermKST;
}

for (const [year, month, hour] of [[1988, 5, 16], [2010, 7, 14]]) {
  const term = sandbox.findTermKST(year, month);
  assert.equal(term.hour, hour, `${year}-${month} 분 반올림 시각`);
  assert.equal(term.minute, 0, `${year}-${month} 분 반올림`);
}

// 23:59:45 절입이 다음 날 00:00으로 반올림되는지 합성 황경으로 확인한다.
const originalLongitude = sandbox.sunApparentLongitude;
try {
  const targetJd = sandbox.jdn(2024, 2, 10) + (14 + 59 / 60 + 45 / 3600 - 12) / 24;
  sandbox.sunApparentLongitude = jd => ((315 + jd - targetJd) % 360 + 360) % 360;
  const rounded = sandbox.findTermKST(2024, 2);
  assert.equal(rounded.day, 11);
  assert.equal(rounded.hour, 0);
  assert.equal(rounded.minute, 0);
} finally {
  sandbox.sunApparentLongitude = originalLongitude;
}
console.log(`PASS: 절입 ±15분, 시간 모름 이웃날, 반올림, ${validatedTerms}개 절입 범위`);

assert.throws(() => call('calcPillars(2024,2,30,12,false)'), /양력/);
assert.throws(() => call('calcPillars(2024,2,1,24,false)'), /시각/);
const t=call('findTermKST(2024,2)');
assert.throws(() => call(`calcPillars(2024,2,${t.day},null,true)`), /입절일/);
assert.throws(() => call(`calcPillars(2024,2,${t.day},${t.hour},false,${t.minute})`), /15분/);
const before=call(`calcPillars(2024,2,${t.day},${t.hour-1},false,${t.minute})`);
const after=call(`calcPillars(2024,2,${t.day},${t.hour+1},false,${t.minute})`);
assert.notEqual(before.year.gz,after.year.gz);
assert.notEqual(before.month.gz,after.month.gz);
const unknown=call('calcPillars(1990,1,1,null,true)');assert.equal(unknown.hour,null);
assert.equal(call('calcDaewun(calcPillars(1990,1,1,null,true),1990,1,1,"M",null,0)'),null);
assert.equal(call('sajuSummary(calcPillars(1990,1,1,12,false)).tenGods[2]'),'일간(기준)');
assert.equal(call('Object.values(sajuSummary(calcPillars(1990,1,1,12,false)).groupCount).reduce((a,b)=>a+b,0)'),3);
assert.match(call('elementCountReading({elCount:{木:2,火:2,土:2,金:1,水:1}})'),/木·火·土.*공동 최다/);
assert.doesNotMatch(call('JSON.stringify(buildJegalReport(sajuSummary(calcPillars(1990,1,1,12,false)),null,null))'),/몸 관리|서로를 뒷받침|가장 발달한/);
assert.match(html,/AI 프롬프트가 아닌/);
console.log('PASS: saju validation, term uncertainty, unknown time, reference stem, ties, non-diagnostic interpretation (13 checks)');
const originalDrawShareCard = sandbox.drawShareCard;
const drawCalls = [];
try {
  sandbox.drawShareCard = (...args) => {
    drawCalls.push({
      args,
      saju: call('v2State.saju'),
      daewun: call('v2State.daewun'),
      birthY: call('v2State.birthY')
    });
  };
  domElements.get('reportSection').style.display = 'block';
  call('lastShareCardArgs=["mbti","metrics","label"]; v2State.saju=sajuSummary(calcPillars(1990,1,1,12,false)); v2State.daewun={old:true}; v2State.birthY=1990; jegalState.sections=[{title:"old"}]; document.getElementById("sajuResult").innerHTML="old"; invalidateBirthResults()');
  assert.equal(call('v2State.saju'),null);
  assert.equal(call('jegalState.sections'),null);
  assert.equal(domElements.get('sajuResult').innerHTML,'');
  assert.equal(domElements.get('reportSection').style.display,'block');
  assert.equal(drawCalls.length,1);
  assert.deepEqual(drawCalls[0].args,['mbti','metrics','label']);
  assert.equal(drawCalls[0].saju,null);
  assert.equal(drawCalls[0].daewun,null);
  assert.equal(drawCalls[0].birthY,null);
  call('lastShareCardArgs=null; invalidateBirthResults()');
  assert.equal(drawCalls.length,1);
} finally {
  sandbox.drawShareCard = originalDrawShareCard;
  call('lastShareCardArgs=null');
}
console.log('PASS: changed birth input invalidates stale chart/report (10 checks)');

// 대운 재계산 경로에도 출생 분을 그대로 전달한다.
const genderChange = domElements.get('v2Gender').listeners.change.at(-1);
const originalCalcPillars = sandbox.calcPillars;
const originalCalcDaewun = sandbox.calcDaewun;
const originalRenderDaewun = sandbox.renderDaewun;
let genderArgs;
try {
  call('v2State.saju = {}');
  domElements.get('v2BirthDate').value = '1999-02-04';
  domElements.get('v2BirthTime').value = '16:02';
  domElements.get('v2NoTime').checked = false;
  sandbox.calcPillars = (...args) => { genderArgs = args; return {}; };
  sandbox.calcDaewun = () => null;
  sandbox.renderDaewun = () => {};
  genderChange();
  assert.deepEqual(genderArgs, [1999, 2, 4, 16, false, 2]);
} finally {
  sandbox.calcPillars = originalCalcPillars;
  sandbox.calcDaewun = originalCalcDaewun;
  sandbox.renderDaewun = originalRenderDaewun;
}
console.log('PASS: 대운 재계산 경로에 출생 분 전달');
