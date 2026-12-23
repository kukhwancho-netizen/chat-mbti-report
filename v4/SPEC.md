# v4 — 3D 이야기 게임으로 개편 (2026-12-23)

## 형님 지시 (2026-12-23, 총괄 창 직접)
「사주 엔진이 아예 로컬로 딱 들어가 있어야 … 빨리빨리 반응성이 나오는 건데 … LMM 없이도 할 수 있는 엔진 … 엔진을 최대치로 개선하는 것, 그리고 UI UX가 너무 별로야. … 다른 사주 앱들 중에 깔끔한 거, 사람들이 많이 쓰는 블라인드 어플리케이션 최대한 어느 정도는 따가지고 … 상황에 대한 3D 게임을 만들어서 분기점마다 선택하게 … 텍스트 파일이나 이런 걸 선택한다는 걸 폐기하고 … MBTI나 이런 것들을 합칠 수 있게, 사주는 처음에도 할아버지한테 답변하는 것처럼 3D 게임화」

## 제품
1. 시작하면 바로 3D 장면이다. 산속 초가의 할아버지가 말을 걸고, 대화하듯 이름(별명), 양력/음력, 생년월일, 태어난 시각(모름 가능), 성별(대운 방향 계산용, 이유를 말해 줌), 태어난 곳을 묻는다. 폼 화면이 아니라 장면 속 물건(달력, 해시계, 지도)을 돌리고 짚어서 답한다.
2. 답이 끝나면 즉시(체감 지연 없이) 여덟 글자가 장면 안에 떠오르고 할아버지가 한두 마디로 풀어 준다.
3. 길을 떠나 상황을 만난다. 갈림길마다 **행동**으로 고른다: 그쪽으로 걸어가기, 물건 집기, 사람에게 다가가기, 가만히 있기. 문항·보기 글자 목록은 쓰지 않는다. 짧은 상황 자막과 가까이 갔을 때의 한두 단어 표시만 허용한다.
4. 앞의 선택이 다음 장면에 흔적을 남긴다(함께 온 사람, 가진 물건, 날씨).
5. 끝에서 할아버지를 다시 만나 결과를 듣는다: 네 글자 성향, 사주, 그리고 둘을 합친 「타고난 바탕 × 실제 고른 길」. 닮은 점과 다른 점을 내가 한 선택을 근거로 보여 준다.
6. 결과 화면은 깔끔한 앱 화면이다: 한 화면에 한 가지, 큰 글자, 넉넉한 여백, 카드, 아래쪽 탭, 공유 이미지. 블라인드·국내 인기 사주 앱의 정보 배치와 단순함은 참고하되 로고·아이콘·그림·문구·고유 화면을 베끼지 않는다.
카톡·텍스트 파일 올리기와 24문항 설문은 v4에서 뺀다. 옛 화면(index.html)은 지우지 않고 v4가 완성될 때까지 그대로 둔다.

## 절대 조건
- 실행 중 LLM·외부 서버 호출 0. 계산·해석·게임이 모두 기기 안에서 돈다. 라이브러리·글꼴도 저장소 안에 둔다(CDN 금지). 첫 로드 뒤 인터넷이 끊겨도 된다.
- 출생 정보와 선택은 기기 밖으로 나가지 않는다. 저장은 사용자가 고를 때만.
- 결정론: 같은 입력이면 같은 결과.
- 공개 배포·main 병합 금지. 로컬 미리보기와 PR까지만. 결제 기능은 넣지 않는다.
- 그림·모델·소리는 직접 만든 것 또는 CC0·재배포 가능한 것만. 출처를 v4/ASSETS.md에 적는다.
- 재미로 보는 자기이해 도구다. 진단·예언·확정 표현 금지. 사주가 성격을 과학적으로 입증한다는 표현 금지. 사주 수치를 성향 점수에 몰래 더하지 않는다(합치는 곳은 fusion 해석이며 근거를 각각 표시).

## 기술
빌드 없이 도는 ES 모듈. three.js는 v4/vendor/에 고정 버전으로 포함. 엔진은 화면과 분리된 순수 함수로 node에서 바로 시험한다.

### v4/engine/saju.js (E1)
```
computeSaju({ calendar:'solar'|'lunar', leapMonth:false, year, month, day,
  hour:null|0-23, minute:0-59, gender:'M'|'F', longitude:null|number,
  options:{ dayBoundary:'23'|'00', trueSolarTime:boolean } }) → SajuResult
SajuResult = { ok, input, solarDate, lunarDate, usedClock:{kst, corrected, notes[]},
  pillars:{year,month,day,hour|null}  // {stem,branch,stemKo,branchKo,element,tenGod,hiddenStems[],lifeStage}
  elements:{wood,fire,earth,metal,water}, dayMaster, strength:{score,label,reasons[]},
  favorable:[{element,reason}], interactions[], stars[], gongmang[],
  luck:{direction,startAge,cycles[]}, years[], uncertainty[], alternatives[] }
readSaju(result, {year, month}) → { headline, sections:[{id,title,text,basis[]}] }
```
절입 직전·직후처럼 갈리는 경우 거부하지 않고 두 후보를 alternatives로 준다. 잘못된 날짜만 ok:false와 이유.
### v4/engine/persona.js, v4/engine/scenes.js (E2)
```
createSession({seed}) → session
nextScene(session) → Scene | null        // 정보가 가장 많은 장면을 고르는 적응형, 12~16장면에서 끝남
applyChoice(session, sceneId, choiceId) → session   // 되돌리기 가능: undo(session)
result(session) → { axes:{EI,SN,TF,JP:{lean,-1..1, low, high, decided}}, type:'INFJ'|'IN?J', traits{}, evidence[], arc[] }
Scene = { id, place, time, weather, cast[], props[], caption, requires?, sets?,
  choices:[{ id, action:'walk'|'pick'|'approach'|'wait'|'give'|'leave', target, hint, weights, consequence }] }
```
### 장면 자료 공통 약속 (E2가 쓰고 E3가 그린다)
E3의 장면 조립기는 아래 낱말만 받는다. 새 낱말이 필요하면 E2가 이 목록에 맞춰 바꾸는 것을 먼저 해 보고, 꼭 필요하면 `v4/engine/scenes.js`의 `VOCAB`에 더하고 문서에 적는다. E3는 모르는 낱말을 만나도 멈추지 않고 비슷한 것으로 그린다.
- place: yard(초가 마당) mountain_path(산길) forest(숲) market(장터) ferry(나루터) eaves(처마 밑) feast(잔칫집) fork(갈림길) campfire(모닥불) bridge(다리) field(들판) village(마을 어귀) well(우물가) temple(절 마당) workshop(공방) pass(고갯마루) riverside(냇가) inn(주막)
- time: dawn day dusk night / weather: clear cloudy mist rain snow wind
- cast: [{ id, role, slot, pose }] role: elder child merchant traveler boatman monk musician craftsman friend dog cat ox / pose: stand sit walk wave work sleep
- props: [{ id, kind, slot }] kind: lantern umbrella map book flute drum basket bench table boat rope signpost well stone_pile kite letter box tree flower fire pot food tea bag staff bell mirror loom gate cart fish
- slot: left_near left_far center_near center_far right_near right_far (화면 기준. 한 장면의 선택지들은 서로 다른 slot에 둔다. 세로 화면이라 한 장면 선택지는 2~4개)
- choice.target: { type:'cast'|'prop'|'path'|'self', id, slot }. path는 그쪽 길로 걸어감, self는 가만히 있기.
- choice.hint: 한두 단어. choice.label: 화면낭독기와 WebGL 없는 화면에서 읽을 짧은 행동 문장.
- choice.consequence: { caption, sets:{ companion?, item?, dropItem?, weather?, time?, flags?[] } }
- session.state: { companions[], items[], weather, time, flags[], step, total }. 화면은 이것만 보고 함께 온 사람과 가진 물건을 그린다.
- 모든 엔진 함수는 동기 함수이고 session은 JSON으로 저장·복원할 수 있다. 원래 session을 바꾸지 않고 새 것을 돌려준다.
- 할아버지가 마지막에 하는 말은 fusion의 `elderLines[]`(3~5줄, 한 줄 40자 안팎)로 준다.
### v4/engine/fusion.js (E2, E1 결과를 입력으로)
`fuse(sajuResult, personaResult) → { title, sameness[], difference[], advice[], cards[] }` 각 항목에 사주 근거와 선택 근거를 따로 단다.
### v4/game/ (E3)
위 두 엔진을 불러 쓰는 3D 화면. 엔진이 완성되기 전에는 규격대로 만든 임시 자료로 진행하고, 완성되면 바꾼다. 로컬 실행: `python3 -m http.server`로 v4/ 열기.

## 완료 기준
- 사주: 1900~2100년 양력·음력·윤달. 공신력 있는 자료와 대조한 시험 묶음과 불일치 목록. 계산+해석 50ms 이내(맥미니).
- 성향: 같은 성향으로 고르는 가상 사용자 시험에서 네 축이 되찾아지고, 아무렇게나 고르면 확정하지 않는다.
- 게임: 처음부터 결과까지 끊김 없이 완주. 휴대폰 세로 화면(390×844)과 데스크톱 모두. 글자만 읽는 화면낭독기 경로와 움직임 줄이기 설정 지원.
- 실제 화면 캡처로 확인. 콘솔 오류 0, 외부 요청 0.
