// 받은 엽서(결과 링크)를 보여 주는 덮개. 게임이 다 열리기 전에 뜬다: 3D 묶음과 카드 화면을 부르지 않고 카드 글 표와 갈래 이름표만 읽는다.
// 받은 글자열과 거기서 푼 값은 덮개가 떠 있는 동안만 이 파일의 변수에 있다. 닫으면 모두 버린다(app, 창, 기기, 주소 어디에도 두지 않는다).
// 글은 모두 이 저장소의 표에서 나온다. 주소에서 온 글자 가운데 화면에 닿는 것은 이름 줄 하나뿐이고, 그것도 글자로만 넣는다.
// 덮개 아래의 게임은 손길을 받지 않는다: 뿌리에서 손길과 글쇠의 번짐을 막고, 떠 있는 동안 바깥으로 가는 글쇠도 거둔다.
import { $, esc } from './ui.js';
import { STORY } from './story.js';
import { roadNote } from './labels.js';
import { frontHtml, scaleRow, TIER } from './card-front.js';
import { PLANS } from '../engine/scenes.js';
import { readNote, noteCards } from '../engine/persona-cards-note.js';
import { ownerLine } from './owner.js';
// 다음 그림 때 한 번. 그림 부름이 끊겨 있으면 시계가 대신 부른다(pulse.js의 soon과 같다. 이 파일은 들여오는 것을 늘리지 않으려고 따로 둔다)
const soon = (fn) => { let done = false; const go = () => { if (done) return; done = true; fn(); }; setTimeout(go, 120); requestAnimationFrame(go); };

const N = STORY.note;
let live = null;    // 떠 있는 엽서(하나뿐이다)
let painter = null; // 동물 얼굴을 그려 주는 함수. 3D가 준비되면 main.js가 boot.js를 거쳐 넘긴다(그 전과 3D가 안 되는 기기에서는 글만 보인다)

/** 얼굴 그리는 함수를 받는다. 떠 있는 엽서가 있으면 그 자리에서 얼굴을 올린다. */
export function setPainter(fn) { painter = typeof fn === 'function' ? fn : null; if (live) live.paint(); }

function tell(line) { // 짧게 알리는 말(share.js의 toast와 같은 꼴. 이 파일은 그쪽을 부르지 않는다)
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = $('div', 'toast'); t.setAttribute('role', 'status'); t.textContent = line; document.body.append(t);
  soon(() => t.classList.add('on')); setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 320); }, 3200);
}

/**
 * 주소의 # 뒤에서 옮겨 온 글자열로 엽서를 띄운다 → 닫힐 때 풀리는 약속. 띄우지 않았으면 null.
 * erased: 주소창에서 # 뒤를 지운 것을 확인했는가(못 지웠으면 「주소창에서도 지웠습니다」를 적지 않는다).
 * busy: 길을 걷는 중인가(그때는 덮지 않고 한 줄만 알린다).
 * 엽서 꼴이 아니면(r로 시작하지 않거나 12자가 안 된다) 아무것도 하지 않는다. 깨진 엽서와 판이 다른 엽서는 안내 한 장을 띄운다.
 */
export function openNote(text, { erased = true, busy = false } = {}) {
  const got = readNote(text);
  if (!got.ok && got.why === 'none') return null;
  if (busy) { tell(N.busy); return null; }
  const view = got.ok ? noteCards(got.picks) : null, state = view ? { view } : { why: got.ok ? 'broken' : got.why };
  if (live) { live.set(state, !!erased); return live.closed; } // 떠 있을 때 또 오면 내용만 바꾼다
  live = mount(state, !!erased); return live.closed;
}

function mount(state, erased) {
  const root = $('div', 'postcard'), ui = document.getElementById('ui'), ld = document.getElementById('loading'), before = document.activeElement, uiWas = ui ? ui.inert : false;
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', N.head); root.tabIndex = -1;
  root.innerHTML = `<header class="cd-top"><span class="cd-n"></span><span class="sp"></span><button type="button" class="cbtn sm green" data-a="start"></button></header><div class="pc-who"><p class="pc-kick">${esc(N.head)}</p><p class="pc-from"></p><p class="pc-sure">${esc(N.whose)}</p></div><div class="cd-stage"></div><p class="pc-foot">${esc(N.unsure)} ${esc(N.fun)}${ownerLine() ? ` <span class="own-c">${esc(ownerLine())}</span>` : ''}</p><nav class="cd-bar" aria-label="${esc(N.nav)}"><button type="button" class="cbtn b2" data-a="prev">${esc(N.prev)}</button><button type="button" class="cbtn" data-a="next">${esc(N.next)}</button></nav>`;
  const q = (k) => root.querySelector(k), stage = q('.cd-stage'), num = q('.cd-n'), prev = q('[data-a=prev]'), next = q('[data-a=next]'), top = q('[data-a=start]'), who = q('.pc-who'), from = q('.pc-from');
  let at = 0, gone = false, pages = [], face = null, done;
  const closed = new Promise((res) => { done = res; });
  const mine = () => !!document.querySelector('.res,.cards'); // 내 결과를 보던 중에 받은 엽서인가(그때는 「닫기」)
  const label = () => (mine() ? N.shut : state.why === 'newer' ? N.startBare : N.start);
  const kept = () => `${erased ? N.kept : N.keptBare} ${N.again}`;

  // 장마다의 글. 카드 글과 갈래 이름은 모두 표에서 나온 것이고 esc를 거친다. 보낸 이름은 여기 넣지 않는다
  const cardPage = (c, first) => `<article class="pcard k-${esc(c.kind)}" data-card="${esc(c.id)}"><h2 class="ribbon" tabindex="-1">${esc(c.title)}</h2><i class="tier t-${esc(c.tier)}">${esc(TIER[c.tier] || '')}</i>${frontHtml(c)}${c.note ? `<p class="note">${esc(c.note)}</p>` : ''}${first ? `<p class="fine2">${esc(N.first)}</p><p class="fine2" data-note="kept">${esc(kept())}</p>` : ''}</article>`;
  const scalePage = (v) => `<article class="pcard k-scale" data-card="scale"><h2 class="ribbon" tabindex="-1">${esc(N.scaleTitle)}</h2><p class="lab">${esc(N.lettersLabel)}</p><p class="pc-ltrs" role="img" aria-label="${esc(v.letters.map((l) => (l.ch === '?' ? N.cells[2] : `${l.ch} ${N.cells[l.tier === 'clear' ? 0 : 1]}`)).join(', '))}">${v.letters.map((l) => `<b class="t-${esc(l.tier)}" aria-hidden="true">${esc(l.ch)}</b>`).join('')}</p><div class="pc-rows">${v.rows.slice(0, 4).map((r) => scaleRow(r, N.cells)).join('')}</div><details class="pc-more"><summary>${esc(N.more)}</summary><div class="pc-rows">${v.rows.slice(4).map((r) => scaleRow(r, N.cells)).join('')}</div></details><p class="fine2">${esc(N.scaleNote)}</p><p class="fine2" data-note="road">${esc(N.road)}</p></article>`;
  const endPage = () => `<article class="pcard k-end" data-card="end"><h2 class="ribbon" tabindex="-1">${esc(N.endTitle)}</h2><p class="say">${esc(N.end1)}</p><p class="say">${esc(N.end2)}</p><button type="button" class="cbtn green" data-a="start">${esc(label())}</button>${mine() ? '' : `<p class="fine2 c">${esc(N.shortcut(roadNote(PLANS.short)))}</p><p class="note">${esc(N.ask)}</p>`}<p class="fine2" data-note="kept">${esc(kept())}</p></article>`;
  const sorryPage = (why) => { const t = N[why] || N.broken; return `<article class="pcard k-sorry" data-card="${esc(why)}"><h2 class="ribbon" tabindex="-1">${esc(t.title)}</h2><p class="say">${esc(t.say)}</p><button type="button" class="cbtn green" data-a="start">${esc(label())}</button><p class="fine2" data-note="kept">${esc(erased ? N.kept : N.keptBare)}</p></article>`; };

  const close = () => {
    if (gone) return; gone = true; removeEventListener('keydown', guard, true); root.remove();
    if (ui) ui.inert = uiWas; if (ld && ld.isConnected) ld.removeAttribute('aria-hidden');
    state = null; pages = []; face = null; live = null; // 푼 값과 얼굴 그림을 모두 버린다
    try { if (before && before.isConnected && before.focus) before.focus({ preventScroll: true }); } catch (_) { /* 초점을 돌려줄 곳이 없으면 그대로 둔다 */ }
    done();
  };
  const show = (i, dir = 1, focus = true) => {
    at = Math.max(0, Math.min(pages.length - 1, i)); const p = pages[at], v = state.view, first = at === 0 && !!v;
    const html = p.kind === 'card' ? cardPage(p.card, first) : p.kind === 'scale' ? scalePage(v) : p.kind === 'end' ? endPage() : sorryPage(state.why);
    const pic = p.kind === 'card' && p.card.kind === 'nickname' && face;
    stage.innerHTML = `<div class="pwrap${pic ? ' has' : ''}">${pic ? '<img class="peek" alt=""><i class="paw l"></i><i class="paw r"></i>' : ''}${html}</div>`;
    if (pic) stage.querySelector('.peek').src = face;
    const el = stage.querySelector('.pcard'); el.style.setProperty('--from', `${dir * 46}px`);
    // 이름 줄: 보낸 사람이 적은 이름은 여기에만, 글자로만 넣는다
    const sender = v ? v.name : ''; who.hidden = !v; who.classList.toggle('first', first);
    from.textContent = sender ? N.from(sender) : N.friend; root.querySelector('.pc-sure').hidden = !first || !sender;
    num.textContent = N.page(at + 1, pages.length); num.hidden = pages.length < 2; root.querySelector('.cd-bar').hidden = pages.length < 2;
    prev.disabled = at === 0; next.disabled = at === pages.length - 1; top.textContent = label();
    el.querySelectorAll('[data-a=start]').forEach((b) => { b.onclick = close; });
    const say = p.kind === 'card' ? `${p.card.title}. ${p.card.front.map((f) => f.big).join(' ')}` : el.querySelector('.ribbon').textContent;
    const liveEl = document.getElementById('live'); if (liveEl) { liveEl.textContent = ''; setTimeout(() => { if (!gone) liveEl.textContent = `${first ? `${N.head}. ` : ''}${say}`; }, 30); }
    if (focus) el.querySelector('.ribbon').focus({ preventScroll: true });
  };
  const set = (s, e) => { // 내용을 바꾼다(엽서가 떠 있을 때 다른 엽서가 왔다)
    state = s; erased = e; face = null;
    pages = s.view ? [...s.view.cards.map((card) => ({ kind: 'card', card })), { kind: 'scale' }, { kind: 'end' }] : [{ kind: 'sorry' }];
    show(0, 1); paint();
  };
  const paint = () => { // 동물을 고른 엽서만, 3D가 준비된 뒤에 얼굴이 올라온다
    if (gone || face || !painter || !state || !state.view || !state.view.animal) return;
    try { face = painter(state.view.animal) || null; } catch (_) { face = null; }
    if (face && pages[at] && pages[at].kind === 'card' && pages[at].card.kind === 'nickname') show(at, 1, false);
  };
  const go = (d) => { if ((d > 0 && at === pages.length - 1) || (d < 0 && at === 0)) return; show(at + d, d); };

  // 아래 게임이 손길과 글쇠를 받지 않게 한다: 덮개 안에서 난 것은 뿌리에서 번짐을 막고, 덮개 밖(초점이 다른 데 있을 때)의 글쇠는 여기서 거둔다
  for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click', 'keydown', 'keyup', 'touchstart', 'touchend', 'wheel']) root.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'Tab') { const f = [...root.querySelectorAll('button:not([disabled]),summary,[tabindex="0"]')].filter((x) => x.offsetParent !== null); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && (document.activeElement === a || !root.contains(document.activeElement) || document.activeElement === root)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });
  const guard = (e) => { if (gone || root.contains(e.target)) return; e.stopPropagation(); if (e.key !== 'F5' && !e.metaKey && !e.ctrlKey && !e.altKey) e.preventDefault(); root.focus({ preventScroll: true }); if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); };
  addEventListener('keydown', guard, true);
  prev.onclick = () => go(-1); next.onclick = () => go(1); top.onclick = close;
  // 옆으로 밀어 넘기기(세로로 훑는 것과 헷갈리지 않게 가로가 뚜렷할 때만). 내 카드 화면과 같은 손길이다
  let sx = null, sy = 0;
  stage.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
  stage.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.8) go(dx < 0 ? 1 : -1); });
  stage.addEventListener('pointercancel', () => { sx = null; });

  if (ui) ui.inert = true; if (ld) ld.setAttribute('aria-hidden', 'true');
  document.body.append(root);
  const me = { closed, set, paint, close };
  set(state, erased);
  soon(() => { if (!gone) root.classList.add('on'); });
  return me;
}
