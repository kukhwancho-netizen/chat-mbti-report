// 결과 카드 앞면과 다섯 칸 눈금 줄의 꼴. 내 카드 화면(cards.js), 엽서를 보내는 종이(share.js), 받은 엽서(note.js)가 함께 쓴다.
// 3D와 엔진을 부르지 않는다(받은 엽서는 게임이 다 열리기 전에 뜬다). 글은 모두 esc를 거쳐 들어간다.
import { esc } from './ui.js';
import { glue } from './labels.js';

const list = (v) => (Array.isArray(v) ? v : []);
/** 카드 구석의 표시 글. */
export const TIER = { clear: '뚜렷', leaning: '조금', open: '모름' };

/** 카드 앞면: 큰 글과 작은 글. 카드 종류에 따라 놓는 차례와 글씨가 다르다. */
export function frontHtml(c) {
  return list(c.front).map((f) => {
    const big = esc(f.big || ''), small = esc(f.small || '');
    if (c.kind === 'nickname' || c.kind === 'gukbap') return `<div class="fr"><p class="nm">${esc(glue(f.big || ''))}</p>${small ? `<p class="say">${small}</p>` : ''}</div>`;
    if (c.kind === 'witness') return `<div class="fr"><p class="big">${big}</p>${small ? `<p class="by">${small}의 말</p>` : ''}</div>`;
    if (c.kind === 'saju') return `<div class="fr"><p class="big">${big}</p>${small ? `<p class="say">${small}</p>` : ''}</div>`;
    return `<div class="fr">${small ? `<p class="lab">${small}</p>` : ''}<p class="big">${big}</p></div>`;
  }).join('');
}

// 다섯 칸: 왼쪽부터 뚜렷 −, 조금 −, 모름, 조금 +, 뚜렷 +. 실려 오는 값은 0 모름, 1 조금 −, 2 조금 +, 3 뚜렷 −, 4 뚜렷 + (engine/persona-cards-note.js)
const CELL = [2, 1, 3, 0, 4];
/**
 * 갈래 하나의 다섯 칸 줄. r = { name, minus, plus, state }, words = [뚜렷, 조금, 아직 모름]. 칸은 하나만 채운다(점과 띠는 그리지 않는다).
 * 화면낭독기에는 한 줄로 읽힌다: 「기운을 얻는 쪽: 조용한 데서 힘을 모으는 편, 조금」.
 */
export function scaleRow(r, words = ['뚜렷', '조금', '아직 모름']) {
  const s = r.state | 0, on = CELL[s] == null ? 2 : CELL[s], up = s === 2 || s === 4, side = s ? (up ? r.plus : r.minus) : '', say = s ? `${side}, ${words[s >= 3 ? 0 : 1]}` : words[2];
  return `<div class="pc-row s${s}" role="img" aria-label="${esc(`${r.name}: ${say}`)}"><p class="pc-rn" aria-hidden="true">${esc(r.name)}</p><p class="pc-cells" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => `<i${i === on ? ' class="on"' : ''}></i>`).join('')}</p><p class="pc-sides" aria-hidden="true"><span${s && !up ? ' class="on"' : ''}>${esc(r.minus)}</span><span${s && up ? ' class="on"' : ''}>${esc(r.plus)}</span></p></div>`;
}
