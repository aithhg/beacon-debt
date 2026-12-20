# BEACON DEBT

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/aithhg/beacon-debt/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/aithhg/beacon-debt/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

**Every beacon you relight steals light from your own cockpit — fly darker to light the coast.**

**36 sorties · 12 lighthouses · 24 refits · 18 feats · 6 storm fronts**

A night-rescue flight game. The coast's twelve lighthouses have gone dark, and the only way to relight one is to pay for it out of your own cockpit: fly through the gold ring over a dark tower, press SPACE, and watch the beam sweep back to life while your instruments dim, your canopy glow fades, and the edges of the world close in. The brighter the coast, the darker you fly. Skim the sea at wave height to buy light back, thread storm fronts with crosswind landings, chain beacons before the chronometer runs out, then bring her home to the gold-edged strip and read your WHAT HAPPENED report — landing grade, probable cause, and all.

## How to play

- Pick a sortie on the route map: 12 coasts × 3 watches = 36 sorties. Later watches add storm fronts, crosswinds, and a steeper price per beacon.
- Fly through the pulsing gold ring above each dark lighthouse and press **SPACE** to relight it. Each beacon steals cockpit light (14–18% before refits).
- **Skim the sea low** (wave height, over water) to recharge cockpit light. Below 20% the plane sinks on its own and the warning tick starts.
- Chain beacons quickly for bonus credits. Land heading north on the gold-edged home strip to settle the account — landing darker earns a darkness bonus.
- Spend light-credits on **24 refits** (cheaper debt, faster recharge, gyro cages, hull plating…) and chase **18 feats**.
- Every sortie ends with a flight report: beacons, best chain, darkest cockpit, landing grade (S–E) — or, if it goes wrong, a full crash investigation with probable cause.

## Controls

| Input | Action |
|---|---|
| ← → or A / D | Roll |
| ↑ ↓ | Pitch (up climbs) |
| W / S or Shift / Ctrl | Throttle |
| Mouse drag | Steer |
| SPACE | Light the beacon in its ring |
| P | Pause / help |
| R | Restart sortie |
| M | Mute |
| ESC | Back to route map |
| Q / E | Codex tabs on the route map |
| [ ] + B | Select / buy refit |

## Tech

Pure Canvas 2D, vanilla JavaScript, zero dependencies, zero network requests, no build step. The world is an analytic coastline rendered as a scanline ground plane (sea / foam / land / runway classified per sample), with a lagging chase camera, seeded stars, rotating lighthouse beams, Web Audio synthesized engine/wind/bell/thunder, and a dense HUD (ALT / SPD / HDG, attitude ball, coast minimap, cockpit-light ledger). Progress saves to `localStorage`.

Modules in `game/src/`: `data-codex` (the 36/12/24/18/6 ledger), `flight-model`, `chase-camera`, `world-coast`, `render-scene`, `hud`, `landing-grader`, `crash-report`, `screens`, `audio`, `input`, `rng`, `main`.

Deterministic screenshot scenes: `game/index.html?shot=cover&seed=1`, `?shot=beacon`, `?shot=storm`, `?shot=report`.

## Run it

Serve the `game/` folder with any static file server and open `index.html`.

## License

MIT — see [LICENSE](LICENSE).
