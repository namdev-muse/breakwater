# The Breakwater — devlog

## v1.0.0 — Release (M6)

The Breakwater ships: twelve harbours across three districts (The Old
Quay, Lighthouse Reach, The Storm Wall), granite straights and
deflector wedges against a deterministic surge, and three bound depth
systems — high tide overtopping single straights, a salvage economy
(reinforce / extra stone), and the north storm schedule. Every par is
certified by an exact minimum-stone solver; random, no-input and
one-strategy bots fail every harbour. Release-only bump from the
playtested v0.5.0 build — no gameplay, feel or UI changes. Final live
playthrough FUN GO; visual scorecard average 2.6, no category below 2.

## v0.5.0 — The harbour gets its weather (M5 PEAK presentation)

- **Procedural materials everywhere**: canvas-authored speckled
  granite (cracks, barnacle flecks, tide-line grime), cobbled quay
  paving with mossy joints, rain-streaked plaster, brick courses,
  tarred-timber planks with grain and nail heads, slate shingles,
  foam-flecked drifting sea and alpha foam — no flat-fill hero or
  world surface left. Bump maps ride the same canvases.
- **Authored detail**: brass lifting rings on straight caps, brighter
  emissive brass tide band and wedge throw arrow, house stone
  plinths, roof ridge beams, timber window frames and south-face
  lit windows so the east street reads from the play camera.
- **Framing**: play camera pulled back and re-aimed, lighthouse moved
  into frame — houses and beam no longer cropped at 1280x720.
- **Readable feedback**: ghost block turns rust-red on reef/house
  cells (never looks placeable), toast is now a high-contrast timber
  board, controls line sits on a dark pill, screens and play chrome
  ease in instead of hard-cutting.
- **Surge VFX timing**: crests travel slower (4.5 cells/s) with a
  wider stagger, curling foam lip and trailing wash — anticipation,
  travel and impact read crest by crest; motion sequence captured
  in docs/screenshots/surge-seq-*.png.

## v0.4.0 — The systems bind (M4 depth)

- **Tide height live**: Lighthouse Reach (H7–H9) and H12 run at high
  tide — single-height straights are overtopped, wedges shed high
  water sideways, reinforced (height 2, brass tide band) straights
  hold. Sea level rises against the quay, crests swell, the notice
  chip warns HIGH. The old H7 backstop line now floods (asserted);
  at low tide it was dry — the tide is the binder.
- **Salvage economy spendable**: spare stones bank once per harbour
  (no replay farming); F reinforces a straight (2), V buys an extra
  stone of the selected kind (3, +1 budget/stock). Spends are
  attempt-local — restaging or lifting a reinforced block refunds —
  and only a win settles the ledger. Named denials throughout.
- **Storm schedule live**: The Storm Wall district rolls a second
  surge down telegraphed north columns (H10 ×1, H11/H12 ×3) with
  quay strips, north-edge chevrons and buoys. A south-throw wedge
  topping a marked column turns the north water east; north-first
  walls shed it west. The old south-first H11 wall now floods from
  the north (asserted).
- Re-parred H7–H12 under the bound systems (pars unchanged 4/5/6/
  4/5/6, solver-certified no-salvage lines). Yard stock adjusted so
  the wedge line is always available and the straight is a real
  salvage decision. Bots: random 0/500 with reinforce/extra-stone in
  the action set; ignore-the-systems and salvage-rich straight-spam
  bots flood.

## v0.3.0 — Twelve harbours, three districts (M3)

Harbours 7–12 complete the twelve, across Lighthouse Reach (colder,
clearer, beam carrying further) and The Storm Wall (green-black sea,
heavier rain, fewer boats and gulls) — palette, fog, sky, house
colours and props shift per district, with district headings on the
menu. Menu compacted so all twelve cards fit 1280×720.

- **Beam's Reach** (par 4): the backstop — a straight block stops a
  wedge's throw and guards its own lane at once.
- **The Gull Stairs** (par 5): six lanes, no straights; the last
  wedge throws its wave clean off the south edge of the quay.
- **The Lighthouse Teeth** (par 6): six open lanes, reef-row catch.
- **Foot of the Wall** (par 4): rest beat; a long throw pairs lanes
  two apart across the gap.
- **The Bell Wall** (par 5): five lanes abreast, no straights, no
  reef help — a wall built of wedges alone.
- **The Storm Wall** (par 6): all seven lanes roll in; the reef row
  holds the middle.
- Solver: exact branch-and-bound gained a disjoint-path lower bound
  (each flooded wave with a disjoint buildable path needs its own
  stone) plus mid-quay-first branching, so par-6 harbours certify
  in milliseconds instead of exploding. Still exact, still in tests.
- Bot gates green on all twelve: random-action 0/500 per harbour,
  no-input, all-straight-only, straight- and wedge-column spam fail.

## v0.2.0 — Six harbours (M2)

The Old Quay deepens: harbours 4–6, all solver-certified, budgets
par+2, every bot gate green on all six (random-action 0/500,
no-input, all-straight-only, straight- and wedge-column spam).

- **The Reef's Shoulder** (par 3): reefs as building partners — the
  reef guarding lane 2 also catches waves thrown down its column
  from lanes 1 and 4, so one reef answers three lanes.
- **Chain of Wedges** (par 3): the yard lends no straight blocks at
  all. Wedges stacked in one column with alternating throws catch
  each other's waves — throw south, catch and shed west, throw
  north back into the first wedge. Orientation is the puzzle.
- **The Old Quay's Teeth** (par 4): five lanes, one straight; the
  reef column and the wedge chain share the work.
- Stone-yard tray glyphs redrawn as the stones themselves (granite
  top face, barnacle speckle, foam collar; brass throw stripe on
  the wedge) after the M1 live playtest found them small/abstract.
- Visual baseline scorecard logged for the M5 PEAK pass.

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
