// Per-file import (never the barrel): see metacore-ui-budget.test.ts.
import { SegmentedControl } from '@asteby/metacore-ui/primitives/segmented-control'
import type { StorefrontDestination } from '@asteby/storefront'
import { useOptionalDestinationText, type DestinationTextProps } from './text.js'

/** Query parameter that carries the language inside a destination when no `href` builder is given (override with `param`). */
export const DESTINATION_LANGUAGE_PARAM = 'lang'

export type LanguageToggleProps = DestinationTextProps & {
  className?: string
  /** URL of the current page in `locale`, inside the same destination (a path segment such as `/us/es/...`, or a param). Default: `?<param>=<locale>`. */
  href?: (locale: string, destination: StorefrontDestination, currentUrl: string | null) => string
  /** Query parameter used by the default `href` (default `lang`). */
  param?: string
  /** Segment text per locale (default: the upper-cased language subtag, "ES"). */
  labels?: Record<string, string>
  /** Navigation (default: `location.assign`). Receives the same URL the no-JS links carry. */
  onNavigate?: (href: string, locale: string) => void
  size?: 'sm' | 'default'
}

function defaultHref(param: string) {
  return (locale: string, _d: StorefrontDestination, currentUrl: string | null): string => {
    const base = currentUrl ?? 'http://localhost/'
    const url = new URL(base, 'http://localhost/')
    url.searchParams.set(param, locale)
    return currentUrl && /^[a-z][a-z0-9+.-]*:/i.test(currentUrl) ? url.toString() : `${url.pathname}${url.search}`
  }
}

/**
 * Language switch INSIDE the destination, as a `SegmentedControl`. Only shown when the destination offers more than one
 * locale. The language lives in the URL (segment or param) and never comes from `Accept-Language`. Each locale is also a real
 * link in `<noscript>`, so it changes without JavaScript.
 */
export function LanguageToggle({ messages, className, href, param = DESTINATION_LANGUAGE_PARAM, labels, onNavigate, size }: LanguageToggleProps) {
  const text = useOptionalDestinationText(messages)
  if (!text || text.ctx.destination.locales.length < 2) return null
  const { ctx, t } = text
  const build = href ?? defaultHref(param)
  const urlFor = (locale: string) => build(locale, ctx.destination, ctx.url)
  const label = (locale: string) => labels?.[locale] ?? (locale.split(/[-_]/)[0] ?? locale).toUpperCase()
  const items = ctx.destination.locales.map((locale) => ({ value: locale, label: label(locale) }))
  return (
    <div className={className} data-sf-language-toggle="">
      <SegmentedControl
        aria-label={t('language.label')}
        items={items}
        value={ctx.locale}
        size={size ?? 'sm'}
        onValueChange={(locale) => {
          if (locale === ctx.locale) return
          const to = urlFor(locale)
          if (onNavigate) onNavigate(to, locale)
          else if (typeof window !== 'undefined') window.location.assign(to)
        }}
      />
      <noscript>
        <nav aria-label={t('language.label')}>
          {ctx.destination.locales.map((locale) => (
            <a key={locale} href={urlFor(locale)} hrefLang={locale} lang={locale} aria-current={locale === ctx.locale ? 'true' : undefined}>
              {label(locale)}
            </a>
          ))}
        </nav>
      </noscript>
    </div>
  )
}
