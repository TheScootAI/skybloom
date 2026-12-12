import { powers, keys } from "./powers";
import { Soundscape } from "./audio";
import { drawMap } from "./map";
import { treasure, shrines, place } from "./land";
import "./style.css";
import {
  game,
  player,
  start,
  input,
  step,
  B,
  rewardKey,
  slots,
  goalFor,
  choose,
  type Game,
} from "./game";
import { state, el, mode, reset, consume, gamepad } from "./controls";
import { init, render, rendererName } from "./view";
import { Link } from "./net";
import { Party } from "./peer";
const server = import.meta.env.DEV || import.meta.env.VITE_ROOM_URL;
import { alphabet } from "./room";
let g = game(),
  id = 1,
  link: Link | Party | undefined,
  local = true,
  paused = false,
  page = "",
  last = "",
  track = new Soundscape(),
  low = false,
  largeSticks = false,
  name = "";
try {
  largeSticks = localStorage.skyLarge === "1";
  low = localStorage.skyQuality === "low";
  track.enabled = localStorage.skySound !== "off";
  track.music = localStorage.skyMusic !== "off";
  name = localStorage.skyName || "";
} catch {}
el("game").classList.toggle("large", largeSticks);
function save() {
  el("game").classList.toggle("large", largeSticks);
  try {
    localStorage.skyLarge = largeSticks ? "1" : "0";
    localStorage.skyName = name;
    localStorage.skySound = track.enabled ? "on" : "off";
    localStorage.skyMusic = track.music ? "on" : "off";
    localStorage.skyQuality = low ? "low" : "high";
  } catch {}
}
for (let n = 0; n < 23; n++) {
  const p = document.createElement("b");
  p.style.cssText =
    "left:" +
    Math.random() * 115 +
    "%;animation-duration:" +
    (9 + Math.random() * 13) +
    "s;animation-delay:-" +
    Math.random() * 20 +
    "s;opacity:" +
    (Math.random() * 0.7 + 0.22);
  el("petals").append(p);
}
for (const event of [
  "pointerdown",
  "pointerup",
  "touchend",
  "click",
  "keydown",
]) {
  document.addEventListener(
    event,
    (e) => {
      if (event === "keydown" && (e as KeyboardEvent).repeat) return;
      track.unlock();
      const button = (e.target as HTMLElement)?.closest?.("button");
      if (
        button &&
        event === "click" &&
        !["audio", "test", "music", "solo", "begin"].includes(button.id)
      )
        track.cue("button");
    },
    { capture: true, passive: true },
  );
}
document.addEventListener("visibilitychange", () => track.visibility());
window.addEventListener("pageshow", () => track.visibility());
window.addEventListener("focus", () => {
  if (track.ctx) track.unlock();
});
const show = (key: string, html: string, wide = false) => {
  page = key;
  reset();
  el("shade").hidden = false;
  el("dialog").classList.toggle("wide", wide);
  el("dialog").innerHTML = html;
  if (mode === "pad") el("dialog").querySelector("button")?.focus();
};
const btn = (id: string, s: string, cls = "") =>
  '<button id="' + id + '" class="' + cls + '">' + s + "</button>";
const bind = (id: string, fn: () => void) => {
  el(id).onclick = fn;
};
function close() {
  page = "";
  el("shade").hidden = true;
  if (paused) {
    frames = 0;
    stamp = performance.now();
    before = stamp;
  }
  paused = false;
  if (g.phase === "play") track.active(true);
  reset();
}
function home() {
  link?.close();
  link = undefined;
  local = true;
  g = game();
  id = 1;
  last = "";
  track.reset();
  el("home").hidden = false;
  el("game").hidden = true;
  close();
}
function error(msg: string) {
  home();
  show(
    "error",
    '<h2>Room unavailable</h2><p id="reason"></p>' +
      btn("back", "Back", "gold"),
  );
  el("reason").textContent = msg;
  bind("back", home);
}
function guide() {
  show(
    "guide",
    '<h2>How to play</h2><p>Follow the golden trail north through Crownroot Hollow. Defeat Crownroot to open Glowveil Grove, then follow the golden trail to Vespera. Each of six stops offers three random choices. Learn a power or raise one to level 2 or 3. Check Menu for your powers. Explore side paths for eight star caches. Tap the minimap to see the whole valley.</p><p id="controlHelp"></p><p>Mark a group with Seedburst. Hit a marked enemy with a Sunbolt to trigger a bloom. Allies can trigger it too.</p>' +
      btn("back", "Got it", "gold"),
    true,
  );
  el("controlHelp").textContent =
    mode === "touch"
      ? "Move with the left stick. Push the right stick to aim and fire. Tap Seed or drag it to aim. Tap Dash to dodge. Hold Revive near a fallen friend."
      : mode === "pad"
        ? "Move and aim with both sticks. RT fires, LT marks, A dashes and holding X revives."
        : "Move with WASD. Aim with your mouse and hold left click to fire. Right click casts Seedburst. Space dashes. Hold E to revive an ally.";
  bind("back", close);
}
function settings(play = false) {
  paused = play && local;
  if (paused) track.active(false);
  show(
    play ? "pause" : "prefs",
    "<h2>" +
      (play ? (local ? "Paused" : "Party menu") : "Settings") +
      "</h2>" +
      (play && !local ? "<p>The party is still playing.</p>" : "") +
      "<p>" +
      rendererName +
      (play && fps ? " · " + fps + " fps" : "") +
      "</p>" +
      '<div class="row audio-row">' +
      btn("audio", "Sound · " + (track.enabled ? "On" : "Off")) +
      btn("music", "Music · " + (track.music ? "On" : "Off")) +
      btn("test", track.enabled ? "Test sound" : "Enable & test") +
      '</div><small id="audio-status" role="status" hidden></small>' +
      btn("quality", "Graphics   ·   " + (low ? "Battery saver" : "High")) +
      (mode === "touch"
        ? btn(
            "thumb",
            "Joysticks   ·   " + (largeSticks ? "Large" : "Standard"),
          )
        : "") +
      (play && g.players.some((p) => p.id === id && slots.some((key) => p[key]))
        ? '<small id="loadout"></small>'
        : "") +
      (play
        ? '<div class="row">' +
          btn("quit", "Leave", "small") +
          btn("back", "Resume", "gold") +
          "</div>"
        : btn("back", "Done", "gold")),
  );
  bind("audio", () => {
    track.configure(!track.enabled, track.music);
    if (track.enabled) track.cue("test");
    save();
    settings(play);
  });
  bind("music", () => {
    track.configure(track.enabled, !track.music);
    track.cue("button");
    save();
    settings(play);
  });
  bind("test", () => {
    if (!track.enabled) {
      track.configure(true, track.music);
      save();
      settings(play);
    }
    track.unlock();
    track.cue("test");
    const status = el("audio-status");
    status.hidden = false;
    status.textContent = "Playing a three-note chime…";
    let peak = 0,
      checks = 0;
    const timer = window.setInterval(() => {
      peak = Math.max(peak, track.peak());
      if (++checks >= 18 || !status.isConnected) {
        clearInterval(timer);
        status.textContent =
          peak > 0.01
            ? "Signal detected. If silent, check device volume and tab mute."
            : "No signal. Tap Test sound to retry.";
      }
    }, 50);
  });
  bind("quality", () => {
    low = !low;
    save();
    settings(play);
  });
  if (mode === "touch")
    bind("thumb", () => {
      largeSticks = !largeSticks;
      save();
      settings(play);
    });
  const current = g.players.find((p) => p.id === id);
  if (play && current && slots.some((key) => current[key]))
    el("loadout").textContent = keys
      .filter((key) => current.ranks[key])
      .map((key) => powers[key].name + " Lv. " + current.ranks[key])
      .join(" · ");
  if (play) bind("quit", home);
  bind("back", close);
}
function roomForm(join: boolean, invite = "") {
  const title = join ? "Join Room" : "Create Room";
  show(
    "form",
    "<h2>" +
      title +
      '</h2><label>Guardian name<input id="name" maxlength="14" placeholder="Optional" autocomplete="off"></label>' +
      (join
        ? '<label>Room code<input id="code" placeholder="5 characters" maxlength="5" autocapitalize="characters" autocomplete="off" spellcheck="false"></label>'
        : "<p>Share a private code with up to three friends. Keep the host tab open.</p>") +
      '<p id="err"></p><div class="row">' +
      btn("back", "Back", "small") +
      btn("enter", join ? "Join" : "Create", "gold") +
      "</div>",
  );
  const n = el("name") as HTMLInputElement;
  n.value = name;
  const code = el("code") as HTMLInputElement | null;
  if (code) {
    code.value = invite;
    code.oninput = () => {
      code.value = code.value.toUpperCase().replace(/\s/g, "");
    };
    code.onkeydown = (e) => {
      if (e.key === "Enter") el("enter").click();
    };
  }
  n.onkeydown = (e) => {
    if (e.key === "Enter") {
      if (code) code.focus();
      else el("enter").click();
    }
  };
  if (mode === "pad" && code) {
    const picker = document.createElement("div");
    picker.className = "letters";
    picker.innerHTML = [...alphabet, "Delete"]
      .map((v) => "<button>" + v + "</button>")
      .join("");
    code.parentElement!.after(picker);
    picker
      .querySelectorAll("button")
      .forEach(
        (b) =>
          (b.onclick = () =>
            (code.value =
              b.textContent === "Delete"
                ? code.value.slice(0, -1)
                : (code.value + b.textContent).slice(0, 5))),
      );
  }
  bind("back", home);
  bind("enter", () => {
    if (join && code?.value.length !== 5) {
      el("err").textContent = "Enter a five-character code.";
      return;
    }
    name = n.value.trim();
    save();
    const key = code?.value.toUpperCase();
    show("waiting", "<h2>Connecting…</h2>" + btn("back", "Cancel"));
    bind("back", home);
    local = false;
    const Connect = server ? Link : Party;
    link = new Connect(
      { op: join ? "join" : "create", code: key, name },
      (p) => {
        g = p.g;
        id = p.id;
        syncUI();
      },
      error,
    );
  });
}
function syncUI() {
  const leader = g.players[0]?.id === id;
  const tag =
    g.phase +
    (g.phase === "pick" ? g.stage : "") +
    (g.phase === "lobby"
      ? JSON.stringify(g.players.map((p) => p.name)) + leader
      : ["win", "lost"].includes(g.phase)
        ? leader
        : "");
  if (tag !== last) {
    const previous = last;
    last = tag;
    if (g.phase === "lobby") {
      track.reset();
      el("home").hidden = false;
      el("game").hidden = true;
      show(
        "lobby",
        '<h2>Private room</h2><div class="invite"><span id="codeText"></span>' +
          btn("invite", "Copy link", "small") +
          '</div><div id="roster"></div><p>' +
          g.players.length +
          " of 4 guardians" +
          (leader ? "" : " · Waiting for host") +
          '</p><div class="row">' +
          btn("back", "Leave", "small") +
          (leader ? btn("begin", "Start", "gold") : "") +
          "</div>",
      );
      el("codeText").textContent = link?.code || "";
      bind("invite", async () => {
        const url = new URL(location.href);
        url.search = "";
        url.hash = "room=" + link?.code;
        const b = el("invite");
        try {
          await navigator.clipboard.writeText(url.href);
          b.textContent = "Copied";
          setTimeout(() => (b.textContent = "Copy link"), 2000);
        } catch {
          const field = document.createElement("input");
          field.readOnly = true;
          field.value = url.href;
          field.setAttribute("aria-label", "Room link");
          b.replaceWith(field);
          field.select();
        }
      });
      if (!server)
        el("roster").insertAdjacentHTML(
          "afterend",
          "<small>Keep the host tab open during play.</small>",
        );
      for (const p of g.players) {
        const r = document.createElement("div");
        r.textContent =
          p.name +
          (p.id === id ? " (you)" : "") +
          (p === g.players[0] ? " · Host" : "");
        el("roster").append(r);
      }
      bind("back", home);
      if (leader) bind("begin", () => link?.send({ op: "start" }));
    } else if (g.phase === "play") {
      if (!previous.startsWith("pick")) track.reset();
      close();
      el("home").hidden = true;
      el("game").hidden = false;
      init();
      before = performance.now();

      frames = 0;
      stamp = performance.now();
      track.cue(previous.startsWith("pick") ? "button" : "start");
    } else if (g.phase === "pick") {
      track.active(false);
      track.cue("shrine");
      const me = g.players.find((p) => p.id === id)!;
      const perks = me.offers.filter((key) => keys.includes(key));
      show(
        "pick",
        "<small>" +
          shrines[g.stage].name +
          "</small><h2>" +
          [
            "Choose a blessing",
            "Choose a charm",
            "Choose a gift",
            "Choose a skill",
            "Choose a spark",
            "Choose a star",
          ][g.stage] +
          '</h2><p id="wait"></p><div class="perks">' +
          perks
            .map((key, i) => {
              const power = powers[key],
                rank = Number(me.ranks[key] ?? 0);
              const label = rank
                ? "Level " + rank + " to " + (rank + 1)
                : "New · Level 1";
              return btn(
                "perk" + i,
                '<b class="rank">' +
                  label +
                  "</b>" +
                  power.name +
                  "<span>" +
                  power.describe(power.values[rank]) +
                  "</span>",
                rank ? "upgrade" : "",
              );
            })
            .join("") +
          "</div>",
        true,
      );
      perks.forEach((n, i) =>
        bind("perk" + i, () => {
          if (local) choose(g, g.players[0], i + 1);
          else link?.send({ op: "pick", perk: i + 1 });
        }),
      );
    } else {
      const win = g.phase === "win";
      show(
        "finish",
        "<h2>" +
          (win ? "Valley restored" : "The garden fell") +
          "</h2><p>" +
          Math.floor(g.time / 60) +
          ":" +
          String(Math.floor(g.time % 60)).padStart(2, "0") +
          "   ·   " +
          g.blooms +
          " blooms   ·   " +
          g.team +
          " shared · " +
          g.found.length +
          "/" +
          treasure.length +
          " caches</p><div id='recap'></div>" +
          (leader
            ? btn("retry", win ? "Play again" : "Try again", "gold")
            : "<p>Waiting for the host</p>") +
          (leader && !local ? btn("lobby", "Back to room") : "") +
          btn("exit", "Main menu", "small"),
      );
      for (const p of g.players) {
        const row = document.createElement("div");
        row.textContent =
          p.name +
          " · " +
          p.kills +
          " defeated · " +
          p.blooms +
          " blooms" +
          (p.healing ? " · " + p.healing + " HP restored" : "");
        el("recap").append(row);
      }
      if (leader) {
        bind("retry", () => {
          if (local) {
            start(g);
            syncUI();
          } else link?.send({ op: "start" });
        });
        if (!local) bind("lobby", () => link?.send({ op: "lobby" }));
      }
      bind("exit", home);
      track.active(false);
      track.cue(win ? "win" : "lost");
      if (win)
        for (let i = 0; i < 35; i++) {
          const d = document.createElement("b");
          d.className = "petal";
          d.style.cssText =
            "left:" +
            Math.random() * 110 +
            "%;animation-delay:-" +
            Math.random() * 6 +
            "s";
          el("dialog").append(d);
        }
    }
  }
  if (g.phase === "pick") {
    const key = rewardKey(g);
    el("wait").textContent =
      g.players.length === 1
        ? "Pick one for this run. Powers reach level 3."
        : g.players.filter((p) => p[key]).length +
          " of " +
          g.players.length +
          " ready · " +
          Math.ceil(g.wait) +
          "s";
    const pick = g.players.find((p) => p.id === id)?.[key];
    for (let i = 0; i < 3; i++)
      el("perk" + i).classList.toggle("gold", pick === i + 1);
  }
}
bind("solo", () => {
  g = game();
  g.players.push(player(1, name || "Fern"));
  start(g);
  syncUI();
});
bind("guide", guide);
bind("prefs", () => settings());
bind("pause", () => settings(true));
function atlas() {
  if (page === "map") {
    close();
    return;
  }
  if (g.phase !== "play" || page) return;
  paused = local;
  if (paused) track.active(false);
  const me = g.players.find((p) => p.id === id)!;
  const goal = goalFor(g, me);
  show(
    "map",
    '<div class="atlas"><canvas id="overview" aria-label="Trail map"></canvas><div><h2>' +
      place(me.y) +
      "</h2><p>Follow the gold trail to " +
      goal.name +
      ".</p><p>Gold marks available upgrades. Green marks ones you’ve claimed.</p><p>" +
      slots.filter((key) => me[key]).length +
      " of " +
      slots.length +
      " upgrades · " +
      g.found.length +
      " of " +
      treasure.length +
      " star caches · +" +
      2 * g.found.length +
      " bolt damage</p>" +
      (local ? "" : "<small>The party is still playing.</small>") +
      btn("back", "Back to trail", "gold") +
      "</div></div>",
    true,
  );
  drawMap(el("overview") as HTMLCanvasElement, g, id, true);
  bind("back", close);
}
bind("map", atlas);
bind("create", () => roomForm(false));
bind("join", () => roomForm(true));
function checkInvite() {
  const key = new URLSearchParams(location.hash.slice(1))
    .get("room")
    ?.toUpperCase();
  if (
    !key ||
    key.length !== 5 ||
    ![...key].every((c) => alphabet.includes(c)) ||
    link ||
    el("home").hidden
  )
    return;
  history.replaceState(null, "", location.pathname + location.search);
  roomForm(true, key);
}
checkInvite();
window.addEventListener("hashchange", checkInvite);
window.addEventListener("keydown", (e) => {
  if (e.code === "KeyM" && !e.repeat) atlas();
  if (e.code === "Escape") {
    if (["pause", "map", "guide", "prefs", "form", "error"].includes(page))
      close();
    else if (!page && g.phase === "play") settings(true);
  }
});
function blur() {
  reset();
  if (!local) link?.send({ op: "sync", i: consume() });
  if (local && g.phase === "play" && !page) settings(true);
}
window.addEventListener("blur", blur);
window.addEventListener("orientationchange", blur);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) blur();
});
window.addEventListener("pagehide", () => link?.close());
let before = performance.now(),
  acc = 0,
  fps = 0,
  frames = 0,
  stamp = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min(0.25, (now - before) / 1000));
  before = now;
  gamepad();
  if (page === "map" && !local)
    drawMap(el("overview") as HTMLCanvasElement, g, id, true);
  if (el("game").hidden || paused) return;
  if (local) {
    acc += dt;
    while (acc >= B.step) {
      if (g.phase === "play") input(g.players[0], consume());
      step(g);
      acc -= B.step;
    }
    syncUI();
  }
  if (g.phase === "play") {
    track.update(g, id);
    if (now - stamp > 1000) {
      fps = Math.round((frames * 1000) / (now - stamp));
      frames = 0;
      stamp = now;
    }
    frames++;
    render(g, id, now / 1000, dt, low, !local);
  }
}
requestAnimationFrame(frame);
