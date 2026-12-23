import { realms, realmIndex } from "./journey.js";

export function attack(game, boss) {
  const { x, y } = game.player;
  const index = realmIndex(game.day);
  const realm = realms[index];
  game.hint(realm.boss + " • " + realm.attack);
  boss.pulse = boss.hp < boss.max / 2 ? 5 : 7;
  const place = (type, x, y, life) => game.hazards.push({ type, x, y, life });
  switch (index) {
    case 0: {
      const aim = Math.atan2(y - boss.y, x - boss.x);
      for (let i = -3; i <= 3; i++) {
        const a = aim + i * 0.32;
        game.hazards.push({
          type: "orb",
          x: boss.x,
          y: boss.y,
          vx: 210 * Math.cos(a),
          vy: 210 * Math.sin(a),
          life: 5,
        });
      }
      break;
    }
    case 1:
      place("ice", x, y, 1.6);
      break;
    case 2:
      place("thorn", x, y, 1.25);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        place("thorn", x + Math.cos(a) * 135, y + Math.sin(a) * 135, 2.1);
      }
      break;
    case 3:
      for (let i = -2; i <= 2; i++)
        place("lava", x + i * 126, y + Math.sin(i * 2) * 65, 1.4 + (i + 2) * 0.21);
  }
}

export const radii = { orb: 23, ice: 45, thorn: 64, lava: 92 };

export function advanceHazards(game, dt) {
  const p = game.player;
  game.hazards = game.hazards.filter((h) => {
    h.life -= dt;
    const orb = h.type === "orb";
    if (orb) {
      h.x += h.vx * dt;
      h.y += h.vy * dt;
    } else if (h.life > 0) return true;
    const dx = Math.abs(p.x - h.x),
      dy = Math.abs(p.y - h.y);
    const hit = (h.type === "ice" ? Math.min(dx, dy) : Math.hypot(dx, dy)) < radii[h.type];
    if (orb && !hit) return h.life > 0;
    if (hit && p.invincible <= 0 && game.shield <= 0) {
      const damage = orb ? 9 : 16;
      p.hp = Math.max(0, p.hp - damage);
      p.invincible = 0.65;
      game.emit("hit", p, "#ff718d", "−" + damage);
    }
    game.emit("impact", h, realms[realmIndex(game.day)].color);
    return false;
  });
}
