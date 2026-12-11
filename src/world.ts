import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { type Game, type V, rocks } from "./game";
const tau = Math.PI * 2;
export const cloaks = ["#087b86", "#df5574", "#824dc4", "#e58322"];
let seed = 817;
function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
const geo = [
  new T.SphereGeometry(1, 10, 8),
  new T.CylinderGeometry(1, 1, 1, 10),
  new T.ConeGeometry(1, 1, 10),
  new T.BoxGeometry(1, 1, 1),
  new T.DodecahedronGeometry(1, 0),
  new T.CylinderGeometry(0.63, 1, 1, 14),
];
const mat = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.95,
  flatShading: true,
});
// Batch simple painted volumes into single meshes for each articulated part.
class Shapes {
  shapes: T.BufferGeometry[] = [];
  add(
    kind: number,
    color: string,
    x: number,
    h: number,
    z: number,
    w: number,
    y = w,
    d = w,
    rz = 0,
    ry = 0,
    rx = 0,
  ) {
    const g = geo[kind].index ? geo[kind].toNonIndexed() : geo[kind].clone();
    g.scale(w, y, d);
    g.rotateZ(rz);
    g.rotateX(rx);
    g.rotateY(ry);
    g.translate(x, h, z);
    const c = new T.Color(color),
      n = g.attributes.position.count,
      v = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(v, 3 * i);
    g.setAttribute("color", new T.BufferAttribute(v, 3));
    this.shapes.push(g);
  }
  mesh() {
    const m = new T.Mesh(mergeGeometries(this.shapes), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    this.shapes = [];
    return m;
  }
}
const leaf = "#72b92a",
  dark = "#264651",
  bark = "#8d4929",
  gold = "#ffb920",
  ivory = "#fff4be";
function wizard(index: number) {
  const s = new Shapes(),
    c = cloaks[index];
  for (const i of [-1, 1]) {
    s.add(0, "#493234", i * 0.19, 0.17, 0.06, 0.153, 0.19, 0.223);
    s.add(0, ivory, i * 0.37, 0.65, 0.04, 0.146, 0.17, 0.15);
  }
  s.add(5, c, 0, 0.51, 0, 0.45, 0.64, 0.405);
  s.add(1, gold, 0, 0.26, 0, 0.45, 0.055, 0.41);
  s.add(0, gold, 0, 0.82, 0, 0.423, 0.12, 0.42);
  s.add(0, "#622f25", 0, 1.11, 0, 0.476, 0.43, 0.46);
  s.add(0, "#ffba78", 0, 1.08, 0.2, 0.39, 0.31, 0.3);
  for (const i of [-1, 1]) {
    s.add(0, "#281c29", 0.16 * i, 1.1, 0.482, 0.045, 0.079, 0.044);
    s.add(0, "#8b4231", 0.39 * i, 0.99, 0.19, 0.11, 0.2, 0.105);
  }
  s.add(3, bark, 0, 0.56, -0.395, 0.49, 0.47, 0.2);
  s.add(3, gold, 0, 0.59, -0.51, 0.102, 0.102, 0.03);
  s.add(0, c, 0, 1.34, 0, 0.83, 0.115, 0.8, -0.08);
  s.add(2, c, 0, 1.77, -0.05, 0.567, 1.04, 0.536, 0.14);
  s.add(5, gold, 0.03, 1.51, 0, 0.564, 0.18, 0.526, 0.12);
  s.add(2, c, -0.215, 2.05, -0.06, 0.185, 0.545, 0.176, 0.99);
  s.add(0, leaf, -0.21, 2.16, 0, 0.21, 0.075, 0.086, -0.5);
  s.add(0, "#b7dd3b", 0, 2.24, 0, 0.152, 0.067, 0.087, 0.8);
  s.add(1, bark, 0.566, 0.887, 0.214, 0.045, 1.58, 0.045, -0.13);
  for (let i = 0; i < 8; i++)
    s.add(
      0,
      gold,
      0.68 + 0.16 * Math.sin((i * tau) / 8),
      1.69 + 0.16 * Math.cos((i * tau) / 8),
      0.27,
      0.075,
      0.126,
      0.06,
      (-i * tau) / 8,
    );
  s.add(0, "#fff6a4", 0.68, 1.69, 0.3, 0.115);
  return s.mesh();
}
function monster(k: number) {
  const s = new Shapes(),
    boss = k === 2,
    body = k === 1 ? "#4c408c" : boss ? "#754133" : "#b43755";
  s.add(boss ? 5 : 0, body, 0, 0.59, 0, 0.58, boss ? 1.18 : 0.56, 0.53);
  for (const i of [-1, 1]) {
    s.add(
      0,
      boss ? bark : "#421b39",
      i * 0.24,
      0.15,
      0.04,
      0.214,
      0.174,
      0.225,
    );
    s.add(
      0,
      boss ? "#ffc235" : "#fff0b5",
      i * 0.19,
      0.66,
      0.494,
      0.086,
      0.128,
      0.06,
      -i * 0.3,
    );
    s.add(0, "#481834", i * 0.19, 0.646, 0.536, 0.035, 0.067, 0.025);
    if (boss) {
      s.add(1, bark, i * 0.67, 0.85, 0, 0.145, 1.14, 0.14, -i * 0.85);
      s.add(4, "#ce7637", i * 1.02, 1.18, 0, 0.32, 0.39, 0.32);
      s.add(2, gold, i * 0.33, 1.81, 0, 0.145, 0.48, 0.145, -i * 0.25);
    } else {
      s.add(
        2,
        k ? "#b687fa" : "#ff9c76",
        i * 0.39,
        0.997,
        0,
        0.179,
        0.63,
        0.17,
        -i * 0.55,
      );
      s.add(2, body, i * 0.588, 0.525, 0, 0.195, 0.526, 0.23, -i * 1.28);
    }
  }
  if (boss) {
    for (let i = -2; i <= 2; i++) {
      s.add(
        4,
        i % 2 ? "#3c9c58" : "#7dc442",
        i * 0.28,
        1.51 - Math.abs(i) * 0.101,
        0,
        0.47,
        0.46,
        0.57,
      );
      s.add(0, "#f2432f", i * 0.274, 1.35 + 0.1 * (i % 2), 0.478, 0.141);
    }
    s.add(1, gold, 0, 1.82, 0, 0.47, 0.18, 0.43);
    s.add(2, gold, 0, 2.05, 0, 0.16, 0.58, 0.16);
  } else if (k === 1) {
    for (let i = 0; i < 7; i++)
      s.add(
        0,
        "#d889ef",
        0.39 * Math.sin((tau * i) / 7),
        1.19,
        0.39 * Math.cos((tau * i) / 7),
        0.16,
        0.14,
        0.34,
        0,
        (tau * i) / 7,
      );
    s.add(0, gold, 0, 1.22, 0, 0.29);
  } else
    for (const i of [-1, 1])
      s.add(
        0,
        i < 0 ? leaf : "#9bdd49",
        i * 0.15,
        1.18,
        0,
        0.262,
        0.112,
        0.152,
        i * 0.65,
      );
  const m = s.mesh();
  if (boss) m.scale.setScalar(2.06);
  return m;
}
function ground() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1536;
  const c = canvas.getContext("2d")!;
  c.translate(768, 768);
  c.scale(60, 60);
  const gradient = c.createRadialGradient(0, 0, 0, 0, 0, 12.8);
  ["#c2db70", "#a8d75c", "#82c747", "#499d49"].forEach((v, i) =>
    gradient.addColorStop(i / 3, v),
  );
  c.fillStyle = gradient;
  c.fillRect(-13, -13, 26, 26);
  function oval(
    x: number,
    y: number,
    w: number,
    h: number,
    col: string,
    a = 0,
  ) {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, w, h, a, 0, tau);
    c.fill();
  }
  for (let j = 0; j < 2200; j++)
    oval(
      random() * 26 - 13,
      random() * 26 - 13,
      0.2 + random() * 0.75,
      0.12 + random() * 0.35,
      j % 2 ? "#f2f17114" : "#4987510e",
    );
  for (let i = 0; i < 2500; i++) {
    const t = random() * 26 - 13,
      d = (random() + random() - 1) * 2.25;
    const x = i % 3 ? t : Math.sin(t * 0.45) * 2.8 + d,
      y = i % 3 ? Math.sin(t * 0.33) * 2 + d : t;
    oval(x, y, 0.13 + random() * 0.54, 0.17 + random() * 0.35, "#f2ce8040");
  }
  for (let j = 0; j < 5500; j++) {
    const x = random() * 26 - 13,
      y = random() * 26 - 13;
    if (
      Math.abs(y - Math.sin(x * 0.33) * 2) < 1.5 ||
      Math.abs(x - Math.sin(y * 0.45) * 2.8) < 1.4
    ) {
      oval(
        x,
        y,
        0.045 + random() * 0.082,
        0.05,
        j % 2 ? "#db9f6555" : "#fff1ae70",
      );
    } else {
      oval(x, y, 0.021, 0.085, "#538b3755", -0.47);
      oval(x + 0.056, y, 0.019, 0.068, "#f9ff9399", 0.5);
      if (j % 19 === 0) oval(x, y, 0.06, 0.06, "#fff9cd");
    }
  }
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function garden(scene: T.Scene) {
  const terrain = new T.Mesh(
    new T.CircleGeometry(12.8, 96),
    new T.MeshStandardMaterial({ map: ground() }),
  );
  terrain.rotation.x = -Math.PI / 2;
  terrain.receiveShadow = true;
  scene.add(terrain);
  const s = new Shapes();
  for (let i = 0; i < 84; i++) {
    const a = (i * tau) / 84,
      x = Math.cos(a),
      z = Math.sin(a);
    s.add(
      4,
      i % 3 ? "#c88a5c" : "#e6b877",
      x * 12,
      -1.45,
      z * 12,
      1 + random() * 0.6,
      1.42,
      1 + random() * 0.6,
    );
    s.add(
      4,
      i % 3 ? "#56ae41" : "#85c941",
      x * 12.38,
      -0.21,
      z * 12.38,
      0.72,
      0.36,
      0.82,
    );
  }
  for (let i = 0; i < 36; i++) {
    const a = (i * tau) / 36,
      x = 12.07 * Math.cos(a),
      z = 12.07 * Math.sin(a);
    if (Math.abs(x) < 2 || Math.abs(z) < 1.1) continue;
    if (i % 3 === 0 && z < 6) {
      s.add(5, bark, x, 1.26, z, 0.42, 2.6, 0.42);
      for (let j = 0; j < 7; j++) {
        const pink = i % 2 === 0;
        s.add(
          4,
          pink
            ? j % 2
              ? "#ff8fa1"
              : "#ffbfbc"
            : j % 2
              ? "#388e56"
              : "#6cbb39",
          x + Math.sin(j * 2) * 1.08,
          2.22 + j * 0.228,
          z + Math.cos(j * 2) * 0.9,
          1.27,
          1.13,
          1.34,
        );
      }
    } else
      for (let j = 0; j < 4; j++)
        s.add(
          4,
          j % 2 ? "#247e53" : "#509e36",
          x + random() - 0.5,
          0.3,
          z + random() - 0.5,
          0.63,
          0.41 + random() * 0.4,
          0.64,
        );
  }
  scene.add(s.mesh());
  for (let n = 0; n < 5; n++) {
    for (let i = 0; i < 55; i++) {
      let a = random() * tau,
        r = 8 + random() * 4.4,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      const h = 0.12 + random() * 0.24;
      s.add(4, "#619c27", x, 0.09, z, 0.09, h, 0.095, 0.44);
      s.add(
        4,
        ["#fff7c9", "#ff765f", "#ffb819", "#ff95be", "#fffefa"][i % 5],
        x,
        h,
        z,
        0.124,
        0.099,
        0.125,
      );
      s.add(4, "#ffb725", x, h + 0.082, z, 0.06);
    }
    const batch = s.mesh();
    batch.castShadow = false;
    scene.add(batch);
  }
  for (const x of [-1.65, 1.65]) {
    s.add(5, "#ebc88e", x, 0.88, -11.62, 0.39, 1.76, 0.4);
    s.add(3, ivory, x, 1.75, -11.62, 0.8, 0.23, 0.8);
    s.add(0, gold, x, 2, -11.62, 0.23);
  }
  for (let n = 0; n < 10; n++)
    s.add(
      3,
      n % 2 ? "#cb8250" : "#e39f62",
      0,
      -0.01,
      -12.35 - n * 0.43,
      3.25,
      0.2,
      0.4,
    );
  s.add(5, "#fff0bf", 0, 1.9, -16, 1.84, 4, 1.84);
  s.add(2, "#bf4924", 0, 4.85, -16, 1.65, 2.24, 1.65);
  s.add(4, "#64b73e", 0, -0.64, -16, 4, 0.78, 3.24);
  s.add(0, bark, 0, 0.52, -14.22, 0.5, 0.86, 0.18);
  scene.add(s.mesh());
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI * 0.5;
    s.add(
      3,
      bark,
      1.28 * Math.sin(a),
      1.28 * Math.cos(a),
      0,
      0.14,
      2.65,
      0.18,
      -a,
    );
    s.add(
      3,
      "#ffde97",
      1.65 * Math.sin(a),
      1.65 * Math.cos(a),
      0.01,
      0.68,
      1.69,
      0.08,
      -a,
    );
  }
  s.add(0, bark, 0, 0, 0.14, 0.255);
  const mill = s.mesh();
  mill.position.set(0, 3.65, -14.31);
  scene.add(mill);
  return mill;
}
export class World {
  renderer: T.WebGLRenderer;
  scene = new T.Scene();
  camera = new T.OrthographicCamera(-16, 16, 9, -9, 0.1, 130);
  proto: T.Mesh[] = [];
  pool: T.Mesh[][] = [];
  items: T.Mesh[] = [];
  mill: T.Mesh;
  stage = -1;
  count: number[] = [];
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    const light = new T.DirectionalLight(0xffefd1, 2.03);
    light.position.set(-9, 18, 7);
    light.castShadow = true;
    Object.assign(light.shadow.camera, {
      left: -18,
      right: 18,
      top: 18,
      bottom: -18,
      far: 54,
    });
    light.shadow.mapSize.set(1024, 1024);
    this.scene.add(light, new T.HemisphereLight(0xfff4ec, 0xc2dcff, 1.79));
    this.mill = garden(this.scene);
    this.proto = [0, 1, 2, 3].map(wizard).concat([0, 1, 2].map(monster));
    const s = new Shapes();
    s.add(5, "#fbeaaf", 0, 0.4, 0, 0.89, 0.8, 0.89);
    s.add(1, "#d3b784", 0, 0.78, 0, 0.84, 0.19, 0.84);
    for (let j = 0; j < 9; j++)
      s.add(
        4,
        j % 2 ? "#feb145" : "#ff6476",
        0.48 * Math.cos(j),
        1 + random() * 0.22,
        0.48 * Math.sin(j),
        0.266,
      );
    this.proto.push(s.mesh());
  }
  resize(w: number, h: number, low: boolean) {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 0.85 : 1.65));
    this.renderer.setSize(w, h, false);
    this.renderer.shadowMap.enabled = !low;
  }
  actor(k: number, p: V, a: number, h: number) {
    const group = (this.pool[k] ??= []);
    const j = this.count[k]++;
    if (!group[j]) {
      group[j] = this.proto[k].clone();
      this.scene.add(group[j]);
    }
    const m = group[j];
    m.visible = true;
    m.position.set(p.x, h, p.y);
    m.rotation.set(0, a, 0);
    return m;
  }
  draw(g: Game, center: V, w: number, h: number, scale: number, t: number) {
    this.count = this.proto.map(() => 0);
    const cam = this.camera,
      angle = (50 * Math.PI) / 180;
    cam.position.set(
      center.x,
      40 * Math.sin(angle),
      center.y + 40 * Math.cos(angle),
    );
    cam.lookAt(center.x, 0, center.y);
    cam.right = w / 2 / scale;
    cam.left = -cam.right;
    cam.top = h / 2 / scale;
    cam.bottom = -cam.top;
    cam.updateProjectionMatrix();
    this.mill.rotation.z = t * 0.55;
    for (const [x, y] of rocks(g.stage)) this.actor(7, { x, y }, 0, 0);
    for (const p of g.players) {
      const m = this.actor(
        p.id - 1,
        p,
        Math.atan2(p.i.ax, p.i.ay),
        p.walk ? Math.abs(Math.sin(t * 11)) * 0.146 : 0.023 * Math.sin(t * 3),
      );
      m.rotation.z = !p.hp ? 1.3 : p.walk ? Math.sin(t * 11) * 0.09 : 0;
      m.rotation.x = p.rush ? 0.51 : 0;
      if (p.safe && Math.sin(t * 33) < -0.5) m.visible = false;
    }
    for (const e of g.enemies) {
      const m = this.actor(
        4 + e.type,
        e,
        Math.atan2(e.ax, e.ay),
        Math.abs(Math.sin(t * (e.type === 2 ? 3 : 6) + e.id)) * 0.154,
      );
      m.rotation.z = e.hit ? 0.25 : Math.sin(t * 4 + e.id) * 0.075;
    }
    this.pool.forEach((group, k) => {
      for (let j = this.count[k]; j < group.length; j++)
        group[j].visible = false;
    });
    this.renderer.render(this.scene, cam);
  }
}

// Orthographic software path for browsers without a WebGL2 context.
// Rasterize the same Three.js geometry to cached direction sprites.
const elevation = (50 * Math.PI) / 180,
  sn = Math.sin(elevation),
  cs = Math.cos(elevation);
function raster(
  meshes: T.Mesh[],
  size: number,
  scale: number,
  angle = 0,
  cy = size / 2,
) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!,
    img = ctx.createImageData(size, size),
    pixels = img.data;
  const depth = new Float32Array(size * size).fill(-Infinity),
    cos = Math.cos(angle),
    sin = Math.sin(angle);
  const sun = new T.Vector3(-0.52, 1, 0.44).normalize();
  for (const mesh of meshes) {
    let geom = mesh.geometry;
    if (geom.index) geom = geom.toNonIndexed();
    const { position, color, uv } = geom.attributes;
    const tex = (mesh.material as T.MeshStandardMaterial).map?.image as
      HTMLCanvasElement | undefined;
    const texdata = tex
      ?.getContext("2d")!
      .getImageData(0, 0, tex.width, tex.height).data;
    const a = new T.Vector3(),
      b = new T.Vector3(),
      d = new T.Vector3(),
      n = new T.Vector3(),
      u = new T.Vector3();
    function vertex(v: T.Vector3, i: number) {
      const ox = position.getX(i) * mesh.scale.x,
        oy = position.getY(i) * mesh.scale.y,
        oz = position.getZ(i) * mesh.scale.z;
      const x = ox * cos + oz * sin,
        z = oz * cos - ox * sin;
      v.set(x, oy, z);
    }
    function project(v: T.Vector3) {
      v.set(
        size * 0.5 + scale * v.x,
        cy + scale * (v.z * sn - v.y * cs),
        v.z * cs + v.y * sn,
      );
    }
    const col = new T.Color();
    for (let j = 0; j < position.count; j += 3) {
      vertex(a, j);
      vertex(b, j + 1);
      vertex(d, j + 2);
      n.subVectors(b, a).cross(u.subVectors(d, a)).normalize();
      const light = n.dot(sun);
      project(a);
      project(b);
      project(d);
      const det = (b.y - d.y) * (a.x - d.x) + (d.x - b.x) * (a.y - d.y);
      if (det >= -0.00001) continue;
      const loY = Math.max(0, Math.floor(Math.min(a.y, b.y, d.y))),
        hiY = Math.min(size, Math.ceil(Math.max(a.y, b.y, d.y)));
      const loX = Math.max(0, Math.floor(Math.min(a.x, b.x, d.x))),
        hiX = Math.min(size, Math.ceil(Math.max(a.x, b.x, d.x)));
      if (color)
        col
          .setRGB(color.getX(j), color.getY(j), color.getZ(j))
          .multiplyScalar(0.53 + 0.64 * Math.max(light, 0) + 0.075 * n.y)
          .convertLinearToSRGB();
      for (let y = loY; y < hiY; y++)
        for (let x = loX; x < hiX; x++) {
          const q = ((b.y - d.y) * (x - d.x) + (d.x - b.x) * (y - d.y)) / det;
          const v = ((d.y - a.y) * (x - d.x) + (a.x - d.x) * (y - d.y)) / det,
            r = 1 - q - v;
          if (Math.min(q, v, r) < -0.00002) continue;
          const z = q * a.z + v * b.z + r * d.z,
            idx = y * size + x;
          if (z < depth[idx]) continue;
          depth[idx] = z;
          const p = idx * 4;
          if (tex && texdata) {
            const tx = Math.floor(
              (q * uv.getX(j) + v * uv.getX(j + 1) + r * uv.getX(j + 2)) *
                (tex.width - 1),
            );
            const ty = Math.floor(
              (1 - (q * uv.getY(j) + v * uv.getY(j + 1) + r * uv.getY(j + 2))) *
                (tex.height - 1),
            );
            const src = (ty * tex.width + tx) * 4;
            pixels[p] = texdata[src];
            pixels[p + 1] = texdata[src + 1];
            pixels[p + 2] = texdata[src + 2];
          } else {
            pixels[p] = col.r * 255;
            pixels[p + 1] = col.g * 255;
            pixels[p + 2] = col.b * 255;
          }
          pixels[p + 3] = 255;
        }
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
export class Software {
  island: HTMLCanvasElement;
  mill: HTMLCanvasElement;
  actors: T.Mesh[];
  cache = new Map<number, HTMLCanvasElement>();
  constructor() {
    const scene = new T.Scene(),
      mill = garden(scene);
    scene.remove(mill);
    this.island = raster(scene.children as T.Mesh[], 2048, 58);
    this.mill = raster([mill], 384, 62, 0, 192);
    this.actors = [0, 1, 2, 3].map(wizard).concat([0, 1, 2].map(monster));
    const s = new Shapes();
    s.add(5, "#dcbd96", 0, 0.45, 0, 0.88, 0.87, 0.84);
    s.add(1, "#f6d5af", 0, 0.85, 0, 0.84, 0.21, 0.84);
    for (let i = 0; i < 9; i++)
      s.add(
        4,
        i % 2 ? "#ff8092" : "#f9c331",
        0.47 * Math.cos(i * 3),
        1.1,
        0.46 * Math.sin(i * 3),
        0.27,
      );
    this.actors.push(s.mesh());
  }
  draw(
    c: CanvasRenderingContext2D,
    g: Game,
    x: number,
    y: number,
    k: number,
    t: number,
  ) {
    const w = (2048 * k) / 58;
    c.drawImage(this.island, x - w / 2, y - w / 2, w, w);
    c.save();
    c.translate(x, y - k * (14.31 * sn + 3.65 * cs));
    c.scale(1, cs);
    c.rotate(-t * 0.55);
    c.scale(1, 1 / cs);
    c.drawImage(this.mill, -3.1 * k, -3.1 * k, 6.2 * k, 6.2 * k);
    c.restore();
    const stack = [
      ...g.players,
      ...g.enemies,
      ...rocks(g.stage).map(([x, y]) => ({ x, y, type: 3, ax: 0, ay: 1 })),
    ];
    for (const p of stack.sort((a, b) => a.y - b.y)) {
      const hero = "i" in p,
        idx = hero ? p.id - 1 : 4 + p.type;
      const a = hero ? p.i : p,
        angle = Math.round((Math.atan2(a.ax, a.ay) * 8) / Math.PI);
      const key = idx * 100 + angle;
      const boss = idx === 6,
        l = boss ? 7 : 3.5,
        scale = boss ? 48 : 64;
      let sprite = this.cache.get(key);
      if (!sprite) {
        sprite = raster(
          [this.actors[idx]],
          l * scale,
          scale,
          (angle * Math.PI) / 8,
          l * scale * 0.71,
        );
        this.cache.set(key, sprite);
      }
      c.save();
      c.translate(x + p.x * k, y + p.y * k * sn);
      c.fillStyle = "#25382f49";
      c.beginPath();
      c.ellipse(
        k * 0.13,
        k * 0.06,
        k * (boss ? 1.6 : 0.73),
        k * (boss ? 0.88 : 0.39),
        -0.19,
        0,
        tau,
      );
      c.fill();
      if (hero && p.safe && Math.cos(29 * t) < 0) c.globalAlpha = 0.6;
      if (hero && !p.hp) c.rotate(-1.25);
      if ("hit" in p && typeof p.hit === "number" && p.hit) c.rotate(0.18);
      const bounce = hero ? (p.walk ? 0.18 : 0.029) : idx === 7 ? 0 : 0.175;
      c.drawImage(
        sprite,
        (-l * k) / 2,
        (-l * 0.71 - bounce * Math.abs(Math.sin(t * 7 + p.x))) * k,
        l * k,
        l * k,
      );
      c.restore();
    }
  }
}
