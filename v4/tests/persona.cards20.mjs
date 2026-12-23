// 가상 인물 스무 명의 결과 카드를 나란히 적는다. 사람이 읽고 되풀이와 심심한 말을 고르기 위한 것.
// node v4/tests/persona.cards20.mjs > v4/docs/persona-cards-20.md
import { createEngine, result } from '../engine/persona.js';
import { PLANS } from '../engine/scenes.js';
import { computeSaju } from '../engine/saju.js';
import { resultCards } from '../engine/persona-cards.js';
import { play } from './persona.sim.mjs';

const ANIMALS = Object.fromEntries([...'子丑寅卯辰巳午未申酉戌亥'].map((c, i) => [c, ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'sheep', 'monkey', 'rooster', 'dog', 'pig'][i]]));
const COLORS = Object.fromEntries([...'甲乙丙丁戊己庚辛壬癸'].map((c, i) => [c, ['blue', 'red', 'yellow', 'white', 'black'][i >> 1]]));
const engine = createEngine();

/** i번째 가상 인물. 태어난 날과 고른 답 모두 지어낸 것 */
export function person(i, salt = 2025) {
  const who = i < 13 ? 'clear' : i < 18 ? 'mixed' : 'none';
  const how = who === 'none' ? 'random' : i % 3 === 2 ? 'blind' : 'near';
  const short = i % 5 === 4;
  const birth = { year: 1956 + ((i * 17) % 53), month: 1 + ((i * 5) % 12), day: 2 + ((i * i * 3 + i * 7) % 26), hour: (i * 5) % 24, minute: 20, gender: i % 2 ? 'F' : 'M', calendar: 'solar' };
  const age = 2026 - birth.year;
  const { s } = play(engine, { plan: short ? PLANS.short : PLANS.full, who, how, i, salt, untilAge: age, more: i % 4 === 1 ? 1 : 0 });
  const saju = computeSaju(birth);
  const { stem, branch } = saju.pillars.year;
  const r = result(s);
  return { who, how, short, more: i % 4 === 1, age, r, cards: resultCards(r, { animal: ANIMALS[branch], color: COLORS[stem], saju, age }) };
}

const SURE = { clear: '뚜렷', leaning: '조금', open: '모름' };
const WHO = { clear: '성향이 뚜렷하게 정해진 사람', mixed: '갈래마다 절반쯤만 뚜렷한 사람', none: '아무렇게나 고른 사람' };
const quote = (x) => (x.why.length ? ` *왜? ${x.because ? `${x.because} ` : ''}${x.why.map((w) => w.text).join(' / ')}*` : '');
const fold = (rows) => (rows.length ? ['', '<details><summary>더 보기</summary>', '', ...rows, '', '</details>'] : []);

function page() {
  const out = [];
  const say = (...x) => out.push(...x);
  say('# 가상 인물 스무 명의 결과 카드', '',
    '사람이 나란히 읽고 되풀이되는 말, 누구에게나 맞는 말을 고르기 위한 문서입니다. 모두 셈으로 만든 가상 인물이고, 태어난 날도 지어낸 것입니다.', '',
    '「뚜렷」「조금」「모름」은 그 말을 받쳐 주는 답이 얼마나 모였는지입니다. 기울임 글씨는 화면의 「왜?」에 나오는, 이 인물이 실제로 고른 것입니다. 「몇 번 골랐습니다」는 실제로 센 수입니다. 화면에는 카드마다 굵은 글과 그 아래 작은 글만 먼저 보이고, 「더 보기」 안의 글은 눌러야 보입니다. 별호 카드 아래에는 「별호 속 이야기와 숫자는 비유입니다. 실제로 세어 보지는 않았습니다.」라는 안내가 늘 붙습니다.', '',
    '다시 만들기: `node v4/tests/persona.cards20.mjs > v4/docs/persona-cards-20.md`', '');
  const people = Array.from({ length: 20 }, (_, i) => person(i));
  say('## 별호만 나란히', '', '| | 별호 | 한 줄 | 세기 |', '|---|---|---|---|');
  people.forEach((p, i) => { const c = p.cards[0]; say(`| ${i + 1} | ${c.name} | ${c.text} | ${SURE[c.tier]} |`); });
  people.forEach((p, i) => {
    const c = Object.fromEntries(p.cards.map((x) => [x.id, x]));
    const head = (card) => card.front.flatMap((f) => ['', `**${f.big}**  `, `${[f.small, f.tier === 'clear' ? '' : `[${SURE[f.tier]}]`].filter(Boolean).join(' ')}`]);
    const row = (x) => `- ${x.title}: ${x.text} [${SURE[x.tier]}]${quote(x)}`;
    say('', `## ${i + 1}. ${c.nickname.name}`, '', `${p.age}세 · ${p.short ? '지름길' : '긴 길'}${p.more ? ' + 조금 더 걷기' : ''} · ${WHO[p.who]}`, '',
      '### 별호', ...head(c.nickname), ...fold([quote(c.nickname).trim()].filter(Boolean)), '',
      '### 나라는 국밥', ...head(c.gukbap), ...fold(c.gukbap.items.map((x) => (x.dims ? `- ${x.name} — ${x.text}` : `- ${x.name}: ${x.amount}. ${x.text} [${SURE[x.tier]}]${quote(x)}`))), '',
      '### 길에서 만난 이들이 본 나', ...head(c.witness), ...fold([`*실제로 고른 것: ${c.witness.items[0].value}*`, '', ...c.witness.items.slice(1).map((x) => `- ${x.who} — ${x.text} *실제로 고른 것: ${x.value}*`)]), '',
      '### 이럴 때 나는', ...head(c.daily), ...fold([...c.daily.items.filter((x) => !x.folded && x.why.length).map((x) => `- ${x.title}${quote(x)}`), ...c.daily.items.filter((x) => x.folded).map(row)]), '',
      '### 길동무', ...head(c.mates), ...fold(c.mates.items.map((x, k) => (k ? row(x) : `- ${x.title}${quote(x)}`))));
    if (c.grown) say('', '### 살며 기른 것', ...head(c.grown), ...fold([`*그때: ${c.grown.then.why[0].text} / 지금: ${c.grown.now.why[0].text}*`]));
    say('', '### 할아버지의 사주 한마디', ...head(c.saju), ...fold(c.saju.items.slice(1).map((x) => `- ${x.text}`)));
  });
  return out.join('\n');
}
if (process.argv[1]?.endsWith('persona.cards20.mjs')) console.log(page());
