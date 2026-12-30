// 고른 그림(펜 선·묽은 수채·깊은 밤)은 보이는 것만 바꾼다: 밤을 가르는 셈, 기본값, 그리고 점수·길·만남·글·엽서가 그림을 모른다는 것
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DRAWS, DRAW_BASE, PEN, setDraw, onDraw, nightOf, drawValues, bendY, skyPigments, INKU } from '../game/pen.js';
import { TINTS, tintOf } from '../game/tints.js';
import * as THREE from '../vendor/three-0.170.0.module.min.js';

const V4 = new URL('../', import.meta.url), read = (p) => readFileSync(new URL(p, V4), 'utf8');
test('그림은 셋이고 기본은 묽은 수채다', () => {
  assert.deepEqual(DRAWS.map((d) => d.name), ['펜 선', '묽은 수채', '깊은 밤']); assert.equal(DRAW_BASE, 'wash'); assert.equal(PEN.draw, 'wash'); assert.equal(DRAWS.filter((d) => d.base).length, 1); });
test('모르는 이름은 받지 않고, 같은 것을 다시 골라도 알리지 않는다', () => {
  const heard = [], off = onDraw((d) => heard.push(d)); setDraw('파스텔'); setDraw('wash'); assert.deepEqual(heard, []); setDraw('night'); setDraw('line'); assert.deepEqual(heard, ['night', 'line']); off(); setDraw('wash'); assert.equal(heard.length, 2); assert.equal(PEN.draw, 'wash'); });
test('묽은 수채는 밤에만 짙고, 펜 선은 언제나 흰 종이, 깊은 밤은 언제나 짙다', () => {
  for (const n of [0, .4, 1]) { assert.deepEqual(drawValues('line', n), { wet: 0, dark: 0 }); assert.deepEqual(drawValues('night', n), { wet: 1, dark: 1 }); assert.deepEqual(drawValues('wash', n), { wet: 1, dark: n }); } });
test('첫 장면은 밤, 숲은 낮으로 읽힌다', () => {
  assert.ok(nightOf(tintOf('yard')) > .95); assert.equal(nightOf(tintOf('market')), 0); assert.equal(nightOf(tintOf('dawn')), 0); for (const k of Object.keys(TINTS)) { const n = nightOf(tintOf(k)); assert.ok(n >= 0 && n <= 1, k); } });
test('하늘 물감에 분홍과 살구가 없다', () => {
  for (const k of Object.keys(TINTS)) { skyPigments(tintOf(k)); for (const u of ['uSkyD', 'uSkyN', 'uSkyM']) { const h = INKU[u].value.getHSL({}, THREE.SRGBColorSpace); assert.ok(h.s < .45, `${k} ${u} 너무 진하다`); assert.ok(h.h > .1 && h.h < .72, `${k} ${u} 분홍·살구 쪽 ${h.h}`); } } });
test('땅은 가운데가 높고 둥글게 휜다', () => { assert.ok(Math.abs(bendY(0, 0)) === 0); assert.ok(bendY(3, 0) < 0 && bendY(6, 0) < bendY(3, 0)); });
test('점수·길·만남·글·엽서는 고른 그림을 모른다', () => {
  const eng = readdirSync(new URL('engine/', V4)).filter((f) => /\.(m?js)$/.test(f)).map((f) => 'engine/' + f), blind = [...eng, 'game/round.js', 'game/engines.js', 'game/meet-text.js', 'game/keeps.js', 'game/keeps-text.js', 'game/layers.js', 'game/note.js', 'game/share.js', 'game/hash.js', 'game/save.js', 'game/labels.js'];
  assert.ok(eng.length > 3); for (const f of blind) { const s = read(f); assert.ok(!/pen\.js|draw\.js|PEN\.draw|setDraw/.test(s), `${f}가 고른 그림을 본다`); } });
test('고른 그림을 기기나 주소에 남기는 줄이 없다', () => { for (const f of ['game/pen.js', 'game/draw.js']) assert.ok(!/localStorage|sessionStorage|indexedDB|document\.cookie|history\.|location\.(hash|href|replace)|fetch\(/.test(read(f)), f); });
