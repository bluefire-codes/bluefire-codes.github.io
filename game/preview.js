import { badges, makeProfile, realms } from "./journey.js";
import { World } from "./world.js";

export function previewWorld(realm, scene, outfit) {
  const profile = makeProfile(outfit);
  for (const [, , stat, target] of Object.values(badges)) profile.stats[stat] = target;
  profile.highest = realms.length - 1;
  profile.start = realm;
  const game = new World(Math.random, profile);
  game.shards = 30;
  game.charges.fill(10);
  game.level = 12;
  game.time = 12; // Start during active weather.
  game.towers.push({ x: 560, y: 475, shot: 0, hp: 55 });
  if (scene === "boss") game.day += 4;
  if (scene !== "day") game.dusk();
  return game;
}
