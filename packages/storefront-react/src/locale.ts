import { useOptionalStorefront } from './context.js'
import { useOptionalDestination } from './destination/context.js'

/** Locale of a component: its own prop, else the destination's (`DestinationProvider`), else the `StorefrontProvider`'s, else `es-MX`. */
export function useResolvedLocale(locale?: string | null): string {
  const sf = useOptionalStorefront()
  const destination = useOptionalDestination()
  return locale ?? destination?.locale ?? sf?.locale ?? 'es-MX'
}
