import { warning, fruitBloom } from "./magic";
import { drawMap } from "./map";
import {
  nearby,
  place,
  shrines,
  treasure,
  gateY,
  bossHome,
  rivers,
  water,
} from "./land";
import { World, Software } from "./world";
import {
  goalFor,
  runSpeed,
  cooldownScale,
  slots,
  seedReach,
  isBoss,
  type Game,
  type V,
  B,
  dist,
  move,
} from "./game";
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
let lastMap = -1,
  lastHud = -1;
let w = 0,
  h = 0,
  k = 1,
  wasLow = false;
let center = { x: 0, y: 0 },
  stage = -1;
const pos = new Map<number, V>();

export function init() {
  if (!world && !soft) {
    if (gl) world = new World(screen);
    else soft = new Software();
  }
  w = 0;
  stage = -1;
  lastHud = lastMap = -1;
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
    const dpr = gl
      ? Math.min(devicePixelRatio, low ? 1 : 2)
      : Math.min(devicePixelRatio, (low ? 800 : 1160) / w, 1.35);
    c.canvas.width = w * dpr;
    c.canvas.height = h * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    world?.resize(w, h, low);
    k = Math.min(w / 19.7, h / 12.8);
  }
  const smooth = 1 - Math.exp(-dt * 12);
  let draw = g;
  if (online) {
    const drift = <T extends V & { id: number }>(o: T, me = false): T => {
      const key = 100 * ("i" in o ? 1 : 2) + o.id,
        prev = pos.get(key) ?? { x: o.x, y: o.y };
      if (me && p.hp) {
        move(
          prev,
          state.x * dt * runSpeed(p),
          state.y * dt * runSpeed(p),
          g.stage,
        );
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
  if (stage !== g.stage) {
    el("game").dataset.stage = String(g.stage);
    pos.clear();
  }
  stage = g.stage;
  // Widen the view near Crownroot so the tall crown and the ring windup fit on a phone.
  const crown = draw.enemies.find((e) => isBoss(e.type));
  const focus = crown
    ? Math.min(1, Math.max(0, (16 - dist(crown, me)) / 6))
    : 0;
  const zoom = Math.min(w / 19.7, h / 12.8) * (1 - 0.26 * focus);
  k += (zoom - k) * a;
  const look = 1 - 0.68 * focus;
  center.x +=
    (me.x +
      state.ax * 1.15 * look +
      ((crown?.x ?? me.x) - me.x) * focus * 0.32 -
      center.x) *
    a;
  center.y +=
    (me.y -
      1.08 +
      state.ay * 1.24 * look +
      ((crown?.y ?? me.y) - me.y - 1.5) * focus * 0.32 -
      center.y) *
    a;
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
  // Dappled rays and cool edge shade tie the models to the painted ground.
  const night = me.y < -103;
  const edges = c.createRadialGradient(
    w * 0.5,
    h * 0.5,
    h * 0.19,
    w * 0.5,
    h * 0.5,
    Math.hypot(w, h) * 0.51,
  );
  edges.addColorStop(0, "#042e4600");
  edges.addColorStop(0.64, "#04374d11");
  edges.addColorStop(1, night ? "#161447a6" : "#02354885");
  c.fillStyle = edges;
  c.fillRect(0, 0, w, h);
  if (!low) {
    c.save();
    const drift = Math.sin(t * 0.29) * k * 0.35;
    c.transform(1, 0, 0.47, 1, drift, 0);
    const light = c.createLinearGradient(0, 0, 0, h * 0.94);
    const beam = night ? "#81ecff" : "#ffefaf";
    light.addColorStop(0, beam + "3d");
    light.addColorStop(0.52, beam + "14");
    light.addColorStop(1, beam + "00");
    c.fillStyle = light;
    for (const offset of [-0.14, 0.22, 0.71]) {
      const x = w * offset + Math.sin(offset * 30 + t * 0.23) * k * 0.5;
      for (const [dx, r] of [
        [0, 0.19],
        [0.33, 0.64],
        [1.1, 0.085],
        [1.45, 1.42],
      ]) {
        c.beginPath();
        c.moveTo(x + dx * k, 0);
        c.lineTo(x + (dx + r) * k, 0);
        c.lineTo(x + (dx + r * 1.6) * k, h);
        c.lineTo(x + (dx - r * 0.4) * k, h);
        c.closePath();
        c.fill();
      }
    }
    c.restore();
  }
  const fall = g.fx.find((f) => f.kind === "fall");
  const opened = g.fx.some((f) => f.kind === "open");
  if (!g.cleared && Math.abs(me.y - gateY) < 16) {
    const y = Y({ x: 4, y: gateY });
    const mist = c.createLinearGradient(0, y - 2 * k, 0, y);
    mist.addColorStop(0, "#a260ff00");
    mist.addColorStop(1, "#aa65ffc4");
    c.fillStyle = mist;
    c.fillRect(0, y - 2 * k, w, k * 2);
    for (let j = 0; j < w; j += 0.4 * k)
      circle(j, y - k * ((t * 0.7 + j * 0.137) % 1.65), 0.061 * k, "#ffe6ff");
    if (me.y < gateY + 4) label(w / 2, y - k, "Defeat Crownroot to pass");
  }
  const goal = goalFor(g, p);
  const mini = el("mini") as HTMLCanvasElement;
  if (t - lastMap > 0.095) {
    drawMap(mini, g, id, false);
    lastMap = t;
  }
  for (const obj of nearby(me.x, me.y, 18, 14)) {
    if (obj.kind !== 11 && obj.kind !== 12) continue;
    const crystal = obj.kind === 12;
    const x = X(obj),
      y = Y(obj) - k * obj.s * (crystal ? 1.62 : 0.98);
    const radius =
      k * (crystal ? 0.95 : 0.77) * (0.93 + 0.075 * Math.sin(t * 3 + obj.x));
    const halo = c.createRadialGradient(x, y, 0, x, y, radius);
    halo.addColorStop(0, crystal ? "#caffffca" : "#fffabbce");
    halo.addColorStop(0.38, crystal ? "#66fff967" : "#ffb12861");
    halo.addColorStop(1, crystal ? "#64fbff00" : "#ffac2500");
    c.fillStyle = halo;
    c.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
  // The motes stay anchored to woodland clearings as the camera moves.
  for (
    let i = Math.floor((me.x - 18) / 5);
    i <= Math.ceil((me.x + 18) / 5);
    i++
  )
    for (
      let j = Math.floor((me.y - 12) / 5);
      j <= Math.ceil((me.y + 12) / 5);
      j++
    ) {
      const seed = i * 87 + j * 39;
      const glow = Math.sin(t * 1.9 + seed);
      if (glow < 0.2) continue;
      const spark = {
        x: i * 5 + 1.9 * Math.cos(seed + t * 0.44),
        y: j * 5 + 2 * Math.sin(seed - t * 0.57),
      };
      const x = X(spark),
        y = Y(spark);
      circle(x, y, k * 0.19 * glow, me.y < -102 ? "#96ffff44" : "#ffed8d55");
      circle(x, y, k * 0.068 * glow, me.y < -102 ? "#d4ffff" : "#fff9b4");
    }
  for (const river of rivers)
    if (Math.abs(me.y - river.y) < 17) {
      for (let n = 0; n < 40; n++) {
        const x =
          Math.floor(me.x / 20) * 20 - 25 + ((n * 17.69 + t * 1.1) % 64);
        if (river.bridges.some((b) => Math.abs(x - b) < 2.54)) continue;
        const f = { x, y: water(x, river.y) + Math.sin(3.7 * n) * 2.35 };
        circle(
          X(f),
          Y(f),
          k * (0.15 + 0.1 * Math.sin(3 * t + n)),
          "#e4ffffa6",
          "",
          1,
          0.16,
        );
      }
    }
  for (const pt of [...shrines, ...treasure]) {
    if (dist(me, pt) > 13) continue;
    const done = treasure.includes(pt)
      ? g.found.includes(treasure.indexOf(pt))
      : me[slots[shrines.findIndex((s) => s === pt)]];
    if (done) continue;
    const x = X(pt),
      y = Y(pt);
    const chest = treasure.includes(pt);
    const radius = chest ? 0.95 : 2.06;
    if (!chest && pt.y < gateY) {
      for (let j = 0; j < 3; j++) {
        const ripple = (t * 0.43 + j / 3) % 1;
        circle(x, y, k * (0.2 + 1.8 * ripple), "", "#c7ffffa6", 1.4, tilt);
      }
    }
    circle(x, y, k * radius, "#ffe9851f", "#fff7be", 1.8, tilt);
    for (let j = 0; j < 12; j++) {
      const a = t + (j * tau) / 12,
        b = (t * 0.6 + j * 1.37) % 1;
      circle(
        x + Math.cos(a) * k * radius,
        y + Math.sin(a) * k * radius * tilt - k * b * 1.8,
        k * 0.063,
        "#fff3a9",
      );
    }
    if (dist(pt, me) < 8 && y - k * (chest ? 1.55 : 3.55) > 80)
      label(
        x,
        y - k * (chest ? 1.55 : 3.55),
        chest ? "Star cache" : (pt as typeof bossHome).name,
        "#fff2ad",
      );
  }
  for (let j = 0; j < (low ? 9 : 27); j++) {
    const x = ((j * 151 + t * 21) % (w + 40)) - 20 + Math.sin(j + t) * 15,
      y = ((j * 251 + t * 28) % (h + 45)) - 20;
    c.save();
    c.translate(x, y);
    c.rotate(j + t * 1.2);
    if (me.y < -103) {
      c.shadowBlur = 9;
      c.shadowColor = "#72ffef";
      circle(0, 0, 2 + Math.sin(t * 3 + j), "#adfff0");
    } else circle(0, 0, 4.5, "#ffd1c7c4", "", 1, 0.47);
    c.restore();
  }
  // Keep ground effects behind guardians. Leave the contact point at their feet visible.
  const protectParty = () => {
    for (const q of draw.players) {
      const x = X(q),
        y = Y(q);
      if (!q.hp || x < -k || x > w + k || y < -k || y > h + 2 * k) continue;
      c.beginPath();
      c.rect(0, 0, w, h);
      c.moveTo(x + 0.84 * k, y - 0.94 * k);
      c.ellipse(x, y - 0.94 * k, 0.84 * k, 1.01 * k, 0, 0, tau);
      c.clip("evenodd");
    }
  };
  for (const e of draw.enemies) {
    if (e.type !== 3 || e.charge <= 0 || dist(e, me) > 20) continue;
    const running = e.charge <= B.runTime;
    c.save();
    protectParty();
    warning(
      c,
      X(e),
      Y(e),
      k,
      tilt,
      Math.atan2(e.ay, e.ax),
      Math.min(e.charge, B.runTime) * B.runSpeed,
      1 + B.runTime - e.charge,
      running ? "rush" : "beetle",
    );
    c.restore();
  }
  for (const f of g.fx) {
    const x = X(f),
      y = Y(f),
      a = f.t / f.life,
      r = f.r * k;
    c.save();
    if (f.kind === "fall") {
      const burst = Math.max(0, (f.t - 1) / 1.65),
        charge = Math.min(1, f.t),
        light = f.dx === 5 ? "#88fffb" : "#ffe37a";
      c.globalAlpha = 1 - burst * burst;
      c.shadowColor = light;
      c.shadowBlur = 12;
      const core = charge ** 3 * (1 - burst) ** 6;
      circle(x, y - k * (1 - charge), k * core * 1.45, "#fffdd9");
      if (burst > 0) circle(x, y, k * 7 * Math.sqrt(burst), "", light, 3, tilt);
      for (let j = 0; j < 48; j++) {
        const angle = j * 2.4 + charge * 2 + burst,
          rad = k * ((1 - charge) * 3 + Math.sqrt(burst) * (2 + (j % 6)));
        const lift =
          k *
          ((1 - charge) * (j % 5) * 0.7 +
            Math.sin(burst * Math.PI) * (1 + (j % 4)));
        c.save();
        c.translate(
          x + rad * Math.cos(angle),
          y + rad * tilt * Math.sin(angle) - lift,
        );
        c.rotate(angle + burst * 5);
        circle(
          0,
          0,
          k * (0.1 + 0.08 * charge),
          j % 3 ? light : f.dx === 5 ? "#edabff" : "#ff91b0",
          "",
          1,
          0.43,
        );
        c.restore();
      }
    } else if (f.kind === "dust") {
      protectParty();
      circle(x, y, r, "#92227072", "#ffa9df", 2, tilt);
      circle(x, y, r * (1 - a), "", "#fff9ac", 2, tilt);
      for (let j = 0; j < 8; j++) {
        const theta = (j * tau) / 8 + a * 2;
        circle(
          x + r * Math.cos(theta),
          y + r * tilt * Math.sin(theta),
          k * 0.104,
          "#fff1bd",
        );
      }
    } else if (f.kind === "spark") {
      protectParty();
      c.globalAlpha = 1 - a;
      circle(x, y, r, "#ff7cc6b5", "#fffae2", 3, tilt);
      for (let j = 0; j < 14; j++)
        circle(
          x + r * Math.sin(j * 2.4) * a,
          y + r * tilt * Math.cos(j * 2.4) * a - k * a * (j % 4),
          k * 0.092,
          "#fffbc2",
        );
    } else if (f.kind === "open") {
      c.restore();
      continue;
    } else if (f.kind === "cache") {
      label(x, y - k * (2 + a), "Star seed found · +2 bolt damage", "#ffea7f");
    } else if (f.kind === "heal") {
      c.globalAlpha = 1 - a * a;
      label(x, y - k * (2 + 1.5 * a), "+" + f.r + " HP", "#baf494");
    } else if (f.kind === "fruit") {
      fruitBloom(c, x, y, r, a, tilt);
      const drop = y - (1 - a) * k * 4.7;
      circle(x, drop, k * 0.41, "#b61e50", "#ffbe78", 1.7);
      circle(x - k * 0.1, drop - k * 0.12, k * 0.21, "#ff5c54");
      circle(x - k * 0.16, drop - k * 0.19, k * 0.083, "#fff6b2");
    } else if (f.kind === "lane" || f.kind === "thorn") {
      protectParty();
      warning(c, x, y, k, tilt, Math.atan2(f.dy, f.dx), f.r, a, f.kind);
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
    circle(
      x,
      y,
      k * (s.bonus ? 0.39 : 0.26),
      s.bonus ? "#95fbff" : "#fff9ac",
      s.bonus ? "#8962ff" : "#ff8e16",
      2,
    );
    circle(x, y, k * 0.14, "white");
    c.restore();
  }
  for (const e of draw.enemies) {
    const x = X(e),
      y = Y(e) - k * (isBoss(e.type) ? 4.26 : 1.68);
    if (e.hp < e.max && !isBoss(e.type)) {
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
    if (q.hp && !q.rush) {
      const tx = x + (q.i.ay * 1.32 + q.i.ax * 0.11) * k;
      const ty =
        y +
        ((q.i.ay * 0.11 - q.i.ax * 1.32) * tilt - 1.44 - (q.walk ? 0.14 : 0)) *
          k;
      const radius = k * (0.49 + 0.072 * Math.sin(t * 4));
      const glow = c.createRadialGradient(tx, ty, 0, tx, ty, radius);
      glow.addColorStop(0, "#fffdc9f4");
      glow.addColorStop(0.27, "#ffcf4fbd");
      glow.addColorStop(1, "#ffab2800");
      c.fillStyle = glow;
      c.fillRect(tx - radius, ty - radius, 2 * radius, 2 * radius);
    }
    if (q === me && q.hp) {
      c.beginPath();
      c.ellipse(x, y, k * 0.99, k * 0.99 * tilt, 0, -0.37, Math.PI + 0.37);
      c.lineWidth = 1.65;
      c.strokeStyle = "#fff8c5d6";
      c.stroke();
      if (preview) cone(x, y, state.ax, state.ay, k * seedReach(me), 1);
      if (state.ax || state.ay) {
        const d = Math.atan2(state.ay, state.ax);
        c.save();
        c.translate(x, y);
        c.scale(1, tilt);
        c.rotate(d);
        c.translate(k * Math.max(0, -state.ay) * 1.23, 0);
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
  if (t - lastHud < 0.065) return;
  lastHud = t;
  const boss = g.enemies.find((e) => isBoss(e.type) && dist(e, p) < 15);
  el("objective").textContent = fall
    ? (fall.dx === 5 ? "Vespera" : "Crownroot") + " defeated"
    : opened
      ? "Glowveil Grove opened"
      : boss
        ? (boss.type === 5 ? "Vespera · " : "Crownroot · ") +
          Math.ceil((100 * boss.hp) / boss.max) +
          "%"
        : place(p.y);
  el("next").textContent = fall
    ? ""
    : opened
      ? "Party restored · Follow the trail north"
      : boss
        ? ""
        : goal.name + " · " + Math.ceil(dist(p, goal)) + " m";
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
  if (mode === "touch")
    for (const [key, time, max] of [
      ["seed", p.seed, B.seed],
      ["dash", p.dash, B.dash],
    ] as const) {
      const button = el(key);
      const left = Math.min(1, time / (max * cooldownScale(p)));
      button.style.setProperty("--spent", left * 360 + "deg");
      const text = time > 0 ? Math.max(0.1, time).toFixed(1) + "s" : "";
      if (button.dataset.cooldown !== text) button.dataset.cooldown = text;
    }
  const revive = g.players.some((q) => !q.hp && dist(q, p) < 2.5 && q !== p);
  el("revive").hidden = !revive;
  el("game").classList.toggle("down", !p.hp);
  el("tip").textContent =
    fall || opened
      ? ""
      : !p.hp
        ? "Downed · Wait for a revive"
        : revive
          ? "Hold " +
            (mode === "touch" ? "Revive" : mode === "pad" ? "X" : "E") +
            " to revive"
          : g.fx.some((f) => f.kind === "dust" && dist(f, p) < 5)
            ? "Leave the pink circles before they close"
            : g.enemies.some((e) => e.type === 4 && dist(e, p) < 10)
              ? "Glowmoth · Sidestep its pollen trail"
              : g.enemies.some(
                    (e) =>
                      e.type === 3 && e.charge > B.runTime && dist(e, p) < 10,
                  )
                ? "Dodge the amber leaves"
                : g.fx.some((f) => f.kind === "lane" && dist(f, p) < 13)
                  ? "Step away from the pink thorns"
                  : boss && g.fx.some((f) => f.kind === "ring" && f.t < 0.85)
                    ? "Dash through the root ring"
                    : g.time < 7 && !g.visited.length
                      ? mode === "touch"
                        ? "Move up with the left stick"
                        : mode === "pad"
                          ? "Follow the trail with the left stick"
                          : "Press W to follow the trail"
                      : !g.blooms && g.time < 16
                        ? mode === "touch"
                          ? "Tap Seed, then push the right stick"
                          : mode === "pad"
                            ? "Left trigger to mark, right trigger to bloom"
                            : "Right click to mark, then left click to bloom"
                        : g.found.length === 0 &&
                            treasure.some((pt) => dist(pt, p) < 6)
                          ? "Walk to the chest to open it"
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
