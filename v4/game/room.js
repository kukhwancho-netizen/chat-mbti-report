// 끝 장면의 연기: 이름이 적힌 문에 이름이 켜지고(앞쪽은 타고난 것에서, 뒤쪽은 길에서 고른 것에서), 문을 열면 길에서 만난 나들이 먼저 와 있는 내 방이다.
// 무대는 places-room.js, 글은 story.js의 ROOM. 읽는 것은 고른 장면과 답의 id뿐이고 아무것도 고치거나 남기지 않는다.
import { THREE, lerp, ease } from './kit.js';
import { hero } from './cast.js';
import { STORY, ROOM } from './story.js';
import { twoLines } from './labels.js';
import { softGlow } from './props-bright.js';
import { thingOf } from './worlds.js';
import { MEETINGS } from './meet.js';
import { coat } from './props-stairs.js';
import { SEATS, CHAIR, NAME_DOOR, doorEye, roomEye, pane, smallLamp } from './places-room.js';
import { FINE } from './animals-pen.js';
import { nameParts } from '../engine/fusion.js';
import { esc } from './ui.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** 이름의 낱말마다 앞쪽(nf)과 뒤쪽(nb)을 가른다. 두 줄로 끊는 자리는 결과 화면과 같다. 이름을 못 지은 판은 모두 앞쪽이다 */
export function nameHtml(title, front) {
  const n = String(title).startsWith(`${front} `) ? front.split(/\s+/).length : Infinity; let i = 0;
  return twoLines(title).map((l) => l.split(/\s+/).map((w) => `<span class="${i++ < n ? 'nf' : 'nb'}">${esc(w)}</span>`).join(' ')).join(' <br>');
}
export const frontOf = (app) => nameParts(app.saju, app.persona).front;
/** 방에서 내는 자막: 만난 나가 많으면 처음, 가운데, 끝 셋만 말하고 나머지는 그림으로 둔다 */
export const toldOf = (selves) => (selves.length <= 3 ? selves : [selves[0], selves[Math.floor(selves.length / 2)], selves.at(-1)]);

/** 문패와 이름 카드가 함께 켜진다. 앞쪽 반은 보따리에서 나온 빛 하나, 뒤쪽 반은 길에서 생긴 것마다 하나. 덜 걸은 판은 뒤쪽이 흐린 채 남는다 */
export async function lightName(J, card, { count, stopped }) {
  const { ui, stage: st, app } = J, plate = st.hooks && st.hooks.plate, pl = st.player;
  const glowUp = (i, k) => { if (!plate) return; plate[i].visible = true; plate[i].userData.halo.material.opacity = k; };
  const fly = async (i, n) => {
    if (!plate || ui.fast || st.reduced || n < 1) return;
    const to = plate[i].getWorldPosition(V(0, 0, 0)).add(V(i ? .4 : -.4, 0, .2)), from = pl.root.position.clone().add(V(0, .8, .3));
    await Promise.all(Array.from({ length: n }, async (_, k) => { const g = softGlow(0xffc766, .62, 1), a = from.clone().add(V((k - (n - 1) / 2) * .16, 0, 0)), m = a.clone().lerp(to, .5).add(V((k % 2 ? 1 : -1) * .5, 1.1, .5)); g.position.copy(a); g.visible = false; st.world.add(g); await ui.sleep(k * 110); g.visible = true; await st.tweens.run(.75, (t) => { const u = 1 - t; g.position.set(0, 0, 0).addScaledVector(a, u * u).addScaledVector(m, 2 * u * t).addScaledVector(to, t * t); }, ease.io); st.world.remove(g); }));
  };
  await fly(0, 1); card.classList.add('front'); glowUp(0, .8); app.audio.chime(3); await ui.sleep(700);
  if (stopped) { ui.hush(); return; }
  await fly(1, Math.min(7, count)); card.classList.add('back'); glowUp(1, .8); app.audio.chime(7); await ui.sleep(700);
}

/** 가만히 있는 것들을 재질마다 한 덩어리로 굳힌다. 자세를 잡은 뒤에 부른다. 투명한 것과 빛무리는 그대로 옮긴다 */
export function freeze(roots) {
  const out = new THREE.Group(), sets = new Map(), keep = [], nm = new THREE.Matrix3(), v = V(0, 0, 0);
  for (const r of roots) { r.updateMatrixWorld(true); r.traverseVisible((o) => {
    if (o.isSprite) { keep.push(o); return; } if (!o.isMesh) return; if (Array.isArray(o.material) || o.material.transparent) { keep.push(o); return; }
    const g = o.geometry, names = Object.keys(g.attributes).sort().filter((n) => n !== 'uv'), id = [o.material.uuid, o.receiveShadow, names.map((n) => n + g.attributes[n].itemSize)].join('|'); if (!sets.has(id)) sets.set(id, { o, names, list: [] }); sets.get(id).list.push(o); }); }
  for (const { o: first, names, list } of sets.values()) {
    const data = Object.fromEntries(names.map((n) => [n, []])), size = Object.fromEntries(names.map((n) => [n, first.geometry.attributes[n].itemSize]));
    for (const o of list) { const g = o.geometry, M = o.matrixWorld, flip = M.determinant() < 0, ix = g.index, total = ix ? ix.count : g.attributes.position.count, a = Math.max(0, g.drawRange.start), b = Math.min(total, a + g.drawRange.count); nm.getNormalMatrix(M);
      for (let i = a; i + 2 < b; i += 3) for (const k of flip ? [0, 2, 1] : [0, 1, 2]) { const j = ix ? ix.getX(i + k) : i + k;
        for (const n of names) { const A = g.attributes[n]; if (n === 'position') { v.fromBufferAttribute(A, j).applyMatrix4(M); data[n].push(v.x, v.y, v.z); } else if (n === 'normal') { v.fromBufferAttribute(A, j).applyMatrix3(nm).normalize(); data[n].push(v.x, v.y, v.z); } else for (let c = 0; c < size[n]; c++) data[n].push(A.getComponent(j, c)); } } }
    const g = new THREE.BufferGeometry(); for (const n of names) g.setAttribute(n, new THREE.Float32BufferAttribute(data[n], size[n])); const m = new THREE.Mesh(g, first.material); m.castShadow = false; m.receiveShadow = first.receiveShadow; Object.assign(m.userData, { live: true, noBlock: true, outline: first.userData.outline }); out.add(m);
  }
  for (const o of keep) { o.userData.noBlock = true; out.attach(o); } for (const r of roots) r.removeFromParent(); return out;
}

const PLAIN = { market: 'acorn', bridge: 'little', inn: 'cup', stairs: 'tangerine', ferry: 'shell', flood: 'bell', starpass: 'newstar' }; // 물건 없이 몸짓만 있던 답이 들고 온 것
/** 그 답의 물건을 손에 들 만한 크기로 줄인다 */
export function keepsake(m, big = .4) { const g = thingOf(m.region, m.thing || PLAIN[m.region]); if (!g) return null; g.updateMatrixWorld(true); const b = new THREE.Box3(); g.traverse((o) => { if (o.isMesh) b.expandByObject(o); }); if (b.isEmpty()) return null; const s = b.getSize(V(0, 0, 0)), k = Math.min(1, big / Math.max(s.x, s.y, s.z * .7)), c = b.getCenter(V(0, 0, 0)), w = new THREE.Group(); g.position.set(-c.x * k, -b.min.y * k, -c.z * k); g.scale.setScalar(k); w.add(g); w.userData.w = s.x * k; return w; }

/** 만난 나 하나를 제 자리에 앉힌다. 돌려주는 roots는 굳혀도 되는 것들이다 */
function seat(st, m, live) {
  const P = SEATS[m.region], [x, y, z] = P.at, a = hero({ age: MEETINGS[m.region].self.age }), roots = [], R = a.root; R.position.set(x, y, z); R.scale.multiplyScalar(P.k);
  a.setPose(P.pose || 'sit'); a.face(CHAIR.x + (x - CHAIR.x) * .35, 6); if (P.pose !== 'sleep') a.lookAt(V(CHAIR.x + .5, 1.0, 3)); a.tailTo && a.tailTo(x < 0 ? -1 : 1);
  if (P.pose === 'sleep') { R.rotation.x = -.42; const c = coat(1); c.scale.set(1.0, .78, .95); c.position.set(x + .06, y + .05, z + .3); st.world.add(c); roots.push(c); }
  if (m.region === 'flood') a.setAct('make'); if (m.region === 'inn') { const l = smallLamp(); l.position.set(x + .38, y, z + .1); st.world.add(l); roots.push(l); } if (m.region === 'ferry') st.world.add(pane());
  const t = keepsake(m, m.region === 'ferry' ? .3 : .36); if (t) { const [dx, dy, dz] = P.thing || [0, 0, .3]; t.position.set(x + dx, y + dy, z + dz); st.world.add(t); roots.push(t); }
  if (live) st.addActor(a); else { st.world.add(R); for (let i = 0; i < 4; i++) { a.blinkAt = 9; a.update(1, 1.7 + x, true); } roots.push(R); } return { a, roots, m };
}

/** 방을 짓고 만난 나들을 앉힌다. 처음 나만 움직이고 나머지는 한 덩어리로 굳힌다(일곱이 모여도 그리는 횟수가 늘지 않게) */
export function buildRoom(J, selves) {
  const { app, stage: st } = J, b = st.buildScene({ place: 'my_room', time: 'night', weather: 'clear', cast: [], props: [], choices: [] }, { ...app.session.state, companions: [], items: [], weather: 'clear', time: 'night' }, { age: app.untilAge || 30, seed: app.seed + 23 });
  let all = []; /* 작게 앉은 이들은 결을 성기게 짓는다 */ try { FINE.k = .5; all = selves.map((m, i) => seat(st, m, i === 0)); } finally { FINE.k = 1; } if (all.length) st.world.add(freeze(all.flatMap((s) => s.roots)));
  const eye = roomEye(st.portrait); st.baseRig = eye; st.setCam(eye); return { b, eye, first: all[0] || null };
}
/** 빈 의자에 앉은 나 */
function sitDown(st) { const pl = st.player; pl.root.position.set(CHAIR.x, CHAIR.y + .04, CHAIR.z + .06); pl.face(CHAIR.x + .25, 6); pl.setPose('sit'); pl.lookAt(V(CHAIR.x, 1.1, 5)); }

/** 문을 열고 들어가 앉기까지. gone()이 참이면 곧장 앉은 모습으로 끝낸다 */
export async function enterRoom(J, selves, { elder, gone, rushAll }) {
  const { app, ui, stage: st } = J, T = st.tweens, door = st.hooks && st.hooks.door, pl = st.player; ui.setBar(null);
  if (!gone()) { await ui.say([ROOM.elder], { actor: elder }); ui.hush(); }
  if (!gone() && door) { const open = door.userData.open; elder.lookAt(V(NAME_DOOR.x, 1.4, NAME_DOOR.z)); const walk = pl.walkTo(NAME_DOOR.x + .1, NAME_DOOR.z + 1.5, { speed: 1.5 }); await ui.sleep(300); app.audio.chime(5); T.run(1.1, (t) => open(lerp(.012, 1, t)), ease.io); st.camTo(doorEye('door', st.portrait), 1.9, ease.io); await Promise.race([walk, ui.sleep(1800)]); }
  await ui.fade(true); ui.clear(); const { first } = buildRoom(J, selves), me = st.player;
  app.room = { selves: selves.map((m) => m.region), seated: false }; app.mark && app.mark('room');
  if (gone()) sitDown(st); else { me.root.position.set(1.9, 0, .75); me.face(CHAIR.x, CHAIR.z); }
  await ui.fade(false); const walkIn = gone() ? null : me.walkTo(1.3, .5, { speed: .9 }) /* 책상 밑의 어린 나를 가리지 않는 자리 */;
  const tell = async (t, ms = 2200) => { if (!gone() && t) await ui.captionWait(t, ms); };
  for (const t of ROOM.open) await tell(t); if (walkIn) { rushAll(gone()); await walkIn; rushAll(false); }
  if (selves.length) await tell(selves.length > 1 ? ROOM.many : ROOM.one, 1800);
  for (const m of toldOf(selves)) { if (m === selves[0] && first) first.a.feel('smile', 2); await tell(ROOM.selves[m.region].line, 1800); if (m === selves[0] && !gone()) { await ui.say([ROOM.selves[m.region].say], { who: '나', actor: first.a }); ui.hush(); } }
  await tell(ROOM.chair, 1500);
  if (!gone()) { const w = me.walkTo(CHAIR.x, CHAIR.z + .62, { speed: 1.2 }); await w; if (!gone()) { const p0 = me.root.position.clone(); me.face(CHAIR.x + .25, 6); await T.run(.45, (t) => { me.root.position.lerpVectors(p0, V(CHAIR.x, CHAIR.y + .04, CHAIR.z + .06), t); me.root.position.y += Math.sin(t * Math.PI) * .22; }, ease.io); } }
  sitDown(st); app.room.seated = true; if (!gone()) { me.feel('smile', 2.4); app.audio.chime(7); await tell(ROOM.sit, 2200); } ui.caption('');
}
