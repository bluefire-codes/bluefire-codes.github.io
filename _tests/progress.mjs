import assert from "node:assert/strict";
import { World } from "../game/world.js";
import { openSlot } from "../game/progress.js";

let user = "one";
const records = new Map();
const auth = {
  async getSession() {
    return { data: { session: user && { user: { id: user }, access_token: user } } };
  },
};
let fail = false;
async function request(url, options) {
  const owner = options.headers.Authorization.slice(7);
  const row = records.get(owner);
  if (options.method === "GET") {
    assert.ok(url.endsWith("eq." + owner));
    return Response.json(row ? [row] : []);
  }
  const { expected, next_revision, high_score, checkpoint } = JSON.parse(options.body);
  if ((row?.revision ?? null) !== expected) return Response.json(row.revision === next_revision);
  records.set(owner, { revision: next_revision, best: high_score, run: checkpoint });
  if (fail) throw Error("Response lost");
  return Response.json(true);
}
const open = () => openSlot(auth, "https://example.supabase.co", "public", request);
const g = new World();
g.day = 5;
g.shards = 5;
g.act("build");
g.dusk();
g.selected = 5;
g.charges[5]++;
g.act("cast");
g.act("dash", { x: 1 });
g.meteorTimer = 0;
g.tick(1 / 60, { aim: g.fire });
g.towers[0].hp = 43;
g.fire.hp = 64;
g.player.hp = 38;
assert.ok(g.meteors.length && g.bolts.length && g.towers.length && g.vortex > 0);
const slot = await open();
assert.equal(slot.saved, null);
await slot.write(g);
const loaded = (await open()).saved;
assert.ok(loaded instanceof World);
assert.deepEqual(loaded.events, []);
g.events.length = 0;
assert.deepEqual(loaded, g);
const fixedRandom = () => 0.6;
for (const world of [loaded, g]) {
  world.random = fixedRandom;
  for (let i = 0; i < 180; i++) world.tick(1 / 60, {});
}
assert.deepEqual(loaded, g);

const stale = await open();
user = "two";
assert.equal((await open()).saved, null);
assert.equal((await open()).best, 0);
await assert.rejects(stale.write(g), /Account changed/);
const second = await open();
const fresh = new World();
fresh.score = 75;
fail = true;
await assert.rejects(second.write(fresh), /lost/);
fail = false;
fresh.score = 120;
await second.write(fresh);
assert.equal((await open()).best, 120);
user = "one";
const otherTab = await open();
g.fire.hp = 0;
g.tick(1 / 60, {});
await slot.write(g);
assert.equal((await open()).saved, null);
assert.equal((await open()).best, g.score);
await assert.rejects(otherTab.write(loaded), /newer save/);
await slot.write(new World());
assert.equal((await open()).best, g.score);
records.get(user).run = { player: null };
await assert.rejects(open(), /unreadable/);
user = null;
assert.equal(await open(), null);
console.log("Cloud round trip, game over, account separation, stale saves and retries passed");

user = "legacy";
const legacy = JSON.parse(JSON.stringify(new World()));
delete legacy.profile;
delete legacy.hazards;
legacy.towers = [{ x: 440, y: 475, shot: 0 }];
legacy.day = 12;
legacy.kills = 54;
records.set(user, { revision: "old", best: 500, run: legacy });
const legacySlot = await open();
const resumed = legacySlot.saved;
assert.equal(resumed.towers[0].hp, 100);
for (const hp of [0, -10, 101, null, "full"]) {
  legacy.towers[0].hp = hp;
  await assert.rejects(open(), /unreadable/);
}
assert.equal(resumed.profile.stats.kills, 54);
assert.equal(resumed.profile.highest, 2);
assert.deepEqual(resumed.hazards, []);
resumed.profile.skin = 1;
resumed.profile.start = 2;
resumed.over = "You fell in battle";
await legacySlot.write(resumed);
const afterLoss = await open();
assert.equal(afterLoss.saved, null);
assert.equal(afterLoss.profile.skin, 1);
assert.equal(afterLoss.profile.start, 2);
assert.equal(afterLoss.best, 500);
assert.equal(new World(Math.random, afterLoss.profile).day, 11);
console.log("Legacy saves and permanent unlocks after game over passed");
