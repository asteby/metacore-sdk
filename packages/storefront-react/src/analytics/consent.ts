import type { ConsentLevel } from '@asteby/storefront/analytics'

/** Browser privacy signals: Do Not Track and Global Privacy Control (the CCPA opt-out signal). */
export type PrivacySignals = { dnt: boolean; gpc: boolean }

export function readPrivacySignals(): PrivacySignals {
  if (typeof navigator === 'undefined') return { dnt: false, gpc: false }
  const n = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string }
  const w = typeof window === 'undefined' ? undefined : (window as Window & { doNotTrack?: string })
  return { dnt: [n.doNotTrack, w?.doNotTrack, n.msDoNotTrack].includes('1'), gpc: n.globalPrivacyControl === true }
}

/** What may actually be done: an active DNT/GPC signal turns everything off unless the store opts out of respecting it. */
export function effectiveConsent(level: ConsentLevel, signals: PrivacySignals, respectSignals = true): ConsentLevel {
  return respectSignals && (signals.dnt || signals.gpc) ? 'none' : level
}

/** The first-party visitor id exists only with `full` consent; it lives 13 months and is never linked to a customer. */
export const VISITOR_COOKIE = 'sf_vid'
export const VISITOR_COOKIE_DAYS = 395

export function readVisitorId(name = VISITOR_COOKIE): string | null {
  if (typeof document === 'undefined') return null
  const m = new RegExp(`(?:^|; )${name}=([^;]*)`).exec(document.cookie)
  return m?.[1] ? decodeURIComponent(m[1]) : null
}

/** Sets (`id`) or deletes (`null`) the visitor cookie. SameSite=Lax, never readable cross-site. */
export function writeVisitorId(id: string | null, name = VISITOR_COOKIE): void {
  if (typeof document === 'undefined') return
  const secure = location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${name}=${id ? encodeURIComponent(id) : ''}; Path=/; Max-Age=${id ? VISITOR_COOKIE_DAYS * 86_400 : 0}; SameSite=Lax${secure}`
}
