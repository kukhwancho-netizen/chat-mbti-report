// 결과 카드: 결과에 들어오면 먼저 한 장씩 넘겨 본다. 글과 차례는 engine/persona-cards.js가 정하고 여기서는 보이기만 한다.
// 먼저 보이는 것은 front뿐이다. folded와 「왜?」는 접어 두고, 별호의 note(비유라는 안내)는 늘 보인다. 카드는 id로 찾는다(일곱 장일 수 있다).
import { $, esc } from './ui.js';
import { soon } from './pulse.js';
import { STORY } from './story.js';

import { cleanName } from './labels.js';
import { THREE } from './kit.js';
import { washCalm } from './wash.js';
import { PEN } from './pen.js';
import { paintPage, penBox } from './draw.js';
import { hero, npc, bornLooks } from './cast.js';
import { NPC, ZODIAC, makeHero } from './animals.js';
import { STEM_COLORS } from './look.js';
import { imageSaver, noteSheet, linkText } from './share.js';
import { stampOwner } from './owner.js';
import { ownHtml, wireOwn } from './credits.js';
import { saltedResult } from './round.js';
import { frontHtml, TIER } from './card-front.js';

const hex = (n) => `#${(n >>> 0).toString(16).padStart(6, '0').slice(-6)}`;
// 카드 위로 내다보는 얼굴. 누구를 그릴지: 별호는 내가 고른 동물, 길에서 만난 이들이 본 나는 말한 이, 길동무는 강아지, 사주는 할아버지.
function whoOf(c, app) {
  if (c.kind === 'nickname') return app.look && app.look.animal ? { key: `me:${app.look.animal}:${app.look.color}`, make: () => hero({ style: { pack: false } }), paw: hex((STEM_COLORS[app.look.color] || STEM_COLORS.white).light) } : null;
  const role = c.kind === 'witness' ? (((list(c.items)[0] || {}).role && NPC[list(c.items)[0].role] && !NPC[list(c.items)[0].role].human) ? list(c.items)[0].role : 'merchant') : c.kind === 'mates' ? 'dog' : c.kind === 'saju' ? 'elder' : null;
  if (!role || (c.kind === 'witness' && !list(c.items).length)) return null;
  return { key: role, make: () => npc(role, { prop: false }), paw: NPC[role].human ? '#f3d3b8' : hex(NPC[role].color.light) };
}
/** 얼굴을 한 번만 그려 그림으로 쓴다(계속 그리지 않는다). 3D가 안 되면 빈 채로 돌려주고 카드는 글만 보인다. */
function facesFor(app, cards) {
  const store = (app.cardFacesOf === PEN.draw && app.cardFaces) || (app.cardFacesOf = PEN.draw, app.cardFaces = {}), need = cards.map((c) => whoOf(c, app)).filter((w) => w && !store[w.key]); if (!need.length) return store;
  return paint(store, need);
}
/**
 * 받은 엽서에 그릴 얼굴: 엽서에 적힌 동물을 본보기 그림의 털빛으로 한 번 그린 그림(data: 주소). 3D가 안 되거나 모르는 동물이면 null.
 * 내 모습(cast.js의 LOOK)과 내 카드의 얼굴 보관함(app.cardFaces)은 건드리지 않는다. 그린 것은 돌려주기만 하고 어디에도 두지 않는다.
 */
export function faceFor(animal) {
  if (!ZODIAC.includes(animal)) return null;
  return paint({}, [{ key: 'note', make: () => makeHero(animal, 'natural', { style: { pack: false } }) }]).note || null;
}
function paint(store, need) {
  const cv = document.createElement('canvas'); cv.width = 360; cv.height = 300; let r;
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (_) { return store; }
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1.2, .1, 30), sun = new THREE.DirectionalLight(0xfff4e0, 1.5); sun.position.set(1.5, 3, 4); sc.add(new THREE.HemisphereLight(0xffffff, 0xf0d8c0, 1.25), sun);
  try { for (const w of need) { if (store[w.key]) continue; const h = w.make(); try { sc.add(h.root); if (h.update) h.update(0, 0, true); h.root.updateMatrixWorld(true);
    const c = (h.head || h.root).getWorldPosition(new THREE.Vector3()), k = Math.max(.55, Math.min(1.2, c.y / 1.25)); /* 작은 동물도 얼굴이 같은 크기로 나오게 머리 높이에 맞춰 다가간다. 가슴 아래는 카드 뒤로 내려간다 */ const top = new THREE.Box3().setFromObject(h.head || h.root).max.y, half = Math.max(.85 * k, (top - c.y + .56 * k) / 1.33), mid = c.y - .5 * k + .33 * half; /* 귀와 갓 끝까지 들어오게 물러선다 */ cam.position.set(c.x + .25 * k, mid + .42 * k, c.z + half / Math.tan(Math.PI / 15)); cam.lookAt(c.x, mid, c.z); washCalm(r, sc, cam); store[w.key] = cv.toDataURL('image/png'); }
    finally { sc.remove(h.root); h.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); } } }
  catch (_) { /* 그림이 없으면 글만 보인다 */ }
  finally { r.dispose(); r.forceContextLoss(); }
  return store;
}
const list = (v) => (Array.isArray(v) ? v : []);
const ROUND = '"Gowun Dodum","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif', GOTHIC = '"Gowun Dodum","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';

// 고른 동물과 색(app.look)은 얼려 둔 답(app.answers)과 따로 담는다. 고르기 전이면 둘 다 비어 「여행자」(scenes.js의 TRAVELER)로 나온다.
// 카드의 글 고르기에 쓰는 씨앗 자리에는 판마다 따로 뽑은 소금(app.cardSalt)을 넣는다(round.js의 saltedResult). 소금은 글을 고르는 데만 쓰이고, 잰 값(눈금, 네 글자, 결)은 app.persona 그대로다.
// 소금이 없는 판(회차 0: 시험 길, 무작위 값을 못 뽑는 기기)은 옛 식대로 길 씨앗으로 고른다.
export function buildCards(app, look = app.look) {
  try { return list(app.engines.persona.resultCards(saltedResult(app.persona, app.cardSalt), { animal: (look && look.animal) || null, color: (look && look.color) || null, saju: app.saju || null, age: app.untilAge })); } catch (_) { return []; }
}
export const cardById = (cards, id) => list(cards).find((c) => c.id === id) || null;

// 까닭 줄: 첫 줄(because), 고른 일(why). 고른 일이 없을 때만 값(value)을 적는다.
function whyLines(o) {
  const out = [], push = (t) => { t = String(t || '').trim(); if (t && !out.includes(t)) out.push(t); };
  push(o.because); const w = list(o.why); if (!w.length && typeof o.value === 'string') push(o.value); w.forEach((x) => push(x.text)); return out;
}
const whyBox = (lines, cls = 'why') => (lines.length ? `<details class="${cls}"><summary>왜?</summary>${lines.map((t) => `<p>${esc(t)}</p>`).join('')}</details>` : '');
const itemHead = (it, kind) => (kind === 'gukbap' ? `${it.name || ''}${it.amount && it.amount !== '?' ? ` · ${it.amount}` : ''}` : (it.title || it.who || ''));

function cardHtml(c, asks, askable, head = '', link = null) {
  const shown = new Set(list(c.front).flatMap((f) => [f.big, f.small])), items = list(c.items);
  const jars = items.filter((it) => it.ask), folded = items.filter((it) => it.folded && !it.ask), open = items.filter((it) => !it.folded && !it.ask);
  const why = [...whyLines(c), ...open.flatMap(whyLines)].filter((t, i, a) => a.indexOf(t) === i);
  const ask = (a, html, cls) => { if (!askable) return ''; asks.push(a); return `<button type="button" class="${cls}" data-ask="${asks.length - 1}">${html}</button>`; };
  const jarHtml = jars.map((it) => (askable ? ask(it.ask, shown.has(it.text) ? `<b>${esc(it.name || it.title || '')}</b><span>우물에서 열기</span>` /* 앞면에 이미 크게 적힌 글은 단지에 한 번 더 적지 않는다 */ : `<b>${esc(it.name)}</b><span>${esc(it.text || '우물에서 열기')}</span>`, 'jar') : `<p class="fine2">${esc(it.name)}</p>`)).join('');
  const share = c.kind === 'share' ? `<div class="spick">${list(c.options).map((k) => `<button type="button" class="cbtn sm b2" data-share="${esc(k)}">${k === 'gukbap' ? '국밥 카드로' : '별호 카드로'}</button>`).join('')}</div>${link ? `<button type="button" class="cbtn sm b2 linkb" data-link>${esc(link.label)}</button><p class="fine2 lk">${esc(link.note)}</p>` : ''}` : '';
  return `<article class="pcard k-${esc(c.kind)}" data-card="${esc(c.id)}">${head ? `<p class="gname">${esc(head)}</p>` : ''}<h2 class="ribbon" tabindex="-1">${esc(c.title)}</h2>${c.kind === 'share' ? '' : `<i class="tier t-${esc(c.tier)}">${TIER[c.tier] || ''}</i>`}
    ${c.kind === 'share' ? `<p class="say">${esc(c.text || '')}</p>` : frontHtml(c)}${share}${jarHtml}
    ${c.text && c.kind !== 'share' && !shown.has(c.text) ? `<p class="fine2">${esc(c.text)}</p>` : ''}
    ${c.note ? `<p class="note">${esc(c.note)}</p>` : ''}${c.kind === 'nickname' ? `<p class="fine2" data-note="road">${esc(STORY.cardRoad)}</p>` : ''}
    ${!jars.length && c.ask ? ask(c.ask, '우물에서 더 떠올리기', 'cbtn sm b2 askb') : ''}
    ${folded.length ? `<details class="fold"><summary>${c.kind === 'gukbap' ? `들어간 것 ${folded.length}가지` : `더 보기 ${folded.length}`}</summary><ul>${folded.map((it) => { const h = itemHead(it, c.kind); return `<li>${h ? `<b>${esc(h)}</b>` : ''}<p>${esc(it.text || '')}</p>${whyBox(whyLines(it))}</li>`; }).join('')}</ul></details>` : ''}
    ${whyBox(why, 'why top')}${c.kind === 'share' ? ownHtml() : ''}</article>`;
}

/** 카드를 한 장씩 넘겨 본다. 끝나면 'detail'(자세한 풀이), 우물로 가면 'more'(app.moreOpt에 무엇을 물을지 담는다). */
export function showCards(app) {
  const cards = buildCards(app); if (!cards.length) return Promise.resolve('detail');
  const P = app.persona, askable = !app.viewPast && !!(P && P.more && P.more.left > 0 && app.engines.persona.extendSession); /* 지난 여정을 다시 볼 때는 더 묻지 않는다 */
  return new Promise((resolve) => {
    const root = $('div', 'cards'); root.setAttribute('role', 'region'); root.setAttribute('aria-label', '결과 카드');
    root.innerHTML = `<header class="cd-top"><span class="cd-n"></span><span class="sp"></span><button type="button" class="cbtn sm b2" data-a="detail">자세한 풀이</button></header><div class="cd-stage"></div><nav class="cd-bar" aria-label="카드 넘기기"><button type="button" class="cbtn b2" data-a="prev">앞 장</button><button type="button" class="cbtn" data-a="next">다음 장</button></nav>`;
    const stage = root.querySelector('.cd-stage'), num = root.querySelector('.cd-n'), prev = root.querySelector('[data-a=prev]'), next = root.querySelector('[data-a=next]');
    let at = 0, asks = [], gone = false; const faces = facesFor(app, cards), head = cleanName(app.name) ? `${cleanName(app.name)}의 ${STORY.title}` : STORY.title; /* 게임 이름은 첫 카드에만 */
    const done = (v) => { if (gone) return; gone = true; removeEventListener('keydown', key); root.remove(); resolve(v); };
    const show = (i, dir = 1, focus = true) => {
      at = Math.max(0, Math.min(cards.length - 1, i)); asks = []; const c = cards[at], last = at === cards.length - 1;
      const w = whoOf(c, app), pic = w && faces[w.key]; stage.innerHTML = `<div class="pwrap${pic ? ' has' : ''}"${pic ? ` style="--paw:${w.paw}"` : ''}>${pic ? `<img class="peek" src="${pic}" alt=""><i class="paw l"></i><i class="paw r"></i>` : ''}${cardHtml(c, asks, askable, at === 0 ? head : '', c.kind === 'share' ? linkText(app) : null)}</div>`; const el = stage.querySelector('.pcard'); el.style.setProperty('--from', `${dir * 46}px`);
      num.textContent = `${at + 1} / ${cards.length}`; prev.disabled = at === 0; next.textContent = last ? '자세한 풀이 보기' : '다음 장'; next.classList.toggle('green', last);
      el.querySelectorAll('[data-ask]').forEach((b) => { b.onclick = () => { app.moreOpt = asks[+b.dataset.ask]; done('more'); }; });
      el.querySelectorAll('[data-share]').forEach((b) => { b.onclick = () => shareCardSheet(app, b.dataset.share); });
      el.querySelectorAll('[data-link]').forEach((b) => { b.onclick = () => openNoteSheet(app); }); wireOwn(el, app);
      app.ui.announce(`${c.title}, ${at + 1}번째 카드. ${list(c.front).map((f) => f.big).join(' ')}`); if (focus) el.querySelector('.ribbon').focus({ preventScroll: true });
    };
    const go = (d) => { if (d > 0 && at === cards.length - 1) return done('detail'); if (d < 0 && at === 0) return; show(at + d, d); };
    const key = (e) => { if (document.querySelector('.sheet')) return; if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
    prev.onclick = () => go(-1); next.onclick = () => go(1); root.querySelector('[data-a=detail]').onclick = () => done('detail'); addEventListener('keydown', key);
    // 옆으로 밀어 넘기기(세로로 훑는 것과 헷갈리지 않게 가로가 뚜렷할 때만)
    let sx = null, sy = 0; stage.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
    stage.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.8) go(dx < 0 ? 1 : -1); });
    stage.addEventListener('pointercancel', () => { sx = null; });
    document.getElementById('ui').append(root); show(0, 1, false); setTimeout(() => document.getElementById('fade').classList.remove('on'), 450);
    soon(() => { root.classList.add('on'); root.querySelector('.ribbon').focus({ preventScroll: true }); app.mark && app.mark('cards-shown'); });
  });
}

/**
 * 엽서를 보내는 종이를 연다(share.js의 noteSheet). 카드 끝 장과 풀이의 공유 종이가 함께 쓴다.
 * 엽서를 만들 수 없는 판(다 걷지 않은 판, 지난 여정, 카드 글 고르기 값이 없는 판)에서는 게임 주소만 보낸다.
 * 태어난 해와 달의 동물은 「지금 고른 그림이 그 동물」이라는 경고를 띄우는 데만 쓴다(기기 안에서 견주기만 한다).
 */
export function openNoteSheet(app) {
  const looks = bornLooks(app.saju), year = looks.find((l) => l.tag === '태어난 해'), month = looks.find((l) => l.tag === '태어난 달') || year; /* 해와 달이 같은 동물·같은 빛이면 bornLooks가 하나로 합쳐 준다 */
  return noteSheet(app, { build: buildCards, born: { year: year ? year.animal : null, month: month ? month.animal : null } });
}

// 공유 그림: 별호 카드나 국밥 카드 한 장. 동물과 색은 뺄 수 있다. 기기에 남는 것은 사용자가 내려받는 그림 한 장뿐이다.
export function shareCardSheet(app, kind0 = 'nickname') {
  const has = !!(app.look && app.look.animal);
  return app.ui.sheet((sh, close) => {
    sh.innerHTML = `<h3>그림으로 저장</h3><p class="d">카드 한 장을 그림으로 만듭니다. 태어난 날짜와 시각, 여덟 글자는 그림에 넣지 않습니다.</p>
      <div class="f-row" role="radiogroup" aria-label="어느 카드로 만들까요"><label class="ck"><input type="radio" name="sk" value="nickname"${kind0 !== 'gukbap' ? ' checked' : ''}> 별호 카드</label><label class="ck"><input type="radio" name="sk" value="gukbap"${kind0 === 'gukbap' ? ' checked' : ''}> 국밥 카드</label></div>
      ${has ? `<div class="f-row" style="margin-top:12px"><label class="ck"><input type="checkbox" id="sk-an" checked> 띠 동물 넣기</label><label class="ck"><input type="checkbox" id="sk-co" checked> 색 넣기</label></div><p class="d" style="margin-top:10px">해의 동물은 태어난 해를, 달의 동물은 태어난 달을 짐작하게 합니다. 알리고 싶지 않으면 빼고 저장하세요.</p>` : ''}
      <p class="d" id="sk-pv" role="status" style="margin-top:10px"></p><div class="acts"><button type="button" class="btn sub" data-x="c">닫기</button><button type="button" class="btn" data-x="s">그림 저장</button></div>`;
    const an = sh.querySelector('#sk-an'), co = sh.querySelector('#sk-co'), pv = sh.querySelector('#sk-pv');
    const look = () => ({ animal: an && an.checked ? app.look.animal : null, color: an && an.checked && co && co.checked ? app.look.color : null });
    const kind = () => (sh.querySelector('input[name=sk]:checked') || {}).value || 'nickname';
    const saver = imageSaver(sh, close, { draw: () => drawCard(app, kind(), look()), name: () => `bottari-${kind()}.png` }); /* 휴대폰은 공유 창으로, 안 되면 화면에 띄워 길게 눌러 저장(share.js) */
    const upd = () => { if (co) co.disabled = !an.checked; const c = cardById(buildCards(app, look()), kind()); pv.textContent = c ? `그림에 들어갈 이름: ${c.name || list(c.front).map((f) => f.big)[0] || ''}` : ''; saver.prep(); };
    sh.querySelectorAll('input').forEach((i) => { i.onchange = upd; }); upd();
    sh.querySelector('[data-x=c]').onclick = () => close(null);
    sh.querySelector('[data-x=s]').onclick = () => saver.save();
  });
}

// 낱말 사이에서만 줄을 바꾼다(낱말 하나가 너무 길 때만 글자에서 끊는다)
function wrap(g, text, maxW) {
  const out = []; let line = '';
  for (const w of String(text || '').split(/\s+/).filter(Boolean)) {
    const t = line ? `${line} ${w}` : w; if (g.measureText(t).width <= maxW) { line = t; continue; }
    if (line) out.push(line); line = w; while (g.measureText(line).width > maxW) { let n = line.length - 1; while (n > 1 && g.measureText(line.slice(0, n)).width > maxW) n--; out.push(line.slice(0, n)); line = line.slice(n); }
  }
  if (line) out.push(line); return out;
}
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };

/** 카드 한 장을 그림으로 그린다. look에서 뺀 동물과 색은 그림에도 들어가지 않는다. */
export async function drawCard(app, kind, look) {
  const c = cardById(buildCards(app, look), kind) || cardById(buildCards(app, look), 'nickname') || { title: STORY.title, front: [{ big: (app.fusion && app.fusion.title) || '', small: '' }] };
  try { await document.fonts.load('60px "Gowun Dodum"'); } catch (_) { /* 글꼴을 못 불러도 기기 글꼴로 그린다 */ }
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), INK = '#3a2c25', PAPER = '#fffdf6', FACE = PEN.on ? '"Hanja Serif","Gowun Dodum","Apple SD Gothic Neo",sans-serif' : ROUND, B = PEN.on ? '700 ' : '';
  paintPage(g, W, H, undefined, { sky: .3, land: .16, seed: 5 }); const X = 92, Y = 130, CW = W - 184, CH = H - 280; g.fillStyle = PAPER; g.fillRect(X, Y, CW, CH); penBox(g, X, Y, CW, CH, 4); // 고른 그림 그대로의 종이 위에 흰 카드 한 장
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  // 머리띠
  g.font = `${B}44px ${FACE}`; const rw = g.measureText(c.title).width + 50; g.fillStyle = INK; g.fillText(c.title, W / 2, Y + 94); g.fillRect(W / 2 - rw / 2, Y + 130, rw, 3);
  // 이름: 흰 글자에 굵은 테두리
  const f0 = list(c.front)[0] || {}; let fs = 92, lines; do { g.font = `${B}${fs}px ${FACE}`; lines = wrap(g, f0.big, CW - 150); fs -= 6; } while (lines.length > 4 && fs > 52); fs += 6;
  let y = Y + 230; g.strokeStyle = INK; for (const l of lines) { const w = g.measureText(l).width; g.fillStyle = 'rgba(243,196,85,.42)'; g.fillRect(W / 2 - w / 2 - 8, y + fs * .16, w + 16, fs * .3); g.fillStyle = INK; g.fillText(l, W / 2, y); y += fs * 1.28; }
  // 한마디
  g.font = `50px ${FACE}`; g.fillStyle = INK; y += 24; for (const l of wrap(g, f0.small, CW - 170)) { g.fillText(l, W / 2, y); y += 68; }
  // 국밥에 들어간 것
  if (c.kind === 'gukbap') { const dots = ['#db8d72', '#f3c455', '#b4bd86', '#a9c0bd']; y += 30; g.textAlign = 'left'; list(c.items).slice(0, 4).forEach((it, i) => { g.fillStyle = dots[i % 4]; g.beginPath(); g.arc(X + 130, y, 22, 0, 7); g.fill(); g.lineWidth = 3; g.stroke(); g.fillStyle = INK; g.font = `${B}44px ${FACE}`; g.fillText(itemHead(it, 'gukbap'), X + 176, y, CW - 260); y += 78; }); g.textAlign = 'center'; }
  // 비유라는 안내(별호)와 꼬리말은 읽기 쉬운 고딕으로
  g.fillStyle = '#6b574c'; g.font = `400 28px ${GOTHIC}`; if (c.note) { let ny = Y + CH - 60 - (wrap(g, c.note, CW - 170).length - 1) * 40; for (const l of wrap(g, c.note, CW - 170)) { g.fillText(l, W / 2, ny); ny += 40; } }
  g.fillStyle = INK; g.font = `34px ${FACE}`; g.fillText(`${STORY.title} · 재미로 보는 이야기입니다`, W / 2, H - 62);
  stampOwner(g, W, H, { size: 20, pad: 30 }); /* 구석의 권리 줄(이름이 비어 있으면 그리지 않는다) */
  return cv;
}
