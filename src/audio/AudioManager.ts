// Sound is synthesised with Web Audio, except the horns (public/sfx) and what
// people say (public/voice), which are recordings.

import type { Mover } from '../sim/Mover';
import { clamp } from '../game/utils';
import type { VendorSound } from '../game/VendorTypes';
import type { Lang } from '../i18n';
import { VOICES as SPEAKERS, type Voice as Speaker } from './Voices';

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
const TRADE_RANGE = 60; // a vendor's bell or block is heard down the street

type HornKind = 'bicycle' | 'car-bike' | 'truck';
/** How much of each recording is one honk: the bell's file rings twice, a long pause apart. */
const HORN_SECONDS: Record<HornKind, number> = { bicycle: 1.2, 'car-bike': 1.9, truck: 1.5 };
const HORN_LOUDNESS = 0.8;

const SPEECH_LOUDNESS = 0.85;
const TALKERS = 3; // more people at once is a babble
const KEEP = 40; // spoken lines kept ready to play
/** Where each line is in its pack: first byte, bytes, seconds. */
type SpeechIndex = Record<Lang, Record<Speaker, Record<string, [number, number, number]>>>;
interface Talk {
  at: { x: number; z: number };
  until: number;
  gain: GainNode;
  pan: StereoPannerNode;
  source: AudioBufferSourceNode;
}

export class AudioManager {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private bed!: GainNode; // city hum and engines, only heard in play
  private world!: GainNode; // horns, bells and the like; replaced when play stops, so none is left over
  private noise!: AudioBuffer;
  private rainGain: GainNode | null = null;
  private rain = 0;
  private voices: Voice[] = [];
  private volume = 0.8;
  private active = false;
  private chirp = 2;
  private squeal = new WeakMap<Mover, number>();
  private ear: Listener = { x: 0, z: 0, rightX: 1, rightZ: 0 };
  /** Paused (Jeda): nothing may sound, whatever wakes the audio, until unfrozen. */
  private frozen = false;
  private horns: Partial<Record<HornKind, { buffer: AudioBuffer; from: number }>> = {};
  private ownHorn: AudioBufferSourceNode | null = null;
  private speech: SpeechIndex | null = null;
  private index: Promise<SpeechIndex> | null = null;
  private packs = new Map<string, ArrayBuffer | 'loading'>();
  private said = new Map<string, AudioBuffer>();
  private talks: Talk[] = [];

  /** Must be called from a user gesture (browser autoplay policy). */
  unlock(): void {
    if (this.frozen) return; // Jeda: no click may wake the sound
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
    void this.loadHorns(c);
    this.master = c.createGain();
    this.master.gain.value = this.volume;
    const limiter = c.createDynamicsCompressor();
    this.master.connect(limiter).connect(c.destination);
    this.bed = c.createGain();
    this.bed.gain.value = this.active ? 1 : 0;
    this.bed.connect(this.master);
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
      n.connect(f).connect(g).connect(this.bed);
    }
    // Rain on the street and the roofs, silent until it rains.
    const wet = c.createBiquadFilter();
    wet.type = 'highpass';
    wet.frequency.value = 900;
    const soft = c.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 6500;
    this.rainGain = c.createGain();
    this.rainGain.gain.value = 0;
    this.loop().connect(wet).connect(soft).connect(this.rainGain).connect(this.bed);
    this.setRain(this.rain);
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
      filter.connect(gain).connect(pan).connect(this.bed);
      this.voices.push({ mover: null, gain, pan, osc, filter });
    }
  }

  setVolume(v: number): void {
    this.volume = clamp(v / 100, 0, 1) ** 1.5;
    if (this.ctx) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
  }

  /** 0 (dry) to 1 (pouring); heard with the rest of the street. */
  setRain(k: number): void {
    this.rain = k;
    if (this.ctx) this.rainGain?.gain.setTargetAtTime(k * 0.07, this.ctx.currentTime, 0.8);
  }

  /** Jeda: the whole audio engine stops, until unfrozen. */
  freeze(on: boolean): void {
    if (on) this.setActive(false);
    this.frozen = on;
    if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume());
  }

  /** The street is only heard while a shift is being played. Off is at once and for good: no sound goes on later. */
  setActive(on: boolean): void {
    if (this.frozen) on = false;
    if (on === this.active) return;
    this.active = on;
    const c = this.ctx;
    if (!c) return;
    if (on) {
      for (const g of [this.bed, this.world]) {
        g.gain.cancelScheduledValues(c.currentTime);
        g.gain.setTargetAtTime(1, c.currentTime, 0.12);
      }
      return;
    }
    this.bed.gain.cancelScheduledValues(c.currentTime);
    this.bed.gain.setValueAtTime(0, c.currentTime);
    this.world.disconnect();
    this.world = c.createGain();
    this.world.gain.value = 0;
    this.world.connect(this.master);
  }

  private loop(): AudioBufferSourceNode {
    const n = this.ctx!.createBufferSource();
    n.buffer = this.noise;
    n.loop = true;
    n.start(0, Math.random() * 2);
    return n;
  }

  update(dt: number, ear: Listener, movers: readonly Mover[]): void {
    this.ear = ear;
    const c = this.ctx;
    if (!c || !this.active) return;
    const now = c.currentTime;
    this.followTalks(now);
    const near = movers
      .filter((m) => (m.ridden ? m.fuel > 0 : !m.parkedLike))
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
      const moto = m.def.type === 'motorcycle' || !!m.def.trike;
      const sp = Math.abs(m.v);
      const gear = moto ? sp / 9 : (sp % 5.2) / 5.2;
      const f = moto ? 62 + 75 * gear + sp * 4 : (m.def.heavy ? 25 : 33) + 30 * gear + sp * 1.6;
      v.osc[0].frequency.setTargetAtTime(f, now, 0.09);
      v.osc[1].frequency.setTargetAtTime(f * (moto ? 0.5 : 2.01), now, 0.09);
      v.filter.frequency.setTargetAtTime((moto ? 380 : 190) + sp * 55, now, 0.1);
      const s = this.spatial(m.axle.x, m.axle.z);
      v.gain.gain.setTargetAtTime(s.gain * (m.def.pedal ? 0 : moto ? 0.055 : 0.085) * (0.55 + Math.min(1, sp / 5)), now, 0.08);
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
  }

  private spatial(x: number, z: number): { gain: number; pan: number } {
    const dx = x - this.ear.x;
    const dz = z - this.ear.z;
    const d = Math.hypot(dx, dz);
    const g = clamp(1 - d / RANGE, 0, 1);
    return { gain: g * g, pan: d > 0.5 ? clamp(((dx * this.ear.rightX + dz * this.ear.rightZ) / d) * 0.75, -1, 1) : 0 };
  }

  private tone(f0: number, f1: number, dur: number, vol: number, type: OscillatorType, delay = 0, pan = 0, out: AudioNode = this.world): void {
    const c = this.ctx;
    // Nothing of the game is even started outside play; only the menu's own sounds go to `master`.
    if (!c || this.frozen || (out !== this.master && !this.active)) return;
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

  /** Filtered noise hit, placed in time and space. */
  private hiss(freq: number, q: number, dur: number, vol: number, pan: number, delay = 0): void {
    const c = this.ctx;
    if (!c || !this.active) return;
    const t = c.currentTime + delay;
    const n = c.createBufferSource();
    n.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.01, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = c.createStereoPanner();
    p.pan.value = pan;
    n.connect(f).connect(g).connect(p).connect(this.world);
    n.start(t, Math.random() * 2);
    n.stop(t + dur + 0.02);
  }

  // --- Street vendors -----------------------------------------------------

  /** The noise of a vendor's trade; the words are in the speech bubble only. */
  vendorSound(x: number, z: number, sound: VendorSound): void {
    const c = this.ctx;
    if (!c || !this.active) return;
    const dx = x - this.ear.x;
    const dz = z - this.ear.z;
    const d = Math.hypot(dx, dz);
    const k = clamp(1 - d / TRADE_RANGE, 0, 1);
    const g = k * k;
    if (g < 0.02) return;
    const pan = d > 0.5 ? clamp(((dx * this.ear.rightX + dz * this.ear.rightZ) / d) * 0.75, -1, 1) : 0;
    this.signature(sound, g, pan);
  }

  private signature(sound: VendorSound, g: number, pan: number): void {
    const tone = (f0: number, f1: number, dur: number, vol: number, type: OscillatorType, at: number) => this.tone(f0, f1, dur, vol * g, type, at, pan, this.world);
    switch (sound) {
      case 'bowl': // spoon on a bowl
        for (let i = 0; i < 4; i++) {
          tone(2380, 2370, 0.4, 0.05, 'sine', i * 0.19);
          tone(5650, 5600, 0.22, 0.018, 'sine', i * 0.19);
        }
        break;
      case 'kentongan':
        for (let i = 0; i < 5; i++) tone(i % 2 ? 640 : 760, i % 2 ? 610 : 720, 0.09, 0.09, 'triangle', i * 0.15);
        break;
      case 'wok':
        for (let i = 0; i < 6; i++) {
          this.hiss(3200, 5, 0.05, 0.12 * g, pan, Math.floor(i / 2) * 0.32 + (i % 2) * 0.11);
          tone(1650, 1600, 0.07, 0.03, 'square', Math.floor(i / 2) * 0.32 + (i % 2) * 0.11);
        }
        break;
      case 'jingle': // a short tune of our own
        [659, 784, 880, 1047, 880, 784, 659, 784].forEach((f, i) => tone(f, f, 0.15, 0.045, 'square', i * 0.17));
        break;
      case 'bell':
        for (let i = 0; i < 12; i++) tone(i % 2 ? 3150 : 2620, i % 2 ? 3140 : 2610, 0.08, 0.04, 'sine', i * 0.045 + (i >= 6 ? 0.2 : 0));
        break;
      case 'clank':
        for (let i = 0; i < 3; i++) {
          tone(1480, 1470, 0.32, 0.05, 'triangle', i * 0.25);
          tone(2390, 2380, 0.2, 0.025, 'sine', i * 0.25);
        }
        break;
      case 'horn':
        tone(430, 390, 0.2, 0.08, 'square', 0);
        tone(430, 390, 0.26, 0.08, 'square', 0.28);
        break;
      case 'toy':
        tone(880, 1320, 0.14, 0.06, 'sine', 0);
        tone(1320, 880, 0.14, 0.06, 'sine', 0.16);
        break;
      case 'sizzle':
        this.hiss(6500, 0.7, 1.3, 0.04 * g, pan);
        break;
      case 'tap':
        for (let i = 0; i < 4; i++) this.hiss(1900, 8, 0.03, 0.12 * g, pan, i * 0.13);
        break;
      default:
        break;
    }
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

  jump(): void {
    this.hiss(900, 1.2, 0.12, 0.05, 0);
  }
  /** Feet hitting the ground, harder from a run. */
  land(impact: number): void {
    this.tone(95, 55, 0.12, 0.12 * (0.4 + impact), 'sine');
    this.hiss(500, 1.5, 0.09, 0.07 * (0.4 + impact), 0);
  }
  click(): void {
    this.tone(720, 520, 0.05, 0.09, 'triangle', 0, 0, this.master);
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
  /** The flashlight's push button. */
  torch(on: boolean): void {
    this.tone(on ? 1900 : 1500, on ? 1200 : 900, 0.03, 0.09, 'square');
    this.hiss(4200, 1.5, 0.025, 0.09, 0);
  }
  coins(): void {
    for (let i = 0; i < 5; i++) this.tone(2100 + Math.random() * 1500, 2000 + Math.random() * 900, 0.13, 0.045, 'triangle', i * 0.055);
  }
  /** A horn or bell, chosen by what sounds it. `own`: the attendant's, which starts over instead of piling up. */
  horn(x: number, z: number, def: { pedal?: boolean; heavy?: boolean }, own = false): void {
    const c = this.ctx;
    if (!c || !this.active) return;
    const kind: HornKind = def.pedal ? 'bicycle' : def.heavy ? 'truck' : 'car-bike';
    const sound = this.horns[kind];
    if (!sound) return; // still loading, or it could not be fetched
    const s = this.spatial(x, z);
    const source = c.createBufferSource();
    source.buffer = sound.buffer;
    const gain = c.createGain();
    gain.gain.value = HORN_LOUDNESS * s.gain;
    const pan = c.createStereoPanner();
    pan.pan.value = s.pan;
    source.connect(gain).connect(pan).connect(this.world);
    if (own) {
      this.ownHorn?.stop();
      this.ownHorn = source;
    }
    source.start(0, sound.from, HORN_SECONDS[kind]);
  }

  /** Recorded horns (public/sfx), fetched once the audio starts. */
  private async loadHorns(c: AudioContext): Promise<void> {
    for (const kind of Object.keys(HORN_SECONDS) as HornKind[]) {
      try {
        const buffer = await c.decodeAudioData(await (await fetch(`./sfx/${kind}.mp3`)).arrayBuffer());
        const first = buffer.getChannelData(0).findIndex((v) => Math.abs(v) > 0.02); // skip the silence before it
        this.horns[kind] = { buffer, from: Math.max(0, first) / buffer.sampleRate };
      } catch {
        /* no connection yet: that horn stays silent */
      }
    }
  }

  /**
   * Someone says a line, heard from where they are (`at` moves with them).
   * Returns how long it takes, 0 when it is not heard: too far, too many
   * talking already, or not fetched yet.
   */
  speak(at: { x: number; z: number }, who: Speaker, line: string, lang: Lang): number {
    const c = this.ctx;
    if (!c || !this.active || Math.hypot(at.x - this.ear.x, at.z - this.ear.z) > RANGE) return 0;
    const pack = this.pack(lang, who);
    const clip = this.speech?.[lang][who][line];
    if (!pack || !clip) return 0;
    this.talks = this.talks.filter((t) => t.until > c.currentTime);
    const same = this.talks.find((t) => t.at === at);
    if (same) {
      same.source.stop(); // new words of the same person replace the old
      this.talks.splice(this.talks.indexOf(same), 1);
    }
    if (this.talks.length >= TALKERS) return 0;
    const source = c.createBufferSource();
    const gain = c.createGain();
    const pan = c.createStereoPanner();
    const s = this.spatial(at.x, at.z);
    gain.gain.value = SPEECH_LOUDNESS * s.gain;
    pan.pan.value = s.pan;
    source.connect(gain).connect(pan).connect(this.world);
    const talk: Talk = { at, until: c.currentTime + clip[2] + 0.1, gain, pan, source };
    this.talks.push(talk);
    const world = this.world;
    void this.words(c, pack, `${lang}-${who}:${line}`, clip).then((b) => {
      // Play may have stopped, or they said something else, while it was unpacked.
      if (!b || this.world !== world || !this.active || !this.talks.includes(talk)) return;
      source.buffer = b;
      source.start();
    });
    return clip[2];
  }

  /** Everyone talking is heard from where they are now. */
  private followTalks(now: number): void {
    this.talks = this.talks.filter((t) => t.until > now);
    for (const t of this.talks) {
      const s = this.spatial(t.at.x, t.at.z);
      t.gain.gain.setTargetAtTime(SPEECH_LOUDNESS * s.gain, now, 0.08);
      t.pan.pan.setTargetAtTime(s.pan, now, 0.08);
    }
  }

  private async words(c: AudioContext, pack: ArrayBuffer, key: string, [from, bytes]: [number, number, number]): Promise<AudioBuffer | null> {
    let b = this.said.get(key);
    if (!b) {
      try {
        b = await c.decodeAudioData(pack.slice(from, from + bytes));
      } catch {
        return null;
      }
    }
    this.said.delete(key);
    this.said.set(key, b); // the latest last
    if (this.said.size > KEEP) this.said.delete(this.said.keys().next().value!);
    return b;
  }

  /** Everything one voice can say in one language; fetched the first time it is wanted. */
  private pack(lang: Lang, who: Speaker): ArrayBuffer | null {
    const key = `${lang}-${who}`;
    const have = this.packs.get(key);
    if (have) return have === 'loading' ? null : have;
    this.packs.set(key, 'loading');
    const get = async (f: string): Promise<Response> => {
      const r = await fetch(`./voice/${f}`);
      if (!r.ok) throw new Error(`${f}: ${r.status}`);
      return r;
    };
    void (async () => {
      try {
        this.index ??= get('index.json').then((r) => r.json() as Promise<SpeechIndex>);
        this.speech = await this.index;
        this.packs.set(key, await (await get(`${key}.mp3`)).arrayBuffer());
      } catch {
        if (!this.speech) this.index = null;
        setTimeout(() => this.packs.delete(key), 20_000); // no connection: bubbles only, and another try later
      }
    })();
    return null;
  }

  /** Fetch the voices ahead of the first words. */
  prepareSpeech(lang: Lang): void {
    for (const who of SPEAKERS) this.pack(lang, who);
  }

  /** A traffic cone knocking on something: a dull, hollow plastic thud and a scrape. */
  cone(x: number, z: number, force: number): void {
    const s = this.spatial(x, z);
    const v = (0.35 + force * 0.65) * s.gain;
    this.tone(230 + Math.random() * 50, 120, 0.1, 0.16 * v, 'sine', 0, s.pan);
    this.tone(520, 340, 0.05, 0.05 * v, 'triangle', 0, s.pan);
    this.hiss(1300, 1.4, 0.13, 0.08 * v, s.pan, 0.02);
  }
  /** Metal on something hard; `force` is the speed lost in m/s. */
  crash(force: number): void {
    const k = Math.min(1, 0.35 + force / 14);
    this.tone(95, 42, 0.28, 0.3 * k, 'sine');
    this.tone(310, 140, 0.14, 0.1 * k, 'square');
    this.hiss(900, 0.8, 0.22, 0.26 * k, 0);
    // Glass and bits of trim coming down.
    for (let i = 0; i < 3 + k * 6; i++) this.hiss(3800 + Math.random() * 3200, 9, 0.05, 0.05 * k, 0, 0.06 + i * 0.045 + Math.random() * 0.05);
  }
  /** A vehicle blowing up. */
  explosion(): void {
    this.tone(70, 24, 1.1, 0.5, 'sine');
    this.hiss(260, 0.5, 1.2, 0.5, 0);
    this.hiss(1400, 0.6, 0.5, 0.25, 0);
    for (let i = 0; i < 10; i++) this.hiss(2600 + Math.random() * 3000, 8, 0.06, 0.05, 0, 0.35 + i * 0.09 + Math.random() * 0.06);
  }
  /** A puff at a cigarette; `light` with the lighter before it. */
  smoke(light: boolean): void {
    const at = light ? 0.32 : 0;
    if (light) for (const d of [0, 0.13]) {
      this.hiss(5200, 6, 0.035, 0.05, 0, d);
      this.tone(1900, 1300, 0.02, 0.03, 'square', d);
    }
    this.hiss(3000, 1.2, 0.5, 0.016, 0, at + 0.3);
    this.hiss(1100, 0.8, 0.6, 0.02, 0, at + 0.95);
  }

  /** A kicked rubbish bin: hollow thump with a rattle of what is inside. */
  bang(): void {
    this.tone(120, 62, 0.22, 0.2, 'sine');
    this.tone(260, 180, 0.12, 0.07, 'triangle');
    this.hiss(1800, 2.5, 0.16, 0.1, 0);
    for (let i = 0; i < 4; i++) this.hiss(3200 + Math.random() * 1500, 6, 0.04, 0.035, 0, 0.08 + i * 0.05 + Math.random() * 0.03);
  }

  fanfare(good: boolean): void {
    (good ? [523, 659, 784, 1047, 1319] : [392, 349, 311, 262]).forEach((f, i) => this.tone(f, f, 0.32, 0.08, 'triangle', i * 0.14, 0, this.master));
  }
}
