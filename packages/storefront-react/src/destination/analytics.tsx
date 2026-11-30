import { useCallback, useMemo } from 'react'
import type { StorefrontDestination } from '@asteby/storefront'
import { useDestination } from './context.js'

/** Fields every analytics event of a destination carries. `branch_code` is the destination's code (the profile exposes no other branch code). */
export type DestinationAnalyticsContext = {
  destination_id: string
  branch_code: string
  country: string
  currency: string
  locale: string
}

/** What the destination asks to mount: GTM wins; GA4 is mounted only when there is no container (GTM already owns it). */
export type DestinationAnalyticsConfig = {
  context: DestinationAnalyticsContext
  gtm: string[]
  ga4: string | null
}

// Identifiers are interpolated into inline scripts: anything that is not the exact shape is dropped (fail closed).
const GTM_ID = /^GTM-[A-Z0-9]{4,12}$/
const GA4_ID = /^G-[A-Z0-9]{4,16}$/
const LAYER_NAME = /^[A-Za-z_$][\w$]{0,40}$/

/** Event context of a destination in the active `locale`. */
export function destinationAnalyticsContext(destination: StorefrontDestination, locale: string = destination.default_locale): DestinationAnalyticsContext {
  return {
    destination_id: destination.id,
    branch_code: destination.code,
    country: destination.country.toUpperCase(),
    currency: destination.currency.toUpperCase(),
    locale,
  }
}

/** `destination.analytics` reduced to what is valid: well-formed unique containers; GA4 only without containers. */
export function destinationAnalytics(destination: StorefrontDestination, locale?: string): DestinationAnalyticsConfig {
  const gtm = [...new Set((destination.analytics?.gtm ?? []).map((id) => id.trim()).filter((id) => GTM_ID.test(id)))]
  const ga4 = destination.analytics?.ga4?.trim() ?? ''
  return { context: destinationAnalyticsContext(destination, locale), gtm, ga4: gtm.length === 0 && GA4_ID.test(ga4) ? ga4 : null }
}

/** `params` of an event plus the destination fields (the destination wins: a caller cannot relabel the event). */
export function withDestinationParams<T extends Record<string, unknown>>(params: T | undefined, context: DestinationAnalyticsContext): T & DestinationAnalyticsContext {
  return { ...(params ?? ({} as T)), ...context }
}

/** JSON that is safe inside an inline `<script>`. */
const js = (value: unknown) => ["<", String.fromCharCode(0x2028), String.fromCharCode(0x2029)].reduce((out, ch) => out.split(ch).join("\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0")), JSON.stringify(value))

/** Inline bootstrap: the destination context in the data layer, then one GTM loader per container, or the GA4 tag. `null` = nothing to mount. */
export function destinationAnalyticsScript(config: DestinationAnalyticsConfig, layer = 'dataLayer'): string | null {
  if (!LAYER_NAME.test(layer)) throw new RangeError(`Invalid data layer name "${layer}"`)
  if (config.gtm.length === 0 && !config.ga4) return null
  const lines = [`window[${js(layer)}]=window[${js(layer)}]||[];`]
  if (config.gtm.length > 0) {
    lines.push(`window[${js(layer)}].push(${js({ destination: config.context, ...config.context })});`)
    for (const id of config.gtm) {
      lines.push(
        `(function(w,d,l,i){w[l].push({'gtm.start':Date.now(),event:'gtm.js'});var f=d.getElementsByTagName('script')[0],j=d.createElement('script');j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+(l!=='dataLayer'?'&l='+l:'');f.parentNode.insertBefore(j,f)})(window,document,${js(layer)},${js(id)});`,
      )
    }
  } else if (config.ga4) {
    lines.push(
      `function gtag(){window[${js(layer)}].push(arguments)}gtag('js',new Date());gtag('config',${js(config.ga4)},${js(config.context)});`,
      `(function(d,l,i){var s=d.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+i+(l!=='dataLayer'?'&l='+l:'');d.head.appendChild(s)})(document,${js(layer)},${js(config.ga4)});`,
    )
  }
  return lines.join('\n')
}

export type DestinationAnalyticsProps = {
  /** CSP nonce of the inline script. */
  nonce?: string
  /** Name of the data layer (default `dataLayer`). */
  layer?: string
}

/**
 * Mounts the analytics the destination declares in `destination.analytics`: the GTM containers (and GA4 only when there is none,
 * so a page never counts twice). Every event carries `{destination_id, branch_code, country, currency, locale}`. Renders nothing
 * when the destination declares nothing valid; no id is written in the store.
 */
export function DestinationAnalytics({ nonce, layer = 'dataLayer' }: DestinationAnalyticsProps) {
  const { destination, locale } = useDestination()
  const code = useMemo(() => destinationAnalyticsScript(destinationAnalytics(destination, locale), layer), [destination, locale, layer])
  if (!code) return null
  return <script nonce={nonce} data-sf-destination-analytics="" dangerouslySetInnerHTML={{ __html: code }} />
}

/**
 * `{ context, track }`: `track(event, params)` sends the event with the destination fields through whatever the destination
 * mounted. A GTM container reads plain objects (`dataLayer.push({event, ...})`); gtag.js (GA4 without a container) only
 * processes the `arguments` objects that `gtag(...)` pushes, so it gets `gtag('event', name, params)`. A destination with no
 * valid analytics, or the server, does nothing (no throw). GA4 is mounted only without a container, so one event is never sent twice.
 */
export function useDestinationAnalytics(layer = 'dataLayer') {
  const { destination, locale } = useDestination()
  const context = useMemo(() => destinationAnalyticsContext(destination, locale), [destination, locale])
  const config = useMemo(() => destinationAnalytics(destination, locale), [destination, locale])
  const mode: 'gtm' | 'ga4' | null = config.gtm.length > 0 ? 'gtm' : config.ga4 ? 'ga4' : null
  const track = useCallback(
    (event: string, params?: Record<string, unknown>) => {
      if (typeof window === 'undefined' || !mode || !LAYER_NAME.test(layer)) return
      const w = window as unknown as Record<string, unknown[] | undefined>
      const queue = (w[layer] ??= [])
      const payload = withDestinationParams(params, context)
      if (mode === 'gtm') {
        queue.push({ event, ...payload })
        return
      }
      // Same shape as the loader's gtag(): it pushes the `arguments` object, which is all gtag.js processes.
      ;(function gtag(..._args: unknown[]) {
        queue.push(arguments)
      })('event', event, payload)
    },
    [context, layer, mode],
  )
  return { context, track }
}
