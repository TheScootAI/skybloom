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
