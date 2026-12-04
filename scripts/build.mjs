import { fileURLToPath } from 'node:url';
import { buildSite } from './build-site.mjs';

await buildSite(fileURLToPath(new URL('../dist/', import.meta.url)), process.env.SITE_BASE_PATH);
