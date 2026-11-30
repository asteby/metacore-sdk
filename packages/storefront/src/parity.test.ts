import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { runCli } from './cli.js'
import { describeCookie, extractHtmlFacts, formatChanges, normalizeUrl, parityDiff, paritySnapshot, parseSitemap, parseSnapshot, serializeSnapshot } from './parity.js'

type Handler = (req: IncomingMessage, res: ServerResponse) => void

const page = (head: string) => `<!doctype html><html lang="es-MX"><head>${head}</head><body>hola</body></html>`

/** A fixture store: sitemap, a product page, a redirect, a 404 and a page that varies per request (nonce). */
function store(origin: () => string, overrides: Record<string, Handler> = {}): Handler {
  let n = 0
  const routes: Record<string, Handler> = {
    '/sitemap.xml': (_q, r) => {
      r.setHeader('content-type', 'application/xml')
      r.end(`<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
        <url><loc>${origin()}/</loc></url>
        <url><loc>${origin()}/p/a?x=1&amp;y=2</loc><xhtml:link rel="alternate" hreflang="en-US" href="${origin()}/en/p/a"/></url>
        <url><loc>${origin()}/old</loc></url></urlset>`)
    },
    '/': (_q, r) => {
      r.setHeader('content-type', 'text/html; charset=utf-8')
      r.setHeader('cache-control', 'public, max-age=60')
      r.setHeader('vary', 'Cookie, Accept-Encoding')
      r.setHeader('content-security-policy', `default-src 'self'; script-src 'nonce-${++n}abc'`)
      r.setHeader('set-cookie', ['sid=SECRETVALUE; Path=/; HttpOnly; Expires=Wed, 21 Oct 2026 07:28:00 GMT', 'theme=dark; Max-Age=60'])
      r.end(
        page(`<title> Inicio &amp; más </title>
          <link rel="canonical" href="${origin()}/">
          <link href="${origin()}/en/" hreflang="en-US" rel="alternate">
          <meta name="robots" content="Noindex, follow">
          <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Organization"},{"@type":["WebSite","Thing"]}]}</script>
          <script type="application/ld+json">{ broken</script>`),
      )
    },
    '/p/a': (_q, r) => {
      r.setHeader('content-type', 'text/html')
      r.end(page(`<title>Producto A</title><link rel="canonical" href="/p/a"><script type="application/ld+json">{"@type":"Product"}</script>`))
    },
    '/old': (_q, r) => {
      r.statusCode = 301
      r.setHeader('location', `${origin()}/p/a`)
      r.end()
    },
    '/gone': (_q, r) => {
      r.statusCode = 404
      r.setHeader('content-type', 'text/html')
      r.end(page('<title>No existe</title>'))
    },
    ...overrides,
  }
  return (q, r) => {
    const h = routes[new URL(q.url ?? '/', 'http://x').pathname]
    if (h) return h(q, r)
    r.statusCode = 404
    r.end('nf')
  }
}

let servers: Server[] = []
async function serve(make: (origin: () => string) => Handler): Promise<string> {
  let origin = ''
  const s = createServer((q, r) => make(() => origin)(q, r))
  servers.push(s)
  await new Promise<void>((ok) => s.listen(0, '127.0.0.1', ok))
  origin = `http://127.0.0.1:${(s.address() as AddressInfo).port}`
  return origin
}
afterEach(async () => {
  await Promise.all(servers.map((s) => new Promise((ok) => s.close(ok))))
  servers = []
})

describe('parity helpers', () => {
  it('normalizes same-origin and alias URLs to paths, keeps foreign ones absolute', () => {
    expect(normalizeUrl('https://a.test/x?y=1#frag', 'https://a.test/')).toBe('/x?y=1')
    expect(normalizeUrl('https://prod.test/x', 'https://a.test/', ['https://prod.test'])).toBe('/x')
    expect(normalizeUrl('https://other.test/x', 'https://a.test/')).toBe('https://other.test/x')
    expect(normalizeUrl('/rel', 'https://a.test/')).toBe('/rel')
  })

  it('drops cookie values and dates but keeps the policy', () => {
    expect(describeCookie('sid=abc; path=/; HttpOnly; Expires=Wed, 21 Oct 2026 07:28:00 GMT; SameSite=Lax')).toEqual(['sid', 'Expires; HttpOnly; Path=/; SameSite=Lax'])
  })

  it('reads canonical/hreflang whatever the attribute order, and survives bad JSON-LD', () => {
    const f = extractHtmlFacts(
      page(`<link href='/c' rel='canonical'><link rel="alternate" hreflang="ES-mx" href="/es"><script type="application/ld+json">[{"@type":"A"},{"x":1}]</script><script type="application/ld+json">nope</script>`),
      'https://a.test/',
    )
    expect(f).toMatchObject({ lang: 'es-MX', canonical: '/c', hreflang: { 'es-mx': '/es' }, jsonLd: ['(invalid)', 'A'] })
  })

  it('parses sitemaps, indexes, CDATA and hreflang alternates', () => {
    const idx = parseSitemap('<sitemapindex><sitemap><loc>https://a.test/s1.xml</loc></sitemap></sitemapindex>')
    expect(idx).toMatchObject({ kind: 'index', locs: ['https://a.test/s1.xml'] })
    const set = parseSitemap('<urlset><url><loc><![CDATA[https://a.test/a?b=1&amp;c=2]]></loc><xhtml:link rel="alternate" hreflang="en" href="https://a.test/en"/></url></urlset>')
    expect(set.locs).toEqual(['https://a.test/a?b=1&c=2'])
    expect(set.hreflang['https://a.test/a?b=1&c=2']).toEqual({ en: 'https://a.test/en' })
  })
})

describe('paritySnapshot against a fixture server', () => {
  it('records status, redirects, headers, cookies, head facts and the sitemap set', async () => {
    const url = await serve((o) => store(o))
    const snap = await paritySnapshot({ baseUrl: url, urls: ['/gone'] })
    expect(snap.sitemap).toEqual({ status: 200, urls: ['/', '/old', '/p/a?x=1&y=2'], hreflang: { '/p/a?x=1&y=2': { 'en-us': '/en/p/a' } } })
    expect(Object.keys(snap.pages)).toEqual(['/', '/gone', '/old', '/p/a?x=1&y=2'])
    expect(snap.pages['/old']).toEqual({ status: 301, location: '/p/a' })
    expect(snap.pages['/gone']).toMatchObject({ status: 404, title: 'No existe' })
    expect(snap.pages['/']).toEqual({
      status: 200,
      headers: {
        'cache-control': 'public, max-age=60',
        'content-security-policy': "default-src 'self'; script-src 'nonce-*'",
        'content-type': 'text/html; charset=utf-8',
        vary: 'accept-encoding, cookie',
      },
      setCookie: { sid: 'Expires; HttpOnly; Path=/', theme: 'Max-Age=60' },
      lang: 'es-MX',
      title: 'Inicio & más',
      canonical: '/',
      robots: 'follow, noindex',
      hreflang: { 'en-us': '/en/' },
      jsonLd: ['(invalid)', 'Organization', 'Thing', 'WebSite'],
    })
    expect(JSON.stringify(snap)).not.toContain('SECRETVALUE')
    expect(JSON.stringify(snap)).not.toContain('127.0.0.1')
  })

  it('is deterministic across runs (nonces, ordering, concurrency)', async () => {
    const url = await serve((o) => store(o))
    const a = serializeSnapshot(await paritySnapshot({ baseUrl: url, concurrency: 1 }))
    const b = serializeSnapshot(await paritySnapshot({ baseUrl: url, concurrency: 8 }))
    expect(a).toBe(b)
    expect(parseSnapshot(a).pages['/']?.status).toBe(200)
  })

  it('honours configurable headers, request headers, no-sitemap and limit', async () => {
    let lang = ''
    const url = await serve((o) => store(o, { '/p/a': (q, r) => ((lang = String(q.headers['accept-language'])), r.setHeader('x-custom', 'v'), r.setHeader('content-type', 'text/html'), r.end('<title>t</title>')) }))
    const s = await paritySnapshot({ baseUrl: url, sitemap: null, urls: ['/p/a'], headers: ['X-Custom'], requestHeaders: { 'Accept-Language': 'en-US' } })
    expect(lang).toBe('en-US')
    expect(s.pages['/p/a']?.headers).toEqual({ 'x-custom': 'v' })
    expect(s.sitemap.urls).toEqual([])
    expect(s.config).toMatchObject({ sitemap: null, headers: ['x-custom'], requestHeaders: ['accept-language'] })
    expect(JSON.stringify(s)).not.toContain('en-US')
    const lim = await paritySnapshot({ baseUrl: url, limit: 2 })
    expect(Object.keys(lim.pages)).toHaveLength(2)
    expect(lim.sitemap.truncated).toBe(true)
  })

  it('follows sitemap indexes and reports a missing sitemap and unreachable pages', async () => {
    const url = await serve((o) =>
      store(o, {
        '/sitemap.xml': (_q, r) => r.end(`<sitemapindex><sitemap><loc>${o()}/s1.xml</loc></sitemap></sitemapindex>`),
        '/s1.xml': (_q, r) => r.end(`<urlset><url><loc>${o()}/p/a</loc></url></urlset>`),
      }),
    )
    expect((await paritySnapshot({ baseUrl: url })).sitemap.urls).toEqual(['/p/a'])
    const none = await paritySnapshot({ baseUrl: url, sitemap: '/missing.xml' })
    expect(none.sitemap).toEqual({ status: 404, urls: [] })
    const down = await paritySnapshot({ baseUrl: 'http://127.0.0.1:1', urls: ['/x'], timeoutMs: 2000 })
    expect(down.sitemap.error).toBe('network')
    expect(down.pages['/x']).toEqual({ error: 'network' })
  })

  it('treats the production origin as the store when crawling staging', async () => {
    const url = await serve((o) => store(o, { '/p/a': (_q, r) => (r.setHeader('content-type', 'text/html'), r.end('<link rel="canonical" href="https://shop.example/p/a">')) }))
    const s = await paritySnapshot({ baseUrl: url, sitemap: null, urls: ['/p/a'], aliasOrigins: ['https://shop.example'] })
    expect(s.pages['/p/a']?.canonical).toBe('/p/a')
  })
})

describe('parityDiff', () => {
  it('is empty for equivalent stores and names every observable change otherwise', async () => {
    const a = await serve((o) => store(o))
    const before = await paritySnapshot({ baseUrl: a })
    expect(parityDiff(before, await paritySnapshot({ baseUrl: a }))).toEqual([])

    const b = await serve((o) =>
      store(o, {
        '/old': (_q, r) => ((r.statusCode = 302), r.setHeader('location', '/p/a'), r.end()),
        '/p/a': (_q, r) => (r.setHeader('content-type', 'text/html'), r.setHeader('cache-control', 'no-store'), r.end(page('<title>Producto A</title><link rel="canonical" href="/p/b">'))),
        '/sitemap.xml': (_q, r) => r.end(`<urlset><url><loc>${o()}/</loc></url><url><loc>${o()}/nuevo</loc></url></urlset>`),
        '/nuevo': (_q, r) => (r.setHeader('content-type', 'text/html'), r.end('<title>n</title>')),
      }),
    )
    const lines = formatChanges(parityDiff(before, await paritySnapshot({ baseUrl: b, urls: Object.keys(before.pages) })))
    expect(lines).toEqual(expect.arrayContaining([
      '~ pages /old status: 301 -> 302',
      '- sitemap urls: "/p/a?x=1&y=2"',
      '- sitemap urls: "/old"',
      '+ sitemap urls: "/nuevo"',
      '+ pages /p/a?x=1&y=2 headers cache-control: "no-store"',
      '~ pages /p/a?x=1&y=2 canonical: "/p/a" -> "/p/b"',
      '- pages /p/a?x=1&y=2 jsonLd: ["Product"]',
    ]))
  })
})

describe('storefront parity CLI', () => {
  let dir: string
  beforeEach(() => void (dir = mkdtempSync(join(tmpdir(), 'parity-'))))
  const io = () => {
    const out: string[] = []
    const err: string[] = []
    return { out, err, io: { stdout: (l: string) => out.push(l), stderr: (l: string) => err.push(l), promptCode: async () => '', cwd: dir } }
  }

  it('snapshot writes a stable file; diff exits 0 when intact and 1 when something changed', async () => {
    const url = await serve((o) => store(o))
    const t = io()
    const rc = await runCli(['parity', 'snapshot', url, '--out', 'base.json', '--url', '/gone'], t.io); expect(t.err).toEqual([]); expect(rc).toBe(0)
    const file = readFileSync(join(dir, 'base.json'), 'utf8')
    expect(file.endsWith('\n')).toBe(true)
    expect(file).toBe(serializeSnapshot(parseSnapshot(file)))

    const same = io()
    expect(await runCli(['parity', 'diff', 'base.json', url], same.io)).toBe(0)
    expect(same.out.join('\n')).toContain('Paridad intacta')

    const other = await serve((o) => store(o, { '/gone': (_q, r) => ((r.statusCode = 200), r.setHeader('content-type', 'text/html'), r.end(page('<title>No existe</title>'))) }))
    const changed = io()
    expect(await runCli(['parity', 'diff', 'base.json', other, '--out', 'report.txt'], changed.io)).toBe(1)
    expect(readFileSync(join(dir, 'report.txt'), 'utf8')).toBe('~ pages /gone status: 404 -> 200\n')
    expect(changed.err.join('\n')).toContain('1 diferencia')
  })

  it('diffs two snapshot files and reads URLs from a file', async () => {
    const url = await serve((o) => store(o))
    writeFileSync(join(dir, 'urls.txt'), '# lista\n/gone # no existe\n\n')
    const t = io()
    await runCli(['parity', 'snapshot', url, '--no-sitemap', '--urls-file', 'urls.txt', '--out', 'a.json'], t.io)
    expect(Object.keys(parseSnapshot(readFileSync(join(dir, 'a.json'), 'utf8')).pages)).toEqual(['/gone'])
    await runCli(['parity', 'snapshot', url, '--out', 'b.json'], t.io)
    const d = io()
    expect(await runCli(['parity', 'diff', 'a.json', 'b.json'], d.io)).toBe(1)
    expect(d.out.join('\n')).toContain('+ pages /old')
  })

  it('exits 2 on bad usage or unreadable input', async () => {
    for (const argv of [['parity'], ['parity', 'nope'], ['parity', 'snapshot'], ['parity', 'snapshot', 'http://x', '--bogus'], ['parity', 'snapshot', 'http://x', '--limit', 'a'], ['parity', 'diff', 'missing.json', 'http://x'], ['parity', 'snapshot', 'http://x', '--request-header', 'sin-dos-puntos']]) {
      const t = io()
      expect(await runCli(argv, t.io)).toBe(2)
      expect(t.err.length).toBeGreaterThan(0)
    }
    writeFileSync(join(dir, 'bad.json'), '{"version":9}')
    expect(await runCli(['parity', 'diff', 'bad.json', 'bad.json'], io().io)).toBe(2)
  })
})
