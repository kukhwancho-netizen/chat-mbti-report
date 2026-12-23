// 주인공: 두 발로 선 통통한 띠 동물. 옷 없이 동물 그대로가 귀엽게 — 단순한 몸, 큰 머리, 짧은 팔다리, 목도리와 작은 배낭.
// makePerson과 같은 모양의 값을 돌려주어 그대로 갈아 끼울 수 있다.
// 동물을 늘리려면 SPECIES에 한 칸(머리·귀·꼬리 짓는 법)만 더하면 된다. 생김새만 바뀌고 성향·풀이에는 쓰지 않는다.
import { THREE, clamp, lerp } from './kit.js';
import { Part, G, INK, PAL, STEM_COLORS } from './look.js';

const mix = (c1, c2, t) => new THREE.Color(c1).lerp(new THREE.Color(c2), t).getHex();
const PINK = 0xf7a39c, NOSE = 0xe9857c, SKIN = 0xf7d2ae, SKIN_OLD = 0xf5cfaa, HAIR = 0x4a3a34;
// 머리 반지름은 .3쯤. p는 머리 덩어리, C는 {fur, light, dark}. eye.s는 눈 크기.
export const SPECIES = {
  // r: 머리 덩어리의 반지름(눈과 볼을 이 면에 붙인다). 모두 같은 둥근 머리에서 시작해 귀·갈기·꼬리 하나를 크게 한다.
  horse: { name: '말', habit: 'flick', dots: [[-.04, -.1, .309], [.04, -.1, .309]], r: [.33, .29, .3], eye: { x: .118, y: .035 }, mouth: { y: -.155, z: .3, w: .6 }, hoof: true, scarf: 0xf08a7a,
    head(p, C) {
      p.add(G.ball(18), C.fur, 0, 0, 0, .33, .29, .3).add(G.ball(16), C.light, 0, -.115, .215, .125, .085, .095); // 둥근 머리, 작은 주둥이
      for (const [x, y, z, r] of [[0, .27, .17, .1], [-.09, .28, .1, .085], [.09, .28, .1, .085], [0, .32, .03, .11]]) p.add(G.ball(12), C.dark, x, y, z, r, r * .85, r);
      p.rod(C.dark, 0, .27, -.1, 0, -.04, -.27, .085, 12); // 복슬한 앞갈기와 목덜미 갈기
    },
    ear(p, C) { p.add(G.ball(12), C.fur, 0, .09, 0, .08, .15, .06).add(G.ball(12), PINK, 0, .085, .042, .04, .095, .026); }, earAt: [.2, .21, -.02, .3],
    tail(p, C) { p.add(G.ball(12), C.dark, 0, .02, -.26, .08).add(G.ball(14), C.dark, 0, -.1, -.36, .12, .2, .12, .45).add(G.ball(12), C.dark, 0, -.2, -.38, .08, .12, .08, .3); } },
  tiger: { name: '호랑이', habit: 'yawn', r: [.34, .29, .3], eye: { x: .118, y: .03 }, mouth: { y: -.125, z: .315, w: .8 }, scarf: 0x7fb0e0,
    head(p, C) {
      p.add(G.ball(18), C.fur, 0, 0, 0, .34, .29, .3).add(G.ball(16), C.light, 0, -.08, .235, .15, .1, .09); // 넓적한 얼굴, 흰 주둥이
      for (const sx of [-1, 1]) p.add(G.ball(12), C.light, sx * .28, -.1, .08, .085, .075, .08); // 볼 털
      p.add(G.ball(8), NOSE, 0, -.035, .322, .038, .026, .02);
      for (const x of [-.085, 0, .085]) p.add(G.ball(8), C.dark, x, .215 - Math.abs(x) * .25, .2 - Math.abs(x) * .1, .02, .06, .03, -.75); // 이마 줄무늬
      for (const sx of [-1, 1]) for (const y of [.02, -.055]) p.add(G.ball(8), C.dark, sx * .315, y, .1, .03, .017, .055, 0, sx * .3);
    },
    ear(p, C) { p.add(G.ball(12), C.fur, 0, .05, 0, .105, .105, .075).add(G.ball(12), C.dark, 0, .05, .054, .058, .058, .03); }, earAt: [.23, .2, 0, .35],
    tail(p, C) { const pts = [[0, .02, -.2], [0, .08, -.4], [.05, .26, -.5], [.1, .42, -.45]]; for (let i = 0; i < 3; i++) p.rod(C.fur, ...pts[i], ...pts[i + 1], .055); for (let i = 1; i < 3; i++) p.add(G.ball(8), C.dark, ...pts[i], .062, .04, .062, i === 1 ? .9 : .3); p.add(G.ball(10), C.dark, .1, .44, -.45, .065); } },
  // 뱀: 둥글고 살짝 납작한 머리 하나, 굵은 목 하나, 도넛처럼 쌓인 또아리. 팔다리가 없다.
  snake: { name: '뱀', habit: 'tongue', r: [.31, .26, .29], eye: { x: .12, y: .03, s: 1.0 }, mouth: { y: -.115, z: .262, w: .7 }, coil: true, scarf: 0xf6d36a,
    head(p, C) {
      p.add(G.ball(18), C.fur, 0, 0, 0, .31, .26, .29);
      for (const [x, y, z, r, c] of [[-.11, .215, .07, .085, 0xbfe0f6], [.09, .23, -.04, .1, 0xfbd0d8], [-.04, .19, -.18, .085, 0xbfe0f6], [.2, .15, .09, .06, 0xfbd0d8]]) p.add(G.ball(12), c, x, y, z, r, .016, r, Math.atan2(z, y * 1.2), 0, -Math.atan2(x, y * 1.2)); // 머리 위 연한 점무늬
    } },
  rabbit: { name: '토끼', habit: 'nose', r: [.31, .285, .29], eye: { x: .108, y: .02 }, mouth: null, scarf: 0x7cc79a,
    head(p, C) {
      p.add(G.ball(18), C.fur, 0, 0, 0, .31, .285, .29);
      for (const sx of [-1, 1]) p.add(G.ball(12), C.light, sx * .065, -.085, .235, .085, .07, .07); // 통통한 볼
      p.add(G.ball(8), NOSE, 0, -.04, .3, .028, .02, .02).add(G.rbox(.07, .06, .02, .02), 0xffffff, 0, -.13, .285);
    },
    ear(p, C) { p.add(G.cap(.5, 1, 12), C.fur, 0, .2, 0, .15, .2, .11).add(G.ball(12), PINK, 0, .2, .042, .045, .15, .022); }, earAt: [.125, .22, -.03, .16],
    tail(p, C) { p.add(G.ball(12), C.light, 0, .02, -.26, .095); } },
  // ---- 나머지 띠 여덟: 모두 같은 둥근 머리에서 시작해 한 가지만 크게 한다 ----
  rat: { name: '쥐', habit: 'nose', r: [.33, .29, .3], eye: { x: .115, y: .03 }, mouth: { y: -.118, z: .318, w: .55 }, scarf: 0xc9b3ea,
    head(p, C) { p.add(G.ball(18), C.fur, 0, 0, 0, .33, .29, .3).add(G.ball(12), C.light, 0, -.075, .235, .1, .075, .095).add(G.ball(8), NOSE, 0, -.05, .33, .03, .024, .02); },
    ear(p, C) { p.add(G.ball(12), C.fur, 0, .09, 0, .16, .16, .05).add(G.ball(12), PINK, 0, .09, .032, .105, .105, .028); }, earAt: [.25, .2, -.03, .6], // 커다란 둥근 귀
    tail(p, C) { const pts = [[0, 0, -.25], [.12, -.05, -.42], [.3, 0, -.45], [.38, .14, -.38]]; for (let i = 0; i < 3; i++) p.rod(PINK, ...pts[i], ...pts[i + 1], .028, 6); } },
  ox: { name: '소', habit: 'flick', dots: [[-.06, -.095, .318, 0xe9a0a0], [.06, -.095, .318, 0xe9a0a0]], r: [.33, .29, .3], eye: { x: .12, y: .04 }, mouth: { y: -.155, z: .298, w: .6 }, hoof: true, scarf: 0x9adcc0,
    head(p, C) {
      p.add(G.ball(18), C.fur, 0, 0, 0, .33, .29, .3).add(G.ball(14), 0xfbd9cc, 0, -.1, .215, .17, .1, .1).add(G.ball(10), C.dark, 0, .27, .12, .1, .06, .08); // 넓적한 분홍 주둥이, 앞머리
      for (const sx of [-1, 1]) p.add(G.ball(10), 0xfff3d6, sx * .16, .32, -.02, .05, .1, .05, 0, 0, -sx * .45); // 작고 뭉툭한 뿔
    },
    ear(p, C) { p.add(G.ball(12), C.fur, 0, .1, 0, .075, .13, .05).add(G.ball(10), PINK, 0, .1, .03, .04, .085, .025); }, earAt: [.3, .1, -.02, 1.35],
    tail(p, C) { p.rod(C.fur, 0, 0, -.25, 0, -.12, -.36, .028, 6).add(G.ball(10), C.dark, 0, -.16, -.38, .06, .08, .06); } },
  // 아기 용: 작은 뿔과 수염, 등의 지느러미. 무섭지 않게 둥글둥글.
  dragon: { name: '용', habit: 'flick', dots: [[-.045, -.06, .326], [.045, -.06, .326]], r: [.33, .29, .3], eye: { x: .122, y: .04 }, mouth: { y: -.135, z: .308, w: .7 }, scarf: 0xf79a8a,
    head(p, C) {
      p.add(G.ball(18), C.fur, 0, 0, 0, .33, .29, .3).add(G.ball(14), C.light, 0, -.085, .225, .15, .095, .1);
      for (const sx of [-1, 1]) { p.add(G.ball(10), 0xf8d878, sx * .13, .31, -.03, .045, .1, .045, 0, 0, -sx * .3); p.rod(0xf8d878, sx * .14, -.09, .29, sx * .25, -.07, .31, .024, 6).rod(0xf8d878, sx * .25, -.07, .31, sx * .3, .02, .3, .02, 6); } // 뿔과 위로 말린 굵은 수염
      for (const [y, z] of [[.3, -.1], [.2, -.24], [.05, -.3]]) p.add(G.ball(8), 0xf8d878, 0, y, z, .055, .1, .08, -Math.atan2(-z, y) * .6); // 뒤통수 지느러미
    },
    ear(p, C) { p.add(G.ball(10), C.fur, 0, .08, 0, .06, .11, .035).add(G.ball(8), C.light, 0, .08, .022, .035, .07, .02); }, earAt: [.31, .1, -.04, 1.0],
    tail(p, C) { p.rod(C.fur, 0, 0, -.22, 0, -.06, -.42, .09, 10).rod(C.fur, 0, -.06, -.42, .1, -.04, -.58, .065, 10).rod(C.fur, .1, -.04, -.58, .2, .06, -.66, .042, 8).add(G.ball(8), 0xf8d878, .23, .11, -.68, .05, .07, .05); } },
  sheep: { name: '양', habit: 'nose', r: [.33, .29, .3], eye: { x: .115, y: .02 }, mouth: { y: -.105, z: .287, w: .6 }, scarf: 0x9adcc0, face: .45,
    head(p, C) {
      p.add(G.ball(18), mix(C.fur, 0xf6cdb4, .45), 0, 0, 0, .33, .29, .3).add(G.ball(8), NOSE, 0, -.055, .296, .028, .02, .016);
      for (let i = 0; i < 9; i++) { const an = i / 9 * 6.283; p.add(G.ball(10), C.light, Math.cos(an) * .23, .2 + Math.sin(an) * .03, Math.sin(an) * .2 - .04, .13); } p.add(G.ball(12), C.light, 0, .28, 0, .17).add(G.ball(12), C.light, 0, .05, -.2, .2).add(G.ball(10), C.light, 0, .24, .16, .1); // 몽실몽실한 털
    },
    ear(p, C) { p.add(G.ball(10), mix(C.fur, 0xf6cdb4, .45), 0, .09, 0, .06, .12, .04).add(G.ball(8), PINK, 0, .09, .025, .03, .075, .02); }, earAt: [.3, .04, .02, 1.9],
    tail(p, C) { p.add(G.ball(10), C.light, 0, .02, -.27, .1); } },
  monkey: { name: '원숭이', habit: 'flick', r: [.33, .29, .3], faceZ: .024, eye: { x: .105, y: .03 }, mouth: { y: -.11, z: .31, w: .9 }, scarf: 0xf8d878,
    head(p, C) {
      const fc = mix(C.light, 0xf6cdb4, .55); p.add(G.ball(18), C.fur, 0, 0, 0, .33, .29, .3);
      for (const sx of [-1, 1]) p.add(G.ball(12), fc, sx * .1, .03, .19, .15, .15, .11); p.add(G.ball(12), fc, 0, -.085, .2, .2, .13, .11).add(G.ball(6), NOSE, 0, -.04, .312, .02, .014, .012); // 하트 모양 얼굴
    },
    ear(p, C) { p.add(G.ball(12), C.fur, 0, .09, 0, .13, .13, .05).add(G.ball(10), mix(C.light, 0xf6cdb4, .55), 0, .09, .03, .08, .08, .028); }, earAt: [.3, .0, 0, 1.25], // 옆으로 큰 귀
    tail(p, C) { const pts = [[0, 0, -.24], [0, .06, -.45], [.08, .26, -.52], [.2, .36, -.45], [.22, .28, -.36]]; for (let i = 0; i < 4; i++) p.rod(C.fur, ...pts[i], ...pts[i + 1], .036, 6); } },
  rooster: { name: '닭', habit: 'nose', r: [.33, .29, .3], eye: { x: .125, y: .04 }, mouth: null, scarf: 0x7fb0e0, foot: 0xf6c04a,
    head(p, C) {
      p.add(G.ball(18), C.fur, 0, 0, 0, .33, .29, .3);
      for (const [y, z, r] of [[.3, .12, .06], [.35, .02, .08], [.31, -.09, .065]]) p.add(G.ball(10), 0xf0766a, 0, y, z, r * .8, r, r); // 볏
      p.add(G.cone(8), 0xf6c04a, 0, -.045, .345, .065, .13, .055, Math.PI / 2).add(G.ball(8), 0xf0766a, 0, -.14, .28, .035, .055, .03); // 부리와 턱볏
    },
    tail(p, C) { for (const [x, h, c] of [[-.09, .26, C.dark], [0, .36, C.fur], [.09, .26, C.dark]]) p.rod(c, x * .4, 0, -.24, x, h, -.42, .065, 8); } }, // 꽁지깃
  dog: { name: '개', habit: 'flick', r: [.33, .29, .3], faceZ: .012, eye: { x: .118, y: .03 }, mouth: { y: -.13, z: .318, w: .8 }, scarf: 0xf2a65a,
    head(p, C) { p.add(G.ball(18), C.fur, 0, 0, 0, .33, .29, .3).add(G.ball(14), C.light, 0, -.085, .23, .14, .1, .1).add(G.ball(8), INK, 0, -.04, .326, .04, .028, .02).add(G.ball(12), 0xb98a62, .14, .02, .225, .115, .11, .06, 0, .5); }, // 한쪽 눈가의 갈색 얼룩
    ear(p, C) { p.add(G.cap(.5, 1, 10), 0xb98a62, 0, -.13, 0, .14, .13, .075); }, earAt: [.3, .2, 0, -.12], // 늘어진 귀
    tail(p, C) { p.rod(C.fur, 0, 0, -.24, 0, .17, -.37, .05, 8).add(G.ball(8), C.light, 0, .2, -.38, .055); } },
  pig: { name: '돼지', habit: 'nose', dots: [[-.035, -.07, .355, 0xd98088], [.035, -.07, .355, 0xd98088]], r: [.33, .29, .3], eye: { x: .125, y: .035 }, mouth: { y: -.155, z: .29, w: .6 }, scarf: 0x9cc6e4,
    head(p, C) { p.add(G.ball(18), C.fur, 0, 0, 0, .33, .29, .3).add(G.ball(14), 0xf9b8b8, 0, -.07, .285, .115, .085, .065); }, // 둥근 코
    ear(p, C) { p.add(G.cone(8), C.fur, 0, .06, 0, .09, .14, .05, .5).add(G.cone(6), PINK, 0, .05, .03, .05, .09, .025, .5); }, earAt: [.2, .23, .03, .55], // 앞으로 접힌 세모 귀
    tail(p, C) { p.add(G.torus(.32, 10), 0xf9b8b8, 0, .03, -.3, .06, .06, .06, 0, Math.PI / 2).add(G.ball(6), 0xf9b8b8, 0, .09, -.33, .022); } },
  human: { name: '사람', r: [.3, .295, .29], eye: { x: .1, y: .0 }, mouth: { y: -.12, z: .285, w: .8 }, skin: true,
    head(p, C, st) {
      const sk = st.old ? SKIN_OLD : SKIN, hc = st.old ? 0xf1ece4 : HAIR;
      p.add(G.ball(18), sk, 0, 0, 0, .3, .295, .29).add(G.ball(8), sk, 0, -.045, .295, .03, .026, .024);
      for (const sx of [-1, 1]) p.add(G.ball(8), sk, sx * .295, -.01, 0, .045, .06, .035);
      p.add(G.half(20), hc, 0, .03, -.02, .315, .3, .31, -.32);
      if (st.hair === 'daenggi') p.rod(hc, 0, -.05, -.27, 0, -.42, -.33, .055).add(G.rbox(.1, .16, .03, .03), PAL.red, 0, -.5, -.34, 1, 1, 1, .15);
      else if (!st.hat) p.add(G.ball(10), hc, 0, .31, -.02, .075, .09, .075);
      if (st.beard) p.add(G.ball(12), 0xffffff, 0, -.23, .2, .13, .16, .08, .15).add(G.ball(8), 0xffffff, -.1, -.13, .25, .075, .04, .035, 0, 0, .4).add(G.ball(8), 0xffffff, .1, -.13, .25, .075, .04, .035, 0, 0, -.4);
      if (st.hat === 'gat') p.add(G.cyl(1, 1, 20), 0x4a4450, 0, .27, -.02, .3, .018, .3).add(G.cyl(.85, 1, 14), 0x4a4450, 0, .35, -.02, .15, .16, .15); // 작은 갓
      if (st.hat === 'straw') p.add(G.cyl(1, 1.04, 22), PAL.straw, 0, .25, 0, .4, .03, .4).add(G.half(14), PAL.strawL, 0, .26, 0, .2, .17, .2).add(G.cyl(1, 1, 16), 0xf08a7a, 0, .275, 0, .205, .035, .205); // 밀짚모자
    } },
};
// 띠의 차례
export const ZODIAC = ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'sheep', 'monkey', 'rooster', 'dog', 'pig'];
// 차림: 동물은 목도리와 작은 배낭뿐. 사람은 한 가지 색의 단순한 옷.
export const OUTFIT = {
  hero: { pack: true },
  elder: { body: 0xfffaf0, trim: 0x7fa8c9, hat: 'gat', beard: true, old: true },
  musician: { body: 0x6fb98a, trim: 0xfffaf0, hat: 'straw' },
  merchant: { body: 0xf0a868, trim: 0xfffaf0, hat: 'straw' },
  child: { body: 0xf6cf5a, trim: 0xe0503c, hair: 'daenggi' },
};
// 열두 가지 몸짓(우물 속 답 보여 주기 등). 값: 몸 기울기·웅크림·팔·고개
const ACTS = {
  approach: (t) => ({ lean: .2, march: .7, L: [-1.15, .1], R: [-1.15, .1] }),
  back: (t) => ({ lean: -.22, L: [-.9, .9], R: [-.9, .9], pitch: -.15, sway: .05 }),
  wait: (t) => ({ sit: 1, yaw: Math.sin(t * .8) * .35 }),
  talk: (t) => ({ say: 1, R: [-1.3 + Math.sin(t * 5) * .3, .3], hop: .5 }),
  listen: (t) => ({ tilt: .3, R: [-2.5, -.25], lean: .08 }),
  share: (t) => ({ R: [-1.25 + Math.sin(t * 3) * .08, .1], L: [-1.0, .1], bow: .12, mood: 1 }),
  peek: (t) => ({ crouch: .45, lean: .25, yaw: Math.sin(t * 1.6) * .55, L: [-2.6, -.35] }),
  make: (t) => ({ crouch: .35, lean: .2, L: [-1.0 + Math.sin(t * 7) * .25, -.25], R: [-1.0 - Math.sin(t * 7) * .25, -.25] }),
  run: (t) => ({ lean: .24, march: 1.8 }),
  rest: (t) => ({ sit: 1, pitch: .32, sleepy: 1 }),
  hide: (t) => ({ crouch: .9, pitch: .3, L: [-2.35, -.55], R: [-2.35, -.55], shrink: .88 }),
  laugh: (t) => ({ hop: 1, pitch: -.22, L: [-.3, 1.0], R: [-.3, 1.0], mood: 1, say: 1 }),
};
export const ACT_NAMES = Object.keys(ACTS);

// 아기 같은 비율 세 단계: 0 처음 것, 1 중간, 2 아주 아기 같은 것(머리가 몸의 1.3배쯤, 콩알 팔다리, 눈은 얼굴 아래쪽)
const BABY = [{ head: 1, bodyH: 1, bodyW: 1, limb: 1, eyeDy: 0, eyeS: 1, eyeX: 1 }, { head: 1.14, bodyH: .86, bodyW: 1.03, limb: .82, eyeDy: -.04, eyeS: 1.15, eyeX: 1.06 }, { head: 1.28, bodyH: .74, bodyW: 1.06, limb: .66, eyeDy: -.055, eyeS: 1.22, eyeX: 1.1 }];
export const BABY_DEFAULT = 2;
export function makeHero(kind = 'rabbit', color = 'white', opt = {}) {
  const sp = typeof kind === 'object' ? kind : (SPECIES[kind] || SPECIES.rabbit), C = typeof color === 'string' ? (STEM_COLORS[color] || STEM_COLORS.white) : color, B = BABY[opt.baby ?? BABY_DEFAULT];
  if (typeof kind === 'object') kind = sp.id;
  const child = opt.age != null && opt.age <= 12, old = !!opt.old || (opt.age != null && opt.age > 62);
  const st = { ...(OUTFIT[opt.outfit] || OUTFIT.hero), kind, color, ageBand: child ? 'child' : old ? 'old' : 'adult', gait: child ? 1.4 : 1.15, ...(opt.style || {}) }; if (old && !sp.skin) st.old = true;
  const S = opt.scale || (child ? .82 : 1), LW = opt.line ?? .007, skin = st.old ? SKIN_OLD : SKIN;
  const fur = sp.skin ? st.body : C.fur, foot = sp.skin ? 0x9a6a48 : sp.hoof ? C.dark : (sp.foot ?? C.light), paw = sp.skin ? skin : sp.hoof ? C.dark : (sp.paw ?? C.fur), scarf = st.scarf !== undefined ? st.scarf : (sp.skin ? null : sp.scarf);
  const LC = new THREE.Color(sp.skin ? 0x8a6a58 : C.dark).multiplyScalar(.82).getHex(), mixc = (c1, c2, t) => new THREE.Color(c1).lerp(new THREE.Color(c2), t).getHex();
  const mk = (p, lift = .3) => p.mesh({ line: sp.skin ? LW : 0, lift, plush: true, lineColor: LC });
  const root = new THREE.Group(); root.userData.person = true; root.userData.hero = kind;
  const body = new THREE.Group(); root.add(body); body.scale.setScalar(S);
  const HS = B.head * (child ? 1.05 : 1), R = sp.r, HIP = .1 + .17 * B.limb, BH = B.bodyH * (sp.coil ? 1.5 : 1), HEAD_Y = .45 * BH - .12 + R[1] * HS * .93, hips = new THREE.Group(); hips.position.y = HIP; body.add(hips);
  // 다리: 콩알만 한 발. 뱀은 다리 대신 또아리.
  const legs = [];
  for (const sx of [-1, 1]) { const thigh = new THREE.Group(); thigh.position.set(sx * .13, .02, 0); const shin = new THREE.Group(); thigh.add(shin);
    if (!sp.coil) { const k = .55 + B.limb * .45; thigh.add(mk(new Part().add(G.ball(10), foot, 0, -.215 * B.limb - .02, .04, .11 * k, .075 * k, .14 * k))); }
    hips.add(thigh); legs.push({ thigh, shin }); }
  let tail = null;
  if (sp.coil) { tail = new THREE.Group(); const p = new Part(), cy = -HIP + .09;
    p.add(new THREE.TorusGeometry(1, .38, 8, 20).toNonIndexed(), C.fur, 0, cy, 0, .27, .27, .25, Math.PI / 2).add(new THREE.TorusGeometry(1, .46, 8, 18).toNonIndexed(), C.fur, 0, cy + .14, 0, .19, .19, .2, Math.PI / 2);
    p.rod(C.fur, .2, cy - .02, .2, .4, cy - .02, .16, .06, 10).rod(C.fur, .4, cy - .02, .16, .5, cy + .12, .14, .045, 10).add(G.ball(12), 0xf7a8b4, .515, cy + .2, .14, .055, .075, .055); for (const [x, z, c] of [[-.2, .19, 0xbfe0f6], [.02, -.27, 0xfbd0d8], [-.24, -.1, 0xfbd0d8]]) p.add(G.ball(10), c, x, cy + .095, z, .05, .016, .05); // 또렷한 꼬리 끝, 등의 점무늬
    tail.add(mk(p)); hips.add(tail); }
  // 몸통: 아래가 퍼진 물방울. 밝은 배.
  const spine = new THREE.Group(); hips.add(spine); const chest = new THREE.Group(); spine.add(chest);
  const tp = new Part(), prof = [[.0001, -.08], [.11, -.078], [.2, -.06], [.262, -.015], [.292, .06], [.295, .14], [.275, .22], [.235, .3], [.18, .37], [.1, .43], [.0001, .45]], bw = (sp.coil ? .62 : 1) * B.bodyW, bh = BH;
  tp.add(G.lathe(prof, 20), fur, 0, 0, 0, bw, bh, .9 * bw);
  if (!sp.skin) tp.add(G.ball(14), sp.belly ?? C.light, 0, .11 * bh, .125 * bw, .19 * bw, .18 * bh, .14 * (sp.coil ? .86 : 1));
  if (sp.coil) for (const [an, y, c] of [[-.75, .2, 0xbfe0f6], [.8, .13, 0xfbd0d8], [-.95, .06, 0xfbd0d8], [.6, .27, 0xbfe0f6]]) tp.add(G.ball(10), c, Math.sin(an) * .27 * bw, y * bh, Math.cos(an) * .27 * bw * .9, .085, .09, .018, 0, an); // 목의 점무늬
  if (sp.skin) { for (const y of [.08, .19]) tp.add(G.ball(8), st.trim, 0, y * bh, (.268 - (y - .08) * .1) * bw, .028); if (st.old) tp.add(G.lathe([[.315, -.2], [.305, -.06], [.29, .08]], 20), fur, 0, 0, 0, bw, bh, .9 * bw); }
  if (st.apron != null) tp.add(G.ball(14), st.apron, 0, .09 * bh, .15 * bw, .2 * bw, .2 * bh, .135).add(G.torus(.12, 16), st.apron, 0, .02, 0, .285 * bw, .26 * bw, .3, Math.PI / 2).add(G.rbox(.12, .08, .03, .03), st.apronTrim ?? 0xf08a7a, 0, .1 * bh, .29 * bw); // 앞치마와 작은 주머니
  const ny = HEAD_Y - R[1] * HS * .8, sc = scarf ?? (sp.skin ? st.trim : null); // 머리와 몸이 만나는 자리에 목도리(사람은 옷깃)
  if (sc != null) { const rr = .2 + (.45 * bh - ny) * .28; tp.add(G.torus(.2, 18), sc, 0, ny, .0, rr * bw, rr * .92 * bw, .2, Math.PI / 2); if (scarf != null) tp.rod(sc, .12, ny - .01, rr * .9 * bw, .17, ny - .15, rr * 1.02 * bw, .045).add(G.ball(8), sc, .11, ny, rr * .92 * bw, .058); }
  chest.add(mk(tp));
  let bundle = null; // 작은 배낭
  if (st.pack && !sp.coil) { bundle = new THREE.Group(); bundle.position.set(0, .16 * bh, -.27 * bw); bundle.scale.setScalar(.75 + B.limb * .25); bundle.add(mk(new Part().add(G.rbox(.3, .28, .16, .1), 0xd49a55, 0, -.02, 0).add(G.rbox(.3, .14, .18, .07), 0xb7773f, 0, .06, 0).add(G.ball(8), PAL.yellow, 0, .0, -.095, .03))); chest.add(bundle); }
  // 팔: 콩알만 하다
  const arms = [];
  for (const sx of [-1, 1]) { const sh = new THREE.Group(); sh.position.set(sx * .255 * bw, .25 * bh, .03); sh.scale.setScalar(.45 + B.limb * .55); const el = new THREE.Group(), hand = new THREE.Group(); hand.position.y = -.2;
    if (!sp.coil) sh.add(mk(new Part().add(G.cap(.5, 1, 10), fur, 0, -.085, 0, .16, .09, .16).add(G.ball(10), paw, 0, -.18, 0, .082, .062, .082))); sh.add(el); el.add(hand); chest.add(sh); sh.rotation.z = sx * .28; arms.push({ sh, el, hand, sx }); }
  // 머리: 몸보다 크다. 이마가 넓고, 눈은 얼굴 아래쪽에 크고 반짝이게. 볼은 부드럽게 번진다.
  const head = new THREE.Group(); head.position.y = HEAD_Y; spine.add(head); head.scale.setScalar(HS);
  const hp = new Part(); sp.head(hp, C, st, B); const ey = { ...sp.eye }, es0 = (ey.s || .9) * B.eyeS; ey.y += B.eyeDy; ey.x *= B.eyeX;
  const onHead = (x, y) => R[2] * Math.sqrt(Math.max(.05, 1 - (x / R[0]) ** 2 - (y / R[1]) ** 2)); ey.z = onHead(ey.x, ey.y) - .004 + (sp.faceZ || 0);
  { const bx = ey.x + .1, by = ey.y - .075, bz = onHead(bx, by) + (sp.faceZ || 0), ry = Math.atan2(bx / R[0] ** 2, bz / R[2] ** 2), base = sp.skin ? skin : C.fur; for (const sx of [-1, 1]) hp.add(G.ball(8), mixc(base, PINK, .45), sx * bx, by, bz - .012, .082, .058, .016, 0, sx * ry).add(G.ball(8), mixc(base, PINK, .85), sx * bx, by, bz - .008, .052, .034, .016, 0, sx * ry); }
  head.add(mk(hp, sp.skin ? .36 : .3));
  const face = new THREE.Group(); head.add(face);
  const ep = new Part(), ery = Math.atan2(ey.x / R[0] ** 2, ey.z / R[2] ** 2), erx = -Math.atan2(ey.y / R[1] ** 2, ey.z / R[2] ** 2) * .8; for (const sx of [-1, 1]) { ep.add(G.ball(12), INK, sx * ey.x, 0, ey.z, .044 * es0, .054 * es0, .014, erx, sx * ery).add(G.ball(10), 0xffffff, sx * ey.x - .013 * es0, .02 * es0, ey.z + .012, .016 * es0, .016 * es0, .006, erx, sx * ery).add(G.ball(8), 0xffffff, sx * ey.x + .014 * es0, -.02 * es0, ey.z + .012, .008 * es0, .008 * es0, .005, erx, sx * ery); if (st.old) ep.add(G.ball(8), 0xffffff, sx * ey.x, .095, onHead(ey.x, ey.y + .095) + .002, .055, .017, .012, erx * 1.6, sx * ery, -sx * .25); }
  for (const [x, y, z, c] of sp.dots || []) ep.add(G.ball(8), c ?? mix(C.dark, INK, .3), x, y - ey.y, z, .012, .016, .004);
  const eyeM = ep.mesh({ lift: .5, shadow: false }); eyeM.position.y = ey.y; face.add(eyeM); const eyes = [eyeM];
  let mouth = null; if (sp.mouth) { mouth = new Part().add(G.torus(.26, 10, Math.PI), INK, 0, 0, 0, .03 * sp.mouth.w, .022, .03, 0, 0, Math.PI).mesh({ lift: .3, shadow: false }); mouth.position.set(0, sp.mouth.y, sp.mouth.z); face.add(mouth); }
  let tongue = null; if (sp.coil) { tongue = new Part().rod(0xf08a7a, 0, 0, 0, 0, -.01, .05, .011, 6).rod(0xf08a7a, 0, -.01, .05, .02, -.012, .075, .008, 6).rod(0xf08a7a, 0, -.01, .05, -.02, -.012, .075, .008, 6).mesh({ lift: .4, shadow: false }); tongue.position.set(0, sp.mouth.y, sp.mouth.z - .005); tongue.scale.setScalar(.001); face.add(tongue); }
  const ears = [];
  if (sp.ear) for (const sx of [-1, 1]) { const e = new THREE.Group(), [x, y, z, rz] = sp.earAt; e.position.set(sx * x, y, z); e.rotation.z = -sx * rz; const p = new Part(); sp.ear(p, C); e.add(mk(p)); e.userData.rz = -sx * rz; head.add(e); ears.push(e); }
  if (sp.tail) { tail = new THREE.Group(); tail.position.y = (bh - 1) * .02; const p = new Part(); sp.tail(p, C); tail.add(mk(p)); hips.add(tail); }
  if (old && !sp.skin) head.add(mk(new Part().add(G.ball(10), 0xffffff, 0, -.2, .2, .1, .12, .06))); // 늙으면 흰 턱수염

  const P = { root, body, hips, spine, chest, head, face, legs, arms, eyes, ears, tail, brows: [], beard: null, skirt: null, bundle, mouth, role: opt.role || 'player', style: st, kind, color, hero: true,
    pose: 'stand', phase: Math.random() * 6, blinkAt: 1 + Math.random() * 3, talk: 0, talking: false, look: null, lookY: 0, lookX: 0, walkAmt: 0, goal: null, speed: 1.25, breath: 1.9,
    sadK: 0, habit: 0, idleT: 3 + Math.random() * 4, yawn: 0, flick: 0, glance: null, glanceT: 4 + Math.random() * 3, held: null, gesture: 0, wave: 0, bow: 0, crouch: 0, reach: 0, strike: 0, tie: 0, offer: 0, nodT: 0, mood: 'calm', moodK: 0, hopT: 0, act: null, items: [], dashing: 0 };
  P.setPose = (pose) => { P.pose = pose; return P; };
  P.say = (on) => { P.talking = on; };
  P.nod = (n = 2) => { P.nodT = n * .45; };
  P.feel = (mood, sec = 1.6) => { P.mood = mood; P.moodUntil = sec; };
  P.lookAt = (v) => { P.look = v ? v.clone() : null; };
  P.face = (x, z) => { root.rotation.y = Math.atan2(x - root.position.x, z - root.position.z); };
  P.walkTo = (x, z, { speed = 1.25, stop = 0 } = {}) => new Promise(res => { if (P.goal) P.goal.res(); P.goal = { x, z, stop, res }; P.speed = speed; });
  // 바로 도착: 걷는 모습을 짧은 바람 자국으로 줄인다. 걷는 도중에도 부를 수 있다.
  P.dashTo = (x, z, { stop = 0 } = {}) => { const p = P.walkTo(x, z, { speed: 26, stop }); P.dashing = 1; return p; };
  P.hurry = () => { if (P.goal) { P.speed = 26; P.dashing = 1; } };
  P.hold = (obj) => { if (P.held) arms[1].hand.remove(P.held); P.held = obj; if (obj) { arms[1].hand.add(obj); obj.position.set(0, -.08, .04); } };
  P.hop = (k = 1) => { P.hopT = k; };
  P.setAct = (name) => { P.act = ACTS[name] ? name : null; return P; };

  const tmp = new THREE.Vector3();
  P.update = (dt, t, still = false) => {
    const amp = still ? 0 : 1, A = P.act ? ACTS[P.act](t) : {};
    let moving = false;
    if (P.goal) { const dx = P.goal.x - root.position.x, dz = P.goal.z - root.position.z, d = Math.hypot(dx, dz);
      if (d <= P.goal.stop + .03) { const r = P.goal.res; P.goal = null; P.dashing = 0; if (!still) P.hopT = .6; r(); }
      else { const stp = Math.min(d - P.goal.stop, P.speed * Math.max(S, .82) * dt * (still ? 30 : 1)); root.position.x += dx / d * stp; root.position.z += dz / d * stp; moving = true;
        let da = Math.atan2(dx, dz) - root.rotation.y; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; root.rotation.y += da * Math.min(1, dt * (P.dashing ? 40 : 10)); } }
    const march = A.march || 0;
    P.walkAmt = lerp(P.walkAmt, moving ? 1 : march ? Math.min(1, march) : 0, Math.min(1, dt * 9));
    if (moving) P.phase += dt * Math.min(P.speed, 3) * 6.2 * st.gait; else if (march) P.phase += dt * 8 * march;
    const w = P.walkAmt, sw = Math.sin(P.phase), br = Math.sin(t * P.breath + P.phase * .01), sit = P.pose === 'sit' || P.pose === 'sleep' || A.sit;
    const crouch = Math.max(P.crouch, A.crouch || 0), bow = Math.max(P.bow, A.bow || 0);
    // 통통 튀는 걸음과 눌림·늘어남
    P.hopT = Math.max(0, P.hopT - dt * 2.4); if (A.hop && P.hopT < .15) P.hopT = .55 * A.hop;
    const hop = Math.abs(Math.sin(P.hopT * Math.PI * 2)) * P.hopT * .2 * amp, step = Math.abs(Math.sin(P.phase)) * .075 * w * amp;
    hips.position.y = (sit ? HIP * .5 : HIP - crouch * .1) + step + hop;
    const sq = (hop + step * .5) * 1.1 + br * .012 * amp, shrink = A.shrink || 1; body.scale.set(S * (1 - sq * .5) * shrink, S * (1 + sq) * shrink * (1 - crouch * .12), S * (1 - sq * .5) * shrink);
    const lean = (st.old || old ? .1 : .02) + bow * .5 + crouch * .35 + P.strike * .12 + P.tie * .25 + (A.lean || 0) + (P.pose === 'sleep' ? .4 : 0);
    spine.rotation.x = lean + w * .08; spine.rotation.z = sw * .07 * w + Math.sin(t * 9) * .04 * P.strike * amp + Math.sin(t * 2) * (A.sway || 0) * amp; hips.rotation.y = sw * .1 * w; body.rotation.z = Math.cos(P.phase) * .13 * w * amp;
    legs.forEach((l, i) => { const s = i ? -sw : sw; l.thigh.rotation.x = sit ? -1.45 : -s * .75 * w - crouch * .5; l.thigh.rotation.z = sit ? (i ? .25 : -.25) : 0; });
    arms.forEach((a, i) => {
      const s = i ? sw : -sw; let rx = -s * .8 * w, rz = a.sx * .28;
      if (sit) { rx = -.5; rz = a.sx * .2; }
      if (P.pose === 'work') { rx = -1.0 + Math.sin(t * 3.2 + i * 3.14) * .3 * amp; }
      const pre = i ? A.R : A.L; if (pre) { rx = pre[0]; rz = a.sx * pre[1]; }
      if (i === 1 && (P.pose === 'wave' || P.wave > 0)) { const k = P.pose === 'wave' ? 1 : P.wave; rx = lerp(rx, -2.7, k); rz = lerp(rz, .3 + Math.sin(t * 8) * .35 * amp, k); }
      if (i === 1 && P.held) rx = lerp(rx, -1.0, .9);
      if (i === 1 && P.gesture > 0) { rx = lerp(rx, -1.2 + Math.sin(t * 2.6) * .15, P.gesture); rz = lerp(rz, .15, P.gesture); }
      if (P.reach > 0) rx = lerp(rx, -1.4, P.reach);
      if (P.strike > 0) { const b = Math.sin(t * 9 + i * Math.PI); rx = lerp(rx, -1.5 + b * .7, P.strike); rz = lerp(rz, a.sx * .1, P.strike); }
      if (P.tie > 0) { const b = Math.sin(t * 6 + i * Math.PI); rx = lerp(rx, -1.0 + b * .18, P.tie); rz = lerp(rz, -a.sx * .3, P.tie); }
      if (i === 1 && P.offer > 0) { rx = lerp(rx, -1.25, P.offer); rz = lerp(rz, .1, P.offer); }
      const k = Math.min(1, dt * 12); a.sh.rotation.x = lerp(a.sh.rotation.x, rx, k); a.sh.rotation.z = lerp(a.sh.rotation.z, rz, k);
    });
    // 고개: 멈추면 두리번거린다
    let ty = A.yaw || 0, tx = (P.pose === 'sleep' ? .45 : 0) + (A.pitch || 0);
    if (P.look) { tmp.copy(P.look); head.parent.worldToLocal(tmp); ty = clamp(Math.atan2(tmp.x, tmp.z), -1.0, 1.0); tx += clamp(-Math.atan2(tmp.y - .7, Math.hypot(tmp.x, tmp.z)), -.4, .4); }
    else if (!still && !moving && !P.act) { const q = Math.sin(t * .5 + P.phase); ty = Math.sign(q) * Math.min(1, Math.abs(q) * 2.2) * .42;
      if (P.glance) { P.glanceT -= dt; if (P.glanceT < 1.6) { tmp.copy(P.glance); head.parent.worldToLocal(tmp); ty = clamp(Math.atan2(tmp.x, tmp.z), -1.45, 1.45); tx -= .12; } if (P.glanceT < 0) P.glanceT = 4 + Math.random() * 4; } }
    P.talk = lerp(P.talk, (P.talking || A.say) ? 1 : 0, Math.min(1, dt * 6));
    if (P.nodT > 0) { P.nodT -= dt; tx += Math.max(0, Math.sin(P.nodT / .45 * Math.PI * 2)) * .25 * amp; }
    P.lookY = lerp(P.lookY, ty, Math.min(1, dt * 5)); P.lookX = lerp(P.lookX, tx, Math.min(1, dt * 7));
    head.rotation.set(P.lookX - lean * .6, P.lookY, (A.tilt || 0) + Math.sin(t * .9 + P.phase) * .04 * amp + sw * .05 * w); head.position.y = HEAD_Y + br * .006 * amp - P.sadK * .02;
    // 귀와 꼬리는 한 박자 늦게 흔들린다
    if (!still && !moving) { P.idleT -= dt; if (P.idleT < 0) { P.idleT = 5 + Math.random() * 5; const hb = sp.habit || 'flick'; if (hb === 'yawn') P.yawn = 1.5; else if (hb === 'nose') P.habit = .9; else P.flick = .5; } }
    P.yawn = Math.max(0, P.yawn - dt); P.flick = Math.max(0, P.flick - dt); const fl = Math.sin(P.flick * 50) * (P.flick > 0 ? .3 : 0) * amp, yw = Math.sin(Math.min(1, P.yawn / 1.5) * Math.PI) * (P.yawn > 0 ? 1 : 0);
    P.habit = Math.max(0, P.habit - dt); const hbk = P.habit > 0 ? Math.sin((1 - P.habit / .9) * Math.PI) : 0; head.rotation.z += Math.sin(t * 38) * .035 * hbk * amp; head.rotation.x += P.sadK * .2;
    ears.forEach((e, i) => { e.rotation.z = e.userData.rz + (i ? fl : 0) + (i ? 1 : -1) * (P.sadK * .45 + (i ? hbk * .9 : 0)) + Math.sin(P.phase - .8) * .14 * w * (i ? 1 : -1) + Math.sin(t * 1.3 + i * 2) * .04 * amp + hop * (i ? -1.2 : 1.2); e.rotation.x = -Math.abs(Math.sin(P.phase - .6)) * .22 * w - hop * 1.5; });
    if (tail) { tail.rotation.y = (Math.sin(t * 2.4 + P.phase) * .22 * amp + Math.sin(P.flick * 25) * (P.flick > 0 ? .5 : 0) + sw * .3 * w) * (sp.coil ? .25 : 1); tail.rotation.x = sp.coil ? 0 : -hop; }
    if (sp.coil) spine.rotation.z += Math.sin(P.phase * .5) * .1 * w;
    // 표정
    if (P.moodUntil > 0) { P.moodUntil -= dt; if (P.moodUntil <= 0) P.mood = 'calm'; }
    if (P.mood !== P._mood0) { if (P.mood !== 'calm') P.hopT = 1; P._mood0 = P.mood; }
    const smile = (P.mood === 'smile' || A.mood) ? 1 : 0, wow = P.mood === 'surprise' ? 1 : 0; P.sadK = lerp(P.sadK, P.mood === 'sad' ? 1 : 0, Math.min(1, dt * 6)); P.moodK = lerp(P.moodK, smile - wow, Math.min(1, dt * 7));
    const mk2 = P.moodK, jaw = (Math.sin(t * 10) * .5 + .5) * P.talk * amp;
    if (mouth) mouth.scale.set(1 + Math.max(0, mk2) * .5 - Math.max(0, -mk2) * .4, (1 + jaw * 1.8 + Math.max(0, mk2) * .5 + Math.max(0, -mk2) * 1.4 + yw * 2.6) * (1 - 1.8 * P.sadK), 1);
    P.blinkAt -= dt; let es = 1 + Math.max(0, -mk2) * .25; if (P.pose === 'sleep' || A.sleepy) es = .16; else if (P.blinkAt < .12) es = .1; else if (yw > .3) es = .15; else if (P.sadK > .5) es = .6; else if (mk2 > .5) es = .72; if (P.blinkAt < 0) P.blinkAt = 2 + Math.random() * 3;
    eyeM.scale.y = lerp(eyeM.scale.y, es, Math.min(1, dt * 30));
    if (bundle) bundle.rotation.z = sw * .08 * w;
    if (tongue) { const k = P.flick > 0 ? Math.sin((1 - P.flick / .5) * Math.PI) : 0; tongue.scale.setScalar(Math.max(.001, k)); }
  };
  if (opt.pose && opt.pose !== 'walk') P.setPose(opt.pose);
  return P;
}
// 이름표에 쓰는 말: 「하얀 말」
export const heroName = (kind, color) => `${(STEM_COLORS[color] || STEM_COLORS.white).name} ${(SPECIES[kind] || SPECIES.rabbit).name}`;

// ---------- 길에서 만나는 이들 ----------
// 주인공과 헷갈리지 않게 띠 열둘이 아닌 동물로, 색은 조금 차분하게. 역할은 작은 소품 하나로 알린다.
const HEAD = [.34, .29, .3];
export const NPC_SPECIES = {
  raccoon: { id: 'raccoon', name: '너구리', habit: 'nose', r: HEAD, eye: { x: .115, y: .03 }, mouth: { y: -.125, z: .31, w: .7 }, scarf: null,
    head(p, C) {
      p.add(G.ball(18), C.fur, 0, 0, 0, .34, .29, .3).add(G.ball(14), C.light, 0, -.085, .225, .13, .09, .09).add(G.ball(8), INK, 0, -.04, .312, .034, .024, .018);
      for (const sx of [-1, 1]) p.add(G.ball(12), C.dark, sx * .135, -.035, .232, .1, .075, .05, 0, sx * .45, sx * .35).add(G.ball(10), C.light, sx * .11, .1, .262, .035, .028, .02, 0, sx * .4, 0); // 눈가 무늬와 동그란 흰 눈썹
    },
    ear(p, C) { p.add(G.ball(12), C.dark, 0, .04, 0, .085, .09, .06).add(G.ball(10), C.light, 0, .035, .035, .045, .05, .03); }, earAt: [.24, .2, 0, .4],
    tail(p, C) { for (let i = 0; i < 4; i++) p.add(G.ball(12), i % 2 ? C.dark : C.fur, 0, .0 + i * .05, -.27 - i * .1, .12 - i * .012, .11 - i * .01, .09); } },
  bear: { id: 'bear', name: '곰', habit: 'yawn', r: [.34, .3, .3], eye: { x: .11, y: .03 }, mouth: { y: -.13, z: .325, w: .7 }, scarf: null,
    head(p, C) { p.add(G.ball(18), C.fur, 0, 0, 0, .34, .3, .3).add(G.ball(14), C.light, 0, -.085, .23, .14, .105, .1).add(G.ball(8), INK, 0, -.045, .325, .04, .028, .02); },
    ear(p, C) { p.add(G.ball(14), C.fur, 0, .03, 0, .095, .095, .07).add(G.ball(10), C.light, 0, .03, .04, .05, .05, .035); }, earAt: [.25, .22, 0, .4],
    tail(p, C) { p.add(G.ball(10), C.fur, 0, .0, -.27, .07); } },
  fox: { id: 'fox', name: '여우', habit: 'flick', r: HEAD, eye: { x: .115, y: .03 }, mouth: { y: -.125, z: .312, w: .7 }, scarf: null,
    head(p, C) { p.add(G.ball(18), C.fur, 0, 0, 0, .34, .29, .3).add(G.ball(14), C.light, 0, -.1, .2, .2, .11, .12).add(G.ball(8), INK, 0, -.05, .318, .03, .022, .018); }, // 흰 볼과 턱
    ear(p, C) { p.add(G.cone(10), C.fur, 0, .1, 0, .1, .24, .06).add(G.cone(8), C.dark, 0, .17, 0, .055, .11, .04).add(G.cone(8), C.light, 0, .07, .03, .05, .13, .025); }, earAt: [.2, .22, -.02, .3], // 끝이 짙은 뾰족한 귀
    tail(p, C) { p.rod(C.fur, 0, 0, -.24, .05, .1, -.46, .11, 10).add(G.ball(12), C.light, .08, .18, -.56, .1); } },
  otter: { id: 'otter', name: '수달', habit: 'nose', r: HEAD, eye: { x: .11, y: .04 }, mouth: { y: -.13, z: .32, w: .8 }, scarf: null,
    head(p, C) { p.add(G.ball(18), C.fur, 0, 0, 0, .34, .29, .3).add(G.ball(14), C.light, 0, -.09, .22, .19, .11, .11).add(G.ball(8), INK, 0, -.04, .322, .045, .028, .02); for (const sx of [-1, 1]) p.rod(C.light, sx * .12, -.09, .3, sx * .24, -.1, .3, .008, 4); }, // 넓은 주둥이와 수염
    ear(p, C) { p.add(G.ball(10), C.dark, 0, .02, 0, .06, .06, .045); }, earAt: [.28, .16, 0, .7], // 작고 낮은 귀
    tail(p, C) { p.rod(C.fur, 0, -.04, -.22, 0, -.14, -.5, .09, 10); } }, // 굵고 긴 꼬리
  duck: { id: 'duck', name: '오리', habit: 'nose', r: HEAD, eye: { x: .125, y: .045 }, mouth: null, scarf: null, foot: 0xf6b85a,
    head(p, C) { p.add(G.ball(18), C.fur, 0, 0, 0, .34, .29, .3).add(G.ball(12), 0xf6b85a, 0, -.06, .31, .13, .045, .1).add(G.ball(8), C.fur, 0, .3, .03, .05, .07, .05, .4); }, // 넓적한 부리와 정수리 깃
    tail(p, C) { p.add(G.cone(8), C.fur, 0, .06, -.28, .09, .16, .07, -.9); } },
  hedgehog: { id: 'hedgehog', name: '고슴도치', habit: 'nose', r: HEAD, eye: { x: .11, y: .01 }, mouth: { y: -.12, z: .31, w: .6 }, scarf: null,
    head(p, C) {
      p.add(G.ball(18), C.light, 0, 0, 0, .34, .29, .3).add(G.ball(8), INK, 0, -.05, .3, .03, .024, .02);
      for (let i = 0; i < 40; i++) { const u = (i + .5) / 40, th = i * 2.4, ph = Math.acos(1 - u * 1.5), x = Math.sin(ph) * Math.cos(th) * .31, y = Math.cos(ph) * .27, z = Math.sin(ph) * Math.sin(th) * .28; if (z > .12 && y < .2) continue; p.add(G.cone(6), i % 3 ? C.dark : C.fur, x, y, z, .085, .2, .085, Math.atan2(z, y + .08), 0, -Math.atan2(x, y + .08)); } // 얼굴만 남기고 머리를 덮는 가시
    },
    ear(p, C) { p.add(G.ball(10), C.fur, 0, .02, 0, .055, .055, .04); }, earAt: [.3, .1, .05, .9] },
  owl: { id: 'owl', name: '부엉이', habit: 'nose', r: HEAD, faceZ: .02, eye: { x: .12, y: .03, s: 1.0 }, mouth: null, scarf: null, foot: 0xf6b85a,
    head(p, C) {
      p.add(G.ball(18), C.fur, 0, 0, 0, .34, .29, .3);
      for (const sx of [-1, 1]) p.add(G.ball(14), C.light, sx * .13, .02, .2, .135, .135, .1); // 둥근 눈자위
      p.add(G.cone(6), 0xf6b85a, 0, -.07, .31, .04, .08, .04, Math.PI * .75);
    },
    ear(p, C) { p.add(G.cone(8), C.dark, 0, .06, 0, .07, .16, .05); }, earAt: [.2, .23, 0, .5], // 귀깃
    tail(p, C) { p.add(G.ball(10), C.dark, 0, -.02, -.27, .1, .12, .06); } },
  cat: { id: 'cat', name: '고양이', habit: 'yawn', r: HEAD, eye: { x: .115, y: .03 }, mouth: { y: -.125, z: .312, w: .7 }, scarf: null,
    head(p, C) { p.add(G.ball(18), C.fur, 0, 0, 0, .34, .29, .3).add(G.ball(12), C.light, 0, -.09, .225, .13, .085, .09).add(G.ball(8), NOSE, 0, -.05, .312, .026, .02, .016); for (const sx of [-1, 1]) p.rod(C.light, sx * .13, -.08, .29, sx * .27, -.07, .26, .007, 4).rod(C.light, sx * .13, -.1, .29, sx * .26, -.13, .26, .007, 4); },
    ear(p, C) { p.add(G.cone(8), C.fur, 0, .08, 0, .11, .18, .06).add(G.cone(8), PINK, 0, .07, .03, .06, .11, .025); }, earAt: [.2, .21, 0, .35],
    tail(p, C) { p.rod(C.fur, 0, -.02, -.24, .06, .12, -.42, .045, 8).rod(C.fur, .06, .12, -.42, .02, .3, -.4, .045, 8); } },
  squirrel: { id: 'squirrel', name: '다람쥐', habit: 'nose', r: HEAD, eye: { x: .115, y: .03 }, mouth: { y: -.12, z: .31, w: .6 }, scarf: null,
    head(p, C) { p.add(G.ball(18), C.fur, 0, 0, 0, .34, .29, .3).add(G.ball(12), C.light, 0, -.085, .23, .12, .085, .085).add(G.ball(8), NOSE, 0, -.045, .312, .028, .02, .016); for (const sx of [-1, 1]) p.add(G.ball(8), C.dark, sx * .09, .22, .17, .025, .07, .03, -.7); }, // 이마 줄무늬
    ear(p, C) { p.add(G.ball(10), C.fur, 0, .06, 0, .07, .11, .05).add(G.cone(6), C.dark, 0, .17, 0, .03, .08, .03); }, earAt: [.21, .22, 0, .25],
    tail(p, C) { p.rod(C.fur, 0, 0, -.24, 0, .25, -.42, .12, 10).add(G.ball(12), C.fur, 0, .45, -.36, .17).add(G.ball(10), C.light, 0, .5, -.28, .1); } }, // 머리 위로 말린 큰 꼬리
};
// 역할 → 동물·색·차림·소품. 장면 데이터의 역할 이름을 모두 담는다(elder는 사람 할아버지, ox·dog·cat은 곁에 따라다니는 작은 동물).
export const NPC = {
  musician: { kind: 'raccoon', color: { fur: 0xc4b8aa, light: 0xf3ece2, dark: 0x7d7068 }, style: { scarf: 0x7fb0a0 }, prop: 'haegeum' },
  merchant: { kind: 'bear', color: { fur: 0xd2b08c, light: 0xf5e6d0, dark: 0x9a7858 }, style: { scarf: null, apron: 0xfff3dc, apronTrim: 0xf08a7a } },
  craftsman: { kind: 'hedgehog', color: { fur: 0xd8c2a4, light: 0xf6ead8, dark: 0x8a6e5a }, style: { scarf: null, apron: 0x8fa6b8, apronTrim: 0xf8d878 }, prop: 'mallet' },
  traveler: { kind: 'fox', color: { fur: 0xeab890, light: 0xfdf3e6, dark: 0xa86a4a }, style: { scarf: 0x8fa6c8, pack: true } },
  boatman: { kind: 'duck', color: { fur: 0xf6edd2, light: 0xffffff, dark: 0xc9b88a }, style: { scarf: 0x6fa8c8 }, prop: 'pole' },
  friend: { kind: 'otter', color: { fur: 0xc2a48a, light: 0xf4e6d4, dark: 0x8a6a54 }, style: { scarf: 0xf2a08a } },
  child: { kind: 'squirrel', color: { fur: 0xe6b98e, light: 0xfbeedd, dark: 0xa8704a }, style: { scarf: 0xf8d878 }, scale: .7 },
  ox: { zodiac: 'ox', color: { fur: 0xdcc3a2, light: 0xf8ecd8, dark: 0x9a7a5c }, style: { scarf: null } },
  dog: { zodiac: 'dog', color: { fur: 0xf3e6cf, light: 0xffffff, dark: 0xb98a62 }, style: { scarf: 0xf2a08a }, scale: .72 },
  cat: { kind: 'cat', color: { fur: 0xcfcbd2, light: 0xf7f4f6, dark: 0x8d8894 }, style: { scarf: 0xf8d878 }, scale: .72 },
  monk: { kind: 'owl', color: { fur: 0xb9b2a8, light: 0xf2ede4, dark: 0x8a8278 }, style: { scarf: 0xc9a27a } },
  elder: { human: true, style: {} },
};
// 손에 드는 작은 소품
export const NPC_PROPS = {
  haegeum: () => { const p = new Part(); p.add(G.cyl(1, 1, 14), 0xecc592, 0, -.05, .02, .15, .17, .15, Math.PI / 2).add(G.cyl(1, 1, 14), 0xfffaf0, 0, -.05, .11, .12, .02, .12, Math.PI / 2).rod(0xb5814e, 0, .05, 0, 0, .78, 0, .028, 8).rod(0xb5814e, -.09, .7, 0, .09, .7, 0, .022, 6).rod(0xfffaf0, 0, .0, .12, 0, .68, .03, .008, 4).rod(0xf79a8a, .34, .12, .16, -.3, .42, .16, .016, 6); return p.mesh({ line: .016 }); },
  mallet: () => { const p = new Part(); p.rod(0xb5814e, 0, -.05, 0, 0, .42, 0, .028, 8).add(G.cyl(1, 1, 12), 0xecc592, 0, .46, 0, .1, .2, .1, 0, 0, Math.PI / 2); return p.mesh({ line: .016 }); },
  pole: () => { const p = new Part(); p.rod(0xb5814e, 0, -.5, 0, 0, 1.3, 0, .03, 8); return p.mesh({ line: .014 }); },
};
// 역할을 주면 그 역할의 동물을 돌려준다(makePerson과 같은 모양의 값). 모르는 역할은 상인으로.
// opt.old: 뒤에 백발로 다시 나올 때. 같은 동물, 같은 목도리에 흰 눈썹과 턱수염만 더한다. opt.prop === false면 소품 없이.
export function makeNpc(role, opt = {}) {
  const n = NPC[role] || NPC.merchant;
  if (n.human) return makeHero('human', 'white', { ...opt, outfit: 'elder', role });
  const h = makeHero(n.zodiac || NPC_SPECIES[n.kind], n.color, { scale: n.scale, ...opt, role, style: { pack: false, ...n.style, ...(opt.style || {}) } });
  if (n.prop && opt.prop !== false) { h.hold(NPC_PROPS[n.prop]()); h.prop = n.prop; }
  return h;
}

// 고르기 단추에 넣을 얼굴 그림. 작은 그림판에 한 번씩 그려 주소 글자로 돌려준다({종: 그림 주소}). 다 그리면 그림판을 버린다.
export function facePics(kinds, color = 'white', px = 96) {
  const cv = document.createElement('canvas'); cv.width = cv.height = px; const out = {}; let r;
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { return out; }
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(15.5, 1, .1, 20), sun = new THREE.DirectionalLight(0xfff4e0, 1.5); sun.position.set(1.5, 3, 4); sc.add(new THREE.HemisphereLight(0xffffff, 0xf0d8c0, 1.25), sun);
  const drop = (h) => { sc.remove(h.root); h.root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); };
  try { for (const k of kinds) { const h = makeHero(k, color, { style: { pack: false } }); try { sc.add(h.root); h.update(0, 0, true); h.root.updateMatrixWorld(true);
    const c = h.head.getWorldPosition(new THREE.Vector3()); c.y += .05; cam.position.set(c.x + .5, c.y + .25, c.z + 3.6); cam.lookAt(c); r.render(sc, cam); out[k] = cv.toDataURL('image/png'); } finally { drop(h); } } }
  catch (e) { /* 그림이 없으면 이름만 보인다 */ }
  finally { r.dispose(); r.forceContextLoss(); }
  return out;
}
