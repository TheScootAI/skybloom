// Coordinates are ground-plane units in the camera's right and forward basis.
export const B = {
  step: 1 / 60,
  speed: 5.3,
  radius: 11.4,
  dash: 1.2,
  seed: 4,
  mark: 3,
  fire: 0.25,
  revive: 2,
  reach: 8.5,
  angle: 0.68,
  waves: [3, 4, 1],
};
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
    perk: 0,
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
};
export type Shot = V & {
  dx: number;
  dy: number;
  life: number;
  owner: number;
  split: boolean;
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
  stage: number;
  time: number;
  wait: number;
  wave: number;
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
    wave: 0,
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
export function enemy(g: Game, type: number, x: number, y: number) {
  const hp =
    type === 2
      ? Math.round(940 * (1 + 0.6 * (g.players.length - 1)))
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
  };
  g.enemies.push(e);
  return e;
}
export function rocks(stage: number) {
  return stage === 1
    ? [
        [-5, -2],
        [5, 2],
        [-3, 5],
        [3, -5],
      ]
    : stage === 0
      ? [
          [-6.5, 3],
          [6.5, -3],
        ]
      : [];
}
export function move(p: V, x: number, y: number, stage: number, r = 0.43) {
  p.x += x;
  p.y += y;
  for (const [cx, cy] of rocks(stage)) {
    const d = len(p.x - cx, p.y - cy) || 0.001;
    if (d < r + 0.8) {
      p.x = cx + ((p.x - cx) * (r + 0.8)) / d;
      p.y = cy + ((p.y - cy) * (r + 0.8)) / d;
    }
  }
  const l = len(p.x, p.y),
    max = B.radius - r;
  if (l > max) {
    p.x *= max / l;
    p.y *= max / l;
  }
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
    p.hp = Math.max(0, p.hp - n);
    p.safe = 0.65;
  }
}
function spawn(g: Game) {
  g.wave++;
  if (g.stage === 2) {
    enemy(g, 2, 0, -3);
    return;
  }
  const count = 3 + g.stage + g.wave + 2 * (g.players.length - 1);
  for (let n = 0; n < count; n++) {
    let a = (n / count) * Math.PI * 2 + g.wave * 1.87;
    enemy(
      g,
      g.stage && n % 3 === 0 ? 1 : 0,
      10 * Math.cos(a),
      10 * Math.sin(a),
    );
  }
}
function mark(e: Enemy, id: number) {
  e.mark = B.mark;
  e.by = id;
}
function bolt(g: Game, p: V, id: number, x: number, y: number, split = false) {
  g.shots.push({ x: p.x, y: p.y, owner: id, dx: x, dy: y, life: 0.95, split });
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
    p.dash = B.dash;
    p.safe = Math.max(p.safe, 0.32);
    p.dx = d.x;
    p.dy = d.y;
    effect(g, p, "dash", 0.28, 1);
  }
  i.dash = false;
  if (p.rush) {
    move(p, p.dx * 18 * dt, p.dy * 18 * dt, g.stage);
    if (p.rush <= dt && p.perk === 3) effect(g, p, "patch", 2.4, 2, p.id);
  } else move(p, i.x * dt * B.speed, i.y * dt * B.speed, g.stage);
  p.walk = !!(i.x || i.y);
  if (i.seed && !p.seed) {
    p.seed = B.seed;
    p.cd = 0.3;
    effect(g, p, "seed", 0.36, B.reach, i.ax, i.ay);
    for (const e of g.enemies) {
      const u = dir(p, e);
      if (
        dist(e, p) < B.reach &&
        (u.x * i.ax + u.y * i.ay > Math.cos(B.angle) || dist(e, p) < 1.35)
      )
        mark(e, p.id);
    }
  }
  i.seed = false;
  if (i.fire && !p.cd) {
    bolt(g, p, p.id, i.ax, i.ay);
    p.cd = B.fire - 0.0001;
  }
}
function hit(g: Game, s: Shot, e: Enemy) {
  const p = g.players.find((p) => p.id === s.owner);
  e.hp -= s.split ? 9 : 14;
  e.hit = 0.11;
  effect(g, e, "hit", 0.17, 0.58);
  if (e.mark) {
    g.blooms++;
    if (e.by !== s.owner) g.team++;
    e.mark = 0;
    effect(g, e, "bloom", 0.45, 3.35);
    for (const o of g.enemies)
      if (dist(o, e) < 3.35) {
        o.hp -= 42;
        o.hit = 0.15;
      }
    if (p?.perk === 2) {
      const o = nearest(
        e,
        g.enemies.filter((o) => o !== e && !o.mark && o.hp > 0),
      );
      if (o) mark(o, p.id);
    }
  }
  if (!s.split && p?.perk === 1) {
    const list = g.enemies
      .filter((o) => o !== e && o.hp > 0)
      .sort((a, b) => dist(a, e) - dist(b, e));
    for (const o of list.slice(0, 2)) {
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
  let speed = 0;
  if (e.type === 2) {
    if (e.cd <= 0) {
      if (e.turn++ % 2 === 0) {
        effect(g, e, "ring", 3, 19);
        e.cd = 4.2;
      } else {
        for (const q of g.players) if (q.hp) effect(g, q, "fruit", 1.35, 2.3);
        for (let k = 0; k < 6; k++)
          effect(
            g,
            { x: 7 * Math.cos(k + g.time), y: 7 * Math.sin(k + g.time) },
            "fruit",
            1.6,
            2,
          );
        if (e.hp < e.max * 0.5 && g.enemies.length < 6)
          for (let j = 0; j < 3; j++)
            enemy(g, 0, Math.cos(j * 2) * 9, Math.sin(j * 2) * 9);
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
  if (speed) {
    let vx = d.x,
      vy = d.y;
    for (const [x, y] of rocks(g.stage)) {
      const t = dir(e, { x, y });
      if (len(x - e.x, y - e.y) < 1.85 && vx * t.x + vy * t.y > 0.55) {
        const s = vx * t.y - vy * t.x > 0 ? 1 : -1;
        vx = s * t.y;
        vy = -s * t.x;
      }
    }
    move(e, vx * dt * speed, vy * dt * speed, g.stage);
  }
  if (e.type !== 2)
    for (const o of g.enemies)
      if (o !== e && dist(o, e) < (o.type === 2 ? 2 : 1.04)) {
        const n = dir(o, e);
        move(e, n.x * dt * 2, n.y * dt * 2, g.stage);
      }
}
export function step(g: Game) {
  const dt = B.step;
  if (g.phase === "pick") {
    g.wait -= dt;
    if (g.wait <= 0 || g.players.every((p) => p.perk)) {
      for (const p of g.players) p.perk ||= 1;
      g.stage = 2;
      g.phase = "play";
      g.wait = 1.5;
    }
    return;
  }
  if (g.phase !== "play") return;
  g.time += dt;
  if (g.wait > 0) {
    g.wait -= dt;
    if (g.wait <= 0) spawn(g);
  }
  for (const p of g.players) act(g, p, dt);
  const shots = g.shots;
  g.shots = [];
  for (const s of shots) {
    s.x += s.dx * dt * 19;
    s.y += s.dy * dt * 19;
    s.life -= dt;
    const target = g.enemies.find(
      (e) =>
        e.hp > 0 &&
        dist(s, e) < (e.type === 2 ? 1.75 : 0.78) &&
        (!s.split || s.life < 0.89),
    );
    if (target) hit(g, s, target);
    else if (s.life > 0 && len(s.x, s.y) < 12.5) g.shots.push(s);
  }
  for (const f of g.fx) {
    f.t += dt;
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
        if (f.kind === "fruit" && dist(p, f) < f.r) hurt(p, 16);
        if (
          f.kind === "lane" &&
          (p.x - f.x) * f.dx + (p.y - f.y) * f.dy > 0 &&
          Math.abs((p.x - f.x) * f.dy - (p.y - f.y) * f.dx) < 0.77
        )
          hurt(p, 12);
      }
    }
  }
  g.fx = g.fx.filter((f) => f.t < f.life);
  for (const e of g.enemies) if (e.hp <= 0) effect(g, e, "poof", 0.32, 1);
  const deadBoss = g.enemies.some((e) => e.type === 2 && e.hp <= 0);
  g.enemies = g.enemies.filter((e) => e.hp > 0);
  for (const e of g.enemies.slice()) ai(g, e, dt);
  if (!g.players.some((p) => p.hp)) {
    g.phase = "lost";
    return;
  }
  if (deadBoss) {
    g.enemies = [];
    g.phase = "win";
    return;
  }
  if (g.wait <= 0 && !g.enemies.length) {
    g.fx = [];
    g.shots = [];
    g.wait = 2;
    if (g.wave >= B.waves[g.stage]) {
      for (const p of g.players) {
        p.hp = Math.min(100, (p.hp || 40) + 35);
        p.x = player(p.id, "").x;
        p.y = 3;
        p.rev = 0;
        p.i = idle();
      }
      g.wave = 0;
      if (g.stage === 0) g.stage = 1;
      else {
        g.phase = "pick";
        g.wait = 20;
      }
    } else for (const p of g.players) if (p.hp) p.hp = Math.min(100, p.hp + 10);
  }
}
