// v3.3 2차 피처 확장 단위·회귀·인용 일치 테스트 (100% 결정론, 합성 데이터 전용)
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

function loadApp() {
  const html = fs.readFileSync('index.html', 'utf8');
  const listeners = new Map();
  const els = new Map();
  const store = new Map();
  const element = (id = '') => ({
    id,
    value: '', textContent: '', innerHTML: '', className: '', style: {}, parentElement: { style: {} },
    checked: false, disabled: false, children: [],
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener(type, fn) { listeners.set(`${id}:${type}`, fn); },
    append(...c) { this.children.push(...c); },
    appendChild(c) { this.children.push(c); },
    removeChild() {},
    replaceChildren() { this.children = []; },
    scrollIntoView() {}, focus() {}, click() {}, closest() { return null; },
    getContext() {
      return new Proxy({}, {
        get: (t, k) => k === 'measureText' ? (s => ({ width: String(s).length * 10 })) : (k in t ? t[k] : () => {}),
        set: (t, k, v) => { t[k] = v; return true; }
      });
    }
  });
  const sandbox = {
    console,
    setTimeout() {},
    clearTimeout() {},
    alert() {},
    requestAnimationFrame(fn) { fn(); },
    localStorage: {
      getItem: k => store.has(k) ? store.get(k) : null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k),
      clear: () => store.clear()
    },
    document: {
      getElementById(id) { if (!els.has(id)) els.set(id, element(id)); return els.get(id); },
      createElement: () => element(),
      body: element('body'),
      addEventListener() {},
      querySelector() { return null; },
      querySelectorAll() { return []; }
    },
    window: { addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) }
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], sandbox);
  return { app: sandbox, els, listeners };
}

const { app, els, listeners } = loadApp();
const mk = (maskedContent, isTarget = true, extra = {}) => ({
  maskedContent,
  isTarget,
  date: extra.date || '2026-12-18',
  hour: 'hour' in extra ? extra.hour : 14,
  minute: 'minute' in extra ? extra.minute : 0,
  maskedSpeaker: isTarget ? '나(화자A)' : '화자B'
});

// 1. 높임말 동의어·활용형 동일 기준선 (TF·JP 오판·보류 해소)
{
  const parityCases = [
    ['감사해요', '감사합니다', 'F'],
    ['감사해요', '감사드립니다', 'F'],
    ['고마워요', '고마웠어요', 'F'],
    ['아쉽네요', '아쉬워요', 'F'],
    ['안타깝네요', '안타까워요', 'F'],
    ['다행이야', '다행입니다', 'F'],
    ['고생 많았어', '고생 많으셨어요', 'F'],
    ['보류할게', '보류해요', 'P'],
    ['보류할게', '보류하겠습니다', 'P'],
    ['나중에 정하자', '나중에 정해요', 'P'],
    ['나중에 정하자', '나중에 정할게요', 'P'],
    ['미루자', '미뤄요', 'P'],
    ['계획은 안 세우고 가자', '계획은 안 세워요', 'P'],
    ['미리 확인하자', '사전에 확인하자', 'J'],
    ['일정 정하자', '일정 정해요', 'J'],
    ['일정 정하자', '일정 정할게요', 'J']
  ];
  for (const [casual, polite, pole] of parityCases) {
    const a = app.scoreMBTI([mk(casual)], {});
    const b = app.scoreMBTI([mk(polite)], {});
    assert(a.scores[pole] > 0, `${casual}: ${pole} > 0 이어야 함`);
    assert.equal(a.scores[pole], b.scores[pole], `${casual} vs ${polite}: 높임말 동의어 ${pole} 점수 동일`);
  }
  assert.equal(app.scoreMBTI([mk('계획은 안 세워요')], {}).scores.J, 0, '계획 안 세워요는 J가 아님');
}

// 2. 「~지 말고」류 부정 및 대비절 보존
{
  for (const [text, negatedPole] of [
    ['원칙만 따지지 마세요', 'T'],
    ['계획 세우지 말고 그냥 가자', 'J'],
    ['감정적으로 굴지 마', 'F'],
    ['혼자 고민하지 마요', 'I'],
    ['미루지 말고 바로 시작하자', 'P'],
    ['계획 말고 즉흥으로 가자', 'J'],
    ['감정 말고 논리로 보자', 'F']
  ]) {
    const r = app.scoreMBTI([mk(text)], {});
    assert.equal(r.scores[negatedPole], 0, `${text}: 부정된 ${negatedPole}는 0이어야 함`);
  }
  const contrastJ = app.scoreMBTI([mk('미루지 말고 미리 정리하자')], {});
  assert.equal(contrastJ.scores.P, 0, '미루지 말고는 P에서 제외');
  assert(contrastJ.scores.J > 0, '뒤따르는 미리·정리는 J로 유지');

  const chained = app.scoreMBTI([mk('계획 세우고 미루지 말고 진행하자')], {});
  assert(chained.scores.J > 0, '연결어미 앞의 계획은 J로 유지');
  assert.equal(chained.scores.P, 0, '연결어미 뒤 미루지 말고는 P에서 제외');

  const contrastT = app.scoreMBTI([mk('감정 말고 논리로 해결하자')], {});
  assert.equal(contrastT.scores.F, 0);
  assert(contrastT.scores.T > 0);
}

// 3. 「생각 정리」「마음이 편해」류 관용 표현 제외 및 본래 감정 유지
{
  for (const text of ['생각 정리 좀 하고 올게', '생각을 정리하는 중이야', '마음 정리 좀 할래', '정리해고 기사를 봤어']) {
    assert.equal(app.scoreMBTI([mk(text)], {}).scores.J, 0, `${text}: 관용 표현은 J 제외`);
  }
  assert(app.scoreMBTI([mk('일정 정리해서 공유할게요')], {}).scores.J > 0, '실제 일정 정리는 J 유지');

  for (const text of [
    '원칙대로 해야 마음이 편해요',
    '이렇게 해야 마음이 편할 것 같아요',
    '마음 편하게 먹어요',
    '이 시안이 마음에 들어요',
    '오늘 시작하기로 마음먹었어',
    '내 마음대로 할래'
  ]) {
    assert.equal(app.scoreMBTI([mk(text)], {}).scores.F, 0, `${text}: 관용 표현은 F 제외`);
  }
  assert.equal(app.scoreMBTI([mk('마음 편하게 먹어')], {}).scores.P, 0, '마음 편하게 관용은 P 제외');
  assert.equal(app.scoreMBTI([mk('마음의 준비가 필요해')], {}).scores.J, 0, '마음의 준비 관용은 J 제외');
  assert.equal(app.scoreMBTI([mk('그 문제는 일단락됐어')], {}).scores.P, 0, '일단락은 P 제외');
  assert.equal(app.scoreMBTI([mk('일정 부분 동의해요')], {}).scores.J, 0, '일정 부분은 J 제외');

  assert(app.scoreMBTI([mk('마음이 아팠어요')], {}).scores.F > 0, '진짜 감정 표현은 F 유지');
  assert(app.scoreMBTI([mk('나는 편하게 쉬겠다')], {}).scores.P > 0, '독립된 편하게는 P 유지');
}

// 4. 인용·전달 화법(「걔가 ~래」) 제외 및 전 축 타인 상태·감정 가드
{
  const hearsayCases = [
    ['걔가 어제 속상했대', 'F'],
    ['친구가 계획 다 세웠대요', 'J'],
    ['걔가 자기는 즉흥적이래', 'P'],
    ['민수가 집에서 혼자 쉰대', 'I'],
    ['친구가 "혼자 있고 싶어"라고 했어', 'I'],
    ['오늘 많이 피곤하대요', 'I'],
    ['그녀가 합리적이래', 'T'],
    ['동료가 꼼꼼하대', 'S'],
    ['걔가 새로운 아이디어가 있대', 'N'],
    ['친구가 다 같이 모이자고 했어', 'E']
  ];
  for (const [text, pole] of hearsayCases) {
    assert.equal(app.scoreMBTI([mk(text)], {}).scores[pole], 0, `${text}: 인용·전달 화법은 ${pole}=0`);
  }

  // 전달 뒤 화자 자신의 반응·결정은 보존
  const momConcern = app.scoreMBTI([mk('엄마 어제 허리 아프다고 하셔서 마음이 쓰였어요')], {});
  assert(momConcern.scores.F > 0, '전달 화법 뒤 화자 본인 반응(마음이 쓰였어요)은 F 유지');
  const friendVsSelf = app.scoreMBTI([mk('걔가 계획 세웠다고 했는데 나는 그냥 흐름대로 갈래')], {});
  assert.equal(friendVsSelf.scores.J, 0, '전달된 타인 계획은 J 제외');
  assert(friendVsSelf.scores.P > 0, '화자 본인 흐름대로는 P 유지');

  // 화자 자신의 생각 서술은 보존
  assert(app.scoreMBTI([mk('나는 그게 논리적이라고 생각해')], {}).scores.T > 0);

  // 모든 축에 타인 높임 상태/성향 서술 가드 적용
  const honorificOtherCases = [
    ['오늘 신나시겠어요', 'E'],
    ['혼자 계시네요', 'I'],
    ['정말 꼼꼼하시네요', 'S'],
    ['상상력이 풍부하시네요', 'N'],
    ['완전 합리적이시네요', 'T'],
    ['많이 속상하시죠', 'F'],
    ['정말 계획적이시네요', 'J'],
    ['되게 즉흥적이시네요', 'P']
  ];
  for (const [text, pole] of honorificOtherCases) {
    assert.equal(app.scoreMBTI([mk(text)], {}).scores[pole], 0, `${text}: 타인 높임 상태·성향은 ${pole}=0`);
  }
  // 1인칭 상태 및 요청 표현은 유지
  assert(app.scoreMBTI([mk('나는 속상해')], {}).scores.F > 0);
  assert(app.scoreMBTI([mk('나는 차분해')], {}).scores.I > 0);
  assert(app.scoreMBTI([mk('참석 여부 체크해 주세요')], {}).scores.S > 0);
}

// 5. 반어·농담 표지(ㅋㅋ·ㅎㅎ 동반 부정) 처리 및 정상 웃음 보존
{
  for (const [text, pole] of [
    ['계획은 무슨ㅋㅋ', 'J'],
    ['계획은 바뀌라고 있는 거지ㅋㅋ', 'J'],
    ['논리적이긴 뭐가 논리적이야ㅎㅎ', 'T'],
    ['참 계획적이네ㅋㅋ', 'J'],
    ['참 논리적이시네ㅋㅋ', 'T'],
    ['좋아서 그러겠냐ㅋㅋ', 'F'],
    ['고맙긴 뭐가 고마워ㅎㅎ', 'F'],
    ['계획 다 짰어 농담이야ㅋㅋ', 'J'],
    ['혼자 살 거야ㅋㅋ 장난이야', 'I']
  ]) {
    assert.equal(app.scoreMBTI([mk(text)], {}).scores[pole], 0, `${text}: 반어·농담 표지는 ${pole}=0`);
  }
  assert(app.scoreMBTI([mk('언젠가 작은 서점을 상상했어ㅎㅎ')], {}).scores.N > 0, '일반 웃음 동반 발화는 유지');
  assert(app.scoreMBTI([mk('오늘 안에 날짜 확정합시다ㅋㅋ')], {}).scores.J > 0, '단호한 제안+웃음은 J 유지');
}

// 6. 대화 구조 피처 (응답 지연 대리 지표 · 주제 전환 주도 · 계획 제안 빈도 · 근거 대 공감 비율)
{
  // 6-1. 연속 발화 기반 응답 지연 대리 지표 (타임스탬프 없는 대화)
  const batchedChat = [
    mk('야 나 아까 생각난 게 있어', true, { hour: undefined, minute: undefined }),
    mk('이거 순서부터 정리하고', true, { hour: undefined, minute: undefined }),
    mk('자료도 같이 모아 보자', true, { hour: undefined, minute: undefined }),
    mk('응 좋아', false, { hour: undefined, minute: undefined }),
    mk('내일 오전에는 일정표 공유하고', true, { hour: undefined, minute: undefined }),
    mk('오후에는 회의 안건도 확정하자', true, { hour: undefined, minute: undefined })
  ];
  const batchedMetrics = app.calculateMetrics(batchedChat);
  assert.equal(batchedMetrics.utterancePatterns.latencyProxy.source, 'turn-proxy');
  assert(batchedMetrics.utterancePatterns.latencyProxy.avgBurstLen >= 2);
  assert.equal(batchedMetrics.utterancePatterns.latencyProxy.consecutivePattern, '연속 몰아말하기');

  const quickChat = [
    mk('오늘 3시에 볼까?', true, { hour: undefined, minute: undefined }),
    mk('응 좋아', false, { hour: undefined, minute: undefined }),
    mk('오케이 확인!', true, { hour: undefined, minute: undefined }),
    mk('어디서 만날래?', false, { hour: undefined, minute: undefined }),
    mk('강남역!', true, { hour: undefined, minute: undefined })
  ];
  const quickMetrics = app.calculateMetrics(quickChat);
  assert.equal(quickMetrics.utterancePatterns.latencyProxy.consecutivePattern, '즉답 교대');

  // 6-2. 주제 전환 주도
  const shiftLeaderChat = [
    mk('오늘 회의 안건부터 정리할까요?', true, { hour: 10, minute: 0 }),
    mk('네 안건 확인했어요.', false, { hour: 10, minute: 1 }),
    mk('그나저나 다음 달 워크숍 장소도 예약해야 해요.', true, { hour: 10, minute: 3 }),
    mk('네 장소 찾아볼게요.', false, { hour: 10, minute: 4 }),
    mk('아 맞다, 점심 메뉴 투표도 올려 둘게요.', true, { hour: 10, minute: 6 })
  ];
  const shiftMetrics = app.calculateMetrics(shiftLeaderChat);
  assert(shiftMetrics.turnStructure.topicShift.targetTopicShiftCount >= 2);
  assert(shiftMetrics.turnStructure.topicShift.topicShiftLeadShare > 0.6);
  assert.equal(shiftMetrics.turnStructure.topicShift.leader, 'target');

  const partnerShiftChat = [
    mk('오늘 프로젝트 일정 확인했어?', false, { hour: 10, minute: 0 }),
    mk('응 확인했어.', true, { hour: 10, minute: 1 }),
    mk('그나저나 주말에 등산 갈래?', false, { hour: 10, minute: 2 }),
    mk('응 좋아.', true, { hour: 10, minute: 3 }),
    mk('아 맞다, 카메라 챙겨 와!', false, { hour: 10, minute: 4 })
  ];
  const partnerShiftMetrics = app.calculateMetrics(partnerShiftChat);
  assert.equal(partnerShiftMetrics.turnStructure.topicShift.leader, 'partner');

  // 첫 발화와 같은 주제 세션 재개는 주제 전환으로 부풀리지 않음
  const sameTopicResume = [
    mk('프로젝트 예산과 일정 자료 확인했어요', true, { hour: 9, minute: 0 }),
    mk('네 프로젝트 예산 자료 검토 중이에요', false, { hour: 9, minute: 2 }),
    mk('프로젝트 예산 일정 확정했어', true, { hour: 11, minute: 30 })
  ];
  const resumeMetrics = app.calculateMetrics(sameTopicResume);
  assert.equal(resumeMetrics.turnStructure.topicShift.totalTopicShifts, 0, '첫 발화와 동일 주제 세션 재개는 주제 전환 0건');

  // 6-3. 계획·일정 제안 빈도 (JP) + 가드 검증
  const jLeadChat = [
    mk('다음 주 화요일 3시에 회의실에서 보자', true),
    mk('금요일까지 자료 제출해 주세요', true),
    mk('일정 잡아서 공지 올릴게요', true),
    mk('응 알겠어', false)
  ];
  const pLeadChat = [
    mk('그때 가서 상황 보고 정하자', true),
    mk('일단 보류하고 나중에 정해요', true),
    mk('계획은 안 세우고 편한 대로 갈래', true),
    mk('응 알겠어', false)
  ];
  const jStruct = app.calculateMetrics(jLeadChat).turnStructure.planningProposal;
  const pStruct = app.calculateMetrics(pLeadChat).turnStructure.planningProposal;
  assert(jStruct.proposalCount >= 3 && jStruct.proposalShare > 0.8);
  assert(pStruct.flexibleCount >= 3 && pStruct.proposalShare < 0.2);

  // 가드 실패 조건: 타인 전달·부정·반어 표현은 계획 제안 빈도에 섞이면 안 됨
  const guardedPlan = app.extractPlanningProposalSignals('걔가 다음 주 화요일 3시에 만나자고 했대. 일정 잡지 말고');
  assert.equal(guardedPlan.proposal, 0, '전달·부정된 일정 제안은 카운트 0');

  // 6-4. 근거 제시 대 공감 응답 비율 (TF) + 가드 검증
  const tReplyChat = [
    mk('왜 이렇게 결정했어?', false),
    mk('왜냐하면 비용이 적기 때문이에요. 논리적으로 따져 보면 효율이 높아요', true),
    mk('다른 대안은 없어?', false),
    mk('원인을 비교해 보면 이 기준이 타당합니다', true)
  ];
  const fReplyChat = [
    mk('오늘 발표 너무 떨렸어', false),
    mk('오늘 발표 고생 많으셨어요. 정말 다행입니다 응원해요', true),
    mk('실수한 것 같아 속상해', false),
    mk('많이 아쉽고 서운했겠어요. 진심으로 공감해요', true)
  ];
  const tStruct = app.calculateMetrics(tReplyChat).turnStructure.reasoningEmpathy;
  const fStruct = app.calculateMetrics(fReplyChat).turnStructure.reasoningEmpathy;
  assert(tStruct.reasoningShare > 0.7 && tStruct.replyReasoningCount >= 2);
  assert(fStruct.empathyShare > 0.7 && fStruct.replyEmpathyCount >= 2);

  const guardedTf = app.extractReasoningEmpathySignals('이렇게 해야 마음이 편해. 걔가 어제 속상했대. 원인 따지지 마세요');
  assert.equal(guardedTf.reasoning, 0);
  assert.equal(guardedTf.empathy, 0);

  // 선행 독백이 있어도 응답 비율(reasoningEmpathy)은 상대 발화 뒤 응답만으로 계산
  const monologueThenEmpatheticReply = [
    mk('내가 논리적으로 원인과 기준을 분석해 봤어', true, { hour: 10, minute: 0 }),
    mk('객관적 대안을 검증할 필요가 있어', true, { hour: 10, minute: 1 }),
    mk('오늘 발표 너무 힘들었어', false, { hour: 10, minute: 3 }),
    mk('오늘 발표 고생 많으셨어요. 진심으로 응원해요', true, { hour: 10, minute: 4 })
  ];
  const monoStruct = app.calculateMetrics(monologueThenEmpatheticReply).turnStructure.reasoningEmpathy;
  assert.equal(monoStruct.replyReasoningCount, 0, '상대 발화 전 독백은 응답 근거에 섞이지 않음');
  assert(monoStruct.replyEmpathyCount >= 2 && monoStruct.empathyShare === 1, '실제 응답 기준 공감 비율이 1이어야 함');
  assert(monoStruct.allReasoningCount >= 2, '전체 발화 집계에는 선행 독백이 보존됨');
}

// 7. 짧은 대화(20발화 미만) 과신 방지 — 신뢰 구간·신뢰도 상한·보류 기준
{
  const eightMsgs = [
    mk('논리적으로 따져 보자 1'),
    mk('객관적인 기준을 세우자 2'),
    mk('원인을 분석해서 해결하자 3'),
    mk('합리적인 대안을 검증하자 4'),
    mk('구조화해서 결론 내자 5'),
    mk('타당한 근거를 확인하자 6'),
    mk('효율적인 원칙을 정하자 7'),
    mk('체계적으로 모순을 잡자 8')
  ];
  const twentyTwoMsgs = [
    ...eightMsgs,
    ...Array.from({ length: 14 }, (_, i) => mk(`오늘 안부 인사 메시지 ${i}`))
  ];
  const shortRes = app.scoreMBTI(eightMsgs, {});
  const longRes = app.scoreMBTI(twentyTwoMsgs, {});
  assert.equal(shortRes.isShortSample, true);
  assert.equal(longRes.isShortSample, false);
  assert(shortRes.axisTF.shrinkagePrior > longRes.axisTF.shrinkagePrior, '20발화 미만은 사전 축소 강도가 더 커야 함');
  const shortWidth = shortRes.axisTF.ci80[1] - shortRes.axisTF.ci80[0];
  const longWidth = longRes.axisTF.ci80[1] - longRes.axisTF.ci80[0];
  assert(shortWidth > longWidth, '20발화 미만은 신뢰 구간 폭이 더 넓어야 함');
  assert(shortRes.axisTF.confidenceScore < 90, '20발화 미만은 90 이상 과신 상한을 넘지 않아야 함');
  assert(shortRes.axisTF.confidenceScore < longRes.axisTF.confidenceScore, '같은 근거량이라도 20발화 미만의 확신도가 더 낮아야 함');

  // 단일 약신호(주제어 0.5 또는 단일 어미 0.7)만 있는 짧은 대화는 보류
  const singleTopicOnly = app.scoreMBTI([
    mk('회의 자료를 보냈어'),
    mk('확인 부탁해'),
    mk('고마워')
  ], {});
  assert.equal(singleTopicOnly.axisEI.isLack, true, '20발화 미만에서 주제어 0.5 단독 신호는 보류해야 함');
  assert.equal(singleTopicOnly.axisEI.holdReason, 'noEvidence');

  const singleEndingOnly = app.scoreMBTI([
    mk('고생 많았어요'),
    mk('내일 또 얘기해'),
    mk('안녕')
  ], {});
  assert.equal(singleEndingOnly.axisTF.isLack, true, '20발화 미만에서 단일 0.7 어미 신호만으로는 보류해야 함');

  // 근소 충돌하는 짧은 대화는 lowConfidence로 보류
  const borderlineShort = app.scoreMBTI([
    mk('모임 가자 1'),
    mk('모임 재밌겠다 2'),
    mk('함께 가자 3'),
    mk('혼자 쉴래 4'),
    mk('조용히 있을래 5')
  ], {});
  assert.equal(borderlineShort.axisEI.isLack, true, '20발화 미만 양극 충돌+낮은 일관성은 보류해야 함');
  assert.equal(borderlineShort.axisEI.holdReason, 'lowConfidence');
}

// 8. 판정 근거 문장 인용이 실제 채점에 쓰인 발화와 일치하는지 검증 (엔진 + UI 통합)
{
  const longSentence = '오늘 오후 3시 반에 회의실에서 만나서 프로젝트 일정표와 체크리스트를 미리 정리해 두고 다음 주 발표 준비를 단계별로 차분히 마무리하면 좋겠어요.';
  const rawChat = [
    '--------------- 2026년 12월 18일 금요일 ---------------',
    '[오후 2:00] 민수 : 걔가 계획 다 세웠대. 나는 몰라',
    `[오후 2:01] 서연 : ${longSentence}`,
    '[오후 2:02] 서연 : 3시 반에 역 앞에서 만나요',
    '[오후 2:03] 민수 : 난 혼자 조용히 있을래 너무 속상해',
    '[오후 2:04] 서연 : 계획은 무슨ㅋㅋ 원칙만 따지지 마세요',
    '[오후 2:05] 서연 : 왜냐하면 데이터와 수치를 객관적으로 검증해야 하기 때문이에요',
    '[오후 2:06] 서연 : 오늘 발표 정말 고생 많으셨어요! 진심으로 감사드립니다',
    '[오후 2:07] 서연 : 다 같이 모여서 이야기해요'
  ].join('\n');

  els.get('rawChatInput').value = rawChat;
  (listeners.get('rawChatInput:input') || (() => {}))();
  listeners.get('speakerSelect:change')({ target: { value: '서연' } });
  const ok = listeners.get('btnAnalyze:click')();
  assert.equal(ok, true);

  const parsed = vm.runInContext('parsedData', app);
  const targetMsgs = parsed.messages.filter(m => m.isTarget);
  const partnerMsgs = parsed.messages.filter(m => !m.isTarget);
  const mbti = vm.runInContext('v2State.mbti', app);

  const targetSentenceSet = new Set();
  for (const m of targetMsgs) {
    m.maskedContent.split(/(?<=[.?!~])\s+|\n+/).forEach(s => {
      const t = s.trim();
      if (t.length >= 2) targetSentenceSet.add(t);
    });
  }
  const partnerSentenceSet = new Set();
  for (const m of partnerMsgs) {
    m.maskedContent.split(/(?<=[.?!~])\s+|\n+/).forEach(s => {
      const t = s.trim();
      if (t.length >= 2) partnerSentenceSet.add(t);
    });
  }

  for (const key of ['axisEI', 'axisSN', 'axisTF', 'axisJP']) {
    const ax = mbti[key];
    if (ax.bestQuote) {
      assert(
        targetMsgs[ax.bestQuote.messageIndex] &&
        targetMsgs[ax.bestQuote.messageIndex].maskedContent.includes(ax.bestQuote.sentence),
        `${key}.bestQuote.messageIndex가 실제 대상 발화 문장을 가리켜야 함`
      );
      assert.equal(partnerSentenceSet.has(ax.bestQuote.sentence), false, `${key}.bestQuote에 타인 발화가 들어가면 안 됨`);
      const shownHits = (ax.bestQuote.displayHits && ax.bestQuote.displayHits.length) ? ax.bestQuote.displayHits : ax.bestQuote.hits;
      for (const hit of shownHits) {
        assert(ax.bestQuote.sentence.includes(hit), `${key}.bestQuote: 표시 매칭어 '${hit}'가 실제 인용 문장 안에 존재해야 함`);
      }
    }
    for (const q of ax.evidenceQuotes || []) {
      const matchedTarget = [...targetSentenceSet].some(ts =>
        q.text.endsWith('...') ? ts.startsWith(q.text.slice(0, -3)) : ts === q.text
      );
      assert.equal(matchedTarget, true, `${key}.evidenceQuotes '${q.text}'가 실제 대상 채점 발화와 일치해야 함`);
      assert.equal([...partnerSentenceSet].some(ps => ps.includes(q.text.replace(/\.\.\.$/, ''))), false, `${key}.evidenceQuotes에 타인 발화 혼입 금지`);
      assert(!q.text.includes('계획은 무슨') && !q.text.includes('따지지 마세요'), '부정·반어 문장은 판정 근거로 인용되면 안 됨');
    }
  }

  // 가상 키워드('시각표현')의 displayHits가 실제 발화 부분 문자열('오후 3시 반')로 하이라이트되는지 검증
  els.get('rawChatInput').value = [
    '[오후 2:00] 민수 : 나는 4시 반에 가',
    '[오후 2:01] 서연 : 오후 3시 반에 역 앞에서 만나요',
    '[오후 2:02] 서연 : 오늘 일정을 미리 정리할게요'
  ].join('\n');
  (listeners.get('rawChatInput:input') || (() => {}))();
  listeners.get('speakerSelect:change')({ target: { value: '서연' } });
  assert.equal(listeners.get('btnAnalyze:click')(), true);
  const timeMbti = vm.runInContext('v2State.mbti', app);
  assert(timeMbti.axisSN.bestQuote && timeMbti.axisSN.bestQuote.displayHits.includes('오후 3시 반'), '시각표현 인용 시 실제 시각 문자열(오후 3시 반)이 displayHits에 있어야 함');
  const quoteGridHtml = els.get('quoteCardsGrid').children
    .flatMap(c => c.children)
    .map(c => `${c.innerHTML} ${c.textContent}`)
    .join('\n');
  assert(quoteGridHtml.includes('<span class="highlight">오후 3시 반</span>'), '원문 근거 카드에 실제 시각 문자열이 하이라이트되어야 함');
  assert(!quoteGridHtml.includes('시각표현'), '가상 사전 키 이름(시각표현)이 카드에 노출되면 안 됨');
  assert(!quoteGridHtml.includes('4시 반'), '타인(민수) 발화가 카드에 노출되면 안 됨');

  // 9. 결정론 보장 (2회 실행 JSON 100% 동일, 순서 불변)
  const sampleMsgs = [
    mk('다 같이 모여서 이야기해요'),
    mk('혼자 조용히 생각할래'),
    mk('왜냐하면 데이터와 근거가 필요하기 때문이에요'),
    mk('고생 많으셨어요 진심으로 감사드립니다'),
    mk('다음 주 화요일 3시에 일정 잡아서 정리할게요'),
    mk('일단 보류하고 나중에 정해요')
  ];
  const r1 = app.scoreMBTI(sampleMsgs, {});
  const r2 = app.scoreMBTI(sampleMsgs, {});
  const rRev = app.scoreMBTI([...sampleMsgs].reverse(), {});
  assert.equal(JSON.stringify(r1), JSON.stringify(r2));
  assert.deepEqual(r1.scores, rRev.scores);
  assert.deepEqual(r1.structureSignals, rRev.structureSignals);

  for (const fn of [
    app.scoreMBTI, app.calculateMetrics, app.extractUtterancePatterns, app.extractTurnStructure,
    app.extractPlanningProposalSignals, app.extractReasoningEmpathySignals,
    app.findReportedSpeechSpans, app.isIdiomaticExclusion, app.isIronicLaughContext, app.isNegatedContext
  ]) {
    assert.doesNotMatch(fn.toString(), /\b(?:Date\.now|Math\.random|fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b/);
  }
}

console.log('PASS: korean_features_v33 (높임말 동의어·지 말고 부정·관용 표현·전달 화법·반어 표지·대화 구조 피처·짧은 대화 과신 방지·인용 일치)');
