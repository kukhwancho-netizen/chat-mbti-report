// 그림 저장과 링크 보내기. 휴대폰에서는 기기의 공유 창으로 넘기고, 안 되면 그림을 화면에 띄워 길게 눌러 저장하게 한다.
// 보내는 주소는 shareUrl() 한 곳에서 만든다: 게임 첫 화면 주소, 또는 그 뒤에 결과 엽서(#r…)를 붙인 주소.
// 엽서에 싣는 것은 engine/persona-cards-note.js가 정한다(카드 앞면 넉 장의 줄 번호, 다섯 칸 눈금, 고른 그림, 적은 이름). 태어난 때와 거기서 나온 값은 칸이 없어 실리지 않는다.
// 이 파일은 주소를 글자로 만들기만 한다. 주소창(location, history)을 고쳐 쓰지 않고, 기기에 남기는 것도 없다.
import { $, esc } from './ui.js';
import { soon } from './pulse.js';
import { STORY } from './story.js';
import { scaleRow } from './card-front.js';
import { NOTE_ANIMALS, NOTE_ANIMAL_KO, noteName, nameBlocked, notePicks, packNote, readNote, noteCards, frontsOf } from '../engine/persona-cards-note.js';

/** 게임 첫 화면 주소: 물음표 뒤와 # 뒤는 떼고, 끝의 index.html도 뗀다. */
export const gameUrl = () => (location.origin + location.pathname).replace(/index\.html$/, '');
/**
 * 친구에게 보낼 주소를 만드는 곳은 여기 하나다. 단추, 공유 창, 복사가 모두 이 함수가 돌려준 주소를 쓴다.
 * code가 없으면 게임 첫 화면 주소, 있으면 그 뒤에 # 과 엽서 글자열(packNote가 만든 것)을 붙인다. # 뒤는 서버와 링크 미리보기로 가지 않는다.
 * 태어난 날·시각·곳, 여덟 글자, 낱낱의 답은 어느 쪽에도 싣지 않는다.
 */
export function shareUrl(app, code = '') { void app; return code ? `${gameUrl()}#${code}` : gameUrl(); }
/**
 * 이 판을 엽서로 보낼 수 있는가. 아래 셋이 모두 맞아야 한다. 아니면 게임 주소만 보낸다.
 * - 카드 글 고르기에 판마다 따로 뽑은 값(app.cardSalt)을 쓴 판이다. 그 값이 없는 판은 길 씨앗(태어난 때가 섞인 값)으로 글을 골라, 엽서에 태어난 때의 자취가 남는다.
 * - 「지난 여정」을 다시 보는 중이 아니다(같은 창에서 다른 사람이 걸은 판일 수 있다).
 * - 아는 갈래가 하나라도 있다(다 걷지 않은 판은 옮겨 적을 것이 없다).
 */
export function canNote(app) {
  const P = app && app.persona; if (!P || app.viewPast || app.cardSalt == null) return false;
  return [...Object.values(P.axes || {}), ...Object.values(P.traits || {})].some((x) => x && (x.tier === 'clear' || x.tier === 'leaning'));
}
/** 링크 단추의 이름과, 링크에 무엇이 담기는지 알리는 한 줄. 카드 끝 장과 풀이의 공유 종이가 이것을 쓴다(글은 story.js의 STORY.note에 한 번만 적는다). */
export const linkText = (app) => (canNote(app) ? { label: STORY.note.send, note: STORY.note.sendNote } : { label: STORY.note.plainLabel, note: STORY.note.plainNote });
const coarse = () => { try { if (matchMedia('(pointer: coarse)').matches) return true; } catch (_) { /* 물어볼 수 없으면 이름표로 본다 */ } return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || ''); }; // 손가락으로 쓰는 기기인가
/** 메신저·포털 앱 안에서 뜬 창인지(여기서는 내려받기가 막혀 있는 일이 많다). */
export const inApp = () => /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|FB_IAB|Line\/|DaumApps|BAND\//i.test(navigator.userAgent || '');
const canShareFile = (file) => { try { return !!(file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })); } catch (_) { return false; } };

/** 짧게 알리는 말. 화면낭독기에도 읽힌다. */
export function toast(text, ms = 2800) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = $('div', 'toast'); t.setAttribute('role', 'status'); t.textContent = text; document.body.append(t);
  soon(() => t.classList.add('on')); setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 320); }, ms);
  return t;
}

async function copyText(text) {
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; } } catch (_) { /* 막혀 있으면 옛 방식으로 해 본다 */ }
  try { const ta = document.createElement('textarea'); ta.value = text; ta.readOnly = true; ta.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px'; document.body.append(ta); ta.select(); ta.setSelectionRange(0, text.length); const ok = document.execCommand('copy'); ta.remove(); return !!ok; } catch (_) { return false; }
}

/** 주소 하나를 보낸다: 기기의 공유 창(제목과 주소만 넘긴다) → 없거나 못 열면 주소를 복사하고 알림 → 복사도 막힌 곳에서는 주소를 보여 준다. note는 엽서 주소인지(글만 다르다). */
async function sendUrl(app, url, note) {
  const N = STORY.note;
  if (navigator.share) { try { await navigator.share({ title: STORY.title, url }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; /* 공유 창을 못 열면 복사로 넘어간다 */ } }
  if (await copyText(url)) { toast(note ? N.copied : N.copiedPlain); return 'copied'; }
  await app.ui.sheet((sh, close) => {
    sh.innerHTML = `<h3>${esc(note ? N.send : N.plainLabel)}</h3><p class="d">${esc(N.hold)}</p><input class="urlbox" readonly aria-label="${esc(note ? N.urlLabel : N.urlLabelPlain)}" value="${esc(url)}"><small>${esc(note ? N.sendNote : N.plainNote)}</small><div class="acts"><button type="button" class="btn" data-x="c">${esc(N.close)}</button></div>`;
    const i = sh.querySelector('.urlbox'); i.onfocus = () => i.select(); sh.querySelector('[data-x=c]').onclick = () => close(null);
  });
  return 'shown';
}
/** 게임 첫 화면 주소만 보낸다(내 결과는 따라가지 않는다). */
export function shareLink(app) { return sendUrl(app, shareUrl(app), false); }

/**
 * 엽서를 보내는 종이: 보내기 전에 무엇이 적히는지 그대로 보여 준다.
 * build(app, look)는 카드를 짓는 함수(cards.js의 buildCards), born은 태어난 해와 달의 동물({ year, month }. 기기 안에서 견주기만 하고 싣지 않는다).
 * 이름은 꺼진 채, 그림은 「그리지 않음」으로 시작한다. 고를 때마다 부호를 만들고 그 자리에서 다시 풀어 미리 보기를 그린다(받는 화면과 같은 코드).
 * 엽서를 만들 수 없는 판에서는 종이 없이 게임 주소만 보낸다.
 */
export function noteSheet(app, { build, born = {} } = {}) {
  if (!canNote(app) || typeof build !== 'function') return shareLink(app);
  const N = STORY.note;
  return app.ui.sheet((sh, close) => {
    sh.classList.add('notesheet');
    sh.innerHTML = `<h3>${esc(N.send)}</h3><p class="d">${esc(N.lead)}</p><p class="nt-open">${esc(N.open)}</p>
      <div class="nt-pv" role="group" aria-label="${esc(N.previewTitle)}" tabindex="0"><p class="nt-h">${esc(N.previewTitle)}</p><p class="nt-from"></p><div class="nt-body"></div></div>
      <p class="d nt-omit"></p>
      <div class="f-row"><label class="ck"><input type="checkbox" id="nt-on"> ${esc(N.nameOn)}</label></div>
      <div class="f nt-name" hidden><label for="nt-name">${esc(N.nameLabel)}</label><input id="nt-name" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="24"><small>${esc(N.nameHelp)}</small><p class="nt-bad" role="alert" hidden>${esc(N.nameBlocked)}</p></div>
      <div class="f nt-pic"><label for="nt-pic">${esc(N.picLabel)}</label><select id="nt-pic"><option value="">${esc(N.picOff)}</option>${NOTE_ANIMALS.map((a) => `<option value="${a}">${esc(NOTE_ANIMAL_KO[a])}</option>`).join('')}</select><small>${esc(N.picHelp)}</small><p class="nt-warn" role="status" hidden></p></div>
      <p class="d nt-same">${esc(N.same)}</p><p class="nt-fail" role="alert" hidden>${esc(N.failed)}</p>
      <div class="acts"><button type="button" class="btn sub" data-x="c">${esc(N.close)}</button><button type="button" class="btn" data-x="s">${esc(N.go)}</button></div>
      <div class="linkrow"><button type="button" class="btn sub" data-x="g">${esc(N.plain)}</button><small>${esc(N.plainNote)}</small></div>`;
    const q = (k) => sh.querySelector(k), on = q('#nt-on'), box = q('#nt-name'), pic = q('#nt-pic'), go = q('[data-x=s]'), from = q('.nt-from'), body = q('.nt-body'), warn = q('.nt-warn');
    box.value = noteName(app.name); /* 길에서 쓴 이름을 거른 것: 한글 음절과 영문만, 여덟 자까지 */
    let code = null;
    const upd = () => {
      const typed = on.checked ? noteName(box.value) : '', bad = nameBlocked(typed), animal = NOTE_ANIMALS.includes(pic.value) ? pic.value : null;
      q('.nt-name').hidden = !on.checked; q('.nt-bad').hidden = !bad;
      const hit = !animal ? '' : animal === born.year && animal === born.month ? 'both' : animal === born.year ? 'year' : animal === born.month ? 'month' : '';
      warn.hidden = !hit; warn.textContent = hit ? N.picWarn[hit] : ''; q('.nt-omit').textContent = animal ? N.omitPic : N.omit;
      // 부호를 만들고, 그 자리에서 다시 풀어 본다. 풀어 지은 앞면이 같은 그림·털빛 없음으로 지은 내 카드 앞면과 글자 하나까지 같아야 보낸다(친구가 내 화면과 다른 글을 보지 않게)
      const mine = build(app, { animal, color: null }), picks = notePicks(mine, app.persona, { animal, name: bad ? '' : typed }), made = picks ? packNote(picks) : null, back = made ? readNote(made) : null, view = back && back.ok ? noteCards(back.picks) : null;
      code = view && frontsOf(view.cards) === frontsOf(mine) ? made : null;
      go.disabled = !code; q('.nt-fail').hidden = !!code; q('.nt-pv').hidden = !code;
      if (!code) { from.textContent = ''; body.innerHTML = ''; return; }
      from.textContent = view.name ? N.fromLine(view.name) : N.fromNone; /* 이름은 글자로만 넣는다 */
      body.innerHTML = `<p>${esc(view.animal ? N.picLine(NOTE_ANIMAL_KO[view.animal]) : N.picNone)}</p>${view.cards.map((c) => `<p><b>${esc(c.title)}</b>${c.front.map((f) => `<span>${esc(f.big)}</span>`).join('')}</p>`).join('')}<p><b>${esc(N.lettersLabel)}</b><span>${esc(view.letters.map((l) => l.ch).join(''))}</span></p><p><b>${esc(N.scaleLabel)}</b></p><div class="pc-rows">${view.rows.map((r) => scaleRow(r, N.cells)).join('')}</div>`;
    };
    on.onchange = pic.onchange = box.oninput = upd; /* 한글을 치는 도중에는 칸의 글을 고쳐 쓰지 않는다. 칸에서 나갈 때 거른 것으로 바꾼다 */
    box.onblur = () => { box.value = noteName(box.value); upd(); };
    upd();
    q('[data-x=c]').onclick = () => close(null);
    q('[data-x=g]').onclick = () => shareLink(app);
    // 누른 그 손길 안에서 공유 창을 연다(주소는 고를 때마다 미리 만들어 둔다). 보냈거나 복사했으면 종이를 닫는다
    go.onclick = async () => { if (!code) return; const how = await sendUrl(app, shareUrl(app, code), true); if (how === 'shared' || how === 'copied') close(how); };
  });
}

function download(blob, name) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }

// 그림을 화면에 띄운다: 길게 눌러 저장한다. 공유 창이 되는 기기는 그 단추를, 안 되는 기기는 내려받기 단추를 곁에 둔다.
// 공유 창에 「저장」이 없는 기기(안드로이드)도 있어, 앱 안 창이 아니면 내려받기도 함께 둔다(앱 안 창은 내려받기가 막혀 있는 일이 많다)
function showPicture(sh, close, r, name) {
  const share = canShareFile(r.file), both = share && !inApp();
  sh.innerHTML = `<h3>그림을 길게 눌러 저장하세요</h3><p class="d">그림을 길게 누르면 뜨는 메뉴에서 저장을 고르면 됩니다.${inApp() ? ' 여기서 저장이 안 되면 이 창의 메뉴에서 「다른 브라우저로 열기」를 눌러 다시 해 보세요.' : ''}</p><img class="shot-img" alt="저장할 결과 그림" src="${r.canvas.toDataURL('image/png')}"><div class="acts"><button type="button" class="btn sub" data-x="c">닫기</button>${both ? '<button type="button" class="btn sub" data-x="w">내려받기</button>' : ''}<button type="button" class="btn" data-x="d">${share ? '공유하기' : '내려받기'}</button></div>`;
  sh.scrollTop = 0; sh.querySelector('[data-x=c]').onclick = () => close(true);
  if (both) sh.querySelector('[data-x=w]').onclick = () => download(r.blob, name);
  sh.querySelector('[data-x=d]').onclick = () => { if (!share) return download(r.blob, name); navigator.share({ files: [r.file] }).then(() => close(true), () => { /* 그만두었거나 막혔다: 그림은 그대로 떠 있다 */ }); };
  const h = sh.querySelector('h3'); h.id = h.id || 'sheet-title'; h.tabIndex = -1; h.focus({ preventScroll: true });
}

/**
 * 그림 저장을 맡는다. draw()는 캔버스를(또는 그 약속을) 돌려주고, name()은 파일 이름을 돌려준다.
 * prep()은 고른 것이 바뀔 때마다 불러 미리 그려 둔다. 누른 그 자리에서 곧바로 공유 창을 열어야 막히지 않는 기기가 있어서다.
 * save()가 돌려주는 값: 'download'(컴퓨터), 'shared'(공유 창으로 보냄), 'shown'(화면에 띄움. 공유 창을 그냥 닫았거나 막혔을 때도 여기로 온다), 'fail'
 */
export function imageSaver(sh, close, { draw, name }) {
  let job = 0, ready = null, busy = null;
  const prep = () => { const my = ++job; ready = null; return (busy = (async () => {
    try { const canvas = await draw(), blob = await new Promise((res) => canvas.toBlob(res, 'image/png')); if (my !== job || !blob) return null; let file = null; try { file = new File([blob], name(), { type: 'image/png' }); } catch (_) { /* 파일로 묶지 못하는 기기는 화면에 띄운다 */ } return (ready = { canvas, blob, file }); }
    catch (_) { return null; } })()); };
  const save = async () => {
    const r = ready || await (busy || prep()) || await prep();
    if (!r) { toast('그림을 만들지 못했습니다. 한 번 더 눌러 주세요.'); return 'fail'; }
    if (!coarse()) { download(r.blob, name()); close(true); return 'download'; }
    if (canShareFile(r.file)) { try { await navigator.share({ files: [r.file] }); close(true); return 'shared'; } catch (_) { /* 공유 창을 그냥 닫았거나(저장할 곳이 없었을 수 있다) 누른 뒤 시간이 지나 막혔다: 그림을 띄워 길게 눌러 저장하거나 다시 열게 한다 */ } }
    showPicture(sh, close, r, name()); return 'shown';
  };
  return { prep, save };
}
