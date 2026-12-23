import assert from "node:assert/strict";
import { World } from "../game/world.js";
import { previewWorld } from "../game/preview.js";
import { badges, realms, realmIndex, record, daily, earned, makeProfile } from "../game/journey.js";
import { advanceHazards } from "../game/guardians.js";

const dt = 1 / 60;
for (const [index, type] of ["orb", "ice", "thorn", "lava"].entries()) {
  const g = new World(() => 0.35);
  g.day = (index + 1) * 5;
  g.dusk();
  const boss = g.enemies.find((e) => e.kind === "boss");
  assert.ok(boss);
  Object.assign(boss, { x: 910, y: g.player.y, pulse: 0, warmup: 0 });
  g.tick(dt, {});
  assert.ok(g.hazards.length > 0 && g.hazards.every((h) => h.type === type));
  const pending = structuredClone(g.hazards);
  for (let i = 0; i < 300; i++) advanceHazards(g, dt);
  assert.ok(g.player.hp < 100);
  const remaining = g.player.hp;
  g.hazards = pending;
  g.shield = 6;
  for (let i = 0; i < 300; i++) advanceHazards(g, dt);
  assert.equal(g.player.hp, remaining);
  g.left = 0;
  g.tick(dt, {});
  assert.equal(g.night, true);
  boss.hp = 0;
  g.tick(dt, {});
  assert.equal(g.night, false);
  assert.equal(g.hazards.length, 0);
  assert.ok(earned(g.profile, "eclipse"));
  assert.equal(realmIndex(g.day), (index + 1) % 4);
  g.profile.start = g.profile.highest;
  const next = new World(Math.random, makeProfile(g.profile));
  assert.equal(next.day, 1 + 5 * ((index + 1) % 4));
}
const game = new World();
const { stat, target, reward } = daily(game.profile);
const initial = game.shards;
for (let n = 0; n < 2 * target; n++) record(game, stat);
assert.equal(game.shards, initial + reward);
assert.equal(game.profile.stats.quests, 1);
assert.ok(earned(game.profile, "daily"));
assert.equal(daily(game.profile, Date.now() + 86400000).progress, 0);

const p = makeProfile({ skin: 2, robe: 1, magic: 1, start: 3 });
assert.deepEqual([p.skin, p.robe, p.magic, p.start], [0, 0, 0, 0]);
for (let i = 0; i < 5; i++) record(game, "stars");
game.profile.robe = 1;
assert.equal(makeProfile(game.profile).robe, 1);
console.log(
  "Four boss attacks, protection, biome unlocks, badges, daily rewards and equipment passed",
);

for (const index of realms.keys()) {
  for (const scene of ["day", "night", "boss"]) {
    const preview = previewWorld(index, scene);
    assert.equal(realmIndex(preview.day), index);
    assert.equal(preview.night, scene !== "day");
    assert.equal(
      preview.enemies.some((e) => e.kind === "boss"),
      scene === "boss",
    );
    assert.ok(preview.charges.every((charge) => charge > 0));
    assert.ok(Object.keys(badges).every((id) => earned(preview.profile, id)));
  }
}
const first = previewWorld(0, "day");
first.profile.skin = 2;
const second = previewWorld(2, "boss", first.profile);
assert.equal(second.profile.skin, 2);
assert.equal(first.profile.start, 0);
assert.equal(new World().profile.highest, 0);
console.log("Admin preview scenes, unlocks and isolated profiles passed");
