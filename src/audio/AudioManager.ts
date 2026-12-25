// All sound is synthesised with Web Audio, so nothing has to be downloaded.

import type { Mover } from '../sim/Mover';
import { clamp } from '../game/utils';

interface Voice {
  mover: Mover | null;
  gain: GainNode;
  pan: StereoPannerNode;
  osc: OscillatorNode[];
  filter: BiquadFilterNode;
}

export interface Listener {
  x: number;
  z: number;
  rightX: number;
  rightZ: number;
}

const VOICES = 5;
const RANGE = 42;

export class AudioManager {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private world!: GainNode; // muted while paused; UI sounds keep playing
  private noise!: AudioBuffer;
  private voices: Voice[] = [];
  private volume = 0.8;
  private active = false;
  private chirp = 2;
  private chatter = 4;
  private squeal = new WeakMap<Mover, number>();
  private ear: Listener = { x: 0, z: 0, rightX: 1, rightZ: 0 };

  /** Must be called from a user gesture (browser autoplay policy). */
  unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      return; // no audio device: the game stays playable
    }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = this.volume;
    const limiter = c.createDynamicsCompressor();
    this.master.connect(limiter).connect(c.destination);
    this.world = c.createGain();
    this.world.gain.value = this.active ? 1 : 0;
    this.world.connect(this.master);

    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // City bed: distant traffic rumble plus airy hiss, slowly breathing.
    for (const [type, freq, gain] of [['lowpass', 170, 0.16], ['bandpass', 850, 0.014]] as const) {
      const n = this.loop();
      const f = c.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      const g = c.createGain();
      g.gain.value = gain;
      const lfo = c.createOscillator();
      lfo.frequency.value = 0.07;
      const depth = c.createGain();
      depth.gain.value = gain * 0.35;
      lfo.connect(depth).connect(g.gain);
      lfo.start();
      n.connect(f).connect(g).connect(this.world);
    }
    for (let i = 0; i < VOICES; i++) {
      const gain = c.createGain();
      gain.gain.value = 0;
      const pan = c.createStereoPanner();
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 1.4;
      const osc = [c.createOscillator(), c.createOscillator()];
      osc[0].type = 'sawtooth';
      osc[1].type = 'square';
      osc.forEach((o) => {
        o.connect(filter);
        o.start();
      });
      filter.connect(gain).connect(pan).connect(this.world);
      this.voices.push({ mover: null, gain, pan, osc, filter });
    }
  }

  setVolume(v: number): void {
    this.volume = clamp(v / 100, 0, 1) ** 1.5;
    if (this.ctx) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
  }

  setActive(on: boolean): void {
    this.active = on;
    if (this.ctx) this.world.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.12);
  }

  private loop(): AudioBufferSourceNode {
    const n = this.ctx!.createBufferSource();
    n.buffer = this.noise;
    n.loop = true;
    n.start(0, Math.random() * 2);
    return n;
  }

  update(dt: number, ear: Listener, movers: readonly Mover[], people: ReadonlyArray<{ x: number; z: number }>): void {
    this.ear = ear;
    const c = this.ctx;
    if (!c || !this.active) return;
    const now = c.currentTime;
    const near = movers
      .filter((m) => !m.parkedLike)
      .map((m) => ({ m, d: Math.hypot(m.axle.x - ear.x, m.axle.z - ear.z) }))
      .filter((x) => x.d < RANGE)
      .sort((a, b) => a.d - b.d)
      .slice(0, VOICES);
    // Keep a voice on its vehicle while it stays audible.
    for (const v of this.voices) if (v.mover && !near.some((n) => n.m === v.mover)) v.mover = null;
    for (const n of near) {
      if (this.voices.some((v) => v.mover === n.m)) continue;
      const free = this.voices.find((v) => !v.mover);
      if (free) free.mover = n.m;
    }
    for (const v of this.voices) {
      const m = v.mover;
      if (!m) {
        v.gain.gain.setTargetAtTime(0, now, 0.12);
        continue;
      }
      const moto = m.def.type === 'motorcycle';
      const sp = Math.abs(m.v);
      const gear = moto ? sp / 9 : (sp % 5.2) / 5.2;
      const f = moto ? 62 + 75 * gear + sp * 4 : (m.def.style === 'truck' ? 25 : 33) + 30 * gear + sp * 1.6;
      v.osc[0].frequency.setTargetAtTime(f, now, 0.09);
      v.osc[1].frequency.setTargetAtTime(f * (moto ? 0.5 : 2.01), now, 0.09);
      v.filter.frequency.setTargetAtTime((moto ? 380 : 190) + sp * 55, now, 0.1);
      const s = this.spatial(m.axle.x, m.axle.z);
      v.gain.gain.setTargetAtTime(s.gain * (moto ? 0.055 : 0.085) * (0.55 + Math.min(1, sp / 5)), now, 0.08);
      v.pan.pan.setTargetAtTime(s.pan, now, 0.08);

      const cool = (this.squeal.get(m) ?? 0) - dt;
      this.squeal.set(m, cool);
      if (m.braking && sp > 2.4 && sp < 4.5 && cool <= 0 && s.gain > 0.15) {
        this.squeal.set(m, 6);
        this.burst(s, 2300, 0.35, 0.05, 9);
      }
    }
    this.chirp -= dt;
    if (this.chirp <= 0) {
      this.chirp = 2.5 + Math.random() * 6;
      const pan = Math.random() * 1.6 - 0.8;
      const base = 2600 + Math.random() * 1500;
      for (let i = 0; i < 2 + Math.random() * 4; i++) this.tone(base, base * (1.12 + Math.random() * 0.2), 0.07, 0.014, 'sine', i * 0.12, pan, this.world);
    }
    this.chatter -= dt;
    if (this.chatter <= 0) {
      this.chatter = 1.2 + Math.random() * 3;
      const p = people[Math.floor(Math.random() * people.length)];
      if (p) {
        const s = this.spatial(p.x, p.z);
        // Vowel-like syllables: a murmur of voices, not words.
        const f0 = 115 + Math.random() * 110;
        if (s.gain > 0.2) for (let i = 0; i < 3 + Math.random() * 4; i++) this.tone(f0 * (1 + Math.random() * 0.2), f0 * 0.92, 0.12, 0.022 * s.gain, 'triangle', i * 0.16, s.pan, this.world);
      }
    }
  }

  private spatial(x: number, z: number): { gain: number; pan: number } {
    const dx = x - this.ear.x;
    const dz = z - this.ear.z;
    const d = Math.hypot(dx, dz);
    const g = clamp(1 - d / RANGE, 0, 1);
    return { gain: g * g, pan: d > 0.5 ? clamp(((dx * this.ear.rightX + dz * this.ear.rightZ) / d) * 0.75, -1, 1) : 0 };
  }

  private tone(f0: number, f1: number, dur: number, vol: number, type: OscillatorType, delay = 0, pan = 0, out: AudioNode = this.master): void {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    const p = c.createStereoPanner();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.015, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    p.pan.value = pan;
    o.connect(g).connect(p).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private burst(s: { gain: number; pan: number }, freq: number, dur: number, vol: number, q: number): void {
    const c = this.ctx;
    if (!c) return;
    const n = this.loop();
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol * s.gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    const p = c.createStereoPanner();
    p.pan.value = s.pan;
    n.connect(f).connect(g).connect(p).connect(this.world);
    n.stop(c.currentTime + dur);
  }

  // --- One-shots --------------------------------------------------------

  click(): void {
    this.tone(720, 520, 0.05, 0.09, 'triangle');
  }
  arrival(): void {
    this.tone(660, 655, 0.13, 0.07, 'sine');
    this.tone(880, 875, 0.2, 0.07, 'sine', 0.12);
  }
  /** Short pea-whistle blow: "prit". */
  whistle(short = true): void {
    const n = short ? 5 : 11;
    for (let i = 0; i < n; i++) this.tone(2750 + (i % 2) * 260, 2690 + (i % 2) * 260, 0.034, 0.05, 'square', i * 0.027);
  }
  parked(perfect: boolean): void {
    [523, 659, 784, ...(perfect ? [1047] : [])].forEach((f, i) => this.tone(f, f, 0.2, 0.07, 'triangle', i * 0.085));
  }
  bad(): void {
    this.tone(233, 220, 0.18, 0.08, 'sawtooth');
    this.tone(185, 170, 0.28, 0.08, 'sawtooth', 0.17);
  }
  coins(): void {
    for (let i = 0; i < 5; i++) this.tone(2100 + Math.random() * 1500, 2000 + Math.random() * 900, 0.13, 0.045, 'triangle', i * 0.055);
  }
  horn(x: number, z: number, moto: boolean): void {
    const s = this.spatial(x, z);
    for (const f of moto ? [520] : [392, 494]) {
      this.tone(f, f, 0.16, 0.13 * s.gain, 'square', 0, s.pan, this.world);
      this.tone(f, f, 0.24, 0.13 * s.gain, 'square', 0.24, s.pan, this.world);
    }
  }
  fanfare(good: boolean): void {
    (good ? [523, 659, 784, 1047, 1319] : [392, 349, 311, 262]).forEach((f, i) => this.tone(f, f, 0.32, 0.08, 'triangle', i * 0.14));
  }
}
