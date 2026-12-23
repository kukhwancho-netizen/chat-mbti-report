# 화면(game)과 엔진을 붙인 방식 — 무엇이 진짜이고 무엇이 임시인가

화면은 `game/engines.js` 한 곳에서만 엔진을 부른다. 엔진 파일(`v4/engine/`)은 고치지 않았다.

## 지금 상태 (2026-12-23)

임시 자료는 없다. 전부 `v4/engine/`의 진짜 엔진으로 돈다(`game/stub/`은 지웠다).

| 기능 | 어디서 오나 | 비고 |
|---|---|---|
| 사주 계산·풀이·보따리·미리 짚기·견주기 | `engine/saju.js` | `computeSaju`는 `options: { dayBoundary: '23', trueSolarTime: 곳을 골랐을 때만 }`으로 부른다 |
| 갈림길 장면·선택·되돌리기·결과 | `engine/persona.js`, `engine/scenes.js` | 첫 완성본은 `PLANS.first`(장터 1장면 + 회상 6문, 다리 1, 주막 1) |
| 회상 이야기 `nextItem` / `answerItem` | `engine/persona.js`, `engine/scenes-recall.js` | 마지막 물음(있었던 일)은 돌로 놓는다. 「별일 없었다」는 돌을 하나도 놓지 않았을 때만 고를 수 있다(엔진 규칙) |
| 고개에서 받는 이름·닮은 대목·다른 대목 `fuse` | `engine/fusion.js` | |

## 화면이 정한 것 / 엔진 쪽에 전하는 것

1. 회상 물음마다 우물에 비치는 그림은 화면이 물음 id로 고른다(`game/journey.js`의 `WM` 표, 어린 시절 11문). 다른 고장의 회상은 아직 그림 짝이 없어 돌려 쓴다. 장면 자료에 그림 열쇠(`scene`)가 생기면 그것을 먼저 쓴다.
2. 장면 자료의 `look`(giant·tiny·floating·glowing·shadow)는 화면이 읽어 그린다. 소품·물건 이름이 화면에 없으면 비슷한 것으로 바꿔 그린다(`game/props.js`의 별칭 표).
3. 축·갈래의 `tier`(clear / leaning / open)가 오면 네 글자를 진하게 / 옅게 / 빈칸으로 그린다. 아직 없으면 `type`의 글자가 있는지로 가른다. `highlights`와 「조금 더 걷기」 자리는 아직 만들지 않았다.
4. 사주 엔진의 실패 코드(`invalid_date`, `invalid_leap_month`, `out_of_range`, `data_missing`)마다 할아버지 말이 다르다(`game/story.js`의 `errors`). 새 코드가 생기면 `unknown` 문장이 나온다.
5. 태어난 해: 화면은 양력 1950~2020, 음력 1949~2020까지 고를 수 있게 하고, 마지막 판정은 엔진의 `out_of_range`를 따른다.
6. 고장 이름·나이·안내 글은 `game/story.js`에 따로 있다. 엔진의 `REGIONS`와 어긋나면 엔진 쪽 이름(`regionTitle`, `stageTitle`)을 결과 화면이 먼저 쓴다.

## 저장과 흔적

- 기본값은 저장 안 함. 태어난 때·고른 길·기억은 메모리에만 있고 창을 닫으면 사라진다.
- 서비스 워커는 화면 파일만 모아 둔다(주소 꼬리표는 떼고 저장). 시험: `tests/game_e2e.py`의 privacy·offline.
- `window.__app`은 시험용 손잡이다. 값은 기기 밖으로 나가지 않는다.
