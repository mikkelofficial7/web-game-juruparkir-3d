// All sound is synthesised with Web Audio, so nothing has to be downloaded.

import type { Mover } from '../sim/Mover';
import { clamp } from '../game/utils';
import type { VendorSound } from '../game/VendorTypes';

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
const SHOUT_RANGE = 60; // vendors call out to be heard down the street

/** Formants (F1, F2) of the Indonesian vowels, for the synthesised calls. */
const VOWEL: Record<string, [number, number]> = { a: [800, 1250], i: [320, 2300], u: [360, 820], e: [480, 1900], o: [520, 900] };

export class AudioManager {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private bed!: GainNode; // city hum and engines, only heard in play
  private world!: GainNode; // shouts, horns and other calls; replaced when play stops, so none is left over
  private noise!: AudioBuffer;
  private voices: Voice[] = [];
  private volume = 0.8;
  private active = false;
  private chirp = 2;
  private chatter = 4;
  private squeal = new WeakMap<Mover, number>();
  private ear: Listener = { x: 0, z: 0, rightX: 1, rightZ: 0 };
  /** Indonesian system voices for the vendors: a man's, and a woman's for jamu. */
  private speech: { male: SpeechSynthesisVoice | null; female: SpeechSynthesisVoice | null; maleReal: boolean } = { male: null, female: null, maleReal: false };
  private speaking = false;
  /** Paused (Jeda): nothing may sound, whatever wakes the audio, until unfrozen. */
  private frozen = false;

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
    // An Indonesian voice, if the system has one, speaks the vendors' calls.
    if ('speechSynthesis' in window) {
      const pick = () => (this.speech = pickVoices(speechSynthesis.getVoices()));
      pick();
      speechSynthesis.addEventListener('voiceschanged', pick);
    }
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

  /** Jeda: the whole audio engine stops, until unfrozen. */
  freeze(on: boolean): void {
    if (on) this.setActive(false);
    this.frozen = on;
    if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume());
  }

  /** The street is only heard while a shift is being played. Off is at once and for good: no call goes on later. */
  setActive(on: boolean): void {
    if (this.frozen) on = false;
    if (on === this.active) return;
    this.active = on;
    if (!on) this.hush();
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

  private talk = 0;

  constructor() {
    // The browser speaks on its own, outside the audio engine: whatever it still
    // says or has queued while nothing is being played is cut, however it got there.
    window.setInterval(() => {
      if (this.active || document.hidden || !('speechSynthesis' in window)) return;
      if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    }, 60);
  }

  /** Cut whoever is speaking, and the phrases still to come. */
  hush(): void {
    this.talk++;
    this.speaking = false;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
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

  /** A vendor calls out: their trade's own noise, then the words. */
  vendorCall(x: number, z: number, text: string, sound: VendorSound, voice: { pitch: number; female: boolean }): void {
    const c = this.ctx;
    if (!c || !this.active) return;
    const dx = x - this.ear.x;
    const dz = z - this.ear.z;
    const d = Math.hypot(dx, dz);
    const k = clamp(1 - d / SHOUT_RANGE, 0, 1);
    const g = k * k;
    if (g < 0.02) return;
    const pan = d > 0.5 ? clamp(((dx * this.ear.rightX + dz * this.ear.rightZ) / d) * 0.75, -1, 1) : 0;
    const lead = this.signature(sound, g, pan);
    const synth = window.speechSynthesis;
    const sv = voice.female ? this.speech.female : this.speech.male ?? this.speech.female;
    if (sv && synth && g > 0.18 && !this.speaking && !synth.speaking && !synth.pending && sound !== 'megaphone') {
      this.speak(sv, text, g, pan, voice, lead);
    } else this.holler(text, g, pan, voice, sound === 'megaphone', lead);
  }

  /**
   * A hawker's call in the system voice: low and unhurried, phrase by phrase
   * with a breath and a short pause between, a little different every time,
   * the last word drawn out the way it is called down a gang.
   */
  private speak(sv: SpeechSynthesisVoice, text: string, g: number, pan: number, voice: { pitch: number; female: boolean }, lead: number): void {
    const synth = window.speechSynthesis;
    const phrases = text.split(/\s*(?:…|,|!|\?)\s*/).map((p) => p.trim()).filter(Boolean);
    if (!phrases.length) return;
    // Each vendor keeps his own register; a woman's voice standing in for a man's goes lower still.
    const own = 0.94 + clamp((voice.pitch - 0.88) / 0.3, 0, 1) * 0.12;
    const register = voice.female ? 0.95 : sv === this.speech.male && this.speech.maleReal ? 0.72 : 0.5;
    const volume = clamp(g * this.volume * 1.35, 0, 1);
    this.speaking = true;
    const talk = ++this.talk;
    const done = () => {
      if (talk === this.talk) this.speaking = false;
    };
    let i = 0;
    const next = () => {
      if (talk !== this.talk) return;
      if (i >= phrases.length) return done();
      const last = i === phrases.length - 1;
      const u = new SpeechSynthesisUtterance(phrases[i++]);
      u.voice = sv;
      u.lang = sv.lang;
      u.volume = volume * (0.9 + Math.random() * 0.1);
      u.pitch = clamp(register * own * (1 + (Math.random() - 0.5) * 0.08) * (last ? 0.96 : 1), 0.1, 2);
      u.rate = (last ? 0.8 : 0.9) + (Math.random() - 0.5) * 0.08;
      const after = () => window.setTimeout(next, 220 + Math.random() * 380);
      u.onend = after;
      u.onerror = done;
      this.breath(g, pan);
      window.setTimeout(() => talk === this.talk && synth.speak(u), 160);
    };
    window.setTimeout(next, lead * 1000);
    // Never stay locked if the engine drops an utterance silently.
    window.setTimeout(done, lead * 1000 + phrases.length * 2600 + 1500);
  }

  /** A short intake of breath before a phrase. */
  private breath(g: number, pan: number): void {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime;
    const n = c.createBufferSource();
    n.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1500 + Math.random() * 500;
    f.Q.value = 0.8;
    const env = c.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.035 * g, t + 0.1);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    const p = c.createStereoPanner();
    p.pan.value = pan;
    n.connect(f).connect(env).connect(p).connect(this.world);
    n.start(t, Math.random() * 2, 0.25);
  }

  /** A voice-like call that follows the syllables and long vowels of the text. */
  private holler(text: string, g: number, pan: number, voice: { pitch: number; female: boolean }, megaphone: boolean, delay: number): void {
    const c = this.ctx!;
    const words = text.toLowerCase().replace(/[^a-z\s…!,-]/g, '').split(/(?=[\s…!,])/);
    let t = c.currentTime + delay + 0.2;
    this.breath(g, pan);
    // Low, mature register: a man around 100 Hz, each vendor a little apart.
    const base = (voice.female ? 205 : 98) * (0.94 + clamp((voice.pitch - 0.88) / 0.3, 0, 1) * 0.14);
    const p = c.createStereoPanner();
    p.pan.value = pan;
    const out = c.createGain();
    out.gain.value = (megaphone ? 0.16 : 0.13) * g;
    // Warm: the top end rolls off, as a voice does carried down a street.
    const warm = c.createBiquadFilter();
    warm.type = 'lowpass';
    warm.frequency.value = megaphone ? 6000 : 2600;
    warm.connect(out);
    if (megaphone) {
      const hp = c.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 1400;
      hp.Q.value = 0.9;
      out.connect(hp).connect(p).connect(this.world);
    } else out.connect(p).connect(this.world);
    for (const raw of words) {
      const w = raw.replace(/[\s…!,-]/g, '');
      // Unhurried: a real pause, sometimes with a breath, between phrases.
      if (raw.startsWith('…') || raw.startsWith(',')) t += 0.28 + Math.random() * 0.22;
      const syl = w.match(/[^aiueo]*[aiueo]+[^aiueo]*?(?=[^aiueo]?[aiueo]|$)|[^aiueo]+$/g) ?? [];
      syl.forEach((sy, i) => {
        const last = i === syl.length - 1;
        const vowel = (sy.match(/[aiueo]/g) ?? ['a']).pop()!;
        const long = /([aiueo])\1/.test(sy) || (last && /[aiueo]{2,}|r{2,}/.test(w.slice(-3)));
        const dur = (long ? 0.55 : 0.16) * (0.9 + Math.random() * 0.2);
        // A gentle lift onto the stressed syllable, then a sag on a held vowel;
        // never quite the same pitch twice.
        const f0 = base * (last ? 1.1 : 1 + i * 0.03) * (1 + (Math.random() - 0.5) * 0.06);
        this.syllable(t, dur, f0, long ? f0 * 0.84 : f0 * 0.97, VOWEL[vowel], warm);
        t += dur + 0.03 + Math.random() * 0.02;
      });
      t += 0.06 + Math.random() * 0.05;
    }
  }

  private syllable(t: number, dur: number, f0: number, f1: number, formant: [number, number], out: AudioNode): void {
    const c = this.ctx!;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    // Wobble: slow unsteady pitch (jitter) so it is not a clean tone.
    const wob = c.createOscillator();
    wob.frequency.value = 4.5 + Math.random() * 2.5;
    const wobDepth = c.createGain();
    wobDepth.gain.value = f0 * 0.012;
    wob.connect(wobDepth).connect(o.frequency);
    const env = c.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(1, t + 0.04);
    env.gain.setValueAtTime(0.9, t + dur * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(env);
    // Rasp: a rough undertone an octave down, and breath in the voice.
    const fry = c.createOscillator();
    fry.type = 'square';
    fry.frequency.setValueAtTime(f0 / 2, t);
    fry.frequency.exponentialRampToValueAtTime(f1 / 2, t + dur);
    const fryGain = c.createGain();
    fryGain.gain.value = 0.16;
    fry.connect(fryGain).connect(env);
    const air = c.createBufferSource();
    air.buffer = this.noise;
    const airGain = c.createGain();
    airGain.gain.value = 0.22;
    air.connect(airGain).connect(env);
    for (const x of [wob, fry]) {
      x.start(t);
      x.stop(t + dur + 0.03);
    }
    air.start(t, Math.random() * 2, dur + 0.03);
    for (const [f, q, k] of [[formant[0], 6, 1], [formant[1], 9, 0.55]] as const) {
      const b = c.createBiquadFilter();
      b.type = 'bandpass';
      b.frequency.value = f;
      b.Q.value = q;
      const gain = c.createGain();
      gain.gain.value = k * 3;
      env.connect(b).connect(gain).connect(out);
    }
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  /** The trade's own noise; returns how long to wait before the voice. */
  private signature(sound: VendorSound, g: number, pan: number): number {
    const tone = (f0: number, f1: number, dur: number, vol: number, type: OscillatorType, at: number) => this.tone(f0, f1, dur, vol * g, type, at, pan, this.world);
    switch (sound) {
      case 'bowl': // spoon on a bowl
        for (let i = 0; i < 4; i++) {
          tone(2380, 2370, 0.4, 0.05, 'sine', i * 0.19);
          tone(5650, 5600, 0.22, 0.018, 'sine', i * 0.19);
        }
        return 0.85;
      case 'kentongan':
        for (let i = 0; i < 5; i++) tone(i % 2 ? 640 : 760, i % 2 ? 610 : 720, 0.09, 0.09, 'triangle', i * 0.15);
        return 0.85;
      case 'wok':
        for (let i = 0; i < 6; i++) {
          this.hiss(3200, 5, 0.05, 0.12 * g, pan, Math.floor(i / 2) * 0.32 + (i % 2) * 0.11);
          tone(1650, 1600, 0.07, 0.03, 'square', Math.floor(i / 2) * 0.32 + (i % 2) * 0.11);
        }
        return 1.0;
      case 'jingle': // a short tune of our own
        [659, 784, 880, 1047, 880, 784, 659, 784].forEach((f, i) => tone(f, f, 0.15, 0.045, 'square', i * 0.17));
        return 1.45;
      case 'bell':
        for (let i = 0; i < 12; i++) tone(i % 2 ? 3150 : 2620, i % 2 ? 3140 : 2610, 0.08, 0.04, 'sine', i * 0.045 + (i >= 6 ? 0.2 : 0));
        return 0.8;
      case 'clank':
        for (let i = 0; i < 3; i++) {
          tone(1480, 1470, 0.32, 0.05, 'triangle', i * 0.25);
          tone(2390, 2380, 0.2, 0.025, 'sine', i * 0.25);
        }
        return 0.8;
      case 'horn':
        tone(430, 390, 0.2, 0.08, 'square', 0);
        tone(430, 390, 0.26, 0.08, 'square', 0.28);
        return 0.65;
      case 'toy':
        tone(880, 1320, 0.14, 0.06, 'sine', 0);
        tone(1320, 880, 0.14, 0.06, 'sine', 0.16);
        return 0.45;
      case 'sizzle':
        this.hiss(6500, 0.7, 1.3, 0.04 * g, pan);
        return 0.2;
      case 'tap':
        for (let i = 0; i < 4; i++) this.hiss(1900, 8, 0.03, 0.12 * g, pan, i * 0.13);
        return 0.55;
      default:
        return 0;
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

/**
 * The vendors' voices among the system's Indonesian ones. A man's voice is
 * preferred for the hawkers, and a natural (neural) one over the older,
 * more robotic kind; a woman's is kept for jamu.
 */
function pickVoices(all: SpeechSynthesisVoice[]): { male: SpeechSynthesisVoice | null; female: SpeechSynthesisVoice | null; maleReal: boolean } {
  const id = all.filter((v) => /^id/i.test(v.lang));
  const MALE = /ardi|andika|male|pria|laki/i;
  const score = (v: SpeechSynthesisVoice) => (/natural|neural|online|premium|enhanced/i.test(v.name) ? 2 : 0) + (v.localService ? 0 : 0.5);
  const best = (l: SpeechSynthesisVoice[]) => l.sort((a, b) => score(b) - score(a))[0] ?? null;
  const male = best(id.filter((v) => MALE.test(v.name)));
  const female = best(id.filter((v) => !MALE.test(v.name)));
  return { male: male ?? female, female: female ?? male, maleReal: !!male };
}
