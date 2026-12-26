/**
 * Response types for the HandleHaul API. The schema types are generated from
 * https://api.handlehaul.com/openapi.json (see scripts/generate.mjs); field names
 * match the JSON the API sends (snake_case).
 */
import type { ApiErrorCode, ListMeta, Meta, Pagination, TikTokLive, TikTokMusic, TikTokPost, TikTokUser } from './generated/types.js';

export type * from './generated/types.js';

/** A single-object answer: `{ data, meta }`. */
export interface HandleHaulResponse<T> {
  data: T;
  meta: Meta;
}

/** One page of a list: `{ data, pagination, meta }`. */
export interface Page<T> {
  data: T[];
  pagination: Pagination;
  meta: ListMeta;
}

/** Service status (GET /v1/status, no key needed). */
export interface Status {
  status: string;
  /** @deprecated Do not read this. Use `status`. */
  sources?: Array<{ name: string; state: string }>;
}

/** `type` values for `tiktok.search()`. */
export type TikTokSearchType = 'top' | 'users' | 'videos' | 'photo' | 'live' | 'music';

/** The row type `tiktok.search()` returns for a given `type`. */
export type TikTokSearchResultFor<T extends TikTokSearchType | undefined> = T extends 'users'
  ? TikTokUser
  : T extends 'live'
    ? TikTokLive
    : T extends 'music'
      ? TikTokMusic
      : TikTokPost;

/**
 * Every `error.code` the API sends, plus the client-side `connection_error` and `timeout`.
 * `order_unavailable` is no longer sent; it stays so that existing code compiles.
 */
export type ErrorCode = ApiErrorCode | 'order_unavailable' | 'connection_error' | 'timeout';
