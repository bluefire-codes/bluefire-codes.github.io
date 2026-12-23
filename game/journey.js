// Each five-night stretch ends with its guardian. A new cycle starts after the caldera.
export const realms = [
  {
    name: "Starfall Glade",
    boss: "Star Eater",
    color: "#ff6ab5",
    attack: "Dodge the spreading volley",
  },
  {
    name: "Frostpeak",
    boss: "Glacier Crown",
    color: "#6becff",
    attack: "Step out of the ice cross",
  },
  { name: "Elderwood", boss: "Thorn Queen", color: "#91ff9d", attack: "Escape the thorn bloom" },
  {
    name: "Ember Caldera",
    boss: "Cinder Wyrm",
    color: "#ff995c",
    attack: "Dodge the falling lava",
  },
];
export const realmIndex = (day) => Math.floor((day - 1) / 5) % realms.length;
export const outfits = {
  skin: [
    { name: "Mage", color: "#ffe670" },
    { name: "Fox", color: "#ffa259", badge: "hunter" },
    { name: "Owl", color: "#acfff6", badge: "dawn" },
  ],
  robe: [
    { name: "Ocean", color: "#48eaff", base: "#3462d9" },
    { name: "Orchid", color: "#ff9afd", base: "#9555e2", badge: "stars" },
    { name: "Jade", color: "#81ffcb", base: "#138883", badge: "builder" },
    { name: "Solar", color: "#ffe575", base: "#ee5a27", badge: "eclipse" },
  ],
  magic: [
    { name: "Arc", color: "#56daff" },
    { name: "Comet", color: "#ffc658", badge: "caster" },
    { name: "Wisp", color: "#d494ff", badge: "daily" },
  ],
};

export const badges = {
  stars: ["Stargazer", "Collect 5 stars", "stars", 5],
  hunter: ["Shadow hunter", "Defeat 10 shadows", "kills", 10],
  caster: ["Spellweaver", "Cast 4 spells", "casts", 4],
  builder: ["Architect", "Build 3 sentries", "towers", 3],
  dawn: ["Dawnbreaker", "Survive a night", "nights", 1],
  daily: ["Trailblazer", "Finish a daily quest", "quests", 1],
  eclipse: ["Eclipse", "Defeat a guardian", "bosses", 1],
};

const quests = [
  ["stars", "Collect stars", 8, 3],
  ["kills", "Defeat shadows", 12, 5],
  ["casts", "Cast spells", 5, 4],
  ["towers", "Build sentries", 2, 4],
];

export function daily(profile, now = Date.now()) {
  const day = Math.floor(now / 86400000);
  if (day !== profile.today.day) profile.today = { day, progress: 0 };
  const [stat, name, target, reward] = quests[day % quests.length];
  return { stat, name, target, reward, progress: profile.today.progress };
}

export function earned(profile, id) {
  const [, , stat, target] = badges[id];
  return profile.stats[stat] >= target;
}

export function makeProfile(data) {
  const stats = {};
  const count = (value) => (Number.isSafeInteger(value) && value >= 0 ? value : 0);
  for (const [, , stat] of Object.values(badges)) stats[stat] = count(data?.stats?.[stat]);
  const profile = {
    stats,
    today: { day: count(data?.today?.day), progress: count(data?.today?.progress) },
  };
  for (const [category, options] of Object.entries(outfits)) {
    const index = count(data?.[category]);
    const item = options[index];
    profile[category] = item && (!item.badge || earned(profile, item.badge)) ? index : 0;
  }
  profile.highest = Math.min(count(data?.highest), realms.length - 1);
  profile.start = Math.min(count(data?.start), profile.highest);
  return profile;
}

export function record(game, stat) {
  const p = game.profile;
  p.stats[stat]++;
  for (const [name, , key, target] of Object.values(badges)) {
    if (key === stat && p.stats[key] === target)
      game.emit("award", game.player, "#ffdf76", "Badge • " + name);
  }
  const quest = daily(p);
  if (stat === quest.stat && quest.progress < quest.target && ++p.today.progress === quest.target) {
    game.shards += quest.reward;
    game.emit("award", game.player, "#8cffcc", "Daily quest • +" + quest.reward + " ★");
    record(game, "quests");
  }
}
