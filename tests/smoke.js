// The Breakwater v0.4.0 — smoke tests for the pure sim: wave rules,
// named free denials, stock/budget, solver-certified pars, rank, and
// the three bound depth systems. Run: node tests/smoke.js
import {
  VERSION, LEVELS, createState, applyAction, simulate, simulateWave,
  solve, applySolution, spendSalvage, stonesUsed, stonesLeft, key,
} from '../physics.js';

let passed = 0, failed = 0;
const check = (name, cond, extra) => {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
};

check('version 0.4.0', VERSION === '0.4.0');
check('twelve harbours', LEVELS.length === 12);
for (const lv of LEVELS) {
  check(`${lv.name}: budget is par+2`, lv.budget === lv.par + 2);
  const line = solve(lv);
  check(`${lv.name}: solver certifies par ${lv.par}`, line && line.length === lv.par,
    line && line.length);
  const st = createState(lv);
  const r = applySolution(lv, st, line);
  check(`${lv.name}: solver line wins at par, rank S`,
    r.event === 'won' && st.status === 'won' && stonesUsed(st) === lv.par && st.rank === 'S');
  check(`${lv.name}: unguarded surge floods`, simulate(lv, new Map()).dry === false);
}

const lv = LEVELS[0];
{ // straight stops, reef stops, house floods
  const p = new Map([[key(3, 1), { type: 'straight', dir: null, height: 1 }]]);
  check('straight block stops wave', simulateWave(lv, p, [-1, 1], 'E').outcome === 'stopped');
  check('reef stops wave (lane 3)', simulateWave(lv, new Map(), [-1, 3], 'E').outcome === 'stopped');
  const flood = simulateWave(lv, new Map(), [-1, 1], 'E');
  check('open lane floods house', flood.outcome === 'flooded' && flood.flooded === key(8, 1));
}
{ // deflector turns both ways, and mirror behaviour from the north
  const pn = new Map([[key(3, 1), { type: 'deflector', dir: 'N', height: 1 }]]);
  const wn = simulateWave(lv, pn, [-1, 1], 'E');
  check('deflector N turns wave north off the grid',
    wn.outcome === 'dissipated' && wn.path.some(([x, y]) => x === 3 && y === 0));
  const ps = new Map([[key(3, 1), { type: 'deflector', dir: 'S', height: 1 }]]);
  const ws = simulateWave(lv, ps, [-1, 1], 'E');
  check('deflector S turns wave south off the grid',
    ws.outcome === 'dissipated' && ws.path.some(([x, y]) => x === 3 && y === 6));
  const loop = new Map([
    [key(2, 1), { type: 'deflector', dir: 'S', height: 1 }],
    [key(2, 4), { type: 'deflector', dir: 'N', height: 1 }],
    [key(5, 4), { type: 'deflector', dir: 'S', height: 1 }],
    [key(5, 1), { type: 'deflector', dir: 'N', height: 1 }],
  ]);
  check('deflector loop dissipates, never hangs',
    ['looped', 'dissipated', 'stopped'].includes(simulateWave(lv, loop, [-1, 1], 'E').outcome));
}
{ // placement, denials are named and free
  const st = createState(lv);
  st.cursor = { x: 8, y: 1 };
  const dHouse = applyAction(lv, st, 'place');
  check('denial: house cell named', !dHouse.ok && /house/.test(dHouse.denial) && stonesUsed(st) === 0);
  st.cursor = { x: 4, y: 3 };
  const dReef = applyAction(lv, st, 'place');
  check('denial: reef cell named', !dReef.ok && /reef/.test(dReef.denial));
  check('denial: lifting reef named', /reef/.test(applyAction(lv, st, 'remove').denial));
  st.cursor = { x: 3, y: 1 };
  check('place straight ok', applyAction(lv, st, 'place').ok && stonesUsed(st) === 1);
  const dOcc = applyAction(lv, st, 'place');
  check('denial: occupied cell named, free', !dOcc.ok && /already stands/.test(dOcc.denial) && stonesUsed(st) === 1);
  check('lift refunds the stone', applyAction(lv, st, 'remove').ok && stonesUsed(st) === 0);
  check('denial: lift empty named', /nothing to lift/.test(applyAction(lv, st, 'remove').denial));
  check('denial: unknown order named', /unknown/.test(applyAction(lv, st, 'dance').denial));
  st.cursor = { x: 0, y: 0 };
  check('denial: cursor edge named', /edge of the quay/.test(applyAction(lv, st, 'W').denial));
}
{ // cycle / rotate / stock / budget
  const st = createState(LEVELS[1]); // one straight in the yard
  st.cursor = { x: 2, y: 1 };
  applyAction(LEVELS[1], st, 'place');
  st.cursor = { x: 2, y: 3 };
  const dStock = applyAction(LEVELS[1], st, 'place');
  check('denial: straight stock exhausted named', !dStock.ok && /no straight blocks/.test(dStock.denial));
  check('cycle selects deflector', applyAction(LEVELS[1], st, 'cycle').selected === 'deflector');
  check('rotate flips throw to south', applyAction(LEVELS[1], st, 'rotate').dir === 'S');
  check('place deflector ok', applyAction(LEVELS[1], st, 'place').ok);
  check('rotate placed deflector in situ',
    applyAction(LEVELS[1], st, 'rotate').event === 'rotate-placed' &&
    st.placements.get(key(2, 3)).dir === 'N');
  const st2 = createState(lv);
  for (let i = 0; i < lv.budget; i++) {
    st2.selected = i % 2 ? 'deflector' : 'straight';
    applyAction(lv, st2, { type: 'placeAt', x: i, y: 2 });
  }
  const dBudget = applyAction(lv, st2, { type: 'placeAt', x: 6, y: 2 });
  check('denial: out of stones named', !dBudget.ok && /out of stones/.test(dBudget.denial));
}
{ // surge rehearsal is repeatable; win locks the board; restage clears
  const st = createState(lv);
  const r1 = applyAction(lv, st, 'surge');
  check('flooded surge keeps playing', r1.event === 'flooded' && st.status === 'playing');
  applySolution(lv, st, solve(lv));
  check('win after rearranging', st.status === 'won' && st.surges === 2);
  check('denial: acting after win named', /already safe/.test(applyAction(lv, st, 'place').denial));
  check('spare stones bank as salvage', st.salvage === stonesLeft(st) && st.salvage === 2);
  const st3 = createState(lv);
  applyAction(lv, st3, { type: 'placeAt', x: 1, y: 1 });
  applyAction(lv, st3, 'restage');
  check('restage clears the quay', stonesUsed(st3) === 0 && st3.status === 'playing');
}
{ // depth system (a): tide height — sealed, unit-tested
  const single = new Map([[key(3, 1), { type: 'straight', dir: null, height: 1 }]]);
  check('high tide overtops single-height block',
    simulateWave(lv, single, [-1, 1], 'E', { tide: 'high' }).outcome === 'flooded');
  const reinforced = new Map([[key(3, 1), { type: 'straight', dir: null, height: 2 }]]);
  check('reinforced block holds at high tide',
    simulateWave(lv, reinforced, [-1, 1], 'E', { tide: 'high' }).outcome === 'stopped');
  const wedge = new Map([[key(3, 1), { type: 'deflector', dir: 'N', height: 1 }]]);
  check('deflector sheds high tide sideways',
    simulateWave(lv, wedge, [-1, 1], 'E', { tide: 'high' }).outcome === 'dissipated');
}
{ // depth system (b): salvage economy — sealed, unit-tested
  const st = createState(lv);
  st.salvage = 5;
  applyAction(lv, st, { type: 'placeAt', x: 3, y: 1 });
  check('reinforce spends 2 salvage',
    spendSalvage(lv, st, 'reinforce', key(3, 1)).ok &&
    st.placements.get(key(3, 1)).height === 2 && st.salvage === 3);
  check('extra stone spends 3 salvage, budget +1, selected stock +1',
    spendSalvage(lv, st, 'extra-stone').ok && st.budget === lv.budget + 1 &&
    st.stock.straight === lv.stock.straight + 1 && st.salvage === 0);
  check('denial: salvage overspend named', /not enough salvage/.test(spendSalvage(lv, st, 'extra-stone').denial));
}
{ // depth system (c): storm schedule — second surge from the north
  const stormLv = { ...lv, storm: { northLanes: [8] } };
  const dry = simulate(stormLv, new Map(solve(lv).map((s) =>
    [key(s.x, s.y), { type: s.block, dir: s.dir, height: 1 }])));
  check('north surge floods down the house column if unguarded',
    dry.dry === false && dry.waves.some((w) => w.from === 'N' && w.flooded));
  const guarded = simulate(lv, new Map(), { storm: true, northLanes: [3] });
  check('north surge runs only when bound',
    guarded.waves.some((w) => w.from === 'N') &&
    simulate(lv, new Map()).waves.every((w) => w.from === 'W'));
  check('storm can be unbound for comparison (opts.storm=false)',
    simulate(LEVELS[11], new Map(), { storm: false }).waves.every((w) => w.from === 'W'));
}

{ // M2 intended lines: reef partner (H4), alternating wedge chain
  // with no straights (H5), chain + reef column at par 4 (H6)
  const lines = {
    4: [[4, 1, 'deflector', 'S'], [4, 4, 'deflector', 'N'], [3, 6, 'straight', null]],
    5: [[3, 0, 'deflector', 'S'], [3, 2, 'deflector', 'N'], [3, 5, 'deflector', 'S']],
    6: [[4, 0, 'deflector', 'S'], [4, 1, 'deflector', 'N'], [4, 4, 'deflector', 'N'], [4, 6, 'straight', null]],
  };
  for (const lv of LEVELS.slice(3, 6)) {
    const p = new Map(lines[lv.id].map(([x, y, type, dir]) =>
      [key(x, y), { type, dir, height: 1 }]));
    const r = simulate(lv, p);
    check(`${lv.name}: intended line dry at par`, r.dry && p.size === lv.par);
  }
  const h4 = simulate(LEVELS[3], new Map(lines[4].map(([x, y, type, dir]) =>
    [key(x, y), { type, dir, height: 1 }])));
  check('H4 reef catches three lanes (partner, not just guard)',
    h4.waves.filter((w) => w.stoppedAt === key(4, 2)).length === 3);
  check('H5 yard lends no straights', LEVELS[4].stock.straight === 0);
  check('H5 starts with wedge selected', createState(LEVELS[4]).selected === 'deflector');
  check('H6 is the par-4 climax', LEVELS[5].par === 4 && LEVELS[5].lanes.length === 5);
}

{ // M4 bound-system intended lines: high-tide wedge pairs (H7/H8),
  // six wedges (H9), straight tops the north column (H10), north-
  // first bell wall (H11), tide+storm alternating wall (H12).
  const lines = {
    7: [[3, 0, 'deflector', 'N'], [3, 2, 'deflector', 'S'], [3, 4, 'deflector', 'N'], [3, 6, 'deflector', 'S']],
    8: [[4, 0, 'deflector', 'N'], [4, 1, 'deflector', 'S'], [4, 4, 'deflector', 'N'], [4, 5, 'deflector', 'S'], [4, 6, 'deflector', 'N']],
    9: [[3, 0, 'deflector', 'N'], [3, 1, 'deflector', 'S'], [3, 2, 'deflector', 'N'], [3, 4, 'deflector', 'S'], [3, 5, 'deflector', 'N'], [3, 6, 'deflector', 'S']],
    10: [[4, 0, 'straight', null], [4, 2, 'deflector', 'N'], [4, 5, 'deflector', 'S'], [4, 6, 'deflector', 'N']],
    11: [[4, 1, 'deflector', 'N'], [4, 2, 'deflector', 'S'], [4, 3, 'deflector', 'N'], [4, 4, 'deflector', 'S'], [4, 5, 'deflector', 'N']],
    12: [[4, 0, 'deflector', 'N'], [4, 1, 'deflector', 'S'], [4, 2, 'deflector', 'N'], [4, 4, 'deflector', 'S'], [4, 5, 'deflector', 'N'], [4, 6, 'deflector', 'S']],
  };
  for (const lv of LEVELS.slice(6)) {
    const p = new Map(lines[lv.id].map(([x, y, type, dir]) =>
      [key(x, y), { type, dir, height: 1 }]));
    const r = simulate(lv, p);
    check(`${lv.name}: intended line dry at par`, r.dry && p.size === lv.par);
  }
  const districts = [...new Set(LEVELS.map((l) => l.district))];
  check('three districts', districts.length === 3 &&
    districts.join('|') === 'The Old Quay|Lighthouse Reach|The Storm Wall');
  check('district sizes 6/3/3',
    LEVELS.filter((l) => l.district === 'The Old Quay').length === 6 &&
    LEVELS.filter((l) => l.district === 'Lighthouse Reach').length === 3 &&
    LEVELS.filter((l) => l.district === 'The Storm Wall').length === 3);
  check('H11 yard lends no straights', LEVELS[10].stock.straight === 0);
  // --- M4 binding proof: the pre-M4 lines now flood ---
  const oldH7 = new Map([[3, 0, 'deflector', 'S'], [3, 2, 'straight', null],
    [3, 4, 'deflector', 'S'], [3, 6, 'straight', null]]
    .map(([x, y, type, dir]) => [key(x, y), { type, dir, height: 1 }]));
  check('M4 tide: old H7 backstop line floods at high tide',
    simulate(LEVELS[6], oldH7).dry === false);
  check('M4 tide: same line was dry at low tide (tide is the binder)',
    simulate(LEVELS[6], oldH7, { tide: 'low' }).dry === true);
  const oldH11 = new Map([[4, 1, 'deflector', 'S'], [4, 2, 'deflector', 'N'],
    [4, 3, 'deflector', 'S'], [4, 4, 'deflector', 'N'], [4, 5, 'deflector', 'S']]
    .map(([x, y, type, dir]) => [key(x, y), { type, dir, height: 1 }]));
  check('M4 storm: old H11 south-first wall floods from the north',
    simulate(LEVELS[10], oldH11).dry === false &&
    simulate(LEVELS[10], oldH11).waves.some((w) => w.from === 'N' && w.flooded));
  check('M4 storm: same wall was dry without the north surge',
    simulate(LEVELS[10], oldH11, { storm: false }).dry === true);
  check('M4 districts bind systems: H7-9 high tide, H10-11 storm, H12 both',
    LEVELS.slice(6, 9).every((l) => l.tide === 'high') &&
    LEVELS.slice(9, 11).every((l) => l.storm && !l.tide) &&
    LEVELS[11].tide === 'high' && LEVELS[11].storm.northLanes.length === 3);
  check('M4 solver par lines use no straights at high tide',
    [6, 7, 8, 11].every((i) => solve(LEVELS[i]).every((a) => a.block === 'deflector')));
  { // salvage alternative: reinforced straights hold H7 (spend 4)
    const st = createState(LEVELS[6]);
    st.salvage = 4;
    const line = [[3, 0, 'deflector', 'S'], [3, 2, 'straight', null],
      [3, 4, 'deflector', 'S'], [3, 6, 'straight', null]];
    // yard lends one straight; buy the second kind via extra stone is
    // 3 more — instead assert one reinforced backstop + wedges dry:
    st.stock.straight = 2;
    for (const [x, y, type, dir] of line) {
      st.selected = type; if (dir) st.deflDir = dir;
      applyAction(LEVELS[6], st, { type: 'placeAt', x, y });
    }
    st.cursor = { x: 3, y: 2 };
    check('M4 reinforce via public action', applyAction(LEVELS[6], st, 'reinforce').ok);
    st.cursor = { x: 3, y: 6 };
    applyAction(LEVELS[6], st, 'reinforce');
    check('M4 reinforced backstops hold at high tide, salvage spent',
      applyAction(LEVELS[6], st, 'surge').event === 'won' && st.salvage === 2);
  }
  { // salvage refunds + denials + bank-once
    const st = createState(LEVELS[6]);
    st.salvage = 5;
    applyAction(LEVELS[6], st, { type: 'placeAt', x: 3, y: 0 }); // straight
    st.cursor = { x: 3, y: 0 };
    applyAction(LEVELS[6], st, 'reinforce');
    check('M4 lift refunds reinforcement', applyAction(LEVELS[6], st, 'remove').ok && st.salvage === 5);
    st.selected = 'deflector'; st.deflDir = 'N';
    applyAction(LEVELS[6], st, { type: 'placeAt', x: 3, y: 0 });
    st.cursor = { x: 3, y: 0 };
    check('M4 denial: reinforcing a wedge named',
      /shed the tide/.test(applyAction(LEVELS[6], st, 'reinforce').denial));
    check('M4 extra stone buys selected kind',
      applyAction(LEVELS[6], st, 'extra-stone').ok && st.stock.deflector === LEVELS[6].stock.deflector + 1);
    applyAction(LEVELS[6], st, 'restage');
    check('M4 restage refunds attempt spends', st.salvage === 5 && st.budget === LEVELS[6].budget);
    const st2 = createState(lv);
    st2.bankSalvage = false;
    const r = applySolution(lv, st2, solve(lv));
    check('M4 bank-once: already-banked harbour banks nothing',
      r.event === 'won' && st2.bankedNow === 0 && st2.salvage === 0);
  }
  check('H12 rolls all seven lanes at par 6',
    LEVELS[11].lanes.length === 7 && LEVELS[11].par === 6);
  check('H9 is the par-6 Lighthouse climax', LEVELS[8].par === 6);
}

console.log(`smoke: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
