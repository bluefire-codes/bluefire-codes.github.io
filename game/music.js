// Original 16-step motifs in MIDI notes. Rests leave room for combat sounds.
const tracks = {
  day: {
    step: 0.27,
    bass: [48, 43, 45, 41],
    melody: [72, 76, 79, 0, 74, 0, 71, 67, 69, 72, 76, 81, 79, 0, 76, 72],
  },
  night: {
    step: 0.35,
    bass: [45, 41, 38, 40],
    melody: [69, 0, 76, 0, 72, 69, 0, 64, 65, 0, 69, 72, 71, 0, 68, 0],
  },
  boss: {
    step: 0.155,
    bass: [38, 39, 34, 33],
    melody: [62, 69, 74, 69, 75, 69, 74, 0, 70, 65, 62, 65, 69, 73, 76, 73],
  },
};
export function soundtrack(context) {
  const bus = context.createGain();
  bus.connect(context.destination);
  let active, next, beat;
  function note(key, time, length, wave, gain) {
    const osc = context.createOscillator(),
      amp = context.createGain();
    osc.type = wave;
    osc.frequency.value = 440 * 2 ** ((key - 69) / 12);
    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(gain, time + 0.022);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + length);
    osc.connect(amp).connect(bus);
    osc.start(time);
    osc.stop(time + length);
  }
  return (mode) => {
    const now = context.currentTime;
    if (active !== mode) {
      active = mode;
      bus.gain.setTargetAtTime(mode ? 1 : 0, now, 0.035);
      beat = 0;
      next = now;
    }
    if (!mode) return;
    const { step, bass, melody } = tracks[mode];
    next = Math.max(next, now);
    while (next < now + 0.1) {
      const low = bass[Math.floor(beat / 4)];
      if (beat % 4 === 0) note(low, next, step * 4, "triangle", 0.085);
      if (beat % 2 === 1) note(low + 19, next, step * 1.5, "sine", 0.035);
      if (melody[beat])
        note(melody[beat], next, step * 2.5, mode === "boss" ? "triangle" : "sine", 0.052);
      if (mode === "boss" && beat % 2 === 0) note(low - 12, next, 0.15, "sine", 0.13);
      next += step;
      beat = (beat + 1) % 16;
    }
  };
}
