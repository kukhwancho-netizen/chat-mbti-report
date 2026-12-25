import { paper } from './paper.js';
import { soon } from './pulse.js';
import { STORY } from './story.js';
// 화면 위 글과 단추. 장면을 가리지 않게 적게 쓰고, 화면낭독기에는 같은 내용을 글로 전한다.
const $ = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
/** 닫는 묶음표와 그 뒤의 토씨(「왜?」에)가 두 줄로 갈라지지 않게, 보이지 않는 이음 글자를 사이에 둔다 */
export const tie = (s) => String(s ?? '').replace(/([」』”’)])(?=[가-힣])/g, '$1\u2060');
export const esc = (s) => tie(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICON = {
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>',
  undo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4 12l5 5"/><path d="M4 12h10a5 5 0 0 1 0 10h-2"/></svg>',
  skip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 7 6-7 6M17 6v12"/></svg>',
  sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10v4h3l4 4V6l-4 4H5z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg>',
  mute: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10v4h3l4 4V6l-4 4H5z"/><path d="m16 10 4 4m0-4-4 4"/></svg>',
};
// 등불 점: [켜짐, 켜짐, 꺼짐 …] → 작은 점들. 문패와 머리 줄이 함께 쓴다
const lampDots = (lamps) => (Array.isArray(lamps) ? lamps : []).map((on) => `<i${on ? ' class="on"' : ''}></i>`).join('');
export class UI {
  constructor(root, { reduced = false } = {}) {
    this.root = root; this.reduced = reduced; this.live = document.getElementById('live'); this.fadeEl = document.getElementById('fade');
    this.hud = $('div', 'hud'); this.bubble = $('button', 'bubble'); this.bubble.type = 'button'; this.bubble.innerHTML = '<span class="who"></span> <span class="tx"></span><i class="nx"></i> '; /* 이름과 말, 말과 그 아래 적는 값 사이를 띄운다(읽어 주는 글에서 붙지 않게) */
    this.cap = $('div', 'cap'); this.bar = $('div', 'bar'); this.layer = $('div'); this.layer.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    root.append(this.layer, this.cap, this.bubble, this.bar, this.hud);
    this.bar.hidden = true; this.bubble.hidden = true; this.skipFlag = false; paper();
  }
  announce(t) { this.live.textContent = ''; setTimeout(() => { this.live.textContent = t; }, 30); }
  sleep(ms) { return new Promise(r => setTimeout(r, this.reduced || this.fast ? Math.min(ms, 60) : ms)); }
  async fade(on, { paper = false, ms = 600 } = {}) { this.fadeEl.classList.toggle('paper', paper); this.fadeEl.classList.toggle('on', on); await this.sleep(ms); }
  // 머리 줄 단추
  setHud(items) {
    this.hud.innerHTML = '';
    for (const it of items) {
      if (it === 'sp') { this.hud.append($('span', 'sp')); continue; }
      if (it.dots) { const d = $('div', 'dots'); d.setAttribute('role', 'img'); d.setAttribute('aria-label', it.label); if (it.dots > 7) { d.classList.add('num'); d.innerHTML = `<b>${it.at + 1}</b><small>/ ${it.dots}</small>`; } else for (let i = 0; i < it.dots; i++) d.append($('i', i < it.at ? 'on' : i === it.at ? 'now' : '')); this.hud.append(d); continue; }
      // 고장 이름. lamps(등불 점 일곱: 켜짐·꺼짐)를 주면 이름 바로 아래에 작게 놓는다(옆으로 늘어나지 않아 좁은 화면에서도 단추와 겹치지 않는다)
      if (it.where) { const w = $('span', 'where', esc(it.where)); if (!it.lamps) { this.hud.append(w); continue; } const box = $('span', 'wh'), l = $('span', 'lamps', lampDots(it.lamps)); l.setAttribute('role', 'img'); l.setAttribute('aria-label', it.lampsLabel || ''); box.append(w, l); this.hud.append(box); continue; }
      const b = $('button', 'ib', (ICON[it.icon] || '') + (it.text ? `<span>${esc(it.text)}</span>` : '')); b.type = 'button'; b.setAttribute('aria-label', it.label); if (it.disabled) b.disabled = true; b.onclick = it.on; this.hud.append(b); if (it.ref) it.ref(b);
    }
  }
  // 할아버지의 말: 한 줄씩, 누르면 넘어간다
  // 맨 처음 말풍선에는 넘기는 법을 글자로 붙인다(한 번 넘기고 나면 다시 나오지 않는다)
  async say(lines, { who = '할아버지', hold = false, auto = 0, actor = null } = {}) {
    const b = this.bubble, tx = b.querySelector('.tx'); b.hidden = false; b.querySelector('.who').textContent = who;
    const my = this._sayId = (this._sayId || 0) + 1, stale = () => this._sayId !== my; // 새 말이 시작되면 앞의 말은 바로 그친다
    for (const line of [].concat(lines)) {
      if (!line) continue; if (stale()) return;
      b.classList.remove('wait'); soon(() => { if (!stale()) b.classList.add('on'); }); this.announce(`${who}: ${line}`); if (actor) actor.say(true);
      const tip = !hold && !this.tipped && !this.fast; this.tip(tip); /* 앞의 말이 도중에 그쳤어도(건너뛰기) 여기서 걷힌다 */
      const chars = [...tie(line)]; let done = false, skip = false; const hurry = () => { skip = true; };
      b.onclick = hurry; tx.textContent = '';
      if (this.reduced || this.fast) tx.textContent = tie(line); else for (let i = 0; i < chars.length && !skip; i++) { tx.textContent += chars[i]; await new Promise(r => setTimeout(r, 34)); if (stale()) { if (actor) actor.say(false); return; } }
      tx.textContent = tie(line); if (actor) actor.say(false);
      const isLast = line === [].concat(lines).filter(Boolean).slice(-1)[0];
      if (hold && isLast) { b.onclick = null; return; }
      if (this.fast) { await this.sleep(20); continue; }
      b.classList.add('wait');
      await new Promise(res => { // 말풍선·말풍선 밖 어디든 누르거나 Enter·Space를 누르면 넘어간다(단추와 조작 줄은 뺀다)
        let over = false, tm = 0;
        const fin = () => { if (over) return; over = true; clearTimeout(tm); removeEventListener('keydown', key); removeEventListener('pointerup', out); res(); };
        const key = (e) => { if ((e.key === 'Enter' || e.key === ' ') && (document.activeElement === document.body || document.activeElement === b)) { e.preventDefault(); fin(); } };
        const out = (e) => { const t = e.target; if (t && t.closest && t.closest('button,a,input,select,textarea,label,summary,.bar,.hud,.sheet,.sheet-bg,.tgt,.res,.letter')) return; fin(); };
        b.onclick = fin; addEventListener('keydown', key); tm = setTimeout(() => { if (!over) addEventListener('pointerup', out); }, 250); this._advance = fin; if (auto) setTimeout(fin, auto); });
      if (tip) { this.tipped = true; if (!stale()) this.tip(false); }
      if (stale()) return;
    }
    b.onclick = null;
  }
  tip(on) { const b = this.bubble, t = b.querySelector('.tp'); b.classList.toggle('tip', on); if (on && !t) b.append(' ', $('small', 'tp', esc(STORY.tapNext))); else if (!on && t) t.remove(); }
  // 말풍선 맨 아래의 작은 한 줄. 말이 바뀌어도 걷을 때까지 남는다
  foot(text) { if (this._ft) { for (const n of this._ft) n.remove(); this._ft = null; } if (!text) return; this._ft = [document.createTextNode(' '), $('small', 'ft', esc(text))]; this.bubble.append(...this._ft); }
  hush() { this._sayId = (this._sayId || 0) + 1; this.bubble.classList.remove('on', 'wait'); setTimeout(() => { if (!this.bubble.classList.contains('on')) this.bubble.hidden = true; }, 300); }
  // 자막
  caption(text, { coach = '', more = false } = {}) { this.cap.innerHTML = text ? `<p>${esc(text)}</p>${coach ? `<p class="coach">${esc(coach)}</p>` : ''}${more ? '<span class="more">눌러서 이어 가기</span>' : ''}` : ''; this.cap.classList.toggle('on', !!text); if (text) this.announce(text); }
  async captionWait(text, ms = 3200) { this.caption(text, { more: true }); await new Promise(res => { let done = false; const fin = () => { if (done) return; done = true; removeEventListener('pointerdown', fin); removeEventListener('keydown', key); res(); }; const key = (e) => { if (e.key === 'Enter' || e.key === ' ') fin(); }; setTimeout(() => { addEventListener('pointerdown', fin); addEventListener('keydown', key); }, 350); setTimeout(fin, this.fast ? 30 : ms + text.length * 55); this._advance = fin; /* 「건너뛰기」가 이 줄도 바로 넘긴다 */ }); this.caption(''); }
  // 문패: 작은 글(겹), 등불 점 일곱, 고장 이름, 때, 들어설 때의 한 줄. 누르거나 Enter·Space로 넘길 수 있다. 머무는 시간(hold)은 부르는 쪽이 글 길이에 맞춰 준다.
  // 한 줄이 있는 문패는 움직임을 줄인 화면에서도 읽을 만큼 머문다(「건너뛰기」 중에는 바로 지나간다). 한 줄이 없는 문패는 전과 같다.
  async titleCard(title, sub, { layer = '', lamps = null, line = '', hold = 1700 } = {}) {
    const c = $('div', 'title-card', `<div>${layer ? `<small>${esc(layer)}</small>` : ''}${lamps ? `<span class="lamps" aria-hidden="true">${lampDots(lamps)}</span>` : '<i class="rule"></i>'}<h2>${esc(title)}</h2><p>${esc(sub)}</p>${line ? `<p class="ln">${esc(line)}</p>` : ''}</div>`);
    document.body.append(c); this.announce([layer, `${title}, ${sub}`, line].filter(Boolean).join('. ')); await this.sleep(40); c.classList.add('on'); this.fadeEl.classList.add('plate'); // 문패가 떠 있는 동안에는 기다림 점을 숨긴다(글 위에 겹치지 않게)
    const ms = this.fast ? 60 : line ? hold : this.reduced ? Math.min(hold, 60) : hold;
    await new Promise(res => { let over = false, tm = 0, arm = 0; const fin = () => { if (over) return; over = true; clearTimeout(tm); clearTimeout(arm); c.removeEventListener('pointerdown', fin); removeEventListener('keydown', key); res(); };
      const key = (e) => { if ((e.key === 'Enter' || e.key === ' ') && (document.activeElement === document.body || !document.activeElement)) { e.preventDefault(); fin(); } };
      arm = setTimeout(() => { c.addEventListener('pointerdown', fin); addEventListener('keydown', key); }, 200); tm = setTimeout(fin, ms); }); // 앞 화면에서 누른 손가락이 문패까지 넘기지 않게 0.2초 뒤부터 받는다
    c.classList.remove('on'); await this.sleep(500); c.remove(); this.fadeEl.classList.remove('plate');
  }
  // 아래 조작 줄: rows = [[{text, on, pressed, kind:'chip'|'go'|'ghost'|'tag', label}], ...]
  setBar(rows, { readout = null, inBubble = false } = {}) {
    const old = this.bubble.querySelector('.val'); if (old) old.remove();
    this.bar.innerHTML = ''; this.bar.hidden = !rows; if (!rows) return {};
    const refs = {};
    if (readout != null) { refs.readout = $('div', inBubble ? 'readout val' : 'readout'); refs.readout.setAttribute('aria-live', 'polite'); if (inBubble) this.bubble.insertBefore(refs.readout, this._ft ? this._ft[0] : null); else this.bar.append(refs.readout); } // 고른 값은 물건과 겹치지 않게 말풍선 아래에 적는다
    for (const row of rows) {
      if (!row || !row.length) continue; const r = $('div', 'row' + (row.cls ? ' ' + row.cls : ''));
      for (const it of row) { if (it.el) { r.append(it.el); continue; } const b = $('button', it.kind === 'go' ? 'go' : it.kind === 'tag' ? 'tag' : 'chip' + (it.kind === 'ghost' ? ' ghost' : it.kind === 'num' ? ' num' : ''), it.html || esc(it.text)); b.type = 'button'; if (it.pressed != null) b.setAttribute('aria-pressed', String(!!it.pressed)); if (it.label) b.setAttribute('aria-label', it.label); if (it.current) b.setAttribute('aria-current', 'true'); b.onclick = it.on; if (it.id) refs[it.id] = b; r.append(b); }
      this.bar.append(r);
    }
    return refs;
  }
  // 아래에서 올라오는 종이
  sheet(build) {
    return new Promise(res => {
      const bg = $('div', 'sheet-bg'), sh = $('div', 'sheet'); sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); this.root.append(bg, sh);
      const prev = document.activeElement;
      const close = (v) => { bg.classList.remove('on'); sh.classList.remove('on'); removeEventListener('keydown', key); setTimeout(() => { bg.remove(); sh.remove(); }, this.reduced ? 0 : 320); if (prev && prev.focus) prev.focus(); res(v); };
      const key = (e) => { if (e.key === 'Escape') close(null); if (e.key === 'Tab') { const f = sh.querySelectorAll('button,input,select,summary'); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } };
      bg.onclick = () => close(null); addEventListener('keydown', key); build(sh, close);
      const h3 = sh.querySelector('h3'); if (h3) { h3.id = h3.id || 'sheet-title'; sh.setAttribute('aria-labelledby', h3.id); }
      soon(() => { if (!sh.isConnected) return; bg.classList.add('on'); sh.classList.add('on'); const f = sh.querySelector('input,select,button'); if (f) f.focus({ preventScroll: true }); }); /* 그림이 멈춘 화면에서도 창이 뜬다(안 보이는 가림막만 남아 화면을 막지 않게) */
    });
  }
  clear() { this.foot(''); this.tip(false); this.hush(); this.caption(''); this.setBar(null); this.layer.innerHTML = ''; }
}
export { $ };
