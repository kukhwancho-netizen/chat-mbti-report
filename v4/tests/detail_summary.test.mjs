// 열여섯 유형의 「자세히」 목록: 어느 두 칸도 한 줄 요약이 같지 않다(아직 비워 둔 자리는 빼고)
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../engine/persona.js';
import { personaDetails } from '../engine/persona-details.js';
import { sixteen } from './types16.mjs';

test('열여섯 유형: 성향 자세히의 한 줄 요약이 서로 다르다', () => {
  let types = 0;
  for (const t of Object.values(sixteen())) {
    const r = t.persona || t.result || P.result(t.session), g = personaDetails(r), said = g.map((x) => x.summary).filter((x) => x !== '아직 비워 둔 자리'); types++;
    assert.equal(new Set(said).size, said.length, `${r.type}: ${said.filter((x, i) => said.indexOf(x) !== i).join(' / ')}`);
    for (const id of ['gift', 'trip', 'grow']) { const x = g.find((y) => y.id === id); assert.match(x.summary, /[.?!]$/, `${r.type} ${id} ${x.summary}`); assert.ok(x.summary.length <= 90, x.summary); }
  }
  assert.equal(types, 16);
});
