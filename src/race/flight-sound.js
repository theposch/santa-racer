import { flightCues } from './flight-cues.js';
import { teamPose } from '../render/team-pose.js';
// The wind, runners and moving leather share one looping noise source.
const boundingGaits = new Set(['Launch', 'Stride', 'Boost']);

export function flightSound(ctx, master) {
  function channel(source, type, frequency, resonance, output = master) {
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = resonance;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(output);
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
  const pan = ctx.createStereoPanner?.();
  if (pan) pan.connect(master);
  const harness = channel(air, 'bandpass', 740, 3.8, pan ?? master);
  const cues = flightCues(ctx, master, noise, pan ?? master),
    pose = {};
  drive.start();
  harmonic.start();
  air.start();

  let nextMix = 0;
  const slew = (param, value, time = 0.1) => param.setTargetAtTime(value, ctx.currentTime, time);
  function frame(state) {
    const boost = !!state.boosting;
    const changed = cues.frame(state);
    if (!changed && ctx.currentTime < nextMix) return;
    nextMix = ctx.currentTime + 0.05;
    const speed = Math.min(1.4, Math.max(0, state.speed / 300));
    const corner = Math.min(1, Math.abs(state.bank || 0));
    const team = teamPose(state, 2, pose);
    const load = team.tension;
    const dive = Math.max(0, Math.min(1, -(state.climbRate ?? 0) / 18));
    const rein = state.steer ?? 0;
    const yawLag = Math.min(1, Math.abs((state.leadHeading ?? 0) - (state.heading ?? 0)) / 0.38);
    if (pan) slew(pan.pan, (team.tensionRight - team.tensionLeft) * 1.12, 0.055);
    // In the launch and bounding strides, the harness flutters twice with slightly
    // unequal pulses as shoulders gather and extend. Its quieter bed continues in a glide.
    const bounding = boundingGaits.has(team.gait);
    const phase = team.phase * Math.PI * 2;
    const gather = bounding
      ? Math.max(0, Math.cos(phase)) ** 3 + 0.51 * Math.max(0, Math.cos(phase - 2.8)) ** 4
      : 0;
    slew(harness.filter.frequency, 520 + load * 650 + yawLag * 270, 0.08);
    slew(
      harness.gain.gain,
      (0.014 + 0.032 * load + 0.055 * gather) * (load + Math.abs(rein) * 0.4 + yawLag * 0.48),
      0.045,
    );
    const tunedDrive = state.build?.drive && state.build.drive !== 'stock-drive';
    const rev = 48 + speed * 65 + (boost ? 14 : 0);
    slew(drive.frequency, rev, 0.075);
    slew(harmonic.frequency, rev * (tunedDrive ? 2.85 : 2.03), 0.08);
    slew(engine.gain.gain, 0.025 + 0.038 * speed + (boost ? 0.037 : 0));
    slew(engine.filter.frequency, 180 + 170 * speed + (boost ? 240 : 0));
    slew(whine.gain.gain, (tunedDrive ? 0.016 : 0.006) + speed * 0.011 + (boost ? 0.033 : 0));
    slew(wind.filter.frequency, 300 + 2100 * speed ** 1.5 + dive * 690 + (boost ? 850 : 0), 0.17);
    slew(wind.gain.gain, 0.03 + 0.125 * speed ** 1.35 + dive * 0.05 + (boost ? 0.095 : 0), 0.12);
    slew(runners.filter.frequency, 680 + speed * 1020 + corner * 250, 0.12);
    const tremor = 0.82 + 0.18 * Math.sin(ctx.currentTime * (14 + speed * 8));
    slew(runners.gain.gain, (0.017 + 0.04 * speed + 0.11 * corner * speed) * tremor, 0.06);
  }
  function idle() {
    cues.idle();
    nextMix = 0;
    for (const ch of [engine, whine, wind, runners, harness]) slew(ch.gain.gain, 0, 0.035);
  }
  return { frame, idle };
}
