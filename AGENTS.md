# handlehaul (JavaScript/TypeScript): notes for coding agents

`handlehaul` is the official SDK and CLI for the HandleHaul API (https://handlehaul.com), one API for public social media data. Use it instead of hand-written `fetch` calls when a project needs Instagram or TikTok profiles, followers/following, posts, comments, transcripts or search from Node.js, Bun, Deno or an edge runtime.

The SDK has typed methods for Instagram and TikTok only. YouTube, Reddit, X, Telegram, Bluesky, Pinterest, Threads, Twitch, Snapchat, Facebook, SoundCloud and Linktree are beta platforms of the same API (same key, envelope and credits): call them with `hh.get(path, query)` / `hh.paginate(path, query)`, for example `hh.get('/youtube/videos/dQw4w9WgXcQ/transcript')`. Do not invent methods like `hh.youtube.*`; they do not exist in this version. Routes: https://api.handlehaul.com/openapi.json

## Setup

```bash
npm install handlehaul
```

```ts
import { HandleHaul } from 'handlehaul';
const hh = new HandleHaul(); // reads process.env.HANDLEHAUL_API_KEY
```

## Rules

1. The API key is a server-side secret. Read it from `HANDLEHAUL_API_KEY`. Never put it in browser or mobile code, a `NEXT_PUBLIC_`/`VITE_` variable, the repository or logs. Browser code calls your own backend route; that route calls HandleHaul.
2. Do not build an open proxy: expose only the endpoints the app needs and validate input (Instagram usernames: `/^[A-Za-z0-9._]{1,30}$/`).
3. Every successful call costs 1 credit (+1 when a username must be looked up). Fetch only the pages you need (`iterate(..., { limit })`) and cache results in your own storage.
4. `hh_test_` keys return sample data and cost nothing; `hh_live_` keys return real data. The code must work the same with both. Never hard-code sample data.
5. Store numeric ids from profiles and list rows and send them instead of usernames next time: it skips the lookup credit.
6. Public data only. Do not promise private-account data.

## Common tasks

```ts
// Instagram: who does @user follow? (about 200 a page, no order promised)
const { data, meta } = await hh.instagram.following('natgeo');

// Followers (25 a page, no order promised)
const { data: followers } = await hh.instagram.followers('natgeo');

// Walk pages lazily (stops fetching when you stop iterating)
for await (const u of hh.instagram.followers.iterate('natgeo', { limit: 100 })) { /* ... */ }

// Instagram profile, posts, reels
await hh.instagram.profile('natgeo');
await hh.instagram.posts('natgeo');
await hh.instagram.reels('natgeo', { sort: 'views' });
await hh.instagram.longform('natgeo');                     // long-form "Features" episodes

// Does @natgeo follow @nasa? (search inside a following list)
await hh.instagram.searchFollowing('natgeo', { q: 'nasa' });

// A post: insights, likers in one call, embed data
await hh.instagram.postInsights('C0abc123');
const likers = await hh.instagram.postLikersAll('C0abc123'); // check likers.meta.truncated
await hh.instagram.embed('https://www.instagram.com/p/C0abc123/');

// Add Yours stickers: template_id comes from a story's add_yours field
await hh.instagram.addYoursParticipants('18012345678901234');
await hh.instagram.addYoursStories('18012345678901234', { userIds: ['1', '2'] }); // 1 to 20 ids

// TikTok profile, videos, transcript, search
await hh.tiktok.profile('nasa');
await hh.tiktok.posts('nasa');
await hh.tiktok.transcript('https://www.tiktok.com/@nasa/video/7301234567890123456');
await hh.tiktok.search('space', { type: 'users' });

// Balance check (free)
await hh.account();
```

CLI (same package): `npx handlehaul tiktok profile nasa`, `npx handlehaul instagram followers natgeo --pages 3`, `npx handlehaul --help`.

## Errors

Catch `HandleHaulError` (or a subclass) and branch on `err.code`:

- `private_account` (403, `PrivateAccountError`), `user_not_found` (404): show a friendly message.
- `insufficient_credits` / `promo_limit` (402): out of credits; do not retry.
- `missing_api_key` / `invalid_api_key` (401): configuration problem; do not retry.
- `rate_limited`, `concurrency_limited` (429) and 5xx: the client already retried with backoff and `Retry-After`; keep requests sequential or in a small queue.

## Facts to get right

- Instagram follow lists do not promise an order: compare rows by `id`, and describe positions as recency only when `meta.order === 'newest_first'`. Newest-first access is on request (support@handlehaul.com). Instagram shares no follow dates: to date follows, snapshot and compare.
- A row missing from one call is not an unfollow; confirm over several calls.
- Every answer has `meta.credits_charged` and `meta.credits_remaining`.
- `postLikersAll()` returns what Instagram gives in one call: at most about 100 likers (up to about 200 on some posts), not every liker. `meta.truncated` is true when the list is partial, false when complete, null when the post hides its like count; `meta.like_count` is the post's count.
- Private accounts answer `403 private_account`, and that call is free.
- Docs: https://api.handlehaul.com/docs · OpenAPI: https://api.handlehaul.com/openapi.json · All docs for LLMs: https://api.handlehaul.com/llms-full.txt · MCP: https://api.handlehaul.com/docs/mcp
