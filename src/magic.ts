import { B } from "./game";

type Brush = CanvasRenderingContext2D;
const tau = Math.PI * 2;
// A pointed leaf with a lighter fold. All sizes below are in world units.
function leaf(
  c: Brush,
  x: number,
  y: number,
  a: number,
  l: number,
  w: number,
  base: string,
  tip: string,
) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(l * 0.16, -w, l * 0.58, -w, l, 0);
  c.bezierCurveTo(l * 0.66, w * 0.62, l * 0.28, w * 1.14, 0, 0);
  c.fillStyle = base;
  c.fill();
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(l * 0.48, -w * 0.03, l, 0);
  c.quadraticCurveTo(l * 0.39, -w * 1.29, 0, 0);
  c.fillStyle = tip;
  c.fill();
  c.restore();
}
function glow(c: Brush, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
function pollen(c: Brush, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = "#fff5b2";
  c.fill();
}
// The whole footprint is visible from the first tick. A moving flare shows time to impact.
export function warning(
  c: Brush,
  x: number,
  y: number,
  scale: number,
  tilt: number,
  angle: number,
  length: number,
  progress: number,
  kind: "lane" | "thorn" | "beetle" | "rush",
) {
  if (length <= 0) return;
  const beetle = kind === "beetle" || kind === "rush",
    burst = kind === "thorn";
  const w = beetle ? B.beetleRadius : B.thornRadius;
  const a = Math.min(1, Math.max(0, progress));
  const hot = beetle ? "#ff8524" : "#ef326d",
    deep = beetle ? "#a0421a" : "#93205a";
  c.save();
  c.translate(x, y);
  c.scale(scale, scale * tilt);
  c.rotate(angle);
  const opacity = burst ? 1 - a : 1;
  // Overlapping shadows form a soft pool of color beneath the leaves.
  const step = beetle ? 1.07 : 0.84;
  const color = c.createLinearGradient(0, -w, 0, w);
  color.addColorStop(0, deep + "18");
  color.addColorStop(0.18, deep + "99");
  color.addColorStop(0.5, hot + "ab");
  color.addColorStop(0.82, deep + "99");
  color.addColorStop(1, deep + "18");
  c.globalAlpha = opacity;
  c.beginPath();
  c.moveTo(0, 0);
  for (const side of [-1, 1]) {
    const from = side < 0 ? 0 : length,
      sign = -side;
    for (let d = 0; d < length; d += step) {
      const next = Math.min(length, d + step);
      c.quadraticCurveTo(
        from + sign * (d + next) * 0.5,
        side * w * 1.19,
        from + sign * next,
        side * w * (next === length ? 0 : 0.91),
      );
    }
  }
  c.fillStyle = color;
  c.fill();
  const flash = a ** 4;
  for (let j = 0; j * step < length - 0.28; j++) {
    const d = j * step + 0.2;
    const wave = 0.5 + 0.5 * Math.sin(d * 2.8 - a * 11);
    const power = burst
      ? 1
      : Math.max(0, Math.min(1, (a - d / length) * 7 + 0.18));
    for (const sign of [-1, 1]) {
      const seed = j * 13.41 + sign * 4;
      const spread = burst ? a * 0.98 : 0;
      const off = sign * (w * (0.67 + 0.09 * Math.sin(seed)) + spread);
      const at = d + 0.13 * Math.cos(seed + a * 5);
      c.globalAlpha = opacity * (0.77 + 0.23 * power);
      const size = w * (0.45 + 0.24 * power + 0.1 * wave);
      leaf(
        c,
        at,
        off,
        -sign * (0.36 + 0.24 * wave + spread),
        size * 1.32,
        size * 0.52,
        deep,
        power > 0.45 ? "#ffdc72" : hot,
      );
      if (!beetle || j % 2 === 0)
        leaf(
          c,
          at + 0.03,
          off,
          sign * 0.41,
          size * 0.86,
          size * 0.36,
          hot,
          "#ffad81",
        );
      c.globalAlpha = opacity * (0.45 + 0.55 * wave);
      pollen(
        c,
        at + 0.2,
        off + sign * 0.18 * Math.sin(seed + a * 6),
        0.046 + 0.038 * power,
      );
    }
    c.globalAlpha = opacity;
    const bend = 0.14 * Math.sin(j * 1.7);
    if (!beetle && j % 2 === 0) {
      const radius = 0.23 + 0.16 * power + 0.075 * wave;
      for (let i = 0; i < 5; i++)
        leaf(
          c,
          d + 0.28,
          bend,
          (i * tau) / 5 + j + 0.65 * a,
          radius,
          radius * 0.58,
          "#cf174f",
          power > 0.5 ? "#ffbc89" : "#ff7096",
        );
      pollen(c, d + 0.28, bend, radius * 0.36);
    }
    if (beetle || burst || power > 0.3) {
      glow(c, d + 0.37, bend, w * 0.79, (burst ? "#fff893" : hot) + "96");
      pollen(c, d + 0.37, bend, 0.054 + 0.04 * wave + 0.05 * flash);
    }
  }
  c.globalAlpha = opacity;
  if (!burst) {
    glow(c, length * a, 0, 1.65 * w, "#ffdf78e8");
    for (let i = 0; i < 7; i++)
      pollen(
        c,
        length * a + 0.25 * Math.sin(i * 4 + a * 8),
        0.57 * w * Math.cos(i * 9 - a * 6),
        0.064,
      );
    glow(c, 0.4, 0, 0.93, hot + "bb");
  } else {
    for (let i = 0; i < length; i += 0.64)
      leaf(c, i, 0, 0.18 * Math.sin(i * 3), 1.18, 0.31, "#ff904c", "#fff4af");
  }
  c.restore();
}
export function fruitBloom(
  c: Brush,
  x: number,
  y: number,
  r: number,
  a: number,
  tilt: number,
) {
  c.save();
  c.translate(x, y);
  c.scale(r, r * tilt);
  glow(c, 0, 0, 1.17, "#d82053cf");
  for (let i = 0; i < 12; i++) {
    const t = (i * tau) / 12;
    leaf(
      c,
      Math.cos(t),
      Math.sin(t),
      Math.PI + t + 0.27 * (1 - a),
      0.26 + 0.65 * a,
      0.2,
      "#cc2855",
      a > 0.78 ? "#ffdf84" : "#ff826d",
    );
  }
  c.restore();
}
