import type { StorefrontDestination, StorefrontDestinationProfile } from '@asteby/storefront'

/** Test-only builders for destination profiles (never imported by a package entry). */
export function dest(over: Partial<StorefrontDestination> & Pick<StorefrontDestination, 'code'>): StorefrontDestination {
  return {
    id: `dst_${over.code}`,
    branch_id: `br_${over.code}`,
    name: over.code.toUpperCase(),
    country: 'MX',
    currency: 'MXN',
    locales: ['es-MX'],
    default_locale: 'es-MX',
    host: 'shop.test',
    path_prefix: null,
    is_default: false,
    suggest_countries: [],
    pricing: 'strict',
    capabilities: {},
    analytics: { gtm: [] },
    revision: 'r1',
    ...over,
  }
}

export function profile(destinations: StorefrontDestination[], default_destination = destinations[0]!.code): StorefrontDestinationProfile {
  return { revision: 'p1', host: 'shop.test', default_destination, destinations }
}

/** One destination, no prefix, one language: the store as it was before destinations existed. */
export const single = () => profile([dest({ code: 'mx', name: 'Tienda' })])

/** Two destinations of ONE country (two branches), one with a prefix. */
export const sameCountry = () =>
  profile([dest({ code: 'cdmx', name: 'Ciudad de México' }), dest({ code: 'gdl', name: 'Guadalajara', path_prefix: '/gdl' })])

/** Two countries, the second with two languages under a prefix. */
export const twoCountries = () =>
  profile([
    dest({ code: 'mx', name: 'México', suggest_countries: ['MX'] }),
    dest({ code: 'us', name: 'United States', country: 'US', currency: 'USD', locales: ['en-US', 'es-US'], default_locale: 'en-US', path_prefix: '/us', suggest_countries: ['US'] }),
  ])
