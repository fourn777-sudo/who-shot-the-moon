'use strict';
// ---------- all sound is synthesised: effects and a slow generative score ----------
const Snd = {
  ctx: null, vol: .7, music: .6, next: 0, step: 0, mood: 'heath', fight: 0,
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { this.ctx = new AC(); } catch (e) { return; }
    const c = this.ctx; this.out = c.createDynamicsCompressor(); this.out.connect(c.destination);
    this.fx = c.createGain(); this.mus = c.createGain(); this.fx.connect(this.out); this.mus.connect(this.out);
    this.rev = c.createConvolver(); const n = c.sampleRate * 2.6 | 0, b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++)d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; } this.rev.buffer = b;
    const rg = c.createGain(); rg.gain.value = .5; this.rev.connect(rg); rg.connect(this.out);
    this.nz = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.nz.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1;
    // wind
    const w = c.createBufferSource(); w.buffer = this.nz; w.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = .7; this.wind = c.createGain(); this.wind.gain.value = .03; this.windF = f; w.connect(f); f.connect(this.wind); this.wind.connect(this.mus); w.start();
    this.levels(); this.next = c.currentTime + .4;
  },
  levels() { if (this.ctx) { this.fx.gain.value = this.vol; this.mus.gain.value = this.vol * this.music; } },
  tone(f0, f1, t, v, type = 'sine', o = {}) {
    if (!this.ctx) return; const c = this.ctx, s = c.currentTime + (o.at || 0), a = c.createOscillator(), g = c.createGain(); a.type = type; a.frequency.setValueAtTime(Math.max(1, f0), s); a.frequency.exponentialRampToValueAtTime(Math.max(1, f1), s + t);
    g.gain.setValueAtTime(.0001, s); g.gain.linearRampToValueAtTime(v, s + (o.a || .005)); g.gain.exponentialRampToValueAtTime(.0001, s + t); let n = a;
    if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; a.connect(f); n = f; } n.connect(g); g.connect(o.mus ? this.mus : this.fx); if (o.rev) g.connect(this.rev);
    if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib; lg.gain.value = f0 * (o.vd || .03); l.connect(lg); lg.connect(a.frequency); l.start(s); l.stop(s + t); } a.start(s); a.stop(s + t + .05);
  },
  noise(t, v, f0, f1, q = 1, type = 'lowpass', o = {}) {
    if (!this.ctx) return; const c = this.ctx, s = c.currentTime + (o.at || 0), a = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); a.buffer = this.nz; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, s); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), s + t);
    g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.0001, s + t); a.connect(f); f.connect(g); g.connect(o.mus ? this.mus : this.fx); if (o.rev) g.connect(this.rev); a.start(s, Math.random()); a.stop(s + t + .05);
  },
  play(n, d = 0) {                                             // d: distance from the player
    if (!this.ctx) return; const k = 1 / (1 + d * .05), r = .94 + Math.random() * .12; if (k < .12) return;
    const S = {
      molar: () => { this.noise(.22, .7 * k, 4200, 200, .7, 'lowpass', { rev: 1 }); this.tone(190 * r, 45, .16, .6 * k, 'square', { lp: 900 }); this.tone(1700 * r, 700, .05, .2 * k, 'square'); },
      hymnal: () => { this.noise(.5, .8 * k, 3000, 90, .6, 'lowpass', { rev: 1 }); for (const f of [146, 220, 349, 440, 466]) this.tone(f * r, f * .55, .75, .13 * k, 'sawtooth', { lp: 2200, vib: 9, vd: .06, rev: 1 }); this.tone(90, 30, .4, .7 * k); },
      nursery: () => { this.tone(260 * r, 90, .18, .5 * k, 'sine'); this.noise(.14, .35 * k, 900, 250, 5, 'bandpass'); this.tone(900 * r, 1500, .22, .06 * k, 'triangle', { vib: 22, vd: .2 }); },
      regret: () => { this.tone(40, 420, .5, .5 * k, 'sawtooth', { lp: 700, rev: 1 }); this.tone(900, 30, 1.6, .5 * k, 'sine', { at: .1, rev: 1 }); this.noise(1.6, .5 * k, 200, 3000, 2, 'bandpass', { rev: 1 }); },
      dry: () => this.tone(320, 200, .05, .15, 'square'), chomp: () => { for (let i = 0; i < 3; i++) { this.noise(.05, .3, 2400, 700, 3, 'bandpass', { at: i * .1 }); this.tone(170, 80, .06, .3, 'square', { at: i * .1, lp: 700 }); } },
      ember: () => { this.noise(.5, .5 * k, 500, 2600, .8, 'bandpass'); this.tone(120, 60, .4, .4 * k); }, boom: () => { this.noise(.8, .9 * k, 1500, 50, .6, 'lowpass', { rev: 1 }); this.tone(110 * r, 28, .6, .9 * k); },
      blink: () => { this.tone(300, 2200, .16, .22, 'triangle', { rev: 1 }); this.tone(2200, 500, .3, .14, 'sine', { at: .1, rev: 1 }); }, frost: () => { for (let i = 0; i < 7; i++)this.tone(1400 + Math.random() * 2400, 900, .5, .09 * k, 'triangle', { at: i * .035, rev: 1 }); this.noise(.7, .35 * k, 6000, 1200, .8, 'highpass'); },
      hands: () => { this.tone(70, 48, 1.1, .6 * k, 'sawtooth', { lp: 300, vib: 6, vd: .2, rev: 1 }); this.noise(.9, .5 * k, 260, 700, 1.5, 'bandpass', { rev: 1 }); },
      hit: () => { this.noise(.07, .4 * k, 1500, 400, 1.4, 'bandpass'); this.tone(240 * r, 90, .07, .3 * k, 'square', { lp: 900 }); }, crit: () => { this.tone(1300, 2300, .1, .22, 'triangle'); this.noise(.1, .4, 3000, 500, 1, 'bandpass'); },
      die: () => { this.tone(330 * r, 60, .6, .3 * k, 'sawtooth', { lp: 900, vib: 11, vd: .1, rev: 1 }); this.noise(.35, .4 * k, 900, 90); }, hurt: () => { this.tone(150, 60, .22, .6, 'square', { lp: 500 }); this.noise(.15, .5, 800, 150); },
      jump: () => this.noise(.1, .12, 500, 900, 1, 'bandpass'), land: () => this.noise(.12, .28, 300, 80), step: () => this.noise(.06, .09, 420 * r, 160, 1.2, 'bandpass'), flap: () => this.noise(.28, .16, 240, 700, 1, 'bandpass'),
      pick: () => { this.tone(660, 880, .1, .16, 'triangle'); this.tone(990, 1320, .2, .14, 'triangle', { at: .07, rev: 1 }); }, orb: () => this.tone(520 * r, 940, .12, .1, 'sine'),
      bell: () => { for (const [m, v, t] of [[1, .4, 4], [2.01, .22, 3], [2.76, .16, 2.2], [5.4, .08, 1.2]]) this.tone(196 * m, 195 * m, t, v, 'sine', { rev: 1 }); }, talk: () => this.tone((this.pitch || 200) * (.85 + Math.random() * .35), (this.pitch || 200) * .9, .05, .07, 'triangle'),
      roar: () => { this.tone(95 * r, 42, 1.5, .8 * k, 'sawtooth', { lp: 700, vib: 17, vd: .16, rev: 1 }); this.noise(1.3, .6 * k, 700, 130, 1, 'bandpass', { rev: 1 }); }, shot: () => this.tone(720 * r, 240, .2, .2 * k, 'triangle', { rev: 1 }), slam: () => { this.tone(75, 24, .8, 1 * k); this.noise(.7, .8 * k, 500, 40, .7, 'lowpass', { rev: 1 }); },
      warn: () => { this.tone(440, 415, .35, .16 * k, 'sawtooth', { lp: 1300 }); }, shard: () => { [261, 329, 392, 523, 659, 784].forEach((f, i) => this.tone(f, f, 1.8, .15, 'triangle', { at: i * .13, rev: 1 })); }, hiss: () => this.noise(.5, .25 * k, 2500, 6000, 1, 'highpass')
    }; S[n] && S[n]();
  },
  tick() {                                                    // schedule music a little ahead of time
    if (!this.ctx) return; const c = this.ctx; if (this.next < c.currentTime - 1) this.next = c.currentTime + .1;
    while (this.next < c.currentTime + .25) {
      const at = this.next - c.currentTime, s = this.step++, M = { heath: [146.8, [0, 2, 3, 7, 9, 12, 14]], rot: [130.8, [0, 1, 5, 7, 8, 12, 13]], ribs: [146.8, [0, 1, 4, 5, 7, 10, 12]], frost: [164.8, [0, 2, 7, 9, 11, 14, 16]], crater: [110, [0, 3, 6, 7, 10, 12, 15]] }[this.mood] || [146.8, [0, 3, 7]];
      const [root, sc] = M, bar = s >> 4, ch = [0, 0, 3, 2][bar >> 1 & 3], n = (d, o = 1) => root * o * 2 ** (sc[(d + ch) % 7] / 12);
      if (s % 32 === 0) for (const d of [0, 2, 4]) { this.tone(n(d, .5), n(d, .5), 8.5, .055, 'sawtooth', { a: 2.6, lp: 520, mus: 1, rev: 1, at }); this.tone(n(d, .5) * 1.006, n(d, .5) * 1.006, 8.5, .045, 'sawtooth', { a: 2.6, lp: 430, mus: 1, at }); }
      if (hash2(s, bar & 7) < (s % 4 === 0 ? .42 : .13) && !this.fight) { const f = n(hash2(s, 5) * 7 | 0, s % 3 ? 2 : 1); this.tone(f, f, 1.9, .085, 'triangle', { mus: 1, rev: 1, at }); }
      if (this.fight) { const q = s % 8; if (q === 0 || q === 3 || q === 6) this.tone(95, 36, .22, .5, 'sine', { mus: 1, at }); if (q === 4) this.noise(.16, .22, 1800, 400, 1, 'bandpass', { mus: 1, at }); if (s % 2 === 0) { const f = n([0, 0, 2, 0, 4, 2, 1, 0][s / 2 % 8], .5); this.tone(f, f, .22, .13, 'sawtooth', { lp: 850, mus: 1, at }); } if (this.fight > 1 && s % 16 === 0) for (const d of [0, 2, 4]) this.tone(n(d), n(d) * .99, 2, .06, 'sawtooth', { lp: 1700, vib: 5, mus: 1, rev: 1, at }); }
      this.next += this.fight ? .135 : .27;
    }
  }
};
