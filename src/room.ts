import {
  B,
  choose,
  game,
  start,
  step,
  input,
  player,
  idle,
  type Game,
  type Input,
} from "./game";
export type Action = {
  op: "create" | "join" | "sync" | "leave" | "start" | "lobby" | "pick";
  code?: string;
  token?: string;
  name?: string;
  i?: Input;
  perk?: number;
};
type Member = { id: number; seen: number };
export type Room = { g: Game; users: Record<string, Member>; last: number };
export const room = (now: number): Room => ({
  g: game(),
  users: {},
  last: now,
});
export const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function code() {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(5)),
    (v) => alphabet[v % 32],
  ).join("");
}
export function leave(r: Room, key: string) {
  const m = r.users[key];
  if (!m) return;
  r.g.players = r.g.players.filter((p) => p.id !== m.id);
  delete r.users[key];
}
export function advance(r: Room, now: number) {
  for (const [k, m] of Object.entries(r.users)) {
    if (now - m.seen > 12000) leave(r, k);
    else if (now - m.seen > 450) {
      const p = r.g.players.find((p) => p.id === m.id);
      if (p) p.i = idle();
    }
  }
  r.last = Math.max(now - 500, r.last);
  while (now - r.last >= 1000 * B.step) {
    step(r.g);
    r.last += 1000 * B.step;
  }
}
export function dispatch(r: Room, a: Action, now: number) {
  const g = r.g,
    token = a.token;
  if (!token || !/^p[a-f0-9]{32}$/.test(token))
    throw Error("Invalid player session.");
  let m: Member | undefined = r.users[token];
  if (a.op === "create" || a.op === "join") {
    if (!m) {
      if (g.phase !== "lobby")
        throw Error("Adventure in progress. Join between runs.");
      if (g.players.length >= 4)
        throw Error("Room full. Four guardians are already here.");
      const id = [1, 2, 3, 4].find((n) => !g.players.some((p) => p.id === n))!;
      r.users[token] = m = { id, seen: now };
      g.players.push(
        player(
          id,
          String(a.name || "")
            .replace(/[^\p{L}\d _-]/gu, "")
            .trim()
            .slice(0, 14) || ["Fern", "Clover", "Rowan", "Poppy"][id - 1],
        ),
      );
    }
  }
  if (!m) throw Error("Session ended. Rejoin from the menu.");
  m.seen = now;
  const p = g.players.find((p) => p.id === m.id)!;
  if (a.op === "leave") leave(r, token);
  if (
    a.op === "pick" &&
    g.phase === "pick" &&
    a.perk &&
    [1, 2, 3].includes(a.perk)
  )
    choose(g, p, a.perk);
  if (p === g.players[0]) {
    if (a.op === "start" && ["lobby", "win", "lost"].includes(g.phase))
      start(g);
    if (a.op === "lobby" && ["win", "lost"].includes(g.phase))
      g.phase = "lobby";
  }
  if (a.i && g.phase === "play") input(p, a.i);
  return { g, id: m.id, code: a.code };
}
