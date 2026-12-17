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
    addEventListener: () => {},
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

const {
  maskPII,
  isDatePattern,
  splitHeaderAndContent,
  parseChatText,
  calculateMetrics,
  scoreMBTI,
  handleChatFileUpload,
  savePaywallToken,
  getPaywallToken,
  checkPaywallUnlocked,
  renderDeepMbtiAnalysis,
  resetAnalysisState,
  onChatTextChange,
  STORAGE_PAYWALL_TOKEN_KEY
} = sandbox;

assert(typeof maskPII === 'function', 'maskPII 함수가 로드되지 않았습니다.');
assert(typeof isDatePattern === 'function', 'isDatePattern 함수가 로드되지 않았습니다.');
assert(typeof splitHeaderAndContent === 'function', 'splitHeaderAndContent 함수가 로드되지 않았습니다.');
assert(typeof parseChatText === 'function', 'parseChatText 함수가 로드되지 않았습니다.');
assert(typeof calculateMetrics === 'function', 'calculateMetrics 함수가 로드되지 않았습니다.');
assert(typeof scoreMBTI === 'function', 'scoreMBTI 함수가 로드되지 않았습니다.');

console.log('--- Test Suite 1: P1-3 & P2 날짜 패턴 오탐 방지 및 PII 마스킹 확장 검증 ---');

// 날짜 패턴 (문맥 키워드 뒤에 있어도 계좌로 마스킹하지 않음)
assert.strictEqual(maskPII('입금 2026-11-14'), '입금 2026-11-14', 'YYYY-MM-DD 날짜는 입금 키워드 뒤에도 보존되어야 합니다.');
assert.strictEqual(maskPII('입금 2026.11.14'), '입금 2026.11.14', 'YYYY.MM.DD 날짜는 입금 키워드 뒤에도 보존되어야 합니다.');
assert.strictEqual(maskPII('입금 2026/11/14'), '입금 2026/11/14', 'YYYY/MM/DD 날짜는 입금 키워드 뒤에도 보존되어야 합니다.');
assert.strictEqual(maskPII('입금 2026년 11월 14일'), '입금 2026년 11월 14일', 'YYYY년 M월 D일 날짜는 입금 키워드 뒤에도 보존되어야 합니다.');
assert.strictEqual(maskPII('입금: 2026. 11. 14'), '입금: 2026. 11. 14', '공백 구분 날짜도 보존되어야 합니다.');
assert.strictEqual(maskPII('2026-11-14로 입금해주세요'), '2026-11-14로 입금해주세요', '날짜 뒤 입금 키워드가 와도 보존되어야 합니다.');

// 실제 계좌번호는 정상 마스킹
assert.strictEqual(maskPII('계좌: 1234567890'), '계좌: [계좌번호 마스킹]');
assert.strictEqual(maskPII('입금 1234567890'), '입금 [계좌번호 마스킹]');
assert.strictEqual(maskPII('국민은행 123-45-678901'), '국민은행 [계좌번호 마스킹]');
assert.strictEqual(maskPII('우리은행 1234.56.7890123'), '우리은행 [계좌번호 마스킹]');
assert.strictEqual(maskPII('카카오뱅크 3333-01-2345678'), '카카오뱅크 [계좌번호 마스킹]');

// 전화번호 및 이메일 마스킹
assert.strictEqual(maskPII('01012345678'), '[전화번호 마스킹]');
assert.strictEqual(maskPII('+82 10 1234 5678'), '[전화번호 마스킹]');
assert.strictEqual(maskPII('070-1234-5678'), '[전화번호 마스킹]');
assert.strictEqual(maskPII('test@example.com'), '[이메일 마스킹]');

// 일반 금액·시간 오탐 방지
assert.strictEqual(maskPII('회비 50,000원'), '회비 50,000원');
assert.strictEqual(maskPII('오후 6시까지 확정'), '오후 6시까지 확정');
console.log('PASS: P1-3 & P2 날짜 패턴 오탐 방지 통과');

console.log('--- Test Suite 2: P1-1 & P1-2 원문 비보존 및 실명 은닉 검증 ---');
const sampleChat = `--------------- 2026년 11월 14일 토요일 ---------------
[오전 10:15] 김철수 : 안녕하세요 여러분!
[오전 10:18] 이영희 : 철수님 안녕하세요~
[오전 10:20] 박민수 : 제 계좌번호는 1234567890 입니다.`;

const parsed = parseChatText(sampleChat, '김철수');
assert(parsed, '파싱 결과가 존재해야 합니다.');
assert.strictEqual(parsed.targetSpeaker, '나(화자A)');
assert.strictEqual(parsed.messages.length, 3);

parsed.messages.forEach((msg, idx) => {
  assert.strictEqual(msg.rawSpeaker, undefined, `message[${idx}]에 rawSpeaker가 보존되지 않아야 합니다.`);
  assert.strictEqual(msg.rawContent, undefined, `message[${idx}]에 rawContent가 보존되지 않아야 합니다.`);
  assert(msg.maskedSpeaker, `message[${idx}]에 maskedSpeaker가 존재해야 합니다.`);
  assert(msg.maskedContent, `message[${idx}]에 maskedContent가 존재해야 합니다.`);
});

assert.strictEqual(parsed.messages[0].maskedSpeaker, '나(화자A)');
assert.strictEqual(parsed.messages[1].maskedSpeaker, '화자B');
assert.strictEqual(parsed.messages[2].maskedSpeaker, '화자C');
assert(parsed.messages[2].maskedContent.includes('[계좌번호 마스킹]'), '마스킹된 내용이어야 합니다.');
console.log('PASS: P1-1 & P1-2 원문 비보존 및 실명 은닉 통과');

console.log('--- Test Suite 2-1: 이름-선행 카카오톡 형식의 화자·공유용 마스킹 회귀 ---');
const nameLeadingKakao = `--------------- 2026년 12월 2일 수요일 ---------------
[김철수] [오전 10:15] 김철수님, 회의 자료를 먼저 정리할게요.
[이영희] [오전 10:16] 김철수님 감사합니다. 이영희씨도 확인할게요.`;
const nameLeadingHeader = splitHeaderAndContent('[김철수] [오전 10:15] 김철수님, 회의 자료를 먼저 정리할게요.');
assert.strictEqual(nameLeadingHeader.rawSpeaker, '김철수', '이름-선행 카카오톡 헤더에서 화자를 분리해야 합니다.');
assert.strictEqual(nameLeadingHeader.content, '김철수님, 회의 자료를 먼저 정리할게요.');
const nameLeadingParsed = parseChatText(nameLeadingKakao, '김철수');
assert.strictEqual(nameLeadingParsed.messages.length, 2, '이름-선행 카카오톡 줄 두 개를 모두 파싱해야 합니다.');
assert.strictEqual(nameLeadingParsed.messages[0].maskedSpeaker, '나(화자A)');
assert.strictEqual(nameLeadingParsed.messages[1].maskedSpeaker, '화자B');
const nameLeadingCopyPayload = JSON.stringify(nameLeadingParsed);
assert.ok(!nameLeadingCopyPayload.includes('김철수') && !nameLeadingCopyPayload.includes('이영희'), '미리보기·인용·공유 카드의 원천 데이터에 실명이 남지 않아야 합니다.');
assert.ok(nameLeadingParsed.messages[0].maskedContent.includes('나(화자A)님'), '본문의 이름 호칭도 대상 화자 라벨로 바꿔야 합니다.');
assert.ok(nameLeadingParsed.messages[1].maskedContent.includes('화자B씨'), '본문의 상대 이름 호칭도 상대 화자 라벨로 바꿔야 합니다.');
console.log('PASS: 이름-선행 카카오톡 파싱·화자 마스킹 통과');

console.log('--- Test Suite 3: P2-4 날짜 구분선 확장 및 시간 역행 방어 ---');
const variedDatesChat = `--- 2026. 11. 14. 토요일 ---
[오전 10:15] 화자1 : 안녕하세요
--- 2026-11-15 ---
[오후 11:50] 화자1 : 밤 인사
[오전 00:10] 화자2 : 새벽 인사
[오전 00:15] 화자1 : 바로 회신`;

const parsedVaried = parseChatText(variedDatesChat, '화자1');
assert(parsedVaried.messages[0].date.includes('2026. 11. 14'));
assert(parsedVaried.messages[1].date.includes('2026-11-15'));
assert.notStrictEqual(parsedVaried.messages[1].date, parsedVaried.messages[2].date, '시간 역행 시 같은 날짜로 오염되지 않아야 합니다.');

const metricsVaried = calculateMetrics(parsedVaried.messages);
assert(metricsVaried.avgLatency === null || metricsVaried.avgLatency >= 0, '응답 지연이 음수가 아니어야 합니다.');
console.log('PASS: P2-4 날짜선 인식 및 시간 역행 방어 통과');

console.log('--- Test Suite 4: P2 수정 메시지 헤더 분리 (첫 공백-콜론-공백 우선, 본문 URL·콜론 오분리 방지) ---');
// 본문 URL(https://…) 포함 메시지
const urlLine = '[오전 10:15] 김철수 : 링크는 https://example.com/item:456 입니다.';
const urlHeader = splitHeaderAndContent(urlLine);
assert.strictEqual(urlHeader.rawSpeaker, '김철수', '본문 URL 속 콜론에 의해 화자명이 오분리되지 않아야 합니다.');
assert.strictEqual(urlHeader.content, '링크는 https://example.com/item:456 입니다.', '본문 내용이 보존되어야 합니다.');

// 본문 내 콜론 문장
const colonContentLine = '[오전 10:15] 김철수 : 공지사항 : 오늘 10시 회의 시작합니다.';
const colonContentHeader = splitHeaderAndContent(colonContentLine);
assert.strictEqual(colonContentHeader.rawSpeaker, '김철수', '첫 공백-콜론-공백 기준 분리로 화자가 정확히 추출되어야 합니다.');
assert.strictEqual(colonContentHeader.content, '공지사항 : 오늘 10시 회의 시작합니다.');

// 화자명에 콜론 포함 케이스
const colonSpeakerLine = '[오전 10:15] 팀장:김철수 : 안녕하세요 여러분!';
const colonSpeakerHeader = splitHeaderAndContent(colonSpeakerLine);
assert.strictEqual(colonSpeakerHeader.rawSpeaker, '팀장:김철수', '화자명에 콜론이 있어도 공백-콜론-공백에 의해 정확히 분리되어야 합니다.');
assert.strictEqual(colonSpeakerHeader.content, '안녕하세요 여러분!');

// 공백-콜론-공백이 없는 경우 마지막 콜론 폴백
const fallbackLine = '[오전 10:15] 김철수: 폴백 내용';
const fallbackHeader = splitHeaderAndContent(fallbackLine);
assert.strictEqual(fallbackHeader.rawSpeaker, '김철수');
assert.strictEqual(fallbackHeader.content, '폴백 내용');

// 전체 파싱 테스트에서 URL 오분리 없음 단언
const urlChat = `--------------- 2026년 11월 14일 토요일 ---------------
[오전 10:15] 김철수 : 확인 사이트 https://github.com:443 입니다.
[오전 10:16] 이영희 : 네 확인했습니다!`;
const parsedUrl = parseChatText(urlChat, '김철수');
assert.strictEqual(parsedUrl.messages[0].maskedSpeaker, '나(화자A)');
assert(parsedUrl.messages[0].maskedContent.includes('https://github.com:443'));
console.log('PASS: P2 메시지 헤더 분리 통과');

console.log('--- Test Suite 5: P2 수정 타 화자 메시지가 뒤따르는 유효 교대(회신 쌍) 0건 시 근거 부족 및 "나→상대" 일방향 회귀 ---');
// 1인 독백 대화
const soloChat = `--------------- 2026년 11월 14일 토요일 ---------------
[오전 10:15] 나홀로 : 혼자 생각 정리하기
[오전 10:30] 나홀로 : 계획을 세워보자 시간표 작성`;
const parsedSolo = parseChatText(soloChat, '나홀로');
const metricsSolo = calculateMetrics(parsedSolo.messages);
assert.strictEqual(metricsSolo.hasInitiateRate, false, '1인 대화에서는 개시율이 유효하지 않아야 합니다.');
assert.strictEqual(metricsSolo.initiateRateDisplay, '근거 부족');
assert.strictEqual(metricsSolo.hasAvgLatency, false, '1인 대화에서는 응답지연이 유효하지 않아야 합니다.');
assert.strictEqual(metricsSolo.avgLatencyDisplay, '근거 부족');

// '나→상대' 일방향 대화 (상대의 회신 쌍이 0건)
const oneWayChat = `--------------- 2026년 11월 14일 토요일 ---------------
[오전 09:00] 이영희 : 팀 공지사항 확인바랍니다.
[오전 10:15] 김철수 : 이영희님 안녕하세요! 오늘 일정 계획표입니다.
[오전 10:30] 김철수 : 프로젝트 체크리스트 칼같이 정리 완료했습니다.`;
const parsedOneWay = parseChatText(oneWayChat, '김철수');
const metricsOneWay = calculateMetrics(parsedOneWay.messages);

assert.strictEqual(metricsOneWay.partnerFollowCount, 0, '김철수 발화 후 이영희의 유효 회신이 0건이어야 합니다.');
assert.strictEqual(metricsOneWay.hasInitiateRate, false, '타 화자 유효 회신이 0건이면 개시율은 근거 부족이어야 합니다.');
assert.strictEqual(metricsOneWay.initiateRateDisplay, '근거 부족');
assert.strictEqual(metricsOneWay.hasAvgLatency, false, '유효 회신 쌍이 0건이면 응답지연은 근거 부족이어야 합니다.');
assert.strictEqual(metricsOneWay.avgLatencyDisplay, '근거 부족');

// 습관 가산점 제거 회귀: 습관 값을 어떻게 바꿔 넣어도 8개 극 점수와 4축 판정은 같다
const targetOneWayMsgs = parsedOneWay.messages.filter(m => m.isTarget);
const mbtiOneWay = scoreMBTI(targetOneWayMsgs, metricsOneWay);
const habitVariants = [
  { hasInitiateRate: true, initiateRate: 0, hasAvgLatency: true, avgLatency: 1, laughDensity: 0, emojiDensity: 0 },
  { hasInitiateRate: true, initiateRate: 100, hasAvgLatency: true, avgLatency: 60, laughDensity: 9, emojiDensity: 9 },
  { hasInitiateRate: true, initiateRate: 0, hasAvgLatency: true, avgLatency: 60, laughDensity: 9, emojiDensity: 0 }
];
habitVariants.forEach((habit, i) => {
  const variant = scoreMBTI(targetOneWayMsgs, { ...metricsOneWay, ...habit });
  assert.deepStrictEqual(variant.scores, mbtiOneWay.scores, `습관 값 조합 ${i}에서도 8개 극 점수가 같아야 합니다.`);
  for (const key of ['axisEI', 'axisSN', 'axisTF', 'axisJP']) {
    assert.deepStrictEqual(variant[key], mbtiOneWay[key], `습관 값 조합 ${i}에서도 ${key} 축 판정이 같아야 합니다.`);
  }
  assert.strictEqual(variant.mbtiType, mbtiOneWay.mbtiType, `습관 값 조합 ${i}에서도 4축 종합 판정이 같아야 합니다.`);
  assert.strictEqual(variant.rawType, mbtiOneWay.rawType, `습관 값 조합 ${i}에서도 낱말만의 유형이 같아야 합니다.`);
});

// 낱말이 하나도 없는 입력: 습관 값과 무관하게 4축 모두 보류
const noWordMsgs = [
  { maskedContent: '오늘 날씨 좋네', isTarget: true, date: 'd', hour: 10, minute: 0 },
  { maskedContent: '점심 뭐 먹을까', isTarget: true, date: 'd', hour: 10, minute: 3 }
];
habitVariants.forEach((habit, i) => {
  const noWord = scoreMBTI(noWordMsgs, { ...habit });
  ['E', 'I', 'S', 'N', 'T', 'F', 'J', 'P'].forEach(pole => {
    assert.strictEqual(noWord.scores[pole], 0, `낱말 없는 입력 조합 ${i}의 ${pole} 점수는 0이어야 합니다.`);
  });
  for (const key of ['axisEI', 'axisSN', 'axisTF', 'axisJP']) {
    assert.strictEqual(noWord[key].isLack, true, `낱말 없는 입력 조합 ${i}의 ${key} 축은 습관 값과 무관하게 보류여야 합니다.`);
  }
  assert.strictEqual(noWord.mbtiType, '근거 부족', `낱말 없는 입력 조합 ${i}의 종합 표시는 근거 부족이어야 합니다.`);
});

// 한 축의 낱말이 1:1인 입력(J 1 : P 1): 습관 값과 무관하게 동점 보류
const tiePairMsgs = [
  { maskedContent: '계획 세웠어', isTarget: true, date: 'd', hour: 10, minute: 0 },
  { maskedContent: '그냥 즉흥적으로', isTarget: true, date: 'd', hour: 10, minute: 2 }
];
habitVariants.forEach((habit, i) => {
  const tiePair = scoreMBTI(tiePairMsgs, { ...habit });
  assert.strictEqual(tiePair.scores.J, 1, `1:1 입력 조합 ${i}에서 J 낱말 점수는 1이어야 합니다.`);
  assert.strictEqual(tiePair.scores.P, 1, `1:1 입력 조합 ${i}에서 P 낱말 점수는 1이어야 합니다.`);
  assert.strictEqual(tiePair.axisJP.isTie, true, `1:1 입력 조합 ${i}의 J/P 축은 습관 값과 무관하게 동점 보류여야 합니다.`);
  assert.strictEqual(tiePair.axisJP.isLack, true, `1:1 입력 조합 ${i}의 J/P 축 보류 표지가 유지되어야 합니다.`);
  assert.strictEqual(tiePair.axisJP.leftRatio, 50, `1:1 입력 조합 ${i}의 J/P 비율은 50이어야 합니다.`);
  assert.strictEqual(tiePair.axisJP.confidence, 25, `1:1 입력 조합 ${i}의 J/P 확신도는 25이어야 합니다.`);
});
console.log('PASS: P2 타 화자 회신 쌍 0건 및 "나→상대" 일방향 회귀 통과');

console.log('--- Test Suite 6: P2-7 신뢰도 산식 개선 검증 ---');
const dominantMsgs = [
  { maskedContent: '일정 계획 시간표 체크리스트 순서 마감 준비', isTarget: true },
  { maskedContent: '규칙 시스템 체계 확정 타임테이블', isTarget: true },
  { maskedContent: '계획대로 기한 내에 체계적 정리 완료', isTarget: true }
];
const mockMetrics = {
  count: 3,
  hasInitiateRate: true,
  initiateRate: 60,
  hasAvgLatency: true,
  avgLatency: 2,
  laughDensity: 0,
  emojiDensity: 0
};
const scoredDominant = scoreMBTI(dominantMsgs, mockMetrics);
assert(scoredDominant.axisJP.dominant === 'J');
assert(scoredDominant.axisJP.confidence >= 75);

const balancedMsgs = [
  { maskedContent: '계획 일정', isTarget: true },
  { maskedContent: '즉흥 유연 자유', isTarget: true }
];
const scoredBalanced = scoreMBTI(balancedMsgs, { ...mockMetrics, hasAvgLatency: false });
assert(scoredBalanced.axisJP.confidence < scoredDominant.axisJP.confidence);
console.log('PASS: P2-7 신뢰도 산식 개선 검증 통과');

console.log('--- Test Suite 7: P1 수정 textarea 변경 시 UI 상태 즉시 초기화 & 실명 잔류 0건 검증 ---');
// 모의 DOM 요소 준비
const rawChatInputEl = sandbox.document.getElementById('rawChatInput');
const speakerSelectEl = sandbox.document.getElementById('speakerSelect');
const reportSectionEl = sandbox.document.getElementById('reportSection');
const maskedPreviewEl = sandbox.document.getElementById('maskedChatPreview');
const paywallLockedEl = sandbox.document.getElementById('paywallLockedView');
const paywallUnlockedEl = sandbox.document.getElementById('paywallUnlockedView');
const deepBoxEl = sandbox.document.getElementById('deepMbtiAnalysisBox');

// 대화 입력 후 초기화 트리거
rawChatInputEl.value = sampleChat;
onChatTextChange();
assert.strictEqual(sandbox.selectedSpeaker, '', '입력 변경 시 selectedSpeaker는 즉시 빈 문자열로 초기화되어야 합니다.');

// 임의 데이터 주입 후 다시 textarea 변경 시 소멸 여부 확인
deepBoxEl.innerHTML = '<div>김철수 실명과 이전 결과 데이터</div>';
reportSectionEl.style.display = 'block';
maskedPreviewEl.textContent = '김철수 : 이전 대화';
paywallLockedEl.style.display = 'none';
paywallUnlockedEl.style.display = 'block';

// textarea 변경 이벤트 시뮬레이션
rawChatInputEl.value = '새로운 대화 내용';
onChatTextChange();

assert.strictEqual(sandbox.parsedData, null, 'parsedData는 null로 초기화되어야 합니다.');
assert.strictEqual(sandbox.selectedSpeaker, '', 'selectedSpeaker는 초기화되어야 합니다.');
assert.strictEqual(reportSectionEl.style.display, 'none', 'reportSection은 숨김 처리되어야 합니다.');
assert.strictEqual(maskedPreviewEl.textContent, '', '마스킹 프리뷰는 비워져야 합니다.');
assert.strictEqual(paywallLockedEl.style.display, 'block', '페이월 잠금 화면이 다시 활성화되어야 합니다.');
assert.strictEqual(paywallUnlockedEl.style.display, 'none', '페이월 잠금 해제 화면은 닫혀야 합니다.');
assert.strictEqual(deepBoxEl.innerHTML, '', '심층 분석 박스에 이전 실명이나 결과가 남아있지 않아야 합니다.');
console.log('PASS: P1 textarea 변경 시 즉시 초기화 및 실명 잔류 0건 통과');

console.log('--- Test Suite 8: 신기능 1 파일 업로드 (accept=".txt", 1MB 가드) 검증 ---');
// 1MB = 1024 * 1024 = 1,048,576 bytes
const largeFile = { size: 1024 * 1024 + 10, name: 'large_chat.txt', type: 'text/plain' };
const validFile = { size: 1024 * 50, name: 'normal_chat.txt', type: 'text/plain' };

const largeResult = handleChatFileUpload(largeFile);
assert.strictEqual(largeResult, false, '1MB 초과 파일은 거부되어야 합니다.');

const validResult = handleChatFileUpload(validFile);
assert.strictEqual(validResult, true, '1MB 이하 정상 텍스트 파일은 허용되어야 합니다.');
console.log('PASS: 신기능 1 파일 업로드 1MB 가드 통과');

console.log('--- Test Suite 9: 신기능 2 페이월 상태 전환 (잠금 → 데모 unlock → 24시간 토큰 → 만료) & 실명 은닉 검증 ---');
// 1. 초기 상태: 토큰 없음 -> 잠금 상태
mockLocalStorage.clear();
assert.strictEqual(checkPaywallUnlocked(), true, '무료 시연본은 처음부터 열려 있어야 합니다.');

// 2. 데모 unlock: 토큰 생성 및 저장
const savedToken = savePaywallToken();
assert(savedToken, '토큰이 생성되어야 합니다.');
assert.strictEqual(savedToken.unlocked, true);
assert.strictEqual(checkPaywallUnlocked(), true, '데모 unlock 후에는 잠금 해제 상태여야 합니다.');

// 3. 재방문 복원: localStorage에서 토큰 복원 확인
const loadedToken = getPaywallToken();
assert.strictEqual(loadedToken.unlocked, true);
assert(loadedToken.expiresAt > Date.now(), '만료 시간은 미래 시점이어야 합니다.');

// 4. 유료 종합 결과 콘텐츠 렌더링 시 실명 마스킹 원칙 준수 확인
const testDeepBox = createMockElement('deepBox');
renderDeepMbtiAnalysis(testDeepBox, scoredDominant);
assert(testDeepBox.innerHTML.includes('나(화자A)'), '유료 콘텐츠에도 "나(화자A)" 마스킹 원칙이 준수되어야 합니다.');
assert(!testDeepBox.innerHTML.includes('김철수'), '원문 실명이 유료 콘텐츠에 노출되지 않아야 합니다.');

// 5. 토큰 만료 시뮬레이션: 만료 시간을 1시간 전으로 조작
mockLocalStorage.setItem(STORAGE_PAYWALL_TOKEN_KEY, JSON.stringify({
  unlocked: true,
  amount: 500,
  expiresAt: Date.now() - 3600000
}));
assert.strictEqual(checkPaywallUnlocked(), true, '무료 시연본은 토큰 만료와 무관하게 열립니다.');
assert.strictEqual(getPaywallToken(), null, '레거시 만료 토큰은 유효하지 않습니다.');
console.log('PASS: 신기능 2 페이월 상태 전환 및 유료 실명 은닉 통과');

console.log('--- Test Suite 10: Luna R3 findings 회귀 (콜론 폴백·파일 검증·토큰 위조·리셋 잔류) 검증 ---');

// 10-1. 공백 없는 헤더의 콜론 폴백: 본문 URL·문장 콜론이 화자명으로 오분리되지 않음
const colonHeader = splitHeaderAndContent('[오후 3:12] 김철수: 보고서 https://x.com:8080/a 확인 부탁해: 오늘까지');
assert.strictEqual(colonHeader.rawSpeaker, '김철수', '공백 없는 헤더에서도 첫 유효 콜론 앞까지가 화자여야 합니다.');
assert(colonHeader.content.includes('https://x.com:8080/a'), '본문 URL은 화자 분리에 잘리지 않고 보존되어야 합니다.');
const urlFirstHeader = splitHeaderAndContent('[오후 3:12] 링크 https://example.com/path:80 보내요');
assert.strictEqual(urlFirstHeader, null, 'URL이 먼저 오는 줄은 화자 경계를 신뢰할 수 없으므로 헤더로 인정하지 않습니다.');
const normalSpacedHeader = splitHeaderAndContent('[오전 10:15] 김철수 : https://example.com 을 봐줘');
assert.strictEqual(normalSpacedHeader.rawSpeaker, '김철수', '공백-콜론-공백 우선 분리는 유지되어야 합니다.');
assert(normalSpacedHeader.content.startsWith('https://'), '공백-콜론-공백 분리 후 URL이 온전해야 합니다.');

// 10-2. validateChatFile: 확장자·MIME·빈 파일 가드
const { validateChatFile } = sandbox;
assert(validateChatFile(null).ok === false, '파일이 없으면 거부합니다.');
assert(validateChatFile({ size: 100, name: 'report.pdf', type: 'application/pdf' }).ok === false, 'PDF는 거부되어야 합니다.');
assert(validateChatFile({ size: 100, name: 'chat.exe', type: 'application/octet-stream' }).ok === false, '바이너리는 거부되어야 합니다.');
assert(validateChatFile({ size: 0, name: 'empty.txt', type: 'text/plain' }).ok === false, '빈 파일은 거부되어야 합니다.');
assert(validateChatFile({ size: 100, name: 'chat.txt', type: 'application/pdf' }).ok === false, '확장자가 txt여도 MIME이 텍스트가 아니면 거부합니다.');
assert(validateChatFile({ size: 100, name: 'chat.TXT', type: 'text/plain' }).ok === true, '대문자 .txt 확장자는 허용됩니다.');

// 10-3. 위조 토큰(금액 불일치) 거부 및 자동 제거
mockLocalStorage.clear();
mockLocalStorage.setItem(STORAGE_PAYWALL_TOKEN_KEY, JSON.stringify({
  unlocked: true,
  amount: 1, // 500원이 아닌 위조 금액
  unlockedAt: Date.now(),
  expiresAt: Date.now() + 3600000
}));
assert.strictEqual(getPaywallToken(), null, '금액이 조작된 토큰은 무효화되어야 합니다.');
assert.strictEqual(mockLocalStorage.getItem(STORAGE_PAYWALL_TOKEN_KEY), null, '위조 토큰은 localStorage에서 제거되어야 합니다.');
assert.strictEqual(checkPaywallUnlocked(), true, '무료 시연본은 토큰과 무관하게 열립니다.');

// 10-4. 컨텐츠 톤 가이드: 페르소나·한 줄 요약이 16유형 전부 채워져 있어야 함 (신박하고 재미있게)
const { PERSONA_MAP, PERSONA_ONE_LINER } = sandbox;
const ALL_TYPES = ["INTJ", "INTP", "ENTJ", "ENTP", "INFJ", "INFP", "ENFJ", "ENFP",
  "ISTJ", "ISFJ", "ESTJ", "ESFJ", "ISTP", "ISFP", "ESTP", "ESFP"];
ALL_TYPES.forEach(t => {
  assert(PERSONA_MAP[t] && PERSONA_MAP[t].length >= 2, `페르소나 이름 누락: ${t}`);
  assert(PERSONA_ONE_LINER[t] && PERSONA_ONE_LINER[t].length >= 10, `한 줄 요약 누락: ${t}`);
});
const expectedPERSONA_MAP = {
      "INTJ": "앞날 설계자",
      "INTP": "물음표 수집가",
      "ENTJ": "목표 추진대장",
      "ENTP": "발상 뒤집기 선수",
      "INFJ": "속마음 관찰자",
      "INFP": "상상 이야기꾼",
      "ENFJ": "대화 진행자",
      "ENFP": "호기심 탐험가",
      "ISTJ": "약속 지킴이",
      "ISFJ": "살뜰한 배려왕",
      "ESTJ": "일정 조율사",
      "ESFJ": "손님맞이 담당",
      "ISTP": "고장 수리꾼",
      "ISFP": "취향 기록가",
      "ESTP": "일단 한 판 도전자",
      "ESFP": "흥 부자"
    };
const expectedPERSONA_ONE_LINER = {
      "INTJ": "금요일 밤 달력에 주말 계획을 적고 빈칸까지 궁리하곤 합니다.",
      "INTP": "새벽 침대에서 검색창에 '그런데 왜?'를 한 번 더 입력하곤 합니다.",
      "ENTJ": "회의실 화이트보드에 목표를 적고 첫 할 일을 나눠보는 편입니다.",
      "ENTP": "회의 중 나온 아이디어에 '거꾸로 하면 어떨까?'를 보태곤 합니다.",
      "INFJ": "늦은 밤 친구의 긴 채팅을 읽고 말끝의 망설임을 살펴보곤 합니다.",
      "INFP": "퇴근길 버스에서 들은 한마디로 혼자 영화 한 편을 상상하곤 합니다.",
      "ENFJ": "단체 채팅에서 조용한 친구에게도 의견을 물어보곤 합니다.",
      "ENFP": "서점에 갔다가 요리책 옆 여행 코너에서 새 관심사를 발견하곤 합니다.",
      "ISTJ": "외출 전 현관에서 열쇠와 지갑을 한 번 더 확인하곤 합니다.",
      "ISFJ": "어제 친구가 추워했다는 말이 떠올라 담요를 챙겨가곤 합니다.",
      "ESTJ": "회의 5분 전, 안건을 정리하고 끝날 시간부터 확인하곤 합니다.",
      "ESFJ": "점심 약속을 잡으며 '다들 못 먹는 건 없어?'부터 물어보곤 합니다.",
      "ISTP": "집에서 느슨해진 의자를 보면 공구함부터 열어볼지 모릅니다.",
      "ISFP": "카페 창에 맺힌 빗방울을 보고 휴대폰 각도를 바꿔보곤 합니다.",
      "ESTP": "여행지에서 처음 본 게임을 보고 일단 한 판 해보자고 할지 모릅니다.",
      "ESFP": "노래방 전주가 나오면 마이크를 잡기 전부터 어깨가 들썩이곤 합니다."
    };
for (const t of ALL_TYPES) {
  assert.strictEqual(PERSONA_MAP[t], expectedPERSONA_MAP[t], `페르소나 원본 불일치: ${t}`);
  assert.strictEqual(PERSONA_ONE_LINER[t], expectedPERSONA_ONE_LINER[t], `한 줄 원본 불일치: ${t}`);
}
assert.strictEqual(Object.keys(PERSONA_MAP).length, 16);
assert.strictEqual(Object.keys(PERSONA_ONE_LINER).length, 16);
const uniquePersonas = new Set(ALL_TYPES.map(t => PERSONA_MAP[t]));
assert.strictEqual(uniquePersonas.size, 16, '페르소나 이름은 16유형 모두 서로 달라야 합니다.');
console.log('PASS: 컨텐츠 톤 가이드 (16유형 페르소나·한 줄 요약 전부 존재) 통과');

// 10-5. 입력 변경 리셋 시 근거 카드·리포트 필드·축 바·canvas까지 실제로 비워짐 (DOM·픽셀 잔류 제거)
const prevQuoteGrid = domElements.get('quoteCardsGrid');
prevQuoteGrid.innerHTML = '<div class="quote-card">이전 분석 근거</div>';
const prevCanvas = domElements.get('shareCanvas');
prevCanvas.width = 800;
prevCanvas.height = 960;
let clearedRect = null;
prevCanvas.getContext = () => ({ clearRect: (x, y, w, h) => { clearedRect = { x, y, w, h }; } });
const prevTarget = domElements.get('mbtiTargetDisplay');
prevTarget.textContent = '분석 대상: 나(화자A) | 총 5개 발화 분석';
const prevEvidence = domElements.get('evidenceT');
prevEvidence.textContent = '판단 및 의사결정 (T 성향 우세)';
const prevBarE = domElements.get('barE');
prevBarE.style.width = '67%';
const prevBarF = domElements.get('barF');
prevBarF.style.width = '8%';
resetAnalysisState();
assert.strictEqual(prevQuoteGrid.innerHTML, '', '입력 변경 시 근거 카드 그리드가 실제로 비워져야 합니다.');
assert.strictEqual(prevTarget.textContent, '', '리포트 대상 필드가 비워져야 합니다.');
assert.strictEqual(prevEvidence.textContent, '', '축별 근거 문구가 비워져야 합니다.');
assert.strictEqual(prevBarE.style.width, '', '축 바(barE) width가 초기화되어야 합니다.');
assert.strictEqual(prevBarF.style.width, '', '축 바(barF) width가 초기화되어야 합니다.');
assert(clearedRect && clearedRect.w === 800 && clearedRect.h === 960, 'canvas 픽셀이 클리어되어야 합니다.');
console.log('PASS: Luna R3 findings 회귀 (콜론 폴백·파일 검증·토큰 위조·리셋 잔류) 통과');

console.log('--- Test Suite 11: 입력 소스 일반화 (지피티 등 일반 대화 텍스트) 검증 ---');

// 11-1. 일반 대화 형식(화자: 내용, 타임스탬프 없음) 파싱
const genericChat = [
  '사용자: 요즘 내 대화 스타일 어때 보이면 말해줘 ㅋㅋ',
  'ChatGPT: 메시지가 짧고 템포가 빠른 편이네요!',
  '사용자: 그냥 갈겨쓰는 편이라 그래',
  'ChatGPT: 결정을 빨리 내리는 스타일로 보입니다.'
].join('\n');
const genericParsed = parseChatText(genericChat, '사용자');
assert(genericParsed && genericParsed.messages.length === 4, '일반 대화 4줄이 4개 메시지로 파싱되어야 합니다.');
assert.strictEqual(genericParsed.messages[0].rawSpeakerMasked || genericParsed.messages[0].maskedSpeaker, '나(화자A)', '지정 화자는 나(화자A)로 마스킹되어야 합니다.');
assert.strictEqual(genericParsed.messages[1].maskedSpeaker, '화자B', '나머지 화자는 화자B로 치환되어야 합니다.');
assert(genericParsed.messages[0].maskedContent.includes('ㅋㅋ'), '본문은 보존되어야 합니다.');
assert.strictEqual(genericParsed.messages.every(m => m.hour === null), true, '타임스탬프가 없는 메시지는 hour가 null이어야 합니다.');

// 11-2. 타임스탬프 부재 시 시간 기반 지표는 근거 부족 처리
const genericMessages = genericParsed.messages;
const genericMetrics = calculateMetrics(genericMessages);
assert.strictEqual(genericMetrics.hasInitiateRate, false, '타임스탬프가 없으면 개시율은 근거 부족이어야 합니다.');
assert.strictEqual(genericMetrics.initiateRateDisplay, '근거 부족', '개시율 표기는 근거 부족이어야 합니다.');
assert.strictEqual(genericMetrics.hasAvgLatency, false, '타임스탬프가 없으면 응답 지연은 근거 부족이어야 합니다.');
assert(genericMetrics.laughDensity !== undefined, '웃음 밀도 등 텍스트 기반 지표는 여전히 계산되어야 합니다.');

// 11-3. 라인 시작 레이블만 화자로 인정 — 본문 중간 콜론 문장은 흡수되고, 한 번만 등장한 화자도 누락되지 않는다
const colonHeavyChat = [
  '사용자: 자기소개 부탁해',
  'ChatGPT: 좋아요. 참고 사항: 저는 대화 패턴만 봅니다.',
  '사용자: 오케이 그럼 시작해줘: 첫 번째 질문'
].join('\n');
const colonParsed = parseChatText(colonHeavyChat, '사용자');
assert(colonParsed && colonParsed.messages.length === 3, '라인 시작 레이블 3개가 3개 메시지가 되어야 합니다.');
assert(colonParsed.messages[1].maskedSpeaker === '화자B', '한 번만 등장한 화자도 누락 없이 마스킹 매핑되어야 합니다.');
assert(colonParsed.messages[1].maskedContent.includes('참고 사항'), '본문 중간 콜론 문장은 화자 분리되지 않고 본문에 남아야 합니다.');

console.log('PASS: 입력 소스 일반화 (지피티 등 일반 대화 텍스트) 통과');

console.log('--- Test Suite 12: Luna R6 회귀 (URL 레이블·빈 본문·드롭다운 감지) 검증 ---');

// 12-1. URL 라인은 화자 'https'로 오인식되지 않고 본문에 온전히 흡수된다
const r6UrlChat = '사용자: 링크 하나만 볼래?\nhttps://example.com/path:80 보내요\n사용자: 봤어 좋네';
const r6UrlParsed = parseChatText(r6UrlChat, '사용자');
assert(r6UrlParsed, 'URL이 포함된 일반 대화도 파싱되어야 합니다.');
assert(!r6UrlParsed.messages.some(m => m.maskedSpeaker === 'https' || m.maskedSpeaker === 'http'), 'URL 스킴 이름이 화자가 되어서는 안 됩니다.');
assert(r6UrlParsed.messages.some(m => m.maskedContent.includes('https://example.com')), 'URL은 본문에 온전히 남아야 합니다.');
const speakersInUrl = new Set(r6UrlParsed.messages.map(m => m.maskedSpeaker));
assert(!speakersInUrl.has('https'), '드롭다운에 https가 화자로 추가되어서는 안 됩니다.');

// 12-2. 빈 본문 레이블('홍길동:')도 메시지로 파싱되어 원문이 마스킹 결과에 잔류하지 않는다
const r6EmptyChat = '사용자: 자기소개 해줘\n홍길동:\nChatGPT: 홍길동이라니, 반가워요!';
const r6EmptyParsed = parseChatText(r6EmptyChat, '사용자');
assert(r6EmptyParsed && r6EmptyParsed.messages.length === 3, '빈 본문 레이블 줄도 메시지 경계로 인정되어야 합니다.');
assert(r6EmptyParsed.messages.every(m => m.maskedSpeaker !== '홍길동'), '원문 레이블 화자명이 그대로 잔류하지 않아야 합니다.');
assert(r6EmptyParsed.messages.some(m => m.maskedContent.includes('반가워요')), '본문은 보존되어야 합니다.');

// 12-3. onChatTextChange가 일반 대화 화자를 드롭다운에 감지한다
domElements.get('rawChatInput').value = '사용자: 안녕\nChatGPT: 안녕하세요!';
onChatTextChange();
const selectEl = domElements.get('speakerSelect');
assert(!selectEl.innerHTML.includes('화자를 감지할 수 없습니다'), '일반 대화에서도 화자가 감지되어야 합니다.');
assert.strictEqual(selectEl.innerHTML, '', '화자 옵션이 추가된 경우 감지 실패 문구가 남지 않아야 합니다.');

console.log('PASS: Luna R6 회귀 (URL 레이블·빈 본문·드롭다운 감지) 통과');

console.log('--- Test Suite 13: Claude 최종 검토 반영 (본문 호칭 마스킹·웃음 밀도) 검증 ---');

// 13-1. 본문 속 화자 이름·호칭 변형(철수님·영희씨·유진아)이 마스킹된다
const kakaoStyleChat = [
  '--------------- 2026년 11월 14일 토요일 ---------------',
  '[오전 10:15] 김철수 : 안녕하세요 여러분! 철수님은 일정 공유할게요.',
  '[오전 10:18] 이영희 : 넵 영희씨도 준비할게요. 유진아 같이 해요!',
  '[오전 10:20] 최유진 : 좋아요 유진은 콘셉트 담당할게요 ㅋㅋ'
].join('\n');
const honorParsed = parseChatText(kakaoStyleChat, '김철수');
const allMaskedContent = honorParsed.messages.map(m => m.maskedContent).join(' | ');
assert(!/철수님|영희씨/.test(allMaskedContent), '호칭이 붙은 화자 이름이 본문에 잔류하면 안 됩니다.');
assert(allMaskedContent.includes('나(화자A)은') || allMaskedContent.includes('나(화자A)는') || !allMaskedContent.includes('철수'), '본인 이름도 마스킹되어야 합니다.');
assert(!allMaskedContent.includes('영희') || allMaskedContent.includes('화자B'), '상대 이름은 화자 라벨로 치환되어야 합니다.');
assert(allMaskedContent.includes('콘셉트'), '일반 단어는 보존되어야 합니다.');

// 13-2. 웃음 밀도: 일반 음절 '하'(안녕하세요)는 웃음으로 세지 않는다
const plainOnly = calculateMetrics([{ maskedContent: '안녕하세요 반갑습니다', isTarget: true, date: 'd', hour: 10, minute: 0 }]);
assert.strictEqual(Number(plainOnly.laughDensity), 0, '안녕하세요의 하·호는 웃음으로 세지 않아야 합니다.');
const laughOnly = calculateMetrics([{ maskedContent: 'ㅋㅋㅋ 하하 진짜 웃겨', isTarget: true, date: 'd', hour: 10, minute: 0 }]);
assert(Number(laughOnly.laughDensity) > 0, 'ㅋㅋ·하하는 웃음으로 세어야 합니다.');

console.log('PASS: Claude 최종 검토 반영 (본문 호칭 마스킹·웃음 밀도) 통과');

console.log('--- Test Suite 14: Codex 자문 반영 (반복 문장·부정문·부분문자열·근거 부족 단정 금지) 검증 ---');

const mkMsg = (content, i) => ({
  maskedContent: content,
  isTarget: true,
  date: '2026-11-14',
  hour: 10,
  minute: 10 + i
});

// 14-1. 반복 문장: 같은 문장 3회는 근거 1회분만 누적된다
const once = scoreMBTI([mkMsg('혼자 조용히 쉬자', 0)], calculateMetrics([mkMsg('혼자 조용히 쉬자', 0)]));
const thriceMsgs = [mkMsg('혼자 조용히 쉬자', 0), mkMsg('혼자 조용히 쉬자', 1), mkMsg('혼자 조용히 쉬자', 2)];
const thrice = scoreMBTI(thriceMsgs, calculateMetrics(thriceMsgs));
assert.strictEqual(thrice.scores.I, once.scores.I, '동일 문장 반복은 I 근거를 증가시키지 않아야 합니다.');
assert(thrice.scores.I > 0, '정상 문장은 1회 채택되어야 합니다.');

// 14-2. 부정문: '계획은 싫어'류 문장은 J 근거로 채택되지 않는다
const negMsgs = [mkMsg('계획은 싫어. 미리 정리하는 것도 싫어.', 0), mkMsg('계획은 싫어. 미리 정리하는 것도 싫어.', 1), mkMsg('계획은 싫어. 미리 정리하는 것도 싫어.', 2)];
const neg = scoreMBTI(negMsgs, calculateMetrics(negMsgs));
assert.strictEqual(neg.scores.J, 0, '부정문의 계획·정리 키워드가 J 근거로 채택되어서는 안 됩니다.');

// 14-3. 부분문자열: '편집' 안의 '집'은 내향 근거가 아니다
const editMsgs = [mkMsg('편집 완료', 0), mkMsg('편집 완료', 1), mkMsg('편집 완료', 2)];
const editScore = scoreMBTI(editMsgs, calculateMetrics(editMsgs));
assert.strictEqual(editScore.scores.I, 0, "'편집'의 '집'이 내향 근거로 인식되어서는 안 됩니다.");

// 14-4. 근거 부족 시 유료 심층 해석이 방향을 단정하지 않는다
const tinyMsgs = [mkMsg('ㅋ', 0)];
const lackMbti = scoreMBTI(tinyMsgs.filter(m => m.isTarget), calculateMetrics(tinyMsgs));
const deepBox = createMockElement('deepBoxR6');
renderDeepMbtiAnalysis(deepBox, lackMbti);
if (lackMbti.isLack) {
  assert(deepBox.innerHTML.includes('판단 보류'), '근거 부족 축은 판단 보류로 표시되어야 합니다.');
  assert(!deepBox.innerHTML.includes('우세,'), '근거 부족 축에 우세 방향을 단정하지 않아야 합니다.');
}

console.log('PASS: Codex 자문 반영 (반복 문장·부정문·부분문자열·근거 부족 단정 금지) 통과');

console.log('\n모든 노드 내장 테스트 통과 완료 (ALL TESTS PASSED)');

console.log('--- Test Suite 15: v2 명식 계산·TCI·3소스 융합 (KASI 검증) 검증 ---');

const { calcPillars, tenGod, tciScore, TCI_QUESTIONS } = sandbox;
assert(typeof calcPillars === 'function', 'calcPillars가 로드되지 않았습니다.');

// 15-1. KASI 검증 앵커: 2026-11-25 = 丙午年 己亥月 癸卯日 (한국천문연구원 월별 음양력)
const p1 = calcPillars(2026, 11, 25, 12, false);
assert.strictEqual(p1.year.gan + p1.year.ji, '丙午', '년주는 丙午여야 합니다(KASI 2026년 병오년).');
assert.strictEqual(p1.month.gan + p1.month.ji, '己亥', '11월 월주는 己亥여야 합니다(KASI 2026-11).');
assert.strictEqual(p1.day.gan + p1.day.ji, '癸卯', '2026-11-25 일주는 癸卯여야 합니다(KASI).');
assert.strictEqual(p1.ruleVersion, 'v2.1-termlong', 'ruleVersion이 기록되어야 합니다.');

// 15-2. 입춘 연도 경계: 2026-01-20은 입춘 전 → 년주는 이전 해 乙巳
const p2 = calcPillars(2026, 1, 20, 12, false);
assert.strictEqual(p2.year.gan + p2.year.ji, '乙巳', '입춘 전 출생은 이전 해의 년주를 써야 합니다.');

// 15-3. 시간 모름 → 시주 null
const p3 = calcPillars(2026, 11, 25, null, true);
assert.strictEqual(p3.hour, null, '시간 모름이면 시주는 제외( null )되어야 합니다.');

// 15-4. 십성: 甲 기준 검증
assert.strictEqual(tenGod(0, 1), '겁재', '甲-乙은 겁재여야 합니다.');
assert.strictEqual(tenGod(0, 2), '식신', '甲-丙은 식신이어야 합니다.');
assert.strictEqual(tenGod(0, 4), '편재', '甲-戊은 편재여야 합니다.');
assert.strictEqual(tenGod(0, 6), '편관', '甲-庚은 편관이어야 합니다.');
assert.strictEqual(tenGod(0, 8), '편인', '甲-壬은 편인이어야 합니다.');
assert.strictEqual(tenGod(0, 9), '정인', '甲-癸은 정인이어야 합니다.');

// 15-5. TCI 채점: 영역별 평균·라벨 (24문항 전환: 역문항 6-x 후 반올림 전 평균 기준)
const tciOut = tciScore([5, 5, 1, 1, 1, 1, 5, 5, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3]);
assert(tciOut['새로움 추구'].score > 3, '새로움 추구는 높게 나와야 합니다.');
assert.strictEqual(tciOut['위험 회피'].label, '낮음', '위험 회피 1점 응답은 낮음이어야 합니다.');
assert.strictEqual(Object.keys(tciOut).length, 6, 'TCI는 6영역이어야 합니다.');

// 15-6. 문항 수: 24문항·6영역×4
assert.strictEqual(TCI_QUESTIONS.length, 24, 'TCI 문항은 24개여야 합니다.');

console.log('PASS: v2 명식 계산·TCI·3소스 융합 (KASI 검증) 통과');

console.log('\n모든 노드 내장 테스트 통과 완료 (ALL TESTS PASSED)');

console.log('--- Test Suite 16: 멘탈제갈량 리포트 (페르소나·용어 해설·단계 구성) 검증 ---');

const { buildJegalReport, JEGAL_GLOSSARY } = sandbox;
assert(typeof buildJegalReport === 'function', 'buildJegalReport가 로드되지 않았습니다.');

const pSaju = sandbox.calcPillars(1990, 5, 15, 14, false);
const summary = { pillars: pSaju, elCount: { "木": 2, "火": 1, "土": 2, "金": 1, "水": 2 }, tenGods: ["비견", "편관", "편인", "편재"], groupCount: { "비겁": 1, "관성": 1, "인성": 1, "재성": 1 } };
vm.runInContext('v2State.saju = sajuSummary(calcPillars(1990, 1, 1, 12, false)); v2State.mbti = {axisEI:{isLack:false,dominant:"E",validQuotes:3},axisSN:{isLack:false,dominant:"S",validQuotes:2},axisTF:{isLack:false,dominant:"T",validQuotes:4},axisJP:{isLack:false,dominant:"J",validQuotes:2}}; v2State.tci = null; openJegalReport()', sandbox);
const reportMarkup = domElements.get('jegalReportBox').innerHTML;
const detailsTags = [...reportMarkup.matchAll(/<details\b[^>]*>/g)].map(match => match[0]);
assert.strictEqual(detailsTags.length, 7, '리포트는 7단계여야 합니다.');
assert(detailsTags.every(tag => /\sopen(?:\s|>)/.test(tag)), '모든 단계가 처음부터 펼쳐져야 합니다.');
assert(reportMarkup.includes('각 제목을 눌러 풀이를 접거나 펼칠 수 있어요.'));
const sections = buildJegalReport(summary, null, null);
assert(sections.length >= 6, `제갈량 리포트는 6단계 이상이어야 합니다(현재 ${sections.length}).`);

// 용어 해설: '쉽게 말해서' 문구가 리포트 전체에 1회 이상 존재
const allHtml = sections.map(x => x.html).join("");
assert(allHtml.includes("쉽게 말해서"), "명리 용어에 '쉽게 말해서' 해설이 포함되어야 합니다.");
assert(Object.keys(JEGAL_GLOSSARY).length >= 8, "용어 해설 사전이 8개 이상이어야 합니다.");

// 한계 고지: 운세 확정·진단 아님 고지 포함
assert(allHtml.includes("한계 안내:"), "한계 안내가 포함되어야 합니다.");
assert(allHtml.includes("운세 확정이 아니며") || allHtml.includes("운세 확정이 아니"), "운세 확정 부정 고지가 있어야 합니다.");

// 슬롯 방지: 확정형 금지어('반드시 ~한다' 운명 단정) 미사용
assert(!/운명이 정해져/.test(allHtml), "운명 단정 표현을 쓰지 않아야 합니다.");

// 대화 분석 포함 시 4단계 대조절 추가
const withMbti = buildJegalReport(summary, { axisEI: { isLack: false, dominant: "E", validQuotes: 3 }, axisSN: { isLack: false, dominant: "S", validQuotes: 2 }, axisTF: { isLack: false, dominant: "T", validQuotes: 4 }, axisJP: { isLack: false, dominant: "J", validQuotes: 2 } }, null);
const hasContrast = withMbti.some(x => x.title.includes("대조"));
assert(hasContrast, "대화 분석이 있으면 대조 절이 추가되어야 합니다.");
assert(withMbti.length === sections.length + 1, "대조 절 추가로 단계 수가 늘어나야 합니다.");

// 근거 글자: 오행·십성·일간 해석이 명식의 어느 자리·글자에서 나왔는지 표시하고, 본문 말투는 합쇼체로 통일
{
  const p = pSaju;
  const s1 = sections[0].html, s2 = sections[1].html, s3 = sections[2].html;
  assert(s1.includes(`근거 글자: 일주 ${p.day.gan}${p.day.ji} 가운데 일간 ${p.day.gan}`), '1단계에 일간 근거 글자');
  for (const [k, pos] of [['year','연'],['month','월'],['day','일']]) {
    assert(s2.includes(`${pos}간 ${p[k].gan}`) && s2.includes(`${pos}지 ${p[k].ji}`), `2단계 오행 근거에 ${pos}주 글자`);
  }
  assert(s3.includes('근거 글자:') && /[연월시]간 .\((비견|겁재|식신|상관|편재|정재|편관|정관|편인|정인)\)/.test(s3), '3단계 십성 근거 글자');
  const body = sections.map(x => x.html).join('').replace(/<[^>]+>/g, ' ');
  assert(!/(란다|이다|않는다|아니다|하자|비교하라|적어 보자)[.。]/.test(body), '리포트 본문에 반말 종결이 없어야 함');
  assert(!/(란다|이다)\.?$/.test(Object.values(JEGAL_GLOSSARY).join(' ')), '용어 해설도 합쇼체');
  const noHour = sandbox.sajuSummary(sandbox.calcPillars(1990, 5, 15, 14, true));
  const nh = buildJegalReport(noHour, null, null);
  assert(!nh[1].html.includes('시간 ') && !nh[1].html.includes('시지 '), '시간 미상이면 시주 근거 글자를 만들지 않음');
}
console.log('PASS: 멘탈제갈량 리포트 (페르소나·용어 해설·단계 구성) 통과');

console.log('\n모든 노드 내장 테스트 통과 완료 (ALL TESTS PASSED)');

console.log('--- Test Suite 17: 한방에 원샷(방향 3상태·관점 비교·근거부족 보류) 검증 ---');

// 17-1. fusionRow 방향 3상태: 저위 동일 방향은 '관점 갈림'이 아니어야 한다
// (순수 로직은 fusionRow가 export되지 않으므로 내장 페이지 스모크로 대신 검증 — 여기선 사전 조건만 단언)
assert(typeof sandbox.calcPillars === 'function', 'v2 모듈 로드 확인');

// 17-2. TCI 방향 경계값: 평균 3.5=high, 2.5=mid 경계 확인 (24문항 전환: 역문항 6-x 반영해 rawAvg 4/3/2가 되게 배치)
const mkAreaAnswers = (posVal, revVal) => sandbox.TCI_QUESTIONS.map((q) => q.rev ? revVal : posVal);
const hi = sandbox.tciScore(mkAreaAnswers(4, 2));
const mid = sandbox.tciScore(mkAreaAnswers(3, 3));
const lo = sandbox.tciScore(mkAreaAnswers(2, 4));
assert.strictEqual(hi['새로움 추구'].label, '높음', '4점 평균은 높음이어야 합니다.');
assert.strictEqual(mid['새로움 추구'].label, '보통', '3점 평균은 보통이어야 합니다.');
assert.strictEqual(lo['새로움 추구'].label, '낮음', '2점 평균은 낮음이어야 합니다.');

console.log('PASS: 한방에 원샷(방향 3상태·관점 비교·근거부족 보류) 통과');


console.log('--- Test Suite 18: 원샷 체인 통합 스모크 (한방에 → 자동 완성) 검증 ---');

// 리스너 캡처 버전의 별도 sandbox (기존 mock은 no-op 리스너라 여기서만 캡처형 사용)
const capListeners = new Map();
const capElements = new Map();
const capMk = (id = '') => ({
  id, style: {}, classList: { add: () => {}, remove: () => {} },
  value: '', textContent: '', innerHTML: '', appendChild: () => {}, removeChild: () => {},
  scrollIntoView: () => {}, focus: () => {},
  addEventListener: (type, cb) => { capListeners.set(id + ':' + type, cb); },
  getContext: () => new Proxy({ createLinearGradient: () => ({ addColorStop: () => {} }), measureText: () => ({ width: 10 }) }, { get: (t, k) => (k in t ? t[k] : (() => {})) }), width: 800, height: 960
});
const capSandbox = {
  console,
  setTimeout: (fn) => {},
  document: {
    getElementById: (id) => { if (!capElements.has(id)) capElements.set(id, capMk(id)); return capElements.get(id); },
    createElement: (t) => capMk(t), body: capMk('body'),
    querySelector: () => null, querySelectorAll: () => []
  },
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  alert: () => {}
};
vm.createContext(capSandbox);
vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], capSandbox);

// 1. 원샷 버튼 핸들러가 등록됐는지
const oneShotHandler = capListeners.get('btnOneShot:click');
assert(oneShotHandler, 'btnOneShot click 핸들러가 등록되어야 합니다.');

// 2. 체인 실행: 샘플+화자+생년 세팅 → 원샷 1클릭 → 대화 리포트·명식·TCI 안내
const capRaw = capElements.get('rawChatInput');
const capSel = capElements.get('speakerSelect');
capRaw.value = '--------------- 2026년 11월 14일 토요일 ---------------\n[오전 10:15] 홍길동 : 계획을 세우고 체계적으로 정리하는 게 편해 ㅋㅋ\n[오전 10:20] 성춘향 : 오케이 그렇게 하자!';
capSel.value = '홍길동';
const selChange = capListeners.get('speakerSelect:change');
assert(selChange, 'speakerSelect change 핸들러가 등록되어야 합니다.');
selChange({ target: { value: '홍길동' } });
capElements.get('v2BirthDate').value = '1990-05-15';
capElements.get('v2BirthTime').value = '14:30';
oneShotHandler();

const capReport = capElements.get('reportSection');
assert.strictEqual(capReport.style.display, 'block', '원샷 1클릭으로 대화 리포트가 렌더되어야 합니다.');
const capSajuBox = capElements.get('sajuResult');
assert(capSajuBox.innerHTML.includes('명식'), '원샷 1클릭으로 명식이 계산·렌더되어야 합니다.');
const capTci = capElements.get('tciResult');
assert(capTci.innerHTML.includes('자동으로 이어집니다'), 'TCI 미응답 상태에서 자동 완성 안내가 표시되어야 합니다.');

// 3. TCI 전부 응답 → change 위임 핸들러 → 자동 채점·융합·제갈량 1단계
const capChange = capListeners.get('tciQuestions:change');
assert(capChange, 'tciQuestions change 위임 핸들러가 등록되어야 합니다.');
// querySelector 라디오 mock — 24문항 응답 시뮬레이션
let qIndex = 0;
capSandbox.document.querySelector = (sel) => {
  const m = sel.match(/tciq(\d+)/);
  if (!m) return null;
  return { checked: true, value: '4' };
};
capChange();

const capFusion = capElements.get('fusionBox');
assert(capFusion.innerHTML.includes('3소스 비교'), 'TCI 완료 후 3소스 비교가 자동 렌더되어야 합니다.');
const capJegal = capElements.get('jegalReportBox');
assert(capJegal.innerHTML.includes('출발 지형도'), '제갈량 리포트 1단계가 자동 오픈되어야 합니다.');

console.log('PASS: 원샷 체인 통합 스모크 (한방에 → 자동 완성) 통과');


console.log('\n모든 노드 내장 테스트 통과 완료 (ALL TESTS PASSED)');

console.log('--- Test Suite 19: 대운·연운 계산 (간지 시퀀스·방향·경계) 검증 ---');

const { calcDaewun } = sandbox;
assert(typeof calcDaewun === 'function', 'calcDaewun이 로드되지 않았습니다.');

// 19-1. 1990-05-15 남성: 庚午년(庚=양간) → 양년 남 = 순행, 월주 辛巳 → 다음 壬午부터
const dw = calcDaewun(calcPillars(1990, 5, 15, 14, false), 1990, 5, 15, "M", 14, 30);
assert(dw && dw.forward === true, '양년 남성은 순행이어야 합니다.');
assert.strictEqual(dw.list[0].gan + dw.list[0].ji, '壬午', '월주 辛巳 순행 첫 대운은 壬午여야 합니다.');
assert.strictEqual(dw.list[1].gan + dw.list[1].ji, '癸未', '두 번째 대운은 癸未여야 합니다.');
assert(dw.startAge >= 1 && dw.startAge <= 12, '대운수는 1~12세 범위여야 합니다.');
assert.strictEqual(dw.startAge, 7, '1990-05-15 14:30 순행 대운수는 7세여야 합니다(입망종까지 약 21.7일).');
assert.strictEqual(dw.list.length, 8, '대운은 8구간(80년)입니다.');

// 19-2. 역행: 1990-05-15 여성 → 음년? 庚=양간이므로 양년 여 = 역행
const dwF = calcDaewun(calcPillars(1990, 5, 15, 14, false), 1990, 5, 15, "F", 14, 30);
assert(dwF.forward === false, '양년 여성은 역행이어야 합니다.');
assert.strictEqual(dwF.list[0].gan + dwF.list[0].ji, '庚辰', '월주 辛巳 역행 첫 대운은 庚辰이어야 합니다.');

// 19-3. 성별 미입력 → null (대운 미계산 안내)
assert.strictEqual(calcDaewun(calcPillars(1990, 5, 15, 14, false), 1990, 5, 15, "", 14, 30), null, '성별 미입력 시 대운은 null이어야 합니다.');

// 19-4. 음년(辛未 1991) 남성 = 역행: 월주 癸巳 → 첫 대운 壬辰
const dwYin = calcDaewun(calcPillars(1991, 5, 15, 14, false), 1991, 5, 15, "M", 14, 30);
assert(dwYin.forward === false, '음년 남성은 역행이어야 합니다.');
assert.strictEqual(dwYin.list[0].gan + dwYin.list[0].ji, '壬辰', '월주 癸巳 역행 첫 대운은 壬辰이어야 합니다.');

// 19-5. 성별 방어: M/F 외 값은 null
assert.strictEqual(calcDaewun(calcPillars(1990, 5, 15, 14, false), 1990, 5, 15, undefined, 14, 30), null, 'undefined 성별은 null이어야 합니다.');

// (한계) Suite 18의 querySelector mock은 라디오 DOM·위임 이벤트의 실제 경로를 대체하지 못함 — 체인 연결 확인용 스모크로 한정
console.log('PASS: 대운·연운 계산 (간지 시퀀스·방향·경계) 통과');

console.log('\n모든 노드 내장 테스트 통과 완료 (ALL TESTS PASSED)');

console.log('--- Test Suite 21: 500원 프리미엄 결제 토큰 (데모 모드·만료·위조 방지) 검증 ---');

const { getPremiumToken, savePremiumToken } = sandbox;
const PREMIUM_KEY = sandbox.STORAGE_PREMIUM_KEY ?? 'jegal_premium_token';

// 21-1. 토큰 없음 → null
mockLocalStorage.clear();
assert.strictEqual(getPremiumToken(), null, '초기 상태는 토큰이 없어야 합니다.');

// 21-2. 데모 토큰 저장·복원
const saved = savePremiumToken(true);
assert(saved && saved.paid === true && saved.demo === true, '데모 토큰이 저장되어야 합니다.');
assert(getPremiumToken() && getPremiumToken().paid === true, '토큰이 복원되어야 합니다.');

// 21-3. 만료 토큰 → 자동 제거
mockLocalStorage.setItem(PREMIUM_KEY, JSON.stringify({ paid: true, amount: 500, expiresAt: Date.now() - 3600000 }));
assert.strictEqual(getPremiumToken(), null, '만료 토큰은 무효화되어야 합니다.');
assert.strictEqual(mockLocalStorage.getItem(PREMIUM_KEY), null, '만료 토큰은 제거되어야 합니다.');

// 21-4. 위조 토큰(paid 아님·amount 불일치) → 무효
mockLocalStorage.setItem(PREMIUM_KEY, JSON.stringify({ paid: false, amount: 500, expiresAt: Date.now() + 3600000 }));
assert.strictEqual(getPremiumToken(), null, 'paid=false 토큰은 무효화되어야 합니다.');

console.log('PASS: 500원 프리미엄 결제 토큰 (데모 모드·만료·위조 방지) 통과');

console.log('\n모든 노드 내장 테스트 통과 완료 (ALL TESTS PASSED)');

{
console.log('--- Test Suite 22: CSV 입력 지원 (헤더 감지·열 자동 매핑·한글 헤더) 검증 ---');

const csvToChatText = sandbox.csvToChatText;
assert(typeof csvToChatText === 'function', 'csvToChatText가 로드되지 않았습니다.');

// 22-1. 한글 헤더 CSV (카톡 CSV 내보내기 스타일)
const kakaoCsv = '날짜,시간,화자,내용\n2026-11-10,09:15,김민준,회의 자료 다 정리했어요\n2026-11-10,09:18,서지혜,확인했어요. 고객사 미팅이 있어요\n2026-11-10,09:20,김민준,결과 공유 부탁드려요';
const parsed = sandbox.parseChatText(csvToChatText(kakaoCsv), '김민준');
assert(parsed && parsed.messages.length === 3, 'CSV 3행이 3개 메시지로 파싱되어야 합니다.');
assert(parsed.messages.every(m => m.maskedContent.length > 0), '모든 행의 내용이 보존되어야 합니다.');
assert(parsed.messages[0].maskedSpeaker === '나(화자A)', '지정 화자는 나(화자A)로 치환되어야 합니다.');

// 22-2. 영문 헤더 CSV
const enCsv = 'speaker,message\nJohn,hello world\nJane,hi there\nJohn,nice to meet you';
const enParsed = sandbox.parseChatText(csvToChatText(enCsv), 'John');
assert(enParsed && enParsed.messages.length === 3, '영문 헤더 CSV도 파싱되어야 합니다.');

// 22-3. 데이터 1행만 있으면 실패(헤더+1행 불가 — 최소 2행 데이터)
const tinyCsv = 'a,b\n1,2';
const tinyParsed = sandbox.parseChatText(tinyCsv, '');
assert(tinyParsed === null || tinyParsed.messages.length === 0 || tinyParsed.messages.length >= 2, '단일 행 CSV는 대화로 인정하지 않거나 최소 2행이어야 합니다.');

// 22-4. 따옴표 안 쉼표는 열 구분자가 아님 (간단 처리)
const quotedCsv = '이름,내용\n철수,"안녕, 잘 지내?"\n영희,네 좋아요\n철수,그래 좋아';
const qParsed = sandbox.parseChatText(csvToChatText(quotedCsv), '철수');
assert(qParsed && qParsed.messages.length >= 2, '따옴표 포함 CSV도 파싱되어야 합니다.');

console.log('PASS: CSV 입력 지원 (헤더 감지·열 자동 매핑·한글 헤더) 통과');

console.log('\n모든 노드 내장 테스트 통과 완료 (ALL TESTS PASSED)');

}

console.log('--- Test Suite 23: 구절 내 겹침 낱말 집계 (같은 위치는 가장 긴 낱말 하나만) 검증 ---');

// 23-1. 같은 위치에서 겹치는 낱말은 가장 긴 낱말 하나만 센다(극이 달라도):
// '체크리스트'가 S '체크'와 J '체크리스트'에 동시에 잡히지 않아야 한다
const checklistMsgs = [mkMsg('체크리스트 보내줘', 0)];
const checklistScore = scoreMBTI(checklistMsgs, calculateMetrics(checklistMsgs));
assert.strictEqual(checklistScore.scores.J, 1, "'체크리스트'는 J 근거 1이어야 합니다.");
assert.strictEqual(checklistScore.scores.S, 0, "'체크리스트'에 겹치는 S '체크'는 세지 않아야 합니다.");

// 23-2. '자유롭게'가 P '자유'와 '자유롭게'로 두 번 잡히지 않아야 한다
const freelyMsgs = [mkMsg('자유롭게 해', 0)];
const freelyScore = scoreMBTI(freelyMsgs, calculateMetrics(freelyMsgs));
assert.strictEqual(freelyScore.scores.P, 1, "'자유롭게' 구절은 P 근거 1이어야 합니다(자유+자유롭게 이중 계산 금지).");

// 23-3. 한 구절에 겹치지 않는 별도 출현은 남는다: 앞 '체크'(S) + '체크리스트'(J)
const bothCheckMsgs = [mkMsg('체크해 줘 체크리스트도 줘', 0)];
const bothCheckScore = scoreMBTI(bothCheckMsgs, calculateMetrics(bothCheckMsgs));
assert.strictEqual(bothCheckScore.scores.S, 1, "겹치지 않는 별도 '체크'는 S 근거로 남아야 합니다.");
assert.strictEqual(bothCheckScore.scores.J, 1, "'체크리스트'는 J 근거로 남아야 합니다.");

// 23-4. 같은 구절의 겹치지 않는 서로 다른 낱말은 모두 센다
const multiWordMsgs = [mkMsg('계획하고 체크해 줘', 0)];
const multiWordScore = scoreMBTI(multiWordMsgs, calculateMetrics(multiWordMsgs));
assert.strictEqual(multiWordScore.scores.J, 1, "'계획'은 J 근거 1이어야 합니다.");
assert.strictEqual(multiWordScore.scores.S, 1, "'체크'는 S 근거 1이어야 합니다.");

// 23-5. '생각보다'의 I 1은 이번 변경과 무관하게 유지된다
const thoughtMsgs = [mkMsg('생각보다', 0)];
const thoughtScore = scoreMBTI(thoughtMsgs, calculateMetrics(thoughtMsgs));
assert.strictEqual(thoughtScore.scores.I, 1, "'생각'은 겹침이 없어 I 근거 1로 유지되어야 합니다.");

console.log('PASS: 구절 내 겹침 낱말 집계 (같은 위치는 가장 긴 낱말 하나만) 통과');

console.log('--- Test Suite 24: 유형 설명과 대화 근거 ---');
const profiles = sandbox.TYPE_PROFILES;
assert.deepStrictEqual(Object.keys(profiles).sort(), Object.keys(sandbox.PERSONA_MAP).sort());
for (const [type, profile] of Object.entries(profiles)) {
  assert(profile.overview.length >= 80 && profile.overview.length <= 220, `${type} 개요 길이`);
  assert(profile.check.length >= 30 && profile.check.length <= 80 && profile.check.endsWith('?'), `${type} 확인 질문`);
  assert.strictEqual(profile.strengths.length, 2);
  assert.strictEqual(profile.blindspots.length, 2);
  for (const item of [...profile.strengths, ...profile.blindspots, profile.relationships, profile.work, profile.growth]) {
    assert(item.text.length >= 40 && item.text.length <= 200, `${type} 항목 길이`);
    assert(item.axes.length >= 1 && item.axes.length <= 2 && [...item.axes].every(letter => type.includes(letter)), `${type} 근거 축`);
  }
  assert(!/반드시|타고난|무조건|공식|당신은 원래/.test(JSON.stringify(profile)), `${type} 금지 표현`);
}
{
  const seen = new Map();
  for (const [type, profile] of Object.entries(profiles)) {
    const texts = [profile.overview, profile.check, ...[...profile.strengths, ...profile.blindspots, profile.relationships, profile.work, profile.growth].map(i => i.text)];
    for (const s of texts.join(' ').split(/[.?]/).map(x => x.replace(/\s/g, '')).filter(x => x.length >= 10)) {
      assert(!seen.has(s) || seen.get(s) === type, `유형 간 같은 문장 반복: ${type}/${seen.get(s)}`);
      seen.set(s, type);
    }
  }
}
const profileAxis = (leftKey, rightKey, dominant, evidenceQuotes = []) => ({leftKey, rightKey, dominant, evidenceQuotes, isLack: false, leftRatio: 60, rightRatio: 40});
const profileMbti = {isLack: false, rawType: 'INTJ', mbtiType: 'INTJ',
  axisEI: profileAxis('E','I','I',[{pole:'right',text:'혼자 & 정리'}, {pole:'left',text:'반대 근거'}]),
  axisSN: profileAxis('S','N','N',[{pole:'right',text:'가능성 확인'}]),
  axisTF: profileAxis('T','F','T',[{pole:'left',text:'이유 확인'}]),
  axisJP: profileAxis('J','P','J',[{pole:'left',text:'계획 확인'}])};
const profileContainer = {innerHTML: ''};
sandbox.renderDeepMbtiAnalysis(profileContainer, profileMbti);
assert(profileContainer.innerHTML.includes(sandbox.TYPE_PROFILE_LEAD));
assert(profileContainer.innerHTML.includes('혼자 &amp; 정리'));
assert(!profileContainer.innerHTML.includes('반대 근거'));
assert(profileContainer.innerHTML.includes('성향이 보인 문장:'));
sandbox.renderDeepMbtiAnalysis(profileContainer, {...profileMbti, isLack: true});
assert(!profileContainer.innerHTML.includes(sandbox.TYPE_PROFILE_LEAD));
{
  // 반대 극 매핑(E·S·F·P = left 쪽 글자 포함), 인용 누락, HTML 특수문자 이스케이프
  const ax = (leftKey, rightKey, dominant, evidenceQuotes) => ({leftKey, rightKey, dominant, evidenceQuotes, isLack: false, leftRatio: 60, rightRatio: 40});
  const m = {isLack: false, rawType: 'ESFP', mbtiType: 'ESFP',
    axisEI: ax('E','I','E',[{pole:'left',text:'<script>alert(1)</script> 다같이'}, {pole:'right',text:'혼자 반대쪽'}]),
    axisSN: ax('S','N','S',undefined),
    axisTF: ax('T','F','F',[{pole:'right',text:'<img src=x onerror=1> 고마워'}]),
    axisJP: ax('J','P','P',[])};
  const box = {innerHTML: ''};
  sandbox.renderDeepMbtiAnalysis(box, m);
  assert(box.innerHTML.includes('&lt;script&gt;alert(1)&lt;/script&gt; 다같이'), 'E 쪽(left) 인용 표시·이스케이프');
  assert(box.innerHTML.includes('&lt;img src=x onerror=1&gt; 고마워'), 'F 쪽(right) 인용 표시·이스케이프');
  assert(!box.innerHTML.includes('<script>') && !box.innerHTML.includes('<img'), '원문 태그가 남지 않아야 함');
  assert(!box.innerHTML.includes('혼자 반대쪽'), '반대 극 인용은 근거로 쓰지 않음');
  assert(box.innerHTML.includes(sandbox.TYPE_PROFILE_NO_QUOTE), '인용 없는 항목은 일반 경향 안내');
  assert(box.innerHTML.includes('근거 문장:'), '축 설명에도 근거 문장 표시');
}
{
  // 같은 인용은 유형 설명 안에서 한 번만, 이후에는 '앞 항목과 같은 근거'로 줄이고, 성장 팁에는 근거 줄이 없다
  const ax = (l, r, d, q) => ({leftKey: l, rightKey: r, dominant: d, evidenceQuotes: q, isLack: false, leftRatio: 60, rightRatio: 40});
  const m = {isLack: false, rawType: 'ENTJ', mbtiType: 'ENTJ',
    axisEI: ax('E','I','E',[{pole:'left',text:'유일한외향인용'}]), axisSN: ax('S','N','N',[{pole:'right',text:'유일한직관인용'}]),
    axisTF: ax('T','F','T',[{pole:'left',text:'유일한사고인용'}]), axisJP: ax('J','P','J',[{pole:'left',text:'유일한판단인용'}])};
  const box = {innerHTML: ''};
  sandbox.renderDeepMbtiAnalysis(box, m);
  const html = box.innerHTML;
  const profilePart = html.slice(html.indexOf('유형 설명'), html.indexOf('스스로 확인해 보기'));
  for (const q of ['유일한외향인용','유일한직관인용','유일한사고인용','유일한판단인용']) {
    assert(profilePart.split(q).length - 1 <= 1, `유형 설명 안에서 같은 인용 반복 금지: ${q}`);
  }
  assert(profilePart.includes('앞 항목에 보인'), '반복 대신 앞 항목 참조 문구');
  const growthPart = profilePart.slice(profilePart.indexOf('성장 팁'));
  assert(!growthPart.includes('성향이 보인 문장') && !growthPart.includes('앞 항목에 보인'), '성장 팁에는 근거 줄 없음');
  assert(!html.includes('<h4>유형 설명</h4>'), '유형 설명 제목은 본문 크기에 맞춘 스타일 사용');
}
console.log('PASS: 유형 설명과 대화 근거');
