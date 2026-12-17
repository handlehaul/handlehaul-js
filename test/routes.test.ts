import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { HandleHaul, ROUTES } from '../src/index.js';
import { json, meta, mockFetch } from './helpers.js';

// Tests run from the package root.
const spec = JSON.parse(readFileSync(resolve(process.cwd(), 'spec/openapi.json'), 'utf8'));
// The SDK covers Instagram, TikTok and the root utilities (beta platforms are skipped by the generator).
const inSdk = (path: string) => /^\/(instagram|tiktok)\//.test(path) || ['/account', '/status'].includes(path);
const specOps = Object.entries(spec.paths as Record<string, Record<string, { operationId: string }>>)
  .filter(([path]) => inSdk(path))
  .flatMap(([path, item]) =>
  Object.entries(item).map(([method, op]) => ({ path, method, id: op.operationId })),
);

describe('route table', () => {
  it('covers every operation in the OpenAPI spec', () => {
    expect(specOps.length).toBe(63);
    expect(ROUTES.length).toBe(specOps.length);
    for (const op of specOps) {
      const r = ROUTES.find((x) => x.operationId === op.id);
      expect(r, op.id).toBeDefined();
      expect(r!.path).toBe(op.path);
    }
  });

  it('has unique method names and CLI commands per group', () => {
    for (const group of ['instagram', 'tiktok', 'root'] as const) {
      const rs = ROUTES.filter((r) => r.group === group);
      expect(new Set(rs.map((r) => r.name)).size).toBe(rs.length);
      expect(new Set(rs.map((r) => r.command)).size).toBe(rs.length);
    }
  });

  it('every route is a method that calls its own path', async () => {
    const m = mockFetch(() => json({ data: [], pagination: { next_cursor: null, has_more: false }, meta: meta() }));
    const hh = new HandleHaul({ apiKey: 'kd_test_x', fetch: m.fetch });
    for (const r of ROUTES) {
      const target = (r.group === 'root' ? hh : hh[r.group]) as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>;
      const fn = target[r.name];
      expect(typeof fn, `${r.group}.${r.name}`).toBe('function');
      if (r.paginated) {
        expect(typeof (fn as unknown as { iterate: unknown }).iterate).toBe('function');
        expect(typeof (fn as unknown as { pages: unknown }).pages).toBe('function');
      }
      // Required non-key options (e.g. `post` on comment replies) get a dummy value.
      const opts: Record<string, string> = {};
      const wire: string[] = [];
      for (const p of r.params)
        if (p.required && p.name !== r.key) {
          opts[p.js] = 'p1';
          wire.push(p.name);
        }
      const args = r.key ? ['k1', opts] : [opts];
      await fn.apply(target, args);
      const call = m.calls.at(-1)!;
      const keyParam = r.params.find((p) => p.name === r.key);
      const expectedPath = '/v1' + r.path.replace(/\{\w+\}/, 'k1');
      expect(call.url.pathname, r.operationId).toBe(expectedPath);
      if (keyParam?.in === 'query') expect(call.url.searchParams.get(keyParam.name)).toBe('k1');
      for (const name of wire) expect(call.url.searchParams.get(name), `${r.operationId} ${name}`).toBe('p1');
      expect((call.init.headers as Record<string, string>)['X-Api-Key'], r.operationId).toBe(r.auth ? 'kd_test_x' : undefined);
    }
    expect(m.calls).toHaveLength(63);
  });
});
