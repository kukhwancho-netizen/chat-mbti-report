// 숲을 떠나기 전에 어린 나를 한 번 만난다. 숲에서 마지막으로 고른 답(그 고장에서 생긴 것이 나온 답)만 보고, 그 답에 딸린 몸짓과 말 한 벌을 보인다.
// - 읽는 것은 기록의 장면 id와 답 id뿐이다. 점수, 축, 깃발, 사주 값은 받지도 고치지도 않는다. 회차는 어느 쪽에서 나오는지(좌우)만 고른다.
// - 같은 기록과 회차면 늘 같은 만남이다. 숲에서 고른 것이 없으면 만남도 없다(null).
import { THREE, lerp, ease } from './kit.js';
import { keepFor } from './keeps.js';
import { side } from './round.js';
import { PEN, tele } from './pen.js';
import { MEET, MEET_LINES } from './meet-text.js';
import { STORY } from './story.js';

export const MEET_REGION = 'market';
/** 기록과 회차 → 만남 하나 또는 null */
export function meetOf(history, round = 0) {
  const k = keepFor(history, MEET_REGION), row = k && MEET_LINES[k.sceneId], hit = row && Object.hasOwn(row, k.choiceId) ? row[k.choiceId] : null;
  return hit ? { key: `${k.sceneId}:${k.choiceId}`, sceneId: k.sceneId, choiceId: k.choiceId, line: hit[0], say: hit[1], flip: side(round, 'meet:' + MEET_REGION) % 2 ? 1 : -1 } : null;
}
/** 지금 만날 차례인가. met은 이번 여정에서 이미 만난 것의 key 모음(되돌리기 뒤에 같은 만남이 또 나오지 않게) */
export const meetNow = (region, history, round, { again = false, met } = {}) => { if (region !== MEET_REGION || again) return null; const m = meetOf(history, round); return m && !(met && met.has(m.key)) ? m : null; };

// 답마다의 자리: [소품, 소품 크기, 어린 나의 몸짓, 더 할 것]. on 앉은 높이, by 곁에 있는 이, dx·dz 소품이 어린 나에게서 떨어진 자리(가운데 쪽이 +)
const SET = {
  'market_tent:tent': ['hollow', 1.12, 'wait', { dx: 0, dz: -1.0, kz: -.42 }], 'market_tent:soup': ['bowls', 1, 'wait', {}], 'market_tent:watch': ['stool', 1, 'wait', { on: .3, dx: 0, dz: 0, two: 1 }],
  'market_lost:back': ['soup', 1.05, 'listen', { dx: -.62, dz: -.42 }], 'market_lost:alley': ['drift', .85, null, { dx: -.42, dz: -.3, hop: 1 }], 'market_lost:ask': [null, 1, 'share', { by: 'merchant' }],
  'market_drum:play': ['drum', .92, 'make', { dx: -.12, dz: .5 }], 'market_drum:listen': ['stool', 1, 'wait', { on: .3, dx: 0, dz: 0, by: 'musician' }], 'market_drum:request': ['acorn', 1.2, 'wait', { by: 'musician' }],
  'market_errands:order': ['note', 1.25, 'peek', {}], 'market_errands:smell': ['ricecake', 1.2, 'make', {}], 'market_errands:ask': ['note', 1.25, 'peek', { by: 'merchant' }],
  'market_strange:handle': ['rainboxlow', 1.0, 'make', {}], 'market_strange:hear': ['rainboxlow', 1.0, 'wait', { by: 'merchant' }], 'market_strange:guess': ['picture', 1.3, 'listen', {}],
  'market_coin:moon': ['moon', 1.15, 'share', {}], 'market_coin:taffy': ['candy', 1.2, 'make', {}], 'market_coin:save': ['pouch', 1.15, 'make', {}],
  'market_broken:tell': ['cracked', .8, 'make', { dx: .62 }], 'market_broken:hand': [null, 1, 'wait', { by: 'child' }], 'market_broken:sound': ['cracked', .95, 'listen', { dx: .6 }],
  'market_price:fair': ['chestnuts', .9, 'share', {}], 'market_price:reason': [null, 1, 'wait', { by: 'merchant' }], 'market_price:other': ['odd', .85, null, { hop: 1, dx: .5, dz: .1 }],
};
export const MEET_SETS = Object.freeze(Object.keys(SET));

/** 3D 무대의 만남. 다 보거나 넘기면 돌아온다. session은 읽기만 한다 */
export async function playMeet(J, m, { hero, npc, makeDoor, forestThing }) {
  const { app, ui, stage: st } = J, R = STORY.regions[MEET_REGION], T = st.tweens, P0 = st.portrait, f = m.flip, [kind, size, act, o] = SET[m.key];
  const b = st.buildScene({ id: 'meet', region: MEET_REGION, place: MEET_REGION, time: 'noon', weather: 'clear', cast: [], props: [], choices: [] }, { ...app.session.state, weather: 'clear' }, { age: R.age, seed: app.seed + 17 }), S = b.S, z0 = S.center_near.z - .2, pl = st.player;
  const x = f * .36, at = (dx, dz) => [x - f * dx, z0 + dz], add = (g, dx, dz) => { const [px, pz] = at(dx, dz); g.position.set(px, 0, pz); g.scale.setScalar(size); st.world.add(g); g.userData.noBlock = true; g.traverse((q) => { q.userData.noBlock = true; if (q.userData.tick) st.tickers.push(q.userData.tick); }); return g; };
  // 뒤에 둘째 문이 조금 열려 있다
  const door = makeDoor({ look: 'bridge' }); door.position.set(-f * .5, .02, z0 - 3.0); door.rotation.y = f * .12; door.userData.open(.42); st.world.add(door);
  if (kind) { const dx = o.dx ?? .52, dz = o.dz ?? .36, g = add(forestThing(kind), dx, dz); if (o.two) add(forestThing(kind), .82, -.62); }
  if (kind !== 'hollow') { const g = forestThing('hideout'); g.position.set(f * .98, 0, z0 - 1.15); g.rotation.y = f; g.userData.noBlock = true; st.world.add(g); } // 숨어 있던 버섯
  // 어린 나: 같은 동물, 같은 색, 더 어린 몸
  const kid = hero({ age: 4 }), K = .74; kid.root.scale.multiplyScalar(K); st.addActor(kid); const kx = x, kz = z0 + (o.kz || 0), up = o.on ? o.on * size : 0;
  if (o.by) { const a = npc(o.by, { pose: 'sit' }); a.root.position.set(x + f * (o.by === 'child' ? .5 : .62), 0, z0 - .32); if (o.by !== 'child') a.root.scale.multiplyScalar(1.15); st.addActor(a); a.face(-f * .3, z0 + 3); a.lookAt(new THREE.Vector3(x, .5, z0)); }
  if (kind === 'hollow') kid.root.position.set(x + f * .12, 0, z0 - .85); else kid.root.position.set(f * .66, 0, z0 - 1.5); kid.setAct('hide'); kid.face(-f * .3, z0 + 3); // 처음에는 뒤쪽에 웅크리고 있다
  for (const [a, sx] of [[pl, -f], [kid, f]]) a.tailTo && a.tailTo(sx); // 꼬리가 둘 사이의 그릇에서 솟은 것처럼 보이지 않게 바깥으로 돌린다
  pl.root.position.set(-f * .8, 0, z0 + 2.6); st.companions.forEach((c, i) => { c.root.position.set(-f * (1.0 + i * .55), 0, z0 - .9 - i * .4); c.face(x, z0); });
  const eye = { pos: new THREE.Vector3(0, 1.45, z0 + (P0 ? 5.5 : 6.2)), look: new THREE.Vector3(0, P0 ? .98 : .8, z0 - .6), fov: P0 ? 50 : 34 }; if (PEN.on) { eye.fov = P0 ? 40 : 30; eye.look.set(0, P0 ? 1.12 : 1.0, z0 - .3); eye.pos.set(0, 1.5, z0 + (P0 ? 6.4 : 6.6)); Object.assign(eye, tele(eye, 2)); } st.setCam({ ...eye, pos: eye.pos.clone().add(new THREE.Vector3(0, .5, 1.1)) }); st.baseRig = eye;
  // 넘기기: 머리 줄의 「건너뛰기」나 두 번 빠르게 누르기. 한 번 누르면 다음 줄로 간다
  let leave; const gone = new Promise((r) => { leave = () => r('skip'); }); let last = 0; const twice = (e) => { if (e.target && e.target.closest && e.target.closest('.hud,.sheet,.sheet-bg')) return; const n = performance.now(); if (n - last < 380) leave(); last = n; }; addEventListener('pointerdown', twice);
  ui.setHud(app.hudItems({ skip: leave })); app.mark && app.mark('meet:' + m.key); app.meet = { key: m.key, beat: 0 };
  const toKid = () => { if (PEN.on) { pl.face(0, z0 + 2.0); pl.lookAt(kid.root.position.clone().add(new THREE.Vector3(0, .5, 1.3))); } else { pl.face(x, z0 + .8); pl.lookAt(kid.root.position.clone().setY(.5)); } }; // 펜 선 그림에서는 둘 다 이쪽으로 비스듬히 앉아 얼굴이 보인다
  const beat = async (fn) => { const r = await Promise.race([Promise.resolve(fn()), gone]); if (r === 'skip') return true; app.meet.beat++; return false; };
  try {
    ui.fade(false); st.camTo(eye, st.reduced ? 0 : 1.4, ease.io); pl.walkTo(-f * .72, z0 + .15, { speed: 1.7 }).then(() => { toKid(); });
    if (await beat(() => ui.captionWait(MEET.open, 2200))) return 'skip';
    // 찾았다: 폴짝 나와 제자리로 온다. 어느 답이든 똑같이 반긴다
    kid.setAct(null); kid.hop(1); kid.feel('smile', 2.2); app.audio.chime(5);
    if (await beat(async () => { const told = ui.captionWait(`${MEET.found} ${m.line}`, 1900); await kid.walkTo(kx, kz, { speed: 1.7 }); if (up) await T.run(.25, (t) => { kid.root.position.y = lerp(0, up, ease.out(t)) + Math.sin(t * Math.PI) * .15; }); if (up) kid.root.position.y = up; if (PEN.on) { kid.face(kx - f * .7, z0 + 2.2); kid.lookAt(pl.root.position.clone().add(new THREE.Vector3(0, .7, 1.2))); } else { kid.face(-f * .55, z0 + 1.3); kid.lookAt(pl.root.position.clone().setY(.9)); } kid.setAct(act); if (o.hop) hops(kid, st); pl.feel('smile', 2.2); toKid(); await told; })) return 'skip';
    ui.caption(''); kid.wave = 1; setTimeout(() => { kid.wave = 0; }, 1300);
    if (await beat(() => ui.say(m.say, { who: MEET.who, actor: kid }))) return 'skip';
    ui.hush(); kid.hop(.8); pl.hop(.6); await ui.sleep(ui.fast ? 0 : 350); return 'ok';
  } finally { removeEventListener('pointerdown', twice); }
}
const hops = (kid, st) => { let n = 0; st.tickers.push((t) => { const k = Math.floor(t / 1.5); if (k !== n) { n = k; kid.hop(.9); } }); };
