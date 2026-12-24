// 끝 장면(room.js, places-room.js): 이름 두 쪽, 방의 자리, 굳히기
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from '../game/kit.js';
import { nameHtml, toldOf, freeze, keepsake } from '../game/room.js';
import { SEATS } from '../game/places-room.js';
import { FINE } from '../game/animals-pen.js';
import { hero } from '../game/cast.js';
import { MEETINGS } from '../game/meet.js';
import { BRIGHT } from '../game/places-bright.js';
import { REGIONS } from '../engine/scenes.js';
import { CARRY, GAIT } from '../engine/fusion.js';

// 빛무리의 그림판만 흉내 낸다(그리는 것은 재지 않는다)
const pen = new Proxy({}, { get: (t, k) => t[k] ?? (() => pen), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
const text = (h) => h.replace(/ ?<br>/g, ' ').replace(/<[^>]+>/g, '');
const half = (h, c) => [...h.matchAll(new RegExp(`<span class="${c}">([^<]*)</span>`, 'g'))].map((m) => m[1]).join(' ');
const tris = (root) => { let n = 0; root.traverseVisible((o) => { if (o.isMesh) n += Math.floor(Math.min(o.geometry.attributes.position.count, o.geometry.drawRange.count) / 3); }); return n; };

test('이름은 앞쪽과 뒤쪽으로 빠짐없이 갈리고, 이름을 못 지은 판은 모두 앞쪽이다', () => {
  for (const f of Object.values(CARRY)) for (const b of Object.values(GAIT).flat()) { const h = nameHtml(`${f} ${b}`, f); assert.equal(text(h), `${f} ${b}`); assert.equal(half(h, 'nf'), f); assert.equal(half(h, 'nb'), b); }
  const h = nameHtml('길 위의 여행자', '도끼 메고'); assert.equal(half(h, 'nb'), ''); assert.equal(text(h), '길 위의 여행자');
  assert.ok(!/<b>/.test(nameHtml('<b>가</b> 나', '다')));
});

test('방: 일곱 세계의 나가 앉을 자리가 있고, 자막은 셋까지만 낸다', () => {
  assert.deepEqual(Object.keys(SEATS).sort(), REGIONS.map((r) => r.id).sort()); assert.ok(BRIGHT.my_room && BRIGHT.dawn_pass);
  for (let n = 0; n <= 7; n++) { const list = Array.from({ length: n }, (_, i) => i), t = toldOf(list); assert.equal(t.length, Math.min(3, n)); assert.equal(new Set(t).size, t.length); if (n) assert.equal(t[0], 0); }
});

test('방: 어느 답을 골랐든 손에 들 만한 크기의 물건이 하나 있다', () => {
  for (const [region, W] of Object.entries(MEETINGS)) for (const [key, set] of Object.entries(W.sets)) { const g = keepsake({ region, thing: set && set[0] }, .36); assert.ok(g, key); g.updateMatrixWorld(true);
    const b = new THREE.Box3(); g.traverse((o) => { if (o.isMesh) b.expandByObject(o); }); const s = b.getSize(new THREE.Vector3()); assert.ok(Math.max(s.x, s.y) <= .37 && b.min.y > -.01, `${key} ${s.x.toFixed(2)} ${s.y.toFixed(2)}`); }
});

test('굳히기: 세모 수와 겉의 방향이 그대로이고 그리는 덩어리가 줄며, 결을 성기게 지은 뒤에는 되돌린다', () => {
  const full = tris(hero({ age: 22 }).root); FINE.k = .5; const list = [hero({ age: 22 }), hero({ age: 80 })]; FINE.k = 1;
  assert.ok(tris(list[0].root) < full * .65); assert.equal(tris(hero({ age: 22 }).root), full);
  list[1].root.position.x = 2; list[1].root.scale.x *= -1; const before = list.reduce((s, a) => s + tris(a.root), 0), g = freeze(list.map((a) => a.root)); assert.equal(tris(g), before);
  let meshes = 0, bad = 0, all = 0; const a = new THREE.Vector3(), b = a.clone(), c = a.clone(), n = a.clone();
  g.traverse((o) => { if (!o.isMesh) return; meshes++; if (o.userData.outline) return; const P = o.geometry.attributes.position, N = o.geometry.attributes.normal; for (let i = 0; i + 2 < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1).sub(a); c.fromBufferAttribute(P, i + 2).sub(a); b.cross(c); if (b.lengthSq() < 1e-14) continue; n.fromBufferAttribute(N, i); all++; if (b.dot(n) < 0) bad++; } });
  assert.ok(meshes <= 14, `${meshes}덩어리`); assert.ok(bad / all < .03, `뒤집힌 겉 ${bad}/${all}`);
});
