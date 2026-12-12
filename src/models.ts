import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const kit = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const names = [
  "Canopy",
  "Canopy",
  "Canopy",
  "Quartz",
  "Canopy",
  "Asters",
  "Moss",
  "Toadstools",
  "Bridge",
  "Gate",
  "Mill",
  "Lantern",
  "Beacon",
  "Coffer",
  "Sails",
];
const creatures = [
  "Guardian",
  "Guardian",
  "Guardian",
  "Guardian",
  "Bud",
  "Wisp",
  "Crownroot",
  "Scarab",
  "Glowmoth",
  "Vespera",
];
const paints = ["", "#ffacc5", "#68d9e3", "", "#ffa42f"];
const robes = ["", "#e74876", "#ab74ec", "#f28522"];
function tint(geometry: T.BufferGeometry, key: number, hero: boolean) {
  const paint = geometry.attributes.color,
    base = new T.Color();
  const rose = new T.Color("#bd3461"),
    light = new T.Color("#ffccd3"),
    dusk = new T.Color("#283a87");
  const values = new Float32Array(paint.count * 3);
  for (let i = 0; i < paint.count; i++) {
    const r = paint.getX(i),
      g = paint.getY(i),
      b = paint.getZ(i);
    base.setRGB(r, g, b);
    if (hero && key > 0 && key < 4 && g > r * 1.5 && b > g * 0.69)
      base.set(robes[key]).multiplyScalar(Math.max(0.085, g * 2.7));
    if (!hero && paints[key] && g > r && g > b) {
      const h = Math.min(1, g);
      base.set(paints[key]).multiplyScalar(0.23 + h * 0.99);
      if (key === 1)
        base
          .copy(rose)
          .lerp(light, Math.min(1, h * 1.38))
          .multiplyScalar(0.6 + h * 0.97);
      if (key === 2) base.lerp(dusk, 0.85 * (1 - h));
    }
    base.toArray(values, i * 3);
  }
  const clone = geometry.clone();
  clone.setAttribute("color", new T.BufferAttribute(values, 3));
  return clone;
}

// Load during the title screen. An offline or failed fetch keeps the primitive set usable.
const loaded = kit
  .loadAsync(import.meta.env.BASE_URL + "grove.glb?v=5")
  .catch((err) => {
    console.warn("Using the lightweight model set", err);
    return null;
  });
export async function installModels(
  actors: T.Mesh[],
  props: T.Mesh[],
  updated: () => void,
) {
  const pack = await loaded;
  if (!pack) return;
  function apply(m: T.Mesh, i: number, hero: boolean) {
    const name = (hero ? creatures : names)[i];
    const object = pack!.scene.getObjectByName(name);
    if (!(object instanceof T.Mesh)) return;
    m.geometry = tint(object.geometry, i, hero);
    m.geometry.name = name;
    m.scale.setScalar(1);
  }
  actors.forEach((m, i) => apply(m, i, true));
  props.forEach((m, i) => apply(m, i, false));
  updated();
}
