'use strict';
// Синтезированные звуки: касса, комбо, покупка улучшения, история. Без файлов.
const Snd = {
  ctx: null, master: null, on: true, forced: false,
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch (e) { this.ctx = null; }
  },
  resume() { this.init(); try { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); } catch (e) { } },
  setOn(v) { this.on = v; this.apply(); },
  musicOn: true, mgain: null, mTimer: 0, mNext: 0, mStep: 0,
  setMusic(v) { this.musicOn = v; if (this.mgain) this.mgain.gain.value = v ? 0.16 : 0; if (v) this.startMusic(); },
  // тихий лоу-фай: аккорды, бас и мягкие щипки, всё синтезом
  startMusic() {
    this.init(); if (!this.ctx || this.mTimer) return;
    this.mgain = this.ctx.createGain(); this.mgain.gain.value = this.musicOn ? 0.16 : 0; this.mgain.connect(this.master);
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; lp.connect(this.mgain); this.mlp = lp;
    this.mNext = this.ctx.currentTime + 0.2; this.mStep = 0;
    this.mTimer = setInterval(() => this.schedule(), 120);
  },
  schedule() {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const beat = 60 / 84 / 2; // восьмые
    const chords = [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65]];
    const mel = [76, 74, 72, 74, 76, 79, 76, 74, 72, 71, 72, 74, 71, 69, 67, 69];
    const f = m => 440 * Math.pow(2, (m - 69) / 12);
    while (this.mNext < c.currentTime + 0.6) {
      const st = this.mStep, bar = Math.floor(st / 8) % 4, t0 = this.mNext, ch = chords[bar];
      if (st % 8 === 0) for (const m of ch) this.note(f(m), t0, beat * 7.5, 'triangle', 0.05);
      if (st % 4 === 0) this.note(f(ch[0] - 24), t0, beat * 3.5, 'sine', 0.16);
      if (st % 2 === 1 && Math.random() < 0.55) this.note(f(mel[(st * 3 + bar * 5) % mel.length]), t0, beat * 1.6, 'sine', 0.06);
      if (st % 2 === 0) this.hat(t0);
      this.mStep++; this.mNext += beat;
    }
  },
  note(fr, t0, dur, type, vol) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = fr;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.mlp); o.start(t0); o.stop(t0 + dur + 0.05);
  },
  hat(t0) {
    const c = this.ctx;
    if (!this.noise) { const b = c.createBuffer(1, c.sampleRate * 0.05, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); this.noise = b; }
    const s = c.createBufferSource(), g = c.createGain(), hp = c.createBiquadFilter();
    s.buffer = this.noise; hp.type = 'highpass'; hp.frequency.value = 6000; g.gain.value = 0.025;
    s.connect(hp); hp.connect(g); g.connect(this.mgain); s.start(t0);
  },
  setForced(v) { this.forced = v; this.apply(); },
  apply() { if (this.master) this.master.gain.value = this.on && !this.forced ? 0.5 : 0; },
  ok() { return this.ctx && this.on && !this.forced; },
  tone(f, t0, dur, type, vol, slide) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  },
  // «дзынь» кассы: выше с каждым шагом комбо
  coin(combo) {
    if (!this.ok()) return;
    const t = this.ctx.currentTime, k = Math.pow(1.06, Math.min(combo || 0, 12));
    this.tone(1320 * k, t, 0.09, 'square', 0.08);
    this.tone(1980 * k, t + 0.05, 0.22, 'sine', 0.22);
  },
  honk() { if (!this.ok()) return; const t = this.ctx.currentTime; this.tone(392, t, 0.16, 'square', 0.08); this.tone(330, t + 0.2, 0.22, 'square', 0.08); },
  tick(f) { if (!this.ok()) return; const t = this.ctx.currentTime; this.tone(f || 880, t, 0.05, 'triangle', 0.12); },
  ding() { if (!this.ok()) return; const t = this.ctx.currentTime; this.tone(1320, t, 0.12, 'sine', 0.2); this.tone(1760, t + 0.08, 0.2, 'sine', 0.16); },
  beep() {
    if (!this.ok()) return;
    const t = this.ctx.currentTime;
    this.tone(2400, t, 0.05, 'square', 0.05);
  },
  combo(n) {
    if (!this.ok()) return;
    const t = this.ctx.currentTime;
    [0, 4, 7].forEach((s, i) => this.tone(660 * Math.pow(2, (s + n) / 12), t + i * 0.05, 0.16, 'triangle', 0.16));
  },
  buy() {
    if (!this.ok()) return;
    const t = this.ctx.currentTime;
    [0, 4, 7, 12].forEach((s, i) => this.tone(523 * Math.pow(2, s / 12), t + i * 0.07, 0.28, 'triangle', 0.2));
  },
  build() {
    if (!this.ok()) return;
    const t = this.ctx.currentTime;
    this.tone(105, t, 0.16, 'sine', 0.22, 58);
    this.tone(660, t + 0.07, 0.18, 'triangle', 0.1, 990);
    this.tone(1320, t + 0.13, 0.2, 'sine', 0.08);
  },
  story() {
    if (!this.ok()) return;
    const t = this.ctx.currentTime;
    this.tone(880, t, 0.12, 'sine', 0.15); this.tone(1175, t + 0.1, 0.2, 'sine', 0.15);
  },
  sad() {
    if (!this.ok()) return;
    const t = this.ctx.currentTime;
    this.tone(330, t, 0.25, 'sine', 0.08, 220);
  },
  meow() {
    if (!this.ok()) return;
    const t = this.ctx.currentTime;
    this.tone(700, t, 0.12, 'sine', 0.12, 1100); this.tone(1100, t + 0.12, 0.25, 'sine', 0.12, 600);
  },
};
