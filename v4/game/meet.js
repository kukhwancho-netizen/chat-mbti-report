// 세계를 떠나기 전에 그 나이의 나를 한 번 만난다. 그 세계에서 마지막으로 고른 답(그 고장에서 생긴 것이 나온 답)만 보고, 그 답에 딸린 몸짓과 말 한 벌을 보인다.
// - 읽는 것은 기록의 장면 id와 답 id뿐이다. 점수, 축, 깃발, 사주 값은 받지도 고치지도 않는다. 회차는 어느 쪽에서 나오는지(좌우)만 고른다.
// - 같은 기록과 회차면 늘 같은 만남이다. 그 세계에서 고른 것이 없거나 그 답의 글(meet-text.js의 MEET_LINES)이 없으면 만남도 없다(null).
// - 그림 차림은 세계마다 meet-<세계>.js 한 장이다. 칸의 뜻:
//   self   { age 만나는 나의 나이(63부터 백발), size 몸 크기, pose 'sit'|'sleep', calm: true면 숨거나 뛰지 않고 처음부터 제자리에 있다 }
//   sets   '장면:답' → [소품 이름(props-<세계>.js), 소품 크기, 몸짓, 더 할 것]. 없는 답은 소품 없이 나란히 앉는다
//          더 할 것: dx·dz 소품이 만나는 나에게서 떨어진 자리(가운데 쪽이 +), kz 만나는 나의 앞뒤 자리, on 앉은 높이, by 곁에 있는 이(역할), two 소품을 하나 더,
//          hop 이따금 폴짝, from [x, z] 처음 숨어 있던 자리, bare: 1이면 hide를 세우지 않는다, pose·calm은 self보다 앞선다(pose: null이면 선 자세)
//   hide   { thing 소품 이름, at [x, z] } 숨어 있던 것
//   door   뒤에 열려 있는 문: 비우면 다음 세계의 문(마지막 세계는 door.js의 last, 없으면 first), null이면 없음, 세계 id나 makeDoor의 look도 된다. doorAt [x, y, z]
//   where  글자 화면에서 몸짓 글을 말하는 자리의 이름. 비우면 세계의 이름
//   eye    ({ eye, z0, portrait, THREE, tele }) => eye  보는 눈을 바꿀 때
//   build  ({ J, st, m, kid, f, x, z0, S, add, thing, THREE }) => {}  물에 비친 모습처럼 더 세울 것이 있을 때. m.choiceId로 답마다 다르게 한다
import { THREE, lerp, ease } from './kit.js';
import { keepFor } from './keeps.js';
import { side } from './round.js';
import { PEN, tele } from './pen.js';
import * as TEXT from './meet-text.js';
import { STORY } from './story.js';
import { REGIONS } from '../engine/scenes.js';
import market from './meet-forest.js';
import bridge from './meet-bridge.js';
import inn from './meet-inn.js';
import stairs from './meet-stairs.js';
import ferry from './meet-ferry.js';
import flood from './meet-flood.js';
import starpass from './meet-starpass.js';

export const MEETINGS = { market, bridge, inn, stairs, ferry, flood, starpass };
const ORDER = REGIONS.map((r) => r.id), PLACE = Object.fromEntries(REGIONS.map((r) => [r.id, r.place]));
/** 세계마다의 머리글 { who 말풍선의 이름, open 다가갈 때의 한 줄, found 알아볼 때의 한마디 }. 숲은 MEET, 나머지는 MEET_HEADS[세계] */
export const headOf = (region) => (region === 'market' ? TEXT.MEET : (TEXT.MEET_HEADS || {})[region]) || { who: '나', open: '', found: '' };
/** 기록과 회차와 세계 → 만남 하나 또는 null */
export function meetOf(history, round = 0, region = 'market') {
  const k = MEETINGS[region] && keepFor(history, region), row = k && TEXT.MEET_LINES[k.sceneId], hit = row && Object.hasOwn(row, k.choiceId) ? row[k.choiceId] : null; if (!hit) return null;
  const key = `${k.sceneId}:${k.choiceId}`, W = MEETINGS[region], set = W.sets[key];
  return { key, region, age: W.self.age, who: headOf(region).who, thing: (set && set[0]) || null, sceneId: k.sceneId, choiceId: k.choiceId, line: hit[0], say: hit[1], flip: side(round, 'meet:' + region) % 2 ? 1 : -1 };
}
/** 지금 만날 차례인가. met은 이번 여정에서 이미 만난 것의 key 모음(되돌리기 뒤에 같은 만남이 또 나오지 않게) */
export const meetNow = (region, history, round, { again = false, met } = {}) => { if (again) return null; const m = meetOf(history, round, region); return m && !(met && met.has(m.key)) ? m : null; };
/**
 * 이번 판에서 만난 나들. 걸은 차례대로 한 세계에 하나이고, 끝 장면이 쓴다: selvesOf(app.session.history, app.round, app.met).
 * 어디에도 굳혀 두지 않고 볼 때마다 다시 셈한다. 만난 것의 key 모음(app.met)은 이 창의 메모리에만 있다. met을 비우면 글이 있는 세계를 모두 만난 것으로 본다(본보기 화면용).
 */
export const selvesOf = (history, round = 0, met = null) => ORDER.map((r) => meetOf(history, round, r)).filter((m) => m && (!met || met.has(m.key)));
export const MEET_SETS = Object.freeze(Object.keys(market.sets));

const PLAIN = [null, 1, 'wait', {}]; // 차림이 아직 없는 답
/** 3D 무대의 만남. 다 보거나 넘기면 돌아온다. session은 읽기만 한다 */
export async function playMeet(J, m, { hero, npc, makeDoor, thingOf, doorLook }) {
  const { app, ui, stage: st } = J, W = MEETINGS[m.region], H = headOf(m.region), R = STORY.regions[m.region], T = st.tweens, P0 = st.portrait, f = m.flip, [kind, size, act, o] = W.sets[m.key] || PLAIN, calm = o.calm ?? W.self.calm ?? false, pose = (o.pose === undefined ? W.self.pose : o.pose) || null;
  const b = st.buildScene({ id: 'meet', region: m.region, place: PLACE[m.region], time: 'noon', weather: 'clear', cast: [], props: [], choices: [], meet: m }, { ...app.session.state, weather: 'clear' }, { age: R.age, seed: app.seed + 17 }), S = b.S, z0 = S.center_near.z - .2, pl = st.player;
  const x = f * .36, at = (dx, dz) => [x - f * dx, z0 + dz], add = (g, dx, dz, k = size) => { if (!g) return null; const [px, pz] = at(dx, dz); g.position.set(px, 0, pz); g.scale.setScalar(k); st.world.add(g); g.userData.noBlock = true; g.traverse((q) => { q.userData.noBlock = true; if (q.userData.tick) st.tickers.push(q.userData.tick); }); return g; }, thing = (k) => thingOf(m.region, k);
  // 뒤에 다음 문이 조금 열려 있다
  if (W.door !== null) { const next = W.door || ORDER[ORDER.indexOf(m.region) + 1] || 'last', [ox, oy, oz] = W.doorAt || [-.5, .02, -3.0], door = makeDoor({ look: typeof next === 'string' ? doorLook(next) : next }); door.position.set(f * ox, oy, z0 + oz); door.rotation.y = f * .12; door.userData.open(.42); st.world.add(door); }
  if (kind) { const dx = o.dx ?? .52, dz = o.dz ?? .36; add(thing(kind), dx, dz); if (o.two) add(thing(kind), .82, -.62); }
  const hid = W.hide && !o.bare && !calm ? thing(W.hide.thing) : null; if (hid) { hid.position.set(f * W.hide.at[0], 0, z0 + W.hide.at[1]); hid.rotation.y = f; hid.userData.noBlock = true; st.world.add(hid); } // 숨어 있던 것
  // 만나는 나: 같은 동물, 같은 색, 그 나이의 몸
  const kid = hero({ age: W.self.age }), K = W.self.size ?? 1; kid.root.scale.multiplyScalar(K); st.addActor(kid); const kx = x, kz = z0 + (o.kz || 0), up = o.on ? o.on * size : 0; if (pose) kid.setPose(pose);
  if (o.by) { const a = npc(o.by, { pose: 'sit' }); a.root.position.set(x + f * (o.by === 'child' ? .5 : .62), 0, z0 - .32); if (o.by !== 'child') a.root.scale.multiplyScalar(1.15); st.addActor(a); a.face(-f * .3, z0 + 3); a.lookAt(new THREE.Vector3(x, .5, z0)); }
  const turned = () => { if (PEN.on) { kid.face(kx - f * .7, z0 + 2.2); if (pose !== 'sleep') kid.lookAt(pl.root.position.clone().add(new THREE.Vector3(0, .7, 1.2))); } else { kid.face(-f * .55, z0 + 1.3); if (pose !== 'sleep') kid.lookAt(pl.root.position.clone().setY(.9)); } };
  if (calm) { kid.root.position.set(kx, up, kz); kid.setAct(act); } else { if (o.from) kid.root.position.set(x + f * o.from[0], 0, z0 + o.from[1]); else kid.root.position.set(f * .66, 0, z0 - 1.5); kid.setAct('hide'); kid.face(-f * .3, z0 + 3); } // 처음에는 뒤쪽에 웅크리고 있다
  pl.root.position.set(-f * .8, 0, z0 + 2.6); if (calm) turned(); st.companions.forEach((c, i) => { c.root.position.set(-f * (1.0 + i * .55), 0, z0 - .9 - i * .4); c.face(x, z0); });
  for (const [a, sx] of [[pl, -f], [kid, f]]) a.tailTo && a.tailTo(sx); // 꼬리가 둘 사이의 그릇에서 솟은 것처럼 보이지 않게 바깥으로 돌린다
  if (W.build) W.build({ J, st, m, kid, f, x, z0, S, add, thing, THREE });
  let eye = { pos: new THREE.Vector3(0, 1.45, z0 + (P0 ? 5.5 : 6.2)), look: new THREE.Vector3(0, P0 ? .98 : .8, z0 - .6), fov: P0 ? 50 : 34 }; if (PEN.on) { eye.fov = P0 ? 40 : 30; eye.look.set(0, P0 ? 1.12 : 1.0, z0 - .3); eye.pos.set(0, 1.5, z0 + (P0 ? 6.4 : 6.6)); Object.assign(eye, tele(eye, 2)); } if (W.eye) eye = W.eye({ eye, z0, portrait: P0, THREE, tele }) || eye; st.setCam({ ...eye, pos: eye.pos.clone().add(new THREE.Vector3(0, .5, 1.1)) }); st.baseRig = eye;
  // 넘기기: 머리 줄의 「건너뛰기」나 두 번 빠르게 누르기. 한 번 누르면 다음 줄로 간다
  let leave; const gone = new Promise((r) => { leave = () => r('skip'); }); let last = 0; const twice = (e) => { if (e.target && e.target.closest && e.target.closest('.hud,.sheet,.sheet-bg')) return; const n = performance.now(); if (n - last < 380) leave(); last = n; }; addEventListener('pointerdown', twice);
  ui.setHud(app.hudItems({ skip: leave })); app.mark && app.mark('meet:' + m.key); app.meet = { key: m.key, region: m.region, beat: 0 };
  const toKid = () => { if (PEN.on) { pl.face(0, z0 + 2.0); pl.lookAt(kid.root.position.clone().add(new THREE.Vector3(0, .5, 1.3))); } else { pl.face(x, z0 + .8); pl.lookAt(kid.root.position.clone().setY(.5)); } }; // 펜 선 그림에서는 둘 다 이쪽으로 비스듬히 앉아 얼굴이 보인다
  const beat = async (fn) => { const r = await Promise.race([Promise.resolve(fn()), gone]); if (r === 'skip') return true; app.meet.beat++; return false; };
  try {
    ui.fade(false); st.camTo(eye, st.reduced ? 0 : 1.4, ease.io); pl.walkTo(-f * .72, z0 + .15, { speed: 1.7 }).then(() => { toKid(); });
    if (await beat(() => (H.open ? ui.captionWait(H.open, 2200) : ui.sleep(900)))) return 'skip';
    // 찾았다: 폴짝 나와 제자리로 온다. 어느 답이든 똑같이 반긴다
    if (!calm) { kid.setAct(null); kid.hop(1); } if (pose !== 'sleep') kid.feel('smile', 2.2); app.audio.chime(5);
    if (await beat(async () => { const line = `${H.found} ${m.line}`.trim(), told = line ? ui.captionWait(line, 1900) : ui.sleep(1200); if (!calm) { await kid.walkTo(kx, kz, { speed: 1.7 }); if (up) await T.run(.25, (t) => { kid.root.position.y = lerp(0, up, ease.out(t)) + Math.sin(t * Math.PI) * .15; }); if (up) kid.root.position.y = up; turned(); kid.setAct(act); if (pose) kid.setPose(pose); if (o.hop) hops(kid, st); } pl.feel('smile', 2.2); toKid(); await told; })) return 'skip';
    ui.caption(''); if (pose !== 'sleep') { kid.wave = 1; setTimeout(() => { kid.wave = 0; }, 1300); }
    if (m.say && await beat(() => ui.say(m.say, { who: H.who, actor: kid }))) return 'skip';
    ui.hush(); if (!calm) { kid.hop(.8); pl.hop(.6); } await ui.sleep(ui.fast ? 0 : 350); return 'ok';
  } finally { removeEventListener('pointerdown', twice); }
}
const hops = (kid, st) => { let n = 0; st.tickers.push((t) => { const k = Math.floor(t / 1.5); if (k !== n) { n = k; kid.hop(.9); } }); };
