# Ember Coast Courier

![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg) ![rank](https://make.fun/badge/best-flight-game-20261220-1200/ming35753-g/best-flight-game-20261220-1200/rank.svg) ![reward](https://make.fun/badge/best-flight-game-20261220-1200/ming35753-g/best-flight-game-20261220-1200/reward.svg)

Entry for the make.fun bounty **Make the best flight game**:
https://make.fun/bounty/best-flight-game-20261220-1200

A golden-hour mail run over a low-poly archipelago. You fly **Ember-7**, a
cream-and-crimson mailplane, threading glowing gate rings around the islands
of the Ember Coast, watching fuel and hull, then bringing her home to the lit
strip at Port Ember (RWY 36). Three sorties re-light the same coast:

1. **Ring Run** — eight gates around the bay at sunset.
2. **Canyon Courier** — nine low gates threading the peaks in daylight.
3. **Night Mail** — the last post over a lit harbour, lighthouse sweeping.

## How to play

Open `game/index.html` in a desktop browser (it plays offline, no network),
or serve it locally:

```
node serve.ts        # then open http://localhost:8080
```

| Control | Action |
| --- | --- |
| ↑ / ↓ | pitch (climb / dive) |
| ← / → or A / D | bank and turn |
| W / S (or mouse wheel) | throttle |
| hold mouse | steer toward the cursor |
| B or Space | brake on the strip |
| C | chase / cockpit camera |
| P | pause · R restart · T title · M mute |
| 1 / 2 / 3 | choose mission |

Score comes from centred, well-aligned gate passes, combo chains for quick
successive gates, and landing bonuses for time, fuel and hull remaining.
Stall below flying speed, glide when the tank runs dry, scrape a hillside and
lose hull — meet the runway slow, flat and aligned, or meet the bay.

## Structure

- `game/index.html` + `game/style.css` — the page shell (one canvas).
- `game/src/world.js` — analytic island terrain, runway, town, missions.
- `game/src/flight.js` — flight model, gate/landing/crash rules, scoring.
- `game/src/render3d.js` — heightfield renderer, sky, clouds, town, rings.
- `game/src/aircraft.js` — Ember-7 in chase and cockpit views.
- `game/src/hud.js` — lit instrument panel, tapes, compass, menus.
- `game/src/input.js`, `game/src/audio.js` — keyboard/mouse, WebAudio synth.
- `main.ts` — hands `game/` + `screenshots/` in and writes the dossier.
- `vendor/makefun-game.ts` — the kit library, copied unchanged.

All art and sound are generated in code; there are no external assets.

## License

MIT — see [LICENSE](LICENSE).
