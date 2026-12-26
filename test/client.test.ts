import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';

import {
  AuthenticationError,
  HandleHaul,
  HandleHaulConnectionError,
  HandleHaulError,
  HandleHaulTimeoutError,
  InsufficientCreditsError,
  InvalidRequestError,
  NotFoundError,
  PermissionDeniedError,
  PrivateAccountError,
  RateLimitError,
  ServerError,
} from '../src/index.js';
import type { AddYoursTemplate, FollowItem, Longform, Page, PostInsights, SuggestedUser, TikTokMusic, TikTokPost, TikTokProfile, TikTokUser } from '../src/index.js';
import { errorBody, headersOf, json, meta, mockFetch, page, row } from './helpers.js';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const listOk = () => json({ data: [], pagination: { next_cursor: null, has_more: false }, meta: meta() });

describe('requests', () => {
  it('sends the key in X-Api-Key and builds the URL', async () => {
    const m = mockFetch(json(page(1, 2, null)));
    const hh = new HandleHaul({ apiKey: 'kd_test_abc', fetch: m.fetch });
    const res = await hh.instagram.following('natgeo', { strictOrder: true, by: 'username' });

    expect(m.calls[0].url.toString()).toBe('https://api.handlehaul.com/v1/instagram/users/natgeo/following?by=username&strict_order=true');
    expect(headersOf(m.calls[0])['X-Api-Key']).toBe('kd_test_abc');
    expect(headersOf(m.calls[0])['User-Agent']).toMatch(/^handlehaul-js\//);
    expect(res.data[0].position).toBe(1);
    expect(res.meta.order).toBe('newest_first');
  });

  it('reads HANDLEHAUL_API_KEY, then HANDLEHAUL_KEY, from the environment', async () => {
    vi.stubEnv('HANDLEHAUL_API_KEY', 'kd_test_env');
    const m = mockFetch(json({ data: {}, meta: meta() }));
    await new HandleHaul({ fetch: m.fetch }).account();
    expect(headersOf(m.calls[0])['X-Api-Key']).toBe('kd_test_env');

    vi.stubEnv('HANDLEHAUL_API_KEY', '');
    vi.stubEnv('HANDLEHAUL_KEY', 'kd_test_alias');
    await new HandleHaul({ fetch: m.fetch }).account();
    expect(headersOf(m.calls[1])['X-Api-Key']).toBe('kd_test_alias');
  });

  it('throws AuthenticationError before any call when no key is set', async () => {
    vi.stubEnv('HANDLEHAUL_API_KEY', '');
    vi.stubEnv('HANDLEHAUL_KEY', '');
    const m = mockFetch(json({}));
    const err = await new HandleHaul({ fetch: m.fetch }).tiktok.profile('nasa').catch((e) => e);
    expect(err).toBeInstanceOf(AuthenticationError);
    expect(err.code).toBe('missing_api_key');
    expect(m.calls).toHaveLength(0);
  });

  it('status() needs no key', async () => {
    vi.stubEnv('HANDLEHAUL_API_KEY', '');
    vi.stubEnv('HANDLEHAUL_KEY', '');
    const m = mockFetch(json({ data: { status: 'ok' } }));
    const res = await new HandleHaul({ fetch: m.fetch }).status();
    expect(res.data.status).toBe('ok');
    expect(headersOf(m.calls[0])['X-Api-Key']).toBeUndefined();
  });

  it('maps Instagram methods to paths and query strings', async () => {
    const m = mockFetch(listOk);
    const ig = new HandleHaul({ apiKey: 'kd_test_x', fetch: m.fetch }).instagram;
    await ig.profile('@12345');
    await ig.profileById('528817151', { fresh: true });
    await ig.followers('528817151', { cursor: 'abcdefghijklmnopq' });
    await ig.reels('natgeo', { sort: 'views' });
    await ig.searchUsers('coffee');
    await ig.searchPlaces({ lat: 1.5, lng: 2.5 });
    await ig.post('https://www.instagram.com/p/C0abc123/');
    await ig.postStats(['a1', 'b2']);
    await ig.postComments('C0abc123', { sort: 'newest' });
    await ig.commentReplies('111', { post: 'C0abc123' });
    await ig.hashtag('#space');
    await ig.placePosts('444', { sort: 'recent' });
    await ig.audioTrending();

    expect(m.calls.map((c) => c.url.pathname + c.url.search)).toEqual([
      '/v1/instagram/users/%4012345',
      '/v1/instagram/users/by-id/528817151?fresh=true',
      '/v1/instagram/users/528817151/followers?cursor=abcdefghijklmnopq',
      '/v1/instagram/users/natgeo/reels?sort=views',
      '/v1/instagram/search/users?q=coffee',
      '/v1/instagram/search/places?lat=1.5&lng=2.5',
      '/v1/instagram/posts/https%3A%2F%2Fwww.instagram.com%2Fp%2FC0abc123%2F',
      '/v1/instagram/posts/stats?ids=a1%2Cb2',
      '/v1/instagram/posts/C0abc123/comments?sort=newest',
      '/v1/instagram/comments/111/replies?post=C0abc123',
      '/v1/instagram/hashtags/%23space',
      '/v1/instagram/places/444/posts?sort=recent',
      '/v1/instagram/audio/trending',
    ]);
  });

  it('maps the Instagram search, likers, embed, long-form, insights and Add Yours methods', async () => {
    const m = mockFetch(listOk);
    const ig = new HandleHaul({ apiKey: 'hh_test_x', fetch: m.fetch }).instagram;
    await ig.searchFollowing('natgeo', { q: 'nasa' });
    await ig.postLikersAll('C0abc123');
    await ig.searchPosts('coffee');
    await ig.embed('https://www.instagram.com/p/C0abc123/');
    await ig.longform('787132', { by: 'id' });
    await ig.postInsights('C0abc123', { fresh: true });
    await ig.addYoursTemplate('18000000000000000');
    await ig.addYoursParticipants('18000000000000000', { cursor: 'c2' });
    await ig.addYoursStories('18000000000000000', { userIds: '1,2' });
    await ig.addYoursStories('18000000000000000', { userIds: ['3', '4'] });
    await ig.related('natgeo', { withPosts: true });
    await ig.postComments('C0abc123', { sort: 'verified' });

    expect(m.calls.map((c) => c.url.pathname + c.url.search)).toEqual([
      '/v1/instagram/users/natgeo/following/search?q=nasa',
      '/v1/instagram/posts/C0abc123/likers/all',
      '/v1/instagram/search/posts?q=coffee',
      '/v1/instagram/oembed?url=https%3A%2F%2Fwww.instagram.com%2Fp%2FC0abc123%2F',
      '/v1/instagram/users/787132/longform?by=id',
      '/v1/instagram/posts/C0abc123/insights?fresh=true',
      '/v1/instagram/add-yours/18000000000000000',
      '/v1/instagram/add-yours/18000000000000000/participants?cursor=c2',
      '/v1/instagram/add-yours/18000000000000000/stories?user_ids=1%2C2',
      '/v1/instagram/add-yours/18000000000000000/stories?user_ids=3%2C4',
      '/v1/instagram/users/natgeo/related?with_posts=true',
      '/v1/instagram/posts/C0abc123/comments?sort=verified',
    ]);
  });

  it('likers/all meta carries truncated and like_count', async () => {
    const m = mockFetch(
      json({ data: [row(1)], pagination: { next_cursor: null, has_more: false }, meta: meta({ truncated: true, like_count: 5321 }) }),
    );
    const page = await new HandleHaul({ apiKey: 'hh_test_x', fetch: m.fetch }).instagram.postLikersAll('C0abc123');
    expect(page.meta.truncated).toBe(true);
    expect(page.meta.like_count).toBe(5321);
    expect(page.data[0].username).toBe('user_1');
  });

  it('maps TikTok methods to paths and query strings', async () => {
    const m = mockFetch(listOk);
    const tt = new HandleHaul({ apiKey: 'kd_test_x', fetch: m.fetch }).tiktok;
    await tt.profile('@nasa', { raw: true });
    await tt.posts('MS4wLjABAAAA', { cursor: 'c2' });
    await tt.followers('nasa');
    await tt.suggested('nasa');
    await tt.transcript('https://www.tiktok.com/@nasa/video/7301234567890123456', { lang: 'en' });
    await tt.transcriptByUrl({ url: 'https://www.tiktok.com/@nasa/video/7301234567890123456' });
    await tt.commentReplies('999', { post: '7301234567890123456' });
    await tt.search('space shuttle', { type: 'users', region: 'GB' });
    await tt.hashtagPosts('space');

    expect(m.calls.map((c) => c.url.pathname + c.url.search)).toEqual([
      '/v1/tiktok/users/%40nasa?raw=true',
      '/v1/tiktok/users/MS4wLjABAAAA/posts?cursor=c2',
      '/v1/tiktok/users/nasa/followers',
      '/v1/tiktok/users/nasa/suggested',
      '/v1/tiktok/posts/https%3A%2F%2Fwww.tiktok.com%2F%40nasa%2Fvideo%2F7301234567890123456/transcript?lang=en',
      '/v1/tiktok/post/transcript?url=https%3A%2F%2Fwww.tiktok.com%2F%40nasa%2Fvideo%2F7301234567890123456',
      '/v1/tiktok/comments/999/replies?post=7301234567890123456',
      '/v1/tiktok/search?q=space+shuttle&type=users&region=GB',
      '/v1/tiktok/hashtags/space/posts',
    ]);
  });

  it('honours a custom baseURL', async () => {
    const m = mockFetch(json({ data: {}, meta: meta() }));
    await new HandleHaul({ apiKey: 'kd_test_x', fetch: m.fetch, baseURL: 'http://localhost:8080/v1/' }).account();
    expect(m.calls[0].url.toString()).toBe('http://localhost:8080/v1/account');
  });

  it('get() reaches any path', async () => {
    const m = mockFetch(json({ data: { ok: true }, meta: meta() }));
    const res = await new HandleHaul({ apiKey: 'kd_test_x', fetch: m.fetch }).get<{ data: { ok: boolean } }>('/future/route', { a: 1, b: undefined });
    expect(res.data.ok).toBe(true);
    expect(m.calls[0].url.pathname + m.calls[0].url.search).toBe('/v1/future/route?a=1');
  });
});

describe('types', () => {
  it('responses are typed from the spec', async () => {
    const m = mockFetch(listOk);
    const hh = new HandleHaul({ apiKey: 'kd_test_x', fetch: m.fetch });
    expectTypeOf(await hh.instagram.followers('natgeo')).toEqualTypeOf<Page<FollowItem>>();
    expectTypeOf((await hh.tiktok.profile('nasa')).data).toEqualTypeOf<TikTokProfile>();
    // tiktok.search(): the row type follows `type`
    expectTypeOf((await hh.tiktok.search('x', { type: 'users' })).data).toEqualTypeOf<TikTokUser[]>();
    expectTypeOf((await hh.tiktok.search('x', { type: 'music' })).data).toEqualTypeOf<TikTokMusic[]>();
    expectTypeOf((await hh.tiktok.search('x')).data).toEqualTypeOf<TikTokPost[]>();
    expectTypeOf(await hh.instagram.related('natgeo', { withPosts: true })).toEqualTypeOf<Page<SuggestedUser>>();
    expectTypeOf(await hh.instagram.longform('natgeo')).toEqualTypeOf<Page<Longform>>();
    expectTypeOf((await hh.instagram.postInsights('C0abc123')).data).toEqualTypeOf<PostInsights>();
    expectTypeOf((await hh.instagram.addYoursTemplate('1')).data).toEqualTypeOf<AddYoursTemplate>();
    expectTypeOf((await hh.instagram.postLikersAll('C0abc123')).meta.truncated).toEqualTypeOf<boolean | null | undefined>();
    if (m.calls.length < 0) {
      // @ts-expect-error `post` is required for comment replies
      await hh.instagram.commentReplies('111');
      // @ts-expect-error sort is 'recent' | 'views'
      await hh.instagram.reels('natgeo', { sort: 'oldest' });
    }
  });
});

describe('pagination', () => {
  it('iterate() follows next_cursor and stops at limit without fetching more', async () => {
    const m = mockFetch(json(page(1, 25, 'cursor_page_2')), json(page(26, 25, 'cursor_page_3')), json(page(51, 25, 'cursor_page_4')));
    const hh = new HandleHaul({ apiKey: 'kd_test_x', fetch: m.fetch });
    const out = [];
    for await (const u of hh.instagram.followers.iterate('natgeo', { limit: 40 })) out.push(u);
    expect(out).toHaveLength(40);
    expect(out[39].position).toBe(40);
    expect(m.calls).toHaveLength(2);
    expect(m.calls[1].url.searchParams.get('cursor')).toBe('cursor_page_2');
  });

  it('iterate() ends when next_cursor is null', async () => {
    const m = mockFetch(json(page(1, 30, 'c2')), json(page(31, 10, null)));
    const hh = new HandleHaul({ apiKey: 'kd_test_x', fetch: m.fetch });
    const out = [];
    for await (const u of hh.tiktok.followers.iterate('nasa')) out.push(u);
    expect(out).toHaveLength(40);
    expect(m.calls).toHaveLength(2);
  });

  it('pages() respects maxPages and keeps the options on every page', async () => {
    const m = mockFetch(json(page(1, 12, 'c2')), json(page(13, 12, 'c3')), json(page(25, 12, 'c4')));
    const hh = new HandleHaul({ apiKey: 'kd_test_x', fetch: m.fetch });
    const seen = [];
    for await (const p of hh.instagram.reels.pages('natgeo', { sort: 'views', maxPages: 2 })) seen.push(p.data.length);
    expect(seen).toEqual([12, 12]);
    expect(m.calls.map((c) => c.url.search)).toEqual(['?sort=views', '?sort=views&cursor=c2']);
  });

  it('stops when a page hands back the cursor it was asked for', async () => {
    const m = mockFetch(json(page(1, 2, 'c2')), json(page(3, 2, 'c2')));
    const hh = new HandleHaul({ apiKey: 'kd_live_x', fetch: m.fetch });
    const rows = [];
    for await (const r of hh.instagram.followers.iterate('natgeo')) rows.push(r);
    expect(rows).toHaveLength(4);
    expect(m.calls).toHaveLength(2);
  });

  it('stops when has_more is false, and passes meta.truncated through', async () => {
    const last = { data: [], pagination: { next_cursor: 'c2', has_more: false }, meta: meta({ truncated: true }) };
    const m = mockFetch(json(last));
    const hh = new HandleHaul({ apiKey: 'kd_live_x', fetch: m.fetch });
    const seen = [];
    for await (const p of hh.instagram.followers.pages('natgeo')) seen.push(p.meta.truncated);
    expect(seen).toEqual([true]);
    expect(m.calls).toHaveLength(1);
  });

  it('keyless lists iterate too', async () => {
    const m = mockFetch(json({ data: [{ id: '1' }, { id: '2' }], pagination: { next_cursor: null, has_more: false }, meta: meta() }));
    const ids = [];
    for await (const a of new HandleHaul({ apiKey: 'kd_test_x', fetch: m.fetch }).instagram.audioTrending.iterate()) ids.push(a.id);
    expect(ids).toEqual(['1', '2']);
  });

  it('paginate() walks any list path', async () => {
    const m = mockFetch(json(page(1, 2, 'next')), json(page(3, 2, null)));
    const hh = new HandleHaul({ apiKey: 'kd_test_x', fetch: m.fetch });
    let rows = 0;
    for await (const p of hh.paginate('/instagram/users/natgeo/followers')) rows += p.data.length;
    expect(rows).toBe(4);
  });
});

describe('errors', () => {
  const cases: Array<[number, string, unknown]> = [
    [400, 'invalid_cursor', InvalidRequestError],
    [401, 'invalid_api_key', AuthenticationError],
    [402, 'insufficient_credits', InsufficientCreditsError],
    [403, 'account_not_approved', PermissionDeniedError],
    [404, 'user_not_found', NotFoundError],
  ];
  for (const [status, code, Cls] of cases) {
    it(`maps ${status} ${code} without retrying`, async () => {
      const m = mockFetch(json(errorBody(code, 'nope'), status, { 'x-request-id': 'req_err' }));
      const err = await new HandleHaul({ apiKey: 'kd_live_x', fetch: m.fetch }).instagram.profile('natgeo').catch((e) => e);
      expect(err).toBeInstanceOf(Cls as never);
      expect(err).toBeInstanceOf(HandleHaulError);
      expect(err.status).toBe(status);
      expect(err.code).toBe(code);
      expect(err.requestId).toBe('req_err');
      expect(err.message).toBe('nope');
      expect(err.docs).toBe('https://api.handlehaul.com/docs/errors');
      expect(m.calls).toHaveLength(1);
    });
  }

  it('private_account is a PrivateAccountError (and a PermissionDeniedError)', async () => {
    const m = mockFetch(json(errorBody('private_account'), 403));
    const err = await new HandleHaul({ apiKey: 'kd_live_x', fetch: m.fetch }).instagram.followers('private_x').catch((e) => e);
    expect(err).toBeInstanceOf(PrivateAccountError);
    expect(err).toBeInstanceOf(PermissionDeniedError);
    expect(err.toJSON()).toMatchObject({ status: 403, code: 'private_account', request_id: 'req_err' });
  });

  it('retries 429 after Retry-After, then succeeds', async () => {
    vi.useFakeTimers();
    try {
      const m = mockFetch(json(errorBody('rate_limited'), 429, { 'retry-after': '1' }), json({ data: { id: '1' }, meta: meta() }));
      const p = new HandleHaul({ apiKey: 'kd_live_x', fetch: m.fetch }).tiktok.profile('nasa');
      await vi.advanceTimersByTimeAsync(999);
      expect(m.calls).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(300);
      const res = await p;
      expect(res.data).toEqual({ id: '1' });
      expect(m.calls).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('retries 502/503 with backoff and gives up after maxRetries', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const m = mockFetch(json(errorBody('upstream_unavailable'), 502), json(errorBody('service_busy'), 503));
    const err = await new HandleHaul({ apiKey: 'kd_live_x', fetch: m.fetch, maxRetries: 2 }).instagram.following('natgeo').catch((e) => e);
    expect(err).toBeInstanceOf(ServerError);
    expect(err.code).toBe('service_busy');
    expect(m.calls).toHaveLength(3);
  });

  for (const [status, code] of [
    [429, 'key_quota_exceeded'],
    [429, 'too_many_bad_keys'],
    [503, 'platform_disabled'],
  ] as const) {
    it(`does not retry ${status} ${code}`, async () => {
      const m = mockFetch(json(errorBody(code), status));
      const err = await new HandleHaul({ apiKey: 'kd_live_x', fetch: m.fetch }).tiktok.profile('nasa').catch((e) => e);
      expect(err.code).toBe(code);
      expect(m.calls).toHaveLength(1);
    });
  }

  it('passes doc_url, retryable, param and allowed through when the API sends them', async () => {
    const extra = { doc_url: 'https://api.handlehaul.com/docs/errors#invalid_request', retryable: false, param: 'sort', allowed: ['top', 'new'] };
    const body = errorBody('invalid_request', 'sort must be one of: top, new.');
    const m = mockFetch(json({ ...body, error: { ...body.error, ...extra } }, 400));
    const err = await new HandleHaul({ apiKey: 'kd_live_x', fetch: m.fetch }).youtube.videoComments('dQw4w9WgXcQ').catch((e) => e);
    expect(err).toBeInstanceOf(InvalidRequestError);
    expect(err).toMatchObject({ docUrl: extra.doc_url, retryable: false, param: 'sort', allowed: ['top', 'new'] });
    expect(err.toJSON()).toMatchObject(extra);
  });

  it('leaves them undefined when the API does not send them', async () => {
    const m = mockFetch(json(errorBody('invalid_request'), 400));
    const err = await new HandleHaul({ apiKey: 'kd_live_x', fetch: m.fetch }).x.profile('jack').catch((e) => e);
    expect([err.docUrl, err.retryable, err.param, err.allowed]).toEqual([undefined, undefined, undefined, undefined]);
    expect(Object.keys(err.toJSON())).not.toContain('retryable');
  });

  it('never retries a 4xx other than 429, and respects retryable: false', async () => {
    for (const [status, code, retryable] of [[404, 'user_not_found', true], [408, 'invalid_request', true], [503, 'service_busy', false]] as const) {
      const body = errorBody(code);
      const m = mockFetch(json({ ...body, error: { ...body.error, retryable } }, status));
      await new HandleHaul({ apiKey: 'kd_live_x', fetch: m.fetch }).tiktok.profile('nasa').catch((e) => e);
      expect(m.calls, `${status}`).toHaveLength(1);
    }
  });

  for (const [status, code] of [
    [502, 'upstream_unavailable'],
    [503, 'service_busy'],
    [504, 'upstream_timeout'],
  ] as const) {
    it(`a ${status} with an HTML body is a ServerError (${code})`, async () => {
      const m = mockFetch(new Response('<html>Bad gateway</html>', { status, headers: { 'content-type': 'text/html' } }));
      const err = await new HandleHaul({ apiKey: 'kd_live_x', fetch: m.fetch, maxRetries: 0 }).reddit.profile('spez').catch((e) => e);
      expect(err).toBeInstanceOf(ServerError);
      expect(err).toMatchObject({ status, code });
      expect(err.message).toContain(`HTTP ${status}`);
      expect(err.message).not.toContain('<html>');
    });
  }

  it('names a missing path option instead of calling the API', async () => {
    const m = mockFetch(json({}));
    const hh = new HandleHaul({ apiKey: 'kd_live_x', fetch: m.fetch });
    const a = await hh.reddit.postComments('abc', {} as never).catch((e) => e);
    const b = await (hh.youtube.commentReplies as unknown as (k: string) => Promise<{ param?: string }>)('abc').catch((e) => e);
    expect(a).toBeInstanceOf(InvalidRequestError);
    expect([a.param, b.param]).toEqual(['subreddit', 'video']);
    expect(m.calls).toHaveLength(0);
  });

  it('does not wait longer than maxRetryAfter', async () => {
    const m = mockFetch(json(errorBody('rate_limited'), 429, { 'retry-after': '120' }));
    const err = await new HandleHaul({ apiKey: 'kd_live_x', fetch: m.fetch }).instagram.profile('natgeo').catch((e) => e);
    expect(err).toBeInstanceOf(RateLimitError);
    expect(err.retryAfter).toBe(120);
    expect(m.calls).toHaveLength(1);
  });

  it('wraps network failures in HandleHaulConnectionError after retries', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const m = mockFetch(new TypeError('fetch failed'));
    const err = await new HandleHaul({ apiKey: 'kd_live_x', fetch: m.fetch, maxRetries: 1 }).instagram.profile('natgeo').catch((e) => e);
    expect(err).toBeInstanceOf(HandleHaulConnectionError);
    expect(err.code).toBe('connection_error');
    expect(m.calls).toHaveLength(2);
  });

  it('times out with HandleHaulTimeoutError', async () => {
    const hang: typeof fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      });
    const err = await new HandleHaul({ apiKey: 'kd_live_x', fetch: hang, timeout: 20, maxRetries: 0 }).instagram.profile('natgeo').catch((e) => e);
    expect(err).toBeInstanceOf(HandleHaulTimeoutError);
    expect(err.code).toBe('timeout');
  });

  it('a user abort is not retried and rethrows the abort', async () => {
    const hang: typeof fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      });
    const ac = new AbortController();
    const p = new HandleHaul({ apiKey: 'kd_live_x', fetch: hang }).instagram.profile('natgeo', { signal: ac.signal }).catch((e) => e);
    ac.abort();
    expect((await p).name).toBe('AbortError');
  });

  it('a non-JSON 200 throws HandleHaulError', async () => {
    const m = mockFetch(new Response('<html>', { status: 200 }));
    const err = await new HandleHaul({ apiKey: 'kd_live_x', fetch: m.fetch }).account().catch((e) => e);
    expect(err).toBeInstanceOf(HandleHaulError);
    expect(err.code).toBe('internal_error');
  });
});

describe('warnings', () => {
  it('passes meta.warning to onWarning once', async () => {
    const onWarning = vi.fn();
    const m = mockFetch(() => json({ data: {}, meta: meta({ warning: 'live key from a browser' }) }));
    const hh = new HandleHaul({ apiKey: 'kd_live_x', fetch: m.fetch, onWarning });
    await hh.instagram.profile('natgeo');
    await hh.instagram.profile('natgeo');
    expect(onWarning).toHaveBeenCalledTimes(1);
    expect(onWarning).toHaveBeenCalledWith('live key from a browser');
  });

  it('warns when a live key is used in a browser', () => {
    vi.stubGlobal('window', { document: {} });
    try {
      const onWarning = vi.fn();
      new HandleHaul({ apiKey: 'kd_live_x', fetch: mockFetch(json({})).fetch, onWarning });
      expect(onWarning).toHaveBeenCalledOnce();
      expect(onWarning.mock.calls[0][0]).toMatch(/browser/);
      onWarning.mockClear();
      new HandleHaul({ apiKey: 'hh_live_x', fetch: mockFetch(json({})).fetch, onWarning });
      expect(onWarning).toHaveBeenCalledOnce();
      onWarning.mockClear();
      new HandleHaul({ apiKey: 'kd_test_x', fetch: mockFetch(json({})).fetch, onWarning });
      new HandleHaul({ apiKey: 'hh_test_x', fetch: mockFetch(json({})).fetch, onWarning });
      expect(onWarning).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
