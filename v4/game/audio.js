// 소리는 모두 그 자리에서 합성한다(파일 없음). 기본은 꺼 둔다.
export class Audio {
  constructor() { this.on = false; this.ctx = null; }
  enable(on) {
    this.on = on;
    if (on && !this.ctx) { try { const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C(); this.master = this.ctx.createGain(); this.master.gain.value = .5; this.master.connect(this.ctx.destination); this.ambient(); } catch (_) { this.on = false; } }
    if (this.ctx) { if (on) this.ctx.resume(); this.master.gain.setTargetAtTime(on ? .5 : 0, this.ctx.currentTime, .2); }
  }
  ambient() { // 바람 소리: 걸러 낸 잡음이 천천히 숨 쉰다
    const c = this.ctx, len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); let s = 1; for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .6; const g = c.createGain(); g.gain.value = .05;
    const lfo = c.createOscillator(); lfo.frequency.value = .09; const lg = c.createGain(); lg.gain.value = .03; lfo.connect(lg); lg.connect(g.gain); lfo.start(); src.connect(f); f.connect(g); g.connect(this.master); src.start();
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 110; const og = c.createGain(); og.gain.value = .025; o.connect(og); og.connect(this.master); o.start();
  }
  note(freq, dur = .9, vol = .18, type = 'sine') { if (!this.on || !this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + .05); }
  tick() { this.note(880, .07, .05, 'triangle'); }
  pop() { this.note(1318.5, .1, .06, 'triangle'); this.note(1760, .55, .07); } // 주머니에서 작은 것이 톡 나올 때
  chime(n = 0) { const sc = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5]; this.note(sc[n % sc.length], 1.4, .16); this.note(sc[n % sc.length] * 2, .9, .05); }
  drop() { if (!this.on || !this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(620, t); o.frequency.exponentialRampToValueAtTime(190, t + .22); g.gain.setValueAtTime(.2, t); g.gain.exponentialRampToValueAtTime(.001, t + .5); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + .55); }
}
