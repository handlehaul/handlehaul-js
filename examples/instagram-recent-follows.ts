/**
 * Who did @user recently follow on Instagram?
 *
 *   HANDLEHAUL_API_KEY=kd_test_... npx tsx examples/instagram-recent-follows.ts natgeo
 *
 * The following list comes back in Instagram's real newest-first order:
 * position 1 is the account they followed most recently.
 */
import { HandleHaul, NotFoundError, PrivateAccountError } from 'handlehaul';

const username = process.argv[2] ?? 'natgeo';
const hh = new HandleHaul(); // reads HANDLEHAUL_API_KEY

try {
  const { data, meta } = await hh.instagram.following(username);
  console.log(`@${username} most recently followed (order: ${meta.order}):`);
  for (const user of data.slice(0, 20)) {
    console.log(`${String(user.position).padStart(3)}. @${user.username}${user.full_name ? ` (${user.full_name})` : ''}`);
  }
  console.log(`\nCost: ${meta.credits_charged} credits${meta.cached ? ' (cached)' : ''}, ${meta.credits_remaining} left.`);
} catch (err) {
  if (err instanceof PrivateAccountError) console.error(`@${username} is private.`);
  else if (err instanceof NotFoundError) console.error(`@${username} does not exist.`);
  else throw err;
}
