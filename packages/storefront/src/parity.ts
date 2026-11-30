/**
 * Storefront parity: a CI tool that proves a store migration changed nothing observable.
 *
 * `paritySnapshot` crawls a running store (its sitemap plus an explicit URL list) and records, per URL, what a
 * crawler or a browser can observe: HTTP status, redirect target, a configurable set of response headers,
 * `Set-Cookie` shape (never values), `<title>`, canonical, hreflang, robots meta and the JSON-LD `@type`s. It also
 * records the set of URLs the sitemap announces. `parityDiff` compares two snapshots.
 *
 * Everything is driven by options (headers, sitemap path, URL list, origin aliases); nothing is store- or
 * vertical-specific. Uses only global `fetch`, so it runs wherever the SDK runs and is tested against a fixture server.
 *
 * Snapshot properties:
 *  - Deterministic: keys sorted, arrays sorted, no timestamps, no host (same-origin URLs become paths), so a
 *    snapshot of staging and one of production compare equal when the stores are equivalent.
 *  - Diff-friendly: one value per line when serialized with {@link serializeSnapshot}.
 *  - Private: cookie values, nonces and request-header values are never stored.
 */
import type { FetchLike } from './client.js'

export const PARITY_SNAPSHOT_VERSION = 1

/** Headers recorded when the caller does not choose its own. Lower-case. */
export const DEFAULT_PARITY_HEADERS: readonly string[] = [
  'cache-control',
  'content-language',
  'content-security-policy',
  'content-type',
  'link',
  'vary',
  'x-robots-tag',
]

export type ParityOptions = {
  /** Store address, e.g. `https://staging.example.com`. */
  baseUrl: string
  /** Extra paths or URLs to probe besides the sitemap. */
  urls?: readonly string[]
  /** Sitemap path or URL. `null` skips the sitemap. Default `/sitemap.xml`. */
  sitemap?: string | null
  /** Response headers to record (case-insensitive). Default {@link DEFAULT_PARITY_HEADERS}. */
  headers?: readonly string[]
  /** Other origins that mean "this store" (e.g. the production domain on a staging crawl); folded into paths. */
  aliasOrigins?: readonly string[]
  /** Request headers to send (e.g. `Accept-Language`). Only the NAMES are stored in the snapshot. */
  requestHeaders?: Readonly<Record<string, string>>
  /** Probe at most this many URLs; the snapshot is marked `truncated`. Default: no limit. */
  limit?: number
  concurrency?: number
  timeoutMs?: number
  userAgent?: string
  fetch?: FetchLike
}

export type ParityPage = {
  status?: number
  error?: string
  /** Redirect target (path when same-origin). */
  location?: string
  headers?: Record<string, string>
  /** Cookie name -> attribute list without values (`HttpOnly; Path=/; Max-Age=60`). */
  setCookie?: Record<string, string>
  lang?: string
  title?: string
  canonical?: string
  robots?: string
  hreflang?: Record<string, string>
  /** JSON-LD `@type`s, sorted (duplicates kept). */
  jsonLd?: string[]
}

export type ParitySnapshot = {
  version: number
  config: { headers: string[]; sitemap: string | null; urls: string[]; requestHeaders: string[]; limit?: number }
  sitemap: { status?: number; error?: string; urls: string[]; hreflang?: Record<string, Record<string, string>>; truncated?: boolean }
  pages: Record<string, ParityPage>
}

export type ParityChange = { path: string; kind: 'added' | 'removed' | 'changed'; before?: unknown; after?: unknown }

const MAX_HTML = 2_000_000
const MAX_SITEMAPS = 50

function safeOrigin(a: string): string {
  try {
    return new URL(a).origin
  } catch {
    return ''
  }
}

/** Folds `url` into a path (+query) when it points at the store, else returns it absolute. Null when unparsable. */
export function normalizeUrl(url: string, base: string, aliases: readonly string[] = []): string | null {
  let u: URL
  try {
    u = new URL(url, base)
  } catch {
    return null
  }
  const own = new Set([new URL(base).origin, ...aliases.map(safeOrigin)].filter(Boolean))
  u.hash = ''
  return own.has(u.origin) ? u.pathname + u.search : u.href
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function parseAttrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {}
  const re = /([^\s=/<>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g
  const inner = tag.replace(/^<\s*[a-z0-9-]+/i, '')
  for (let m = re.exec(inner); m; m = re.exec(inner)) {
    const k = m[1]!.toLowerCase()
    if (!(k in out)) out[k] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '')
  }
  return out
}

/** Pulls every `@type` out of a JSON-LD value (arrays, `@graph`). */
function ldTypes(node: unknown, out: string[]): void {
  if (Array.isArray(node)) return node.forEach((n) => ldTypes(n, out))
  if (!node || typeof node !== 'object') return
  const o = node as Record<string, unknown>
  const t = o['@type']
  if (typeof t === 'string') out.push(t)
  else if (Array.isArray(t)) out.push(...t.filter((x): x is string => typeof x === 'string'))
  if (o['@graph']) ldTypes(o['@graph'], out)
}

/** What a crawler reads out of an HTML document. Exported for tests and reuse. */
export function extractHtmlFacts(
  html: string,
  base: string,
  aliases: readonly string[] = [],
): Pick<ParityPage, 'lang' | 'title' | 'canonical' | 'robots' | 'hreflang' | 'jsonLd'> {
  const facts: ReturnType<typeof extractHtmlFacts> = {}
  const doc = html.slice(0, MAX_HTML)
  const htmlTag = /<html\b[^>]*>/i.exec(doc)
  if (htmlTag) {
    const lang = parseAttrs(htmlTag[0]).lang
    if (lang) facts.lang = lang
  }
  const title = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(doc)
  if (title) facts.title = decodeEntities(title[1]!).replace(/\s+/g, ' ').trim()
  const hreflang: Record<string, string> = {}
  for (const m of doc.matchAll(/<link\b[^>]*>/gi)) {
    const a = parseAttrs(m[0])
    const rel = (a.rel ?? '').toLowerCase().split(/\s+/)
    if (rel.includes('canonical') && a.href !== undefined && facts.canonical === undefined) {
      facts.canonical = normalizeUrl(a.href, base, aliases) ?? a.href
    } else if (rel.includes('alternate') && a.hreflang && a.href !== undefined) {
      hreflang[a.hreflang.toLowerCase()] = normalizeUrl(a.href, base, aliases) ?? a.href
    }
  }
  if (Object.keys(hreflang).length) facts.hreflang = hreflang
  for (const m of doc.matchAll(/<meta\b[^>]*>/gi)) {
    const a = parseAttrs(m[0])
    if ((a.name ?? '').toLowerCase() === 'robots' && a.content !== undefined) {
      facts.robots = a.content
        .toLowerCase()
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .sort()
        .join(', ')
      break
    }
  }
  const types: string[] = []
  for (const m of doc.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if ((parseAttrs(`<script${m[1]}>`).type ?? '').toLowerCase() !== 'application/ld+json') continue
    try {
      const before = types.length
      ldTypes(JSON.parse(m[2]!), types)
      if (types.length === before) types.push('(untyped)')
    } catch {
      types.push('(invalid)')
    }
  }
  if (types.length) facts.jsonLd = types.sort()
  return facts
}

/** CSP nonces change on every request; the policy shape is what matters. */
function normalizeHeader(name: string, value: string): string {
  const v = value.trim().replace(/\s+/g, ' ')
  if (name === 'vary') {
    return v
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
      .sort()
      .join(', ')
  }
  if (name.startsWith('content-security-policy')) return v.replace(/'nonce-[^']*'/g, "'nonce-*'")
  return v
}

const COOKIE_ATTRS: Record<string, string> = { httponly: 'HttpOnly', samesite: 'SameSite', 'max-age': 'Max-Age' }

/** `name=value; Path=/; Expires=...` -> [name, "Path=/; Expires"]: value and dates dropped, policy kept. */
export function describeCookie(raw: string): [string, string] {
  const [first = '', ...attrs] = raw.split(';')
  const name = first.split('=')[0]!.trim()
  const parts = attrs
    .map((a) => a.trim())
    .filter(Boolean)
    .map((a) => {
      const eq = a.indexOf('=')
      const k = (eq > 0 ? a.slice(0, eq) : a).trim()
      const key = COOKIE_ATTRS[k.toLowerCase()] ?? k.charAt(0).toUpperCase() + k.slice(1).toLowerCase()
      return key === 'Expires' || eq < 0 ? key : `${key}=${a.slice(eq + 1).trim()}`
    })
    .sort()
  return [name, parts.join('; ')]
}

export function parseSitemap(xml: string): { kind: 'index' | 'urlset'; locs: string[]; hreflang: Record<string, Record<string, string>> } {
  const kind = /<sitemapindex\b/i.test(xml) ? 'index' : 'urlset'
  const locs: string[] = []
  const hreflang: Record<string, Record<string, string>> = {}
  const block = kind === 'index' ? /<sitemap\b[^>]*>([\s\S]*?)<\/sitemap>/gi : /<url\b[^>]*>([\s\S]*?)<\/url>/gi
  for (const m of xml.matchAll(block)) {
    const loc = /<loc\b[^>]*>([\s\S]*?)<\/loc>/i.exec(m[1]!)
    if (!loc) continue
    const href = decodeEntities(loc[1]!.replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, '').trim())
    locs.push(href)
    for (const l of m[1]!.matchAll(/<xhtml:link\b[^>]*>/gi)) {
      const a = parseAttrs(l[0])
      if (a.hreflang && a.href) (hreflang[href] ??= {})[a.hreflang.toLowerCase()] = a.href
    }
  }
  return { kind, locs, hreflang }
}

async function pool<T, R>(items: readonly T[], n: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let next = 0
  const worker = async () => {
    for (let i = next++; i < items.length; i = next++) out[i] = await fn(items[i]!)
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(n, items.length)) }, worker))
  return out
}

function errName(e: unknown): string {
  const n = e instanceof Error ? e.name : 'Error'
  return n === 'TimeoutError' || n === 'AbortError' ? 'timeout' : 'network'
}

const byKey = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** Crawls the store and returns a deterministic snapshot. */
export async function paritySnapshot(opts: ParityOptions): Promise<ParitySnapshot> {
  const base = new URL(opts.baseUrl).href
  const aliases = opts.aliasOrigins ?? []
  const f: FetchLike = opts.fetch ?? ((i, init) => fetch(i, init))
  const headerNames = [...new Set((opts.headers ?? DEFAULT_PARITY_HEADERS).map((h) => h.toLowerCase().trim()).filter(Boolean))].sort()
  const reqHeaders: Record<string, string> = {
    'user-agent': opts.userAgent ?? 'storefront-parity',
    accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  }
  for (const [k, v] of Object.entries(opts.requestHeaders ?? {})) reqHeaders[k.toLowerCase()] = v
  const timeout = opts.timeoutMs ?? 15_000
  const get = (url: string) => f(url, { method: 'GET', redirect: 'manual', headers: reqHeaders, signal: AbortSignal.timeout(timeout) })
  const fold = (u: string) => normalizeUrl(u, base, aliases)
  const sitemapSetting = opts.sitemap === undefined ? '/sitemap.xml' : opts.sitemap

  // --- sitemap (follows indexes of the same store) ---
  const sitemap: ParitySnapshot['sitemap'] = { urls: [] }
  const found = new Set<string>()
  const alternates: Record<string, Record<string, string>> = {}
  if (sitemapSetting) {
    const queue = [new URL(sitemapSetting, base).href]
    const seen = new Set<string>()
    let first = true
    while (queue.length && seen.size < MAX_SITEMAPS) {
      const url = queue.shift()!
      if (seen.has(url)) continue
      seen.add(url)
      const isRoot = first
      first = false
      try {
        const res = await get(url)
        if (isRoot) sitemap.status = res.status
        if (!res.ok) {
          if (!isRoot) sitemap.error = `HTTP ${res.status} in a child sitemap`
          continue
        }
        const parsed = parseSitemap(await res.text())
        for (const loc of parsed.locs) {
          const p = fold(loc)
          if (!p) continue
          if (parsed.kind === 'index') {
            if (p.startsWith('/')) queue.push(new URL(p, base).href)
          } else {
            found.add(p)
          }
        }
        for (const [loc, alts] of Object.entries(parsed.hreflang)) {
          const p = fold(loc)
          if (!p) continue
          for (const [lang, href] of Object.entries(alts)) (alternates[p] ??= {})[lang] = fold(href) ?? href
        }
      } catch (e) {
        sitemap.error = errName(e)
      }
    }
  }
  sitemap.urls = [...found].sort()
  if (Object.keys(alternates).length) sitemap.hreflang = alternates

  // --- URLs to probe ---
  const extra = [...new Set((opts.urls ?? []).map(fold).filter((p): p is string => !!p))].sort()
  let targets = [...new Set([...found, ...extra])].sort()
  if (opts.limit !== undefined && targets.length > opts.limit) {
    targets = targets.slice(0, opts.limit)
    sitemap.truncated = true
  }

  const results = await pool(targets, opts.concurrency ?? 4, async (path) => {
    const page: ParityPage = {}
    try {
      const res = await get(new URL(path, base).href)
      page.status = res.status
      const loc = res.headers.get('location')
      if (loc) page.location = fold(loc) ?? loc
      const headers: Record<string, string> = {}
      for (const name of headerNames) {
        if (name === 'set-cookie') continue
        const v = res.headers.get(name)
        if (v !== null) headers[name] = normalizeHeader(name, v)
      }
      if (Object.keys(headers).length) page.headers = headers
      const cookies = res.headers.getSetCookie?.() ?? []
      if (cookies.length) page.setCookie = Object.fromEntries(cookies.map(describeCookie).sort(([a], [b]) => byKey(a, b)))
      if ((res.status < 300 || res.status >= 400) && /html/i.test(res.headers.get('content-type') ?? '')) {
        Object.assign(page, extractHtmlFacts(await res.text(), base, aliases))
      } else {
        await res.body?.cancel().catch(() => {})
      }
    } catch (e) {
      page.error = errName(e)
    }
    return [path, page] as const
  })

  return {
    version: PARITY_SNAPSHOT_VERSION,
    config: {
      headers: headerNames,
      sitemap: sitemapSetting ?? null,
      urls: extra,
      requestHeaders: Object.keys(opts.requestHeaders ?? {})
        .map((k) => k.toLowerCase())
        .sort(),
      ...(opts.limit !== undefined ? { limit: opts.limit } : {}),
    },
    sitemap,
    pages: Object.fromEntries(results),
  }
}

function sortDeep(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortDeep)
  if (v && typeof v === 'object') {
    return Object.fromEntries(
      Object.entries(v as Record<string, unknown>)
        .filter(([, x]) => x !== undefined)
        .sort(([a], [b]) => byKey(a, b))
        .map(([k, x]) => [k, sortDeep(x)]),
    )
  }
  return v
}

/** Stable text form: sorted keys, 2-space indent, trailing newline. */
export function serializeSnapshot(s: ParitySnapshot): string {
  return JSON.stringify(sortDeep(s), null, 2) + '\n'
}

export function parseSnapshot(text: string): ParitySnapshot {
  const v = JSON.parse(text) as ParitySnapshot
  if (!v || typeof v !== 'object' || v.version !== PARITY_SNAPSHOT_VERSION || !v.pages || !v.sitemap || !v.config) {
    throw new Error(`No es una instantánea de paridad versión ${PARITY_SNAPSHOT_VERSION}.`)
  }
  return v
}

function isObj(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

function walk(a: unknown, b: unknown, path: string, out: ParityChange[]): void {
  if (a === undefined && b !== undefined) return void out.push({ path, kind: 'added', after: b })
  if (b === undefined && a !== undefined) return void out.push({ path, kind: 'removed', before: a })
  if (isObj(a) && isObj(b)) {
    for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) walk(a[k], b[k], path ? `${path} ${k}` : k, out)
    return
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    // Arrays are bags of strings (URLs, JSON-LD types): report what entered or left, with multiplicity.
    const left = [...b]
    const gone: unknown[] = []
    for (const x of a) {
      const i = left.indexOf(x)
      if (i < 0) gone.push(x)
      else left.splice(i, 1)
    }
    for (const x of gone) out.push({ path, kind: 'removed', before: x })
    for (const x of left) out.push({ path, kind: 'added', after: x })
    return
  }
  if (JSON.stringify(a) !== JSON.stringify(b)) out.push({ path, kind: 'changed', before: a, after: b })
}

/** Everything observable that differs between two snapshots (`config` is not compared). */
export function parityDiff(before: ParitySnapshot, after: ParitySnapshot): ParityChange[] {
  const out: ParityChange[] = []
  walk(before.sitemap, after.sitemap, 'sitemap', out)
  walk(before.pages, after.pages, 'pages', out)
  return out
}

/** One line per change, grep- and diff-friendly. */
export function formatChanges(changes: readonly ParityChange[]): string[] {
  return changes.map((c) =>
    c.kind === 'changed'
      ? `~ ${c.path}: ${JSON.stringify(c.before)} -> ${JSON.stringify(c.after)}`
      : c.kind === 'added'
        ? `+ ${c.path}: ${JSON.stringify(c.after)}`
        : `- ${c.path}: ${JSON.stringify(c.before)}`,
  )
}

/** Paths a later crawl must probe so removed URLs show up as 404s instead of silently vanishing. */
export function snapshotTargets(s: ParitySnapshot): string[] {
  return [...new Set([...Object.keys(s.pages), ...s.config.urls])].sort()
}
