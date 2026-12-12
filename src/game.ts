import { deal, value, type Ranks, type Power } from "./powers";
import {
  queenHome,
  gateY,
  bossHome,
  camps,
  shrines,
  treasure,
  travel,
  wet,
} from "./land";
// Coordinates are ground-plane units in the camera's right and forward basis.
export const B = {
  step: 1 / 60,
  speed: 5.3,

  dash: 1.2,
  seed: 4,
  mark: 3,
  fire: 0.25,
  revive: 2,
  reach: 8.5,
  angle: 0.68,
  thornRadius: 0.77,
  beetleRadius: 1.28,
  runTime: 0.58,
  runSpeed: 15,
};
export const slots = [
  "perk",
  "charm",
  "dawn",
  "briar",
  "ember",
  "star",
] as const;
export type V = { x: number; y: number };
export type Input = {
  x: number;
  y: number;
  ax: number;
  ay: number;
  fire: boolean;
  seed: boolean;
  dash: boolean;
  interact: boolean;
};
export const idle = (): Input => ({
  x: 0,
  y: 0,
  ax: 0,
  ay: -1,
  fire: false,
  seed: false,
  dash: false,
  interact: false,
});
export const len = Math.hypot,
  dist = (a: V, b: V) => len(a.x - b.x, a.y - b.y);
export function dir(a: V, b: V) {
  const d = dist(a, b) || 1;
  return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
}
const norm = (x: number, y: number) => dir({ x: 0, y: 0 }, { x, y });
export function player(id: number, name: string) {
  return {
    id,
    name,
    x: (id % 2 ? 1 : -1) * Math.ceil(id / 2) * 0.8,
    y: 3,
    hp: 100,
    cd: 0,
    seed: 0,
    dash: 0,
    safe: 0,
    rush: 0,
    dx: 0,
    dy: 0,
    rev: 0,
    ranks: {} as Ranks,
    offers: [] as Power[],
    perk: 0,
    charm: 0,
    dawn: 0,
    briar: 0,
    ember: 0,
    star: 0,
    kills: 0,
    shotsFired: 0,
    blooms: 0,
    healing: 0,
    walk: false,
    i: idle(),
  };
}
export type Player = ReturnType<typeof player>;
export type Enemy = V & {
  id: number;
  type: number;
  hp: number;
  max: number;
  mark: number;
  by: number;
  cd: number;
  hit: number;
  ax: number;
  ay: number;
  turn: number;
  charge: number;
  lastHit: number;
  home: V;
};
export type Shot = V & {
  dx: number;
  dy: number;
  life: number;
  owner: number;
  split: boolean;
  bonus?: number;
};
export type Effect = V & {
  kind: string;
  id: number;
  t: number;
  life: number;
  r: number;
  dx: number;
  dy: number;
};
export type Phase = "lobby" | "play" | "pick" | "win" | "lost";
export type Game = {
  phase: Phase;
  // Suggested destination, or the shrine being used during a choice.
  stage: number;
  time: number;
  wait: number;
  visited: number[];
  found: number[];
  awakened: boolean;
  cleared: boolean;
  queen: boolean;
  serial: number;
  blooms: number;
  team: number;
  players: Player[];
  enemies: Enemy[];
  shots: Shot[];
  fx: Effect[];
};
export function game(): Game {
  return {
    phase: "lobby",
    stage: 0,
    time: 0,
    wait: 0,
    visited: [],
    found: [],
    awakened: false,
    cleared: false,
    queen: false,
    serial: 0,
    blooms: 0,
    team: 0,
    players: [],
    enemies: [],
    shots: [],
    fx: [],
  };
}
export function start(g: Game) {
  const ps = g.players.map((p) => player(p.id, p.name));
  Object.assign(g, game(), { phase: "play", players: ps, wait: 1.25 });
}
export function effect(
  g: Game,
  p: V,
  kind: string,
  life: number,
  r: number,
  dx = 0,
  dy = 0,
) {
  g.fx.push({ x: p.x, y: p.y, kind, id: ++g.serial, t: 0, life, r, dx, dy });
}
export const isBoss = (type: number) => type === 2 || type === 5;
export function enemy(g: Game, type: number, x: number, y: number) {
  const hp = isBoss(type)
    ? Math.round(
        (type === 5 ? 2150 : 1340) * (1 + 0.6 * (g.players.length - 1)),
      )
    : type === 4
      ? 95
      : type === 3
        ? 82
        : type === 1
          ? 65
          : 36;
  const e = {
    id: ++g.serial,
    x,
    y,
    type,
    hp,
    max: hp,
    mark: 0,
    by: 0,
    cd: 1 + (g.serial % 4) * 0.33,
    hit: 0,
    ax: 0,
    ay: 1,
    turn: 0,
    charge: 0,
    lastHit: 0,
    home: { x, y },
  };
  g.enemies.push(e);
  return e;
}
export function move(p: V, x: number, y: number, _stage: number, r = 0.43) {
  travel(p, x, y, r);
}
export function input(p: Player, i: Partial<Input>) {
  const val = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v)
      ? Math.min(1, Math.max(-1, v))
      : 0;
  let x = val(i.x),
    y = val(i.y),
    m = Math.max(1, len(x, y));
  let a = norm(val(i.ax), val(i.ay));
  p.i = {
    x: x / m,
    y: y / m,
    ax: a.x,
    ay: a.x || a.y ? a.y : -1,
    fire: !!i.fire,
    interact: !!i.interact,
    seed: !!i.seed || p.i.seed,
    dash: !!i.dash || p.i.dash,
  };
}
function hurt(p: Player, n: number) {
  if (p.safe <= 0 && p.hp > 0) {
    p.hp = Math.max(0, p.hp - Math.max(1, n - value(p, "bark")));
    p.safe = value(p, "ward") || 0.65;
  }
}
function discover(g: Game, random: () => number) {
  for (const p of g.players) {
    if (!p.hp) continue;
    // Awakening a shrine changes the party's powers, never its location.
    const spot = shrines.findIndex(
      (pt, i) => !p[slots[i]] && dist(p, pt) < 2.25,
    );
    if (spot >= 0) {
      g.stage = spot;
      g.phase = "pick";
      g.wait = 20;
      for (const q of g.players) {
        q.offers = deal(q.ranks, random);
        q.i = idle();
        q.hp = Math.min(100, q.hp + 35);
        q.rev = 0;
        q.safe = 2;
      }
      return;
    }
    for (let j = 0; j < treasure.length; j++)
      if (!g.found.includes(j) && dist(p, treasure[j]) < 1.6) {
        g.found.push(j);
        effect(g, p, "cache", 1.8, 1);
        for (const q of g.players)
          if (q.hp) {
            q.hp = Math.min(100, q.hp + 25);
            effect(g, q, "bloom", 0.58, 2);
          }
      }
    for (let j = 0; j < camps.length; j++) {
      const camp = camps[j];
      if (camp.y < gateY && !g.cleared) continue;
      if (g.visited.includes(j) || dist(p, camp) > 9) continue;
      g.visited.push(j);
      const n = 2 + (j % 3) + g.players.length - 1;
      for (let k = 0; k < n; k++) {
        const angle = (k * 2 * Math.PI) / n + j * 1.77;
        const x = camp.x + Math.sin(angle) * 2,
          y = camp.y + Math.cos(angle) * 2;
        const kind =
          camp.y < gateY && (k === 0 || k === 3)
            ? 4
            : j > 0 && k === 0 && j % 2
              ? 3
              : j > 1 && k % 3 === 0
                ? 1
                : 0;
        enemy(g, kind, wet(x, y) ? camp.x : x, wet(x, y) ? camp.y : y);
      }
    }
    if (g.cleared && !g.queen && dist(p, queenHome) < 11.8) {
      g.queen = true;
      enemy(g, 5, queenHome.x, queenHome.y);
    }
    if (!g.awakened && dist(bossHome, p) < 11.8) {
      g.awakened = true;
      enemy(g, 2, bossHome.x, bossHome.y);
    }
  }
  // Put distant encounters to sleep to keep snapshots small.
  for (const j of [...g.visited]) {
    const camp = camps[j];
    if (g.players.some((q) => dist(q, camp) < 32)) continue;
    const active = g.enemies.filter(
      (e) => dist(e.home, camp) < 2.1 && !isBoss(e.type),
    );
    if (!active.length) continue;
    g.visited = g.visited.filter((i) => i !== j);
    g.enemies = g.enemies.filter((e) => !active.includes(e));
  }
}
function mark(e: Enemy, id: number) {
  e.mark = B.mark;
  e.by = id;
}
function bolt(g: Game, p: V, id: number, x: number, y: number, split = false) {
  const shot: Shot = {
    x: p.x,
    y: p.y,
    owner: id,
    dx: x,
    dy: y,
    life: 0.95,
    split,
  };
  g.shots.push(shot);
  return shot;
}
function act(g: Game, p: Player, dt: number) {
  const i = p.i;
  for (const k of ["safe", "seed", "dash", "cd", "rush"] as const)
    p[k] = Math.max(0, p[k] - dt);
  if (!p.hp) {
    const friend = g.players.find(
      (q) => q.hp && q.i.interact && dist(p, q) < 2.5,
    );
    p.rev = friend ? p.rev + dt : 0;
    if (p.rev >= B.revive) {
      p.hp = 55;
      p.safe = 2;
      p.rev = 0;
      effect(g, p, "bloom", 0.45, 1.8);
    }
    return;
  }
  if (i.dash && !p.dash) {
    const d = i.x || i.y ? norm(i.x, i.y) : { x: i.ax, y: i.ay };
    p.rush = 0.16;
    p.dash = B.dash * cooldownScale(p);
    p.safe = Math.max(p.safe, value(p, "slip") || 0.32);
    p.dx = d.x;
    p.dy = d.y;
    effect(g, p, "dash", 0.28, 1);
    const radius = value(p, "dust");
    if (radius) {
      effect(g, p, "bloom", 0.35, radius);
      for (const e of g.enemies) if (dist(p, e) < radius) mark(e, p.id);
    }
  }
  i.dash = false;
  if (p.rush) {
    move(p, p.dx * 18 * dt, p.dy * 18 * dt, g.stage);
    if (p.rush <= dt && p.ranks.patch)
      effect(g, p, "patch", 2.4, value(p, "patch"), p.id);
  } else move(p, i.x * dt * runSpeed(p), i.y * dt * runSpeed(p), g.stage);
  p.walk = !!(i.x || i.y);
  if (i.seed && !p.seed) {
    p.seed = B.seed * cooldownScale(p);
    p.cd = 0.3;
    if (p.ranks.warm && p.hp < 100) {
      const amount = Math.min(value(p, "warm"), 100 - p.hp);
      p.hp += amount;
      p.healing += amount;
      effect(g, p, "heal", 0.76, amount);
    }
    const reach = seedReach(p);
    effect(g, p, "seed", 0.36, reach, i.ax, i.ay);
    for (const e of g.enemies) {
      const u = dir(p, e);
      if (
        dist(e, p) < reach &&
        (u.x * i.ax + u.y * i.ay > Math.cos(B.angle) || dist(e, p) < 1.35)
      ) {
        mark(e, p.id);
        e.mark = value(p, "green") || B.mark;
      }
    }
  }
  i.seed = false;
  if (i.fire && !p.cd) {
    p.shotsFired++;
    const shot = bolt(g, p, p.id, i.ax, i.ay);
    if (p.ranks.star && p.shotsFired % 3 === 0) shot.bonus = value(p, "star");
    p.cd = (value(p, "fire") / 60 || B.fire) - 0.0001;
  }
}
function hit(g: Game, s: Shot, e: Enemy) {
  const p = g.players.find((p) => p.id === s.owner);
  e.lastHit = s.owner;
  e.hp -=
    (s.split ? 9 : 14) +
    g.found.length * 2 +
    value(p, "sun") +
    (p && p.hp < 50 ? value(p, "surge") : 0) +
    (e.mark ? value(p, "thorn") : 0) +
    (s.bonus ?? 0);
  e.hit = 0.11;
  effect(g, e, "hit", 0.17, 0.58);
  if (e.mark) {
    g.blooms++;
    if (p) p.blooms++;
    if (p?.ranks.dew)
      for (const q of g.players) {
        if (!q.hp || q.hp >= 100) continue;
        const amount = Math.min(value(p, "dew"), 100 - q.hp);
        q.hp += amount;
        p.healing += amount;
        effect(g, q, "heal", 0.76, amount);
      }
    if (e.by !== s.owner) g.team++;
    e.mark = 0;
    if (p?.ranks.kindle) {
      p.dash = 0;
      p.seed = Math.max(0, p.seed - value(p, "kindle"));
    }
    const radius = value(p, "deep") || 3.35;
    effect(g, e, "bloom", 0.45, radius);
    for (const o of g.enemies)
      if (o.hp > 0 && dist(o, e) < radius) {
        o.lastHit = s.owner;
        o.hp -= 42 + value(p, "wild");
        o.hit = 0.15;
      }
    if (p?.ranks.roots) {
      const next = g.enemies
        .filter((o) => o !== e && !o.mark && o.hp > 0 && dist(o, e) < 10)
        .sort((a, b) => dist(a, e) - dist(b, e));
      for (const o of next.slice(0, value(p, "roots"))) mark(o, p.id);
    }
  }
  if (!s.split && p?.ranks.fork) {
    const list = g.enemies
      .filter((o) => o !== e && o.hp > 0)
      .sort((a, b) => dist(a, e) - dist(b, e));
    for (const o of list.slice(0, value(p, "fork"))) {
      const d = dir(e, o);
      bolt(g, e, p.id, d.x, d.y, true);
    }
  }
}
function nearest<T extends V>(p: V, list: T[]) {
  return list.reduce<T | undefined>(
    (a, b) => (!a || dist(p, b) < dist(p, a) ? b : a),
    undefined,
  );
}
function ai(g: Game, e: Enemy, dt: number) {
  const p = nearest(
    e,
    g.players.filter((p) => p.hp),
  );
  if (!p) return;
  const d = dir(e, p),
    l = dist(e, p);
  e.cd -= dt;
  e.mark = Math.max(0, e.mark - dt);
  e.hit = Math.max(0, e.hit - dt);
  const leash = isBoss(e.type) ? 15 : 12;
  if (l > leash || dist(e, e.home) > leash) {
    const back = dir(e, e.home);
    e.charge = 0;
    if (dist(e, e.home) > 0.3)
      move(e, back.x * dt * 3, back.y * dt * 3, g.stage);
    return;
  }
  let speed = 0;
  if (e.type === 4 || e.type === 5) {
    const queen = e.type === 5,
      rage = queen && e.hp < e.max / 2;
    if (e.cd <= 0) {
      const radial = queen && e.turn++ % 2 === 1;
      if (radial) {
        // A rotating wreath leaves gaps between petals.
        for (let j = 0; j < 10; j++) {
          const angle = (j * Math.PI) / 5 + g.time;
          effect(
            g,
            { x: e.x + 6 * Math.sin(angle), y: e.y + 6 * Math.cos(angle) },
            "dust",
            1.45,
            1.65,
          );
        }
        if (rage) effect(g, e, "ring", 3, 19);
      } else {
        for (const q of queen ? g.players : [p]) {
          if (!q.hp || dist(q, e) > 15) continue;
          const v = dir(e, q);
          for (let j = -1; j <= 1; j++)
            effect(
              g,
              { x: q.x + j * 2.5 * v.x, y: q.y + j * 2.5 * v.y },
              "dust",
              1.25 + j * 0.21,
              queen ? 1.85 : 1.52,
            );
        }
      }
      e.cd = queen ? (rage ? 2.55 : 3.1) : 3.6;
    }
    if (l > 6) speed = queen ? 1.35 : 1.95;
    else if (l < 2.5) speed = -1.25;
    if (queen && l < 1.75) hurt(p, 12);
  } else if (e.type === 3) {
    // Face the target during pursuit, then lock direction for the whole charge.
    if (e.charge > 0) {
      e.charge = Math.max(0, e.charge - dt);
      if (e.charge < B.runTime) {
        {
          move(
            e,
            e.ax * dt * B.runSpeed,
            e.ay * dt * B.runSpeed,
            g.stage,
            0.68,
          );
          for (const q of g.players)
            if (dist(e, q) < B.beetleRadius) hurt(q, 14);
        }
      }
      return;
    }
    if (e.cd <= 0) {
      e.ax = d.x;
      e.ay = d.y;
      e.charge = 1 + B.runTime;
      e.cd = 4.7;
      return;
    }
    if (e.cd < 2.45 && l > 3) speed = 1.95;
  } else if (e.type === 2) {
    if (e.cd <= 0) {
      if (e.turn++ % 2 === 0) {
        effect(g, e, "ring", 3, 19);
        e.cd = 4.2;
      } else {
        for (const q of g.players) if (q.hp) effect(g, q, "fruit", 1.35, 2.3);
        for (let k = 0; k < 6; k++)
          effect(
            g,
            {
              x: e.x + 7 * Math.cos(k + g.time),
              y: e.y + 7 * Math.sin(k + g.time),
            },
            "fruit",
            1.6,
            2,
          );
        if (
          e.hp < e.max * 0.5 &&
          g.enemies.filter((o) => dist(e, o) < 12).length < 6
        )
          for (let j = 0; j < 3; j++)
            enemy(g, 0, e.x + Math.cos(j * 2) * 8, e.y + Math.sin(j * 2) * 8);
        e.cd = 3.7;
      }
    }
    if (l > 2.5 && e.cd < 2.2) speed = 0.85;
    if (l < 1.9) hurt(p, 13);
  } else if (e.type === 1) {
    if (e.cd <= 0) {
      effect(g, e, "lane", 1.05, 22, d.x, d.y);
      e.cd = 3.7;
    }
    if (l > 8 && e.cd < 2.7) speed = 1.35;
  } else {
    speed = l > 0.82 ? 1.35 + g.stage * 0.27 + (e.id % 5) * 0.09 : 0;
    if (l < 1.05 && e.cd <= 0) {
      hurt(p, 10);
      e.cd = 1.25;
    }
  }
  e.ax = d.x;
  e.ay = d.y;
  if (speed && e.mark)
    speed *=
      1 -
      value(
        g.players.find((q) => q.id === e.by),
        "frost",
      ) /
        100;
  if (speed) {
    let vx = d.x,
      vy = d.y;
    move(e, vx * dt * speed, vy * dt * speed, g.stage);
  }
  if (!isBoss(e.type))
    for (const o of g.enemies)
      if (o !== e && dist(o, e) < (isBoss(o.type) ? 2 : 1.04)) {
        const n = dir(o, e);
        move(e, n.x * dt * 2, n.y * dt * 2, g.stage);
      }
}
export function rewardKey(g: Game) {
  return slots[g.stage];
}
export const seedReach = (p: Player) => value(p, "vine") || B.reach;
export const cooldownScale = (p: Player) => 1 - value(p, "wind") / 100;
export const runSpeed = (p: Player) => B.speed * (1 + value(p, "stride") / 100);
export function goalFor(g: Game, p: Player) {
  if (!g.cleared)
    return g.awakened
      ? bossHome
      : (shrines.slice(0, 2).find((_, i) => !p[slots[i]]) ?? bossHome);
  if (g.queen) return queenHome;
  return (
    shrines.find((pt, i) => i >= 2 && !p[slots[i]] && pt.y <= p.y + 9) ??
    queenHome
  );
}
export function choose(g: Game, p: Player, choice: number) {
  if (g.phase !== "pick" || ![1, 2, 3].includes(choice)) return;
  p[rewardKey(g)] = choice;
}
export function step(g: Game, random = Math.random) {
  const dt = B.step;
  if (g.phase === "pick") {
    const key = rewardKey(g);
    if (g.players.length > 1) g.wait -= dt;
    if (g.wait <= 0 || g.players.every((p) => p[key])) {
      for (const p of g.players) {
        p[key] ||= 1;
        const selected = p.offers[p[key] - 1];
        if (selected)
          p.ranks[selected] = Math.min(3, (p.ranks[selected] ?? 0) + 1);
        p.offers = [];
        p.i = idle();
      }
      g.stage = g.players.some((p) => !p.perk)
        ? 0
        : g.players.some((p) => !p.charm)
          ? 1
          : 2;
      g.phase = "play";
      g.wait = 1.5;
    }
    return;
  }
  if (g.phase !== "play") return;
  g.time += dt;
  const fall = g.fx.find((f) => f.kind === "fall");
  if (fall) {
    fall.t += dt;
    if (fall.t >= fall.life) {
      g.fx = [];
      g.enemies = [];
      if (fall.dx === 5) g.phase = "win";
      else {
        g.cleared = true;
        effect(g, bossHome, "open", 3, 1);
      }
    }
    return;
  }
  for (const p of g.players) {
    act(g, p, dt);
    if (!g.cleared) p.y = Math.max(p.y, gateY + 0.6);
  }
  discover(g, random);
  if (g.phase !== "play") return;
  const shots = g.shots;
  g.shots = [];
  for (const s of shots) {
    s.x += s.dx * dt * 19;
    s.y += s.dy * dt * 19;
    s.life -= dt;
    const target = g.enemies.find(
      (e) =>
        e.hp > 0 &&
        (!isBoss(e.type) || g.players.some((p) => p.hp && dist(p, e) < 14)) &&
        dist(s, e) < (isBoss(e.type) ? 1.75 : 0.78) &&
        (!s.split || s.life < 0.89),
    );
    if (target) hit(g, s, target);
    else if (s.life > 0) g.shots.push(s);
  }
  const bursts: Effect[] = [];
  for (const f of g.fx) {
    f.t += dt;
    if ((f.kind === "dust" || f.kind === "lane") && f.t >= f.life)
      bursts.push(f);
    if (f.kind === "patch")
      for (const e of g.enemies) if (dist(e, f) < f.r) mark(e, f.dx);
    for (const p of g.players) {
      if (
        f.kind === "ring" &&
        f.t > 0.6 &&
        Math.abs(dist(p, f) - (f.t - 0.6) * 8) < 0.36
      )
        hurt(p, 16);
      if (f.t >= f.life) {
        if (f.kind === "dust" && dist(p, f) < f.r) hurt(p, 13);
        if (f.kind === "fruit" && dist(p, f) < f.r) hurt(p, 16);
        if (
          f.kind === "lane" &&
          (p.x - f.x) * f.dx + (p.y - f.y) * f.dy > 0 &&
          dist(p, f) < f.r &&
          Math.abs((p.x - f.x) * f.dy - (p.y - f.y) * f.dx) < B.thornRadius
        )
          hurt(p, 12);
      }
    }
  }
  g.fx = g.fx.filter((f) => f.t < f.life);
  for (const f of bursts)
    effect(g, f, f.kind === "dust" ? "spark" : "thorn", 0.29, f.r, f.dx, f.dy);
  for (const e of g.enemies)
    if (e.hp <= 0) {
      const killer = g.players.find((p) => p.id === e.lastHit);
      if (killer) {
        killer.kills++;
        killer.seed = Math.max(0, killer.seed - value(killer, "echo"));
        const amount = Math.min(100 - killer.hp, value(killer, "harvest"));
        if (killer.hp && amount) {
          killer.hp += amount;
          killer.healing += amount;
          effect(g, killer, "heal", 0.76, amount);
        }
      }
      effect(g, e, "poof", 0.32, 1);
    }
  const deadBoss = g.enemies.find((e) => isBoss(e.type) && e.hp <= 0);
  if (deadBoss) {
    g.fx = [];
    g.shots = [];
    g.enemies = [deadBoss];
    deadBoss.hp = 0;
    deadBoss.hit = 0;
    deadBoss.mark = 0;
    effect(g, deadBoss, "fall", 2.65, 6, deadBoss.type);
    for (const p of g.players) {
      p.hp = 100;
      p.safe = 2;
      p.rev = p.cd = p.rush = p.seed = p.dash = 0;
      p.walk = false;
      p.i = idle();
    }
    return;
  }
  g.enemies = g.enemies.filter((e) => e.hp > 0);
  for (const e of g.enemies.slice()) ai(g, e, dt);
  if (!g.players.some((p) => p.hp)) {
    g.phase = "lost";
    return;
  }
}
