// The Breakwater v0.3.0 — pure deterministic simulation.
// No DOM, no Three.js, no Math.random. Wave propagation, placement
// rules, named free denials, win check, exact minimum-stone solver,
// and the three depth systems (tide height, salvage economy, storm
// schedule) defined + unit-tested here, sealed in the UI until M4.
//
// Grid: 9 wide (x 0..8, west sea edge to east houses) by 7 tall
// (y 0..6, north to south). Waves spawn on marked sea lanes at the
// west edge and travel east cell by cell. A straight granite block
// stops a wave cold. A deflector wedge turns it 90 degrees: the 'N'
// wedge is a mirror that sends E->N, S->W, W->S, N->E; the 'S'
// wedge sends E->S, N->W, W->N, S->E. Reefs (fixed) stop waves.
// A wave that enters a house cell floods that house. A wave that
// leaves the grid, or loops back on itself, dissipates harmlessly.

export const VERSION = '0.3.0';
export const W = 9;
export const H = 7;

export const DIRS = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
// Deflector mirror tables: incoming direction -> outgoing direction.
export const DEFLECT = {
  N: { E: 'N', S: 'W', W: 'S', N: 'E' },
  S: { E: 'S', N: 'W', W: 'N', S: 'E' },
};

export const key = (x, y) => x + ',' + y;
export const inGrid = (x, y) => x >= 0 && x < W && y >= 0 && y < H;

const housesRow = () => [0, 1, 2, 3, 4, 5, 6].map((y) => [8, y]);

// Harbours are data. pars are solver-certified in tests (never by
// formula); budgets sit at par + 2. Stock is the yard's composition:
// how many of each block type the harbourmaster will lend you.
export const LEVELS = [
  {
    id: 1, name: 'First Gale', district: 'The Old Quay',
    lanes: [1, 3, 4, 5],
    houses: housesRow(),
    reefs: [[4, 3], [2, 0], [6, 6]],
    stock: { straight: 4, deflector: 2 },
    par: 3, budget: 5,
    hint: 'Straight granite stops a wave cold. The reef already guards one lane — cover the other three, then sound the surge (G).',
  },
  {
    id: 2, name: "The Deflector's Lesson", district: 'The Old Quay',
    lanes: [1, 3, 5],
    houses: housesRow(),
    reefs: [[6, 2], [6, 4], [1, 6]],
    stock: { straight: 1, deflector: 4 },
    par: 3, budget: 5,
    hint: 'Only one straight block in the yard. Deflector wedges turn a wave aside — R flips which way the wedge throws it.',
  },
  {
    id: 3, name: "Harbourmaster's Rest", district: 'The Old Quay',
    lanes: [1, 2, 4, 5],
    houses: housesRow(),
    reefs: [[3, 2], [6, 0], [2, 6]],
    stock: { straight: 2, deflector: 3 },
    par: 3, budget: 5,
    hint: 'Straight and wedge together, and mind the yard stock — two straights will not cover three open lanes.',
  },
  {
    // Reef as building partner: the reef at (4,2) guards lane 2 and
    // also catches a wave thrown down its column from lane 1 or up
    // from lane 4 — one reef, three lanes answered.
    id: 4, name: "The Reef's Shoulder", district: 'The Old Quay',
    lanes: [1, 2, 4, 6],
    houses: housesRow(),
    reefs: [[4, 2], [4, 5], [6, 0]],
    stock: { straight: 1, deflector: 3 },
    par: 3, budget: 5,
    hint: 'A reef can catch a turned wave as well as guard its own lane. Throw a wave down the reef\'s column and let the rock do the stopping.',
  },
  {
    // Wedge chain, no straights at all: wedges stacked in one column
    // with alternating throws catch each other's waves — the upper
    // wedge throws south, the next throws that wave west and its own
    // wave north back into the first, which sheds it west. The reef
    // at (5,3) guards lane 3.
    id: 5, name: 'Chain of Wedges', district: 'The Old Quay',
    lanes: [0, 2, 3, 5],
    houses: housesRow(),
    reefs: [[5, 3], [2, 6], [7, 1]],
    stock: { straight: 0, deflector: 4 },
    par: 3, budget: 5,
    hint: 'No straight blocks in the yard at all. Wedges in one column can catch the wave thrown from above — if each throws the right way. R flips the throw.',
  },
  {
    // Old Quay climax: five lanes, one straight, par 4. The reef at
    // (4,3) guards lane 3 and catches lane 4 thrown north; lanes 0/1
    // chain through alternating wedges in the reef's column.
    id: 6, name: "The Old Quay's Teeth", district: 'The Old Quay',
    lanes: [0, 1, 3, 4, 6],
    houses: housesRow(),
    reefs: [[4, 3], [6, 5], [1, 2]],
    stock: { straight: 1, deflector: 4 },
    par: 4, budget: 6,
    hint: 'Five lanes and one straight block. Let the reef and the wedges share the work — a column of stone can hold more than its own lane.',
  },
  {
    // Lighthouse Reach opens with the backstop: a wedge throws its
    // wave south into a straight block, which stops the throw and
    // guards its own lane — two lanes, two stones, no chain needed.
    id: 7, name: "Beam's Reach", district: 'Lighthouse Reach',
    lanes: [0, 2, 4, 6],
    houses: housesRow(),
    reefs: [[6, 1], [6, 5], [5, 3]],
    stock: { straight: 2, deflector: 3 },
    par: 4, budget: 6,
    hint: 'Past the lighthouse the yard lends two straights. A straight block can backstop a wedge\'s throw and guard its own lane at once.',
  },
  {
    // Six lanes, no straights: the reef guards lane 2, alternating
    // pairs hold 0/1 and 4/5, and the last wedge throws lane 6
    // clean off the south edge of the quay.
    id: 8, name: 'The Gull Stairs', district: 'Lighthouse Reach',
    lanes: [0, 1, 2, 4, 5, 6],
    houses: housesRow(),
    reefs: [[5, 2], [2, 3], [7, 3]],
    stock: { straight: 0, deflector: 6 },
    par: 5, budget: 7,
    hint: 'Six lanes and not one straight block. The reef holds lane 3\'s neighbour — mind which lane it actually guards, and remember a wedge can throw a wave off the quay edge.',
  },
  {
    // Lighthouse Reach climax: six open lanes, par 6. The reef row
    // catches lane 2 thrown south; pairs hold the rest and the one
    // straight anchors the south end.
    id: 9, name: "The Lighthouse Teeth", district: 'Lighthouse Reach',
    lanes: [0, 1, 2, 4, 5, 6],
    houses: housesRow(),
    reefs: [[4, 3], [6, 3], [1, 3]],
    stock: { straight: 1, deflector: 6 },
    par: 6, budget: 8,
    hint: 'Every lane but the reef row is open, and par is six stones. Pairs of wedges, the reef as a catch, one straight to anchor the south.',
  },
  {
    // Storm Wall rest beat: the reef guards the middle lane and a
    // long throw across the gap pairs lanes 0 and 2.
    id: 10, name: 'Foot of the Wall', district: 'The Storm Wall',
    lanes: [0, 2, 3, 5, 6],
    houses: housesRow(),
    reefs: [[4, 3], [6, 1], [2, 4]],
    stock: { straight: 1, deflector: 4 },
    par: 4, budget: 6,
    hint: 'The Storm Wall district: darker water, same granite. A wedge throw travels the whole column — lanes two apart can still catch each other.',
  },
  {
    // Five middle lanes, no straights, no reef help: a full
    // alternating bell-wall of wedges, the last throwing south
    // off the quay.
    id: 11, name: 'The Bell Wall', district: 'The Storm Wall',
    lanes: [1, 2, 3, 4, 5],
    houses: housesRow(),
    reefs: [[6, 0], [6, 6], [2, 0]],
    stock: { straight: 0, deflector: 6 },
    par: 5, budget: 7,
    hint: 'Five lanes abreast and no straights, no reef on any lane. Build the wall out of wedges alone — every throw must land on a catcher.',
  },
  {
    // Finale of the twelve: all seven lanes roll in. The reef row
    // guards the middle; six stones hold the rest at par.
    id: 12, name: 'The Storm Wall', district: 'The Storm Wall',
    lanes: [0, 1, 2, 3, 4, 5, 6],
    houses: housesRow(),
    reefs: [[5, 3], [2, 3], [7, 3]],
    stock: { straight: 1, deflector: 6 },
    par: 6, budget: 8,
    hint: 'All seven lanes. The reef row holds the middle — everything else is yours: pairs, a reef catch, and one straight for the south end.',
  },
];

// Depth systems (M4 binds these; defined + tested from M1, sealed
// behind "?" chips in the UI):
// (a) Tide height: at high tide a wave overtops a single-height
//     straight block; a reinforced (height 2) block or a deflector
//     wedge (which sheds water sideways) still holds.
// (b) Salvage economy: stones left unspent on a win bank as salvage;
//     spend 2 to reinforce a placed block, 3 for an extra stone.
// (c) Storm schedule: after the west surge, a second surge rolls in
//     from the north edge down telegraphed columns.
export const SYSTEMS = {
  tide: { sealed: true, label: 'Tide height' },
  salvage: { sealed: true, label: 'Salvage' },
  storm: { sealed: true, label: 'Storm schedule' },
};
export const REINFORCE_COST = 2;
export const EXTRA_STONE_COST = 3;

export function houseSet(level) {
  return new Set(level.houses.map(([x, y]) => key(x, y)));
}
export function reefSet(level) {
  return new Set(level.reefs.map(([x, y]) => key(x, y)));
}

// Simulate one wave. start is just outside the grid; dir is travel
// direction. placements: Map key -> {type, dir, height}.
// opts.tide: 'low' | 'high'. Returns {path, outcome, flooded} where
// path is the list of cells the crest enters (for animation), and
// outcome is 'stopped' | 'dissipated' | 'flooded' | 'looped'.
export function simulateWave(level, placements, start, dir, opts = {}) {
  const tide = opts.tide || level.tide || 'low';
  const houses = houseSet(level);
  const reefs = reefSet(level);
  const path = [];
  const seen = new Set();
  let [x, y] = start;
  let d = dir;
  for (let step = 0; step < 200; step++) {
    const [dx, dy] = DIRS[d];
    const nx = x + dx, ny = y + dy;
    if (!inGrid(nx, ny)) return { path, outcome: 'dissipated', flooded: null };
    const k = key(nx, ny);
    const stateKey = k + ':' + d;
    if (seen.has(stateKey)) return { path, outcome: 'looped', flooded: null };
    seen.add(stateKey);
    if (reefs.has(k)) return { path, outcome: 'stopped', flooded: null, stoppedAt: k };
    const block = placements.get(k);
    if (block) {
      if (block.type === 'straight') {
        if (tide === 'high' && (block.height || 1) < 2) {
          path.push([nx, ny]); // overtopped: crest pours over
          x = nx; y = ny;
          continue;
        }
        return { path, outcome: 'stopped', flooded: null, stoppedAt: k };
      }
      // Deflector wedge sheds the wave sideways at any tide.
      path.push([nx, ny]);
      d = DEFLECT[block.dir || 'N'][d];
      x = nx; y = ny;
      continue;
    }
    path.push([nx, ny]);
    if (houses.has(k)) return { path, outcome: 'flooded', flooded: k };
    x = nx; y = ny;
  }
  return { path, outcome: 'looped', flooded: null };
}

// Simulate a full surge. West lanes always; north columns too when
// the storm schedule is bound (opts.storm or level.storm).
export function simulate(level, placements, opts = {}) {
  const waves = [];
  const flooded = new Set();
  for (const row of level.lanes) {
    const w = simulateWave(level, placements, [-1, row], 'E', opts);
    waves.push({ from: 'W', lane: row, ...w });
    if (w.flooded) flooded.add(w.flooded);
  }
  const northLanes = opts.northLanes || (level.storm && level.storm.northLanes) || [];
  if (opts.storm || level.storm) {
    for (const col of northLanes) {
      const w = simulateWave(level, placements, [col, -1], 'S', opts);
      waves.push({ from: 'N', lane: col, ...w });
      if (w.flooded) flooded.add(w.flooded);
    }
  }
  return { waves, flooded: [...flooded], dry: flooded.size === 0 };
}

export function createState(level) {
  return {
    levelId: level.id,
    cursor: { x: 3, y: 3 },
    // A yard with no straights (Harbour 5) starts on the wedge.
    selected: level.stock.straight > 0 ? 'straight' : 'deflector',
    deflDir: 'N',
    placements: new Map(),
    budget: level.budget,
    stock: { ...level.stock },
    status: 'playing', // 'playing' | 'won'
    surges: 0,
    lastSurge: null, // {flooded:[keys], dry:bool}
    salvage: 0,
    score: 0,
    rank: null,
  };
}

export const stonesUsed = (state) => state.placements.size;
export const stonesLeft = (state) => state.budget - state.placements.size;
export function stockLeft(state, type) {
  let used = 0;
  for (const b of state.placements.values()) if (b.type === type) used++;
  return state.stock[type] - used;
}

export function rankFor(level, used) {
  if (used <= level.par) return 'S';
  if (used <= level.par + 1) return 'A';
  return 'B';
}
export function scoreFor(level, used) {
  return Math.max(100, 1000 - 150 * Math.max(0, used - level.par));
}

const deny = (reason) => ({ ok: false, denial: reason });

// Apply one discrete action. Actions: 'N'|'E'|'S'|'W' move cursor,
// 'place', 'cycle', 'rotate', 'remove', 'surge', 'restage', or an
// object {type:'placeAt'|'removeAt'|'cursorTo', x, y}. Denials are
// named and free: they never change state or spend a stone.
export function applyAction(level, state, action) {
  const type = typeof action === 'string' ? action : action.type;
  if (type === 'restage') {
    const salvage = state.salvage;
    Object.assign(state, createState(level));
    state.salvage = salvage;
    return { ok: true, event: 'restage' };
  }
  if (state.status === 'won') return deny('the harbour is already safe');
  if (DIRS[type]) {
    const [dx, dy] = DIRS[type];
    const nx = state.cursor.x + dx, ny = state.cursor.y + dy;
    if (!inGrid(nx, ny)) return deny('edge of the quay');
    state.cursor = { x: nx, y: ny };
    return { ok: true, event: 'cursor' };
  }
  if (type === 'cursorTo') {
    if (!inGrid(action.x, action.y)) return deny('edge of the quay');
    state.cursor = { x: action.x, y: action.y };
    return { ok: true, event: 'cursor' };
  }
  if (type === 'cycle') {
    state.selected = state.selected === 'straight' ? 'deflector' : 'straight';
    return { ok: true, event: 'cycle', selected: state.selected };
  }
  if (type === 'rotate') {
    const here = state.placements.get(key(state.cursor.x, state.cursor.y));
    if (here && here.type === 'deflector') {
      here.dir = here.dir === 'N' ? 'S' : 'N';
      state.deflDir = here.dir;
      return { ok: true, event: 'rotate-placed', dir: here.dir };
    }
    state.deflDir = state.deflDir === 'N' ? 'S' : 'N';
    if (state.selected !== 'deflector') state.selected = 'deflector';
    return { ok: true, event: 'rotate', dir: state.deflDir };
  }
  if (type === 'place' || type === 'placeAt') {
    const x = type === 'placeAt' ? action.x : state.cursor.x;
    const y = type === 'placeAt' ? action.y : state.cursor.y;
    if (!inGrid(x, y)) return deny('open water — granite needs the quay');
    const k = key(x, y);
    if (houseSet(level).has(k)) return deny('that is a house, not a building plot');
    if (reefSet(level).has(k)) return deny('the reef already stands there');
    if (state.placements.has(k)) return deny('a block already stands there');
    if (stonesLeft(state) <= 0) return deny('out of stones — lift one back with X');
    if (stockLeft(state, state.selected) <= 0) {
      return deny(state.selected === 'straight'
        ? 'no straight blocks left in the yard'
        : 'no deflector wedges left in the yard');
    }
    state.cursor = { x, y };
    state.placements.set(k, {
      type: state.selected,
      dir: state.selected === 'deflector' ? state.deflDir : null,
      height: 1,
    });
    state.lastSurge = null;
    return { ok: true, event: 'place', at: k };
  }
  if (type === 'remove' || type === 'removeAt') {
    const x = type === 'removeAt' ? action.x : state.cursor.x;
    const y = type === 'removeAt' ? action.y : state.cursor.y;
    const k = key(x, y);
    if (houseSet(level).has(k)) return deny('houses are not yours to lift');
    if (reefSet(level).has(k)) return deny('the reef is fixed — it cannot be lifted');
    if (!state.placements.has(k)) return deny('nothing to lift there');
    state.cursor = { x, y };
    state.placements.delete(k);
    state.lastSurge = null;
    return { ok: true, event: 'remove', at: k };
  }
  if (type === 'surge') {
    const result = simulate(level, state.placements);
    state.surges++;
    state.lastSurge = { flooded: result.flooded, dry: result.dry, waves: result.waves };
    if (result.dry) {
      state.status = 'won';
      state.rank = rankFor(level, stonesUsed(state));
      state.score = scoreFor(level, stonesUsed(state));
      state.salvage += stonesLeft(state); // salvage economy seed
      return { ok: true, event: 'won', result };
    }
    return { ok: true, event: 'flooded', result };
  }
  return deny('unknown order');
}

// Salvage economy (sealed until M4): spend banked salvage to
// reinforce a placed block against high tide, or buy an extra stone.
export function spendSalvage(level, state, what, atKey) {
  if (what === 'reinforce') {
    const block = state.placements.get(atKey);
    if (!block) return deny('no block there to reinforce');
    if ((block.height || 1) >= 2) return deny('already reinforced');
    if (state.salvage < REINFORCE_COST) return deny('not enough salvage');
    state.salvage -= REINFORCE_COST;
    block.height = 2;
    return { ok: true, event: 'reinforce' };
  }
  if (what === 'extra-stone') {
    if (state.salvage < EXTRA_STONE_COST) return deny('not enough salvage');
    state.salvage -= EXTRA_STONE_COST;
    state.budget += 1;
    state.stock.straight += 1;
    return { ok: true, event: 'extra-stone' };
  }
  return deny('unknown salvage order');
}

// Exact solver: minimum-stone placement set that keeps every house
// dry, respecting yard stock and budget. Branch-and-bound on the
// first flooded wave: any solution must place a block on that wave's
// path (a block elsewhere cannot change its course), so branching
// over path cells x block kinds is complete. Returns an action list
// (placeAt objects with selected/deflDir preset via 'setup' entries)
// or null. Each entry: {type:'placeAt', x, y, block, dir}.
export function solve(level, opts = {}) {
  const stock = { ...level.stock };
  const budget = opts.budget ?? level.budget;
  let best = null;
  const placements = new Map();
  const houses = houseSet(level);
  const reefs = reefSet(level);
  const seen = new Map();
  // Lower bound on stones still needed: a greedy set of flooded
  // waves whose buildable path cells are pairwise disjoint — each
  // such wave needs its own new stone, since any solution must
  // build on its path and no stone can sit on two disjoint paths.
  // Keeps par-6 harbours certifiable in milliseconds.
  function lowerBound(result) {
    const used = new Set();
    let lb = 0;
    const floods = result.waves.filter((w) => w.flooded)
      .sort((a, b) => a.path.length - b.path.length);
    for (const w of floods) {
      const cells = w.path.map(([x, y]) => key(x, y))
        .filter((k) => !houses.has(k) && !reefs.has(k) && !placements.has(k));
      if (cells.some((k) => used.has(k))) continue;
      lb++;
      for (const k of cells) used.add(k);
    }
    return lb;
  }
  function dfs() {
    if (best && placements.size >= best.length) return;
    if (placements.size > budget) return;
    const sig = [...placements.entries()]
      .map(([k, b]) => k + b.type[0] + (b.dir || '')).sort().join(';');
    if (seen.has(sig) && seen.get(sig) <= placements.size) return;
    seen.set(sig, placements.size);
    const result = simulate(level, placements, opts);
    if (result.dry) {
      best = [...placements.entries()].map(([k, b]) => {
        const [x, y] = k.split(',').map(Number);
        return { type: 'placeAt', x, y, block: b.type, dir: b.dir };
      });
      return;
    }
    if (placements.size === budget) return;
    const lb = lowerBound(result);
    if (best && placements.size + lb >= best.length) return;
    if (placements.size + lb > budget) return;
    const floodedWave = result.waves.find((w) => w.flooded);
    const cells = [];
    const seenCell = new Set();
    for (const [x, y] of floodedWave.path) {
      const k = key(x, y);
      if (houses.has(k) || reefs.has(k) || placements.has(k) || seenCell.has(k)) continue;
      seenCell.add(k);
      cells.push([x, y]);
    }
    // Mid-quay columns first: chains and backstops live there, so a
    // good incumbent is found early and the bound can prune.
    cells.sort((a, b) => Math.abs(a[0] - 3.5) - Math.abs(b[0] - 3.5));
    // Try straights first (they end waves), then both wedge throws.
    const kinds = [
      { type: 'straight', dir: null },
      { type: 'deflector', dir: 'N' },
      { type: 'deflector', dir: 'S' },
    ];
    for (const [x, y] of cells) {
      for (const kind of kinds) {
        if (stock[kind.type] <= 0) continue;
        stock[kind.type]--;
        placements.set(key(x, y), { ...kind, height: 1 });
        dfs();
        placements.delete(key(x, y));
        stock[kind.type]++;
        if (best && placements.size + 1 >= best.length) return;
      }
    }
  }
  dfs();
  return best;
}

// Replay a solver line through the public action API.
export function applySolution(level, state, line) {
  for (const step of line) {
    state.selected = step.block;
    if (step.dir) state.deflDir = step.dir;
    const r = applyAction(level, state, step);
    if (!r.ok) return r;
  }
  return applyAction(level, state, 'surge');
}
