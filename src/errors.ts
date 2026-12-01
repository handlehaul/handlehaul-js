import type { ErrorBody, ErrorCode } from './types.js';

/**
 * Every error the client throws. `status` is the HTTP status (0 when no answer
 * arrived), `code` the stable `error.code`, `requestId` the id to quote to support.
 * Failed calls are never charged.
 */
export class HandleHaulError extends Error {
  readonly status: number;
  readonly code: ErrorCode | (string & {});
  readonly requestId: string | null;
  readonly details: Record<string, unknown> | undefined;
  readonly docs: string | undefined;
  /** Seconds from the Retry-After header, when the API sent one. */
  readonly retryAfter: number | undefined;
  readonly headers: Headers | undefined;

  constructor(
    message: string,
    opts: {
      status?: number;
      code?: ErrorCode | (string & {});
      requestId?: string | null;
      details?: Record<string, unknown>;
      docs?: string;
      retryAfter?: number;
      headers?: Headers;
      cause?: unknown;
    } = {},
  ) {
    super(message, opts.cause !== undefined ? { cause: opts.cause } : undefined);
    this.name = new.target.name;
    this.status = opts.status ?? 0;
    this.code = opts.code ?? 'internal_error';
    this.requestId = opts.requestId ?? null;
    this.details = opts.details;
    this.docs = opts.docs;
    this.retryAfter = opts.retryAfter;
    this.headers = opts.headers;
  }

  /** A plain object for logs and JSON output. */
  toJSON() {
    return {
      name: this.name,
      status: this.status,
      code: this.code,
      message: this.message,
      request_id: this.requestId,
      ...(this.retryAfter !== undefined ? { retry_after: this.retryAfter } : {}),
      ...(this.details ? { details: this.details } : {}),
      ...(this.docs ? { docs: this.docs } : {}),
    };
  }
}

/** 400 `invalid_request`, `invalid_cursor`: fix the request; retrying will not help. */
export class InvalidRequestError extends HandleHaulError {}
/** 401 `missing_api_key`, `invalid_api_key`. */
export class AuthenticationError extends HandleHaulError {}
/** 402 `insufficient_credits`, `promo_limit`: buy a credit pack in the dashboard. */
export class InsufficientCreditsError extends HandleHaulError {}
/** 403: private or suspended account, IP not allowed, account not approved yet, purchase locked. */
export class PermissionDeniedError extends HandleHaulError {}
/** 403 `private_account`: the API covers public accounts only. Not charged. */
export class PrivateAccountError extends PermissionDeniedError {}
/** 404 `user_not_found`, `not_found`: no such account or object. */
export class NotFoundError extends HandleHaulError {}
/** 429 `rate_limited`, `concurrency_limited`, `promo_rate_limited`, `key_quota_exceeded`, `too_many_bad_keys`. Not charged. */
export class RateLimitError extends HandleHaulError {}
/** 5xx `upstream_unavailable`, `upstream_timeout`, `service_busy`, `order_unavailable`, `platform_disabled`, `internal_error`. Not charged. */
export class ServerError extends HandleHaulError {}
/** The request never got an answer (DNS, TLS, connection reset...). */
export class HandleHaulConnectionError extends HandleHaulError {}
/** The request took longer than the `timeout` option. */
export class HandleHaulTimeoutError extends HandleHaulError {}

export function errorFromResponse(status: number, body: unknown, headers: Headers): HandleHaulError {
  const err = (body as Partial<ErrorBody> | null)?.error;
  const requestId = err?.request_id ?? headers.get('x-request-id');
  const retryAfter = parseRetryAfter(headers.get('retry-after'));
  const code = err?.code ?? (status >= 500 ? 'internal_error' : status === 404 ? 'not_found' : 'invalid_request');
  const opts = { status, code, requestId, details: err?.details, docs: err?.docs, retryAfter, headers };
  const message = err?.message ?? `HandleHaul API answered HTTP ${status}`;
  const Cls =
    status === 400 ? InvalidRequestError
    : status === 401 ? AuthenticationError
    : status === 402 ? InsufficientCreditsError
    : status === 403 ? (code === 'private_account' ? PrivateAccountError : PermissionDeniedError)
    : status === 404 ? NotFoundError
    : status === 429 ? RateLimitError
    : status >= 500 ? ServerError
    : HandleHaulError;
  return new Cls(message, opts);
}

/** Retry-After in seconds (number or HTTP date). */
export function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const n = Number(value);
  if (Number.isFinite(n)) return Math.max(0, n);
  const at = Date.parse(value);
  return Number.isNaN(at) ? undefined : Math.max(0, (at - Date.now()) / 1000);
}
