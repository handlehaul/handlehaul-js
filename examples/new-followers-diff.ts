/**
 * New Instagram followers since the last run.
 *
 *   HANDLEHAUL_API_KEY=kd_test_... npx tsx examples/new-followers-diff.ts natgeo
 *
 * Instagram does not share follow dates, so we save the newest followers to a
 * file and compare on the next run (run it on a schedule, e.g. hourly).
 * Followers come newest first, so the first pages hold every new follower.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { HandleHaul } from 'handlehaul';

const username = process.argv[2] ?? 'natgeo';
const snapshotFile = `${username}-followers.json`;
const hh = new HandleHaul();

// The newest 100 followers (4 pages of 25). Raise the limit for busy accounts.
const latest: string[] = [];
for await (const user of hh.instagram.followers.iterate(username, { limit: 100 })) latest.push(user.username);

let previous: string[] | null = null;
try {
  previous = JSON.parse(await readFile(snapshotFile, 'utf8'));
} catch {
  // first run
}

if (previous) {
  const known = new Set(previous);
  const added = latest.filter((u) => !known.has(u));
  console.log(added.length ? `New followers of @${username}:\n${added.map((u) => `  @${u}`).join('\n')}` : 'No new followers.');
} else {
  console.log(`Saved the newest ${latest.length} followers of @${username}. Run again later to see who is new.`);
}
// Note: an account missing from one call is NOT an unfollow (a page can be one row short).
await writeFile(snapshotFile, JSON.stringify(latest));
