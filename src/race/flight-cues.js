// Frequency sweeps use the same pressure-noise buffer as the continuous wind.
// Each cue is a transient with a bounded lifetime. The lines and leather never tick on a timer.
const sounds = {
  ignition: { from: 520, to: 3700, peak: 0.51, attack: 0.012, length: 0.24, q: 1.1 },
  vent: { from: 2300, to: 610, peak: 0.22, attack: 0.012, length: 0.3, q: 2.1 },
  takeUp: { from: 540, to: 1180, peak: 0.18, attack: 0.025, length: 0.115, q: 3.8 },
  settle: { from: 1750, to: 690, peak: 0.15, attack: 0.006, length: 0.105, q: 5.0 },
  flyby: { from: 3200, to: 1250, peak: 0.27, attack: 0.045, length: 0.24, q: 2.4 },
  graze: { from: 1900, to: 400, peak: 0.4, attack: 0.005, length: 0.19, q: 0.82 },
};

export function flightCues(ctx, master, noise, traceBus) {
  const voices = new Set();
  let previousBoost = false,
    heldSide = 0,
    lastLine = null,
    lastLineTime = -1;
  let resume = false,
    lastRein = -Infinity;
  function voice(source, via, envelope, attack, peak, length, output) {
    const t = ctx.currentTime;
    envelope.gain.setValueAtTime(0.0001, t);
    envelope.gain.exponentialRampToValueAtTime(peak, t + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + length);
    if (via) source.connect(via).connect(envelope);
    else source.connect(envelope);
    envelope.connect(output);
    voices.add(source);
    source.onended = () => {
      voices.delete(source);
      source.disconnect();
      via?.disconnect();
      envelope.disconnect();
    };
    source.start(t);
    source.stop(t + length + 0.015);
  }
  function puff(name, strength = 1, output = master) {
    const spec = sounds[name],
      t = ctx.currentTime;
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.Q.value = spec.q;
    filter.frequency.setValueAtTime(spec.from, t);
    filter.frequency.exponentialRampToValueAtTime(spec.to, t + spec.length * 0.88);
    voice(source, filter, ctx.createGain(), spec.attack, spec.peak * strength, spec.length, output);
  }
  function tap(from, to, peak, length) {
    const tone = ctx.createOscillator();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(from, ctx.currentTime);
    tone.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + length * 0.86);
    voice(tone, null, ctx.createGain(), 0.007, peak, length, master);
  }
  function frame(state) {
    const boost = !!state.boosting,
      stick = state.steer ?? 0;
    const side = Math.abs(stick) > 0.24 ? Math.sign(stick) : Math.abs(stick) < 0.1 ? 0 : heldSide;
    const line = state.lastFlightLine;
    let changed = false;
    if (!resume) {
      if (boost !== previousBoost) {
        puff(boost ? 'ignition' : 'vent');
        if (boost) tap(212, 66, 0.23, 0.2);
        changed = true;
      }
      if (line && (line.id !== lastLine || line.time !== lastLineTime)) {
        if (line.result === 'fast') puff('flyby');
        if (line.result === 'graze') {
          puff('graze');
          tap(119, 48, 0.18, 0.105);
        }
      }
      if (side !== heldSide && ctx.currentTime - lastRein > 0.075) {
        const strength = 0.65 + 0.35 * Math.min(1, Math.abs(state.towLoad ?? 0.5));
        puff(side === 0 ? 'settle' : 'takeUp', strength, traceBus);
        lastRein = ctx.currentTime;
        changed = true;
      }
    }
    previousBoost = boost;
    heldSide = side;
    resume = false;
    lastLine = line?.id ?? null;
    lastLineTime = line?.time ?? -1;
    return changed;
  }
  function idle() {
    resume = true;
    heldSide = 0;
    previousBoost = false;
    lastRein = -Infinity;
    for (const source of voices) source.stop();
  }
  return { frame, idle };
}
