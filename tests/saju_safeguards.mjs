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
    insertAdjacentHTML(position, text) { this.innerHTML += text; },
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

// ===================== 사주 선택 항목(출생지 경도 보정·23시 일자 경계) =====================
// 화면에서 보이던 원문과 렌더된 속성을 각각 비교한다.
const sajuCopy = call('SAJU_OPTION_COPY');
assert.equal(Object.keys(sajuCopy).length, 12, 'SAJU_OPTION_COPY는 12건이어야 합니다');
for (const [key, value] of Object.entries(sajuCopy)) {
  assert.ok(html.includes(value), `SAJU_OPTION_COPY.${key} 문장이 index.html에 글자 그대로 있어야 합니다`);
}
const expected = {
  lonLabel: '출생지 경도 보정 (선택)',
  lonPlaceholder: '예: 126.98 (서울 근처)',
  lonHelp: '비워 두면 보정하지 않습니다. 동경 124~132도만 입력할 수 있고 해외 출생은 지원하지 않습니다. 한국 표준시 기준선인 동경 135도에서 1도 차이마다 4분씩 계산용 시각을 옮기며, 날짜 경계와 일주, 시주에만 적용합니다. 연주, 월주, 절입 전후 15분 계산 보류, 대운수는 바뀌지 않고 균시차는 적용하지 않아 진태양시가 아닙니다.',
  boundaryLabel: '날짜가 바뀌는 시각',
  boundaryMidnight: '0시 (기본값)',
  boundaryZi23: '23시',
  boundaryHelp: '23시를 고르면 계산용 시각이 23시대인 출생은 다음 날의 일주를 쓰고 시주의 천간도 다음 날 일주를 따릅니다. 자시(23시~1시) 출생의 일주는 유파에 따라 다르며, 이 앱은 0시와 23시 두 방식만 제공하고 야자시·조자시를 나누지 않습니다. 어느 방식이 맞는지는 이 앱이 정하지 않습니다.'
};
call('renderSajuOptionCopy()');
const targets = {
  sajuLonLabel: 'lonLabel', sajuLonHelp: 'lonHelp',
  sajuBoundaryLabel: 'boundaryLabel', sajuBoundaryMidnight: 'boundaryMidnight',
  sajuBoundaryZi23: 'boundaryZi23', sajuBoundaryHelp: 'boundaryHelp'
};
const inputHtml = html.slice(html.indexOf('id="sajuLonLabel"'), html.indexOf('id="btnCalcSaju"'));
for (const [key, value] of Object.entries(expected)) {
  assert.equal(sajuCopy[key], value, key);
  assert.ok(!inputHtml.includes(value), `입력부에 ${key} 사본이 없어야 합니다`);
}
for (const [id, key] of Object.entries(targets)) assert.equal(domElements.get(id).textContent, expected[key], id);
assert.equal(domElements.get('v2BirthLon').placeholder, expected.lonPlaceholder);
assert.equal(domElements.get('v2BirthLon').ariaLabel, expected.lonLabel);
assert.equal(domElements.get('v2DayBoundary').ariaLabel, expected.boundaryLabel);
assert.match(html, /id="v2BirthLon"/);
assert.match(html, /inputmode="decimal"/);
assert.match(html, /id="v2DayBoundary"/);
assert.match(html, /<option id="sajuBoundaryMidnight" value="midnight"><\/option>/);
assert.match(html, /<option id="sajuBoundaryZi23" value="zi23"><\/option>/);
console.log('PASS: SAJU_OPTION_COPY 12건과 입력부 렌더링 확인');

// 정답표 — 기대값은 WO decisions_made의 표를 그대로 쓴다(코드 출력에서 만들지 않는다).
const LON = { longitude: 126.98, offsetMinutes: -32, dayBoundary: "midnight" };
const LON_ZI = { longitude: 126.98, offsetMinutes: -32, dayBoundary: "zi23" };
const ZI = { longitude: null, offsetMinutes: 0, dayBoundary: "zi23" };
const OPTION_TABLE = [
  [[2000, 3, 15, 23, 30], null, "壬申", "庚子"],
  [[2000, 3, 15, 23, 30], ZI, "癸酉", "壬子"],
  [[2000, 3, 15, 23, 30], LON, "壬申", "辛亥"],
  [[2000, 3, 15, 23, 30], LON_ZI, "壬申", "辛亥"],
  [[2000, 3, 15, 0, 30], null, "壬申", "庚子"],
  [[2000, 3, 15, 0, 30], ZI, "壬申", "庚子"],
  [[2000, 3, 15, 0, 30], LON, "辛未", "戊子"],
  [[2000, 3, 15, 0, 30], LON_ZI, "壬申", "庚子"],
  [[2000, 3, 16, 0, 20], null, "癸酉", "壬子"],
  [[2000, 3, 16, 0, 20], LON, "壬申", "庚子"],
  [[2000, 3, 16, 0, 20], LON_ZI, "癸酉", "壬子"],
  [[2001, 1, 1, 0, 10], LON, "癸亥", "壬子"],
  [[2001, 1, 1, 0, 10], ZI, "甲子", "甲子"],
  [[2001, 3, 1, 0, 10], LON, "壬戌", "庚子"],
  [[2001, 3, 1, 0, 10], ZI, "癸亥", "壬子"],
  [[2000, 12, 31, 23, 30], LON, "癸亥", "癸亥"],
  [[2000, 12, 31, 23, 30], ZI, "甲子", "甲子"]
];
for (const [[y, m, d, hh, mm], opts, dayGz, hourGz] of OPTION_TABLE) {
  const p = opts ? sandbox.calcPillars(y, m, d, hh, false, mm, opts) : sandbox.calcPillars(y, m, d, hh, false, mm);
  const label = `${y}-${m}-${d} ${hh}:${mm} ${opts ? JSON.stringify(opts) : '선택 없음'}`;
  assert.equal(p.day.gan + p.day.ji, dayGz, `정답표 일주(${label}): ${p.day.gan}${p.day.ji} ≠ ${dayGz}`);
  assert.equal(p.hour.gan + p.hour.ji, hourGz, `정답표 시주(${label}): ${p.hour.gan}${p.hour.ji} ≠ ${hourGz}`);
}
console.log('PASS: 정답표 17건 일주·시주 일치');

// 기본 호출은 options 속성 없이 지금 구조 그대로고, 기본값이 아닐 때만 options가 붙는다.
const pDefault = sandbox.calcPillars(2000, 3, 15, 23, false, 30);
assert.ok(!("options" in pDefault), '선택 없음 계산에는 options 속성이 없어야 합니다');
assert.deepEqual(Object.keys(pDefault), ["year", "month", "day", "hour", "ruleVersion"]);
const pZi = sandbox.calcPillars(2000, 3, 15, 23, false, 30, ZI);
assert.deepEqual(pZi.options, { longitude: null, offsetMinutes: 0, dayBoundary: "zi23", calcHour: 23.5 });
const pLon = sandbox.calcPillars(2000, 3, 15, 23, false, 30, LON);
assert.deepEqual(pLon.options, { longitude: 126.98, offsetMinutes: -32, dayBoundary: "midnight", calcHour: (23 * 60 + 30 - 32) / 60 });
// 시간 모름이면 두 선택을 모두 무시한다.
const pUnknown0 = sandbox.calcPillars(2000, 3, 15, null, true, 0);
const pUnknownOpt = sandbox.calcPillars(2000, 3, 15, null, true, 0, LON_ZI);
assert.ok(!("options" in pUnknownOpt), '시간 모름 계산에는 options 속성이 없어야 합니다');
assert.equal(JSON.stringify(pUnknownOpt), JSON.stringify(pUnknown0), '시간 모름이면 두 선택을 무시한다');
console.log('PASS: options 속성 붙임 규칙·시간 모름 무시');

// 절입 비교는 보정 전 KST 시각 — 절입 40분 뒤 출생은 -32분 보정해도(절입 8분 뒤가 되지만) 계산되고 연주·월주는 같다.
const t2024 = sandbox.findTermKST(2024, 2);
const after40 = new Date(Date.UTC(2024, 1, t2024.day, t2024.hour, t2024.minute + 40));
const [ay, am, ad, ah, amm] = [after40.getUTCFullYear(), after40.getUTCMonth() + 1, after40.getUTCDate(), after40.getUTCHours(), after40.getUTCMinutes()];
const pPlain40 = sandbox.calcPillars(ay, am, ad, ah, false, amm);
const pLon40 = sandbox.calcPillars(ay, am, ad, ah, false, amm, LON);
assert.equal(pPlain40.year.gz, pLon40.year.gz, '절입 40분 뒤 연주는 경도 보정으로 바뀌지 않습니다');
assert.equal(pPlain40.month.gz, pLon40.month.gz, '절입 40분 뒤 월주는 경도 보정으로 바뀌지 않습니다');
// 보류 구간(절입 10분 뒤)은 선택과 무관하게 보류한다.
const near10 = new Date(Date.UTC(2024, 1, t2024.day, t2024.hour, t2024.minute + 10));
assert.throws(
  () => sandbox.calcPillars(near10.getUTCFullYear(), near10.getUTCMonth() + 1, near10.getUTCDate(), near10.getUTCHours(), false, near10.getUTCMinutes(), LON),
  /15분/, '보류 구간 시각은 경도 보정이 있어도 보류해야 합니다'
);
// 2001-03-01 00:10 — 월주와 대운은 경도 보정과 무관하다.
const pMon0 = sandbox.calcPillars(2001, 3, 1, 0, false, 10);
const pMonL = sandbox.calcPillars(2001, 3, 1, 0, false, 10, LON);
assert.equal(pMon0.month.gz, pMonL.month.gz, '2001-03-01 00:10 월주는 경도 보정으로 바뀌지 않습니다');
assert.equal(JSON.stringify(sandbox.calcDaewun(pMonL, 2001, 3, 1, "M", 0, 10)), JSON.stringify(sandbox.calcDaewun(pMon0, 2001, 3, 1, "M", 0, 10)), '대운수·대운 목록은 경도 보정으로 바뀌지 않습니다');
console.log('PASS: 절입 40분 뒤 계산·보류 구간 보류·월주·대운 불변');

// 경도 입력 검증 — 범위 밖·비숫자는 거부하고 경계값 124·132와 빈 값은 허용한다.
const lonCases = [["124", true, -44], ["132", true, -12], ["126.98", true, -32], ["120", false], ["133", false], ["abc", false], ["", true, 0]];
for (const [input, ok, offset] of lonCases) {
  domElements.get('v2BirthLon').value = input;
  const r = call('readSajuCalcOptions()');
  assert.equal(r.error !== "", !ok, `경도 입력 ${JSON.stringify(input)} 판정`);
  if (ok) assert.equal(r.offsetMinutes, offset, `경도 입력 ${JSON.stringify(input)} 보정 분`);
}
domElements.get('v2BirthLon').value = "";
// 경도가 범위 밖이면 alert을 내고 명식을 계산하지 않는다.
const alertCalls = [];
sandbox.alert = (msg) => { alertCalls.push(String(msg)); };
domElements.get('v2BirthDate').value = '2000-03-15';
domElements.get('v2BirthTime').value = '23:30';
domElements.get('v2NoTime').checked = false;
domElements.get('v2BirthLon').value = '999';
call('v2State.saju = null');
assert.equal(call('calcSajuFromInputs()'), false, '경도 범위 밖이면 명식을 계산하지 않습니다');
assert.equal(alertCalls.at(-1), call('SAJU_OPTION_COPY.lonRangeError'), '범위 밖 경도는 lonRangeError alert을 냅니다');
assert.equal(call('v2State.saju'), null, '거부 경로에서 사주 상태는 비어 있어야 합니다');
// 성별 변경 처리기도 같은 이유로 계산하지 않는다.
const genderChangeOptions = domElements.get('v2Gender').listeners.change.at(-1);
const originalCalcPillars2 = sandbox.calcPillars;
let genderCalcCalled = false;
try {
  call('v2State.saju = {}');
  sandbox.calcPillars = () => { genderCalcCalled = true; return {}; };
  genderChangeOptions();
  assert.equal(genderCalcCalled, false, '경도가 범위 밖이면 성별 변경 처리기도 계산하지 않습니다');
  assert.equal(alertCalls.at(-1), call('SAJU_OPTION_COPY.lonRangeError'));
} finally {
  sandbox.calcPillars = originalCalcPillars2;
}
domElements.get('v2BirthLon').value = "";
console.log('PASS: 경도 범위 밖·비숫자 거부와 계산 중단(본 경로·성별 변경 경로)');

// 기준 문장·자시 안내 — 23시 경계와 경도 보정 문구를 그대로 쓴다.
domElements.get('v2DayBoundary').value = 'zi23';
call(`document.getElementById("sajuResult").innerHTML = ""; renderSaju(calcPillars(2000,3,15,23,false,30,${JSON.stringify(LON_ZI)}))`);
const basisHtml = domElements.get('sajuResult').innerHTML;
assert.ok(basisHtml.includes(sajuCopy.noteBasisZi23), 'zi23 기준 문장이 나옵니다');
assert.ok(basisHtml.includes('출생지 경도 126.98도 기준 -32분 보정을 적용했으며 균시차는 적용하지 않았습니다.'), '경도 보정 문장이 {경도}·{분}을 채워 나옵니다');
call(`document.getElementById("sajuResult").innerHTML = ""; renderSaju(calcPillars(2000,3,15,12,false))`);
assert.ok(domElements.get('sajuResult').innerHTML.includes(sajuCopy.noteBasisMidnight), '기본 기준 문장은 지금 문장 그대로입니다');
assert.ok(!domElements.get('sajuResult').innerHTML.includes('보정을 적용'), '선택 없음 계산에는 경도 보정 문장이 없습니다');
call('renderSaju(calcPillars(2000,3,15,null,true))');
const unknownHourHtml = domElements.get('sajuResult').innerHTML;
assert.ok(unknownHourHtml.includes("명식과 오행 분포를 먼저 확인하세요. 출생 시간을 입력하지 않으면 시주 칸에 '시간 미상'이라고 표시합니다."));
assert.ok(unknownHourHtml.indexOf('saju-pillars') < unknownHourHtml.indexOf('saju-ilgan">일간'));
assert.ok(unknownHourHtml.indexOf('가중 오행 분포') < unknownHourHtml.indexOf('saju-ilgan">일간'));
// 자시 안내: 보정 뒤 계산용 시각이 23시·0시일 때만, zi23이면 ziNoticeZi23.
call(`calcSajuFromInputs()`);
let ziHtml = domElements.get('sajuResult').innerHTML;
assert.ok(ziHtml.includes(sajuCopy.ziNoticeZi23), 'zi23 자시 안내 문장이 나옵니다');
domElements.get('v2DayBoundary').value = 'midnight';
call(`document.getElementById("sajuResult").innerHTML = ""; calcSajuFromInputs()`);
ziHtml = domElements.get('sajuResult').innerHTML;
assert.ok(ziHtml.includes('이 앱은 0시 일자 경계로 계산합니다.'), 'midnight 자시 안내는 지금 문장 그대로입니다');
assert.ok(ziHtml.includes(sajuCopy.noteBasisMidnight));
domElements.get('v2BirthLon').value = '126.98';
call(`document.getElementById("sajuResult").innerHTML = ""; calcSajuFromInputs()`);
ziHtml = domElements.get('sajuResult').innerHTML;
assert.ok(!ziHtml.includes('자시'), '경도 보정으로 22시대가 된 출생에는 자시 안내가 없습니다');
assert.ok(ziHtml.includes('출생지 경도 126.98도 기준 -32분 보정을 적용했으며 균시차는 적용하지 않았습니다.'));
domElements.get('v2BirthLon').value = "";
console.log('PASS: 기준 문장·경도 보정 문장·자시 안내 조건');

// 실제 버튼 → 계산 → 저장 → 복원. 출생정보 동의 여부를 각각 독립적으로 확인한다.
call('jpjgInit()');
for (const birthConsent of [false, true]) {
  mockStorage.clear();
  const el = id => domElements.get(id);
  el('jpjgConsentSave').checked = true;
  el('jpjgConsentBirth').checked = birthConsent;
  el('v2BirthDate').value = '2000-03-15';
  el('v2BirthTime').value = '23:30';
  el('v2NoTime').checked = false;
  el('v2Gender').value = 'M';
  el('v2BirthLon').value = '126.98';
  el('v2DayBoundary').value = 'zi23';
  el('btnCalcSaju').listeners.click[0]();
  assert.equal(call('v2State.saju.pillars.options.offsetMinutes'), -32);
  assert.equal(call('v2State.saju.pillars.options.dayBoundary'), 'zi23');
  const saved = JSON.parse(mockStorage.get('jpjg_v1_state'));
  if (birthConsent) {
    assert.ok(saved.saju);
    assert.equal(saved.saju.input.birthLongitude, '126.98');
    assert.equal(saved.saju.input.dayBoundary, 'zi23');
  } else {
    assert.equal(saved.saju, null, '출생·사주 전용 동의가 없으면 사주 결과 전체를 저장하지 않는다');
    assert.doesNotMatch(JSON.stringify(saved), /birthLongitude|dayBoundary|offsetMinutes|birthY/);
  }
  el('v2BirthLon').value = '';
  el('v2DayBoundary').value = 'midnight';
  assert.equal(call('jpjgRestore()'), true);
  assert.equal(el('v2BirthLon').value, birthConsent ? '126.98' : '');
  assert.equal(el('v2DayBoundary').value, birthConsent ? 'zi23' : 'midnight');
}
console.log('PASS: 실제 사주 버튼·동의별 저장과 복원');

// index.html의 저장 쓰기 함수 전체: saveTheme, savePremiumToken,
// jpjgSave, jpjgClearEngine, savePaywallToken (setItem 호출 전수 확인).
// 대화 분석과 사주·자기보고·동의 저장, 삭제 시 재쓰기도 각각 검사한다.
{
  mockStorage.clear();
  const marker = '비밀표식QZ731문장';
  const speaker = '화자원문QZ731';
  const line = `${speaker}: ${marker} 나는 혼자 생각해요`;
  domElements.get('rawChatInput').value = Array(16).fill(line).join('\n');
  domElements.get('jpjgConsentSave').checked = true;
  sandbox.drawShareCard = () => {};
  call('runAnalysis()');
  assert.ok(call('v2State.mbti'), '실제 대화 분석이 완료되어야 한다');
  const check = label => {
    for (const [key, value] of mockStorage) {
      for (const secret of [marker, speaker, line]) {
        assert.ok(!String(key).includes(secret) && !String(value).includes(secret), `${label}: ${key}에 원문 유출`);
      }
    }
  };
  check('대화 분석');
  for (const engine of ['saju', 'tci', 'mbti']) {
    assert.equal(sandbox.jpjgSave(engine), true);
    check(`jpjgSave ${engine}`);
    assert.equal(sandbox.jpjgClearEngine(engine), true);
    check(`jpjgClearEngine ${engine}`);
  }
  assert.equal(sandbox.jpjgSave(), true);
  check('동의 저장');
  call('savePremiumToken(true); savePaywallToken()');
  check('결제 토큰');
  const themeButton = createMockElement('themeToggle');
  themeButton.setAttribute = () => {};
  const themeScript = html.match(/<script id="themeBoot">([\s\S]*?)<\/script>/)[1];
  vm.runInNewContext(themeScript, {
    window: { localStorage: mockLocalStorage },
    document: { readyState: 'complete', documentElement: { setAttribute() {}, removeAttribute() {} }, getElementById: () => themeButton }
  });
  themeButton.listeners.click[0]();
  check('테마');
}
console.log('PASS: 대화 원문은 모든 저장 쓰기 경로에서 제외');
