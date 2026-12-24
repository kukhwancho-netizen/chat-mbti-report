// 길에서 생긴 것의 작은 그림과 그것을 놓는 꼴(쪽지, 두 줄). 글자만 만들어 돌려주고 화면은 부르는 쪽이 붙인다.
// 그림은 바깥 파일 없이 여기 적은 작은 2D 그림(SVG) 일곱 가지다. 그림 방향이 정해지면 이 파일의 KEEP_ART와 app.css의 .kp·.keep-note·.kr만 다시 입히면 된다.
// 일곱 가지는 크기와 놓이는 방식이 모두 같다. 어느 것에도 따로 표시를 붙이지 않는다.
import { esc } from './ui.js';
import { NEXT } from './story.js';

const svg = (body) => `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><g stroke-linejoin="round">${body}</g><path d="M9.5 25.5l2.6-3M13 27.2l2.4-2.8M19.5 10.5l2.2-2.4M22 13l1.9-2.1M20.5 24.5l-1.8-2.4" fill="none" stroke="#a8623e" stroke-width=".9" stroke-linecap="round" opacity=".34"/></svg>`; // 끝의 짧은 획들은 색연필 결
// 병 하나를 두 고장이 함께 쓴다(장터는 소리, 별 뜨는 고개는 빛). 속에 든 것만 다르다.
const bottle = (glass, inside) => `<rect x="13" y="3.5" width="6" height="4.5" rx="1.3" fill="#b9814c"/><path d="M12.5 8h7v3.2c3 1.4 5 4.4 5 7.9a8.5 8.5 0 0 1-17 0c0-3.5 2-6.5 5-7.9z" fill="${glass}" stroke="#96664c" stroke-width="1.4" stroke-linejoin="round"/>${inside}<path d="M10.6 15.5q.9-1.9 2.4-2.7" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>`;
export const KEEP_ART = Object.freeze({
  // 소리 한 병: 병 속에 물결 같은 소리 두 줄
  market: svg(bottle('#e4f0e2', '<path d="M11.5 19.2q2.25-2.8 4.5 0t4.5 0" fill="none" stroke="#e0913f" stroke-width="1.7" stroke-linecap="round"/><path d="M13 23q1.5-2 3 0t3 0" fill="none" stroke="#e0913f" stroke-width="1.5" stroke-linecap="round"/>')),
  // 널 한 쪽: 나뭇결 두 줄과 못 자국 둘
  bridge: svg('<g transform="rotate(-14 16 16)"><rect x="4" y="11" width="24" height="10" rx="2.2" fill="#e2b27a" stroke="#8f5c43" stroke-width="1.4"/><path d="M8.5 14.5h9M13 18h10.5" stroke="#9a6f43" stroke-width="1.2" stroke-linecap="round"/><circle cx="7.5" cy="18" r="1" fill="#7a4a34"/><circle cx="24.5" cy="14" r="1" fill="#7a4a34"/></g>'),
  // 접은 그림자 한 장: 한 번 접은 짙은 종이
  inn: svg('<path d="M7 7.5h12.5L25 13v11.5H7z" fill="#a97c9e" stroke="#7a4a58" stroke-width="1.4" stroke-linejoin="round"/><path d="M19.5 7.5V13H25z" fill="#dcb4c8" stroke="#7a4a58" stroke-width="1.4" stroke-linejoin="round"/><path d="M7.8 17h16.4" stroke="#7a4a58" stroke-width="1.1" stroke-dasharray="2 2.2" stroke-linecap="round"/>'),
  // 풀씨 한 알: 씨 한 알에 갓털
  stairs: svg('<path d="M16 28c-1.7-1.9-1.7-4.3 0-6.2 1.7 1.9 1.7 4.3 0 6.2z" fill="#8a6a3c"/><path d="M16 22V12.5" stroke="#7d9150" stroke-width="1.3" stroke-linecap="round"/><path d="M16 12.5 8.5 8M16 12.5l-4.5-7M16 12.5V4M16 12.5l4.5-7M16 12.5 23.5 8" fill="none" stroke="#9db36b" stroke-width="1.2" stroke-linecap="round"/><g fill="#e9f0cf" stroke="#9db36b" stroke-width=".8"><circle cx="8.5" cy="8" r="1.5"/><circle cx="11.5" cy="5.5" r="1.5"/><circle cx="16" cy="4" r="1.5"/><circle cx="20.5" cy="5.5" r="1.5"/><circle cx="23.5" cy="8" r="1.5"/></g>'),
  // 반짝이 한 줌: 크고 작은 반짝이 셋
  ferry: svg('<path d="M15 5l1.9 5.6 5.6 1.9-5.6 1.9L15 20l-1.9-5.6-5.6-1.9 5.6-1.9z" fill="#ffd070" stroke="#b9772c" stroke-width="1.2" stroke-linejoin="round"/><path d="M23.5 16l1 2.9 2.9 1-2.9 1-1 2.9-1-2.9-2.9-1 2.9-1z" fill="#ffe9a8" stroke="#b9772c" stroke-width="1" stroke-linejoin="round"/><path d="M9 19.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" fill="#ffe9a8" stroke="#b9772c" stroke-width="1" stroke-linejoin="round"/><circle cx="24" cy="8" r="1.2" fill="#8fc7dc"/><circle cx="16.5" cy="25.5" r="1.1" fill="#8fc7dc"/>'),
  // 노래 한 잎: 잎 한 장에 음표 하나
  flood: svg('<path d="M6 23C6 12.5 14 6 26.5 6c0 12-6.5 20-16.5 20z" fill="#b4cf84" stroke="#74743c" stroke-width="1.4" stroke-linejoin="round"/><path d="M7.5 25 13 19.5" stroke="#74743c" stroke-width="1.3" stroke-linecap="round"/><ellipse cx="15" cy="19.5" rx="2.2" ry="1.7" fill="#5a4030" transform="rotate(-18 15 19.5)"/><path d="M17 19V11.5l4-1.3" fill="none" stroke="#5a4030" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'),
  // 빛 한 병: 병 속에 빛 한 점
  starpass: svg(bottle('#f7f1d8', '<circle cx="16" cy="20" r="3.4" fill="#ffd070"/><path d="M16 14.3v1.5M16 24.2v1.5M10.3 20h1.5M20.2 20h1.5M12.2 16.2l1 1M18.8 22.8l1 1M19.8 16.2l-1 1M13.2 22.8l-1 1" stroke="#e0a53a" stroke-width="1.2" stroke-linecap="round"/>')),
});
/** 꼴 그림 하나(둥근 바탕에 얹는다). 모르는 고장이면 빈 바탕. fresh: 방금 생긴 것(나오는 움직임만 다르고 꼴과 크기는 같다) */
export const keepIcon = (region, { fresh = false } = {}) => `<span class="kp${fresh ? ' new' : ''}" data-keep="${esc(region)}">${KEEP_ART[region] || ''}</span>`;

/** 쉬는 자리의 쪽지 안쪽: 그림 + 「깨진 단지에서 · 소리 한 병」 + 이름. 표에 없는 답은 꼴 이름만 적는다 */
export function noteHtml(keep) {
  const head = [keep.from, keep.name ? keep.shape : ''].filter(Boolean).join(' · ');
  return `${keepIcon(keep.region)}<span class="kn">${head ? `<small>${esc(head)}</small>` : ''}<b>${esc(keep.name || keep.shape)}</b></span>`;
}

const things = (bundle) => (Array.isArray(bundle) ? bundle.filter((b) => b && b.item) : []);
const said = (keeps) => (Array.isArray(keeps) ? keeps : []).map((k) => k.name || k.shape).join(', ');
/**
 * 두 줄: 「올 때부터 들고 있던 것」(보따리에 든 것)과 「길에서 생긴 것」(지난 만큼). 풀이 없이 나란히 놓는다.
 * 가진 것만 놓고 빈 칸은 그리지 않는다. names: 아래에 쪽지 글을 한 줄씩 함께 적는다(발자취 창). fresh: 방금 생긴 고장.
 */
export function rowsHtml(bundle, keeps, { names = false, fresh = null } = {}) {
  const B = things(bundle), K = Array.isArray(keeps) ? keeps : [], [k0, k1] = NEXT.pocket.rows;
  if (!B.length && !K.length) return '';
  const row = (label, say, body) => `<div class="kr-row" role="group" aria-label="${esc(`${label}: ${say}`)}"><span class="kr-k">${esc(label)}</span><span class="kr-v">${body}</span></div>`;
  return `<div class="kr" data-keeps="${K.length}">${B.length ? row(k0, B.map((b) => b.item.name).join(', '), B.map((b) => `<i class="kt" style="--c:${esc(b.item.color || '')}" title="${esc(b.item.name)}" aria-hidden="true">${esc(b.char)}</i>`).join('')) : ''}${
    K.length ? row(k1, said(K), K.map((k) => keepIcon(k.region, { fresh: k.region === fresh })).join('')) : ''}${
    names && K.length ? `<ul class="kr-n">${K.map((k) => `<li>${esc(k.text)}</li>`).join('')}</ul>` : ''}</div>`;
}
/** 두 줄을 글로(화면낭독기와 글자 화면). 가진 것이 없는 줄은 뺀다 */
export function rowsSay(bundle, keeps) {
  const B = things(bundle), K = Array.isArray(keeps) ? keeps : [], [k0, k1] = NEXT.pocket.rows;
  return [B.length ? `${k0}: ${B.map((b) => b.item.name).join(', ')}` : '', K.length ? `${k1}: ${said(K)}` : ''].filter(Boolean).join('. ');
}
/** 지난 여정 목록의 한 줄에 놓는 작은 그림들 */
export const keepsStrip = (keeps) => (Array.isArray(keeps) && keeps.length ? `<span class="kr-v sm" role="img" aria-label="${esc(`${NEXT.pocket.rows[1]}: ${said(keeps)}`)}">${keeps.map((k) => keepIcon(k.region)).join('')}</span>` : '');
