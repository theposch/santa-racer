// The steady sound uses two oscillators and a single loop of air noise. Its two
// filtered bands separate the broad wind from the narrower vibration of the runners.
export function flightSound(ctx, master) {
  function channel(source, type, frequency, resonance) {
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = resonance;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(master);
    return { filter, gain };
  }
  const drive = ctx.createOscillator();
  drive.type = 'triangle';
  const engine = channel(drive, 'lowpass', 245, 0.55);
  const harmonic = ctx.createOscillator();
  harmonic.type = 'sine';
  const whine = channel(harmonic, 'lowpass', 900, 0.55);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const air = ctx.createBufferSource();
  air.buffer = noise;
  air.loop = true;
  const wind = channel(air, 'lowpass', 320, 0.6);
  const runners = channel(air, 'bandpass', 940, 2.9);
  drive.start();
  harmonic.start();
  air.start();

  const voices = new Set();
  let priorBoost = false,
    nextMix = 0;
  function burst(ignite) {
    const t = ctx.currentTime;
    // A pressure crack and short descending turbine tone make ignition legible
    // on phone speakers; a narrower, softer hiss marks the end of the burn.
    const puff = ctx.createBufferSource(),
      sweep = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    puff.buffer = noise;
    sweep.type = 'bandpass';
    sweep.Q.value = ignite ? 1.1 : 2.1;
    sweep.frequency.setValueAtTime(ignite ? 520 : 2300, t);
    sweep.frequency.exponentialRampToValueAtTime(ignite ? 3700 : 610, t + (ignite ? 0.16 : 0.24));
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(ignite ? 0.51 : 0.22, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (ignite ? 0.24 : 0.3));
    puff.connect(sweep).connect(gain).connect(master);
    voices.add(puff);
    puff.onended = () => {
      voices.delete(puff);
      puff.disconnect();
      sweep.disconnect();
      gain.disconnect();
    };
    puff.start(t);
    puff.stop(t + 0.32);
    if (!ignite) return;
    const knock = ctx.createOscillator(),
      level = ctx.createGain();
    knock.type = 'triangle';
    knock.frequency.setValueAtTime(212, t);
    knock.frequency.exponentialRampToValueAtTime(66, t + 0.17);
    level.gain.setValueAtTime(0.0001, t);
    level.gain.exponentialRampToValueAtTime(0.23, t + 0.008);
    level.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    knock.connect(level).connect(master);
    voices.add(knock);
    knock.onended = () => {
      voices.delete(knock);
      knock.disconnect();
      level.disconnect();
    };
    knock.start(t);
    knock.stop(t + 0.22);
  }
  const slew = (param, value, time = 0.1) => param.setTargetAtTime(value, ctx.currentTime, time);
  function frame(state) {
    const boost = !!state.boosting;
    const changed = priorBoost !== null && boost !== priorBoost;
    if (changed) burst(boost);
    priorBoost = boost;
    if (!changed && ctx.currentTime < nextMix) return;
    nextMix = ctx.currentTime + 0.05;
    const speed = Math.min(1.4, Math.max(0, state.speed / 300));
    const corner = Math.min(1, Math.abs(state.bank || 0));
    const tunedDrive = state.build?.drive && state.build.drive !== 'stock-drive';
    const rev = 48 + speed * 65 + (boost ? 14 : 0);
    slew(drive.frequency, rev, 0.075);
    slew(harmonic.frequency, rev * (tunedDrive ? 2.85 : 2.03), 0.08);
    slew(engine.gain.gain, 0.025 + 0.038 * speed + (boost ? 0.037 : 0));
    slew(engine.filter.frequency, 180 + 170 * speed + (boost ? 240 : 0));
    slew(whine.gain.gain, (tunedDrive ? 0.016 : 0.006) + speed * 0.011 + (boost ? 0.033 : 0));
    slew(wind.filter.frequency, 300 + 2100 * speed ** 1.5 + (boost ? 850 : 0), 0.17);
    slew(wind.gain.gain, 0.03 + 0.125 * speed ** 1.35 + (boost ? 0.095 : 0), 0.12);
    slew(runners.filter.frequency, 680 + speed * 1020 + corner * 250, 0.12);
    const tremor = 0.82 + 0.18 * Math.sin(ctx.currentTime * (14 + speed * 8));
    slew(runners.gain.gain, (0.017 + 0.04 * speed + 0.11 * corner * speed) * tremor, 0.06);
  }
  function idle() {
    priorBoost = null;
    nextMix = 0;
    for (const source of voices) source.stop();
    for (const ch of [engine, whine, wind, runners]) slew(ch.gain.gain, 0, 0.035);
  }
  return { frame, idle };
}
