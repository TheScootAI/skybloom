// Values used by both the offer cards and the host simulation.
function power(
  name: string,
  values: [number, number, number],
  describe: (n: number) => string,
) {
  return { name, values, describe };
}
export const powers = {
  fork: power(
    "Forked Light",
    [2, 3, 4],
    (n) => "Sunbolts split toward " + n + " more targets.",
  ),
  roots: power(
    "Wild Roots",
    [1, 2, 3],
    (n) =>
      "Blooms mark " +
      n +
      " nearby " +
      (n === 1 ? "enemy" : "enemies") +
      " within 10 m.",
  ),
  patch: power(
    "Spring Step",
    [2, 3, 4],
    (n) => "Dash leaves a marking field with a " + n + " m radius.",
  ),
  fire: power(
    "Sunstone",
    [12, 10, 8],
    (n) => "Fire " + 60 / n + " Sunbolts per second.",
  ),
  dew: power(
    "Dewheart",
    [7, 11, 16],
    (n) => "Your blooms heal all standing allies for " + n + " HP.",
  ),
  wind: power(
    "Windglass",
    [50, 60, 70],
    (n) => "Dash and Seedburst cooldowns are " + n + "% shorter.",
  ),
  sun: power(
    "Sunfire",
    [5, 9, 14],
    (n) => "All Sunbolts deal " + n + " extra damage.",
  ),
  deep: power("Deep Roots", [5, 6.5, 8], (n) => "Blooms reach " + n + " m."),
  bark: power(
    "Barkskin",
    [3, 5, 7],
    (n) => "Take " + n + " less damage per hit.",
  ),
  vine: power(
    "Long Vine",
    [12, 15, 18],
    (n) => "Seedburst reaches " + n + " m.",
  ),
  slip: power(
    "Slipstream",
    [0.6, 0.8, 1],
    (n) => "Dash protects you for " + n + " s.",
  ),
  green: power(
    "Evergreen",
    [6, 9, 12],
    (n) => "Seedburst marks last " + n + " s.",
  ),
  wild: power(
    "Wildfire",
    [32, 60, 95],
    (n) => "Blooms deal " + n + " extra damage.",
  ),
  kindle: power(
    "Rekindle",
    [0, 0.5, 1],
    (n) =>
      "Blooms reset Dash" +
      (n ? " and cut Seedburst cooldown by " + n + " s." : "."),
  ),
  warm: power(
    "Warmth",
    [5, 9, 14],
    (n) => "Casting Seedburst restores " + n + " HP.",
  ),
  star: power(
    "Starfall",
    [24, 42, 66],
    (n) => "Every third main bolt deals " + n + " extra damage.",
  ),
  ward: power(
    "Moon Ward",
    [1.25, 1.6, 2],
    (n) => "Hits grant " + n + " s of protection.",
  ),
  dust: power(
    "Stardust",
    [4, 6, 8],
    (n) => "Dash marks enemies within " + n + " m of takeoff.",
  ),
  stride: power("Foxglove", [12, 20, 30], (n) => "Run " + n + "% faster."),
  harvest: power(
    "Harvest",
    [3, 6, 9],
    (n) => "Defeating an enemy restores " + n + " HP.",
  ),
  frost: power(
    "Frostbud",
    [25, 40, 55],
    (n) => "Marked enemies move " + n + "% slower during pursuit.",
  ),
  surge: power(
    "Last Light",
    [8, 15, 24],
    (n) => "Below half health, bolts deal " + n + " extra damage.",
  ),
  echo: power(
    "Echo Seed",
    [0.45, 0.8, 1.2],
    (n) => "Each kill reduces Seedburst cooldown by " + n + " s.",
  ),
  thorn: power(
    "Briarheart",
    [12, 22, 34],
    (n) => "Bolts deal " + n + " extra damage to marked enemies.",
  ),
};
export type Power = keyof typeof powers;
export const keys = Object.keys(powers) as Power[];
export type Ranks = Partial<Record<Power, number>>;
export function value(p: { ranks: Ranks } | undefined, key: Power) {
  return powers[key].values[(p?.ranks[key] ?? 0) - 1] ?? 0;
}
export function deal(ranks: Ranks, random = Math.random) {
  const fresh = keys.filter((k) => !ranks[k]),
    owned = keys.filter((k) => (ranks[k] ?? 0) > 0 && (ranks[k] ?? 0) < 3);
  const draw = (pool: Power[]) =>
    pool.splice(Math.floor(random() * pool.length), 1)[0];
  const cards = [draw(fresh), draw(fresh)];
  cards.splice(Math.floor(random() * 3), 0, draw(owned.length ? owned : fresh));
  return cards;
}
