// 사람과 짐승. 단순하지만 비율(여섯 등신 남짓)과 자세, 숨쉬기·눈 깜박임·고개 돌리기가 있다.
import { THREE, mat, box, cyl, cone, ball, lathe, at, sc, grp, jitter, glow, clamp, lerp } from './kit.js';

const SKIN = 0xe2b78f, SKIN_OLD = 0xd7a682, HAIR = 0x26211f, WHITE = 0xf4f1ea, STRAW = 0xcdaa6a;
export const ROLE_STYLE = {
  player: { top: 0xe9e0cc, pants: 0x6c7a8c, hat: 'satgat', bundle: true, collar: 0xfaf6ec, ribbon: 0x8c3f34 },
  elder: { top: 0xf3ecdb, coat: 0xf3ecdb, hat: 'gat', beard: true, old: true, collar: 0xffffff, ribbon: 0x9a4a3c, pants: 0xe5dcc8, vest: 0x3f5662, head: 1.1 },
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
  if (age <= 45) return { scale: 1, head: 1, hat: 'satgat', gait: 1, ageBand: 'adult' };
  if (age <= 62) return { scale: 1, head: 1, hat: 'satgat', gait: .92, ageBand: 'mid', top: 0xd9d2c2 };
  return { scale: .95, head: 1, hat: null, hair: 'white', old: true, gait: .7, staff: true, top: 0xe9e4d8, pants: 0x8a8f96, ageBand: 'old' };
}
export function makePerson(role = 'friend', opt = {}) {
  const st = { ...(ROLE_STYLE[role] || ROLE_STYLE.friend), ...opt, ...(opt.age != null ? ageStyle(opt.age) : {}) };
  const skin = st.old ? SKIN_OLD : SKIN, S = st.scale || 1;
  const root = new THREE.Group(); root.userData.person = true;
  const body = new THREE.Group(); root.add(body); body.scale.setScalar(S);
  const hips = at(new THREE.Group(), 0, .8, 0); body.add(hips);
  // 다리
  const legs = [];
  for (const sx of [-1, 1]) {
    const thigh = at(new THREE.Group(), sx * .085, 0, 0);
    thigh.add(at(cyl(.088, .078, .4, st.pants, 7), 0, -.2, 0));
    const shin = at(new THREE.Group(), 0, -.4, 0);
    shin.add(at(cyl(.078, .05, .36, st.pants, 7), 0, -.18, 0), at(cyl(.052, .052, .05, 0xf1ead9, 7), 0, -.34, 0), at(sc(box(.085, .05, .2, STRAW), 1), 0, -.375, .045));
    thigh.add(shin); hips.add(thigh); legs.push({ thigh, shin });
  }
  // 몸통
  const spine = new THREE.Group(); hips.add(spine);
  const chest = new THREE.Group(); spine.add(chest);
  const torso = sc(lathe([[.0, -.03], [.175, -.02], [.19, .1], [.17, .3], [.185, .41], [.14, .485], [.055, .53], [0, .53]], st.top, 10), 1, 1, .7); chest.add(torso);
  if (st.vest) { const v = new THREE.Mesh(new THREE.LatheGeometry([[.185, -.02], [.2, .1], [.18, .3], [.195, .41], [.15, .488], [.07, .525]].map(p => new THREE.Vector2(p[0], p[1])), 10, .42, Math.PI * 2 - .84), mat(st.vest, { side: THREE.DoubleSide })); v.scale.set(1, 1, .72); chest.add(v); }
  // 깃과 고름: 한복으로 읽히게 하는 두 선
  chest.add(at(box(.024, .2, .014, st.collar), -.036, .43, .112, 0, 0, -.5), at(box(.024, .25, .014, st.collar), .046, .41, .116, 0, 0, .5));
  chest.add(at(box(.024, .15, .012, st.ribbon), .055, .23, .128, 0, 0, .1), at(box(.024, .1, .012, st.ribbon), .03, .25, .131, 0, 0, -.22));
  let skirt = null;
  if (st.coat) { skirt = sc(lathe([[.285, -.7], [.27, -.5], [.215, -.2], [.178, 0], [.17, .04]], st.coat, 10), 1, 1, .78); hips.add(skirt); }
  if (st.apron) chest.add(at(box(.26, .34, .02, st.apron), 0, -.02, .13));
  if (st.sash) chest.add(at(box(.07, .62, .26, st.sash), .0, .24, 0, 0, 0, .62));
  // 팔
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = at(new THREE.Group(), sx * .185, .44, 0);
    sh.add(at(cyl(.06, .07, .27, st.top, 7), 0, -.135, 0), sc(ball(.068, st.vest || st.top, 1), 1, .9, 1));
    const el = at(new THREE.Group(), 0, -.27, 0);
    el.add(at(cyl(.07, .088, .23, st.top, 7), 0, -.115, 0));
    const hand = at(ball(.04, skin, 1), 0, -.26, 0); el.add(hand);
    sh.add(el); chest.add(sh); sh.rotation.z = sx * .09; arms.push({ sh, el, hand, sx });
  }
  // 목과 머리
  spine.add(at(cyl(.045, .055, .09, skin, 7), 0, .55, 0));
  const head = at(new THREE.Group(), 0, .6, 0); spine.add(head);
  const hs = st.head || 1; head.scale.setScalar(hs);
  const skull = at(sc(ball(.125, skin, 2), .93, 1, .97), 0, .11, 0); head.add(skull);
  const face = at(new THREE.Group(), 0, .11, 0); head.add(face);
  const eyes = [];
  for (const sx of [-1, 1]) {
    const e = at(sc(ball(.014, 0x1c1614, 1), 1, st.old ? .6 : 1.15, .5), sx * .044, .004, .112); face.add(e); eyes.push(e);
    face.add(at(box(st.old ? .05 : .04, st.old ? .014 : .008, .012, st.old ? WHITE : HAIR), sx * .046, st.old ? .036 : .04, .113, 0, 0, sx * (st.old ? -.22 : -.08)));
    face.add(at(ball(.024, skin, 0), sx * .116, -.005, 0));
  }
  face.add(at(cone(.016, .036, st.old ? 0xc79673 : 0xd3a57c, 4), 0, -.022, .124, Math.PI / 2, 0, 0));
  const mouth = at(box(.032, .007, .008, 0x8a4a3a), 0, -.064, .109); face.add(mouth);
  if (st.old) for (const sx of [-1, 1]) face.add(at(ball(.02, 0xdfa98a, 0), sx * .066, -.03, .095)); // 광대: 웃는 얼굴
  let beard = null;
  if (st.beard) {
    beard = at(new THREE.Group(), 0, -.075, .075); face.add(beard);
    beard.add(at(sc(cone(.07, .24, WHITE, 6), 1, 1, .55), 0, -.1, 0, Math.PI, 0, 0), at(sc(ball(.06, WHITE, 1), 1.25, .7, .6), 0, .0, -.01));
    for (const sx of [-1, 1]) face.add(at(box(.045, .014, .012, WHITE), sx * .028, -.052, .112, 0, 0, sx * -.38));
  }
  // 머리카락과 쓰개
  const hair = st.hair || (st.old ? 'white' : 'short');
  if (hair !== 'none') {
    const hc = st.old ? 0xe8e4dc : HAIR;
    head.add(at(sc(ball(.131, hc, 2), .95, .92, 1), 0, .135, -.022));
    if (hair === 'bun') head.add(at(ball(.05, hc, 1), 0, .1, -.14));
    if (hair === 'tail') { head.add(at(cyl(.03, .018, .34, hc, 5), 0, -.03, -.15, .16, 0, 0), at(box(.05, .09, .012, 0xb5493a), 0, -.2, -.185, .16, 0, 0)); }
    if (hair === 'tufts') for (const sx of [-1, 1]) head.add(at(ball(.04, hc, 1), sx * .09, .23, -.01));
    if (hair === 'white' || hair === 'short') head.add(at(cyl(.028, .034, .06, hc, 6), 0, .265, -.01));
  }
  let hat = null;
  if (st.hat === 'gat') {
    hat = at(new THREE.Group(), 0, .225, 0); const dark = 0x17171b;
    hat.add(cyl(.25, .25, .008, mat(dark, { opacity: .86, side: THREE.DoubleSide }), 18), at(cyl(.078, .095, .13, mat(dark, { opacity: .93 }), 12), 0, .065, 0), at(cyl(.097, .097, .014, 0x0c0c0e, 12), 0, .008, 0));
    for (const sx of [-1, 1]) hat.add(at(box(.004, .2, .004, 0x0c0c0e), sx * .1, -.1, .03, 0, 0, sx * .12));
  } else if (st.hat === 'satgat') { hat = at(new THREE.Group(), 0, .2, 0); hat.add(at(cone(.3, .17, STRAW, 12), 0, .085, 0), at(cyl(.3, .3, .006, 0xb3925a, 12), 0, 0, 0)); }
  else if (st.hat === 'straw') { hat = at(new THREE.Group(), 0, .21, 0); hat.add(at(cone(.26, .1, STRAW, 10), 0, .05, 0)); }
  else if (st.hat === 'band') { hat = at(cyl(.123, .123, .028, 0xf1ead9, 10, { open: true }), 0, .17, 0); hat.material = mat(0xf1ead9, { side: THREE.DoubleSide }); }
  else if (st.hat === 'cap') { hat = at(cyl(.09, .11, .08, 0x1b1b1f, 8), 0, .25, 0); }
  if (hat) head.add(hat);
  // 보따리(나그네의 등짐)
  let bundle = null;
  if (st.bundle) {
    bundle = makeBundleMesh(); at(bundle, 0, .28, -.2); sc(bundle, .78); chest.add(bundle);
    chest.add(at(box(.035, .56, .02, 0x2f4468), 0, .26, .118, 0, 0, .72), at(box(.035, .5, .02, 0x2f4468), 0, .27, -.1, 0, 0, -.72));
  }
  if (st.staff) { const stf = at(cyl(.016, .02, 1.25, 0x6b4a32, 5), 0, .28, .02); arms[0].hand.add(stf); }
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });

  const P = { root, body, hips, spine, chest, head, face, legs, arms, eyes, beard, skirt, bundle, mouth, role, style: st,
    pose: 'stand', phase: Math.random() * 6, blinkAt: 1 + Math.random() * 3, talk: 0, talking: false, look: null, lookY: 0, lookX: 0, walkAmt: 0, goal: null, speed: 1.25,
    breath: st.old ? 1.35 : 1.7, held: null, gesture: 0, wave: 0, bow: 0, crouch: 0, lap: null, seatY: 0 };

  P.setPose = (pose) => {
    P.pose = pose; const sit = pose === 'sit' || pose === 'sleep';
    for (const l of legs) l.thigh.visible = !sit;
    if (skirt) skirt.visible = !sit;
    if (sit && !P.lap) {
      const c = st.coat || st.pants; P.lap = new THREE.Group();
      P.lap.add(at(sc(ball(.2, c, 1), 2.0, .62, 1.55), 0, .1, .06));
      for (const sx of [-1, 1]) P.lap.add(at(sc(ball(.13, c, 1), 1.5, .72, 1.25), sx * .3, .09, .16, 0, sx * .5, 0));
      P.lap.traverse(o => { if (o.isMesh) o.castShadow = true; }); body.add(P.lap);
    }
    if (P.lap) P.lap.visible = sit;
    hips.position.y = sit ? .2 : .8;
    return P;
  };
  P.say = (on) => { P.talking = on; };
  P.lookAt = (v) => { P.look = v ? v.clone() : null; };
  P.face = (x, z) => { root.rotation.y = Math.atan2(x - root.position.x, z - root.position.z); };
  P.walkTo = (x, z, { speed = 1.25, stop = 0 } = {}) => new Promise(res => { P.goal = { x, z, stop, res }; P.speed = speed; });
  P.hold = (obj) => { if (P.held) arms[1].hand.remove(P.held); P.held = obj; if (obj) { arms[1].hand.add(obj); obj.position.set(0, -.06, 0); } };

  const tmp = new THREE.Vector3(), q = new THREE.Quaternion();
  P.update = (dt, t, still = false) => {
    // 걷기
    let moving = false;
    if (P.goal) {
      const dx = P.goal.x - root.position.x, dz = P.goal.z - root.position.z, d = Math.hypot(dx, dz);
      if (d <= P.goal.stop + .03) { const r = P.goal.res; P.goal = null; r(); }
      else { const stp = Math.min(d - P.goal.stop, P.speed * Math.max(S, .82) * dt * (still ? 30 : 1)); root.position.x += dx / d * stp; root.position.z += dz / d * stp; moving = true;
        let da = Math.atan2(dx, dz) - root.rotation.y; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; root.rotation.y += da * Math.min(1, dt * 9); }
    }
    P.walkAmt = lerp(P.walkAmt, moving ? 1 : 0, Math.min(1, dt * 8));
    if (moving) P.phase += dt * P.speed * 5.4 * (st.gait || 1);
    const w = P.walkAmt, sw = Math.sin(P.phase), br = Math.sin(t * P.breath + P.phase * .01), sit = P.pose === 'sit' || P.pose === 'sleep';
    // 숨
    const amp = still ? 0 : 1;
    chest.scale.set(1 + br * .012 * amp, 1 + br * .016 * amp, 1 + br * .03 * amp);
    const stoop = (st.old ? .13 : .03) + (P.pose === 'sleep' ? .5 : 0) + P.bow * .5 + P.crouch * .7;
    spine.rotation.x = stoop + w * .06 + br * .006 * amp; spine.rotation.z = sw * .03 * w;
    hips.position.y = (sit ? .2 : .8 - P.crouch * .28) + Math.abs(Math.cos(P.phase)) * .028 * w;
    hips.rotation.y = sw * .08 * w;
    // 다리
    legs.forEach((l, i) => { const s = i ? -sw : sw; l.thigh.rotation.x = -s * .62 * w - P.crouch * .9; l.shin.rotation.x = (Math.max(0, i ? Math.sin(P.phase + .9) : -Math.sin(P.phase + .9)) * .95 + .08) * w + P.crouch * 1.5; });
    if (skirt) { skirt.rotation.x = sw * .0 + w * .03; skirt.scale.z = .78 + Math.abs(sw) * .08 * w; }
    // 팔
    arms.forEach((a, i) => {
      const s = i ? sw : -sw; let rx = -s * .45 * w, ex = -.12 - w * .25, rz = a.sx * .09;
      if (sit) { rx = -.2; ex = -1.2; rz = a.sx * .2; }
      if (P.pose === 'work') { rx = -.9 + Math.sin(t * 3.2 + i * 3.14) * .28 * amp; ex = -.8; }
      if (i === 1 && (P.pose === 'wave' || P.wave > 0)) { const k = P.pose === 'wave' ? 1 : P.wave; rx = lerp(rx, -2.6, k); rz = lerp(rz, .35 + Math.sin(t * 7) * .3 * amp, k); ex = lerp(ex, -.35, k); }
      if (i === 0 && st.staff && !sit) { rx = -.75 + sw * .25 * w; ex = -.5; }
      if (i === 1 && P.held) { rx = lerp(rx, -1.0, .9); ex = -.5; }
      if (i === 1 && P.gesture > 0) { rx = lerp(rx, -1.15 + Math.sin(t * 2.6) * .12, P.gesture); ex = lerp(ex, -.75, P.gesture); rz = lerp(rz, .1, P.gesture); }
      if (P.reach > 0) { rx = lerp(rx, -1.35, P.reach); ex = lerp(ex, -.25, P.reach); }
      a.sh.rotation.x = lerp(a.sh.rotation.x, rx, Math.min(1, dt * 10)); a.el.rotation.x = lerp(a.el.rotation.x, ex, Math.min(1, dt * 10)); a.sh.rotation.z = lerp(a.sh.rotation.z, rz, Math.min(1, dt * 10));
    });
    // 고개: 바라보는 곳을 따라가고, 말할 때 끄덕인다
    let ty = 0, tx = P.pose === 'sleep' ? .5 : 0;
    if (P.look) { tmp.copy(P.look); head.parent.worldToLocal(tmp); ty = clamp(Math.atan2(tmp.x, tmp.z), -1.0, 1.0); tx += clamp(-Math.atan2(tmp.y - .7, Math.hypot(tmp.x, tmp.z)), -.5, .5); }
    else if (!still && !moving) ty = Math.sin(t * .23 + P.phase) * .16;
    P.talk = lerp(P.talk, P.talking ? 1 : 0, Math.min(1, dt * 6));
    tx += Math.sin(t * 5.2) * .035 * P.talk * amp + Math.sin(t * 1.7) * .03 * P.talk * amp;
    P.lookY = lerp(P.lookY, ty, Math.min(1, dt * 4)); P.lookX = lerp(P.lookX, tx, Math.min(1, dt * 5));
    head.rotation.set(P.lookX - stoop * .7, P.lookY, Math.sin(t * .31 + P.phase) * .02 * amp);
    chest.rotation.y = P.lookY * .22;
    if (beard) beard.rotation.x = (Math.sin(t * 9) * .5 + .5) * .16 * P.talk * amp;
    mouth.scale.y = 1 + (Math.sin(t * 9) * .5 + .5) * 2.4 * P.talk * amp;
    // 눈 깜박임
    P.blinkAt -= dt; let ey = st.old ? .6 : 1.15; if (P.pose === 'sleep') ey = .12; else if (P.blinkAt < .12) ey *= .12; if (P.blinkAt < 0) P.blinkAt = 2.2 + Math.random() * 3.2;
    for (const e of eyes) e.scale.y = ey;
    if (bundle) bundle.rotation.z = sw * .05 * w;
  };
  P.setPose(opt.pose === 'walk' ? 'stand' : (opt.pose || 'stand'));
  return P;
}

// 묶은 보따리: 쪽빛 보자기에 붉은 매듭.
export function makeBundleMesh(color = 0x2f4468, knot = 0xb5493a) {
  const g = new THREE.Group();
  g.add(jitter(sc(ball(.2, color, 1), 1.12, .86, .9), .012, 3));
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
