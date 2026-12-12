import { isBoss, dist, type Game } from "./game";

type Voice = "bell" | "pluck" | "wood" | "air" | "flute";
const notes = {
  button: [76],
  test: [74, 78, 81],
  start: [62, 69, 74],
  win: [62, 66, 69, 74, 81],
  lost: [59, 55, 50],
  shrine: [69, 73, 76, 81],
};
type Cue = keyof typeof notes;
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
const score = [
  [50, 57, 62, 66, 69, 76, 74, 0],
  [43, 55, 59, 62, 71, 69, 0, 66],
  [47, 54, 59, 62, 66, 0, 74, 76],
  [45, 52, 57, 61, 73, 71, 69, 0],
  [43, 50, 55, 59, 62, 69, 71, 74],
  [50, 57, 62, 66, 76, 0, 78, 74],
  [40, 52, 55, 59, 71, 69, 66, 0],
  [45, 52, 57, 61, 64, 0, 69, 73],
];

// Bake each instrument once. Use playback rate for pitch so repeated casts are cheap.
export function synth(data: Float32Array, rate: number, voice: Voice, end = 1) {
  let phase = 0,
    noise = 0;
  for (let i = 0; i < data.length; i++) {
    const u = i / data.length,
      t = i / rate;
    phase += (Math.PI * 2 * 440 * end ** u) / rate;
    const s = Math.sin(phase);
    let v: number;
    if (voice === "air" || voice === "wood") {
      noise +=
        (Math.random() * 2 - 1 - noise) * (voice === "wood" ? 0.42 : 0.16);
      v = voice === "air" ? noise * 1.6 : noise * 0.6 + s * 0.58;
    } else if (voice === "flute")
      v =
        (s + 0.14 * Math.sin(phase * 2) + 0.05 * Math.sin(phase * 3)) *
        (0.91 + 0.09 * Math.sin(t * 31));
    else
      v =
        0.68 * s +
        0.21 * Math.sin(phase * 2.004) * Math.exp(-4 * u) +
        0.16 *
          Math.sin(phase * (voice === "bell" ? 4.19 : 3.006)) *
          Math.exp(-6 * u);
    const env =
      voice === "flute" || voice === "air"
        ? Math.sin(Math.PI * u ** 0.7) ** 1.4
        : Math.exp(-u * 5);
    data[i] =
      v * env * Math.min(1, t / 0.004, (data.length - i - 1) / rate / 0.014);
  }
}

export class Soundscape {
  enabled = true;
  music = true;
  ctx?: AudioContext;
  private master?: GainNode;
  private band?: GainNode;
  private meter?: AnalyserNode;
  private pending?: Cue;
  private cache = new Map<string, AudioBuffer>();
  private playing = false;
  private next = 0;
  private beat = 0;
  private stepAt = 0;
  private hp = 100;
  private lastFx = 0;
  private shots = new Map<number, number>();
  private charges = new Set<number>();
  private cooldown = new Map<string, number>();
  private mix() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master!.gain.setTargetAtTime(
      this.enabled && !document.hidden ? 0.9 : 0,
      t,
      0.009,
    );
    this.band!.gain.setTargetAtTime(
      this.music && this.playing ? 1 : 0,
      t,
      0.04,
    );
  }
  private session(type: string) {
    try {
      const session = (
        navigator as Navigator & { audioSession?: { type: string } }
      ).audioSession;
      if (session && session.type !== type) session.type = type;
    } catch {
      /* This hint is optional. */
    }
  }
  // Both touch release and keyboard activation can be the first permitted gesture.
  unlock() {
    if (!this.enabled || document.hidden) return;
    try {
      if (!this.ctx || this.ctx.state === "closed") {
        this.session("playback");
        const ctx = new AudioContext();
        const master = ctx.createGain(),
          band = ctx.createGain(),
          limiter = ctx.createDynamicsCompressor(),
          meter = ctx.createAnalyser();
        limiter.threshold.value = -10;
        limiter.ratio.value = 6;
        limiter.release.value = 0.16;
        meter.fftSize = 4096;
        band.connect(master);
        master.connect(limiter).connect(meter).connect(ctx.destination);
        this.ctx = ctx;
        this.master = master;
        this.band = band;
        this.meter = meter;
        this.cache.clear();
        this.mix();
        ctx.onstatechange = () => this.flush();
      }
      const ctx = this.ctx;
      if (ctx.state !== "running") {
        const silent = ctx.createBufferSource();
        silent.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        silent.connect(this.master!);
        silent.start();
        void ctx
          .resume()
          .then(() => this.flush())
          .catch(() => {});
      } else this.flush();
    } catch {
      /* Browsers without Web Audio can still run the game. */
    }
  }
  private flush() {
    if (
      this.ctx?.state === "running" &&
      this.pending &&
      this.enabled &&
      !document.hidden
    ) {
      const cue = this.pending;
      this.pending = undefined;
      this.cue(cue);
    }
  }
  peak() {
    if (!this.meter || this.ctx?.state !== "running") return 0;
    const data = new Float32Array(this.meter.fftSize);
    this.meter.getFloatTimeDomainData(data);
    let peak = 0;
    for (const x of data) peak = Math.max(peak, Math.abs(x));
    return peak;
  }
  configure(enabled: boolean, music: boolean) {
    this.enabled = enabled;
    this.music = music;
    if (enabled) {
      this.session("playback");
      this.unlock();
    } else {
      this.pending = undefined;
      this.session("auto");
    }
    this.mix();
  }
  visibility() {
    this.mix();
    if (document.hidden) {
      this.pending = undefined;
      if (this.ctx?.state === "running")
        void this.ctx.suspend().catch(() => {});
    } else if (this.ctx) this.unlock();
  }
  private play(
    voice: Voice,
    freq: number,
    volume: number,
    duration: number,
    delay = 0,
    end = 1,
    music = false,
  ) {
    const ctx = this.ctx;
    if (!this.enabled || !ctx || ctx.state !== "running" || document.hidden)
      return;
    const key = [voice, duration, end].join("/");
    let buf = this.cache.get(key);
    if (!buf) {
      buf = ctx.createBuffer(1, Math.ceil(24000 * duration), 24000);
      synth(buf.getChannelData(0), 24000, voice, end);
      this.cache.set(key, buf);
    }
    const source = ctx.createBufferSource(),
      level = ctx.createGain();
    source.buffer = buf;
    source.playbackRate.value = freq / 440;
    level.gain.value = volume;
    source.connect(level).connect(music ? this.band! : this.master!);
    source.start(ctx.currentTime + delay);
  }
  cue(name: Cue) {
    if (!this.enabled || document.hidden) return;
    if (this.ctx?.state !== "running") {
      this.pending = name;
      return;
    }
    notes[name].forEach((n, i) =>
      this.play(
        name === "button" ? "pluck" : "bell",
        hz(n),
        name === "button" ? 0.12 : 0.25,
        name === "button" ? 0.3 : 1.35,
        i * 0.135,
      ),
    );
  }
  active(on: boolean) {
    if (this.playing === on) return;
    this.playing = on;
    this.next = 0;
    this.mix();
  }
  reset() {
    this.hp = 100;
    this.shots.clear();
    this.charges.clear();
    this.cooldown.clear();
    this.lastFx = this.beat = this.next = this.stepAt = 0;
    this.active(false);
  }
  private musicTick(y: number, boss: boolean) {
    if (
      !this.enabled ||
      !this.music ||
      !this.playing ||
      this.ctx?.state !== "running" ||
      document.hidden
    )
      return;
    const now = this.ctx.currentTime;
    if (this.next < now) this.next = now + 0.01;
    while (this.next < now + 1.1) {
      const j = this.beat % 8,
        night = y < -102;
      const row =
        score[(Math.floor(this.beat / 8) + (night ? 2 : 0)) % score.length];
      const shift = boss ? -5 : night ? -2 : 0,
        wait = this.next - now;
      if (!j)
        for (const idx of [0, 2])
          this.play(
            "flute",
            hz(row[idx] + shift),
            idx ? 0.044 : 0.077,
            1.26,
            wait,
            1,
            true,
          );
      if (j % 2 === 0 || j === 3 || j === 7) {
        const n = row[[2, 1, 3, 2, 1, 3, 2, 3][j]];
        this.play("pluck", hz(n + shift), 0.105, 0.94, wait, 1, true);
      }
      const melody = row[4 + (j >> 1)];
      if (j % 2 === 0 && melody) {
        this.play(
          night ? "bell" : "flute",
          hz(melody + shift),
          night ? 0.103 : 0.074,
          1.09,
          wait,
          1,
          true,
        );
        this.play("bell", hz(melody + shift), 0.028, 1, wait + 0.22, 1, true);
      }
      if (boss && j % 2 === 0)
        this.play("wood", 190, 0.12, 0.19, wait, 0.52, true);
      this.next += boss ? 0.249 : night ? 0.39 : 0.338;
      this.beat++;
    }
  }
  update(g: Game, id: number) {
    const p = g.players.find((q) => q.id === id);
    if (!p) return;
    this.active(true);
    this.musicTick(
      p.y,
      g.enemies.some((e) => isBoss(e.type) && dist(e, p) < 15),
    );
    if (p.walk && p.hp && !p.rush && g.time >= this.stepAt) {
      this.stepAt = g.time + 0.265;
      this.play("wood", g.time % 1 < 0.5 ? 249 : 290, 0.053, 0.097, 0, 0.53);
      this.play("air", 610, 0.032, 0.114);
    }
    if (p.hp < this.hp) {
      this.play("wood", 330, 0.34, 0.3, 0, 0.33);
      this.play("air", 360, 0.19, 0.19);
    }
    this.hp = p.hp;
    for (const q of g.players) {
      if (q.shotsFired > (this.shots.get(q.id) ?? 0) && dist(q, p) < 12) {
        const gain = q.id === id ? 0.195 : 0.066;
        this.play("pluck", 870 + (q.shotsFired % 3) * 45, gain, 0.29, 0, 0.33);
        this.play("air", 985, gain * 0.65, 0.22);
      }
      this.shots.set(q.id, q.shotsFired);
    }
    const upcoming = new Set<number>();
    for (const e of g.enemies)
      if (e.charge > 0 && dist(e, p) < 13) {
        upcoming.add(e.id);
        if (!this.charges.has(e.id))
          for (let i = 0; i < 3; i++)
            this.play("wood", 200 + i * 35, 0.19, 0.19, i * 0.145, 0.57);
      }
    this.charges = upcoming;
    for (const f of g.fx) {
      if (f.id <= this.lastFx) continue;
      this.lastFx = f.id;
      const distance = dist(f, p),
        kind = f.kind;
      if (
        (kind !== "fall" &&
          distance > (kind === "lane" || kind === "thorn" ? 22 : 14)) ||
        g.time < (this.cooldown.get(kind) ?? 0)
      )
        continue;
      this.cooldown.set(kind, g.time + (kind === "bloom" ? 0.145 : 0.065));
      const v = Math.max(0.34, 1 - distance / 18);
      switch (kind) {
        case "cache":
        case "bloom":
          (kind === "cache" ? [69, 74, 78, 81] : [74, 78, 81]).forEach((n, i) =>
            this.play("bell", hz(n), 0.23 * v, 0.96, i * 0.063),
          );
          break;
        case "hit":
          this.play("wood", 520, 0.19 * v, 0.18, 0, 0.36);
          break;
        case "dash":
          this.play("air", 410, 0.38 * v, 0.25, 0, 2.6);
          break;
        case "seed":
          this.play("air", 700, 0.23 * v, 0.45, 0, 1.4);
          this.play("bell", 440, 0.22 * v, 0.47, 0, 2);
          break;
        case "fall": {
          const queen = f.dx === 5;
          this.play("wood", queen ? 258 : 171, 0.42, 0.39, 0, 0.28);
          this.play("air", 640, 0.33, 1.5, 0, 0.3);
          this.play("wood", 158, 0.46, 0.24, 1, 0.42);
          (queen ? [69, 73, 76, 81, 85, 88] : [55, 62, 67, 71, 74, 79]).forEach(
            (n, i) => this.play("bell", hz(n), 0.24, 1.5, 1.02 + i * 0.127),
          );
          break;
        }
        case "dust":
          this.play("flute", 660, 0.19 * v, 0.84, 0, 1.53);
          break;
        case "spark":
          this.play("pluck", 990, 0.2 * v, 0.49, 0, 0.5);
          break;
        case "poof":
          this.play("pluck", 600, 0.18 * v, 0.36, 0, 0.24);
          break;
        case "fruit":
        case "lane":
          this.play("flute", 392, 0.18 * v, 0.66, 0, 1.73);
          this.play("bell", 784, 0.14 * v, 0.63, 0, 1.36);
          break;
        case "thorn":
          this.play("air", 510, 0.32 * v, 0.31, 0, 0.6);
          break;
        case "ring":
          this.play("wood", 165, 0.32 * v, 0.43, 0, 0.48);
          break;
      }
    }
  }
}
