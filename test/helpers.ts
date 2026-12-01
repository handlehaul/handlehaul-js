import { vi } from 'vitest';

export type Call = { url: URL; init: RequestInit };

export function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
}

/** A fetch that answers from a queue (the last answer repeats) and records every call. No network. */
export function mockFetch(...responses: Array<Response | Error | ((call: Call) => Response | Promise<Response>)>) {
  const calls: Call[] = [];
  let i = 0;
  const fn = vi.fn(async (input: string | URL | Request, init: RequestInit = {}) => {
    const call = { url: new URL(String(input)), init };
    calls.push(call);
    const next = responses[Math.min(i++, responses.length - 1)];
    if (next instanceof Error) throw next;
    return typeof next === 'function' ? next(call) : next.clone();
  });
  return { fetch: fn as unknown as typeof fetch, calls };
}

export const meta = (extra: Record<string, unknown> = {}) => ({
  request_id: 'req_test',
  cached: false,
  cache_age_seconds: 0,
  credits_charged: 1,
  credits_remaining: 999,
  ...extra,
});

export const row = (position: number) => ({
  position,
  id: String(1000 + position),
  username: `user_${position}`,
  full_name: `User ${position}`,
  is_private: false,
  is_verified: false,
  profile_pic_url: 'https://example.com/p.jpg',
});

export const page = (from: number, count: number, next: string | null) => ({
  data: Array.from({ length: count }, (_, k) => row(from + k)),
  pagination: { next_cursor: next, has_more: next !== null, page_size: count },
  meta: meta({ order: 'newest_first' }),
});

export const errorBody = (code: string, message = 'msg') => ({
  error: { code, message, request_id: 'req_err', docs: 'https://api.handlehaul.com/docs/errors' },
  meta: { request_id: 'req_err', credits_charged: 0 },
});

export const headersOf = (c: Call) => c.init.headers as Record<string, string>;
