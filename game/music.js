// Original motifs in MIDI notes. Rests leave room for combat sounds.
const tracks = {
  day: {
    step: 0.27,
    bass: [48, 43, 45, 41],
    melody: [72, 76, 79, 0, 74, 0, 71, 67, 69, 72, 76, 81, 79, 0, 76, 72],
  },
  night: {
    step: 0.4,
    bass: [38, 39, 38, 32],
    melody: [
      0, 0, 74, 0, 75, 0, 0, 69, 0, 0, 0, 63, 0, 0, 0, 0, 0, 74, 0, 75, 0, 80, 0, 0, 0, 0, 68, 0,
      63, 62, 0, 0,
    ],
  },
  boss: {
    step: 0.155,
    bass: [38, 39, 34, 33],
    melody: [62, 69, 74, 69, 75, 69, 74, 0, 70, 65, 62, 65, 69, 73, 76, 73],
  },
};
export function soundtrack(context) {
  let bus, active, next, beat;
  function note(key, time, length, wave, gain, attack = 0.022) {
    const osc = context.createOscillator(),
      amp = context.createGain();
    osc.type = wave;
    osc.frequency.value = 440 * 2 ** ((key - 69) / 12);
    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(gain, time + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + length);
    osc.connect(amp).connect(bus);
    osc.start(time);
    osc.stop(time + length);
  }
  return (mode) => {
    const now = context.currentTime;
    if (active !== mode) {
      // Fade the previous track independently so a long drone cannot return after a pause.
      bus?.gain.setTargetAtTime(0, now, 0.025);
      active = mode;
      if (mode) {
        bus = context.createGain();
        bus.connect(context.destination);
      }
      beat = 0;
      next = now;
    }
    if (!mode) return;
    const { step, bass, melody } = tracks[mode];
    next = Math.max(next, now);
    while (next < now + 0.1) {
      if (mode === "night") {
        // A beating pair of low notes, a double pulse and distant bell echoes.
        if (beat % 8 === 0) {
          const low = bass[beat / 8];
          note(low, next, 5.6, "triangle", 0.078, 1.15);
          note(low + 0.17, next, 5.6, "sine", 0.06, 1.5);
        }
        if (beat % 4 === 0) {
          note(34, next, 0.36, "sine", 0.105);
          note(32, next + 0.23, 0.3, "sine", 0.065);
        }
        const bell = melody[beat];
        if (bell) {
          note(bell, next, 1.9, "sine", 0.042, 0.09);
          note(bell - 0.12, next + 0.55, 1.75, "sine", 0.017, 0.2);
        }
      } else {
        const low = bass[Math.floor(beat / 4)];
        if (beat % 4 === 0) note(low, next, step * 4, "triangle", 0.085);
        if (beat % 2 === 1) note(low + 19, next, step * 1.5, "sine", 0.035);
        if (melody[beat])
          note(melody[beat], next, step * 2.5, mode === "boss" ? "triangle" : "sine", 0.052);
        if (mode === "boss" && beat % 2 === 0) note(low - 12, next, 0.15, "sine", 0.13);
      }
      next += step;
      beat = (beat + 1) % melody.length;
    }
  };
}
