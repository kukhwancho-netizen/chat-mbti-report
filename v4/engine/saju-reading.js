// 규칙으로 엮는 해석. 문장은 data/saju-text.js, 고르는 규칙은 여기에 있다.
import * as ch from './saju-chart.js';
import * as T from './data/saju-text.js';

// 「결|문장」을 나눈다
export function parseLine(line) {
  const cut = line.indexOf('|');
  if (cut < 0) return { text: line, axes: [] };
  return { text: line.slice(cut + 1), axes: line.slice(0, cut).split(',').map(a => [a.slice(0, -1), a.endsWith('+') ? 1 : -1]) };
}
const idx = p => ch.gz(ch.STEMS.indexOf(p.stem), ch.BRANCHES.indexOf(p.branch));
const G = god => ch.TEN_GOD_GROUP[god];
const SPOT = { stem: { year: '년간', month: '월간', day: '일간', hour: '시간' }, branch: { year: '년지', month: '월지', day: '일지', hour: '시지' } };

function makeWriter(result) {
  const P = result.pillars, settled = {}, day = idx(P.day), month = idx(P.month), year = idx(P.year), hour = P.hour ? idx(P.hour) : 0;
  let turn = 0;
  // 같은 뜻의 문장이 둘 이상이면 명식의 다른 글자로 고른다(난수 아님)
  const choose = (v, salt) => Array.isArray(v) ? v[ch.mod(year * 7 + month * 5 + day * 3 + hour + salt, v.length)] : v;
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
// 한 갈래 안에서 같은 이음말이 되풀이되지 않게 한다
const LINKS = { '또 ': '', '다만 ': '그리고 ', '특히 ': '' };
const section = (id, title, parts) => {
  const p = parts.filter(Boolean), used = new Set();
  const text = p.map(x => {
    const link = Object.keys(LINKS).find(l => x.text.startsWith(l)), again = link && used.has(link);
    for (const l in LINKS) if (x.text.startsWith(l) || x.text.includes('. ' + l)) used.add(l);
    return again ? LINKS[link] + x.text.slice(link.length) : x.text;
  }).join(' ');
  return { id, title, text, star: p.find(x => x.star)?.star, basis: [...new Set(p.flatMap(x => x.basis))] };
};

export function readSaju(result, when = {}) {
  if (!result?.ok) return { headline: '', sections: [] };
  const P = result.pillars, W = makeWriter(result), d = ch.STEMS.indexOf(result.dayMaster.stem), mb = ch.BRANCHES.indexOf(P.month.branch), season = Math.floor(ch.mod(mb - 2, 12) / 3);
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
  const nature = section('nature', '바탕 기질', [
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
  const work = section('work', '일하는 방식', [
    W.say({ line: T.WORK[P.month.branchTenGod], basis: [at('month', 'branch')] }),
    W.say({ line: T.PAIR[pair], basis: [...ofGroup(rank[0]).slice(0, 2), ...ofGroup(rank[1]).slice(0, 2)] }),
    W.say(mClash && { line: T.WORK_MARK.monthClash, basis: [tie(mClash)] }, mJoin && { line: T.WORK_MARK.monthJoin, basis: [tie(mJoin)] }, g[rank[4]] < 6 && { line: T.WORK_MARK[scarce], basis: [`옅은 ${rank[4]} ${g[rank[4]]}%`] }, ...mark(T.WORK_MARK, ['문창귀인', '역마', '화개']), { line: T.WORK_MARK[scarce], basis: [`옅은 ${rank[4]} ${g[rank[4]]}%`] }, { line: T.WORK_MARK.plain, basis: [at('month', 'branch')] })
  ]);

  // ── 관계 ──
  const bondOrder = ['육충', '육합', '형', '원진', '해', '파', '반합'], bonds = rel.filter(r => bondOrder.includes(r.type) && r.members.length === 2 && r.members.some(m => m.pillar === 'day')).sort((a, b) => b.adjacent - a.adjacent || bondOrder.indexOf(a.type) - bondOrder.indexOf(b.type));
  const bond = bonds[0], partner = bond?.members.find(m => m.pillar !== 'day').pillar;
  const relation = section('relation', '관계', [
    W.say({ line: T.RELATION[P.day.branchTenGod], basis: [at('day', 'branch')] }),
    bond ? { text: T.BOND[bond.type].replace('%', T.WHO[partner]), basis: [tie(bond)] } : W.say({ line: T.BOND.none, basis: [at('day', 'branch')] }),
    W.say({ line: T.STAGE[P.day.lifeStage], basis: [`일지 12운성 ${P.day.lifeStage}`] })
  ]);

  // ── 돈 다루는 습관 ──
  const wealth = g.재성, flow = result.tenGodDetail.편재 ?? 0, fix = result.tenGodDetail.정재 ?? 0, shown = holders((e, t) => G(t) === '재성');
  const kind = wealth < 3 ? 'none' : wealth < 13 ? 'light' : wealth > 30 ? band === 'strong' ? 'heavyStrong' : 'heavyWeak' : flow > fix ? 'midFlow' : 'midFix';
  const aim = ch.ELEMENTS[((d >> 1) + 2) % 5], aimBasis = [`${flow > fix ? '편재' : '정재'}의 오행 ${ch.ELEMENT_KO[aim]}`];
  const helper = rank.find(k => k !== '재성');
  const money = section('money', '돈 다루는 습관', [
    W.say({ line: T.MONEY[kind], basis: shown.length ? shown : [`재성 ${wealth}%`] }, { line: T.MONEY.light, basis: [`재성 ${wealth}%`] }),
    W.say({ line: T.MONEY_FOR[aim][flow > fix ? 0 : 1], basis: aimBasis }, { line: T.MONEY_FOR[aim], basis: aimBasis }),
    W.say({ line: T.MONEY_BY[kind.startsWith('heavy') ? '재성' : helper], basis: ofGroup(kind.startsWith('heavy') ? '재성' : helper).slice(0, 3) })
  ]);

  // ── 쉬는 방법 ──
  const want = result.favorable[0].element;
  const rest = section('rest', '쉬는 방법', [
    W.say({ line: T.REST[want], basis: [`도움 되는 기운 ${ch.ELEMENT_KO[want]}`] }),
    W.say({ line: T.TIRED[result.elements[high] >= 33 ? high : 'even'], basis: result.elements[high] >= 33 ? [`짙은 ${ch.ELEMENT_KO[high]} ${result.elements[high]}%`] : ['고르게 섞인 다섯 기운'] }),
    P.hour ? { text: T.EVENING[ch.BRANCHES.indexOf(P.hour.branch)], basis: [at('hour', 'branch')] } : null
  ]);
  const sections = [nature, work, relation, money, rest];

  // ── 지금 대운과 올해 흐름 ── 연·월을 주지 않으면 쓰지 않는다
  const Y = Number.isInteger(when?.year) ? result.years.find(y => y.year === when.year) : null;
  if (Y) {
    const c = result.luck.cycles.findLast(x => x.startYear <= Y.year), parts = [];
    if (c) {
      const into = Y.year - c.startYear;
      const [what, tip] = T.CYCLE[c.tenGod];
      parts.push({ text: `지금은 ${what} 때로 봅니다(${c.name} 대운, ${c.startYear}~${c.startYear + 9}년). ${tip}`, basis: [`대운 ${c.name}(${c.stem}${c.branch})`] }, W.say({ line: T.CYCLE_PART[into < 3 ? 0 : into < 7 ? 1 : 2], basis: [] }));
    } else if (result.luck.cycles.length) parts.push({ text: T.CYCLE_NONE, basis: [at('month', 'branch')] });
    parts.push({ text: `${c ? '그중 ' : ''}${Y.year}년(${Y.name}년)은 ${T.YEAR[Y.tenGod]}`, basis: [`세운 ${Y.name}(${Y.stem}${Y.branch})`] });
    const touch = p => ch.relationsBetween([{ pillar: 'luck', idx: idx(Y) }, { pillar: p, idx: idx(P[p]) }]).filter(r => r.part === 'branch').map(r => r.type), dt = touch('day'), mt = touch('month');
    const key = dt.includes('육충') ? 'dayClash' : dt.includes('육합') ? 'dayJoin' : mt.includes('육충') ? 'monthClash' : mt.includes('육합') ? 'monthJoin' : dt.some(t => ['형', '해', '원진', '파'].includes(t)) ? 'rub' : 'calm';
    parts.push(W.say({ line: T.YEAR_TIE[key], basis: [`세운 ${Y.branchKo}(${Y.branch})`, key.startsWith('month') ? at('month', 'branch') : at('day', 'branch')] }));
    if (Number.isInteger(when.month) && when.month >= 1 && when.month <= 12) {
      // 양력 달의 대부분을 차지하는 월건: 1월은 앞해 축월, 2월은 인월 …
      const owner = when.month === 1 ? Y.year - 1 : Y.year, b = when.month % 12, i = ch.monthGz(ch.yearGz(owner) % 10, b), x = ch.describe(i, d);
      const s = G(x.tenGod), b2 = G(x.branchTenGod), A = T.MONTH[s][i % 2][0], B = T.MONTH[b2][s === b2 ? 1 - i % 2 : i % 2][1];
      parts.push({ text: `${when.month}월에는 ${A} 데 시간을 쓰면 좋고, ${B}에도 알맞습니다.`, basis: [`월운 ${x.name}(${x.stem}${x.branch})`] });
    }
    sections.push(section('flow', '지금 대운과 올해 흐름', parts));
  }
  for (const s of sections) delete s.star;
  return { headline: T.HEAD[d][season], sections };
}
