# v4 — 3D 이야기 게임으로 개편 (2026-12-23)

## 형님 지시 (2026-12-23, 총괄 창 직접)
「사주 엔진이 아예 로컬로 딱 들어가 있어야 … 빨리빨리 반응성이 나오는 건데 … LMM 없이도 할 수 있는 엔진 … 엔진을 최대치로 개선하는 것, 그리고 UI UX가 너무 별로야. … 다른 사주 앱들 중에 깔끔한 거, 사람들이 많이 쓰는 블라인드 어플리케이션 최대한 어느 정도는 따가지고 … 상황에 대한 3D 게임을 만들어서 분기점마다 선택하게 … 텍스트 파일이나 이런 걸 선택한다는 걸 폐기하고 … MBTI나 이런 것들을 합칠 수 있게, 사주는 처음에도 할아버지한테 답변하는 것처럼 3D 게임화」

## 제품
1. 시작하면 바로 3D 장면이다. 산속 초가의 할아버지가 말을 걸고, 대화하듯 양력/음력, 생년월일, 태어난 시각(모름 가능), 성별(대운 방향 계산용, 이유를 말해 줌), 태어난 곳을 묻는다(이름은 묻지 않는다 — 아래 이야기 뼈대). 폼 화면이 아니라 장면 속 물건(달력, 해시계, 지도)을 돌리고 짚어서 답한다.
2. 답이 끝나면 즉시(체감 지연 없이) 여덟 글자가 장면 안에 떠오르고 할아버지가 한두 마디로 풀어 준다.
3. 길을 떠나 상황을 만난다. 갈림길마다 **행동**으로 고른다: 그쪽으로 걸어가기, 물건 집기, 사람에게 다가가기, 가만히 있기. 문항·보기 글자 목록은 쓰지 않는다. 짧은 상황 자막과 가까이 갔을 때의 한두 단어 표시만 허용한다.
4. 앞의 선택이 다음 장면에 흔적을 남긴다(함께 온 사람, 가진 물건, 날씨).
5. 끝에서 할아버지를 다시 만나 결과를 듣는다: 네 글자 성향, 사주, 그리고 둘을 합친 「타고난 바탕 × 실제 고른 길」. 닮은 점과 다른 점을 내가 한 선택을 근거로 보여 준다.
6. 결과 화면은 깔끔한 앱 화면이다: 한 화면에 한 가지, 큰 글자, 넉넉한 여백, 카드, 아래쪽 탭, 공유 이미지. 블라인드·국내 인기 사주 앱의 정보 배치와 단순함은 참고하되 로고·아이콘·그림·문구·고유 화면을 베끼지 않는다.
카톡·텍스트 파일 올리기와 24문항 설문은 v4에서 뺀다. 옛 화면(index.html)은 지우지 않고 v4가 완성될 때까지 그대로 둔다.

## 이야기 뼈대 (신사업부 확정, 2026-12-23)
고장별 장면 기준은 v4/docs/story.md. 고장마다 그 표의 ①②를 바탕으로 한 장면을 반드시 두고, 나머지 후보는 같은 기준의 변형으로 만든다.
원문: ~/Kingdom/seats/총괄/files/mbti_v4_1223/STORY_초안.md. 위 「제품」과 어긋나면 이 절을 따른다. 고장 이름·순서·글은 바뀔 수 있으니 자료로 분리해 둔다.
- 전제: 나는 이름을 잃은 나그네다. 할아버지가 태어난 때를 묻고 여덟 글자를 여덟 물건으로 보따리에 싸 준다. 「동트기 전에 저 고개를 넘거라.」 그래서 시작에서는 이름(별명)을 묻지 않는다. 별명은 결과를 저장·공유할 때만 원하면 적는다.
- 보따리 = 사주(타고난 것), 길에서 고른 것 = 성향(살아가는 방식), 고개에서 받는 이름 = 둘을 합친 결과(fusion.title).
- 일곱 고장을 이 순서로 지난다. 고장마다 장면 후보 4개 이상, 한 판에 2개씩 모두 14장면.

| region | 고장 | place | 보는 것(trait 키) |
|---|---|---|---|
| market | 불 켜진 장터 | market | newness 새로움에 끌리는 정도 |
| bridge | 안개 낀 다리 | bridge | risk 위험을 대하는 태도 |
| inn | 주막의 밤 | inn | warmth 사람의 마음에 반응하는 정도 |
| stairs | 끝없는 돌계단 | stone_stairs | endure 끝까지 가는 힘 |
| ferry | 사공 없는 나루 | ferry | steer 스스로 정하는 힘 |
| flood | 물이 든 마을 | flood_village | together 함께하는 방식 |
| starpass | 별 뜨는 고개 | star_pass | beyond 나보다 큰 것을 느끼는 정도 |
| dawn | 동트는 고개(끝, 선택 없음) | dawn_pass | 할아버지가 먼저 와서 이름을 불러 준다 |

- 고장 순서는 고정, 고장 안에서 나올 장면은 그 사람에게 맞춰 고른다. 선택 하나가 일곱 특성과 네 글자 축을 각각 따로 움직인다. 일곱 특성으로 네 글자를 환산하지 않는다. 근거가 모자란 것은 비워 둔다.
- 밤길 한 번의 흐름이다: 해 질 녘 초가 → 밤 → 동틀 녘 고개. 날씨는 앞 선택에 따라 달라질 수 있다.
- 특정 심리검사의 문항·채점표·해석문·검사 이름은 화면·코드·문서에 쓰지 않는다. 일곱 특성의 우리말 이름은 새로 짓고, 검사 결과처럼 보이게 하지 않는다. 천로역정은 짐을 지고 고장을 지나는 구조만 참고하고 종교적 내용과 인물은 가져오지 않는다.
- 첫 완성본: 할아버지(보따리) + market·bridge·inn 각 1장면 + dawn + 결과.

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
  hour:null|0-23, minute:0-59, gender:'M'|'F', longitude:null|number, timeZone:'Asia/Seoul',
  options:{ dayBoundary:'23'|'00', trueSolarTime:boolean } }) → SajuResult
실패: { ok:false, code:'invalid_date'|'invalid_leap_month'|'out_of_range'|'data_missing', message }
SajuResult = { ok, input, method:{ termSource, termErrorSec, dayBoundary, trueSolarTime, timeZone, utcOffset, dst, lines[] }, solarDate, lunarDate, usedClock:{kst, corrected, notes[]},
  pillars:{year,month,day,hour|null}  // {stem,branch,stemKo,branchKo,element,tenGod,hiddenStems[],lifeStage}
  elements:{wood,fire,earth,metal,water}, dayMaster, strength:{score,label,reasons[]},
  favorable:[{element,reason}], interactions[], stars[], gongmang[],
  luck:{direction,startAge,cycles[]}, years[], uncertainty[], alternatives[] }
readSaju(result, {year, month}) → { headline, sections:[{id,title,text,basis[]}] }
packBundle(result) → [{ pillar:'year'|'month'|'day'|'hour', part:'stem'|'branch', char, charKo, element, item:{ key, name, shape, color }, line }]
```
packBundle: 여덟 글자를 여덟 물건으로 바꾼다. 천간 10·지지 12마다 물건 하나(모두 22가지), line은 할아버지가 싸 주며 하는 한마디(40자 안팎). 태어난 시각을 모르면 시주 두 물건은 빼고 여섯 개만 준다. shape는 E3가 작은 3D 물건으로 그릴 수 있게 짧은 영어 낱말로 적는다.

절입 직전·직후처럼 갈리는 경우 거부하지 않고 두 후보를 alternatives로 준다.
- 후보를 함께 주는 조건을 코드 상수와 문서로 못 박는다: 태어난 시각이 절입 시각에서 (엔진 실측 오차 + 입력 시각의 분 단위 오차) 안에 있을 때, 보정 여부나 자시 경계 방식에 따라 기둥이 달라질 때, 시각을 모르는데 그날 안에 절입이 있을 때. alternatives마다 { reason, changed:['month',…], pillars }를 단다.
- method.lines[]는 결과 화면의 「어떤 기준으로 계산했나」에 그대로 보여 줄 쉬운 한국어다(절입 시각의 출처와 정밀도, 날짜 경계, 표준시·서머타임·진태양시 적용 여부).
- 실패는 잘못된 날짜 / 없는 윤달 / 지원 범위 밖 / 계산 자료 부족을 구분한다. 1900년과 2100년 양 끝에서 음력 변환이 어디까지 되는지 시험하고 적는다.
- 시각을 모르면 hour는 null이고, 시주에 기대는 해석(시주 십성·신살·시주 때문에 달라지는 강약 등)은 확정하지 않으며 무엇이 빠졌는지 uncertainty에 적는다.
- 계산 정확도 시험과 해석 시험은 파일과 보고를 나눈다. 불일치는 원인과 영향을 적고, 풀리기 전에는 정확하다고 쓰지 않는다.
### v4/engine/persona.js, v4/engine/scenes.js (E2)
```
createSession({seed, plan?}) → session   // plan 기본값: 일곱 고장 × 2. 예 [{region:'market',count:1},…]
nextScene(session) → Scene | null        // 정보가 가장 많은 장면을 고르는 적응형, 고장 순서 고정, 기본 14장면
applyChoice(session, sceneId, choiceId) → session   // 되돌리기 가능: undo(session)
result(session) → { axes:{EI,SN,TF,JP:{lean,-1..1, low, high, decided}}, type:'INFJ'|'IN?J', traits:{newness,risk,warmth,endure,steer,together,beyond: {lean,low,high,decided}}, evidence[], arc[] }
Scene = { id, region, place, time, weather, cast[], props[], caption, requires?, sets?,
  choices:[{ id, action:'walk'|'pick'|'approach'|'wait'|'give'|'leave', target, hint, weights, consequence }] }
```
### 장면 자료 공통 약속 (E2가 쓰고 E3가 그린다)
E3의 장면 조립기는 아래 낱말만 받는다. 새 낱말이 필요하면 E2가 이 목록에 맞춰 바꾸는 것을 먼저 해 보고, 꼭 필요하면 `v4/engine/scenes.js`의 `VOCAB`에 더하고 문서에 적는다. E3는 모르는 낱말을 만나도 멈추지 않고 비슷한 것으로 그린다.
- place: yard(초가 마당) mountain_path(산길) forest(숲) market(장터) ferry(나루터) eaves(처마 밑) feast(잔칫집) fork(갈림길) campfire(모닥불) bridge(다리) field(들판) village(마을 어귀) well(우물가) temple(절 마당) workshop(공방) pass(고갯마루) riverside(냇가) inn(주막) stone_stairs(돌계단) flood_village(물이 든 마을) star_pass(별 뜨는 고개) dawn_pass(동트는 고개)
- time: dawn day dusk night / weather: clear cloudy mist rain snow wind
- cast: [{ id, role, slot, pose }] role: elder child merchant traveler boatman monk musician craftsman friend dog cat ox / pose: stand sit walk wave work sleep
- props: [{ id, kind, slot }] kind: lantern umbrella map book flute drum basket bench table boat rope signpost well stone_pile kite letter box tree flower fire pot food tea bag staff bell mirror loom gate cart fish
- slot: left_near left_far center_near center_far right_near right_far (화면 기준. 한 장면의 선택지들은 서로 다른 slot에 둔다. 세로 화면이라 한 장면 선택지는 2~4개)
- choice.target: { type:'cast'|'prop'|'path'|'self', id, slot }. path는 그쪽 길로 걸어감, self는 가만히 있기.
- choice.hint: 한두 단어. choice.label: 화면낭독기와 WebGL 없는 화면에서 읽을 짧은 행동 문장.
- choice.consequence: { caption, sets:{ companion?, item?, dropItem?, weather?, time?, flags?[] } }
- session.state: { companions[], items[], weather, time, flags[], region, step, total }. 화면은 이것만 보고 함께 온 사람과 가진 물건을 그린다.
- 모든 엔진 함수는 동기 함수이고 session은 JSON으로 저장·복원할 수 있다. 원래 session을 바꾸지 않고 새 것을 돌려준다.
- 할아버지가 마지막에 하는 말은 fusion의 `elderLines[]`(3~5줄, 한 줄 40자 안팎)로 준다.
### v4/engine/fusion.js (E2, E1 결과를 입력으로)
`fuse(sajuResult, personaResult) → { title, sameness[], difference[], advice[], cards[], elderLines[] }` 각 항목에 사주 근거와 선택 근거를 따로 단다.
### v4/game/ (E3)
위 두 엔진을 불러 쓰는 3D 화면. 엔진이 완성되기 전에는 규격대로 만든 임시 자료로 진행하고, 완성되면 바꾼다. 로컬 실행: `python3 -m http.server`로 v4/ 열기.

## 완료 기준
- 사주: 1900~2100년 양력·음력·윤달. 공신력 있는 자료와 대조한 시험 묶음과 불일치 목록. 계산+해석 50ms 이내(맥미니).
- 성향: 같은 성향으로 고르는 가상 사용자 시험에서 네 축이 되찾아지고, 아무렇게나 고르면 확정하지 않는다.
- 게임: 처음부터 결과까지 끊김 없이 완주. 휴대폰 세로 화면(390×844)과 데스크톱 모두. 글자만 읽는 화면낭독기 경로와 움직임 줄이기 설정 지원.
- 실제 화면 캡처로 확인. 콘솔 오류 0, 외부 요청 0.
- 신사업부 검수 기준 (2026-12-23):
  1. 처음 5초: 3D 장면과 할아버지가 보이고 무엇을 해야 할지 저절로 안다. 로딩이 길면 진행 상태를 보여 준다.
  2. 할아버지 장면: 대화와 물건 조작으로 출생 정보를 넣고, 답한 뒤에도 고칠 수 있다. 성별을 묻는 이유와 시각 모름이 분명하다. 휴대폰에서 된다.
  3. 갈림길: 행동 대상이 알아보기 쉽고 서로 잘못 눌리지 않는다. 고른 뒤의 반응과 이후 장면에 남는 변화가 보인다. 되돌리기가 된다.
  4. 결과: 읽기 쉽고 선택 근거를 볼 수 있다. 사주·성향·결합 해석을 구분하고 미확정을 확정처럼 쓰지 않는다. 정식 MBTI 검사 결과처럼 표현하지 않는다. 장면 3개판은 흐름과 화면 검수용임을 결과에 밝힌다.
  5. 사주: 윤달, 입춘·절입 전후, 자정·23시 경계, 출생지 시간 보정, 시각 미상을 공신력 있는 자료와 대조한다.
- 필요한 파일을 모두 기기에 갖춘 뒤 인터넷을 끊고 다시 열어 완주한다. 갖춰지기 전에는 오프라인 준비가 됐다고 표시하지 않는다.
- 저장 안 함(기본값)이면 localStorage·sessionStorage·IndexedDB·캐시·주소창·콘솔에 출생 정보와 선택이 남지 않는다. 시험으로 확인한다.
