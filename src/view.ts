import { World, Software } from "./world";
import { type Game, type V, B, dist, rocks, move } from "./game";
import { el, mode, state, mouse, preview } from "./controls";
let world: World | undefined, soft: Software | undefined;
const screen = el("world") as HTMLCanvasElement;
const gl =
  screen.getContext("webgl2", { antialias: true, alpha: true }) ||
  screen.getContext("webgl2", { antialias: false, alpha: true }) ||
  screen.getContext("webgl2");
export const rendererName = gl ? "Three.js · WebGL 2" : "Three.js · Software";
const c = (el("fx") as HTMLCanvasElement).getContext("2d")!;
const tilt = Math.sin((50 * Math.PI) / 180),
  tau = Math.PI * 2;
let w = 0,
  h = 0,
  k = 1,
  wasLow = false;
let center = { x: 0, y: 0 },
  stage = -1;
const pos = new Map<number, V>();
export const names = ["Orchard Clearing", "Windmill Terrace", "The Crownroot"];
export function init() {
  if (!world && !soft) {
    if (gl) world = new World(screen);
    else soft = new Software();
  }
  w = 0;
  stage = -1;
  pos.clear();
}
function circle(
  x: number,
  y: number,
  r: number,
  fill: string,
  stroke = "",
  width = 1,
  ys = 1,
) {
  c.beginPath();
  c.ellipse(x, y, r, r * ys, 0, 0, tau);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}
function label(x: number, y: number, s: string, color = "#fff") {
  c.fillStyle = color;
  c.font = "800 13px Nunito";
  c.textAlign = "center";
  c.lineWidth = 3;
  c.strokeStyle = "#16363e";
  c.strokeText(s, x, y);
  c.fillText(s, x, y);
}
const X = (p: V) => w / 2 + (p.x - center.x) * k,
  Y = (p: V) => h / 2 + (p.y - center.y) * k * tilt;
export function render(
  g: Game,
  id: number,
  t: number,
  dt: number,
  low: boolean,
  online: boolean,
) {
  const p = g.players.find((v) => v.id === id);
  if (!p) return;
  if (w !== innerWidth || h !== innerHeight || low !== wasLow) {
    w = innerWidth;
    h = innerHeight;
    wasLow = low;
    const dpr = Math.min(devicePixelRatio, 2);
    c.canvas.width = w * dpr;
    c.canvas.height = h * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    world?.resize(w, h, low);
    k = Math.min(w / 25, h / 15.7);
  }
  const smooth = 1 - Math.exp(-dt * 12);
  let draw = g;
  if (online) {
    const drift = <T extends V & { id: number }>(o: T, me = false): T => {
      const key = 100 * ("i" in o ? 1 : 2) + o.id,
        prev = pos.get(key) ?? { x: o.x, y: o.y };
      if (me && p.hp) {
        move(prev, state.x * dt * B.speed, state.y * dt * B.speed, g.stage);
      }
      const m = dist(prev, o) > 3 ? 1 : me ? smooth * 0.38 : smooth;
      prev.x += (o.x - prev.x) * m;
      prev.y += (o.y - prev.y) * m;
      pos.set(key, prev);
      return { ...o, ...prev };
    };
    draw = {
      ...g,
      players: g.players.map((q) => drift(q, q.id === id)),
      enemies: g.enemies.map((e) => drift(e)),
    };
  }
  const me = draw.players.find((q) => q.id === id)!;
  const a = stage !== g.stage ? 1 : 1 - Math.exp(-dt * 6);
  stage = g.stage;
  center.x += (me.x * 0.52 + state.ax * 0.65 - center.x) * a;
  center.y += (me.y * 0.61 + state.ay * 0.92 - center.y) * a;
  if (mouse) {
    const x = mouse.x - X(me),
      y = (mouse.y - Y(me)) / tilt,
      d = Math.hypot(x, y);
    if (d) {
      state.ax = x / d;
      state.ay = y / d;
    }
  }
  me.i = { ...me.i, ax: state.ax, ay: state.ay };
  c.clearRect(0, 0, w, h);
  if (world) world.draw(draw, center, w, h, k, t);
  else soft?.draw(c, draw, X({ x: 0, y: 0 }), Y({ x: 0, y: 0 }), k, t);
  for (let j = 0; j < (low ? 9 : 27); j++) {
    const x = ((j * 151 + t * 21) % (w + 40)) - 20 + Math.sin(j + t) * 15,
      y = ((j * 251 + t * 28) % (h + 45)) - 20;
    c.save();
    c.translate(x, y);
    c.rotate(j + t * 1.2);
    circle(0, 0, 4.5, "#ffd1c7c4", "", 1, 0.47);
    c.restore();
  }
  for (const f of g.fx) {
    const x = X(f),
      y = Y(f),
      a = f.t / f.life,
      r = f.r * k;
    c.save();
    if (f.kind === "fruit") {
      circle(x, y, r, "#ea3b414a", "#ab2436", 2, tilt);
      circle(x, y, r * a, "#ff442375", "#fff6b8", 2, tilt);
      circle(x, y - (1 - a) * 140, k * 0.42, "#e63839", "#fff19c", 2);
    } else if (f.kind === "lane") {
      c.translate(x, y);
      c.scale(1, tilt);
      c.rotate(Math.atan2(f.dy, f.dx));
      c.fillStyle = "#db334580";
      c.fillRect(0, -k * 0.77, r, k * 1.54);
      c.strokeStyle = "#fff1d1";
      c.lineWidth = 2;
      c.setLineDash([9, 5]);
      c.strokeRect(0, -k * 0.77, r, 1.54 * k);
      c.fillStyle = "#ff8166";
      c.fillRect(0, -k * 0.12, r * a, k * 0.24);
    } else if (f.kind === "ring") {
      const radius = Math.max(0.3, (f.t - 0.6) * 8) * k;
      circle(x, y, radius, "", "#c42739", k * 0.69, tilt);
      circle(x, y, radius, "", "#ffd58d", 2, tilt);
    } else if (f.kind === "seed" || f.kind === "patch") {
      if (f.kind === "patch") circle(x, y, r, "#4afd8d6b", "#fff7a7", 2, tilt);
      else cone(x, y, f.dx, f.dy, r, 1 - a);
    } else {
      c.globalAlpha = 1 - a;
      const bloom = f.kind === "bloom";
      circle(x, y, r * a, "", bloom ? "#fffaa0" : "#ffefba", 3, tilt);
      for (let j = 0; j < (bloom ? 23 : 7); j++) {
        const ang = j * 2.4,
          x1 = x + Math.cos(ang) * r * a,
          y1 = y + Math.sin(ang) * r * a * tilt - 0.5 * k;
        circle(
          x1,
          y1,
          k * 0.12,
          j % 2 ? "#fffcb4" : bloom ? "#ff83ab" : "#fff",
        );
      }
    }
    c.restore();
  }
  for (const s of g.shots) {
    const x = X(s),
      y = Y(s) - k * 0.56;
    c.save();
    c.shadowColor = "#ffb703";
    c.shadowBlur = 12;
    circle(x, y, k * 0.26, "#fff9ac", "#ff8e16", 2);
    circle(x, y, k * 0.14, "white");
    c.restore();
  }
  for (const e of draw.enemies) {
    const x = X(e),
      y = Y(e) - k * (e.type === 2 ? 3.82 : 1.49);
    if (e.hp < e.max && e.type !== 2) {
      c.fillStyle = "#50303a";
      c.fillRect(x - 16, y - 6, 32, 5);
      c.fillStyle = "#ff8c81";
      c.fillRect(x - 15, y - 5, (30 * e.hp) / e.max, 3);
    }
    if (e.mark) {
      for (let j = 0; j < 5; j++)
        circle(
          x + Math.cos((j * tau) / 5) * 6,
          y - 17 + Math.sin((j * tau) / 5) * 6,
          4.6,
          "#ff6993",
          "#fff3d3",
          1,
        );
      circle(x, y - 17, 4, "#ffe048");
    }
  }
  for (const q of draw.players) {
    let x = X(q),
      y = Y(q);
    if (q === me && q.hp) {
      circle(x, y, k * 0.92, "", "#fffdd2", 2, tilt);
      if (preview) cone(x, y, state.ax, state.ay, k * B.reach, 1);
      if (state.ax || state.ay) {
        const d = Math.atan2(state.ay, state.ax);
        c.save();
        c.translate(x, y);
        c.scale(1, tilt);
        c.rotate(d);
        c.fillStyle = "#fffcd2";
        c.strokeStyle = "#446844";
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(2.35 * k, 0);
        c.lineTo(1.74 * k, -0.27 * k);
        c.lineTo(1.85 * k, 0);
        c.lineTo(1.74 * k, 0.27 * k);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
      }
    }
    if (!q.hp)
      label(
        x,
        y - k,
        "Revive " + Math.round((q.rev / 2) * 100) + "%",
        "#ffe188",
      );
    else if (q !== me) {
      const xx = Math.max(39, Math.min(w - 39, x)),
        yy = Math.max(64, Math.min(h - 25, y - 2.25 * k));
      label(xx, yy, q.name);
    }
  }
  const boss = g.enemies.find((e) => e.type === 2);
  el("objective").textContent =
    names[g.stage] +
    (boss
      ? "   ·   " + Math.ceil((boss.hp / boss.max) * 100) + "%"
      : g.stage < 2
        ? "   ·   " + Math.max(1, g.wave) + " / " + B.waves[g.stage]
        : "");
  el("objective").style.background = boss
    ? "linear-gradient(90deg,#a93640 " +
      (100 * boss.hp) / boss.max +
      "%,#07343b 0)"
    : "";
  el("myname").textContent = p.name.slice(0, 9);
  el("hp").style.width = p.hp + "%";
  el("health").textContent = p.hp + " / 100";
  el("party").textContent = g.players
    .filter((q) => q !== p)
    .map((q) => q.name + " " + (q.hp || "down"))
    .join(" · ");
  const cooldown = (name: string, n: number) =>
    n > 0 ? n.toFixed(1) + "s" : name;
  el("seed").textContent = cooldown("Seed", p.seed);
  el("dash").textContent = cooldown("Dash", p.dash);
  const revive = g.players.some((q) => !q.hp && dist(q, p) < 2.5 && q !== p);
  el("revive").hidden = !revive;
  el("tip").textContent = !p.hp
    ? "Downed · Wait for a revive"
    : revive
      ? "Hold " +
        (mode === "touch" ? "Revive" : mode === "pad" ? "X" : "E") +
        " to revive"
      : !g.blooms && g.time < 16
        ? mode === "touch"
          ? "Tap Seed, then aim with the right stick"
          : mode === "pad"
            ? "Left trigger to mark, right trigger to bloom"
            : "Right click to mark, then left click to bloom"
        : g.wait > 0 && !g.wave && g.stage
          ? "Get ready"
          : "";
  el("keys").textContent =
    mode === "touch"
      ? ""
      : (mode === "pad"
          ? "Left stick   Move     ·     RT   Fire     ·     LT   "
          : "WASD   Move     ·     Click   Fire     ·     Right click   ") +
        cooldown("Seedburst", p.seed) +
        (mode === "pad" ? "     ·     A   " : "     ·     Space   ") +
        cooldown("Dash", p.dash);
}
function cone(
  x: number,
  y: number,
  dx: number,
  dy: number,
  r: number,
  alpha: number,
) {
  const a = Math.atan2(dy, dx);
  c.save();
  c.globalAlpha = alpha;
  c.translate(x, y);
  c.scale(1, tilt);
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, r, a - B.angle, a + B.angle);
  c.closePath();
  c.fillStyle = "#ffea8688";
  c.strokeStyle = "#fffcdc";
  c.lineWidth = 2;
  c.fill();
  c.stroke();
  c.restore();
}
