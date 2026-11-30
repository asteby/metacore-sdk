import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { DestinationRouteMap, StorefrontDestination, StorefrontDestinationProfile } from '@asteby/storefront'
import type { DestinationMessages } from './messages.js'

export type DestinationContextValue = {
  profile: StorefrontDestinationProfile
  /** Destination of the page, resolved on the server (`resolveDestinationFromUrl`). */
  destination: StorefrontDestination
  /** Active BCP 47 locale of the page: always one of `destination.locales`. */
  locale: string
  /** Primary language subtag of `locale` ("es"): for `<html lang>`. */
  lang: string
  /** Currency the destination charges in. Display default and guard only: an amount keeps ITS OWN currency. */
  currency: string
  /** Absolute URL of the current page (the switcher builds the equivalent page in another destination from it). */
  url: string | null
  routeMap: DestinationRouteMap | undefined
  messages: Partial<DestinationMessages> | undefined
  /** `true` when the profile has more than one destination (otherwise there is nothing to switch). */
  hasChoice: boolean
}

const DestinationContext = createContext<DestinationContextValue | null>(null)

const norm = (tag: string) => tag.trim().replace(/_/g, '-').toLowerCase()

/** The offered locale that `wanted` names (exact tag, else same language); `default_locale` when it is not offered. Never an unoffered one. */
export function resolveDestinationLocale(destination: Pick<StorefrontDestination, 'locales' | 'default_locale'>, wanted?: string | null): string {
  const offered = destination.locales.length > 0 ? destination.locales : [destination.default_locale]
  if (wanted) {
    const w = norm(wanted)
    const exact = offered.find((l) => norm(l) === w)
    if (exact) return exact
    const sameLanguage = offered.find((l) => norm(l).split('-')[0] === w.split('-')[0])
    if (sameLanguage) return sameLanguage
  }
  return destination.default_locale
}

export type DestinationProviderProps = {
  /** Profile of the host (`sf.destinations.profile()`), loaded on the server and passed down. */
  profile: StorefrontDestinationProfile
  /** Destination of the page: its code, or the object `resolveDestinationFromUrl(...).destination`. An unknown code throws. */
  destination: string | StorefrontDestination
  /** Language of the page inside the destination (from its segment/param, never from `Accept-Language`). */
  locale?: string | null
  /** Absolute URL of the page (`request.url` on the server, `location.href` on the client). */
  url?: string | URL | null
  routeMap?: DestinationRouteMap
  /** Text overrides for every destination component below. */
  messages?: Partial<DestinationMessages>
  children?: ReactNode
}

/**
 * Makes the resolved destination available to the tree: language, locale and currency of the destination, plus what the
 * switcher needs. Pure props, no I/O: SSR and hydration render the same. Without it every destination component renders
 * nothing and the store behaves as a single-destination one. An unknown destination throws (`unknown_destination`): there
 * is no silent fallback to another one.
 */
export function DestinationProvider({ profile, destination, locale, url = null, routeMap, messages, children }: DestinationProviderProps) {
  const code = typeof destination === 'string' ? destination : destination.code
  const resolved = profile.destinations.find((d) => d.code === code)
  if (!resolved) throw new RangeError(`unknown_destination: the profile has no destination "${code}"`)
  const href = url === null ? null : String(url)
  const value = useMemo<DestinationContextValue>(() => {
    const active = resolveDestinationLocale(resolved, locale)
    return {
      profile,
      destination: resolved,
      locale: active,
      lang: norm(active).split('-')[0] ?? active,
      currency: resolved.currency.toUpperCase(),
      url: href,
      routeMap,
      messages,
      hasChoice: profile.destinations.length > 1,
    }
  }, [profile, resolved, locale, href, routeMap, messages])
  return <DestinationContext.Provider value={value}>{children}</DestinationContext.Provider>
}

/** Destination context. Throws outside `<DestinationProvider>`. */
export function useDestination(): DestinationContextValue {
  const ctx = useContext(DestinationContext)
  if (!ctx) throw new Error('useDestination must be used inside <DestinationProvider>')
  return ctx
}

/** Destination context or `null` outside a provider (single-destination stores). */
export function useOptionalDestination(): DestinationContextValue | null {
  return useContext(DestinationContext)
}
