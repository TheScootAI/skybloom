import { test } from "node:test";
import assert from "node:assert/strict";
import { synth } from "../src/audio";
for (const sound of ["flute", "wood", "air", "pluck", "bell"] as const) {
  test(sound + " has an audible signal and fades to zero", () => {
    const data = new Float32Array(12000);
    synth(data, 24000, sound);
    assert.ok(data.every(Number.isFinite));
    assert.ok(data.reduce((acc, x) => acc + x * x, 0) / data.length > 0.001);
    assert.equal(Math.abs(data[0]), 0);
    assert.equal(Math.abs(data[data.length - 1]), 0);
  });
}

import { Soundscape } from "../src/audio";
import { game, player, effect } from "../src/game";
test("each boss collapse schedules a single impact and six bells timed to the burst", () => {
  for (const type of [2, 5]) {
    const g = game(),
      p = player(1, "Fern");
    g.players = [p];
    const track = new Soundscape(),
      bells: number[] = [];
    let impacts = 0;
    Object.assign(track, {
      play: (
        voice: string,
        _freq: number,
        _gain: number,
        _length: number,
        delay = 0,
      ) => {
        if (voice === "bell") bells.push(delay);
        if (voice === "wood" && delay === 1) impacts++;
      },
    });
    effect(g, p, "fall", 2.65, 6, type);
    track.update(g, 1);
    track.update(g, 1);
    assert.equal(impacts, 1);
    assert.equal(bells.length, 6);
    assert.ok(bells.every((t) => t >= 1 && t < 2.65));
  }
});
