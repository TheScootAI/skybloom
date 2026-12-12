# Skybloom

[Play on GitHub Pages](https://thescootai.github.io/skybloom/)

Skybloom is a three-quarter view action RPG for one to four players, built with Three.js. Follow the golden trail north through Sunpetal Woods, Windmill Vale, Moonlit Marsh and the Crystal Wilds to face Crownroot in the Hollow.

## Art and rendering

The [Blender project](art/grove.blend) contains 19 editable meshes with vertex paint and baked ambient occlusion. The game loads [the compressed model pack](public/grove.glb) while the title screen is open. Three.js instances scenery in WebGL 2. Browsers without WebGL 2 rasterize the same meshes into cached sprites. The primitive set remains available while the pack loads or if the download fails.

To regenerate the assets from the project root with Blender 4.3 and Node.js, run the commands below. The generator writes a fresh model gallery to dist/grove.blend and an uncompressed export to dist/grove.glb. It leaves manual edits to art/grove.blend intact.

```sh
blender -b -t 4 --factory-startup --python-exit-code 1 -P art/grove.py
npx --yes gltfpack@1.3.0 -i dist/grove.glb -o public/grove.glb -kn -kv -cc -ce ext -vpf
```

The gallery spaces the objects apart for editing. When exporting by hand, set all object locations to zero in a copy, preserve mesh names and export the active Paint color attribute.

## Exploring the valley

Walk off the road, cross the five rivers by following the bridges, or double back whenever you want. Your party can split up. Each camera follows its own guardian. Tap the minimap to find your friends. The full map pauses solo play and keeps updating during co-op.

- Visit Petal Shrine and Moonwell in either order. Each player gets three distinct random cards from a pool of 24 powers at each of the six stops. When you have an upgradeable power, one card raises an owned power by one level and the other two offer new powers. Powers cap at level 3. The host deals each hand once and the co-op timer picks the first card for anyone who hasn’t chosen. Open Menu to see your powers and levels. A new run clears them.
- Look for eight star caches on the side trails. Opening one heals standing teammates by up to 25 HP and adds 2 damage to everyone's Sunbolts.
- You can run past enemy camps. To clear one, mark a group with Seedburst and hit a marked enemy with a Sunbolt. Anyone in the party can trigger the bloom.
- Defeat Crownroot to restore the party and open the northern gate. Follow the golden trail through Glowveil Grove, Briar Vale, Emberwood and Starfall Heights. Dawnwell, Briar Shrine, Emberwell and Starfall Spring each offer three choices. Each choice adds a power or improves one for the rest of the run. Three side trails lead to caches and alternate bridges on the way to the Lunar Court. Step sideways out of the pink pollen circles before they close. Defeat Vespera to finish the adventure. Shrines, caches and camps are optional. Starting over resets the valley.

## Controls

| Action | Landscape phone | Keyboard and mouse | Standard controller |
| --- | --- | --- | --- |
| Move | Left stick | WASD | Left stick |
| Aim and fire | Push right stick past halfway | Aim and hold left click | Right stick and RT |
| Seedburst | Tap Seed or drag to aim | Right click | LT |
| Dash | Dash | Space | South button |
| Revive | Hold Revive nearby for two seconds | Hold E | West button |
| Trail map | Tap minimap | M | Select / View |

The Settings menu shows whether Three.js is using WebGL 2 or the software renderer. The in-game menu shows a recent frame rate. Try Battery saver to reduce resolution and shadows.

## Sound and enemy warnings

Starting with a click, key press or tap enables audio. The Sound switch controls the entire mix. Turn off Music to hear only footsteps, abilities, enemy cues and other effects. Both choices are saved on this device.

Settings and the in-game menu include **Test sound**. This plays a three-note chime and measures the signal before it leaves the browser. If you see “Signal detected” but hear nothing, check the tab mute setting, media volume and selected audio output.

Pink thorns mark a ranged attack. Amber leaves show a beetle’s charge. Move sideways out of the trail before it lights up. Petals close around falling fruit in Crownroot Hollow.

## Online rooms

On GitHub Pages, choose Create Room. Share the five-character code or room link with friends privately. Everyone joins before the host selects Start. Keep the host tab open and in the foreground. Closing it ends the room.

This static build runs the simulation in the host browser. Other tabs in the same browser connect over BroadcastChannel. For separate devices, PeerJS Cloud handles signaling, then WebRTC data connections carry player inputs and snapshots. Only play with people you trust. Direct connections can expose network addresses to peers and may fail on restricted networks. Solo runs locally without signaling. Supply a secure WebSocket server URL through VITE_ROOM_URL at build time to use the dedicated protocol instead.

## Local development

Use Node.js 24 and run the following commands.

```sh
npm ci
npm run dev
```

Open the Network URL printed by Vite from a phone and desktop on the same trusted Wi-Fi network. Development mode uses an in-memory Node WebSocket server on /room with a 60 Hz simulation and 20 Hz snapshots. The first remaining player becomes leader if the creator leaves. Use a trusted network for the development server.

## Testing and publishing

Run `npm test` for combat, room limits, revives, both shrine orders, all trail crossings and complete simulated solo and four-player runs. Run `npm run pages` to type-check, bundle with Vite, and refresh the static docs directory. GitHub Pages serves the main branch's docs folder. Commit the refreshed docs with your source changes. Use `npx vite preview --outDir dist/client` for a local preview of the static WebRTC build.
