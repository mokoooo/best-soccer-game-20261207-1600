// audio.js — every sound is synthesized with WebAudio in code: no audio files,
// no network. A tiny synth bank: thumps for kicks, a whistle, and a crowd
// swell made of filtered noise for goals. Created lazily on the first user
// gesture, so browsers' autoplay rules are respected.

export function createSoundBank() {
  const bank = {
    context: null,
    master: null,
    muted: false,
    crowdGain: null,
    crowdSource: null,
  };

  function ensureContext() {
    if (bank.context) return bank.context;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    bank.context = new AudioContext();
    bank.master = bank.context.createGain();
    bank.master.gain.value = 0.5;
    bank.master.connect(bank.context.destination);
    return bank.context;
  }

  // Unlock audio from a user gesture (keyboard or click).
  bank.unlock = function unlockSound() {
    const ctx = ensureContext();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  };

  bank.toggleMute = function toggleMute() {
    bank.muted = !bank.muted;
    if (bank.master) bank.master.gain.value = bank.muted ? 0 : 0.5;
    return bank.muted;
  };

  function tone(freqStart, freqEnd, duration, type, volume, when = 0) {
    const ctx = ensureContext();
    if (!ctx || bank.muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(bank.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function noiseBurst(duration, volume, filterFreq, when = 0) {
    const ctx = ensureContext();
    if (!ctx || bank.muted) return;
    const t0 = ctx.currentTime + when;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(bank.master);
    source.start(t0);
  }

  // A short low thump: the boot meeting the ball.
  bank.kick = function playKick(hard) {
    tone(hard ? 150 : 120, 45, 0.12, 'sine', hard ? 0.7 : 0.45);
    noiseBurst(0.06, hard ? 0.3 : 0.18, 900);
  };

  // A soft tap for a pass.
  bank.pass = function playPass() {
    tone(220, 140, 0.07, 'triangle', 0.3);
  };

  // The ball bouncing on the grass.
  bank.bounce = function playBounce() {
    tone(180, 90, 0.05, 'sine', 0.15);
  };

  // A two-blast referee whistle.
  bank.whistle = function playWhistle(blasts) {
    for (let i = 0; i < blasts; i++) {
      tone(2350, 2250, 0.28, 'square', 0.12, i * 0.38);
      tone(2450, 2350, 0.28, 'square', 0.08, i * 0.38);
    }
  };

  // The crowd roars: filtered noise swelling up, plus a rising cheer melody.
  bank.goalCheer = function playGoalCheer() {
    noiseBurst(1.8, 0.5, 700);
    noiseBurst(1.2, 0.35, 1200, 0.15);
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => tone(freq, freq, 0.22, 'triangle', 0.22, 0.1 + i * 0.09));
  };

  // A low groan when the other side scores.
  bank.concededGroan = function playConcededGroan() {
    noiseBurst(1.0, 0.25, 420);
    tone(220, 130, 0.7, 'sawtooth', 0.08);
  };

  // A UI click for menus.
  bank.click = function playClick() {
    tone(660, 520, 0.06, 'triangle', 0.25);
  };

  return bank;
}
