// 새 겉모습 본보기(look.html)의 진행: 동물 고르기 → 장터 한 장면 → 우물 질문 하나 → 결과 카드 둘.
// 글과 값은 보여 주기용으로 여기 적어 두었다(엔진을 부르지 않는다).
import { THREE, ease } from './kit.js';
import { Stage, moodFor } from './stage.js';
import { makeHero, heroName, SPECIES } from './animals.js';
import { Part, G, PAL, STEM_COLORS, burst, boing, lookRig } from './look.js';
import { market2, drumSet, logSeat, coinBasket, haegeum, jar, jangseung, mat } from './places-market2.js';

const q = new URLSearchParams(location.search), $ = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const ui = document.getElementById('ui'), V = (x, y, z) => new THREE.Vector3(x, y, z), sleep = (ms) => new Promise(r => setTimeout(r, st.reduced ? 0 : ms));
await document.fonts.load('20px "Look Round"', '가');
const st = new Stage(document.getElementById('c'), { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, lockQuality: q.get('q') });
const ctx = { live: (o) => { st.world.add(o); st.registerTicks(o); return o; }, light: (...a) => st.addLight(...a) };
const COLORS = Object.keys(STEM_COLORS);
const me = { kind: q.get('kind') || 'horse', color: q.get('color') || 'white', age: +(q.get('age') || 9) };
let layer = null, frameFns = [];
st.onFrame = (dt, t) => { for (const f of frameFns) f(dt, t); };
function reset(time = 'dusk') { if (layer) layer.remove(); layer = $('div'); layer.style.cssText = 'position:absolute;inset:0;pointer-events:none'; ui.append(layer); frameFns = []; st.clear(); st.applyMood(moodFor(time, 'clear')); st.sun.target.position.set(0, 0, -1); st.shadowDirty(); }
const add = (e) => { e.style.pointerEvents = e.style.pointerEvents || 'auto'; layer.append(e); return e; };
function bubble(who, text, cls = '') { layer.querySelectorAll('.bubble').forEach(b => b.remove()); const b = $('div', 'bubble ' + cls, `<span class="who">${who}</span>${text}`); b.setAttribute('role', 'status'); return add(b); }
function follow(el, getPos) { const p = {}; frameFns.push(() => { st.project(getPos(), p); el.style.transform = `translate(${Math.round(p.x)}px,${Math.round(p.y)}px)` + (el.classList.contains('under') ? ' translate(-50%,0)' : el.classList.contains('nametag') ? ' translate(-50%,-100%)' : ''); }); }
function floor(color = PAL.earth, r = 40) { const p = new Part().add(G.disc(40), color, 0, 0, 0, r); ctx.live(p.mesh({ shadow: false, lift: .12 })); }

// ---------- 1) 동물 고르기 ----------
// 본보기는 양력 1990년 5월 15일로 고정: 태어난 해 = 하얀 말, 절기로 본 달 = 하얀 뱀.
const BORN = [{ kind: 'horse', color: 'white', tag: '태어난 해' }, { kind: 'snake', color: 'white', tag: '절기로 본 달' }];
async function pick() {
  reset('day'); st.setCam(lookRig(st.portrait, 'pick')); floor();
  const bg = new Part(); mat(bg, 0, .4, 4.6, 1.8); for (const [x, z, s] of [[-2.6, -2.2, 1.1], [-2.0, -2.6, .8], [2.7, -2.4, 1]]) jar(bg, x, z, s); jangseung(bg, 2.2, -2.9, 2.1, -.3); ctx.live(bg.mesh({}));
  const elder = makeHero('human', 'white', { outfit: 'elder', role: 'elder' }); elder.root.position.set(0, 0, -1.4); elder.root.scale.setScalar(1.15); st.addActor(elder);
  let row = [], tags = [], sel = 0, other = null; const xs = st.portrait ? [-.62, .62] : [-1, 1];
  const drop = () => { for (const h of row) { st.world.remove(h.root); st.actors.splice(st.actors.indexOf(h), 1); } row = []; tags.forEach(t => t.remove()); tags = []; };
  const stand = (list) => { drop(); list.forEach((o, i) => { const x = list.length === 1 ? 0 : xs[i], h = makeHero(o.kind, o.color, { age: me.age }); h.root.position.set(x, 0, .6); st.addActor(h); row.push(h);
    const b = add($('button', 'tgt2 low', `<span class="nm"><em>${o.tag}</em>${heroName(o.kind, o.color)}</span>`)); b.setAttribute('aria-label', heroName(o.kind, o.color) + ' 고르기'); follow(b, () => V(x, .5, .6)); b.onclick = () => choose(i, list); tags.push(b); }); choose(Math.min(sel, list.length - 1), list, true); };
  const choose = (i, list, quiet) => { sel = i; me.kind = list[i].kind; me.color = list[i].color; row.forEach((h, k) => { h.root.scale.setScalar(k === i ? 1.12 : .92); if (k === i) { h.hop(1); h.wave = 1; setTimeout(() => h.wave = 0, 900); } tags[k].classList.toggle('focus', k === i); }); if (!quiet) burst(st, V(row[i].root.position.x, 1.5, .7), 'star'); say(); };
  const say = () => { bubble('할아버지', other ? `${heroName(me.kind, me.color)}? 그것도 자네답구먼.` : '자네 난 해는 말, 난 달은 뱀일세. 어느 쪽으로 길을 나서겠나?'); elder.say(true); setTimeout(() => elder.say(false), 1500); };
  const bar = add($('div', 'bar')), kinds = $('div', 'row'), sw = $('div', 'row'), btns = $('div', 'row'); sw.style.marginBottom = '22px'; kinds.hidden = sw.hidden = true; bar.append(kinds, sw, btns);
  const showOther = () => { other = other || { kind: 'tiger', color: 'white', tag: '내가 고른' }; kinds.hidden = sw.hidden = false; sel = 0; stand([other]); more.textContent = '해와 달의 동물로'; };
  Object.keys(SPECIES).filter(k => k !== 'human').forEach(k => { const b = $('button', 'btn b2 sm', SPECIES[k].name); b.onclick = () => { other.kind = k; stand([other]); }; kinds.append(b); });
  COLORS.forEach(c => { const b = $('button', 'sw' + (c === 'white' ? ' on' : ''), `<span>${STEM_COLORS[c].name}</span>`); b.style.background = '#' + new THREE.Color(STEM_COLORS[c].fur).getHexString(); b.setAttribute('aria-label', STEM_COLORS[c].name + ' 빛'); b.onclick = () => { other.color = c; sw.querySelectorAll('.sw').forEach(x => x.classList.toggle('on', x === b)); stand([other]); }; sw.append(b); });
  const more = $('button', 'btn b2', '다른 동물'), go = $('button', 'btn', '이 모습으로 떠나기'); btns.append(more, go);
  more.onclick = () => { if (kinds.hidden) showOther(); else { other = null; kinds.hidden = sw.hidden = true; more.textContent = '다른 동물'; sel = 0; stand(BORN); } };
  stand(BORN); if (q.get('other')) showOther();
  await new Promise(r => go.onclick = r); row[sel].feel('smile', 1); burst(st, V(row[sel].root.position.x, 1.4, .7), 'star', { n: 9 }); await sleep(700);
}

// ---------- 2)·3) 장터 한 장면 ----------
async function market() {
  reset('day'); const R = lookRig(st.portrait, 'stage'); st.setCam(R);
  const { spots } = market2(ctx, { portrait: st.portrait });
  const hero = makeHero(me.kind, me.color, { age: me.age }); hero.root.position.set(spots.home[0], 0, spots.home[1]); hero.root.rotation.y = Math.PI; st.addActor(hero); st.player = hero;
  const mus = makeHero('human', 'white', { outfit: 'musician', pose: 'sit', role: 'musician' }); mus.root.position.set(spots.musician[0], 0, spots.musician[1]); mus.face(spots.home[0], spots.home[1] + 2); st.addActor(mus); mus.hold(haegeum()); mus.gesture = 1;
  const drum = drumSet(); drum.position.set(spots.drum[0], 0, spots.drum[1]); drum.rotation.y = .35; ctx.live(drum);
  const seat = logSeat(); seat.position.set(spots.seat[0], 0, spots.seat[1]); seat.rotation.y = .3; ctx.live(seat);
  const basket = coinBasket(); basket.position.set(spots.basket[0], 0, spots.basket[1]); ctx.live(basket);
  window.__look = { hero, mus, drum, spots };
  bubble('장터', '악사가 해금을 켠다. 옆에 북이 비어 있다. 눈이 마주쳤다. 망했다.', 'cap');
  return { hero, mus, drum, seat, basket, spots, R };
}

// 동물 넷을 나란히 세워 보는 화면(생김새 확인용)
async function lineup() {
  reset('day'); st.sun.intensity *= .8; st.hemi.intensity *= 1.15; st.setCam(st.portrait ? { pos: V(0, 4.0, 6.6), look: V(0, .5, -.5), fov: 40 } : { pos: V(0, 2.2, 6.4), look: V(0, .6, 0), fov: 26 }); floor(0xbfe3a8);
  const L = st.portrait ? [['horse', 'white', -.55, .9], ['snake', 'white', .55, .9], ['tiger', 'yellow', -.55, -1.9], ['rabbit', 'red', .55, -1.9]] : [['horse', 'white', -1.5, .3], ['snake', 'white', -.5, .3], ['tiger', 'yellow', .5, .3], ['rabbit', 'red', 1.5, .3]];
  for (const [k, c, x, z] of L) { const h = makeHero(k, c, { age: +(q.get('age') || 30) }); h.root.position.set(x, 0, z); st.addActor(h); const n = add($('div', 'nametag', heroName(k, c))); follow(n, () => V(x, 0, z + .42)); n.classList.add('under'); }
}
const step = q.get('step');
st.start(); document.title = 'ready';
if (step === 'lineup') await lineup(); else if (step === 'market') await market(); else { await pick(); await market(); }
