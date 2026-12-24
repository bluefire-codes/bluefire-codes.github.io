import { W, H, WALK_SPEED, spells, distance } from "./world.js";

import { realmIndex, realms, outfits } from "./journey.js";
import { radii } from "./guardians.js";
import { weather } from "./weather.js";

const maps = ["clearing", "frost", "wood", "lava"].map((name) => {
  const img = new Image();
  img.src = name + ".png";
  return img;
});
export const ready = Promise.allSettled(maps.map((img) => img.decode()));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const flame = new Image();
flame.src = "../assets/flame.svg";

const sprites = {
  hero: [
    "      kkkkk    ",
    "    kkcccccckk ",
    "   kcwcccccbk  ",
    "  kcccbbbcccbk ",
    "  kcbkkkkkbbbk ",
    " kcbkddddddkbk ",
    " kbbkdwddwdkck ",
    " kbbkdcdddckbk ",
    "  kbbkddddkbk  ",
    "  kyyyyyyyyyk  ",
    " kyokbcccbkok  ",
    " kykbbyyybbkk  ",
    " kkcbbydybbck  ",
    " kbbbbbbbbbbbk ",
    "  kkkkdddkkkk  ",
    "    kk   kk    ",
  ],
  shade: [
    "  v       v  ",
    "  kv     vk  ",
    "  kkvvvvkkk  ",
    "  kvpppppvk  ",
    " kvvvvpppvvk ",
    " kvkkkkkkkvk ",
    "kvkkrrkkrrkvk",
    "kvkkkrkkrkkvk",
    " kvkkkkkkkvk ",
    " kvvkkpkkvvk ",
    "  kvvvvvvvk  ",
    " kkk  kk kkk ",
  ],
  bat: [
    "p             p",
    "vp   v   v   pv",
    "kvp  kvvvk  pvk",
    "kvvpvpppppvpvvk",
    " kvvkrrrrrkvvk ",
    "  kvkyrkrykvk  ",
    "   kkvkkkvkk   ",
    "     kvvvk     ",
    "      k k      ",
  ],
  brute: [
    " k         k ",
    " kvv  p  vvk ",
    " kvpppvpppvk ",
    "  kvvvvvvvk  ",
    " kvkkkkkkkvk ",
    " kkkrykkyrkk ",
    "vvkkkrkrkkkvv",
    "ppvvkkkkkvvpp",
    "vpppvvvvvpppv",
    "kvvvvprpvvvvk",
    "kkkvvvyvvvkkk",
    " kvkkvvvkkvk ",
    "  kkk   kkk  ",
  ],
  eater: [
    " k           k ",
    " kp         pk ",
    " kpp  kkk  ppk ",
    "  kppkwwwkppk  ",
    "k  kvpppppvk  k",
    "kpkkvvvvvvvkkpk",
    " kpvkkwwwkkvpk ",
    "  kkkwwpwwkkk  ",
    "  kvkkwwwkkvk  ",
    " kpvvkkkkkvvpk ",
    "kkppvvvvvvvppkk",
    "  kvkpppppkvk  ",
    " kpkkvvpvvkkpk ",
    " kk  kkvkk  kk ",
    "       k       ",
  ],
  crown: [
    "       w       ",
    "   w  wpw  w   ",
    "  wpw ppv wpw  ",
    "k  ppvpppvpp  k",
    "pw vpppppppv wp",
    "vpkvkkkkkkkvkpv",
    " pkkwppkppwkkp ",
    "wvpvkkpkpkkvpvw",
    "pvpvvkkkkkvvpvp",
    "vkppvvpwpvvppkv",
    "kpkkvwpvpwvkkpk",
    "kwk vpvvvpv kwk",
    " k  vvvkvvv  k ",
    "   wpvk kvpw   ",
    "   kk     kk   ",
  ],
  queen: [
    " p   p   p   p ",
    " kv  kp pk  vk ",
    "  kpkppwppkpk  ",
    "p  kvpppppvk  p",
    "kpvkvvkkkvvkvpk",
    " kvvkwkkkwkvvk ",
    "   kvkkwkkvk   ",
    " kpkkvpppvkkpk ",
    "pvvkvvkpkvvkvvp",
    " kkvppvwvppvkk ",
    "  kvpvvpvvpvk  ",
    " kvpvkvvvkvpvk ",
    "kpvkkvpppvkkvpk",
    " kk kvvkvvk kk ",
    "    kkk kkk    ",
  ],
  wyrm: [
    "k             k",
    "kp k       k pk",
    "kppkpk   kpkppk",
    "kppkpvkkkvpkppk",
    "kvvkvpppppvkvvk",
    "kvpkvkkkkkvkpvk",
    "kvvkpwykywpkvvk",
    "kpkkvpppppvkkpk",
    "kk  kpkkkpk  kk",
    "   kpvwwwvpk   ",
    "  kpvvyyyvvpk  ",
    "  kk kpoopk kk ",
    "   pk vvvk  pk ",
    "   kk  kvkkvk  ",
    "        kppk   ",
  ],
  tower: [
    "     w     ",
    "    wcw    ",
    "   wcccb   ",
    "  wcccbcb  ",
    "  cccbbcb  ",
    "   cbbcb   ",
    " y  bbb  y ",
    " kok b kok ",
    " kyyyyyyyk ",
    "  kssgsgk  ",
    "  ksgcgdk  ",
    " ksggcggdk ",
    "kssgggggddk",
    "kkkkkkkkkkk",
  ],
  star: [
    "     w     ",
    "     w     ",
    "    wlw    ",
    "    wlw    ",
    "  wwlllnn  ",
    "wwllwwlllnn",
    "  wnlllnn  ",
    "    nln    ",
    "    nln    ",
    "     n     ",
    "     n     ",
  ],
};
const palette = {
  k: "#0a0820",
  d: "#151335",
  b: "#3462d9",
  c: "#48eaff",
  w: "#fffce5",
  y: "#ffe670",
  o: "#e78133",
  v: "#492775",
  p: "#a053e4",
  r: "#ff4282",
  s: "#aec1ef",
  g: "#52508f",
};
const guardians = ["eater", "crown", "queen", "wyrm"];
sprites.fox = [
  "k             k",
  "kok  kkkkk  kok",
  "kooyyyyyyyyyook",
  " koyyywwwyyyok ",
  "  kyykwywkyyk  ",
  "  kwwwwkwwwwk  ",
  "   kwwwwwwwk   ",
  "    kkkkkkk    ",
  ...sprites.hero.slice(8),
];
sprites.owl = [
  "kk           kk",
  " kykkyyyyykkyk ",
  "  kyyyyyyyyyk  ",
  " kykkkyyykkkyk ",
  " kykwwkykwwkyk ",
  " kykwwkykwwkyk ",
  " kyykkyoykkyyk ",
  "  kyyyyyyyyyk  ",
  ...sprites.hero.slice(8),
];
const cache = new Map();
function sprite(ctx, id, x, y, size, color = "", flip = false, robe = null) {
  const key = id + color + (robe?.name ?? "");
  if (!cache.has(key)) {
    const rows = sprites[id],
      tile = document.createElement("canvas");
    tile.width = rows[0].length;
    tile.height = rows.length;
    const c = tile.getContext("2d");
    const colors = { ...palette, n: color, l: color };
    if (robe) Object.assign(colors, { y: color, c: robe.color, b: robe.base });
    else if (color && id !== "star") Object.assign(colors, { p: color, v: "#822755" });
    rows.forEach((row, j) =>
      Array.from(row).forEach((code, i) => {
        if (code === " ") return;
        c.fillStyle = colors[code];
        c.fillRect(i, j, 1, 1);
      }),
    );
    cache.set(key, tile);
  }
  const tile = cache.get(key);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(
    tile,
    (-tile.width * size) / 2,
    (-tile.height * size) / 2,
    tile.width * size,
    tile.height * size,
  );
  ctx.restore();
}

// The journal keeps the complete sprite. In play, draw the boots separately
// so the planted foot stays on the ground as the robe rises.
const skins = ["hero", "fox", "owl"];
for (const skin of skins) sprites[skin + "Body"] = sprites[skin].slice(0, -1);

function drawWalker(c, profile, p, time, walk) {
  const { phase, weight, flip, forward, vertical } = walk;
  const trim = outfits.skin[profile.skin].color;
  const motion = reduced.matches ? 0 : weight;
  const swing = Math.cos(phase) * weight;
  const lift = Math.sin(phase);
  const rise = reduced.matches
    ? 0
    : Math.round(Math.sin(time * 4) * (1 - weight) + motion * (1 + 3 * lift * lift));

  c.save();
  c.translate(Math.round(p.x), Math.round(p.y));
  if (flip) c.scale(-1, 1);
  if (p.invincible > 0) c.globalAlpha = 0.55;

  for (const side of [-1, 1]) {
    const x = Math.round(side * (7 + 6 * swing * forward));
    const y = 21 + Math.round(side * 4 * swing * vertical - 5 * weight * Math.max(0, -side * lift));
    c.fillStyle = palette.k;
    c.fillRect(x - 3, y - 12, 6, 12);
    c.fillRect(x - 3, y - 4, 8, 4);
    c.fillStyle = palette.o;
    c.fillRect(x - 2, y - 5, 5, 2);
  }

  // A trailing scarf and a small counter-swing on the star staff.
  if (motion > 0) {
    const length = Math.round(16 * motion);
    const flutter = Math.round(3 * Math.sin(phase * 2 - 0.7) * motion);
    c.fillStyle = palette.o;
    c.fillRect(-15 - length, 3 - rise + flutter, length, 5);
    c.fillStyle = trim;
    c.fillRect(-15 - Math.round(length * 0.7), 1 - rise, length, 5);
  }
  c.save();
  c.translate(24 + Math.round(4 * motion), -rise);
  c.rotate(-0.15 * motion * Math.cos(phase - 0.35));
  c.fillStyle = "#fff5a2";
  c.fillRect(-2, -15, 5, 32);
  sprite(c, "star", 0, -20, 1.6, "#ffb528");
  c.restore();
  sprite(
    c,
    skins[profile.skin] + "Body",
    Math.round(2 * motion * forward),
    -6 - rise,
    3,
    trim,
    false,
    outfits.robe[profile.robe],
  );
  c.restore();
}

function updateWalk(walk, p, time) {
  const dt = time - walk.time;
  if (dt <= 0) return;
  const dx = p.x - walk.x,
    dy = p.y - walk.y;
  const travel = Math.hypot(dx, dy);
  // Ignore dashes and teleports. Use simulation time so high-refresh displays
  // don't blend back to idle between physics updates.
  if (p.moving && p.rush <= 0 && travel > 0.001 && travel <= WALK_SPEED * dt + 0.001) {
    walk.phase = (walk.phase + (travel * Math.PI) / 48) % (2 * Math.PI);
    walk.weight = Math.min(1, walk.weight + dt * 12);
    walk.forward = Math.abs(dx) / travel;
    walk.vertical = dy / travel;
    if (Math.abs(dx) > 0.001) walk.flip = dx < 0;
  } else {
    walk.weight = Math.max(0, walk.weight - dt * 10);
    if (!walk.weight) {
      walk.phase = 0;
      const facing = Math.cos(p.rush > 0 ? p.heading : p.angle);
      if (Math.abs(facing) > 0.001) walk.flip = facing < 0;
    }
  }
  walk.x = p.x;
  walk.y = p.y;
  walk.time = time;
}

export function drawMage(ctx, profile, x, y, size, flip = false) {
  sprite(
    ctx,
    skins[profile.skin],
    x,
    y,
    size,
    outfits.skin[profile.skin].color,
    flip,
    outfits.robe[profile.robe],
  );
}
export function createRenderer(canvas) {
  const c = canvas.getContext("2d");
  let width, height, scale, ox, oy;
  let shake = 0;
  let walk;
  const particles = [],
    labels = [];
  const glows = new Map();
  function glow(x, y, r, color) {
    if (!glows.has(color)) {
      const tile = document.createElement("canvas");
      tile.width = tile.height = 128;
      const g = tile.getContext("2d"),
        grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, color + "ac");
      grad.addColorStop(0.4, color + "44");
      grad.addColorStop(1, color + "00");
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      glows.set(color, tile);
    }
    c.drawImage(glows.get(color), x - r, y - r, 2 * r, 2 * r);
  }
  function ring(x, y, r, color, line = 2) {
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.strokeStyle = color;
    c.lineWidth = line;
    c.stroke();
  }
  function shadow(x, y, r) {
    c.beginPath();
    c.ellipse(x, y, r, r * 0.38, 0, 0, Math.PI * 2);
    c.fillStyle = "#00061ba8";
    c.fill();
  }
  function meter(e, y, color, width = 44) {
    c.fillStyle = "#0a102b";
    c.fillRect(e.x - width / 2 - 2, y - 2, width + 4, 9);
    c.fillStyle = color;
    c.fillRect(e.x - width / 2, y, (width * e.hp) / (e.max || 100), 5);
  }
  function effects(event) {
    const { x, y, color, type, text } = event;
    if (type === "award") return;
    if (!reduced.matches && (type === "hit" || type === "impact")) shake = type === "hit" ? 7 : 4;
    if (text && type !== "hint") labels.push({ x, y: y - 33, text, color, life: 1 });
    if (
      type === "impact" ||
      type === "kill" ||
      type === "cast" ||
      type === "heal" ||
      type === "dash"
    )
      particles.push({ x, y, color, life: 0.55, ring: true });
    if (type === "shot" || type === "hint") return;
    for (let i = 0; i < (type === "trail" ? 2 : type === "spark" ? 5 : 18); i++) {
      const a = Math.random() * 6.28,
        s = 40 + Math.random() * 110;
      particles.push({
        x,
        y,
        color,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: Math.random() * 0.35 + 0.12,
      });
    }
  }
  function render(g, dt) {
    const p = g.player,
      t = g.time,
      f = g.fire;
    const region = realmIndex(g.day);
    const map = maps[region].naturalWidth ? maps[region] : maps[0];
    const magic = outfits.magic[g.profile.magic].color;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio, 2);
    if (
      canvas.width !== Math.round(width * ratio) ||
      canvas.height !== Math.round(height * ratio)
    ) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    scale = Math.max(Math.min(width / W, height / H), Math.min(height / 890, width / 445));
    const offset = (size, total, at) =>
      size >= total * scale
        ? (size - total * scale) / 2
        : Math.max(size - total * scale, Math.min(0, size / 2 - at * scale));
    ox = offset(width, W, p.x);
    oy = offset(height, H, p.y);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.fillStyle = "#050d20";
    c.fillRect(0, 0, width, height);
    // Extend the forest into any unused space without stretching gameplay.
    if (map.naturalWidth && (ox > 0 || oy > 0)) {
      c.drawImage(map, 0, 0, width, height);
      c.fillStyle = "#03081ad9";
      c.fillRect(0, 0, width, height);
    }
    shake = Math.max(0, shake - dt * 28);
    c.translate(ox + shake * Math.sin(t * 105), oy + shake * Math.cos(t * 133));
    c.scale(scale, scale);
    if (map.naturalWidth) c.drawImage(map, 0, 0, W, H);
    c.imageSmoothingEnabled = false;
    c.fillStyle = g.night ? "#07043168" : "#56958a15";
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 55; i++) {
      c.fillStyle = i % 3 ? "#8cfff3" : "#fff9ab";
      c.globalAlpha = 0.42 + 0.38 * Math.sin(t * 1.9 + i);
      c.fillRect(
        ((i * 193) % W) + Math.sin(i + t) * 6,
        ((i * i * 77) % H) + Math.cos(i + t) * 8,
        3,
        3,
      );
    }
    c.globalAlpha = 1;
    weather(c, t, region, reduced.matches);
    for (const h of g.hazards) {
      const { x, y, type, life } = h;
      const color = realms[region].color;
      const r = radii[type];
      if (type === "orb") {
        glow(x, y, 40, color);
        ring(x, y, 12, color, 5);
        c.fillStyle = "#fff";
        c.fillRect(x - 4, y - 4, 8, 8);
      } else if (type === "ice") {
        c.fillStyle = color + "55";
        c.fillRect(x - r, 0, r * 2, H);
        c.fillRect(0, y - r, W, r * 2);
        c.fillStyle = "#dcffff";
        for (const edge of [-1, 1]) {
          c.fillRect(x + (edge * r * life) / 1.6, 0, 3, H);
          c.fillRect(0, y + (edge * r * life) / 1.6, W, 3);
        }
      } else {
        c.fillStyle = color + "45";
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
        ring(x, y, r, color, 4);
        ring(x, y, r * Math.min(1, life / 1.4), "#ffedca", 2);
        if (type === "thorn")
          for (let j = 0; j < 12; j++) {
            const a = (j * Math.PI) / 6;
            c.fillStyle = color;
            c.fillRect(x + r * Math.cos(a) - 4, y + r * Math.sin(a) - 4, 8, 8);
          }
      }
    }
    for (const s of g.stars) {
      const color = spells[s.kind][1],
        bob = Math.sin(t * 3 + s.x) * 4;
      const x = s.x;
      if (s.fall > 0) {
        ring(x, s.y, 15 + 20 * s.fall, color);
        const h = s.fall * 530;
        glow(x + h * 0.45, s.y - h, 60, color);
        sprite(c, "star", x + h * 0.45, s.y - h, 3, color);
      } else {
        shadow(x, s.y + 15, 12);
        glow(x, s.y + bob, 41, color);
        sprite(c, "star", x, s.y + bob, 3, color);
      }
    }
    for (const m of g.meteors) {
      c.fillStyle = "#fc263846";
      c.beginPath();
      c.arc(m.x, m.y, 87, 0, Math.PI * 2);
      c.fill();
      ring(m.x, m.y, 87, "#ff4d4d", 4);
      ring(m.x, m.y, (87 * m.life) / 1.65, "#ffb367", 3);
      const dy = m.life * 320;
      glow(m.x + dy * 0.27, m.y - dy, 58, "#ff3a24");
      sprite(c, "star", m.x + dy * 0.27, m.y - dy, 4, "#ff5616");
    }
    if (g.vortex > 0) {
      const { x, y } = g.center;
      glow(x, y, 250, "#7632ff");
      for (let i = 0; i < 6; i++) ring(x, y, 22 + ((i * 30 + g.vortex * 100) % 180), "#cfa9ff80");
      c.fillStyle = "#100630";
      c.beginPath();
      c.arc(x, y, 27, 0, 7);
      c.fill();
    }
    glow(f.x, f.y, 175 + Math.sin(t * 6) * 10, "#009aff");
    ring(f.x, f.y, 92, "#61ecff88");
    shadow(f.x, f.y + 19, 45);
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI) / 7,
        x = f.x + Math.cos(a) * 34,
        y = f.y + 15 + Math.sin(a) * 12;
      c.fillStyle = "#122440";
      c.fillRect(x - 9, y - 5, 17, 13);
      c.fillStyle = "#5d90ad";
      c.fillRect(x - 8, y - 6, 14, 8);
      c.fillStyle = "#a0f6ff";
      c.fillRect(x - 6, y - 6, 10, 3);
    }
    const tall = 72 + 4 * Math.sin(t * 11) + 3 * Math.sin(t * 19);
    if (flame.naturalWidth) c.drawImage(flame, 610, f.y + 18 - tall, 60, tall);
    for (let i = 0; i < 14; i++) {
      const h = (i * 37 + t * 74) % 100;
      c.fillStyle = i % 2 ? "#4feaff" : "#fff";
      c.fillRect(640 + Math.cos(i + h * 0.05) * 23, f.y - h, 3, 4);
    }
    if (f.hp < 100) meter(f, f.y + 40, "#47e8ff", 70);
    for (const tower of g.towers) {
      shadow(tower.x, tower.y + 14, 22);
      glow(tower.x, tower.y - 15, 48, "#24c7ff");
      sprite(c, "tower", tower.x, tower.y - 7, 3);
      meter(tower, tower.y - 36, tower.hp <= 30 ? "#ff9461" : "#5deaff", 38);
    }
    for (const e of g.enemies) {
      const boss = e.kind === "boss";
      const bob = Math.sin(t * (e.kind === "bat" ? 14 : 6) + e.x * 0.02) * 3;
      shadow(e.x, e.y + e.radius, e.radius);
      if (e.warmup > 0) {
        ring(e.x, e.y, e.radius * (1 + e.warmup), "#fb6999");
        c.globalAlpha = 0.65;
      }
      glow(e.x, e.y, e.radius * 2.2, e.frozen > 0 ? "#56eaff" : "#950e78");
      if (e.flash > 0) c.filter = "brightness(3)";
      sprite(
        c,
        boss ? guardians[region] : e.kind,
        e.x,
        e.y + bob,
        boss ? 7 : e.kind === "brute" ? 4 : 3,
        boss ? realms[region].color : "",
      );
      c.filter = "none";
      c.globalAlpha = 1;
      if (e.frozen > 0) ring(e.x, e.y, e.radius + 8, "#a1faff", 4);
      if (e.hp < e.max || boss) meter(e, e.y - e.radius - 13, "#ff508d", boss ? 105 : 40);
    }
    shadow(p.x, p.y + 20, 22);
    glow(p.x, p.y, 50, magic);
    if (g.profile.magic)
      for (let i = 0; i < 4; i++) {
        const a = t * 2 + (i * Math.PI) / 2;
        const x = p.x + Math.cos(a) * 34,
          y = p.y + Math.sin(a) * 28;
        glow(x, y, 14, magic);
        if (g.profile.magic === 1) sprite(c, "star", x, y, 0.9, magic);
        else ring(x, y, 4, magic, 3);
      }
    walk ??= {
      x: p.x,
      y: p.y,
      time: t,
      phase: 0,
      weight: 0,
      flip: Math.cos(p.angle) < 0,
      forward: 0,
      vertical: 0,
    };
    updateWalk(walk, p, t);
    drawWalker(c, g.profile, p, t, walk);
    if (g.shield > 0) {
      ring(p.x, p.y, 41, "#b9f9ff", 3);
      ring(f.x, f.y, 73, "#b9f9ff", 3);
    }
    for (const b of g.bolts) {
      glow(b.x, b.y, 30, b.sentry ? "#bd79ff" : magic);
      for (let i = 3; i >= 0; i--) {
        c.fillStyle = i ? (b.sentry ? "#ce9dff" : magic) : "#fff";
        c.fillRect(b.x - 5 - b.vx * i * 0.009, b.y - 5 - b.vy * i * 0.009, 10 - 2 * i, 10 - 2 * i);
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const a = particles[i];
      a.life -= dt;
      if (a.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      c.globalAlpha = Math.min(1, a.life * 3);
      if (a.ring) ring(a.x, a.y, 20 + (0.55 - a.life) * 290, a.color, 4);
      else {
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.vy += dt * 190;
        c.fillStyle = a.color;
        c.fillRect(a.x, a.y, 5, 5);
      }
    }
    c.textAlign = "center";
    c.font = '26px "Jersey 10", monospace';
    for (let i = labels.length - 1; i >= 0; i--) {
      const l = labels[i];
      l.life -= dt;
      if (l.life <= 0) {
        labels.splice(i, 1);
        continue;
      }
      l.y -= dt * 44;
      c.globalAlpha = Math.min(1, l.life * 3);
      c.strokeStyle = "#050721";
      c.lineWidth = 4;
      c.strokeText(l.text, l.x, l.y);
      c.fillStyle = l.color;
      c.fillText(l.text, l.x, l.y);
    }
    c.globalAlpha = 1;
    // Mark the flame when the camera follows a player off center.
    const fx = f.x * scale + ox,
      fy = f.y * scale + oy;
    for (const e of g.enemies) {
      const x = e.x * scale + ox,
        y = e.y * scale + oy;
      if (x >= 0 && x <= width && y >= 0 && y <= height) continue;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.save();
      c.translate(Math.min(width - 14, Math.max(14, x)), Math.min(height - 85, Math.max(76, y)));
      c.rotate(Math.atan2(y - height / 2, x - width / 2));
      c.fillStyle = e.hunt ? "#ffb65c" : "#ff5986";
      c.beginPath();
      c.moveTo(7, 0);
      c.lineTo(-6, -6);
      c.lineTo(-6, 6);
      c.closePath();
      c.fill();
      c.restore();
    }
    if ((fx < 25 || fx > width - 25 || fy < 60 || fy > height - 80) && distance(p, f) > 110) {
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.drawImage(
        flame,
        Math.min(width - 30, Math.max(6, fx - 12)),
        Math.min(height - 110, Math.max(60, fy - 14)),
        24,
        28,
      );
    }
  }
  return {
    render,
    effects,
    point: (x, y) => ({ x: (x - ox) / scale, y: (y - oy) / scale }),
    reset() {
      walk = null;
      shake = 0;
      particles.length = labels.length = 0;
    },
  };
}
