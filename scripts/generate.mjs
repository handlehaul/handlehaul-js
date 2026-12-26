#!/usr/bin/env node
/**
 * Generates the SDK surface from spec/openapi.json:
 *
 *   src/generated/types.ts      schema types (Profile, TikTokPost, Meta, ...)
 *   src/generated/routes.ts     the route table (used by the CLI and the tests)
 *   src/generated/resources.ts  typed methods: client.instagram.*, client.youtube.*, ... and account/status/resolve
 *   api.md                      the method table for people
 *
 * Run `npm run generate` after `npm run spec:pull`. A new operation in the spec
 * fails the run until it gets a name in NAMES below, so nothing ships unnamed.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const spec = JSON.parse(readFileSync(new URL('spec/openapi.json', root), 'utf8'));

// Platform groups in the order they are listed. The first path segment is the group name.
const PLATFORMS = {
  instagram: { cls: 'Instagram', title: 'Instagram', about: 'profiles, followers and following, posts, reels, stories, comments, hashtags, places, audio and search' },
  tiktok: { cls: 'TikTok', title: 'TikTok', about: 'profiles, posts, followers and following, comments, transcripts, sounds, hashtags and search' },
  youtube: { cls: 'YouTube', title: 'YouTube', about: 'channels, videos, Shorts, comments, transcripts, playlists and search' },
  reddit: { cls: 'Reddit', title: 'Reddit', about: 'subreddits, posts, comments, accounts and search' },
  x: { cls: 'X', title: 'X', about: 'profiles and posts' },
  telegram: { cls: 'Telegram', title: 'Telegram', about: 'posts of public channels' },
  bluesky: { cls: 'Bluesky', title: 'Bluesky', about: 'profiles, posts and followers' },
  pinterest: { cls: 'Pinterest', title: 'Pinterest', about: 'profiles and pin search' },
  threads: { cls: 'Threads', title: 'Threads', about: 'profiles, posts and search' },
  twitch: { cls: 'Twitch', title: 'Twitch', about: 'channels and videos' },
  snapchat: { cls: 'Snapchat', title: 'Snapchat', about: 'profiles and Spotlight videos' },
  facebook: { cls: 'Facebook', title: 'Facebook', about: 'Pages, profiles and Page search' },
  soundcloud: { cls: 'SoundCloud', title: 'SoundCloud', about: 'profiles' },
  linktree: { cls: 'Linktree', title: 'Linktree', about: 'pages and their links' },
};
const GROUPS = [...Object.keys(PLATFORMS), 'root'];

// operationId -> [group, method name]. The CLI command is the kebab-case method name.
const NAMES = {
  // Instagram
  getProfile: ['instagram', 'profile'],
  getProfileByUsername: ['instagram', 'profileByUsername'],
  getProfileById: ['instagram', 'profileById'],
  listFollowers: ['instagram', 'followers'],
  listFollowing: ['instagram', 'following'],
  listPosts: ['instagram', 'posts'],
  userReels: ['instagram', 'reels'],
  userTagged: ['instagram', 'tagged'],
  userReposts: ['instagram', 'reposts'],
  userStories: ['instagram', 'stories'],
  userHighlights: ['instagram', 'highlights'],
  userDetails: ['instagram', 'accountDetails'],
  userRelated: ['instagram', 'related'],
  searchUsers: ['instagram', 'searchUsers'],
  searchHashtags: ['instagram', 'searchHashtags'],
  searchPlaces: ['instagram', 'searchPlaces'],
  searchAudio: ['instagram', 'searchAudio'],
  post: ['instagram', 'post'],
  postStats: ['instagram', 'postStats'],
  postComments: ['instagram', 'postComments'],
  postLikers: ['instagram', 'postLikers'],
  commentReplies: ['instagram', 'commentReplies'],
  commentLikers: ['instagram', 'commentLikers'],
  story: ['instagram', 'story'],
  highlight: ['instagram', 'highlight'],
  hashtag: ['instagram', 'hashtag'],
  hashtagPosts: ['instagram', 'hashtagPosts'],
  place: ['instagram', 'place'],
  placePosts: ['instagram', 'placePosts'],
  audio: ['instagram', 'audio'],
  audioReels: ['instagram', 'audioReels'],
  audioTrending: ['instagram', 'audioTrending'],
  userFollowingSearch: ['instagram', 'searchFollowing'],
  postLikersAll: ['instagram', 'postLikersAll'],
  searchPosts: ['instagram', 'searchPosts'],
  oembed: ['instagram', 'embed'],
  userLongform: ['instagram', 'longform'],
  postInsights: ['instagram', 'postInsights'],
  addyoursTemplate: ['instagram', 'addYoursTemplate'],
  addyoursParticipants: ['instagram', 'addYoursParticipants'],
  addyoursStories: ['instagram', 'addYoursStories'],
  // TikTok
  tiktokUserProfile: ['tiktok', 'profile'],
  tiktokUserPosts: ['tiktok', 'posts'],
  tiktokUserReposts: ['tiktok', 'reposts'],
  tiktokUserLiked: ['tiktok', 'liked'],
  tiktokUserFollowers: ['tiktok', 'followers'],
  tiktokUserFollowing: ['tiktok', 'following'],
  tiktokUserPlaylists: ['tiktok', 'playlists'],
  tiktokUserStories: ['tiktok', 'stories'],
  tiktokUserSuggested: ['tiktok', 'suggested'],
  tiktokPost: ['tiktok', 'post'],
  tiktokPostComments: ['tiktok', 'postComments'],
  tiktokTranscript: ['tiktok', 'transcript'],
  tiktokTranscriptByUrl: ['tiktok', 'transcriptByUrl'],
  tiktokCommentReplies: ['tiktok', 'commentReplies'],
  tiktokMusic: ['tiktok', 'music'],
  tiktokMusicPosts: ['tiktok', 'musicPosts'],
  tiktokHashtag: ['tiktok', 'hashtag'],
  tiktokHashtagPosts: ['tiktok', 'hashtagPosts'],
  tiktokSearch: ['tiktok', 'search'],
  // YouTube
  youtubeChannel: ['youtube', 'channel'],
  youtubeChannelVideos: ['youtube', 'channelVideos'],
  youtubePlaylist: ['youtube', 'playlist'],
  youtubeVideo: ['youtube', 'video'],
  youtubeComments: ['youtube', 'videoComments'],
  youtubeReplies: ['youtube', 'commentReplies'],
  youtubeTranscript: ['youtube', 'transcript'],
  youtubeSearch: ['youtube', 'search'],
  // Reddit
  redditSubreddit: ['reddit', 'subreddit'],
  redditSubredditPosts: ['reddit', 'subredditPosts'],
  redditComments: ['reddit', 'postComments'],
  redditUser: ['reddit', 'profile'],
  redditSearch: ['reddit', 'search'],
  // X
  xUser: ['x', 'profile'],
  xUserPosts: ['x', 'posts'],
  xPost: ['x', 'post'],
  // Telegram
  telegramChannelPosts: ['telegram', 'channelPosts'],
  // Bluesky
  blueskyUser: ['bluesky', 'profile'],
  blueskyUserPosts: ['bluesky', 'posts'],
  blueskyUserFollowers: ['bluesky', 'followers'],
  // Pinterest
  pinterestUser: ['pinterest', 'profile'],
  pinterestSearch: ['pinterest', 'search'],
  // Threads
  threadsUser: ['threads', 'profile'],
  threadsUserPosts: ['threads', 'posts'],
  threadsPost: ['threads', 'post'],
  threadsSearch: ['threads', 'search'],
  threadsSearchUsers: ['threads', 'searchUsers'],
  // Twitch
  twitchChannel: ['twitch', 'channel'],
  twitchChannelVideos: ['twitch', 'channelVideos'],
  // Snapchat
  snapchatUser: ['snapchat', 'profile'],
  snapchatSpotlight: ['snapchat', 'spotlight'],
  // Facebook
  facebookProfile: ['facebook', 'profile'],
  facebookSearchPages: ['facebook', 'searchPages'],
  // SoundCloud
  soundcloudUser: ['soundcloud', 'profile'],
  // Linktree
  linktreeUser: ['linktree', 'profile'],
  // Account and utilities (on the client itself)
  resolveUrl: ['root', 'resolve'],
  getAccount: ['root', 'account'],
  getStatus: ['root', 'status'],
};

// Routes with two path parameters: which one is passed first. The other becomes a required option.
const KEY_PARAM = { youtubeReplies: 'comment', redditComments: 'post' };
// Parameters the spec no longer lists. They stay so that existing code keeps compiling and working.
const STRICT_ORDER = {
  after: 'by',
  param: {
    name: 'strict_order',
    in: 'query',
    description: 'Asks for newest-first order. No order is promised and this never causes an error: check meta.order on each page.',
    schema: { type: 'boolean' },
  },
};
const KEPT_PARAMS = { listFollowers: STRICT_ORDER, listFollowing: STRICT_ORDER };

// Wording: the spec describes raw HTTP, these describe the method.
const SUMMARY = {
  userHighlights: 'Story highlights of an account',
  postLikersAll: 'Accounts that liked a post, in one call (usually about 100 to 200 at most)',
  tiktokUserPosts: 'Videos and photo posts of a TikTok account, newest first after any pinned posts (is_pinned)',
  resolveUrl: 'What an instagram.com link points to: its type and ids (free)',
};
const NOTES = {
  youtubeReplies: 'For the first page, pass the `replies_cursor` of the comment as `cursor`.',
  listFollowers: "The list can end long before the profile's follower count: check `meta.truncated`, and read the total from `counts.followers` on the profile.",
};
const PARAM_DOCS = {
  fresh: 'true asks for fresh data.',
  'getProfileByUsername.username': 'Instagram username, with or without @.',
  'getProfileById.id': 'Numeric Instagram user id.',
  'searchUsers.q': 'What to search for (1 to 64 characters).',
  'searchPlaces.q': 'Place name to search for.',
  'resolveUrl.url': 'An instagram.com link (profile, post, reel, story, highlight, hashtag, place or audio).',
  'youtubeReplies.comment': 'The comment id (`id` on a row of `youtube.videoComments()`).',
  'redditComments.post': 'A post id (`id` on a row of `reddit.subredditPosts()`) or a reddit.com post link. A link under another subreddit is refused.',
  'redditComments.limit': 'How many rows, 1 to 100 (default 25). Same price at any limit. There is no next page.',
};
const FIELD_DOCS = {
  'ListMeta.truncated': 'true when the list ended early and rows are missing. Null or left out when that is not known: a missing field does not mean the list is complete.',
  'FollowItem.position': 'Place in the list as returned, counting across pages. 1 is the most recent only when meta.order is "newest_first".',
};
/** The SDK encodes path segments, so "(URL-encoded)" in the spec would make people encode twice. */
const forSdk = (text) => text.replace(/\s*\(URL-encoded\)/g, '').replace(/[;,]\s*URL-encoded\)/g, ')').trim();

// Schema renames (avoid shadowing globals).
const RENAME = { Error: 'ErrorBody' };
// Properties that are optional although the schema lists no `required` array.
const OPTIONAL = new Set([
  'ListMeta.order',
  'ListMeta.list_hidden',
  'ResolveResult.id',
  'ResolveResult.shortcode',
  'ResolveResult.username',
  'ResolveResult.name',
  'ListMeta.truncated',
  'ListMeta.like_count',
  'Story.add_yours',
  'SuggestedUser.social_context',
  'SuggestedUser.recent_posts',
  'FollowItem.latest_reel_media',
  'Audio.reel_count_exact',
  'TikTokPost.is_pinned',
]);
// Fields the API sends that the spec does not list yet.
// (skipped once the spec has them)
const EXTRA = {
  Meta: [['warning', '{ "type": "string" }', 'Present when the integration does something unsafe, e.g. a live key sent from a browser. Read it.', true]],
};
// Inline response schemas that get a named type.
const INLINE_DATA_NAMES = { resolveUrl: 'ResolveResult' };
// Response types the generator cannot read from the spec.
const RESPONSE_OVERRIDE = { getStatus: '{ data: Status }' };
// List rows the spec types more loosely than the API sends them.
// related(): rows are SuggestedUser (a User, plus recent_posts and social_context when with_posts is true).
const ITEM_OVERRIDE = { userRelated: 'SuggestedUser' };
// Comma-separated query options that also take an array.
const ARRAY_OPTIONS = new Set(['user_ids']);
// Methods with a hand-written type (see the bottom of resources.ts).
const METHOD_TYPE_OVERRIDE = { tiktokSearch: 'TikTokSearchMethod' };

const groupPrefix = (g) => PLATFORMS[g]?.cls ?? '';

const pascal = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const camel = (s) => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const refName = (ref) => {
  const n = ref.split('/').pop();
  return RENAME[n] ?? n;
};
const jsdoc = (text, indent = '') => {
  if (!text) return '';
  const lines = String(text).split('\n');
  if (lines.length === 1) return `${indent}/** ${lines[0].replace(/\*\//g, '*\\/')} */\n`;
  return `${indent}/**\n${lines.map((l) => `${indent} *${l ? ` ${l.replace(/\*\//g, '*\\/')}` : ''}`).join('\n')}\n${indent} */\n`;
};
const lit = (v) => JSON.stringify(v).replace(/"/g, "'");

// ---------------------------------------------------------------- Schemas -> TS

function tsType(schema, indent, path) {
  if (!schema || Object.keys(schema).length === 0) return 'unknown';
  if (schema.$ref) return refName(schema.$ref);
  if (schema.const !== undefined) return lit(schema.const);
  if (schema.allOf) return schema.allOf.map((s) => tsType(s, indent, path)).join(' & ');
  const alts = schema.anyOf ?? schema.oneOf;
  if (alts) return [...new Set(alts.map((s) => tsType(s, indent, path)))].join(' | ');
  const types = Array.isArray(schema.type) ? schema.type : schema.type ? [schema.type] : [];
  if (types.length > 1) {
    return types
      .map((t) => (t === 'null' ? 'null' : wrapUnion(tsType({ ...schema, type: t }, indent, path))))
      .join(' | ');
  }
  const t = types[0];
  if (schema.enum) return schema.enum.map(lit).join(' | ');
  switch (t) {
    case 'string':
      return 'string';
    case 'integer':
    case 'number':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'null':
      return 'null';
    case 'array':
      return `Array<${tsType(schema.items, indent, path)}>`;
    case 'object':
    case undefined:
      if (!schema.properties) return 'Record<string, unknown>';
      return objectType(schema, indent, path);
    default:
      return 'unknown';
  }
}
const wrapUnion = (s) => (s.includes(' | ') && !s.startsWith('{') ? `(${s})` : s);

function objectBody(schema, indent, path, extra = []) {
  const req = schema.required ? new Set(schema.required) : null;
  let out = '';
  for (const [name, prop] of Object.entries(schema.properties ?? {})) {
    const desc = (FIELD_DOCS[`${path}.${name}`] ?? prop.description ?? '').replace(' Same credits as before.', '');
    const optional = OPTIONAL.has(`${path}.${name}`) || (req ? !req.has(name) : /^Present (when|on)/.test(desc));
    out += jsdoc(desc, indent + '  ');
    out += `${indent}  ${name}${optional ? '?' : ''}: ${tsType(prop, indent + '  ', `${path}.${name}`)};\n`;
  }
  for (const [name, schemaJson, desc, optional] of extra) {
    if (schema.properties?.[name]) continue;
    out += jsdoc(desc, indent + '  ');
    out += `${indent}  ${name}${optional ? '?' : ''}: ${tsType(JSON.parse(schemaJson), indent + '  ', path)};\n`;
  }
  return out;
}
const objectType = (schema, indent, path) => `{\n${objectBody(schema, indent, path)}${indent}}`;

function emitSchema(name, schema) {
  const tsName = RENAME[name] ?? name;
  let out = jsdoc(schema.description);
  // allOf [ $ref, { object }, ...] -> interface X extends Ref { ... }
  if (schema.allOf && schema.allOf.length >= 2 && schema.allOf[0].$ref && schema.allOf.slice(1).every((s) => s.properties)) {
    const body = schema.allOf.slice(1).map((s, i, a) => objectBody(s, '', name, i === a.length - 1 ? EXTRA[name] : [])).join('');
    return `${out}export interface ${tsName} extends ${refName(schema.allOf[0].$ref)} {\n${body}}\n`;
  }
  if ((schema.type === 'object' || !schema.type) && schema.properties) {
    return `${out}export interface ${tsName} {\n${objectBody(schema, '', name, EXTRA[name])}}\n`;
  }
  return `${out}export type ${tsName} = ${tsType(schema, '', name)};\n`;
}

// ---------------------------------------------------------------- Routes

const routes = [];
const seen = new Set();
for (const [path, item] of Object.entries(spec.paths)) {
  for (const [method, op] of Object.entries(item)) {
    if (method !== 'get') throw new Error(`Only GET routes are supported, got ${method.toUpperCase()} ${path}`);
    const id = op.operationId;
    if (!NAMES[id]) throw new Error(`New operation ${id} (${path}): give it a name in NAMES (scripts/generate.mjs)`);
    seen.add(id);
    const [group, name] = NAMES[id];
    if (group !== 'root' && !path.startsWith(`/${group}/`)) throw new Error(`${id} (${path}) is listed under ${group} in NAMES`);
    const specParams = [...(op.parameters ?? [])];
    const kept = KEPT_PARAMS[id];
    if (kept && !specParams.some((p) => p.name === kept.param.name)) {
      specParams.splice(specParams.findIndex((p) => p.name === kept.after) + 1, 0, kept.param);
    }
    const params = specParams.map((p) => ({
      name: p.name,
      js: camel(p.name),
      in: p.in,
      type: p.schema?.type === 'boolean' ? 'boolean' : p.schema?.type === 'number' || p.schema?.type === 'integer' ? 'number' : 'string',
      required: !!p.required,
      ...(p.schema?.enum ? { enum: p.schema.enum } : {}),
      description: PARAM_DOCS[`${id}.${p.name}`] ?? PARAM_DOCS[p.name] ?? forSdk(p.description ?? ''),
    }));
    const specSummary = op.summary ?? '';
    const summary = SUMMARY[id] ?? specSummary;
    const beta = op['x-beta'] === true;
    let description = (op.description ?? '').trim();
    let docs;
    const m = description.match(/\s*Docs: (https:\/\/\S+)\s*$/);
    if (m) {
      docs = m[1];
      description = description.slice(0, m.index).trim();
    }
    if (beta) description = description.replace(/^Beta\.\s*/, '');
    // Most descriptions open with the summary (or its first words): say it once.
    const opening = description.split(/\.\s/)[0];
    if (specSummary && description.startsWith(specSummary)) description = description.slice(specSummary.length).replace(/^[.\s]+/, '');
    else if (specSummary && opening && specSummary.startsWith(opening)) description = description.slice(opening.length).replace(/^[.\s]+/, '');
    if (beta) description = `Beta. ${description}`.trim();
    if (NOTES[id]) description = `${description} ${NOTES[id]}`.trim();

    const schema = op.responses?.['200']?.content?.['application/json']?.schema ?? {};
    const dataSchema = schema.properties?.data;
    const paginated = !!schema.properties?.pagination;
    let item;
    let response;
    if (paginated) {
      item = ITEM_OVERRIDE[id] ?? tsType(dataSchema.items, '', id);
      response = `Page<${item}>`;
    } else if (RESPONSE_OVERRIDE[id]) {
      response = RESPONSE_OVERRIDE[id];
    } else if (dataSchema) {
      const t = INLINE_DATA_NAMES[id] ?? tsType(dataSchema, '', id);
      response = `HandleHaulResponse<${t}>`;
    } else {
      response = 'unknown';
    }

    const pathParam = params.find((p) => p.in === 'path' && p.name === (KEY_PARAM[id] ?? p.name));
    const keyParam = pathParam ?? params.find((p) => p.in === 'query' && p.required);
    const hasCursor = params.some((p) => p.name === 'cursor');
    routes.push({
      operationId: id,
      group,
      name,
      command: kebab(name),
      path,
      summary,
      description,
      docs,
      tag: op.tags?.[0] ?? '',
      beta,
      auth: !(Array.isArray(op.security) && op.security.length === 0),
      list: paginated,
      paginated: paginated && hasCursor,
      key: keyParam?.name,
      params,
      _item: item,
      _response: response,
      _dataSchema: dataSchema,
    });
  }
}
for (const id of Object.keys(NAMES)) if (!seen.has(id)) throw new Error(`NAMES lists ${id}, which is not in the spec any more`);

// ---------------------------------------------------------------- types.ts

let types = `// Generated by scripts/generate.mjs from spec/openapi.json (${spec.info.title} ${spec.info.version}). Do not edit.\n\n`;
// The schemas the routes reach, plus the envelopes and overrides.
const schemaNames = new Set(['Error', 'Meta', 'ListMeta', 'Pagination', ...Object.values(ITEM_OVERRIDE)]);
const collectRefs = (node) => {
  if (Array.isArray(node)) return node.forEach(collectRefs);
  if (!node || typeof node !== 'object') return;
  if (typeof node.$ref === 'string') {
    const n = node.$ref.split('/').pop();
    if (!schemaNames.has(n) && spec.components.schemas[n]) {
      schemaNames.add(n);
      collectRefs(spec.components.schemas[n]);
    }
  }
  for (const v of Object.values(node)) collectRefs(v);
};
for (const item of Object.values(spec.paths)) collectRefs(item);
for (const n of [...schemaNames]) collectRefs(spec.components.schemas[n]);
const sdkSchemas = Object.entries(spec.components.schemas).filter(([name]) => schemaNames.has(name));
for (const [name, schema] of sdkSchemas) types += emitSchema(name, schema) + '\n';
for (const r of routes) {
  if (INLINE_DATA_NAMES[r.operationId]) types += emitSchema(INLINE_DATA_NAMES[r.operationId], r._dataSchema) + '\n';
}
const codes = spec.components.schemas.Error.properties.error.properties.code.enum;
types += `/** Every \`error.code\` the API can send. */\nexport type ApiErrorCode =\n${codes.map((c) => `  | '${c}'`).join('\n')};\n`;

// ---------------------------------------------------------------- routes.ts

const publicRoute = ({ _item, _response, _dataSchema, ...r }) => r;
let routesTs = `// Generated by scripts/generate.mjs from spec/openapi.json (${spec.info.title} ${spec.info.version}). Do not edit.

/** Every platform the API covers, in the order the docs list them. */
export const PLATFORMS = ${JSON.stringify(Object.entries(PLATFORMS).map(([name, p]) => ({ name, title: p.title, about: p.about, beta: routes.some((r) => r.group === name && r.beta) })), null, 2)} as const;

/** \`instagram\`, \`tiktok\`, \`youtube\`, ... */
export type PlatformName = (typeof PLATFORMS)[number]['name'];

export interface RouteParam {
  /** Name on the wire (query string or path). */
  name: string;
  /** Name in SDK options (camelCase). */
  js: string;
  in: 'path' | 'query';
  type: 'string' | 'number' | 'boolean';
  required: boolean;
  enum?: readonly string[];
  description: string;
}

export interface RouteDef {
  operationId: string;
  /** The platform, or \`root\` (methods on the client itself). */
  group: PlatformName | 'root';
  /** SDK method name, e.g. \`followers\` in \`client.instagram.followers()\`. */
  name: string;
  /** CLI command, e.g. \`account-details\`. */
  command: string;
  /** Path under /v1, e.g. \`/instagram/users/{user}/followers\`. */
  path: string;
  summary: string;
  description: string;
  docs?: string;
  tag: string;
  /** true on platforms in beta: fields may still be added. */
  beta: boolean;
  /** false: no API key needed. */
  auth: boolean;
  /** Answers \`{ data: [...], pagination, meta }\`. */
  list: boolean;
  /** A list that takes \`cursor\` (has more pages). */
  paginated: boolean;
  /** The parameter passed positionally (path parameter, or a required query value such as \`q\`). */
  key?: string;
  params: readonly RouteParam[];
}

/** Every route of the HandleHaul API v1 (${routes.length} GET routes). */
export const ROUTES: readonly RouteDef[] = ${JSON.stringify(routes.map(publicRoute), null, 2)};
`;

// ---------------------------------------------------------------- resources.ts

const COMMON = {
  fresh: { iface: 'FreshOption' },
  cursor: { iface: 'CursorOption' },
  raw: { iface: 'RawOption' },
};

function paramTsType(p) {
  if (p.enum) return p.enum.map(lit).join(' | ');
  return p.type;
}

const ifaces = [];
const method = {}; // group -> code
const ctor = {}; // group -> code
for (const g of GROUPS) {
  method[g] = '';
  ctor[g] = '';
}

for (const r of routes) {
  const ifaceName = `${groupPrefix(r.group)}${pascal(r.name)}Params`;
  const extendsList = ['RequestOptions'];
  let body = '';
  const optionParams = r.params.filter((p) => p.name !== r.key);
  const pathOptions = optionParams.filter((p) => p.in === 'path');
  for (const p of optionParams) {
    if (COMMON[p.name]) {
      extendsList.push(COMMON[p.name].iface);
      continue;
    }
    body += jsdoc(p.description, '  ');
    body += `  ${p.js}${p.required ? '' : '?'}: ${paramTsType(p)}${ARRAY_OPTIONS.has(p.name) ? ' | string[]' : ''};\n`;
  }
  ifaces.push(
    `${jsdoc(`Options for \`${r.group === 'root' ? '' : `${r.group}.`}${r.name}()\` (GET /v1${r.path}).`)}export interface ${ifaceName} extends ${extendsList.join(', ')} {${body ? `\n${body}` : ''}}\n`,
  );
  const optsRequired = optionParams.some((p) => p.required);

  const keyP = r.params.find((p) => p.name === r.key);
  const keyIsArray = r.key === 'ids';
  const keyArg = keyP ? `${keyP.js}: ${keyIsArray ? 'string | string[]' : 'string'}` : '';
  const keyValue = keyP ? (keyIsArray ? `(Array.isArray(${keyP.js}) ? ${keyP.js}.join(',') : ${keyP.js})` : keyP.js) : '';
  const pathExpr =
    '`' +
    r.path.replace(/\{(\w+)\}/g, (_, n) => (n === r.key ? `\${enc(${camel(n)})}` : `\${encOption('${camel(n)}', o?.${camel(n)})}`)) +
    '`';
  const queryEntries = r.params
    .filter((p) => p.in === 'query')
    .map((p) =>
      p.name === r.key
        ? `${p.name}: ${keyValue}`
        : ARRAY_OPTIONS.has(p.name)
          ? `${p.name}: Array.isArray(o.${p.js}) ? o.${p.js}.join(',') : o.${p.js}`
          : `${p.name}: o.${p.js}`,
    );
  const queryObj = queryEntries.length ? `{ ${queryEntries.join(', ')} }` : '{}';

  const doc = [
    r.summary + (r.summary.endsWith('.') ? '' : '.'),
    r.description,
    '',
    `\`GET /v1${r.path}\`${r.docs ? ` · ${r.docs}` : ''}`,
    ...(keyP?.description ? ['', `@param ${keyP.js} ${keyP.description}`] : []),
  ]
    .filter((l, i, a) => !(l === '' && a[i - 1] === ''))
    .join('\n')
    .replace(/\n\n\n+/g, '\n\n');
  const indent = '  ';

  if (r.paginated) {
    const type = METHOD_TYPE_OVERRIDE[r.operationId] ?? (keyP ? `ListMethod<${r._item}, ${ifaceName}>` : `KeylessListMethod<${r._item}, ${ifaceName}>`);
    method[r.group] += jsdoc(doc + '\n\nReturns one page. `.iterate()` walks every item, `.pages()` every page.', indent);
    method[r.group] += `${indent}readonly ${r.name}: ${type};\n\n`;
    const core = r.group === 'root' ? 'this' : 'core';
    ctor[r.group] += keyP
      ? `    this.${r.name} = ${core}._list<${r._item}, ${ifaceName}>((${pathOptions.length ? `${keyP.js}, o` : r.path.includes('{') ? keyP.js : ''}) => ${pathExpr}, (${keyP.in === 'query' ? keyP.js : `_${keyP.js}`}, o) => (${queryObj}))${METHOD_TYPE_OVERRIDE[r.operationId] ? ` as unknown as ${type}` : ''};\n`
      : `    this.${r.name} = ${core}._keylessList<${r._item}, ${ifaceName}>(${pathExpr}, (o) => (${queryObj}));\n`;
  } else {
    const core = r.group === 'root' ? 'this' : 'this.core';
    const optsArg = `o: ${ifaceName}${optsRequired ? '' : ' = {}'}`;
    const args = [keyArg, optsArg].filter(Boolean).join(', ');
    method[r.group] += jsdoc(doc, indent);
    // async: a missing option rejects the promise.
    method[r.group] += `${indent}${pathOptions.length ? 'async ' : ''}${r.name}(${args}): Promise<${r._response}> {\n`;
    method[r.group] += `${indent}  return ${core}.get(${pathExpr}, ${queryObj}, o${r.auth ? '' : ', false'});\n${indent}}\n\n`;
  }
}

const usedTypes = new Set();
for (const r of routes) for (const m of (r._response + ' ' + (r._item ?? '')).matchAll(/\b([A-Z]\w+)\b/g)) usedTypes.add(m[1]);
const generatedNames = new Set([
  ...sdkSchemas.map(([n]) => RENAME[n] ?? n),
  ...Object.values(INLINE_DATA_NAMES),
]);
for (const t of usedTypes) if (!generatedNames.has(t)) usedTypes.delete(t);

function groupClass(g) {
  const { cls, title, about } = PLATFORMS[g];
  const beta = routes.some((r) => r.group === g && r.beta);
  return `/** ${title}${beta ? ' (beta)' : ''}: ${about}. */
export class ${cls} {
  private readonly core: HandleHaulCore;

${method[g].trimEnd()}

  constructor(core: HandleHaulCore) {
    this.core = core;
${ctor[g]}  }
}
`;
}

const resources = `// Generated by scripts/generate.mjs from spec/openapi.json (${spec.info.title} ${spec.info.version}). Do not edit.
import { HandleHaulCore, enc, encOption } from '../core.js';
import type { HandleHaulOptions, IterateOptions, KeylessListMethod, ListMethod, RequestOptions } from '../core.js';
import type { HandleHaulResponse, Page, Status, TikTokSearchResultFor, TikTokSearchType } from '../types.js';
import type { ${[...usedTypes].sort().join(', ')} } from './types.js';

export interface FreshOption {
  /** true asks for fresh data. */
  fresh?: boolean;
}
export interface CursorOption {
  /** \`pagination.next_cursor\` from the previous page (opaque: pass it back as-is). */
  cursor?: string;
}
export interface RawOption {
  /** true returns TikTok's raw JSON in \`data\` instead of HandleHaul's fields (same price; \`data\` is then untyped). */
  raw?: boolean;
}

${ifaces.join('\n')}
/** \`tiktok.search()\`: the row type follows \`type\` (users -> TikTokUser, music -> TikTokMusic, live -> TikTokLive, else TikTokPost). */
export interface TikTokSearchMethod {
  <K extends TikTokSearchType | undefined = undefined>(q: string, options?: TikTokSearchParams & { type?: K }): Promise<Page<TikTokSearchResultFor<K>>>;
  iterate<K extends TikTokSearchType | undefined = undefined>(
    q: string,
    options?: TikTokSearchParams & IterateOptions & { type?: K },
  ): AsyncIterableIterator<TikTokSearchResultFor<K>>;
  pages<K extends TikTokSearchType | undefined = undefined>(
    q: string,
    options?: TikTokSearchParams & IterateOptions & { type?: K },
  ): AsyncIterableIterator<Page<TikTokSearchResultFor<K>>>;
}

${Object.keys(PLATFORMS).map(groupClass).join('\n')}
/** Account and utility methods, available on the client itself. */
export class HandleHaulRoot extends HandleHaulCore {
${method.root.trimEnd()}
}

/** One property per platform. \`HandleHaul\` is built on it. */
export class HandleHaulPlatforms extends HandleHaulRoot {
${Object.entries(PLATFORMS)
  .map(([g, p]) => `  /** ${p.title}${routes.some((r) => r.group === g && r.beta) ? ' (beta)' : ''}: ${p.about}. */\n  readonly ${g}: ${p.cls};`)
  .join('\n')}

  constructor(options: HandleHaulOptions = {}) {
    super(options);
${Object.entries(PLATFORMS)
  .map(([g, p]) => `    this.${g} = new ${p.cls}(this);`)
  .join('\n')}
  }
}
`;

// ---------------------------------------------------------------- api.md

const signature = (r) => {
  const keyP = r.params.find((p) => p.name === r.key);
  const opts = r.params.filter((p) => p.name !== r.key && !COMMON[p.name]);
  const o = opts.length ? `{ ${opts.map((p) => `${p.js}${p.required ? '' : '?'}`).join(', ')} }` : '';
  return `${r.group === 'root' ? '' : `${r.group}.`}${r.name}(${[keyP?.js, o].filter(Boolean).join(', ')})`;
};
const returnsText = (r) => (r.list ? `page of \`${r._item.replace(/\|/g, '\\|')}\`` : `\`${r._response.replace(/^HandleHaulResponse<(.*)>$/, '$1').replace(/^\{ data: (\w+) \}$/, '$1')}\``);
const row = (r) => `| \`${signature(r)}\` | \`GET /v1${r.path}\` | ${returnsText(r)}${r.paginated ? ' (iterable)' : ''} |`;
const table = (g) => `| Method | Endpoint | Returns |\n|---|---|---|\n${routes.filter((r) => r.group === g).map(row).join('\n')}\n`;
const apiMd = `# Methods

Generated from the [OpenAPI document](https://api.handlehaul.com/openapi.json) by \`scripts/generate.mjs\`. Do not edit.

- Every method takes \`signal\`, \`timeout\`, \`maxRetries\` and \`headers\` in its options. Data methods also take \`fresh: true\`, and TikTok methods (except transcripts) \`raw: true\`.
- Methods marked "iterable" take \`cursor\` and have \`.iterate()\` and \`.pages()\`. The other lists answer in one page.
- Beta platforms may get new fields.

## Account

${table('root')}
${Object.entries(PLATFORMS)
  .map(([g, p]) => `## ${p.title}${routes.some((r) => r.group === g && r.beta) ? ' (beta)' : ''}\n\n${table(g)}`)
  .join('\n')}`;

mkdirSync(new URL('src/generated/', root), { recursive: true });
writeFileSync(new URL('src/generated/types.ts', root), types);
writeFileSync(new URL('src/generated/routes.ts', root), routesTs);
writeFileSync(new URL('src/generated/resources.ts', root), resources);
writeFileSync(new URL('api.md', root), apiMd);
console.log(`Generated ${routes.length} routes on ${Object.keys(PLATFORMS).length} platforms, ${sdkSchemas.length} schemas.`);
