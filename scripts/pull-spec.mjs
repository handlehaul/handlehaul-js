// Refresh spec/openapi.json from the live API, then run `npm run generate`.
// With --check nothing is written: it fails when the live API has a route this package does not.
import { readFile, writeFile } from 'node:fs/promises';

const url = process.env.HANDLEHAUL_OPENAPI_URL ?? 'https://api.handlehaul.com/openapi.json';
const file = new URL('../spec/openapi.json', import.meta.url);
const res = await fetch(url, { headers: { Accept: 'application/json' } });
if (!res.ok) throw new Error(`GET ${url} answered HTTP ${res.status}`);
const spec = await res.json();

if (process.argv.includes('--check')) {
  const known = JSON.parse(await readFile(file, 'utf8'));
  const missing = Object.keys(spec.paths).filter((p) => !known.paths[p]);
  const gone = Object.keys(known.paths).filter((p) => !spec.paths[p]);
  for (const p of missing) console.error(`missing here: ${p}`);
  for (const p of gone) console.error(`gone from the API: ${p}`);
  if (missing.length || gone.length) process.exit(1);
  console.log(`All ${Object.keys(spec.paths).length} routes are covered.`);
} else {
  // The generator reads parameters and 200 bodies. Response headers are left out of the snapshot.
  for (const item of Object.values(spec.paths)) {
    for (const op of Object.values(item)) for (const r of Object.values(op.responses ?? {})) delete r.headers;
  }
  await writeFile(file, JSON.stringify(spec, null, 2) + '\n');
  console.log(`spec/openapi.json: ${Object.keys(spec.paths).length} paths, version ${spec.info?.version}`);
}
