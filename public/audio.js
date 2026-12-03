// مولّد أصوات الأسلحة والمؤثرات بالكود (Web Audio API) + مشغّل موسيقى اللوبي من public/audio

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.filterNode = null;
    this.volume = 0.7;
  }

  ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = 'lowpass';
      this.filterNode.frequency.value = 20000;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      this.filterNode.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain) this.masterGain.gain.value = this.volume;
  }

  createNoiseBuffer(ctx, duration) {
    const len = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  playGunshot(weaponId = 'rifle') {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const specs = {
      pistol: { freq: 240, endFreq: 70, dur: 0.14, noiseDur: 0.10, filter: 2400, gain: 0.45 },
      smg: { freq: 280, endFreq: 95, dur: 0.09, noiseDur: 0.07, filter: 3200, gain: 0.35 },
      rifle: { freq: 190, endFreq: 55, dur: 0.17, noiseDur: 0.13, filter: 2600, gain: 0.50 },
      sniper: { freq: 140, endFreq: 35, dur: 0.42, noiseDur: 0.35, filter: 1900, gain: 0.85 },
      shotgun: { freq: 115, endFreq: 32, dur: 0.32, noiseDur: 0.28, filter: 1500, gain: 0.78 }
    };
    const s = specs[weaponId] || specs.rifle;

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = weaponId === 'sniper' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(s.freq, now);
    osc.frequency.exponentialRampToValueAtTime(s.endFreq, now + s.dur);
    oscGain.gain.setValueAtTime(s.gain, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + s.dur);
    osc.connect(oscGain);
    oscGain.connect(this.filterNode);
    osc.start(now);
    osc.stop(now + s.dur);

    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, s.noiseDur);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(s.filter, now);
    bp.Q.value = 0.8;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(s.gain * 0.9, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + s.noiseDur);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.filterNode);
    noise.start(now);
    noise.stop(now + s.noiseDur);
  }

  playKnifeSwing() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.15);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(700, now);
    bp.frequency.exponentialRampToValueAtTime(2200, now + 0.07);
    bp.frequency.exponentialRampToValueAtTime(500, now + 0.15);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    noise.connect(bp);
    bp.connect(g);
    g.connect(this.filterNode);
    noise.start(now);
    noise.stop(now + 0.15);
  }

  playHitmarker(isHeadshot = false) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isHeadshot ? 1500 : 950, now);
    osc.frequency.exponentialRampToValueAtTime(isHeadshot ? 2100 : 600, now + 0.07);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.filterNode);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playExplosion() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(22, now + 0.75);
    og.gain.setValueAtTime(0.9, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    osc.connect(og);
    og.connect(this.filterNode);
    osc.start(now);
    osc.stop(now + 0.8);

    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.9);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, now);
    lp.frequency.exponentialRampToValueAtTime(120, now + 0.9);

    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.75, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    noise.connect(lp);
    lp.connect(ng);
    ng.connect(this.filterNode);
    noise.start(now);
    noise.stop(now + 0.9);
  }

  playFlashbang(intensity = 1.0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // صمم مؤقت بخفض الترددات العالية + صفير الأذن
    if (this.filterNode) {
      this.filterNode.frequency.cancelScheduledValues(now);
      this.filterNode.frequency.setValueAtTime(320, now);
      this.filterNode.frequency.exponentialRampToValueAtTime(20000, now + 3.8 * intensity);
    }

    const ring = ctx.createOscillator();
    const rg = ctx.createGain();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(3400, now);
    rg.gain.setValueAtTime(0.18 * intensity, now);
    rg.gain.exponentialRampToValueAtTime(0.0005, now + 3.6 * intensity);
    ring.connect(rg);
    rg.connect(this.masterGain);
    ring.start(now);
    ring.stop(now + 3.6 * intensity);
  }

  playBeep() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1100, now);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.filterNode);
    osc.start(now);
    osc.stop(now + 0.08);
  }
}

export const soundEngine = new SoundEngine();

export class LobbyMusicPlayer {
  constructor({ toggleBtn, nextBtn, volSlider, labelEl }) {
    this.toggleBtn = toggleBtn;
    this.nextBtn = nextBtn;
    this.volSlider = volSlider;
    this.labelEl = labelEl;
    this.tracks = [];
    this.index = 0;
    this.isPlaying = false;
    this.audio = new Audio();
    this.audio.volume = parseFloat(volSlider?.value || 0.35);

    this.audio.addEventListener('ended', () => this.next());
    this.toggleBtn?.addEventListener('click', () => (this.isPlaying ? this.pause() : this.play()));
    this.nextBtn?.addEventListener('click', () => this.next());
    this.volSlider?.addEventListener('input', () => {
      this.audio.volume = parseFloat(this.volSlider.value);
    });

    this.loadTracks();
  }

  async loadTracks() {
    try {
      const res = await fetch('/api/audio-tracks');
      const data = await res.json();
      this.tracks = Array.isArray(data.tracks) ? data.tracks : [];
      if (this.tracks.length === 0) {
        if (this.labelEl) this.labelEl.textContent = 'ضع ملفات .mp3 في public/audio';
      } else {
        this.setTrack(0, false);
      }
    } catch {
      if (this.labelEl) this.labelEl.textContent = 'تعذر قراءة مجلد الصوت';
    }
  }

  setTrack(idx, autoPlay = true) {
    if (this.tracks.length === 0) return;
    this.index = ((idx % this.tracks.length) + this.tracks.length) % this.tracks.length;
    const file = this.tracks[this.index];
    this.audio.src = `/audio/${encodeURIComponent(file)}`;
    if (this.labelEl) this.labelEl.textContent = `🎵 ${file}`;
    if (autoPlay) this.play();
  }

  play() {
    if (this.tracks.length === 0) return;
    if (!this.audio.src) this.setTrack(0, false);
    this.audio.play().then(() => {
      this.isPlaying = true;
      if (this.toggleBtn) this.toggleBtn.textContent = '⏸ إيقاف';
    }).catch(() => {});
  }

  pause() {
    this.audio.pause();
    this.isPlaying = false;
    if (this.toggleBtn) this.toggleBtn.textContent = '▶ تشغيل';
  }

  next() {
    if (this.tracks.length === 0) return;
    this.setTrack(this.index + 1, true);
  }
}