import { defineConfig } from "vite";
import { WebSocketServer, WebSocket } from "ws";
import {
  code,
  room,
  advance,
  leave,
  dispatch,
  type Action,
  type Room,
} from "./src/room";
export default defineConfig({
  base: "./",
  build: { outDir: "dist/client", emptyOutDir: true },
  plugins: [
    {
      name: "skybloom-rooms",
      configureServer(server) {
        const wss = new WebSocketServer({ noServer: true, maxPayload: 1800 });
        const rooms = new Map<string, Room>();
        const peers = new Map<
          WebSocket,
          { r: Room; key: string; token: string }
        >();
        server.httpServer?.on("upgrade", (req, s, head) => {
          if (req.url === "/room")
            wss.handleUpgrade(req, s, head, (ws) =>
              wss.emit("connection", ws, req),
            );
        });
        wss.on("connection", (ws) => {
          ws.on("message", (raw) => {
            try {
              const a = JSON.parse(raw.toString()) as Action;
              const current = peers.get(ws);
              if (current) {
                a.token = current.token;
                a.code = current.key;
              } else if (a.op === "create") {
                do a.code = code();
                while (rooms.has(a.code));
                rooms.set(a.code, room(Date.now()));
              } else if (a.op !== "join") throw Error("Choose a room first.");
              const r = rooms.get(a.code!);
              if (!r) throw Error("Room not found. Check the code.");
              const result = dispatch(r, a, Date.now());
              peers.set(ws, { r, key: a.code!, token: a.token! });
              if (!current) ws.send(JSON.stringify(result));
            } catch (e) {
              ws.send(JSON.stringify({ error: (e as Error).message }));
            }
          });
          ws.on("close", () => {
            const t = peers.get(ws);
            if (t) leave(t.r, t.token);
            peers.delete(ws);
          });
        });
        const timer = setInterval(() => {
          for (const [key, r] of rooms) {
            advance(r, Date.now());
            if (!r.g.players.length) rooms.delete(key);
          }
          for (const [ws, { r, key, token }] of peers) {
            if (!r.users[token]) {
              ws.close();
              continue;
            }
            if (ws.readyState === 1 && ws.bufferedAmount < 40000)
              ws.send(
                JSON.stringify({ g: r.g, id: r.users[token].id, code: key }),
              );
          }
        }, 50);
        server.httpServer?.on("close", () => {
          clearInterval(timer);
          wss.close();
        });
      },
    },
  ],
});
