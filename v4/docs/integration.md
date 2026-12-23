# 화면(game)과 엔진을 붙인 방식 — 무엇이 진짜이고 무엇이 임시인가

화면은 `game/engines.js` 한 곳에서만 엔진을 부른다. 엔진 파일(`v4/engine/`)은 고치지 않았다.

## 지금 상태 (2026-12-23)

| 기능 | 어디서 오나 | 비고 |
|---|---|---|
| 사주 계산 `computeSaju` | 진짜 엔진 `engine/saju.js` | `options: { dayBoundary: '23', trueSolarTime: 곳을 골랐을 때만 }` 으로 부른다 |
| 풀이 `readSaju`, 보따리 `packBundle`, 미리 짚기 `forecastPeriods`, 견주기 `comparePeriods` | 진짜 엔진 | |
| 갈림길 장면·선택·되돌리기·결과 (`createSession`, `nextScene`, `applyChoice`, `undo`, `result`, `memories`, `applyMemory`) | 진짜 엔진 `engine/persona.js` + `engine/scenes.js` | 첫 판은 `PLANS.first` (장터 1 + 기억 1, 다리 1, 주막 1) |
| 회상 이야기 (`nextItem` / `answerItem`) | **임시** `game/stub/persona.js`의 글 | 성향 엔진에 아직 없다. 엔진의 「기억 장면」 자리에 임시 회상 글 다섯 물음을 얹고, 마지막 물음(있었던 일을 돌로 놓기)만 엔진의 `applyMemory`로 넘긴다. 회상 답은 엔진 결과에 섞지 않고 「말로 떠올린 나」 카드에만 쓴다 |
| 결합 해석 `fuse` (고개에서 받는 이름, 닮은 대목·다른 대목) | **임시** `game/stub/persona.js`의 `fuse` | `fusion.js`가 없다. 가장 많이 기운 갈래 하나와 태어난 날 글자로 이름을 짓는 단순한 글이다. 「닮은 대목」은 아직 찾지 못했다고 그대로 적는다 |

엔진에 `nextItem`·`answerItem`이 생기면 `engines.js`가 저절로 그쪽을 쓴다. `fuse`는 `engines.js`의 `fusion` 한 줄만 바꾸면 된다.

## 엔진 쪽에 전하는 것

1. 성향 엔진에 회상 이야기 함수가 없다. 화면은 `nextItem(session, sceneId)` → `{ id, text, scene, answers:[{id,text}] }` 또는 `{ id, memory:true, text }`, `answerItem(session, sceneId, itemId, answer)` 모양을 기대한다. 되돌리기는 물음 하나 단위.
2. `result()`에 `sources: { recall: {axes, traits}, action: {axes, traits} }` 가 있으면 「말로 떠올린 나 / 길에서 고른 나」 카드가 진짜 값으로 채워진다. 지금은 화면이 임시로 만든다.
3. 장면 자료의 `look`(giant·tiny·floating·glowing·shadow)는 화면이 읽어 그린다. 소품 종류 이름이 화면에 없으면 비슷한 것으로 바꿔 그린다(`game/props.js`의 별칭 표).
4. 사주 엔진의 실패 코드(`invalid_date`, `invalid_leap_month`, `out_of_range`, `data_missing`)마다 할아버지 말이 다르다(`game/story.js`의 `errors`). 새 코드가 생기면 `unknown` 문장이 나온다.
5. 태어난 해: 화면은 양력 1950~2020, 음력 1949~2020까지 고를 수 있게 하고, 마지막 판정은 엔진의 `out_of_range`를 따른다.

## 저장과 흔적

- 기본값은 저장 안 함. 태어난 때·고른 길·기억은 메모리에만 있고 창을 닫으면 사라진다.
- 서비스 워커는 화면 파일만 모아 둔다(주소 꼬리표는 떼고 저장). 시험: `tests/game_e2e.py`의 privacy·offline.
- `window.__app`은 시험용 손잡이다. 값은 기기 밖으로 나가지 않는다.
