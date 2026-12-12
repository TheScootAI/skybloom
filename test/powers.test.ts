import { test } from "node:test";
import assert from "node:assert/strict";
import { keys, powers, deal, type Ranks } from "../src/powers";
import { game, player, start, step, choose, input, enemy } from "../src/game";
import { shrines } from "../src/land";
function run(count = 1) {
  const g = game();
  g.players = Array.from({ length: count }, (_, i) => player(i + 1, "Test"));
  start(g);
  return g;
}
test("24 powers with three increasing levels and distinct offers", () => {
  assert.equal(keys.length, 24);
  for (const key of keys) {
    const { values, describe } = powers[key];
    assert.equal(new Set(values.map(describe)).size, 3);
    const ranks: Ranks = { [key]: 2 };
    for (const roll of [0, 0.33, 0.5, 0.999]) {
      const cards = deal(ranks, () => roll);
      assert.equal(new Set(cards).size, 3);
      assert.ok(cards.includes(key));
      assert.ok(!deal({ [key]: 3 }, () => roll).includes(key));
    }
  }
  assert.notDeepEqual(
    deal({}, () => 0),
    deal({}, () => 0.99),
  );
});
test("independent co-op hands stay fixed until resolution and apply exactly once", () => {
  const g = run(2),
    [a, b] = g.players;
  Object.assign(a, shrines[0]);
  let i = 0;
  step(g, () => i++ / 9);
  assert.notDeepEqual(a.offers, b.offers);
  const first = [...a.offers],
    second = [...b.offers];
  choose(g, a, 1);
  step(g);
  choose(g, a, 2);
  step(g);
  assert.deepEqual(a.offers, first);
  assert.deepEqual(a.ranks, {});
  g.wait = 0;
  step(g);
  assert.deepEqual(a.ranks, { [first[1]]: 1 });
  assert.deepEqual(b.ranks, { [second[0]]: 1 });
  assert.equal(a.offers.length, 0);
});
test("a power can level twice, drops out at level 3 and resets on restart", () => {
  const g = run(),
    p = g.players[0];
  for (const [i, pt] of shrines.entries()) {
    if (i === 2) g.cleared = g.awakened = true;
    Object.assign(p, pt);
    step(g, () => 0);
    if (i >= 3) assert.ok(!p.offers.includes("patch"));
    choose(g, p, 1);
    step(g);
    assert.equal(p.ranks.patch, Math.min(i + 1, 3));
  }
  start(g);
  assert.deepEqual(g.players[0].ranks, {});
});
test("Harvest and Echo Seed reward kills and Last Light and Briarheart stack", () => {
  const g = run(),
    p = g.players[0];
  p.hp = 40;
  p.seed = 3;
  p.ranks = { harvest: 2, echo: 2, surge: 2, thorn: 3 };
  const e = enemy(g, 3, p.x, 2);
  e.mark = 1;
  input(p, { fire: true });
  step(g);
  assert.equal(e.hp, 82 - 14 - 15 - 34 - 42);
  assert.equal(p.hp, 46);
  assert.ok(Math.abs(p.seed - (3 - 0.8 - 1 / 60)) < 0.001);
});
test("Foxglove speeds movement and Frostbud slows marked foes", () => {
  const g = run(),
    p = g.players[0],
    e = enemy(g, 0, 0, -2);
  p.ranks = { stride: 3, frost: 3 };
  e.by = p.id;
  e.mark = 1;
  input(p, { y: -1 });
  step(g);
  assert.ok(3 - p.y > 0.11);
  assert.ok(e.y + 2 > 0 && e.y + 2 < 0.014);
});
