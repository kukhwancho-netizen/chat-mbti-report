// 열여섯 유형이 하나씩 나오는 판을 찾아 JSON으로 내놓는다(화면 시험 game_e2e.py --only types가 쓴다). 네 갈래가 모두 읽힌 판만 고른다.
import * as P from '../engine/persona.js';
import { PLANS } from '../engine/scenes.js';
import { resultCards } from '../engine/persona-cards.js';
import { notePicks, packNote, readNote, noteCards } from '../engine/persona-cards-note.js';
import { play } from './persona.sim.mjs';
export function sixteen() {
  const engine = P.createEngine(), found = new Map();
  for (let i = 0; i < 3000 && found.size < 16; i++) {
    const s = play(engine, { plan: PLANS.full, who: 'clear', how: 'near', i, salt: 16 }).s, r = engine.result(s), type = Object.values(r.axes).map((a) => (a.lean > 0 ? a.plus : a.minus)).join('');
    if (found.has(type) || Object.values(r.axes).some((a) => a.tier === 'open')) continue;
    const picks = notePicks(resultCards(r), r), back = picks && readNote(packNote(picks)), note = back && back.ok ? noteCards(back.picks) : null;
    found.set(type, { type, session: s, axes: Object.fromEntries(Object.entries(r.axes).map(([k, a]) => [k, { lean: a.lean, tier: a.tier, letter: a.lean > 0 ? a.plus : a.minus }])), note: note && { letters: note.letters.map((l) => l.ch).join(''), rows: note.rows.slice(0, 4) } });
  }
  return [...found.values()];
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) console.log(JSON.stringify(sixteen()));
