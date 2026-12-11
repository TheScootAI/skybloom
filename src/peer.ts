import Peer, { type DataConnection } from "peerjs";
import { advance, code, dispatch, leave, room, type Action } from "./room";
import type { Game } from "./game";
import { consume } from "./controls";
type Packet = { g: Game; id: number; code: string; error?: string };
const token = () =>
  "p" +
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
const channel = (k: string) => "skybloom-orchard-v1-" + k;
// On static hosts the creator's browser runs the shared room simulation.
// Only inputs and choices flow from guests to the host.
export class Party {
  peer: Peer;
  remote?: DataConnection;
  peers = new Map<DataConnection, string>();
  host = token();
  code: string;
  r = room(Date.now());
  running = false;
  ready = false;
  stopped = false;
  timer = 0;
  lastPacket = Date.now();
  timeout = 0;
  update: (p: Packet) => void;
  fail: (msg: string) => void;
  constructor(
    a: Action,
    update: (p: Packet) => void,
    fail: (msg: string) => void,
  ) {
    this.code = a.code || code();
    this.update = update;
    this.fail = (msg) => {
      if (!this.stopped) fail(msg);
    };
    const hosting = a.op === "create";
    this.peer = new Peer(hosting ? channel(this.code) : "guardian-" + token(), {
      secure: true,
      debug: 0,
    });
    this.timeout = window.setTimeout(() => {
      if (!this.ready)
        this.fail("Connection timed out. Check the code and your network.");
    }, 18000);
    this.peer.on("error", (e) => {
      if (hosting && this.ready && e.type === "peer-unavailable") return;
      this.fail(
        e.type === "peer-unavailable"
          ? "Room not found. Check the code."
          : "Could not connect to the room. Try another network or play solo.",
      );
    });
    this.peer.on("open", () => {
      if (this.stopped || this.ready) return;
      if (hosting) {
        this.receive({ ...a, token: this.host });
        this.peer.on("connection", (c) => this.attach(c));
        this.timer = window.setInterval(() => this.tick(), 50);
      } else {
        const c = (this.remote = this.peer.connect(channel(this.code), {
          reliable: true,
          serialization: "json",
        }));
        c.on("open", () => c.send({ op: "join", name: a.name }));
        c.on("data", (raw) => {
          const p = raw as Packet;
          if (p.error) {
            this.fail(p.error);
            return;
          }
          if (!p.g || !Array.isArray(p.g.players)) return;
          this.lastPacket = Date.now();
          this.ready = true;
          this.running = p.g.phase === "play";
          this.update(p);
        });
        c.on("close", () => this.fail("The host closed the room."));
        c.on("error", () => this.fail("The connection to the host was lost."));
        this.timer = window.setInterval(() => {
          if (Date.now() - this.lastPacket > 18000)
            this.fail("Lost connection to the host.");
          if (this.ready)
            this.send({ op: "sync", i: this.running ? consume() : undefined });
        }, 50);
      }
    });
  }
  attach(c: DataConnection) {
    const key = token();
    const remove = () => {
      this.peers.delete(c);
      leave(this.r, key);
    };
    c.on("close", remove);
    c.on("error", remove);
    c.on("data", (raw) => {
      const a = raw as Action;
      if (!a || !["join", "leave", "sync", "pick"].includes(a.op)) return;
      try {
        const result = dispatch(this.r, { ...a, token: key }, Date.now());
        if (a.op === "join") {
          this.peers.set(c, key);
          c.send({ ...result, code: this.code });
        }
        if (a.op === "leave") remove();
      } catch (e) {
        c.send({ error: (e as Error).message });
        setTimeout(() => c.close(), 500);
      }
    });
  }
  receive(a: Action) {
    const result = dispatch(this.r, { ...a, token: this.host }, Date.now());
    this.ready = true;
    this.update({ ...result, code: this.code });
  }
  tick() {
    if (this.stopped) return;
    const now = Date.now();
    this.r.users[this.host].seen = now;
    advance(this.r, now);
    this.receive({
      op: "sync",
      i: this.r.g.phase === "play" ? consume() : undefined,
    });
    for (const [c, key] of this.peers) {
      const m = this.r.users[key];
      if (!m) {
        this.peers.delete(c);
        c.close();
        continue;
      }
      if (c.open && c.dataChannel.bufferedAmount < 48000)
        c.send({ id: m.id, code: this.code, g: this.r.g });
    }
  }
  send(a: Action) {
    if (this.remote) {
      if (this.remote.open) this.remote.send(a);
    } else if (this.ready) this.receive(a);
  }
  close() {
    this.stopped = true;
    clearTimeout(this.timeout);
    clearInterval(this.timer);
    this.peer.destroy();
  }
}
