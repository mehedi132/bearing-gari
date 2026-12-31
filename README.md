# বিয়ারিং গাড়ি · Bearing Gari

A 3D browser game about the *bearing gari*, the home-made wooden cart with three steel bearing wheels that children ride in Bangladesh. You steer, your friend pushes.

**Play it: https://mehedi132.github.io/bearing-gari/**

## The game

- Two places to ride: a village dirt road, or the streets of Dhaka from Old Dhaka to Dhanmondi.
- Things behave the way they do in real life. Bricks scatter, clay pots shatter, drums roll, and water parts around the wheels.
- Grab mangoes so your friend keeps their breath, and spare bearings to repair the gari.
- A small live window shows what the driver sees. Tap it to swap views.

## Play with no internet

Open the game once with internet and wait for **Plays offline** to appear on the start screen. From then on it works with no connection.

To keep it like an app:

- **Android or computer:** press **Install** on the start screen (Chrome or Edge).
- **iPhone or iPad:** in Safari, tap Share, then **Add to Home Screen**. Open it from the home screen once while you still have internet.

When a newer version is on the website, an **Update** button appears on the start screen the next time you open the game with internet.

## Controls

| | Keyboard | Phone |
|---|---|---|
| Steer | ← → or A D | Slide a finger |
| Push harder | Space, ↑ or W | Hold Push |
| Brake | ↓ or S | Hold Brake |
| Swap views | V | Tap the small picture |
| Pause | P or Esc | Pause button |
| Sound on or off | M | Speaker button |

## Run it on your computer

There is nothing to build. Serve the folder and open it:

```
python -m http.server 8734
```

Then go to http://localhost:8734. No internet is needed. On localhost the offline copy is switched off, so you always see your latest changes. Add `?offline` to the address to try it.

## Files

| File | What is in it |
|---|---|
| `index.html` | Page, menus and styles |
| `js/game.js` | Rules, controls, camera. The difficulty numbers are at the top, in `RULES` |
| `js/physics.js` | Loose pieces, water, sand and wheel tracks |
| `js/obstacles.js` | Everything on the road that breaks, spills or drives |
| `js/world.js` | The road, the scenery, the sky and the light |
| `js/city.js` | Dhaka buildings and street life |
| `js/models.js` | Shapes, the children, the gari, village scenery |
| `js/audio.js` | All sound, made in code |
| `js/offline.js` | The Install and Update buttons |
| `sw.js` | Saves the game on the device. **A new file must be added to the list at the top**, or offline play will miss it |
| `manifest.webmanifest`, `icons/` | Name and icon of the installed app |
| `lib/`, `fonts/` | three.js, Baloo Da 2 and Galada, with their licences |

Built with [three.js](https://threejs.org) (MIT). Fonts: [Baloo Da 2](https://github.com/EkType/Baloo2) and Galada (SIL Open Font License).
