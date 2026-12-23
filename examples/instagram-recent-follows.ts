/**
 * Which accounts does @user follow on Instagram?
 *
 *   HANDLEHAUL_API_KEY=hh_test_... npx tsx examples/instagram-recent-follows.ts natgeo
 *
 * The list does not promise an order. Only when meta.order is "newest_first"
 * is position 1 the account they followed most recently.
 */
import { HandleHaul, NotFoundError, PrivateAccountError } from 'handlehaul';

const username = process.argv[2] ?? 'natgeo';
const hh = new HandleHaul(); // reads HANDLEHAUL_API_KEY

try {
  const { data, meta } = await hh.instagram.following(username);
  console.log(`@${username} follows (order: ${meta.order}):`);
  for (const user of data.slice(0, 20)) {
    console.log(`${String(user.position).padStart(3)}. @${user.username}${user.full_name ? ` (${user.full_name})` : ''}`);
  }
  console.log(`\nCost: ${meta.credits_charged} credits${meta.cached ? ' (cached)' : ''}, ${meta.credits_remaining} left.`);
} catch (err) {
  if (err instanceof PrivateAccountError) console.error(`@${username} is private.`);
  else if (err instanceof NotFoundError) console.error(`@${username} does not exist.`);
  else throw err;
}
