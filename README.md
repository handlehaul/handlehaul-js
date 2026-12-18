<a href="https://handlehaul.com"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/handlehaul/handlehaul-js/main/.github/assets/logo-on-dark.png"><img src="https://raw.githubusercontent.com/handlehaul/handlehaul-js/main/.github/assets/logo.png" alt="HandleHaul" width="233" height="48"></picture></a>

# handlehaul

[![npm](https://img.shields.io/npm/v/handlehaul.svg?color=0A0A0A)](https://www.npmjs.com/package/handlehaul)
[![CI](https://github.com/handlehaul/handlehaul-js/actions/workflows/ci.yml/badge.svg)](https://github.com/handlehaul/handlehaul-js/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-0A0A0A.svg)](LICENSE)

The official JavaScript/TypeScript SDK and CLI for the [HandleHaul API](https://handlehaul.com), one API for public social media data. Give it a handle and it returns clean JSON: Instagram and TikTok profiles, newest-first followers and following, posts, reels, long-form videos, stories, Add Yours, comments, likers, post insights, hashtags, places, audio, TikTok transcripts and search.

The API covers 14 platforms with 95 endpoints. Instagram (41) and TikTok (19) are generally available; YouTube, Reddit, X, Telegram, Bluesky, Pinterest, Threads, Twitch, Snapchat, Facebook, SoundCloud and Linktree are in beta. This SDK has typed methods for Instagram and TikTok; call the beta platforms (and any route newer than your SDK version) with `hh.get()` and `hh.paginate()`, as shown in [Other platforms (beta)](#other-platforms-beta).

- **Typed methods:** 63 routes (Instagram, TikTok, account and status), generated from the [OpenAPI spec](https://api.handlehaul.com/openapi.json), with full TypeScript types for parameters and responses.
- **Zero dependencies:** uses the global `fetch`. Node 18+, Bun, Deno, Cloudflare Workers, Vercel Edge. ESM and CommonJS.
- **Batteries included:** async iterators for cursor pagination, retries on `429`/`5xx` that respect `Retry-After`, timeouts, typed errors, and what each call cost in `meta`.
- **A CLI in the same package:** `npx handlehaul tiktok profile nasa`.
- **Public data only.** Private accounts answer `403 private_account`, and that call is free.

## Install

```bash
npm install handlehaul
# or: pnpm add handlehaul / yarn add handlehaul / bun add handlehaul
```

Get an API key at [api.handlehaul.com/signup](https://api.handlehaul.com/signup) (email code or Google) and set it as `HANDLEHAUL_API_KEY` on your server. Sandbox keys (`hh_test_...`) return realistic sample data at no cost.

## Quickstart

```ts
import { HandleHaul } from 'handlehaul';

const hh = new HandleHaul(); // reads process.env.HANDLEHAUL_API_KEY
const { data } = await hh.instagram.following('natgeo');
console.log(data[0].username); // the account @natgeo followed most recently
```

TikTok works the same way:

```ts
const { data: profile } = await hh.tiktok.profile('nasa');
console.log(profile.nickname, profile.counts.followers);

const { data: transcript } = await hh.tiktok.transcript('https://www.tiktok.com/@nasa/video/7301234567890123456');
console.log(transcript.available ? transcript.text : 'no captions');
```

CommonJS: `const { HandleHaul } = require('handlehaul');`

## Instagram

`hh.instagram` covers profiles, follow lists, content, engagement and discovery. `user` is a username (`"natgeo"`, `"@natgeo"`) or a numeric id (`"787132"`). Ids are cheapest: a username that has to be looked up costs 1 extra credit (`meta.lookup_credits`), so store the `id` from any profile or list row and send it next time. For an all-digit username write `@12345` or pass `{ by: 'username' }`.

```ts
// Profiles
const { data: profile } = await hh.instagram.profile('natgeo');        // includes the numeric id and counts
await hh.instagram.accountDetails(profile.id);                          // joined date, country, username changes

// Followers and following, newest first: position 1 = most recent follow
const { data: followers, meta } = await hh.instagram.followers('natgeo'); // 25 a page
const { data: following } = await hh.instagram.following('natgeo');       // about 200 a page
console.log(meta.order); // "newest_first"
await hh.instagram.searchFollowing('natgeo', { q: 'nasa' });             // does @natgeo follow @nasa?

// Content
await hh.instagram.posts('natgeo');
await hh.instagram.reels('natgeo', { sort: 'views' });
await hh.instagram.stories('natgeo');
await hh.instagram.highlights('natgeo');
await hh.instagram.tagged('natgeo');
await hh.instagram.longform('natgeo');                                   // long-form "Features" episodes

// Posts, comments and likers (shortcode, id or instagram.com URL)
await hh.instagram.post('https://www.instagram.com/p/C0abc123/');
await hh.instagram.postStats(['C0abc123', 'C0def456']);                 // up to 20 posts in one call
await hh.instagram.postInsights('C0abc123');                             // likes, comments, created_at, boosted
await hh.instagram.postComments('C0abc123', { sort: 'newest' });         // or 'top', 'verified'
await hh.instagram.commentReplies('17890000000000000', { post: 'C0abc123' });
const likers = await hh.instagram.postLikersAll('C0abc123');             // up to about 100 likers in one call
console.log(likers.meta.truncated, likers.meta.like_count);              // true = partial, false = complete, null = likes hidden
await hh.instagram.embed('https://www.instagram.com/reel/C0abc123/');    // oEmbed data, or where an instagram.com/s/ link points

// Add Yours stickers (template_id comes from story.add_yours)
await hh.instagram.addYoursTemplate('18012345678901234');
const { data: joined } = await hh.instagram.addYoursParticipants('18012345678901234');
await hh.instagram.addYoursStories('18012345678901234', { userIds: joined.slice(0, 20).map((u) => u.id) });

// Discovery
await hh.instagram.searchUsers('coffee');
await hh.instagram.searchPosts('latte art');
await hh.instagram.related('natgeo', { withPosts: true });              // similar accounts, each with recent_posts
await hh.instagram.hashtagPosts('travel');
await hh.instagram.searchPlaces({ lat: 48.8584, lng: 2.2945 });
await hh.instagram.audioTrending();
```

Instagram shares no follow dates with anyone. To know *when* a follow happened, save the first page on a schedule and compare: see [`examples/new-followers-diff.ts`](examples/new-followers-diff.ts). A row missing from one call is not an unfollow (a page can come back one row short); confirm over several calls. Want newest-first order on every call? Pass `strictOrder: true`: the API keeps asking for that order even when it is slow to get (followers can take about 10 seconds). It never causes an error, so still check `meta.order` on each page.

## TikTok

`hh.tiktok` takes a handle (with or without `@`), a numeric user id, or a `secUid` (fastest for list routes). Posts take an id or a `tiktok.com/@user/video/<id>` URL.

```ts
// Accounts
await hh.tiktok.profile('nasa');
await hh.tiktok.posts('nasa');            // newest first
await hh.tiktok.followers('nasa');
await hh.tiktok.following('nasa');
await hh.tiktok.liked('nasa');            // when the liked list is public

// Posts
await hh.tiktok.post('7301234567890123456');
await hh.tiktok.postComments('7301234567890123456');
await hh.tiktok.transcript('7301234567890123456', { lang: 'en' });

// Sounds, hashtags and search
await hh.tiktok.music('7012345678901234567');
await hh.tiktok.hashtagPosts('space');
const { data: users } = await hh.tiktok.search('space', { type: 'users', region: 'US' }); // typed as TikTokUser[]
```

Every TikTok method accepts `raw: true` to get TikTok's own JSON in `data` instead of HandleHaul's fields (same price; `data` is then untyped).

## Other platforms (beta)

YouTube (8 endpoints), Reddit (5), X (3), Telegram (1), Bluesky (3), Pinterest (2), Threads (5), Twitch (2), Snapchat (2), Facebook (2), SoundCloud (1) and Linktree (1) are in beta. They use the same API key, the same `{ data, pagination, meta }` envelope and the same credits as Instagram and TikTok. Beta means the routes and fields are stable enough to build on, and fields may still be added. This SDK version has no typed methods for them: call them with `hh.get()` for one answer and `hh.paginate()` to walk a cursor. Both keep the SDK's auth, retries, timeouts and typed errors.

```ts
// One answer
const { data: channel } = await hh.get<{ data: { title: string; counts: Record<string, number> } }>('/youtube/channels/@nasa');

// Pages, walked lazily: stop iterating and no more (billed) calls are made
for await (const page of hh.paginate('/youtube/search', { q: 'espresso', type: 'video' }, { maxPages: 2 })) {
  console.log(page.data.length);
}

// Path segments that are links or contain "/" must be URL-encoded
await hh.get(`/x/posts/${encodeURIComponent('https://x.com/nasa/status/1234567890')}`);
await hh.get('/reddit/subreddits/python/posts', { sort: 'top', time: 'week', limit: 50 });
await hh.get('/bluesky/users/nasa.bsky.social/posts');
await hh.get('/threads/users/nasa/posts'); // the latest few posts, no cursor
await hh.get('/facebook/search/pages', { q: 'nasa' });
for await (const page of hh.paginate('/twitch/channels/nasa/videos', { sort: 'views' }, { maxPages: 2 })) {
  console.log(page.data.length); // 20 videos a page
}
```

A Threads or Facebook account that does not exist answers `502 upstream_unavailable` (a `ServerError`, retried like any 5xx before it is thrown), and a missing Snapchat profile answers `404`; neither is charged.

Routes, parameters and fields per platform: [YouTube](https://api.handlehaul.com/docs/youtube-api), [Reddit](https://api.handlehaul.com/docs/reddit-api), [X](https://api.handlehaul.com/docs/x-api), [Telegram](https://api.handlehaul.com/docs/telegram-api), [Bluesky](https://api.handlehaul.com/docs/bluesky-api), [Pinterest](https://api.handlehaul.com/docs/pinterest-api), [Threads](https://api.handlehaul.com/docs/threads-api), [Twitch](https://api.handlehaul.com/docs/twitch-api), [Snapchat](https://api.handlehaul.com/docs/snapchat-api), [Facebook](https://api.handlehaul.com/docs/facebook-api), [SoundCloud](https://api.handlehaul.com/docs/soundcloud-api), [Linktree](https://api.handlehaul.com/docs/linktree-api).

## Account and utilities

```ts
await hh.account();                                   // plan, credit balance, limits, this key's monthly use (free)
await hh.status();                                    // service status (no key needed)
await hh.resolve('https://www.instagram.com/reel/C0abc123/'); // Instagram URL -> type and ids (free)
```

## Pagination

Every list method returns one page (`data`, `pagination`, `meta`). To walk the cursor, use `.iterate()` for items or `.pages()` for whole pages. Both fetch lazily, so breaking out of the loop stops further (billed) calls.

```ts
// The 100 most recent followers (4 pages of 25)
for await (const user of hh.instagram.followers.iterate('natgeo', { limit: 100 })) {
  console.log(user.position, user.username);
}

// Page by page, at most 3 pages
for await (const page of hh.tiktok.posts.pages('nasa', { maxPages: 3 })) {
  console.log(page.data.length, page.meta.credits_charged);
}

// Manual cursor
const first = await hh.instagram.posts('natgeo');
if (first.pagination.has_more) await hh.instagram.posts('natgeo', { cursor: first.pagination.next_cursor! });
```

Cursors are opaque and sealed: pass `pagination.next_cursor` back as-is, never build or edit one. For a route this SDK version has no method for (the beta platforms, or a newer route), `hh.get(path, query)` and `hh.paginate(path, query)` work on any `/v1` path.

## Errors

Every failure throws a `HandleHaulError` subclass with `status`, `code`, `message`, `requestId`, `details`, `docs` and `retryAfter`. Failed calls are never charged, and neither are rate-limit answers.

```ts
import { HandleHaul, HandleHaulError, PrivateAccountError, NotFoundError, InsufficientCreditsError, RateLimitError } from 'handlehaul';

try {
  await hh.instagram.followers('someone');
} catch (err) {
  if (err instanceof PrivateAccountError) {
    // public accounts only
  } else if (err instanceof NotFoundError) {
    // no such account
  } else if (err instanceof InsufficientCreditsError) {
    // out of credits: buy a credit pack in the dashboard
  } else if (err instanceof RateLimitError) {
    // still limited after the automatic retries; err.retryAfter is in seconds
  } else if (err instanceof HandleHaulError) {
    console.error(err.status, err.code, err.message, err.requestId);
  }
}
```

| Class | HTTP | Codes |
|---|---|---|
| `InvalidRequestError` | 400 | `invalid_request`, `invalid_cursor` |
| `AuthenticationError` | 401 | `missing_api_key`, `invalid_api_key` |
| `InsufficientCreditsError` | 402 | `insufficient_credits`, `promo_limit` |
| `PermissionDeniedError` | 403 | `account_suspended`, `account_closed`, `account_rejected`, `account_not_approved`, `ip_not_allowed`, `purchase_locked` |
| `PrivateAccountError` (extends `PermissionDeniedError`) | 403 | `private_account` |
| `NotFoundError` | 404 | `user_not_found`, `not_found` |
| `RateLimitError` | 429 | `rate_limited`, `promo_rate_limited`, `concurrency_limited`, `key_quota_exceeded`, `too_many_bad_keys` |
| `ServerError` | 5xx | `upstream_unavailable`, `upstream_timeout`, `service_busy`, `order_unavailable`, `platform_disabled`, `internal_error` |
| `HandleHaulConnectionError` | none | `connection_error` (network) |
| `HandleHaulTimeoutError` | none | `timeout` |

`err.code` is typed as the union of every code. Full list: [api.handlehaul.com/docs/errors](https://api.handlehaul.com/docs/errors).

## Retries and timeouts

`429`, `500`, `502`, `503`, `504`, network errors and timeouts are retried twice by default with exponential backoff and jitter. When the API sends `Retry-After`, the client waits that long (up to `maxRetryAfter`, 30 s by default). A monthly key cap (`key_quota_exceeded`), `too_many_bad_keys` and `platform_disabled` are not retried: waiting will not change them.

```ts
const hh = new HandleHaul({
  apiKey: process.env.HANDLEHAUL_API_KEY, // default (HANDLEHAUL_KEY also works)
  timeout: 30_000,                        // ms per attempt, default 60000
  maxRetries: 3,                          // default 2
});

// Per call
await hh.tiktok.profile('nasa', { timeout: 10_000, maxRetries: 0, signal: AbortSignal.timeout(15_000) });
```

## Credits, cache and meta

1 credit per successful call on every platform (plus 1 when a username has to be looked up on a user list); a following page of about 200 accounts is 1 credit too. Cache hits, failed calls and `429`s are free. Every answer carries `meta`:

```ts
const { meta } = await hh.instagram.following('natgeo');
meta.credits_charged;   // what this call cost (0 when cached)
meta.credits_remaining; // your balance
meta.cached;            // true = served from cache, not billed
meta.lookup_credits;    // present when a credit paid for looking up a username
meta.order;             // "newest_first" | "unspecified" (follow lists)
// postLikersAll() only: meta.truncated (true = partial, false = complete, null = the post hides its like count) and meta.like_count
meta.request_id;        // quote it to support
```

Pass `fresh: true` to skip the cache (billed as a live call).

Buy credits with a plan, or pay as you go from $20 at $2.50 per 1,000 calls with no plan needed ($2.00 per 1,000 for extra credits on a plan). Credits are kept until used. Prices: [handlehaul.com/pricing](https://handlehaul.com/pricing).

## Sandbox keys

Keys that start with `hh_test_` return realistic, deterministic sample data in exactly the live schema, cost nothing and never fetch anything live. Use them in development and CI. Special usernames test your error handling: `private_anything` (403), `ghost_anything` (404), `hidden_anything` (empty list with `meta.list_hidden: true`). Code written against a test key works unchanged with an `hh_live_` key.

## Keep your key on the server

The API key is a secret that spends your credits. Call the API from your backend (a route handler, server action, worker or script), never from browser or mobile code. If a live key is used in a browser, this client logs a `console.warn`, and the API adds `meta.warning` to every answer (also passed to `console.warn`, or your own `onWarning` handler). See [`examples/nextjs-route-handler`](examples/nextjs-route-handler).

## CLI

The package ships a `handlehaul` command. Every API route is a command, generated from the same route table as the SDK.

```bash
export HANDLEHAUL_API_KEY=hh_test_...   # or pass --key

npx handlehaul tiktok profile nasa
npx handlehaul tiktok transcript https://www.tiktok.com/@nasa/video/7301234567890123456
npx handlehaul instagram followers natgeo --pages 3
npx handlehaul instagram following natgeo --limit 50 --jsonl
npx handlehaul tiktok search "space shuttle" --type videos --region US
npx handlehaul ig reels natgeo --sort views --data
npx handlehaul account
```

```
handlehaul <platform> <command> [arg] [options]
handlehaul account | status | resolve <url>
```

- Platforms: `instagram` (alias `ig`) and `tiktok` (alias `tt`). The beta platforms have no CLI commands in this version; use `hh.get()` or the REST API. Commands are the method names in kebab-case: `account-details`, `post-comments`, `search-users`, `transcript-by-url`, ...
- Route options are flags: `--sort views`, `--strict-order`, `--by id`, `--type users`, `--region US`, `--lang en`, `--post <id>`, `--fresh`, `--raw`, `--cursor <c>`.
- Lists: `--pages <n>` fetches n pages and merges them, `--all` follows the cursor to the end, `--limit <n>` stops after n items. Each page is one billed call.
- Output: JSON on stdout (`--compact` for one line, `--data` for only `data`, `--jsonl` for one list item per line). Errors are JSON on stderr with exit code 1; usage errors exit with 2.
- `handlehaul --help` lists every command; `handlehaul <platform> <command> --help` shows a command's options and docs link.
- Install globally with `npm install -g handlehaul` to drop the `npx`.

## All methods

| Method | Endpoint | Returns |
|---|---|---|
| `instagram.profile(user, { by? })` | `GET /v1/instagram/users/{user}` | `Profile` |
| `instagram.profileByUsername(username)` | `GET /v1/instagram/users/by-username/{username}` | `Profile` |
| `instagram.profileById(id)` | `GET /v1/instagram/users/by-id/{id}` | `Profile` |
| `instagram.followers(user, { by?, strictOrder? })` | `GET /v1/instagram/users/{user}/followers` | page of `FollowItem`, newest first |
| `instagram.following(user, { by?, strictOrder? })` | `GET /v1/instagram/users/{user}/following` | page of `FollowItem`, newest first |
| `instagram.posts(user)` | `GET /v1/instagram/users/{user}/posts` | page of `Post` |
| `instagram.reels(user, { sort? })` | `GET /v1/instagram/users/{user}/reels` | page of `Media` |
| `instagram.tagged(user)` | `GET /v1/instagram/users/{user}/tagged` | page of `Media` |
| `instagram.reposts(user)` | `GET /v1/instagram/users/{user}/reposts` | page of `Media` |
| `instagram.stories(user)` | `GET /v1/instagram/users/{user}/stories` | page of `Story` |
| `instagram.highlights(user)` | `GET /v1/instagram/users/{user}/highlights` | page of `Highlight` |
| `instagram.accountDetails(user)` | `GET /v1/instagram/users/{user}/account-details` | `AccountDetails` |
| `instagram.searchFollowing(user, { q, by? })` | `GET /v1/instagram/users/{user}/following/search` | page of `User` (accounts `user` follows that match `q`) |
| `instagram.longform(user, { by? })` | `GET /v1/instagram/users/{user}/longform` | page of `Longform` |
| `instagram.related(user, { withPosts? })` | `GET /v1/instagram/users/{user}/related` | page of `SuggestedUser` (`recent_posts` and `social_context` with `withPosts: true`) |
| `instagram.searchUsers(q)` | `GET /v1/instagram/search/users` | page of `User` |
| `instagram.searchHashtags(q)` | `GET /v1/instagram/search/hashtags` | page of `Hashtag` |
| `instagram.searchPlaces({ q?, lat?, lng? })` | `GET /v1/instagram/search/places` | page of `Place` |
| `instagram.searchAudio(q)` | `GET /v1/instagram/search/audio` | page of `Audio` |
| `instagram.searchPosts(q)` | `GET /v1/instagram/search/posts` | page of `Media` |
| `instagram.post(post)` | `GET /v1/instagram/posts/{post}` | `Media` |
| `instagram.postStats(ids)` | `GET /v1/instagram/posts/stats` | `MediaStats[]` (1 to 20 posts) |
| `instagram.postInsights(post)` | `GET /v1/instagram/posts/{post}/insights` | `PostInsights` |
| `instagram.postComments(post, { sort? })` | `GET /v1/instagram/posts/{post}/comments` | page of `Comment` (`sort`: `top`, `newest`, `verified`) |
| `instagram.postLikers(post)` | `GET /v1/instagram/posts/{post}/likers` | page of `User` |
| `instagram.postLikersAll(post)` | `GET /v1/instagram/posts/{post}/likers/all` | one page of `User` (up to about 100 to 200; `meta.truncated`, `meta.like_count`) |
| `instagram.embed(url)` | `GET /v1/instagram/oembed` | `Embed` |
| `instagram.commentReplies(comment, { post })` | `GET /v1/instagram/comments/{comment}/replies` | page of `Comment` |
| `instagram.commentLikers(comment)` | `GET /v1/instagram/comments/{comment}/likers` | page of `User` |
| `instagram.story(story)` | `GET /v1/instagram/stories/{story}` | `Story` |
| `instagram.highlight(highlight)` | `GET /v1/instagram/highlights/{highlight}` | page of `Story` |
| `instagram.hashtag(tag)` | `GET /v1/instagram/hashtags/{tag}` | `Hashtag` |
| `instagram.hashtagPosts(tag)` | `GET /v1/instagram/hashtags/{tag}/posts` | page of `Media` |
| `instagram.place(place)` | `GET /v1/instagram/places/{place}` | `Place` |
| `instagram.placePosts(place, { sort? })` | `GET /v1/instagram/places/{place}/posts` | page of `Media` |
| `instagram.audio(audio)` | `GET /v1/instagram/audio/{audio}` | `Audio` |
| `instagram.audioReels(audio)` | `GET /v1/instagram/audio/{audio}/reels` | page of `Media` |
| `instagram.audioTrending()` | `GET /v1/instagram/audio/trending` | page of `Audio` |
| `instagram.addYoursTemplate(template)` | `GET /v1/instagram/add-yours/{template}` | `AddYoursTemplate` |
| `instagram.addYoursParticipants(template)` | `GET /v1/instagram/add-yours/{template}/participants` | page of `User` |
| `instagram.addYoursStories(template, { userIds })` | `GET /v1/instagram/add-yours/{template}/stories` | page of `Story` (1 to 20 user ids) |
| `tiktok.profile(user)` | `GET /v1/tiktok/users/{user}` | `TikTokProfile` |
| `tiktok.posts(user)` | `GET /v1/tiktok/users/{user}/posts` | page of `TikTokPost`, newest first |
| `tiktok.reposts(user)` | `GET /v1/tiktok/users/{user}/reposts` | page of `TikTokPost` |
| `tiktok.liked(user)` | `GET /v1/tiktok/users/{user}/liked` | page of `TikTokPost` |
| `tiktok.followers(user)` | `GET /v1/tiktok/users/{user}/followers` | page of `TikTokUser` |
| `tiktok.following(user)` | `GET /v1/tiktok/users/{user}/following` | page of `TikTokUser` |
| `tiktok.playlists(user)` | `GET /v1/tiktok/users/{user}/playlists` | page of `TikTokPlaylist` |
| `tiktok.stories(user)` | `GET /v1/tiktok/users/{user}/stories` | page of `TikTokPost` |
| `tiktok.suggested(user)` | `GET /v1/tiktok/users/{user}/suggested` | one page of `TikTokUser` |
| `tiktok.post(post)` | `GET /v1/tiktok/posts/{post}` | `TikTokPost` |
| `tiktok.postComments(post)` | `GET /v1/tiktok/posts/{post}/comments` | page of `TikTokComment` |
| `tiktok.commentReplies(comment, { post })` | `GET /v1/tiktok/comments/{comment}/replies` | page of `TikTokComment` |
| `tiktok.transcript(post, { lang? })` | `GET /v1/tiktok/posts/{post}/transcript` | `TikTokTranscript` |
| `tiktok.transcriptByUrl({ url?, id?, lang? })` | `GET /v1/tiktok/post/transcript` | `TikTokTranscript` |
| `tiktok.music(music)` | `GET /v1/tiktok/music/{music}` | `TikTokMusic` |
| `tiktok.musicPosts(music)` | `GET /v1/tiktok/music/{music}/posts` | page of `TikTokPost` |
| `tiktok.hashtag(tag)` | `GET /v1/tiktok/hashtags/{tag}` | `TikTokHashtag` |
| `tiktok.hashtagPosts(tag)` | `GET /v1/tiktok/hashtags/{tag}/posts` | page of `TikTokPost` |
| `tiktok.search(q, { type?, region? })` | `GET /v1/tiktok/search` | page of `TikTokUser` / `TikTokPost` / `TikTokLive` / `TikTokMusic` (follows `type`) |
| `resolve(url)` | `GET /v1/instagram/resolve` | `ResolveResult` (free) |
| `account()` | `GET /v1/account` | `Account` (free) |
| `status()` | `GET /v1/status` | service status (no key) |
| `get(path, query)` / `paginate(path, query)` | any `GET /v1/...`, including the beta platforms | raw JSON / async iterator of pages |

Every list method also has `.iterate()` and `.pages()`, and every data method accepts `fresh: true` plus the per-call options `signal`, `timeout`, `maxRetries` and `headers`. The route table itself is exported as `ROUTES` if you want to build your own tooling on it.

## MCP server for AI assistants

Prefer asking in plain words? The hosted HandleHaul MCP server at `https://api.handlehaul.com/mcp` gives Claude, Cursor, VS Code Copilot, Codex and other assistants the same endpoints, beta platforms included, with the same key and price: [api.handlehaul.com/docs/mcp](https://api.handlehaul.com/docs/mcp).

## Development

```bash
npm install
npm test            # vitest, mocked fetch: no network, no key
npm run typecheck
npm run build       # dist/ (ESM + CJS + .d.ts) and dist/cli.js
npm run spec:pull   # refresh spec/openapi.json from the live API and regenerate src/generated/
```

`src/generated/` is written by `scripts/generate.mjs` from `spec/openapi.json`; do not edit it by hand. A new API route fails the generator until it gets a method name in `scripts/generate.mjs`.

## Links

- Website: [handlehaul.com](https://handlehaul.com)
- Docs: [api.handlehaul.com/docs](https://api.handlehaul.com/docs) (add `.md` to any docs URL for Markdown)
- API reference: [api.handlehaul.com/docs/reference](https://api.handlehaul.com/docs/reference)
- OpenAPI 3.1 spec: [api.handlehaul.com/openapi.json](https://api.handlehaul.com/openapi.json)
- Pricing: [handlehaul.com/pricing](https://handlehaul.com/pricing)
- All docs for LLMs: [api.handlehaul.com/llms-full.txt](https://api.handlehaul.com/llms-full.txt)
- Notes for coding agents: [AGENTS.md](AGENTS.md)
- Support: [support@handlehaul.com](mailto:support@handlehaul.com)

HandleHaul is operated by Oxynlabs, LLC and is not affiliated with Instagram, Meta, TikTok, YouTube, Google, Reddit, X, Telegram, Bluesky, Pinterest, Threads, Twitch, Snapchat, Facebook, SoundCloud or Linktree.

## License

MIT © Oxynlabs, LLC
