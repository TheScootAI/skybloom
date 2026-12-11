import "./style.css";
import { game, player, start, input, step, B, type Game } from "./game";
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
  sound = true,
  low = false,
  name = "",
  audio: AudioContext | undefined,
  lastSound = 0;
try {
  low = localStorage.skyQuality === "low";
  sound = localStorage.skySound !== "off";
  name = localStorage.skyName || "";
} catch {}
function save() {
  try {
    localStorage.skyName = name;
    localStorage.skySound = sound ? "on" : "off";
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
function note(freq: number, vol = 0.035, dur = 0.16, delay = 0) {
  if (!sound || !audio || audio.state !== "running") return;
  const o = audio.createOscillator(),
    a = audio.createGain(),
    t = audio.currentTime + delay;
  o.frequency.value = freq;
  o.type = "sine";
  o.connect(a);
  a.connect(audio.destination);
  a.gain.setValueAtTime(vol, t);
  a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.start(t);
  o.stop(t + dur);
}
document.addEventListener(
  "pointerdown",
  (e) => {
    try {
      audio ??= new AudioContext();
      if (audio.state === "suspended") void audio.resume();
      if ((e.target as HTMLElement).closest("button")) note(660);
    } catch {}
  },
  true,
);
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
  paused = false;
  reset();
}
function home() {
  link?.close();
  link = undefined;
  local = true;
  g = game();
  id = 1;
  last = "";
  lastSound = 0;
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
    '<h2>How to play</h2><p>Save the orchard from the Crownroot. Clear each wave, pick a blessing and dodge the expanding roots.</p><p id="controlHelp"></p><p>Mark a group with Seedburst. Hit a marked enemy with a Sunbolt to trigger a bloom. Allies can trigger it too.</p>' +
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
      btn("audio", "Sound   ·   " + (sound ? "On" : "Off")) +
      btn("quality", "Graphics   ·   " + (low ? "Battery saver" : "High")) +
      (play
        ? '<div class="row">' +
          btn("quit", "Leave", "small") +
          btn("back", "Resume", "gold") +
          "</div>"
        : btn("back", "Done", "gold")),
  );
  bind("audio", () => {
    sound = !sound;
    save();
    settings(play);
  });
  bind("quality", () => {
    low = !low;
    save();
    settings(play);
  });
  if (play) bind("quit", home);
  bind("back", close);
}
function roomForm(join: boolean) {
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
    const key = code?.value;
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
    (g.phase === "lobby"
      ? JSON.stringify(g.players.map((p) => p.name)) + leader
      : ["win", "lost"].includes(g.phase)
        ? leader
        : "");
  if (tag !== last) {
    last = tag;
    if (g.phase === "lobby") {
      el("home").hidden = false;
      el("game").hidden = true;
      show(
        "lobby",
        '<h2>Private room</h2><div id="codeText"></div><div id="roster"></div><p>' +
          g.players.length +
          " of 4 guardians" +
          (leader ? "" : " · Waiting for host") +
          '</p><div class="row">' +
          btn("back", "Leave", "small") +
          (leader ? btn("begin", "Start", "gold") : "") +
          "</div>",
      );
      el("codeText").textContent = link?.code || "";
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
      close();
      el("home").hidden = true;
      el("game").hidden = false;
      init();
      lastSound = 0;
      note(520);
      note(780, 0.04, 0.3, 0.15);
    } else if (g.phase === "pick") {
      const perks = ["Forked Light", "Wild Roots", "Spring Step"],
        detail = [
          "Sunbolts split toward two more targets.",
          "Each bloom marks another nearby enemy.",
          "Dashing leaves a patch that marks enemies.",
        ];
      show(
        "pick",
        '<h2>Choose a blessing</h2><p id="wait"></p><div class="perks">' +
          perks
            .map((n, i) =>
              btn("perk" + i, n + "<span>" + detail[i] + "</span>"),
            )
            .join("") +
          "</div>",
        true,
      );
      perks.forEach((n, i) =>
        bind("perk" + i, () => {
          if (local) g.players[0].perk = i + 1;
          else link?.send({ op: "pick", perk: i + 1 });
        }),
      );
    } else {
      const win = g.phase === "win";
      show(
        "finish",
        "<h2>" +
          (win ? "Orchard restored" : "The garden fell") +
          "</h2><p>" +
          Math.floor(g.time / 60) +
          ":" +
          String(Math.floor(g.time % 60)).padStart(2, "0") +
          "   ·   " +
          g.blooms +
          " blooms   ·   " +
          g.team +
          " shared</p>" +
          (leader
            ? btn("retry", win ? "Play again" : "Try again", "gold")
            : "<p>Waiting for the host</p>") +
          (leader && !local ? btn("lobby", "Back to room") : "") +
          btn("exit", "Main menu", "small"),
      );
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
      note(win ? 660 : 220, 0.05, 0.5);
      note(win ? 988 : 164, 0.05, 0.7, 0.24);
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
    el("wait").textContent =
      g.players.filter((p) => p.perk).length +
      " of " +
      g.players.length +
      " ready · " +
      Math.ceil(g.wait) +
      "s";
    const pick = g.players.find((p) => p.id === id)?.perk;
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
bind("create", () => roomForm(false));
bind("join", () => roomForm(true));
window.addEventListener("keydown", (e) => {
  if (e.code === "Escape") {
    if (["pause", "guide", "prefs", "form", "error"].includes(page)) close();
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
  const dt = Math.min(0.12, (now - before) / 1000);
  before = now;
  gamepad();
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
    for (const f of g.fx)
      if (f.id > lastSound) {
        lastSound = f.id;
        if (f.kind === "bloom") {
          [523, 659, 784].forEach((n, i) => note(n, 0.06, 0.35, i * 0.07));
        } else if (f.kind === "hit") note(310, 0.04, 0.075);
        else if (f.kind === "dash") note(156, 0.03, 0.18);
        else if (f.kind === "seed") note(740, 0.04, 0.32);
      }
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
