// 새 겉모습 본보기(look.html)의 진행: 동물 고르기 → 장터 한 장면 → 우물 질문 하나 → 결과 카드 둘.
// 글과 값은 보여 주기용으로 여기 적어 두었다(엔진을 부르지 않는다).
import { THREE } from './kit.js';
import { Stage, moodFor } from './stage.js';
import { makeHero, makeNpc, heroName, facePics, SPECIES, ZODIAC, NPC } from './animals.js';
import { Part, G, STEM_COLORS, burst, boing, lookRig } from './look.js';
import { market2, yard, well, ground, skyline, drumSet, stumpSeat, coinBasket, blanketDen, gukbapPot, TOYS, SOFT } from './places-market2.js';

const q = new URLSearchParams(location.search), $ = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const ui = document.getElementById('ui'), V = (x, y, z) => new THREE.Vector3(x, y, z);
await document.fonts.load('20px "Gowun Dodum"', '가');
const st = new Stage(document.getElementById('c'), { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, lockQuality: q.get('q') });
const sleep = (ms) => new Promise(r => setTimeout(r, st.reduced ? Math.min(ms, 60) : ms));
const ctx = { live: (o) => { st.world.add(o); st.registerTicks(o); return o; }, light: (...a) => st.addLight(...a) };
const COLORS = Object.keys(STEM_COLORS), KINDS = ZODIAC;
const me = { kind: q.get('kind') || 'horse', color: q.get('color') || 'white', age: +(q.get('age') || 30), choice: null, answer: null };
let layer = null, frameFns = [], gen = 0;
st.onFrame = (dt, t) => { for (const f of frameFns) f(dt, t); };
// 밝고 화사한 늦은 오후: 맑은 하늘, 따뜻한 해, 그늘에도 빛이 돈다
function bright() { const m = moodFor('day', 'clear'); Object.assign(m, { top: 0x62b4f2, mid: 0xa6dcfa, hor: 0xeaf8ff, fog: 0xe6f4ea, fogNear: 40, fogFar: 140, sun: 0xfff0d6, sunI: 1.45, sunDir: [-5, 7.5, 6], hemiSky: 0xd8e8ff, hemiGround: 0xc4d6a0, hemiI: 1.0, discSize: 0 }); st.applyMood(m); st.sunDir = m.sunDir; st.ridges.visible = false; st.sun.target.position.set(0, 0, -1); st.shadowDirty(); }
function reset() { gen++; if (layer) layer.remove(); layer = $('div'); layer.style.cssText = 'position:absolute;inset:0;pointer-events:none'; ui.append(layer); frameFns = []; st.clear(); bright(); }
const add = (e) => { e.style.pointerEvents = 'auto'; layer.append(e); return e; };
function bubble(who, text, cls = '') { layer.querySelectorAll('.bubble').forEach(b => b.remove()); const b = $('div', 'bubble ' + cls, `<span class="who">${who}</span>${text}`); b.setAttribute('role', 'status'); return add(b); }
function follow(el, getPos) { const p = {}; frameFns.push(() => { st.project(getPos(), p); el.style.transform = `translate(${Math.round(p.x)}px,${Math.round(p.y)}px)` + (el.classList.contains('above') ? ' translate(-50%,-100%)' : el.classList.contains('under') ? ' translate(-50%,0)' : ''); }); }
const actor = (h, x, z, ry) => { h.root.position.set(x, 0, z); if (ry != null) h.root.rotation.y = ry; st.addActor(h); return h; };
// 장면에서 뺀 이는 도형도 함께 버린다(재질은 여럿이 나눠 쓰는 것이라 두고, Stage.clear는 이미 뺀 것을 치우지 못한다)
const dropActor = (h) => { st.world.remove(h.root); h.root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); const i = st.actors.indexOf(h); if (i >= 0) st.actors.splice(i, 1); };
const hero = (opt = {}) => makeHero(me.kind, me.color, { age: me.age, ...opt });
const josa = (w, a, b) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b);

// ---------- 1) 동물 고르기 ----------
// 본보기는 양력 1990년 5월 15일로 고정: 태어난 해 = 하얀 말, 절기로 본 달 = 하얀 뱀.
const BORN = [{ kind: 'horse', color: 'white', tag: '태어난 해' }, { kind: 'snake', color: 'white', tag: '절기로 본 달' }];
async function pick() {
  reset(); st.setCam(lookRig(st.portrait, 'pick')); yard(ctx);
  const elder = actor(makeHero('human', 'white', { outfit: 'elder', role: 'elder', scale: .9 }), st.portrait ? 1.05 : 2.0, -1.0, -.35);
  let row = [], tags = [], sel = 0, other = null; const xs = st.portrait ? [-.56, .56] : [-.9, .9], Z = .75;
  const stand = (list) => { row.forEach(dropActor); row = []; tags.forEach(t => t.remove()); tags = [];
    list.forEach((o, i) => { const x = list.length === 1 ? 0 : xs[i], h = actor(makeHero(o.kind, o.color, { age: me.age }), x, Z); row.push(h);
      const b = add($('button', 'tgt2 low', `<span class="nm"><em>${o.tag}</em>${heroName(o.kind, o.color)}</span>`)); b.setAttribute('aria-label', heroName(o.kind, o.color) + ' 고르기'); follow(b, () => V(x, .12, Z)); b.onclick = () => choose(i, list); if (list.length === 1) b.classList.add('solo'); tags.push(b); });
    choose(Math.min(sel, list.length - 1), list, true); };
  const choose = (i, list, quiet) => { sel = i; me.kind = list[i].kind; me.color = list[i].color; row.forEach((h, k) => { h.root.scale.setScalar(k === i ? 1.05 : .92); if (k === i) { h.hop(1); h.feel('smile', 1.2); h.flick = .6; } tags[k].classList.toggle('focus', k === i); }); if (!quiet) burst(st, V(row[i].root.position.x, 1.5, Z + .1), 'star'); say(); };
  const say = () => { bubble('할아버지', other ? `${heroName(me.kind, me.color)}${josa(SPECIES[me.kind].name, '이라', '라')}. 그것도 너답구나.` : '태어난 해는 말, 달은 뱀이야. 어느 모습으로 길을 나설래?'); /* 본 화면의 말(story.js의 look)과 같은 글 */ elder.say(true); setTimeout(() => elder.say(false), 1500); };
  const bar = add($('div', 'bar')), kinds = $('div', 'kinds'), sw = $('div', 'row'), btns = $('div', 'row'); sw.style.marginBottom = '22px'; kinds.hidden = sw.hidden = true; bar.append(kinds, sw, btns);
  const aim = () => { const r = lookRig(st.portrait, 'pick'); if (st.portrait && !kinds.hidden) { r.pos.set(0, 3.6, 10.4); r.look.set(0, -1.75, 0); } st.setCam(r); }; let pics = null; const showOther = () => { other = other || { kind: 'tiger', color: 'yellow', tag: '내가 고른' }; if (!pics) { pics = facePics(KINDS); kinds.querySelectorAll('img').forEach(im => { if (pics[im.dataset.k]) im.src = pics[im.dataset.k]; }); } kinds.hidden = sw.hidden = false; aim(); sel = 0; mark(); stand([other]); more.textContent = '해와 달의 동물로'; };
  const mark = () => { sw.querySelectorAll('.sw').forEach(x => { const on = x.dataset.c === other.color; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); kinds.querySelectorAll('.kind').forEach(x => { const on = x.dataset.k === other.kind; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); };
  KINDS.forEach(k => { const b = $('button', 'kind', `<img alt="" data-k="${k}"><span>${SPECIES[k].name}</span>`); b.dataset.k = k; b.onclick = () => { other.kind = k; mark(); stand([other]); }; kinds.append(b); });
  COLORS.forEach(c => { const b = $('button', 'sw', `<span>${STEM_COLORS[c].name}</span>`); b.dataset.c = c; b.style.background = '#' + new THREE.Color(STEM_COLORS[c].fur).getHexString(); b.setAttribute('aria-label', STEM_COLORS[c].name + ' 빛'); b.onclick = () => { other.color = c; mark(); stand([other]); }; sw.append(b); });
  const more = $('button', 'btn b2', '다른 동물'), go = $('button', 'btn', '이 모습으로 떠나기'); btns.append(more, go);
  more.onclick = () => { if (kinds.hidden) showOther(); else { other = null; kinds.hidden = sw.hidden = true; aim(); more.textContent = '다른 동물'; sel = 0; stand(BORN); } };
  stand(BORN); if (q.get('other')) showOther();
  setTimeout(() => { const s = row.find(h => h.kind === 'snake'); if (s) s.flick = .5; }, 1300); // 뱀은 한 번은 꼭 혀를 날름
  await new Promise(r => go.onclick = r); row[sel].feel('smile', 1); burst(st, V(row[sel].root.position.x, 1.4, Z + .1), 'star', { n: 9 }); await sleep(650);
}

// ---------- 2)·3) 장터 한 장면 ----------
const MARKET = {
  drum: { name: '빈 북', label: '북 앞에 서서 처음 듣는 가락에 맞춰 친다', result: '둥! 박자는 틀렸는데 표정은 프로다. 악사가 웃다가 줄을 놓쳤다.' },
  seat: { name: '뒷자리', label: '뒷자리에 앉아 곡이 끝날 때까지 듣는다', result: '끝까지 들었다. 박수는 마음속으로 제일 크게 쳤다. 악사가 나한테만 고개를 끄덕인다.' },
  basket: { name: '동전 바구니', label: '동전을 놓고 자장가로 듣던 노래를 청한다', result: '신청곡이 나온다. 안 부른다더니 뒷부분은 내가 다 불렀다.' },
};
async function market() {
  reset(); const R = lookRig(st.portrait, 'stage'); st.setCam(R); const my = gen;
  const { spots } = market2(ctx, { portrait: st.portrait });
  const h = actor(hero(), spots.home[0], spots.home[1]); st.player = h; h.face(spots.home[0] - 3, spots.home[1] + .9); h.glance = R.pos.clone();
  const mus = actor(makeNpc('musician', { pose: 'sit' }), spots.musician[0], spots.musician[1]); const shop = actor(makeNpc('merchant'), spots.merchant[0], spots.merchant[1]); shop.face(spots.home[0], spots.home[1]); mus.face(spots.home[0], spots.home[1] + 3); mus.gesture = 1;
  const drum = ctx.live(drumSet()); drum.position.set(spots.drum[0], 0, spots.drum[1]); drum.rotation.y = .3;
  const seat = ctx.live(stumpSeat()); seat.position.set(spots.seat[0], 0, spots.seat[1]);
  const basket = ctx.live(coinBasket()); basket.position.set(spots.basket[0], 0, spots.basket[1]);
  const T = { drum: { ...MARKET.drum, id: 'drum', obj: drum, pop: drum.userData.body, at: spots.drum, stand: [.8, -.7], top: .95 }, seat: { ...MARKET.seat, id: 'seat', obj: seat, pop: seat, at: spots.seat, stand: [.1, .62], top: .75 }, basket: { ...MARKET.basket, id: 'basket', obj: basket, pop: basket, at: spots.basket, stand: [-.6, .35], top: .55 } };
  const note = (from, n = 3) => burst(st, from, 'note', { n, colors: [0xff8a7a, 0x6fb4f0, 0xffd24a], size: .36, up: 1.5 });
  const playing = setInterval(() => { if (gen !== my) return clearInterval(playing); if (!document.hidden) note(V(spots.musician[0], 1.2, spots.musician[1]), 1); }, 1400);
  bubble('장터', '악사가 해금을 켠다. 옆에 북이 비어 있다. 눈이 마주쳤다. 망했다.', 'cap');
  const hint = add($('div', 'hint mid', '가 볼 곳을 누르세요. 한 번은 살펴보기, 또 한 번은 가기. <br>빠르게 두 번 누르면 바로 도착.'));
  let focus = null, lastTap = 0, walking = false, done = false;
  const whoosh = () => { if (st.reduced) return; const w = add($('div', 'whoosh')); w.style.pointerEvents = 'none'; setTimeout(() => w.remove(), 320); burst(st, h.root.position.clone().setY(.2), 'dust', { n: 5, size: .5, up: .3 }); };
  const tap = (t, fast) => { const now = performance.now(); if (done) return;
    if (walking) { h.hurry(); whoosh(); return; } // 걷는 도중에 누르면 바로 도착
    if (focus !== t) { focus = t; lastTap = now; preview(t); return; }
    const quick = fast || now - lastTap <= 350; lastTap = now; go(t, quick); };
  const preview = (t) => { for (const k in T) T[k].tag.classList.toggle('focus', T[k] === t); h.lookAt(V(t.at[0], .6, t.at[1])); boing(st, t.pop, .16, .45); bubble(t.name, t.label, 'cap'); hint.innerHTML = '한 번 더 누르면 걸어갑니다. <br>걷는 중에 누르면 바로 도착.'; };
  const go = async (t, quick) => { walking = true; hint.remove(); const x = t.at[0] + t.stand[0], z = t.at[1] + t.stand[1]; h.lookAt(null); h.glance = null;
    if (quick) { whoosh(); await h.dashTo(x, z); } else await h.walkTo(x, z, { speed: 1.9 });
    if (gen !== my) return; walking = false; done = true; for (const k in T) T[k].tag.remove(); burst(st, V(x, .15, z), 'dust', { n: 6, size: .5, up: .35 }); await act(t); };
  const act = async (t) => { me.choice = t; h.face(t.at[0], t.at[1]);
    if (t.id === 'drum') { h.strike = 1; for (let i = 0; i < 4; i++) { boing(st, t.pop, .22, .3); note(V(t.at[0], 1.3, t.at[1])); if (i === 1) bubble('북', t.result, 'res'); await sleep(330); } h.strike = 0; h.feel('smile', 2.5); mus.feel('smile', 2.5); mus.hop(1); }
    else if (t.id === 'seat') { h.root.position.set(t.at[0], .4, t.at[1]); h.setPose('sit'); h.face(spots.musician[0], spots.musician[1]); boing(st, t.pop, .12, .4); await sleep(500); note(V(spots.musician[0], 1.2, spots.musician[1]), 4); await sleep(700); bubble('뒷자리', t.result, 'res'); mus.nod(2); h.feel('smile', 2.5); }
    else { h.offer = 1; await sleep(450); boing(st, t.pop, .25, .45); burst(st, V(t.at[0], .5, t.at[1]), 'star', { n: 7 }); await sleep(350); h.offer = 0; h.face(spots.musician[0], spots.musician[1]); note(V(spots.musician[0], 1.2, spots.musician[1]), 4); bubble('동전 바구니', t.result, 'res'); h.say(true); h.feel('smile', 2.5); setTimeout(() => h.say(false), 2200); }
    await sleep(500); const bar = add($('div', 'bar')), row = $('div', 'row'), again = $('button', 'btn b2', '다시 골라 보기'), next = $('button', 'btn', '우물로 가기'); row.append(again, next); bar.append(row); again.onclick = () => resolve('again'); next.onclick = () => resolve('next'); };
  for (const k in T) { const t = T[k], b = add($('button', 'tgt2', `<span class="nm">${t.name}<em>한 번 더 누르면 간다</em></span>`)); b.setAttribute('aria-label', `${t.name}: ${t.label}`); follow(b, () => V(t.at[0], t.top, t.at[1])); b.onclick = (e) => tap(t, e.shiftKey); t.tag = b; }
  st.canvas.onpointerdown = () => { if (walking) { h.hurry(); whoosh(); } };
  window.__look = { h, spots, T };
  let resolve; const r = await new Promise(res => resolve = res); clearInterval(playing); st.canvas.onpointerdown = null; return r;
}

// ---------- 4) 우물 질문 하나 ----------
const WELL = { text: '비 와서 못 나간다. 방바닥에 장난감이 한가득이다. 나는', answers: [
  { id: 'together', text: '누구든 불러서 같이 놀자고 한다' }, { id: 'under', text: '이불로 집을 짓고 혼자 들어간다' },
  { id: 'row', text: '장난감을 줄 맞춰 세운다' }, { id: 'mix', text: '이것저것 섞어 못 보던 것을 만든다' }] };
async function wellStep() {
  reset(); st.setCam(lookRig(st.portrait, 'well')); const W = well(ctx), Y = W.y + .02, my = gen;
  let mini = null, extra = [], props = null, sel = null, sparkle = null;
  const clear = () => { if (mini) dropActor(mini); extra.forEach(dropActor); extra = []; if (props) { st.world.remove(props); props.traverse(o => o.geometry && o.geometry.dispose()); props = null; } clearInterval(sparkle); };
  const put = (x, z, act, ry = 0) => { mini = hero(); mini.root.position.set(x, Y, z); mini.root.rotation.y = ry; st.addActor(mini); mini.setAct(act); };
  const toys = (list) => { const p = new Part(); list.forEach(([k, x, z]) => TOYS[k](p, x, z)); const g = new THREE.Group(); g.add(p.mesh({ line: .016, lift: .3 })); g.position.y = Y; props = g; ctx.live(g); return g; };
  const SHOW = {
    together: () => { put(-.45, .1, 'talk', .7); const pal = makeNpc('friend', { scale: .9 }); pal.root.position.set(.5, Y, .1); pal.root.rotation.y = -.7; st.addActor(pal); pal.setAct('laugh'); extra.push(pal); toys([['ball', 0, .8], ['top', -.7, .75], ['duck', .7, .75]]); },
    under: () => { put(0, .5, 'hide'); const d = blanketDen(); d.position.set(0, Y, -.15); props = d; ctx.live(d); },
    row: () => { put(0, -.1, 'peek'); toys([['top', -.84, .75], ['ball', -.42, .8], ['block', 0, .82], ['duck', .42, .8], ['ring', .84, .75]]); },
    mix: () => { put(-.35, .25, 'make', .5); const g = toys([['block', .45, .5], ['ring', .45, .5], ['duck', .1, .95]]); const p = new Part(); TOYS.ball(p, .45, .5); TOYS.top(p, .45, .5); const m = p.mesh({ line: .016, lift: .3 }); m.geometry.translate(0, .24, 0); g.add(m); sparkle = setInterval(() => { if (gen === my && !document.hidden) burst(st, V(.45, Y + .9, .5), 'star', { n: 3, size: .26, up: .9 }); }, 900); },
  };
  bubble('우물', WELL.text, 'cap');
  const bar = add($('div', 'bar')), box = $('div', 'answers'); bar.append(box);
  const done = new Promise(res => { WELL.answers.forEach(a => { const b = $('button', 'ans', a.text); b.onclick = () => {
    if (sel === a) { me.answer = a; clearInterval(sparkle); burst(st, V(0, Y + 1.3, .3), 'star', { n: 10 }); if (mini) { mini.setAct('laugh'); } res(); return; }
    sel = a; box.querySelectorAll('.ans').forEach(x => x.classList.toggle('on', x === b)); clear(); SHOW[a.id](); burst(st, V(0, Y + .3, .3), 'dust', { n: 5, size: .6, up: .5 }); }; box.append(b); }); });
  if (q.get('ans')) box.children[+q.get('ans')].click();
  await done; await sleep(900); clearInterval(sparkle);
}

// ---------- 5) 결과 카드 둘 ----------
function cardBase(html) { const c = add($('div', 'card low', html)); c.setAttribute('role', 'region'); c.setAttribute('aria-label', c.querySelector('.ribbon').textContent + ': ' + c.querySelector('h2').textContent); setTimeout(() => { const b = c.querySelector('.whybtn'); if (b && c.isConnected) b.focus({ preventScroll: true }); }, 500); const why = c.querySelector('.why'), wb = c.querySelector('.whybtn'); why.hidden = true; wb.onclick = () => { why.hidden = !why.hidden; wb.textContent = why.hidden ? '왜?' : '접기'; }; return c; }
const picked = () => `장터에서 고른 것: "${(me.choice || MARKET.drum).label}". 우물에서 고른 것: "${(me.answer || WELL.answers[3]).text}".`;
async function cardName() {
  reset(); st.setCam(lookRig(st.portrait, 'card')); ground(ctx, { yard: [0, 0, 1.6, 1.3], seed: 5 }); skyline(ctx);
  const h = actor(hero(), 0, 0); h.feel('smile', 3); h.wave = 1; setTimeout(() => h.wave = 0, 1600); const my = gen;
  const fx = setInterval(() => { if (gen !== my) return clearInterval(fx); if (!document.hidden) { h.hop(.8); burst(st, V(0, 1.2, .2), 'star', { n: 4, spread: 1.3 }); } }, 2600);
  const nm = SPECIES[me.kind].name;
  const c = cardBase(`<span class="ribbon">별호 카드</span><h2>${heroName(me.kind, me.color)}</h2><p class="big">새 취미 장비 풀세트, <br>사용 횟수 2회인 ${nm}</p>
    <div class="why">${picked()} 시작이 빠른 쪽을 골랐을 때 붙는 별호입니다. 장비와 횟수는 빗댄 말입니다. <br><b>본보기라서 무엇을 골라도 이 별호가 나옵니다.</b></div>
    <div class="row"><button class="btn b2 whybtn">왜?</button><button class="btn next">다음 카드</button></div><div class="sample">본보기 · 글과 값은 미리 정해 둔 것입니다</div>`);
  await new Promise(r => c.querySelector('.next').onclick = r);
}
const GUK = [
  { k: '새로움 앞에서', v: '고춧가루 두 숟갈', say: '일단 결제부터 한다', c: 0xe8604a, n: 8 }, { k: '앞이 안 보일 때', v: '소금 한 꼬집', say: '설명서는 고장 나면 본다', c: 0xffffff, n: 3 },
  { k: '사람의 기색 앞에서', v: '정은 국자째', say: '거절은 다음 생에 한다', c: 0xf7c98a, n: 6 }, { k: '먼 길을 갈 때', v: '대파 반 줌', say: '작심삼일을 세 번째 하는 중', c: 0x8fd08a, n: 5 }];
async function cardGukbap() {
  reset(); const R = lookRig(st.portrait, 'card'); R.pos.set(0, 3.3, 8.2); R.look.set(0, st.portrait ? -1.0 : .3, 0); st.setCam(R); ground(ctx, { yard: [0, 0, 2.4, 1.8], seed: 6 }); skyline(ctx); const my = gen;
  const pot = ctx.live(gukbapPot()), broth = pot.userData.broth, PX = st.portrait ? .45 : 0; pot.scale.setScalar(.72); pot.position.x = PX; const h = actor(hero(), st.portrait ? -.62 : -1.5, .45, .6); h.lookAt(V(PX, .8, 0));
  const c = cardBase(`<span class="ribbon">나라는 국밥</span><h2>얼큰 급발진 국밥</h2><ul class="gukbap">${GUK.map(g => `<li><i class="dot" style="background:#${new THREE.Color(g.c).getHexString()}"></i><span><small>${g.k}</small> ${g.v}<em>${g.say}</em></span></li>`).join('')}</ul>
    <p>첫 숟갈이 제일 맵다. 식기 전에 옆 가게가 궁금해진다.</p>
    <div class="why">${picked()} 타고난 기질 넷을 양념과 고명의 분량으로 옮긴 카드입니다. <br><b>본보기라서 분량은 미리 정해 둔 값입니다.</b> 실제 판에서는 고른 장면에 맞춰 달라집니다.</div>
    <div class="row"><button class="btn b2 whybtn">왜?</button><button class="btn next">처음부터</button></div><div class="sample">본보기 · 글과 값은 미리 정해 둔 것입니다</div>`);
  const items = [...c.querySelectorAll('.gukbap li')]; items.forEach(li => li.classList.add('wait'));
  const next = new Promise(r => c.querySelector('.next').onclick = r);
  const bc = new THREE.Color(0xfbeed2), geo = new THREE.SphereGeometry(1, 8, 6), bits = [], mats = GUK.map(g => new THREE.MeshBasicMaterial({ color: g.c }));
  (async () => { await sleep(500);
    for (let i = 0; i < GUK.length; i++) { if (gen !== my) return; const g = GUK[i]; items[i].classList.remove('wait');
      for (let k = 0; k < g.n; k++) { const m = new THREE.Mesh(geo, mats[i]); const a = Math.random() * 6.28, rr = Math.random() * .6, s = i === 3 ? .07 : .045 + Math.random() * .03; m.scale.set(s, i === 3 ? s * .5 : s, s); m.userData.live = true; pot.add(m); bits.push({ m, a, rr, ph: Math.random() * 6 });
        st.tweens.run(.5, t => { m.position.set(Math.cos(a) * rr * (.4 + t * .6), 3 - (3 - .93) * t * t, Math.sin(a) * rr * (.4 + t * .6)); }, x => x); }
      await sleep(430); if (gen !== my) return; boing(st, pot, .08, .35); burst(st, V(PX, .85, 0), 'dust', { n: 4, size: .5, up: .6 }); if (i === 0) st.tweens.run(1.2, t => { broth.material.color.copy(bc).lerp(new THREE.Color(0xffc9a0), t); }); await sleep(380); }
    if (gen !== my) return; h.feel('smile', 3); h.hop(1); boil = 1; })();
  let boil = 0; frameFns.push((dt, t) => { for (const b of bits) { b.m.position.y = .93 + Math.sin(t * 6 + b.ph) * .015 * boil; const a = b.a + t * .25 * boil; b.m.position.x = Math.cos(a) * b.rr; b.m.position.z = Math.sin(a) * b.rr; } pot.scale.y = 1 + Math.sin(t * 14) * .012 * boil; });
  const fx = setInterval(() => { if (gen !== my) return clearInterval(fx); if (boil && !document.hidden) burst(st, V(PX + (Math.random() - .5) * .7, .8, (Math.random() - .5) * .4), 'dust', { n: 2, size: .55, up: 1.3, life: 1.1 }); }, 420);
  await next; clearInterval(fx); mats.forEach(m => m.dispose()); geo.dispose();
}

// 생김새 확인용 화면: compare = 호랑이를 비율 세 가지로, lineup = 동물 넷과 악사
async function compare() { reset(); st.setCam({ pos: V(0, 2.2, 6.2), look: V(0, .55, 0), fov: st.portrait ? 40 : 26 }); ground(ctx, { yard: [0, 0, 3, 2] }); skyline(ctx);
  [0, 1, 2].forEach((b, i) => { const h = actor(makeHero('tiger', 'yellow', { baby: b }), (i - 1) * .78, .4); h.glance = null; const n = add($('div', 'nametag under', ['지금', '중간', '아기'][i])); follow(n, () => V((i - 1) * .78, -.05, .7)); }); await new Promise(() => {}); }
async function lineup() { reset(); const P = st.portrait, cols = P ? 4 : 7, cam = P ? { pos: V(0, 9, 11.4), look: V(0, 0, -.6), fov: 40 } : { pos: V(0, 6.2, 10), look: V(0, .35, -.7), fov: 28 }; st.setCam(cam); ground(ctx, { yard: [0, -.6, P ? 2.8 : 5, P ? 5 : 3.4] }); skyline(ctx);
  const NAMES = { ox: '소', dog: '강아지', cat: '고양이', musician: '악사', merchant: '상인', craftsman: '장인', traveler: '길손', boatman: '사공', friend: '벗', child: '아이', monk: '스님', elder: '할아버지' }, L = [...Object.keys(NPC).map(r => [r, false]), ['friend', true]];
  L.forEach(([r, old], i) => { const x = ((i % cols) - (cols - 1) / 2) * (P ? .95 : 1.25), z = (Math.floor(i / cols) - (P ? 1.5 : .5)) * (P ? 2.3 : 2.9) - .6, h = actor(makeNpc(r, { old }), x, z); h.lookAt(cam.pos); if (h.prop) h.gesture = 1;
    const n = add($('div', 'nametag under', NAMES[r] + (old ? '(백발)' : ''))); follow(n, () => V(x, -.04, z + .42)); });
  await new Promise(() => {}); }
// 다시 지은 고장을 실제 장면 데이터로 세워 본다(?step=place&id=bridge_step). 주인공과 만나는 이들만 새 동물로 바꿔 세운다.
async function place() { reset(); const { SCENE_BY_ID } = await import('../engine/scenes.js'), pl = q.get('place'), spec = pl ? { place: pl, time: 'night', weather: 'clear', cast: pl === 'dawn_pass' ? [{ id: 'elder', role: 'elder', slot: 'center_far', pose: 'stand' }] : [], props: [], choices: [] } : SCENE_BY_ID[q.get('id') || 'bridge_step']; st.ridges.visible = true;
  st.buildScene(spec, {}, { rig: pl === 'yard' ? 'yardWide' : 'journey', age: me.age }); const old = st.actors.slice();
  for (const a of old) { const h = a === st.player ? makeHero(me.kind, me.color, { age: me.age }) : (a.spec ? makeNpc(a.spec.role, { pose: a.spec.pose }) : null); if (!h) continue; h.root.position.copy(a.root.position); if (a.spec && a.spec.look === 'giant') h.root.scale.multiplyScalar(2.3); h.root.rotation.y = a.root.rotation.y; a.root.visible = false; st.addActor(h); }
  st.shadowDirty(); await new Promise(() => {}); }
// 소품을 모두 늘어놓는다(?step=props)
async function props() { reset(); const { makeProp, PROP_KINDS } = await import('./props.js'), P = st.portrait, cols = P ? 5 : 8, cam = P ? { pos: V(0, 13, 15), look: V(0, 0, -1.2), fov: 40 } : { pos: V(0, 9, 15), look: V(0, .3, -1), fov: 30 }; st.setCam(cam); ground(ctx, { yard: [0, -1, P ? 4 : 7.5, P ? 8 : 4.6] });
  PROP_KINDS.forEach((k, i) => { const o = makeProp(k), x = ((i % cols) - (cols - 1) / 2) * (P ? 1.35 : 1.7), z = (Math.floor(i / cols) - (P ? 3 : 1.5)) * (P ? 2.1 : 2.2) - 1; o.position.set(x, 0, z); o.rotation.y = -.35; ctx.live(o); });
  st.shadowDirty(); await new Promise(() => {}); }
// 동물 넷의 생김새와 움직임을 본다(?step=shape&view=front|back|side&do=idle|walk|run|smile|surprise|sad)
async function shape() { reset(); const view = q.get('view') || 'front', act = q.get('do') || 'idle', P = st.portrait, game = view === 'game', cam = game ? { pos: V(0, 4.3, -10.5), look: V(0, .5, 1.5), fov: 40 } : P ? { pos: V(0, 2.6, 9.6), look: V(0, .55, 0), fov: 36 } : { pos: V(0, 1.9, 7.2), look: V(0, .62, 0), fov: 26 }; st.setCam(cam); ground(ctx, { yard: [0, 0, P ? 3 : 5, 3] }); skyline(ctx);
  const SETS = { four: [['horse', 'white'], ['rabbit', 'red'], ['tiger', 'yellow'], ['snake', 'blue']], a: [['rat', 'blue'], ['ox', 'yellow'], ['dragon', 'blue'], ['sheep', 'white']], b: [['monkey', 'yellow'], ['rooster', 'red'], ['dog', 'white'], ['pig', 'red']] }, set = SETS[q.get('set')] || SETS.four;
  set.forEach(([k, col], i) => { const x = (i - 1.5) * (P ? .95 : 1.45) * (game ? -1 : 1), h = actor(makeHero(k, col, { age: 30 }), x, 0, view === 'back' || game ? Math.PI : view === 'side' ? Math.PI / 2 : view === 'q' ? .9 : 0); h.glance = null;
    if (view === 'front') h.lookAt(cam.pos); if (game) h.root.rotation.y = 0; if (act === 'walk') h.tread = 1; if (act === 'run') { h.tread = 1.6; h.fours = 1; } if (/smile|surprise|sad/.test(act)) h.feel(act, 999); });
  st.shadowDirty(); await new Promise(() => {}); }
// 띠 동물 열둘을 한 화면에
async function twelve() { reset(); const P = st.portrait, cols = P ? 3 : 6, cam = P ? { pos: V(0, 10.4, 12.6), look: V(0, 0, -.7), fov: 40 } : { pos: V(0, 6.2, 10), look: V(0, .35, -.7), fov: 28 }; st.setCam(cam); ground(ctx, { yard: [0, -.6, P ? 2.8 : 5.4, P ? 6 : 3.4] }); skyline(ctx);
  const CS = ['black', 'white', 'yellow', 'red', 'blue', 'white', 'white', 'yellow', 'red', 'white', 'yellow', 'red'];
  ZODIAC.forEach((k, i) => { const x = ((i % cols) - (cols - 1) / 2) * (P ? 1.0 : 1.12), z = (Math.floor(i / cols) - (P ? 1.5 : .5)) * (P ? 2.3 : 2.9) - .6, h = actor(makeHero(k, CS[i], {}), x, z); h.lookAt(cam.pos); if (q.get('mood')) h.feel(q.get('mood'), 99);
    const n = add($('div', 'nametag under', heroName(k, CS[i]))); follow(n, () => V(x, -.04, z + .42)); });
  await new Promise(() => {}); }
window.__lookStage = st;
const step = q.get("step"); st.start(); document.title = 'ready';
if (step === 'place') await place(); if (step === 'shape') await shape(); if (step === 'props') await props(); if (step === 'twelve') await twelve(); if (step === 'compare') await compare(); if (step === 'lineup') await lineup();
const FLOW = { pick, market: async () => { while (await market() === 'again'); }, well: wellStep, card1: cardName, card2: cardGukbap }, ORDER = Object.keys(FLOW);
for (let i = Math.max(0, ORDER.indexOf(step)); ; i = (i + 1) % ORDER.length) await FLOW[ORDER[i]]();
