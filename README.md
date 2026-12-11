# Skybloom

[Play on GitHub Pages](https://thescootai.github.io/skybloom/)

A short action RPG for one to four garden guardians. Clear the orchard, pick a blessing, and defeat the Crownroot. Use Seedburst to mark a group of enemies, then hit one with a Sunbolt. Any guardian can trigger the bloom.

![Two players on a landscape phone layout](screenshots/skybloom-phone.jpg)

## Controls

| Action | Landscape phone | Keyboard and mouse | Standard controller |
| --- | --- | --- | --- |
| Move | Left stick | WASD | Left stick |
| Aim and fire | Push right stick past halfway | Aim and hold left click | Right stick and RT |
| Seedburst | Tap Seed or drag to aim | Right click | LT |
| Dash | Dash | Space | South button |
| Revive | Hold Revive nearby for two seconds | Hold E | West button |

The Settings menu shows whether Three.js is using WebGL 2 or the software renderer. The in-game menu shows a recent frame rate. Try Battery saver to reduce resolution and shadows.

## Online rooms

On GitHub Pages, choose Create Room. Share the five-character code with friends privately. Everyone joins before the host selects Start. Keep the host tab open and in the foreground. Closing it ends the room.

This static build runs the simulation in the host browser. Other tabs in the same browser connect over BroadcastChannel. For separate devices, PeerJS Cloud handles signaling, then WebRTC data connections carry player inputs and snapshots. Only play with people you trust. Direct connections can expose network addresses to peers and may fail on restricted networks. Solo runs locally without signaling. Supply a secure WebSocket server URL through VITE_ROOM_URL at build time to use the dedicated protocol instead.

## Local development

Use Node.js 24 and run the following commands.

```sh
npm ci
npm run dev
```

Open the Network URL printed by Vite from a phone and desktop on the same trusted Wi-Fi network. Development mode uses an in-memory Node WebSocket server on /room with a 60 Hz simulation and 20 Hz snapshots. The first remaining player becomes leader if the creator leaves. Use a trusted network for the development server.

## Testing and publishing

Run `npm test` for combat, party constraints, revives and deterministic full runs. Run `npm run pages` to type-check, bundle with Vite, and refresh the static docs directory. GitHub Pages serves the main branch's docs folder. Commit the refreshed docs with your source changes. Use `npx vite preview --outDir dist/client` for a local preview of the static WebRTC build.

The prototype reuses a single orchard arena with changing obstacles and encounters. The screenshots use software rendering in Chromium, with the phone layout shown in an 852 × 393 viewport. They are not device benchmarks.

![The orchard on desktop](screenshots/skybloom-desktop.jpg)
