import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { extname, resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const project = fileURLToPath(new URL('../', import.meta.url));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--disable-webgl'],
});
const fixture = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="stylesheet" href="/styles/race.css"><body><script type="module">
import {createInputs} from '/src/race/input.js';
import {raceMarkup} from '/src/race/hud.js';
import {createRace, stepRace} from '/src/domain/index.js';
document.body.innerHTML=raceMarkup();
const root=document.querySelector('.cr-race');
let trusted=0;
root.addEventListener('pointerdown',e=>{if(e.isTrusted && e.pointerType==='touch')trusted++;});
const input=createInputs(root,{enabled:()=>true,pause(){},changeCamera(){},wakeAudio(){}});
const race=createRace();
window.sample=()=>input.read();
window.pump=(dt)=>{
  const sample=input.read(), previous=race.elapsed;
  stepRace(race,sample,dt);
  if(race.elapsed!==previous) input.acknowledge();
  return {sample,elapsed:race.elapsed,leadBank:race.leadBank,bank:race.bank,boosting:race.boosting,trusted};
};
</script></body>`;

try {
  for (const dimensions of [
    { width: 844, height: 390 },
    { width: 390, height: 844 },
  ]) {
    const page = await browser.newPage({
      viewport: dimensions,
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    });
    await page.route('http://localhost/**', async (route) => {
      const pathname = new URL(route.request().url()).pathname;
      if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: fixture });
      if (pathname.startsWith('/src/') || pathname.startsWith('/styles/')) {
        const file = await readFile(resolve(project, '.' + pathname));
        return route.fulfill({
          contentType: pathname.endsWith('.js') ? 'text/javascript' : 'text/css',
          body: file,
        });
      }
      await route.fulfill({ status: 404 });
    });
    await page.goto('http://localhost/');
    await page.waitForFunction(() => typeof window.pump === 'function');
    const cdp = await page.context().newCDPSession(page);
    const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const center = (box, id) => ({ id, x: box.x + box.width / 2, y: box.y + box.height / 2 });
    const pad = await page.locator('[data-stick]').boundingBox();
    const boost = await page.locator('[data-hold="boost"]').boundingBox();
    const thumb = center(pad, 1),
      second = center(boost, 2);
    const drift = { ...thumb, x: thumb.x + 2 };
    await send('touchStart', [drift]);
    assert.equal((await page.evaluate(() => sample())).steer, 0);
    const diagonal = { ...thumb, x: thumb.x + 28, y: thumb.y - 28 };
    await send('touchMove', [diagonal]);
    await send('touchStart', [diagonal, second]);
    const cmd = await page.evaluate(() => pump(1 / 60));
    assert.equal(cmd.sample.steer, 1);
    assert.equal(cmd.sample.pitch, 1);
    assert.equal(cmd.boosting, true);
    assert.ok(cmd.leadBank > 0, 'The leaders must respond in the first simulation tick');
    assert.ok(cmd.bank < cmd.leadBank, 'The sleigh must trail the commanded turn');
    await send('touchMove', [{ ...thumb, x: thumb.x - 28 }, second]);
    await page.waitForFunction(() => sample().steer === -1);
    await send('touchEnd', [second]);
    const oneFinger = await page.evaluate(() => pump(1 / 60));
    assert.equal(oneFinger.sample.steer, -1);
    assert.equal(oneFinger.boosting, false);
    await send('touchEnd', []);
    assert.deepEqual(await page.evaluate(() => sample()), {
      steer: 0,
      pitch: 0,
      boost: false,
      brake: false,
      drop: false,
    });

    // A quick press is made entirely between simulation updates.
    await send('touchStart', [{ ...thumb, x: thumb.x + 28 }]);
    await send('touchEnd', []);
    const beforeStep = await page.evaluate(() => pump(1 / 120));
    const afterStep = await page.evaluate(() => pump(1 / 120));
    assert.equal(beforeStep.sample.steer, 1);
    assert.equal(afterStep.sample.steer, 1);
    assert.equal((await page.evaluate(() => sample())).steer, 0);
    assert.ok(afterStep.trusted >= 3, 'The page must receive native trusted touch pointer events');
    assert.ok(
      pad.width >= 96 && boost.width >= 64,
      'Primary phone inputs must preserve their intended target size',
    );
    console.log(
      dimensions.width +
        '×' +
        dimensions.height +
        ' passed. Pad ' +
        pad.width +
        'px, boost ' +
        boost.width +
        'px, full diagonal at 28px, leader bank after 1 tick ' +
        cmd.leadBank.toFixed(3) +
        ', independent two-finger release, 120Hz short-tap retention.',
    );
    await page.close();
  }

  // Exercise the mounted stage, using the game's lightweight renderer in software-only CI.
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install();
  const types = {
    '.js': 'text/javascript',
    '.html': 'text/html',
    '.css': 'text/css',
    '.glb': 'model/gltf-binary',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.ttf': 'font/ttf',
  };
  await page.route('http://localhost/**', async (route) => {
    const url = new URL(route.request().url());
    const name = url.pathname === '/' ? '/index.html' : url.pathname;
    for (const dir of [project, resolve(project, 'public')]) {
      try {
        const body = await readFile(resolve(dir, '.' + name));
        await route.fulfill({ contentType: types[extname(name)], body });
        return;
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    errors.push('Missing ' + name);
    await route.fulfill({ status: 404 });
  });
  await page.goto('http://localhost/');
  await page.locator('[data-action="race"]').tap();
  await page.waitForFunction(() => Number(document.querySelector('[data-speed]')?.textContent) > 226);
  const client = await page.context().newCDPSession(page);
  const dispatch = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
  async function point(selector, id, offset = 0) {
    const rect = await page.locator(selector).boundingBox();
    return { id, x: rect.x + rect.width / 2 + offset, y: rect.y + rect.height / 2 };
  }
  async function meters() {
    return page.evaluate(() => ({
      speed: Number(document.querySelector('[data-speed]').textContent),
      charge: parseFloat(document.querySelector('[data-charge]').style.width),
    }));
  }
  const right = await point('[data-stick]', 1, 28);
  const surge = await point('[data-hold="boost"]', 2);
  const slow = await point('[data-hold="brake"]', 3);
  const initial = await meters();
  await dispatch('touchStart', [right]);
  await dispatch('touchStart', [right, surge]);
  await page.waitForFunction(
    (baseline) =>
      Number(document.querySelector('[data-speed]').textContent) > baseline.speed + 4 &&
      parseFloat(document.querySelector('[data-charge]').style.width) < baseline.charge - 6,
    initial,
  );
  const burst = await meters();
  assert.equal(await page.locator('[data-stick].is-held').count(), 1);
  assert.ok(
    await page
      .locator('[data-stick]')
      .evaluate((el) => parseFloat(el.style.getPropertyValue('--thumb-x')) > 0),
  );
  await dispatch('touchEnd', [surge]);
  assert.equal(await page.locator('[data-stick].is-held').count(), 1);
  assert.equal(await page.locator('[data-hold="boost"].is-held').count(), 0);
  await dispatch('touchEnd', []);
  await dispatch('touchStart', [slow]);
  await page.waitForFunction(
    (limit) => Number(document.querySelector('[data-speed]').textContent) < limit,
    Math.min(180, burst.speed - 28),
  );
  const braking = await meters();
  await dispatch('touchEnd', []);
  await page.waitForFunction(
    (limit) => Number(document.querySelector('[data-speed]').textContent) > limit,
    braking.speed + 9,
  );
  const recovery = await meters();
  assert.ok(recovery.charge > braking.charge, 'The boost meter should recharge after release');
  assert.deepEqual(errors, []);
  console.log(
    'Mounted stage, trusted dual-touch input. Speed in km/h',
    initial.speed,
    '→',
    burst.speed,
    'under boost →',
    braking.speed,
    'under brake →',
    recovery.speed,
    'after release. Boost charge',
    initial.charge.toFixed(1),
    '→',
    burst.charge.toFixed(1),
    '→',
    recovery.charge.toFixed(1) + '%.',
  );

  // Approach the first roof on a fresh run using only the same cues a player sees.
  await page.locator('[data-action="pause"]').tap();
  const browserNow = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(new Date(browserNow + 5000));
  await page.getByRole('button', { name: 'Restart stage' }).tap();
  const guidance = page.locator('[data-drop-hint]');
  // The normal race RAF and physics run on a controlled browser clock from here.
  // Network/CDP latency between reading the green cue and pressing DROP takes no game time.
  for (let frame = 0; frame < 60 && !(await guidance.isVisible()); frame++) {
    await page.clock.fastForward(500);
  }
  assert.ok(await guidance.isVisible(), 'The first roof must enter range');
  const stickCenter = await point('[data-stick]', 1);
  const dropButton = await point('[data-hold="drop"]', 2);
  let previousSteer = 0;
  let releaseTime = '';
  for (let frame = 0; frame < 200 && !releaseTime && (await guidance.isVisible()); frame++) {
    const cue = await guidance.textContent();
    const steer = cue.includes('LEFT') ? -13 : cue.includes('RIGHT') ? 13 : 0;
    if (steer !== previousSteer) {
      if (steer) {
        const steeringThumb = { ...stickCenter, x: stickCenter.x + steer };
        await dispatch(previousSteer ? 'touchMove' : 'touchStart', [steeringThumb]);
      } else await dispatch('touchEnd', []);
      previousSteer = steer;
    }
    if (cue.includes('DROP PRESENT')) {
      releaseTime = await page.locator('[data-time]').textContent();
      await dispatch('touchStart', [dropButton]);
      await dispatch('touchEnd', []);
      assert.equal(await page.locator('[data-time]').textContent(), releaseTime);
    } else await page.clock.fastForward(32);
  }
  assert.ok(releaseTime, 'Guiding the leaders onto the roof approach must yield a release window');
  await page.clock.runFor(32);
  assert.doesNotMatch(await page.locator('[data-flash]').textContent(), /DROP MISSED/);
  await page.clock.fastForward(2800);
  assert.equal(await page.locator('[data-delivered]').textContent(), '1 / 5');
  assert.deepEqual(errors, []);
  console.log('First Battersea roof delivered with cue-guided touch steering and a trusted release at', releaseTime);
  await page.close();
} finally {
  await browser.close();
}
