import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { buildSite } from '../scripts/build-site.mjs';

for (const base of ['/', '/santa-racer/']) {
  test('static build serves the game from ' + base, async (t) => {
    const output = await mkdtemp(join(tmpdir(), 'santa-build-'));
    t.after(() => rm(output, { recursive: true, force: true }));
    await buildSite(output, base);
    const files = [
      ['index.html', 'href="/mark.svg"', 'src="/src/app.js"'],
      ['styles/fonts.css', 'url(/fonts/Barlow-400-normal.ttf)'],
      ['styles/home.css', "url('/art/hero.webp')"],
      ['src/render/team.js', "from '/vendor/GLTFLoader.js'", "loadAsync('/models/reindeer.glb')"],
      ['src/render/flight-fallback.js', "'/textures/' + name"],
    ];
    for (const [file, ...references] of files) {
      const source = await readFile(new URL('../' + file, import.meta.url), 'utf8');
      const result = await readFile(join(output, file), 'utf8');
      if (base === '/') assert.equal(result, source);
      for (const reference of references) {
        assert.ok(result.includes(reference.replace('/', base)), file + ' lost ' + reference);
      }
    }
    const team = await readFile(join(output, 'src/render/team.js'), 'utf8');
    assert.ok(team.includes("from './team-pose.js'"));
    const vendor = 'vendor/three.core.js';
    assert.deepEqual(await readFile(join(output, vendor)), await readFile(new URL('../public/' + vendor, import.meta.url)));
  });
}
