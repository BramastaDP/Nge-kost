/** Suara Nge-Warnet: efek kecil, musik lo-fi buatan kode, dan derik keyboard latar. Semua dibangkitkan WebAudio (tanpa berkas). */
type Sfx = 'click' | 'coin' | 'order' | 'error' | 'clean' | 'fix' | 'claim' | 'alarm' | 'star' | 'open';

class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxOn = true;
  private musicOn = true;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextBeat = 0;
  private beat = 0;
  private occupied = 0;
  private nextKey = 0;

  /** Harus dipanggil dari gestur pengguna pertama (aturan browser). */
  unlock(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
    } catch { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(c.destination);
    this.musicBus = c.createGain(); this.musicBus.gain.value = 0.5;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    this.musicBus.connect(lp); lp.connect(this.master);
    this.applyMusic();
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.stopMusic(); else this.applyMusic(); });
  }

  set(sfx: boolean, music: boolean): void { this.sfxOn = sfx; this.musicOn = music; this.applyMusic(); }
  setOccupied(n: number): void { this.occupied = n; }

  private applyMusic(): void {
    if (!this.ctx) return;
    if (this.musicOn && !document.hidden) this.startMusic(); else this.stopMusic();
  }
  private startMusic(): void {
    if (this.timer || !this.ctx) return;
    this.nextBeat = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 120);
  }
  private stopMusic(): void { if (this.timer) clearInterval(this.timer); this.timer = null; }

  private tone(freq: number, t: number, dur: number, type: OscillatorType, vol: number, dest: AudioNode): void {
    const c = this.ctx!; const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  private noise(t: number, dur: number, vol: number, hp: number, dest: AudioNode): void {
    const c = this.ctx!; const n = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, n, c.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    const g = c.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(dest); s.start(t);
  }

  private static CHORDS = [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59]]; // Cmaj7 Am7 Fmaj7 G7
  private static PENTA = [72, 74, 76, 79, 81, 84];
  private midi = (m: number): number => 440 * 2 ** ((m - 69) / 12);

  private schedule(): void {
    const c = this.ctx; if (!c || !this.musicBus) return;
    const spb = 60 / 72 / 2; // 72 bpm, per setengah ketuk
    while (this.nextBeat < c.currentTime + 0.25) {
      const t = this.nextBeat; const b = this.beat;
      const chord = Sound.CHORDS[Math.floor(b / 16) % 4]!;
      if (b % 16 === 0) for (const n of chord) this.tone(this.midi(n), t, spb * 15, 'triangle', 0.05, this.musicBus);
      if (b % 4 === 0) this.noise(t, 0.05, 0.05, 6000, this.musicBus);          // hi-hat lembut
      if (b % 8 === 0) this.tone(this.midi(36), t, 0.22, 'sine', 0.16, this.musicBus); // kick lembut
      if (b % 2 === 0 && Math.random() < 0.38) this.tone(this.midi(Sound.PENTA[Math.floor(Math.random() * 6)]!), t, 0.5, 'sine', 0.045, this.musicBus);
      this.nextBeat += spb; this.beat++;
    }
    // Derik keyboard: makin ramai makin sering.
    if (this.sfxOn && this.occupied > 0 && c.currentTime > this.nextKey) {
      this.noise(c.currentTime + 0.02, 0.025, 0.05, 3500, this.master!);
      this.nextKey = c.currentTime + Math.max(0.12, 1.1 / (1 + this.occupied));
    }
  }

  play(name: Sfx): void {
    const c = this.ctx; if (!c || !this.sfxOn || !this.master) return;
    const t = c.currentTime; const d = this.master;
    switch (name) {
      case 'click': this.tone(520, t, 0.06, 'square', 0.05, d); break;
      case 'open': this.tone(330, t, 0.08, 'triangle', 0.08, d); this.tone(494, t + 0.06, 0.1, 'triangle', 0.08, d); break;
      case 'coin': this.tone(988, t, 0.09, 'square', 0.06, d); this.tone(1319, t + 0.07, 0.22, 'square', 0.06, d); break;
      case 'star': this.tone(784, t, 0.1, 'triangle', 0.09, d); this.tone(1047, t + 0.08, 0.1, 'triangle', 0.09, d); this.tone(1568, t + 0.16, 0.25, 'triangle', 0.09, d); break;
      case 'order': this.tone(880, t, 0.12, 'sine', 0.12, d); this.tone(880, t + 0.2, 0.18, 'sine', 0.1, d); break;
      case 'error': this.tone(180, t, 0.18, 'sawtooth', 0.07, d); break;
      case 'clean': this.noise(t, 0.28, 0.1, 1500, d); break;
      case 'fix': this.tone(260, t, 0.07, 'square', 0.07, d); this.tone(390, t + 0.09, 0.12, 'square', 0.07, d); break;
      case 'claim': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.07, 0.2, 'triangle', 0.1, d)); break;
      case 'alarm': for (let i = 0; i < 4; i++) this.tone(i % 2 ? 620 : 880, t + i * 0.22, 0.2, 'sawtooth', 0.07, d); break;
    }
  }
}
export const sound = new Sound();
