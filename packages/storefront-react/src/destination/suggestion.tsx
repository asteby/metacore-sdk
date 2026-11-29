import { useState } from 'react'
// Per-file imports (never the barrel): see metacore-ui-budget.test.ts.
import { Alert, AlertDescription } from '@asteby/metacore-ui/primitives/alert'
import { Button } from '@asteby/metacore-ui/primitives/button'
import { destinationUrlFor, type DestinationSuggestion } from '@asteby/storefront'
import { rememberDestination, type DestinationChoiceCookie } from './choice.js'
import { countryName, useOptionalDestinationText, type DestinationTextProps } from './text.js'

export type DestinationSuggestionBannerProps = DestinationTextProps & {
  /** What `suggestDestination(...)` answered on the server (it needs the request headers and the `chosen` cookie). */
  suggestion: DestinationSuggestion | null | undefined
  className?: string
  /** Cookie that remembers the decision (so it is not suggested again). `false` writes none. */
  cookie?: DestinationChoiceCookie | false
  onDismiss?: () => void
}

/**
 * Banner that SUGGESTS another destination (never redirects). «Go» is a real link to the same page there; «Stay» remembers
 * the current destination as chosen. Renders nothing without a suggestion, outside the provider or for the current destination.
 */
export function DestinationSuggestionBanner({ suggestion, messages, className, cookie = {}, onDismiss }: DestinationSuggestionBannerProps) {
  const text = useOptionalDestinationText(messages)
  const [dismissed, setDismissed] = useState(false)
  if (!text || !suggestion || dismissed) return null
  const { ctx, t } = text
  const target = suggestion.destination
  if (target.code === ctx.destination.code) return null
  const remember = (code: string) => {
    if (cookie === false) return
    try {
      rememberDestination(code, cookie)
    } catch {
      /* cookies blocked: the choice is not remembered */
    }
  }
  const href = destinationUrlFor(target, ctx.url ?? `https://${target.host}/`, ctx.routeMap, ctx.profile) ?? destinationUrlFor(target, `https://${target.host}/`) ?? '/'
  const vars = { destination: target.name, country: countryName(target.country, ctx.locale) }
  return (
    <Alert role="status" className={className} data-sf-destination-suggestion={suggestion.reason}>
      <AlertDescription>
        <p>{t(suggestion.reason === 'country' ? 'suggest.country' : 'suggest.language', vars)}</p>
        <div className="flex gap-2">
          <Button asChild size="sm">
            <a href={href} hrefLang={target.default_locale} onClick={() => remember(target.code)}>
              {t('suggest.go', vars)}
            </a>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              remember(ctx.destination.code)
              setDismissed(true)
              onDismiss?.()
            }}
          >
            {t('suggest.stay')}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  )
}
