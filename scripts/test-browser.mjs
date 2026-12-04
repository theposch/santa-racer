import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { extname, resolve, sep } from 'node:path';
import { mkdir, readFile } from 'node:fs/promises';
import './build.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const directory = fileURLToPath(new URL('../dist/', import.meta.url));
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp',
  '.glb':'model/gltf-binary','.ttf':'font/ttf','.svg':'image/svg+xml'};

const server = createServer(async (request,response) => {
  try {
    const url = new URL(request.url,'http://localhost');
    const path = resolve(directory,'.'+decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!path.startsWith(resolve(directory)+sep)) throw new Error('Invalid test path.');
    const data = await readFile(path);
    response.writeHead(200,{'Content-Type':mime[extname(path)] ?? 'application/octet-stream'});
    response.end(data);
  } catch {
    response.writeHead(404); response.end();
  }
});
await new Promise((resolve,reject) => { server.once('error',reject); server.listen(0,'127.0.0.1',resolve); });
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']
  });
  const page = await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const errors = [];
  page.on('pageerror',error => errors.push(error.message));
  page.on('console',message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('response',response => {
    if (response.status() >= 400) errors.push(response.status()+' '+response.url());
  });
  const capture = async name => {
    if (!process.env.SCREENSHOT_DIR) return;
    await mkdir(process.env.SCREENSHOT_DIR,{recursive:true});
    await page.screenshot({path:resolve(process.env.SCREENSHOT_DIR,name+'.png')});
  };
  // Advance the browser frame clock after both real cameras have been exercised.
  // The production simulation still runs every fixed step through its normal entry point.
  await page.addInitScript(() => {
    const nativeRAF = window.requestAnimationFrame.bind(window);
    let offset = 0, previous = 0;
    window.requestAnimationFrame = callback => nativeRAF(timestamp => {
      if (timestamp !== previous) {
        previous = timestamp;
        offset += window.stageTestFrameAdvance || 0;
      }
      callback(timestamp + offset);
    });
  });
  page.setDefaultTimeout(60000);
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.locator('[data-action="race"]').click();
  await page.waitForFunction(() => {
    const clock = document.querySelector('[data-time]');
    return clock && clock.textContent !== '0:00.00';
  });
  await capture('chase');
  await page.locator('[data-action="camera"]').tap();
  assert.match(await page.locator('[data-flash]').textContent(), /COCKPIT/);
  await capture('cockpit');
  await page.locator('[data-action="pause"]').tap();
  await page.getByRole('button',{name:'Resume stage'}).tap();
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('e');
  await page.evaluate(() => window.stageTestFrameAdvance = 7000);
  await page.locator('.cr-result').waitFor({timeout:180000});
  await page.evaluate(() => window.stageTestFrameAdvance = 0);
  await capture('finish');
  await page.getByRole('button',{name:'Back to workshop'}).tap();
  await page.locator('.garage').waitFor();
  const canes = Number(await page.locator('[data-wallet]').textContent());
  assert.ok(canes >= 120,'A finish must pay for the first upgrade');
  const item = page.locator('[data-act="item"]').filter({hasText:'Quickstart'});
  await item.tap();
  await page.getByRole('button',{name:/Buy part/}).tap();
  await page.getByRole('button',{name:'Equip part'}).tap();
  await page.getByRole('button',{name:'Equipped',exact:true}).waitFor();
  const newBalance = Number(await page.locator('[data-wallet]').textContent());
  assert.ok(newBalance < canes);
  await page.reload();
  await page.locator('nav [data-action="garage"]').tap();
  await page.locator('[data-wallet]').filter({hasText:String(newBalance)}).waitFor();
  assert.match(await page.locator('[data-act="item"][aria-pressed="true"]').innerText(),/quickstart/i);
  assert.deepEqual(errors,[]);
  console.log('Mobile browser flow passed: start, both cameras, pause/resume, finish, rewards, purchase, equip, reload.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
