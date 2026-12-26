import type { ErrorBody, ErrorCode } from './types.js';

/**
 * Every error the client throws. `status` is the HTTP status (0 when no answer
 * arrived), `code` the stable `error.code`, `requestId` the id to quote to support.
 */
export class HandleHaulError extends Error {
  readonly status: number;
  readonly code: ErrorCode | (string & {});
  readonly requestId: string | null;
  readonly details: Record<string, unknown> | undefined;
  readonly docs: string | undefined;
  /** The docs entry for this `code`, when the API sent one. */
  readonly docUrl: string | undefined;
  /** true when the same request can work later, false when something has to change first. Undefined when the API did not say. */
  readonly retryable: boolean | undefined;
  /** On a 400: the parameter that is wrong, when the API named one. */
  readonly param: string | undefined;
  /** On a 400: the values `param` takes, when that is a closed list. */
  readonly allowed: string[] | undefined;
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
      docUrl?: string;
      retryable?: boolean;
      param?: string;
      allowed?: string[];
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
    this.docUrl = opts.docUrl;
    this.retryable = opts.retryable;
    this.param = opts.param;
    this.allowed = opts.allowed;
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
      ...(this.param !== undefined ? { param: this.param } : {}),
      ...(this.allowed ? { allowed: this.allowed } : {}),
      ...(this.retryable !== undefined ? { retryable: this.retryable } : {}),
      ...(this.docs ? { docs: this.docs } : {}),
      ...(this.docUrl ? { doc_url: this.docUrl } : {}),
    };
  }
}

/** 400 `invalid_request`, `invalid_cursor`: fix the request; retrying will not help. */
export class InvalidRequestError extends HandleHaulError {}
/** 401 `missing_api_key`, `invalid_api_key`. */
export class AuthenticationError extends HandleHaulError {}
/** 402 `insufficient_credits`, `promo_limit`: add credits in the dashboard. */
export class InsufficientCreditsError extends HandleHaulError {}
/** 403: private account, video or post that is not public everywhere, account on hold or suspended, IP not allowed. */
export class PermissionDeniedError extends HandleHaulError {}
/** 403 `private_account`: the API covers public accounts only. Not charged. */
export class PrivateAccountError extends PermissionDeniedError {}
/** 404 `user_not_found`, `post_not_found`, `item_not_found`, `transcript_not_found`, `not_found`: it is not there. */
export class NotFoundError extends HandleHaulError {}
/** 429 `rate_limited`, `concurrency_limited`, `promo_rate_limited`, `key_quota_exceeded`, `too_many_bad_keys`. Not charged. */
export class RateLimitError extends HandleHaulError {}
/**
 * 5xx `upstream_unavailable`, `upstream_timeout` (the platform did not answer), `service_busy`, `platform_disabled`,
 * `internal_error`. Not charged. Also thrown when a 5xx comes back without a JSON body.
 */
export class ServerError extends HandleHaulError {}
/** The request never got an answer (DNS, TLS, connection reset...). */
export class HandleHaulConnectionError extends HandleHaulError {}
/** The request took longer than the `timeout` option. */
export class HandleHaulTimeoutError extends HandleHaulError {}

/** Codes for a 5xx that reached the client without our JSON body (a proxy or gateway answered). */
const GATEWAY_CODES: Record<number, ErrorCode> = { 502: 'upstream_unavailable', 503: 'service_busy', 504: 'upstream_timeout' };

const str = (v: unknown) => (typeof v === 'string' ? v : undefined);

export function errorFromResponse(status: number, body: unknown, headers: Headers): HandleHaulError {
  const sent = (body as Partial<ErrorBody> | null | undefined)?.error as unknown;
  const err = (sent && typeof sent === 'object' ? sent : undefined) as (Partial<ErrorBody['error']> & Record<string, unknown>) | undefined;
  const requestId = err?.request_id ?? headers.get('x-request-id');
  const retryAfter = parseRetryAfter(headers.get('retry-after'));
  const code = err?.code ?? (GATEWAY_CODES[status] ?? (status >= 500 ? 'internal_error' : status === 404 ? 'not_found' : 'invalid_request'));
  const opts = {
    status,
    code,
    requestId,
    details: err?.details,
    docs: err?.docs,
    docUrl: str(err?.doc_url),
    retryable: typeof err?.retryable === 'boolean' ? err.retryable : undefined,
    param: str(err?.param),
    allowed: Array.isArray(err?.allowed) ? err.allowed.map(String) : undefined,
    retryAfter,
    headers,
  };
  const message =
    err?.message ??
    (status >= 500
      ? `HandleHaul API answered HTTP ${status} without a JSON body. This is usually temporary: try again in a moment.`
      : `HandleHaul API answered HTTP ${status}`);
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
