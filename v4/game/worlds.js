// 세계 id → 그 세계의 무대와 소품. 숲 말고는 세계마다 파일이 셋이다: places-<세계>.js, props-<세계>.js, meet-<세계>.js(만남의 차림. meet.js가 부른다).
// 세계를 만드는 사람은 제 파일 셋만 고친다. 이 표는 고치지 않아도 된다. 아직 비어 있는 세계는 예전 모습 그대로 나온다.
import { THREE } from './kit.js';
import { TINTS, tintOf } from './tints.js';
import { PEN } from './pen.js';
import { DOORS } from './door.js';
import { forest } from './places-forest.js';
import { forestPen } from './places-pen.js';
import { forestProp, forestThing } from './props-forest.js';
import * as bridge from './places-bridge.js'; import * as bridgeP from './props-bridge.js';
import * as inn from './places-inn.js'; import * as innP from './props-inn.js';
import * as stairs from './places-stairs.js'; import * as stairsP from './props-stairs.js';
import * as ferry from './places-ferry.js'; import * as ferryP from './props-ferry.js';
import * as flood from './places-flood.js'; import * as floodP from './props-flood.js';
import * as starpass from './places-starpass.js'; import * as starpassP from './props-starpass.js';

// place: 장면 자료(engine/scenes.js)의 place 이름
export const WORLDS = {
  market: { place: 'market', stage: PEN.on ? forestPen : forest, prop: forestProp, thing: forestThing }, // 숲은 먼저 지어서 제 고리를 스스로 건다
  bridge: { place: 'bridge', ...bridge, props: bridgeP }, inn: { place: 'inn', ...inn, props: innP },
  stairs: { place: 'stone_stairs', ...stairs, props: stairsP }, ferry: { place: 'ferry', ...ferry, props: ferryP },
  flood: { place: 'flood_village', ...flood, props: floodP }, starpass: { place: 'star_pass', ...starpass, props: starpassP },
};
for (const [id, W] of Object.entries(WORLDS)) if (W.TINT) Object.assign(TINTS[id], W.TINT);

// 크기를 안쪽에 준다(바깥 크기는 무대가 쓴다). 메시 하나로 지은 소품은 묶음에 넣어서 준다
const wrap = (g, k) => { if (k === 1) return g; if (g.isMesh) { const o = new THREE.Group(); o.userData = { ...g.userData }; g.userData = { noBlock: g.userData.noBlock }; g.scale.multiplyScalar(k); g.position.multiplyScalar(k); o.add(g); return o; } const s = new THREE.Group(); s.add(...g.children); s.scale.setScalar(k); g.add(s); return g; };
/** 모습 이름으로 하나 짓는다(만남에서 쓴다). 없는 이름이면 null */
export function thingOf(region, name) { const W = WORLDS[region]; if (!W || !name) return null; if (W.thing) return W.thing(name); const f = W.props.PROPS[name]; if (!f) return null; const g = f(); g.userData.world = name; return g; }
/** 장면의 소품 하나. 이 세계에 따로 없는 것이면 null(부르는 쪽이 원래 소품을 쓴다) */
export function propOf(region, sceneId, p) {
  const W = WORLDS[region]; if (!W) return null; if (W.prop) return W.prop(sceneId, p);
  const row = W.props.BY_ID[sceneId], hit = row ? row[p.id] : W.props.BY_KIND[p.kind], [name, k = 1] = Array.isArray(hit) ? hit : [hit], g0 = thingOf(region, name); if (!g0) return null;
  const g = wrap(g0, k); g.userData.kind = p.kind; g.traverse((o) => { if (o.isMesh && o.castShadow !== false && !o.material.transparent) o.castShadow = true; }); return g;
}
/** 그 세계로 들어오는 문의 모습(door.js의 makeDoor에 넘길 look) */
export const doorLook = (region) => { const W = WORLDS[region], D = W && W.props && W.props.DOOR; return D ? { ...DOORS[region], ...D } : region; };

/** 회상 우물과 쉬는 자리도 그 세계의 물감으로: 무대 파일이 well(c)·rest(c)를 내면 그것을 쓰고, 없으면 null(함께 쓰는 모습) */
export const ownStage = (c, kind) => { const W = WORLDS[c.spec && c.spec.region]; return (PEN.on && W && W[kind]) || null; };
/** place 이름 → 무대 짓는 함수. 지어 둔 세계만 들어 있다(places-bright.js가 제 표 위에 덮는다) */
export function worldStages() {
  const out = {};
  for (const [id, W] of Object.entries(WORLDS)) { if (!W.stage) continue;
    out[W.place] = W.prop ? W.stage : (c) => { c.hooks.world = id; c.hooks.mood = tintOf(id); c.hooks.prop = (p) => propOf(id, (c.spec && c.spec.id) || '', p); return W.stage(c); }; }
  return out;
}
