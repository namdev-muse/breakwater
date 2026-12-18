// The Breakwater v1.0.0 — bot gates: random-action (0/500 seeded per
// harbour), no-input, all-straight-only and single-column wall spam
// must fail; the solver line must win at par. Anti-slop proof that
// one-strategy play never clears.
import { LEVELS, createState, applyAction, solve, applySolution, stonesUsed } from '../physics.js';

let passed = 0, failed = 0;
const check = (name, cond, extra) => {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
};

const ACTS = ['N', 'E', 'S', 'W', 'place', 'cycle', 'rotate', 'remove', 'surge', 'reinforce', 'extra-stone'];
for (const lv of LEVELS) {
  // Random-action bot gets the same input count a decent player needs:
  // 4 inputs per budgeted stone (travel, choose, place, surge).
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  let wins = 0;
  for (let t = 0; t < 500; t++) {
    const st = createState(lv);
    for (let i = 0; i < 4 * lv.budget && st.status === 'playing'; i++) {
      applyAction(lv, st, ACTS[Math.floor(rnd() * ACTS.length)]);
    }
    if (st.status === 'won') wins++;
  }
  check(`${lv.name}: random-action bot 0/500`, wins === 0, wins + ' wins');

  { // no-input: sound the surge with an empty quay
    const st = createState(lv);
    const r = applyAction(lv, st, 'surge');
    check(`${lv.name}: no-input surge floods`, r.event === 'flooded' && st.status !== 'won');
  }
  { // all-straight-only: a straight on every lane, never a wedge
    const st = createState(lv);
    st.selected = 'straight';
    for (const row of lv.lanes) applyAction(lv, st, { type: 'placeAt', x: 3, y: row });
    const r = applyAction(lv, st, 'surge');
    if (lv.id === 1) {
      check(`${lv.name}: all-straight is the taught solution here`, r.event === 'won');
    } else {
      check(`${lv.name}: all-straight-only fails (yard stock forces wedges)`,
        r.event === 'flooded' && st.status !== 'won');
    }
  }
  { // single-column wall spam: fill column x=4 top-down until stones run out
    const st = createState(lv);
    st.selected = 'straight';
    for (let y = 0; y < 7; y++) applyAction(lv, st, { type: 'placeAt', x: 4, y });
    const r = applyAction(lv, st, 'surge');
    check(`${lv.name}: single-column wall spam fails (budget)`,
      r.event === 'flooded' && st.status !== 'won', `used ${stonesUsed(st)}`);
  }
  { // wedge-column spam: fill column x=4 with north-throw wedges
    const st = createState(lv);
    st.selected = 'deflector';
    for (let y = 0; y < 7; y++) applyAction(lv, st, { type: 'placeAt', x: 4, y });
    const r = applyAction(lv, st, 'surge');
    check(`${lv.name}: wedge-column spam fails`,
      r.event === 'flooded' && st.status !== 'won', `used ${stonesUsed(st)}`);
  }
  { // solver line wins at par
    const st = createState(lv);
    const line = solve(lv);
    const r = applySolution(lv, st, line);
    check(`${lv.name}: solver line wins at par ${lv.par}`,
      r.event === 'won' && stonesUsed(st) === lv.par && st.rank === 'S');
  }
}

{ // ignore-the-systems bot: pre-M4 lines must flood under tide/storm
  const { simulate, key } = await import('../physics.js');
  const oldH7 = new Map([[3,0,'deflector','S'],[3,2,'straight',null],[3,4,'deflector','S'],[3,6,'straight',null]]
    .map(([x,y,type,dir]) => [key(x,y), { type, dir, height: 1 }]));
  check('ignore-tide bot floods H7', simulate(LEVELS[6], oldH7).dry === false);
  const oldH12 = new Map([[5,0,'deflector','S'],[5,1,'deflector','N'],[5,2,'deflector','S'],[5,4,'deflector','S'],[5,5,'deflector','N'],[5,6,'straight',null]]
    .map(([x,y,type,dir]) => [key(x,y), { type, dir, height: 1 }]));
  check('ignore-tide+storm bot floods H12', simulate(LEVELS[11], oldH12).dry === false);
  // salvage-rich straight spam still fails high tide (one reinforce max value)
  const st = createState(LEVELS[11]);
  st.salvage = 9; st.selected = 'straight';
  applyAction(LEVELS[11], st, 'extra-stone');
  for (const row of [0,1,2,4,5,6]) applyAction(LEVELS[11], st, { type: 'placeAt', x: 4, y: row });
  check('salvage-rich straight spam floods H12',
    applyAction(LEVELS[11], st, 'surge').event === 'flooded');
}
console.log(`bot: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
