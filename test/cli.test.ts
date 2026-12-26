import { describe, expect, it } from 'vitest';

import { ROUTES } from '../src/index.js';
import { run } from '../src/cli/run.js';
import { errorBody, json, meta, mockFetch, page } from './helpers.js';
import type { Call } from './helpers.js';

async function cli(argv: string[], responses: Parameters<typeof mockFetch> = [json({ data: {}, meta: meta() })], env: Record<string, string> = { HANDLEHAUL_API_KEY: 'kd_test_cli' }) {
  const m = mockFetch(...responses);
  const out: string[] = [];
  const err: string[] = [];
  const code = await run(argv, { env, fetch: m.fetch, stdout: (t) => out.push(t), stderr: (t) => err.push(t) });
  return { code, out: out.join('\n'), err: err.join('\n'), calls: m.calls };
}
const pathOf = (c: Call) => c.url.pathname + c.url.search;

describe('cli', () => {
  it('tiktok profile <user> prints the JSON answer', async () => {
    const r = await cli(['tiktok', 'profile', 'nasa'], [json({ data: { handle: 'nasa' }, meta: meta() })]);
    expect(r.code).toBe(0);
    expect(pathOf(r.calls[0])).toBe('/v1/tiktok/users/nasa');
    expect((r.calls[0].init.headers as Record<string, string>)['X-Api-Key']).toBe('kd_test_cli');
    expect((r.calls[0].init.headers as Record<string, string>)['User-Agent']).toMatch(/^handlehaul-cli\//);
    expect(JSON.parse(r.out).data.handle).toBe('nasa');
  });

  it('tiktok transcript <url> encodes the URL into the path', async () => {
    const url = 'https://www.tiktok.com/@nasa/video/7301234567890123456';
    const r = await cli(['tiktok', 'transcript', url, '--lang', 'en']);
    expect(r.code).toBe(0);
    expect(pathOf(r.calls[0])).toBe(`/v1/tiktok/posts/${encodeURIComponent(url)}/transcript?lang=en`);
  });

  it('instagram followers <user> --pages 3 merges three pages', async () => {
    const r = await cli(['instagram', 'followers', 'natgeo', '--pages', '3'], [json(page(1, 25, 'c2')), json(page(26, 25, 'c3')), json(page(51, 25, 'c4'))]);
    expect(r.code).toBe(0);
    expect(r.calls.map(pathOf)).toEqual(['/v1/instagram/users/natgeo/followers', '/v1/instagram/users/natgeo/followers?cursor=c2', '/v1/instagram/users/natgeo/followers?cursor=c3']);
    const body = JSON.parse(r.out);
    expect(body.data).toHaveLength(75);
    expect(body.data[74].position).toBe(75);
    expect(body.meta.pages).toBe(3);
    expect(body.meta.credits_charged).toBe(3);
    expect(body.pagination.next_cursor).toBe('c4');
  });

  it('a list without --pages fetches one page and prints it as-is', async () => {
    const r = await cli(['ig', 'following', 'natgeo'], [json(page(1, 3, 'c2'))]);
    expect(r.calls).toHaveLength(1);
    expect(JSON.parse(r.out).pagination.next_cursor).toBe('c2');
  });

  it('--all follows the cursor to the end; --jsonl prints one item per line', async () => {
    const r = await cli(['tt', 'followers', 'nasa', '--all', '--jsonl'], [json(page(1, 2, 'c2')), json(page(3, 2, null))]);
    expect(r.calls).toHaveLength(2);
    const lines = r.out.split('\n');
    expect(lines).toHaveLength(4);
    expect(JSON.parse(lines[3]).position).toBe(4);
  });

  it('--limit stops early and --data prints only the rows', async () => {
    const r = await cli(['ig', 'followers', 'natgeo', '--limit', '30', '--data', '--compact'], [json(page(1, 25, 'c2')), json(page(26, 25, 'c3'))]);
    expect(r.calls).toHaveLength(2);
    const rows = JSON.parse(r.out);
    expect(rows).toHaveLength(30);
    expect(r.out.includes('\n')).toBe(false);
  });

  it('route options become flags (enum, boolean, required query, positional search)', async () => {
    const r1 = await cli(['ig', 'reels', 'natgeo', '--sort', 'views', '--fresh']);
    expect(pathOf(r1.calls[0])).toBe('/v1/instagram/users/natgeo/reels?sort=views&fresh=true');
    const r2 = await cli(['tiktok', 'search', 'space shuttle', '--type=videos', '--region', 'US']);
    expect(pathOf(r2.calls[0])).toBe('/v1/tiktok/search?q=space+shuttle&type=videos&region=US');
    const r3 = await cli(['ig', 'comment-replies', '111', '--post', 'C0abc']);
    expect(pathOf(r3.calls[0])).toBe('/v1/instagram/comments/111/replies?post=C0abc');
    const r4 = await cli(['ig', 'search-places', '--lat', '-33.86', '--lng', '151.2']);
    expect(pathOf(r4.calls[0])).toBe('/v1/instagram/search/places?lat=-33.86&lng=151.2');
    const r5 = await cli(['ig', 'following', 'natgeo', '--strict-order']);
    expect(pathOf(r5.calls[0])).toBe('/v1/instagram/users/natgeo/following?strict_order=true');
    const r6 = await cli(['tiktok', 'transcript-by-url', 'https://www.tiktok.com/@a/video/1']);
    expect(pathOf(r6.calls[0])).toBe('/v1/tiktok/post/transcript?url=https%3A%2F%2Fwww.tiktok.com%2F%40a%2Fvideo%2F1');
  });

  it('account, status and resolve are top-level commands; status needs no key', async () => {
    const r1 = await cli(['account']);
    expect(pathOf(r1.calls[0])).toBe('/v1/account');
    const r2 = await cli(['status'], [json({ data: { status: 'ok' } })], {});
    expect(r2.code).toBe(0);
    expect((r2.calls[0].init.headers as Record<string, string>)['X-Api-Key']).toBeUndefined();
    const r3 = await cli(['resolve', 'https://www.instagram.com/p/C0abc/']);
    expect(pathOf(r3.calls[0])).toBe('/v1/instagram/resolve?url=https%3A%2F%2Fwww.instagram.com%2Fp%2FC0abc%2F');
  });

  it('--key and HANDLEHAUL_KEY work; no key exits 1 without a call', async () => {
    const r1 = await cli(['account', '--key', 'kd_test_flag'], undefined, {});
    expect((r1.calls[0].init.headers as Record<string, string>)['X-Api-Key']).toBe('kd_test_flag');
    const r2 = await cli(['account'], undefined, { HANDLEHAUL_KEY: 'kd_test_alias' });
    expect((r2.calls[0].init.headers as Record<string, string>)['X-Api-Key']).toBe('kd_test_alias');
    const r3 = await cli(['tiktok', 'profile', 'nasa'], undefined, {});
    expect(r3.code).toBe(1);
    expect(r3.calls).toHaveLength(0);
    expect(JSON.parse(r3.err).error.code).toBe('missing_api_key');
  });

  it('API errors print JSON to stderr and exit 1', async () => {
    const r = await cli(['ig', 'followers', 'private_x'], [json(errorBody('private_account', 'This account is private.'), 403)]);
    expect(r.code).toBe(1);
    expect(r.out).toBe('');
    expect(JSON.parse(r.err).error).toMatchObject({ status: 403, code: 'private_account', message: 'This account is private.' });
  });

  it('usage errors exit 2', async () => {
    expect((await cli(['ig', 'nope'])).code).toBe(2);
    expect((await cli(['nope'])).code).toBe(2);
    expect((await cli(['ig', 'followers'])).err).toMatch(/Missing <user>/);
    expect((await cli(['ig', 'followers', 'natgeo', '--bogus', 'x'])).err).toMatch(/Unknown option --bogus/);
    expect((await cli(['ig', 'reels', 'natgeo', '--sort', 'oldest'])).err).toMatch(/one of: recent, views/);
    expect((await cli(['ig', 'comment-replies', '111'])).err).toMatch(/Missing --post/);
    expect((await cli(['ig', 'profile', 'natgeo', '--pages', '2'])).err).toMatch(/not a list/);
    expect((await cli([])).code).toBe(2);
  });

  it('covers the newer platforms, with short names', async () => {
    const yt = await cli(['yt', 'comment-replies', 'c1', '--video', 'v1']);
    expect(pathOf(yt.calls[0])).toBe('/v1/youtube/videos/v1/comments/c1/replies');
    const x = await cli(['twitter', 'profile', 'jack']);
    expect(pathOf(x.calls[0])).toBe('/v1/x/users/jack');
    const lt = await cli(['linktree', 'profile', 'someone']);
    expect(lt.calls).toHaveLength(1);
    const missing = await cli(['reddit', 'post-comments', 'p1']);
    expect(missing.code).toBe(2);
    expect(missing.err).toContain('--subreddit');
    expect(missing.calls).toHaveLength(0);
  });

  it('reddit --limit is both the row limit and the API option', async () => {
    const r = await cli(['reddit', 'subreddit-posts', 'python', '--limit', '2', '--data'], [json({ ...page(1, 2, null) })]);
    expect(r.code).toBe(0);
    expect(r.calls).toHaveLength(1);
    expect(r.calls[0].url.searchParams.get('limit')).toBe('2');
    expect(JSON.parse(r.out)).toHaveLength(2);
  });

  it('says so when a list ended early', async () => {
    const early = { ...page(3, 2, null), meta: meta({ truncated: true }) };
    const merged = await cli(['ig', 'followers', 'natgeo', '--all'], [json(page(1, 2, 'c2')), json(early)]);
    expect(JSON.parse(merged.out).meta.truncated).toBe(true);
    const rows = await cli(['ig', 'followers', 'natgeo', '--all', '--jsonl'], [json(page(1, 2, 'c2')), json(early)]);
    expect(rows.err).toContain('meta.truncated');
    expect(rows.out).not.toContain('truncated');
  });

  it('--help lists every command from the route table', async () => {
    const r = await cli(['--help']);
    expect(r.code).toBe(0);
    for (const route of ROUTES) expect(r.out).toContain(route.command);
    expect(r.out).toContain('npx handlehaul instagram followers natgeo --pages 3');
  });

  it('command --help shows its options and docs', async () => {
    const r = await cli(['tiktok', 'search', '--help']);
    expect(r.code).toBe(0);
    expect(r.out).toContain('handlehaul tiktok search <q>');
    expect(r.out).toContain('--type <top|users|videos|photo|live|music>');
    expect(r.out).toContain('--region');
    expect(r.out).toContain('https://api.handlehaul.com/docs/tiktok-search-api');
    expect(r.calls).toHaveLength(0);
  });

  it('platform --help lists that platform only; --version prints the version', async () => {
    const r = await cli(['tiktok', '--help']);
    expect(r.out).toContain('transcript <post>');
    expect(r.out).not.toContain('audio-trending');
    expect((await cli(['--version'])).out).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
