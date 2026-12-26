<a href="https://handlehaul.com"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/handlehaul/handlehaul-js/main/.github/assets/logo-on-dark.png"><img src="https://raw.githubusercontent.com/handlehaul/handlehaul-js/main/.github/assets/logo.png" alt="HandleHaul" width="233" height="48"></picture></a>

The official JavaScript and TypeScript SDK and CLI for the [HandleHaul API](https://handlehaul.com): public social media data as JSON, from 14 platforms.

```bash
npm install handlehaul
```

```ts
import { HandleHaul } from 'handlehaul';

const hh = new HandleHaul(); // reads HANDLEHAUL_API_KEY
const { data } = await hh.instagram.profile('natgeo');
console.log(data.username, data.counts);
// natgeo { followers: 34026, following: 426, posts: 56 }  (sample data, from a test key)
```

Every method returns the JSON the API sends: `data`, `meta`, and `pagination` on lists.

```json
{
  "data": { "id": "87873026", "username": "natgeo", "is_private": false, "counts": { "followers": 34026, "following": 426, "posts": 56 } },
  "meta": { "request_id": "req_...", "credits_charged": 0 }
}
```

(Shortened. The types list every field.) It has no dependencies and runs on Node 18+, Bun, Deno, Cloudflare Workers and Vercel Edge, as ESM or CommonJS.

## API key

Create a key at [api.handlehaul.com/signup](https://api.handlehaul.com/signup) and set it as `HANDLEHAUL_API_KEY`, or pass it: `new HandleHaul({ apiKey })`.

The key spends your credits, so keep it on your server. Never put it in browser or mobile code. [`examples/nextjs-route-handler`](examples/nextjs-route-handler) shows a safe route for a web app.

## Errors

A failed call throws a `HandleHaulError`. Failed calls are free.

```ts
import { HandleHaulError, NotFoundError, PrivateAccountError } from 'handlehaul';

try {
  await hh.instagram.followers('someone');
} catch (err) {
  if (err instanceof PrivateAccountError) console.log('This account is private.');
  else if (err instanceof NotFoundError) console.log('No such account.');
  else if (err instanceof HandleHaulError) console.error(err.status, err.code, err.message, err.requestId);
  else throw err;
}
```

| Class | HTTP | What to do |
|---|---|---|
| `InvalidRequestError` | 400 | Fix the request. `err.param` and `err.allowed` name the parameter and its values when the API sends them |
| `AuthenticationError` | 401 | Check the key |
| `InsufficientCreditsError` | 402 | Add credits in the dashboard |
| `PermissionDeniedError` | 403 | Read `err.code`: the account, the key or the item does not allow it |
| `PrivateAccountError` | 403 | Public accounts only. Extends `PermissionDeniedError` |
| `NotFoundError` | 404 | The account, post or item is not there |
| `RateLimitError` | 429 | Slow down. `err.retryAfter` is in seconds |
| `ServerError` | 5xx | Try again later. Also thrown when a 502, 503 or 504 has no JSON body |
| `HandleHaulConnectionError`, `HandleHaulTimeoutError` | none | The network failed, or the call took too long |

Every error has `status`, `code`, `message`, `requestId`, `details` and `docs`. `docUrl`, `retryable`, `param` and `allowed` are set when the API sends them. Branch on `code`, not on `message`: [all codes](https://api.handlehaul.com/docs/errors).

## Retries and timeouts

`429`, `500`, `502`, `503`, `504`, network errors and timeouts are tried again twice, with a growing delay. When the API sends `Retry-After`, the client waits that long. If it asks for more than `maxRetryAfter` (30 seconds), the error is thrown at once. No other 4xx is retried.

```ts
const hh = new HandleHaul({ timeout: 30_000, maxRetries: 3 }); // defaults: 60000 ms, 2
await hh.tiktok.profile('nasa', { timeout: 10_000, maxRetries: 0 }); // for one call
```

Speed limits are per account, shared by all its keys. `await hh.account()` returns yours, with your balance, and is free.

## Paging

A list method returns one page. `.iterate()` walks the rows and `.pages()` walks the pages. Both fetch a page only when you need it, and each page is one billed call.

```ts
for await (const user of hh.instagram.followers.iterate('natgeo', { limit: 100 })) {
  console.log(user.id, user.username);
}

for await (const page of hh.tiktok.posts.pages('nasa', { maxPages: 3 })) {
  console.log(page.data.length, page.meta.credits_charged);
}
```

- A list can end early. `limit` is a maximum, and `meta.truncated` is `true` when the API knows that rows are missing. For totals, read `counts` on the profile.
- Follow lists do not promise an order. Compare rows by `id`. `meta.order` says how each page is sorted.
- To page by hand, send `pagination.next_cursor` back as `cursor`, unchanged.

## Platforms

`hh.instagram`, `hh.tiktok`, and in beta `hh.youtube`, `hh.reddit`, `hh.x`, `hh.telegram`, `hh.bluesky`, `hh.pinterest`, `hh.threads`, `hh.twitch`, `hh.snapchat`, `hh.facebook`, `hh.soundcloud` and `hh.linktree`. Beta platforms may get new fields.

```ts
await hh.youtube.transcript('dQw4w9WgXcQ');
await hh.reddit.subredditPosts('python', { sort: 'top', time: 'week' });
await hh.x.posts('nasa');

const { data: videos } = await hh.tiktok.posts('nasa');
await hh.tiktok.transcript(videos[0].id);
```

[All methods](api.md). For a route that is newer than your SDK version, use `hh.get('/path', query)` and `hh.paginate('/path', query)`.

Accounts can be named by handle or id. On Instagram and TikTok lists, a username we have to look up costs 1 extra credit, so store the `id` and send it next time. `meta.credits_charged` has the cost of every call. [Prices](https://handlehaul.com/pricing).

## CLI

Every method is also a command. Output is JSON.

```bash
npx handlehaul tiktok profile nasa
npx handlehaul youtube transcript dQw4w9WgXcQ
npx handlehaul instagram followers natgeo --pages 3 --jsonl
npx handlehaul --help
```

It reads `HANDLEHAUL_API_KEY` or `--key`. Errors are JSON on stderr with exit code 1, and wrong usage exits with 2.

## Test keys

Keys that start with `hh_test_` return sample data and cost nothing. On Instagram and TikTok, `private_name`, `ghost_name` and `hidden_name` answer like a private account, a missing account and a hidden list.

## Links

- [API docs](https://api.handlehaul.com/docs) and [OpenAPI document](https://api.handlehaul.com/openapi.json)
- [Python SDK](https://github.com/handlehaul/handlehaul-python), [MCP server](https://github.com/handlehaul/handlehaul-mcp) and [agent skill](https://github.com/handlehaul/handlehaul-skill)
- [Examples](examples), [changelog](CHANGELOG.md) and [notes for coding agents](AGENTS.md)
- Support: [support@handlehaul.com](mailto:support@handlehaul.com)

To work on this package: `npm install`, `npm test` (no network, no key), `npm run typecheck`, `npm run build`. `npm run spec:pull` updates the generated code from the live API, and `npm run spec:check` fails when a route is missing.

HandleHaul is operated by Oxynlabs, LLC and is not affiliated with Instagram, Meta, TikTok, YouTube, Google, Reddit, X, Telegram, Bluesky, Pinterest, Threads, Twitch, Snapchat, Facebook, SoundCloud or Linktree.

MIT © Oxynlabs, LLC
