// The Breakwater v0.5.0 — capture menu + active-play shots into
// docs/screenshots/ for README + eye inspection.
import { launchGame } from './browser-harness.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SHOTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../docs/screenshots');
const game = await launchGame({ width: 1280, height: 720 });
try {
  await game.goto();
  await game.page.waitForTimeout(900);
  await game.shot(path.join(SHOTS, 'menu-1280x720.png'));
  for (const n of [1, 2, 3, 6, 7, 9, 12]) {
    await game.goto(`?level=${n}&unlock=1`);
    await game.page.waitForTimeout(800);
    await game.shot(path.join(SHOTS, n === 1 ? 'gameplay-1280x720.png' : `harbour${n}-1280x720.png`));
  }
  // surge motion sequence (M5): anticipation -> crest travel -> impact
  await game.goto('?level=12&unlock=1');
  await game.page.waitForTimeout(700);
  await game.page.keyboard.press('KeyG');
  for (const [i, wait] of [[1, 550], [2, 650], [3, 750]]) {
    await game.page.waitForTimeout(wait);
    await game.shot(path.join(SHOTS, `surge-seq-${i}-1280x720.png`));
  }
  console.log('screenshots: done, errors=' + game.errors.length);
} finally { await game.close(); }
