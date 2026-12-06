// Synthesized sound: every effect is built with WebAudio, no audio files.
// The engine starts on the first user gesture (browsers require it).

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.thrustNodes = null;
    this.padNodes = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.startPad();
      return true;
    } catch (e) {
      return false;
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  // Quiet ambient drone: two detuned sines through a slow-breathing gain.
  startPad() {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = 0.035;
    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.value = 55;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = 55.7;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.015;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    o1.connect(g);
    o2.connect(g);
    g.connect(this.master);
    o1.start();
    o2.start();
    lfo.start();
    this.padNodes = { o1, o2, lfo, g };
  }

  // Continuous engine hum while thrusting; call every frame with on/off.
  setThrust(on) {
    if (!this.ctx) return;
    if (on && !this.thrustNodes) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 58;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 320;
      const g = ctx.createGain();
      g.gain.value = 0.0;
      g.gain.linearRampToValueAtTime(0.055, ctx.currentTime + 0.08);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.master);
      osc.start();
      this.thrustNodes = { osc, g };
    } else if (!on && this.thrustNodes) {
      const { osc, g } = this.thrustNodes;
      g.gain.linearRampToValueAtTime(0.0, this.ctx.currentTime + 0.12);
      osc.stop(this.ctx.currentTime + 0.15);
      this.thrustNodes = null;
    }
  }

  blip(freq, dur, type, vol, slideTo) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise(dur, vol, lowpass) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = lowpass || 1200;
    const g = ctx.createGain();
    g.gain.value = vol || 0.3;
    src.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    src.start();
  }

  shoot() { this.blip(720, 0.12, 'square', 0.07, 240); }
  mineTick() { this.blip(1400 + Math.random() * 600, 0.05, 'sawtooth', 0.045); }
  pickup() { this.blip(520, 0.09, 'sine', 0.14, 940); }
  coin() { this.blip(880, 0.1, 'triangle', 0.12, 1320); }
  discovery() { this.blip(440, 0.5, 'sine', 0.14, 880); this.blip(660, 0.5, 'sine', 0.1, 1100); }
  fragment() {
    this.blip(330, 0.7, 'triangle', 0.16, 990);
    setTimeout(() => this.blip(495, 0.7, 'triangle', 0.14, 1480), 120);
  }
  explosion() { this.noise(0.5, 0.35, 900); this.blip(120, 0.4, 'sine', 0.2, 40); }
  hit() { this.blip(160, 0.12, 'square', 0.12, 70); }
  jump() { this.blip(180, 0.7, 'sine', 0.16, 1400); this.noise(0.5, 0.12, 2400); }
  dock() { this.blip(392, 0.15, 'triangle', 0.12); setTimeout(() => this.blip(523, 0.2, 'triangle', 0.12), 130); }
  alarm() { this.blip(980, 0.16, 'square', 0.08, 700); }
  click() { this.blip(600, 0.05, 'sine', 0.08); }
  denied() { this.blip(220, 0.15, 'square', 0.09, 160); }
}
