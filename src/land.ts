// The host, prediction and both renderers share one continuous world.
export type Point = { x: number; y: number };
export const bounds = { left: -39, right: 39, top: -479, bottom: 10 };
export const shrines = [
  { x: 10, y: -38, name: "Petal Shrine" },
  { x: -12, y: -119, name: "Moonwell" },
  { x: -5, y: -221, name: "Dawnwell" },
  { x: 16, y: -282, name: "Briar Shrine" },
  { x: -17, y: -347, name: "Emberwell" },
  { x: 12, y: -412, name: "Starfall Spring" },
];
export const bossHome = { x: 4, y: -178, name: "Crownroot" };
export const queenHome = { x: -5, y: -463, name: "Vespera" };
export const gateY = -191;
export const treasure = [
  { x: -19, y: -23 },
  { x: 24, y: -58 },
  { x: -23, y: -86 },
  { x: 20, y: -132 },
  { x: -26, y: -163 },
  { x: 25, y: -244 },
  { x: -26, y: -307 },
  { x: 26, y: -375 },
];
export const rivers = [
  { y: -52, bridges: [4, -21, 24] },
  { y: -136, bridges: [-5, 20, -26] },
  { y: -250, bridges: [-12, 25] },
  { y: -316, bridges: [9, -26] },
  { y: -381, bridges: [-8, 26] },
];
export const water = (x: number, y: number) =>
  y + 1.4 * Math.sin((x - 4) * 0.18);
export const road: Point[] = [
  [0, 10],
  [0, 1],
  [0, -6],
  [-4, -13],
  [-3, -19],
  [4, -26],
  [10, -33],
  [10, -38],
  [4, -46],
  [4, -58],
  [13, -68],
  [15, -76],
  [8, -83],
  [-4, -87],
  [-10, -96],
  [-7, -105],
  [-12, -113],
  [-12, -119],
  [-5, -129],
  [-5, -142],
  [7, -150],
  [10, -158],
  [4, -168],
  [4, -178],
  [4, -193],
  [10, -202],
  [12, -208],
  [6, -216],
  [-5, -221],
  [-11, -229],
  [-12, -242],
  [-12, -258],
  [0, -268],
  [14, -272],
  [16, -282],
  [5, -291],
  [-4, -297],
  [9, -308],
  [9, -324],
  [-4, -330],
  [-16, -335],
  [-17, -347],
  [-4, -355],
  [10, -360],
  [4, -368],
  [-8, -374],
  [-8, -389],
  [-1, -397],
  [12, -402],
  [12, -412],
  [1, -420],
  [-14, -426],
  [-19, -436],
  [-7, -443],
  [-5, -450],
  [-5, -463],
].map(([x, y]) => ({ x, y }));
export const trails = [
  road,
  ...[
    [
      [-3, -19],
      [-11, -22],
      [-19, -23],
      [-25, -31],
      [-21, -45],
      [-21, -59],
      [-13, -71],
      [-3, -83],
      [-4, -87],
    ],
    [
      [10, -33],
      [21, -38],
      [24, -46],
      [24, -58],
      [21, -65],
      [13, -68],
    ],
    [
      [-4, -87],
      [-12, -83],
      [-23, -86],
      [-25, -98],
      [-13, -105],
      [-7, -105],
    ],
    [
      [-7, -105],
      [7, -111],
      [19, -122],
      [20, -132],
      [20, -143],
      [10, -158],
    ],
    [
      [-12, -119],
      [-24, -124],
      [-26, -131],
      [-26, -143],
      [-19, -151],
      [-26, -163],
      [-16, -170],
      [4, -178],
    ],
    [
      [-5, -221],
      [12, -227],
      [25, -236],
      [25, -244],
      [25, -258],
      [14, -272],
    ],
    [
      [-4, -297],
      [-17, -295],
      [-26, -307],
      [-26, -325],
      [-16, -335],
    ],
    [
      [10, -360],
      [24, -365],
      [26, -375],
      [26, -389],
      [12, -402],
    ],
  ].map((route) => route.map(([x, y]) => ({ x, y }))),
];
export function place(y: number) {
  return y < -449
    ? "Lunar Court"
    : y < -381
      ? "Starfall Heights"
      : y < -316
        ? "Emberwood"
        : y < -250
          ? "Briar Vale"
          : y < gateY
            ? "Glowveil Grove"
            : y > -48
              ? "Sunpetal Woods"
              : y > -102
                ? "Windmill Vale"
                : y > -138
                  ? "Moonlit Marsh"
                  : y > -164
                    ? "Crystal Wilds"
                    : "Crownroot Hollow";
}
export const camps = road
  .filter((_, i) => [3, 5, 10, 12, 14, 16, 20, 21].includes(i))
  .concat(
    treasure,
    road.filter((p) =>
      [
        -202, -242, -268, -297, -324, -335, -360, -374, -397, -426, -443,
      ].includes(p.y),
    ),
  );
export type Prop = Point & { kind: number; s: number; r: number };
export const scenery: Prop[] = [];
let seed = 781;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function prop(kind: number, x: number, y: number, s = 1, r = 0) {
  scenery.push({ kind, x, y, s, r });
}
export const routes = trails.flatMap((path) =>
  path.slice(1).map((b, j) => ({ a: path[j], b })),
);
export function nearPath(x: number, y: number, margin: number) {
  return routes.some(({ a, b }) => {
    const u = b.x - a.x,
      v = b.y - a.y;
    const t = Math.min(
      1,
      Math.max(0, ((x - a.x) * u + (y - a.y) * v) / (u * u + v * v)),
    );
    return (a.x + u * t - x) ** 2 + (a.y + v * t - y) ** 2 < margin ** 2;
  });
}
export function wet(x: number, y: number) {
  return rivers.some(
    (stream) =>
      Math.abs(y - water(x, stream.y)) < 2.55 &&
      !stream.bridges.some((b) => Math.abs(x - b) < 1.91),
  );
}
for (const stream of rivers)
  for (const x of stream.bridges) prop(8, x, water(x, stream.y));
for (const { x, y } of shrines) prop(9, x, y);
prop(10, 8.1, -71, 1.1, 1.45);
prop(10, -16, -93, 0.82, 1.22);
for (const [x, y] of [
  [-5, 2],
  [5, -3],
  [-9, -12],
  [13, -25],
  [0, -37],
  [-22, -15],
  [-7, -62],
  [24, -82],
  [-17, -115],
  [16, -159],
]) {
  prop(12, x, y, 1.05, 0.42);
}
prop(9, 4, gateY);
for (const side of [-1, 1])
  for (let j = 0; j < 8; j++) {
    const a = ((j + 0.5) * Math.PI) / 8;
    prop(
      12,
      queenHome.x + side * 12 * Math.sin(a),
      queenHome.y + 12 * Math.cos(a),
      1.25,
    );
  }
for (const pt of [...road.slice(1, -1), ...treasure]) {
  if (pt.y === bossHome.y) continue;
  if (!wet(pt.x - 2.3, pt.y)) prop(11, pt.x - 2.3, pt.y, 0.8);
}
for (let x = -54; x < 54; x += 3.45)
  for (let y = bounds.top - 15; y < 26; y += 3.45) {
    const a = x + rand() * 2.65,
      b = y + rand() * 2.65;
    const border =
      a < bounds.left ||
      a > bounds.right ||
      b < bounds.top ||
      b > bounds.bottom;
    if (
      nearPath(a, b, 3.05) ||
      wet(a, b) ||
      Math.hypot(a - queenHome.x, b - queenHome.y) < 13 ||
      Math.hypot(a - bossHome.x, b - bossHome.y) < 12 ||
      scenery.slice(0, 22).some((p) => Math.hypot(p.x - a, p.y - b) < 3.5)
    )
      continue;
    if (rand() < (border ? 1 : 0.6)) {
      const kind =
        b < -381
          ? rand() < 0.5
            ? 3
            : 2
          : b < -316
            ? rand() < 0.72
              ? 4
              : 1
            : b < -250
              ? rand() < 0.5
                ? 0
                : 1
              : b < gateY
                ? rand() < 0.32
                  ? 3
                  : rand() < 0.64
                    ? 1
                    : 2
                : b < -104
                  ? rand() < 0.43
                    ? 3
                    : 2
                  : b < -49
                    ? rand() < 0.46
                      ? 4
                      : 0
                    : rand() < 0.35
                      ? 1
                      : 0;
      prop(kind, a, b, 0.76 + rand() * 0.62, 0.53);
    }
  }
for (let i = 0; i < 5800; i++) {
  const x = rand() * 86 - 43,
    y = rand() * (21 - bounds.top) + bounds.top - 5;
  if (
    wet(x, y) ||
    nearPath(x, y, 1.54) ||
    Math.hypot(x - queenHome.x, y - queenHome.y) < 10 ||
    Math.hypot(x - bossHome.x, y - bossHome.y) < 9
  )
    continue;
  const k = rand() < 0.19 ? 6 : rand() < 0.5 ? 5 : 7;
  prop(k, x, y, 0.58 + rand() * 0.72, k === 6 ? 0.36 : 0);
}
const cells = new Map<string, Prop[]>();
for (const p of scenery) {
  const key = Math.floor(p.x / 8) + "," + Math.floor(p.y / 8);
  if (!cells.has(key)) cells.set(key, []);
  cells.get(key)!.push(p);
}
export function nearby(x: number, y: number, w: number, h: number) {
  const list: Prop[] = [];
  for (let i = Math.floor((x - w) / 8); i <= Math.floor((x + w) / 8); i++)
    for (let j = Math.floor((y - h) / 8); j <= Math.floor((y + h) / 8); j++) {
      const cell = cells.get(i + "," + j);
      if (cell)
        for (const p of cell)
          if (Math.abs(p.x - x) < w && Math.abs(p.y - y) < h) list.push(p);
    }
  return list;
}
export function travel(p: Point, dx: number, dy: number, r = 0.43) {
  const clamp = (v: number, a: number, b: number) =>
    Math.min(b, Math.max(a, v));
  const oldX = p.x,
    oldY = p.y;
  const x = clamp(p.x + dx, bounds.left, bounds.right);
  if (!wet(x, p.y)) p.x = x;
  const y = clamp(p.y + dy, bounds.top, bounds.bottom);
  if (!wet(p.x, y)) p.y = y;
  for (const o of nearby(p.x, p.y, 3, 3)) {
    if (!o.r) continue;
    const vx = p.x - o.x,
      vy = p.y - o.y,
      l = Math.hypot(vx, vy),
      limit = o.r * o.s + r;
    if (l < limit) {
      p.x = o.x + (l ? vx / l : 1) * limit;
      p.y = o.y + (l ? vy / l : 0) * limit;
    }
  }
  p.x = clamp(p.x, bounds.left, bounds.right);
  p.y = clamp(p.y, bounds.top, bounds.bottom);
  if (wet(p.x, p.y)) {
    p.x = oldX;
    p.y = oldY;
  }
}
