// ---------------------------------------------------------------------------
// BOXMAN: OPERATION STARFALL — all sound is synthesized live with WebAudio.
// Four hand-sequenced, looping soundtracks (one per sector) + combat SFX.
// ---------------------------------------------------------------------------
const TAU = Math.PI * 2;

const SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
export function noteFreq(name) {
  if (typeof name === 'number') return name;
  const m = /^([A-G]#?)(-?\d)$/.exec(name);
  if (!m) return 440;
  const midi = 12 * (parseInt(m[2], 10) + 1) + SEMI[m[1]];
  return 440 * Math.pow(2, (midi - 69) / 12);
}
const S = (s) => s.trim().split(/\s+/);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ===========================================================================
// SONG DATA
// ===========================================================================
// Every pattern is 16 sixteenth-note steps per bar. '-' is a rest.
const SONGS = {
  cove: {
    id: 'cove', title: 'Sunburn Drill', bpm: 126, swing: 0.04, bars: 8,
    chords: [
      ['C3', 'E3', 'G3', 'C4'], ['A2', 'C3', 'E3', 'A3'], ['F2', 'A2', 'C3', 'F3'], ['G2', 'B2', 'D3', 'G3'],
      ['C3', 'E3', 'G3', 'C4'], ['A2', 'C3', 'E3', 'A3'], ['F2', 'A2', 'C3', 'F3'], ['G2', 'B2', 'D3', 'G3']
    ],
    bassRoots: ['C2', 'A1', 'F1', 'G1', 'C2', 'A1', 'F1', 'G1'],
    lead: [
      'E5 - G5 C6 - G5 E5 - A5 - G5 E5 D5 - C5 -',
      'A5 - C6 E6 - C6 A5 - G5 - E5 G5 A5 - - -',
      'F5 - A5 C6 - A5 F5 - G5 - E5 F5 G5 - A5 -',
      'G5 - B5 D6 - B5 G5 - F5 - E5 D5 B4 - - -',
      'E5 G5 C6 G5 E5 G5 A5 G5 C6 - D6 - E6 - D6 C6',
      'A5 - C6 E6 - D6 C6 A5 - G5 A5 C6 - A5 G5 -',
      'F5 A5 C6 A5 F5 A5 G5 A5 C6 - A5 - G5 - F5 -',
      'G5 - B5 - D6 - G6 - F6 - D6 - B5 - G5 -'
    ],
    arp: ['C5 E5 G5 E5', 'A4 C5 E5 C5', 'F4 A4 C5 A4', 'G4 B4 D5 B4']
  },
  frost: {
    id: 'frost', title: 'Aurora Patrol', bpm: 100, swing: 0, bars: 8,
    chords: [
      ['D3', 'F3', 'A3', 'D4'], ['Bb2', 'D3', 'F3', 'Bb3'], ['F3', 'A3', 'C4', 'F4'], ['C3', 'E3', 'G3', 'C4'],
      ['D3', 'F3', 'A3', 'D4'], ['Bb2', 'D3', 'F3', 'Bb3'], ['G2', 'Bb2', 'D3', 'G3'], ['A2', 'C#3', 'E3', 'A3']
    ],
    bassRoots: ['D2', 'Bb1', 'F1', 'C2', 'D2', 'Bb1', 'G1', 'A1'],
    lead: [
      'D5 - - F5 - - A5 - G5 - F5 - E5 - D5 -',
      'Bb4 - - D5 - - F5 - E5 - D5 - C5 - Bb4 -',
      'F5 - - A5 - - C6 - Bb5 - A5 - G5 - F5 -',
      'E5 - - G5 - - C6 - B5 - A5 - G5 - E5 -',
      'A5 - - - G5 - F5 - E5 - F5 - D5 - - -',
      'D5 - F5 - Bb5 - A5 - G5 - F5 - D5 - - -',
      'Bb4 - D5 - G5 - F5 - E5 - D5 - C5 - Bb4 -',
      'A4 - C#5 - E5 - G5 - F5 - E5 - D5 - A4 -'
    ],
    arp: ['D4 A4 D5 F5', 'Bb3 F4 Bb4 D5', 'F3 C4 F4 A4', 'C4 G4 C5 E5']
  },
  swamp: {
    id: 'swamp', title: 'Neon Mangrove Shuffle', bpm: 112, swing: 0.16, bars: 8,
    chords: [
      ['E3', 'G3', 'B3', 'D4'], ['A2', 'C#3', 'E3', 'G3'], ['E3', 'G3', 'B3', 'D4'], ['B2', 'D#3', 'F#3', 'A3'],
      ['E3', 'G3', 'B3', 'D4'], ['A2', 'C#3', 'E3', 'G3'], ['C3', 'E3', 'G3', 'B3'], ['B2', 'D#3', 'F#3', 'A3']
    ],
    bassRoots: ['E1', 'A1', 'E1', 'B1', 'E1', 'A1', 'C2', 'B1'],
    lead: [
      'E5 - G5 - A5 - B5 - D6 - B5 A5 - G5 - E5',
      'A5 - C6 - B5 - A5 - G5 - E5 - D5 E5 - G5',
      'E5 - G5 - B5 - D6 - E6 - D6 B5 - A5 - G5',
      'F#5 - A5 - B5 - D#6 - B5 - A5 - F#5 - D#5 -',
      'E5 G5 A5 G5 E5 - D5 E5 G5 A5 B5 D6 - B5 A5 -',
      'A5 C6 B5 A5 G5 - E5 G5 A5 - G5 E5 D5 E5 - -',
      'E5 G5 B5 G5 E5 G5 B5 D6 E6 - D6 B5 A5 G5 E5 -',
      'F#5 A5 B5 A5 F#5 - D#5 F#5 A5 - B5 D#6 B5 A5 F#5 -'
    ],
    arp: ['E4 B4 E5 G5', 'A3 E4 A4 C#5', 'E4 B4 E5 G5', 'B3 F#4 B4 D#5']
  },
  caldera: {
    id: 'caldera', title: 'Cinder March', bpm: 144, swing: 0, bars: 8,
    chords: [
      ['E2', 'B2', 'E3'], ['E2', 'B2', 'E3'], ['C3', 'G3', 'C4'], ['D3', 'A3', 'D4'],
      ['E2', 'B2', 'E3'], ['E2', 'B2', 'E3'], ['F2', 'C3', 'F3'], ['D3', 'A3', 'D4']
    ],
    bassRoots: ['E1', 'E1', 'C2', 'D2', 'E1', 'E1', 'F1', 'D2'],
    lead: [
      'E5 - G5 - A5 - B5 - A5 - G5 - E5 - D5 -',
      'E5 G5 A5 - B5 - D6 - B5 - A5 - G5 - E5 -',
      'E5 G5 C6 - B5 - A5 - G5 - E5 - D5 - C5 -',
      'D5 F#5 A5 - D6 - C6 - A5 - F#5 - D5 - A5 -',
      'E5 G5 A5 B5 - B5 - A5 G5 E5 D5 - E5 - B4 -',
      'E5 G5 A5 B5 - D6 - E6 D6 B5 A5 - G5 - E5 -',
      'F5 - A5 - C6 - A5 - F5 - A5 - C6 - D6 -',
      'D6 - C6 - A5 - F#5 - D5 - E5 - - - - -'
    ],
    arp: ['E3 B3 E4 B3', 'E3 B3 E4 B3', 'C3 G3 C4 G3', 'D3 A3 D4 A3']
  }
};

export function getSong(id) { return SONGS[id] || SONGS.cove; }

// ===========================================================================
// AUDIO ENGINE
// ===========================================================================
export class BoxAudio {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.musicOn = true;
    this.sfxOn = true;
    this.track = null;
    this.trackId = null;
    this.step = 0;
    this.nextTime = 0;
    this.timer = null;
    this._last = {};
    this._volume = { music: 0.62, sfx: 0.8 };
    this.musicLevel = 0;
  }

  init() {
    if (this.ctx) { this.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = 0.85;
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.005; comp.release.value = 0.18;
      this.master.connect(comp); comp.connect(c.destination);
      this.musicBus = c.createGain(); this.musicBus.gain.value = 0; this.musicBus.connect(this.master);
      this.sfxBus = c.createGain(); this.sfxBus.gain.value = this._volume.sfx; this.sfxBus.connect(this.master);
      // A small synthetic plate reverb for music and special effects.
      const len = Math.floor(c.sampleRate * 1.8);
      const ir = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8) * 0.7;
      }
      this.reverb = c.createConvolver(); this.reverb.buffer = ir;
      this.reverbGain = c.createGain(); this.reverbGain.gain.value = 0.5;
      this.reverb.connect(this.reverbGain); this.reverbGain.connect(this.master);
      this.ready = true;
      this.timer = setInterval(() => this._tick(), 25);
      if (this.pendingTrack) { const t = this.pendingTrack; this.pendingTrack = null; this.startMusic(t); }
    } catch (e) {
      this.ctx = null; this.ready = false;
    }
  }

  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); }
  setMusicEnabled(on) { this.musicOn = on; if (this.ctx) this.musicBus.gain.setTargetAtTime(on ? this._volume.music : 0, this.ctx.currentTime, 0.08); }
  setSfxEnabled(on) { this.sfxOn = on; if (this.ctx) this.sfxBus.gain.setTargetAtTime(on ? this._volume.sfx : 0, this.ctx.currentTime, 0.05); }

  startMusic(id) {
    if (!this.ctx) { this.pendingTrack = id; return; }
    const song = getSong(id);
    if (this.trackId === id && this.track) return;
    this.track = song; this.trackId = id; this.step = 0; this.nextTime = this.ctx.currentTime + 0.08;
    const c = this.ctx, g = this.musicBus.gain;
    g.cancelScheduledValues(c.currentTime);
    g.setValueAtTime(Math.max(0.0001, g.value), c.currentTime);
    g.linearRampToValueAtTime(this.musicOn ? this._volume.music : 0, c.currentTime + 0.25);
  }

  stopMusic() {
    this.track = null; this.trackId = null;
    if (this.ctx) {
      const c = this.ctx, g = this.musicBus.gain;
      g.cancelScheduledValues(c.currentTime);
      g.setValueAtTime(Math.max(0.0001, g.value), c.currentTime);
      g.linearRampToValueAtTime(0.0001, c.currentTime + 0.18);
    }
  }

  _tick() {
    if (!this.ctx || !this.track) return;
    const c = this.ctx;
    const stepDur = 60 / this.track.bpm / 4;
    if (this.nextTime < c.currentTime - 0.5) this.nextTime = c.currentTime + 0.05;
    let guard = 0;
    while (this.nextTime < c.currentTime + 0.13 && guard++ < 12) {
      let t = this.nextTime;
      if (this.track.swing && (this.step & 1)) t += stepDur * this.track.swing;
      this._scheduleStep(this.track, this.step, t, stepDur);
      this.step++;
      this.nextTime += stepDur;
    }
    this.musicLevel = 0.6 + 0.4 * Math.abs(Math.sin(this.ctx.currentTime * 3));
  }

  // --------------------------------------------------------------- instruments
  _env(g, t, gain, attack, decay, sustain = 0.0001) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + attack);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain * sustain), t + attack + decay);
  }

  tone(freq, t, dur, opts = {}) {
    if (!this.ctx) return;
    const c = this.ctx;
    const { type = 'sine', gain = 0.1, attack = 0.008, filter = 0, filterType = 'lowpass', q = 0.7, slideTo = 0, detune = 0, wet = 0, bus = this.musicBus, pan = 0, vib = 0, vibRate = 5 } = opts;
    const osc = c.createOscillator(); osc.type = type; osc.frequency.setValueAtTime(freq, t); osc.detune.value = detune;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    if (vib) {
      const lfo = c.createOscillator(); lfo.frequency.value = vibRate; const lg = c.createGain(); lg.gain.value = vib;
      lfo.connect(lg); lg.connect(osc.frequency); lfo.start(t); lfo.stop(t + dur + 0.1);
    }
    const g = c.createGain();
    let node = osc;
    if (filter) {
      const f = c.createBiquadFilter(); f.type = filterType; f.frequency.value = filter; f.Q.value = q;
      node.connect(f); node = f;
    }
    node.connect(g);
    let out = g;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); out = p; }
    out.connect(bus || this.musicBus);
    if (wet) { const w = c.createGain(); w.gain.value = wet; out.connect(w); w.connect(this.reverb); }
    this._env(g, t, gain, attack, Math.max(0.02, dur - attack), 0.0001);
    osc.start(t); osc.stop(t + dur + 0.04);
  }

  noise(t, dur, opts = {}) {
    if (!this.ctx) return;
    const c = this.ctx;
    const { gain = 0.15, attack = 0.002, filter = 0, filterType = 'lowpass', q = 0.8, wet = 0, bus = this.sfxBus, pan = 0, hold = 0 } = opts;
    const len = Math.max(1, Math.floor(c.sampleRate * Math.max(0.03, dur + 0.05)));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf;
    const g = c.createGain();
    src.connect(g);
    let node = src, last = g;
    if (filter) {
      const f = c.createBiquadFilter(); f.type = filterType; f.frequency.value = filter; f.Q.value = q; g.connect(f); last = f;
    }
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); last.connect(p); last = p; }
    last.connect(bus || this.sfxBus);
    if (wet) { const w = c.createGain(); w.gain.value = wet; last.connect(w); w.connect(this.reverb); }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0003, gain), t + attack);
    if (hold) g.gain.setValueAtTime(Math.max(0.0003, gain), t + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.start(t); src.stop(t + dur + 0.05);
  }

  _kick(t, gain = 0.32) {
    this.tone(150, t, 0.22, { type: 'sine', gain, attack: 0.004, slideTo: 45, bus: this.musicBus });
    this.noise(t, 0.03, { gain: gain * 0.25, filter: 120, bus: this.musicBus });
  }
  _snare(t, gain = 0.16, gated = false) {
    this.noise(t, gated ? 0.2 : 0.13, { gain, filter: 1900, filterType: 'bandpass', q: 0.6, bus: this.musicBus, wet: 0.12 });
    this.tone(190, t, 0.09, { type: 'triangle', gain: gain * 0.7, slideTo: 120, bus: this.musicBus });
  }
  _hat(t, gain = 0.05, open = false) { this.noise(t, open ? 0.18 : 0.04, { gain, filter: 7500, filterType: 'highpass', q: 0.8, bus: this.musicBus }); }
  _clap(t, gain = 0.12) {
    for (let i = 0; i < 3; i++) this.noise(t + i * 0.012, 0.08, { gain: gain * (i === 2 ? 1 : 0.6), filter: 1200, filterType: 'bandpass', q: 1.4, bus: this.musicBus, wet: 0.14 });
  }
  _crash(t, gain = 0.1) { this.noise(t, 1.1, { gain, filter: 5200, filterType: 'highpass', q: 0.5, bus: this.musicBus, wet: 0.2 }); }
  _bass(freq, t, dur, gain = 0.18, type = 'sawtooth') {
    this.tone(freq, t, dur, { type, gain, attack: 0.012, filter: 380, q: 1.5, bus: this.musicBus });
    this.tone(freq, t, dur, { type: 'triangle', gain: gain * 0.55, attack: 0.01, bus: this.musicBus });
  }
  _pad(freqs, t, dur, gain = 0.045, type = 'sawtooth', filter = 900) {
    for (const f of freqs) for (const det of [-6, 6]) this.tone(f, t, dur, { type, gain, attack: 0.25, filter, q: 0.7, detune: det, wet: 0.35, bus: this.musicBus });
  }
  _pluck(name, t, dur, gain = 0.08, type = 'square', filter = 2600, wet = 0.25) {
    this.tone(noteFreq(name), t, dur, { type, gain, attack: 0.006, filter, q: 0.9, wet, bus: this.musicBus });
  }

  // --------------------------------------------------------------- sequencing
  _scheduleStep(song, step, t, stepDur) {
    const bar = Math.floor(step / 16) % song.bars;
    const s = step % 16;
    const chord = song.chords[bar % song.chords.length];
    const root = noteFreq(song.bassRoots[bar % song.bassRoots.length]);
    const leadPat = S(song.lead[bar % song.lead.length]);
    const arpPat = S(song.arp[bar % song.arp.length]);
    const gate = stepDur * 1.7;
    const id = song.id;

    // Common: pads, arp, lead
    if (s === 0) this._pad(chord.map(noteFreq), t, stepDur * 16 * 0.96, id === 'caldera' ? 0.032 : 0.042, id === 'frost' ? 'sawtooth' : id === 'cove' ? 'triangle' : 'sawtooth', id === 'frost' ? 720 : 980);

    const lead = leadPat[s];
    if (lead && lead !== '-') {
      if (id === 'cove') {
        this._pluck(lead, t, gate * 1.15, 0.075, 'square', 2500, 0.22);
        this._pluck(lead, t, gate * 1.15, 0.035, 'triangle', 3200, 0.25);
      } else if (id === 'frost') {
        this.tone(noteFreq(lead), t, gate * 2.2, { type: 'sawtooth', gain: 0.052, attack: 0.02, filter: 1700, q: 1.2, wet: 0.45, vib: 5, bus: this.musicBus });
        this.tone(noteFreq(lead), t, gate * 2.2, { type: 'triangle', gain: 0.04, attack: 0.02, wet: 0.4, bus: this.musicBus });
      } else if (id === 'swamp') {
        this._pluck(lead, t, gate * 0.95, 0.075, 'triangle', 3000, 0.2);
        this._pluck(lead, t, gate * 0.55, 0.035, 'sine', 5000, 0.25);
      } else {
        this.tone(noteFreq(lead), t, gate * 1.5, { type: 'sawtooth', gain: 0.055, attack: 0.006, filter: 2400, q: 1.0, wet: 0.22, vib: 5, vibRate: 6, bus: this.musicBus });
        this.tone(noteFreq(lead) * 0.5, t, gate * 1.4, { type: 'square', gain: 0.028, attack: 0.004, filter: 1100, wet: 0.1, bus: this.musicBus });
      }
    }

    // Arpeggio / rhythm comping
    const arpNote = arpPat[s % 4];
    if (arpNote && s % 2 === 0) {
      if (id === 'cove') { if (s % 4 === 0) this._pluck(arpNote, t, stepDur * 1.4, 0.045, 'sine', 5000, 0.3); }
      else if (id === 'frost') this._pluck(arpNote, t, stepDur * 1.2, 0.038, 'triangle', 4200, 0.38);
      else if (id === 'swamp') this._pluck(arpNote, t, stepDur * 0.9, 0.042, 'triangle', 3500, 0.25);
      else if (s % 4 === 0) this._pluck(arpNote, t, stepDur * 1.3, 0.036, 'sawtooth', 1500, 0.1);
    }
    if (id === 'frost' && s % 4 === 0) this._pluck(noteFreq(arpNote) * 2, t, stepDur * 2.2, 0.02, 'sine', 6000, 0.5);

    switch (id) {
      case 'cove': this._stepCove(bar, s, t, stepDur, root, chord, lead); break;
      case 'frost': this._stepFrost(bar, s, t, stepDur, root, chord, lead); break;
      case 'swamp': this._stepSwamp(bar, s, t, stepDur, root, chord, lead); break;
      case 'caldera': this._stepCaldera(bar, s, t, stepDur, root, chord, lead); break;
    }
  }

  _stepCove(bar, s, t, d, root, chord, lead) {
    // Marching surf drums
    if ([0, 6, 8, 10, 14].includes(s)) this._kick(t, s === 0 ? 0.3 : 0.22);
    if (s === 4 || s === 12) this._snare(t, 0.14);
    if (bar % 2 === 1 && (s === 7 || s === 15)) this._snare(t, 0.07);
    if (s % 2 === 0) this._hat(t, s % 4 === 0 ? 0.040 : 0.026);
    if (s === 0 || s === 3 || s === 6 || s === 8 || s === 11 || s === 14) {
      this._bass(root, t, d * (s === 0 ? 2.6 : 1.5), 0.16, 'sawtooth');
      if (s === 0 || s === 8) this._bass(root * 2, t, d * 1.2, 0.065, 'triangle');
    }
    // off-beat marimba stabs
    if ([2, 6, 10, 14].includes(s)) this._pluck(chord[(s / 2 + bar) % chord.length], t, d * 0.9, 0.035, 'triangle', 2600, 0.2);
    // surf guitar tremolo answers on the last bar of every phrase
    if (bar % 4 === 3 && [1, 3, 5, 7, 9, 11, 13, 15].includes(s)) this._pluck(chord[s % chord.length], t, d * 0.8, 0.028, 'sawtooth', 1700, 0.2);
    if ((bar === 0 || bar === 4) && s === 0) this._crash(t, 0.08);
  }

  _stepFrost(bar, s, t, d, root, chord, lead) {
    if ([0, 3, 8, 10].includes(s)) this._kick(t, s === 0 ? 0.3 : 0.22);
    if (s === 4 || s === 12) this._snare(t, 0.17, true);
    if (s % 2 === 0) this._hat(t, s % 4 === 0 ? 0.035 : 0.022);
    if (s === 14) this._hat(t, 0.05, true);
    if (s % 2 === 0) {
      const f = root * (s === 6 || s === 14 ? 2 : 1);
      this._bass(f, t, d * 1.5, s % 4 === 0 ? 0.17 : 0.12, 'sawtooth');
    }
    if (s === 0) this._pad(chord.map(noteFreq), t, d * 16, 0.035, 'sawtooth', 1300);
    if ((bar === 0 || bar === 4) && s === 0) this._crash(t, 0.07);
    if (bar === 7 && s >= 12) this._snare(t, 0.05 + (s - 12) * 0.02);
  }

  _stepSwamp(bar, s, t, d, root, chord, lead) {
    // broken, funky kick + clap
    if ([0, 3, 6, 8, 11, 14].includes(s)) this._kick(t, s === 0 || s === 8 ? 0.28 : 0.18);
    if (s === 4 || s === 12) { this._clap(t, 0.11); this._snare(t, 0.07); }
    if (s % 2 === 0) this._hat(t, s % 4 === 2 ? 0.05 : 0.032, s % 8 === 7);
    if (s % 4 === 1) this._hat(t, 0.02);
    // syncopated funk bass: R R O - R F O - R R O - F S R -
    const pat = [1, 0, 2, 0, 1, 1.5, 2, 0, 1, 0, 2, 0, 1.5, 1.335, 1, 0];
    const mult = pat[s];
    if (mult) this._bass(root * mult, t, d * (s === 0 ? 1.7 : 1.1), s % 4 === 0 ? 0.2 : 0.14, 'square');
    // off-beat organ stabs
    if (s === 6 || s === 14) for (const n of chord.slice(1)) this.tone(noteFreq(n), t, d * 1.2, { type: 'triangle', gain: 0.035, attack: 0.01, filter: 1800, wet: 0.25, bus: this.musicBus });
    // frog-like blip
    if ((bar % 2 === 1) && (s === 7 || s === 15)) this.tone(190, t, 0.13, { type: 'square', gain: 0.04, slideTo: 310, filter: 900, bus: this.musicBus, wet: 0.2 });
    if ((bar === 0 || bar === 4) && s === 0) this._crash(t, 0.06);
  }

  _stepCaldera(bar, s, t, d, root, chord, lead) {
    // double-kick metal
    if ([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].includes(s) && (s % 2 === 0 || bar % 2 === 1 || s === 7 || s === 15)) this._kick(t, s % 2 === 0 ? 0.24 : 0.13);
    if (s === 4 || s === 12) this._snare(t, 0.2);
    if (s % 2 === 1) this._hat(t, 0.032);
    if (s % 8 === 0) this._hat(t, 0.07, true);
    if ((bar === 0 || bar === 4) && s === 0) this._crash(t, 0.1);
    // palm-muted power chug on every 8th, open chord on downbeat
    if (s % 2 === 0) {
      const open = s === 0 || s === 8;
      const gain = open ? 0.06 : 0.034;
      for (const n of chord) {
        this.tone(noteFreq(n), t, open ? d * 1.8 : d * 0.9, { type: 'sawtooth', gain, attack: 0.004, filter: 1300, q: 1.6, wet: 0.08, bus: this.musicBus });
        this.tone(noteFreq(n), t, open ? d * 1.8 : d * 0.9, { type: 'square', gain: gain * 0.4, attack: 0.004, filter: 900, bus: this.musicBus });
      }
    }
    // driving bass 16ths
    if (s % 2 === 0) this._bass(root * (s === 6 || s === 14 ? 2 : 1), t, d * 1.15, 0.16, 'sawtooth');
    // tom fill at the end of phrase
    if (bar === 7 && s >= 8) this.tone(160 - (s - 8) * 9, t, 0.14, { type: 'sine', gain: 0.14, slideTo: 70, bus: this.musicBus });
    // siren wail for colour
    if (bar === 3 && s === 0) this.tone(440, t, d * 12, { type: 'sawtooth', gain: 0.022, filter: 1400, slideTo: 660, wet: 0.4, bus: this.musicBus });
  }

  // --------------------------------------------------------------- sound effects
  play(name, opts = {}) {
    if (!this.ctx || !this.ready || !this.sfxOn) return;
    const c = this.ctx, now = c.currentTime + 0.004;
    // throttle noisy repeated effects
    const throttle = { hit: 0.035, enemy_shot: 0.06, shoot_rifle: 0.03, step: 0.12, land: 0.1, explode: 0.04 };
    if (throttle[name] && this._last[name] && now - this._last[name] < throttle[name]) return;
    this._last[name] = now;
    const v = opts.volume ?? 1;
    switch (name) {
      case 'shoot_rifle':
        this.noise(now, 0.07, { gain: 0.18 * v, filter: 1300, filterType: 'highpass', q: 0.7 });
        this.tone(150, now, 0.08, { type: 'square', gain: 0.1 * v, slideTo: 55, bus: this.sfxBus });
        this.noise(now, 0.17, { gain: 0.06 * v, filter: 500, wet: 0.22 });
        break;
      case 'shoot_shotgun':
        this.noise(now, 0.22, { gain: 0.34 * v, filter: 1700, q: 0.6 });
        this.tone(110, now, 0.22, { type: 'sine', gain: 0.22 * v, slideTo: 38, bus: this.sfxBus });
        this.noise(now, 0.35, { gain: 0.1 * v, filter: 420, wet: 0.25 });
        break;
      case 'empty': this.tone(340, now, 0.035, { type: 'square', gain: 0.05, bus: this.sfxBus }); break;
      case 'reload':
        this.tone(700, now, 0.03, { type: 'square', gain: 0.045, bus: this.sfxBus });
        this.noise(now + 0.32, 0.05, { gain: 0.08, filter: 2500, filterType: 'highpass' });
        this.tone(420, now + 0.62, 0.04, { type: 'square', gain: 0.05, bus: this.sfxBus });
        break;
      case 'switch': this.tone(620, now, 0.035, { type: 'triangle', gain: 0.05, slideTo: 900, bus: this.sfxBus }); break;
      case 'jump': this.tone(300, now, 0.13, { type: 'square', gain: 0.06, slideTo: 570, bus: this.sfxBus, filter: 1800 }); break;
      case 'doublejump': this.tone(480, now, 0.16, { type: 'triangle', gain: 0.08, slideTo: 880, bus: this.sfxBus }); this.noise(now, 0.12, { gain: 0.05, filter: 3000, filterType: 'highpass' }); break;
      case 'land': this.noise(now, 0.09, { gain: 0.09 * v, filter: 180 }); break;
      case 'hurt': this.tone(190, now, 0.2, { type: 'sawtooth', gain: 0.12 * v, slideTo: 90, filter: 900, bus: this.sfxBus }); this.noise(now, 0.12, { gain: 0.08, filter: 700 }); break;
      case 'thud': this.noise(now, 0.07, { gain: 0.06 * v, filter: 260 }); break;
      case 'hit': this.noise(now, 0.045, { gain: 0.09 * v, filter: 2600, filterType: 'bandpass', q: 1.2 }); this.tone(900, now, 0.035, { type: 'square', gain: 0.03, slideTo: 500, bus: this.sfxBus }); break;
      case 'enemy_down':
        this.tone(320, now, 0.35, { type: 'square', gain: 0.09, slideTo: 70, filter: 1200, bus: this.sfxBus });
        this.noise(now, 0.3, { gain: 0.14, filter: 600, wet: 0.15 });
        break;
      case 'enemy_shot': this.tone(760, now, 0.12, { type: 'square', gain: 0.045 * v, slideTo: 300, bus: this.sfxBus, filter: 1500 }); break;
      case 'enemy_big': this.tone(120, now, 0.35, { type: 'sawtooth', gain: 0.14 * v, slideTo: 55, filter: 800, bus: this.sfxBus }); this.noise(now, 0.28, { gain: 0.16, filter: 500 }); break;
      case 'ink': this.noise(now, 0.18, { gain: 0.08, filter: 500, filterType: 'bandpass', q: 2 }); this.tone(240, now, 0.15, { type: 'sine', gain: 0.07, slideTo: 140, bus: this.sfxBus }); break;
      case 'explode':
        this.noise(now, 0.75, { gain: 0.42 * v, filter: 700, q: 0.5, wet: 0.25 });
        this.tone(95, now, 0.65, { type: 'sine', gain: 0.36 * v, slideTo: 28, bus: this.sfxBus });
        this.tone(160, now, 0.2, { type: 'sawtooth', gain: 0.15 * v, slideTo: 50, filter: 500, bus: this.sfxBus });
        this.noise(now + 0.05, 0.35, { gain: 0.16 * v, filter: 2500, filterType: 'highpass' });
        break;
      case 'throw': this.noise(now, 0.18, { gain: 0.06, filter: 900, filterType: 'bandpass', q: 1.8 }); break;
      case 'bounce': this.tone(280, now, 0.05, { type: 'triangle', gain: 0.05, slideTo: 180, bus: this.sfxBus }); break;
      case 'pickup_tag':
        this.tone(880, now, 0.11, { type: 'sine', gain: 0.08, bus: this.sfxBus });
        this.tone(1320, now + 0.08, 0.16, { type: 'sine', gain: 0.07, bus: this.sfxBus });
        break;
      case 'star':
        [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
          this.tone(f, now + i * 0.07, 0.32, { type: 'triangle', gain: 0.1, wet: 0.3, bus: this.sfxBus });
          this.tone(f * 2, now + i * 0.07, 0.22, { type: 'sine', gain: 0.04, bus: this.sfxBus });
        });
        this.noise(now, 0.5, { gain: 0.04, filter: 6000, filterType: 'highpass', wet: 0.4 });
        break;
      case 'medkit':
        this.tone(440, now, 0.1, { type: 'sine', gain: 0.08, bus: this.sfxBus });
        this.tone(660, now + 0.08, 0.12, { type: 'sine', gain: 0.08, bus: this.sfxBus });
        this.tone(880, now + 0.16, 0.18, { type: 'sine', gain: 0.07, bus: this.sfxBus });
        break;
      case 'grenade_pickup': this.tone(320, now, 0.08, { type: 'square', gain: 0.06, bus: this.sfxBus }); this.tone(480, now + 0.06, 0.1, { type: 'square', gain: 0.05, bus: this.sfxBus }); break;
      case 'level_complete':
        [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5].forEach((f, i) => {
          this.tone(f, now + i * 0.13, i === 6 ? 0.8 : 0.26, { type: 'square', gain: 0.085, filter: 3000, wet: 0.25, bus: this.sfxBus });
          this.tone(f * 0.5, now + i * 0.13, 0.26, { type: 'triangle', gain: 0.09, bus: this.sfxBus });
        });
        [0, 0.13, 0.26, 0.45, 0.58, 0.71].forEach((o, i) => this.tone(110, now + o, 0.2, { type: 'sine', gain: 0.1, slideTo: 40, bus: this.sfxBus }));
        break;
      case 'level_fail': [392, 349.2, 311.1, 261.6].forEach((f, i) => this.tone(f, now + i * 0.17, 0.35, { type: 'sawtooth', gain: 0.08, filter: 1200, bus: this.sfxBus })); break;
      case 'alarm':
        for (let i = 0; i < 2; i++) {
          this.tone(620, now + i * 0.5, 0.24, { type: 'square', gain: 0.08, slideTo: 460, filter: 1400, bus: this.sfxBus });
          this.tone(460, now + i * 0.5 + 0.25, 0.24, { type: 'square', gain: 0.08, slideTo: 620, filter: 1400, bus: this.sfxBus });
        }
        break;
      case 'boss_shot': this.tone(140, now, 0.25, { type: 'sawtooth', gain: 0.14 * v, slideTo: 60, filter: 700, bus: this.sfxBus }); this.noise(now, 0.2, { gain: 0.14 * v, filter: 500 }); break;
      case 'boss_down':
        this.noise(now, 1.6, { gain: 0.4, filter: 500, wet: 0.3 });
        this.tone(90, now, 1.4, { type: 'sine', gain: 0.35, slideTo: 24, bus: this.sfxBus });
        for (let i = 0; i < 5; i++) this.noise(now + 0.25 + i * 0.22, 0.5, { gain: 0.2, filter: 800 + i * 200 });
        break;
      case 'ui': this.tone(520, now, 0.04, { type: 'triangle', gain: 0.05, bus: this.sfxBus }); break;
      case 'dance':
        [392, 523.25, 659.25, 783.99, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, now + i * 0.085, 0.16, { type: 'square', gain: 0.045, filter: 2400, wet: 0.15, bus: this.sfxBus }));
        break;
    }
  }
}

// Expose patterns for validation tooling.
export const __SONGS = SONGS;
