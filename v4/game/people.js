// 사람과 짐승. 단순하지만 비율(여섯 등신 남짓)과 자세, 숨쉬기·눈 깜박임·고개 돌리기가 있다.
import { THREE, mat, box, cyl, cone, ball, lathe, at, sc, grp, jitter, glow, clamp, lerp } from './kit.js';

const SKIN = 0xe2b78f, SKIN_OLD = 0xd7a682, HAIR = 0x26211f, WHITE = 0xf4f1ea, STRAW = 0xcdaa6a;
export const ROLE_STYLE = {
  player: { top: 0xe9e0cc, pants: 0x6c7a8c, hat: 'satgat', bundle: true, collar: 0xfaf6ec, ribbon: 0x8c3f34 },
  elder: { top: 0xf3ecdb, coat: 0xf3ecdb, hat: 'gat', beard: true, old: true, collar: 0xffffff, ribbon: 0x9a4a3c, pants: 0xe5dcc8, vest: 0x3f5662, head: 1.12 },
  child: { top: 0xe6b84f, pants: 0xb5493a, scale: .62, head: 1.28, hair: 'tufts', collar: 0xfaf6ec, ribbon: 0x3f6d6a },
  merchant: { top: 0xb0714a, pants: 0x574739, hat: 'band', apron: 0xe3d7bd, collar: 0xf3ead6, ribbon: 0x574739 },
  traveler: { top: 0x8f969c, coat: 0x8f969c, pants: 0x5b6068, hat: 'satgat', collar: 0xe8e2d2, ribbon: 0x3d4a5c },
  boatman: { top: 0x4a627e, pants: 0xcabfa6, hat: 'straw', collar: 0xe8e2d2, ribbon: 0x2f3f52 },
  monk: { top: 0x8b8a84, coat: 0x8b8a84, pants: 0x77766f, hair: 'none', sash: 0x7a4a2e, collar: 0xd9d5c8, ribbon: 0x8b8a84 },
  musician: { top: 0x3d6b68, pants: 0xd8cdb6, hat: 'cap', collar: 0xf3ead6, ribbon: 0xb5493a },
  craftsman: { top: 0x6a5947, pants: 0x4a4038, hat: 'band', apron: 0x3d3833, collar: 0xe8e2d2, ribbon: 0x4a4038 },
  friend: { top: 0x8db3a4, pants: 0xd8cdb6, hair: 'bun', collar: 0xfaf6ec, ribbon: 0xc2624a },
};

// 나이 값 하나로 키·머리 비율·머리 모양과 색·걸음이 바뀐다.
export function ageStyle(age) {
  if (age <= 9) return { scale: .56, head: 1.32, hat: null, hair: 'tufts', top: 0xe6b84f, pants: 0xb5493a, gait: 1.5, ageBand: 'child' };
  if (age <= 17) return { scale: .84, head: 1.1, hat: null, hair: 'tail', top: 0xdfe3d2, pants: 0x55708a, gait: 1.15, ageBand: 'youth' };
  if (age <= 29) return { scale: 1, head: 1, hat: 'satgat', gait: 1, ageBand: 'adult' };
  if (age <= 45) return { scale: 1.03, head: .98, hat: 'satgat', gait: 1, ageBand: 'work', top: 0xcfd3c0, pants: 0x4d5f72 };
  if (age <= 54) return { scale: 1.02, head: 1, hat: 'satgat', gait: .92, ageBand: 'mid', top: 0xd9d2c2, stoop: .07 };
  if (age <= 66) return { scale: .99, head: 1, hat: 'satgat', gait: .82, ageBand: 'later', top: 0xddd6c8, pants: 0x7a8088, stoop: .15, greyHair: true };
  return { scale: .93, head: 1.02, hat: null, hair: 'white', old: true, gait: .7, staff: true, top: 0xe9e4d8, pants: 0x8a8f96, ageBand: 'old', stoop: .27 };
}
// ── 부드러운 곡면으로 만드는 사람. 각진 면을 그대로 두지 않는다(smooth normal).
const SM = new Map();
function sm(color, o = {}) { if (color && color.isMaterial) return color; const k = color + JSON.stringify(o); if (!SM.has(k)) SM.set(k, new THREE.MeshLambertMaterial({ color, ...o })); return SM.get(k); }
const M = (geo, color, o) => new THREE.Mesh(geo, sm(color, o));
const sph = (r, color, d = 16, o) => M(new THREE.SphereGeometry(r, d, Math.max(8, Math.round(d * .7))), color, o);
const cap = (r, len, color, d = 12) => M(new THREE.CapsuleGeometry(r, len, 6, d), color);
const tube = (rt, rb, h, color, d = 14, o) => M(new THREE.CylinderGeometry(rt, rb, h, d, 1, !!(o && o.open)), color, o);
const lat = (pts, color, d = 24, o) => M(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), d), color, o);
const arc = (r, t, color, a = Math.PI) => M(new THREE.TorusGeometry(r, t, 6, 14, a), color);
const UP = new THREE.Vector3(0, 1, 0);
function limb(ax, ay, az, bx, by, bz, r, color, d = 12) { const A = new THREE.Vector3(ax, ay, az), B = new THREE.Vector3(bx, by, bz), dir = B.clone().sub(A), len = dir.length(), m = cap(r, Math.max(.001, len), color, d); m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UP, dir.normalize()); return m; }
// 얼굴: 볼의 붉은 기는 덧붙인 덩어리가 아니라 얼굴 면의 색이다
function faceSkull(r, skin, blush, d) {
  const g = new THREE.SphereGeometry(r, d, Math.round(d * .75)), pos = g.attributes.position, col = new Float32Array(pos.count * 3), c0 = new THREE.Color(skin), c1 = new THREE.Color(blush), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); let k = 0; for (const sx of [-1, 1]) { const dd = Math.hypot(x - sx * r * .56, y + r * .3, z - r * .72); k = Math.max(k, clamp(1 - dd / (r * .42))); } c.copy(c0).lerp(c1, k * k * .6); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
}
export function makePerson(role = 'friend', opt = {}) {
  const st = { ...(ROLE_STYLE[role] || ROLE_STYLE.friend), ...opt, ...(opt.age != null ? ageStyle(opt.age) : {}) };
  const skin = st.old ? SKIN_OLD : SKIN, S = st.scale || 1, D = (role === 'elder' || role === 'player') ? 28 : 16;
  const root = new THREE.Group(); root.userData.person = true;
  const body = new THREE.Group(); root.add(body); body.scale.setScalar(S);
  const HIP = .62; // 동화책 비례: 다리는 짧게, 머리는 크게
  const hips = at(new THREE.Group(), 0, HIP, 0); body.add(hips);
  // 다리: 통 넓은 바지, 버선, 짚신
  const legs = [];
  for (const sx of [-1, 1]) {
    const thigh = at(new THREE.Group(), sx * .085, 0, 0);
    thigh.add(at(cap(.088, .26, st.pants, D > 16 ? 14 : 10), 0, -.19, 0));
    const shin = at(new THREE.Group(), 0, -.4, 0);
    shin.add(at(lat([[.0, 0], [.086, -.01], [.092, -.16], [.07, -.3], [.05, -.32], [0, -.32]], st.pants, 14), 0, .02, 0), at(tube(.047, .05, .06, 0xf4efe2, 12), 0, -.335, 0), at(sc(sph(.055, 0xf4efe2, 12), .82, .5, 1.75), 0, -.375, .045), at(sc(sph(.055, STRAW, 12), .9, .22, 1.85), 0, -.392, .045));
    thigh.add(shin); thigh.scale.set(1.1, .775, 1.1); hips.add(thigh); legs.push({ thigh, shin });
  }
  // 몸통: 어깨에서 소매로 이어지는 저고리
  const spine = new THREE.Group(); hips.add(spine);
  const chest = new THREE.Group(); spine.add(chest);
  const torso = sc(lat([[.0, -.04], [.15, -.035], [.186, .0], [.192, .1], [.176, .26], [.186, .37], [.17, .45], [.12, .505], [.058, .535], [0, .54]], st.top, 28), 1, 1, .7); chest.add(torso);
  if (st.vest) { const v = new THREE.Mesh(new THREE.LatheGeometry([[.19, -.03], [.203, .1], [.186, .26], [.196, .37], [.18, .452], [.128, .508], [.07, .532]].map(q => new THREE.Vector2(q[0], q[1])), 28, .4, Math.PI * 2 - .8), sm(st.vest, { side: THREE.DoubleSide })); v.scale.set(1, 1, .72); chest.add(v); }
  // 깃과 고름: 한복으로 읽히게 하는 두 선
  chest.add(at(box(.026, .2, .012, st.collar), -.036, .43, .116, 0, 0, -.5), at(box(.026, .25, .012, st.collar), .046, .41, .12, 0, 0, .5));
  chest.add(at(box(.026, .16, .01, st.ribbon), .056, .225, .131, 0, 0, .1), at(box(.026, .1, .01, st.ribbon), .03, .25, .134, 0, 0, -.22), at(sph(.017, st.ribbon, 10), .042, .305, .133));
  let skirt = null;
  if (st.coat) { skirt = sc(lat([[.29, -.7], [.275, -.5], [.22, -.2], [.184, 0], [.176, .05]], st.coat, 28), 1, 1, .78); hips.add(skirt); }
  if (st.apron) chest.add(at(box(.26, .34, .02, st.apron), 0, -.02, .135));
  if (st.sash) chest.add(at(box(.07, .62, .26, st.sash), .0, .24, 0, 0, 0, .62));
  // 팔: 넓어지는 소매, 손바닥과 엄지가 있는 손
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = at(new THREE.Group(), sx * .178, .445, 0);
    sh.add(at(cap(.064, .17, st.top, 12), 0, -.115, 0));
    const el = at(new THREE.Group(), 0, -.27, 0);
    el.add(at(lat([[0, .03], [.06, .02], [.066, -.08], [.076, -.2], [.072, -.225], [.045, -.23], [0, -.23]], st.top, 16), 0, 0, 0), at(tube(.05, .05, .012, st.collar, 14), 0, -.232, 0));
    const hand = at(new THREE.Group(), 0, -.265, 0);
    hand.add(sc(sph(.04, skin, 14), .8, 1.25, .5), at(limb(0, 0, 0, sx * -.026, -.04, .02, .012, skin, 8), sx * -.026, .012, .008)); hand.scale.setScalar(1.12);
    el.add(hand); sh.add(el); chest.add(sh); sh.rotation.z = sx * .09; arms.push({ sh, el, hand, sx });
  }
  // 목과 머리
  spine.add(at(tube(.045, .056, .1, skin, 14), 0, .555, 0));
  const head = at(new THREE.Group(), 0, .6, 0); spine.add(head);
  const hs = (st.head || 1) * 1.42; head.scale.setScalar(hs);
  const skull = at(sc(faceSkull(.125, skin, st.old ? 0xe0907a : 0xee9f8c, D + 4), .94, 1.04, .98), 0, .11, 0); head.add(skull);
  const face = at(new THREE.Group(), 0, .11, 0); head.add(face);
  const eyes = [], brows = [], dark = 0x1c1614;
  for (const sx of [-1, 1]) {
    let e;
    if (st.old) { // 웃는 눈: 눈꺼풀이 그리는 둥근 선과 눈가 주름
      e = at(arc(.019, .0042, dark), sx * .046, -.004, .113, -.12, sx * .3, 0);
      for (let i = 0; i < 2; i++) face.add(at(limb(0, 0, 0, sx * .018, (i ? -.012 : .008), -.006, .0018, 0xb98566, 6), sx * .07, -.004 - i * .006, .1));
    } else e = at(sc(sph(.0135, dark, 10), 1, 1.2, .5), sx * .044, .004, .113);
    face.add(e); eyes.push(e);
    const br = at(arc(st.old ? .028 : .022, st.old ? .0065 : .0036, st.old ? WHITE : HAIR, Math.PI * .62), sx * .047, st.old ? .017 : .026, .112, -.15, sx * .32, Math.PI * .19 + (sx < 0 ? .0 : .0)); br.userData.y0 = br.position.y; face.add(br); brows.push(br);
    face.add(at(sc(sph(.024, skin, 10), .5, 1, .8), sx * .118, -.004, .0));
  }
  face.add(at(sc(sph(.0135, st.old ? 0xd09d7c : 0xdcae88, 12), .95, 1.05, 1.1), 0, -.024, .122));
  const mouth = at(arc(.017, .0038, 0x9a4f3e, Math.PI * .8), 0, -.052, .111, .15, 0, Math.PI * 1.1); face.add(mouth);
  let beard = null;
  if (st.beard) { // 수염: 끝이 가늘어지는 여러 가닥
    beard = at(new THREE.Group(), 0, -.082, .088); face.add(beard);
    beard.add(at(sc(lat([[0, .02], [.04, .012], [.05, -.02], [.043, -.07], [.026, -.13], [.01, -.175], [0, -.19]], WHITE, 20), 1, 1, .5), 0, 0, -.012, .1, 0, 0));
    for (let i = -1; i <= 1; i++) beard.add(at(M(new THREE.CylinderGeometry(.0012, .008, .07, 8), WHITE), i * .012, -.19 + Math.abs(i) * .02, -.028 + Math.abs(i) * .002, .1, 0, -i * .12));
    for (const sx of [-1, 1]) face.add(at(M(new THREE.CylinderGeometry(.002, .0095, .075, 8), WHITE), sx * .034, -.052, .112, .1, 0, sx * 1.05));
  }
  // 머리카락과 쓰개
  const hair = st.hair || (st.old ? 'white' : 'short');
  if (hair !== 'none') {
    const hc = st.old ? 0xe8e4dc : st.greyHair ? 0x8d8a86 : HAIR;
    head.add(at(sc(M(new THREE.SphereGeometry(.134, D, 14, 0, Math.PI * 2, 0, Math.PI * .5), hc), .97, 1.04, 1.0), 0, .112, -.012, -.5, 0, 0));
    if (hair === 'bun') head.add(at(sph(.05, hc, 12), 0, .1, -.14));
    if (hair === 'tail') { head.add(at(M(new THREE.CylinderGeometry(.03, .014, .36, 10), hc), 0, -.04, -.15, .16, 0, 0), at(box(.05, .09, .012, 0xb5493a), 0, -.21, -.19, .16, 0, 0)); }
    if (hair === 'tufts') for (const sx of [-1, 1]) head.add(at(sph(.042, hc, 12), sx * .09, .225, -.01), at(tube(.012, .012, .012, 0xb5493a, 8), sx * .075, .2, -.01, 0, 0, sx * .6));
    if (hair === 'white' || hair === 'short') head.add(at(tube(.022, .03, .05, hc, 10), 0, .262, -.012), at(sph(.03, hc, 10), 0, .295, -.012));
  }
  let hat = null;
  if (st.hat === 'gat') {
    hat = at(new THREE.Group(), 0, .228, 0); const dk = 0x17171b;
    hat.add(tube(.245, .25, .006, sm(dk, { transparent: true, opacity: .82, side: THREE.DoubleSide }), 36), at(tube(.074, .092, .13, sm(dk, { transparent: true, opacity: .94 }), 24), 0, .065, 0), at(tube(.094, .094, .014, 0x0c0c0e, 24), 0, .008, 0));
    for (const sx of [-1, 1]) hat.add(at(box(.004, .2, .004, 0x0c0c0e), sx * .1, -.1, .03, 0, 0, sx * .12));
  } else if (st.hat === 'satgat') { hat = at(new THREE.Group(), 0, .2, 0); hat.add(at(M(new THREE.ConeGeometry(.3, .17, 28, 1, true), STRAW, { side: THREE.DoubleSide }), 0, .085, 0), at(arc(.3, .006, 0xb3925a, Math.PI * 2), 0, 0, 0, Math.PI / 2, 0, 0)); }
  else if (st.hat === 'straw') { hat = at(new THREE.Group(), 0, .21, 0); hat.add(at(M(new THREE.ConeGeometry(.26, .1, 24, 1, true), STRAW, { side: THREE.DoubleSide }), 0, .05, 0)); }
  else if (st.hat === 'band') { hat = at(tube(.125, .125, .028, sm(0xf1ead9, { side: THREE.DoubleSide }), 20, { open: true }), 0, .17, 0); }
  else if (st.hat === 'cap') { hat = at(tube(.09, .11, .08, 0x1b1b1f, 16), 0, .25, 0); }
  if (hat) head.add(hat);
  // 보따리(나그네의 등짐)
  let bundle = null;
  if (st.bundle) {
    bundle = makeBundleMesh(); at(bundle, 0, .28, -.2); sc(bundle, .78); chest.add(bundle);
    chest.add(at(box(.035, .56, .02, 0x2f4468), 0, .26, .122, 0, 0, .72), at(box(.035, .5, .02, 0x2f4468), 0, .27, -.1, 0, 0, -.72));
  }
  if (st.staff) { const stf = at(tube(.016, .02, 1.25, 0x6b4a32, 8), 0, .28, .02); arms[0].hand.add(stf); }
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });

  const P = { root, body, hips, spine, chest, head, face, legs, arms, eyes, brows, beard, skirt, bundle, mouth, role, style: st,
    pose: 'stand', phase: Math.random() * 6, blinkAt: 1 + Math.random() * 3, talk: 0, talking: false, look: null, lookY: 0, lookX: 0, walkAmt: 0, goal: null, speed: 1.25,
    breath: st.old ? 1.35 : 1.7, held: null, gesture: 0, wave: 0, bow: 0, crouch: 0, reach: 0, strike: 0, tie: 0, offer: 0, nodT: 0, mood: 'calm', moodK: 0, lap: null, seatY: 0 };

  P.setPose = (pose) => {
    P.pose = pose; const sit = pose === 'sit' || pose === 'sleep';
    for (const l of legs) l.thigh.visible = !sit;
    if (skirt) skirt.visible = !sit;
    if (sit && !P.lap) { // 양반다리: 허벅지가 밖으로 벌어지고 정강이가 앞에서 엇갈린다. 옷자락이 접혀 덮인다.
      const c = st.coat || st.pants, pc = st.pants; P.lap = new THREE.Group();
      P.lap.add(at(sc(sph(.2, c, 20), 1.5, .5, 1.15), 0, .1, .02));
      for (const sx of [-1, 1]) {
        P.lap.add(limb(sx * .1, .12, .02, sx * .32, .105, .19, .1, c, 14), limb(sx * .32, .09, .19, -sx * .04, .07, .27, .07, pc, 14));
        P.lap.add(at(sc(sph(.05, 0xf4efe2, 12), 1.4, .7, 1), -sx * .1, .06, .3, 0, sx * .6, 0));
      }
      P.lap.add(at(sc(sph(.2, c, 20), st.coat ? 1.55 : 1.1, .36, .95), 0, .1, .17)); // 무릎 위로 덮인 옷자락
      if (st.coat) P.lap.add(at(sc(sph(.2, c, 20), 1.85, .18, 1.3), 0, .03, .1));
      P.lap.traverse(o => { if (o.isMesh) o.castShadow = true; }); body.add(P.lap);
    }
    if (P.lap) P.lap.visible = sit;
    hips.position.y = sit ? .2 : HIP;
    return P;
  };
  P.say = (on) => { P.talking = on; };
  P.nod = (n = 2) => { P.nodT = n * .45; };
  P.feel = (mood, sec = 1.6) => { P.mood = mood; P.moodUntil = sec; }; // smile | surprise | calm
  P.lookAt = (v) => { P.look = v ? v.clone() : null; };
  P.face = (x, z) => { root.rotation.y = Math.atan2(x - root.position.x, z - root.position.z); };
  P.walkTo = (x, z, { speed = 1.25, stop = 0 } = {}) => new Promise(res => { P.goal = { x, z, stop, res }; P.speed = speed; });
  P.hold = (obj) => { if (P.held) arms[1].hand.remove(P.held); P.held = obj; if (obj) { arms[1].hand.add(obj); obj.position.set(0, -.06, 0); } };

  const tmp = new THREE.Vector3();
  P.update = (dt, t, still = false) => {
    // 걷기
    let moving = false;
    if (P.goal) {
      const dx = P.goal.x - root.position.x, dz = P.goal.z - root.position.z, d = Math.hypot(dx, dz);
      if (d <= P.goal.stop + .03) { const r = P.goal.res; P.goal = null; r(); }
      else { const stp = P.rush ? d - P.goal.stop : Math.min(d - P.goal.stop, P.speed * Math.max(S, .82) * dt * (still ? 30 : 1)); /* rush: 누르면 바로 도착 */ root.position.x += dx / d * stp; root.position.z += dz / d * stp; moving = true;
        let da = Math.atan2(dx, dz) - root.rotation.y; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; root.rotation.y += da * Math.min(1, dt * 9); }
    }
    P.walkAmt = lerp(P.walkAmt, moving ? 1 : 0, Math.min(1, dt * 8));
    if (moving) P.phase += dt * P.speed * 5.4 * (st.gait || 1);
    const w = P.walkAmt, sw = Math.sin(P.phase), br = Math.sin(t * P.breath + P.phase * .01), sit = P.pose === 'sit' || P.pose === 'sleep';
    const amp = still ? 0 : 1;
    // 숨
    chest.scale.set(1 + br * .012 * amp, 1 + br * .016 * amp, 1 + br * .03 * amp);
    const stoop = (st.stoop != null ? st.stoop : st.old ? .13 : .03) + (P.pose === 'sleep' ? .5 : 0) + P.bow * .5 + P.crouch * .7 + P.strike * .12 + P.tie * .3;
    spine.rotation.x = stoop + w * .06 + br * .006 * amp; spine.rotation.z = sw * .03 * w + Math.sin(t * 9) * .03 * P.strike * amp;
    P.hopT = Math.max(0, (P.hopT || 0) - dt * 2.6); const hop = Math.abs(Math.sin(P.hopT * Math.PI * 2)) * P.hopT * (sit ? .05 : .16); // 반응할 때 통통 튄다
    hips.position.y = (sit ? .2 : HIP - P.crouch * .22) + Math.abs(Math.cos(P.phase)) * .04 * w + hop; body.scale.set(S * (1 - hop * .5), S * (1 + hop * .7), S * (1 - hop * .5));
    hips.rotation.y = sw * .08 * w;
    legs.forEach((l, i) => { const s = i ? -sw : sw; l.thigh.rotation.x = -s * .62 * w - P.crouch * .9; l.shin.rotation.x = (Math.max(0, i ? Math.sin(P.phase + .9) : -Math.sin(P.phase + .9)) * .95 + .08) * w + P.crouch * 1.5; });
    if (skirt) { skirt.rotation.x = w * .03; skirt.scale.z = .78 + Math.abs(sw) * .08 * w; }
    // 팔
    arms.forEach((a, i) => {
      const s = i ? sw : -sw; let rx = -s * .45 * w, ex = -.12 - w * .25, rz = a.sx * .09;
      if (sit) { rx = -.28; ex = -1.05; rz = a.sx * .16; }
      if (P.pose === 'work') { rx = -.9 + Math.sin(t * 3.2 + i * 3.14) * .28 * amp; ex = -.8; }
      if (i === 1 && (P.pose === 'wave' || P.wave > 0)) { const k = P.pose === 'wave' ? 1 : P.wave; rx = lerp(rx, -2.6, k); rz = lerp(rz, .35 + Math.sin(t * 7) * .3 * amp, k); ex = lerp(ex, -.35, k); }
      if (i === 0 && st.staff && !sit) { rx = -.75 + sw * .25 * w; ex = -.5; }
      if (i === 1 && P.held) { rx = lerp(rx, -1.0, .9); ex = -.5; }
      if (i === 1 && P.gesture > 0) { rx = lerp(rx, -1.15 + Math.sin(t * 2.6) * .12, P.gesture); ex = lerp(ex, -.75, P.gesture); rz = lerp(rz, .1, P.gesture); }
      if (P.reach > 0) { rx = lerp(rx, -1.35, P.reach); ex = lerp(ex, -.25, P.reach); }
      if (P.strike > 0) { const b = Math.sin(t * 9 + i * Math.PI); rx = lerp(rx, -1.25 + b * .55, P.strike); ex = lerp(ex, -.7 - b * .35, P.strike); } // 치기
      if (P.tie > 0) { const b = Math.sin(t * 6 + i * Math.PI); rx = lerp(rx, -.95 + b * .14, P.tie); ex = lerp(ex, -1.05 + b * .3, P.tie); rz = lerp(rz, -a.sx * .28, P.tie); } // 묶기
      if (i === 1 && P.offer > 0) { rx = lerp(rx, -1.15, P.offer); ex = lerp(ex, -.3, P.offer); rz = lerp(rz, .12, P.offer); } // 내밀기·손잡기
      a.sh.rotation.x = lerp(a.sh.rotation.x, rx, Math.min(1, dt * 10)); a.el.rotation.x = lerp(a.el.rotation.x, ex, Math.min(1, dt * 10)); a.sh.rotation.z = lerp(a.sh.rotation.z, rz, Math.min(1, dt * 10));
    });
    // 고개: 바라보는 곳을 따라가고, 말할 때·들을 때 끄덕인다
    let ty = 0, tx = P.pose === 'sleep' ? .5 : 0;
    if (P.look) { tmp.copy(P.look); head.parent.worldToLocal(tmp); ty = clamp(Math.atan2(tmp.x, tmp.z), -1.0, 1.0); tx += clamp(-Math.atan2(tmp.y - .7, Math.hypot(tmp.x, tmp.z)), -.5, .5); }
    else if (!still && !moving) ty = Math.sin(t * .23 + P.phase) * .16;
    P.talk = lerp(P.talk, P.talking ? 1 : 0, Math.min(1, dt * 6));
    tx += (Math.sin(t * 4.1) * .5 + .5) * .07 * P.talk * amp;
    if (P.nodT > 0) { P.nodT -= dt; tx += Math.max(0, Math.sin(P.nodT / .45 * Math.PI * 2)) * .22 * amp; }
    P.lookY = lerp(P.lookY, ty, Math.min(1, dt * 4)); P.lookX = lerp(P.lookX, tx, Math.min(1, dt * 7));
    head.rotation.set(P.lookX - stoop * .7, P.lookY, Math.sin(t * .31 + P.phase) * .02 * amp);
    chest.rotation.y = P.lookY * .22;
    // 표정
    if (P.moodUntil > 0) { P.moodUntil -= dt; if (P.moodUntil <= 0) P.mood = 'calm'; }
    if (P.mood !== P._mood0) { if (P.mood !== 'calm') P.hopT = 1; P._mood0 = P.mood; }
    const smile = P.mood === 'smile' ? 1 : 0, wow = P.mood === 'surprise' ? 1 : 0; P.moodK = lerp(P.moodK, smile - wow, Math.min(1, dt * 7));
    const mk = P.moodK, jaw = (Math.sin(t * 9) * .5 + .5) * P.talk * amp;
    if (beard) beard.rotation.x = jaw * .16;
    mouth.scale.set(1 + Math.max(0, mk) * .35 - Math.max(0, -mk) * .45, 1 + jaw * 1.6 + Math.max(0, -mk) * 1.2 + Math.max(0, mk) * .25, 1);
    for (const b of brows) b.position.y = b.userData.y0 + Math.max(0, -mk) * .012 + Math.max(0, mk) * .004 + P.talk * .003;
    // 눈 깜박임(말할 때는 조금 더 자주)
    P.blinkAt -= dt * (1 + P.talk * .8); let ey = 1 + Math.max(0, -mk) * .35; if (P.pose === 'sleep') ey = .15; else if (P.blinkAt < .12) ey = .12; if (P.blinkAt < 0) P.blinkAt = 2.0 + Math.random() * 3.0;
    for (const e of eyes) e.scale.y = st.old ? ey : ey * 1.2;
    if (bundle) bundle.rotation.z = sw * .05 * w;
  };
  P.setPose(opt.pose === 'walk' ? 'stand' : (opt.pose || 'stand'));
  return P;
}

// 묶은 보따리: 쪽빛 보자기에 붉은 매듭.
export function makeBundleMesh(color = 0x2f4468, knot = 0xb5493a) {
  const g = new THREE.Group();
  g.add(sc(sph(.2, color, 20), 1.12, .86, .9));
  g.add(at(sc(cone(.07, .15, color, 5), 1, 1, .5), -.07, .2, 0, 0, 0, .55), at(sc(cone(.07, .15, color, 5), 1, 1, .5), .07, .2, 0, 0, 0, -.55), at(ball(.045, knot, 0), 0, .165, 0));
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function makeAnimal(kind = 'dog') {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const C = { dog: [0xc9a06a, 0xf1e6d0, 1], cat: [0x6f6a66, 0xe8e2d6, .62], ox: [0x8a5a3a, 0x3a2a20, 2.3] }[kind] || [0xc9a06a, 0xf1e6d0, 1];
  const s = C[2], legs = [];
  body.add(at(jitter(sc(ball(.2, C[0], 1), .85, .8, 1.5), .012, 2), 0, .36, 0));
  const head = at(new THREE.Group(), 0, .5, .3); body.add(head);
  head.add(jitter(sc(ball(.13, C[0], 1), 1, .95, 1.05), .008, 4), at(sc(ball(.07, C[1], 0), 1, .8, 1.2), 0, -.03, .11), at(ball(.02, 0x1c1614, 0), 0, -.01, .19));
  for (const sx of [-1, 1]) { head.add(at(ball(.013, 0x1c1614, 0), sx * .055, .04, .1)); head.add(kind === 'ox' ? at(cone(.025, .14, 0xe8e2d6, 5), sx * .12, .1, 0, 0, 0, -sx * 1.0) : at(cone(.045, .1, C[0], 4), sx * .075, .12, -.01, 0, 0, -sx * .25)); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = at(new THREE.Group(), sx * .1, .3, sz * .2); l.add(at(cyl(.04, .03, .3, sz > 0 ? C[1] : C[0], 5), 0, -.15, 0)); body.add(l); legs.push(l); }
  const tail = at(new THREE.Group(), 0, .44, -.28); tail.add(at(cone(.03, .26, C[0], 4), 0, .11, -.04, -.5, 0, 0)); body.add(tail);
  body.scale.setScalar(s); root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const A = { root, body, head, role: kind, pose: 'stand', goal: null, speed: 1.3, phase: 0, look: null, animal: true };
  A.setPose = (p) => { A.pose = p; const sit = p === 'sit' || p === 'sleep'; body.rotation.x = sit ? -.32 : 0; body.position.y = sit ? -.06 * s : 0; legs[1].visible = legs[3].visible = true; return A; };
  A.say = () => {}; A.lookAt = (v) => { A.look = v; }; A.face = (x, z) => { root.rotation.y = Math.atan2(x - root.position.x, z - root.position.z); };
  A.walkTo = (x, z, { speed = 1.3, stop = 0 } = {}) => new Promise(res => { A.goal = { x, z, stop, res }; A.speed = speed; });
  A.update = (dt, t, still) => {
    let moving = false;
    if (A.goal) { const dx = A.goal.x - root.position.x, dz = A.goal.z - root.position.z, d = Math.hypot(dx, dz);
      if (d <= A.goal.stop + .03) { const r = A.goal.res; A.goal = null; r(); } else { const stp = Math.min(d - A.goal.stop, A.speed * dt * (still ? 30 : 1)); root.position.x += dx / d * stp; root.position.z += dz / d * stp; root.rotation.y = Math.atan2(dx, dz); moving = true; A.phase += dt * 9; } }
    const a = still ? 0 : 1;
    legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(A.phase + (i % 3 ? 3.14 : 0)) * .5 : 0; });
    tail.rotation.z = Math.sin(t * (kind === 'dog' ? 8 : 1.5)) * .5 * a; head.rotation.z = Math.sin(t * .6) * .1 * a; head.rotation.x = A.pose === 'sleep' ? .5 : Math.sin(t * .4) * .06 * a;
  };
  return A;
}
export function makeCharacter(role, opt) { return (role === 'dog' || role === 'cat' || role === 'ox') ? makeAnimal(role).setPose(opt && opt.pose || 'stand') : makePerson(role, opt); }
