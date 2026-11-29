// Destino: resolución por URL (prefijo y dominio por sucursal), URLs equivalentes, hreflang confirmado, sugerencia y errores.
// Casos migrados de local (markets.test.ts, market-request.test.ts) y adaptados al perfil de destinos.
import { describe, expect, it } from 'vitest'
import {
  StorefrontError,
  alternateLinks,
  destinationErrorKind,
  destinationUrlFor,
  matchDestinationError,
  resolveDestinationFromUrl,
  suggestDestination,
  type StorefrontDestination,
  type StorefrontDestinationProfile,
} from './index.js'

const base = (over: Partial<StorefrontDestination>): StorefrontDestination => ({
  id: 'd',
  branch_id: 'b',
  code: 'x',
  name: 'X',
  country: 'MX',
  currency: 'MXN',
  locales: ['es-MX'],
  default_locale: 'es-MX',
  host: 't.test',
  path_prefix: null,
  is_default: false,
  suggest_countries: [],
  pricing: 'strict',
  capabilities: {},
  analytics: { gtm: [] },
  revision: '1',
  ...over,
})

const MX = base({ id: 'd-mx', branch_id: 'b-mx', code: 'mx', country: 'MX', currency: 'MXN', path_prefix: '/mx', is_default: true, suggest_countries: ['MX'] })
const US = base({ id: 'd-us', branch_id: 'b-us', code: 'us', name: 'United States', country: 'US', currency: 'USD', locales: ['en-US'], default_locale: 'en-US', path_prefix: '/us', suggest_countries: ['US'] })

/** Dos destinos en UN dominio, por prefijo (Gods: /mx y /us). */
const byPrefix: StorefrontDestinationProfile = { revision: 'r1', host: 't.test', default_destination: 'mx', destinations: [MX, US] }

/** Un dominio por sucursal, sin prefijos. */
const MX_DOM = base({ id: 'd-mx', code: 'mx', host: 'tienda.mx', is_default: true, suggest_countries: ['MX'] })
const US_DOM = base({ id: 'd-us', code: 'us', country: 'US', currency: 'USD', locales: ['en-US'], default_locale: 'en-US', host: 'store.com', suggest_countries: ['US'] })
const byDomain: StorefrontDestinationProfile = { revision: 'r2', host: 'tienda.mx', default_destination: 'mx', destinations: [MX_DOM, US_DOM] }

const T = 'https://t.test'
const h = (o: Record<string, string>) => new Headers(o)

describe('resolveDestinationFromUrl', () => {
  it('el prefijo de la ruta decide el destino y se quita de la ruta', () => {
    const r = resolveDestinationFromUrl(`${T}/us/productos/a?x=1`, byPrefix)
    expect(r.destination.code).toBe('us')
    expect(r.path).toBe('/productos/a')
    expect(r.prefix).toBe('/us')
    expect(resolveDestinationFromUrl(`${T}/us`, byPrefix).path).toBe('/')
    expect(resolveDestinationFromUrl(`${T}/MX/x`, byPrefix).destination.code).toBe('mx')
  })

  it('un prefijo es un segmento completo: /usa no es /us', () => {
    // sin prefijo coincidente cae al destino por omisión del perfil (decisión de OPS), no a otro por parecido
    const r = resolveDestinationFromUrl(`${T}/usa/x`, byPrefix)
    expect(r.destination.code).toBe('mx')
    expect(r.path).toBe('/usa/x')
  })

  it('sin prefijo usa el destino por omisión del perfil', () => {
    const r = resolveDestinationFromUrl(`${T}/productos/a`, byPrefix)
    expect(r.destination.code).toBe('mx')
    expect(r.prefix).toBeNull()
    expect(r.path).toBe('/productos/a')
  })

  it('dominio por sucursal: el host decide, sin prefijos', () => {
    expect(resolveDestinationFromUrl('https://store.com/productos/a', byDomain).destination.code).toBe('us')
    expect(resolveDestinationFromUrl('https://TIENDA.mx/', byDomain).destination.code).toBe('mx')
  })

  it('dominio con un destino sin prefijo y otro con prefijo conviven', () => {
    const mixed: StorefrontDestinationProfile = { ...byPrefix, destinations: [{ ...MX, path_prefix: null }, US] }
    expect(resolveDestinationFromUrl(`${T}/productos`, mixed).destination.code).toBe('mx')
    expect(resolveDestinationFromUrl(`${T}/us/productos`, mixed).destination.code).toBe('us')
  })

  it('el puerto cuenta como parte del host', () => {
    const dev: StorefrontDestinationProfile = { ...byDomain, destinations: [{ ...MX_DOM, host: 'localhost:5173' }] }
    expect(resolveDestinationFromUrl('http://localhost:5173/x', dev).destination.code).toBe('mx')
    expect(() => resolveDestinationFromUrl('http://localhost:3000/x', dev)).toThrow(StorefrontError)
  })

  it('destino desconocido: error, sin respaldo', () => {
    for (const run of [
      () => resolveDestinationFromUrl('https://otro.test/x', byPrefix),
      () => resolveDestinationFromUrl(`${T}/x`, { ...byPrefix, destinations: [] }),
      // todos con prefijo y el por omisión no es de este dominio
      () => resolveDestinationFromUrl(`${T}/x`, { ...byPrefix, default_destination: 'zz' }),
    ]) {
      try {
        run()
        throw new Error('no lanzó')
      } catch (err) {
        expect(err).toBeInstanceOf(StorefrontError)
        expect((err as StorefrontError).code).toBe('unknown_destination')
        expect((err as StorefrontError).status).toBe(404)
      }
    }
  })

  it('una URL que no es absoluta es un error de programación, no un destino', () => {
    expect(() => resolveDestinationFromUrl('/us/x', byPrefix)).toThrow(TypeError)
  })
})

describe('destinationUrlFor', () => {
  it('prefijo: quita el actual y pone el del destino; conserva query, no el hash', () => {
    expect(destinationUrlFor(MX, `${T}/us/productos/a?x=1#h`, undefined, byPrefix)).toBe(`${T}/mx/productos/a?x=1`)
    expect(destinationUrlFor(US, `${T}/mx/productos/a`, undefined, byPrefix)).toBe(`${T}/us/productos/a`)
  })
  it('la portada de un destino con prefijo es /<prefijo>', () => {
    expect(destinationUrlFor(US, `${T}/mx`, undefined, byPrefix)).toBe(`${T}/us`)
    expect(destinationUrlFor(US, `${T}/`, undefined, byPrefix)).toBe(`${T}/us`)
  })
  it('un destino sin prefijo ocupa la raíz de su dominio', () => {
    expect(destinationUrlFor(US_DOM, 'https://tienda.mx/productos/a?v=1', undefined, byDomain)).toBe('https://store.com/productos/a?v=1')
    expect(destinationUrlFor(US_DOM, 'https://tienda.mx/', undefined, byDomain)).toBe('https://store.com/')
  })
  it('sin perfil la ruta se toma como ya neutra', () => {
    expect(destinationUrlFor(US, `${T}/productos/a`)).toBe(`${T}/us/productos/a`)
  })
  it('rutas traducidas, y null cuando la página no existe allí', () => {
    const routeMap = (path: string, dest: StorefrontDestination) => (path === '/solo-mx' ? (dest.code === 'mx' ? path : null) : path.replace('/productos', dest.code === 'us' ? '/products' : '/productos'))
    expect(destinationUrlFor(US, `${T}/mx/productos/a`, routeMap, byPrefix)).toBe(`${T}/us/products/a`)
    expect(destinationUrlFor(US, `${T}/mx/solo-mx`, routeMap, byPrefix)).toBeNull()
  })
})

describe('alternateLinks', () => {
  it('sin alternos confirmados: solo la propia página y el canonical (el recurso puede no existir en otro destino)', () => {
    expect(alternateLinks(byPrefix, `${T}/us/productos/a#h`)).toEqual({
      canonical: `${T}/us/productos/a`,
      links: [{ hrefLang: 'en-US', href: `${T}/us/productos/a` }],
    })
  })

  it('por prefijo: solo los confirmados, con x-default al destino por omisión', () => {
    expect(alternateLinks(byPrefix, `${T}/us/productos/a?x=1`, [{ destination: 'mx' }])).toEqual({
      canonical: `${T}/us/productos/a?x=1`,
      links: [
        { hrefLang: 'en-US', href: `${T}/us/productos/a?x=1` },
        { hrefLang: 'es-MX', href: `${T}/mx/productos/a?x=1` },
        { hrefLang: 'x-default', href: `${T}/mx/productos/a?x=1` },
      ],
    })
  })

  it('por dominio de sucursal', () => {
    expect(alternateLinks(byDomain, 'https://tienda.mx/productos/a', [{ destination: 'us' }]).links).toEqual([
      { hrefLang: 'es-MX', href: 'https://tienda.mx/productos/a' },
      { hrefLang: 'en-US', href: 'https://store.com/productos/a' },
      { hrefLang: 'x-default', href: 'https://tienda.mx/productos/a' },
    ])
  })

  it('el alterno puede vivir en otra ruta (catálogo aislado, otro handle)', () => {
    const { links } = alternateLinks(byPrefix, `${T}/mx/productos/proteina`, [{ destination: 'us', path: '/products/protein' }])
    expect(links).toContainEqual({ hrefLang: 'en-US', href: `${T}/us/products/protein` })
  })

  it('x-default solo si el destino por omisión está entre los anunciados', () => {
    const { links } = alternateLinks(byPrefix, `${T}/us/productos/a`)
    expect(links.some((l) => l.hrefLang === 'x-default')).toBe(false)
  })

  it('ignora confirmaciones de destinos que el perfil no conoce, y el propio destino', () => {
    const { links } = alternateLinks(byPrefix, `${T}/mx/x`, [{ destination: 'zz' }, { destination: 'mx' }])
    expect(links).toEqual([{ hrefLang: 'es-MX', href: `${T}/mx/x` }, { hrefLang: 'x-default', href: `${T}/mx/x` }])
  })

  it('el idioma sin región toma la del país; una etiqueta repetida conserva la primera', () => {
    const es = base({ code: 'es', country: 'ES', default_locale: 'es', path_prefix: '/es' })
    const mx2 = base({ code: 'mx2', country: 'MX', default_locale: 'es-MX', path_prefix: '/mx2' })
    const profile: StorefrontDestinationProfile = { ...byPrefix, default_destination: 'es', destinations: [es, MX, mx2] }
    const { links } = alternateLinks(profile, `${T}/es/x`, [{ destination: 'mx' }, { destination: 'mx2' }])
    expect(links.map((l) => l.hrefLang)).toEqual(['es-ES', 'es-MX', 'x-default'])
    expect(links[1]?.href).toBe(`${T}/mx/x`)
  })

  it('una URL de destino desconocido es un error', () => {
    expect(() => alternateLinks(byPrefix, 'https://otro.test/x', [{ destination: 'mx' }])).toThrow(StorefrontError)
  })
})

describe('suggestDestination', () => {
  const args = { destinations: [MX, US], current: 'mx' }
  it('país del CDN en otro destino: sugiere', () => {
    expect(suggestDestination({ ...args, headers: h({ 'cf-ipcountry': 'US' }) })).toEqual({ destination: US, reason: 'country' })
  })
  it('país del destino actual, o sin destino para ese país: no sugiere', () => {
    expect(suggestDestination({ ...args, headers: h({ 'cf-ipcountry': 'MX' }) })).toBeNull()
    expect(suggestDestination({ ...args, headers: h({ 'cf-ipcountry': 'BR' }) })).toBeNull()
  })
  it('el país manda sobre el idioma; sin país, la región del idioma es pista débil', () => {
    expect(suggestDestination({ ...args, headers: h({ 'cf-ipcountry': 'MX', 'accept-language': 'en-US' }) })).toBeNull()
    expect(suggestDestination({ ...args, headers: h({ 'accept-language': 'en-US,en;q=0.9' }) })).toEqual({ destination: US, reason: 'language' })
  })
  it('nunca a rastreadores, a quien ya eligió, sin confianza en el proxy ni con un solo destino', () => {
    expect(suggestDestination({ ...args, headers: h({ 'cf-ipcountry': 'US', 'user-agent': 'Googlebot/2.1' }) })).toBeNull()
    expect(suggestDestination({ ...args, chosen: 'mx', headers: h({ 'cf-ipcountry': 'US' }) })).toBeNull()
    expect(suggestDestination({ ...args, trustProxy: false, headers: h({ 'cf-ipcountry': 'US' }) })).toBeNull()
    expect(suggestDestination({ destinations: [MX], current: 'mx', headers: h({ 'cf-ipcountry': 'US' }) })).toBeNull()
  })
  it('destinos sin suggest_countries no participan', () => {
    expect(suggestDestination({ destinations: [MX, { ...US, suggest_countries: [] }], current: 'mx', headers: h({ 'cf-ipcountry': 'US' }) })).toBeNull()
  })
  it('la página equivalente sale de destinationUrlFor', () => {
    const hit = suggestDestination({ ...args, headers: h({ 'cf-ipcountry': 'US' }) })
    expect(hit && destinationUrlFor(hit.destination, `${T}/mx/productos/a`, undefined, byPrefix)).toBe(`${T}/us/productos/a`)
  })
})

describe('errores de destino', () => {
  const err = (code: string) => new StorefrontError({ status: 409, code, message: code })
  it('clasifica los rechazos del destino', () => {
    expect(destinationErrorKind(err('cart_market_mismatch'))).toBe('cart_mismatch')
    expect(destinationErrorKind(err('not_available_in_market'))).toBe('not_available')
    expect(destinationErrorKind(err('address_outside_market'))).toBe('address_outside')
    expect(destinationErrorKind(err('unknown_destination'))).toBe('unknown_destination')
    expect(destinationErrorKind(err('conflict'))).toBeNull()
    expect(destinationErrorKind(new Error('x'))).toBeNull()
  })
  it('matchDestinationError ejecuta el manejador de su clase', () => {
    expect(matchDestinationError(err('cart_market_mismatch'), { cart_mismatch: () => 'nuevo carrito' })).toBe('nuevo carrito')
  })
  it('relanza lo que no es de destino o no tiene manejador', () => {
    const other = err('conflict')
    expect(() => matchDestinationError(other, { cart_mismatch: () => 1 })).toThrow(other)
    const mismatch = err('cart_market_mismatch')
    expect(() => matchDestinationError(mismatch, { not_available: () => 1 })).toThrow(mismatch)
  })
})
