// 결과의 눈금 셋(네 글자 그림, 갈래 눈금, 엽서의 다섯 칸)이 열여섯 유형 모두에서 같은 방향을 가리키고, 화면 낭독 글도 같은 쪽을 말한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sixteen } from './types16.mjs';
import * as P from '../engine/persona.js';
import { range, scaleRow } from '../game/result.js';
import { scaleRow as cardRow } from '../game/card-front.js';

const AX = { EI: ['I', 'E'], SN: ['N', 'S'], TF: ['F', 'T'], JP: ['P', 'J'] }; // [빼기, 더하기]
const num = (h, re) => +h.match(re)[1], label = (h) => h.match(/aria-label="([^"]*)"/)[1];

test('열여섯 유형: 점은 그 글자의 이름표 쪽에 있고, 낭독 글도 그 글자를 말한다', () => {
  const all = sixteen(), seen = new Set(); let rows = 0;
  for (const t of Object.values(all)) {
    const r = t.persona || t.result || P.result(t.session); seen.add(r.type);
    for (const l of r.letters) {
      if (!l.letter || l.letter === '?' || l.tier === 'open') continue;
      const v = r.axes[l.dim], [lo, hi] = AX[l.dim], plus = l.letter === hi, h = range(v, lo, hi), g = scaleRow({ ...v, name: 'x', minus: lo, plus: hi, tier: l.tier }), c = cardRow({ name: 'x', minus: lo, plus: hi, state: plus ? (l.tier === 'clear' ? 4 : 2) : (l.tier === 'clear' ? 3 : 1) });
      const at = num(h, /class="dot" style="left:([\d.]+)%/), dot = num(g, /class="sc-dot" style="left:([\d.]+)%/);
      assert.equal(at, dot); assert.ok(plus ? at > 50 : at < 50, `${r.type} ${l.dim} ${at}`);
      assert.match(h, new RegExp(`<div class="ends"><span>${lo}</span>.*<span>${hi}</span></div>`)); assert.ok(label(h).startsWith(`${l.letter},`), label(h));
      assert.ok(label(g).startsWith(`x: ${l.letter},`), label(g)); assert.ok(label(c).startsWith(`x: ${l.letter},`), label(c));
      const cells = [...c.matchAll(/<i( class="on")?><\/i>/g)].map((m) => !!m[1]); const on = cells.indexOf(true); assert.equal(cells.length, 5); assert.equal(cells.filter(Boolean).length, 1); assert.ok(plus ? on > 2 : on < 2);
      assert.ok(num(h, /class="band" style="left:([\d.]+)%/) <= at); rows++;
    }
  }
  assert.equal(seen.size, 16); assert.ok(rows >= 48, String(rows));
});

test('결과 화면은 두 그림 모두 빼기 쪽 이름을 왼쪽에 넣는다. 공유 그림에는 좌우 눈금이 없다', () => {
  const s = readFileSync(new URL('../game/result.js', import.meta.url), 'utf8');
  assert.match(s, /range\(v, `\$\{AXIS\[k\]\[0\]\} \$\{AXIS\[k\]\[2\]\}`, `\$\{AXIS\[k\]\[1\]\} \$\{AXIS\[k\]\[3\]\}`\)/); assert.match(s, /range\(v, \(v && v\.minus\) \|\| TRAIT\[k\]\[1\], \(v && v\.plus\) \|\| TRAIT\[k\]\[2\]\)/);
  const draw = s.slice(s.indexOf('function drawShare')); assert.ok(draw.length > 200 && !/lean\b|pct\(|range\(/.test(draw.slice(0, draw.indexOf('\n}\n') + 1 || undefined)));
});
