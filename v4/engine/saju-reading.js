// 해석(첫 동작판). 규격 모양을 먼저 맞추고 이후 넓힌다.
import * as ch from './saju-chart.js';
export function readSaju(result, when = {}) {
  if (!result?.ok) return { headline: '', sections: [] };
  const d = result.dayMaster, g = result.tenGods, top = Object.keys(g).sort((a, b) => g[b] - g[a]);
  const N = { 甲: '곧게 크는 나무', 乙: '휘며 뻗는 덩굴', 丙: '넓게 비추는 볕', 丁: '가까이 밝히는 등불', 戊: '묵직한 산', 己: '잘 갈아 둔 밭', 庚: '벼리기 전의 쇠', 辛: '곱게 다듬은 쇠', 壬: '멀리 가는 강물', 癸: '스며드는 이슬' }[d.stem];
  const G = { 비겁: ['제 방식대로 해 볼 때 힘이 나는', '내 몫과 네 몫을 먼저 정하는'], 식상: ['떠오른 것을 밖으로 꺼내야 시원한', '즐거운 데 먼저 쓰는'], 재성: ['눈에 보이는 결과를 챙기는', '쓰임새를 따져 움직이는'], 관성: ['맡은 일의 순서를 지키는', '정해 둔 선을 넘지 않으려는'], 인성: ['충분히 알아본 뒤 움직이는', '오래 살펴보고 정하는'] };
  const y = result.years.find(v => v.year === when.year), c = result.luck.cycles.findLast(v => v.startYear <= (when.year ?? 0));
  const P = result.pillars, sections = [
    ['nature', '바탕 기질', `${N}에 빗대는 날에 태어났습니다. ${G[top[0]][0]} 편으로 읽습니다.`, [d.stem, P.month.branch]],
    ['work', '일하는 방식', `일할 때는 ${G[top[0]][0]} 쪽과 ${G[top[1]][0]} 쪽이 번갈아 나옵니다.`, [P.month.stem, P.month.branch]],
    ['relation', '관계', `가까운 사이에서는 ${ch.TEN_GOD_GROUP[P.day.branchTenGod] === '비겁' ? '친구처럼 나란히 서는' : '서로 다른 몫을 나누는'} 쪽이 편합니다.`, [P.day.branch]],
    ['money', '돈 다루는 습관', `돈은 ${G[top[0]][1]} 버릇이 있다고 봅니다.`, [P.month.branch]],
    ['rest', '쉬는 방법', `${result.favorable[0].elementKo}의 기운을 채우는 쉼이 맞습니다. ${result.favorable[0].reason}`, [P.month.branch]]
  ].map(([id, title, text, basis]) => ({ id, title, text, basis }));
  if (c || y) sections.push({ id: 'flow', title: '지금 대운과 올해 흐름', text: `${c ? `지금은 ${c.name} 대운입니다. ` : ''}${y ? `${y.year}년 ${y.name}년에는 ${G[ch.TEN_GOD_GROUP[y.tenGod]][0]} 마음이 커지기 쉽습니다.` : ''}`.trim(), basis: [c?.stem, c?.branch, y?.stem, y?.branch].filter(Boolean) });
  return { headline: `허허, ${N} 같은 날에 났구나.`, sections };
}
