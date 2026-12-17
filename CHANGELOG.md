# Changelog

All notable changes to this package are documented here. This project follows [Semantic Versioning](https://semver.org/).

## Unreleased

- The live-key-in-a-browser warning now also fires for `hh_live_` keys (HandleHaul's key prefix); older `kd_live_` keys still trigger it.
- README, AGENTS.md and llms.txt: the API now covers 8 platforms. Instagram and TikTok keep their typed methods; YouTube, Reddit, X, Telegram, Bluesky and Pinterest (beta) are called with `hh.get()` / `hh.paginate()`. Sandbox keys are `hh_test_`, and pricing points to handlehaul.com/pricing.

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
