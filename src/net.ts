import { consume } from "./controls";
import type { Game } from "./game";
import type { Action } from "./room";
type Packet = { id: number; g: Game; code: string; error?: string };
export class Link {
  ws?: WebSocket;
  code = "";
  token =
    "p" +
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("");
  stopped = false;
  ready = false;
  playing = false;
  timer = 0;
  update: (p: Packet) => void;
  fail: (s: string) => void;
  constructor(
    a: Action,
    update: (p: Packet) => void,
    fail: (s: string) => void,
  ) {
    this.update = update;
    this.fail = fail;
    const ws = (this.ws = new WebSocket(
      import.meta.env.VITE_ROOM_URL ||
        (location.protocol === "https:" ? "wss://" : "ws://") +
          location.host +
          "/room",
    ));
    ws.onopen = () => {
      this.send(a);
      this.timer = window.setInterval(() => {
        if (this.ready && ws.readyState === 1)
          this.send({ op: "sync", i: this.playing ? consume() : undefined });
      }, 40);
    };
    ws.onmessage = (e) => this.receive(JSON.parse(e.data));
    ws.onclose = () => {
      if (!this.stopped) this.fail("Disconnected from the room.");
    };
  }
  send(a: Action) {
    if (this.ws?.readyState === 1)
      this.ws.send(JSON.stringify({ ...a, token: this.token }));
  }
  receive(p: Packet) {
    if (this.stopped) return;
    if (p.error) {
      this.fail(p.error);
      return;
    }
    this.code = p.code;
    this.ready = true;
    this.playing = p.g.phase === "play";
    this.update(p);
  }
  close() {
    this.stopped = true;
    clearInterval(this.timer);
    if (this.ws) this.ws.close();
  }
}
