# The Breakwater — devlog

## v0.1.0 — First Gale (M1 core)

The fifty-second game of the rolling sprint, second 3D game of the
loop, chained from The Kitewright's Roost finale. A North Sea storm
harbour at slate-grey dusk: granite, teal sea, ochre houses, a
red-and-white lighthouse, tarred timber and brass.

- Core verb: place granite. Straight blocks stop a wave cold;
  deflector wedges turn it north or south (R flips the throw). Waves
  spawn on marked west sea lanes; reefs stop waves; houses on the east
  street must stay dry. Sound the surge (G) is a free rehearsal — no
  path oracle, the player reads lanes and yard stock.
- Yard stock is the design lever: Harbour 2 lends a single straight
  block, so wedges have to work; Harbour 3 mixes both under stock
  pressure. All-straight and single-column-spam bots fail; random-
  action bots win 0/500 per harbour.
- Three harbours, solver-certified par 3/3/3 (exact branch-and-bound
  on the first flooded wave's path), budgets par+2, S/A/B ranks,
  spare stones bank as salvage.
- Depth systems defined and unit-tested in the pure sim, sealed behind
  "?" harbour-notice chips until M4: tide height (high water overtops
  single-height blocks; reinforced blocks and wedges hold), salvage
  economy (reinforce for 2, extra stone for 3), storm schedule (second
  surge from the north).
- Scene: authored granite with barnacles/foam collars, wedge prisms
  with brass throw arrows, lit-window houses, rotating lighthouse
  beam, bobbing boats, gulls, rain streaks, animated sea with foam
  lane chevrons and buoys, layered headland/cliff/cloud backdrop.
  Menu over the live harbour; harbour-notice stage card; stone-yard
  tray; rank stamp. Web Audio sea wash, thunk, surge roar, bell.
- Tests: smoke + bot + headless render check with size sweep
  (1280x720, 2560x1080, 1080x2340), screenshots eye-inspected.
