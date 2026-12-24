# v4 화면에 쓴 바깥 자료와 출처

실행 중에는 바깥으로 요청을 보내지 않는다. 아래 파일은 모두 저장소 안에 들어 있다.

## 라이브러리

| 파일 | 무엇 | 버전 | 출처 | 라이선스 | sha256 |
|---|---|---|---|---|---|
| `vendor/three-0.170.0.module.min.js` | three.js (3D 그리기) | 0.170.0 (r170) 고정 | npm 꾸러미 `three@0.170.0`의 `build/three.module.min.js` (`npm pack three@0.170.0`) | MIT — `vendor/three-LICENSE.txt` | `08fd7545d13d2c7fb65ab691530a802dafefd638596501854f267d0fb13c39e7` |

## 글꼴

| 파일 | 원본 | 손댄 것 | 라이선스 | sha256 |
|---|---|---|---|---|
| `assets/fonts/NanumMyeongjo-Regular.sub.woff2` | 저장소의 `fonts/NanumMyeongjo-Regular.ttf` (네이버 나눔명조) | 한글 2,350자·영문·숫자·기호만 남기고 woff2로 묶음 | SIL OFL 1.1 — `assets/fonts/OFL-NanumMyeongjo.txt` | `8b1ab426b69a1fe5d62d2adc5331790b934367146d31c281da2577c1a81c1f1b` |
| `assets/fonts/NanumMyeongjo-Bold.sub.woff2` | 저장소의 `fonts/NanumMyeongjo-Bold.ttf` | 위와 같음 | SIL OFL 1.1 | `44f7f1ddb0febbc62092fae44cb57fe3701f6b0f3f3c65e10656bd3b7048a72e` |
| `assets/fonts/NotoSerifKR-Bold.hanja.woff2` | Noto Serif CJK KR Bold, `notofonts/noto-cjk` 저장소 태그 `Serif2.003`의 `Serif/SubsetOTF/KR/NotoSerifKR-Bold.otf` (원본 sha256 `263408609ef416d597718ea91055379867d3e7086fa32f049996995d4e715e55`) | 천간·지지·오행 등 화면에 쓰는 한자 50자만 남김 (나눔명조에는 한자가 없어서 따로 넣음) | SIL OFL 1.1 — `assets/fonts/OFL-NotoSerifKR.txt` | `6e694c5bdca880ca234eb03c74c7de3f777438c09ac88c5b9fcd60a44f86693c` |
| `assets/fonts/Jua-Regular.sub.woff2` | 주아(Jua) Regular, `google/fonts` 저장소의 `ofl/jua/Jua-Regular.ttf` (원본 sha256 `769677aef240bfc3b9965f2b50748075bff885e6c6992fc591a3fb268279f898`) | 한글 2,350자와 영문·숫자·기본 기호만 남기고 woff2로 묶음(2,447자). 새 겉모습 본보기(`look.html`)의 말풍선·이름표·단추에만 쓴다. 낫표와 말줄임표, 한자는 이 글꼴에 없어 기기 글꼴로 나온다 | SIL OFL 1.1 — `assets/fonts/OFL-Jua.txt` (Copyright 2018 The Jua Project Authors, 예약된 글꼴 이름 선언 없음) | `5b927e685c3681d54197817510cf778e8d59b5461d7e9ca67e6341eba5d5fb45` |

- 글꼴을 줄이는 데 쓴 도구(fonttools, brotli)는 작업용으로만 썼고 저장소에 넣지 않았다.
- 확인할 점: 나눔명조 OFL에는 「예약된 글꼴 이름」 조항이 있다. 글자를 덜어 낸 파일은 고친 판으로 볼 수 있으므로, 공개 배포 전에 파일 이름·글꼴 이름을 바꿀지 판단이 필요하다. 화면 CSS에서는 `Nanum Myeongjo Sub`, `Hanja Serif`라는 이름으로 부른다.

## 직접 만든 것 (바깥 자료 아님)

- 3D 모델 전부: 사람, 동물, 집, 나무, 소품, 보따리 속 물건, 지형. 코드로 만든 도형이다 (`game/people.js`, `game/props.js`, `game/places.js`).
- 하늘·안개·빛·먼지 그림, 달력 두루마리·해시계·지도·우물 물그림 (`game/kit.js`, `game/intake.js`, `game/journey.js`의 캔버스 그림).
- 한반도 윤곽선: 손으로 찍은 점 수십 개를 이은 거친 선이다 (`game/story.js`의 `COAST`). 지도 자료를 베끼지 않았다.
- 소리: 브라우저 안에서 합성한다 (`game/audio.js`). 녹음 파일이 없다. 기본값은 꺼짐.
- 아이콘: 직접 그린 선 그림(SVG) 세 개. 이모지·바깥 아이콘 묶음을 쓰지 않았다.
- 공유 이미지: 화면에서 직접 그린다 (`game/result.js`).
- 링크 미리보기 그림과 아이콘 (`assets/share/`): `og.jpg`(1200x630), `icon-512.png`, `icon-192.png`, `apple-touch-icon.png`(180), `icon-48.png`. 게임을 열어 이름이 적힌 문이 선 들판과 띠 동물(호랑이·토끼·강아지·돼지)을 그대로 그리고, 게임 이름은 저장소에 든 명조 글꼴로 썼다. 바깥 그림·글꼴·캐릭터를 쓰지 않았다. 다시 그리는 법: `python3 v4/tests/make_share_art.py` (그린 뒤 `node v4/tests/sw_stamp.mjs --write`).
- 매니페스트 (`manifest.webmanifest`): 이름, 아이콘 192·512, 바탕색. 주소는 모두 상대 주소다.
