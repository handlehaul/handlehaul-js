/**
 * Transcripts of a TikTok account's latest videos.
 *
 *   HANDLEHAUL_API_KEY=kd_test_... npx tsx examples/tiktok-transcripts.ts nasa 3
 *
 * One call for the posts page, then one call per transcript. Videos without
 * captions answer `available: false`.
 */
import { HandleHaul, HandleHaulError } from 'handlehaul';

const handle = process.argv[2] ?? 'nasa';
const count = Number(process.argv[3] ?? 3);
const hh = new HandleHaul();

for await (const post of hh.tiktok.posts.iterate(handle, { limit: count })) {
  if (post.media_type !== 'video') continue;
  try {
    const { data: t } = await hh.tiktok.transcript(post.id);
    console.log(`\n${post.url}\n${post.caption}`);
    console.log(t.available ? `[${t.language ?? '?'}] ${t.text}` : '(no captions)');
  } catch (err) {
    if (err instanceof HandleHaulError) console.error(`${post.id}: ${err.code}`);
    else throw err;
  }
}
