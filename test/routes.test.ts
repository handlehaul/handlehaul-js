import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { HandleHaul, PLATFORMS, ROUTES } from '../src/index.js';
import { json, meta, mockFetch } from './helpers.js';

// Tests run from the package root.
const spec = JSON.parse(readFileSync(resolve(process.cwd(), 'spec/openapi.json'), 'utf8'));
const specOps = Object.entries(spec.paths as Record<string, Record<string, { operationId: string; 'x-beta'?: boolean }>>).flatMap(([path, item]) =>
  Object.entries(item).map(([method, op]) => ({ path, method, id: op.operationId, beta: op['x-beta'] === true })),
);

describe('route table', () => {
  it('covers every operation in the OpenAPI spec', () => {
    expect(ROUTES.length).toBe(specOps.length);
    for (const op of specOps) {
      const r = ROUTES.find((x) => x.operationId === op.id);
      expect(r, op.id).toBeDefined();
      expect(r!.path).toBe(op.path);
      expect(r!.beta).toBe(op.beta);
    }
  });

  it('has a client property for every platform in the spec', () => {
    const inSpec = new Set(specOps.map((o) => o.path.split('/')[1]).filter((s) => !['account', 'status'].includes(s)));
    expect(new Set<string>(PLATFORMS.map((p) => p.name))).toEqual(inSpec);
    const hh = new HandleHaul({ apiKey: 'kd_test_x' });
    for (const p of PLATFORMS) expect(typeof hh[p.name], p.name).toBe('object');
  });

  it('api.md lists every method', () => {
    const doc = readFileSync(resolve(process.cwd(), 'api.md'), 'utf8');
    for (const r of ROUTES) expect(doc).toContain(`\`${r.group === 'root' ? '' : `${r.group}.`}${r.name}(`);
  });

  it('has unique method names and CLI commands per group', () => {
    for (const group of [...PLATFORMS.map((p) => p.name), 'root'] as const) {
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
          if (p.in === 'query') wire.push(p.name);
        }
      const args = r.key ? ['k1', opts] : [opts];
      await fn.apply(target, args);
      const call = m.calls.at(-1)!;
      const keyParam = r.params.find((p) => p.name === r.key);
      const expectedPath = '/v1' + r.path.replace(/\{(\w+)\}/g, (_, n) => (n === r.key ? 'k1' : 'p1'));
      expect(call.url.pathname, r.operationId).toBe(expectedPath);
      if (keyParam?.in === 'query') expect(call.url.searchParams.get(keyParam.name)).toBe('k1');
      for (const name of wire) expect(call.url.searchParams.get(name), `${r.operationId} ${name}`).toBe('p1');
      expect((call.init.headers as Record<string, string>)['X-Api-Key'], r.operationId).toBe(r.auth ? 'kd_test_x' : undefined);
    }
    expect(m.calls).toHaveLength(specOps.length);
  });
});
