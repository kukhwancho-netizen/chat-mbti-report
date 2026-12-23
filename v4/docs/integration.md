# 화면(game)과 엔진을 붙인 방식 — 무엇이 진짜이고 무엇이 임시인가

화면은 `game/engines.js` 한 곳에서만 엔진을 부른다. 엔진 파일(`v4/engine/`)은 고치지 않았다.

## 지금 상태 (2026-12-23)

임시 자료는 없다. 전부 `v4/engine/`의 진짜 엔진으로 돈다(`game/stub/`은 지웠다).

| 기능 | 어디서 오나 | 비고 |
|---|---|---|
| 사주 계산·풀이·보따리·미리 짚기·견주기 | `engine/saju.js` | `computeSaju`는 `options: { dayBoundary: '23', trueSolarTime: false }`로 부른다. 태어난 곳을 고르면 경도 보정(135도와의 차이 1도에 4분)만 들어가고 계절별 해시계 차이는 넣지 않는다(`tests/game_time.test.mjs`) |
| 갈림길 장면·선택·되돌리기·결과 | `engine/persona.js`, `engine/scenes.js` | 기본은 `PLANS.full`(일곱 고장 × 행동 3 + 회상 1 = 28걸음), 마당에서 지름길을 고르면 `PLANS.short`(행동 14). 맛보기 `PLANS.first`는 `?plan=first`로만 열린다(자동 완주 시험이 쓴다) |
| 회상 이야기 `nextItem` / `answerItem` | `engine/persona.js`, `engine/scenes-recall.js` | 마지막 물음(있었던 일)은 돌로 놓는다. 「별일 없었다」는 돌을 하나도 놓지 않았을 때만 고를 수 있다(엔진 규칙) |
| 사주 「자세히 보기」 | `engine/saju-details.js`의 `details(result, {year, month, day})` | 갈래 목록(한 줄 요약) → 갈래 하나 → 항목(이름·값·쉬운 뜻·근거). 엔진이 갈래 요약(`summary`)을 주지 않아 화면이 앞 세 항목 이름으로 요약을 만든다 |
| 성향 「자세히 보기」 | `engine/persona-details.js`의 `personaDetails(result)` | 사주와 같은 화면 틀(`detailList`·`openDetail`)을 쓴다. 값이 빈 항목은 「아직 모름」 같은 단계 이름을 대신 보인다. 항목의 `ask`(주제별로 더 묻기)는 아직 쓰지 않는다 |
| 고개에서 받는 이름·닮은 대목·다른 대목 `fuse` | `engine/fusion.js` | |

## 화면이 정한 것 / 엔진 쪽에 전하는 것

1. 회상 물음마다 우물에 비치는 그림은 화면이 물음 id로 고른다(`game/journey.js`의 `WM` 표, 어린 시절 11문). 다른 고장의 회상은 아직 그림 짝이 없어 돌려 쓴다. 장면 자료에 그림 열쇠(`scene`)가 생기면 그것을 먼저 쓴다.
2. 장면 자료의 `look`(giant·tiny·floating·glowing·shadow)는 화면이 읽어 그린다. 소품·물건 이름이 화면에 없으면 비슷한 것으로 바꿔 그린다(`game/props.js`의 별칭 표).
3. 네 글자는 `result.letters`의 `tier`로 그린다: `clear` 진하게, `leaning` 옅게(「조금 기움」이라는 말과 함께), `open` 빈칸. 갈래는 `highlights`(많아야 셋)를 앞세우고 일곱 갈래 전체는 접어 둔다. `result.more`가 있으면 「조금 더 걷기」를 권하고, 누르면 `extendSession` → 우물(`more_recall`) → 결과로 돌아와 달라진 자리(「달라짐」 표시와 한 줄 알림)를 보인다. 「그때의 나라면」과 시절 이름은 장면이 아니라 질문의 `imagined`·`stageTitle`을 쓴다.
4. 사주 엔진의 실패 코드(`invalid_date`, `invalid_leap_month`, `out_of_range`, `data_missing`)마다 할아버지 말이 다르다(`game/story.js`의 `errors`). 새 코드가 생기면 `unknown` 문장이 나온다.
5. 태어난 해: 화면은 양력 1950~2020, 음력 1949~2020까지 고를 수 있게 하고, 마지막 판정은 엔진의 `out_of_range`를 따른다.
6. 고장 이름·나이·안내 글은 `game/story.js`에 따로 있다. 엔진의 `REGIONS`와 어긋나면 엔진 쪽 이름(`regionTitle`, `stageTitle`)을 결과 화면이 먼저 쓴다.

## 길 고르기, 쉬어 가기, 이어 하기

- 보따리를 받은 뒤 마당 양쪽의 길등(긴 길 · 지름길) 가운데 하나를 누른다. 걸리는 시간은 재 본 값이 아니라 걸음 수로 어림한 것이다(긴 길 30분쯤, 지름길 12분쯤).
- 고장을 마칠 때마다 모닥불 자리에서 쉰다(`Journey.rest`). 지나온 고장만큼 별자리에 불이 켜지고, 걸어오는 동안 나그네가 다음 나이의 모습으로 바뀐다(아이 → 열몇 살 → 어른 → 일하는 나이 → 한가운데 → 등이 굽기 시작 → 백발과 지팡이).
- 「여기서 쉬었다 가기」를 고르고, 이어서 「남기고 쉰다」를 눌렀을 때만 이 기기의 `localStorage`(`bottari.v4.rest`)에 남긴다(`game/save.js`). 남는 것: 태어난 때(날·시·성별·곳), 성향 엔진의 세션(고른 길과 떠올린 말), 어느 길인지, 남긴 때. 다른 곳으로 보내지 않는다.
- 다시 열면 첫 화면에서 할아버지가 알아보고 「이어서 걷는다」/「남긴 것을 지우고 처음부터」를 준다. 멈춤 창에도 지우기가 있다. 고개를 넘어 결과를 보면 저절로 지운다. 엔진의 `restoreSession`이 읽지 못하면(자료 판이 바뀜) 지우고 처음부터 한다.

## 장면 훑기와 「처음 화면에서 보인다」 규칙

- `?at=sweep`으로 열고 `__app.sweepList()` / `__app.sweepBuild(id)`를 부르면 장면 50개를 하나씩 조립해 고를 자리 수, 화면 안 위치, 서로의 간격, 나그네에게 가린 것을 돌려준다(`tests/game_e2e.py --only sweep`, 캡처는 고장마다 한 장).
- 규칙: 상황 글의 사람과 고를 대상은 처음 화면에서 나그네 몸에 가리지 않는다. 가리면 나그네가 설 자리를 옆으로 옮긴다(`Journey.clearView`). 누르는 자리는 화면에서 76px 넘게 벌린다.

## 저장과 흔적

- 기본값은 저장 안 함. 태어난 때·고른 길·기억은 메모리에만 있고 창을 닫으면 사라진다.
- 서비스 워커는 화면 파일만 모아 둔다(주소 꼬리표는 떼고 저장). 시험: `tests/game_e2e.py`의 privacy·offline.
- `window.__app`은 시험용 손잡이다. 값은 기기 밖으로 나가지 않는다.

## 인터넷 없이 열기

`sw.js`의 저장 목록에서 빠진 파일은 `node --test v4/tests/sw_files.test.mjs`가 잡는다(index.html에서 시작해 실제로 불러오는 js·css·글꼴을 따라가 목록과 견준다). 엔진에 파일이 늘면 이 시험이 먼저 깨진다.
