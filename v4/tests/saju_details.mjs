// 「자세히 보기」 시험. 기대값은 saju_fixtures/books.json(출처를 적은 바깥 자료)에서 온다. 실행: node v4/tests/saju_details.mjs [--show]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeSaju, readSaju, details } from '../engine/saju.js';
import * as ch from '../engine/saju-chart.js';
import * as D from '../engine/saju-details.js';
import * as T from '../engine/data/saju-detail-text.js';
import * as M from '../engine/data/saju-weave-text.js';
import * as W from '../engine/saju-weave.js';
import { DAY } from '../engine/data/saju-days.js';
const B = JSON.parse(readFileSync(new URL('./saju_fixtures/books.json', import.meta.url))), S = c => ch.STEMS.indexOf(c), Z = c => ch.BRANCHES.indexOf(c), gz = t => ch.gz(S(t[0]), Z(t[1])), name = i => ch.STEMS[i % 10] + ch.BRANCHES[i % 12];
const chart = t => Object.fromEntries(t.split(' ').map((x, i) => [ch.PILLARS[i], gz(x)]));
let checks = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
// 명식을 가리지 않고 규칙만 볼 때 쓰는 여덟 글자. 간지의 음양이 맞는 짝을 만들어 넣는다.
const any = b => b % 2 ? ch.gz(1, b) : ch.gz(0, b);

let seed = 11; const rnd = n => { seed = (seed + 0x6D2B79F5) | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return Math.floor(((x ^ x >>> 14) >>> 0) / 4294967296 * n); };

// 1. 표
const t = B.tables;
t['십성 천간'].forEach((r, d) => r.forEach((g, s) => eq(ch.tenGod(d, s), g))); t['십성 지지'].forEach((r, d) => r.forEach((g, b) => eq(ch.tenGod(d, ch.mainStem(b)), g)));
t['납음'].forEach(([n, a, b], i) => { eq(ch.gzKo(i * 2), a); eq(ch.gzKo(i * 2 + 1), b); eq(D.soundOf(i * 2).name, n); eq(D.soundOf(i * 2 + 1).name, n); });
for (const [k, base] of [['木', '亥卯未'], ['火', '寅午戌'], ['金', '巳酉丑'], ['水', '申子辰']]) for (const c of base) t['십이신살'][k].forEach((n, b) => eq(D.twelveStar(Z(c), b), n));
for (const z in t['지장간']) eq(ch.HIDDEN[Z(z)].map(([x, d]) => [ch.STEMS[x], d]), t['지장간'][z]);
t['십이운성'].forEach((r, x) => r.forEach((n, b) => eq(ch.lifeStage(x, b), n)));
const all = i => [...ch.starsOf(i).map(s => [s.name, s.pillar]), ...D.moreStars(i).flatMap(s => s.pillars.map(p => [s.name, p]))], at = (i, n, p) => all(i).some(x => x[0] === n && x[1] === p);
for (let d = 0; d < 10; d++) for (let b = 0; b < 12; b++) {
  const i = { year: any(b), month: any(2), day: ch.gz(d, d % 2), hour: any(b) }; // 일간과 시지만 바꿔 본다
  eq(at(i, '문창귀인', 'hour'), t['문창귀인'][1][d] === ch.BRANCHES[b]); eq(at(i, '암록', 'hour'), t['암록귀인'][1][d] === ch.BRANCHES[b]); eq(at(i, '천을귀인', 'hour'), t['천을귀인'].slice(1).some(r => r[d] === ch.BRANCHES[b]));
  eq(at(i, '태극귀인', 'hour'), B['태극귀인'].cases.some(([s, z]) => s.includes(ch.STEMS[d]) && z.includes(ch.BRANCHES[b])));
  eq(at(i, '양인', 'hour'), [...t['양인살'][0]].some((x, k) => S(x) === d && t['양인살'][1][k] === ch.BRANCHES[b])); eq(at(i, '금여', 'hour'), (t['십이운성'][d].indexOf('건록') + 2) % 12 === b);
  for (const [s, z] of B['천복귀인'].cases) if (S(s) === d) eq(at(i, '천복귀인', 'hour'), z === ch.BRANCHES[b]); eq(at(i, '관귀학관', 'hour'), B['관귀학관'].cases.some(([s, z]) => s.includes(ch.STEMS[d]) && z === ch.BRANCHES[b]));
  const c = B['홍염'].cases.find(x => x[0] === ch.STEMS[d]); if (c) eq(at(i, '홍염', 'hour'), c[1] === ch.BRANCHES[b]);
  const h = B['학당'].cases.find(x => x[0] === ch.STEMS[d]); if (h) eq(at(i, '학당귀인', 'hour'), h[1] === ch.BRANCHES[b]);
}
for (let m = 0; m < 12; m++) for (let h = 0; h < 60; h++) {
  const i = { year: 0, month: any(m), day: 0, hour: h }, hs = ch.STEMS[h % 10], hb = ch.BRANCHES[h % 12];
  eq(at(i, '월공', 'hour'), t['월공귀인'][1][m] === hs); eq(at(i, '월덕귀인', 'hour'), t['월덕귀인'][1][m] === hs); eq(at(i, '천의성', 'hour'), t['천의귀인'][1][m] === hb); eq(at(i, '천덕귀인', 'hour'), [hs, hb].includes(t['천덕귀인'][1][m]));
}
for (let y = 0; y < 12; y++) for (let h = 0; h < 12; h++) {
  const i = { year: any(y), month: any(y), day: any(y), hour: any(h) }, z = ch.BRANCHES[h], pair = t['귀문관살'].some(p => p.includes(ch.BRANCHES[y]) && p.includes(z) && y !== h);
  for (const [n, k] of [['역마', '역마살'], ['도화', '도화살'], ['화개', '화개살']]) eq(at(i, n, 'hour'), t[k][1][y] === z, n);
  eq(at(i, '귀문관', 'hour'), pair); eq(ch.relationsBetween([{ pillar: 'day', idx: any(y) }, { pillar: 'hour', idx: any(h) }]).some(r => r.type === '원진'), t['원진살'].some(p => p.includes(ch.BRANCHES[y]) && p.includes(z) && y !== h));
  const lone = B['고신 과숙'].cases.find(c => c[0].includes(ch.BRANCHES[y])); eq(at(i, '고신', 'hour'), lone[1] === z); eq(at(i, '과숙', 'hour'), lone[2] === z);
  eq(D.hiddenPacts({ year: any(y), month: null, day: any(h), hour: null }).length > 0, B['암합'].pairs.some(p => p.includes(ch.BRANCHES[y]) && p.includes(z) && y !== h));
}
for (let d = 0; d < 60; d++) { const i = { year: 0, month: 2, day: d, hour: null }; for (const [n, k] of [['고란', '고란'], ['음양차착', '음양차착']]) eq(at(i, n, 'day'), B[k].days.includes(name(d))); eq(at(i, '괴강', 'day'), t['괴강살'].includes(name(d))); eq(at(i, '백호', 'day'), t['백호대살'].includes(name(d))); eq(D.seatPact(d), B['자좌합'].days.includes(name(d))); }
for (const [base, z] of B['삼재'].cases) for (const c of base) eq(D.samjaeBranches(Z(c)).map(b => ch.BRANCHES[b]).join(''), z);
const R = B['글자 관계'], rel = l => ch.relationsBetween(l.map((idx, i) => ({ pillar: ch.PILLARS[i], idx }))), both = (list, a, b) => list.includes(a + b) || list.includes(b + a);
for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) { const got = rel([any(a), any(b)]).map(x => x.type); for (const k of ['육합', '육충', '해', '형']) eq(got.includes(k), both(R[k], ch.BRANCHES[a], ch.BRANCHES[b]), k + ch.BRANCHES[a] + ch.BRANCHES[b]); }
for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) eq(rel([ch.gz(a, a % 2), ch.gz(b, b % 2)]).some(x => x.type === '천간합'), both(R['천간합'], ch.STEMS[a], ch.STEMS[b]));
for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) for (let c = 0; c < 12; c++) for (const k of ['삼합', '방합']) { const z = [a, b, c].map(x => ch.BRANCHES[x]), want = R[k].find(([t]) => [...t].every(x => z.includes(x))); eq(rel([a, b, c].map(any)).filter(x => x.type === k).map(x => x.element), want ? [want[1]] : []); }
const EL = { 木: 'wood', 火: 'fire', 土: 'earth', 金: 'metal', 水: 'water' };
for (const [m, row] of B['왕상휴수사'].cases) [...row].forEach((c, i) => eq(D.phaseOf(Z(m), EL[c]), '왕상휴수사'[i]));
for (const [s, row] of Object.entries(B['조후'].cases)) for (const c of row.split(' ')) eq(D.climateOf(S(s), Z(c[0])).map(x => ch.STEMS[x]).join(''), c.slice(1), s + c);
for (const [pair, months] of B['합화 달'].cases) for (let m = 0; m < 12; m++) { const a = S(pair[0]), b = S(pair[1]), f = D.fusionsOf({ year: null, month: any(m), day: ch.gz(a, a % 2), hour: ch.gz(b, b % 2) }).find(x => x.pillars.join() === 'day,hour'); eq(f.month, months.includes(ch.BRANCHES[m]), pair + ch.BRANCHES[m]); }

// 2. 책의 예
const L = B['대운'], r = computeSaju({ ...L.input, options: { placeTime: false } }); // 이 예는 시계에 적힌 시각으로 센 것이다
 eq(ch.PILLARS.map(p => r.pillars[p].stem + r.pillars[p].branch), L.pillars); eq(r.luck.startAge, L.start); eq(r.luck.cycles.map(c => c.stem + c.branch), L.cycles);
// 해와 달의 경계. 일진 정묘(2020-01-25)·무인(2020-02-05)과 월건 무인은 천문연구원 음양력변환계산에서 확인했다(astro.kasi.re.kr/life/solc, 2026-12-23).
// 2020년 경자년은 2월 4일 저녁 입춘부터이고, 1월은 앞 해 기해년의 열두째 달(기해년 월두법으로 정축)이다.
const luckOf = o => Object.fromEntries(details(r, o).find(g => g.group === '운의 흐름').items.filter(i => /^(세운|월운|일진)$/.test(i.name)).map(i => [i.name, i.value.match(/([가-힣]{2})\(/)[1]]));
eq(luckOf({ year: 2020, month: 1 }), { 세운: '기해', 월운: '정축' }); eq(luckOf({ year: 2020, month: 1, day: 25 }), { 세운: '기해', 월운: '정축', 일진: '정묘' }); eq(luckOf({ year: 2020, month: 2, day: 4 }).세운, '기해'); eq(luckOf({ year: 2020, month: 2, day: 5 }), { 세운: '경자', 월운: '무인', 일진: '무인' }); eq(luckOf({ year: 2020 }), { 세운: '경자' }); eq(luckOf({}), {});
// 두 풀이가 같은 해·달을 말하는가. 기대값은 천문연구원 입춘 시각(2004~2017년)으로 시험이 따로 센다: 그날 정오가 입춘 전이면 앞 해, 달만 주면 1월은 앞 해.
const NAME = y => '갑을병정무기경신임계'[(y - 4) % 10] + '자축인묘진사오미신유술해'[(y - 4) % 12], SPRING = JSON.parse(readFileSync(new URL('./saju_fixtures/kasi_terms.json', import.meta.url), 'utf8')).rows.map(([y, list]) => [y, list.find(t => t[0] === 2)]);
const told = o => { const f = readSaju(r, o).sections.at(-1), l = luckOf(o); return { read: f.basis.filter(b => /^세운 [가-힣]{2}\(/.test(b)).map(b => b.slice(3, 5)), month: f.basis.find(b => b.startsWith('월운'))?.slice(3, 5), text: f.text, l }; };
let days = 0;
for (const [y, [, sd, sh, sm]] of SPRING) for (let m = 1; m <= 12; m++) for (const d of [null, ...Array.from({ length: m < 3 ? 28 : 3 }, (_, i) => m < 3 ? i + 1 : 1 + i * 13)]) {
  const before = d === null ? m === 1 : m === 1 || m === 2 && d * 1440 + 720 < sd * 1440 + sh * 60 + sm, o = d === null ? { year: y, month: m } : { year: y, month: m, day: d }, t = told(o); days++;
  eq(t.l.세운, NAME(before ? y - 1 : y), JSON.stringify(o)); eq(t.read, before ? [NAME(y - 1), NAME(y)] : [NAME(y)], JSON.stringify(o)); eq(t.month, t.l.월운, JSON.stringify(o));
  const notice = `은 아직 ${NAME(y - 1)}년의 끝자락이고, 2월 ${sd}일 입춘부터 ${NAME(y)}년으로 봅니다.`; eq(t.text.includes(notice), before); eq(details(r, o).find(g => g.group === '운의 흐름').items.some(i => i.name === '해가 바뀌는 때' && i.meaning.includes(notice)), before);
}
eq(told({ year: 2027, month: 1 }).read, ['병오', '정미']);
// 지금 대운도 같은 것을 말한다: 1월처럼 입춘 전이거나 대운이 바뀌는 해, 첫 대운 전에도
{ let on = 0, off = 0; for (let k = 0; k < 400; k++) { const q = computeSaju({ year: 1950 + k % 71, month: 1 + k % 12, day: 1 + k % 28, hour: 9, gender: k % 2 ? 'M' : 'F' }); for (const c of q.luck.cycles.slice(0, 3)) for (const y of [c.startYear - 1, c.startYear]) for (const m of [1, 2, 12]) {
  const read = readSaju(q, { year: y, month: m }).sections.at(-1).basis.map(b => b.match(/^대운 ([가-힣]{2})\(/)?.[1]).find(Boolean) ?? null, more = details(q, { year: y, month: m }).find(g => g.group === '운의 흐름').items.find(i => i.name === '지금 대운과 세운')?.basis[0].match(/^대운 ([가-힣]{2})\(/)[1] ?? null; eq(more, read, JSON.stringify([q.input, y, m])); read ? on++ : off++; } } assert.ok(on > 1000 && off > 100); }
// 잘못되거나 빈 인자, 절기 표가 끝난 뒤의 해에도 예외가 없고 없는 날짜를 지어내지 않는다
for (const o of [null, undefined, {}, { year: null }, { year: 2027, month: 13 }, { year: 2027, month: 2, day: 31 }, { year: '2027' }, { month: 1 }, { year: 1800, month: 1 }, { year: 9999, month: 1, day: 1 }, { age: -1 }]) { assert.equal(details(r, o).length, 11); assert.ok(readSaju(r, o).sections.length >= 5); }
{ const late = computeSaju({ year: 2015, month: 6, day: 1, hour: 9, gender: 'M' }); for (let y = 2098; y <= 2115; y++) for (const o of [{ year: y, month: 1 }, { year: y, month: 1, day: 20 }, { year: y, month: 2, day: 10 }, { year: y, month: 12, day: 31 }]) { const text = JSON.stringify([readSaju(late, o), details(late, o)]); assert.ok(!/undefined|NaN|null|1월 1일 입춘/.test(text), JSON.stringify(o)); eq(text.includes('끝자락이고, 2월'), o.month === 1); eq(readSaju(late, o).sections.at(-1).basis.filter(b => /^세운 [가-힣]{2}\(/.test(b)).map(b => b.slice(3, 5)), o.month === 1 ? [NAME(y - 1), NAME(y)] : [NAME(y)]); } }
// 격의 상신과 성패: 격의 글자와 표제가 먼저 찾는 것(引)만 있으면 갖춤, 격의 글자와 꺼리는 것(忌)만 있으면 흔들림. 명식은 출처의 십성 표로 고른다.
const PB = B['격의 성패'], within2 = (g, xs) => xs.some(x => g === x || ch.TEN_GOD_GROUP[g] === x);
for (const [god, wants, hates] of PB.rules) for (const [other, state] of [[wants, 'set'], [hates, 'shaken']]) { let n = 0;
  for (let d = 0; d < 60; d++) { const gs = t['십성 천간'][d % 10], gb = t['십성 지지'][d % 10], fit = Array.from({ length: 60 }, (_, k) => k).filter(k => within2(gs[k % 10], [god, other]) && within2(gb[k % 12], [god, other])); if (!within2(gb[d % 12], [god, other])) continue;
    for (const y of fit) for (const m of fit) { if (![gs[y % 10], gs[m % 10], gb[y % 12], gb[m % 12], gb[d % 12]].some(g => within2(g, [other]))) continue; const o = D.outcomeOf({ year: y, month: m, day: d, hour: null }, god, '중화'); assert.equal(o.state, state, god + other); assert.equal(o.friend, state === 'set' ? wants : null); n++; } }
  assert.ok(n > 0, god + other); checks++; }
let agree = 0; for (const [c, god, good, why] of PB.cases) { const i = chart(c), st = ch.strengthOf(i, ch.balance(i)), ok = ['set', 'saved'].includes(D.outcomeOf(i, god, st.label).state); if (ok === good) agree++; else { assert.ok(why, c); console.log(`논문과 다르게 나오는 예: ${c} ${god}격 논문 ${good ? '성격' : '패격'}, 엔진 ${ok ? '성격' : '파격'} (${why})`); } }
assert.equal(agree, 6); console.log(`격의 성패: 논문 사례 ${PB.cases.length}건 가운데 ${agree}건 같음`);
// 조후 120칸: 본문이 적은 차례와 견주고, 뒤에 간추린 표와는 같은 칸 수만 센다(엔진은 본문을 따른다)
{ const C = B['조후 120칸'], n = { first: 0, second: 0, open: 0, sumFirst: 0, sumBoth: 0 }, off = [];
  for (const s of Object.keys(C.text)) C.text[s].split(' ').forEach((w, k) => { const m = C.months[k], e = D.climateOf(S(s), Z(m)).map(x => ch.STEMS[x]).join(''), z = C.summary[s].split(' ')[k];
    eq(e[0], w[0], s + m); n.first++; if (w[1] === '-') n.open++; else { eq(e[1], w[1], s + m); n.second++; }
    if (e[0] === z[0]) n.sumFirst++; else off.push(s + m); if (e.slice(0, 2) === z.slice(0, 2)) n.sumBoth++; });
  assert.deepEqual(n, { first: 120, second: 109, open: 11, sumFirst: 109, sumBoth: 91 }); console.log(`조후 120칸: 본문과 첫째 ${n.first}·둘째 ${n.second}칸 같음(둘째가 분명하지 않은 칸 ${n.open}). 뒤에 간추린 표와는 첫째 ${n.sumFirst}칸 같고 ${off.length}칸 다름: ${off.join(' ')}`); }
// 글자끼리 엮어 읽는 규칙
const xs = (i, n, p) => W.extraStars(i).some(x => x.name === n && x.pillars.includes(p)), PAIR10 = '甲乙丙丁戊己庚辛壬癸';
for (const [s, z] of B['복성귀인'].cases) for (let b = 0; b < 12; b++) eq(xs({ year: null, month: any(2), day: ch.gz(S(s), S(s) % 2), hour: any(b) }, '복성귀인', 'hour'), z.includes(ch.BRANCHES[b]), s + b);
for (let d = 0; d < 10; d++) for (let b = 0; b < 12; b++) eq(xs({ year: null, month: any(2), day: ch.gz(d, d % 2), hour: any(b) }, '천주귀인', 'hour'), t['십이운성'][t['십성 천간'][d].indexOf('식신')][b] === '건록');
for (const [s, z] of B['천주귀인'].cases) assert.ok(xs({ year: null, month: any(2), day: ch.gz(S(s), S(s) % 2), hour: any(Z(z)) }, '천주귀인', 'hour'));
for (const [k, n] of [['month', '월덕합'], ['heaven', '천덕합']]) for (const [m, c] of B['덕합'][k]) for (let h = 0; h < 60; h++) eq(xs({ year: null, month: any(Z(m)), day: 0, hour: h }, n, 'hour'), name(h).includes(c), n + m);
for (const [ms, deok, su] of B['덕수'].cases) for (const m of ms) for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) { const p = PAIR10[a], q = PAIR10[b], i = { year: null, month: any(Z(m)), day: ch.gz(a, a % 2), hour: ch.gz(b, b % 2) }, ms2 = ch.STEMS[i.month % 10], all3 = [p, q, ms2]; eq(W.extraStars(i).some(x => x.name === '덕수귀인'), all3.some(x => deok.includes(x) && all3.some(y => y !== x && su.includes(y)))); }
for (const [ms, d] of B['천사'].cases) for (const m of ms) for (let i = 0; i < 60; i++) eq(xs({ year: null, month: any(Z(m)), day: i, hour: null }, '천사', 'day'), name(i) === d);
for (let i = 0; i < 60; i++) { for (const n of ['일덕', '일귀']) eq(xs({ year: null, month: any(2), day: i, hour: null }, n, 'day'), B[n].days.includes(name(i))); for (let d = 0; d < 60; d++) eq(xs({ year: null, month: any(2), day: d, hour: i }, '금신', 'hour'), B['금신'].stems.includes(name(d)[0]) && B['금신'].hours.includes(name(i))); }
{ const O = B['오행의 치우침'], bal = (a, b, x = 4) => { const el = Object.fromEntries(ch.ELEMENTS.map(e => [e, 12])); el[a] = 60; el[b] = x; return W.oversOf(el, { wood: 1, fire: 1, earth: 1, metal: 1, water: 1 }); };
  for (const [a, b, , ko] of O.cases) { const g = bal(EL[a], EL[b]); eq(g.length, 1); eq(M.OVER[EL[a]][g[0].way][0], ko); }
  for (const [a, b] of O.weak) eq(bal(EL[a], EL[b])[0].way, 3); for (const [a, b] of O.strong) eq(bal(EL[a], EL[b], 25)[0].way, 4); }
{ const G = B['개두 절각'], kind = k => Array.from({ length: 60 }, (_, i) => i).filter(i => W.stackOf(i) === k).map(name), cut = kind('cut'), book = G.cut.split(' '); eq(kind('cover').sort(), G.cover.split(' ').sort()); eq(cut.length, 12); eq(cut.filter(x => !book.includes(x)).sort(), ['壬戌', '癸丑', '辛巳'].sort()); }
for (let d = 0; d < 60; d++) { eq(W.dayMeet(d, d), '복음'); eq(Array.from({ length: 60 }, (_, i) => i).filter(i => W.dayMeet(i, d) === '반음').every(i => R['육충'].some(p => p.includes(name(i)[1]) && p.includes(name(d)[1])) && Math.abs(i - d) % 60 !== 0), true); }
{ const X = B['이름 붙은 모양']; for (const [c, n] of X.cases) assert.ok(W.shapesOf(chart(c)).includes(n), c + n), checks++;
  for (const [c, n, yes] of [['甲辰 戊辰 壬辰 辛亥', '임기용배', true], ['甲辰 丙寅 壬辰 辛亥', '임기용배', false], ['丙子 庚子 庚子 丁亥', '비천록마', true], ['丙子 辛卯 庚子 丁亥', '비천록마', false], ['丙子 丙申 庚辰 丁亥', '정란차', true], ['丙子 丙寅 庚辰 丁亥', '정란차', false], ['丙子 庚寅 辛卯 戊子', '육음조양', false]]) eq(W.shapesOf(chart(c)).includes(n), yes, c);
  for (let d = 0; d < 60; d++) for (let h = 0; h < 12; h++) { const hour = ch.gz((d % 5 * 2 + h) % 10, h), i = { year: any(4), month: any(6), day: d, hour }, got = W.shapesOf(i), z = name(d) + name(hour);
    eq(got.includes('일록귀시'), X.return.cases.includes(name(d)[0] + name(hour)[1])); for (const [s, hn, n] of X.rules) eq(got.includes(n), name(d)[0] === s && name(hour) === hn, z);
    for (const n of ['공록', '공귀']) { const w = X.gap[n].includes(z), gap = w && [4, 6].includes(W.gapOf(d % 12, h)); eq(got.includes(n), w && !gap, z); } } }
// 십성의 만남: 겉글자에 두 십성이 다 있을 때만 나오고, 이름과 문장이 하나씩 짝을 이룬다
assert.deepEqual([...W.PAIR_NAMES].sort(), Object.keys(M.PAIR).sort()); for (const p of ch.PILLARS) assert.deepEqual(Object.keys(M.SEAT[p]).sort(), Object.keys(T.GOD).sort()); assert.equal(new Set(Object.values(M.SEAT).flatMap(x => Object.values(x))).size, 40);
{ const FIND = { 식신생재: ['식신', '재성'], 상관생재: ['상관', '재성'], 재생관: ['재성', '정관'], 재생살: ['재성', '편관'], 관인상생: ['정관', '인성'], 편관생인: ['편관', '인성'], 식신제살: ['식신', '편관'], 상관견관: ['상관', '정관'], 상관패인: ['상관', '인성'], 재극인: ['재성', '인성'], 효신탈식: ['편인', '식신'], 관살혼잡: ['정관', '편관'], 식상혼잡: ['식신', '상관'], 재성혼잡: ['정재', '편재'], 인성혼잡: ['정인', '편인'] };
  for (let k = 0; k < 3000; k++) { const i = Object.fromEntries(ch.PILLARS.map(p => [p, rnd(60)])), gods = [...['year', 'month', 'hour'].map(p => t['십성 천간'][i.day % 10][i[p] % 10]), ...ch.PILLARS.map(p => t['십성 지지'][i.day % 10][i[p] % 12])], got = W.pairingsOf(i, ch.balance(i).groups, '중화').map(x => x.name); for (const [n, w] of Object.entries(FIND)) eq(got.includes(n), w.every(x => gods.some(g => within2(g, [x]))), n); } }
// 합과 충의 차례는 우리가 택한 기준이라 규칙대로 도는지만 본다
const relief = (...z) => D.clashRelief(rel(z.map(x => any(ch.BRANCHES.indexOf(x))))).map(x => [x.clash.charsKo, x.by?.type ?? null, x.effect]);
assert.deepEqual(relief('子', '午'), [['자오', null, 'stay']]); assert.deepEqual(relief('子', '午', '未'), [['자오', '육합', 'soft']]); assert.deepEqual(relief('子', '酉', '午', '未'), [['자오', '육합', 'free']]); assert.deepEqual(relief('子', '午', '寅', '戌'), [['자오', '삼합', 'free']]); assert.deepEqual(relief('子', '午', '酉', '未'), [['자오', '육합', 'stay']]);
// 어린 이용자: 어른의 직업·재물·배우자를 전제한 말이 없다. 나이는 age·untilAge·year 어느 쪽으로도 받는다
const ADULT = /직업|직장|일터|조직|배우자|대출|사업|재물|살림|결혼|동료|자녀|후배|통장|벌어|굴리|투자|월급|남편|(^|[^가-힣])아내(?!고)|(?<!용)돈(?![다을해아])/;
for (let k = 0; k < 3000; k++) { const y = 2008 + rnd(13), q = computeSaju({ year: y, month: 1 + rnd(12), day: 1 + rnd(28), hour: rnd(5) ? rnd(24) : null, gender: ['M', 'F', null][rnd(3)] }); for (const g of details(q, { year: 2026, month: 1 + rnd(12), day: 1 + rnd(28) })) for (const i of g.items) for (const s of [i.name, i.value, i.meaning, ...i.basis]) assert.ok(!ADULT.test(s), s); }
{ const q = computeSaju({ year: 2008, month: 5, day: 5, hour: 9, gender: 'F' }), names = o => details(q, o).at(-1).items.map(i => i.name), kid = ['잘 맞는 활동', '용돈', '친구 사이'], old = ['일과 직업', '재물', '관계와 배우자'];
  for (const [o, want] of [[{ year: 2026 }, kid], [{ year: 2027 }, old], [{ age: 18 }, kid], [{ untilAge: 6 }, kid], [{ age: 19 }, old], [{ untilAge: 40 }, old], [{}, old], [{ year: 2026, age: 30 }, old]]) assert.ok(want.every(n => names(o).includes(n)), JSON.stringify(o)); }
// 일주 60가지: 저마다 다른 두세 문장
assert.equal(DAY.length, 60); assert.equal(new Set(DAY.flatMap(t => t.split(/(?<=다\.) /))).size, DAY.reduce((n, t) => n + t.split(/(?<=다\.) /).length, 0)); for (const t of DAY) { const n = t.split(/(?<=다\.) /).length; assert.ok(n >= 2 && n <= 3 && !ADULT.test(t), t); }
for (const [c, f] of B['격국'].cases) eq(D.frameOf(chart(c)).name, f);
for (const [y, m, h, g] of B['명궁'].cases) { const p = D.palaceOf(S(y), m, h); eq(name(p.life), g); eq((p.life % 12 + 6) % 12, p.body % 12); }
for (const [m, g] of B['태원'].cases) eq(name(D.conceptionOf(gz(m))), g);
for (const [h, f, n, g] of B['소운'].cases) eq(name(D.childLuck(gz(h), f, n)), g);
const special = c => { const i = chart(c), b = ch.balance(i); return D.specialOf(i, b, ch.strengthOf(i, b)).map(x => x.name); };
for (const [c, f] of B['외격'].cases) eq(special(c), [f], c);
for (const [c, f, why] of B['외격'].differ) { assert.notDeepEqual(special(c), [f]); console.log(`책과 다르게 나오는 예: ${c} 책 ${f}, 엔진 ${special(c).join() || '외격 아님'} (${why})`); }
console.log(`출처와 견준 ${checks}가지 모두 같음, 다르게 나오는 예 ${B['외격'].differ.length}건은 위에 적음`);

// 3. 짜임새, 말, 속도
const BAN = /과학적으로|입증|증명|진단|질병|암\b|사망|죽|이혼|파산|단명|흉|액운|저주|재앙|반드시|틀림없이|무조건|100%|운명입니다|될 것입니다|하게 됩니다|에 있어서|으로 하여금|가지고 있습니다|MBTI|성격검사|수명|사고가|수술/;
const flat = v => typeof v === 'string' ? [v] : Object.values(v).flatMap(flat); for (const x of flat({ ...T, more: { ...M } })) assert.ok(!BAN.test(x) && !/살인/.test(x), x);
// 다른 일로 바쁜 컴퓨터에서는 기다린 시간까지 재어져 가끔 튄다. 한도를 넘긴 생일은 다섯 번 다시 재고, 그 가운데 값도 넘으면 느린 것으로 본다. 처음 잰 값은 그대로 적는다.
let again = 0; const clock = f => { const t0 = performance.now(); f(); return performance.now() - t0; };
const within = (f, first, what) => { if (first > 50) { again++; assert.ok([1, 2, 3, 4, 5].map(() => clock(f)).sort((a, b) => a - b)[2] <= 50, '느림 ' + JSON.stringify(what)); } return first; };
const GROUPS = ['만세력', '여덟 글자', '음양과 오행', '십성', '힘의 세기', '글자 사이의 관계', '격국과 용신', '신살', '태원·명궁·신궁', '운의 흐름', '생활에 비추어 보기'], N = 4000, seen = {}, times = []; let items = 0, bytes = 0;
for (let k = 0; k < N; k++) {
  const q = computeSaju({ year: 1950 + rnd(71), month: 1 + rnd(12), day: 1 + rnd(28), hour: rnd(6) ? rnd(24) : null, gender: ['M', 'F', null][rnd(3)], longitude: rnd(2) ? 126.98 : null }), now = rnd(3) ? { year: 1960 + rnd(100), month: 1 + rnd(12), day: rnd(2) ? 1 + rnd(28) : undefined } : {};
  const t0 = performance.now(), d = details(q, now); times.push(within(() => details(q, now), performance.now() - t0, q.input ?? k));
  assert.deepEqual(d.map(g => g.group), GROUPS); if (k < 100) { assert.deepEqual(details(q, now), d); assert.deepEqual(JSON.parse(JSON.stringify(d)), d); }
  for (const g of d) for (const i of g.items) {
    assert.deepEqual(Object.keys(i), ['name', 'value', 'meaning', 'basis']); assert.ok(i.name && i.value && i.basis.length && i.basis.every(x => typeof x === 'string' && x), JSON.stringify(i));
    const s = [i.name, i.value, i.meaning, ...i.basis].join(' '); assert.ok(!/undefined|null|NaN|\[object|  /.test(s), s); assert.ok(!BAN.test(s), s); assert.match(i.meaning, /니다\.$/, s); assert.ok(i.meaning.length >= 12 && i.meaning.length <= 170, i.meaning);
    assert.ok((i.meaning.match(/니다/g) ?? []).length <= 5, s);
    for (const m of s.matchAll(/([가-힣])(은|는|이|가|을|를|과|와) /g)) if ('목금'.includes(m[1]) && '를와'.includes(m[2])) assert.fail(s);
    if (!q.pillars.hour) assert.ok(!/시간의 앉은|시주의|시주 [가-힣]{2}\(|시지 [가-힣]\(|시지·|·시지|·시간/.test(s), s); seen[g.group + '/' + i.name] = (seen[g.group + '/' + i.name] ?? 0) + 1;
  }
  { const it = d.find(g => g.group === '십성').items, day = S(q.pillars.day.stem), val = n => it.find(i => i.name === n)?.value; // 자리마다의 십성이 빠짐없이 나온다. 위아래가 같으면 하나로 묶인다
    for (const p of ch.PILLARS) if (q.pillars[p]) { const K = ch.PILLAR_KO[p], a = p === 'day' ? null : t['십성 천간'][day][S(q.pillars[p].stem)], b = t['십성 지지'][day][Z(q.pillars[p].branch)]; assert.deepEqual([val(K + '간의 십성'), val(K + '지의 십성'), val(K + '주의 십성')], a === b ? [undefined, undefined, a] : [a ?? undefined, b, undefined]); } }
  items += d.reduce((a, g) => a + g.items.length, 0); if (k < 200) bytes += JSON.stringify(d).length;
}
for (const n of [...Object.keys(M.STAR_MORE).map(x => '신살/' + x), ...W.PAIR_NAMES.map(x => '십성/십성의 만남: ' + x), '십성/보이지 않는 만남', '십성/채움과 내보냄', '십성/월지의 십성', '음양과 오행/오행의 치우침', '음양과 오행/외딴 오행', '여덟 글자/천간 병존', '글자 사이의 관계/창고 글자(묘고)', '격국과 용신/틀을 쓰는 방법', '격국과 용신/이름 붙은 모양', '격국과 용신/조후의 까닭', ...['지금 대운과 년주', '지금 대운과 월주', '지금 대운과 일주', '지금 대운과 시주', '지금 대운과 네 기둥', '지금 대운이 채우는 합', '지금 대운과 도움 되는 기운', '지금 대운과 사주의 틀', '지금 대운이 드러내는 글자', '지금 대운과 나의 뿌리', '지금 대운의 위아래', '지금 대운과 세운', '세운과 태어난 날', '세운의 십이신살', '세운과 일주'].map(x => '운의 흐름/' + x)]) assert.ok(seen[n], '한 번도 나오지 않음 ' + n);
assert.deepEqual(details({ ok: false }), []); assert.deepEqual(details(null), []);
// 해외 출생: 영문 IANA 이름이나 한국 1954~1961년 설명이 붙지 않는다. 한국 출생에는 그대로 붙는다.
{
  const stdOf = (o) => details(computeSaju(o), { year: 2026, month: 12, day: 25 }).find(g => g.group === '만세력').items.find(i => i.name === '표준시');
  const kr = stdOf({ year: 1990, month: 5, day: 15, hour: 10, gender: 'M', timeZone: 'Asia/Seoul' });
  assert.ok(kr.meaning.includes('1954년') && kr.meaning.includes('1961년')); assert.deepEqual(kr.basis, ['한국 표준시']);
  for (const [tz, want] of [['America/St_Johns', '뉴펀들랜드 시간'], ['Asia/Tokyo', '일본 표준시'], ['America/New_York', '미 동부 시간'], ['UTC', '협정 세계시']]) {
    const ab = stdOf({ year: 1990, month: 5, day: 15, hour: 10, gender: 'M', timeZone: tz, longitude: null });
    assert.ok(!ab.meaning.includes('1954년') && !ab.meaning.includes('1961년') && !ab.meaning.includes('우리나라'), ab.meaning);
    assert.ok(!/[A-Za-z_\/]/.test(ab.basis.join(' ')), JSON.stringify(ab.basis));
    assert.deepEqual(ab.basis, [want]);
  }
}
for (const n of [...Object.keys(T.STAR).map(x => '신살/' + x), ...['삼형', '합화', '자좌합', '암합', '천간합', '천간충', '육합', '육충', '형', '파', '해', '원진', '삼합', '반합', '방합'].map(x => '글자 사이의 관계/' + x), '격국과 용신/외격 후보', '격국과 용신/다르게 볼 수 있는 격', '운의 흐름/일진', '운의 흐름/월운', '운의 흐름/세운', '운의 흐름/소운']) assert.ok(seen[n], '한 번도 나오지 않음 ' + n);
times.sort((a, b) => a - b); assert.ok(times[N >> 1] <= 5, '전체가 느려짐'); // 가운데 값은 바쁜 컴퓨터에서도 0.2~0.3ms였다
const whole = []; for (let k = 0; k < 300; k++) { const i = { year: 1950 + rnd(71), month: 1 + rnd(12), day: 1 + rnd(28), hour: rnd(24), gender: 'F' }, run = () => { const q = computeSaju(i); readSaju(q, { year: 2026, month: 12 }); details(q, { year: 2026, month: 12, day: 23 }); }; whole.push(within(run, clock(run), i)); }
whole.sort((a, b) => a - b); assert.ok(whole[150] <= 5, '계산+풀이+details 전체가 느려짐');
const pct = n => ((seen[n] ?? 0) / N * 100).toFixed(1) + '%';
console.log(`무작위 ${N}명: 항목 평균 ${(items / N).toFixed(0)}개, 한 사람 ${(bytes / 200).toFixed(0)}자, details 중앙값 ${times[N >> 1].toFixed(2)}ms 최대 ${times.at(-1).toFixed(2)}ms, 계산+풀이+details 중앙값 ${whole[150].toFixed(2)}ms 최대 ${Math.max(...whole).toFixed(2)}ms(50ms를 넘겨 다시 잰 것 ${again}건)`);
console.log(`외격 후보가 나온 비율 ${pct('격국과 용신/외격 후보')}`);
if (process.argv.includes('--show')) for (const g of details(r, { year: 2026, month: 12, day: 23 })) { console.log('\n## ' + g.group); for (const i of g.items) console.log(`${i.name} | ${i.value} | ${i.meaning} | ${i.basis.join(' ; ')}`); }
console.log('saju_details 통과');
