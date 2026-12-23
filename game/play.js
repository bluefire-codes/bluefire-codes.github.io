import { World, spells } from "./world.js";
import { loadAccount } from "./account.js?v=realms3";
import { realmIndex, realms } from "./journey.js";
import { journal } from "./journal.js?v=realms3";
import { soundtrack } from "./music.js?v=realms3";
import { previewWorld } from "./preview.js";
import { createRenderer, ready } from "./draw.js";

const $ = (s) => document.querySelector(s);
const canvas = $("canvas"),
  dialog = $("#game-menu");
const view = createRenderer(canvas);
const keys = new Set();
const input = { x: 0, y: 0, aim: null };
const loading = $("#loading");
const loadArt = Promise.all([ready, new Promise((resolve) => setTimeout(resolve, 650))]);
const wantsPreview = new URLSearchParams(location.search).get("preview") === "admin";
let preview = false;
let slot;
let guest = "Unsaved run • Sign in from Home to save";
try {
  if (wantsPreview) loading.querySelector("p").textContent = "Checking admin access…";
  const account = await loadAccount(wantsPreview);
  if (wantsPreview) {
    if (!account?.preview) throw new Error("Sign in as an admin from Home.");
    preview = true;
    guest = "Your saved run and high score stay unchanged.";
  } else slot = account;
} catch (error) {
  loading.classList.add("load-error");
  guest = "Unsaved run • Reload to retry account access";
  $("#reload").onclick = () => location.reload();
  loading.querySelector("p").textContent =
    (wantsPreview ? "Couldn’t open preview. " : "Couldn’t load account progress. ") + error.message;
  loading.querySelector(".menu").hidden = false;
  await new Promise((resolve) => ($("#unsaved").onclick = resolve));
}
await loadArt;
loading.close();
if (!slot) {
  $("#save-error").hidden = false;
  $("#save-error").textContent = preview ? "Admin preview" : "Unsaved run";
  $("#save-error").classList.add("guest");
}
let game = preview
    ? previewWorld(0, "day")
    : (slot?.saved ?? new World(Math.random, slot?.profile)),
  nextSave = game.time + 10,
  menu,
  last,
  accumulator = 0,
  hintUntil = 0,
  drag,
  audio,
  muted = true;

let music;
let awardUntil = 0;
const awards = [];
let best = slot?.best ?? 0;
let saving;
let failed = false;

const notes = {
  impact: 78,
  award: 1244,
  shot: 580,
  star: 1046,
  heal: 784,
  hit: 89,
  kill: 190,
  dash: 400,
  cast: 660,
};
function sound(type) {
  if (muted || !notes[type]) return;
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime;
  const short = type === "shot";
  osc.type = short ? "sine" : "triangle";
  osc.frequency.value = notes[type];
  osc.frequency.exponentialRampToValueAtTime(
    notes[type] * (type === "star" ? 1.5 : 0.45),
    t + 0.11,
  );
  gain.gain.value = short ? 0.035 : 0.105;
  gain.gain.exponentialRampToValueAtTime(0.0001, t + (short ? 0.09 : 0.27));
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(t + 0.3);
}
const audioButton = $("#audio");
audioButton.hidden = !window.AudioContext;
audioButton.onclick = () => {
  audio ??= new AudioContext();
  audio.resume();
  music ??= soundtrack(audio);
  muted = !muted;
  audioButton.setAttribute("aria-pressed", String(!muted));
  audioButton.title = muted ? "Turn sound on" : "Turn sound off";
  sound("star");
};

function text(selector, value) {
  if (selector === "#save-status") $("#journal-status").textContent = value;
  const element = $(selector);
  if (element.textContent !== String(value)) element.textContent = value;
}
function hud() {
  const realm = realms[realmIndex(game.day)];
  text("#region", realm.name);
  const boss = game.enemies.find((e) => e.kind === "boss");
  $("#guardian").hidden = !boss;
  if (boss) {
    text("#guardian b", realm.boss);
    $("#guardian progress").value = boss.hp / boss.max;
    $("#guardian").style.setProperty("--boss", realm.color);
  }
  if (game.time >= awardUntil) {
    $("#award").hidden = !awards.length;
    if (awards.length) {
      text("#award", awards.shift());
      awardUntil = game.time + 3;
    }
  }
  music?.(muted || menu || game.over ? null : boss ? "boss" : game.night ? "night" : "day");
  $("#hp").value = game.player.hp;
  $("#fire").value = game.fire.hp;
  text("#health", game.player.hp);
  text("#strength", game.fire.hp);
  text("#phase", (game.night ? "☾ Night " : "☀ Day ") + game.day);
  const seconds = Math.ceil(game.left);
  text(
    "time",
    seconds ? Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0") : "Boss",
  );
  $("#night").hidden = game.night;
  text("#shards", "★ " + game.shards);
  text("#score", game.score + " pts");
  const i = game.selected;
  $("#cast").style.color = spells[i][1];
  text("#cast b", spells[i][0]);
  text("#cast small", "Cast ×" + game.charges[i]);
  text("#dash small", game.player.dash > 0 ? game.player.dash.toFixed(1) + "s" : "Ready");
  if (game.time >= hintUntil) text("#hint", "");
  const touch = matchMedia("(pointer:coarse)").matches;
  let guide = "";
  if (game.time < 7 && game.player.y < 600)
    guide = touch
      ? "Drag to move • Walk over stars • Auto-fire on"
      : "WASD to move • Collect stars • Hold click to aim or let your mage fire";
  else if (game.time < 16 && game.player.y < 600 && !game.night)
    guide = "Build a sentry for 3 ★ • Repair a sentry or the flame for 1 ★";
  else if (game.shield > 0) guide = "Ward • " + Math.ceil(game.shield) + "s";
  else if (game.fire.hp < 40) guide = "Flame low! Go to the circle and repair";
  text("#guide", guide);
}
function stopInput() {
  keys.clear();
  drag = null;
  input.x = input.y = 0;
  input.aim = null;
  $("#stick").hidden = true;
}
function checkpoint() {
  nextSave = game.time + 10;
  if (!slot) {
    text("#save-status", guest);
    return;
  }
  best = Math.max(best, game.score);
  text("#save-status", "Saving to account…");
  $("#retry").hidden = true;
  saving = slot
    .write(game)
    .then(() => {
      failed = false;
      $("#save-error").hidden = true;
      text("#save-status", "Saved to your account");
    })
    .catch((error) => {
      failed = true;
      $("#retry").hidden = false;
      $("#save-error").hidden = false;
      text("#save-error", "Progress not saved • Pause to check");
      text("#save-status", "Not saved. " + error.message);
    });
}
$("#retry").onclick = checkpoint;
$("#game-menu a").onclick = async (event) => {
  if (!slot) return;
  event.preventDefault();
  await saving;
  if (!failed || confirm("Leave without saving your latest progress?")) location.assign("../");
};

const journalDialog = $("#journal");
function showJournal() {
  if (!menu) open("pause");
  journal(game, checkpoint, preview);
  journalDialog.showModal();
  journalDialog.scrollTop = 0;
}
$("#journal-open").onclick = showJournal;
$("#journal-menu").onclick = showJournal;
$("#journal-close").onclick = () => journalDialog.close();
journalDialog.onclose = () => {
  view.render(game, 0);
};

function open(mode) {
  music?.(null);
  menu = mode;
  stopInput();

  const book = mode === "book",
    over = mode === "over",
    returning = mode === "continue";
  if (!returning) checkpoint();
  const choosing = preview && !book;
  $("#preview-controls").hidden = !choosing;
  $("#stats").hidden = $("#record").hidden = choosing;
  $("#resume").hidden = choosing && (over || mode === "preview");
  $("#save-status").hidden = book;
  $("#new-run").hidden = !returning;
  text(
    "h1",
    returning
      ? (game.night ? "Night " : "Day ") + game.day
      : over
        ? game.over
        : book
          ? "Star spells"
          : preview
            ? "Admin preview"
            : "Paused",
  );
  text(
    "#stats",
    "Nights survived: " +
      game.survived +
      " · Level " +
      game.level +
      " · " +
      game.kills +
      " shadows · " +
      game.score +
      " points",
  );
  text(
    "#record",
    book
      ? "Choose a charged star, then use Cast."
      : slot
        ? "Account best • " + best + " pts"
        : "Play for fun • Scores won’t be saved",
  );
  $("#help").hidden = preview || book || over || returning;
  $("#spells").hidden = !book;
  text("#resume", returning ? "Continue" : over ? "Play again" : "Resume");
  if (book) {
    $("#spells").replaceChildren(
      ...spells.map(([name, color, description], i) => {
        const choice = document.createElement("button");
        const label = document.createElement("b");
        label.textContent = name + " ×" + game.charges[i];
        label.style.color = color;
        choice.append(label, description);
        choice.disabled = !game.charges[i];
        choice.onclick = () => {
          game.selected = i;
          resume();
        };
        return choice;
      }),
    );
  }
  dialog.showModal();
  $(choosing ? "#preview-realm" : "#resume").focus();
}
function resume(fresh = false) {
  if (fresh || game.over) {
    game = preview
      ? previewWorld(Number($("#preview-realm").value), $("#preview-scene").value, game.profile)
      : new World(Math.random, game.profile);
    awards.length = 0;
    awardUntil = 0;
    view.reset();
    hintUntil = 0;
    accumulator = 0;
    checkpoint();
  }
  menu = null;
  dialog.close();
  last = performance.now();
  hud();
}
$("#resume").onclick = () => resume();
$("#new-run").onclick = () => {
  if (
    window.confirm("Replace your saved run and start in " + realms[game.profile.start].name + "?")
  )
    resume(true);
};
dialog.oncancel = (e) => {
  e.preventDefault();
  if (!game.over) resume(menu === "preview");
};
$("#pause").onclick = () => open("pause");
$("#book").onclick = () => open("book");
const actions = { Space: "dash", KeyB: "build", KeyE: "repair", KeyQ: "cast" };
for (const action of [...Object.values(actions), "night"]) {
  $("#" + action).onclick = () => {
    game.act(action, input);
    if (action === "night") checkpoint();
  };
}
function keyboard() {
  const held = (a, b) => Number(keys.has(a) || keys.has(b));
  input.x = held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft");
  input.y = held("KeyS", "ArrowDown") - held("KeyW", "ArrowUp");
}
window.addEventListener("keydown", (e) => {
  if (menu || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.code === "KeyJ") {
    e.preventDefault();
    if (!e.repeat) showJournal();
    return;
  }
  if (e.code === "Escape" || e.code === "Tab") {
    e.preventDefault();
    if (!e.repeat) open(e.code === "Tab" ? "book" : "pause");
    return;
  }
  if (actions[e.code]) {
    e.preventDefault();
    if (!e.repeat) game.act(actions[e.code], input);
  }
  keys.add(e.code);
  keyboard();
});
window.addEventListener("keyup", (e) => {
  keys.delete(e.code);
  keyboard();
});
function move(e) {
  if (drag?.id !== e.pointerId) return;
  if (e.pointerType === "mouse") input.aim = view.point(e.clientX, e.clientY);
  else {
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    const length = Math.hypot(dx, dy);
    input.x = length > 7 ? dx : 0;
    input.y = length > 7 ? dy : 0;
    const size = Math.min(1, 32 / (length || 1));
    $("#stick i").style.transform = "translate(" + dx * size + "px," + dy * size + "px)";
  }
}
canvas.onpointerdown = (e) => {
  if (menu || drag || e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
  if (e.pointerType !== "mouse") {
    const stick = $("#stick");
    stick.hidden = false;
    stick.style.left = drag.x - 45 + "px";
    stick.style.top = drag.y - 45 + "px";
  }
  move(e);
};
canvas.onpointermove = move;
canvas.onlostpointercapture = (e) => {
  if (drag?.id !== e.pointerId) return;
  drag = null;
  input.aim = null;
  $("#stick").hidden = true;
  keyboard();
};
function pauseForExit() {
  if (!menu) open("pause");
}
window.addEventListener("blur", pauseForExit);
window.addEventListener("pagehide", pauseForExit);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pauseForExit();
});

function frame(now) {
  if (!menu) {
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    accumulator += dt;
    const wasNight = game.night;
    while (accumulator >= 1 / 60) {
      game.tick(1 / 60, input);
      accumulator -= 1 / 60;
    }
    for (const event of game.events) {
      if (event.type === "award") awards.push(event.text);
      if (event.type === "hint") {
        text("#hint", event.text);
        hintUntil = game.time + 2.7;
      }
      view.effects(event);
      sound(event.type);
    }
    const earnedReward = game.events.some((event) => event.type === "award");
    game.events.length = 0;
    view.render(game, dt);
    hud();
    if (game.over) open("over");
    else if (earnedReward || wasNight !== game.night || game.time >= nextSave) checkpoint();
  }
  last = now;
  requestAnimationFrame(frame);
}
if (preview) {
  const select = $("#preview-realm");
  select.replaceChildren(...realms.map((realm, i) => new Option(realm.name, i)));
  select.onchange = () => {
    $("#preview-scene option[value=boss]").textContent =
      "Boss · " + realms[Number(select.value)].boss;
  };
  select.onchange();
  $("#preview-start").onclick = () => resume(true);
  hud();
  view.render(game, 0);
  open("preview");
} else if (slot?.saved) {
  hud();
  view.render(game, 0);
  window.addEventListener("load", () => {
    if (menu === "continue") view.render(game, 0);
  });
  open("continue");
}
last = performance.now();
requestAnimationFrame(frame);
