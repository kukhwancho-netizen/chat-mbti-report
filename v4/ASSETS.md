# v4 화면에 쓴 바깥 자료와 출처

실행 중에는 바깥으로 요청을 보내지 않는다. 아래 파일은 모두 저장소 안에 들어 있다.

## 라이브러리

| 파일 | 무엇 | 버전 | 출처 | 라이선스 | sha256 |
|---|---|---|---|---|---|
| `vendor/three-0.170.0.module.min.js` | three.js (3D 그리기) | 0.170.0 (r170) 고정 | npm 꾸러미 `three@0.170.0`의 `build/three.module.min.js` (`npm pack three@0.170.0`) | MIT — `vendor/three-LICENSE.txt` | `08fd7545d13d2c7fb65ab691530a802dafefd638596501854f267d0fb13c39e7` |

## 글꼴

| 파일 | 원본 | 손댄 것 | 라이선스 | sha256 |
|---|---|---|---|---|
| `assets/fonts/GowunDodum-Regular.sub.woff2` | 고운돋움(Gowun Dodum) Regular, `google/fonts` 저장소의 `ofl/gowundodum/GowunDodum-Regular.ttf` (원본 sha256 `a6e457933227483a11758fd0947bc74422a106d46f0bf057fdaa5af94a30067d`) | 한글 2,350자·영문·숫자·기호만 남기고 woff2로 묶음(2,482자). 화면의 글과 그림으로 저장하는 글에 모두 쓴다. 굵은 글씨 파일은 없어서 굵은 글씨는 브라우저가 두껍게 그린다 | SIL OFL 1.1 — `assets/fonts/OFL-GowunDodum.txt` (Copyright 2021 The Gowun Dodum Project Authors, 예약된 글꼴 이름 선언 없음) | `a5169caa6e3b7f0699116b111b19db0a86df5c81312fe22175188208229b000b` |
| `assets/fonts/NotoSerifKR-Bold.hanja.woff2` | Noto Serif CJK KR Bold, `notofonts/noto-cjk` 저장소 태그 `Serif2.003`의 `Serif/SubsetOTF/KR/NotoSerifKR-Bold.otf` (원본 sha256 `263408609ef416d597718ea91055379867d3e7086fa32f049996995d4e715e55`) | 천간·지지·오행 등 화면에 쓰는 한자 50자만 남김 (고운돋움에서 한자를 덜어 냈고 여덟 글자는 붓글씨 느낌이 나야 해서 따로 넣음) | SIL OFL 1.1 — `assets/fonts/OFL-NotoSerifKR.txt` | `6e694c5bdca880ca234eb03c74c7de3f777438c09ac88c5b9fcd60a44f86693c` |

### 예약된 글꼴 이름 (2026-12-25에 정리)

SIL OFL 1.1은 고친 판이 원본의 「예약된 글꼴 이름」을 글꼴 이름으로 쓰지 못하게 한다. 글자를 덜어 낸 파일은 고친 판이다. 라이선스 글 두 개를 읽어 정리했다.

| 글꼴 | 라이선스 글에 적힌 예약된 이름 | 한 일 |
|---|---|---|
| 고운돋움 (`OFL-GowunDodum.txt`) | 없음 | 그대로 둔다 |
| Noto Serif KR (`OFL-NotoSerifKR.txt`) | Source | 파일 이름과 파일 안 이름(Noto Serif KR, NotoSerifKR-Bold) 어디에도 「Source」가 없어 그대로 둔다. 파일 안에 「Noto is a trademark of Google Inc.」 줄이 그대로 있다 |

- 라이선스 글 파일(`OFL-*.txt`, `vendor/three-LICENSE.txt`)은 받은 그대로이고 게임과 함께 올린다.
- 이름을 바꾼 도구: `node v4/tests/font_names.mjs`(node만 쓴다. 저장소에 들어 있다). 예약된 이름이 다시 들어왔는지, 아래 해시가 맞는지는 `node --test v4/tests/fonts.test.mjs`가 본다.
- 글꼴을 처음 줄일 때 쓴 도구(fonttools, brotli)는 작업용으로만 썼고 저장소에 넣지 않았다.

## 직접 만든 것 (바깥 자료 아님)

- 3D 모델 전부: 사람, 동물, 집, 나무, 소품, 보따리 속 물건, 지형. 코드로 만든 도형이다 (`game/people.js`, `game/props.js`, `game/places.js`).
- 하늘·안개·빛·먼지 그림, 달력 두루마리·해시계·지도·우물 물그림 (`game/kit.js`, `game/intake.js`, `game/journey.js`의 캔버스 그림).
- 한반도 윤곽선: 손으로 찍은 점 수십 개를 이은 거친 선이다 (`game/story.js`의 `COAST`). 지도 자료를 베끼지 않았다.
- 소리: 브라우저 안에서 합성한다 (`game/audio.js`). 녹음 파일이 없다. 기본값은 꺼짐.
- 아이콘: 직접 그린 선 그림(SVG) 세 개. 이모지·바깥 아이콘 묶음을 쓰지 않았다.
- 공유 이미지: 화면에서 직접 그린다 (`game/result.js`).
- 링크 미리보기 그림과 아이콘 (`assets/share/`): `og.jpg`(1200x630), `icon-512.png`, `icon-192.png`, `apple-touch-icon.png`(180), `icon-48.png`. 게임을 열어 이름이 적힌 문이 선 들판과 띠 동물(호랑이·토끼·강아지·돼지)을 그대로 그리고, 게임 이름은 저장소에 든 고운돋움으로 썼다. 바깥 그림·글꼴·캐릭터를 쓰지 않았다. 다시 그리는 법: `python3 v4/tests/make_share_art.py` (그린 뒤 `node v4/tests/sw_stamp.mjs --write`).
- 매니페스트 (`manifest.webmanifest`): 이름, 아이콘 192·512, 바탕색. 주소는 모두 상대 주소다.
