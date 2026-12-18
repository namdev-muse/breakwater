// The Breakwater v1.0.0 — headless render check: menu over the live
// storm-harbour scene, denial names itself, a straight-block line wins
// Harbour 1 through public keyboard inputs, an empty-quay surge floods
// Harbour 2, sealed chips answer by name, pause/settings/how screens,
// size-sweep screenshots, no console errors.
// Run: node tests/render-check.js
import { launchGame, makeChecker } from './browser-harness.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SHOTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../docs/screenshots');
const { check, summary } = makeChecker('render-check');
const game = await launchGame({ width: 1280, height: 720 });
const { page } = game;
const waitIdle = () => page.waitForFunction(
  () => window.__breakwater && !window.__breakwater.animating(), null, { timeout: 20000 });
const jsClick = (sel) => page.evaluate((q) => document.querySelector(q).click(), sel);
const state = () => page.evaluate(() => window.__breakwater.state());
const keys = async (...ks) => { for (const k of ks) { await page.keyboard.press(k); await page.waitForTimeout(50); } };

try {
  await game.goto();
  check('menu renders', await page.locator('#screen-menu.open').count() === 1);
  check('title is The Breakwater',
    (await page.locator('#screen-menu h1').innerText()).includes('Breakwater'));
  check('hook reports v1.0.0', await page.evaluate(() => window.__breakwater.version) === '1.0.0');
  check('twelve harbour cards', await page.locator('.level-card').count() === 12);
  check('three district headings', await page.locator('.district-label').count() === 3);
  check('canvas present', await page.locator('#canvas-wrap canvas').count() === 1);
  await page.waitForTimeout(700);
  await game.shot(path.join(SHOTS, 'menu-1280x720.png'));

  await jsClick('#btn-how');
  check('how screen opens', await page.locator('#screen-how.open').count() === 1);
  await jsClick('#btn-how-back');
  await jsClick('#btn-settings');
  check('settings screen opens', await page.locator('#screen-settings.open').count() === 1);
  check('accessibility toggles present',
    await page.locator('#set-shake').count() === 1 && await page.locator('#set-flash').count() === 1);
  await jsClick('#btn-settings-back');

  // Harbour 1 via deep link: denial first, then the taught line.
  await game.goto('?level=1&unlock=1');
  check('deep link starts harbour 1', (await state()).level === 1 && (await state()).mode === 'play');
  check('HUD + yard visible', await page.locator('#yard:not(.hidden)').count() === 1);
  await keys('ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight'); // cursor to house (8,3)
  await keys('Space');
  check('house denial names itself',
    (await page.locator('#toast-text').innerText()).includes('house'));
  check('denial spent no stone', (await state()).used === 0);
  check('ghost reads invalid on a house cell (M5)', (await state()).ghostValid === false);
  await keys('ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft'); // back to (3,3)
  await keys('ArrowUp', 'ArrowUp', 'Space'); // straight at (3,1)
  await keys('ArrowDown', 'ArrowDown', 'ArrowDown', 'Space'); // straight at (3,4)
  await keys('ArrowDown', 'Space'); // straight at (3,5)
  check('three straights laid', (await state()).used === 3);
  await page.waitForTimeout(500);
  await game.shot(path.join(SHOTS, 'gameplay-1280x720.png'));
  await keys('KeyG');
  await page.waitForTimeout(480);
  await game.shot(path.join(SHOTS, 'surge-1280x720.png'));
  await waitIdle();
  await page.waitForSelector('#screen-complete.open', { timeout: 15000 });
  check('harbour 1 won at par, rank S',
    (await state()).status === 'won' && (await page.locator('#complete-rank').innerText()) === 'S');
  await game.shot(path.join(SHOTS, 'complete-1280x720.png'));

  // Harbour 2: live tide chip, empty-quay surge floods, pause.
  await jsClick('#btn-next');
  check('next harbour starts', (await state()).level === 2);
  await jsClick('#chip-tide');
  check('live tide chip answers by name',
    (await page.locator('#toast-text').innerText()).includes('Low tide'));
  check('salvage banked from harbour 1', (await state()).salvage === 2);
  await keys('KeyG');
  await waitIdle();
  const flooded = (await state()).flooded;
  check('empty quay floods houses, still playing',
    flooded && flooded.length > 0 && (await state()).status === 'playing');
  await page.waitForTimeout(400);
  await game.shot(path.join(SHOTS, 'flooded-1280x720.png'));
  await keys('KeyP');
  check('pause opens', await page.locator('#screen-pause.open').count() === 1);
  await jsClick('#btn-resume');
  check('pause resumes', await page.locator('#screen-pause.open').count() === 0);

  // Harbour 3 screenshot (combined stock) via deep link.
  await game.goto('?level=3&unlock=1');
  await keys('ArrowUp', 'ArrowUp', 'Space', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Space');
  await keys('KeyQ', 'ArrowDown', 'Space'); // wedge at (3,5)
  check('harbour 3 mixed line laid', (await state()).used === 3);
  await page.waitForTimeout(500);
  await game.shot(path.join(SHOTS, 'harbour3-1280x720.png'));

  // Harbour 6 (M2 climax): alternating wedge chain + reef column,
  // won at par 4 through public keyboard inputs.
  await game.goto('?level=6&unlock=1');
  check('deep link starts harbour 6', (await state()).level === 6);
  await keys('ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp'); // cursor (4,0)
  await keys('KeyQ', 'KeyR', 'Space'); // south-throw wedge (4,0)
  await keys('ArrowDown', 'KeyR', 'Space'); // north-throw wedge (4,1)
  await keys('ArrowDown', 'ArrowDown', 'ArrowDown', 'Space'); // north wedge (4,4)
  await keys('ArrowDown', 'ArrowDown', 'KeyQ', 'Space'); // straight (4,6)
  check('harbour 6 chain laid at par', (await state()).used === 4);
  await page.waitForTimeout(500);
  await game.shot(path.join(SHOTS, 'harbour6-1280x720.png'));
  await keys('KeyG');
  await page.waitForTimeout(480);
  await game.shot(path.join(SHOTS, 'surge6-1280x720.png'));
  await waitIdle();
  await page.waitForSelector('#screen-complete.open', { timeout: 15000 });
  check('harbour 6 won at par, rank S',
    (await state()).status === 'won' && (await page.locator('#complete-rank').innerText()) === 'S');

  // Harbour 7 (Lighthouse Reach, HIGH TIDE): reinforce a straight
  // with banked salvage, lift it back (refund), then the wedge-pair
  // par line through public keys.
  await game.goto('?level=7&unlock=1');
  check('harbour 7 is Lighthouse Reach at high tide',
    (await state()).district === 'Lighthouse Reach' && (await state()).tide === 'high');
  check('tide chip warns HIGH',
    (await page.locator('#chip-tide').innerText()).includes('HIGH'));
  const salvageBefore = (await state()).salvage;
  await keys('Space', 'KeyF'); // straight at (3,3), reinforced
  check('reinforce spends 2 salvage, height 2',
    (await state()).salvage === salvageBefore - 2 &&
    (await state()).placements[0].height === 2);
  await page.waitForTimeout(400);
  await game.shot(path.join(SHOTS, 'reinforced-1280x720.png'));
  await keys('KeyX'); // lift: refund
  check('lift refunds reinforcement salvage', (await state()).salvage === salvageBefore);
  await keys('ArrowUp', 'ArrowUp', 'ArrowUp'); // cursor (3,0)
  await keys('KeyQ', 'Space'); // north-throw wedge (3,0)
  await keys('ArrowDown', 'ArrowDown', 'KeyR', 'Space'); // south wedge (3,2)
  await keys('ArrowDown', 'ArrowDown', 'KeyR', 'Space'); // north wedge (3,4)
  await keys('ArrowDown', 'ArrowDown', 'KeyR', 'Space'); // south wedge (3,6)
  check('harbour 7 high-tide wedge line laid at par', (await state()).used === 4);
  await page.waitForTimeout(500);
  await game.shot(path.join(SHOTS, 'harbour7-1280x720.png'));
  await keys('KeyG');
  await page.waitForTimeout(480);
  await game.shot(path.join(SHOTS, 'surge7-1280x720.png'));
  await waitIdle();
  await page.waitForSelector('#screen-complete.open', { timeout: 15000 });
  check('harbour 7 won at par, rank S',
    (await state()).status === 'won' && (await page.locator('#complete-rank').innerText()) === 'S');

  // Harbour 10 (storm schedule): north column telegraphed, empty
  // surge shows the north crest rolling south.
  await game.goto('?level=10&unlock=1');
  check('harbour 10 north storm bound',
    JSON.stringify((await state()).northLanes) === '[4]');
  check('storm chip warns', (await page.locator('#chip-storm').innerText()).includes('Storm N'));
  await page.waitForTimeout(500);
  await game.shot(path.join(SHOTS, 'harbour10-1280x720.png'));
  await keys('KeyG');
  await page.waitForTimeout(700);
  await game.shot(path.join(SHOTS, 'surge10-1280x720.png'));
  await waitIdle();
  check('harbour 10 empty surge floods', ((await state()).flooded || []).length > 0);

  // Harbour 12 (The Storm Wall, hardest): all seven lanes, par 6,
  // won through public keyboard inputs.
  await game.goto('?level=12&unlock=1');
  check('deep link starts harbour 12', (await state()).level === 12);
  check('harbour 12 is The Storm Wall, tide+storm bound',
    (await state()).district === 'The Storm Wall' && (await state()).tide === 'high' &&
    (await state()).northLanes.length === 3);
  await keys('ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp'); // cursor (4,0)
  await keys('KeyQ', 'Space'); // north wedge (4,0) tops the storm column
  await keys('ArrowDown', 'KeyR', 'Space'); // south wedge (4,1)
  await keys('ArrowDown', 'KeyR', 'Space'); // north wedge (4,2)
  await keys('ArrowDown', 'ArrowDown', 'KeyR', 'Space'); // south wedge (4,4)
  await keys('ArrowDown', 'KeyR', 'Space'); // north wedge (4,5)
  await keys('ArrowDown', 'KeyR', 'Space'); // south wedge (4,6)
  check('harbour 12 line laid at par', (await state()).used === 6);
  await page.waitForTimeout(500);
  await game.shot(path.join(SHOTS, 'harbour12-1280x720.png'));
  await keys('KeyG');
  await page.waitForTimeout(480);
  await game.shot(path.join(SHOTS, 'surge12-1280x720.png'));
  await waitIdle();
  await page.waitForSelector('#screen-complete.open', { timeout: 15000 });
  check('harbour 12 won at par, rank S',
    (await state()).status === 'won' && (await page.locator('#complete-rank').innerText()) === 'S');
  check('final harbour next button returns to menu',
    (await page.locator('#btn-next').innerText()) === 'Back to the menu');

  // Size sweep: ultrawide + portrait, menu and gameplay.
  await page.setViewportSize({ width: 2560, height: 1080 });
  await game.goto('?level=1&unlock=1');
  await page.waitForTimeout(700);
  await game.shot(path.join(SHOTS, 'gameplay-2560x1080.png'));
  await page.setViewportSize({ width: 1080, height: 2340 });
  await game.goto();
  await page.waitForTimeout(700);
  await game.shot(path.join(SHOTS, 'menu-1080x2340.png'));
  await game.goto('?level=1&unlock=1');
  await page.waitForTimeout(700);
  await game.shot(path.join(SHOTS, 'gameplay-1080x2340.png'));

  check('no console errors', game.errors.length === 0, game.errors.join(' | '));
} finally {
  await game.close();
}
process.exit(summary() ? 1 : 0);
