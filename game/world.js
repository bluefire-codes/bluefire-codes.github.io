import { attack, advanceHazards } from "./guardians.js";
import { record, makeProfile, realmIndex, realms } from "./journey.js";
// All gameplay uses world coordinates and seconds. No DOM, input devices or rendering.
export const W = 1280,
  H = 800;
export const WALK_SPEED = 218;
export const spells = [
  ["Frost", "#59caff", "Freeze every shadow for 5s."],
  ["Nova", "#ff6859", "Blast enemies around you and the flame."],
  ["Solar", "#ffcb48", "Restore 40 health and 15 fire."],
  ["Blink", "#c389ff", "Return to the flame and stun nearby enemies."],
  ["Ward", "#eeffff", "Protect yourself, the flame and sentries for 8s."],
  ["Void", "#ac71ff", "Pull shadows into a damaging vortex for 6s."],
];
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const direction = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
function nearest(origin, list, range) {
  let target;
  for (const item of list) {
    const d = distance(origin, item);
    if (d < range && item.hp > 0) {
      target = item;
      range = d;
    }
  }
  return target;
}

export class World {
  constructor(random = Math.random, profile = makeProfile()) {
    this.random = random;
    this.profile = profile;
    this.hazards = [];
    this.player = { x: 640, y: 475, rush: 0, hp: 100, angle: 0, shot: 0, dash: 0, invincible: 0 };
    this.fire = { x: 640, y: 390, hp: 100 };
    this.day = 1 + profile.start * 5;
    this.night = false;
    this.time = 0;
    this.left = 120;
    this.shards = 2 + profile.start * 3;
    this.kills = this.score = this.survived = 0;
    this.level = 1 + profile.start * 3;
    this.stars = [];
    this.meteors = [];
    this.enemies = [];
    this.bolts = [];
    this.towers = [];
    this.events = [];
    this.charges = [1, 0, 0, 0, 0, 0];
    this.selected = 0;
    this.shield = this.vortex = 0;
    this.spawn = 6;
    this.drop = 2;
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      this.star(640 + Math.cos(angle) * (i % 2 ? 255 : 420), 390 + Math.sin(angle) * 205, i % 6, 0);
    }
  }
  emit(type, at, color, text = "") {
    this.events.push({ type, x: at.x, y: at.y, color, text });
  }
  hint(text) {
    this.emit("hint", this.player, "#fff", text);
  }
  star(x, y, kind, fall = 1.1) {
    this.stars.push({ x, y, kind, fall });
  }
  wave(boss = false) {
    const r = this.random;
    const side = Math.floor(r() * 4);
    const x = side < 2 ? (side ? W - 44 : 44) : 110 + r() * (W - 220);
    const y = side >= 2 ? (side === 2 ? 74 : H - 74) : 110 + r() * (H - 220);
    const roll = r();
    const kind = boss
      ? "boss"
      : roll < 0.28
        ? "bat"
        : roll > 0.81 && this.night
          ? "brute"
          : "shade";
    const [health, speed, radius, damage] = {
      boss: [1600, 22, 42, 15],
      bat: [22, 94, 15, 6],
      brute: [112, 33, 26, 11],
      shade: [40, 55, 18, 7],
    }[kind];
    // Slow the ramp after the glade so later guardians remain beatable at level 12.
    const hp = health * (1 + 0.17 * Math.min(4, this.day - 1) + 0.035 * Math.max(0, this.day - 5));
    this.enemies.push({
      x,
      y,
      kind,
      hp,
      max: hp,
      radius,
      damage,
      speed: speed * (1 + Math.min(0.6, 0.045 * (this.day - 1))),
      attack: 0,
      flash: 0,
      frozen: 0,
      warmup: 1,
      pulse: 4,
      hunt: kind === "bat" || (kind === "shade" && r() < 0.42),
    });
  }
  dusk() {
    if (this.night || this.over) return;
    this.night = true;
    this.left = 180;
    this.meteorTimer = 9;
    this.spawn = 1;
    for (let i = 0; i < 3; i++) this.wave();
    if (this.day % 5 === 0) this.wave(true);
    this.hint(
      this.day % 5 === 0
        ? realms[realmIndex(this.day)].boss + " • " + realms[realmIndex(this.day)].attack
        : "Night " + this.day + " • Protect the flame",
    );
  }
  dawn() {
    this.survived++;
    this.hazards = [];
    record(this, "nights");
    this.score += 500;
    this.night = false;
    this.left = 120;
    this.spawn = 8;
    this.day++;
    this.player.hp = Math.min(100, this.player.hp + 35);
    this.fire.hp = Math.min(100, this.fire.hp + 20);
    this.shards += 3;
    for (const e of this.enemies) this.emit("spark", e, "#ececff");
    this.meteors = [];
    this.enemies = [];
    const realm = realmIndex(this.day);
    if (realm > this.profile.highest) {
      this.profile.highest = realm;
      this.emit("award", this.player, realms[realm].color, "Unlocked • " + realms[realm].name);
    }
    this.hint("Dawn in " + realms[realm].name + " • +3 shards and restored health");
  }
  act(action, input = {}) {
    if (this.over) return;
    const p = this.player;
    if (action === "night") this.dusk();
    if (action === "dash" && p.dash <= 0) {
      p.dash = 2.2;
      p.invincible = 0.32;
      p.rush = 0.14;
      p.heading = input.x || input.y ? Math.atan2(input.y || 0, input.x || 0) : p.angle;
      this.emit("dash", p, "#93fbff");
    }
    if (action === "repair") {
      const flameRange = distance(p, this.fire);
      const flame = flameRange <= 145 && this.fire.hp < 100 ? this.fire : null;
      const target =
        nearest(
          p,
          this.towers.filter((t) => t.hp < 100),
          flame ? Math.min(90, flameRange) : 90,
        ) ?? flame;
      if (!target) return this.hint("Move near a damaged sentry or flame");
      if (this.shards < 1) return this.hint("Collect 1 star to repair");
      this.shards--;
      const restored = Math.min(100 - target.hp, 30);
      target.hp += restored;
      this.emit("heal", target, "#5fffd2", "Repair +" + restored);
    }
    if (action === "build") {
      if (this.towers.length >= 6) return this.hint("All 6 sentries built");
      if (this.shards < 3) return this.hint("Collect 3 stars to build");
      if (distance(p, this.fire) < 85 || this.towers.some((t) => distance(t, p) < 96))
        return this.hint("Move away from the flame and sentries");
      this.shards -= 3;
      record(this, "towers");
      this.towers.push({ x: p.x, y: p.y, shot: 0, hp: 100 });
      this.emit("heal", p, "#7ee8ff", "Sentry built");
    }
    if (action === "cast") {
      const i = this.selected;
      if (!this.charges[i]) return this.hint("Collect a star for a spell");
      this.charges[i]--;
      record(this, "casts");
      if (i === 0) for (const e of this.enemies) e.frozen = 5;
      if (i === 1)
        for (const e of this.enemies) {
          if (Math.min(distance(e, p), distance(e, this.fire)) < 300) e.hp -= 180;
        }
      if (i === 2) {
        p.hp = Math.min(100, p.hp + 40);
        this.fire.hp = Math.min(100, this.fire.hp + 15);
      }
      if (i === 3) {
        p.x = 640;
        p.y = 464;
        p.invincible = 1;
        p.rush = 0;
        for (const e of this.enemies) if (distance(e, p) < 250) e.frozen = 3;
      }
      if (i === 4) this.shield = 8;
      if (i === 5) {
        this.vortex = 6;
        this.center = { x: p.x, y: p.y };
      }
      this.emit("cast", p, spells[i][1], spells[i][0]);
      if (i === 1) this.emit("cast", this.fire, spells[i][1]);
      if (!this.charges[i])
        this.selected = Math.max(
          0,
          this.charges.findIndex((n) => n > 0),
        );
    }
  }
  shoot(from, target, sentry, manual = false) {
    const a = direction(from, target);
    this.bolts.push({
      x: from.x,
      y: from.y,
      vx: Math.cos(a) * 580,
      vy: Math.sin(a) * 580,
      life: sentry ? 0.52 : 0.97,
      damage: sentry ? 12 : 21 + (this.level - 1) * 2,
      sentry,
    });
    from.shot = sentry ? 0.68 : Math.max(0.21, (manual ? 0.26 : 0.39) - 0.012 * (this.level - 1));
    if (!sentry) {
      from.angle = a;
      this.emit("shot", from, "#aafaff");
    }
  }
  movePlayer(dt, input) {
    const p = this.player;
    p.dash -= dt;
    p.shot -= dt;
    p.invincible -= dt;
    p.moving = !!(input.x || input.y);
    if (p.rush > 0 || p.moving) {
      const a = p.rush > 0 ? p.heading : Math.atan2(input.y || 0, input.x || 0);
      const step = dt * (p.rush > 0 ? 890 : WALK_SPEED);
      p.x = clamp(p.x + Math.cos(a) * step, 70, W - 70);
      p.y = clamp(p.y + Math.sin(a) * step, 112, H - 132);
      if (p.rush > 0) {
        p.rush -= dt;
        this.emit("trail", p, "#63ecff");
      } else p.angle = a;
    }
    const target = input.aim || nearest(p, this.enemies, 260);
    if (target && p.shot <= 0) this.shoot(p, target, false, !!input.aim);
    for (const t of this.towers) {
      t.shot -= dt;
      if (t.shot > 0) continue;
      const enemy = nearest(t, this.enemies, 275);
      if (enemy) this.shoot(t, enemy, true);
    }
  }
  moveEnemy(e, dt) {
    e.warmup -= dt;
    e.frozen -= dt;
    e.flash -= dt;
    if (e.warmup > 0 || e.hp <= 0) return;
    if (this.vortex > 0 && distance(e, this.center) < 270) {
      const a = direction(e, this.center);
      if (distance(e, this.center) > 6) {
        e.x += Math.cos(a) * 150 * dt;
        e.y += Math.sin(a) * 150 * dt;
      }
      e.hp -= 36 * dt;
      return;
    }
    if (e.frozen > 0) return;
    const p = this.player;
    const target =
      e.hunt || distance(e, p) < 86
        ? p
        : (nearest(e, this.towers, Math.min(155, distance(e, this.fire))) ?? this.fire);
    const a = direction(e, target);
    e.attack -= dt;
    if (distance(e, target) > e.radius + (target === p ? 14 : 24)) {
      e.x += Math.cos(a) * e.speed * dt;
      e.y += Math.sin(a) * e.speed * dt;
    } else if (e.attack <= 0 && this.shield <= 0 && !(target.invincible > 0)) {
      e.attack = 1.15;
      target.hp = Math.max(0, target.hp - e.damage);
      if (target === p) p.invincible = 0.48;
      if (target === p || target === this.fire) this.emit("hit", target, "#ff657c", "−" + e.damage);
      else this.emit("spark", target, "#ff9966");
    }
    if (e.kind === "boss" && (e.pulse -= dt) <= 0) {
      attack(this, e);
    }
  }
  tick(dt, input) {
    if (this.over) return;
    this.time += dt;
    this.left = Math.max(0, this.left - dt);
    this.shield -= dt;
    this.vortex -= dt;
    if ((this.drop -= dt) <= 0 && this.stars.length < 15) {
      this.star(
        140 + this.random() * 1000,
        145 + this.random() * 500,
        Math.floor(this.random() * 6),
      );
      this.drop = this.night ? 4 : 2.4;
    }
    if ((this.spawn -= dt) <= 0 && this.enemies.length < 60 && this.left > 0) {
      const pressure = 1 - this.left / 180;
      this.wave();
      if (this.night && this.random() < 0.15 + pressure * 0.65) this.wave();
      this.spawn = this.night ? Math.max(0.48, 1.85 / (1 + pressure + 0.24 * (this.day - 1))) : 11;
    }
    if (this.night && (this.meteorTimer -= dt) <= 0) {
      this.meteors.push({ x: this.player.x, y: this.player.y, life: 1.65 });
      if (this.day > 1)
        this.meteors.push({
          x: 140 + this.random() * 1000,
          y: 165 + this.random() * 470,
          life: 1.65,
        });
      this.meteorTimer = Math.max(5, 12 - this.day);
      if (this.left > 170) this.hint("Dodge the red circle!");
    }
    this.movePlayer(dt, input);
    advanceHazards(this, dt);
    const p = this.player;
    this.meteors = this.meteors.filter((m) => {
      m.life -= dt;
      if (m.life > 0) return true;
      this.emit("impact", m, "#ff632d");
      if (distance(m, p) < 87 && p.invincible <= 0 && this.shield <= 0) {
        p.hp = Math.max(0, p.hp - 20);
        p.invincible = 0.6;
        this.emit("hit", p, "#ff657c", "−20");
      }
      if (this.shield <= 0) {
        for (const tower of this.towers)
          if (distance(m, tower) < 87) tower.hp = Math.max(0, tower.hp - 35);
      }
      // A well-timed dash can also lure a meteor into a group of shadows.
      for (const enemy of this.enemies) if (distance(enemy, m) < 100) enemy.hp -= 100;
      if (this.stars.length < 18) this.star(m.x, m.y, Math.floor(this.random() * 6), 0);
      return false;
    });
    this.stars = this.stars.filter((s) => {
      s.fall -= dt;
      if (s.fall > 0 || distance(p, s) > 36) return true;
      this.shards++;
      this.score += 25;
      record(this, "stars");
      this.charges[s.kind]++;
      if (this.charges[this.selected] === 0) this.selected = s.kind;
      this.emit("star", s, spells[s.kind][1], "+1 " + spells[s.kind][0]);
      return false;
    });
    this.bolts = this.bolts.filter((b) => {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      const hit = this.enemies.find((e) => e.hp > 0 && distance(e, b) < e.radius + 7);
      if (!hit) return b.life > 0;
      hit.hp -= b.damage;
      hit.flash = 0.085;
      this.emit("spark", b, "#a9f8ff", "−" + b.damage);
      return false;
    });
    for (const e of this.enemies) this.moveEnemy(e, dt);
    this.towers = this.towers.filter((tower) => {
      if (tower.hp > 0) return true;
      this.emit("impact", tower, "#70dbff");
      return false;
    });
    this.enemies = this.enemies.filter((e) => {
      if (e.hp > 0) return true;
      this.kills++;
      record(this, "kills");
      if (e.kind === "boss") {
        record(this, "bosses");
        this.hazards = [];
        this.emit("impact", e, realms[realmIndex(this.day)].color, "Guardian defeated");
      }
      this.score += e.kind === "boss" ? 1000 : 10;
      this.emit("kill", e, "#ed87ff");
      if (this.kills % 20 === 0 && this.level < 12)
        this.hint("Level " + ++this.level + " • Stronger bolts");
      return false;
    });
    if (!p.hp || !this.fire.hp) this.over = p.hp ? "The flame went out" : "You fell in battle";
    else if (this.left <= 0) {
      if (!this.night) this.dusk();
      else if (!this.enemies.some((e) => e.kind === "boss")) this.dawn();
    }
  }
}
