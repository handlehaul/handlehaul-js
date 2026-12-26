/**
 * New Instagram followers since the last run.
 *
 *   HANDLEHAUL_API_KEY=hh_test_... npx tsx examples/new-followers-diff.ts natgeo
 *
 * Instagram does not share follow dates, so we save the follower ids to a file
 * and compare on the next run (run it on a schedule, e.g. daily).
 * The list does not promise an order, so this reads the whole list each time:
 * 2 credits per 25 followers.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { HandleHaul } from 'handlehaul';

const username = process.argv[2] ?? 'natgeo';
const snapshotFile = `${username}-follower-ids.json`;
const MAX = 5000; // stop here (400 credits). Raise it for larger accounts.
const hh = new HandleHaul();

const now = new Map<string, string>(); // id -> username (ids never change)
let truncated = false;
for await (const page of hh.instagram.followers.pages(username)) {
  for (const user of page.data) now.set(user.id, user.username);
  truncated ||= page.meta.truncated === true;
  if (now.size >= MAX) break; // no more calls after this
}
if (now.size >= MAX) {
  // A partial list cannot tell a new follower from an older one we did not read.
  console.error(`@${username} has more than ${MAX} followers: raise MAX to compare the whole list.`);
  process.exit(1);
}
if (truncated) {
  console.error(`The list of @${username} ended early (meta.truncated), so there is nothing to compare. Try again later.`);
  process.exit(1);
}

let previous: string[] | null = null;
try {
  previous = JSON.parse(await readFile(snapshotFile, 'utf8'));
} catch {
  // first run
}

if (previous) {
  const known = new Set(previous);
  const added = [...now].filter(([id]) => !known.has(id)).map(([, name]) => name);
  console.log(added.length ? `New followers of @${username}:\n${added.map((u) => `  @${u}`).join('\n')}` : 'No new followers.');
} else {
  console.log(`Saved ${now.size} followers of @${username}. Run again later to see who is new.`);
}
// Note: an account missing from one call is NOT an unfollow (a page can be one row short).
// So keep the ids we already knew: if one comes back, it is not a new follower.
await writeFile(snapshotFile, JSON.stringify([...new Set([...(previous ?? []), ...now.keys()])]));
