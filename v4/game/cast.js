// 주인공과 만나는 이들을 짓는 곳은 여기 하나다. 무대·여정·들머리는 hero()와 npc()만 부른다.
// 고른 동물과 색(LOOK)은 얼려 둔 답(app.answers)과 따로 담는다. 사주 풀이나 성향 점수에는 쓰지 않고 겉모습에만 쓴다.
import { makeHero, makeNpc, heroName, kindName, NPC, ZODIAC, SPECIES } from './animals.js';
import { STEM_COLORS } from './look.js';
import { makeCharacter } from './people.js';
import { THREE } from './kit.js';
import { TRAVELER } from '../engine/scenes.js';

/** 눈에 보이는 몸의 크기. 숨겨 둔 봇짐과 바닥 그림자(비치는 것)는 세지 않는다. */
export function bodyBox(root) {
  const box = new THREE.Box3(), tmp = new THREE.Box3(); root.updateWorldMatrix(true, true);
  const walk = (o) => { if (!o.visible) return; if (o.isMesh && o.geometry && !(o.material && o.material.transparent)) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(tmp.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); } for (const c of o.children) walk(c); };
  walk(root); if (box.isEmpty()) box.setFromObject(root); return box;
}

export const LOOK = { animal: null, color: null };
const DEFAULT = { animal: 'rabbit', color: 'white' }; // 고르기 전에도 막히지 않게 쓰는 모습
export const COLORS = Object.keys(STEM_COLORS);
export { ZODIAC, SPECIES, STEM_COLORS, heroName, kindName };

/** 고른 모습을 담는다. 모르는 이름은 받지 않는다. null이면 비운다. */
export function setLook(l) {
  LOOK.animal = l && ZODIAC.includes(l.animal) ? l.animal : null; LOOK.color = l && LOOK.animal && STEM_COLORS[l.color] ? l.color : (LOOK.animal ? 'white' : null);
  return LOOK.animal ? { animal: LOOK.animal, color: LOOK.color } : null;
}
export const lookName = (l) => (l && l.animal ? heroName(l.animal, l.color || 'white') : TRAVELER);

// 여덟 글자에서 띠 동물을 읽는다: 땅의 글자가 동물, 하늘의 글자의 기운이 빛깔. 겉모습을 고르는 데만 쓴다.
const BRANCH = '子丑寅卯辰巳午未申酉戌亥', EL_COLOR = { wood: 'blue', fire: 'red', earth: 'yellow', metal: 'white', water: 'black' };
export function bornLooks(saju) {
  const out = [], P = (saju && saju.pillars) || {};
  for (const [k, tag] of [['year', '태어난 해'], ['month', '태어난 달']]) {
    const p = P[k], i = p ? BRANCH.indexOf(p.branch) : -1; if (i < 0) continue;
    const o = { animal: ZODIAC[i], color: EL_COLOR[p.element] || 'white', tag }; if (!out.some((x) => x.animal === o.animal && x.color === o.color)) out.push(o);
  }
  return out;
}

// 걷는 도중 누르면 바로 도착한다(rush). 새 몸은 걸음만 알기에 여기서 덧붙인다.
function rushable(P) {
  const up = P.update;
  P.update = (dt, t, still) => {
    if (P.rush && P.goal && P.hurry) P.hurry(); /* 새 몸은 네 발로 달려 바로 닿는다 */
    else if (P.rush && P.goal) { const g = P.goal, r = P.root.position, dx = g.x - r.x, dz = g.z - r.z, d = Math.hypot(dx, dz); if (d > g.stop + .03) { const k = (d - g.stop) / d; r.x += dx * k; r.z += dz * k; P.root.rotation.y = Math.atan2(dx, dz); } }
    return up(dt, t, still);
  };
  return P;
}

/** 동행이 설 옆자리: 주인공이 화면 한쪽에 있으면 가운데 쪽 옆에, 둘째는 그 바깥에 선다. 주인공 앞을 막지 않는다. */
export const sideOf = (x, i = 0) => (x > -.2 ? -1 : 1) * (.9 + i * .7);
// 앞에서 만난 이가 백발이 되어 다시 나오는 장면. 장면 자료의 역할은 그냥 「노인」이라, 여기서 처음 만났을 때의 동물로 바꾸고 old를 켠다.
// 별이 돋는 들판의 「백발 손님」은 달의 지붕 밑에서 우산을 받아 간 이(수달), 「묻는 이」와 서로 붙든 마을의 「지붕 이웃」은 스무 살 무렵의 그 사람(수달)이다.
const AGAIN = { 'star_umbrella:stranger': 'friend', 'star_question:mate': 'friend' };
/** 장면의 한 사람을 짓는다. 다시 나오는 이는 같은 동물의 백발로. */
export function castOf(sceneId, c) { const r = AGAIN[`${sceneId}:${c.id}`] || (c.role === 'elder' ? 'friend' : null); /* 길에서 사람 모습은 쓰지 않는다. 할아버지는 들머리와 고개에만 있다 */ const a = r ? npc(r, { pose: c.pose, old: true }) : npc(c.role, { pose: c.pose }); a.tag = r ? `${r}:old` : c.role; return a; }
/** 주인공. 고르기 전이면 기본 모습으로 짓는다. opt: { age, pose } */
export function hero(opt = {}) { return rushable(makeHero(LOOK.animal || DEFAULT.animal, LOOK.color || DEFAULT.color, opt)); }
/** 길에서 만나는 이. 표(NPC)에 없는 역할은 옛 모습(makeCharacter)으로 둔다. opt: { pose, old } */
export function npc(role, opt = {}) { return NPC[role] ? rushable(makeNpc(role, opt)) : makeCharacter(role, opt); }
