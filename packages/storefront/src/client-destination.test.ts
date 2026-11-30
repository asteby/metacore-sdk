// Opción `destination`: cabecera X-Storefront-Destination junto a X-Storefront-Domain, alias host#mercado y perfil tipado.
import { describe, expect, it, vi } from 'vitest'
import { DESTINATION_HEADER, StorefrontError, createStorefrontClient, destinationErrorKind, type StorefrontDestinationProfile } from './index.js'
import { createMockStorefront } from './mock/index.js'

type Call = { url: string; headers: Headers }
function recorder(body: unknown = { nodes: [], page_info: { has_next_page: false, end_cursor: null }, facets: [] }) {
  const calls: Call[] = []
  const fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), headers: (init as { headers: Headers }).headers })
    return Response.json(body)
  })
  return { calls, fetch }
}
const base = { baseUrl: 'https://ops.example.com/api/gw/', token: 'sk_test', domain: 'godsnutrition.com' }

describe('destination option', () => {
  it('sends X-Storefront-Destination next to the plain host', async () => {
    const { calls, fetch } = recorder()
    await createStorefrontClient({ ...base, fetch, destination: 'us' }).products.list({ first: 1 })
    expect(DESTINATION_HEADER).toBe('X-Storefront-Destination')
    expect(calls[0]!.headers.get('X-Storefront-Destination')).toBe('us')
    expect(calls[0]!.headers.get('X-Storefront-Domain')).toBe('godsnutrition.com')
  })

  it('keeps host#market as an alias while only `market` is set, and sends no destination', async () => {
    const { calls, fetch } = recorder()
    await createStorefrontClient({ ...base, fetch, market: 'us' }).products.list({ first: 1 })
    expect(calls[0]!.headers.get('X-Storefront-Domain')).toBe('godsnutrition.com#us')
    expect(calls[0]!.headers.has('X-Storefront-Destination')).toBe(false)
  })

  it('with both, the destination wins and the alias is not sent', async () => {
    const { calls, fetch } = recorder()
    await createStorefrontClient({ ...base, fetch, market: 'mx', destination: 'us' }).products.list({ first: 1 })
    expect(calls[0]!.headers.get('X-Storefront-Domain')).toBe('godsnutrition.com')
    expect(calls[0]!.headers.get('X-Storefront-Destination')).toBe('us')
  })

  it('without either, nothing changes', async () => {
    const { calls, fetch } = recorder()
    await createStorefrontClient({ ...base, fetch }).products.list({ first: 1 })
    expect(calls[0]!.headers.get('X-Storefront-Domain')).toBe('godsnutrition.com')
    expect(calls[0]!.headers.has('X-Storefront-Destination')).toBe(false)
  })

  it('a blank destination is not sent', async () => {
    const { calls, fetch } = recorder()
    await createStorefrontClient({ ...base, fetch, destination: '  ' }).products.list({ first: 1 })
    expect(calls[0]!.headers.has('X-Storefront-Destination')).toBe(false)
  })
})

describe('destinations.profile', () => {
  const profile: StorefrontDestinationProfile = { revision: 'r1', host: 'godsnutrition.com', default_destination: 'mx', destinations: [] }

  it('GETs /storefront/destinations', async () => {
    const { calls, fetch } = recorder(profile)
    const got = await createStorefrontClient({ ...base, fetch }).destinations.profile()
    expect(calls[0]!.url).toBe('https://ops.example.com/api/gw/storefront/destinations')
    expect(got).toEqual(profile)
  })

  it('the mock serves the configured profile and answers 404 without one', async () => {
    const withProfile = createMockStorefront({ destinations: profile })
    const sf = createStorefrontClient({ baseUrl: 'https://mock.local/api/gw', token: 'sk_mock', fetch: withProfile.fetch })
    expect((await sf.destinations.profile()).revision).toBe('r1')

    const none = createMockStorefront()
    const sf2 = createStorefrontClient({ baseUrl: 'https://mock.local/api/gw', token: 'sk_mock', fetch: none.fetch })
    await expect(sf2.destinations.profile()).rejects.toMatchObject({ status: 404, code: 'not_found' })
  })

  it('surfaces a typed unknown_destination from the server', async () => {
    const fetch = vi.fn(async () => Response.json({ error: { code: 'unknown_destination', message: 'no' } }, { status: 422 }))
    const err = await createStorefrontClient({ ...base, fetch, destination: 'zz' }).shop.get().catch((e: unknown) => e)
    expect(err).toBeInstanceOf(StorefrontError)
    expect(destinationErrorKind(err)).toBe('unknown_destination')
  })
})
