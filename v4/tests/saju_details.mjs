// 「자세히 보기」 시험. 기대값은 saju_fixtures/books.json(출처를 적은 바깥 자료)에서 온다. 실행: node v4/tests/saju_details.mjs [--show]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeSaju, readSaju, details } from '../engine/saju.js';
import * as ch from '../engine/saju-chart.js';
import * as D from '../engine/saju-details.js';
import * as T from '../engine/data/saju-detail-text.js';
const B = JSON.parse(readFileSync(new URL('./saju_fixtures/books.json', import.meta.url))), S = c => ch.STEMS.indexOf(c), Z = c => ch.BRANCHES.indexOf(c), gz = t => ch.gz(S(t[0]), Z(t[1])), name = i => ch.STEMS[i % 10] + ch.BRANCHES[i % 12];
const chart = t => Object.fromEntries(t.split(' ').map((x, i) => [ch.PILLARS[i], gz(x)]));
let checks = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
// 명식을 가리지 않고 규칙만 볼 때 쓰는 여덟 글자. 간지의 음양이 맞는 짝을 만들어 넣는다.
const any = b => b % 2 ? ch.gz(1, b) : ch.gz(0, b);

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
const L = B['대운'], r = computeSaju(L.input); eq(ch.PILLARS.map(p => r.pillars[p].stem + r.pillars[p].branch), L.pillars); eq(r.luck.startAge, L.start); eq(r.luck.cycles.map(c => c.stem + c.branch), L.cycles);
// 해와 달의 경계. 일진 정묘(2020-01-25)·무인(2020-02-05)과 월건 무인은 천문연구원 음양력변환계산에서 확인했다(astro.kasi.re.kr/life/solc, 2026-12-23).
// 2020년 경자년은 2월 4일 저녁 입춘부터이고, 1월은 앞 해 기해년의 열두째 달(기해년 월두법으로 정축)이다.
const luckOf = o => Object.fromEntries(details(r, o).find(g => g.group === '운의 흐름').items.filter(i => /^(세운|월운|일진)$/.test(i.name)).map(i => [i.name, i.value.match(/([가-힣]{2})\(/)[1]]));
eq(luckOf({ year: 2020, month: 1 }), { 세운: '기해', 월운: '정축' }); eq(luckOf({ year: 2020, month: 1, day: 25 }), { 세운: '기해', 월운: '정축', 일진: '정묘' }); eq(luckOf({ year: 2020, month: 2, day: 4 }).세운, '기해'); eq(luckOf({ year: 2020, month: 2, day: 5 }), { 세운: '경자', 월운: '무인', 일진: '무인' }); eq(luckOf({ year: 2020 }), { 세운: '경자' }); eq(luckOf({}), {});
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
const flat = v => typeof v === 'string' ? [v] : Object.values(v).flatMap(flat); for (const x of flat({ ...T })) assert.ok(!BAN.test(x), x);
let seed = 11; const rnd = n => { seed = (seed + 0x6D2B79F5) | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return Math.floor(((x ^ x >>> 14) >>> 0) / 4294967296 * n); };
// 다른 일로 바쁜 컴퓨터에서는 기다린 시간까지 재어져 가끔 튄다. 한도를 넘긴 생일은 다섯 번 다시 재고, 그 가운데 값도 넘으면 느린 것으로 본다. 처음 잰 값은 그대로 적는다.
let again = 0; const clock = f => { const t0 = performance.now(); f(); return performance.now() - t0; };
const within = (f, first, what) => { if (first > 50) { again++; assert.ok([1, 2, 3, 4, 5].map(() => clock(f)).sort((a, b) => a - b)[2] <= 50, '느림 ' + JSON.stringify(what)); } return first; };
const GROUPS = ['만세력', '여덟 글자', '음양과 오행', '십성', '힘의 세기', '글자 사이의 관계', '격국과 용신', '신살', '태원·명궁·신궁', '운의 흐름', '생활에 견주어 보기'], N = 4000, seen = {}, times = []; let items = 0, bytes = 0;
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
  items += d.reduce((a, g) => a + g.items.length, 0); if (k < 200) bytes += JSON.stringify(d).length;
}
assert.deepEqual(details({ ok: false }), []); assert.deepEqual(details(null), []);
for (const n of [...Object.keys(T.STAR).map(x => '신살/' + x), ...['삼형', '합화', '자좌합', '암합', '천간합', '천간충', '육합', '육충', '형', '파', '해', '원진', '삼합', '반합', '방합'].map(x => '글자 사이의 관계/' + x), '격국과 용신/외격 후보', '격국과 용신/다르게 볼 수 있는 격', '운의 흐름/일진', '운의 흐름/월운', '운의 흐름/세운', '운의 흐름/소운']) assert.ok(seen[n], '한 번도 나오지 않음 ' + n);
times.sort((a, b) => a - b); assert.ok(times[N >> 1] <= 5, '전체가 느려짐'); // 가운데 값은 바쁜 컴퓨터에서도 0.2~0.3ms였다
const whole = []; for (let k = 0; k < 300; k++) { const i = { year: 1950 + rnd(71), month: 1 + rnd(12), day: 1 + rnd(28), hour: rnd(24), gender: 'F' }, run = () => { const q = computeSaju(i); readSaju(q, { year: 2026, month: 12 }); details(q, { year: 2026, month: 12, day: 23 }); }; whole.push(within(run, clock(run), i)); }
whole.sort((a, b) => a - b); assert.ok(whole[150] <= 5, '계산+풀이+details 전체가 느려짐');
const pct = n => ((seen[n] ?? 0) / N * 100).toFixed(1) + '%';
console.log(`무작위 ${N}명: 항목 평균 ${(items / N).toFixed(0)}개, 한 사람 ${(bytes / 200).toFixed(0)}자, details 중앙값 ${times[N >> 1].toFixed(2)}ms 최대 ${times.at(-1).toFixed(2)}ms, 계산+풀이+details 중앙값 ${whole[150].toFixed(2)}ms 최대 ${Math.max(...whole).toFixed(2)}ms(50ms를 넘겨 다시 잰 것 ${again}건)`);
console.log(`외격 후보가 나온 비율 ${pct('격국과 용신/외격 후보')}`);
if (process.argv.includes('--show')) for (const g of details(r, { year: 2026, month: 12, day: 23 })) { console.log('\n## ' + g.group); for (const i of g.items) console.log(`${i.name} | ${i.value} | ${i.meaning} | ${i.basis.join(' ; ')}`); }
console.log('saju_details 통과');
