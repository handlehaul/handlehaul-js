/**
 * The `handlehaul` command line. Commands come from the route table, so every
 * API route is a command:
 *
 *   handlehaul <platform> <command> [arg] [options]
 *   handlehaul tiktok profile nasa
 *   handlehaul instagram followers natgeo --pages 3
 *   handlehaul reddit subreddit-posts python --sort top
 */
import { HandleHaul } from '../client.js';
import type { Query } from '../core.js';
import { HandleHaulError } from '../errors.js';
import { PLATFORMS, ROUTES, type PlatformName, type RouteDef, type RouteParam } from '../generated/routes.js';
import type { Page } from '../types.js';
import { VERSION } from '../version.js';

export interface CliIO {
  env?: Record<string, string | undefined>;
  fetch?: typeof fetch;
  stdout?: (text: string) => void;
  stderr?: (text: string) => void;
}

const ALIASES: Record<string, PlatformName> = { ig: 'instagram', tt: 'tiktok', yt: 'youtube', twitter: 'x' };
const platformOf = (word: string): PlatformName | undefined =>
  PLATFORMS.find((p) => p.name === word.toLowerCase())?.name ?? (Object.hasOwn(ALIASES, word.toLowerCase()) ? ALIASES[word.toLowerCase()] : undefined);
const aliasOf = (name: PlatformName) => Object.keys(ALIASES).find((a) => ALIASES[a] === name);
const titleOf = (name: PlatformName) => PLATFORMS.find((p) => p.name === name)!.title;

interface GlobalFlag {
  flag: string;
  value?: string;
  help: string;
}
const GLOBAL_FLAGS: GlobalFlag[] = [
  { flag: 'key', value: 'key', help: 'API key (default: $HANDLEHAUL_API_KEY or $HANDLEHAUL_KEY)' },
  { flag: 'pages', value: 'n', help: 'Fetch n pages of a list and merge them (each page is billed)' },
  { flag: 'all', help: 'Follow the cursor to the last page (each page is billed)' },
  { flag: 'limit', value: 'n', help: 'Stop after n items of a list' },
  { flag: 'data', help: 'Print only `data`, without pagination and meta' },
  { flag: 'jsonl', help: 'Print list items one JSON object per line' },
  { flag: 'compact', help: 'Print JSON on one line' },
  { flag: 'base-url', value: 'url', help: 'API base URL (default: https://api.handlehaul.com/v1)' },
  { flag: 'timeout', value: 'ms', help: 'Timeout per attempt in milliseconds (default 60000)' },
  { flag: 'retries', value: 'n', help: 'Retries on 429/5xx/network errors (default 2)' },
  { flag: 'help', help: 'Show help (also: handlehaul <platform> <command> --help)' },
  { flag: 'version', help: 'Print the version' },
];
const GLOBAL_BOOL = new Set(GLOBAL_FLAGS.filter((f) => !f.value).map((f) => f.flag));
const GLOBAL_VALUE = new Set(GLOBAL_FLAGS.filter((f) => f.value).map((f) => f.flag));

const kebab = (s: string) => s.replace(/_/g, '-');
const pad = (s: string, n: number) => (s.length >= n ? `${s}  ` : s + ' '.repeat(n - s.length));

class UsageError extends Error {}

/** Positional placeholder for a route, e.g. `<user>`, `<q>`, `[url]`. */
function argLabel(r: RouteDef): string {
  if (r.key) return `<${r.key}>`;
  const positional = positionalFallback(r);
  return positional ? `[${positional.name}]` : '';
}

/** Routes without a key still take a positional `q` or `url` when they have one (place search, transcript by URL). */
function positionalFallback(r: RouteDef): RouteParam | undefined {
  if (r.key) return undefined;
  return r.params.find((p) => p.name === 'q' || p.name === 'url');
}

function commandLine(r: RouteDef): string {
  const head = r.group === 'root' ? 'handlehaul' : `handlehaul ${r.group}`;
  return [head, r.command, argLabel(r)].filter(Boolean).join(' ');
}

function routesOf(group: RouteDef['group']) {
  return ROUTES.filter((r) => r.group === group);
}

function listCommands(group: RouteDef['group']): string {
  const rows = routesOf(group).map((r) => [`${r.command} ${argLabel(r)}`.trim(), r.summary] as const);
  const width = Math.max(...rows.map(([c]) => c.length)) + 2;
  return rows.map(([c, s]) => `  ${pad(c, width)}${s}`).join('\n');
}

/** One line per platform with its command names, wrapped. */
function platformList(): string {
  const width = Math.max(...PLATFORMS.map((p) => p.name.length)) + 2;
  return PLATFORMS.map((p) => {
    const lines: string[] = [];
    let line = '';
    for (const name of routesOf(p.name).map((r) => r.command)) {
      if (line && line.length + name.length + 2 > 96 - width) {
        lines.push(`${line},`);
        line = name;
      } else line = line ? `${line}, ${name}` : name;
    }
    lines.push(line);
    return lines.map((l, i) => `  ${i === 0 ? pad(p.name, width) : ' '.repeat(width)}${l}`).join('\n');
  }).join('\n');
}

function globalHelp(): string {
  const width = Math.max(...GLOBAL_FLAGS.map((f) => `--${f.flag}${f.value ? ` <${f.value}>` : ''}`.length)) + 2;
  const flags = GLOBAL_FLAGS.map((f) => `  ${pad(`--${f.flag}${f.value ? ` <${f.value}>` : ''}`, width)}${f.help}`).join('\n');
  return `handlehaul ${VERSION}: public social media data from the command line (https://handlehaul.com)

Usage
  handlehaul <platform> <command> [arg] [options]
  handlehaul account | status | resolve <url>

Platforms and their commands
${platformList()}

  Short names: ${Object.entries(ALIASES).map(([a, p]) => `${a} = ${p}`).join(', ')}

Account and utilities
${listCommands('root')}

Options
${flags}

Every route option is a flag too (e.g. --sort views, --type users, --lang en, --fresh).
Run "handlehaul <platform> --help" for what each command does, and
"handlehaul <platform> <command> --help" for its options.

Examples
  npx handlehaul tiktok profile nasa
  npx handlehaul youtube transcript dQw4w9WgXcQ
  npx handlehaul instagram followers natgeo --pages 3
  npx handlehaul instagram following natgeo --limit 50 --jsonl
  npx handlehaul tiktok search "space shuttle" --type videos --region US
  npx handlehaul reddit subreddit-posts python --sort top --time week --limit 50
  npx handlehaul account

Output is JSON on stdout; errors are JSON on stderr with exit code 1 (2 for usage errors).
Get an API key: https://api.handlehaul.com/signup · Docs: https://api.handlehaul.com/docs`;
}

function groupHelp(group: PlatformName): string {
  const alias = aliasOf(group);
  return `handlehaul ${group} <command> [arg] [options]${alias ? `   (short: handlehaul ${alias})` : ''}

${titleOf(group)} commands${PLATFORMS.find((p) => p.name === group)!.beta ? ' (beta)' : ''}
${listCommands(group)}

Run "handlehaul ${group} <command> --help" for a command's options, "handlehaul --help" for global options.`;
}

function flagFor(p: RouteParam): string {
  const value = p.type === 'boolean' ? '' : ` <${p.enum ? p.enum.join('|') : p.type === 'number' ? 'number' : p.name}>`;
  return `--${kebab(p.name)}${value}`;
}

function commandHelp(r: RouteDef): string {
  const lines = [`${commandLine(r)} [options]`, '', r.summary + (r.description ? `\n${r.description}` : ''), `GET /v1${r.path}`];
  const key = r.params.find((p) => p.name === r.key) ?? positionalFallback(r);
  if (key) lines.push('', 'Argument', `  <${key.name}>  ${key.description || (key.required ? 'Required.' : '')}`.trimEnd());
  const opts = r.params.filter((p) => p !== key);
  if (opts.length) {
    const width = Math.max(...opts.map((p) => flagFor(p).length)) + 2;
    lines.push('', 'Options');
    for (const p of opts) lines.push(`  ${pad(flagFor(p), width)}${p.required ? '(required) ' : ''}${p.description}`.trimEnd());
  }
  if (r.paginated) lines.push('', 'Pagination: --pages <n>, --all, --limit <n>, --jsonl (each page is one billed call).');
  if (r.docs) lines.push('', `Docs: ${r.docs}`);
  return lines.join('\n');
}

interface Parsed {
  positionals: string[];
  flags: Map<string, string | true>;
}

function parseArgs(argv: string[]): Parsed {
  const positionals: string[] = [];
  const flags = new Map<string, string | true>();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') {
      positionals.push(...argv.slice(i + 1));
      break;
    }
    if (a === '-h') {
      flags.set('help', true);
    } else if (a === '-v' || a === '-V') {
      flags.set('version', true);
    } else if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      const name = (eq === -1 ? a.slice(2) : a.slice(2, eq)).replace(/_/g, '-');
      if (eq !== -1) {
        flags.set(name, a.slice(eq + 1));
      } else if (GLOBAL_BOOL.has(name)) {
        flags.set(name, true);
      } else {
        const next = argv[i + 1];
        // A value follows unless the next token is another flag; route booleans are resolved later.
        if (next !== undefined && !next.startsWith('--') && (GLOBAL_VALUE.has(name) || !BOOLEAN_PARAMS.has(name))) {
          flags.set(name, next);
          i++;
        } else {
          flags.set(name, true);
        }
      }
    } else {
      positionals.push(a);
    }
  }
  return { positionals, flags };
}

/** Flags that are boolean on every route that has them (`--fresh`, `--raw`, `--strict-order`). */
const BOOLEAN_PARAMS = new Set(
  ROUTES.flatMap((r) => r.params.filter((p) => p.type === 'boolean').map((p) => kebab(p.name))),
);

function toInt(name: string, v: string | true | undefined): number | undefined {
  if (v === undefined) return undefined;
  const n = Number(v);
  if (v === true || !Number.isInteger(n) || n < 0) throw new UsageError(`--${name} needs a whole number`);
  return n;
}

function toValue(p: RouteParam, v: string | true): string | number | boolean {
  if (p.type === 'boolean') {
    if (v === true || v === 'true' || v === '1') return true;
    if (v === 'false' || v === '0') return false;
    throw new UsageError(`--${kebab(p.name)} is true or false`);
  }
  if (v === true) throw new UsageError(`--${kebab(p.name)} needs a value`);
  if (p.type === 'number') {
    const n = Number(v);
    if (!Number.isFinite(n)) throw new UsageError(`--${kebab(p.name)} needs a number`);
    return n;
  }
  if (p.enum && !p.enum.includes(v)) throw new UsageError(`--${kebab(p.name)} is one of: ${p.enum.join(', ')}`);
  return v;
}

function findRoute(positionals: string[]): { route?: RouteDef; rest: string[]; group?: PlatformName } {
  const [first, second, ...rest] = positionals;
  const platform = first ? platformOf(first) : undefined;
  if (platform) {
    if (!second) return { group: platform, rest: [] };
    const route = routesOf(platform).find((r) => r.command === second || r.name === second);
    if (!route) throw new UsageError(`Unknown ${titleOf(platform)} command "${second}". Run "handlehaul ${platform} --help".`);
    return { route, rest, group: platform };
  }
  const route = routesOf('root').find((r) => r.command === first);
  if (!route) throw new UsageError(`Unknown command "${first}". Run "handlehaul --help".`);
  return { route, rest: positionals.slice(1) };
}

/** Runs the CLI and resolves to the exit code. */
export async function run(argv: string[], io: CliIO = {}): Promise<number> {
  const out = io.stdout ?? ((t: string) => process.stdout.write(t + '\n'));
  const err = io.stderr ?? ((t: string) => process.stderr.write(t + '\n'));
  const env = io.env ?? (typeof process !== 'undefined' ? process.env : {});

  let parsed: Parsed;
  try {
    parsed = parseArgs(argv);
    const { flags, positionals } = parsed;
    if (flags.get('version')) {
      out(VERSION);
      return 0;
    }
    if (positionals.length === 0) {
      (flags.get('help') ? out : err)(globalHelp());
      return flags.get('help') ? 0 : 2;
    }
    const { route, rest, group } = findRoute(positionals);
    if (!route) {
      out(groupHelp(group!));
      return flags.get('help') ? 0 : 2;
    }
    if (flags.get('help')) {
      out(commandHelp(route));
      return 0;
    }

    // Arguments -> path and query
    const keyParam = route.params.find((p) => p.name === route.key) ?? positionalFallback(route);
    if (rest.length > (keyParam ? 1 : 0)) throw new UsageError(`Too many arguments. Usage: ${commandLine(route)} [options]`);
    const values = new Map<string, string | number | boolean>();
    if (keyParam && rest[0] !== undefined) values.set(keyParam.name, rest[0]);
    const known = new Set([...GLOBAL_FLAGS.map((f) => f.flag)]);
    for (const p of route.params) {
      known.add(kebab(p.name));
      const v = flags.get(kebab(p.name));
      if (v !== undefined) {
        if (p === keyParam && values.has(p.name)) throw new UsageError(`Give ${p.name} once (argument or --${kebab(p.name)}).`);
        values.set(p.name, toValue(p, v));
      }
    }
    for (const name of flags.keys()) {
      if (!known.has(name)) {
        const opts = route.params.filter((p) => p !== keyParam).map((p) => `--${kebab(p.name)}`);
        throw new UsageError(`Unknown option --${name} for "${commandLine(route)}".${opts.length ? ` Options: ${opts.join(', ')}.` : ''}`);
      }
    }
    for (const p of route.params) {
      if (p.required && !values.has(p.name)) {
        throw new UsageError(
          p === keyParam ? `Missing <${p.name}>. Usage: ${commandLine(route)} [options]` : `Missing --${kebab(p.name)}. ${p.description}`,
        );
      }
    }
    if (keyParam && !keyParam.required && !values.has(keyParam.name) && route.operationId === 'tiktokTranscriptByUrl' && !values.has('id')) {
      throw new UsageError(`Give a TikTok video URL or --id. Usage: ${commandLine(route)} [options]`);
    }
    let path = route.path;
    const query: Query = {};
    for (const p of route.params) {
      const v = values.get(p.name);
      if (v === undefined) continue;
      if (p.in === 'path') path = path.replace(`{${p.name}}`, encodeURIComponent(String(v).trim()));
      else query[p.name] = v;
    }

    const pages = toInt('pages', flags.get('pages'));
    const limit = toInt('limit', flags.get('limit'));
    const all = flags.get('all') === true;
    const timeout = toInt('timeout', flags.get('timeout'));
    const maxRetries = toInt('retries', flags.get('retries'));
    const baseURL = flags.get('base-url');
    const keyFlag = flags.get('key');
    if (keyFlag === true || baseURL === true) throw new UsageError(`--${keyFlag === true ? 'key' : 'base-url'} needs a value`);
    if (pages !== undefined && pages < 1) throw new UsageError('--pages needs a number of 1 or more');
    if ((pages !== undefined || all || limit !== undefined) && !route.paginated && !route.list) {
      throw new UsageError(`"${commandLine(route)}" is not a list: --pages, --all and --limit do not apply.`);
    }

    const apiKey = (keyFlag ?? env.HANDLEHAUL_API_KEY ?? env.HANDLEHAUL_KEY ?? '').trim();
    if (route.auth && !apiKey) {
      err(
        JSON.stringify(
          {
            error: {
              status: 401,
              code: 'missing_api_key',
              message: 'No API key. Set HANDLEHAUL_API_KEY (or HANDLEHAUL_KEY) or pass --key. Get a key at https://api.handlehaul.com/signup',
            },
          },
          null,
          2,
        ),
      );
      return 1;
    }
    const client = new HandleHaul({
      apiKey,
      baseURL: baseURL ?? env.HANDLEHAUL_BASE_URL,
      fetch: io.fetch,
      timeout,
      maxRetries,
      defaultHeaders: { 'User-Agent': `handlehaul-cli/${VERSION}` },
      onWarning: (m) => err(`warning: ${m}`),
    });
    const format = (v: unknown) => JSON.stringify(v, null, flags.get('compact') ? undefined : 2);
    const jsonl = flags.get('jsonl') === true;
    const dataOnly = flags.get('data') === true;

    if (!route.list) {
      const res = await client.get<{ data: unknown }>(path, query, {}, route.auth);
      out(format(dataOnly ? res.data : res));
      return 0;
    }

    const maxPages = all ? undefined : route.paginated ? (pages ?? (limit !== undefined ? undefined : 1)) : 1;
    const merged: unknown[] = [];
    let last: Page<unknown> | undefined;
    let pageCount = 0;
    let credits = 0;
    let truncated = false;
    const iter = route.paginated
      ? client.paginate<unknown>(path, query, { maxPages, limit, cursor: query.cursor as string | undefined }, route.auth)
      : (async function* () {
          yield await client.get<Page<unknown>>(path, query, {}, route.auth);
        })();
    outer: for await (const page of iter) {
      last = page;
      pageCount++;
      credits += Number(page.meta?.credits_charged ?? 0);
      truncated ||= page.meta?.truncated === true;
      for (const item of page.data ?? []) {
        if (limit !== undefined && merged.length >= limit) break outer;
        merged.push(item);
        if (jsonl) out(JSON.stringify(item));
      }
    }
    // Rows alone cannot say that the list ended early. meta.warning, when sent, already did.
    if ((jsonl || dataOnly) && truncated && !last?.meta?.warning) err('warning: the list ended early (meta.truncated)');
    if (jsonl) return 0;
    if (dataOnly) {
      out(format(merged));
      return 0;
    }
    if (pageCount <= 1 && limit === undefined) {
      out(format(last));
      return 0;
    }
    out(
      format({
        data: merged,
        pagination: last?.pagination ?? null,
        meta: { ...(last?.meta ?? {}), ...(truncated ? { truncated } : {}), pages: pageCount, credits_charged: credits },
      }),
    );
    return 0;
  } catch (e) {
    if (e instanceof UsageError) {
      err(`handlehaul: ${e.message}`);
      return 2;
    }
    if (e instanceof HandleHaulError) {
      err(JSON.stringify({ error: e.toJSON() }, null, 2));
      return 1;
    }
    err(`handlehaul: ${(e as Error)?.stack ?? e}`);
    return 1;
  }
}
