// The host, prediction and both renderers share one continuous world.
export type Point = { x: number; y: number };
export const bounds = { left: -39, right: 39, top: -194, bottom: 10 };
export const shrines = [
  { x: 10, y: -38, name: "Petal Shrine" },
  { x: -12, y: -119, name: "Moonwell" },
];
export const bossHome = { x: 4, y: -178, name: "Crownroot" };
export const treasure = [
  { x: -19, y: -23 },
  { x: 24, y: -58 },
  { x: -23, y: -86 },
  { x: 20, y: -132 },
  { x: -26, y: -163 },
];
export const rivers = [
  { y: -52, bridges: [4, -21, 24] },
  { y: -136, bridges: [-5, 20, -26] },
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
  ].map((route) => route.map(([x, y]) => ({ x, y }))),
];
export function place(y: number) {
  return y > -48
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
  .concat(treasure);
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
for (const pt of [...road.slice(1, -1), ...treasure]) {
  if (!wet(pt.x - 2.3, pt.y)) prop(11, pt.x - 2.3, pt.y, 0.8);
}
for (let x = -54; x < 54; x += 3.45)
  for (let y = -210; y < 26; y += 3.45) {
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
      Math.hypot(a - bossHome.x, b - bossHome.y) < 12 ||
      scenery.slice(0, 22).some((p) => Math.hypot(p.x - a, p.y - b) < 3.5)
    )
      continue;
    if (rand() < (border ? 1 : 0.6)) {
      const kind =
        b < -104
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
for (let i = 0; i < 2600; i++) {
  const x = rand() * 86 - 43,
    y = rand() * 215 - 199;
  if (
    wet(x, y) ||
    nearPath(x, y, 1.54) ||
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
