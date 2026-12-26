# Changelog

All notable changes to this package are documented here. This project follows [Semantic Versioning](https://semver.org/).

## Unreleased

- Pricing notes updated: a page of Instagram followers or following costs 2 credits. Accounts that paid before December 26, 2026 keep 1.
- `plan` on the account answer can be `business`.

## 0.3.0 (2026-12-26)

Typed methods for all 14 platforms. Nothing was removed or renamed.

- New: `hh.youtube`, `hh.reddit`, `hh.x`, `hh.telegram`, `hh.bluesky`, `hh.pinterest`, `hh.threads`, `hh.twitch`, `hh.snapchat`, `hh.facebook`, `hh.soundcloud` and `hh.linktree` (beta), with types for every answer. The client covers all 98 routes of the API. See [api.md](api.md).
- New CLI commands for the same platforms, for example `npx handlehaul youtube transcript <video>`. Short names: `yt` and `twitter`.
- Errors have `docUrl`, `retryable`, `param` and `allowed` when the API sends them. `retryable: false` stops the automatic retries.
- A 502, 503 or 504 without a JSON body throws a `ServerError` with a clear message and the code `upstream_unavailable`, `service_busy` or `upstream_timeout`. Before, the code was `internal_error`.
- Paging stops when a page returns the cursor it was asked for. `meta.truncated` is typed on every list, and the CLI reports it.
- New exports: `PLATFORMS` and the platform classes. `ROUTES` rows have `beta`.
- New error codes in `ErrorCode`: `post_not_found`, `item_not_found`, `transcript_not_found`, `video_unavailable` and `geo_restricted`.
- `Status.sources` is deprecated.
- Shorter README. Samples no longer use ids that do not exist.

## 0.2.2 (2026-12-23)

- Docs only, no code changes: Instagram followers and following no longer promise an order. Compare rows by `id`; `meta.order` says what order each page came in, and newest-first access is on request ([contact us](https://handlehaul.com/contact)). `strictOrder` keeps working.
- The new-followers example now compares the whole list by `id`.
- Pricing notes updated: 1 credit per successful call, prepaid credits last 6 months from purchase, unused plan credits roll over one month.

## 0.2.1 (2026-12-18)

- Docs only, no code changes: README, AGENTS.md, llms.txt and the package description now cover 14 platforms and 95 endpoints. The 6 new beta platforms, Threads (5 endpoints), Twitch (2), Snapchat (2), Facebook (2), SoundCloud (1) and Linktree (1), have no typed methods: call them with `hh.get()` / `hh.paginate()` like the other beta platforms. README links each platform's docs page and updates the not-affiliated line.

## 0.2.0 (2026-12-17)

Nine new Instagram methods; the client now covers all 63 Instagram, TikTok and account routes of the HandleHaul API v1 (41 Instagram, 19 TikTok, 3 account and utility).

- `instagram.searchFollowing(user, { q })`: search inside the accounts a user follows (does A follow B?).
- `instagram.postLikersAll(post)`: a post's likers in one call. Instagram returns at most about 100 (up to about 200 on some posts), so this is not every liker: `meta.truncated` is true when the list is partial, false when it is complete, null when the post hides its like count, and `meta.like_count` is the post's count.
- `instagram.searchPosts(q)`: posts and reels for a keyword.
- `instagram.embed(url)`: oEmbed data for a post or reel URL, or what an instagram.com/s/ share link points to.
- `instagram.longform(user)`: an account's long-form videos (the profile's Features episodes), typed `Longform`.
- `instagram.postInsights(post)`: likes, comments, type, creation time and whether the post ran as a boosted ad, typed `PostInsights`.
- `instagram.addYoursTemplate(template)`, `instagram.addYoursParticipants(template)` and `instagram.addYoursStories(template, { userIds })` (1 to 20 ids, a string or an array) for Add Yours stickers. Stories carry `add_yours.template_id` when they have one.
- `instagram.related(user, { withPosts: true })`: up to 30 similar accounts, each with `recent_posts` and `social_context` (same price). Rows are typed `SuggestedUser`.
- `instagram.postComments(post, { sort: 'verified' })`.
- `strictOrder: true` on followers and following no longer answers `order_unavailable`: it asks for newest-first order even when that is slow. Check `meta.order`.
- `Account.plan` is `payg`, `starter`, `growth` or `pro`.
- The beta platforms (YouTube, Reddit, X, Telegram, Bluesky, Pinterest) have no typed methods yet: reach them with `hh.get()` / `hh.paginate()`. The generator skips their routes and schemas, so pulling a newer spec does not break.
- The live-key-in-a-browser warning now also fires for `hh_live_` keys (HandleHaul's key prefix); older `kd_live_` keys still trigger it.
- README, AGENTS.md and llms.txt: the API now covers 8 platforms. Instagram and TikTok keep their typed methods; YouTube, Reddit, X, Telegram, Bluesky and Pinterest (beta) are called with `hh.get()` / `hh.paginate()`. Sandbox keys are `hh_test_`, and pricing points to handlehaul.com/pricing.
- Every successful call costs 1 credit (+1 when a username must be looked up on a user list); `hh_test_` keys return sample data for free; private accounts answer `403 private_account` (free).

## 0.1.1 (2026-12-02)

- Instagram methods now call the platform-prefixed paths `/v1/instagram/...` (for example `/v1/instagram/users/{user}/followers`), matching `/v1/tiktok/...`. Method names are unchanged, and the old unprefixed paths keep working on the API.

## 0.1.0 (2026-12-01)

First release.

- `HandleHaul` client for all 54 HandleHaul API v1 routes, generated from the OpenAPI spec: `hh.instagram.*` (32 routes: profiles, newest-first followers and following, posts, reels, tagged, reposts, stories, highlights, account details, related accounts, posts and post stats, comments, replies, likers, hashtags, places, audio, search), `hh.tiktok.*` (19 routes: profiles, posts, reposts, liked, followers, following, playlists, stories, suggested, posts, comments, replies, transcripts, sounds, hashtags, search), and `account()`, `status()`, `resolve()`.
- Typed parameters and responses for every route; `tiktok.search()` rows follow the `type` option.
- `.iterate()` and `.pages()` on every cursor list (lazy async iterators with `limit` and `maxPages`), plus `get()` and `paginate()` for any `/v1` path.
- Typed errors (`HandleHaulError` and subclasses, including `PrivateAccountError`) with `status`, `code`, `requestId`, `retryAfter`, `docs`.
- Retries with exponential backoff and jitter on 429/5xx/network errors, honouring `Retry-After`; no retry on monthly key caps, bad-key lockouts or disabled platforms.
- Per-client and per-call `timeout`, `maxRetries`, `signal` and headers; `meta.warning` and live-key-in-browser warnings.
- `handlehaul` CLI with a command for every route, `--pages`, `--all`, `--limit`, `--jsonl`, `--data` and generated `--help`.
- ESM + CommonJS builds with TypeScript declarations, zero runtime dependencies, Node 18+.
