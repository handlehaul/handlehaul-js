// Refresh spec/openapi.json from the live API, then run `npm run generate`.
import { writeFile } from 'node:fs/promises';

const url = process.env.HANDLEHAUL_OPENAPI_URL ?? 'https://api.handlehaul.com/openapi.json';
const res = await fetch(url, { headers: { Accept: 'application/json' } });
if (!res.ok) throw new Error(`GET ${url} answered HTTP ${res.status}`);
const spec = await res.json();
await writeFile(new URL('../spec/openapi.json', import.meta.url), JSON.stringify(spec, null, 2) + '\n');
console.log(`spec/openapi.json: ${Object.keys(spec.paths).length} paths, version ${spec.info?.version}`);
