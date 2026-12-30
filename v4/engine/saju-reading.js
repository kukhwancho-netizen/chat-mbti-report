// 규칙으로 엮는 해석. 문장은 data/saju-text.js, 고르는 규칙은 여기에 있다.
import * as cal from './saju-calendar.js';
import * as ch from './saju-chart.js';
import * as TEXT from './data/saju-text.js';

export const YOUNG_AGE = 18; // 이 나이까지는 직업·재물·배우자를 전제한 말 대신 공부·용돈·친구의 말을 쓴다
export const CHILD_AGE = 11; // 이 나이까지는 보호자가 읽는다고 보고 기본 풀이의 갈래 첫머리를 「아이는」으로 연다(대운 갈래는 「아이에게 지금은」. 성별을 몰라 대운을 세지 않으면 붙이지 않는다)
// 올해 나이(올해 연도 - 태어난 해). age, untilAge, year로 센 나이의 차례로 쓴다. 모르면 어른으로 본다. details와 함께 쓴다.
export function stageOf(result, { year, age, untilAge } = {}) {
  const old = age ?? untilAge ?? (Number.isInteger(year) ? year - result.solarDate.year : null);
  return old === null || !(old >= 0) || old > YOUNG_AGE ? 'adult' : old > CHILD_AGE ? 'teen' : 'child';
}
export const youngOf = text => Object.fromEntries(Object.entries(text).map(([k, v]) => [k, text.YOUNG[k] ? { ...v, ...text.YOUNG[k] } : v]));
const YOUNG_TEXT = youngOf(TEXT), TITLE = { nature: '바탕 기질', work: '일하는 방식', relation: '관계', money: '돈 다루는 습관', rest: '쉬는 방법', flow: '지금 대운과 올해 흐름' };

// 「결|문장」을 나눈다
export function parseLine(line) {
  const cut = line.indexOf('|');
  if (cut < 0) return { text: line, axes: [] };
  return { text: line.slice(cut + 1), axes: line.slice(0, cut).split(',').map(a => [a.slice(0, -1), a.endsWith('+') ? 1 : -1]) };
}
const idx = p => ch.gz(ch.STEMS.indexOf(p.stem), ch.BRANCHES.indexOf(p.branch));
const G = god => ch.TEN_GOD_GROUP[god];
const SPOT = { stem: { year: '년간', month: '월간', day: '일간', hour: '시간' }, branch: { year: '년지', month: '월지', day: '일지', hour: '시지' } };

// plain이면 같은 뜻의 문장 가운데 늘 첫 문장을 쓴다(두 명식에서 뜻이 달라지는 갈래만 견줄 때)
function makeWriter(result, plain) {
  const P = result.pillars, settled = {}, day = idx(P.day), month = idx(P.month), year = idx(P.year), hour = P.hour ? idx(P.hour) : 0;
  let turn = 0;
  // 같은 뜻의 문장이 둘 이상이면 명식의 다른 글자로 고른다(난수 아님)
  const choose = (v, salt) => Array.isArray(v) ? v[plain ? 0 : ch.mod(year * 7 + month * 5 + day * 3 + hour + salt, v.length)] : v;
  const agrees = axes => axes.every(([a, s]) => !settled[a] || settled[a] === s);
  return {
    settled,
    // 후보를 앞에서부터 보고, 이미 정해진 결과 어긋나지 않는 첫 문장을 쓴다
    say(...options) {
      turn++;
      for (const o of options) {
        if (!o) continue;
        const list = Array.isArray(o.line) ? [choose(o.line, turn), ...o.line] : [o.line];
        for (const l of list) { const { text, axes } = parseLine(l); if (!agrees(axes)) continue; for (const [a, s] of axes) settled[a] = s; return { text, basis: o.basis, star: o.star }; }
      }
      return null;
    }
  };
}
const compose = (stage, id, parts) => {
  const p = parts.filter(Boolean), title = stage === 'adult' ? TITLE[id] : TEXT.YOUNG.TITLE[id] ?? TITLE[id];
  let text = p.map(x => x.text).join(' ');
  if (stage === 'child') text = id !== 'flow' ? '아이는 ' + text : text.startsWith('지금은') ? '아이에게 ' + text : text;
  return { id, title, text, star: p.find(x => x.star)?.star, basis: [...new Set(p.flatMap(x => x.basis))] };
};
// 아직 입춘 전이면 해가 언제 바뀌는지 한 문장으로 알린다(details도 같은 문장을 쓴다)
export const turnNotice = (when, t) => `${when.year}년 ${when.month}월${t.day ? ` ${when.day}일` : ''}은 아직 ${ch.gzKo(ch.yearGz(t.year))}년의 끝자락이고, ${t.spring} 입춘부터 ${ch.gzKo(ch.yearGz(t.year + 1))}년으로 봅니다.`;

// when: { year, month, day, age, untilAge }
export function readSaju(result, when) {
  if (!result?.ok) return { headline: '', sections: [] };
  const stage = stageOf(result, when ?? {}), T = stage === 'adult' ? TEXT : YOUNG_TEXT, section = (id, parts) => compose(stage, id, parts);
  const P = result.pillars, W = makeWriter(result, when?.plain), d = ch.STEMS.indexOf(result.dayMaster.stem), mb = ch.BRANCHES.indexOf(P.month.branch), season = Math.floor(ch.mod(mb - 2, 12) / 3);
  const at = (pillar, part) => `${SPOT[part][pillar]} ${P[pillar][part + 'Ko']}(${P[pillar][part]})`;
  const g = result.tenGods, rank = Object.keys(g).sort((a, b) => g[b] - g[a] || T.GROUPS.indexOf(a) - T.GROUPS.indexOf(b)), sure = result.strength.certain;
  const band = !sure ? 'mid' : ['신강', '태강'].includes(result.strength.label) ? 'strong' : ['신약', '태약'].includes(result.strength.label) ? 'weak' : 'mid';
  // 어떤 기운을 이루는 글자들
  const holders = test => ch.PILLARS.filter(p => P[p]).flatMap(p => [p !== 'day' && test(P[p].element, P[p].tenGod) ? at(p, 'stem') : null, test(P[p].branchElement, P[p].branchTenGod) ? at(p, 'branch') : null]).filter(Boolean);
  const ofGroup = k => { const h = holders((e, t) => G(t) === k); return h.length ? h : [`지장간의 ${k}`]; };
  const star = name => result.stars.find(s => s.name === name), starBasis = s => [`${s.name} ${s.charKo}(${s.char})`];
  // 앞 갈래에서 이미 말한 신살은 다시 꺼내지 않는다
  const told = new Set(), mark = (table, names) => names.map(n => star(n) && table[n] && !told.has(n) && { line: table[n], basis: starBasis(star(n)), star: n });
  const elements = Object.keys(result.elements).sort((a, b) => result.elements[a] - result.elements[b]), low = elements[0], high = elements.at(-1);
  const tie = r => `${r.type} ${r.charsKo}(${r.chars})`;

  const name = result.dayMaster.stemKo + result.dayMaster.elementKo;

  // ── 바탕 기질 ──
  const nature = section('nature', [
    W.say({ line: T.CORE[d][season], basis: [at('day', 'stem'), at('month', 'branch')] }),
    { text: `사주에서는 ${T.MONTH_NAME[mb]}에 태어난 ${name}${'목금'.includes(name[1]) ? '을' : '를'} ${T.IMAGE[d][season]}에 빗댑니다.`, basis: [] },
    W.say({ line: T.FORCE[rank[0]][band], basis: ofGroup(rank[0]) }, { line: T.FORCE[rank[0]].mid, basis: ofGroup(rank[0]) }, { line: T.FORCE[rank[1]].mid, basis: ofGroup(rank[1]) }),
    result.elements[low] < 6 ? W.say({ line: T.LACK[low], basis: [`옅은 ${ch.ELEMENT_KO[low]} ${result.elements[low]}%`] }) : W.say(...mark(T.MARK, ['괴강', '양인', '역마', '도화', '화개', '문창귀인', '건록', '천을귀인']), { line: T.LACK[low], basis: [`옅은 ${ch.ELEMENT_KO[low]} ${result.elements[low]}%`] }),
    result.pillars.hour === null && !result.strength.topCertain ? { text: '태어난 시각을 알면 이 부분은 달라질 수 있습니다.', basis: [] } : null
  ]);

  told.add(nature.star);

  // ── 일하는 방식 ──
  const rel = result.interactions, own = (p, types) => rel.find(r => types.includes(r.type) && r.part === 'branch' && r.members.length === 2 && r.members.some(m => m.pillar === p));
  const mClash = own('month', ['육충']), mJoin = own('month', ['육합']), pair = [rank[0], rank[1]].sort().join('·'), scarce = { 관성: 'noOfficer', 식상: 'noOutput', 재성: 'noWealth', 비겁: 'noSelf', 인성: 'noSeal' }[rank[4]];
  const work = section('work', [
    W.say({ line: T.WORK[P.month.branchTenGod], basis: [at('month', 'branch')] }),
    W.say({ line: T.PAIR[pair], basis: [...ofGroup(rank[0]).slice(0, 2), ...ofGroup(rank[1]).slice(0, 2)] }),
    W.say(mClash && { line: T.WORK_MARK.monthClash, basis: [tie(mClash)] }, mJoin && { line: T.WORK_MARK.monthJoin, basis: [tie(mJoin)] }, g[rank[4]] < 6 && { line: T.WORK_MARK[scarce], basis: [`옅은 ${rank[4]} ${g[rank[4]]}%`] }, ...mark(T.WORK_MARK, ['문창귀인', '역마', '화개']), { line: T.WORK_MARK[scarce], basis: [`옅은 ${rank[4]} ${g[rank[4]]}%`] }, { line: T.WORK_MARK.plain, basis: [at('month', 'branch')] })
  ]);

  // ── 관계 ──
  const bondOrder = ['육충', '육합', '형', '원진', '해', '파', '반합'], bonds = rel.filter(r => bondOrder.includes(r.type) && r.members.length === 2 && r.members.some(m => m.pillar === 'day')).sort((a, b) => b.adjacent - a.adjacent || bondOrder.indexOf(a.type) - bondOrder.indexOf(b.type));
  const bond = bonds[0], partner = bond?.members.find(m => m.pillar !== 'day').pillar;
  const relation = section('relation', [
    W.say({ line: T.RELATION[P.day.branchTenGod], basis: [at('day', 'branch')] }),
    bond ? { text: T.BOND[bond.type].replace('%', T.WHO[partner]), basis: [tie(bond)] } : W.say({ line: T.BOND.none, basis: [at('day', 'branch')] }),
    W.say({ line: T.STAGE[P.day.lifeStage], basis: [`일지 12운성 ${P.day.lifeStage}`] })
  ]);

  // ── 돈 다루는 습관 ──
  const wealth = g.재성, flow = result.tenGodDetail.편재 ?? 0, fix = result.tenGodDetail.정재 ?? 0, shown = holders((e, t) => G(t) === '재성');
  const kind = wealth < 3 ? 'none' : wealth < 13 ? 'light' : wealth > 30 ? band === 'strong' ? 'heavyStrong' : 'heavyWeak' : flow > fix ? 'midFlow' : 'midFix';
  const aim = ch.ELEMENTS[((d >> 1) + 2) % 5], aimBasis = [`재성의 오행 ${ch.ELEMENT_KO[aim]}`];
  const helper = rank.find(k => k !== '재성');
  const money = section('money', [
    W.say({ line: T.MONEY[kind], basis: shown.length ? shown : [`재성 ${wealth}%`] }, { line: T.MONEY.light, basis: [`재성 ${wealth}%`] }),
    W.say({ line: T.MONEY_FOR[aim][flow > fix ? 0 : 1], basis: aimBasis }, { line: T.MONEY_FOR[aim], basis: aimBasis }),
    W.say({ line: T.MONEY_BY[kind.startsWith('heavy') ? '재성' : helper], basis: ofGroup(kind.startsWith('heavy') ? '재성' : helper).slice(0, 3) })
  ]);

  // ── 쉬는 방법 ──
  const want = result.favorable[0].element;
  const evenly = result.elements[high] < 33 && result.elements[low] >= 6; // 하나라도 옅은 기운이 있으면 「고르게 섞였다」고 하지 않는다
  const rest = section('rest', [
    W.say({ line: T.REST[want], basis: [`도움 되는 기운 ${ch.ELEMENT_KO[want]}`] }),
    W.say({ line: T.TIRED[evenly ? 'even' : high], basis: !evenly ? [`짙은 ${ch.ELEMENT_KO[high]} ${result.elements[high]}%`] : ['고르게 섞인 다섯 기운'] }),
    P.hour ? { text: T.EVENING[ch.BRANCHES.indexOf(P.hour.branch)], basis: [at('hour', 'branch')] } : null
  ]);
  const sections = [nature, work, relation, money, rest];
  // 긴 풀이(saju-deep.js)가 고를 열쇠. 짧은 글을 고른 값과 같은 값을 그대로 넘긴다
  const keys = { young: stageOf(result, when ?? {}) !== 'adult', stem: result.dayMaster.stemKo, force: `${rank[0]}_${band}`, work: P.month.branchTenGod, relation: P.day.branchTenGod, bond: bond ? bond.type : 'none', money: kind, rest: want };

  // ── 지금 대운과 올해 흐름 ── 연·월을 주지 않으면 쓰지 않는다
  // 해와 달은 입춘과 절기로 정한다. 입춘 전이면 앞 해의 끝자락임을 알리고 새해 흐름을 이어 준다.
  if (Number.isInteger(when?.year) && result.years.some(y => y.year === when.year)) {
    const now = cal.sajuTime(when.year, when.month, when.day), luckYear = y => ({ year: y, ...ch.describe(ch.yearGz(y), d) }), Y = luckYear(now.year), next = now.before ? luckYear(now.year + 1) : null, main = next ?? Y;
    const c = result.luck.cycles.findLast(x => x.startYear <= when.year), parts = [], yearBasis = y => `세운 ${y.name}(${y.stem}${y.branch})`;
    keys.year = main.tenGod;
    if (c) {
      keys.luck = c.tenGod;
      const into = when.year - c.startYear;
      const [what, tip] = T.CYCLE[c.tenGod];
      parts.push({ text: `지금은 ${what} 때로 봅니다(${c.name} 대운, ${c.startYear}~${c.startYear + 9}년). ${tip}`, basis: [`대운 ${c.name}(${c.stem}${c.branch})`] }, W.say({ line: T.CYCLE_PART[into < 3 ? 0 : into < 7 ? 1 : 2], basis: [] }));
    } else if (result.luck.cycles.length) parts.push({ text: T.CYCLE_NONE, basis: [at('month', 'branch')] });
    if (next) parts.push({ text: `${turnNotice(when, now)} 저무는 ${Y.name}년은 ${T.YEAR[Y.tenGod].split('. ')[0].replace('해로 봅니다', '해였다고 봅니다')}.`, basis: [yearBasis(Y)] });
    parts.push({ text: `${next ? '다가오는 ' : ''}${main.year}년(${main.name}년)은 ${T.YEAR[main.tenGod]}`, basis: [yearBasis(main)] });
    const touch = p => ch.relationsBetween([{ pillar: 'luck', idx: idx(main) }, { pillar: p, idx: idx(P[p]) }]).filter(r => r.part === 'branch').map(r => r.type), dt = touch('day'), mt = touch('month');
    const key = dt.includes('육충') ? 'dayClash' : dt.includes('육합') ? 'dayJoin' : mt.includes('육충') ? 'monthClash' : mt.includes('육합') ? 'monthJoin' : dt.some(t => ['형', '해', '원진', '파'].includes(t)) ? 'rub' : 'calm';
    parts.push(W.say({ line: T.YEAR_TIE[key], basis: [`세운 ${main.branchKo}(${main.branch})`, key.startsWith('month') ? at('month', 'branch') : at('day', 'branch')] }));
    if (now.month !== null) {
      const i = ch.monthGz(ch.yearGz(now.year) % 10, now.month), x = ch.describe(i, d);
      const s = G(x.tenGod), b2 = G(x.branchTenGod), A = T.MONTH[s][i % 2][0], B = T.MONTH[b2][s === b2 ? 1 - i % 2 : i % 2][1];
      parts.push({ text: `${when.month}월${now.month === when.month % 12 ? '' : ' 초'}에는 ${A} 데 시간을 쓰면 좋고, ${B}에도 알맞습니다.`, basis: [`월운 ${x.name}(${x.stem}${x.branch})`] });
    }
    sections.push(section('flow', parts));
  }
  for (const s of sections) delete s.star;
  return { headline: T.HEAD[d][season], sections, keys };
}
