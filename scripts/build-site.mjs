import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const localAsset = String.raw`/(?=(?:art|fonts|models|replays|src|styles|textures|vendor)/|mark\.svg\b)`;
const references = {
  '.html': new RegExp(String.raw`(\b(?:src|href)\s*=\s*["'])` + localAsset, 'g'),
  '.css': new RegExp(String.raw`(\burl\(\s*["']?)` + localAsset, 'g'),
  '.js': new RegExp("([\"'`])" + localAsset, 'g'),
};

async function prefixPublishedPaths(output, base) {
  const files = [join(output, 'index.html')];
  for (const folder of ['src', 'styles']) {
    const entries = await readdir(join(output, folder), { recursive: true, withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile() && references[extname(entry.name)]) files.push(join(entry.parentPath, entry.name));
    }
  }
  for (const file of files) {
    const source = await readFile(file, 'utf8');
    const result = source.replace(references[extname(file)], (_, lead) => lead + base);
    if (result !== source) await writeFile(file, result);
  }
}

export async function buildSite(output, basePath = '/') {
  const base = basePath.endsWith('/') ? basePath : basePath + '/';
  if (!/^\/(?:[\w.~-]+\/)*$/.test(base) || base.split('/').some((part) => part === '.' || part === '..')) {
    throw new Error('SITE_BASE_PATH must be a site-relative directory such as /santa-racer/.');
  }
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  for (const item of ['index.html', 'src', 'styles']) {
    await cp(join(root, item), join(output, item), { recursive: true });
  }
  await cp(join(root, 'public'), output, { recursive: true });
  for (const [asset, file] of [['sleigh', 'Alpine-S01.blend'], ['reindeer', 'WinterReindeer.blend']]) {
    await cp(join(root, 'assets-src', asset, file), join(output, 'models', file));
  }
  if (base !== '/') await prefixPublishedPaths(output, base);
}
