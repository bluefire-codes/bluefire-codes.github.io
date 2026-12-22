const fullscreen = document.querySelector("#fullscreen");
if (document.fullscreenEnabled) {
  fullscreen.hidden = false;
  fullscreen.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      fullscreen.hidden = true;
    }
  });
  document.addEventListener("fullscreenchange", () => {
    const active = Boolean(document.fullscreenElement);
    fullscreen.setAttribute("aria-pressed", String(active));
    fullscreen.title = active ? "Exit fullscreen" : "Enter fullscreen";
  });
}

// Filtered, gently varying noise for water lapping at the lakeshore.
function lakesideSound() {
  const context = new AudioContext();
  const buffer = context.createBuffer(1, context.sampleRate * 6, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  const water = context.createBufferSource();
  water.buffer = buffer;
  water.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 620;
  const volume = context.createGain();
  volume.gain.value = 0.105;
  water.connect(filter).connect(volume).connect(context.destination);

  const wave = context.createOscillator();
  wave.frequency.value = 0.16;
  const depth = context.createGain();
  depth.gain.value = 340;
  wave.connect(depth).connect(filter.frequency);
  wave.start();
  water.start();
  return context;
}

const sound = document.querySelector("#sound");
if (window.AudioContext) {
  let audio;
  sound.hidden = false;
  sound.addEventListener("click", async () => {
    const playing = sound.getAttribute("aria-pressed") === "true";
    audio ??= lakesideSound();
    if (playing) await audio.suspend();
    else await audio.resume();
    sound.setAttribute("aria-pressed", String(!playing));
    sound.title = playing ? "Turn sound on" : "Turn sound off";
  });
}
