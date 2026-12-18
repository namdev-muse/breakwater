# The Breakwater

A 3D storm-harbour block-placement puzzle. A North Sea gale is rolling
into a slate-grey harbour at dusk: lay granite on the quay — straight
blocks to stop the surge, deflector wedges to turn it aside — then
sound the surge and keep every harbour house dry.

**Play:** https://namdev-muse.github.io/breakwater/

![Menu over the live storm harbour](docs/screenshots/menu-1280x720.png)
![Laying granite on the quay](docs/screenshots/gameplay-1280x720.png)

## How to play

- Move the brass cursor with **arrows / WASD** or the mouse; **Space**
  (or click) lays the selected block, **X** lifts it back.
- **Q / E / Tab** chooses between the straight block and the deflector
  wedge; **R** flips which way the wedge throws a wave (north/south).
- Waves roll in from the marked sea lanes on the west edge. Straight
  blocks and reefs stop them; wedges turn them 90°. There is no path
  preview — you read the lanes and the yard stock yourself.
- **G** sounds the surge: a free, repeatable rehearsal. Flood a house,
  rearrange, sound it again. **Backspace** clears the quay.
- Keep every house dry within the stone budget. Par earns rank **S**;
  spare stones bank as salvage. **P** pauses, **M** mutes.

## Harbours (v0.3.0)

1. **First Gale** — straight granite and a helpful reef (par 3).
2. **The Deflector's Lesson** — one straight in the yard; wedges must
   do the work (par 3).
3. **Harbourmaster's Rest** — straight and wedge together, mind the
   stock (par 3).
4. **The Reef's Shoulder** — a reef catches turned waves as well as
   guarding its own lane (par 3).
5. **Chain of Wedges** — no straight blocks in the yard; wedges in
   one column catch each other's waves (par 3).
6. **The Old Quay's Teeth** — five lanes, one straight, reef and
   wedge chain sharing the work (par 4).

*Lighthouse Reach* — colder water, the beam carrying further:

7. **Beam's Reach** — the backstop: a straight stops a wedge's throw
   and guards its own lane (par 4).
8. **The Gull Stairs** — six lanes, no straights; a wedge throws the
   last wave clean off the quay edge (par 5).
9. **The Lighthouse Teeth** — six open lanes, reef-row catch, one
   straight to anchor the south (par 6).

*The Storm Wall* — darker sea, heavier rain:

10. **Foot of the Wall** — a long throw pairs lanes two apart (par 4).
11. **The Bell Wall** — five lanes abreast, wedges alone (par 5).
12. **The Storm Wall** — all seven lanes roll in (par 6).

Pars are certified by an exact minimum-stone solver in the test suite,
never by formula. Sealed for later harbours: tide height (high water
overtops single blocks), the salvage economy, and the storm schedule
(a second surge from the north) — all defined and unit-tested in the
sim already.

## Tech

- Three.js **0.160.0** pinned CDN import map, no build step, static
  files on GitHub Pages. Desktop-first; portrait never clips.
- `physics.js` is a pure deterministic sim (no DOM, no Three.js, no
  `Math.random`): wave propagation, placement rules with named free
  denials, yard stock, and the branch-and-bound solver.
- `game.js` is the scene: authored granite with barnacles and foam
  collars, ochre/cream houses with lit windows, a red-and-white
  lighthouse with a rotating beam, bobbing fishing boats, gulls, rain,
  an animated sea, and a tarred-timber / brass / harbour-notice UI kit
  custom-authored for this game. Web Audio synth: sea wash, stone
  thunk, surge roar, harbour bell.
- Accessibility: reduce-shake and reduce-flashing toggles, volume,
  mute. Progress, ranks and settings persist in `localStorage`.

## Develop

```sh
npm run serve          # http://localhost:8977
node tests/smoke.js    # sim rules, denials, solver pars, sealed systems
node tests/bot.js      # random / no-input / one-strategy bots must fail
node tests/render-check.js  # headless Chromium playthrough + size sweep
node tests/tail-check.js    # version strings, files, README
```

Playtest deep links (not in the player UI): `?level=N&unlock=1`.

## License

MIT — see [LICENSE](LICENSE).
