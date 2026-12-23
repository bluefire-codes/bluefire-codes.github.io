import { makeProfile, realms } from "./journey.js";
import { World, spells } from "./world.js";

const numbers = (obj, fields) => fields.every((key) => Number.isFinite(obj?.[key]));
const count = (n) => Number.isSafeInteger(n) && n >= 0;
const position = ["x", "y"];
const entities = {
  stars: ["kind", "fall"],
  towers: ["shot"],
  meteors: ["life"],
  bolts: ["vx", "vy", "life", "damage"],
  enemies: [
    "hp",
    "max",
    "radius",
    "damage",
    "speed",
    "attack",
    "flash",
    "frozen",
    "warmup",
    "pulse",
  ],
};

function restore(state) {
  const game = new World();
  if (!state || state.over || typeof state.night !== "boolean") return null;
  for (const key of Object.keys(game)) {
    if (typeof game[key] === "number" && !Number.isFinite(state[key])) return null;
  }
  if (
    !numbers(state.player, [...position, "hp", "rush", "angle", "shot", "dash", "invincible"]) ||
    !numbers(state.fire, [...position, "hp"]) ||
    state.player.hp <= 0 ||
    state.fire.hp <= 0 ||
    (state.player.rush > 0 && !Number.isFinite(state.player.heading)) ||
    (state.vortex > 0 && !numbers(state.center, position)) ||
    (state.night && !Number.isFinite(state.meteorTimer))
  )
    return null;
  if (
    !Array.isArray(state.charges) ||
    state.charges.length !== spells.length ||
    !state.charges.every(count) ||
    !count(state.selected) ||
    state.selected >= spells.length
  )
    return null;
  for (const [key, fields] of Object.entries(entities)) {
    if (
      !Array.isArray(state[key]) ||
      !state[key].every((item) => numbers(item, [...position, ...fields]))
    )
      return null;
  }
  if (
    state.stars.some((s) => !count(s.kind) || s.kind >= spells.length) ||
    state.enemies.some((e) => !["shade", "bat", "brute", "boss"].includes(e.kind))
  )
    return null;

  if (!Number.isSafeInteger(state.day) || state.day < 1) return null;
  if (
    state.hazards !== undefined &&
    (!Array.isArray(state.hazards) ||
      !state.hazards.every(
        (h) =>
          numbers(h, ["x", "y", "life"]) &&
          h.life > 0 &&
          (h.type === "orb" ? numbers(h, ["vx", "vy"]) : ["ice", "thorn", "lava"].includes(h.type)),
      ))
  )
    return null;

  // Keep the World prototype, random function and empty one-frame event queue.
  for (const key of [...Object.keys(game), "center", "meteorTimer"]) {
    if (key !== "random" && key !== "events" && Object.hasOwn(state, key)) game[key] = state[key];
  }
  // Sentries built before they had health start at full strength.
  for (const tower of game.towers) {
    if (!Object.hasOwn(tower, "hp")) tower.hp = 100;
    if (!count(tower.hp) || tower.hp < 1 || tower.hp > 100) return null;
  }
  // Credit older runs with the progress we can infer from their checkpoint.
  game.profile = makeProfile(
    state.profile ?? {
      stats: { kills: game.kills, nights: game.survived, towers: game.towers.length },
    },
  );
  game.profile.highest = Math.max(
    game.profile.highest,
    Math.min(realms.length - 1, Math.floor((game.day - 1) / 5)),
  );
  return game;
}

// Bind the whole run to the account that loaded it, including after token refresh.
export async function openSlot(auth, projectUrl, publishableKey, request = fetch) {
  const session = async () => {
    const { data, error } = await auth.getSession();
    if (error) throw error;
    return data.session;
  };
  const owner = (await session())?.user?.id;
  if (!owner) return null;

  async function api(path, body) {
    const current = await session();
    if (current?.user?.id !== owner) throw new Error("Account changed. Sign in again and reload.");
    const response = await request(projectUrl + "/rest/v1/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        apikey: publishableKey,
        Authorization: "Bearer " + current.access_token,
        "Content-Type": "application/json",
      },
      cache: "no-store",
      keepalive: !!body,
      signal: AbortSignal.timeout(10000),
      body,
    });
    if (!response.ok) {
      if (response.status === 404) throw new Error("Account saves need the Supabase setup script.");
      if (response.status === 401) throw new Error("Sign in again to access your save.");
      throw new Error("Account storage unavailable. Try again.");
    }
    return response.json();
  }

  const [row] = await api(
    "bluefire_progress?select=revision,best,run&player=eq." + encodeURIComponent(owner),
  );
  // Retain the journal after a defeat in the existing per-account JSON column.
  const finished = row?.run?.finished === true;
  const saved = finished ? null : restore(row?.run);
  if (row?.run != null && !saved && !finished)
    throw new Error("This save is unreadable. It has not been replaced.");
  let revision = row?.revision ?? null;
  let best = row?.best ?? 0;
  let pending, inFlight, sending;
  async function flush() {
    while (inFlight || pending) {
      // Keep the same request ID if a response was interrupted after commit.
      if (!inFlight) {
        inFlight = JSON.stringify({ expected: revision, ...pending });
        pending = null;
      }
      const ok = await api("rpc/bluefire_save_progress", inFlight);
      if (ok !== true) throw new Error("A newer save exists. Reload to continue it.");
      revision = JSON.parse(inFlight).next_revision;
      inFlight = null;
    }
  }
  function write(game) {
    best = Math.max(best, game.score);
    const { random, events, ...state } = game;
    pending = {
      next_revision: crypto.randomUUID(),
      high_score: best,
      checkpoint: structuredClone(game.over ? { finished: true, profile: game.profile } : state),
    };
    sending ??= flush().finally(() => {
      sending = null;
    });
    return sending;
  }
  return { saved, best, write, profile: saved?.profile ?? makeProfile(row?.run?.profile) };
}
