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

## 일생의 길 (형님 말씀 2026-12-23, 아래 이야기 뼈대보다 우선)
형님 말씀: 「14장면밖에 안 되는데 그게 돼? … 천로역정에 있는 이야기처럼 판타지스러운 어떤 것들 … 태어나서 죽을 때까지 선택해야 되는 내용들을 고려해서 물어보고, 어릴 때 어떤 일이 있었는지 없었는지를 통해 사주가 맞는지까지도 전체적으로 피드백」
아래는 이 말씀을 작업반장이 구체화한 설계안이다(세부는 바뀔 수 있음).
- 하룻밤 길이 곧 한평생이다. 고장을 지날 때마다 나그네가 나이 든다(키, 걸음, 머리색, 옷). 일곱 고장과 보는 것은 그대로 두고 일생의 시기를 입힌다.

| region | stage | 시기 | 판타지 (예시) |
|---|---|---|---|
| market | childhood | 어린 시절 | 아이 눈에 모든 것이 집채만 한 밤 장터, 소리와 냄새를 파는 가게 |
| bridge | youth | 열몇 살 | 디딜 때마다 한 칸씩 생겨나는 안개 다리 |
| inn | twenties | 스무 살 무렵 | 손님마다 그림자가 다른 말을 하는 주막 |
| stairs | thirties | 일하는 나이 | 산만 한 거북 등에 놓인 돌계단 |
| ferry | midlife | 삶의 한가운데 | 별이 흐르는 강, 저 혼자 흔들리는 배 |
| flood | later | 돌보고 나누는 나이 | 물 위에 지붕이 떠다니고 등불로 길을 잇는 마을 |
| starpass | last | 늙어서 마지막까지 | 지나온 고장이 발아래 별자리로 보이는 고개 |

- 마지막은 겁주는 죽음이 아니라 짐을 내려놓고 동트는 쪽으로 넘어가는 것으로 그린다. 고개의 할아버지는 다 늙은 나로 보일 수 있게 열어 둔다.
- 한 판은 고장마다 선택 장면 3 + 기억 장면 1, 기본 28장면(후보는 고장마다 선택 장면 6개 이상). 14장면은 짧은 길로 남긴다. 어느 쪽이든 모자라면 비운다. 길어지므로 고장 사이에서 멈췄다 이어 갈 수 있게 한다(기기 저장은 사용자가 고를 때만).
- 선택 장면은 그 시기에 실제로 맞닥뜨리는 고민(친구, 집을 떠남, 사랑, 일, 돈, 가족, 돌봄, 남길 것)을 판타지로 바꿔 묻는다. 아직 살지 않은 시기는 「그때의 나라면」이다.

### 기억 장면과 사주 맞춰 보기
- 기억 장면은 이미 산 시기에서만 나온다. 그 무렵 큰일이 있었는지 없었는지를 기억의 우물에 돌을 놓듯 짚는다. 종류 kind: move(이사·전학) illness(크게 앓음) bond(소중한 사람을 만남) parting(가까운 사람과 멀어짐) win(크게 이룸) turn(길이 바뀜) none(별일 없었음). 나이는 대략으로 받는다. 「기억 안 남」「말하지 않음」이 늘 있고, 학대·사고·사망을 캐묻지 않는다.
- 기억은 성향 점수에 넣지 않는다.
- 순서가 핵심이다. 사주 엔진이 **기억을 듣기 전에** 변화가 컸을 시기를 먼저 짚어 봉투에 넣고 봉한다. 끝에서 봉투를 열어 견준다. 답을 들은 뒤 해석을 바꿔 끼우지 않는다.
- 결과는 겹친 것, 빗나간 것, 짚지 못한 것을 모두 보여 주고, **아무렇게나 짚어도 이만큼 겹칠 가능성**을 쉬운 말로 함께 적는다. 사주가 맞다/틀리다를 증명했다고 쓰지 않는다.
- E1: `forecastPeriods(result, { untilAge }) → [{ id, ageFrom, ageTo, yearFrom, yearTo, theme, line, basis[] }]` (기억을 인자로 받지 않는다. 짚는 시기의 합은 산 세월의 1/3을 넘지 않는다), `comparePeriods(forecast, memories, { untilAge }) → { items[], hits, misses, unforeseen, chance, text }`.
- E2: Scene.kind 'choice'|'memory', Scene.stage. `applyMemory(session, sceneId, [{ kind, ageFrom, ageTo }] | 'unknown' | 'skip') → session`, `memories(session)`. createSession에 `untilAge`를 받아 살지 않은 시기의 기억 장면은 뺀다.

### 회상 이야기 (형님 말씀 2026-12-23, 기억 장면을 넓힌 것)
형님 말씀: 「더 세부적이어도 될 것 같아 … 어릴 때의 기억을 떠올려 가면서 친구들이랑 어땠는지 … 쭉 답변을 하는 내용들을 글로 묘사 … MBTI 세부적으로 물어보는 것 정도 … 비슷한 유사한 질문들의 정도 … 질문으로 구현이 되어도」
- 고장마다 있는 기억 장면을 회상 이야기로 만든다. 글로 그 시절을 그려 주고 이어서 6개쯤 묻는다. 길 위의 선택 장면은 지금처럼 행동으로 고르고, 글로 묻고 답하는 것은 회상에서만 한다(「제품」 3의 글자 보기 금지는 회상에는 적용하지 않는다).
- 한 판 기준: 행동 선택 21 + 회상 질문 약 42. 짧은 길은 행동 14 + 회상 질문 약 14.
- 질문은 그 시절에 정말 있었을 법한 구체적인 순간이다. 예: 「비가 와서 운동장에 못 나간 날, 교실은 시끌시끌했다. 그때 나는 —」 답은 2~4개, 모두 있을 법한 한 문장. 「나는 외향적이다」처럼 성격을 직접 묻는 문장, 뻔한 정답, 이상적인 답은 쓰지 않는다. 늘 「기억 안 남」「넘어가기」를 둔다.
- 앞 답에 따라 다음 질문이 달라져 한 편의 이야기로 읽힌다. 마지막 질문은 그 무렵 있었던 일(기억 kind)이라 사주 맞춰 보기로 이어진다.
- 아직 살지 않은 시기는 회상 대신 「그때의 나라면」으로 묻고 사주 맞춰 보기에서 뺀다.
- 기존 심리검사 문항을 옮기거나 말만 바꿔 쓰지 않는다. 촘촘함만 참고하고 질문은 모두 새로 쓴다.
- 회상(말로 떠올린 나)과 행동(길에서 고른 나)은 근거를 따로 쌓고, 어긋나면 결과에서 그대로 보여 준다. 어린 시절과 지금이 다르면 그 변화도 보여 준다(result.arc). 둘을 합칠 때의 비중은 자료로 분리한다.
- Scene.kind에 'recall'을 더한다(앞의 'memory'를 대신한다). recall = { title, intro, items:[{ id, text, answers:[{ id, text, weights }], next?, memory? }] }. `nextItem(session, sceneId) → item | null`, `answerItem(session, sceneId, itemId, answerId|'unknown'|'skip') → session`. 기억 항목의 답은 [{ kind, ageFrom, ageTo }]. undo는 질문 하나씩 되돌린다. result에 sources:{ recall, action }(각각 axes·traits)를 더한다.

- 첫 완성본: 할아버지(보따리와 봉투) + market·bridge·inn 선택 각 1장면 + 어린 시절 회상 이야기 1편(질문 6개쯤) + dawn(봉투 열기) + 결과.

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

## 책과 심리검사의 내용을 다 갖추기 (형님 말씀 2026-12-23)
형님 말씀: 「엔진은 책에 있는 내용은 다 있어야 해」 「사주책들 심리검사도」. 한 권이 아니라 널리 읽히는 사주책 여럿과 성격 심리검사들이 공통으로 다루는 내용 전반으로 읽는다.
- 사주: 고전(연해자평, 삼명통회, 적천수, 자평진전, 궁통보감)과 요즘 입문·기본서 여럿의 공개된 차례를 모아 견준다. 점검표는 v4/docs/saju-coverage.md.
- 성향: 성격검사와 성격심리 책이 다루는 개념을 v4/docs/persona-coverage.md 점검표로 관리한다. 네 축과 그 아래 세부 결, 일곱 갈래와 그 아래 세부 결, 넓은 성격 요인(정서의 출렁임, 성실, 개방, 우호, 외향), 동기와 두려움, 관계 맺는 방식, 다툼을 푸는 방식, 스트레스를 받을 때와 회복, 배우는 법, 일하는 법, 말하는 법, 강점과 자주 걸려 넘어지는 곳.
- 개념은 갖추되 검사 이름·문항·채점표·해석문·고유 유형 이름은 쓰지 않는다. 질문과 설명은 모두 새로 쓴다. 우울·불안·성격장애처럼 병을 가리는 검사는 넣지 않는다.
- 기본 길의 답 60여 개로 세부 결을 모두 점수 낼 수 없다. 세부 결은 그 결이 드러난 선택을 근거로 보여 주고, 근거가 없으면 비운다. 더 알고 싶은 사람은 결과를 본 뒤 주제별 「깊은 우물」(한 주제에 질문 8~12개)에서 이어 답한다.
- `personaDetails(result) → [{ group, items:[{ name, value, tier, meaning, basis[] }] }]`, `WELLS`(주제 목록), `openWell(session, wellId) → session`.

## 그림의 기준 (형님 말씀 2026-12-23)
「3D 게임처럼 동화 정도면 됨」. 사실적인 묘사가 아니라 동화책 속 3D 게임이 기준이다. 둥글고 부드러운 모양, 머리가 큰 인물, 분명한 표정, 조금 과장된 반응.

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
details(result) → [{ group, items:[{ name, value, meaning, basis[] }] }]. 형님 말씀 「엔진은 책에 있는 내용은 다 있어야 해」(2026-12-23): 만세력 책과 명리 기본서가 공통으로 다루는 항목을 빠짐없이 갖추고 v4/docs/saju-coverage.md 점검표로 관리한다. 기본 풀이는 짧게, 전체는 「자세히 보기」에서 보여 준다. 책의 문장은 옮기지 않는다.

packBundle: 여덟 글자를 여덟 물건으로 바꾼다. 천간 10·지지 12마다 물건 하나(모두 22가지), line은 할아버지가 싸 주며 하는 한마디(40자 안팎). 태어난 시각을 모르면 시주 두 물건은 빼고 여섯 개만 준다. shape는 E3가 작은 3D 물건으로 그릴 수 있게 짧은 영어 낱말로 적는다.

절입 직전·직후처럼 갈리는 경우 거부하지 않고 두 후보를 alternatives로 준다.
- 후보를 함께 주는 조건을 코드 상수와 문서로 못 박는다: 태어난 시각이 절입 시각에서 (엔진 실측 오차 + 입력 시각의 분 단위 오차) 안에 있을 때, 보정 여부나 자시 경계 방식에 따라 기둥이 달라질 때, 시각을 모르는데 그날 안에 절입이 있을 때. alternatives마다 { reason, changed:['month',…], pillars }를 단다.
- method.lines[]는 결과 화면의 「어떤 기준으로 계산했나」에 그대로 보여 줄 쉬운 한국어다(절입 시각의 출처와 정밀도, 날짜 경계, 표준시·서머타임·진태양시 적용 여부).
- 실패는 잘못된 날짜 / 없는 윤달 / 지원 범위 밖 / 계산 자료 부족을 구분한다. 태어난 해는 1950~2020년만 받는다(형님 확정 2026-12-23). 양력으로 바꾼 날짜가 1950-01-01~2020-12-31이거나, 음력으로 적은 해가 1950~2020년이면 받는다. 그 밖은 out_of_range. 양 끝의 음력 변환을 시험한다. 대운·세운·올해 흐름은 태어난 해가 아니므로 이 제한을 받지 않는다.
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
- 사주: 태어난 해 1950~2020년의 양력·음력·윤달. 공신력 있는 자료와 대조한 시험 묶음과 불일치 목록. 계산+해석 50ms 이내(맥미니).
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

## 2026-12-23 낮에 더한 방향 (형님 말씀, 자세한 것은 작업반장의 「추가방향_1223」)
규격의 앞 절과 어긋나면 이 절이 앞선다.
1. **더 귀엽게.** 머리가 크고 둥글며 몸과 팔다리는 짧고 통통하다. 걸을 때 통통 튀고, 물건도 조금 크고 둥글다. 후반 고장의 차분한 분위기는 지킨다.
2. **두 번 누르면 바로 도착.** 갈림길 대상을 빠르게 두 번 누르면(0.35초 안) 걷기를 건너뛰고 그 앞에서 연기를 시작한다. 걷는 도중 아무 데나 눌러도 바로 도착한다. 연기와 결과 글은 건너뛰지 않는다. 키보드는 Shift+Enter. 되돌리기는 늘 된다.
3. **띠 동물 주인공.** 주인공은 열두 띠 동물 가운데 하나(사람 모습도 고를 수 있다). 날짜를 답하면 사주의 연주(입춘 기준)에 따른 동물이 먼저 나오고, 색은 태어난 해 천간의 빛이 도는 부드러운 털색이다. 동물과 색은 바꿀 수 있다. **생김새만 바뀐다.** 성향 점수, 사주 풀이, 결과 글에 넣지 않는다. 공유 그림에서는 뺄 수 있다(동물과 색으로 태어난 해를 짐작할 수 있다).
4. **질문의 그림화.** 태어난 때의 물음은 단추가 아니라 화면 속 물건으로 고른다(성별 인형, 해와 달, 구름 낀 해시계, 그림 쪽지). 회상 물음은 우물에 장면이 비치고, 답마다 {자세, 물건, 함께 있는 이}로 조립한 그림이 따른다. 글은 지우지 않고 함께 둔다. 어느 답도 더 좋아 보이게 그리지 않는다.
5. **장난감 같은 모양과 둥근 글꼴.** 뭉툭하고 통통한 모양, 넓은 면의 밝은 색, 두세 단계의 또렷한 그늘, 조금 위에서 내려다보는 카메라, 굵고 둥근 한글 글꼴. 다른 게임의 인물·그림·글꼴·배치를 베끼지 않는다. 본보기 한 장면을 형님이 보신 뒤 전체로 넓힌다.
6. **조선의 모양.** 「귀엽고 통통한 조선」. 일본을 떠올리게 하는 물건과 낱말은 넣지 않는다(5번보다 앞선다). 화면 글은 한글이 먼저이고, 한자는 여덟 글자처럼 꼭 필요한 데에만 한글 옆에 작게 쓴다.
7. **재미있는 문장.** 능청스러운 옛날이야기꾼의 말투. 아픈 일을 묻는 자리와 저장·개인정보·계산 기준 안내는 웃기지 않고 쉽고 분명하게 쓴다. 답 글의 뜻과 세기는 바꾸지 않는다.
8. **전체 여정과 쉬어 가기.** 기본은 일곱 고장 28걸음, 지름길은 행동 14. 보따리를 받은 뒤 장면 속에서 고르고 걸리는 시간을 어림으로 알려 준다. 고장을 마칠 때마다 쉬는 자리가 있고, 사용자가 고를 때만 이 기기에 남기며 무엇이 남는지 알려 주고 지우기를 준다.
9. **태어난 시각 보정은 경도만**(135도와의 차이 1도에 4분)을 기본으로 한다. 계절별 해시계 차이는 넣지 않는다.
