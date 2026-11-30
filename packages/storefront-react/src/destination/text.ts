import { useMemo } from 'react'
import type { StorefrontDestination, StorefrontDestinationProfile } from '@asteby/storefront'
import { useDestination, useOptionalDestination, type DestinationContextValue } from './context.js'
import { destinationMessages, fillMessage, pluralKey, type DestinationMessageKey, type DestinationMessages } from './messages.js'

export type DestinationTextProps = {
  /** Text overrides for this component (they win over the provider's). */
  messages?: Partial<DestinationMessages>
}

export type DestinationText = {
  m: DestinationMessages
  t: (key: DestinationMessageKey, vars?: Record<string, string | number>) => string
  /** Plural-aware text (`cart.notice`, `cart.skipped`) with `{count}` filled. */
  plural: (prefix: 'cart.notice' | 'cart.skipped', count: number, vars?: Record<string, string | number>) => string
}

function build(ctx: DestinationContextValue, own?: Partial<DestinationMessages>): DestinationText {
  const m = destinationMessages(ctx.locale, { ...ctx.messages, ...own })
  const t: DestinationText['t'] = (key, vars) => (vars ? fillMessage(m[key], vars) : m[key])
  return { m, t, plural: (prefix, count, vars) => t(pluralKey(prefix, count, ctx.locale), { ...vars, count }) }
}

/** Messages and filler of the active destination; throws outside the provider. */
export function useDestinationText(own?: Partial<DestinationMessages>): DestinationText & { ctx: DestinationContextValue } {
  const ctx = useDestination()
  return useMemo(() => ({ ctx, ...build(ctx, own) }), [ctx, own])
}

/** Same, `null` outside the provider (components that must render nothing there). */
export function useOptionalDestinationText(own?: Partial<DestinationMessages>): (DestinationText & { ctx: DestinationContextValue }) | null {
  const ctx = useOptionalDestination()
  return useMemo(() => (ctx ? { ctx, ...build(ctx, own) } : null), [ctx, own])
}

/** Country name in `locale` (`Intl.DisplayNames`), falling back to the ISO code. */
export function countryName(country: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: 'region' }).of(country.toUpperCase()) ?? country
  } catch {
    return country
  }
}

export type DestinationGroup = {
  /** ISO country of the group. */
  country: string
  /** Country name, only when more than one destination of that country is offered (otherwise the destination stands alone). */
  label: string | null
  destinations: StorefrontDestination[]
}

/**
 * Destinations of the profile grouped by country, in profile order. A country with several destinations (two branches of
 * one country) gets a heading; a country with one is listed alone.
 */
export function groupDestinations(profile: Pick<StorefrontDestinationProfile, 'destinations'>, locale: string): DestinationGroup[] {
  const groups = new Map<string, StorefrontDestination[]>()
  for (const d of profile.destinations) {
    const key = d.country.toUpperCase()
    groups.set(key, [...(groups.get(key) ?? []), d])
  }
  return [...groups].map(([country, destinations]) => ({ country, label: destinations.length > 1 ? countryName(country, locale) : null, destinations }))
}
