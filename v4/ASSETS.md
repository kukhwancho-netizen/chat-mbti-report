# v4 화면에 쓴 바깥 자료와 출처

실행 중에는 바깥으로 요청을 보내지 않는다. 아래 파일은 모두 저장소 안에 들어 있다.

## 라이브러리

| 파일 | 무엇 | 버전 | 출처 | 라이선스 | sha256 |
|---|---|---|---|---|---|
| `vendor/three-0.170.0.module.min.js` | three.js (3D 그리기) | 0.170.0 (r170) 고정 | npm 꾸러미 `three@0.170.0`의 `build/three.module.min.js` (`npm pack three@0.170.0`) | MIT — `vendor/three-LICENSE.txt` | `08fd7545d13d2c7fb65ab691530a802dafefd638596501854f267d0fb13c39e7` |

## 글꼴

| 파일 | 원본 | 손댄 것 | 라이선스 | sha256 |
|---|---|---|---|---|
| `assets/fonts/BottariSerif-Regular.woff2` | 저장소의 `fonts/NanumMyeongjo-Regular.ttf` (네이버 나눔명조 Regular, 원본 sha256 `7ed9e8653a8ed04285d51dc343ffea6eb3d9c73afc27383ea8929ee4ffd03205`) | 한글 2,350자·영문·숫자·기호만 남기고 woff2로 묶음. 고친 판이므로 파일 이름과 파일 안의 글꼴 이름을 `Bottari Serif`로 바꿈(아래 「예약된 글꼴 이름」) | SIL OFL 1.1 — `assets/fonts/OFL-NanumMyeongjo.txt` | `e193eb5e10bf93ef896b8d972d40a9fc594a7a51b5444cf8454decc2f21f9692` |
| `assets/fonts/BottariSerif-Bold.woff2` | 저장소의 `fonts/NanumMyeongjo-Bold.ttf` (네이버 나눔명조 Bold, 원본 sha256 `bc9ed8e60d93fe6db054b8fb988481b625f2eef8cb2317ad0e9834681b8fe3f3`) | 위와 같음 | SIL OFL 1.1 — `assets/fonts/OFL-NanumMyeongjo.txt` | `b9476c41f0319fcaf2c72a25af4b665362f3ac78aea6070b7df0a892a39e3698` |
| `assets/fonts/NotoSerifKR-Bold.hanja.woff2` | Noto Serif CJK KR Bold, `notofonts/noto-cjk` 저장소 태그 `Serif2.003`의 `Serif/SubsetOTF/KR/NotoSerifKR-Bold.otf` (원본 sha256 `263408609ef416d597718ea91055379867d3e7086fa32f049996995d4e715e55`) | 천간·지지·오행 등 화면에 쓰는 한자 50자만 남김 (나눔명조에는 한자가 없어서 따로 넣음) | SIL OFL 1.1 — `assets/fonts/OFL-NotoSerifKR.txt` | `6e694c5bdca880ca234eb03c74c7de3f777438c09ac88c5b9fcd60a44f86693c` |
| `assets/fonts/Jua-Regular.sub.woff2` | 주아(Jua) Regular, `google/fonts` 저장소의 `ofl/jua/Jua-Regular.ttf` (원본 sha256 `769677aef240bfc3b9965f2b50748075bff885e6c6992fc591a3fb268279f898`) | 한글 2,350자와 영문·숫자·기본 기호만 남기고 woff2로 묶음(2,447자). 새 겉모습 본보기(`look.html`)의 말풍선·이름표·단추에만 쓴다. 낫표와 말줄임표, 한자는 이 글꼴에 없어 기기 글꼴로 나온다 | SIL OFL 1.1 — `assets/fonts/OFL-Jua.txt` (Copyright 2018 The Jua Project Authors, 예약된 글꼴 이름 선언 없음) | `5b927e685c3681d54197817510cf778e8d59b5461d7e9ca67e6341eba5d5fb45` |

### 예약된 글꼴 이름 (2026-12-25에 정리)

SIL OFL 1.1은 고친 판이 원본의 「예약된 글꼴 이름」을 글꼴 이름으로 쓰지 못하게 한다. 글자를 덜어 낸 파일은 고친 판이다. 라이선스 글 세 개를 읽어 정리했다.

| 글꼴 | 라이선스 글에 적힌 예약된 이름 | 한 일 |
|---|---|---|
| 나눔명조 (`OFL-NanumMyeongjo.txt`) | Nanum, Naver Nanum, NanumGothic, Naver NanumGothic, NanumMyeongjo, Naver NanumMyeongjo, NanumBrush, Naver NanumBrush, NanumPen, Naver NanumPen | 파일 이름을 `BottariSerif-Regular.woff2`·`BottariSerif-Bold.woff2`로, 파일 안 이름 표의 글꼴 이름 칸(1·3·4·6)을 `Bottari Serif`·`BottariSerif-Regular`·`BottariSerif-Bold`로 바꿨다. 화면 꾸밈에서 부르는 이름도 `Bottari Serif`다. 글자 모양과 치수가 든 다른 표는 한 바이트도 바꾸지 않았다(다시 풀어 견줌). 덜어 낼 때 빠졌던 원본의 저작권 줄(이름 표 0번 「Copyright © 2010 NHN Corporation. All rights reserved. Font designed by FONTRIX.」)을 도로 적고, 13·14번에 OFL 안내를 적었다 |
| Noto Serif KR (`OFL-NotoSerifKR.txt`) | Source | 파일 이름과 파일 안 이름(Noto Serif KR, NotoSerifKR-Bold) 어디에도 「Source」가 없어 그대로 둔다. 파일 안에 「Noto is a trademark of Google Inc.」 줄이 그대로 있다 |
| 주아 (`OFL-Jua.txt`) | 없음 | 그대로 둔다 |

- 라이선스 글 파일(`OFL-*.txt`, `vendor/three-LICENSE.txt`)은 받은 그대로이고 게임과 함께 올린다. 이름을 `OFL-NanumMyeongjo.txt`로 둔 것은 원본이 무엇인지 밝히는 글이라서다.
- 화면 꾸밈(`game/app.css`, `game/kit.js`)의 글꼴 목록에 남은 `"Nanum Myeongjo"`는 보는 사람 기기에 원본 나눔명조가 깔려 있을 때 그것을 쓰라는 뜻이다. 우리가 고친 파일을 가리키지 않는다.
- 이름을 바꾼 도구: `node v4/tests/font_names.mjs`(node만 쓴다. 저장소에 들어 있다). 예약된 이름이 다시 들어왔는지, 아래 해시가 맞는지는 `node --test v4/tests/fonts.test.mjs`가 본다.
- 글꼴을 처음 줄일 때 쓴 도구(fonttools, brotli)는 작업용으로만 썼고 저장소에 넣지 않았다.

## 직접 만든 것 (바깥 자료 아님)

- 3D 모델 전부: 사람, 동물, 집, 나무, 소품, 보따리 속 물건, 지형. 코드로 만든 도형이다 (`game/people.js`, `game/props.js`, `game/places.js`).
- 하늘·안개·빛·먼지 그림, 달력 두루마리·해시계·지도·우물 물그림 (`game/kit.js`, `game/intake.js`, `game/journey.js`의 캔버스 그림).
- 한반도 윤곽선: 손으로 찍은 점 수십 개를 이은 거친 선이다 (`game/story.js`의 `COAST`). 지도 자료를 베끼지 않았다.
- 소리: 브라우저 안에서 합성한다 (`game/audio.js`). 녹음 파일이 없다. 기본값은 꺼짐.
- 아이콘: 직접 그린 선 그림(SVG) 세 개. 이모지·바깥 아이콘 묶음을 쓰지 않았다.
- 공유 이미지: 화면에서 직접 그린다 (`game/result.js`).
- 링크 미리보기 그림과 아이콘 (`assets/share/`): `og.jpg`(1200x630), `icon-512.png`, `icon-192.png`, `apple-touch-icon.png`(180), `icon-48.png`. 게임을 열어 이름이 적힌 문이 선 들판과 띠 동물(호랑이·토끼·강아지·돼지)을 그대로 그리고, 게임 이름은 저장소에 든 명조 글꼴로 썼다. 바깥 그림·글꼴·캐릭터를 쓰지 않았다. 다시 그리는 법: `python3 v4/tests/make_share_art.py` (그린 뒤 `node v4/tests/sw_stamp.mjs --write`).
- 매니페스트 (`manifest.webmanifest`): 이름, 아이콘 192·512, 바탕색. 주소는 모두 상대 주소다.
