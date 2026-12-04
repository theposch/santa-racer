import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { extname, resolve, join } from 'node:path';
import {tmpdir} from 'node:os';
import { readFile, mkdir, writeFile, cp, rm, mkdtemp } from 'node:fs/promises';
import './build.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
// Pin the production build for the full run, even if the development workspace rebuilds.
const dist = await mkdtemp(join(tmpdir(),'rush-inspection-build-'));
await cp(fileURLToPath(new URL('../dist/', import.meta.url)),dist,{recursive:true});
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try {
  const page = await browser.newPage({viewport:{width:960,height:540},hasTouch:true,isMobile:true});
  const errors = [];
  function record(message) { errors.push(message); console.error(message); }
  page.on('pageerror',e=>record(e.message));
  page.on('console',m=>{ if (m.type()==='error') record(m.text()); });
  const types = {'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp',
    '.svg':'image/svg+xml','.glb':'model/gltf-binary','.ttf':'font/ttf'};
  await page.route('http://localhost/**',async route=>{
    const name = new URL(route.request().url()).pathname;
    const file=resolve(dist,'.'+(name==='/'?'/index.html':name));
    try {await route.fulfill({contentType:types[extname(file)],body:await readFile(file)});}
    catch {record('Missing asset '+name); await route.fulfill({status:404});}
  });
  page.setDefaultTimeout(45000);
  await page.goto('http://localhost/');
  // Start with one legitimate stock finish so the inspection can include a paid upgrade.
  await page.evaluate(async () => {
    const rules = await import('/src/domain/index.js');
    const race = rules.createRace(await rules.loadProfile());
    while (!race.finished) rules.stepRace(race, {}, 1);
    await rules.settleRace(race);
  });
  await page.reload();
  await page.locator('nav [data-action="garage"]').tap();
  await page.locator('.garage canvas').waitFor({timeout:90000}).catch(async error=>{
    console.error(await page.locator('body').innerText()); throw error;
  });
  console.log('Workshop loaded.');
  const act = (key, id) => page.locator('[data-act="'+key+'"]'+(id?'[data-id="'+id+'"]':''));
  const paint = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const images = [];
  async function capture(name, { output = false, stage = false } = {}) {
    await paint();
    const view = page.viewportSize();
    // Sample the vehicle without including the changing time, purchase text or part tray.
    const inspecting = await page.locator('.gr-inspecting').count() > 0;
    const crop = stage ? [0.24,0.32,0.52,0.45] : inspecting ? [0.15,0.08,0.70,0.78] : [0.26,0.16,0.51,0.49];
    const clip = { x:Math.floor(view.width*crop[0]), y:Math.floor(view.height*crop[1]),
      width:Math.floor(view.width*crop[2]), height:Math.floor(view.height*crop[3]) };
    const png = await page.screenshot({clip, animations:'disabled'});
    const signature = createHash('sha256').update(png).digest('hex');
    if (process.env.SCREENSHOT_DIR && output) {
      await mkdir(process.env.SCREENSHOT_DIR,{recursive:true});
      await writeFile(resolve(process.env.SCREENSHOT_DIR,name+'.png'),png);
    }
    images.push({name,sha256:signature,clip});
    return signature;
  }
  const inspect = page.locator('[data-act="inspect"]');
  assert.equal(await inspect.count(),1,'The workshop must expose an inspection toggle.');
  await inspect.tap({timeout:90000});
  await page.locator('.garage.gr-inspecting').waitFor();
  assert.equal(await inspect.getAttribute('aria-pressed'),'true');
  await act('left').tap();
  await act('left').tap();
  console.log('Inspecting the sleigh.');
  const rear = await capture('workshop-rear',{output:true});
  const quarterTurn = async () => { for (let n=0;n<3;n++) await act('right').tap(); };
  await quarterTurn();
  const right = await capture('workshop-right',{output:true});
  await quarterTurn();
  const front = await capture('workshop-front',{output:true});
  await quarterTurn();
  const left = await capture('workshop-left',{output:true});
  assert.equal(new Set([front, rear, left, right]).size,4,'Orbit must display four different faces of the sleigh.');
  await act('zoom-in').tap();
  const closeup = await capture('workshop-closeup',{output:true});
  assert.notEqual(closeup,left,'Zooming in must change the model projection.');
  await act('zoom-out').tap();
  assert.notEqual(await capture('workshop-zoom-out'),closeup,'Zoom out must reduce magnification.');
  await inspect.tap();
  assert.equal(await page.locator('.gr-inspecting').count(),0);

  const catalog = await page.evaluate(async () => {
    const {SLOTS,PARTS} = await import('/src/domain/index.js');
    return SLOTS.map(slot => ({slot,parts:PARTS.filter(part => part.slot===slot && part.price>0)}));
  });
  assert.equal(catalog.length,5);
  assert.equal(catalog.reduce((sum,{parts})=>sum+parts.length,0),10);
  console.log('Orbit and zoom captures complete.');
  for (const {slot,parts} of catalog) {
    await act('slot',slot).tap();
    assert.equal(await act('slot',slot).getAttribute('aria-pressed'),'true');
    for (const part of parts) {
      await act('item',part.id).tap();
      assert.equal(await act('item',part.id).getAttribute('aria-pressed'),'true');
      assert.ok((await page.locator('.gr-action').textContent()).includes(part.comparison),part.name+' must preview its own stat change');
      if (process.env.WORKSHOP_ALL_PART_SHOTS) await capture('part-'+part.id,{output:true});
    }
  }
  console.log('All ten alternatives previewed.');
  const originalBalance = Number((await page.locator('[data-wallet]').textContent()).replaceAll(',',''));
  await act('slot','drive').tap();
  await act('item','quickstart').tap();
  await page.getByRole('button',{name:/Buy part/i}).tap();
  await page.getByRole('button',{name:'Equip part',exact:true}).tap();
  await page.getByRole('button',{name:'Equipped',exact:true}).waitFor();
  const price = catalog.find(group=>group.slot==='drive').parts.find(part=>part.id==='quickstart').price;
  assert.equal(Number((await page.locator('[data-wallet]').textContent()).replaceAll(',','')),originalBalance-price);
  await page.reload();
  await page.locator('nav [data-action="garage"]').tap();
  assert.equal(await act('item','quickstart').getAttribute('aria-pressed'),'true');

  await act('race').tap();
  await page.waitForFunction(()=> {
    const timer=document.querySelector('[data-time]');
    return timer && timer.textContent!=='0:00.00';
  });
  const chase = await capture('upgraded-chase',{output:true,stage:true});
  await page.locator('[data-action="camera"]').tap();
  assert.match(await page.locator('[data-flash]').textContent(),/COCKPIT/);
  const cockpit = await capture('upgraded-cockpit',{output:true,stage:true});
  assert.notEqual(cockpit,chase,'The upgraded sleigh must render distinct flight views.');
  assert.deepEqual(errors,[]);
  if(process.env.SCREENSHOT_DIR) await writeFile(resolve(process.env.SCREENSHOT_DIR,'inspection.json'),JSON.stringify(images,null,2));
  console.log('Workshop inspection passed: orbit, zoom, five slots, ten previews, purchase, equip, reload and both stage cameras.');
} finally {await browser.close(); await rm(dist,{recursive:true,force:true});}
