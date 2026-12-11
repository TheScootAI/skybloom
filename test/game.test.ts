import { test } from "node:test";
import assert from "node:assert/strict";
import {
  game,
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
    g.wait = 0.1;
    for (let tick = 0; tick < 60 * 330; tick++) {
      if (g.phase === "pick") g.players.forEach((p) => (p.perk = 1));
      if (["win", "lost"].includes(g.phase)) break;
      for (const p of g.players) {
        const e = g.enemies.slice().sort((a, b) => dist(p, a) - dist(p, b))[0];
        if (!e) continue;
        const a = dir(p, e);
        input(p, {
          ax: a.x,
          ay: a.y,
          seed: dist(p, e) < 7,
          fire: true,
          x: Math.sin(tick / 110 + p.id) * 0.6,
          y: Math.cos(tick / 110 + p.id) * 0.6,
          dash: dist(p, e) < 1.6,
        });
      }
      step(g);
    }
    console.log({ count, stage: g.stage, time: g.time, blooms: g.blooms });
    assert.equal(g.phase, "win");
  });
