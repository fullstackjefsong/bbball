const TRACKS = {
  boardwalk: { bpm: 94, roots: [48, 53, 55, 48], melody: [72, null, 76, 79, null, 76, 74, null, 72, 69, null, 67, 69, null, 71, null], wave: 'triangle' },
  hold: { bpm: 82, roots: [50, 55, 48, 53], melody: [74, null, 77, null, 76, 72, null, 69, 67, null, 69, 72, null, 74, 72, null], wave: 'sine' },
  mall: { bpm: 104, roots: [45, 53, 48, 55], melody: [69, 72, null, 76, 74, null, 72, null, 67, null, 72, 74, 76, null, 74, null], wave: 'triangle' },
};

export class RetroAudio {
  constructor() {
    this.context = null;
    this.enabled = false;
    this.effectsEnabled = true;
    this.active = true;
    this.track = 'boardwalk';
    this.volume = 0.18;
    this.tick = 0;
    this.next = 0;
    this.timer = null;
  }

  async unlock() {
    if (!this.context) {
      const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!AudioContext) throw new Error('Web Audio is unavailable in this browser.');
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = this.enabled ? this.volume * 0.28 : 0;
      this.master.connect(this.context.destination);
      this.effectsBus = this.context.createGain();
      this.effectsBus.gain.value = this.effectsEnabled ? 0.18 : 0;
      this.effectsBus.connect(this.context.destination);
    }
    if (this.active) await this.context.resume();
    else await this.context.suspend();
  }

  async enable(enabled) {
    if (enabled) await this.unlock();
    this.enabled = enabled;
    if (this.master) this.master.gain.setTargetAtTime(enabled ? this.volume * 0.28 : 0, this.context.currentTime, 0.015);
    if (enabled && this.active) this.start();
    else this.stop();
  }

  configure(track, volume) {
    if (this.track !== track) { this.tick = 0; this.next = this.context?.currentTime ?? 0; }
    this.track = track;
    this.volume = volume;
    if (this.master) this.master.gain.setTargetAtTime(this.enabled ? volume * 0.28 : 0, this.context.currentTime, 0.08);
  }

  setEffects(enabled) {
    this.effectsEnabled = enabled;
    if (this.effectsBus) this.effectsBus.gain.setTargetAtTime(enabled ? 0.18 : 0, this.context.currentTime, 0.015);
  }

  async setActive(active) {
    this.active = active;
    if (!this.context) return;
    if (active) { await this.context.resume(); if (this.enabled) this.start(); }
    else { this.stop(); await this.context.suspend(); }
  }

  note(midi, start, duration, wave, level, bus = this.master, endMidi = midi) {
    if (midi === null) return;
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    oscillator.type = wave;
    oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    if (endMidi !== midi) oscillator.frequency.exponentialRampToValueAtTime(440 * 2 ** ((endMidi - 69) / 12), start + duration);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(level, start + 0.015);
    envelope.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(envelope); envelope.connect(bus);
    oscillator.start(start); oscillator.stop(start + duration + 0.04);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
  }

  start() {
    this.stop();
    this.next = this.context.currentTime + 0.04;
    const schedule = () => {
      if (!this.enabled || !this.active) return;
      const t = TRACKS[this.track];
      const beat = 60 / t.bpm / 2;
      while (this.next < this.context.currentTime + 0.12) {
        const root = t.roots[Math.floor(this.tick / 8) % 4];
        this.note(t.melody[this.tick % t.melody.length], this.next, beat * 0.82, t.wave, 0.45);
        if (this.tick % 2 === 0) this.note(root, this.next, beat * 1.5, 'sine', 0.65);
        if (this.tick % 4 === 2) {
          for (const interval of [12, 16, 19]) this.note(root + interval, this.next, beat * 1.2, 'triangle', 0.10);
        }
        this.tick++; this.next += beat;
      }
      this.timer = setTimeout(schedule, 40);
    };
    schedule();
  }

  stop() {
    clearTimeout(this.timer);
    this.timer = null;
  }

  effect(kind) {
    if (!this.effectsEnabled || !this.active || !this.context) return;
    const now = this.context.currentTime;
    const patterns = {
      jump: [[48, 0, 0.14, 'sine', 0.5, 76]],
      land: [[42, 0, 0.07, 'sine', 0.55, 30]],
      hit: [[79, 0, 0.07, 'triangle', 0.38, 67]],
      spike: [[86, 0, 0.11, 'triangle', 0.4, 62], [62, 0.04, 0.07, 'sine', 0.4, 50]],
      return: [[79, 0, 0.12, 'sine', 0.33, 79], [86, 0.09, 0.13, 'sine', 0.3, 86]],
      net: [[58, 0, 0.22, 'triangle', 0.4, 38], [46, 0.07, 0.18, 'sine', 0.3, 34]],
      miss: [[67, 0, 0.14, 'triangle', 0.35, 65], [63, 0.14, 0.16, 'triangle', 0.35, 59], [55, 0.3, 0.22, 'sine', 0.4, 43]],
      point: [[72, 0, 0.15, 'triangle', 0.35, 72], [76, 0.09, 0.15, 'triangle', 0.35, 76], [79, 0.18, 0.23, 'triangle', 0.35, 79]],
      win: [[72, 0, 0.18, 'triangle', 0.35, 72], [76, 0.14, 0.18, 'triangle', 0.35, 76], [79, 0.28, 0.18, 'triangle', 0.35, 79], [84, 0.42, 0.4, 'sine', 0.4, 84]],
      charge: [[84, 0, 0.06, 'square', 0.18, 88], [88, 0.05, 0.06, 'square', 0.18, 91], [91, 0.1, 0.09, 'square', 0.2, 96]],
      secret: [[60, 0, 0.16, 'sawtooth', 0.28, 84], [84, 0.12, 0.16, 'sawtooth', 0.26, 62], [64, 0.25, 0.16, 'square', 0.22, 90], [96, 0.4, 0.3, 'sine', 0.3, 72]],
      serve: [[67, 0.05, 0.22, 'sine', 0.22, 79]],
    };
    if (!patterns[kind]) throw new Error(`Unknown game sound: ${kind}`);
    if (kind === 'serve') this.whistle(now);
    for (const [midi, offset, duration, wave, level, endMidi] of patterns[kind]) {
      this.note(midi, now + offset, duration, wave, level, this.effectsBus, endMidi);
    }
  }

  // Referee pea whistle: a ~2.9 kHz tone warbled by a fast "pea" LFO, plus a breathy noise layer.
  whistle(start) {
    const ctx = this.context;
    const duration = 0.42;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(0.32, start + 0.02);
    env.gain.setValueAtTime(0.32, start + duration - 0.08);
    env.gain.exponentialRampToValueAtTime(0.001, start + duration);
    env.connect(this.effectsBus);
    const tone = ctx.createOscillator();
    tone.type = 'sine';
    tone.frequency.setValueAtTime(2700, start);
    tone.frequency.linearRampToValueAtTime(2950, start + 0.05);
    const pea = ctx.createOscillator();
    pea.frequency.value = 34;
    const depth = ctx.createGain();
    depth.gain.value = 170;
    pea.connect(depth); depth.connect(tone.frequency);
    tone.connect(env);
    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 2900; band.Q.value = 4;
    const breath = ctx.createGain();
    breath.gain.value = 0.25;
    noise.connect(band); band.connect(breath); breath.connect(env);
    for (const source of [tone, pea, noise]) { source.start(start); source.stop(start + duration + 0.02); }
    tone.onended = () => { for (const n of [tone, pea, depth, noise, band, breath, env]) n.disconnect(); };
  }
}
