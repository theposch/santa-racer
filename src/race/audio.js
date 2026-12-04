import { flightSound } from './flight-sound.js';

export function makeStageAudio(initialEnabled) {
  let context = null,
    drive = null,
    master = null,
    suspendTimer = 0;
  const tones = new Set();
  let enabled = initialEnabled,
    quiet = false,
    destroyed = false;
  let activeCall;
  function stopNavigator() {
    if (activeCall && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    activeCall = null;
  }

  function wake() {
    if (!enabled || quiet || destroyed) return;
    clearTimeout(suspendTimer);
    try {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        context = new Audio();
        master = context.createGain();
        master.gain.value = quiet ? 0 : 0.5;
        master.connect(context.destination);
        drive = flightSound(context, master);
      }
      if (context.state === 'suspended' || context.state === 'interrupted')
        context.resume().catch(() => {});
    } catch {
      /* Audio is optional when device output is unavailable. */
    }
  }
  function updateMaster() {
    clearTimeout(suspendTimer);
    if (!context || !master || destroyed) return;
    const audible = enabled && !quiet;
    master.gain.setTargetAtTime(audible ? 0.5 : 0, context.currentTime, 0.012);
    if (!audible) {
      drive?.idle();
      for (const tone of tones) tone.stop();
      suspendTimer = setTimeout(() => {
        if ((!enabled || quiet) && !destroyed && context.state === 'running')
          context.suspend().catch(() => {});
      }, 65);
    } else wake();
  }
  function note(frequency, duration = 0.12, delay = 0) {
    if (!context || !master || !enabled || quiet || destroyed || context.state !== 'running') return;
    const t = context.currentTime + delay;
    const osc = context.createOscillator(),
      gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.15, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
    tones.add(osc);
    osc.onended = () => {
      tones.delete(osc);
      osc.disconnect();
      gain.disconnect();
    };
  }
  return {
    wake,
    note,
    setEnabled(value) {
      enabled = value;
      if (value) wake();
      else stopNavigator();
      updateMaster();
    },
    pause(value) {
      quiet = value;
      if (quiet) stopNavigator();
      updateMaster();
    },
    frame(state) {
      if (!destroyed && enabled && !quiet && context?.state === 'running') drive?.frame(state);
    },
    navigator(text) {
      if (!enabled || quiet || destroyed || !window.speechSynthesis || !window.SpeechSynthesisUtterance)
        return;
      const synth = window.speechSynthesis;
      const voice =
        synth.getVoices().find((v) => v.localService && /^en-GB/i.test(v.lang)) ??
        synth.getVoices().find((v) => v.localService && /^en/i.test(v.lang));
      if (!voice) return;
      stopNavigator();
      const call = new SpeechSynthesisUtterance(text);
      call.voice = voice;
      call.lang = voice.lang;
      call.rate = 1.08;
      call.volume = 0.68;
      activeCall = call;
      call.onend = call.onerror = () => {
        if (activeCall === call) activeCall = null;
      };
      synth.speak(call);
    },
    idle() {
      stopNavigator();
      drive?.idle();
    },
    delivered() {
      note(660, 0.12);
      note(990, 0.22, 0.1);
    },
    dispose() {
      if (destroyed) return;
      destroyed = true;
      clearTimeout(suspendTimer);
      stopNavigator();
      drive?.idle();
      for (const tone of tones) tone.stop();
      if (context) context.close().catch(() => {});
    },
  };
}
