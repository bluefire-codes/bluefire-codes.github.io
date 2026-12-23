import { badges, outfits, daily, earned, realms, realmIndex } from "./journey.js";
import { drawMage } from "./draw.js";

const $ = (selector) => document.querySelector("#journal " + selector);
const rewards = new Map();
for (const [category, items] of Object.entries(outfits)) {
  for (const item of items) if (item.badge) rewards.set(item.badge, item.name + " " + category);
}

function row(title, detail, progress, complete) {
  const card = document.createElement("div");
  card.className = complete ? "entry earned" : "entry";
  const mark = document.createElement("b");
  mark.textContent = complete ? "✦" : "◇";
  const label = document.createElement("div");
  const name = document.createElement("strong");
  name.textContent = title;
  const caption = document.createElement("small");
  caption.textContent = detail;
  label.append(name, caption);
  const counter = document.createElement("span");
  counter.textContent = progress;
  card.append(mark, label, counter);
  return card;
}

export function journal(game, save, sandbox = false) {
  const profile = game.profile;
  const quest = daily(profile);
  const done = quest.progress >= quest.target;
  $("#daily").replaceChildren(
    row(
      quest.name,
      "+" + quest.reward + " shards · Resets at 00:00 UTC",
      done ? "Rewarded" : quest.progress + " / " + quest.target,
      done,
    ),
  );
  $("#badges").replaceChildren(
    ...Object.entries(badges).map(([key, [title, detail, stat, target]]) =>
      row(
        title,
        detail + " · " + rewards.get(key),
        earned(profile, key) ? "Earned" : profile.stats[stat] + " / " + target,
        earned(profile, key),
      ),
    ),
  );
  $("#realms").replaceChildren(
    ...realms.map((realm, i) => {
      const unlocked = i <= profile.highest;
      const active = i === realmIndex(game.day);
      return row(
        realm.name,
        unlocked ? realm.boss + " · " + realm.attack : "Reach dawn after night " + i * 5,
        active ? "Here" : unlocked ? "Open" : "Locked",
        unlocked,
      );
    }),
  );
  const start = $("#start-realm");
  start.parentElement.hidden = sandbox || profile.highest === 0;
  start.replaceChildren(
    ...realms
      .slice(0, profile.highest + 1)
      .map((realm, i) => new Option(realm.name + " · Day " + (i * 5 + 1), i)),
  );
  start.value = String(profile.start);
  start.onchange = () => {
    profile.start = Number(start.value);
    save();
  };
  const ctx = $("#preview").getContext("2d");
  function preview() {
    ctx.clearRect(0, 0, 108, 108);
    ctx.imageSmoothingEnabled = false;
    drawMage(ctx, profile, 54, 54, 5);
    ctx.fillStyle = outfits.magic[profile.magic].color;
    for (let i = 0; i < 4; i++) ctx.fillRect(5 + 93 * (i % 2), 30 + 43 * Math.floor(i / 2), 5, 5);
  }
  preview();
  $("#outfit").replaceChildren(
    ...Object.entries(outfits).map(([category, items]) => {
      const group = document.createElement("fieldset");
      const legend = document.createElement("legend");
      legend.textContent = category;
      group.append(legend);
      items.forEach((item, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.disabled = !!item.badge && !earned(profile, item.badge);
        button.setAttribute("aria-pressed", String(profile[category] === index));
        button.style.setProperty("--swatch", item.color);
        button.textContent = item.name;
        if (button.disabled) button.title = "Earn " + badges[item.badge][0] + " to unlock";
        button.onclick = () => {
          if (profile[category] === index) return;
          profile[category] = index;
          group.querySelector("[aria-pressed=true]").setAttribute("aria-pressed", "false");
          button.setAttribute("aria-pressed", "true");
          preview();
          save();
        };
        group.append(button);
      });
      return group;
    }),
  );
}
