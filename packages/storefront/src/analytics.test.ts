import { describe, expect, it } from 'vitest'
import {
  AI_CLASSES,
  ANALYTICS_LIMITS,
  CLASSIFIER_VERSION,
  EVENT_NAMES,
  EVENT_NAME_PATTERN,
  EVENT_SPECS,
  analyticsRelayHeaders,
  classifyTraffic,
  classifyUserAgent,
  looksLikePii,
  normalizePath,
  normalizeQuery,
  referrerHost,
  sanitizeBatch,
  sanitizeContext,
  sanitizeEvent,
  sanitizeProps,
} from './analytics.js'
import { AI_REFERRER_HOSTS, AI_SEARCH_AGENTS, AI_SOURCE_NAMES, AI_TRAINING_AGENTS, AI_USER_AGENTS } from './seo-kit.js'

it('uses country and region only from the enabled trusted ingress headers', () => {
  const incoming = new Headers({
    'user-agent': 'mobile browser',
    'x-asteby-visitor-country': 'mx',
    'x-asteby-visitor-region': 'mx-cmx',
    'x-storefront-analytics-country': 'US',
    'x-forwarded-for': '192.0.2.1',
  })
  expect(analyticsRelayHeaders(incoming)).toEqual({ 'User-Agent': 'mobile browser' })
  expect(analyticsRelayHeaders(incoming, 'proxy')).toEqual({
    'User-Agent': 'mobile browser',
    'X-Storefront-Analytics-Country': 'MX',
    'X-Storefront-Analytics-Region': 'MX-CMX',
  })
  incoming.set('x-asteby-visitor-region', 'US-CA')
  expect(analyticsRelayHeaders(incoming, 'proxy')).not.toHaveProperty('X-Storefront-Analytics-Region')
  incoming.set('cf-ipcountry', 'US')
  incoming.set('cf-region-code', 'CA')
  expect(analyticsRelayHeaders(incoming, 'cloudflare')).toEqual({
    'User-Agent': 'mobile browser',
    'X-Storefront-Analytics-Country': 'US',
    'X-Storefront-Analytics-Region': 'US-CA',
  })
})

describe('event catalog', () => {
  it('every name follows the domain.verb grammar of the addon bus', () => {
    for (const n of EVENT_NAMES) expect(n, n).toMatch(EVENT_NAME_PATTERN)
    expect(EVENT_NAMES).toContain('search.empty')
  })
  it('no event allows a prop that is PII by name', () => {
    const banned = /^(ip|email|phone|telefono|name|nombre|address|direccion|order_number|query|url)$/
    for (const [event, spec] of Object.entries(EVENT_SPECS)) for (const key of Object.keys(spec)) expect(key, `${event}.${key}`).not.toMatch(banned)
  })
  it('every referrer host has an assistant name', () => {
    for (const h of AI_REFERRER_HOSTS) expect(AI_SOURCE_NAMES[h], h).toBeTruthy()
  })
})

describe('PII guards', () => {
  it('discards searches with an @ or 7+ digits instead of masking them', () => {
    expect(normalizeQuery('juan@correo.com')).toEqual({ q: '', redacted: true })
    expect(normalizeQuery('mi tel 5512345678')).toEqual({ q: '', redacted: true })
    expect(normalizeQuery('1234567')).toEqual({ q: '', redacted: true })
    expect(normalizeQuery('55-1234-5678')).toEqual({ q: '', redacted: true })
    expect(normalizeQuery('55 1234 5678')).toEqual({ q: '', redacted: true })
  })
  it('keeps ordinary part searches (year ranges, part numbers up to 6 digits)', () => {
    expect(normalizeQuery('  Balatas  Delánteras FORD 2015 2018 ')).toEqual({ q: 'balatas delanteras ford 2015 2018', redacted: false })
    expect(normalizeQuery('filtro 123456')).toEqual({ q: 'filtro 123456', redacted: false })
    expect(normalizeQuery('')).toEqual({ q: '', redacted: false })
  })
  it('bounds the query to 80 characters', () => {
    expect(normalizeQuery('a'.repeat(300)).q).toHaveLength(ANALYTICS_LIMITS.maxQueryLength)
  })
  it('looksLikePii is false for plain text', () => {
    expect(looksLikePii('ford f-150 2020')).toBe(false)
  })
  it('a search event with PII is sent redacted and without the text', () => {
    expect(sanitizeProps('search.query', { q_norm: 'a@b.co', results: 3, source: 'page' })).toEqual({ q_redacted: true, results: 3, source: 'page' })
    expect(sanitizeProps('search.empty', { q_norm: 'Frenos', results: 0 })).toEqual({ q_norm: 'frenos', results: 0 })
  })
  it('no sanitized event can carry @ or 7+ digits in a free-text prop', () => {
    const evil = { msg: 'fail for a@b.co', error_type: 'TypeError', route: 'home' }
    expect(sanitizeProps('error.client', evil)).toEqual({ error_type: 'TypeError', route: 'home' })
    expect(sanitizeProps('error.client', { msg: 'call 5512345678 now' })).toEqual({})
    expect(sanitizeProps('vehicle.select', { make: 'Ford', model: 'x@y.z', year: 2020 })).toEqual({ make: 'Ford', year: 2020 })
  })
})

describe('sanitizeProps', () => {
  it('drops unknown keys, wrong types and values outside the closed sets', () => {
    expect(sanitizeProps('click.cta', { target_id: 'hero-1', target_kind: 'nope', section_id: 'hero', extra: 'x', email: 'a@b.c' })).toEqual({ target_id: 'hero-1', section_id: 'hero' })
    expect(sanitizeProps('cart.add', { handle: 'a b', qty: '2', value: 10.256, currency: 'MXN', source: 'pdp' })).toEqual({ value: 10.26, currency: 'MXN', source: 'pdp' })
  })
  it('does not send the business phone of WhatsApp', () => {
    expect(sanitizeProps('contact.whatsapp', { phone: '5215512345678', context: 'product', source: 'bubble' })).toEqual({ context: 'product', source: 'bubble' })
  })
  it('clamps numbers and rejects non-finite ones', () => {
    expect(sanitizeProps('page.leave', { dwell_ms: -5, scroll_max_pct: NaN, sections_seen: 2.6 })).toEqual({ dwell_ms: 0, sections_seen: 3 })
  })
  it('unknown event -> null', () => {
    expect(sanitizeProps('nope.nope', {})).toBeNull()
  })
})

describe('paths and referrers', () => {
  it('normalizePath strips query and hash', () => {
    expect(normalizePath('/productos/:handle?utm=1#x')).toBe('/productos/:handle')
    expect(normalizePath('buscar')).toBe('/buscar')
    expect(normalizePath('/' + 'a'.repeat(500))).toHaveLength(ANALYTICS_LIMITS.maxPathLength)
  })
  it('referrerHost keeps only the external host', () => {
    expect(referrerHost('https://www.google.com/search?q=secret', 'tienda.mx')).toBe('google.com')
    expect(referrerHost('https://tienda.mx/a', 'tienda.mx')).toBeNull()
    expect(referrerHost('https://blog.tienda.mx/a', 'www.tienda.mx:443')).toBeNull()
    expect(referrerHost('android-app://com.x', null)).toBeNull()
    expect(referrerHost('', null)).toBeNull()
  })
})

describe('classifyTraffic', () => {
  const own = 'tienda.mx'
  it('AI referral from the referrer host, with the assistant name', () => {
    expect(classifyTraffic({ referrer: 'https://chatgpt.com/', ownHost: own })).toMatchObject({ channel: 'ai_referral', ai_class: 'ai_referral', ai_source: 'chatgpt', ref_host: 'chatgpt.com', bot: null, version: CLASSIFIER_VERSION })
    expect(classifyTraffic({ referrer: 'https://www.perplexity.ai/search?q=x' }).ai_source).toBe('perplexity')
    expect(classifyTraffic({ referrer: 'https://gemini.google.com/app' })).toMatchObject({ channel: 'ai_referral', ai_source: 'gemini' })
    expect(classifyTraffic({ referrer: 'https://grok.com/' }).ai_source).toBe('grok')
    expect(classifyTraffic({ referrer: 'https://chat.mistral.ai/chat' }).ai_source).toBe('mistral')
  })
  it('AI referral from utm_source (ChatGPT tags its links)', () => {
    expect(classifyTraffic({ utm: { utm_source: 'chatgpt.com' } })).toMatchObject({ channel: 'ai_referral', ai_source: 'chatgpt' })
    expect(classifyTraffic({ utm: { utm_source: 'Perplexity' } })).toMatchObject({ channel: 'ai_referral', ai_source: 'perplexity' })
  })
  it('the four AI classes, from the SEO kit lists (no second list)', () => {
    for (const a of AI_USER_AGENTS) expect(classifyTraffic({ userAgent: `Mozilla/5.0 (compatible; ${a}/1.0)` })).toMatchObject({ channel: 'ai_agent', ai_class: 'ai_user_agent', bot: a })
    for (const a of AI_SEARCH_AGENTS) expect(classifyTraffic({ userAgent: `${a}/1.0` })).toMatchObject({ channel: 'bot', ai_class: 'ai_search_crawler', bot: a })
    for (const a of AI_TRAINING_AGENTS) expect(classifyUserAgent(`Mozilla/5.0 ${a.toLowerCase()}/2`)).toEqual({ bot: a, class: 'ai_training_crawler' })
    expect(AI_CLASSES).toHaveLength(4)
  })
  it('search crawlers and generic bots are bots without an AI class', () => {
    expect(classifyTraffic({ userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1)' })).toMatchObject({ channel: 'bot', ai_class: null, bot: 'Googlebot' })
    expect(classifyTraffic({ userAgent: 'SomeCrawler/1.0' })).toMatchObject({ channel: 'bot', ai_class: null })
    expect(classifyUserAgent('Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537')).toBeNull()
  })
  it('paid, email, social, organic search, referral and direct', () => {
    expect(classifyTraffic({ utm: { utm_medium: 'cpc' } }).channel).toBe('paid')
    expect(classifyTraffic({ utm: { utm_medium: 'email' } }).channel).toBe('email')
    expect(classifyTraffic({ utm: { utm_source: 'newsletter' } }).channel).toBe('email')
    expect(classifyTraffic({ referrer: 'https://l.facebook.com/l.php?u=x' }).channel).toBe('social')
    expect(classifyTraffic({ referrer: 'https://t.co/abc' }).channel).toBe('social')
    expect(classifyTraffic({ referrer: 'https://www.google.com.mx/' }).channel).toBe('organic_search')
    expect(classifyTraffic({ referrer: 'https://blog.example.org/post' })).toMatchObject({ channel: 'referral', ref_host: 'blog.example.org' })
    expect(classifyTraffic({ referrer: 'https://tienda.mx/p', ownHost: own }).channel).toBe('direct')
    expect(classifyTraffic({})).toMatchObject({ channel: 'direct', ref_host: null, ai_class: null })
  })
  it('a Google referrer is search, not AI, but gemini.google.com is AI', () => {
    expect(classifyTraffic({ referrer: 'https://www.google.com/' }).ai_class).toBeNull()
    expect(classifyTraffic({ referrer: 'https://gemini.google.com/' }).ai_class).toBe('ai_referral')
  })
})

describe('envelope validation', () => {
  const ctx = { store: 'protek', market: 'mx', sid: 's-1', consent: 'essential', locale: 'es-MX', vid: 'v-1', viewport: 'md', dnt: false, ref_class: 'organic_search', utm: { utm_source: 'g', utm_term: 'x@y.com', junk: 'z' } }
  const ev = { id: 'e1', name: 'page.view', t: -20, seq: 1, route: 'home', path: '/?q=1', props: { route: 'home', status: 200, nav: 'hard', leak: 'x' } }
  const batch = { v: 1, batch_id: 'b1', sent_at: 1_700_000_000_000, ctx, events: [ev] }

  it('reduces context: no vid without full consent, utm term with PII dropped', () => {
    const c = sanitizeContext(ctx)!
    expect(c.vid).toBeUndefined()
    expect(c.utm).toEqual({ utm_source: 'g' })
    expect(sanitizeContext({ ...ctx, consent: 'full' })!.vid).toBe('v-1')
    expect(sanitizeContext({ ...ctx, consent: 'none' })).toBeNull()
    expect(sanitizeContext({ ...ctx, sid: '' })).toBeNull()
  })
  it('accepts a batch (object or JSON text) and reduces its events', () => {
    for (const input of [batch, JSON.stringify(batch)]) {
      const out = sanitizeBatch(input)!
      expect(out.dropped).toBe(0)
      expect(out.batch.events[0]).toEqual({ id: 'e1', name: 'page.view', t: -20, seq: 1, route: 'home', path: '/', props: { route: 'home', status: 200, nav: 'hard' } })
    }
  })
  it('counts dropped events and rejects bad batches', () => {
    const out = sanitizeBatch({ ...batch, events: [ev, { ...ev, name: 'evil.event' }, { ...ev, id: 'bad id' }] })!
    expect(out.dropped).toBe(2)
    expect(sanitizeBatch({ ...batch, v: 2 })).toBeNull()
    expect(sanitizeBatch({ ...batch, events: [] })).toBeNull()
    expect(sanitizeBatch({ ...batch, events: Array.from({ length: ANALYTICS_LIMITS.maxBatchEvents + 1 }, () => ev) })).toBeNull()
    expect(sanitizeBatch('{not json')).toBeNull()
    expect(sanitizeBatch('x'.repeat(ANALYTICS_LIMITS.maxBatchBytes + 1))).toBeNull()
    expect(sanitizeBatch(null)).toBeNull()
  })
  it('sanitizeEvent clamps t to the past', () => {
    expect(sanitizeEvent({ ...ev, t: 999 })!.t).toBe(0)
  })
})
