import { idle, len, type Input } from "./game";
export const el = (id: string) => document.getElementById(id)!;
const stick = (id: string) => el(id).firstElementChild as HTMLElement;
export let mode: "touch" | "mouse" | "pad" =
  (import.meta.env.DEV && location.search.includes("touch")) ||
  matchMedia("(pointer:coarse)").matches
    ? "touch"
    : "mouse";
export let state = idle(),
  mouse: { x: number; y: number } | null = null,
  preview = false;
let moving = -1,
  aiming = -1,
  casting = -1,
  sx = 0,
  sy = 0,
  cx = 0,
  cy = 0;
const keys = new Set<string>();
const active = () => !el("game").hidden && el("shade").hidden;
function use(m: typeof mode) {
  mode = m;
  el("game").classList.toggle("touch", m === "touch");
  if (m !== "mouse") mouse = null;
}
use(mode);
function aim(x: number, y: number) {
  const d = len(x, y);
  if (d) {
    state.ax = x / d;
    state.ay = y / d;
  }
}
function stopLeft() {
  moving = -1;
  state.x = state.y = 0;
  stick("left").style.transform = "";
  el("left").style.cssText = "";
}
function stopRight() {
  aiming = -1;
  state.fire = false;
  stick("right").style.transform = "";
}
export function reset() {
  stopLeft();
  stopRight();
  casting = -1;
  preview = false;
  keys.clear();
  state = idle();
  mouse = null;
}
export function consume(): Input {
  const i = { ...state };
  state.seed = state.dash = false;
  return i;
}
const game = el("game");
game.oncontextmenu = (e) => e.preventDefault();
game.onpointerdown = (e) => {
  if (!active()) return;
  const b = (e.target as HTMLElement).closest("button");
  if (b?.id === "pause" || b?.id === "map") return;
  if (
    e.pointerType === "mouse" &&
    !b &&
    !(
      mode === "touch" &&
      ["right", "moveZone"].includes((e.target as HTMLElement).id)
    )
  ) {
    use("mouse");
    mouse = { x: e.clientX, y: e.clientY };
    if (!e.button) state.fire = true;
    if (e.button === 2) state.seed = true;
    return;
  }
  if (e.pointerType === "mouse" && mode !== "touch") return;
  use("touch");
  const t = e.target as HTMLElement,
    id = t.id;
  if (id === "moveZone" && moving < 0) {
    moving = e.pointerId;
    sx = e.clientX;
    sy = e.clientY;
    const rect = t.getBoundingClientRect();
    el("left").style.cssText =
      "left:" +
      (sx - rect.left - el("left").offsetWidth / 2) +
      "px;top:" +
      (sy - rect.top - el("left").offsetHeight / 2) +
      "px";
  } else if (id === "right" && aiming < 0) {
    aiming = e.pointerId;
    drag(e);
  } else if (id === "seed") {
    casting = e.pointerId;
    cx = e.clientX;
    cy = e.clientY;
    preview = true;
  } else if (id === "dash") state.dash = true;
  else if (id === "revive") state.interact = true;
  else return;
  t.setPointerCapture(e.pointerId);
  e.preventDefault();
};
function drag(e: PointerEvent) {
  if (!active()) return;
  const x = e.clientX,
    y = e.clientY,
    id = e.pointerId;
  if (id === moving || id === aiming) {
    const left = id === moving,
      rect = el(left ? "left" : "right").getBoundingClientRect(),
      r = rect.width * 0.32;
    let dx = x - (left ? sx : rect.left + rect.width / 2),
      dy = y - (left ? sy : rect.top + rect.height / 2);
    const d = len(dx, dy) / r;
    dx /= Math.max(1, d);
    dy /= Math.max(1, d);
    stick(left ? "left" : "right").style.transform =
      "translate(" + dx + "px," + dy + "px)";
    if (left) {
      state.x = dx / r;
      state.y = dy / r;
    } else {
      if (d > 0.15) aim(dx, dy);
      state.fire = d >= (state.fire ? 0.4 : 0.5);
    }
  } else if (id === casting) {
    if (len(x - cx, y - cy) > 9) aim(x - cx, y - cy);
  } else if (e.pointerType === "mouse" && mode !== "touch") {
    use("mouse");
    mouse = { x, y };
  }
}
game.onpointermove = drag;
function up(e: PointerEvent) {
  if (e.pointerId === moving) stopLeft();
  if (e.pointerId === aiming) stopRight();
  if (e.pointerId === casting) {
    if (e.type === "pointerup") state.seed = true;
    casting = -1;
    preview = false;
  }
  if ((e.target as HTMLElement)?.id === "revive") state.interact = false;
  if (e.pointerType === "mouse" && e.button === 0) state.fire = false;
}
window.addEventListener("pointerup", up);
window.addEventListener("pointercancel", up);
game.addEventListener("lostpointercapture", up);
function keyboard() {
  const k = (n: string) => +keys.has(n);
  let x = k("KeyD") - k("KeyA"),
    y = k("KeyS") - k("KeyW"),
    l = Math.max(1, len(x, y));
  state.x = x / l;
  state.y = y / l;
  state.interact = !!k("KeyE");
}
window.addEventListener("keydown", (e) => {
  if (!active()) return;
  if (["Space", "KeyW", "KeyA", "KeyS", "KeyD", "KeyE"].includes(e.code)) {
    e.preventDefault();
    use("mouse");
    keys.add(e.code);
    keyboard();
    if (!e.repeat && e.code === "Space") state.dash = true;
  }
});
window.addEventListener("keyup", (e) => {
  if (keys.delete(e.code)) keyboard();
});
let pressed: boolean[] = [];
export function gamepad() {
  const gp = navigator.getGamepads?.()?.find?.((p) => p?.connected);
  if (!gp) return;
  const prev = pressed;
  pressed = gp.buttons.map((b) => b.pressed);
  const hit = (n: number) => pressed[n] && !prev[n];
  if (
    !pressed.some(Boolean) &&
    !gp.axes.some((a) => Math.abs(a) > 0.18) &&
    mode !== "pad"
  )
    return;
  use("pad");
  if (hit(9) || hit(1)) {
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape" }));
    return;
  }
  if (hit(8)) {
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyM" }));
    return;
  }
  if (!active()) {
    const options = Array.from(
      document.querySelectorAll<HTMLElement>(
        "#app button:not(:disabled),input",
      ),
    ).filter(
      (b) =>
        b.offsetWidth && b.closest(el("shade").hidden ? "#home" : "#dialog"),
    );
    const cur = options.indexOf(document.activeElement as HTMLElement);
    if (hit(12) || hit(14) || hit(13) || hit(15))
      options[
        (cur + (hit(12) || hit(14) ? -1 : 1) + options.length) % options.length
      ]?.focus();
    if (hit(0)) options[Math.max(cur, 0)]?.click();
    return;
  }
  const [x, y, u, v] = gp.axes;
  state.x = len(x, y) > 0.17 ? x : 0;
  state.y = len(x, y) > 0.17 ? y : 0;
  if (len(u, v) > 0.17) aim(u, v);
  state.fire = !!pressed[7];
  state.interact = !!pressed[2];
  if (hit(6)) state.seed = true;
  if (hit(0)) state.dash = true;
}
