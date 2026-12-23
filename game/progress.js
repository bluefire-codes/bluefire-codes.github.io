import { World, spells } from "./world.js";

// Match the launcher's tab-first session selection. Only the player identifier
// belongs in a save key. Game data never includes account or session details.
export function playerSlot(projectUrl, tab, device) {
  if (projectUrl) {
    const key = "bluefire.auth." + new URL(projectUrl).hostname;
    const id = JSON.parse(tab.getItem(key) || device.getItem(key))?.user?.id;
    return id ? "user." + id : "guest";
  }
  const name = tab.getItem("bluefire.session") || device.getItem("bluefire.session");
  return name ? "local." + name : "guest";
}

const numbers = (obj, fields) => fields.every((key) => Number.isFinite(obj?.[key]));
const count = (n) => Number.isSafeInteger(n) && n >= 0;
const position = ["x", "y"];
const entities = {
  stars: ["kind", "fall"],
  towers: ["shot"],
  meteors: ["life"],
  bolts: ["vx", "vy", "life", "damage"],
  enemies: ["hp", "max", "radius", "damage", "speed", "attack", "flash", "frozen", "warmup", "pulse"],
};

function restore(state) {
  const game = new World();
  if (!state || state.over || typeof state.night !== "boolean") return null;
  for (const key of Object.keys(game)) {
    if (typeof game[key] === "number" && !Number.isFinite(state[key])) return null;
  }
  if (!numbers(state.player, [...position, "hp", "rush", "angle", "shot", "dash", "invincible"]) ||
      !numbers(state.fire, [...position, "hp"]) || state.player.hp <= 0 || state.fire.hp <= 0 ||
      (state.player.rush > 0 && !Number.isFinite(state.player.heading)) ||
      (state.vortex > 0 && !numbers(state.center, position)) ||
      (state.night && !Number.isFinite(state.meteorTimer))) return null;
  if (!Array.isArray(state.charges) || state.charges.length !== spells.length ||
      !state.charges.every(count) || !count(state.selected) || state.selected >= spells.length) return null;
  for (const [key, fields] of Object.entries(entities)) {
    if (!Array.isArray(state[key]) ||
        !state[key].every((item) => numbers(item, [...position, ...fields]))) return null;
  }
  if (state.stars.some((s) => !count(s.kind) || s.kind >= spells.length) ||
      state.enemies.some((e) => !["shade", "bat", "brute", "boss"].includes(e.kind))) return null;

  // Keep the World prototype, random function and empty one-frame event queue.
  for (const key of [...Object.keys(game), "center", "meteorTimer"]) {
    if (key !== "random" && key !== "events" && Object.hasOwn(state, key)) game[key] = state[key];
  }
  return game;
}

export function openSlot(projectUrl, browser) {
  let storage, key, previous, saved = null;
  try {
    storage = browser.localStorage;
    key = "bluefire.lastStar.run.v1." + playerSlot(projectUrl, browser.sessionStorage, storage);
    previous = storage.getItem(key);
    if (previous) saved = restore(JSON.parse(previous));
  } catch {
    // Corrupt data or blocked browser storage must never prevent play.
  }

  function write(game) {
    try {
      if (!key) return false;
      // A different tab may have continued or finished this run.
      if (storage.getItem(key) !== previous) return false;
      if (game.over) {
        storage.removeItem(key);
        previous = null;
      } else {
        const { random, events, ...state } = game;
        const next = JSON.stringify(state);
        storage.setItem(key, next);
        previous = next;
      }
      return true;
    } catch {
      return false;
    }
  }
  return { saved, write };
}
