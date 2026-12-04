export function makeStageAudio(initialEnabled) {
  let context = null, engine = null, engineGain = null, master = null, filter = null;
  let enabled = initialEnabled, quiet = false, destroyed = false;
  let windGain, windFilter, activeCall;
  function stopNavigator() {
    if (activeCall && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    activeCall = null;
  }

  function wake() {
    if (!enabled || destroyed) return;
    try {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        context = new Audio();
        master = context.createGain();
        master.gain.value = quiet ? 0 : 0.5;
        master.connect(context.destination);
        engine = context.createOscillator();
        filter = context.createBiquadFilter();
        engineGain = context.createGain();
        engine.type = 'triangle';
        engine.frequency.value = 42;
        filter.type = 'lowpass';
        filter.frequency.value = 160;
        engineGain.gain.value = 0.025;
        engine.connect(filter).connect(engineGain).connect(master);
        engine.start();

        const noise = context.createBuffer(1,context.sampleRate * 2,context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        const wind = context.createBufferSource();
        wind.buffer = noise;
        wind.loop = true;
        windFilter = context.createBiquadFilter();
        windFilter.type = 'lowpass';
        windFilter.frequency.value = 380;
        windGain = context.createGain();
        windGain.gain.value = 0.025;
        wind.connect(windFilter).connect(windGain).connect(master);
        wind.start();
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
    } catch { /* Audio is optional when device output is unavailable. */ }
  }
  function updateMaster() {
    if (context && master) master.gain.setTargetAtTime(enabled && !quiet ? 0.5 : 0, context.currentTime, 0.025);
  }
  function note(frequency, duration = 0.12, delay = 0) {
    if (!context || !master || !enabled || quiet) return;
    const t = context.currentTime + delay;
    const osc = context.createOscillator(), gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.15, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(master);
    osc.start(t); osc.stop(t + duration + 0.02);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  }
  return {
    wake, note,
    setEnabled(value) { enabled = value; if (value) wake(); else stopNavigator(); updateMaster(); },
    pause(value) { quiet = value; if (quiet) stopNavigator(); updateMaster(); },
    frame(state) {
      if (!engine || !engineGain || !context || !enabled || quiet) return;
      const t = context.currentTime;
      engine.frequency.setTargetAtTime(36 + state.speed * 0.12 + (state.boosting ? 35 : 0), t, 0.1);
      engineGain.gain.setTargetAtTime(state.boosting ? 0.09 : 0.04, t, 0.12);
      if (windGain && windFilter) {
        windGain.gain.setTargetAtTime(Math.min(0.18,state.speed / 2000),t,0.25);
        windFilter.frequency.setTargetAtTime(200 + state.speed * 3.5,t,0.2);
      }
      filter.frequency.setTargetAtTime(state.boosting ? 450 : 145, t, 0.16);
    },
    navigator(text) {
      if (!enabled || quiet || destroyed || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
      const synth = window.speechSynthesis;
      const voice = synth.getVoices().find(v => v.localService && /^en-GB/i.test(v.lang)) ??
        synth.getVoices().find(v => v.localService && /^en/i.test(v.lang));
      if (!voice) return;
      stopNavigator();
      const call = new SpeechSynthesisUtterance(text);
      call.voice = voice; call.lang = voice.lang; call.rate = 1.08; call.volume = 0.68;
      activeCall = call;
      call.onend = call.onerror = () => { if (activeCall === call) activeCall = null; };
      synth.speak(call);
    },
    idle() {
      stopNavigator();
      if (windGain && context) windGain.gain.setTargetAtTime(0,context.currentTime,0.2);
      if (engineGain && context) engineGain.gain.setTargetAtTime(0,context.currentTime,0.2);
    },
    delivered() { note(660,0.12); note(990,0.22,0.10); },
    dispose() { destroyed = true; stopNavigator(); if (context) context.close().catch(() => {}); }
  };
}
