import Peer, { type DataConnection } from "peerjs";
import { advance, code, dispatch, leave, room, type Action } from "./room";
import type { Game } from "./game";
import { consume } from "./controls";

type Packet = { g: Game; id: number; code: string; error?: string };
type Route = { send: (message: unknown) => void; close: () => void };
const token = () =>
  "p" +
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
const channel = (k: string) => "skybloom-orchard-v3-" + k;

// The creator runs the room simulation. Tabs in the same browser can
// use BroadcastChannel directly. Other devices connect over WebRTC.
export class Party {
  peer?: Peer;
  remote?: DataConnection;
  bus?: BroadcastChannel;
  localGuest = false;
  peers = new Map<string, Route>();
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
    this.timeout = window.setTimeout(() => {
      if (!this.ready)
        this.fail("Connection timed out. Check the code and your network.");
    }, 30000);
    if (typeof BroadcastChannel !== "undefined") {
      const bus = (this.bus = new BroadcastChannel(channel(this.code)));
      bus.onmessage = ({ data }) => {
        if (this.stopped || !data) return;
        if (
          hosting &&
          this.ready &&
          data.input &&
          /^p[a-f0-9]{32}$/.test(data.from) &&
          data.from !== this.host
        ) {
          const key = data.from;
          this.command(key, data.input, {
            send: (packet) => bus.postMessage({ to: key, packet }),
            close: () =>
              bus.postMessage({
                to: key,
                packet: { error: "The host closed the room." },
              }),
          });
        } else if (
          !hosting &&
          data.to === this.host &&
          data.packet &&
          !this.peer
        ) {
          this.localGuest = true;
          this.snapshot(data.packet);
        }
      };
      if (!hosting)
        bus.postMessage({
          from: this.host,
          input: { op: "join", name: a.name },
        });
    }
    if (hosting) this.connect(a, true);
    else {
      this.timer = window.setInterval(() => {
        if (!this.ready) return;
        if (Date.now() - this.lastPacket > 18000) {
          this.fail("Lost connection to the host.");
          return;
        }
        this.send({ op: "sync", i: this.running ? consume() : undefined });
      }, 50);
      setTimeout(() => {
        if (!this.stopped && !this.localGuest) this.connect(a, false);
      }, 250);
    }
  }
  connect(a: Action, hosting: boolean) {
    if (typeof RTCPeerConnection === "undefined") {
      this.fail(
        "This browser does not support online rooms. Try Safari or Chrome.",
      );
      return;
    }
    const peer = (this.peer = new Peer(
      hosting ? channel(this.code) : "guardian-" + token(),
      { secure: true, debug: 0 },
    ));
    peer.on("error", (e) => {
      if (
        hosting &&
        this.ready &&
        ["peer-unavailable", "webrtc", "network"].includes(e.type)
      )
        return;
      this.fail(
        e.type === "peer-unavailable"
          ? "Room not found. Check the code."
          : "Could not connect to the room. Try another network or play solo.",
      );
    });
    peer.on("open", () => {
      if (this.stopped || this.ready) return;
      if (hosting) {
        this.receive({ ...a, token: this.host });
        peer.on("connection", (c) => this.attach(c));
        this.timer = window.setInterval(() => this.tick(), 50);
      } else {
        const c = (this.remote = peer.connect(channel(this.code), {
          reliable: true,
          serialization: "binary",
        }));
        c.on("open", () => c.send({ op: "join", name: a.name || "" }));
        c.on("data", (raw) => this.snapshot(raw as Packet));
        c.on("close", () => this.fail("The host closed the room."));
        c.on("error", () => this.fail("The connection to the host was lost."));
      }
    });
  }
  snapshot(p: Packet) {
    if (this.stopped || !p) return;
    if (p.error) {
      this.fail(p.error);
      return;
    }
    if (!p.g || !Array.isArray(p.g.players)) return;
    this.lastPacket = Date.now();
    this.ready = true;
    this.running = p.g.phase === "play";
    this.update(p);
  }
  attach(c: DataConnection) {
    const key = token();
    const remove = () => {
      this.peers.delete(key);
      leave(this.r, key);
    };
    c.on("close", remove);
    c.on("error", remove);
    c.on("data", (raw) =>
      this.command(key, raw as Action, {
        send: (p) => {
          if (c.open && c.dataChannel.bufferedAmount < 48000) c.send(p);
        },
        close: () => c.close(),
      }),
    );
  }
  command(key: string, a: Action, route: Route) {
    if (!a || !["join", "leave", "sync", "pick"].includes(a.op)) return;
    try {
      const result = dispatch(this.r, { ...a, token: key }, Date.now());
      if (a.op === "join") {
        this.peers.set(key, route);
        route.send({ ...result, code: this.code });
      }
      if (a.op === "leave") this.peers.delete(key);
    } catch (e) {
      route.send({ error: (e as Error).message });
      setTimeout(() => route.close(), 500);
    }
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
    for (const [key, c] of this.peers) {
      const m = this.r.users[key];
      if (!m) {
        this.peers.delete(key);
        c.close();
        continue;
      }
      c.send({ id: m.id, code: this.code, g: this.r.g });
    }
  }
  send(a: Action) {
    if (this.localGuest) this.bus?.postMessage({ from: this.host, input: a });
    else if (this.remote) {
      if (this.remote.open) this.remote.send(a);
    } else if (this.ready) this.receive(a);
  }
  close() {
    this.stopped = true;
    if (this.localGuest) this.send({ op: "leave" });
    for (const c of this.peers.values()) c.close();
    this.bus?.close();
    clearTimeout(this.timeout);
    clearInterval(this.timer);
    this.peer?.destroy();
  }
}
