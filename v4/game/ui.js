// 화면 위 글과 단추. 장면을 가리지 않게 적게 쓰고, 화면낭독기에는 같은 내용을 글로 전한다.
const $ = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICON = {
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>',
  undo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4 12l5 5"/><path d="M4 12h10a5 5 0 0 1 0 10h-2"/></svg>',
  skip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 7 6-7 6M17 6v12"/></svg>',
  sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10v4h3l4 4V6l-4 4H5z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg>',
  mute: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10v4h3l4 4V6l-4 4H5z"/><path d="m16 10 4 4m0-4-4 4"/></svg>',
};
export class UI {
  constructor(root, { reduced = false } = {}) {
    this.root = root; this.reduced = reduced; this.live = document.getElementById('live'); this.fadeEl = document.getElementById('fade');
    this.hud = $('div', 'hud'); this.bubble = $('button', 'bubble'); this.bubble.type = 'button'; this.bubble.innerHTML = '<span class="who"></span><span class="tx"></span><i class="nx"></i>';
    this.cap = $('div', 'cap'); this.bar = $('div', 'bar'); this.layer = $('div'); this.layer.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    root.append(this.layer, this.cap, this.bubble, this.bar, this.hud);
    this.bar.hidden = true; this.bubble.hidden = true; this.skipFlag = false;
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
      if (it.where) { this.hud.append($('span', 'where', esc(it.where))); continue; }
      const b = $('button', 'ib', (ICON[it.icon] || '') + (it.text ? `<span>${esc(it.text)}</span>` : '')); b.type = 'button'; b.setAttribute('aria-label', it.label); if (it.disabled) b.disabled = true; b.onclick = it.on; this.hud.append(b); if (it.ref) it.ref(b);
    }
  }
  // 할아버지의 말: 한 줄씩, 누르면 넘어간다
  async say(lines, { who = '할아버지', hold = false, auto = 0, actor = null } = {}) {
    const b = this.bubble, tx = b.querySelector('.tx'); b.hidden = false; b.querySelector('.who').textContent = who;
    const my = this._sayId = (this._sayId || 0) + 1, stale = () => this._sayId !== my; // 새 말이 시작되면 앞의 말은 바로 그친다
    for (const line of [].concat(lines)) {
      if (!line) continue; if (stale()) return;
      b.classList.remove('wait'); requestAnimationFrame(() => b.classList.add('on')); this.announce(`${who}: ${line}`); if (actor) actor.say(true);
      const chars = [...line]; let done = false, skip = false; const hurry = () => { skip = true; };
      b.onclick = hurry; tx.textContent = '';
      if (this.reduced || this.fast) tx.textContent = line; else for (let i = 0; i < chars.length && !skip; i++) { tx.textContent += chars[i]; await new Promise(r => setTimeout(r, 34)); if (stale()) { if (actor) actor.say(false); return; } }
      tx.textContent = line; if (actor) actor.say(false);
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
      if (stale()) return;
    }
    b.onclick = null;
  }
  hush() { this._sayId = (this._sayId || 0) + 1; this.bubble.classList.remove('on', 'wait'); setTimeout(() => { if (!this.bubble.classList.contains('on')) this.bubble.hidden = true; }, 300); }
  // 자막
  caption(text, { coach = '', more = false } = {}) { this.cap.innerHTML = text ? `<p>${esc(text)}</p>${coach ? `<p class="coach">${esc(coach)}</p>` : ''}${more ? '<span class="more">눌러서 이어 가기</span>' : ''}` : ''; this.cap.classList.toggle('on', !!text); if (text) this.announce(text); }
  async captionWait(text, ms = 3200) { this.caption(text, { more: true }); await new Promise(res => { let done = false; const fin = () => { if (done) return; done = true; removeEventListener('pointerdown', fin); removeEventListener('keydown', key); res(); }; const key = (e) => { if (e.key === 'Enter' || e.key === ' ') fin(); }; setTimeout(() => { addEventListener('pointerdown', fin); addEventListener('keydown', key); }, 350); setTimeout(fin, this.fast ? 30 : ms + text.length * 55); }); this.caption(''); }
  async titleCard(title, sub) { const c = $('div', 'title-card', `<div><i></i><h2>${esc(title)}</h2><p>${esc(sub)}</p></div>`); document.body.append(c); this.announce(`${title}, ${sub}`); await this.sleep(40); c.classList.add('on'); await this.sleep(1700); c.classList.remove('on'); await this.sleep(500); c.remove(); }
  // 아래 조작 줄: rows = [[{text, on, pressed, kind:'chip'|'go'|'ghost'|'tag', label}], ...]
  setBar(rows, { readout = null, inBubble = false } = {}) {
    const old = this.bubble.querySelector('.val'); if (old) old.remove();
    this.bar.innerHTML = ''; this.bar.hidden = !rows; if (!rows) return {};
    const refs = {};
    if (readout != null) { refs.readout = $('div', inBubble ? 'readout val' : 'readout'); refs.readout.setAttribute('aria-live', 'polite'); (inBubble ? this.bubble : this.bar).append(refs.readout); } // 고른 값은 물건과 겹치지 않게 말풍선 아래에 적는다
    for (const row of rows) {
      if (!row || !row.length) continue; const r = $('div', 'row' + (row.cls ? ' ' + row.cls : ''));
      for (const it of row) { if (it.el) { r.append(it.el); continue; } const b = $('button', it.kind === 'go' ? 'go' : it.kind === 'tag' ? 'tag' : 'chip' + (it.kind === 'ghost' ? ' ghost' : ''), it.html || esc(it.text)); b.type = 'button'; if (it.pressed != null) b.setAttribute('aria-pressed', String(!!it.pressed)); if (it.label) b.setAttribute('aria-label', it.label); if (it.current) b.setAttribute('aria-current', 'true'); b.onclick = it.on; if (it.id) refs[it.id] = b; r.append(b); }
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
      requestAnimationFrame(() => { bg.classList.add('on'); sh.classList.add('on'); const f = sh.querySelector('input,select,button'); if (f) f.focus({ preventScroll: true }); });
    });
  }
  clear() { this.hush(); this.caption(''); this.setBar(null); this.layer.innerHTML = ''; }
}
export { $ };
