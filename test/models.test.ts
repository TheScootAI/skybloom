import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Mesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

test("the packed Blender set decodes into 19 centered painted meshes", async () => {
  const file = readFileSync(new URL("../public/grove.glb", import.meta.url));
  const { scene } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(new Uint8Array(file).buffer, "");
  const expected =
    "Guardian Bud Wisp Scarab Crownroot Canopy Asters Moss Toadstools Mill Sails Bridge Gate Beacon Quartz Lantern Coffer Glowmoth Vespera".split(
      " ",
    );
  assert.equal(scene.children.length, expected.length);
  for (const key of expected) {
    const mesh = scene.getObjectByName(key);
    assert.ok(mesh instanceof Mesh, key);
    assert.equal(mesh.position.length(), 0, key);
    const { position, normal, color } = mesh.geometry.attributes;
    assert.equal(position.count, color.count, key);
    assert.equal(position.count, normal.count, key);
    assert.ok(position.count > 100, key);
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    assert.ok(box.max.y > 0 && box.min.x < 0 && box.max.x > 0, key);
    if (key === "Guardian") assert.ok(box.max.y > 2.5 && box.max.y < 3);
  }
});
