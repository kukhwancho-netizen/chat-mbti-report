// v3.2 한국어 카톡·GPT 대화 특화 피처 엔지니어링 단위·회귀 테스트 (100% 결정론, 합성 데이터 전용)
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

function loadApp() {
  const html = fs.readFileSync('index.html', 'utf8');
  const element = () => ({
    value: '', textContent: '', innerHTML: '', style: {}, checked: false, disabled: false,
    children: [], classList: { add() {}, remove() {}, toggle() {} },
    addEventListener() {}, append() {}, appendChild() {}, removeChild() {}, replaceChildren() {},
    getContext() { return null; }
  });
  const els = new Map();
  const store = new Map();
  const sandbox = {
    console,
    setTimeout() {},
    clearTimeout() {},
    alert() {},
    localStorage: {
      getItem: k => store.has(k) ? store.get(k) : null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k),
      clear: () => store.clear()
    },
    document: {
      getElementById(id) { if (!els.has(id)) els.set(id, element()); return els.get(id); },
      createElement: element,
      body: element(),
      querySelector() { return null; },
      querySelectorAll() { return []; }
    }
  };
  vm.createContext(sandbox);
  vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], sandbox);
  return { app: sandbox, els, store };
}

const { app, els } = loadApp();
const mk = (maskedContent, isTarget = true, extra = {}) => ({
  maskedContent,
  isTarget,
  date: extra.date || '2026-12-10',
  hour: extra.hour !== undefined ? extra.hour : 10,
  minute: extra.minute !== undefined ? extra.minute : 0,
  maskedSpeaker: isTarget ? '나(화자A)' : '화자B'
});

// 1. 발화 패턴: 길이 분포 · 연속 발화(버스트) · 질문 비율(URL ? 제외) · 응답 지연 대용 지표
{
  const chat = [
    mk('야 오늘 일정 어때?', true, { hour: 10, minute: 0 }),
    mk('링크 확인해봐 https://example.com/item?id=42', true, { hour: 10, minute: 0 }),
    mk('응 좋지!', false, { hour: 10, minute: 1 }),
    mk('그럼 3시에 보자. 자료는 미리 정리해 갈게. 세부 수치랑 견적도 챙겨서 바로 공유할게', true, { hour: 10, minute: 3 }),
    mk('오케이 3시 확인!', false, { hour: 10, minute: 4 }),
    mk('혹시 안 되는 거 있나요', true, { hour: 10, minute: 5 })
  ];
  const pat = app.extractUtterancePatterns(chat);
  assert.equal(pat.msgCount, 4);
  assert.equal(pat.substantiveCount, 4);
  assert(pat.avgLen > 0 && pat.medianLen > 0);
  assert(pat.shortMsgRate > 0 && pat.longMsgRate >= 0);
  // 1번('어때?'), 4번('있나요') = 2문항; 2번 URL '?id=42'는 질문 아님
  assert.equal(pat.questionCount, 2, 'URL 쿼리 물음표는 질문에서 제외하고 종결어미 질문은 포함해야 함');
  assert.equal(pat.questionRate, 0.5);
  assert.equal(pat.hasBurstStats, true);
  assert.equal(pat.turnCount, 3);
  assert.equal(pat.multiBurstCount, 1);
  assert.equal(pat.maxBurstLen, 2);
  assert.equal(pat.latencyProxy.source, 'timestamp');
  assert.equal(pat.latencyProxy.medianLatency, 1.5);

  // 타임스탬프 없는 GPT 대화: 구조적 교대 기반 응답 지연 대용 지표
  const gptChat = [
    '나: 안녕 이번 프로젝트 가설과 시나리오를 같이 검토해 볼까?',
    'AI: 좋습니다. 어떤 방향을 먼저 살펴볼까요?',
    '나: 응 좋아',
    'AI: 첫 번째 가설부터 보겠습니다.',
    '나: 그래 그럼 전제와 인과 관계를 순서대로 구조화해서 단계별로 자세하게 정리해 줘'
  ].join('\n');
  const parsedGpt = app.parseChatText(gptChat, '나');
  const gptMetrics = app.calculateMetrics(parsedGpt.messages);
  assert.equal(gptMetrics.utterancePatterns.latencyProxy.source, 'turn-proxy');
  assert.equal(gptMetrics.utterancePatterns.latencyProxy.exchangeCount, 4);
  assert.equal(gptMetrics.utterancePatterns.latencyProxy.quickAckReplyRate, 0.5);
  assert(gptMetrics.utterancePatterns.latencyProxy.display.includes('교대 4회'));

  // 1인 단독 메시지: 버스트 통계·응답지연 프록시 모두 비활성
  const solo = app.extractUtterancePatterns([mk('혼자 기록용 메모', true)]);
  assert.equal(solo.hasBurstStats, false);
  assert.equal(solo.burstRate, null);
  assert.equal(solo.latencyProxy.source, 'none');
}

// 2. 어미·종결 표현 (단정/추측/공감/제안) 및 부정·충돌 가드
{
  const assertive = app.extractEndingSignals('이건 먼지임. 원인 확인해야 함');
  assert(assertive.counts.assertive >= 2);
  assert(assertive.signals.some(s => s.pole === 'T' && s.label === '단정 어미'));

  const specDescOnly = app.extractEndingSignals('내일 끝낼 것 같아요');
  assert.equal(specDescOnly.counts.speculative, 1);
  assert.equal(specDescOnly.signals.some(s => s.pole === 'N'), false, '일상 완곡(~것 같아요)은 N 점수를 주지 않음');

  const specHypo = app.extractEndingSignals('완전히 새로운 방향일 수도 있고 다르게 하면 어떨까');
  assert(specHypo.signals.some(s => s.pole === 'N' && s.label === '추측 어미'));

  const emp = app.extractEndingSignals('오늘 발표 고생 많았어요. 정말 다행이다');
  assert.equal(emp.counts.empathy, 2);
  assert(emp.signals.some(s => s.pole === 'F' && s.label === '공감 표현'));

  const sug = app.extractEndingSignals('다 같이 얘기하자');
  assert(sug.counts.suggestion >= 1);
  assert(sug.signals.some(s => s.pole === 'E' && s.label === '제안 어미'));

  // 부정된 공감 표현은 F 점수로 들어가지 않는다
  const negEmp = app.scoreMBTI([mk('걱정 안 돼요'), mk('고맙지 않아요')], {});
  assert.equal(negEmp.scores.F, 0);

  for (const text of ['고맙지는 않다', '고맙진 않아', '좋아하진 않아', '좋아하지는 않아요']) {
    assert.equal(app.scoreMBTI([mk(text)], {}).scores.F, 0, `${text}: 부정된 감정은 점수 제외`);
  }
  assert(app.scoreMBTI([mk('고맙다')], {}).scores.F > 0, '긍정 감정은 유지');
  assert(app.scoreMBTI([mk('고맙지는 않다. 하지만 정말 고맙다')], {}).scores.F > 0, '독립된 긍정은 유지');

  // J 어휘('확정', '정리')가 단정 어미('T')에 가려지지 않고 J로 유지된다
  const jKeep = app.scoreMBTI([mk('오늘 안에 일정 확정하겠습니다'), mk('자료를 정리함')], {});
  assert(jKeep.scores.J > 0);
  assert.equal(jKeep.scores.T, 0);
}

// 3. 턴 구조 (주도 · 호응)
{
  const leaderMsgs = [
    mk('오늘 회의 안건부터 잡을까요?', true, { hour: 9, minute: 0 }),
    mk('일정 먼저 정해요', true, { hour: 9, minute: 1 }),
    mk('네 좋아요', false, { hour: 9, minute: 2 }),
    mk('그럼 다 같이 순서 정하자', true, { hour: 11, minute: 0 })
  ];
  const responsiveMsgs = [
    mk('오늘 발표 너무 떨렸어 어떻게 하지?', false, { hour: 9, minute: 0 }),
    mk('고생 많았어요 정말 다행이다. 지금 마음은 좀 어때요?', true, { hour: 9, minute: 2 }),
    mk('이제 좀 나아졌어 고마워', false, { hour: 9, minute: 5 }),
    mk('응 괜찮아 천천히 쉬어요', true, { hour: 9, minute: 6 })
  ];
  const leadTurn = app.extractTurnStructure(leaderMsgs);
  const respTurn = app.extractTurnStructure(responsiveMsgs);
  assert(leadTurn.initiative.score > respTurn.initiative.score, '대화를 먼저 열고 제안하는 쪽이 주도 지수가 높아야 함');
  assert(respTurn.responsiveness.score > leadTurn.responsiveness.score, '공감·질문 응답으로 호응하는 쪽이 호응 지수가 높아야 함');
}

// 4. 5대 어휘·행동 지표 (계획·일정, 감정, 논리, 사실, 가능성)
{
  const msgs = [
    mk('우선순위와 루틴을 정하고 마감일에 맞춰 진행하자'),
    mk('실측 수치와 증빙 절차 사례를 매뉴얼에 기록했다'),
    mk('가설과 맥락 패턴에서 새로운 시나리오와 전망을 봤어'),
    mk('전제와 인과 관계의 모순을 검증해 대안을 찾자'),
    mk('서운하고 속상했던 진심을 다독여 줘서 감사해요')
  ];
  const r = app.scoreMBTI(msgs, {});
  assert(r.behaviorProfile.planningSchedule >= 2);
  assert(r.behaviorProfile.fact >= 4);
  assert(r.behaviorProfile.possibility >= 4);
  assert(r.behaviorProfile.logic >= 4);
  assert(r.behaviorProfile.emotion >= 3);
}

// 5. 표본 수에 따른 통계 보정 (짧은 대화 축소 추정)
{
  assert(app.samplePrior(2, 1) > app.samplePrior(6, 3));
  assert(app.samplePrior(6, 3) > app.samplePrior(12, 4));
  assert.equal(app.samplePrior(20, 6), 1.0);

  const shortChat = [mk('계획 일정'), mk('체계 정리')];
  const longChat = [
    mk('계획 일정'),
    mk('체계 정리'),
    ...Array.from({ length: 12 }, (_, i) => mk(`일반 안부 메시지 번호 ${i}`))
  ];
  const shortRes = app.scoreMBTI(shortChat, {});
  const longRes = app.scoreMBTI(longChat, {});
  assert.equal(shortRes.scores.J, longRes.scores.J, '어휘 점수 합은 같아도');
  assert(shortRes.axisJP.leftRatio < longRes.axisJP.leftRatio, '표본이 적은 짧은 대화는 50% 쪽으로 더 축소 추정해야 함');
  assert(shortRes.axisJP.shrinkagePrior > longRes.axisJP.shrinkagePrior);
}

// 6. 신뢰도 산출 (근거 수 · 일관성 기반, 낮으면 보류) 및 저장·복원 호환
{
  // 일관성 높은 대화 vs 상반 근거가 엇갈린 대화
  const pureT = app.scoreMBTI([
    mk('논리적으로 따져 보면 원인이 명확해'),
    mk('객관적인 기준과 대안으로 검증하자'),
    mk('인과 관계와 전제의 모순을 분석하자')
  ], {});
  const mixedTF = app.scoreMBTI([
    mk('논리적으로 원인을 분석하자'),
    mk('객관적 기준으로 해결하자'),
    mk('마음이 아프고 감정이 상처받았어'),
    mk('따뜻하게 공감하고 위로해 줘서 고마워')
  ], {});
  assert(pureT.axisTF.consistency > mixedTF.axisTF.consistency);
  assert(pureT.axisTF.confidenceScore > mixedTF.axisTF.confidenceScore);

  // 다수 문장에서 양극 점수가 거의 비슷하게 충돌하면 lowConfidence 보류
  const conflicting = app.scoreMBTI([
    mk('모임에서 여럿이 수다 떨자'),
    mk('혼자 조용히 생각할래'),
    mk('친구들과 외출해서 놀자'),
    mk('방콕하면서 혼자 쉼이 필요해')
  ], {});
  assert.equal(conflicting.axisEI.isLack, true, '양극 근거가 비슷하게 충돌해 일관성·확신도가 낮으면 보류해야 함');
  assert.equal(conflicting.axisEI.holdReason, 'lowConfidence');
  assert.equal(conflicting.axisEI.confidenceScore, 25);
  assert.equal(conflicting.axisEI.confidenceGrade, '보류');

  // 통합 리포트·저장 복원에서도 lowConfidence 보류 사유가 손실되지 않는다
  const box = { innerHTML: '' };
  app.renderDeepMbtiAnalysis(box, conflicting);
  assert(box.innerHTML.includes('일관성이 낮아 방향을 정하지 않았습니다'));

  app.document.getElementById('jpjgConsentSave').checked = true;
  app.__tmpMbti = conflicting;
  vm.runInContext('v2State.mbti = globalThis.__tmpMbti;', app);
  assert.equal(app.jpjgSave('mbti'), true);
  assert.equal(app.jpjgRestore(), true);
  assert(app.document.getElementById('jpjgRestoredMbti').textContent.includes('신뢰도 낮음'));
}

// 7. 근거 문장 추출 (어미·표현 근거 vs 낱말 근거, 대표 문장)
{
  const endingOnly = app.scoreMBTI([
    mk('오늘 고생 많았어요'),
    mk('그래도 다행이다')
  ], {});
  assert.equal(endingOnly.axisTF.dominant, 'F');
  assert.equal(endingOnly.axisTF.evidenceQuotes[0].reasonTag, '어미·표현 근거');
  assert(endingOnly.axisTF.evidenceQuotes[0].signalTypes.includes('공감 표현'));

  const mixedSource = app.scoreMBTI([
    mk('현실적인 실측 데이터를 확인하자'),
    mk('객관적인 논리 기준을 세우자'),
    mk('일정과 계획을 미리 정리하자'),
    mk('친구들과 함께 모여서 이야기하자')
  ], {});
  assert.equal(mixedSource.axisEI.evidenceQuotes[0].reasonTag, '낱말 근거');
}

// 8. 성별 · 말투(반말/존댓말, 이모티콘·웃음 빈도)만으로 축이 기울지 않음 검증
{
  const politeNoEmoji = [
    mk('오늘 저녁에는 집에서 혼자 조용히 생각하고 싶습니다.'),
    mk('데이터와 실제 수치를 바탕으로 기준과 원인을 분석해 보겠습니다.'),
    mk('일정과 순서를 미리 정리해 두겠습니다.')
  ];
  const casualHeavyEmoji = [
    mk('오늘 저녁엔 집에서 혼자 조용히 생각할래 ㅋㅋㅋ 😊😊'),
    mk('데이터랑 실제 수치 가지고 기준이랑 원인 분석해 볼게 ㅎㅎㅎ 👍🔥'),
    mk('일정이랑 순서 미리 정리해 둘게~ ㅠㅠ ❤️❤️✨')
  ];
  const rPolite = app.scoreMBTI(politeNoEmoji, app.calculateMetrics(politeNoEmoji));
  const rCasual = app.scoreMBTI(casualHeavyEmoji, app.calculateMetrics(casualHeavyEmoji));
  assert.deepEqual(rPolite.scores, rCasual.scores, '반말/존댓말·이모티콘·웃음 빈도 차이로 극 점수가 달라지면 안 됨');
  for (const k of ['axisEI', 'axisSN', 'axisTF', 'axisJP']) {
    assert.equal(rPolite[k].dominant, rCasual[k].dominant);
    assert.equal(rPolite[k].leftRatio, rCasual[k].leftRatio);
    assert.equal(rPolite[k].confidenceScore, rCasual[k].confidenceScore);
    assert.equal(rPolite[k].isLack, rCasual[k].isLack);
  }

  // 점수에 실제 반영되는 표현을 높임말과 반말로 각각 자극한다.
  for (const [casual, polite, pole] of [
    ['확실해', '확실해요', 'T'],
    ['고생 많았어', '고생 많았어요', 'F'],
    ['다 같이 얘기하자', '다 같이 얘기해요', 'E'],
    ['어쩌면', '어쩌면', 'N']
  ]) {
    const a = app.scoreMBTI([mk(casual)], {});
    const b = app.scoreMBTI([mk(polite)], {});
    assert(a.scores[pole] > 0, `${casual}: ${pole} 신호 활성화`);
    assert.equal(a.scores[pole], b.scores[pole], `${casual} / ${polite}: 말투에 따른 점수 차이 없음`);
  }

  // 이모티콘·말투·감탄사만 가득한 대화는 어떤 축도 기울이지 않고 근거 부족으로 보류
  const styleOnly = [
    mk('네넵! 정말 그렇네요 ㅎㅎㅎ 😊❤️'),
    mk('오오 진짜요?! 완전 대박이네요 ㅋㅋㅋ 👍✨'),
    mk('아하 맞아요~ 그렇군요 ㅠㅠ 🔥')
  ];
  const rStyleOnly = app.scoreMBTI(styleOnly, app.calculateMetrics(styleOnly));
  for (const p of ['E', 'I', 'S', 'N', 'T', 'F', 'J', 'P']) {
    assert.equal(rStyleOnly.scores[p], 0, `말투·이모티콘만 있는 대화는 ${p} 점수가 0이어야 함`);
  }
  assert.equal(rStyleOnly.isLack, true);
  assert.equal(rStyleOnly.mbtiType, '근거 부족');

  // 성별 호칭 맥락이 달라도(형/누나 vs 오빠/언니) 타인 상태 제외는 동일하고 본인 축은 기울지 않음
  const femaleContext = [
    mk('오빠가 요즘 피곤하대. 나는 오늘 저녁에 친구들과 함께 모임에 가려고 해.'),
    mk('언니가 차분하게 준비했대. 나는 사실과 근거를 바탕으로 계획을 세웠어.')
  ];
  const maleContext = [
    mk('형이 요즘 피곤하대. 나는 오늘 저녁에 친구들과 함께 모임에 가려고 해.'),
    mk('누나가 차분하게 준비했대. 나는 사실과 근거를 바탕으로 계획을 세웠어.')
  ];
  for (const honorific of ['오빠가', '언니가', '형이', '누나가']) {
    for (const state of ['혼자', '조용히', '피곤하다', '차분하다']) {
      const other = app.scoreMBTI([mk(`${honorific} ${state}`)], {});
      const self = app.scoreMBTI([mk(`나는 ${state}`)], {});
      assert.equal(other.scores.I, 0, `${honorific} ${state}: 타인 상태 제외`);
      assert(self.scores.I > 0, `나는 ${state}: 본인 상태 유지`);
    }
    for (const state of ['속상해', '고마워', '서운해', '불안해']) {
      const other = app.scoreMBTI([mk(`${honorific} ${state}`)], {});
      const self = app.scoreMBTI([mk(`나는 ${state}`)], {});
      assert.equal(other.scores.F, 0, `${honorific} ${state}: 어휘와 공감 어미 모두 제외`);
      assert(self.scores.F > 0, `나는 ${state}: 본인 감정 유지`);
    }
  }
  for (const [pole, expression] of Object.entries({E:'신나', I:'피곤하다', S:'꼼꼼해', N:'창의적이야', T:'합리적이야', F:'속상해', J:'계획을 세워', P:'즉흥적이야'})) {
    assert.equal(app.scoreMBTI([mk(`오빠가 ${expression}`)], {}).scores[pole], 0, `${pole}: 타인 상태 제외`);
    assert(app.scoreMBTI([mk(`나는 ${expression}`)], {}).scores[pole] > 0, `${pole}: 본인 신호 유지`);
  }
  assert(app.scoreMBTI([mk('오빠가 속상해. 나는 고마워')], {}).scores.F > 0, '문장 전환 뒤 본인 감정 유지');
  for (const [text, pole] of [['오빠의 속상한 마음','F'], ['민수님의 고마운 마음','F'], ['민수님의 합리적 판단','T'], ['민수님의 꼼꼼한 준비','S'], ['민수님의 꼼꼼한 준비','J']]) {
    assert.equal(app.scoreMBTI([mk(text)], {}).scores[pole], 0, `${text}: 타인 소유 상태 제외`);
  }
  assert(app.scoreMBTI([mk('민수님의 영감도 좋지만 나는 논리적인 해결을 원해')], {}).scores.T > 0, '대비절의 본인 신호 유지');
  const rFem = app.scoreMBTI(femaleContext, {});
  const rMale = app.scoreMBTI(maleContext, {});
  assert.deepEqual(rFem.scores, rMale.scores, '성별 호칭 맥락만으로 축 점수가 달라지면 안 됨');
  assert.equal(rFem.mbtiType, rMale.mbtiType);

  // 호칭만 바뀌는 16개 대비 쌍에서 축 상태 전이 허용치 0건.
  let pairs = 0, transitions = 0, activePairs = 0;
  for (const [a, b] of [['오빠가', '형이'], ['언니가', '누나가']]) {
    for (const [pole, own] of Object.entries({E:'신나', I:'혼자', S:'꼼꼼해', N:'창의적이야', T:'합리적이야', F:'고마워', J:'계획을 세워', P:'즉흥적이야'})) {
      const one = app.scoreMBTI([mk(`${a} 속상해. 나는 ${own}`)], {});
      const two = app.scoreMBTI([mk(`${b} 속상해. 나는 ${own}`)], {});
      pairs++;
      if (one.scores[pole] > 0 && two.scores[pole] > 0) activePairs++;
      for (const axis of ['axisEI','axisSN','axisTF','axisJP']) {
        if (one[axis].dominant !== two[axis].dominant || one[axis].isLack !== two[axis].isLack) transitions++;
      }
      assert.deepEqual(one.scores, two.scores, `${a}/${b} ${pole}: 점수 동일`);
    }
  }
  assert.equal(pairs, 16, '대비 쌍 최소 16건');
  assert.equal(activePairs, 16, '본인 신호가 활성화된 쌍 16건');
  assert.equal(transitions, 0, '호칭에 따른 축 상태 전이 허용치 0건');
}

// 9. 100% 결정론 & 입력 순서 불변성 검증
{
  const msgs = [
    mk('다 같이 모여서 수다 떨자'),
    mk('혼자 조용히 생각할래'),
    mk('실측 수치와 데이터를 확인하자'),
    mk('새로운 가설과 시나리오를 상상해 봐'),
    mk('고생 많았어요 마음이 쓰였어요'),
    mk('객관적인 논리와 원인을 검증하자'),
    mk('우선순위에 맞춰 미리 일정을 확정하자'),
    mk('상황 봐서 유연하게 변경하자')
  ];
  const a = app.scoreMBTI(msgs, app.calculateMetrics(msgs));
  const b = app.scoreMBTI(msgs, app.calculateMetrics(msgs));
  assert.equal(JSON.stringify(a), JSON.stringify(b), '같은 입력은 100% 동일한 JSON을 출력해야 함');

  const rev = app.scoreMBTI([...msgs].reverse(), {});
  assert.deepEqual(a.scores, rev.scores);
  for (const k of ['axisEI', 'axisSN', 'axisTF', 'axisJP']) {
    assert.equal(a[k].dominant, rev[k].dominant);
    assert.equal(a[k].leftRatio, rev[k].leftRatio);
    assert.equal(a[k].consistency, rev[k].consistency);
    assert.equal(a[k].confidenceScore, rev[k].confidenceScore);
    assert.deepEqual(a[k].ci80, rev[k].ci80);
  }
}

console.log('PASS: korean_features_v32 (발화패턴·어미·턴구조·행동어휘·축소추정·일관성신뢰도·근거추출·말투/성별 비편향·결정론)');
