# বিয়ারিং গাড়ি · Bearing Gari

A 3D browser game about the *bearing gari*, the home-made wooden cart with three steel bearing wheels that children ride in Bangladesh. You steer, your friend pushes.

**Play it: https://mehedi132.github.io/bearing-gari/**

## The game

- Two places to ride: a village dirt road, or the streets of Dhaka from Old Dhaka to Dhanmondi.
- Things behave the way they do in real life. Bricks scatter, clay pots shatter, drums roll, and water parts around the wheels.
- Grab mangoes so your friend keeps their breath, and spare bearings to repair the gari.
- A small live window shows what the driver sees. Tap it to swap views.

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

Then go to http://localhost:8734. An internet connection is needed for the 3D library and the fonts.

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

Built with [three.js](https://threejs.org).
