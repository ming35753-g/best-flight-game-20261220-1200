// audio.js — every sound is synthesised with WebAudio: a puttering radial
// engine, wind over the canopy, gate chimes, a stall horn and the thud of a
// bad arrival. No audio files, so the game plays offline from its own folder.

export function createAudio() {
  let ctx = null;
  let engineOsc = null, engineGain = null, windGain = null, windFilter = null;
  let muted = false;

  function ensureStarted() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();

    // Engine: two detuned saws through a low-pass, pitch follows throttle.
    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    const sub = ctx.createOscillator();
    sub.type = "square";
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    sub.connect(engineFilter);
    engineFilter.connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    sub.start();
    engineOsc._sub = sub;

    // Wind: looped filtered noise, loudness follows airspeed.
    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buffer;
    noise.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 700;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
  }

  function update(state) {
    if (!ctx || muted) return;
    const flying = state.phase === "flying";
    const t = ctx.currentTime;
    const rpm = flying ? 46 + state.throttle * 88 : 0;
    engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    engineOsc._sub.frequency.setTargetAtTime(rpm * 0.5 + 2, t, 0.08);
    engineGain.gain.setTargetAtTime(flying ? 0.028 + state.throttle * 0.05 : 0, t, 0.12);
    windGain.gain.setTargetAtTime(flying ? Math.min(0.09, state.speed / 1600) : 0, t, 0.2);
    windFilter.frequency.setTargetAtTime(420 + state.speed * 6, t, 0.2);
  }

  function tone(freq, dur, type = "sine", gain = 0.12, when = 0) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const start = ctx.currentTime + when;
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  return {
    start: ensureStarted,
    update,
    gateChime(combo) {
      tone(880, 0.22, "sine", 0.14);
      tone(1318, 0.3, "sine", 0.12, 0.07);
      if (combo >= 3) tone(1760, 0.36, "sine", 0.1, 0.14);
    },
    warningBeep() { tone(1180, 0.12, "square", 0.045); },
    touchdown() { tone(96, 0.35, "sine", 0.22); tone(64, 0.5, "sine", 0.18, 0.05); },
    crash() {
      tone(58, 0.8, "sawtooth", 0.2);
      tone(41, 1.1, "triangle", 0.24, 0.06);
    },
    toggleMute() {
      muted = !muted;
      if (muted && ctx) {
        engineGain.gain.value = 0;
        windGain.gain.value = 0;
      }
      return muted;
    },
    get muted() { return muted; },
  };
}
