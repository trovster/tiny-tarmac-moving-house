![Tiny Tarmac: Moving House: a red truck towing a whole house on a trailer down a street that is too narrow for it](public/assets/img/og-image.jpg)

# Tiny Tarmac: Moving House

> **Home is where you park it.**

[![Play Tiny Tarmac: Moving House](play-the-game.svg)](https://tiny-tarmac-moving-house.games.trovster.com)
<br>
[Find out more](https://games.trovster.com/tiny-tarmac/moving-house/)

Move a sofa, then a piano that rolls about and plays a note at every bump, then the house. It is wider than the road.

One of the Odd Jobs in [Tiny Tarmac](https://games.trovster.com/tiny-tarmac/). You drive for Budge & Daughters, Removals, seen from above, in a big wobbly red truck.

## How to play

The county has a town in the middle, desert to the west, forest to the east and a harbour along the south. There are four kinds of job, and they get bigger.

- **A sofa.** Stop at one door, then stop at the other. It hangs out of the back and swings wide on corners, taking whatever it meets with it.
- **A piano.** It is on castors, so brake or turn hard and it rolls. Every bump plays a note: where it hits and how hard decides which, so a drive is a small tune. A rough one chips it, and a very rough one puts it in the road.
- **A grandfather clock.** It is 5.2 m tall on the back and has to stand up, so it leans in bends and under braking, and goes over if you rush. The tunnels are 4.2 m. The truck fits, and the clock doesn't: the height is painted on the road, and the map marks each one.
- **The house.** Hitch it on a low-loader and tow it to its new plot. Stop inside the outline, lined up, to set it down.

**The house is wider than the lane, and wider than some streets.** Road paint says how wide each squeeze is, and the map marks where it won't fit (red, with a cross) and where it only just will (amber). Lines ahead of the truck show how wide the house is, and turn red when something is in the way. So pick a route before you commit to one. A bollard nudged gently folds flat, and a road works sign can be moved for £30.

Traffic stops and backs off when it sees a house coming. Hit something and a piece of the house comes off: chimney, gutter, window box, tiles. Six pieces and it isn't a house any more.

## Shifts

| Shift | Where and when | Jobs | Par |
| --- | --- | --- | --- |
| Settee Day | Town, a golden evening | Two sofas | 1:55 |
| Grand Upright | Desert, midday | Sofa, piano | 2:15 |
| Flat Pack | Forest, a rainy night | Piano, house | 2:35 |
| Sea View | Harbour, a misty morning | Clock, house | 3:25 |
| Snowed In | All over, at night in the snow | Clock, piano, house with its lights on | 4:00 |

Three stars a shift: finish it, beat par, and lose or break nothing. Finishing one opens the next. Damage goes on a bill, as do cones, gnomes, bins, cacti and lampposts. Progress is kept in your browser.

## Controls

| | Keyboard | Touch |
| --- | --- | --- |
| Drive, brake and reverse | Up and down, or W and S | Drive and Brake |
| Steer | Left and right, or A and D | Arrows, or a thumbstick (set in the pause menu) |
| Handbrake | Space | Hand button |
| Map | N or Tab | Map button |
| Move a road works sign | E | The button on screen |
| Horn | H | Tap the road |
| Headlamps | L | |
| Back on the road | R | Reset button |
| Pause, sound | P or Escape, M | Buttons at the top |

`?shift=1` to `?shift=5` starts a shift straight away, `?unlock` opens them all, and `?touch=1` shows the touch controls on a desktop.

## How it is built

Vite, TypeScript and three.js, with every model, picture and sound made in code. It works offline once loaded.

```sh
npm install
npm run dev
npm test
npm run build
```

- `src/world/` is the county: the map (`County.ts`, with its alphabet of tiles at the top, and the list of squeezes), routing, scenery, traffic and light. `World.ts` measures how much room each road really has, so the paint, the map and the bot agree.
- `src/game/` is the removal rules (`Shift.ts`), the loads (`Loads.ts`), the low-loader (`Tow.ts`), the house's breakable pieces (`House.ts`), the truck, a bot that can finish every shift, and everything that joins them to the screen. `Shift` draws nothing, so the tests play whole shifts in Node.
- `tests/play.mjs` prints how the bot gets on: `node tests/play.mjs [shift]`.

See [docs/artwork.md](docs/artwork.md) for the icons, logo and social card.
