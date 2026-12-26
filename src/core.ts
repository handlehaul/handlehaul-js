import {
  AuthenticationError,
  HandleHaulConnectionError,
  HandleHaulError,
  HandleHaulTimeoutError,
  InvalidRequestError,
  errorFromResponse,
} from './errors.js';
import type { Page } from './types.js';
import { VERSION } from './version.js';

export const DEFAULT_BASE_URL = 'https://api.handlehaul.com/v1';

export interface HandleHaulOptions {
  /**
   * Your API key (`hh_live_...`, or `hh_test_...` for free sample data). Older `kd_` keys work too.
   * Defaults to `process.env.HANDLEHAUL_API_KEY` (or `HANDLEHAUL_KEY`).
   */
  apiKey?: string;
  /** Defaults to https://api.handlehaul.com/v1 (or `process.env.HANDLEHAUL_BASE_URL`). */
  baseURL?: string;
  /** Milliseconds per attempt before giving up. Default 60000. */
  timeout?: number;
  /** Retries on 429, 500, 502, 503, 504, timeouts and network errors, with backoff and Retry-After. Default 2. */
  maxRetries?: number;
  /** Longest Retry-After (seconds) the client will wait on its own. Longer waits throw RateLimitError. Default 30. */
  maxRetryAfter?: number;
  /** Custom fetch (tests, proxies, older runtimes). Defaults to the global fetch. */
  fetch?: typeof fetch;
  /** Extra headers on every request. */
  defaultHeaders?: Record<string, string>;
  /** Called once per message with `meta.warning` and when a live key runs in a browser. Default console.warn. */
  onWarning?: (message: string) => void;
}

/** Per-call options, accepted by every method. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Milliseconds per attempt for this call. */
  timeout?: number;
  /** Retries for this call. */
  maxRetries?: number;
  /** Extra headers for this call. */
  headers?: Record<string, string>;
}

/** Options for `.iterate()` and `.pages()`. */
export interface IterateOptions {
  /** Stop after this many items (`.iterate`) or this many items across pages (`.pages`). */
  limit?: number;
  /** Stop after this many pages (each page is one billed call). */
  maxPages?: number;
}

export type Query = Record<string, string | number | boolean | undefined | null>;

/** `[options?]` when every option is optional, `[options]` when one is required (e.g. `post` on comment replies). */
type Opt<O> = {} extends O ? [options?: O] : [options: O];

/** A list endpoint: call it for one page, or use `.iterate()` / `.pages()` to walk the cursor. */
export interface ListMethod<T, O> {
  (key: string, ...options: Opt<O>): Promise<Page<T>>;
  /** Every item across pages. Fetches lazily: stopping early stops billing. */
  iterate(key: string, ...options: Opt<O & IterateOptions>): AsyncIterableIterator<T>;
  /** Every page, following `next_cursor` until it is null. `meta.truncated` on a page says the list ended early. */
  pages(key: string, ...options: Opt<O & IterateOptions>): AsyncIterableIterator<Page<T>>;
}

/** A list endpoint that takes no positional key (place search, trending audio). */
export interface KeylessListMethod<T, O> {
  (...options: Opt<O>): Promise<Page<T>>;
  iterate(...options: Opt<O & IterateOptions>): AsyncIterableIterator<T>;
  pages(...options: Opt<O & IterateOptions>): AsyncIterableIterator<Page<T>>;
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
/** Errors that waiting a few seconds will not fix. */
const NO_RETRY_CODES = new Set(['key_quota_exceeded', 'too_many_bad_keys', 'platform_disabled']);

export const isBrowser = () =>
  typeof (globalThis as { window?: { document?: unknown } }).window !== 'undefined' &&
  typeof (globalThis as { window?: { document?: unknown } }).window?.document !== 'undefined';

export function readEnv(name: string): string | undefined {
  try {
    const p = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    if (p?.env?.[name]) return p.env[name];
  } catch {
    /* no process */
  }
  try {
    const d = (globalThis as { Deno?: { env?: { get(n: string): string | undefined } } }).Deno;
    return d?.env?.get(name);
  } catch {
    return undefined; // Deno without --allow-env
  }
}

/** Encodes one path segment (handles, ids, URLs). */
export const enc = (v: string | number) => encodeURIComponent(String(v).trim());

/** `enc` for a path segment that comes from the options: names the option when it is missing. */
export function encOption(name: string, v: string | number | undefined | null): string {
  if (v === undefined || v === null || String(v).trim() === '') {
    throw new InvalidRequestError(`Missing option: ${name}.`, { status: 400, code: 'invalid_request', param: name });
  }
  return enc(v);
}

function abortError(signal: AbortSignal): unknown {
  return signal.reason ?? new DOMException('The operation was aborted.', 'AbortError');
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError(signal));
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(abortError(signal!));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * HTTP core shared by every resource: auth, retries, timeouts, errors and pagination.
 * Use `HandleHaul` (which extends it), not this class.
 */
export class HandleHaulCore {
  readonly baseURL: string;
  readonly timeout: number;
  readonly maxRetries: number;
  readonly maxRetryAfter: number;
  private readonly apiKey: string | undefined;
  private readonly fetchImpl: typeof fetch;
  private readonly defaultHeaders: Record<string, string>;
  private readonly onWarning: (message: string) => void;
  private readonly warned = new Set<string>();

  constructor(options: HandleHaulOptions = {}) {
    this.apiKey = (options.apiKey ?? readEnv('HANDLEHAUL_API_KEY') ?? readEnv('HANDLEHAUL_KEY'))?.trim() || undefined;
    this.baseURL = (options.baseURL ?? readEnv('HANDLEHAUL_BASE_URL') ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.timeout = options.timeout ?? 60_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.maxRetryAfter = options.maxRetryAfter ?? 30;
    const f = options.fetch ?? (globalThis.fetch as typeof fetch | undefined);
    if (!f) throw new HandleHaulError('No fetch available. Use Node 18+ or pass options.fetch.', { code: 'connection_error' });
    this.fetchImpl = f;
    this.defaultHeaders = options.defaultHeaders ?? {};
    this.onWarning = options.onWarning ?? ((m) => console.warn(`[handlehaul] ${m}`));
    if ((this.apiKey?.startsWith('hh_live_') || this.apiKey?.startsWith('kd_live_')) && isBrowser()) {
      this.warnOnce(
        'A live HandleHaul API key is being used in a browser. Anyone who opens this page can copy it and spend your credits. ' +
          'Call the API from your server and keep the key in an environment variable: https://api.handlehaul.com/docs/build-with-ai',
      );
    }
  }

  /** GET any v1 path (e.g. a route added after this version). Query values of undefined are dropped. */
  async get<T = unknown>(path: string, query: Query = {}, options: RequestOptions = {}, auth = true): Promise<T> {
    const url = new URL(this.baseURL + (path.startsWith('/') ? path : `/${path}`));
    for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));

    if (auth && !this.apiKey) {
      throw new AuthenticationError(
        'No HandleHaul API key. Set the HANDLEHAUL_API_KEY environment variable or pass new HandleHaul({ apiKey }). Get a key at https://api.handlehaul.com/signup',
        { status: 401, code: 'missing_api_key' },
      );
    }
    const headers: Record<string, string> = { Accept: 'application/json', ...this.defaultHeaders, ...options.headers };
    if (auth && this.apiKey) headers['X-Api-Key'] = this.apiKey;
    if (!isBrowser() && !Object.keys(headers).some((h) => h.toLowerCase() === 'user-agent')) {
      headers['User-Agent'] = `handlehaul-js/${VERSION}`;
    }

    const maxRetries = options.maxRetries ?? this.maxRetries;
    const timeout = options.timeout ?? this.timeout;
    for (let attempt = 0; ; attempt++) {
      const canRetry = attempt < maxRetries;
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeout);
      const onUserAbort = () => controller.abort(options.signal?.reason);
      if (options.signal?.aborted) {
        clearTimeout(timer);
        throw abortError(options.signal);
      }
      options.signal?.addEventListener('abort', onUserAbort, { once: true });

      let res: Response;
      let text: string;
      try {
        res = await this.fetchImpl(url.toString(), { method: 'GET', headers, signal: controller.signal });
        text = await res.text();
      } catch (e) {
        if (options.signal?.aborted) throw abortError(options.signal);
        const err = timedOut
          ? new HandleHaulTimeoutError(`HandleHaul API request timed out after ${timeout} ms`, { code: 'timeout', cause: e })
          : new HandleHaulConnectionError(`Could not reach the HandleHaul API: ${(e as Error)?.message ?? e}`, {
              code: 'connection_error',
              cause: e,
            });
        if (canRetry) {
          await sleep(this.backoff(attempt), options.signal);
          continue;
        }
        throw err;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener('abort', onUserAbort);
      }

      let body: unknown = undefined;
      try {
        body = text ? JSON.parse(text) : undefined;
      } catch {
        body = undefined;
      }

      if (res.ok) {
        const warning = (body as { meta?: { warning?: unknown } } | undefined)?.meta?.warning;
        if (typeof warning === 'string') this.warnOnce(warning);
        if (body === undefined) {
          throw new HandleHaulError('The HandleHaul API sent an answer that is not JSON.', {
            status: res.status,
            code: 'internal_error',
            requestId: res.headers.get('x-request-id'),
            headers: res.headers,
          });
        }
        return body as T;
      }

      const err = errorFromResponse(res.status, body, res.headers);
      // 4xx other than 429 is never retried, whatever the body says.
      const retryable = RETRYABLE_STATUS.has(res.status) && !NO_RETRY_CODES.has(String(err.code)) && err.retryable !== false;
      const tooLong = err.retryAfter !== undefined && err.retryAfter > this.maxRetryAfter;
      if (canRetry && retryable && !tooLong) {
        const wait = err.retryAfter !== undefined ? err.retryAfter * 1000 + Math.random() * 250 : this.backoff(attempt);
        await sleep(wait, options.signal);
        continue;
      }
      throw err;
    }
  }

  /**
   * Walks any cursor-paginated v1 list path page by page (`next_cursor` until null).
   * Useful for routes added after this version of the SDK.
   */
  paginate<T = unknown>(
    path: string,
    query: Query = {},
    options: RequestOptions & IterateOptions & { cursor?: string } = {},
    auth = true,
  ): AsyncIterableIterator<Page<T>> {
    return this.walk((cursor) => this.get<Page<T>>(path, { ...query, cursor }, options, auth), options);
  }

  /** Exponential backoff with jitter: about 0.5 s, 1 s, 2 s ... capped at 8 s. */
  private backoff(attempt: number): number {
    const base = Math.min(500 * 2 ** attempt, 8000);
    return base * (0.5 + Math.random() * 0.5);
  }

  private warnOnce(message: string) {
    if (this.warned.has(message)) return;
    this.warned.add(message);
    try {
      this.onWarning(message);
    } catch {
      /* never let a warning handler break a call */
    }
  }

  /** @internal Builds a list method whose first argument is a key (path segment or required query value). */
  _list<T, O extends RequestOptions & { cursor?: string }>(
    path: (key: string, o: O) => string,
    query: (key: string, o: O) => Query,
  ): ListMethod<T, O> {
    const fetchPage = async (key: string, o: O = {} as O): Promise<Page<T>> => this.get<Page<T>>(path(key, o), query(key, o), o);
    const pages = (key: string, o: O & IterateOptions = {} as O & IterateOptions) =>
      this.walk((cursor) => fetchPage(key, { ...o, cursor }), o);
    const iterate = (key: string, o: O & IterateOptions = {} as O & IterateOptions) => this.items(pages(key, o), o.limit);
    return Object.assign(fetchPage, { pages, iterate }) as unknown as ListMethod<T, O>;
  }

  /** @internal Builds a list method with no positional key. */
  _keylessList<T, O extends RequestOptions & { cursor?: string }>(path: string, query: (o: O) => Query): KeylessListMethod<T, O> {
    const fetchPage = (o: O = {} as O): Promise<Page<T>> => this.get<Page<T>>(path, query(o), o);
    const pages = (o: O & IterateOptions = {} as O & IterateOptions) => this.walk((cursor) => fetchPage({ ...o, cursor }), o);
    const iterate = (o: O & IterateOptions = {} as O & IterateOptions) => this.items(pages(o), o.limit);
    return Object.assign(fetchPage, { pages, iterate }) as unknown as KeylessListMethod<T, O>;
  }

  private async *walk<T>(
    fetchPage: (cursor: string | undefined) => Promise<Page<T>>,
    o: { cursor?: string } & IterateOptions,
  ): AsyncIterableIterator<Page<T>> {
    let cursor = o.cursor;
    let pages = 0;
    let rows = 0;
    while (true) {
      if (o.maxPages !== undefined && pages >= o.maxPages) return;
      if (o.limit !== undefined && rows >= o.limit) return;
      const page = await fetchPage(cursor);
      pages++;
      rows += page.data?.length ?? 0;
      yield page;
      const next = page.pagination?.next_cursor;
      // A cursor that points at the page we just read would loop (and bill) forever.
      if (!next || page.pagination?.has_more === false || next === cursor) return;
      cursor = next;
    }
  }

  private async *items<T>(pages: AsyncIterableIterator<Page<T>>, limit?: number): AsyncIterableIterator<T> {
    let n = 0;
    if (limit !== undefined && limit <= 0) return;
    for await (const page of pages) {
      for (const item of page.data ?? []) {
        yield item;
        if (limit !== undefined && ++n >= limit) return;
      }
    }
  }
}
