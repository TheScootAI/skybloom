import { installModels } from "./models";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { cooldownScale, type Game, type V } from "./game";
import {
  scenery,
  bounds,
  nearby,
  shrines,
  treasure,
  water,
  rivers,
  nearPath,
  bossHome,
  queenHome,
  trails,
  type Prop,
} from "./land";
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
  flatShading: false,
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
function beetle() {
  const s = new Shapes();
  for (const i of [-1, 1]) {
    for (let j = -1; j <= 1; j++)
      s.add(4, "#392841", 0.55 * i, 0.22, 0.47 * j, 0.22, 0.24, 0.2);
    s.add(0, "#e66c20", i * 0.325, 0.69, -0.1, 0.42, 0.57, 0.82);
    s.add(0, "#ffce3f", i * 0.32, 1.11, -0.24, 0.26, 0.12, 0.51);
    s.add(
      2,
      "#ffe399",
      i * 0.42,
      0.85,
      0.56,
      0.154,
      0.88,
      0.16,
      -i * 0.38,
      0,
      0.51,
    );
  }
  s.add(0, "#4a3347", 0, 0.62, 0.52, 0.54, 0.46, 0.46);
  for (const i of [-1, 1])
    s.add(0, "#ffd779", i * 0.225, 0.75, 0.92, 0.102, 0.111, 0.071);
  s.add(2, "#fff2cd", 0, 0.92, 0.87, 0.155, 0.77, 0.146, 0, 0, 0.91);
  return s.mesh();
}
function collapse(g: Game) {
  const t = g.fx.find((f) => f.kind === "fall")?.t ?? 0;
  return Math.max(0, 1 + 0.08 * Math.sin(34 * t) - Math.pow(t / 1.04, 3));
}
const landWidth = 112,
  landTop = bounds.top - 16,
  landHeight = 26 - landTop,
  pixels = 14;
function paintLand() {
  seed = 63;
  const tile = document.createElement("canvas");
  tile.width = landWidth * pixels;
  tile.height = landHeight * pixels;
  const ctx = tile.getContext("2d")!;
  ctx.scale(pixels, pixels);
  ctx.translate(landWidth / 2, -landTop);
  const grass = ctx.createLinearGradient(0, 0, 0, -185);
  [
    "#71b83e",
    "#76bb4a",
    "#b6b849",
    "#a6ba5d",
    "#53aea0",
    "#4a6687",
    "#463965",
  ].forEach((color, i) => grass.addColorStop(i / 6, color));
  ctx.fillStyle = grass;
  ctx.fillRect(-56, landTop, 112, landHeight);
  const lunar = ctx.createLinearGradient(0, -183, 0, queenHome.y);
  [
    "#463965",
    "#357b86",
    "#47896b",
    "#649f57",
    "#c78a51",
    "#ad6c50",
    "#5c7c9c",
    "#563d81",
  ].forEach((v, i) => lunar.addColorStop(i / 7, v));
  ctx.fillStyle = lunar;
  ctx.fillRect(-56, landTop, 112, -183 - landTop);
  const dot = (
    x: number,
    y: number,
    r: number,
    h: number,
    color: string,
    a = 0,
  ) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, r, h, a, 0, tau);
    ctx.fill();
  };
  for (let j = 0; j < 16000; j++) {
    const x = random() * 112 - 56,
      y = random() * landHeight + landTop;
    dot(
      x,
      y,
      0.35 + random() * 2,
      0.23 + random() * 1.2,
      j % 2 ? "#fcffae12" : "#0539480f",
      random() * 3,
    );
  }
  // Larger pools of warm and cool light break up the meadow between clusters.
  for (let j = 0; j < 1400; j++) {
    const x = random() * 96 - 48,
      y = random() * (landHeight - 14) + landTop + 6,
      r = 1 + random() * 3.5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const hue = j % 2 ? "#fff388" : "#01605a";
    g.addColorStop(0, hue + "50");
    g.addColorStop(1, hue + "00");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const line = (points: V[], width: number, color: string) => {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
  };
  trails.forEach((trail, i) => {
    const width = i ? 1.62 : 3.48;
    line(trail, width + 1, "#85733225");
    line(trail, width + 0.35, "#ffd5754a");
    line(trail, width, i ? "#ecd78181" : "#edba72d7");
    line(trail, width * 0.85, i ? "#ffdb8e49" : "#ffe5a348");
    line(trail, width * 0.58, i ? "#ffdb8e35" : "#fff1bb33");
    for (let j = 1; j < trail.length; j++) {
      const a = trail[j - 1],
        b = trail[j];
      const n = Math.hypot(a.x - b.x, a.y - b.y);
      for (let m = 0; m < n; m += 0.76 + random() * 0.69) {
        const x = a.x + ((b.x - a.x) * m) / n,
          y = a.y + ((b.y - a.y) * m) / n;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2);
        if (i === 0 && random() < 0.64) {
          for (let r = 0; r < 3; r++) {
            const w = 0.37 + random() * 0.45,
              h = 0.26 + random() * 0.24;
            const shift = 0.35 * Math.sin(y * 0.74) + r * 0.86 - 0.86;
            ctx.save();
            ctx.translate(shift, random() * 0.22);
            ctx.rotate((random() - 0.5) * 0.36);
            for (const [offset, c] of [
              [0.066, "#a068444e"],
              [0, "#fff1c177"],
              [-0.04, "#f7d09b93"],
            ] as const) {
              ctx.beginPath();
              ctx.roundRect(
                -w / 2,
                -h / 2 + offset,
                w,
                h,
                [0.085, 0.13, 0.061, 0.12],
              );
              ctx.fillStyle = c;
              ctx.fill();
            }
            ctx.restore();
          }
        }
        for (const side of [-1, 1]) {
          for (let h = 0; h < 19; h++) {
            const off = (0.46 + random() * 0.265) * width * side;
            dot(
              off,
              random() * 1.3,
              0.055 + random() * 0.15,
              0.04 + random() * 0.08,
              y < -104 ? "#388b7a8a" : h % 3 ? "#819d366c" : "#dde05f99",
              random() * 3,
            );
          }
        }
        ctx.restore();
      }
      for (let q = 0; q < n * 25; q++) {
        const t = random(),
          x = a.x * (1 - t) + b.x * t,
          y = a.y * (1 - t) + b.y * t;
        const off = (random() - 0.5) * width * 1.4;
        dot(
          x + (off * (a.y - b.y)) / n,
          y + (off * (b.x - a.x)) / n,
          0.06 + random() * 0.28,
          0.04 + random() * 0.18,
          q % 2 ? "#ffeb9959" : "#bb82482c",
        );
      }
    }
  });
  for (let j = 0; j < 27000; j++) {
    const x = random() * 94 - 47,
      y = random() * (landHeight - 20) + landTop + 9;
    if (nearPath(x, y, 1.52)) continue;
    if (j % 3 === 0) {
      for (let i = 0; i < 8; i++) {
        const vx = x + (random() - 0.5) * 0.85,
          vy = y + random() * 0.5;
        const h = 0.115 + random() * 0.177;
        dot(vx, vy, 0.072, 0.036, "#144d4d66");
        dot(
          vx + 0.045,
          vy - h * 0.62,
          0.043,
          h * 0.6,
          y < -103 ? "#5dc4bea8" : i % 3 ? "#4882279a" : "#effe72ac",
          0.47,
        );
      }
    }
    dot(x, y, 0.045, 0.11, j % 3 ? "#ffe88488" : "#20475169", -0.55);
    dot(x + 0.08, y, 0.04, 0.13, "#fff2b160", 0.48);
  }
  for (const stream of rivers) {
    const points = Array.from({ length: 225 }, (_, i) => ({
      x: i * 0.5 - 56,
      y: water(i * 0.5 - 56, stream.y),
    }));
    for (const [width, col] of [
      [7.7, "#428675"],
      [7.25, "#deb871"],
      [6.32, "#bcffe9"],
      [6, "#45dcd5"],
      [5, "#1cbdcb"],
      [3.8, "#1998b8"],
    ] as const)
      line(points, width, col);
    for (let j = 0; j < 650; j++) {
      const x = random() * 106 - 53,
        y = water(x, stream.y) + (random() - 0.5) * 5.92;
      dot(
        x,
        y,
        0.12 + random() * 0.41,
        0.034,
        j % 3 ? "#ccfff559" : "#efffffb9",
        Math.cos((x - 4) * 0.18) * 0.23,
      );
    }
  }
  for (const pt of [...shrines, bossHome, queenHome]) {
    const r = pt === bossHome || pt === queenHome ? 10 : 3.2;
    dot(
      pt.x,
      pt.y,
      r,
      r,
      pt === bossHome || pt === queenHome ? "#37345db5" : "#fae6a8bc",
    );
    if (r < 5 && pt.y < -190) {
      const hue = ["#86fff5", "#cbff7e", "#ffbe50", "#cdaaff"][
        shrines.indexOf(pt) - 2
      ];
      dot(pt.x, pt.y, 2.42, 2.42, "#244362");
      dot(pt.x, pt.y, 2.24, 2.24, hue);
      dot(pt.x, pt.y, 2.11, 2.11, "#187782");
      dot(pt.x, pt.y, 1.73, 1.73, "#245278");
      for (let i = 0; i < 20; i++) {
        const a = (tau * i) / 20;
        dot(
          pt.x + 2.38 * Math.sin(a),
          pt.y + 2.38 * Math.cos(a),
          0.31,
          0.19,
          i % 2 ? hue : "#fff0bc",
          -a,
        );
      }
    }
    for (const rad of [r, r - 0.23, r * 0.51]) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, rad, 0, tau);
      ctx.strokeStyle = "#fff6ab97";
      ctx.lineWidth = 0.078;
      ctx.stroke();
    }
    for (let j = 0; j < 16; j++) {
      const a = (j * tau) / 16;
      dot(
        pt.x + Math.sin(a) * r * 0.7,
        pt.y + Math.cos(a) * r * 0.7,
        r * 0.032,
        r * 0.19,
        "#fff3c353",
        -a,
      );
    }
  }
  for (const o of scenery) {
    const r =
      (o.kind < 5 ? 2.25 : o.kind === 10 ? 2.1 : o.kind === 9 ? 1.56 : 0.64) *
      o.s;
    if (o.kind !== 8) {
      const x = o.x + r * 0.44,
        y = o.y - r * 0.32;
      const shade = ctx.createRadialGradient(x, y, 0, x, y, r * 1.47);
      shade.addColorStop(0, "#113b48a3");
      shade.addColorStop(0.67, "#173a5460");
      shade.addColorStop(1, "#03354100");
      ctx.fillStyle = shade;
      ctx.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);
      if (o.kind < 5) {
        for (let j = 0; j < 34; j++) {
          const a = j * 2.4;
          dot(
            x + r * Math.cos(a) * 1.02,
            y + r * Math.sin(a) * 0.86,
            r * (0.24 + 0.27 * random()),
            r * 0.32,
            "#14444626",
            a,
          );
        }
      }
      dot(o.x, o.y, r * 0.65, r * 0.44, "#0a384636");
    }
  }
  const boundary = [
    { x: -39, y: 10 },
    { x: -39, y: bounds.top },
    { x: 39, y: bounds.top },
    { x: 39, y: 10 },
    { x: -39, y: 10 },
  ];
  line(boundary, 0.18, "#fff9b5a6");
  return tile;
}
function landscapeModels() {
  const s = new Shapes(),
    meshes: T.Mesh[] = [];
  for (const palette of [
    ["#206148", "#3b9248", "#7abd3a", "#b2d855"],
    ["#a94462", "#ec7895", "#ffacb0", "#ffdfc4"],
    ["#174662", "#236074", "#2e9484", "#77dfb6"],
    ["#463e9c", "#755bcc", "#6c97ef", "#89faf7"],
    ["#a34e2e", "#df832f", "#f5b63b", "#ffdb75"],
  ]) {
    if (meshes.length === 3) {
      for (let i = 0; i < 6; i++) {
        const a = (i * tau) / 6;
        s.add(
          2,
          palette[i % 4],
          Math.cos(a) * 0.55,
          1.02,
          Math.sin(a) * 0.55,
          0.45,
          1.55 + i * 0.17,
          0.46,
          -0.33,
          -a,
        );
      }
      s.add(2, "#96f5fa", 0, 1.95, 0, 0.54, 3.88, 0.54);
    } else {
      s.add(5, bark, 0, 1.47, 0, 0.49, 3, 0.43);
      for (let j = 0; j < 5; j++) {
        const a = (tau * j) / 5;
        s.add(
          5,
          bark,
          Math.cos(a) * 0.39,
          1.92,
          Math.sin(a) * 0.39,
          0.2,
          1.7,
          0.2,
          -0.68,
          -a,
        );
        s.add(
          4,
          palette[j % 2],
          Math.cos(a) * 1.03,
          2.5 + (j % 2) * 0.28,
          Math.sin(a) * 1.03,
          1.35,
          1.04,
          1.29,
        );
        s.add(
          4,
          palette[2],
          Math.cos(a) * 0.9,
          3.5,
          Math.sin(a) * 0.9,
          1.23,
          1.04,
          1.14,
        );
      }
      s.add(4, palette[3], 0.02, 4.18, 0, 1.47, 0.97, 1.47);
      for (let j = 0; j < 23; j++) {
        const a = j * 2.4;
        s.add(
          4,
          palette[3],
          1.67 * Math.cos(a),
          3.74 + 0.35 * Math.sin(j * 4),
          1.67 * Math.sin(a),
          0.32,
          0.24,
          0.29,
        );
      }
    }
    meshes.push(s.mesh());
  }
  for (let j = 0; j < 9; j++) {
    const a = (j * tau) / 9;
    s.add(
      4,
      j % 2 ? "#338f4b" : "#709e32",
      0.4 * Math.sin(a),
      0.26,
      0.4 * Math.cos(a),
      0.42,
      0.35,
      0.37,
    );
    s.add(
      4,
      j % 2 ? "#ff879d" : "#fff1ac",
      0.48 * Math.sin(a),
      0.54,
      0.48 * Math.cos(a),
      0.145,
    );
    s.add(4, gold, 0.48 * Math.sin(a), 0.64, 0.48 * Math.cos(a), 0.071);
  }
  meshes.push(s.mesh());
  s.add(4, "#637386", 0, 0.34, 0, 0.73, 0.61, 0.6);
  s.add(4, "#93bd57", -0.07, 0.69, 0, 0.58, 0.27, 0.55);
  meshes.push(s.mesh());
  for (let j = 0; j < 4; j++) {
    const x = Math.sin(j * 2) * 0.36,
      z = Math.cos(j * 2) * 0.38,
      h = 0.24 + j * 0.115;
    s.add(1, ivory, x, h * 0.5, z, 0.087, h, 0.087);
    s.add(0, j % 2 ? "#ff644d" : "#f9ae3e", x, h, z, 0.26, 0.158, 0.26);
    s.add(0, ivory, x + 0.022, h + 0.13, z, 0.08, 0.037, 0.075);
  }
  meshes.push(s.mesh());
  for (let j = -7; j <= 7; j++)
    s.add(
      3,
      j % 2 ? "#d28748" : "#eead64",
      0,
      0.075,
      j * 0.53,
      4.4,
      0.15,
      0.51,
    );
  for (const x of [-2.22, 2.22]) {
    s.add(3, bark, x, 0.54, 0, 0.185, 0.17, 8);
    for (const z of [-3.8, -1.9, 0, 1.9, 3.8]) {
      s.add(1, bark, x, 0.49, z, 0.18, 1.12, 0.18);
      s.add(0, gold, x, 1.07, z, 0.194);
    }
  }
  meshes.push(s.mesh());
  // Two pillars frame the open, walkable shrine.
  for (const x of [-1.57, 1.57]) {
    s.add(5, "#e9cea3", x, 1.3, 0, 0.4, 2.65, 0.4);
    for (const h of [0.27, 2.46]) s.add(1, gold, x, h, 0, 0.47, 0.23, 0.47);
    s.add(0, "#fff6a6", x, 2.93, 0, 0.315);
  }
  s.add(3, "#fff1c3", 0, 3.36, 0, 4.37, 0.38, 0.77);
  s.add(3, "#139091", 0, 3.69, 0, 4.78, 0.32, 0.92);
  s.add(4, gold, 0, 3.63, 0.33, 0.47, 0.55, 0.33);
  for (let j = 0; j < 7; j++)
    s.add(
      4,
      "#ff95b5",
      Math.cos((j * tau) / 7) * 0.53,
      3.65 + Math.sin((j * tau) / 7) * 0.56,
      0.38,
      0.29,
    );
  meshes.push(s.mesh());
  s.add(5, "#fff1cb", 0, 2.4, 0, 1.84, 4.8, 1.84);
  s.add(2, "#c34327", 0, 5.84, 0, 1.76, 2.54, 1.76);
  s.add(3, bark, 0, 0.69, 1.71, 0.95, 1.38, 0.22);
  s.add(0, bark, 0, 1.28, 1.67, 0.46, 0.48, 0.23);
  for (const x of [-1, 1]) s.add(3, "#256378", x, 2.63, 1.24, 0.44, 0.7, 0.29);
  meshes.push(s.mesh());
  s.add(1, bark, 0, 0.59, 0, 0.08, 1.2, 0.08);
  s.add(5, "#fecc52", 0, 1.37, 0, 0.29, 0.51, 0.27);
  s.add(2, "#166980", 0, 1.82, 0, 0.43, 0.43, 0.43);
  meshes.push(s.mesh());
  s.add(5, "#ede2b4", 0, 1, 0, 0.53, 2, 0.48);
  s.add(3, ivory, 0, 2, 0, 1.11, 0.32, 1.11);
  s.add(0, "#78ced8", 0, 2.46, 0, 0.34, 0.55, 0.34);
  meshes.push(s.mesh());
  for (const x of [-1, 1]) s.add(3, gold, x * 0.54, 0.51, 0, 0.14, 1, 0.9);
  s.add(3, bark, 0, 0.51, 0, 1.32, 0.87, 0.84);
  s.add(3, gold, 0, 0.53, 0.44, 1.34, 0.12, 0.08);
  s.add(3, ivory, 0, 0.58, 0.48, 0.22, 0.28, 0.08);
  meshes.push(s.mesh());
  for (let j = 0; j < 4; j++) {
    const a = (j * tau) / 4;
    s.add(
      3,
      bark,
      1.36 * Math.sin(a),
      1.36 * Math.cos(a),
      0,
      0.148,
      2.81,
      0.15,
      -a,
    );
    s.add(
      3,
      "#fff7be",
      1.79 * Math.sin(a),
      1.79 * Math.cos(a),
      0.01,
      0.68,
      1.82,
      0.09,
      -a,
    );
  }
  s.add(0, gold, 0, 0, 0.12, 0.26);
  meshes.push(s.mesh());
  return meshes;
}
function visible(g: Game, center: V, w: number, h: number, k: number) {
  const list = nearby(
    center.x,
    center.y,
    w / k / 2 + 4,
    h / k / 0.766 / 2 + 8,
  ).filter((o) => {
    const big = o.kind < 5 || o.kind >= 8;
    const dx = Math.abs(o.x - center.x),
      dy = o.y - center.y;
    const side = big ? 4.6 : 1.6;
    return (
      dx < w / k / 2 + side &&
      dy > -h / k / 0.766 / 2 - side &&
      dy < h / k / 0.766 / 2 + (big ? 8 : 2)
    );
  });
  treasure.forEach((p, j) => {
    if (!g.found.includes(j) && Math.abs(center.y - p.y) < 20)
      list.push({ ...p, kind: 13, s: 1, r: 0 });
  });
  return list;
}
function faded(o: Prop, g: Game) {
  if (o.kind > 4 && o.kind !== 10 && o.kind !== 9) return false;
  return g.players.some(
    (p) =>
      Math.abs(p.x - o.x) < 2.35 * o.s &&
      p.y <= o.y + 0.55 &&
      p.y > o.y - (o.kind === 10 ? 8 : 5.5) * o.s,
  );
}
// Keep one deformable mesh per player. Coordinates are local to the travelling cloak.
const poses = new WeakMap<T.Mesh, Float32Array>();
function animateGuardian(m: T.Mesh, t: number, walk: boolean, cast: boolean) {
  const pos = m.geometry.getAttribute("position");
  let rest = poses.get(m);
  if (!rest) {
    rest = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++)
      rest.set([pos.getX(i), pos.getY(i), pos.getZ(i)], i * 3);
    poses.set(m, rest);
    m.geometry.setAttribute(
      "position",
      new T.BufferAttribute(rest.slice(), 3).setUsage(T.DynamicDrawUsage),
    );
    return;
  }
  const stride = walk ? Math.sin(t * 11) : 0;
  for (let i = 0; i < pos.count; i++) {
    const x = rest[i * 3],
      y = rest[i * 3 + 1],
      z = rest[i * 3 + 2];
    if (z < -0.72 && y < 1.5) {
      const flex = Math.min(1, (-z - 0.72) * 1.45);
      pos.setXYZ(
        i,
        x + Math.sin(t * 4 + z * 5) * 0.11 * flex,
        y +
          flex * (walk ? 0.23 : 0.06) +
          Math.cos(t * 6 + x * 4) * 0.105 * flex,
        z,
      );
    } else if (y < 0.39 && Math.abs(x) < 0.36 && z > -0.18 && z < 0.31) {
      const leg = stride * Math.sign(x) * (0.4 - y);
      pos.setXYZ(i, x, y + Math.max(0, leg * 0.45), z + leg * 0.71);
    } else if (x > 0.81 && y > 1.1) {
      const lift = Math.min(1, (x - 0.81) * 3);
      pos.setXYZ(
        i,
        x,
        y + lift * (cast ? 0.15 : 0.047 * stride),
        z + lift * (cast ? 0.24 : 0.08 * stride),
      );
    }
  }
  pos.needsUpdate = true;
}
export class World {
  renderer: T.WebGLRenderer;
  scene = new T.Scene();
  camera = new T.OrthographicCamera(-16, 16, 9, -9, 0.1, 130);
  proto: T.Mesh[] = [];
  pool: T.Mesh[][] = [];
  trees = landscapeModels();
  batches: T.InstancedMesh[] = [];
  sun: T.DirectionalLight;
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
    const light = new T.DirectionalLight(0xffebc5, 2.38);
    light.shadow.bias = -0.00038;
    light.shadow.normalBias = 0.024;
    light.shadow.radius = 2;
    this.sun = light;
    this.scene.add(light.target);
    light.castShadow = true;
    Object.assign(light.shadow.camera, {
      left: -18,
      right: 18,
      top: 18,
      bottom: -18,
      far: 54,
    });
    light.shadow.mapSize.set(1024, 1024);
    this.scene.add(light, new T.HemisphereLight(0xfff9f5, 0x95bafe, 1.62));
    const tex = new T.CanvasTexture(paintLand());
    tex.colorSpace = T.SRGBColorSpace;
    const ground = new T.Mesh(
      new T.PlaneGeometry(landWidth, landHeight),
      new T.MeshStandardMaterial({ map: tex }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.z = landTop + landHeight / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);
    const dim = mat.clone();
    dim.transparent = true;
    dim.opacity = 0.25;
    dim.depthWrite = false;
    for (const material of [mat, dim])
      for (const mesh of this.trees) {
        const batch = new T.InstancedMesh(mesh.geometry, material, 300);
        batch.frustumCulled = false;
        batch.castShadow = material === mat;
        batch.receiveShadow = true;
        this.batches.push(batch);
        this.scene.add(batch);
      }
    this.proto = [0, 1, 2, 3]
      .map(wizard)
      .concat([0, 1, 2].map(monster), [beetle(), monster(1), monster(2)]);
    void installModels(this.proto, this.trees, () => {
      this.batches.forEach(
        (batch, i) =>
          (batch.geometry = this.trees[i % this.trees.length].geometry),
      );
      this.pool.forEach((group, i) =>
        group.forEach((m) => {
          m.geometry = this.proto[i].geometry;
          m.scale.copy(this.proto[i].scale);
        }),
      );
    });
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
    this.sun.position.set(center.x - 9, 18, center.y + 7);
    this.sun.target.position.set(center.x, 0, center.y);
    const matrix = new T.Matrix4(),
      unit = new T.Vector3();
    for (const batch of this.batches) batch.count = 0;
    for (const o of visible(g, center, w, h, scale)) {
      const offset = faded(o, g) ? this.trees.length : 0;
      const batch = this.batches[o.kind + offset];
      if (batch.count >= 300) continue;
      matrix.makeScale(o.s, o.s, o.s);
      if (o.kind <= 7) {
        matrix.makeRotationY(o.x * 3.7 + o.y * 1.9);
        matrix.scale(unit.setScalar(o.s));
      }
      matrix.setPosition(o.x, 0, o.y);
      batch.setMatrixAt(batch.count++, matrix);
      if (o.kind === 10) {
        const blade = this.batches[14 + offset];
        matrix.makeRotationZ(t * 0.72).scale(new T.Vector3(o.s, o.s, o.s));
        matrix.setPosition(o.x, 4.55 * o.s, o.y + 1.92 * o.s);
        blade.setMatrixAt(blade.count++, matrix);
      }
    }
    for (const batch of this.batches)
      if (batch.count) batch.instanceMatrix.needsUpdate = true;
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
    for (const p of g.players) {
      const m = this.actor(
        p.id - 1,
        p,
        Math.atan2(p.i.ax, p.i.ay),
        p.walk ? Math.abs(Math.sin(t * 11)) * 0.146 : 0.023 * Math.sin(t * 3),
      );
      m.rotation.z = !p.hp ? 1.3 : p.walk ? Math.sin(t * 11) * 0.09 : 0;
      m.rotation.x = p.rush ? 0.51 : 0;
      if (m.geometry.name === "Guardian")
        animateGuardian(m, t, p.walk, p.seed > 4 * cooldownScale(p) - 0.3);
      if (p.safe && Math.sin(t * 33) < -0.5) m.visible = false;
    }
    for (const e of g.enemies) {
      const m = this.actor(
        4 + e.type,
        e,
        Math.atan2(e.ax, e.ay),
        Math.abs(Math.sin(t * (e.type === 2 ? 3 : 6) + e.id)) * 0.154,
      );
      m.scale.copy(this.proto[4 + e.type].scale);
      if (e.type >= 4) m.scale.x *= 0.88 + 0.12 * Math.cos(t * 9);
      if (!e.hp) {
        const a = collapse(g);
        m.scale.multiplyScalar(a);
        m.rotation.y += (1 - a) * 4;
      }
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
  size = Math.ceil(size);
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
    const { position, color, uv, normal } = geom.attributes;
    const tex = (mesh.material as T.MeshStandardMaterial).map?.image as
      HTMLCanvasElement | undefined;
    const texdata = tex
      ?.getContext("2d")!
      .getImageData(0, 0, tex.width, tex.height).data;
    const a = new T.Vector3(),
      b = new T.Vector3(),
      d = new T.Vector3();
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
    const painted = new Uint8ClampedArray(position.count * 3);
    const col = new T.Color();
    if (color)
      for (let j = 0; j < position.count; j++) {
        const nx = normal.getX(j),
          ny = normal.getY(j),
          nz = normal.getZ(j);
        const light = Math.max(
          0,
          (nx * cos + nz * sin) * sun.x +
            ny * sun.y +
            (nz * cos - nx * sin) * sun.z,
        );
        const rim = Math.max(0, nx * cos + nz * sin) * Math.max(0, ny + 0.28);
        const shade = 0.43 + 0.12 * ny + 0.67 * light;
        col
          .setRGB(
            color.getX(j) * (shade + 0.15 * light) + rim * 0.099,
            color.getY(j) * shade + rim * 0.059,
            color.getZ(j) * (0.54 + 0.37 * light) + 0.024 * (1 - light),
          )
          .convertLinearToSRGB();
        painted[j * 3] = col.r * 255;
        painted[j * 3 + 1] = col.g * 255;
        painted[j * 3 + 2] = col.b * 255;
      }
    for (let j = 0; j < position.count; j += 3) {
      vertex(a, j);
      vertex(b, j + 1);
      vertex(d, j + 2);

      project(a);
      project(b);
      project(d);
      const det = (b.y - d.y) * (a.x - d.x) + (d.x - b.x) * (a.y - d.y);
      if (det >= -0.00001) continue;
      const loY = Math.max(0, Math.floor(Math.min(a.y, b.y, d.y))),
        hiY = Math.min(size, Math.ceil(Math.max(a.y, b.y, d.y)));
      const loX = Math.max(0, Math.floor(Math.min(a.x, b.x, d.x))),
        hiX = Math.min(size, Math.ceil(Math.max(a.x, b.x, d.x)));
      const index = j * 3;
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
            for (let channel = 0; channel < 3; channel++) {
              const offset = index + channel;
              pixels[p + channel] =
                painted[offset] * q +
                painted[offset + 3] * v +
                painted[offset + 6] * r;
            }
          }
          pixels[p + 3] = 255;
        }
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
export class Software {
  island = paintLand();
  actors = [0, 1, 2, 3]
    .map(wizard)
    .concat([0, 1, 2].map(monster), [beetle(), monster(1), monster(2)]);
  cache = new Map<number, HTMLCanvasElement>();
  models = landscapeModels();
  objects = new Map<number, HTMLCanvasElement>();
  constructor() {
    void installModels(this.actors, this.models, () => {
      this.cache.clear();
      this.objects.clear();
    });
  }
  sprite(kind: number) {
    const size =
      kind === 8
        ? 10
        : kind === 10
          ? 15
          : kind === 14
            ? 8
            : [5, 6, 7, 13].includes(kind)
              ? 3
              : kind === 12 || kind === 11
                ? 5
                : 9;
    let img = this.objects.get(kind);
    if (!img) {
      const m = this.models[kind];
      img = raster(
        [m],
        size * 48,
        48,
        0,
        size * 48 * (kind === 8 || kind === 14 ? 0.5 : 0.69),
      );
      this.objects.set(kind, img);
    }
    return { img, size };
  }
  draw(
    c: CanvasRenderingContext2D,
    g: Game,
    x: number,
    y: number,
    k: number,
    t: number,
  ) {
    const width = c.canvas.width / c.getTransform().a,
      height = c.canvas.height / c.getTransform().d;
    c.drawImage(
      this.island,
      (landWidth * 0.5 - x / k) * pixels,
      (-landTop - y / k / sn) * pixels,
      (width / k) * pixels,
      (height / k / sn) * pixels,
      0,
      0,
      width,
      height,
    );
    const center = { x: (width / 2 - x) / k, y: (height / 2 - y) / k / sn };
    const stack = [
      ...g.players,
      ...g.enemies,
      ...visible(g, center, width, height, k),
    ];
    const order = (p: V) => ("kind" in p && p.kind === 8 ? -1000 : p.y);
    for (const p of stack.sort((a, b) => order(a) - order(b))) {
      const px = x + p.x * k,
        py = y + p.y * k * sn;
      if (
        px < -4 * k ||
        px > width + 4 * k ||
        py < -4 * k ||
        py > height + 7 * k
      )
        continue;
      if ("kind" in p) {
        if (
          [5, 6, 7, 11].includes(p.kind) &&
          (px < -k || px > width + k || py < -k || py > height + 2 * k)
        )
          continue;
        const { img, size } = this.sprite(p.kind),
          l = size * p.s * k;
        c.save();
        c.translate(x + p.x * k, y + p.y * k * sn);
        if (faded(p, g)) c.globalAlpha = 0.3;
        if (p.kind <= 7 && Math.sin(p.x * 3.7 + p.y * 1.9) < 0) c.scale(-1, 1);
        c.drawImage(img, -l / 2, -l * (p.kind === 8 ? 0.5 : 0.69), l, l);
        if (p.kind === 10) {
          const blade = this.sprite(14),
            d = blade.size * k * p.s;
          c.translate(0, (1.92 * sn - 4.55 * cs) * k * p.s);
          c.scale(1, cs);
          c.rotate(-t * 0.72);
          c.scale(1, 1 / cs);
          c.drawImage(blade.img, -d / 2, -d / 2, d, d);
        }
        c.restore();
        continue;
      }
      const hero = "i" in p,
        idx = hero ? p.id - 1 : 4 + p.type;
      if (!hero && !p.hp && collapse(g) === 0) continue;
      const a = hero ? p.i : p,
        angle = Math.round((Math.atan2(a.ax, a.ay) * 8) / Math.PI);
      const key = idx * 100 + angle;
      const boss = idx === 6 || idx === 9,
        l = boss ? 8 : hero ? 4.6 : 3.7,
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
      if (!hero && !p.hp) {
        const a = collapse(g);
        c.rotate((1 - a) * 0.86);
        c.scale(a, a);
      }
      if (idx >= 8) c.scale(0.88 + 0.12 * Math.cos(t * 9), 1);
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
