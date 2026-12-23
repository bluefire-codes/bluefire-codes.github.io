import assert from "node:assert/strict";
import { World } from "../game/world.js";
import { openSlot } from "../game/progress.js";

function storage() {
  const data = new Map();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
}
const browser = { sessionStorage: storage(), localStorage: storage() };
const open = () => openSlot("", browser);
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
g.fire.hp = 64;
g.player.hp = 38;
assert.ok(g.meteors.length && g.bolts.length && g.towers.length && g.vortex > 0);
const slot = open();
assert.equal(slot.saved, null);
assert.ok(slot.write(g));
const loaded = open().saved;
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

const project = "https://example.supabase.co";
const key = "bluefire.auth.example.supabase.co";
browser.localStorage.setItem(key, JSON.stringify({ user: { id: "one" } }));
assert.equal(openSlot(project, browser).saved, null);
assert.ok(openSlot(project, browser).write(new World()));
browser.sessionStorage.setItem(key, JSON.stringify({ user: { id: "two" } }));
assert.equal(openSlot(project, browser).saved, null);
browser.sessionStorage.removeItem(key);
assert.equal(openSlot(project, browser).saved.day, 1);
browser.sessionStorage.setItem("bluefire.session", "local-player");
assert.equal(open().saved, null);
browser.sessionStorage.removeItem("bluefire.session");
assert.equal(open().saved.day, 5);

const stale = open();
g.fire.hp = 0;
g.tick(1 / 60, {});
assert.ok(g.over);
assert.ok(slot.write(g));
assert.equal(open().saved, null);
assert.equal(stale.write(loaded), false);
assert.equal(open().saved, null);

for (const invalid of ["{", "{}", '{"player":null}', JSON.stringify({ ...loaded, stars: [null] })]) {
  browser.localStorage.setItem("bluefire.lastStar.run.v1.guest", invalid);
  const broken = open();
  assert.equal(broken.saved, null);
  assert.ok(broken.write(new World()));
}
const blocked = openSlot("", { get localStorage() { throw Error("blocked"); } });
assert.equal(blocked.saved, null);
assert.equal(blocked.write(g), false);
console.log("Run restoration, account separation, game over, stale tabs and storage errors passed");
