# handlehaul (JavaScript and TypeScript): notes for coding agents

`handlehaul` is the official SDK and CLI for the HandleHaul API (https://handlehaul.com): public social media data as JSON. Use it instead of hand-written `fetch` calls.

Platforms: `hh.instagram`, `hh.tiktok`, and in beta `hh.youtube`, `hh.reddit`, `hh.x`, `hh.telegram`, `hh.bluesky`, `hh.pinterest`, `hh.threads`, `hh.twitch`, `hh.snapchat`, `hh.facebook`, `hh.soundcloud`, `hh.linktree`. Every method, its endpoint and its return type are in [api.md](https://github.com/handlehaul/handlehaul-js/blob/main/api.md). Do not guess a method name: look it up there or in the types.

## Setup

```bash
npm install handlehaul
```

```ts
import { HandleHaul } from 'handlehaul';
const hh = new HandleHaul(); // reads process.env.HANDLEHAUL_API_KEY
```

## Rules

1. The API key is a server-side secret. Read it from `HANDLEHAUL_API_KEY`. Never put it in browser or mobile code, a `NEXT_PUBLIC_` or `VITE_` variable, the repository or logs. Browser code calls your own backend route, and that route calls HandleHaul.
2. Do not build an open proxy. Expose only the endpoints the app needs and check the input (Instagram usernames: `/^[A-Za-z0-9._]{1,30}$/`).
3. A successful call costs 1 credit, 2 for a page of Instagram followers or following, and each page of a list is a call. Fetch only the pages you need (`iterate(..., { limit })`) and store results the app reads again.
4. `hh_test_` keys return sample data and cost nothing. `hh_live_` keys return real data. The same code works with both. Never hard-code sample data.
5. Store the `id` from profiles and list rows and send it next time. On Instagram and TikTok lists, a username that has to be looked up costs 1 extra credit.
6. Public data only. Do not promise data from private accounts.
7. Get post, comment, sound and template ids from an earlier call. Do not make them up.

## Common tasks

```ts
// Profiles
const { data: profile } = await hh.instagram.profile('natgeo'); // profile.id, profile.counts
await hh.tiktok.profile('nasa');
await hh.youtube.channel('@nasa');

// Who follows, and who is followed
const { data: following, meta } = await hh.instagram.following('natgeo'); // up to about 200 a page
for await (const u of hh.instagram.followers.iterate('natgeo', { limit: 100 })) console.log(u.id, u.username);
await hh.instagram.searchFollowing('natgeo', { q: 'nasa' }); // does @natgeo follow @nasa?

// Posts, then something about one post
const { data: posts } = await hh.instagram.posts('natgeo');
await hh.instagram.postComments(posts[0].id, { sort: 'newest' });
const likers = await hh.instagram.postLikersAll(posts[0].id); // about 100 to 200 at most: check likers.meta.truncated

// Transcripts
const { data: videos } = await hh.tiktok.posts('nasa');
const { data: t } = await hh.tiktok.transcript(videos[0].id); // t.available is false without captions
await hh.youtube.transcript('dQw4w9WgXcQ'); // without captions: 404 transcript_not_found

// Comments and replies on newer platforms: the second id is an option
const { data: threads } = await hh.reddit.subredditPosts('python', { sort: 'top', time: 'week' });
await hh.reddit.postComments(threads[0].id, { subreddit: 'python' });

// Balance and speed limits (free)
await hh.account();
```

CLI (same package): `npx handlehaul tiktok profile nasa`, `npx handlehaul instagram followers natgeo --pages 3`, `npx handlehaul --help`.

## Errors

Catch `HandleHaulError` (or a subclass) and branch on `err.code`:

- `private_account` (403), `user_not_found`, `post_not_found`, `item_not_found`, `transcript_not_found` (404): normal answers for links and names people type. Show a short message.
- `invalid_request` (400): fix the call. `err.param` and `err.allowed` say what to change when the API sends them.
- `insufficient_credits`, `promo_limit` (402): out of credits. Do not retry.
- `missing_api_key`, `invalid_api_key` (401): a setup problem. Do not retry.
- `rate_limited`, `concurrency_limited` (429) and 5xx: the client already tried again and waited for `Retry-After`. Send fewer calls at once.

Failed calls are free. Quote `err.requestId` to support.

## Facts to get right

- Follow lists do not promise an order. Compare rows by `id`. Position 1 is the latest follow only when `meta.order === 'newest_first'`.
- Follow dates are not public. To date a follow, save the list and compare later. A row missing from one call is not an unfollow.
- A list can end before the count on the profile. `meta.truncated: true` says rows are missing. A missing field does not mean the list is complete.
- Speed limits are per account, shared by all its keys.
- Docs: https://api.handlehaul.com/docs. OpenAPI: https://api.handlehaul.com/openapi.json. All docs in one file: https://api.handlehaul.com/llms-full.txt. MCP: https://api.handlehaul.com/docs/mcp
