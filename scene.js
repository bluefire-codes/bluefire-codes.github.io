const root = document.documentElement;
const theme = document.querySelector('#theme');
const motion = document.querySelector('#motion');
const fire = document.querySelector('#fire').getContext('2d');
const sky = document.querySelector('#sky').getContext('2d');

function store(name, value) {
  try { localStorage.setItem(name, value); } catch { /* Private browsing */ }
}

function read(name) {
  try { return localStorage.getItem(name); } catch { return null; }
}

let light = read('theme') === 'light';
function setTheme() {
  root.classList.toggle('light', light);
  theme.title = light ? 'Switch to dark mode' : 'Switch to light mode';
  theme.setAttribute('aria-label', theme.title);
  drawSky(time);
}

theme.onclick = () => {
  light = !light;
  store('theme', light ? 'light' : 'dark');
  setTheme();
};

// Horizontal strips let the tongues of fire move on a coarse pixel grid.
function flame(t, color, x, height, radius, lean, phase) {
  fire.fillStyle = color;
  const length = height * (1 + .065 * Math.sin(t * 6 + phase) + .04 * Math.sin(t * 11 + phase));
  for (let row = 0; row <= length; row += 2) {
    const y = row / length;
    const curl = Math.sin(9 * y - t * 5 + phase) + .44 * Math.sin(14 * y - t * 7 + phase);
    const mid = x + y * (lean + curl * 5);
    const width = radius * Math.min(1, .5 + 3 * y) * (1 - y ** 1.25);
    const left = 2 * Math.round((mid - width) / 2);
    const right = 2 * Math.round((mid + width) / 2);
    fire.fillRect(left, 78 - row, Math.max(2, right - left), 2);
  }
}

function drawFire(t) {
  fire.clearRect(0, 0, 74, 80);
  for (const [size, color] of [[1, '#1359ff'], [.84, '#009bff'], [.64, '#00daff'], [.42, '#82faff'], [.25, '#f3ffff']]) {
    flame(t, color, 36 - 13 * size, 40 * size, 11 * size, -8 * size, 1);
    flame(t, color, 36 + 12 * size, 49 * size, 11 * size, 10 * size, 3);
    flame(t, color, 36, 68 * size, 16 * size, -4 * size, 0);
  }
}

const particles = Array.from({ length: 108 }, () => ({
  x: Math.random(), y: Math.random(), speed: .6 + Math.random(), phase: Math.random() * 6.28
}));

function drawSky(t) {
  sky.clearRect(0, 0, 640, 360);
  particles.forEach(({x, y, speed, phase}, i) => {
    sky.globalAlpha = .58 + .4 * Math.sin(t * speed + phase);
    if (i < 32) {
      if (light) return;
      const u = Math.floor(x * 640);
      const v = Math.floor(y * 122);
      if ((v < 42 && (u < 170 || u > 431)) || (v > 87 && u < 335)) return;
      sky.fillStyle = '#a0dcff';
      sky.fillRect(u, v, 1, 1);
      if (i % 4 === 0) {
        sky.fillRect(u - 2, v, 5, 1);
        sky.fillRect(u, v - 2, 1, 5);
      }
    } else if (i < 68) {
      const life = (t * .27 * speed + y) % 1;
      const u = 468 + (x - .5) * (45 + 25 * life) + 6 * Math.sin(t * 2 + phase);
      sky.globalAlpha = 1 - life ** 2;
      sky.fillStyle = i % 2 ? '#83ffff' : '#00cfff';
      sky.fillRect(Math.round(u), Math.round(255 - 111 * life), 2, life < .5 ? 3 : 2);
    } else {
      const u = Math.round(x * 640 + 8 * Math.cos(t * .5 + phase));
      const v = Math.round(223 + ((y * 120 - t * speed * 2) % 120 + 120) % 120);
      sky.fillStyle = light ? '#fcffb7' : '#59dfff';
      sky.fillRect(u, v, 1 + i % 2, 1 + i % 2);
      sky.globalAlpha *= .2;
      sky.fillRect(u - 1, v - 1, 4, 4);
    }
  });
}

let time = 0;
let timer;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let paused = read('motion') ? read('motion') === 'paused' : reducedMotion.matches;
function setMotion() {
  root.classList.toggle('paused', paused);
  motion.querySelector('span').textContent = paused ? 'Play scene' : 'Pause scene';
  clearInterval(timer);
  if (paused || document.hidden) return;
  timer = setInterval(() => {
    time += .08;
    drawFire(time);
    drawSky(time);
  }, 80);
}
motion.onclick = () => {
  paused = !paused;
  store('motion', paused ? 'paused' : 'playing');
  setMotion();
};
document.addEventListener('visibilitychange', setMotion);
reducedMotion.onchange = () => {
  paused = reducedMotion.matches;
  setMotion();
};
setTheme();
drawFire(time);
setMotion();
