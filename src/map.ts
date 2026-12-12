import type { Game, V } from "./game";
import {
  trails,
  shrines,
  rivers,
  water,
  treasure,
  queenHome,
  bossHome,
  bounds,
} from "./land";
export function drawMap(
  canvas: HTMLCanvasElement,
  g: Game,
  id: number,
  full: boolean,
) {
  const me = g.players.find((p) => p.id === id);
  if (!me) return;
  const w = full ? 360 : 160,
    h = full ? 680 : 160;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const c = canvas.getContext("2d")!;
  const k = full ? (h - 54) / (bounds.bottom - bounds.top) : 3.45,
    ox = full ? w / 2 : w / 2 - me.x * k,
    oy = full
      ? h / 2 + (-(bounds.top + bounds.bottom) * k) / 2
      : h / 2 - me.y * k;
  const X = (x: number) => ox + k * x,
    Y = (y: number) => oy + k * y;
  const dot = ({ x, y }: V, color: string, size: number) => {
    c.beginPath();
    c.arc(X(x), Y(y), size, 0, 2 * Math.PI);
    c.fillStyle = color;
    c.fill();
    c.strokeStyle = "#163b43";
    c.lineWidth = 2;
    c.stroke();
  };
  function line(route: V[], color: string, width: number) {
    c.beginPath();
    route.forEach(({ x, y }, i) =>
      i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)),
    );
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  c.fillStyle = "#12343c";
  c.fillRect(0, 0, w, h);
  const bg = c.createLinearGradient(0, Y(5), 0, Y(-185));
  ["#55965d", "#75a455", "#b79353", "#377d71", "#383d6c"].forEach((v, i) =>
    bg.addColorStop(i / 4, v),
  );
  c.fillStyle = bg;
  c.fillRect(
    X(bounds.left),
    Y(bounds.top),
    78 * k,
    (bounds.bottom - bounds.top) * k,
  );
  for (const stream of rivers) {
    line(
      Array.from({ length: 79 }, (_, i) => ({
        x: i - 39,
        y: water(i - 39, stream.y),
      })),
      "#6dd5ef",
      k * 5,
    );
    for (const x of stream.bridges) {
      const y = water(x, stream.y);
      c.fillStyle = "#eed593";
      c.fillRect(X(x) - 5, Y(y) - 11, 10, 22);
    }
  }
  c.lineJoin = "round";
  c.lineCap = "round";
  trails.forEach((path, i) =>
    line(path, i ? "#ffe3a188" : "#ffefaf", i ? 3 : 6),
  );
  if (!full) for (const e of g.enemies) dot(e, "#ff7963", 4);
  treasure.forEach((pt, i) => {
    if (g.found.includes(i)) dot(pt, "#ffc75e", 6);
  });
  shrines.forEach((pt, i) =>
    dot(pt, (i ? me.charm : me.perk) ? "#85efd5" : "#ffe76a", 9),
  );
  dot(bossHome, g.cleared ? "#85efd5" : "#ff8077", 10);
  dot(queenHome, g.cleared ? "#ff8077" : "#9483b4", 10);
  for (const p of g.players)
    dot(
      p,
      !p.hp ? "#d94250" : p === me ? "white" : "#46f1fc",
      p === me ? 10 : 8,
    );
  if (full) {
    c.font = "800 19px Nunito";
    c.textAlign = "center";
    c.lineWidth = 5;
    c.strokeStyle = "#122c3c";
    c.fillStyle = "#fff6d4";
    for (const p of [
      ...shrines,
      queenHome,
      bossHome,
      { name: "Glowveil Grove", x: 0, y: -217 },
      { name: "Windmill Vale", x: 1, y: -73 },
      { name: "Start", x: 0, y: 3 },
    ]) {
      c.strokeText(p.name, X(p.x), Y(p.y) + 28);
      c.fillText(p.name, X(p.x), Y(p.y) + 28);
    }
  }
}
