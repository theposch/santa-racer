import { cp, mkdir, rm } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
for (const item of ['index.html', 'src', 'styles'])
  await cp(new URL(item, root), new URL(item, dist), { recursive: true });
await cp(new URL('public/', root), dist, { recursive: true });
for (const [asset, file] of [['sleigh', 'Alpine-S01.blend'], ['reindeer', 'WinterReindeer.blend']]) {
  await cp(new URL(`assets-src/${asset}/${file}`, root), new URL(`models/${file}`, dist));
}
