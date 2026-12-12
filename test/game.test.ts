import { shrines, road, treasure, travel, wet, trails } from "../src/land";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  game,
  choose,
  rewardKey,
  slots,
  goalFor,
  start,
  player,
  step,
  input,
  enemy,
  dir,
  dist,
  effect,
  type Game,
} from "../src/game";
import { room, dispatch, advance } from "../src/room";
function fresh(n = 1) {
  const g = game();
  for (let id = 1; id <= n; id++) g.players.push(player(id, "Fern"));
  start(g);
  g.wait = 100;
  return g;
}
function ticks(g: Game, n: number) {
  for (let j = 0; j < n; j++) step(g);
}
test("shared bloom consumes a mark once even for simultaneous shots", () => {
  const g = fresh(3),
    e = enemy(g, 2, 0, 0);
  for (const p of g.players) {
    p.x = 0;
    p.y = 2;
  }
  input(g.players[0], { seed: true, ay: -1 });
  for (const p of g.players.slice(1)) input(p, { fire: true, ay: -1 });
  step(g);
  assert.equal(g.blooms, 1);
  assert.equal(g.team, 1);
  assert.equal(e.mark, 0);
  assert.equal(e.max - e.hp, 70);
});
test("mark expires after three seconds, cast has recovery and a cooldown", () => {
  const g = fresh(),
    p = g.players[0],
    e = enemy(g, 1, p.x, p.y - 5);
  input(p, { seed: true, ay: -1, fire: true });
  step(g);
  assert.ok(e.mark);
  assert.equal(g.shots.length, 0);
  input(p, {});
  ticks(g, 181);
  assert.equal(e.mark, 0);
  assert.ok(p.seed > 0);
  ticks(g, 60);
  assert.equal(p.seed, 0);
});
test("dash avoids damage then enters cooldown", () => {
  const g = fresh(),
    p = g.players[0];
  effect(g, p, "fruit", 0.05, 6);
  input(p, { dash: true, x: 1 });
  ticks(g, 11);
  assert.equal(p.hp, 100);
  assert.ok(p.x > 3);
  assert.ok(p.dash > 0);
  ticks(g, 16);
  effect(g, p, "fruit", 0.01, 6);
  step(g);
  assert.equal(p.hp, 84);
});
test("revive requires a sustained nearby ally, rematch resets progression", () => {
  const g = fresh(2),
    [p, q] = g.players;
  p.hp = 0;
  input(q, { interact: true });
  ticks(g, 119);
  assert.equal(p.hp, 0);
  ticks(g, 3);
  assert.equal(p.hp, 55);
  p.perk = 3;
  g.blooms = 4;
  enemy(g, 2, 0, 0);
  start(g);
  assert.deepEqual(g, freshStart());
  function freshStart() {
    const r = fresh(2);
    r.wait = 1.25;
    return r;
  }
});
test("room cap, host handoff, isolation, stale input and late join", () => {
  const a = room(0),
    b = room(0);
  const act = (n: number, op: "create" | "join" | "start" | "leave" | "sync") =>
    dispatch(a, { op, token: "p" + String(n).repeat(32) }, 0);
  for (let n = 1; n <= 4; n++) act(n, "join");
  assert.throws(() => act(5, "join"), /full/);
  act(1, "leave");
  act(2, "start");
  assert.equal(b.g.phase, "lobby");
  assert.throws(() => act(5, "join"), /progress/);
  const p = a.g.players[0];
  input(p, { x: 1, fire: true });
  advance(a, 500);
  assert.equal(p.i.x, 0);
  assert.equal(p.i.fire, false);
});
for (const count of [1, 4])
  test("complete playable run for " + count + " guardians", () => {
    const g = fresh(count);
    const goal = g.players.map(() => 1);
    g.wait = 0.1;
    for (let tick = 0; tick < 60 * 330; tick++) {
      if (g.phase === "pick") g.players.forEach((p) => choose(g, p, 1));
      if (["win", "lost"].includes(g.phase)) break;
      for (const p of g.players) {
        let n = goal[p.id - 1];
        if (n < road.length - 1 && dist(p, road[n]) < 0.45) n++;
        goal[p.id - 1] = n;
        const e = g.enemies
          .filter((o) => dist(o, p) < 11)
          .sort((a, b) => dist(p, a) - dist(p, b))[0];
        const d = dir(p, road[n]);
        const a = e ? dir(p, e) : d;
        const travel = e && dist(e, p) < 6 ? 0 : 1;
        const evading =
          e &&
          g.awakened &&
          (dist(e, p) < 4 ||
            g.fx.some((f) => f.kind === "fruit" && dist(p, f) < f.r));
        input(p, {
          ax: a.x,
          ay: a.y,
          fire: !!e,
          x: evading ? -a.y : d.x * travel,
          y: evading ? a.x : d.y * travel,
          seed: !!e && dist(p, e) < 7,
          dash: g.fx.some(
            (f) =>
              f.kind === "ring" && Math.abs(dist(p, f) - (f.t - 0.6) * 8) < 1,
          ),
        });
      }
      step(g, () => 0);
    }
    console.log({
      count,
      stage: g.stage,
      time: g.time,
      blooms: g.blooms,
      goal,
      position: g.players.map((p) => [p.x, p.y, p.hp]),
    });
    assert.equal(g.phase, "win");
    for (const p of g.players) assert.ok(slots.every((key) => p[key] === 1));
  });
test("all nine combinations of the first two card selections persist across encounters", () => {
  for (const perk of [1, 2, 3])
    for (const charm of [1, 2, 3]) {
      const g = fresh(),
        p = g.players[0];
      Object.assign(p, shrines[0]);
      step(g);
      assert.equal(rewardKey(g), "perk");
      assert.equal(g.phase, "pick");
      ticks(g, 1300);
      assert.equal(g.stage, 0);
      choose(g, p, perk);
      step(g);
      assert.equal(g.stage, 1);
      assert.equal(p.perk, perk);
      Object.assign(p, shrines[1]);
      step(g);
      assert.equal(rewardKey(g), "charm");
      choose(g, p, charm);
      step(g);
      assert.equal(g.stage, 2);
      assert.equal(p.charm, charm);
      assert.equal(p.perk, perk);
    }
});
test("co-op reward timer supplies only missing picks", () => {
  const g = fresh(2);
  g.phase = "pick";
  g.wait = 0.2;
  choose(g, g.players[1], 3);
  ticks(g, 14);
  assert.equal(g.phase, "play");
  assert.deepEqual(
    g.players.map((p) => p.perk),
    [1, 3],
  );
});
test("dewheart heals living teammates without exceeding max health", () => {
  const g = fresh(3),
    [a, b, c] = g.players;
  a.hp = 90;
  a.ranks.dew = 1;
  b.hp = 97;
  c.hp = 0;
  const e = enemy(g, 2, a.x, a.y - 2);
  e.mark = 2;
  e.by = b.id;
  input(a, { fire: true, ay: -1 });
  step(g);
  assert.deepEqual(
    g.players.map((p) => p.hp),
    [97, 100, 0],
  );
  assert.equal(a.healing, 10);
  assert.equal(g.team, 1);
});
test("windglass halves ability timers and sunstone fires faster", () => {
  const g = fresh(),
    p = g.players[0];
  p.ranks.wind = 1;
  input(p, { dash: true, seed: true });
  step(g);
  assert.equal(p.dash, 0.6);
  assert.equal(p.seed, 2);
  p.ranks = { fire: 1 };
  ticks(g, 30);
  input(p, { fire: true });
  ticks(g, 13);
  assert.equal(g.shots.length, 2);
});
test("beetles commit to a visible path and can be sidestepped", () => {
  for (const evade of [true, false]) {
    const g = fresh(),
      p = g.players[0],
      e = enemy(g, 3, p.x, p.y - 5);
    e.cd = 0;
    step(g);
    if (evade) input(p, { x: 1 });
    ticks(g, 55);
    assert.equal(e.ay, 1);
    assert.equal(p.hp, 100);
    assert.equal(e.y, -2);
    ticks(g, 40);
    assert.equal(p.hp, evade ? 100 : 86);
  }
});
test("rivers enforce crossings in both directions", () => {
  const p = { x: 4, y: -47 };
  for (let i = 0; i < 120; i++) travel(p, 0, -0.09);
  assert.ok(p.y < -57);
  for (let i = 0; i < 120; i++) travel(p, 0, 0.09);
  assert.ok(p.y > -48);
  const q = { x: 11, y: -47 };
  for (let i = 0; i < 120; i++) travel(q, 0, -0.09);
  assert.ok(q.y > -52);
  assert.equal(wet(q.x, q.y), false);
});
test("star caches reward the party once and a rematch resets the world", () => {
  const g = fresh(2);
  Object.assign(g.players[0], treasure[0]);
  g.players[1].hp = 47;
  step(g);
  step(g);
  assert.equal(g.players[1].hp, 72);
  assert.equal(g.found.length, 1);
  start(g);
  assert.deepEqual(g.found, []);
  assert.deepEqual(g.visited, []);
});
test("an idle player at the trailhead never advances or gets a new wave", () => {
  const g = fresh();
  ticks(g, 1800);
  assert.equal(g.enemies.length, 0);
  assert.equal(g.stage, 0);
});

test("upgrades work in reverse order without repeating either shrine", () => {
  const g = fresh(),
    p = g.players[0];
  Object.assign(p, shrines[1]);
  step(g);
  assert.equal(rewardKey(g), "charm");
  choose(g, p, 2);
  ticks(g, 3);
  assert.equal(g.phase, "play");
  assert.equal(p.charm, 2);
  assert.equal(g.stage, 0);
  Object.assign(p, shrines[0]);
  step(g);
  assert.equal(rewardKey(g), "perk");
  choose(g, p, 3);
  ticks(g, 3);
  assert.equal(g.stage, 2);
  assert.equal(p.perk, 3);
  assert.equal(p.charm, 2);
  Object.assign(p, shrines[1]);
  step(g);
  assert.equal(g.phase, "play");
});
test("all nine trails can be walked both ways without getting stuck or swimming", () => {
  for (const trail of trails)
    for (const path of [trail, [...trail].reverse()]) {
      const p = { ...path[0] };
      for (const target of path.slice(1)) {
        for (let n = 0; n < 500 && dist(p, target) > 0.1; n++) {
          const delta = 0.08 / dist(p, target);
          travel(p, (target.x - p.x) * delta, (target.y - p.y) * delta);
          assert.equal(wet(p.x, p.y), false);
        }
        assert.ok(dist(p, target) <= 0.1, JSON.stringify({ p, target }));
      }
    }
});
test("thorns erupt once along the original aim after the warning", () => {
  const g = fresh(3),
    [a, b, c] = g.players;
  Object.assign(a, { x: 0, y: 1 });
  Object.assign(b, { x: 0.79, y: 1 });
  Object.assign(c, { x: 0, y: -2 });
  effect(g, { x: 0, y: 0 }, "lane", 1.05, 22, 0, 1);
  ticks(g, 62);
  assert.equal(a.hp, 100);
  ticks(g, 2);
  assert.deepEqual(
    g.players.map((p) => p.hp),
    [88, 100, 100],
  );
  assert.equal(g.fx.filter((f) => f.kind === "thorn").length, 1);
  ticks(g, 30);
  assert.equal(g.fx.length, 0);
});
test("sunbolt cues count actual casts even when shots disappear on contact", () => {
  const g = fresh(),
    p = g.players[0];
  enemy(g, 0, p.x, p.y - 0.52);
  input(p, { fire: true, ay: -1 });
  step(g);
  assert.equal(g.shots.length, 0);
  assert.equal(p.shotsFired, 1);
  ticks(g, 16);
  assert.equal(p.shotsFired, 2);
});

test("Crownroot unlocks the gate after the burst and revives the party, Vespera ends the run", () => {
  const g = fresh(2),
    [p, q] = g.players;
  Object.assign(p, { x: 4, y: -178, perk: 2 });
  q.hp = 0;
  step(g);
  const root = g.enemies.find((e) => e.type === 2)!;
  Object.assign(p, { y: -190 });
  input(p, { y: -1, dash: true });
  ticks(g, 12);
  assert.ok(p.y > -191);
  root.hp = 0;
  step(g);
  assert.equal(g.fx[0].kind, "fall");
  assert.equal(g.cleared, false);
  assert.equal(q.hp, 100);
  assert.equal(p.perk, 2);
  ticks(g, 160);
  assert.equal(g.cleared, true);
  input(p, { y: -1 });
  assert.equal(g.phase, "play");
  ticks(g, 28);
  assert.ok(p.y < -191);
  Object.assign(p, road[25]);
  step(g);
  assert.ok(g.enemies.some((e) => e.type === 4));
  Object.assign(p, road.at(-1));
  step(g);
  const queen = g.enemies.find((e) => e.type === 5)!;
  queen.hp = 0;
  step(g);
  ticks(g, 120);
  assert.equal(g.phase, "play");
  ticks(g, 41);
  assert.equal(g.phase, "win");
  start(g);
  assert.equal(g.cleared, false);
  assert.equal(g.queen, false);
});
test("Glowmoth pollen locks onto the old position and can be sidestepped", () => {
  const g = fresh(2),
    [p, q] = g.players;
  q.x = p.x;
  enemy(g, 4, 0, -2).cd = 0;
  step(g);
  assert.equal(g.fx.filter((f) => f.kind === "dust").length, 3);
  input(q, { x: 1 });
  ticks(g, 55);
  assert.equal(p.hp, 100);
  ticks(g, 35);
  assert.equal(p.hp, 87);
  assert.equal(q.hp, 100);
});

test("each well gives independent party choices once and the map tracks unclaimed stops", () => {
  const g = fresh(3),
    p = g.players[0];
  for (const [i, spot] of shrines.entries()) {
    if (i === 2) g.cleared = g.awakened = true;
    Object.assign(p, spot);
    assert.equal(goalFor(g, p), spot);
    step(g);
    assert.equal(g.phase, "pick");
    assert.equal(rewardKey(g), slots[i]);
    g.players.forEach((q, n) => choose(g, q, n + 1));
    step(g);
    step(g);
    assert.equal(g.phase, "play");
    assert.notEqual(goalFor(g, p), spot);
  }
  for (const [n, q] of g.players.entries())
    assert.ok(slots.every((key) => q[key] === n + 1));
  assert.equal(goalFor(g, p).name, "Vespera");
  start(g);
  assert.ok(g.players.every((q) => slots.every((key) => !q[key])));
});
test("Long Vine reaches distant targets and Warmth heals the caster", () => {
  const g = fresh(),
    p = g.players[0],
    e = enemy(g, 1, 0, -7);
  Object.assign(p, { ranks: { vine: 1, warm: 1 }, hp: 70 });
  input(p, { seed: true });
  step(g);
  assert.ok(e.mark > 0);
  assert.equal(p.hp, 75);
});
test("Sunfire, Wildfire and Starfall stack on the third main shot", () => {
  const g = fresh(),
    p = g.players[0],
    e = enemy(g, 2, 0, 2);
  Object.assign(p, { ranks: { sun: 1, wild: 1, star: 1 }, shotsFired: 2 });
  e.mark = 1;
  input(p, { fire: true });
  step(g);
  assert.equal(e.max - e.hp, 14 + 5 + 74 + 24);
});
test("Stardust marks on dash, Deep Roots reaches a second enemy and Rekindle resets dash", () => {
  const g = fresh(),
    p = g.players[0],
    e = enemy(g, 2, 0, 2),
    other = enemy(g, 1, 4.5, 2);
  Object.assign(p, { ranks: { deep: 1, kindle: 1, dust: 1, slip: 1 } });
  input(p, { dash: true, fire: true });
  step(g);
  assert.equal(p.dash, 0);
  assert.equal(other.max - other.hp, 42);
  assert.ok(p.safe > 0.59);
  assert.ok(e.hp < e.max);
});
test("Barkskin and Moon Ward reduce pollen damage, Evergreen doubles marks", () => {
  const g = fresh(),
    p = g.players[0],
    e = enemy(g, 1, 0, -2);
  Object.assign(p, { ranks: { bark: 1, ward: 1, green: 1 } });
  effect(g, p, "dust", 0.01, 1);
  input(p, { seed: true });
  step(g);
  assert.equal(p.hp, 90);
  assert.ok(p.safe > 1.2);
  assert.ok(e.mark > 5.9);
});
