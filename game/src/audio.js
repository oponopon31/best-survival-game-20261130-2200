// Emberfall Isle — synthesized sound effects. No audio files: every sound
// is a short WebAudio oscillator burst, so the game stays plain static files
// and still thuds, snaps and growls. Created lazily on the first user
// gesture, so browsers that demand one never complain.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    return context;
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  function noise(seconds, volume, lowpass) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  }

  return {
    /** Resume the audio context after a user gesture. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    /** Axe hitting wood or stone. */
    chop() {
      noise(0.09, 0.5, 900);
      tone(140, 0.08, 'triangle', 0.25, 70);
    },
    /** A tree or rock giving way. */
    breakDown() {
      noise(0.22, 0.5, 500);
      tone(90, 0.2, 'sine', 0.3, 45);
    },
    /** Berries or stone picked up. */
    pickup() {
      tone(660, 0.09, 'sine', 0.22, 990);
    },
    /** Something finished building. */
    craft() {
      tone(330, 0.1, 'square', 0.14, 330);
      setTimeout(() => tone(495, 0.14, 'square', 0.14, 495), 90);
      setTimeout(() => tone(660, 0.18, 'square', 0.12, 660), 180);
    },
    /** Eating berries or a cooked meal. */
    eat() {
      tone(520, 0.07, 'sine', 0.2, 420);
      setTimeout(() => tone(420, 0.08, 'sine', 0.18, 340), 80);
    },
    /** The player is hurt. */
    hurt() {
      tone(180, 0.22, 'sawtooth', 0.28, 60);
    },
    /** A wolf growls somewhere in the dark. */
    growl() {
      tone(75, 0.7, 'sawtooth', 0.2, 48);
      tone(110, 0.55, 'sawtooth', 0.1, 70);
    },
    /** A wolf is driven off. */
    wolfDown() {
      tone(320, 0.25, 'sawtooth', 0.2, 90);
      noise(0.2, 0.3, 700);
    },
    /** A new day dawns. */
    dawn() {
      tone(392, 0.3, 'sine', 0.16, 392);
      setTimeout(() => tone(523, 0.35, 'sine', 0.16, 523), 140);
    },
    /** Campfire crackle, one soft pop. */
    firePop() {
      noise(0.05, 0.12, 1400);
    },
  };
}
