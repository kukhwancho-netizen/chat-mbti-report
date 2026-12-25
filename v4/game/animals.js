// 주인공: 두 발로 선 통통한 띠 동물. 옷 없이 동물 그대로가 귀엽게 — 단순한 몸, 큰 머리, 짧은 팔다리, 목도리와 작은 배낭.
// makePerson과 같은 모양의 값을 돌려주어 그대로 갈아 끼울 수 있다.
// 동물을 늘리려면 SPECIES에 한 칸(머리·귀·꼬리 짓는 법)만 더하면 된다. 생김새만 바뀌고 성향·풀이에는 쓰지 않는다.
import { THREE, clamp, lerp } from './kit.js';
import { washCalm } from './wash.js';
import { PEN, PEN_BODY } from './pen.js';
import { QUOK, U, LEG, HEAD_AT, SPREAD, legOf, armOf, torsoOf, headOf, bandOf, greyOf, faceOf, setFace, inked } from './animals-pen.js';
import './zodiac-pen.js';
import { apronOf, strawOf } from './folk-pen.js';
import { Part, G, INK, PAL, STEM_COLORS } from './look.js';

// 둥근 덩어리의 겉에 납작한 무늬를 붙인다. R은 덩어리의 반지름 셋, d는 가운데에서 본 방향, w·l은 무늬의 너비와 길이, roll은 겉에서 돌린 각도
const _n = new THREE.Vector3(), _u = new THREE.Vector3(), _s = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion();
function patch(p, color, R, d, w, l, roll = 0, o = [0, 0, 0], th = .014, seg = 6) {
  const k = 1 / Math.hypot(d[0] / R[0], d[1] / R[1], d[2] / R[2]), x = d[0] * k, y = d[1] * k, z = d[2] * k; _n.set(x / R[0] ** 2, y / R[1] ** 2, z / R[2] ** 2).normalize();
  _u.set(0, 1, 0); if (Math.abs(_n.y) > .9) _u.set(0, 0, -1); _u.addScaledVector(_n, -_u.dot(_n)).normalize(); _s.crossVectors(_u, _n);
  _q.setFromRotationMatrix(_m4.makeBasis(_s, _u, _n)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll)); _e.setFromQuaternion(_q);
  return p.add(G.ball(seg), color, x + o[0], y + o[1], z + o[2], w, l, th, _e.x, _e.y, _e.z);
}
const mix = (c1, c2, t) => new THREE.Color(c1).lerp(new THREE.Color(c2), t).getHex();
const PINK = PEN.on ? 0xe2b9a0 : 0xf7a39c, NOSE = PEN.on ? 0x34333a : 0xe9857c, SKIN = 0xf7d2ae, SKIN_OLD = 0xf5cfaa, HAIR = 0x4a3a34;
// 머리 반지름은 .3쯤. p는 머리 덩어리, C는 {fur, light, dark}. eye.s는 눈 크기.
export const SPECIES = {
  // r: 머리 덩어리의 반지름(눈과 볼을 이 면에 붙인다). 모두 같은 둥근 머리에서 시작해 귀·갈기·꼬리 하나를 크게 한다.
  // 말: 좁고 긴 주둥이, 이마에서 목덜미까지 한 줄로 흐르는 갈기, 조금 긴 다리와 굽, 늘어진 꼬리
  horse: { name: '말', gait: 'trot', habit: 'flick', dots: [[-.042, -.1, .41], [.042, -.1, .41]], r: [.32, .3, .31], eye: { x: .135, y: .06 }, mouth: { y: -.195, z: .375, w: .7 }, hoof: true, scarf: 0xff7a6a, shape: { w: .95, h: 1.02, leg: .1 },
    head(p, C) {
      p.add(G.ball(24), C.fur, 0, 0, 0, .32, .3, .31).add(G.ball(20), C.light, 0, -.12, .2, .15, .125, .215); // 둥근 머리에 앞으로 길게 나온 주둥이
      const at = (u) => { const a = -.8 + u * 3.15; return [Math.sin(u * 9) * .016, .27 * Math.cos(a) + .01, -.28 * Math.sin(a)]; };
      for (let i = 0; i < 6; i++) p.rod(C.dark, ...at(i / 6), ...at((i + 1) / 6), .1 - Math.abs(i - 2.5) * .008, 6); // 한 줄로 이어진 물결 갈기
      p.add(G.ball(14), C.dark, 0, .255, .17, .115, .085, .11, .5); // 이마에 얹힌 부드러운 앞머리 한 덩어리
    },
    ear(p, C) { p.add(G.ball(14), C.fur, 0, .1, 0, .075, .17, .06).add(G.ball(10), PINK, 0, .095, .04, .038, .11, .026); }, earAt: [.19, .22, -.02, .28],
    torso(p, C, bw, bh) { p.rod(C.dark, 0, .44 * bh, -.19 * bw, 0, .27 * bh, -.25 * bw, .075, 8); }, // 등으로 이어지는 갈기
    foot(p, C, k, ex) { const D = mix(C.dark, 0x7a5a4a, .45); p.rod(C.fur, 0, -.04, .01, 0, -.17 - ex, .02, .075 * k / .85, 8).add(G.cyl(1.08, 1, 12), D, 0, -.235 - ex, .03, .1 * k, .075 * k, .11 * k); }, // 조금 긴 다리와 굽
    paw(p, C, ex) { p.add(G.cap(.5, 1, 10), C.fur, 0, -.1, 0, .15, .11, .15).add(G.cyl(1.08, 1, 10), mix(C.dark, 0x7a5a4a, .45), 0, -.215, 0, .082, .055, .082); },
    tail(p, C) { p.add(G.ball(10), C.dark, 0, .02, -.3, .07, .09, .07, .6).add(G.ball(12), C.dark, .02, -.1, -.38, .1, .15, .09, .35).add(G.ball(10), C.dark, .05, -.24, -.4, .065, .1, .06, .1, 0, .3); } },
  // 호랑이: 넓적한 얼굴과 볼 갈기, 굵은 줄무늬 몇 줄, 큼직한 앞발, 길게 말아 올린 줄무늬 꼬리
  tiger: { name: '호랑이', gait: 'prowl', habit: 'yawn', r: [.36, .29, .3], eye: { x: .13, y: .03 }, mouth: { y: -.14, z: .325, w: .9 }, scarf: 0x5aa8f0, shape: { w: 1.22, h: 1 },
    head(p, C) { const R = [.36, .29, .3], D = mix(C.dark, 0x8a4a1c, .35);
      p.add(G.ball(24), C.fur, 0, 0, 0, ...R).add(G.ball(20), C.light, 0, -.09, .22, .17, .115, .1); // 넓적한 얼굴, 흰 주둥이
      for (const sx of [-1, 1]) p.add(G.ball(8), C.light, sx * .3, -.1, .07, .11, .09, .1); // 볼 갈기
      p.add(G.ball(8), NOSE, 0, -.04, .315, .05, .034, .024);
      patch(p, D, R, [0, .8, .62], .03, .085); for (const sx of [-1, 1]) patch(p, D, R, [sx * .36, .8, .6], .027, .07, -sx * .35); // 이마의 굵은 줄 셋
      for (const sx of [-1, 1]) { patch(p, D, R, [sx * 1, .12, .3], .026, .075, sx * 1.4); patch(p, D, R, [sx * 1, -.18, .22], .024, .06, sx * 1.5); } // 볼의 줄 둘씩
      patch(p, D, R, [0, .55, -.8], .034, .1); for (const sx of [-1, 1]) patch(p, D, R, [sx * .45, .5, -.8], .032, .09, sx * .4); // 뒤통수의 굵은 줄 셋
      for (const sx of [-1, 1]) patch(p, D, R, [sx * .8, .05, -.7], .03, .08, -sx * 1.3);
    },
    ear(p, C) { p.add(G.ball(12), C.fur, 0, .03, 0, .1, .1, .06).add(G.ball(8), C.light, 0, .025, .035, .055, .055, .03).add(G.ball(8), mix(C.dark, 0x8a4a1c, .35), 0, .04, -.03, .085, .08, .04).add(G.ball(6), 0xffffff, 0, .04, -.055, .035, .035, .02); }, earAt: [.26, .21, 0, .42], // 귀 뒤는 짙고 가운데 흰 점
    torso(p, C, bw, bh) { const D = mix(C.dark, 0x8a4a1c, .35), R = [.3 * bw, .26 * bh, .27 * bw], o = [0, .24 * bh, 0];
      for (const y of [-.25, .2, .6]) { patch(p, D, R, [0, y, -1], .1, .026, 0, o, .02); for (const sx of [-1, 1]) patch(p, D, R, [sx * 1, y, -.35], .075, .024, 0, o, .02); } }, // 등과 옆구리의 줄 셋
    foot(p, C, k) { p.add(G.ball(10), C.fur, 0, -.225, .05, .14 * k, .085 * k, .17 * k); for (const x of [-.07, 0, .07]) p.add(G.ball(6), C.light, x * k, -.235, .19 * k, .045 * k, .05 * k, .05 * k); }, // 큼직한 발과 발가락
    paw(p, C) { p.add(G.cap(.5, 1, 8), C.fur, 0, -.085, 0, .17, .09, .17).add(G.ball(8), C.light, 0, -.19, .01, .1, .075, .1); },
    tail(p, C) { const D = mix(C.dark, 0x8a4a1c, .35), pts = [[0, .0, -.25], [.06, -.03, -.4], [.2, .05, -.48], [.27, .22, -.46], [.22, .36, -.4]]; for (let i = 1; i < pts.length; i++) p.rod(i % 2 ? C.fur : D, ...pts[i - 1], ...pts[i], .06, 6); p.add(G.ball(8), D, .2, .4, -.38, .075); } },
  // 뱀: 팔다리 없이 또아리 위에 선 긴 몸, 큰 머리, 등에 큼직한 점무늬
  snake: { name: '뱀', gait: 'slither', habit: 'tongue', r: [.33, .27, .3], eye: { x: .135, y: .04, s: 1.0 }, mouth: { y: -.125, z: .268, w: .9 }, coil: true, scarf: 0xffc94a,
    head(p, C) { const R = [.33, .27, .3];
      p.add(G.ball(24), C.fur, 0, 0, 0, ...R); // 큰 머리
      patch(p, C.dark, R, [0, 1, -.15], .1, .1, 0, [0, 0, 0], .014, 10); patch(p, C.dark, R, [0, .35, -1], .09, .09, 0, [0, 0, 0], .014, 10); for (const sx of [-1, 1]) patch(p, C.dark, R, [sx * .7, .6, -.6], .07, .07, 0, [0, 0, 0], .014, 10); // 머리 위와 뒤의 큼직한 점무늬
    } },
  // 토끼: 길쭉한 귀, 부드러운 크림빛 주둥이와 작은 앞니, 물방울 몸에 큼직한 뒷발, 솜뭉치 꼬리
  rabbit: { name: '토끼', gait: 'hop', habit: 'nose', r: [.31, .29, .29], eye: { x: .12, y: .045 }, mouth: { y: -.17, z: .272, w: .5 }, scarf: 0x4cc48a, shape: { w: 1.12, h: .94 },
    head(p, C) {
      p.add(G.ball(24), C.fur, 0, 0, 0, .31, .29, .29).add(G.ball(20), C.light, 0, -.115, .2, .15, .095, .095); // 크림빛 주둥이 하나
      p.add(G.ball(8), NOSE, 0, -.06, .288, .03, .022, .018).add(G.rbox(.04, .034, .014, .012), 0xffffff, 0, -.196, .252);
    },
    ear(p, C) { p.add(G.cap(.5, 1, 12), C.fur, 0, .24, 0, .15, .21, .1).add(G.cap(.5, 1, 8), PINK, 0, .24, .038, .08, .16, .04); }, earAt: [.12, .2, -.03, .1],
    torso(p, C, bw, bh) { p.add(G.ball(14), C.fur, 0, .07 * bh, -.11 * bw, .28 * bw, .21, .25 * bw); }, // 통통한 엉덩이
    foot(p, C, k) { p.add(G.ball(10), C.light, 0, -.225, .08, .125 * k, .075 * k, .23 * k).add(G.ball(7), PINK, 0, -.262, .05, .05 * k, .02, .06 * k); for (const x of [-.06, 0, .06]) p.add(G.ball(6), PINK, x * k, -.262, .2 * k, .026 * k, .02, .03 * k); }, // 길고 큰 뒷발, 발바닥 젤리
    tail(p, C) { p.add(G.ball(14), 0xffffff, 0, .07, -.33, .14); } },
  rat: { name: '쥐', gait: 'scurry', habit: 'nose', r: [.33, .29, .3], eye: { x: .115, y: .03 }, mouth: { y: -.118, z: .318, w: .55 }, scarf: 0xc9b3ea,
    head(p, C) { p.add(G.ball(24), C.fur, 0, 0, 0, .33, .29, .3).add(G.ball(12), C.light, 0, -.075, .235, .1, .075, .095).add(G.ball(8), NOSE, 0, -.05, .33, .03, .024, .02); },
    ear(p, C) { p.add(G.ball(12), C.fur, 0, .09, 0, .16, .16, .05).add(G.ball(12), PINK, 0, .09, .032, .105, .105, .028); }, earAt: [.25, .2, -.03, .6], // 커다란 둥근 귀
    tail(p, C) { const pts = [[0, 0, -.25], [.12, -.05, -.42], [.3, 0, -.45], [.38, .14, -.38]]; for (let i = 0; i < 3; i++) p.rod(PINK, ...pts[i], ...pts[i + 1], .028, 6); } },
  ox: { name: '소', gait: 'plod', habit: 'flick', dots: [[-.06, -.095, .318, 0xe9a0a0], [.06, -.095, .318, 0xe9a0a0]], r: [.33, .29, .3], eye: { x: .12, y: .04 }, mouth: { y: -.155, z: .298, w: .6 }, hoof: true, scarf: 0x9adcc0,
    head(p, C) {
      p.add(G.ball(24), C.fur, 0, 0, 0, .33, .29, .3).add(G.ball(14), 0xfbd9cc, 0, -.1, .215, .17, .1, .1).add(G.ball(10), C.dark, 0, .27, .12, .1, .06, .08); // 넓적한 분홍 주둥이, 앞머리
      for (const sx of [-1, 1]) p.add(G.ball(10), 0xfff3d6, sx * .16, .32, -.02, .05, .1, .05, 0, 0, -sx * .45); // 작고 뭉툭한 뿔
    },
    ear(p, C) { p.add(G.ball(12), C.fur, 0, .1, 0, .075, .13, .05).add(G.ball(10), PINK, 0, .1, .03, .04, .085, .025); }, earAt: [.3, .1, -.02, 1.35],
    tail(p, C) { p.rod(C.fur, 0, 0, -.25, 0, -.12, -.36, .028, 6).add(G.ball(10), C.dark, 0, -.16, -.38, .06, .08, .06); } },
  // 아기 용: 작은 뿔과 수염, 등의 지느러미. 무섭지 않게 둥글둥글.
  dragon: { name: '용', habit: 'flick', dots: [[-.045, -.06, .326], [.045, -.06, .326]], r: [.33, .29, .3], eye: { x: .122, y: .04 }, mouth: { y: -.135, z: .308, w: .7 }, scarf: 0xf79a8a,
    head(p, C) {
      p.add(G.ball(24), C.fur, 0, 0, 0, .33, .29, .3).add(G.ball(20), C.light, 0, -.085, .225, .15, .095, .1);
      for (const sx of [-1, 1]) { p.add(G.ball(10), 0xf8d878, sx * .13, .31, -.03, .045, .1, .045, 0, 0, -sx * .3); p.rod(0xf8d878, sx * .13, -.13, .28, sx * .27, -.17, .27, .022, 6).rod(0xf8d878, sx * .27, -.17, .27, sx * .36, -.12, .22, .018, 6); } // 뿔과 위로 말린 굵은 수염
      for (const [y, z] of [[.3, -.1], [.2, -.24], [.05, -.3]]) p.add(G.ball(8), 0xf8d878, 0, y, z, .055, .1, .08, -Math.atan2(-z, y) * .6); // 뒤통수 지느러미
    },
    ear(p, C) { p.add(G.ball(10), C.fur, 0, .08, 0, .06, .11, .035).add(G.ball(8), C.light, 0, .08, .022, .035, .07, .02); }, earAt: [.31, .1, -.04, 1.0],
    tail(p, C) { p.rod(C.fur, 0, 0, -.22, 0, -.06, -.42, .09, 10).rod(C.fur, 0, -.06, -.42, .1, -.04, -.58, .065, 10).rod(C.fur, .1, -.04, -.58, .2, .06, -.66, .042, 8).add(G.ball(8), 0xf8d878, .23, .11, -.68, .05, .07, .05); } },
  sheep: { name: '양', gait: 'bounce', habit: 'nose', r: [.33, .29, .3], eye: { x: .115, y: .02 }, mouth: { y: -.105, z: .287, w: .6 }, scarf: 0x9adcc0, face: .45,
    head(p, C) {
      p.add(G.ball(18), mix(C.fur, 0xf6cdb4, .45), 0, 0, 0, .33, .29, .3).add(G.ball(8), NOSE, 0, -.055, .296, .028, .02, .016);
      for (let i = 0; i < 9; i++) { const an = i / 9 * 6.283; p.add(G.ball(10), C.light, Math.cos(an) * .23, .2 + Math.sin(an) * .03, Math.sin(an) * .2 - .04, .13); } p.add(G.ball(12), C.light, 0, .28, 0, .17).add(G.ball(12), C.light, 0, .05, -.2, .2).add(G.ball(10), C.light, 0, .24, .16, .1); // 몽실몽실한 털
    },
    ear(p, C) { p.add(G.ball(10), mix(C.fur, 0xf6cdb4, .45), 0, .09, 0, .06, .12, .04).add(G.ball(8), PINK, 0, .09, .025, .03, .075, .02); }, earAt: [.3, .04, .02, 1.9],
    tail(p, C) { p.add(G.ball(10), C.light, 0, .02, -.27, .1); } },
  monkey: { name: '원숭이', habit: 'flick', r: [.33, .29, .3], faceZ: .024, eye: { x: .105, y: .03 }, mouth: { y: -.11, z: .31, w: .9 }, scarf: 0xf8d878,
    head(p, C) {
      const fc = mix(C.light, 0xf6cdb4, .55); p.add(G.ball(24), C.fur, 0, 0, 0, .33, .29, .3);
      for (const sx of [-1, 1]) p.add(G.ball(12), fc, sx * .1, .03, .19, .15, .15, .11); p.add(G.ball(12), fc, 0, -.085, .2, .2, .13, .11).add(G.ball(6), NOSE, 0, -.04, .312, .02, .014, .012); // 하트 모양 얼굴
    },
    ear(p, C) { p.add(G.ball(12), C.fur, 0, .09, 0, .13, .13, .05).add(G.ball(10), mix(C.light, 0xf6cdb4, .55), 0, .09, .03, .08, .08, .028); }, earAt: [.3, .0, 0, 1.25], // 옆으로 큰 귀
    tail(p, C) { const pts = [[0, 0, -.24], [0, .06, -.45], [.08, .26, -.52], [.2, .36, -.45], [.22, .28, -.36]]; for (let i = 0; i < 4; i++) p.rod(C.fur, ...pts[i], ...pts[i + 1], .036, 6); } },
  rooster: { name: '닭', gait: 'waddle', habit: 'nose', r: [.33, .29, .3], eye: { x: .125, y: .04 }, mouth: null, scarf: 0x7fb0e0, foot: 0xf6c04a,
    head(p, C) {
      p.add(G.ball(24), C.fur, 0, 0, 0, .33, .29, .3);
      for (const [y, z, r] of [[.3, .12, .06], [.35, .02, .08], [.31, -.09, .065]]) p.add(G.ball(10), 0xf0766a, 0, y, z, r * .8, r, r); // 볏
      p.add(G.cone(8), 0xf6c04a, 0, -.045, .345, .065, .13, .055, Math.PI / 2).add(G.ball(8), 0xf0766a, 0, -.14, .28, .035, .055, .03); // 부리와 턱볏
    },
    tail(p, C) { for (const [x, h, c] of [[-.09, .26, C.dark], [0, .36, C.fur], [.09, .26, C.dark]]) p.rod(c, x * .4, 0, -.24, x, h, -.42, .065, 8); } }, // 꽁지깃
  dog: { name: '개', call: '강아지', gait: 'trot', habit: 'flick', r: [.33, .29, .3], faceZ: .012, eye: { x: .118, y: .03 }, mouth: { y: -.13, z: .318, w: .8 }, scarf: 0xf2a65a,
    head(p, C) { p.add(G.ball(24), C.fur, 0, 0, 0, .33, .29, .3).add(G.ball(20), C.light, 0, -.085, .23, .14, .1, .1).add(G.ball(8), INK, 0, -.04, .326, .04, .028, .02).add(G.ball(12), 0xb98a62, .14, .02, .225, .115, .11, .06, 0, .5); }, // 한쪽 눈가의 갈색 얼룩
    ear(p, C) { p.add(G.cap(.5, 1, 10), 0xb98a62, 0, -.13, 0, .14, .13, .075); }, earAt: [.3, .2, 0, -.12], // 늘어진 귀
    tail(p, C) { p.rod(C.fur, 0, 0, -.24, 0, .17, -.37, .05, 8).add(G.ball(8), C.light, 0, .2, -.38, .055); } },
  pig: { name: '돼지', gait: 'waddle', habit: 'nose', dots: [[-.035, -.07, .355, 0xd98088], [.035, -.07, .355, 0xd98088]], r: [.33, .29, .3], eye: { x: .125, y: .035 }, mouth: { y: -.155, z: .29, w: .6 }, scarf: 0x9cc6e4,
    head(p, C) { p.add(G.ball(24), C.fur, 0, 0, 0, .33, .29, .3).add(G.ball(14), 0xf9b8b8, 0, -.07, .285, .115, .085, .065); }, // 둥근 코
    ear(p, C) { p.add(G.cone(8), C.fur, 0, .06, 0, .09, .14, .05, .5).add(G.cone(6), PINK, 0, .05, .03, .05, .09, .025, .5); }, earAt: [.2, .23, .03, .55], // 앞으로 접힌 세모 귀
    tail(p, C) { p.add(G.torus(.32, 10), 0xf9b8b8, 0, .03, -.3, .06, .06, .06, 0, Math.PI / 2).add(G.ball(6), 0xf9b8b8, 0, .09, -.33, .022); } },
  human: { name: '사람', r: [.3, .295, .29], eye: { x: .1, y: .0 }, mouth: { y: -.12, z: .285, w: .8 }, skin: true,
    head(p, C, st) {
      const sk = PEN.on ? 0xf6e0c8 : st.old ? SKIN_OLD : SKIN, hc = st.old ? 0xf1ece4 : HAIR;
      p.add(G.ball(18), sk, 0, 0, 0, .3, .295, .29).add(G.ball(8), sk, 0, -.045, .295, .03, .026, .024);
      for (const sx of [-1, 1]) p.add(G.ball(8), sk, sx * .295, -.01, 0, .045, .06, .035);
      p.add(G.half(20), hc, 0, .03, -.02, .315, .3, .31, -.32);
      if (st.hair === 'daenggi') p.rod(hc, 0, -.05, -.27, 0, -.42, -.33, .055).add(G.rbox(.1, .16, .03, .03), PAL.red, 0, -.5, -.34, 1, 1, 1, .15);
      else if (!st.hat) p.add(G.ball(10), hc, 0, .31, -.02, .075, .09, .075);
      if (st.beard && !PEN.on) p.add(G.ball(12), 0xffffff, 0, -.23, .2, .13, .16, .08, .15).add(G.ball(8), 0xffffff, -.1, -.13, .25, .075, .04, .035, 0, 0, .4).add(G.ball(8), 0xffffff, .1, -.13, .25, .075, .04, .035, 0, 0, -.4);
      if (st.hat === 'gat' && PEN.on) p.add(G.cyl(1, 1, 22), 0xffffff, 0, .2, -.01, .46, .022, .46).add(G.cyl(.86, 1, 14), 0xffffff, 0, .34, -.02, .2, .26, .2); // 챙 넓은 갓. 흰 종이에 선으로만
      else if (st.hat === 'gat') p.add(G.cyl(1, 1, 20), 0x4a4450, 0, .27, -.02, .3, .018, .3).add(G.cyl(.85, 1, 14), 0x4a4450, 0, .35, -.02, .15, .16, .15); // 작은 갓
      if (st.hat === 'straw') p.add(G.cyl(1, 1.04, 22), PAL.straw, 0, .25, 0, .4, .03, .4).add(G.half(14), PAL.strawL, 0, .26, 0, .2, .17, .2).add(G.cyl(1, 1, 16), 0xf08a7a, 0, .275, 0, .205, .035, .205); // 밀짚모자
    } },
};
// 띠의 차례
export const ZODIAC = ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'sheep', 'monkey', 'rooster', 'dog', 'pig'];
// 차림: 동물은 목도리와 작은 배낭뿐. 사람은 한 가지 색의 단순한 옷.
export const OUTFIT = {
  hero: { pack: true },
  elder: { body: PEN.on ? 0x8fb4c4 : 0xfffaf0, trim: 0x7fa8c9, hat: 'gat', beard: true, old: true },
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
// 걸음마다 다른 흔들림: roll 좌우 뒤뚱, b 위아래 통통, rate 발 빠르기
const GAITS = { walk: { roll: .13, b: .075, rate: 1 }, trot: { roll: .06, b: .1, rate: 1.1 }, hop: { roll: .03, b: .2, rate: 1 }, prowl: { roll: .1, b: .06, rate: .95 }, slither: { roll: .03, b: 0, rate: 1 },
  waddle: { roll: .27, b: .05, rate: 1.1 }, scurry: { roll: .07, b: .04, rate: 1.7 }, plod: { roll: .16, b: .05, rate: .8 }, bounce: { roll: .05, b: .14, rate: 1.15 } };
export function makeHero(kind = 'rabbit', color = 'white', opt = {}) {
  const sp = typeof kind === 'object' ? kind : (SPECIES[kind] || SPECIES.rabbit), Q = PEN.on && QUOK[typeof kind === 'string' ? kind : kind.id] || null /* 펜 선 그림의 새 몸 */, C0 = typeof color === 'string' ? (STEM_COLORS[color] || STEM_COLORS.white) : color, C = Q ? Object.assign({}, Q.color(C0, color)) : C0, B = PEN.on ? (typeof kind === 'object' && kind.skin ? { ...PEN_BODY, head: .84, bodyH: 1.42, bodyW: .92 } : PEN_BODY) : BABY[opt.baby ?? BABY_DEFAULT];
  if (typeof kind === 'object') kind = sp.id;
  const child = opt.age != null && opt.age <= 12, old = !!opt.old || (opt.age != null && opt.age > 62);
  const st = { ...(OUTFIT[opt.outfit] || OUTFIT.hero), kind, color, ageBand: child ? 'child' : old ? 'old' : 'adult', gait: child ? 1.4 : 1.15, ...(opt.style || {}) }; if (old && !sp.skin) st.old = true; if (Q && st.old && C.mane) C.mane = 0xe4dcd0; // 나이 들면 갈기가 하얗다
  const S = (opt.scale || (child ? .82 : 1)) * (Q ? Q.size || .8 : PEN.on && !sp.skin ? .82 : 1), LW = opt.line ?? .007, skin = PEN.on ? 0xf6e0c8 : st.old ? SKIN_OLD : SKIN;
  const fur = sp.skin ? st.body : C.fur, foot = sp.skin ? (PEN.on ? st.body : 0x9a6a48) : sp.hoof ? C.dark : (typeof sp.foot === 'number' ? sp.foot : C.light), paw = sp.skin ? skin : sp.hoof ? C.dark : (typeof sp.paw === 'number' ? sp.paw : C.fur), scarf = st.scarf !== undefined ? st.scarf : (sp.skin ? null : sp.scarf);
  const LC = new THREE.Color(sp.skin ? 0x8a6a58 : C.dark).multiplyScalar(.82).getHex(), mixc = (c1, c2, t) => new THREE.Color(c1).lerp(new THREE.Color(c2), t).getHex();
  const V2 = true, FACE2 = !sp.skin && !PEN.on, SH = sp.shape || {}, EX = SH.leg || 0, mk = (p, lift = .3) => (PEN.on ? inked /* 말 거는 이도 모두 */ : (_, m) => m)(Q && (Q.own || C.own) ? Object.assign(p, { own: true }) : p, p.mesh({ line: sp.skin && !PEN.on ? LW : 0, lift: V2 ? .2 : lift, plush: !V2, soft: V2, lineColor: LC }));
  const root = new THREE.Group(); root.userData.person = true; root.userData.hero = kind;
  const body = new THREE.Group(); root.add(body); body.scale.setScalar(S);
  const HS = (Q ? 1 : B.head) * (child ? 1.05 : 1), R = sp.r, HIP = Q ? (Q.coil ? 0 : Q.legH ? Q.legH * U : LEG) : .1 + .17 * B.limb + (sp.shape && sp.shape.leg || 0), BH = B.bodyH * (sp.coil ? 1.5 : 1) * ((sp.shape && sp.shape.h) || 1), HEAD_Y = Q ? (Q.coil ? Q.headAt : (Q.headAt ? Q.headAt * U : HEAD_AT) * (child ? 1.02 : 1)) : .45 * BH - .12 + R[1] * HS * .93, hips = new THREE.Group(); hips.position.y = HIP; body.add(hips);
  // 다리: 콩알만 한 발. 뱀은 다리 대신 또아리.
  const legs = [];
  for (const sx of [-1, 1]) { const thigh = new THREE.Group(); thigh.position.set(sx * .13, .02, 0); const shin = new THREE.Group(); thigh.add(shin);
    if (Q) { thigh.position.set(...(Q.stand || SPREAD.stand).map((v, i) => v * U * (i ? 1 : sx))); if (!Q.coil) thigh.add(mk(legOf(C, sx, Q))); }
    else if (!sp.coil) { const k = .55 + B.limb * .45, fp = new Part(); if (sp.foot instanceof Function) sp.foot(fp, C, k, EX); else fp.add(G.ball(10), foot, 0, -.215 * B.limb - .02, .04, .11 * k, .075 * k, .14 * k); thigh.add(mk(fp)); }
    hips.add(thigh); legs.push({ thigh, shin }); }
  let tail = null;
  if (Q && Q.coil) { tail = new THREE.Group(); const p = new Part(); Q.base(p, C); tail.add(mk(p)); hips.add(tail); }
  else if (sp.coil) { tail = new THREE.Group(); const p = new Part(), cy = -HIP + .105; // 낮은 똬리 한 겹과 또렷한 꼬리 끝
    p.add(new THREE.TorusGeometry(1, .36, 8, 20).toNonIndexed(), C.fur, 0, cy, 0, .3, .3, .29, Math.PI / 2);
    p.rod(C.fur, .22, cy - .02, .22, .43, cy - .03, .17, .06, 8).rod(C.fur, .43, cy - .03, .17, .53, cy + .1, .14, .045, 8).add(G.ball(12), 0xff9fb0, .545, cy + .18, .14, .055, .075, .055); for (const [x, z] of [[-.26, .16], [.0, -.3], [-.26, -.16]]) p.add(G.ball(10), C.dark, x, cy + .1, z, .06, .014, .06);
    tail.add(mk(p)); hips.add(tail); }
  // 몸통: 아래가 퍼진 물방울. 밝은 배.
  const spine = new THREE.Group(); hips.add(spine); if (Q && Q.coil) spine.position.y = Q.neckAt; const chest = new THREE.Group(); spine.add(chest);
  const tp = Q ? (Q.coil ? new Part() : torsoOf(Q, C)) : new Part(), prof = [[.0001, -.08], [.11, -.078], [.2, -.06], [.262, -.015], [.292, .06], [.295, .14], [.275, .22], [.235, .3], [.18, .37], [.1, .43], [.0001, .45]], bw = (sp.coil ? .62 : 1) * B.bodyW * (SH.w || 1), bh = BH;
  if (Q) { if (Q.coil) Q.neck(tp, C); else if (Q.band && (typeof color === 'string' || st.scarf)) chest.add(mk(bandOf(typeof color === 'string' ? C0.fur : st.scarf))); else if (Q.dim) { if (st.scarf != null) chest.add(mk(bandOf(st.scarf))); if (st.apron != null) chest.add(mk(apronOf(st.apron, st.apronTrim))); } }
  else {
  if (sp.coil) { const cv = new THREE.CatmullRomCurve3([[0, -.16, 0], [.09, -.04, .02], [.12, .1, .02], [0, .22, 0], [-.09, .33, 0], [-.03, .45, 0], [0, .52, 0]].map(q => new THREE.Vector3(...q))); // 굵은 몸이 한 줄로 이어져 S자로 선다
    tp.add(new THREE.TubeGeometry(cv, 22, .16, 12).toNonIndexed(), fur, 0, 0, 0).add(new THREE.TubeGeometry(cv, 22, .125, 10).toNonIndexed(), C.light, 0, 0, .05);
    for (const [x, y] of [[.12, .06], [-.08, .31]]) tp.add(G.ball(12), C.dark, x, y, -.145, .07, .06, .02); }
  else { tp.add(G.lathe(prof, 24), fur, 0, 0, 0, bw, bh, .9 * bw);
    if (!sp.skin) tp.add(G.ball(22), sp.belly ?? C.light, 0, .13 * bh, .15 * bw, .205 * bw, .215 * bh, .135 * bw); } // 크게 나눈 밝은 배
  if (false) for (const [an, y, c] of [[-.75, .2, 0xbfe0f6], [.8, .13, 0xfbd0d8], [-.95, .06, 0xfbd0d8], [.6, .27, 0xbfe0f6]]) tp.add(G.ball(10), c, Math.sin(an) * .27 * bw, y * bh, Math.cos(an) * .27 * bw * .9, .085, .09, .018, 0, an); // 목의 점무늬
  if (sp.torso) sp.torso(tp, C, bw, bh);
  if (sp.skin) { for (const y of [.08, .19]) tp.add(G.ball(8), st.trim, 0, y * bh, (.268 - (y - .08) * .1) * bw, .028); if (st.old) tp.add(G.lathe(PEN.on ? [[.40, -.27], [.36, -.12], [.29, .08]] : [[.315, -.2], [.305, -.06], [.29, .08]], 20), fur, 0, 0, 0, bw, bh, .9 * bw); }
  if (st.apron != null) tp.add(G.ball(14), st.apron, 0, .09 * bh, .15 * bw, .2 * bw, .2 * bh, .135).add(G.torus(.12, 16), st.apron, 0, .02, 0, .285 * bw, .26 * bw, .3, Math.PI / 2).add(G.rbox(.12, .08, .03, .03), st.apronTrim ?? 0xf08a7a, 0, .1 * bh, .29 * bw); // 앞치마와 작은 주머니
  const ny = HEAD_Y - R[1] * HS * .8, sc = PEN.on ? null : scarf ?? (sp.skin ? st.trim : null); // 머리와 몸이 만나는 자리에 목도리(사람은 옷깃)
  if (sc != null) { const rr = .2 + (.45 * bh - ny) * .28; tp.add(G.torus(.2, 18), sc, 0, ny, .0, rr * bw, rr * .92 * bw, .2, Math.PI / 2); if (scarf != null) tp.rod(sc, .12, ny - .01, rr * .9 * bw, .17, ny - .15, rr * 1.02 * bw, .045).add(G.ball(8), sc, .11, ny, rr * .92 * bw, .058); }
  }
  chest.add(mk(tp));
  let bundle = null; // 작은 배낭. 길에서는 보이지 않고, 할아버지가 싸 주는 장면에서만 showPack()으로 보인다
  if (st.pack && !sp.coil) { bundle = new THREE.Group(); bundle.position.set(0, Q ? 22 * U : .16 * bh, Q ? -27 * U : -.27 * bw); bundle.scale.setScalar(Q ? 1 : .75 + B.limb * .25); bundle.visible = !!opt.pack; bundle.add(mk(new Part().add(G.rbox(.3, .28, .16, .1), 0xd49a55, 0, -.02, 0).add(G.rbox(.3, .14, .18, .07), 0xb7773f, 0, .06, 0).add(G.ball(8), PAL.yellow, 0, .0, -.095, .03))); chest.add(bundle); }
  // 팔: 콩알만 하다
  const arms = [];
  for (const sx of [-1, 1]) { const sh = new THREE.Group(); sh.position.set(sx * .255 * bw, .25 * bh, .03); sh.scale.setScalar(.45 + B.limb * .55); if (Q) { const [ax, ay, az] = Q.shoulder || [19.5, 33, 11]; sh.position.set(sx * ax * U, ay * U, az * U); sh.scale.setScalar(1); if (Q.coil) sh.position.set(sx * .1, .2, .05); } const el = new THREE.Group(), hand = new THREE.Group(); hand.position.y = -.2;
    if (Q) { if (!Q.coil) sh.add(mk(armOf(C, sx, Q))); }
    else if (!sp.coil) { const ap = new Part(); if (sp.paw instanceof Function) sp.paw(ap, C, EX); else ap.add(G.cap(.5, 1, 10), fur, 0, -.085, 0, .16, .09, .16).add(G.ball(10), paw, 0, -.18, 0, .082, .062, .082); sh.add(mk(ap)); } sh.add(el); el.add(hand); chest.add(sh); sh.rotation.z = sx * .28; arms.push({ sh, el, hand, sx }); }
  // 머리: 몸보다 크다. 이마가 넓고, 눈은 얼굴 아래쪽에 크고 반짝이게. 볼은 부드럽게 번진다.
  const head = new THREE.Group(); head.position.y = HEAD_Y; spine.add(head); head.scale.setScalar(HS);
  let hp = new Part(); if (Q) { if (Q.coil) Q.head(hp, C); else hp = headOf(Q, C); } else sp.head(hp, C, st, B); const ey = { ...sp.eye }, es0 = (ey.s || .9) * B.eyeS; ey.y += B.eyeDy; ey.x *= B.eyeX; if (FACE2) { ey.y -= .014; ey.x *= 1.06; } // 눈을 조금 낮고 넓게: 아기 얼굴
  const onHead = (x, y) => R[2] * Math.sqrt(Math.max(.05, 1 - (x / R[0]) ** 2 - (y / R[1]) ** 2)); ey.z = onHead(ey.x, ey.y) - .004 + (sp.faceZ || 0);
  { const bx = ey.x + .1, by = ey.y - .075, bz = onHead(bx, by) + (sp.faceZ || 0), ry = Math.atan2(bx / R[0] ** 2, bz / R[2] ** 2), base = sp.skin ? skin : C.fur; if (FACE2) for (const sx of [-1, 1]) { patch(hp, mixc(base, 0xff8f84, .40), R, [sx * (bx + .03), by - .016, bz], .086, .066, 0, [0, 0, (sp.faceZ || 0) - .006], .007, 14); patch(hp, mixc(base, 0xff857c, .58), R, [sx * (bx + .026), by - .016, bz], .056, .042, 0, [0, 0, (sp.faceZ || 0) - .001], .008, 12); } // 볼의 홍조: 넓고 옅은 것 위에 작고 진한 것
    else if (!PEN.on) for (const sx of [-1, 1]) hp.add(G.ball(8), mixc(base, PINK, .45), sx * bx, by, bz - .012, .082, .058, .016, 0, sx * ry).add(G.ball(8), mixc(base, PINK, .85), sx * bx, by, bz - .008, .052, .034, .016, 0, sx * ry); }
  head.add(mk(hp, sp.skin ? .36 : .3));
  if (PEN.on && sp.skin && st.beard) { const b = new Part().add(new THREE.LatheGeometry([[0, -.6], [.045, -.585], [.075, -.5], [.125, -.3], [.165, -.1], [.15, .02], [.08, .07], [0, .08]].map(([x, y]) => new THREE.Vector2(Math.max(x, .0001), y)), 14).toNonIndexed(), 0xffffff, 0, -.16, .2, 1, 1, .62, -.1).add(G.ball(12), skin, 0, -.045, .312, .03, .036, .028); for (const s of [-1, 1]) b.add(G.ball(10), 0xffffff, s * .125, .115, onHead(.125, .115) + .004, .068, .026, .024, 0, s * .4, -s * .22); b.hull = b.pos.length / 3; for (const [x, y0, y1] of [[-.055, -.3, -.46], [.005, -.34, -.54], [.055, -.28, -.45]]) b.rod(INK, x, y0, .335, x * .7, y1, .325, .004, 3); head.add(mk(b, .36)); } // 가슴까지 내려온 수염, 얼굴과 같은 빛의 작은 코, 흰 눈썹
  if (Q && Q.dim && st.hat === 'straw') head.add(mk(strawOf()));
  const face = new THREE.Group(); head.add(face);
  let eyeM, eyes, mouth = null, tongue = null, v2f = null, qf = null;
  if (Q) { qf = faceOf(Q, C, mk, st.old); face.add(qf); eyeM = qf.eyes; eyes = [eyeM]; }
  else if (FACE2) {
    // 평소에는 까만 눈동자가 눈을 거의 채우고 흰자는 얇게 비친다. 놀랄 때만 흰자가 드러난다. 눈꺼풀·눈썹·반달 눈·벌어지는 입
    const ery = Math.atan2(ey.x / R[0] ** 2, ey.z / R[2] ** 2), erx = -Math.atan2(ey.y / R[1] ** 2, ey.z / R[2] ** 2) * .8, ew = .062 * es0, eh = .075 * es0, eyeG = new THREE.Group(); eyeG.position.y = ey.y; face.add(eyeG);
    const wp = new Part(), lp = new Part(), ap = new Part(), bp = new Part(), xp = new Part(), pups = [], wets = [], BR = mix(C.dark, INK, .45);
    for (const sx of [-1, 1]) { wp.add(G.ball(12), 0xffffff, sx * ey.x, 0, ey.z, ew, eh, .02, erx, sx * ery); lp.add(G.half(10), C.fur, sx * ey.x, 0, ey.z + .004, ew * 1.14, eh * 1.1, .04, erx, sx * ery); ap.add(G.torus(.24, 8, Math.PI), INK, sx * ey.x, -eh * .2, ey.z + .01, ew * .9, eh * .7, .03, erx, sx * ery);
      const by = eh * 1.42, xa = ey.x - ew * .8, xb = ey.x + ew * .65, ya = by + eh * .34, yb = by - eh * .1, fz = (sp.faceZ || 0) + .012; bp.rod(BR, sx * xa, ya, onHead(xa, ey.y + ya) + fz, sx * xb, yb, onHead(xb, ey.y + yb) + fz, .013, 5); // 안쪽이 올라간 눈썹
      if (st.old) xp.add(G.ball(8), 0xffffff, sx * ey.x, eh * 1.45, onHead(ey.x, ey.y + eh * 1.45) + .002, .055, .017, .012, erx * 1.6, sx * ery, -sx * .25);
      const pm = new Part().add(G.ball(12), 0x3a241e, 0, 0, 0, ew * .93, eh * .94, .012).add(G.ball(10), 0x96603e, 0, -eh * .4, .007, ew * .6, eh * .36, .008).add(G.ball(8), 0xffffff, -ew * .27, eh * .3, .01, ew * .32, ew * .32, .006).add(G.ball(6), 0xffffff, ew * .3, -eh * .28, .01, ew * .15, ew * .15, .005).mesh({ lift: .5, shadow: false }); pm.position.set(sx * ey.x, 0, ey.z + .014); pm.rotation.set(erx, sx * ery, 0); pups.push(pm);
      const wm = new Part().add(G.ball(8), 0xffffff, 0, -eh * .58, .012, ew * .5, eh * .16, .005).add(G.ball(6), 0xffffff, -ew * .5, eh * .05, .012, ew * .13, ew * .13, .005).mesh({ lift: .5, shadow: false }); wm.position.copy(pm.position); wm.rotation.copy(pm.rotation); wm.visible = false; wets.push(wm); } // 촉촉한 눈물 빛
    for (const [x, y, z, c] of sp.dots || []) xp.add(G.ball(8), c ?? mix(C.dark, INK, .3), x, y - ey.y, z, .013, .019, .005);
    const whites = wp.mesh({ lift: .55, shadow: false }), lid = lp.mesh({ lift: .2, shadow: false, soft: true }), arcs = ap.mesh({ lift: .3, shadow: false }), brow = bp.mesh({ lift: .3, shadow: false }); lid.visible = false; arcs.visible = false; brow.visible = false; eyeG.add(whites, lid, arcs, brow, ...pups, ...wets); if (st.old || sp.dots) { const xm = xp.mesh({ lift: .5, shadow: false }); xm.position.y = ey.y; face.add(xm); } eyeM = eyeG; eyes = [eyeG];
    const m = sp.mouth || { y: -.14, z: R[2], w: .7 }, mg = new THREE.Group(); mg.position.set(0, m.y, m.z); face.add(mg);
    mouth = new Part().add(G.torus(.26, 10, Math.PI), INK, 0, 0, 0, .034 * m.w, .024, .03, 0, 0, Math.PI).mesh({ lift: .3, shadow: false }); mg.add(mouth);
    const mo = new Part().add(G.ball(10), 0x9a3e44, 0, -.02, 0, .05 * m.w, .05, .014).add(G.ball(6), 0xff9aa0, 0, -.045, .006, .03 * m.w, .022, .01).mesh({ lift: .35, shadow: false }); mo.visible = false; mg.add(mo);
    if (sp.coil) { tongue = new Part().rod(0xff7a80, 0, 0, 0, 0, -.01, .05, .011, 6).rod(0xff7a80, 0, -.01, .05, .02, -.012, .075, .008, 6).rod(0xff7a80, 0, -.01, .05, -.02, -.012, .075, .008, 6).mesh({ lift: .4, shadow: false }); tongue.position.set(0, m.y, m.z - .005); tongue.scale.setScalar(.001); face.add(tongue); }
    v2f = { eyeG, whites, lid, arcs, brow, pups, wets, mo, eh };
  } else {
  const ep = new Part(), ery = Math.atan2(ey.x / R[0] ** 2, ey.z / R[2] ** 2), erx = -Math.atan2(ey.y / R[1] ** 2, ey.z / R[2] ** 2) * .8; for (const sx of [-1, 1]) { if (PEN.on && st.beard) { let a = null; for (const [dx, dy] of [[-.042, -.014], [-.02, .012], [0, .02], [.02, .012], [.042, -.014]]) { const X = sx * ey.x + dx, b = [X, dy, onHead(X, ey.y + dy) + .006]; if (a) ep.rod(INK, ...a, ...b, .0085, 5); a = b; } } /* 늘 웃는 눈 */ else ep.add(G.ball(12), INK, sx * ey.x, 0, ey.z, .044 * es0, .054 * es0, .014, erx, sx * ery);if (!PEN.on) for (const sx of [-1, 1]) ep.add(G.ball(10), 0xffffff, sx * ey.x - .013 * es0, .02 * es0, ey.z + .012, .016 * es0, .016 * es0, .006, erx, sx * ery).add(G.ball(8), 0xffffff, sx * ey.x + .014 * es0, -.02 * es0, ey.z + .012, .008 * es0, .008 * es0, .005, erx, sx * ery); if (st.old && !PEN.on) ep.add(G.ball(8), 0xffffff, sx * ey.x, .095, onHead(ey.x, ey.y + .095) + .002, .055, .017, .012, erx * 1.6, sx * ery, -sx * .25); }
  for (const [x, y, z, c] of sp.dots || []) ep.add(G.ball(8), c ?? mix(C.dark, INK, .3), x, y - ey.y, z, .012, .016, .004);
  eyeM = ep.mesh({ lift: .5, shadow: false }); eyeM.position.y = ey.y; face.add(eyeM); eyes = [eyeM];
  if (sp.mouth) { mouth = new Part().add(G.torus(.26, 10, Math.PI), INK, 0, 0, 0, .03 * sp.mouth.w, .022, .03, 0, 0, Math.PI).mesh({ lift: .3, shadow: false }); mouth.position.set(0, sp.mouth.y, sp.mouth.z); face.add(mouth); }
  if (sp.coil) { tongue = new Part().rod(0xf08a7a, 0, 0, 0, 0, -.01, .05, .011, 6).rod(0xf08a7a, 0, -.01, .05, .02, -.012, .075, .008, 6).rod(0xf08a7a, 0, -.01, .05, -.02, -.012, .075, .008, 6).mesh({ lift: .4, shadow: false }); tongue.position.set(0, sp.mouth.y, sp.mouth.z - .005); tongue.scale.setScalar(.001); face.add(tongue); }
  }
  const ears = [];
  if (Q) { if (Q.ear) for (const sx of [-1, 1]) { const e = new THREE.Group(), p = new Part(); e.position.set(sx * Q.earAt[0] * U, Q.earAt[1] * U, Q.earAt[2] * U); Q.ear(p, C, sx); e.add(mk(p)); e.userData.rz = -sx * (Q.earRz || 0); e.rotation.y = sx * (Q.earRy || 0); head.add(e); ears.push(e); } }
  else if (sp.ear) for (const sx of [-1, 1]) { const e = new THREE.Group(), [x, y, z, rz] = sp.earAt; e.position.set(sx * x, y, z); e.rotation.z = -sx * rz; const p = new Part(); sp.ear(p, C); e.add(mk(p)); e.userData.rz = -sx * rz; head.add(e); ears.push(e); }
  let treat = null; if (Q && Q.rest) { const p = new Part(); Q.rest(p, C); treat = mk(p); treat.position.set(0, 21.5 * U, 28 * U); treat.rotation.x = -.12; chest.add(treat); } if (Q && Q.bite && typeof color === 'string') { const p = new Part(); Q.bite(p, C); treat = mk(p); head.add(treat); } // 쉴 때 안고 있는 것
  if (Q) { if (Q.tail) { tail = new THREE.Group(); const p = new Part(); Q.tail(p, C); tail.add(mk(p)); hips.add(tail); } }
  else if (sp.tail) { tail = new THREE.Group(); tail.position.y = (bh - 1) * .02; const p = new Part(); sp.tail(p, C); tail.add(mk(p)); hips.add(tail); }
  if (old && Q) head.add(mk(greyOf(Q)));
  else if (old && !sp.skin) head.add(mk(new Part().add(G.ball(10), 0xffffff, 0, -.2, .2, .1, .12, .06))); // 늙으면 흰 턱수염

  const P = { root, body, hips, spine, chest, head, face, legs, arms, eyes, ears, tail, brows: [], beard: null, skirt: null, bundle, mouth, role: opt.role || 'player', style: st, kind, color, hero: true,
    pose: 'stand', phase: Math.random() * 6, blinkAt: 1 + Math.random() * 3, talk: 0, talking: false, look: null, lookY: 0, lookX: 0, walkAmt: 0, goal: null, speed: 1.25, breath: 1.9,
    sadK: 0, habit: 0, idleT: 3 + Math.random() * 4, yawn: 0, flick: 0, glance: null, glanceT: 4 + Math.random() * 3, held: null, gesture: 0, wave: 0, bow: 0, crouch: 0, reach: 0, strike: 0, tie: 0, offer: 0, nodT: 0, mood: 'calm', moodK: 0, hopT: 0, act: null, items: [], dashing: 0, fours: 0, foursK: 0, tread: 0, wob: 0, sitK: 1, gait: sp.gait || 'walk' };
  const GT = GAITS[P.gait] || GAITS.walk;
  P.showPack = (on = true) => { if (bundle) bundle.visible = !!on; return P; };
  P.setPose = (pose) => { P.pose = pose; return P; };
  P.tailTo = (sx) => { if (tail && Q && Q.lite) tail.scale.x = (sx < 0) !== !!Q.bird ? -1 : 1; /* 닭의 꽁지는 처음부터 오른쪽으로 뻗었다 */ return P; }; // 꼬리를 어느 쪽에 부려 놓을까(제 왼쪽 1, 오른쪽 -1). 이미 정해진 개·토끼·뱀은 그대로 둔다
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
      if (d <= P.goal.stop + .03) { const r = P.goal.res; P.goal = null; P.dashing = 0; if (!still) { P.hopT = .6; P.wob = 1; } r(); }
      else { const stp = Math.min(d - P.goal.stop, P.speed * Math.max(S, .82) * dt * (still ? 30 : 1)); root.position.x += dx / d * stp; root.position.z += dz / d * stp; moving = true;
        let da = Math.atan2(dx, dz) - root.rotation.y; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; root.rotation.y += da * Math.min(1, dt * (P.dashing ? 40 : 10)); } }
    const march = A.march || P.tread || 0, G4 = P.foursK = lerp(P.foursK, (P.fours || A.fours || (P.dashing && moving)) ? 1 : 0, Math.min(1, dt * 9)), gait = P.gait; P.wob = Math.max(0, P.wob - dt * 2.2);
    P.walkAmt = lerp(P.walkAmt, moving ? 1 : march ? Math.min(1, march) : 0, Math.min(1, dt * 9));
    if (moving) P.phase += dt * Math.min(P.speed, 3) * 6.2 * st.gait * GT.rate * (1 + G4 * .5); else if (march) P.phase += dt * 8 * march;
    const w = P.walkAmt, sw = Math.sin(P.phase), br = Math.sin(t * P.breath + P.phase * .01), sit = P.pose === 'sit' || P.pose === 'sleep' || A.sit;
    if (Q && !Q.coil) { const up = Q.bird ? !sit :  moving || march || G4 > .3 || P.dashing || P.pose === 'work' || (P.act && !A.sit); P.sitK = lerp(P.sitK, up ? 0 : 1, dt > 0 && !still ? Math.min(1, dt * 9) : 1); } const ease = !P.held && !P.act && P.pose !== 'sleep' && P.pose !== 'wave' && !(P.wave > 0 || P.gesture > .05 || P.reach > 0 || P.strike > 0 || P.tie > 0 || P.offer > 0) && !(bundle && bundle.visible); /* 손이 비어 쉬는 중 */ const K = P.sitK; // 멈추면 앉아서 앞발을 모으고, 걸을 때 일어선다
    const crouch = Math.max(P.crouch, A.crouch || 0), bow = Math.max(P.bow, A.bow || 0);
    // 통통 튀는 걸음과 눌림·늘어남
    P.hopT = Math.max(0, P.hopT - dt * 2.4); if (still || !(dt > 0)) { if (still || !A.hop) P.bobK = P.bobT = 0; } else { P.bobK = lerp(P.bobK || 0, A.hop || 0, Math.min(1, dt * 6)); P.bobT = P.bobK < .004 ? 0 : (P.bobT || 0) + dt * (3.2 + P.bobK * 2.6); } /* 말하고 웃을 때는 몸을 천천히 들썩인다. 튀는 값(hopT)을 다 내려오기 전에 되감으면 몸이 떨려 보인다 */
    const hop = (Math.abs(Math.sin(P.hopT * Math.PI * 2)) * P.hopT * .2 + (.5 - .5 * Math.cos(P.bobT || 0)) * (P.bobK || 0) * .036) * amp, hopG = gait === 'hop' && !sp.coil, bound = Math.max(0, Math.sin(P.phase)) ** .8;
    const step = (G4 > .5 ? bound * .16 : hopG ? Math.abs(Math.sin(P.phase * .5)) ** .7 * .2 : Math.abs(Math.sin(P.phase)) * GT.b) * w * amp;
    hips.position.y = (Q ? HIP * (1 - K) * (1 - crouch * .5) : sit ? HIP * .5 : HIP - crouch * .1) + step + hop;
    const land = (G4 > .5 || hopG ? .13 : gait === 'slither' ? 0 : .05) * w * amp, sq = (hop + step * (G4 > .5 || hopG ? .9 : .5)) * 1.1 - land + br * .012 * amp, shrink = A.shrink || 1; body.scale.set(S * (1 - sq * .5) * shrink, S * (1 + sq) * shrink * (1 - crouch * .12), S * (1 - sq * .5) * shrink);
    const lean = (st.old || old ? .1 : .02) + bow * .5 + crouch * .35 + P.strike * .12 + P.tie * .25 + (A.lean || 0) + (P.pose === 'sleep' ? .4 : 0);
    const F4 = sp.coil ? .55 : .72; // 네 발로 달릴 때 몸을 앞으로 눕히는 만큼
    spine.rotation.x = lean + w * .08 + G4 * (F4 + Math.sin(P.phase) * .14 * w) + (gait === 'prowl' ? .1 * w : 0); spine.rotation.z = sw * (gait === 'slither' ? 0 : .07) * w * (1 - G4 * .6) + Math.sin(t * 9) * .04 * P.strike * amp + Math.sin(t * 2) * (A.sway || 0) * amp + Math.sin(t * 15) * P.wob * P.wob * .16 * amp; spine.rotation.y = gait === 'prowl' ? -sw * .14 * w * (1 - G4) : 0;
    hips.rotation.y = sw * (gait === 'prowl' ? .24 : .1) * w * (1 - G4); body.rotation.z = Math.cos(P.phase) * GT.roll * w * amp * (1 - G4); body.position.x = gait === 'slither' ? Math.sin(P.phase * .5) * .13 * w * amp : 0; if (tail && sp.coil) tail.position.x = -Math.sin(P.phase * .5 - .9) * .1 * w * amp;
    legs.forEach((l, i) => { const s = G4 > .5 ? Math.sin(P.phase + 2.2) * 1.3 : hopG ? Math.sin(P.phase * .5) ** 2 * 1.2 - .3 : (i ? -sw : sw) * (gait === 'trot' ? 1.25 : 1); l.thigh.rotation.x = sit ? -1.45 : -s * .75 * w - crouch * .5 + G4 * .25; l.thigh.rotation.z = sit ? (i ? .25 : -.25) : 0;
      if (Q) { l.thigh.rotation.x = -s * .75 * w * (1 - K); l.thigh.rotation.z = 0; if (Q.bird) l.thigh.visible = K < .6; for (const [ax, n] of [['x', 0], ['y', 1], ['z', 2]]) l.thigh.position[ax] = lerp((Q.stand || SPREAD.stand)[n], (Q.bird ? Q.stand || SPREAD.stand : SPREAD.sit)[n], K) * U * (n ? 1 : i ? 1 : -1); } });
    arms.forEach((a, i) => {
      const s = i ? sw : -sw; let rx = -s * .8 * w, rz = a.sx * .28; if (hopG && G4 < .5) rx = -.55 * w;
      if (G4 > .02) { rx = lerp(rx, -F4 - .15 + Math.sin(P.phase + i * .35) * .95 * w, G4); rz = lerp(rz, a.sx * .1, G4); }
      if (Q && Q.bird) { rx *= .5; rz = a.sx * (.1 + w * .3 + hop * 5); } else if (Q) { rx = lerp(rx, -.95, K); rz = lerp(rz, -a.sx * .58, K); if (Q.hail && i === 1 && ease) { rx = lerp(rx, -.5, K); rz = lerp(rz, 2.02 + Math.sin(t * 2.2) * .1 * amp, K); } if (Q.hail && i === 1) a.sh.scale.y = lerp(a.sh.scale.y, ease ? 1 + .32 * K : 1, Math.min(1, dt * 12)); } else if (sit) { rx = -.5; rz = a.sx * .2; }
      if (P.pose === 'work') { rx = -1.0 + Math.sin(t * 3.2 + i * 3.14) * .3 * amp; }
      const pre = i ? A.R : A.L; if (pre) { rx = pre[0]; rz = a.sx * pre[1]; }
      if (i === 1 && (P.pose === 'wave' || P.wave > 0)) { const k = P.pose === 'wave' ? 1 : P.wave; rx = lerp(rx, -2.7, k); rz = lerp(rz, .3 + Math.sin(t * 8) * .35 * amp, k); }
      if (i === 1 && P.held) { rx = lerp(rx, -1.0 - G4 * .6, .9); if (Q && P.prop === 'pole') { rx = -.62; rz = .62; } }
      if (i === 1 && P.gesture > 0) { rx = lerp(rx, -1.2 + Math.sin(t * 2.6) * .15, P.gesture); rz = lerp(rz, .15, P.gesture); }
      if (P.reach > 0) rx = lerp(rx, -1.4, P.reach);
      if (P.strike > 0) { const b = Math.sin(t * 9 + i * Math.PI); rx = lerp(rx, -1.5 + b * .7, P.strike); rz = lerp(rz, a.sx * .1, P.strike); }
      if (P.tie > 0) { const b = Math.sin(t * 6 + i * Math.PI); rx = lerp(rx, -1.0 + b * .18, P.tie); rz = lerp(rz, -a.sx * .3, P.tie); }
      if (i === 1 && P.offer > 0) { rx = lerp(rx, -1.25, P.offer); rz = lerp(rz, .1, P.offer); }
      const k = Math.min(1, dt * 12); a.sh.rotation.x = lerp(a.sh.rotation.x, rx, k); a.sh.rotation.z = lerp(a.sh.rotation.z, rz, k); if (i === 1 && Q && P.prop === 'pole' && P.held) P.held.quaternion.copy(a.sh.quaternion).invert(); // 삿대는 곧게 세워 짚는다
    });
    // 고개: 멈추면 두리번거린다
    let ty = A.yaw || 0, tx = (P.pose === 'sleep' ? .45 : 0) + (A.pitch || 0);
    if (P.look) { tmp.copy(P.look); head.parent.worldToLocal(tmp); ty = clamp(Math.atan2(tmp.x, tmp.z), -1.0, 1.0); tx += clamp(-Math.atan2(tmp.y - .7, Math.hypot(tmp.x, tmp.z)), -.4, .4); }
    else if (!still && !moving && !P.act) { const q = Math.sin(t * .5 + P.phase); ty = Math.sign(q) * Math.min(1, Math.abs(q) * 2.2) * .42;
      if (P.glance) { P.glanceT -= dt; if (P.glanceT < 1.6) { tmp.copy(P.glance); head.parent.worldToLocal(tmp); ty = clamp(Math.atan2(tmp.x, tmp.z), Q ? -.8 : -1.45, Q ? .8 : 1.45); tx -= .12; } if (P.glanceT < 0) P.glanceT = 4 + Math.random() * 4; } }
    P.talk = lerp(P.talk, (P.talking || A.say) ? 1 : 0, Math.min(1, dt * 6));
    if (P.nodT > 0) { P.nodT -= dt; tx += Math.max(0, Math.sin(P.nodT / .45 * Math.PI * 2)) * .25 * amp; }
    P.lookY = lerp(P.lookY, ty, Math.min(1, dt * 5)); P.lookX = lerp(P.lookX, tx, Math.min(1, dt * 7));
    head.rotation.set(P.lookX - lean * .6 - G4 * (F4 - .05) + (gait === 'trot' ? Math.sin(P.phase * 2) * .07 * w * (1 - G4) : 0), P.lookY, (A.tilt || 0) + (Q ? Q.tilt * (1 - Math.min(1, Math.abs(P.lookY))) : 0) + Math.sin(t * .9 + P.phase) * .04 * amp + sw * .05 * w); head.position.y = HEAD_Y + br * .006 * amp - P.sadK * .02;
    // 귀와 꼬리는 한 박자 늦게 흔들린다
    if (!still && !moving) { P.idleT -= dt; if (P.idleT < 0) { P.idleT = 5 + Math.random() * 5; const hb = sp.habit || 'flick'; if (hb === 'yawn') P.yawn = 1.5; else if (hb === 'nose') P.habit = .9; else P.flick = .5; } }
    P.yawn = Math.max(0, P.yawn - dt); P.flick = Math.max(0, P.flick - dt); const fl = Math.sin(P.flick * 50) * (P.flick > 0 ? .3 : 0) * amp, yw = Math.sin(Math.min(1, P.yawn / 1.5) * Math.PI) * (P.yawn > 0 ? 1 : 0);
    P.habit = Math.max(0, P.habit - dt); const hbk = P.habit > 0 ? Math.sin((1 - P.habit / .9) * Math.PI) : 0; head.rotation.z += Math.sin(t * 38) * .035 * hbk * amp; head.rotation.x += P.sadK * .2;
    ears.forEach((e, i) => { e.rotation.z = e.userData.rz + (i ? fl : 0) + (i ? -1 : 1) * P.sadK * .75 + (i ? hbk * .9 : 0) + Math.sin(P.phase - .8) * .14 * w * (i ? 1 : -1) + Math.sin(t * 1.3 + i * 2) * .04 * amp + hop * (i ? -1.2 : 1.2); e.rotation.x = -Math.abs(Math.sin(P.phase - .6)) * .22 * w - hop * 1.5 - P.sadK * .45; });
    if (tail) { tail.rotation.y = (Math.sin(t * 2.4 + P.phase) * .22 * amp + Math.sin(P.flick * 25) * (P.flick > 0 ? .5 : 0) + sw * .3 * w) * (sp.coil ? .25 : 1); tail.rotation.x = sp.coil ? 0 : -hop; }
    if (sp.coil) { spine.rotation.z += Math.sin(P.phase * .5 - .5) * .3 * w + Math.sin(t * 1.4 + P.phase) * .05 * amp; head.rotation.z -= Math.sin(P.phase * .5 - .5) * .3 * w; spine.rotation.y = Math.sin(P.phase * .5 + .8) * .35 * w; } // 뱀은 몸 전체가 크게 구불거린다
    // 표정
    if (P.moodUntil > 0) { P.moodUntil -= dt; if (P.moodUntil <= 0) P.mood = 'calm'; }
    if (P.mood !== P._mood0) { if (P.mood !== 'calm') P.hopT = 1; P._mood0 = P.mood; }
    const smile = (P.mood === 'smile' || A.mood) ? 1 : 0, wow = P.mood === 'surprise' ? 1 : 0; P.sadK = lerp(P.sadK, P.mood === 'sad' ? 1 : 0, Math.min(1, dt * 6)); P.moodK = lerp(P.moodK, smile - wow, Math.min(1, dt * 7));
    const mk2 = P.moodK, jaw = (Math.sin(t * 10) * .5 + .5) * P.talk * amp;
    if (treat) treat.visible = K > .7 && ease && !(Q.bite && P.talk > .2);
    if (qf) { /* 아래에서 */ }
    else if (v2f) { const open = clamp(jaw * .9 + Math.max(0, mk2) * .8 + Math.max(0, -mk2) * 1.0 + yw * 1.1, 0, 1.3); v2f.mo.visible = open > .14; mouth.visible = !v2f.mo.visible; v2f.mo.scale.set(1 + Math.max(0, mk2) * .55 - Math.max(0, -mk2) * .4, Math.max(.2, open), 1); mouth.scale.set(1 + Math.max(0, mk2) * .4, 1 - 1.9 * P.sadK, 1); }
    else if (mouth) mouth.scale.set(1 + Math.max(0, mk2) * .5 - Math.max(0, -mk2) * .4, (1 + jaw * 1.8 + Math.max(0, mk2) * .5 + Math.max(0, -mk2) * 1.4 + yw * 2.6) * (1 - 1.8 * P.sadK), 1);
    P.blinkAt -= dt; let es = 1 + Math.max(0, -mk2) * .25; if (P.pose === 'sleep' || A.sleepy) es = .16; else if (P.blinkAt < .12) es = .1; else if (yw > .3) es = .15; else if (P.sadK > .5) es = .6; else if (mk2 > .5) es = .72; if (P.blinkAt < 0) P.blinkAt = 2 + Math.random() * 3;
    if (qf) setFace(qf, { happy: mk2 > .55 && P.pose !== 'sleep' && !A.sleepy, shut: es < .3, sad: P.sadK, wow: Math.max(0, -mk2), dozy: !!Q.calm && K > .7 && !P.act && P.mood === 'calm' && P.sadK < .3 && P.talk < .2 && (still || Math.sin(t * .42 + P.phase) < .45), open: clamp(jaw + Math.max(0, -mk2) + yw, 0, 1.2) });
    else if (v2f) { const happy = mk2 > .55 && P.pose !== 'sleep' && !A.sleepy, wow2 = Math.max(0, -mk2), shut = es < .3, line = happy || shut, sad = P.sadK, cover = line ? 0 : sad * .2, ps = 1 - wow2 * .34 + sad * .04;
      v2f.arcs.visible = line; v2f.arcs.scale.y = happy ? 1 : -.55; v2f.whites.visible = !line; for (const pm of v2f.pups) { pm.visible = !line; pm.scale.set(ps, ps, 1); } for (const wm of v2f.wets) wm.visible = !line && sad > .35;
      v2f.lid.visible = cover > .02; v2f.lid.position.y = v2f.eh * (1.08 - cover); v2f.brow.visible = sad > .25 && !happy; v2f.eyeG.scale.set(1, 1 + wow2 * .2, 1); }
    else eyeM.scale.y = lerp(eyeM.scale.y, es, Math.min(1, dt * 30));
    if (bundle) bundle.rotation.z = sw * .08 * w;
    if (tongue) { const k = P.flick > 0 ? Math.sin((1 - P.flick / .5) * Math.PI) : 0; tongue.scale.setScalar(Math.max(.001, k)); }
  };
  if (opt.pose && opt.pose !== 'walk') P.setPose(opt.pose);
  return P;
}
// 이름표에 쓰는 말: 「하얀 말」
// call이 있는 동물(개)은 화면에서 빛깔 없이 그 이름으로만 부른다. 태어난 해의 빛깔과 띠 이름(name)은 사주를 말할 때만 쓴다
export const kindName = (kind) => { const s = SPECIES[kind] || SPECIES.rabbit; return s.call || s.name; };
export const heroName = (kind, color) => ((SPECIES[kind] || SPECIES.rabbit).call ? kindName(kind) : `${(STEM_COLORS[color] || STEM_COLORS.white).name} ${kindName(kind)}`);

// ---------- 길에서 만나는 이들 ----------
// 주인공과 헷갈리지 않게 띠 열둘이 아닌 동물로, 색은 조금 차분하게. 역할은 작은 소품 하나로 알린다.
const HEAD = [.34, .29, .3];
export const NPC_SPECIES = {
  raccoon: { id: 'raccoon', name: '너구리', habit: 'nose', r: HEAD, eye: { x: .115, y: .03 }, mouth: { y: -.125, z: .31, w: .7 }, scarf: null,
    head(p, C) {
      p.add(G.ball(24), C.fur, 0, 0, 0, .34, .29, .3).add(G.ball(20), C.light, 0, -.085, .225, .13, .09, .09).add(G.ball(8), INK, 0, -.04, .312, .034, .024, .018);
      for (const sx of [-1, 1]) p.add(G.ball(12), C.dark, sx * .135, -.035, .232, .1, .075, .05, 0, sx * .45, sx * .35).add(G.ball(10), C.light, sx * .11, .1, .262, .035, .028, .02, 0, sx * .4, 0); // 눈가 무늬와 동그란 흰 눈썹
    },
    ear(p, C) { p.add(G.ball(12), C.dark, 0, .04, 0, .085, .09, .06).add(G.ball(10), C.light, 0, .035, .035, .045, .05, .03); }, earAt: [.24, .2, 0, .4],
    tail(p, C) { for (let i = 0; i < 4; i++) p.add(G.ball(12), i % 2 ? C.dark : C.fur, 0, .0 + i * .05, -.27 - i * .1, .12 - i * .012, .11 - i * .01, .09); } },
  bear: { id: 'bear', name: '곰', gait: 'plod', habit: 'yawn', r: [.34, .3, .3], eye: { x: .11, y: .03 }, mouth: { y: -.13, z: .325, w: .7 }, scarf: null,
    head(p, C) { p.add(G.ball(24), C.fur, 0, 0, 0, .34, .3, .3).add(G.ball(20), C.light, 0, -.085, .23, .14, .105, .1).add(G.ball(8), INK, 0, -.045, .325, .04, .028, .02); },
    ear(p, C) { p.add(G.ball(14), C.fur, 0, .03, 0, .095, .095, .07).add(G.ball(10), C.light, 0, .03, .04, .05, .05, .035); }, earAt: [.25, .22, 0, .4],
    tail(p, C) { p.add(G.ball(10), C.fur, 0, .0, -.27, .07); } },
  fox: { id: 'fox', name: '여우', gait: 'trot', habit: 'flick', r: HEAD, eye: { x: .115, y: .03 }, mouth: { y: -.125, z: .312, w: .7 }, scarf: null,
    head(p, C) { p.add(G.ball(24), C.fur, 0, 0, 0, .34, .29, .3).add(G.ball(20), C.light, 0, -.1, .2, .2, .11, .12).add(G.ball(8), INK, 0, -.05, .318, .03, .022, .018); }, // 흰 볼과 턱
    ear(p, C) { p.add(G.cone(10), C.fur, 0, .1, 0, .1, .24, .06).add(G.cone(8), C.dark, 0, .17, 0, .055, .11, .04).add(G.cone(8), C.light, 0, .07, .03, .05, .13, .025); }, earAt: [.2, .22, -.02, .3], // 끝이 짙은 뾰족한 귀
    tail(p, C) { p.rod(C.fur, 0, 0, -.24, .05, .1, -.46, .11, 10).add(G.ball(12), C.light, .08, .18, -.56, .1); } },
  deer: { id: 'deer', name: '사슴', gait: 'trot', habit: 'flick', r: HEAD, eye: { x: .115, y: .03 }, mouth: { y: -.125, z: .312, w: .7 }, scarf: null,
    head(p, C) { p.add(G.ball(24), C.fur, 0, 0, 0, .34, .29, .3).add(G.ball(20), C.light, 0, -.09, .22, .14, .1, .1).add(G.ball(8), INK, 0, -.045, .318, .034, .024, .018); for (const sx of [-1, 1]) p.rod(C.dark, sx * .1, .25, -.02, sx * .16, .44, -.04, .024, 6).rod(C.dark, sx * .13, .35, -.03, sx * .07, .43, -.02, .02, 6); },
    ear(p, C) { p.add(G.ball(12), C.fur, 0, .1, 0, .07, .14, .05).add(G.ball(10), C.light, 0, .1, .03, .035, .09, .025); }, earAt: [.28, .14, -.02, 1.15],
    tail(p, C) { p.add(G.ball(10), C.light, 0, .04, -.28, .06, .09, .06); } },
  turtle: { id: 'turtle', name: '거북', gait: 'plod', habit: 'nose', r: HEAD, eye: { x: .115, y: .03 }, mouth: { y: -.125, z: .285, w: .7 }, scarf: null,
    head(p, C) { p.add(G.ball(24), C.fur, 0, 0, 0, .34, .29, .3); }, tail(p, C) { p.add(G.ball(16), C.shell, 0, .2, -.16, .34, .3, .24); } },
  otter: { id: 'otter', name: '수달', habit: 'nose', r: HEAD, eye: { x: .11, y: .04 }, mouth: { y: -.13, z: .32, w: .8 }, scarf: null,
    head(p, C) { p.add(G.ball(24), C.fur, 0, 0, 0, .34, .29, .3).add(G.ball(20), C.light, 0, -.09, .22, .19, .11, .11).add(G.ball(8), INK, 0, -.04, .322, .045, .028, .02); for (const sx of [-1, 1]) p.rod(C.light, sx * .12, -.09, .3, sx * .24, -.1, .3, .008, 4); }, // 넓은 주둥이와 수염
    ear(p, C) { p.add(G.ball(10), C.dark, 0, .02, 0, .06, .06, .045); }, earAt: [.28, .16, 0, .7], // 작고 낮은 귀
    tail(p, C) { p.rod(C.fur, 0, -.04, -.22, 0, -.14, -.5, .09, 10); } }, // 굵고 긴 꼬리
  duck: { id: 'duck', name: '오리', gait: 'waddle', habit: 'nose', r: HEAD, eye: { x: .125, y: .045 }, mouth: null, scarf: null, foot: 0xf6b85a,
    head(p, C) { p.add(G.ball(24), C.fur, 0, 0, 0, .34, .29, .3).add(G.ball(12), 0xf6b85a, 0, -.06, .31, .13, .045, .1).add(G.ball(8), C.fur, 0, .3, .03, .05, .07, .05, .4); }, // 넓적한 부리와 정수리 깃
    tail(p, C) { p.add(G.cone(8), C.fur, 0, .06, -.28, .09, .16, .07, -.9); } },
  hedgehog: { id: 'hedgehog', name: '고슴도치', gait: 'scurry', habit: 'nose', r: HEAD, eye: { x: .11, y: .01 }, mouth: { y: -.12, z: .31, w: .6 }, scarf: null,
    head(p, C) {
      p.add(G.ball(18), C.light, 0, 0, 0, .34, .29, .3).add(G.ball(8), INK, 0, -.05, .3, .03, .024, .02);
      for (let i = 0; i < 40; i++) { const u = (i + .5) / 40, th = i * 2.4, ph = Math.acos(1 - u * 1.5), x = Math.sin(ph) * Math.cos(th) * .31, y = Math.cos(ph) * .27, z = Math.sin(ph) * Math.sin(th) * .28; if (z > .12 && y < .2) continue; p.add(G.cone(6), i % 3 ? C.dark : C.fur, x, y, z, .085, .2, .085, Math.atan2(z, y + .08), 0, -Math.atan2(x, y + .08)); } // 얼굴만 남기고 머리를 덮는 가시
    },
    ear(p, C) { p.add(G.ball(10), C.fur, 0, .02, 0, .055, .055, .04); }, earAt: [.3, .1, .05, .9] },
  owl: { id: 'owl', name: '부엉이', gait: 'waddle', habit: 'nose', r: HEAD, faceZ: .02, eye: { x: .12, y: .03, s: 1.0 }, mouth: null, scarf: null, foot: 0xf6b85a,
    head(p, C) {
      p.add(G.ball(24), C.fur, 0, 0, 0, .34, .29, .3);
      for (const sx of [-1, 1]) p.add(G.ball(20), C.light, sx * .13, .02, .2, .135, .135, .1); // 둥근 눈자위
      p.add(G.cone(6), 0xf6b85a, 0, -.07, .31, .04, .08, .04, Math.PI * .75);
    },
    ear(p, C) { p.add(G.cone(8), C.dark, 0, .06, 0, .07, .16, .05); }, earAt: [.2, .23, 0, .5], // 귀깃
    tail(p, C) { p.add(G.ball(10), C.dark, 0, -.02, -.27, .1, .12, .06); } },
  cat: { id: 'cat', name: '고양이', gait: 'prowl', habit: 'yawn', r: HEAD, eye: { x: .115, y: .03 }, mouth: { y: -.125, z: .312, w: .7 }, scarf: null,
    head(p, C) { p.add(G.ball(24), C.fur, 0, 0, 0, .34, .29, .3).add(G.ball(12), C.light, 0, -.09, .225, .13, .085, .09).add(G.ball(8), NOSE, 0, -.05, .312, .026, .02, .016); for (const sx of [-1, 1]) p.rod(C.light, sx * .13, -.08, .29, sx * .27, -.07, .26, .007, 4).rod(C.light, sx * .13, -.1, .29, sx * .26, -.13, .26, .007, 4); },
    ear(p, C) { p.add(G.cone(8), C.fur, 0, .08, 0, .11, .18, .06).add(G.cone(8), PINK, 0, .07, .03, .06, .11, .025); }, earAt: [.2, .21, 0, .35],
    tail(p, C) { p.rod(C.fur, 0, -.02, -.24, .06, .12, -.42, .045, 8).rod(C.fur, .06, .12, -.42, .02, .3, -.4, .045, 8); } },
  squirrel: { id: 'squirrel', name: '다람쥐', gait: 'scurry', habit: 'nose', r: HEAD, eye: { x: .115, y: .03 }, mouth: { y: -.12, z: .31, w: .6 }, scarf: null,
    head(p, C) { p.add(G.ball(24), C.fur, 0, 0, 0, .34, .29, .3).add(G.ball(12), C.light, 0, -.085, .23, .12, .085, .085).add(G.ball(8), NOSE, 0, -.045, .312, .028, .02, .016); for (const sx of [-1, 1]) p.add(G.ball(8), C.dark, sx * .09, .22, .17, .025, .07, .03, -.7); }, // 이마 줄무늬
    ear(p, C) { p.add(G.ball(10), C.fur, 0, .06, 0, .07, .11, .05).add(G.cone(6), C.dark, 0, .17, 0, .03, .08, .03); }, earAt: [.21, .22, 0, .25],
    tail(p, C) { p.rod(C.fur, 0, 0, -.24, 0, .25, -.42, .12, 10).add(G.ball(12), C.fur, 0, .45, -.36, .17).add(G.ball(10), C.light, 0, .5, -.28, .1); } }, // 머리 위로 말린 큰 꼬리
};
// 역할 → 동물·색·차림·소품. 장면 데이터의 역할 이름을 모두 담는다(elder는 사람 할아버지, ox·dog·cat은 곁에 따라다니는 작은 동물).
export const NPC = {
  musician: { kind: 'raccoon', color: { fur: 0xc9c0b4, light: 0xf5eee2, dark: 0x8d8279 }, style: { scarf: 0x9db8ab }, prop: 'haegeum' },
  merchant: { kind: 'bear', color: { fur: 0xc9a988, light: 0xf3e6d2, dark: 0x8f7058 }, style: { scarf: null, apron: 0xf6eddb, apronTrim: 0xd99a86 } },
  craftsman: { kind: 'hedgehog', color: { fur: 0xecdcc4, light: 0xf8efe0, dark: 0xa58a72 }, style: { scarf: null, apron: 0xb4c1c6, apronTrim: 0xe2c78c }, prop: 'mallet' },
  traveler: { kind: 'deer', color: { fur: 0xd2ae8a, light: 0xf6ebda, dark: 0x8d6d55, foot: 0x85705f }, style: { scarf: 0xa3b3c4, pack: true } }, // 여우는 쓰지 않는다: 이름난 책의 장면으로 읽힌다
  boatman: { kind: 'otter', color: { fur: 0xa99079, light: 0xeee2d0, dark: 0x7a6350 }, style: { scarf: 0x9dbac2, hat: 'straw' }, scale: 1.05, prop: 'pole' }, // 강지기 수달. 벗(friend)인 수달보다 털이 짙고 밀짚모자를 썼다
  friend: { kind: 'otter', color: { fur: 0xcfb498, light: 0xf5eada, dark: 0x93765f }, style: { scarf: 0xdba48e } },
  child: { kind: 'squirrel', color: { fur: 0xe0b993, light: 0xf9eedd, dark: 0xa87a58 }, style: { scarf: 0xe6cf93 }, scale: .74 },
  ox: { zodiac: 'ox', color: { fur: 0xdad5d0, light: 0xf7f0e4, dark: 0xb2a7a1 }, style: { scarf: null } }, // 안개소
  dog: { zodiac: 'dog', color: { own: true, fur: 0xeed8ae, light: 0xfaf4e4, belly: 0xfaf4e4, dark: 0xd9b384 }, style: { scarf: 0xdba48e }, scale: .72 },
  cat: { kind: 'cat', color: { fur: 0xcbc6c4, light: 0xf5f0ea, dark: 0x8f8984 }, style: { scarf: 0xe6cf93 }, scale: .74 },
  monk: { kind: 'owl', color: { fur: 0xb8aea2, light: 0xf3ece0, dark: 0x8b8074 }, style: { scarf: 0xc4a68a } },
  turtle: { kind: 'turtle', color: { fur: 0xc3caa4, light: 0xf2ecd2, belly: 0xefe5c4, dark: 0x8b9470, shell: 0xb59c78 }, style: { scarf: null } }, // 산을 진 거북이 작은 몸으로 설 때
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
  if (n.prop && opt.prop !== false) { h.hold(NPC_PROPS[n.prop]()); h.prop = n.prop; if (PEN.on && n.prop === 'haegeum') { h.held.rotation.set(.1, 0, -.62); h.held.position.x = .06; } if (PEN.on && n.prop === 'pole') h.held.scale.set(1, .62, 1); }
  return h;
}

// 고르기 단추에 넣을 얼굴 그림. 작은 그림판에 한 번씩 그려 주소 글자로 돌려준다({종: 그림 주소}). 다 그리면 그림판을 버린다.
export function facePics(kinds, color = 'natural', px = 96) {
  const cv = document.createElement('canvas'); cv.width = cv.height = px; const out = {}; let r;
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { return out; }
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(15.5, 1, .1, 20), sun = new THREE.DirectionalLight(0xfff4e0, 1.5); sun.position.set(1.5, 3, 4); sc.add(new THREE.HemisphereLight(0xffffff, 0xf0d8c0, 1.25), sun);
  const drop = (h) => { sc.remove(h.root); h.root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); };
  try { for (const k of kinds) { const h = makeHero(k, color, { style: { pack: false } }); try { sc.add(h.root); h.update(0, 0, true); h.root.updateMatrixWorld(true);
    const c = h.head.getWorldPosition(new THREE.Vector3()); c.y += .05; cam.position.set(c.x + .5, c.y + .25, c.z + 3.6); cam.lookAt(c); washCalm(r, sc, cam); out[k] = cv.toDataURL('image/png'); } finally { drop(h); } } }
  catch (e) { /* 그림이 없으면 이름만 보인다 */ }
  finally { r.dispose(); r.forceContextLoss(); }
  return out;
}
